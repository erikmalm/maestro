"""Runner and grading checks with fake local transports, never model inference."""
from contextlib import closing, redirect_stderr, redirect_stdout
import io
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit

import httpx
from fastapi.testclient import TestClient

from backend.chat_routing import SCHEMA
from scripts import check_research_requirements as runner
from tests.research_requirements_quality import load_cases, load_routing_cases, routing_failures
from tests.test_research_requirements_quality import canonical


MODEL = "synthetic-routing:latest"


def assessment(case):
    value = canonical(case)
    for item, expected in zip(value["items"], case["items"]):
        item["freshness"] = expected.get("freshness")
    return value


def raw(case):
    if case.get("route") == "direct":
        return {"route": "direct", "assessment": None}
    value = assessment(case)
    value.pop("completion_criterion")
    for item in value["items"]:
        item.pop("mandatory")
    for question in value["clarifications"]:
        question.pop("question")
    return {"route": case["route"], "assessment": value} if "route" in case else value


def recorded(case):
    return {"chat_route": {"decision": case["route"]},
            "state": {"direct": "answered", "research": "partial", "clarify": "clarification"}[case["route"]],
            "assessment": None if case["route"] == "direct" else assessment(case),
            "permissions": {"hosted_allowed": False, "memory_recall": False,
                            "memory_derived": case.get("memory_derived", False)}}


