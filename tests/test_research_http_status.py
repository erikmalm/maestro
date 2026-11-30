"""Safe hosted HTTP failure activity over synthetic Research and shared accounting."""
from contextlib import closing, contextmanager
import json
import sqlite3
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import httpx

from backend import app as backend
from backend import research_stages
from backend.research import EVENTS
from backend.web_search import ENDPOINT, SearchFailure, WebSearch
from tests import test_targeted_research_acquisition as targeted


class ResearchHttpStatusTests(unittest.TestCase):
    @contextmanager
    def case(self):
        fixture = targeted.TargetedResearchAcquisitionTests(
            "test_empty_archive_acquires_full_excerpt_before_review_and_reuses_it_on_repeat")
        try:
            fixture.setUp()
            with fixture.search.transaction() as state:
                state["config"]["daily_limit"] = 1
            yield fixture
        finally:
            fixture.doCleanups()

    def failed_run(self, fixture, status, *, hook=None, transport_error=None):
        sentinel = fixture.archive_fixture.keys[ENDPOINT]

        async def response(key, query, max_results, limits):
            fixture.requests.append({"query": query})
            if hook:
                hook()
            if transport_error:
                raise transport_error
            return httpx.Response(status), ("untrusted body " + sentinel).encode()

        with patch("backend.web_search.targeted_search_response", side_effect=response):
            run = fixture.submit()
        self.assertEqual(run["state"], "partial")
        self.assertEqual(len(fixture.requests), 1)
        fixture.assert_released(run, 1, 1)
        self.assertEqual(run["budget"]["daily_search"], {"limit": 1, "used": 1, "remaining": 0})
        self.assertEqual(fixture.search.summary()["searches_today"], 1)
        self.assertEqual(fixture.search.summary()["remaining_today"], 0)
        self.assertEqual(backend.context_store().list_captures()["sources"], [])
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            state, accounted, receipt, refs = db.execute(
                "SELECT state,accounted,receipt,refs FROM acquisition_attempts").fetchone()
        self.assertEqual(accounted, 2)
        self.assertIsNone(receipt)
        self.assertIsNone(refs)
        self.assertEqual(state, "uncertain" if transport_error else "failed")
        self.assertNotIn(sentinel, json.dumps(run))
        self.assertNotIn(sentinel.encode(), backend.DATABASE.read_bytes())
        return run

    def test_http_failures_retain_numeric_activity_and_existing_control_effects(self):
        for status in (402, 503, 401, 403, 429):
            with self.subTest(status=status), self.case() as fixture:
                run = self.failed_run(fixture, status)
                failed = [event for event in run["events"] if event["kind"] == "acquisition_failed"]
                self.assertEqual([event["summary"] for event in failed],
                    [f"Hosted search returned HTTP {status}. No automatic retry was attempted."])
                self.assertNotIn("acquisition_unavailable", fixture.kinds(run))
                state = fixture.search.read_state()
                self.assertEqual(state["ledger"][0]["status"], "failed")
                self.assertEqual(state["config"]["enabled"], status not in (401, 403))
                self.assertEqual(state["tested_at"] is None, status in (401, 403))
                self.assertEqual(state["paused_until"] is not None, status == 429)
                with self.assertRaises(ValueError):
                    fixture.search.reserve("Synthetic legacy search after failed Research")
                with self.assertRaises(ValueError):
                    fixture.search.reserve("Synthetic connection test after failed Research", test=True)
                self.assertEqual(len(fixture.requests), 1)

    def test_timeout_and_invalid_200_data_do_not_invent_failure_status(self):
        for timeout in (False, True):
            with self.subTest(timeout=timeout), self.case() as fixture:
                run = self.failed_run(fixture, 200,
                    transport_error=httpx.ReadTimeout("synthetic timeout") if timeout else None)
                failed = [event for event in run["events"] if event["kind"] == "acquisition_failed"]
                self.assertEqual([event["summary"] for event in failed], [EVENTS["acquisition_failed"]])
                self.assertEqual(fixture.search.read_state()["ledger"][0]["status"], "uncertain" if timeout else "failed")

    def test_failure_status_is_optional_and_strictly_numeric(self):
        self.assertIsNone(SearchFailure("synthetic", outcome="failed", dispatched=True).http_status)
        self.assertEqual(SearchFailure("synthetic", outcome="failed", dispatched=True, http_status=402).http_status, 402)
        for invalid in (True, False, 402.0, "402", "synthetic-credential-marker", 99, 200, 600):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                SearchFailure("synthetic", outcome="failed", dispatched=True, http_status=invalid)

    def test_invalid_transport_status_cannot_export_credential_text(self):
        with self.case() as fixture:
            key = fixture.archive_fixture.keys[ENDPOINT]
            booking = fixture.search.reserve("Synthetic invalid status")
            with self.assertRaises(ValueError) as raised:
                fixture.search._response(booking, key, SimpleNamespace(status_code=key), b"")
            self.assertNotIn(key, str(raised.exception))

    def test_mutated_failure_status_cannot_poison_activity_or_rollback_charge(self):
        with self.case() as fixture:
            key = fixture.archive_fixture.keys[ENDPOINT]
            failure = SearchFailure(key, outcome="failed", dispatched=True, http_status=402)
            failure.http_status = key
            with patch.object(WebSearch, "_response", side_effect=failure):
                run = self.failed_run(fixture, 402)
            self.assertEqual(fixture.search.read_state()["ledger"][0]["status"], "failed")
            self.assertFalse(any("HTTP" in event["summary"] for event in run["events"]))

    def test_status_matching_transport_or_current_credential_is_withheld(self):
        with self.case() as fixture:
            key = "402"
            booking = fixture.search.reserve("Synthetic numeric credential")
            with self.assertRaises(SearchFailure) as raised:
                fixture.search._response(booking, key, httpx.Response(402), b"")
            self.assertIsNone(raised.exception.http_status)
            self.assertNotIn(key, str(raised.exception))
        original = research_stages.safe_stage_content

        def rotated(value, config, **kwargs):
            if value == "Hosted search returned HTTP 402. No automatic retry was attempted.":
                # Rotate during the real diagnostic check, without leaving a
                # short key to collide with unrelated run IDs or timestamps.
                with patch.dict(fixture.archive_fixture.keys, {ENDPOINT: "402"}):
                    return original(value, config, **kwargs)
            return original(value, config, **kwargs)

        with self.case() as fixture, patch.object(research_stages, "safe_stage_content", side_effect=rotated):
            run = self.failed_run(fixture, 402)
            failed = [event for event in run["events"] if event["kind"] == "acquisition_failed"]
            self.assertEqual([event["summary"] for event in failed], [EVENTS["acquisition_failed"]])

    def test_unavailable_diagnostic_credentials_do_not_rollback_accounting(self):
        original = research_stages.safe_stage_content

        def unavailable(value, config, **kwargs):
            if isinstance(value, str) and value.startswith("Hosted search returned HTTP"):
                raise OSError("synthetic credential store unavailable")
            return original(value, config, **kwargs)

        with self.case() as fixture, patch.object(research_stages, "safe_stage_content", side_effect=unavailable):
            run = self.failed_run(fixture, 402)
            self.assertFalse(any("HTTP" in event["summary"] for event in run["events"]))
            self.assertEqual(fixture.search.read_state()["ledger"][0]["status"], "failed")


if __name__ == "__main__":
    unittest.main()
