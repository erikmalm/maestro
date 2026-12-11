"""Private index file lengths use metadata only, in disposable synthetic storage."""
from contextlib import closing
from pathlib import Path
import os
import sqlite3
import stat
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from backend.context_store import ContextStore


class IndexStorageAccountingTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory(prefix="maestro-index-bytes-")))
        self.store = ContextStore(self.root / "private" / "workspace.sqlite3", self.root / "archive")

    def files(self):
        self.store.index.parent.mkdir(parents=True)
        for suffix, size in (("", 11), ("-journal", 13), ("-wal", 17), ("-shm", 19)):
            self.store.index.with_name(self.store.index.name + suffix).write_bytes(b"x" * size)

    def test_known_file_totals_do_not_open_scan_create_or_write_any_storage(self):
        self.files()
        (self.store.index.parent / "unrelated.bin").write_bytes(b"x" * 1000)
        original, observed = Path.lstat, []
        def metadata(path, *args, **kwargs):
            observed.append(path)
            return original(path, *args, **kwargs)
        with patch.object(Path, "lstat", new=metadata), \
                patch.object(Path, "open", side_effect=AssertionError("File opened")), \
                patch.object(Path, "mkdir", side_effect=AssertionError("Directory created")), \
                patch.object(os, "scandir", side_effect=AssertionError("Storage scanned")), \
                patch.object(sqlite3, "connect", side_effect=AssertionError("Database opened")):
            self.assertEqual(self.store._index_file_bytes(), 60)
        self.assertEqual([path.name for path in observed if path.parent == self.store.index.parent],
                         ["index.sqlite3", "index.sqlite3-journal", "index.sqlite3-wal", "index.sqlite3-shm"])
        self.assertNotIn(self.store.archive, observed)
        self.assertFalse(self.store.archive.exists())

    def test_confirmed_missing_directory_or_files_means_zero_without_initialization(self):
        self.assertEqual(self.store._index_file_bytes(), 0)
        self.assertEqual(self.store._index_file_bytes(allocated=True), 0)
        self.assertFalse(self.store.database.parent.exists())
        self.store.index.parent.mkdir(parents=True)
        self.assertEqual(self.store._index_file_bytes(), 0)
        self.assertFalse(self.store.index.exists())
        self.store.index.write_bytes(b"x" * 7)
        self.assertEqual(self.store._index_file_bytes(), 7)

    def test_allocation_samples_only_known_files_without_body_reads_or_partial_totals(self):
        self.files()
        with patch("backend.context_store.allocated_file_bytes", side_effect=[4096, 0, 8192, 4096]) as measure, \
                patch.object(Path, "open", side_effect=AssertionError("File data opened")), \
                patch.object(os, "scandir", side_effect=AssertionError("Storage scanned")), \
                patch.object(sqlite3, "connect", side_effect=AssertionError("Database opened")):
            self.assertEqual(self.store._index_file_bytes(allocated=True), 16384)
        self.assertEqual([call.args[0].name for call in measure.call_args_list],
                         ["index.sqlite3", "index.sqlite3-journal", "index.sqlite3-wal", "index.sqlite3-shm"])
        with patch("backend.context_store.allocated_file_bytes", side_effect=[4096, None]):
            self.assertIsNone(self.store._index_file_bytes(allocated=True))
        self.assertEqual(self.store._index_file_bytes(), 60)

    def test_unsafe_ancestor_or_file_never_reaches_allocation_adapter(self):
        self.files()
        original = Path.lstat
        for target in (self.store.index.parent, self.store.index):
            def unsafe(path, *args, **kwargs):
                info = original(path, *args, **kwargs)
                return SimpleNamespace(st_mode=info.st_mode, st_size=info.st_size,
                    st_file_attributes=0x40000) if path == target else info
            with self.subTest(target=target), patch.object(Path, "lstat", new=unsafe), \
                    patch("backend.context_store.allocated_file_bytes") as measure:
                self.assertIsNone(self.store._index_file_bytes(allocated=True))
                measure.assert_not_called()

    def test_unknown_allocation_does_not_change_readiness_logical_count_or_existing_error(self):
        self.store.index.parent.mkdir(parents=True)
        with closing(sqlite3.connect(self.store.index)) as db, db:
            db.execute("CREATE TABLE captures(id INTEGER)")
            db.execute("INSERT INTO captures VALUES(1)")
        state = self.store._state()
        for error in (None, "An earlier archive operation failed."):
            with self.subTest(error=error), patch.object(self.store, "_state", return_value={**state, "last_error": error}):
                before = self.store.status()
                with patch("backend.context_store.allocated_file_bytes", return_value=None):
                    after = self.store.status()
                self.assertIsNone(after["private_index_allocated_bytes"])
                for field in ("private_index_file_bytes", "indexed_count", "available", "last_error"):
                    self.assertEqual(after[field], before[field])
                self.assertEqual(after["indexed_count"], 1)

    def test_permission_errors_do_not_publish_partial_or_zero_totals(self):
        self.files()
        original = Path.lstat
        def denied(path, *args, **kwargs):
            if path.name == "index.sqlite3-wal":
                raise PermissionError("Synthetic metadata denial")
            return original(path, *args, **kwargs)
        with patch.object(Path, "lstat", new=denied):
            self.assertIsNone(self.store._index_file_bytes())
            self.assertEqual(self.store.status()["last_error"], "Private index file sizes could not be measured.")

    def test_nonregular_companion_and_nondirectory_parent_are_unknown(self):
        self.store.index.parent.mkdir(parents=True)
        companion = self.store.index.with_name("index.sqlite3-journal")
        companion.mkdir()
        self.assertIsNone(self.store._index_file_bytes())
        self.assertEqual(self.store.status()["last_error"], "Private index file sizes could not be measured.")
        companion.rmdir()
        self.store.index.parent.rmdir()
        self.store.index.parent.write_bytes(b"Synthetic nondirectory")
        self.assertIsNone(self.store._index_file_bytes())

    def test_symlink_and_windows_reparse_or_offline_metadata_are_unknown(self):
        self.files()
        original = Path.lstat
        for target in (self.store.index, self.store.index.parent):
            for attributes in (0x400, 0x1000, 0x40000, 0x400000):
                def placeholder(path, *args, **kwargs):
                    info = original(path, *args, **kwargs)
                    return SimpleNamespace(st_mode=info.st_mode, st_size=info.st_size,
                        st_file_attributes=attributes) if path == target else info
                with self.subTest(target=target.name, attributes=attributes), \
                        patch.object(Path, "lstat", new=placeholder):
                    self.assertIsNone(self.store._index_file_bytes())
                    self.assertEqual(self.store.status()["last_error"], "Private index file sizes could not be measured.")
        def symlink(path, *args, **kwargs):
            return SimpleNamespace(st_mode=stat.S_IFLNK, st_size=12) if path == self.store.index else original(path, *args, **kwargs)
        with patch.object(Path, "lstat", new=symlink):
            self.assertIsNone(self.store._index_file_bytes())

    def test_unknown_index_measurement_does_not_open_that_index_for_the_status_count(self):
        state = self.store._state()
        with patch.object(self.store, "_state", return_value=state), \
                patch.object(self.store, "_index_file_bytes", return_value=None), \
                patch.object(sqlite3, "connect", side_effect=AssertionError("Unsafe index opened")):
            status = self.store.status()
        self.assertIsNone(status["private_index_file_bytes"])
        self.assertEqual(status["last_error"], "Private index file sizes could not be measured.")

    def test_unknown_measurement_preserves_an_existing_archive_error(self):
        state = {**self.store._state(), "last_error": "An earlier archive operation failed."}
        with patch.object(self.store, "_state", return_value=state), \
                patch.object(self.store, "_index_file_bytes", return_value=None):
            status = self.store.status()
        self.assertIsNone(status["private_index_file_bytes"])
        self.assertEqual(status["last_error"], state["last_error"])

    def test_corrupt_sqlite_is_distinct_from_an_unknown_size_measurement(self):
        self.store.index.parent.mkdir(parents=True)
        self.store.index.write_bytes(b"Synthetic invalid SQLite content")
        status = self.store.status()
        self.assertEqual(status["private_index_file_bytes"], len(b"Synthetic invalid SQLite content"))
        self.assertEqual(status["last_error"], "The local source index needs rebuilding.")


if __name__ == "__main__":
    unittest.main()
