"""Opt-in real-local evidence quality checks using public synthetic saved sources.

Each case gets a disposable private workspace and sibling archive. No existing
workspace, configuration, credentials, memory or hosted search is used. A case
is attempted once, with at most two local calls (three for drafts, four for reviewed answers). Unknown completion
stops the entire run and requires operator recovery of the original server.
"""
import argparse
from contextlib import ExitStack, closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile
from threading import Lock
import time
from unittest.mock import patch
from urllib.parse import urlsplit
import uuid
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import httpx
from fastapi.testclient import TestClient

from backend import credentials
from backend.context_policy import DEFAULT as ARCHIVE_DEFAULT, SOURCE_BYTES
from backend.memory import MemoryStore
from backend.provider import DEFAULT, Provider, validate_ollama_url
from backend.research_draft import validate_saved_draft
from backend.research_evidence import validate_saved_review
from backend.research_final_review import validate_saved_final_review
from backend.research_passages import validate_packet
from backend.research_requirements import validate_saved_assessment
from backend.web_search import WebSearch


CORPUS = ROOT / "tests" / "fixtures" / "research_evidence_quality.json"


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def safe_accounting(ledger):
    """Keep recovery identities and recorded amounts, excluding prompts/configuration."""
    fields = ("id", "at", "model", "protocol", "kind", "status", "cost", "model_calls",
              "input_tokens", "output_tokens", "research_run_id", "research_stage_id",
              "research_attempt_id", "local_unknown", "research_usage_unknown",
              "background_unknown", "local_recovered", "local_recovered_at")
    return [{key: entry[key] for key in fields if key in entry
             and type(entry[key]) in (str, int, float, bool, type(None))} for entry in ledger]


def stage_receipts(database, run_id, ledger):
    """Read only timing/usage scalars; never load stage prompts or output."""
    entries = {entry["id"]: entry for entry in ledger}
    with closing(sqlite3.connect(Path(database).resolve().as_uri() + "?mode=ro", uri=True)) as db:
        rows = db.execute("SELECT kind,state,json_extract(spec,'$.seconds'),"
                          "json_extract(consumed,'$.tokens'),json_extract(consumed,'$.model_calls'),"
                          "created_at,updated_at,request_id FROM research_stages "
                          "WHERE run_id=? ORDER BY created_at,id", (run_id,)).fetchall()
    result = []
    fields = ("kind", "state", "seconds_limit", "consumed_tokens", "consumed_model_calls", "created_at", "updated_at")
    for *metadata, request_id in rows:
        entry = entries.get(request_id, {})
        result.append({**dict(zip(fields, metadata)),
                       "input_tokens": entry.get("input_tokens"), "output_tokens": entry.get("output_tokens")})
    return result


def source_text(source):
    padding = source.get("padding", {"text": "", "repeat": 0})
    require(type(padding["repeat"]) is int and 0 <= padding["repeat"] <= 100, "Invalid fixture padding")
    content = padding["text"] * padding["repeat"] + source["quote"]
    require(0 < len(content.encode("utf-8")) <= SOURCE_BYTES, "Fixture exceeds saved-source bound")
    return content


def load_cases(path=CORPUS):
    corpus = json.loads(Path(path).read_text(encoding="utf-8"))
    require(type(corpus.get("version")) is int and corpus["version"] in (1, 2), "Unsupported evidence corpus version")
    cases = corpus["cases"]
    require(bool(cases) and len({case["id"] for case in cases}) == len(cases), "Fixture IDs must be unique")
    for case in cases:
        require(re.fullmatch(r"[a-z][a-z0-9_]{0,63}", case["id"]) is not None, "Invalid fixture ID")
        require(1 <= len(case["sources"]) <= 3, "Invalid fixture source count")
        require(corpus["version"] == 2 or "items" not in case["expected"], "Multiple expected items require corpus version 2")
        expected_items(case)
        for source in case["sources"]:
            require(urlsplit(source["url"]).hostname == "reports.example.org", "Only synthetic fixture origins are allowed")
            source_text(source)
    return cases


def expected_items(case):
    """Version 1's single expectation remains strict; version 2 can list items."""
    expected = case["expected"]
    items = expected.get("items", [expected])
    require(type(items) is list and 1 <= len(items) <= 16, "Invalid expected item count")
    require(len({item["criterion"] for item in items}) == len(items), "Expected metrics must remain distinct")
    return items


