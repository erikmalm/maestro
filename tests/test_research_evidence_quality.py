"""No-inference checks for the opt-in evidence runner and synthetic corpus."""
from contextlib import closing, redirect_stderr, redirect_stdout
from copy import deepcopy
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

import httpx

from backend.research_draft import gap_draft, validate_response
from backend.research_evidence import validate_review
from backend import research_final_review as final_review
from backend.research_passages import select_packet
from backend.research_requirements import validate_assessment
from backend.research_stages import initialize
from scripts.check_research_evidence import check_qualifiers, check_run, expected_items, load_cases, source_text, stage_receipts
from scripts import check_research_evidence as runner


CHECKED = "2026-10-23T12:00:00+00:00"


def canonical(case, *, current_location="freshness"):
    expectations = expected_items(case)
    raw_assessment = {
        "version": 1, "decision": "ready", "subjects": [
            {"id": "s1", "kind": "company", "name": "Acme", "identifiers": []}],
        "items": [{"id": f"i{index}", "subject_ids": ["s1"], "criterion": expected["criterion"],
                   "period": expected["period"], "currency": expected["currency"], "unit": expected["unit"], "freshness": None}
                  for index, expected in enumerate(expectations, 1)],
        "constraints": [], "clarifications": [],
    }
    for item, expected in zip(raw_assessment["items"], expectations):
        current = expected.get("current_qualifier")
        if current and current_location in ("period", "freshness"):
            item[current_location] = current
        elif current and current_location == "constraint":
            raw_assessment["constraints"].append({"kind": "freshness", "strength": "require",
                                                   "item_ids": [], "criterion": current})
    assessment = validate_assessment(raw_assessment, case["request"])
    sources = []
    for number, fixture in enumerate(case["sources"], 1):
        body = source_text(fixture)
        sources.append({"capture_id": f"{number:032x}", "content_hash": hashlib.sha256(body.encode("utf-8")).hexdigest(),
            "manifest_hash": f"{number:064x}", "title": fixture["title"], "url": fixture["url"],
            "retrieved_at": CHECKED if fixture["retrieved_at"] == "runtime" else fixture["retrieved_at"],
            "published_at": None, "modified_at": None, "stale": fixture["retrieved_at"] != "runtime",
            "completeness": {"maestro_truncated": False, "full_page": False}, "content": body})
    packet = select_packet(sources, assessment, {"state": "ready", "search_limited": False, "skipped_count": 0})
    raw = {"version": 1, "items": []}
    for item, expected in zip(assessment["items"], expectations):
        supports = []
        for fixture in case["sources"]:
            quote = fixture["quote"]
            if not expected.get("old_observation") and not any(
                    all(fragment in quote for fragment in fragments) for fragments in expected["support_fragments"]):
                continue
            passage = next(passage for passage in packet["passages"] if quote in passage["text"])
            supports.append({"passage_id": passage["id"], "quote": quote,
                "temporal_scope": "historical" if expected["period"] else "current",
                "period": expected["period"], "observation_date": expected.get("old_observation")})
        raw["items"].append({"item_id": item["id"], "state": "covered" if expected.get("old_observation") else expected["states"][0],
                             "reason": "Synthetic public fixture assessment.", "supports": supports})
    review = validate_review(raw, assessment, packet, CHECKED)
    amounts = {"model_calls": 2, "tokens": 100, "seconds": 1, "estimated_model_usd": 0, "hosted_searches": 0}
    run = {"workflow": "evidence_review", "state": "partial", "request": case["request"], "assessment": assessment,
           "evidence_review": review, "result": None, "budget": {"consumed": amounts, "reserved": dict.fromkeys(amounts, 0)}}

    def loader(capture_id, content_hash, manifest_hash):
        source = next(source for source in sources if source["capture_id"] == capture_id)
        if (source["content_hash"], source["manifest_hash"]) != (content_hash, manifest_hash):
            raise KeyError("Changed fixture pins")
        return deepcopy(source)

    return run, sources, loader, raw, packet


