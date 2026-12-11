"""Allocation uses metadata only; native checks touch disposable synthetic files."""
import ctypes
from pathlib import Path
import os
import stat
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from backend import file_allocation as allocation


class FileAllocationTests(unittest.TestCase):
    def info(self, **changes):
        return SimpleNamespace(**{"st_mode": stat.S_IFREG, "st_size": 7,
            "st_file_attributes": 0, "st_blocks": 8, "st_nlink": 1, **changes})

    def windows(self, **changes):
        values = {"attributes": [0, 0], "tag": 0, "allocation": 8, "logical": 7,
                  "links": 1, "delete_pending": 0, "directory": 0, **changes}
        api = Mock(spec=["CreateFileW", "GetFileInformationByHandleEx", "CloseHandle"])
        api.CreateFileW.return_value = 123
        api.CloseHandle.return_value = 1
        queries = []
        def query(handle, kind, value, size):
            self.assertEqual(handle, 123)
            self.assertEqual(size, ctypes.sizeof(value._obj))
            queries.append(kind)
            if kind == 9:
                value._obj.attributes = values["attributes"].pop(0)
                value._obj.tag = values["tag"]
            else:
                self.assertEqual(kind, 1)
                for key in ("allocation", "logical", "links", "delete_pending", "directory"):
                    setattr(value._obj, key, values[key])
            return 1
        api.GetFileInformationByHandleEx.side_effect = query
        self.enterContext(patch.object(allocation, "os", SimpleNamespace(name="nt")))
        self.enterContext(patch.object(allocation.ctypes, "WinDLL", return_value=api, create=True))
        return api, queries

    def test_windows_uses_no_data_access_and_closes_the_metadata_handle(self):
        api, queries = self.windows()
        self.assertEqual(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()), 8)
        api.CreateFileW.assert_called_once_with("index.sqlite3", 0, 7, None, 3, 0x300000, None)
        self.assertEqual(queries, [9, 1, 9])
        api.CloseHandle.assert_called_once_with(123)
        self.assertEqual((ctypes.sizeof(allocation._AttributeTag), ctypes.sizeof(allocation._StandardInfo)), (8, 24))

    def test_unsafe_metadata_is_rejected_before_any_handle_open(self):
        api, _ = self.windows()
        for info in (self.info(st_mode=stat.S_IFLNK), self.info(st_mode=stat.S_IFDIR),
                     *(self.info(st_file_attributes=flag) for flag in (0x400, 0x1000, 0x40000, 0x400000))):
            self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), info))
        api.CreateFileW.assert_not_called()

    def test_changed_handle_attributes_are_rejected_and_closed(self):
        for stage in (0, 1):
            for flag in (0x400, 0x1000, 0x40000, 0x400000, 0x10, 0x40):
                with self.subTest(stage=stage, flag=flag):
                    attributes = [0, 0]
                    attributes[stage] = flag
                    api, _ = self.windows(attributes=attributes)
                    self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))
                    api.CloseHandle.assert_called_once_with(123)

    def test_invalid_or_changed_standard_info_is_unknown(self):
        for changes in ({"allocation": -1}, {"logical": 8}, {"directory": 1},
                        {"delete_pending": 1}, {"links": 0}, {"links": 2}, {"tag": 1}):
            with self.subTest(changes=changes):
                api, _ = self.windows(**changes)
                self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))
                api.CloseHandle.assert_called_once_with(123)

    def test_query_errors_and_close_failure_are_unknown(self):
        for failure in (0, 1, 2):
            with self.subTest(failure=failure):
                api, _ = self.windows()
                original = api.GetFileInformationByHandleEx.side_effect
                def fail_query(*args):
                    return 0 if api.GetFileInformationByHandleEx.call_count == failure + 1 else original(*args)
                api.GetFileInformationByHandleEx.side_effect = fail_query
                self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))
                self.assertEqual(api.GetFileInformationByHandleEx.call_count, failure + 1)
                api.CloseHandle.assert_called_once_with(123)
        api, _ = self.windows()
        api.GetFileInformationByHandleEx.side_effect = OSError("Synthetic metadata failure")
        self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))
        api.CloseHandle.assert_called_once_with(123)
        api, _ = self.windows()
        api.CloseHandle.return_value = 0
        self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))

    def test_failed_open_is_unknown_without_closing_an_invalid_handle(self):
        for handle in (None, 0, ctypes.c_void_p(-1).value):
            with self.subTest(handle=handle):
                api, _ = self.windows()
                api.CreateFileW.return_value = handle
                self.assertIsNone(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()))
                api.CloseHandle.assert_not_called()

    def test_zero_and_smaller_allocation_are_not_replaced_by_logical_size(self):
        for measured in (0, 3):
            api, _ = self.windows(allocation=measured)
            self.assertEqual(allocation.allocated_file_bytes(Path("index.sqlite3"), self.info()), measured)
            api.CloseHandle.assert_called_once_with(123)

    def test_stat_blocks_use_512_byte_units_or_remain_unknown(self):
        with patch.object(allocation, "os", SimpleNamespace(name="posix")):
            self.assertEqual(allocation.allocated_file_bytes(None, self.info()), 4096)
            self.assertEqual(allocation.allocated_file_bytes(None, self.info(st_blocks=0)), 0)
            for changes in ({"st_blocks": None}, {"st_blocks": -1}, {"st_blocks": True}, {"st_nlink": 2}):
                self.assertIsNone(allocation.allocated_file_bytes(None, self.info(**changes)))

    @unittest.skipUnless(os.name == "nt", "Windows metadata API")
    def test_native_windows_disposable_file_allocation_does_not_change_bytes(self):
        with tempfile.TemporaryDirectory(prefix="maestro-allocation-native-") as directory:
            for number, content in enumerate((b"", b"fixture", b"x" * 1048699)):
                path = Path(directory) / f"synthetic-{number}.bin"
                path.write_bytes(content)
                result = allocation.allocated_file_bytes(path, path.lstat())
                self.assertIs(type(result), int)
                self.assertGreaterEqual(result, 0)
                self.assertEqual(path.read_bytes(), content)


if __name__ == "__main__":
    unittest.main()