def check_qualifiers(case, assessment):
    """Allow explicit current scope in equivalent structured qualifier fields."""
    expectations = expected_items(case)
    require(assessment["decision"] == "ready" and len(assessment["items"]) == len(expectations),
            "Expected every ready mandatory item exactly once")
    names = {subject["id"]: subject["name"] for subject in assessment["subjects"]}
    matched, seen = [], set()
    for expected in expectations:
        candidates = [item for item in assessment["items"] if expected["criterion"] in item["criterion"]
                      and not any(other["criterion"] in item["criterion"]
                                  for other in expectations if other is not expected)]
        require(len(candidates) == 1 and candidates[0]["id"] not in seen, "Expected distinct requested metrics on separate item IDs")
        item = candidates[0]
        seen.add(item["id"])
        require(any(names[identity] == "Acme" for identity in item["subject_ids"]), "Requested subject was not retained")
        current = expected.get("current_qualifier")

        def has_current(value):
            return isinstance(value, str) and re.search(r"(?<!\w)" + re.escape(current) + r"(?!\w)", value) is not None

        for field in ("period", "currency", "unit"):
            wanted, actual = expected[field], item[field]
            if field == "period" and current and actual is not None:
                require(has_current(actual), "Requested qualifiers were changed")
                continue
            require(actual is None if wanted is None else isinstance(actual, str) and wanted in actual,
                    "Requested qualifiers were changed")
        if current:
            preserved = has_current(item["period"]) or has_current(item["freshness"]) or any(
                constraint["kind"] == "freshness" and constraint["strength"] == "require"
                and (not constraint["item_ids"] or item["id"] in constraint["item_ids"])
                and has_current(constraint["criterion"]) for constraint in assessment["constraints"])
            require(preserved, "The explicit current qualifier was omitted")
        matched.append((expected, item))
    return matched