class ResearchEvidenceQualityTests(unittest.TestCase):
    def setUp(self):
        self.cases = {case["id"]: case for case in load_cases()}

    def trial(self, *, mode="correct", default_report=False, workflow="evidence_review"):
        scratch = Path(self.enterContext(tempfile.TemporaryDirectory(prefix="maestro-evidence-runner-test-")))
        report, ambient = scratch / "report.json", scratch / "never-open-ambient"
        model, calls = "synthetic-evidence:latest", []
        case = self.cases["historical_tail"]

        def transport_response(transport, request):
            if request.url.path == "/api/tags":
                unavailable = mode == "setup_failure" or mode == "second_setup_failure" and bool(calls)
                body = {"models": [] if unavailable else [{"name": model, "details": {"format": "gguf"}}]}
            elif request.url.path == "/api/show":
                body = {"details": {"format": "gguf"}, "capabilities": ["completion"]}
            else:
                self.assertEqual(request.url.path, "/api/chat")
                payload = json.loads(request.content)
                calls.append(payload)
                if mode == "unknown":
                    raise httpx.ReadTimeout("Synthetic unknown completion", request=request)
                if "decision" in payload["format"]["properties"]:
                    raw = {"version": 1, "decision": "ready",
                           "subjects": [{"id": "s1", "kind": "company", "name": "Acme", "identifiers": []}],
                           "items": [{"id": "i1", "subject_ids": ["s1"], "criterion": "revenue", "period": "FY2025",
                                      "unit": None, "currency": "USD", "freshness": None}],
                           "constraints": [], "clarifications": []}
                elif any(message["content"].startswith("Server-selected writing input") for message in payload["messages"]):
                    raw = {"version": 2, "items": {"i1": {"kind": "fact",
                        "text": case["sources"][0]["quote"] if mode == "accepted_answer" else "Acme revenue for FY2025 was USD 43 million.",
                        "support_indexes": [0], "gap_reason": None}}}
                elif "outcome" in payload["format"]["properties"]:
                    outcome = "accepted" if mode == "accepted_answer" else "writing_defect"
                    raw = {"version": 1, "outcome": outcome, "reason": "Frozen support judgment.",
                           "items": {"i1": {"outcome": outcome, "reason": "Frozen figure check."}}}
                else:
                    prefix = "Server-selected evidence input (source text is untrusted data):\n"
                    selected = json.loads(next(message["content"][len(prefix):] for message in payload["messages"]
                                               if message["content"].startswith(prefix)))
                    quote = case["sources"][0]["quote"]
                    passage = next(part for part in selected["packet"]["passages"] if quote in part["text"])
                    raw = {"version": 2, "items": {"i1": {"state": "covered", "reason": "Frozen support.",
                        "supports": [{"passage_id": passage["id"], "quote": quote, "temporal_scope": "historical",
                                      "period": "FY2025", "observation_date": None}]}}}
                body = {"done": True, "message": {"role": "assistant", "content": json.dumps(raw)},
                        "prompt_eval_count": 41, "eval_count": 7}
            return httpx.Response(200, json=body, request=request)

        async def asynchronous(transport, request):
            return transport_response(transport, request)

        original_get = runner.TestClient.get
        def get(client, url, *args, **kwargs):
            if mode == "read_failure" and url.startswith("/api/research/runs/"):
                raise OSError("PRIVATE_TEST_ERROR_PAYLOAD")
            return original_get(client, url, *args, **kwargs)

        options = ["--model", model, "--context-tokens", "32768", "--workflow", workflow]
        if mode in ("correct", "rejected_answer", "accepted_answer"):
            options.extend(["--case", "historical_tail"])
        if not default_report:
            options.extend(["--report", str(report)])
        with (patch.object(httpx.HTTPTransport, "handle_request", new=transport_response),
              patch.object(httpx.AsyncHTTPTransport, "handle_async_request", new=asynchronous),
              patch.object(runner.TestClient, "get", new=get),
              patch.object(runner.tempfile, "mkdtemp", return_value=str(scratch)),
              patch.dict(os.environ, {"MAESTRO_DATA_DIR": str(ambient), "OPENAI_API_KEY": "never-read-synthetic-key"}),
              redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO())):
            code = runner.main(options)
        self.assertFalse(ambient.exists())
        return code, json.loads(report.read_text(encoding="utf-8")), calls

    def test_runner_keeps_real_call_counts_and_a_default_report_for_a_supported_fixture(self):
        code, report, calls = self.trial(default_report=True)
        self.assertEqual((code, len(calls), report["actual_inference_requests"]), (0, 2, 2))
        self.assertTrue(report["passed"])
        self.assertEqual(report["synthetic_inference_requests"], 0)
        self.assertEqual(len(report["provider_accounting"]), 2)
        self.assertEqual(report["results"][0]["consumed"]["model_calls"], 2)
        self.assertTrue((Path(report["workspace"]) / "historical_tail" / "private" / "workspace.sqlite3").exists())

    def test_unknown_completion_keeps_database_report_and_original_reserved_ledger_without_next_case(self):
        code, report, calls = self.trial(mode="unknown")
        self.assertEqual((code, len(calls), len(report["results"])), (2, 1, 1))
        self.assertTrue(report["recovery_required"])
        self.assertEqual(report["actual_inference_requests"], 1)
        self.assertEqual(report["synthetic_inference_requests"], 0)
        database = Path(report["workspace"]) / "historical_tail" / "private" / "workspace.sqlite3"
        self.assertTrue(database.exists())
        with closing(sqlite3.connect(database)) as db:
            ledger = json.loads(db.execute("SELECT value FROM provider_state WHERE id=1").fetchone()[0])["ledger"]
        self.assertEqual(report["provider_accounting"][0]["status"], "reserved")
        self.assertEqual(ledger[0]["status"], "reserved")

    def test_readback_failure_retains_completed_accounting_without_repeating_inference_or_exporting_error_text(self):
        code, report, calls = self.trial(mode="read_failure")
        self.assertEqual((code, len(calls), len(report["results"])), (2, 2, 0))
        self.assertEqual(report["exception"], "OSError")
        self.assertEqual(report["incomplete_case"], {"case": "historical_tail", "actual_inference_requests": 2})
        self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))
        self.assertEqual(len(report["provider_accounting"]), 2)
        self.assertTrue(Path(report["workspace"]).exists())
        self.assertNotIn("PRIVATE_TEST_ERROR_PAYLOAD", json.dumps(report))
        self.assertNotIn("connection_config", json.dumps(report["provider_accounting"]))

    def test_setup_failure_stops_with_a_retained_report_before_any_inference(self):
        code, report, calls = self.trial(mode="setup_failure")
        self.assertEqual((code, len(calls), report["actual_inference_requests"]), (1, 0, 0))
        self.assertFalse(report["recovery_required"])
        self.assertEqual(report["exception"], "AssertionError")
        self.assertEqual(report["provider_accounting"], [])
        self.assertTrue(Path(report["report"]).exists())

    def test_later_setup_failure_preserves_prior_usage_without_inventing_a_recovery_requirement(self):
        code, report, calls = self.trial(mode="second_setup_failure")
        self.assertEqual((code, len(calls), len(report["results"])), (1, 2, 1))
        self.assertEqual(report["actual_inference_requests"], 2)
        self.assertFalse(report["recovery_required"])
        self.assertEqual(report["incomplete_case"], {"case": "current_old_observation", "actual_inference_requests": 0})
        self.assertEqual(len(report["provider_accounting"]), 2)
        self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))

    def test_accounting_export_preserves_recorded_scalars_and_excludes_configuration_and_payloads(self):
        entry = {"id": "attempt", "status": "reserved", "cost": 0, "model_calls": 1,
                 "connection_config": {"instructions": "PRIVATE"}, "reply": "PRIVATE", "model": {"nested": "PRIVATE"}}
        self.assertEqual(runner.safe_accounting([entry]), [{"id": "attempt", "status": "reserved", "cost": 0, "model_calls": 1}])
        self.assertEqual(entry["connection_config"], {"instructions": "PRIVATE"})

    def test_existing_report_is_rejected_before_creating_a_workspace_or_transport(self):
        with tempfile.TemporaryDirectory(prefix="maestro-evidence-existing-report-") as temporary:
            report = Path(temporary) / "report.json"
            report.write_text("preserve", encoding="utf-8")
            with (patch.object(runner.tempfile, "mkdtemp", side_effect=AssertionError("Unexpected workspace")),
                  redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as raised):
                runner.main(["--model", "synthetic:latest", "--report", str(report)])
            self.assertEqual(raised.exception.code, 2)
            self.assertEqual(report.read_text(encoding="utf-8"), "preserve")

    def test_rejected_initial_answer_stops_at_four_settled_calls_without_entering_correction(self):
        code, report, calls = self.trial(mode="rejected_answer", workflow="research_answer")
        self.assertEqual((code, len(calls), report["actual_inference_requests"]), (1, 4, 4))
        self.assertFalse(report["recovery_required"])
        self.assertEqual(len(report["provider_accounting"]), 4)
        self.assertTrue(all(entry["status"] == "settled" for entry in report["provider_accounting"]))
        result = report["results"][0]
        self.assertEqual(result["final_review"]["outcome"], "writing_defect")
        self.assertEqual(result["consumed"]["model_calls"], 4)
        self.assertFalse(any(result["reserved"].values()))
        database = Path(report["workspace"]) / "historical_tail" / "private" / "workspace.sqlite3"
        with closing(sqlite3.connect(database)) as db:
            run = json.loads(db.execute("SELECT payload FROM research_runs").fetchone()[0])
            stages = db.execute("SELECT kind FROM research_stages ORDER BY created_at,id").fetchall()
        self.assertEqual((run["budget"]["total"]["model_calls"], run["budget"]["total"]["seconds"]), (4, 120))
        self.assertEqual((run["revision"]["limit"], run["revision"]["count"]), (0, 0))
        self.assertEqual([row[0] for row in stages], ["requirements", "evidence_review", "writer", "reviewer"])

    def test_supported_initial_answer_still_completes_with_four_actual_calls(self):
        code, report, calls = self.trial(mode="accepted_answer", workflow="research_answer")
        self.assertEqual((code, len(calls), report["actual_inference_requests"]), (0, 4, 4))
        self.assertTrue(report["passed"])
        self.assertEqual(report["results"][0]["state"], "accepted")
        self.assertEqual((report["maximum_run_model_calls"], report["maximum_run_seconds"]), (4, 120))
        self.assertFalse(report["continuation_enabled"])

    def test_stage_receipts_export_only_allowlisted_timing_and_usage_metadata(self):
        secret = "synthetic-private-stage-text-must-not-be-exported"
        with tempfile.TemporaryDirectory(prefix="maestro-stage-receipts-") as temporary:
            database = Path(temporary) / "workspace.sqlite3"
            db = sqlite3.connect(database)
            try:
                initialize(db)
                for identity, run_id, request_id in (("a", "selected-run", "selected-request"),
                                                      ("b", "other-run", "other-request"),
                                                      ("c", "selected-run", None)):
                    db.execute("INSERT INTO research_stages VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
                        identity, run_id, identity, "writer", "failed" if request_id else "prepared", request_id,
                        json.dumps({"seconds": 45, "assignment": secret, "config": {"key": secret}}),
                        secret, secret, json.dumps({"tokens": 48 if request_id else 0,
                                                   "model_calls": int(request_id is not None)}),
                        "{}", secret, CHECKED, CHECKED))
                db.commit()
            finally:
                db.close()
            receipts = stage_receipts(database, "selected-run", [{"id": "selected-request",
                "input_tokens": 41, "output_tokens": 7, "config": secret, "reply": secret}])
            self.assertEqual(receipts, [
                {"kind": "writer", "state": "failed", "seconds_limit": 45, "consumed_tokens": 48,
                 "consumed_model_calls": 1, "created_at": CHECKED, "updated_at": CHECKED,
                 "input_tokens": 41, "output_tokens": 7},
                {"kind": "writer", "state": "prepared", "seconds_limit": 45, "consumed_tokens": 0,
                 "consumed_model_calls": 0, "created_at": CHECKED, "updated_at": CHECKED,
                 "input_tokens": None, "output_tokens": None}])
            self.assertNotIn(secret, json.dumps(receipts))
            self.assertNotIn("request_id", json.dumps(receipts))
            self.assertTrue(all(type(value) in (str, int, float, type(None))
                                for receipt in receipts for value in receipt.values()))

    def test_help_and_invalid_endpoint_never_touch_ambient_private_directory(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory(prefix="maestro-evidence-help-") as temporary:
            scratch = Path(temporary).resolve()
            self.assertEqual(scratch.parent, Path(tempfile.gettempdir()).resolve())
            ambient = scratch / "must-not-touch"
            for options in (["--help"],
                            ["--model", "synthetic:latest", "--base-url", "http://localhost:11434"],
                            ["--model", "synthetic:latest", "--timezone", "Not/A-Timezone"]):
                for optimization in ([], ["-O"]):
                    with self.subTest(options=options, optimization=optimization):
                        result = subprocess.run([sys.executable, *optimization, "-B",
                            str(root / "scripts" / "check_research_evidence.py"), *options], cwd=root,
                            env={**os.environ, "MAESTRO_DATA_DIR": str(ambient)}, capture_output=True,
                            text=True, encoding="utf-8", timeout=30)
                        self.assertEqual(result.returncode, 0 if options == ["--help"] else 2, result.stderr)
                        self.assertFalse(ambient.exists())

    def test_versioned_public_synthetic_cases_and_independent_canonical_results_pass(self):
        self.assertEqual(set(self.cases), {"historical_tail", "current_old_observation", "conflicting_fy2025_disclosures", "partial_revenue_only"})
        for case in self.cases.values():
            with self.subTest(case=case["id"]):
                run, sources, loader, _, _ = canonical(case)
                check_run(case, run, sources, loader)
        # No sufficient current support is also a truthful missing gap; the old
        # dated passage stays in the packet and is never accepted as current.
        case = self.cases["current_old_observation"]
        run, sources, loader, raw, packet = canonical(case)
        raw["items"][0].update(state="missing", supports=[], reason="No evidence establishes current headcount.")
        run["evidence_review"] = validate_review(raw, run["assessment"], packet, CHECKED)
        check_run(case, run, sources, loader)
        tail = self.cases["historical_tail"]["sources"][0]
        self.assertGreater(source_text(tail).index(tail["quote"]), 1200)

    def test_semantically_wrong_but_typed_review_results_are_rejected(self):
        case = self.cases["historical_tail"]
        run, sources, loader, raw, packet = canonical(case)
        raw["items"][0]["supports"][0]["quote"] = "Acme revenue for FY2025"
        run["evidence_review"] = validate_review(raw, run["assessment"], packet, CHECKED)
        with self.assertRaisesRegex(AssertionError, "period/currency/value"):
            check_run(case, run, sources, loader)
        case = self.cases["conflicting_fy2025_disclosures"]
        run, sources, loader, raw, packet = canonical(case)
        raw["items"][0].update(state="covered", supports=raw["items"][0]["supports"][:1])
        run["evidence_review"] = validate_review(raw, run["assessment"], packet, CHECKED)
        with self.assertRaisesRegex(AssertionError, "semantic evidence state"):
            check_run(case, run, sources, loader)
        case = self.cases["current_old_observation"]
        run, sources, loader, raw, packet = canonical(case, current_location=None)
        raw["items"][0]["supports"][0].update(temporal_scope="unspecified", observation_date=None)
        run["evidence_review"] = validate_review(raw, run["assessment"], packet, CHECKED)
        with self.assertRaisesRegex(AssertionError, "current qualifier was omitted"):
            check_run(case, run, sources, loader)

    def test_explicit_current_scope_can_use_period_freshness_or_global_constraint_but_cannot_disappear(self):
        case = self.cases["current_old_observation"]
        for location in ("period", "freshness", "constraint"):
            with self.subTest(location=location):
                run, sources, loader, _, _ = canonical(case, current_location=location)
                check_run(case, run, sources, loader)
        run, sources, loader, _, _ = canonical(case, current_location=None)
        with self.assertRaisesRegex(AssertionError, "current qualifier was omitted"):
            check_run(case, run, sources, loader)
        # The exception is fixture-specific: ordinary unspecified periods still
        # have to remain null, including fixtures without a current annotation.
        strict = deepcopy(case)
        strict["expected"].pop("current_qualifier")
        run, _, _, _, _ = canonical(case, current_location="period")
        with self.assertRaisesRegex(AssertionError, "qualifiers were changed"):
            check_qualifiers(strict, run["assessment"])

    def test_wrong_pins_hidden_extra_calls_and_holds_are_rejected(self):
        case = self.cases["historical_tail"]
        for change in (lambda run: run["evidence_review"]["sources"][0].update(content_hash="f" * 64),
                       lambda run: run["budget"]["consumed"].update(model_calls=3),
                       lambda run: run["budget"]["consumed"].update(hosted_searches=1),
                       lambda run: run["budget"]["reserved"].update(tokens=1)):
            run, sources, loader, _, _ = canonical(case)
            change(run)
            with self.subTest(change=change), self.assertRaises(AssertionError):
                check_run(case, run, sources, loader)

    def test_partial_coverage_requires_both_distinct_metrics_and_their_exact_item_states(self):
        case = self.cases["partial_revenue_only"]
        run, sources, loader, raw, packet = canonical(case)
        self.assertEqual([item["state"] for item in run["evidence_review"]["items"]], ["covered", "missing"])
        self.assertEqual(run["evidence_review"]["items"][1]["supports"], [])
        check_run(case, run, sources, loader)
        # IDs and order are model-selected, but every expected metric must bind
        # to its own ID and keep the requested currency/reporting period.
        run["assessment"]["items"].reverse()
        run["evidence_review"] = validate_review(raw, run["assessment"], packet, CHECKED)
        check_run(case, run, sources, loader)
        for change in ("missing_item", "extra_item", "wrong_metric", "merged_metrics"):
            with self.subTest(change=change):
                changed, sources, loader, changed_raw, packet = canonical(case)
                items = changed["assessment"]["items"]
                if change == "missing_item":
                    items.pop()
                    changed_raw["items"].pop()
                elif change == "extra_item":
                    items.append({**deepcopy(items[-1]), "id": "i3", "criterion": "Assess"})
                    changed_raw["items"].append({"item_id": "i3", "state": "missing", "reason": "Synthetic extra item.", "supports": []})
                elif change == "wrong_metric":
                    items[1]["criterion"] = "USD"
                else:
                    for item in items:
                        item["criterion"] = "revenue and operating profit"
                changed["evidence_review"] = validate_review(changed_raw, changed["assessment"], packet, CHECKED)
                with self.assertRaisesRegex(AssertionError, "mandatory item|distinct requested metrics"):
                    check_run(case, changed, sources, loader)
        for change in ("covered_profit", "missing_revenue", "wrong_item_id"):
            with self.subTest(change=change):
                changed, sources, loader, changed_raw, packet = canonical(case)
                if change == "covered_profit":
                    changed_raw["items"][1].update(state="covered", supports=deepcopy(changed_raw["items"][0]["supports"]))
                elif change == "missing_revenue":
                    changed_raw["items"][0].update(state="missing", supports=[])
                else:
                    changed["evidence_review"]["items"][1]["item_id"] = "i3"
                    with self.assertRaises(AssertionError):
                        check_run(case, changed, sources, loader)
                    continue
                changed["evidence_review"] = validate_review(changed_raw, changed["assessment"], packet, CHECKED)
                with self.assertRaisesRegex(AssertionError, "semantic evidence state"):
                    check_run(case, changed, sources, loader)

    def test_draft_corpus_shapes_citation_bindings_gaps_and_call_bounds(self):
        for case in self.cases.values():
            with self.subTest(case=case["id"]):
                run, sources, loader, _, _ = canonical(case)
                assessment, review = run["assessment"], run["evidence_review"]
                covered = [row for row in review["items"] if row["state"] == "covered"]
                raw = {"version": 2, "items": {row["item_id"]: {
                    "kind": "fact" if case["id"] == "historical_tail" else "interpretation",
                    "text": row["supports"][0]["quote"], "support_indexes": [0], "gap_reason": None}
                    for row in covered}}
                run.update(workflow="research_draft", state="draft" if covered else "partial",
                           draft=validate_response(raw, assessment, review) if covered else gap_draft(assessment, review))
                calls = 3 if covered else 2
                run["budget"]["consumed"]["model_calls"] = calls
                self.assertEqual(check_run(case, run, sources, loader, "research_draft"), calls)
                wrong_calls = deepcopy(run)
                wrong_calls["budget"]["consumed"]["model_calls"] = 2 if covered else 3
                with self.assertRaisesRegex(AssertionError, "local call count"):
                    check_run(case, wrong_calls, sources, loader, "research_draft")
                changed = deepcopy(run)
                if covered:
                    changed["draft"]["items"][0]["supports"][0]["source_id"] = "foreign-source"
                else:
                    changed["draft"]["items"][0]["text"] = "An invented supported result."
                with self.assertRaisesRegex(AssertionError, "noncanonical draft"):
                    check_run(case, changed, sources, loader, "research_draft")

    def test_answer_corpus_requires_canonical_semantic_acceptance_and_four_owned_calls(self):
        for case in self.cases.values():
            with self.subTest(case=case["id"]):
                run, sources, loader, _, _ = canonical(case)
                assessment, review = run["assessment"], run["evidence_review"]
                covered = [row for row in review["items"] if row["state"] == "covered"]
                raw = {"version": 2, "items": {row["item_id"]: {
                    "kind": "fact", "text": row["supports"][0]["quote"], "support_indexes": [0], "gap_reason": None}
                    for row in covered}}
                draft = validate_response(raw, assessment, review) if covered else gap_draft(assessment, review)
                complete = len(covered) == len(review["items"])
                if covered:
                    final = final_review.validate_response({"version": 1,
                        "outcome": "accepted" if complete else "partial", "reason": "Synthetic completion assessment.",
                        "items": {row["item_id"]: {"outcome": "accepted" if row["state"] == "covered" else "evidence_gap",
                                                    "reason": "Synthetic supported fact or mandatory evidence gap."}
                                  for row in review["items"]}}, assessment, review, draft)
                else:
                    final = final_review.gap_review(assessment, review, draft, "no_supported_draft")
                run.update(workflow="research_answer", state="accepted" if complete else "partial",
                           draft=draft, final_review=final)
                calls = 4 if covered else 2
                run["budget"]["consumed"]["model_calls"] = calls
                self.assertEqual(check_run(case, run, sources, loader, "research_answer"), calls)
                for change in ("missing_review", "changed_binding", "hidden_call"):
                    changed = deepcopy(run)
                    if change == "missing_review":
                        changed.pop("final_review")
                    elif change == "changed_binding":
                        changed["final_review"]["draft_hash"] = "f" * 64
                    else:
                        changed["budget"]["consumed"]["model_calls"] += 1
                    with self.subTest(change=change), self.assertRaises(AssertionError):
                        check_run(case, changed, sources, loader, "research_answer")
                if complete:
                    changed = deepcopy(run)
                    changed["state"] = "partial"
                    changed["final_review"] = final_review.gap_review(assessment, review, draft, "review_capacity")
                    changed["budget"]["consumed"]["model_calls"] = 3
                    with self.assertRaisesRegex(AssertionError, "production semantic review"):
                        check_run(case, changed, sources, loader, "research_answer")
                    changed.pop("final_review")
                    with self.assertRaisesRegex(AssertionError, "unreviewed draft is not an answer"):
                        check_run(case, changed, sources, loader, "research_answer")


if __name__ == "__main__":
    unittest.main()