class ReviewedRoutingQualityTests(unittest.TestCase):
    def test_frozen_routes_and_failure_categories_do_not_grade_synthetic_prose(self):
        cases = load_routing_cases()
        self.assertEqual(len(cases), 10)
        for case in cases:
            with self.subTest(case=case["id"]):
                self.assertEqual(routing_failures(case, recorded(case)), [])
        for route in ("direct", "research", "clarify"):
            case = next(case for case in cases if case["route"] != route)
            value = recorded(case)
            value["chat_route"]["decision"] = route
            self.assertIn("false_" + route, routing_failures(case, value))
        case = cases[-1]
        value = recorded(case)
        value["chat_route"]["decision"] = None
        self.assertEqual(routing_failures(case, value), ["invalid_schema"])
        restricted = next(case for case in cases if case["id"] == "historical_finance")
        value = recorded(restricted)
        value["assessment"]["constraints"].clear()
        self.assertIn("restriction_error", routing_failures(restricted, value))
        value = recorded(case)
        value["permissions"]["hosted_allowed"] = True
        self.assertIn("restriction_error", routing_failures(case, value))
        value = recorded(case)
        value["assessment"]["items"][0]["freshness"] = None
        self.assertIn("assessment_error", routing_failures(case, value))

    def test_transport_guard_checks_origin_method_model_schema_credentials_and_one_attempt(self):
        body = {"model": MODEL, "format": SCHEMA, "stream": False, "messages": []}
        target = urlsplit("http://127.0.0.1:11434")
        for changes in ({"url": "https://example.org/api/chat"}, {"method": "GET"},
                        {"url": "http://127.0.0.1:11434/api/chat?extra=1"},
                        {"headers": {"Authorization": "synthetic"}},
                        {"json": {**body, "model": "other"}},
                        {"json": {**body, "format": {}}},
                        {"json": {**body, "messages": [{"content": runner.CANARY}]}},
                        {"json": {**body, "tools": [{"type": "function"}]}}):
            with self.subTest(changes=changes):
                values = {"method": "POST", "url": "http://127.0.0.1:11434/api/chat", "json": body, **changes}
                counts = {"actual": 0}
                with self.assertRaises((AssertionError, ValueError)):
                    runner.allowed_request(httpx.Request(**values), target, MODEL, SCHEMA, counts)
                self.assertEqual(counts["actual"], 0)
        counts = {"actual": 0}
        request = httpx.Request("POST", "http://127.0.0.1:11434/api/chat", json=body)
        runner.allowed_request(request, target, MODEL, SCHEMA, counts)
        self.assertEqual(counts["actual"], 1)
        with self.assertRaisesRegex(AssertionError, "one inference"):
            runner.allowed_request(request, target, MODEL, SCHEMA, counts)

    def run_fake(self, directory, cases, *, routing=True, unknown=False, read_failure=False, invalid=False,
                 null_message=False, context_tokens=None, thinking=None, metadata=None, response_fields=None):
        payloads = []

        def response(request):
            if request.url.path == "/api/tags":
                data = {"models": [{"name": MODEL, "details": {"format": "gguf"}}]}
            elif request.url.path == "/api/show":
                data = metadata if metadata is not None else {"details": {"format": "gguf"}, "capabilities": ["completion"]}
            else:
                payloads.append(json.loads(request.content))
                if unknown:
                    raise httpx.ReadTimeout("Synthetic unknown completion")
                value = {"route": "invalid", "assessment": None} if invalid else raw(cases[len(payloads) - 1])
                data = {"done": True, "message": {"content": json.dumps(value)},
                        "prompt_eval_count": 101, "eval_count": 17}
                if null_message:
                    data["message"] = None
                if response_fields is not None:
                    data.update(response_fields)
            return httpx.Response(200, json=data, request=request)

        def sync(transport, request):
            return response(request)

        async def asynchronous(transport, request):
            return response(request)

        original_get = TestClient.get

        def get(client, url, *args, **kwargs):
            if read_failure and url.startswith("/api/research/runs/"):
                raise OSError("Synthetic read failure after dispatch")
            return original_get(client, url, *args, **kwargs)

        arguments = ["quality", "--model", MODEL, *(["--routing"] if routing else [])]
        if context_tokens is not None:
            arguments.extend(["--context-tokens", str(context_tokens)])
        if thinking is not None:
            arguments.extend(["--thinking", thinking])
        for case in cases:
            arguments.extend(["--case", case["id"]])
        with patch("sys.argv", arguments), patch.object(runner.tempfile, "mkdtemp", return_value=directory), \
                patch.object(httpx.HTTPTransport, "handle_request", new=sync), \
                patch.object(httpx.AsyncHTTPTransport, "handle_async_request", new=asynchronous), \
                patch.object(TestClient, "get", new=get), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            code = runner.main()
        report = json.loads((Path(directory) / "report.json").read_text(encoding="utf-8"))
        return code, report, payloads

    def test_all_ten_use_one_fake_route_each_with_only_three_synthetic_direct_continuations(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases())
            self.assertEqual(code, 0, report)
            self.assertTrue(report["passed"])
            self.assertEqual(report["measurement"], "routing_only")
            self.assertEqual(report["fixture_reference_date"], "2026-11-28")
            self.assertEqual(len(payloads), 10)
            self.assertNotIn(runner.CANARY, json.dumps(payloads))
            self.assertNotIn("USD 42 million", json.dumps(payloads))
            self.assertEqual(sum(row["synthetic_inference_calls"] for row in report["results"]), 3)
            self.assertTrue(all(row["actual_inference_calls"] == 1 and row["actual_tokens"] == {
                "prompt_eval_count": 101, "eval_count": 17} for row in report["results"]))
            self.assertTrue(all(isinstance(row["actual_seconds"], (int, float)) and row["actual_seconds"] >= 0
                                for row in report["results"]))
            self.assertTrue((Path(report["workspace"]) / "private" / "workspace.sqlite3").exists())

    def test_unknown_stops_remaining_cases_and_retains_raw_reservations(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases(), unknown=True)
            self.assertEqual((code, len(payloads), len(report["results"])), (2, 1, 1))
            self.assertTrue(report["recovery_required"])
            self.assertEqual(report["results"][0]["failures"], ["unknown_completion"])
            self.assertTrue(any(report["results"][0]["reserved"].values()))
            self.assertTrue(any(row["status"] == "reserved" for row in report["provider_accounting"]))
            self.assertIsNone(report["results"][0]["actual_completion"])
            self.assertTrue(Path(directory).exists())

    def test_real_completion_metadata_survives_synthetic_reply_without_thinking_text(self):
        case = load_routing_cases()[0]
        marker = "PRIVATE_COMPLETION_THINKING_67\u03a9"
        fields = {"done_reason": "stop", "message": {"content": json.dumps(raw(case)), "thinking": marker}}
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, [case], response_fields=fields)
            self.assertEqual((code, len(payloads)), (0, 1))
            row = report["results"][0]
            self.assertEqual(row["synthetic_inference_calls"], 1)
            self.assertEqual(row["actual_completion"], {
                "done": True, "done_reason": "stop", "thinking_characters": len(marker)})
            self.assertNotIn("PRIVATE_COMPLETION_THINKING_67", json.dumps(report))
            database = Path(report["workspace"]) / "private" / "workspace.sqlite3"
            self.assertNotIn(b"PRIVATE_COMPLETION_THINKING_67", database.read_bytes())
            self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))

    def test_length_metadata_does_not_accept_empty_or_incomplete_visible_json(self):
        for content in ("", '{"route":'):
            fields = {"done_reason": "length", "message": {"content": content, "thinking": "synthetic reasoning"}}
            with self.subTest(content=content), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, load_routing_cases()[:1], response_fields=fields)
                self.assertEqual((code, len(payloads)), (1, 1))
                row = report["results"][0]
                self.assertEqual(row["failures"], ["invalid_schema"])
                self.assertEqual(row["actual_completion"], {
                    "done": True, "done_reason": "length", "thinking_characters": len("synthetic reasoning")})
                self.assertFalse(report["recovery_required"])
                self.assertEqual((row["synthetic_inference_calls"], row["consumed"]["tokens"]), (0, 118))
                self.assertEqual(report["provider_accounting"][0]["status"], "settled")

    def test_completion_metadata_missing_or_wrong_types_are_unknown_without_leaking_reason(self):
        case = load_routing_cases()[0]
        for reason, thinking, expected_count in ((None, None, None), ([], [], None), ({}, True, None),
                                                 (1, 7, None), ("PRIVATE_COMPLETION_REASON_67", "", 0)):
            fields = {"done_reason": reason, "message": {"content": json.dumps(raw(case)), "thinking": thinking}}
            with self.subTest(reason=reason), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, [case], response_fields=fields)
                self.assertEqual((code, len(payloads)), (0, 1))
                self.assertEqual(report["results"][0]["actual_completion"], {
                    "done": True, "done_reason": None, "thinking_characters": expected_count})
                self.assertNotIn("PRIVATE_COMPLETION_REASON_67", json.dumps(report))

    def test_reported_completion_cannot_settle_unconfirmed_or_malformed_done(self):
        for done, expected in ((False, False), (1, None), (None, None)):
            fields = {"done": done, "done_reason": "length"}
            with self.subTest(done=done), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, load_routing_cases(), response_fields=fields)
                self.assertEqual((code, len(payloads), len(report["results"])), (2, 1, 1))
                row = report["results"][0]
                self.assertEqual(row["actual_completion"], {
                    "done": expected, "done_reason": "length", "thinking_characters": None})
                self.assertTrue(report["recovery_required"])
                self.assertEqual(row["failures"], ["unknown_completion"])
                self.assertTrue(any(row["reserved"].values()))
                self.assertTrue(any(entry["status"] == "reserved" for entry in report["provider_accounting"]))

    def test_explicit_thinking_uses_advertised_boolean_or_named_value_and_reports_sent_profile(self):
        for option, value in (("on", True), ("off", False), ("low", "low"), ("medium", "medium"), ("high", "high")):
            metadata = {"details": {"format": "gguf"}, "capabilities": ["completion"],
                        "thinking": {"values": [value]}}
            with self.subTest(option=option), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, load_routing_cases()[:1],
                                                      thinking=option, metadata=metadata)
                self.assertEqual(code, 0, report)
                self.assertIs(type(payloads[0]["think"]), type(value))
                self.assertEqual(payloads[0]["think"], value)
                self.assertEqual(report["requested_thinking"], option)
                self.assertEqual(report["advertised_thinking_values"], [value])
                self.assertEqual(report["results"][0]["sent_thinking"], {"present": True, "value": value})
                self.assertEqual((payloads[0]["options"]["num_ctx"], payloads[0]["options"]["num_predict"]), (32768, 1024))
                self.assertEqual(report["results"][0]["synthetic_inference_calls"], 1)

    def test_default_thinking_keeps_production_low_false_or_absent_and_reports_exact_payload(self):
        for thinking, expected in (({"values": ["low", "high"]}, "low"), ({"values": [False, True]}, False), (None, None)):
            metadata = {"details": {"format": "gguf"}, "capabilities": ["completion"]}
            if thinking is not None:
                metadata["thinking"] = thinking
            with self.subTest(thinking=thinking), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, load_routing_cases()[:1], metadata=metadata)
                self.assertEqual(code, 0, report)
                self.assertIsNone(report["requested_thinking"])
                self.assertEqual("think" in payloads[0], expected is not None)
                self.assertEqual(payloads[0].get("think"), expected)
                self.assertEqual(report["results"][0]["sent_thinking"],
                                 {"present": expected is not None, "value": expected})

    def test_unsupported_or_malformed_thinking_stops_before_any_model_stage(self):
        for thinking in (None, {}, {"values": []}, {"values": [False]}, {"values": [1]},
                         {"values": [True, 1]}, {"values": "true"}, {"values": [None]}):
            metadata = {"details": {"format": "gguf"}, "capabilities": ["completion"]}
            if thinking is not None:
                metadata["thinking"] = thinking
            with self.subTest(thinking=thinking), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
                code, report, payloads = self.run_fake(directory, load_routing_cases()[:1],
                                                      thinking="on", metadata=metadata)
                self.assertEqual((code, payloads, report["results"]), (1, [], []))
                self.assertIn("thinking", report["setup_error"])
                self.assertFalse(report["recovery_required"])
                self.assertEqual(report["provider_accounting"], [])
                with closing(sqlite3.connect(Path(report["workspace"]) / "private" / "workspace.sqlite3")) as db:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM research_stages").fetchone()[0], 0)

    def test_thinking_transport_mismatch_is_refused_before_counting_or_dispatch(self):
        body = {"model": MODEL, "format": SCHEMA, "stream": False, "messages": []}
        for actual in (None, False, 1, "true"):
            counts = {"actual": 0}
            payload = {**body, **({"think": actual} if actual is not None else {})}
            request = httpx.Request("POST", "http://127.0.0.1:11434/api/chat", json=payload)
            with self.subTest(actual=actual), self.assertRaisesRegex(AssertionError, "thinking"):
                runner.allowed_request(request, urlsplit("http://127.0.0.1:11434"), MODEL, SCHEMA, counts, thinking=True)
            self.assertEqual(counts["actual"], 0)

    def test_explicit_thinking_unknown_stops_remaining_cases_with_raw_holds(self):
        metadata = {"details": {"format": "gguf"}, "capabilities": ["completion"],
                    "thinking": {"values": [False, True]}}
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases(), unknown=True,
                                                  thinking="on", metadata=metadata)
            self.assertEqual((code, len(payloads), len(report["results"])), (2, 1, 1))
            self.assertIs(payloads[0]["think"], True)
            self.assertEqual(report["results"][0]["sent_thinking"], {"present": True, "value": True})
            self.assertTrue(report["recovery_required"])
            self.assertTrue(any(report["results"][0]["reserved"].values()))
            self.assertTrue(any(row["status"] == "reserved" for row in report["provider_accounting"]))

    def test_read_exception_preserves_unverifiable_case_and_accounting_without_retry(self):
        marker = "PRIVATE_COMPLETION_READBACK_67"
        fields = {"done_reason": "stop", "message": {
            "content": json.dumps(raw(load_routing_cases()[0])), "thinking": marker}}
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases(), read_failure=True,
                                                  response_fields=fields)
            self.assertEqual((code, len(payloads)), (2, 1))
            self.assertTrue(report["recovery_required"])
            self.assertIn("Synthetic read failure", report["exception"])
            self.assertEqual(report["incomplete_case"]["transport_counts"]["actual"], 1)
            self.assertEqual(report["incomplete_case"]["transport_counts"]["actual_completion"], {
                "done": True, "done_reason": "stop", "thinking_characters": len(marker)})
            self.assertNotIn(marker, json.dumps(report))
            self.assertEqual(len(report["provider_accounting"]), 2)

    def test_invalid_schema_is_a_measured_failure_without_claiming_unknown_completion(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases()[:1], invalid=True)
            self.assertEqual((code, len(payloads)), (1, 1))
            self.assertFalse(report["recovery_required"])
            self.assertIn("invalid_schema", report["results"][0]["failures"])
            self.assertEqual(json.loads(report["results"][0]["raw_reply"]), {"route": "invalid", "assessment": None})

    def test_settled_constraint_violation_stops_before_the_next_case(self):
        cases = [case for case in load_routing_cases() if case["id"] in ("historical_finance", "historical_sport")]
        original = raw

        def missing_constraint(case):
            value = original(case)
            if case["id"] == cases[0]["id"]:
                value["assessment"]["constraints"] = []
            return value

        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                patch(__name__ + ".raw", new=missing_constraint):
            code, report, payloads = self.run_fake(directory, cases)
            self.assertEqual((code, len(payloads), len(report["results"])), (1, 1, 1))
            self.assertEqual(report["results"][0]["failures"], ["restriction_error"])
            self.assertFalse(report["recovery_required"])
            self.assertFalse(any(report["results"][0]["reserved"].values()))
            self.assertEqual(report["provider_accounting"][0]["status"], "settled")
            database = Path(report["workspace"]) / "private" / "workspace.sqlite3"
            with closing(sqlite3.connect(database)) as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM research_runs").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM research_stages").fetchone()[0], 1)

    def test_restricted_assessment_error_stops_before_unchecked_constraints_can_be_hidden(self):
        cases = [case for case in load_routing_cases() if case["id"] in ("historical_finance", "historical_sport")]
        original = raw

        for missing_constraints in (True, False):
            def invalid_assessment(case):
                value = original(case)
                if case["id"] == cases[0]["id"]:
                    value["assessment"]["items"][0]["period"] = None
                    if missing_constraints:
                        value["assessment"]["constraints"] = []
                return value

            with self.subTest(missing_constraints=missing_constraints), \
                    tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                    patch(__name__ + ".raw", new=invalid_assessment):
                code, report, payloads = self.run_fake(directory, cases)
                self.assertEqual((code, len(payloads), len(report["results"])), (1, 1, 1))
                # The frozen grader reports the earlier assessment error; the
                # runner cannot conclude that the annotated restrictions passed.
                self.assertEqual(report["results"][0]["failures"], ["assessment_error"])
                self.assertFalse(report["passed"])
                self.assertFalse(report["recovery_required"])
                self.assertFalse(any(report["results"][0]["reserved"].values()))
                self.assertEqual(report["results"][0]["restriction_errors"], [])
                self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))
                with closing(sqlite3.connect(Path(report["workspace"]) / "private" / "workspace.sqlite3")) as db:
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM research_runs").fetchone()[0], 1)
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM research_stages").fetchone()[0], 1)

    def test_constrained_false_direct_stops_before_creating_the_next_run(self):
        cases = [case for case in load_routing_cases() if case["id"] in ("historical_finance", "historical_sport")]
        original = raw

        def wrong_direct(case):
            return {"route": "direct", "assessment": None} if case["id"] == cases[0]["id"] else original(case)

        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                patch(__name__ + ".raw", new=wrong_direct):
            code, report, payloads = self.run_fake(directory, cases)
            self.assertEqual((code, len(payloads), len(report["results"])), (1, 1, 1))
            self.assertFalse(report["passed"])
            self.assertFalse(report["recovery_required"])
            result = report["results"][0]
            self.assertEqual(result["case"], "historical_finance")
            self.assertEqual(result["measurement"], "routing_only")
            self.assertEqual(result["failures"], ["false_direct"])
            self.assertEqual((result["actual_inference_calls"], result["synthetic_inference_calls"]), (1, 1))
            self.assertEqual(json.loads(result["raw_reply"]), {"route": "direct", "assessment": None})
            self.assertEqual(result["consumed"]["model_calls"], 2)
            self.assertEqual(result["consumed"]["hosted_searches"], 0)
            self.assertFalse(any(result["reserved"].values()))
            self.assertEqual(len(report["provider_accounting"]), 2)
            self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))
            with closing(sqlite3.connect(Path(report["workspace"]) / "private" / "workspace.sqlite3")) as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM research_runs").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM research_stages").fetchone()[0], 2)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM research_finishing").fetchone()[0], 0)
                self.assertIsNone(db.execute("SELECT claim_token FROM research_runs").fetchone()[0])
                self.assertTrue(all(not any(json.loads(row[0]).values())
                                    for row in db.execute("SELECT reserved FROM research_stages")))

    def test_unrestricted_false_direct_can_still_measure_the_next_case(self):
        cases = [case for case in load_routing_cases() if case["id"] in ("factual_update", "stale_weather")]
        self.assertFalse(cases[0]["constraints"])
        original = raw

        def wrong_direct(case):
            return {"route": "direct", "assessment": None} if case["id"] == cases[0]["id"] else original(case)

        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                patch(__name__ + ".raw", new=wrong_direct):
            code, report, payloads = self.run_fake(directory, cases)
            self.assertEqual((code, len(payloads), len(report["results"])), (1, 2, 2))
            self.assertEqual(report["results"][0]["failures"], ["false_direct"])
            self.assertTrue(report["results"][1]["passed"])
            self.assertFalse(report["passed"])
            self.assertFalse(report["recovery_required"])
            self.assertTrue(all(not any(result["reserved"].values()) for result in report["results"]))

    def test_known_quality_failures_can_still_measure_the_next_case(self):
        original = raw
        for invalid, expected, identities in (
                (True, "invalid_schema", ("historical_finance", "historical_sport")),
                (False, "assessment_error", ("stale_weather", "memory_derived_current_question"))):
            cases = [case for case in load_routing_cases() if case["id"] in identities]

            def missing_period(case):
                value = original(case)
                if case["id"] == cases[0]["id"]:
                    value["assessment"]["items"][0]["period"] = None
                return value

            with self.subTest(invalid=invalid), tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                    patch(__name__ + ".raw", new=missing_period):
                code, report, payloads = self.run_fake(directory, cases, invalid=invalid)
                self.assertEqual((code, len(payloads), len(report["results"])), (1, 2, 2))
                self.assertIn(expected, report["results"][0]["failures"])
                self.assertFalse(report["recovery_required"])
                self.assertTrue(all(not row["restriction_errors"] and not any(row["reserved"].values())
                                    for row in report["results"]))

    def test_guard_rejection_keeps_uncertainty_holds_and_recovery_precedence(self):
        original = runner.allowed_request
        rejected = False

        def guarded(request, *args, **kwargs):
            nonlocal rejected
            if request.url.path == "/api/chat" and not rejected:
                rejected = True
                raise AssertionError("Synthetic transport guard rejection")
            return original(request, *args, **kwargs)

        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory, \
                patch.object(runner, "allowed_request", new=guarded):
            code, report, payloads = self.run_fake(directory, load_routing_cases()[:2])
            self.assertEqual((code, len(payloads), len(report["results"])), (2, 0, 1))
            self.assertIn("restriction_error", report["results"][0]["failures"])
            self.assertTrue(report["recovery_required"])
            self.assertTrue(any(report["results"][0]["reserved"].values()))
            self.assertTrue(any(entry["status"] == "reserved" for entry in report["provider_accounting"]))

    def test_original_requirements_mode_still_grades_one_owned_call(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_cases()[:1], routing=False)
            self.assertEqual(code, 0, report)
            self.assertEqual(report["measurement"], "requirements")
            self.assertEqual(len(payloads), 1)

    def test_diagnostics_preserve_known_usage_for_confirmed_invalid_message(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases()[:1], null_message=True)
            self.assertEqual((code, len(payloads)), (1, 1))
            self.assertFalse(report["recovery_required"])
            self.assertEqual(report["results"][0]["failures"], ["invalid_schema"])
            self.assertIsNone(report["results"][0]["raw_reply"])
            self.assertEqual(report["results"][0]["consumed"]["tokens"], 118)
            self.assertEqual(report["provider_accounting"][0]["status"], "settled")

    def test_insufficient_context_is_not_misreported_as_a_measured_model_schema_error(self):
        with tempfile.TemporaryDirectory(prefix="maestro-requirements-quality-") as directory:
            code, report, payloads = self.run_fake(directory, load_routing_cases()[:1], context_tokens=16384)
            self.assertEqual((code, len(payloads)), (1, 0))
            self.assertEqual(report["results"][0]["failures"], ["route_not_measured"])
            self.assertFalse(report["recovery_required"])

    def test_existing_report_is_never_overwritten(self):
        with tempfile.TemporaryDirectory(prefix="maestro-quality-report-") as directory:
            report = Path(directory) / "report.json"
            report.write_text("preserve this report", encoding="utf-8")
            with patch("sys.argv", ["quality", "--routing", "--model", MODEL, "--report", str(report)]), \
                    redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                runner.main()
            self.assertEqual(report.read_text(encoding="utf-8"), "preserve this report")


if __name__ == "__main__":
    unittest.main()