def check_run(case, run, captured, loader, workflow="evidence_review"):
    """Typed/pin checks plus narrow semantic expectations for this versioned corpus."""
    require(workflow in ("evidence_review", "research_draft", "research_answer") and run["workflow"] == workflow,
            "Unexpected research workflow")
    states = {"evidence_review": ("partial",), "research_draft": ("draft", "partial"),
              "research_answer": ("accepted", "partial")}
    require(run["state"] in states[workflow], "Expected terminal evidence review, draft or reviewed answer")
    try:
        assessment = validate_saved_assessment(run.get("assessment"), case["request"])
        review = validate_saved_review(run.get("evidence_review"), assessment)
        packet = {key: review[key] for key in ("version", "offset_unit", "lookup", "selection", "sources", "passages")}
        validate_packet(packet, loader)
    except (ValueError, KeyError, TypeError):
        raise AssertionError("Missing or noncanonical assessment, review or saved-source pins") from None
    matched = check_qualifiers(case, assessment)
    reviewed = {item["item_id"]: item for item in review["items"]}
    require(len(review["items"]) == len(matched) and set(reviewed) == {item["id"] for _, item in matched}, "Requirement coverage changed")
    pins = {source["capture_id"]: source for source in captured}
    selected = {source["id"]: source for source in review["sources"]}
    for source in selected.values():
        original = pins.get(source["capture_id"])
        require(original is not None and all(source[key] == original[key] for key in ("content_hash", "manifest_hash")),
                "A selected source does not belong to this synthetic case")
    for expected, item in matched:
        checked = reviewed[item["id"]]
        require(checked["state"] in expected["states"], "Unexpected semantic evidence state")
        supports = checked["supports"]
        require(len({support["source_id"] for support in supports}) >= expected["minimum_sources"], "Too few distinct supporting sources")
        for fragments in expected["support_fragments"]:
            require(any(all(fragment in support["quote"] for fragment in fragments) for support in supports),
                    "Expected period/currency/value support was omitted")
        for support in supports:
            source = selected[support["source_id"]]
            body = pins[source["capture_id"]]["content"]
            require(body[support["start"]:support["end"]] == support["quote"], "Support offsets do not reconstruct the saved quote")
        if expected["minimum_support_offset"]:
            require(any(support["start"] > expected["minimum_support_offset"] for support in supports), "Relevant saved tail was not used")
        if expected.get("old_observation"):
            require(any(expected["old_observation"] in passage["text"] for passage in review["passages"]), "Old observation was not inspected")
            require(checked["state"] != "covered", "Old observation was promoted to current coverage")
            require(all(support["suitability"] != "suitable" and support["best_before"] is None for support in supports),
                    "Fresh origin verification was fabricated")
    calls = 2
    if workflow in ("research_draft", "research_answer"):
        try:
            draft = validate_saved_draft(run.get("draft"), assessment, review)
        except (ValueError, KeyError, TypeError):
            raise AssertionError("Missing or noncanonical draft or accepted citation bindings") from None
        supported = any(item["state"] == "covered" for item in review["items"])
        if workflow == "research_draft":
            require(run["state"] == ("draft" if supported else "partial"), "Unexpected draft completion state")
        require((draft["state"], draft["reason"]) == (("unreviewed", "draft_requires_review") if supported
                else ("unavailable", "no_supported_facts")), "Expected unreviewed prose or a no-support gap")
        for item in draft["items"]:
            require(item["kind"] in (("fact", "interpretation") if item["coverage_state"] == "covered" else ("gap",)),
                    "Expected supported corpus prose or an explicit evidence gap")
        calls += int(supported)
        if workflow == "research_answer":
            try:
                final = validate_saved_final_review(run.get("final_review"), assessment, review, draft)
            except (ValueError, KeyError, TypeError):
                raise AssertionError("Missing or noncanonical final review; an unreviewed draft is not an answer") from None
            complete = all(item["state"] == "covered" for item in review["items"])
            if supported:
                require(final["basis"] == "semantic", "Expected the production semantic review stage")
                require((final["outcome"] == "accepted") == complete,
                        "Expected acceptance only for complete supported corpus answers")
            else:
                require(final["basis"] == "not_run" and final["reason_code"] == "no_supported_draft"
                        and final["outcome"] == "unverifiable", "Expected an explicit no-supported-draft review gap")
            require(run["state"] == ("accepted" if final["outcome"] == "accepted" else "partial"),
                    "Final review and terminal answer state disagree")
            calls += int(supported)
    consumed = run["budget"]["consumed"]
    require(consumed["model_calls"] == calls, "Unexpected local call count for the populated fixture")
    require(consumed["hosted_searches"] == 0, "Unexpected hosted usage")
    require(all(amount == 0 for amount in run["budget"]["reserved"].values()), "Unreleased allowance")
    require(run["result"] is None, "An ordinary answer or lookup result was produced")
    return calls


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, help="Explicit installed local model ID; no ambient model selection")
    parser.add_argument("--workflow", choices=("evidence_review", "research_draft", "research_answer"), default="evidence_review",
                        help="Reviewed answers require the production review stage; inspect reported prose and findings separately")
    parser.add_argument("--base-url", default="http://127.0.0.1:11434")
    parser.add_argument("--context-tokens", type=int, default=16384)
    parser.add_argument("--output-tokens", type=int, default=1024)
    parser.add_argument("--timezone", default="UTC", help="Explicit server timezone for this isolated trial")
    parser.add_argument("--case", action="append", dest="case_ids", help="Run this fixture once; repeatable")
    parser.add_argument("--report", type=Path, help="Write a new JSON report containing only synthetic records")
    args = parser.parse_args(argv)
    try:
        endpoint = validate_ollama_url(args.base_url)
    except ValueError:
        parser.error("Use an explicit numeric HTTP loopback Ollama endpoint.")
    target = urlsplit(endpoint)
    if target.scheme != "http" or target.hostname not in ("127.0.0.1", "::1"):
        parser.error("Use an explicit numeric HTTP loopback Ollama endpoint.")
    if not re.fullmatch(r"[A-Za-z0-9_./:-]{1,200}", args.model):
        parser.error("Use a bounded local model ID.")
    if not 1024 <= args.context_tokens <= 131072 or not 64 <= args.output_tokens <= 32768:
        parser.error("Use supported context and output limits.")
    try:
        ZoneInfo(args.timezone)
    except (ZoneInfoNotFoundError, ValueError):
        parser.error("Use a valid server timezone.")
    if args.report and (args.report.exists() or not args.report.parent.is_dir()):
        parser.error("The report must be a new file in an existing directory.")
    cases = load_cases()
    if args.case_ids:
        if set(args.case_ids) - {case["id"] for case in cases}:
            parser.error("An unknown fixture ID was requested.")
        cases = [case for case in cases if case["id"] in args.case_ids]
    original_sync, original_async = httpx.HTTPTransport.handle_request, httpx.AsyncHTTPTransport.handle_async_request
    active, lock = {"chats": 0, "total": 0, "synthetic": 0}, Lock()
    maximum_calls = {"evidence_review": 2, "research_draft": 3, "research_answer": 4}[args.workflow]

    def allowed(request):
        require((request.url.scheme, request.url.host, request.url.port or 80) ==
                (target.scheme, target.hostname, target.port or 80), "Unexpected network destination")
        operations = {"/api/tags": "GET", "/api/show": "POST", "/api/chat": "POST", "/api/ps": "GET"}
        require(request.url.path in operations and request.method == operations[request.url.path]
                and not request.url.query, "Unexpected local model operation")
        require(not any(request.headers.get(name) for name in ("Authorization", "Proxy-Authorization", "Cookie")),
                "Credentials must not be sent")
        if request.url.path == "/api/chat":
            with lock:
                require(active["chats"] < maximum_calls, "A fixture exceeded its inference request bound")
                active["chats"] += 1
                active["total"] += 1

    def guarded_sync(transport, request):
        allowed(request)
        return original_sync(transport, request)

    async def guarded_async(transport, request):
        allowed(request)
        return await original_async(transport, request)

    results, recovery_required, services = [], False, []
    scratch = Path(tempfile.mkdtemp(prefix="maestro-evidence-quality-")).resolve()
    require(scratch.parent == Path(tempfile.gettempdir()).resolve(), "Unexpected temporary directory")
    report_path = args.report or scratch / "report.json"
    report = {"workspace": str(scratch), "report": str(report_path), "passed": False, "incomplete": True}
    print(json.dumps(report), flush=True)
    with report_path.open("x", encoding="utf-8") as report_file, ExitStack() as guards:
        report_file.write(json.dumps(report) + "\n")
        report_file.flush()
        try:
            guards.enter_context(patch.dict(os.environ, {
                "MAESTRO_DATA_DIR": str(scratch / "bootstrap"), "MAESTRO_CONTEXT_ARCHIVE_DIR": str(scratch / "bootstrap-archive"),
                "MAESTRO_OLLAMA_URL": endpoint, "MAESTRO_TIMEZONE": args.timezone, "MAESTRO_PORT": "8765",
                "MAESTRO_API_KEY_FILE": "", "MAESTRO_SEARCH_KEY_FILE": "", "OPENAI_API_KEY": "",
            }))
            guards.enter_context(patch.object(credentials, "read", return_value=(None, "synthetic-quality")))
            guards.enter_context(patch.object(credentials, "save", side_effect=AssertionError("Credential writes")))
            guards.enter_context(patch.object(MemoryStore, "recall", side_effect=AssertionError("Memory recall")))
            guards.enter_context(patch.object(WebSearch, "search", side_effect=AssertionError("Hosted search")))
            guards.enter_context(patch.object(httpx.HTTPTransport, "handle_request", new=guarded_sync))
            guards.enter_context(patch.object(httpx.AsyncHTTPTransport, "handle_async_request", new=guarded_async))
            # app creates a directory at import time; establish every guard first.
            from backend import app as backend
            # Measure the initial pipeline under its original allowance;
            # production continuation is outside this measurement.
            original_budget, original_create = backend.research_budget, backend.ResearchStore.create
            guards.enter_context(patch.object(backend, "research_budget", side_effect=lambda state, source_mode="saved_only", workflow="lookup":
                                             original_budget(state, source_mode)))
            def isolated_create(store, *values, **options):
                return original_create(store, *values, **{**options, "continuation": False})
            guards.enter_context(patch.object(backend.ResearchStore, "create", new=isolated_create))
            for case in cases:
                active["chats"] = 0
                directory = scratch / case["id"]
                private, archive = directory / "private", directory / "archive"
                private.mkdir(parents=True)
                database = private / "workspace.sqlite3"
                with ExitStack() as case_guards:
                    case_guards.enter_context(patch.dict(os.environ, {"MAESTRO_DATA_DIR": str(private), "MAESTRO_CONTEXT_ARCHIVE_DIR": str(archive)}))
                    case_guards.enter_context(patch.object(backend, "DATABASE", database))
                    case_guards.enter_context(patch.object(backend, "DATA_DIR", private))
                    with TestClient(backend.app) as client:
                        headers = {"X-Maestro-CSRF": client.get("/api/session").json()["csrf"]}
                        service = Provider(database, backend.TIMEZONE)
                        services.append(service)
                        service.configure({**DEFAULT, "protocol": "ollama", "base_url": endpoint,
                            "model": args.model, "orchestrator_model": args.model, "chat_routing": "orchestrator",
                            "ollama_context_tokens": args.context_tokens, "max_output_tokens": args.output_tokens}, "", False)
                        require(args.model in service.test()["models"], "The model is not installed locally; no inference was attempted.")
                        configured = client.put("/api/context", json={**ARCHIVE_DEFAULT, "enabled": True}, headers=headers)
                        configured.raise_for_status()
                        store, captured = backend.context_store(), []
                        for source in case["sources"]:
                            at = datetime.now(timezone.utc).isoformat() if source["retrieved_at"] == "runtime" else source["retrieved_at"]
                            receipt = store.capture("Acme", at, [{"title": source["title"], "url": source["url"], "content": source_text(source)}], 1)
                            require(len(receipt["sources"]) == 1 and receipt["sources"][0]["archive_status"] == "saved", "Synthetic source was not saved")
                            captured.append(receipt["sources"][0])
                        started = time.monotonic()
                        response = client.post("/api/research/runs", json={"submission_id": uuid.uuid4().hex,
                            "request": case["request"], "query": "", "chat_id": None, "workflow": args.workflow}, headers=headers)
                        response.raise_for_status()
                        detail = client.get("/api/research/runs/" + response.json()["run"]["id"])
                        detail.raise_for_status()
                        run = detail.json()
                        ledger = service.read_state()["ledger"]
                        result = {"case": case["id"], "state": run["state"], "seconds": round(time.monotonic() - started, 2),
                            "consumed": run["budget"]["consumed"], "reserved": run["budget"]["reserved"],
                            "network_chat_requests": active["chats"], "assessment": run.get("assessment"),
                            "evidence_review": run.get("evidence_review"), "passed": False,
                            "stage_receipts": stage_receipts(database, run["id"], ledger)}
                        if args.workflow in ("research_draft", "research_answer"):
                            result["draft"] = run.get("draft")
                        if args.workflow == "research_answer":
                            result["final_review"] = run.get("final_review")
                        try:
                            calls = check_run(case, run, captured, store.get_capture, args.workflow)
                            require(active["chats"] == calls, "Unexpected local inference request count")
                            result["passed"] = True
                        except AssertionError as error:
                            result["failure"] = str(error)
                        results.append(result)
                        print(json.dumps({key: value for key, value in result.items() if key not in ("assessment", "evidence_review", "draft", "final_review")}), flush=True)
                        recovery_required = (any(run["budget"]["reserved"].values()) or
                                             any(entry["status"] in ("reserved", "uncertain") for entry in ledger))
                if recovery_required:
                    break
        except Exception as error:
            # Preserve the isolated fixture and accounting, including after a
            # failed readback. Error text can contain payloads, so retain its type only.
            recovery_required = bool(active["chats"])
            report["exception"] = type(error).__name__
            if "case" in locals():
                report["incomplete_case"] = {"case": case["id"], "actual_inference_requests": active["chats"]}
        finally:
            accounting = []
            for service in services:
                try:
                    ledger = service.read_state()["ledger"]
                    accounting.extend(safe_accounting(ledger))
                    recovery_required |= any(entry["status"] in ("reserved", "uncertain") for entry in ledger)
                except Exception as error:
                    recovery_required = True
                    report["accounting_unavailable"] = type(error).__name__
            report.update(provider_accounting=accounting, actual_inference_requests=active["total"],
                          synthetic_inference_requests=active["synthetic"])
            report.update({"model": args.model, "base_url": endpoint, "context_tokens": args.context_tokens, "output_tokens": args.output_tokens,
                      "timezone": args.timezone, "workflow": args.workflow,
                      "reviewer_max_seconds": getattr(locals().get("backend"), "FINAL_REVIEW_SECONDS", None) if args.workflow == "research_answer" else None,
                      "maximum_calls_per_case": maximum_calls,
                      "maximum_run_model_calls": 4, "maximum_run_seconds": 120, "continuation_enabled": False,
                      "validation_scope": "Initial pipeline only, with automatic correction disabled and the original four-call/120-second allowance. "
                                          "Canonical records, source pins, coverage, draft citation bindings, final-review bindings when requested, "
                                          "finite corpus completion/acceptance expectations and shared budgets. "
                                          "Inspect prose and review findings for meaning and figure fidelity; these fixtures do not establish general semantic accuracy or publisher factual correctness.",
                      "results": results, "passed": "exception" not in report and len(results) == len(cases) and all(result["passed"] for result in results),
                      "recovery_required": recovery_required})
            report["passed"] &= not recovery_required
            report["incomplete"] = "exception" in report or recovery_required or len(results) != len(cases)
            report_file.seek(0)
            report_file.truncate()
            report_file.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
            report_file.flush()
    print(json.dumps({"passed": report["passed"], "cases_run": len(results), "cases_requested": len(cases),
                      "recovery_required": recovery_required}), flush=True)
    if recovery_required:
        print("Completion/accounting needs review; no retry was attempted. Retained workspace: " + str(scratch), file=sys.stderr)
        return 2
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
