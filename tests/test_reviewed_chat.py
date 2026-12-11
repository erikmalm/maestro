"""Opt-in reviewed Workspace messages reuse owned stages and real chat storage."""
from contextlib import closing
from copy import deepcopy
from datetime import datetime, timedelta
import json
import sqlite3
import unittest
from unittest.mock import patch
import uuid
from zoneinfo import ZoneInfo

from backend import app as backend
from backend.memory import MemoryStore
from backend.provider import LocalUncertain, ProviderFailure
from backend.research import MAX_PROVIDER_STATE_BYTES
from backend.web_search import ENDPOINT, WebSearch
from tests import test_research_final_review_api as finals
from tests import test_research_requirements_api as requirements


REAL_RECALL = MemoryStore.recall


class ReviewedChatTests(unittest.TestCase):
    def setUp(self):
        self.fixture = finals.ResearchFinalReviewApiTests(
            "test_supported_answer_uses_four_owned_calls_and_preserves_original_draft")
        self.fixture.legacy_allowance = False
        self.addCleanup(self.fixture.doCleanups)
        self.fixture.setUp()
        self.client, self.headers = self.fixture.client, self.fixture.headers
        self.evidence = self.fixture.fixture.fixture
        self.requirements = self.evidence.fixture
        self.archive = self.evidence.archive_fixture
        self.chat_id = self.archive.chat()
        self.route, self.assessment = "direct", requirements.ready_assessment()
        self.reply = "A bounded local direct reply."
        self.calls, self.route_hook, self.direct_hook = [], None, None
        self.recall = self.enterContext(patch.object(MemoryStore, "recall", return_value=[]))
        self.enterContext(patch("backend.provider.background_network", side_effect=self.inference))

    def inference(self, config, path, payload, deadline):
        properties = (payload or {}).get("format", {}).get("properties", {})
        if path != "/api/chat" or not ("route" in properties or "reply" in properties):
            return self.fixture.inference(config, path, payload, deadline)
        kind = "route" if "route" in properties else "direct"
        self.calls.append((kind, deepcopy(payload)))
        hook = self.route_hook if kind == "route" else self.direct_hook
        if hook:
            hook(payload)
        raw = {"route": self.route, "assessment": None if self.route == "direct" else self.assessment} if kind == "route" else {"reply": self.reply}
        return {"done": True, "message": {"role": "assistant", "content": json.dumps(raw)},
                "prompt_eval_count": 41, "eval_count": 7}

    def payload(self, **changes):
        return {"submission_id": uuid.uuid4().hex, "text": requirements.REQUEST,
                "chat_id": self.chat_id, "model": self.requirements.model, **changes}

    def post(self, payload=None, **changes):
        response = self.client.post("/api/chat/reviewed", json=payload or self.payload(**changes), headers=self.headers)
        self.assertEqual(response.status_code, 202, response.text)
        return response.json()

    def submit(self, **changes):
        admitted = self.post(**changes)
        return self.requirements.get(admitted["run"]["id"])

    def messages(self, chat_id=None):
        state = backend.read_workspace()
        return next(chat["messages"] for chat in state["chats"] if chat["id"] == (chat_id or self.chat_id))

    def current(self):
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            run_id, token = db.execute("SELECT id,claim_token FROM research_runs WHERE state='running'").fetchone()
        return backend.research_store(), run_id, token

    def search(self, tested=True):
        self.archive.keys[ENDPOINT] = "synthetic-reviewed-search-secret"
        with WebSearch(backend.DATABASE, backend.TIMEZONE).transaction() as state:
            state.update(config={"enabled": True, "daily_limit": 20, "max_results": 3},
                         tested_at=datetime.now(backend.TIMEZONE).isoformat() if tested else None)

    @staticmethod
    def envelope(payload):
        return json.loads(payload["messages"][0]["content"].split("Server-authored stage assignment:\n", 1)[1])

    def assert_usage(self, run, calls):
        self.assertEqual(run["budget"]["consumed"]["model_calls"], calls)
        self.assertEqual(run["budget"]["consumed"]["hosted_searches"], 0)
        self.assertTrue(all(amount == 0 for amount in run["budget"]["reserved"].values()))
        self.assertEqual((run["budget"]["total"]["model_calls"], run["budget"]["total"]["seconds"]), (7, 180))

    def test_direct_uses_two_owned_calls_and_commits_one_exchange_without_title_call(self):
        self.search()
        run = self.submit()
        self.assertEqual(run["state"], "answered")
        self.assertEqual([kind for kind, _ in self.calls], ["route", "direct"])
        self.assertFalse(self.envelope(self.calls[0][1])["permissions"]["memory_recall"])
        effective = self.envelope(self.calls[1][1])["permissions"]
        self.assertFalse(effective["hosted_allowed"])
        self.assertEqual(effective["source_mode"], "saved_only")
        self.assertFalse(run["permissions"]["memory_recall"])
        self.assertEqual([message["text"] for message in self.messages()], [requirements.REQUEST, self.reply])
        self.assertEqual(self.messages()[-1]["research_run_id"], run["id"])
        self.assertTrue(run["chat_route"]["published"])
        self.assertEqual(backend.selected_chat(backend.read_workspace(), self.chat_id)["title"], " ".join(requirements.REQUEST.split())[:80])
        self.assert_usage(run, 2)

    def test_clarification_publishes_validated_question_in_one_call(self):
        self.route = "clarify"
        self.assessment = {"version": 1, "decision": "clarify", "subjects": [], "items": [], "constraints": [],
                           "clarifications": [{"kind": "security", "item_ids": [], "quote": "ABC"}]}
        run = self.submit(text="What is ABC?")
        self.assertEqual(run["state"], "clarification")
        self.assertIn("ABC", self.messages()[-1]["text"])
        self.assertNotIn("View result", self.messages()[-1]["text"])
        self.recall.assert_not_called()
        self.assert_usage(run, 1)

    def test_research_reuses_combined_assessment_and_publishes_only_a_result_link(self):
        self.route = "research"
        source = self.fixture.capture()
        run = self.submit()
        self.assertEqual(run["state"], "accepted")
        rows = self.fixture.sql("SELECT kind FROM research_stages WHERE run_id=?", (run["id"],))
        self.assertEqual([row[0] for row in rows], ["route", "evidence_review", "writer", "reviewer"])
        reply = self.messages()[-1]
        self.assertIn(run["id"], reply["text"])
        self.assertNotIn("USD 10", reply["text"])
        self.recall.assert_not_called()
        self.assert_usage(run, 4)
        path = self.evidence.manifest(source)
        manifest = json.loads(path.read_text(encoding="utf-8"))
        path.write_text(json.dumps({**manifest, "eligible": False}), encoding="utf-8")
        withdrawn = self.requirements.get(run["id"])
        self.assertEqual(withdrawn["state"], "partial")
        self.assertEqual(self.messages()[-1], reply)

    def test_unavailable_research_never_becomes_a_direct_answer(self):
        self.route = "research"
        run = self.submit()
        self.assertEqual(run["state"], "partial")
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        self.assertIn("View result", self.messages()[-1]["text"])
        self.recall.assert_not_called()
        self.assert_usage(run, 1)

    def test_current_claim_keeps_existing_origin_verification_limit(self):
        self.route = "research"
        self.fixture.capture()
        self.assessment["items"][0]["freshness"] = "current"
        run = self.submit(text="Compare current Acme revenue in USD for FY2025.")
        self.assertEqual(run["state"], "partial")
        self.assertEqual(run["evidence_review"]["items"][0]["state"], "unavailable")
        self.assertEqual(run["final_review"]["outcome"], "unverifiable")
        self.assert_usage(run, 2)

    def test_private_recall_is_used_only_after_direct_decision_and_records_provenance(self):
        remembered = self.client.post("/api/memory", json={"content": "Aurora examples should use PRIVATE_RECALL_MARKER."}, headers=self.headers)
        self.assertEqual(remembered.status_code, 200, remembered.text)
        memory_id = remembered.json()["id"]
        def recall(store, *args, **kwargs):
            owned, run_id, _ = self.current()
            self.assertEqual(owned.get(run_id)["chat_route"]["decision"], "direct")
            return REAL_RECALL(store, *args, **kwargs)
        with patch.object(MemoryStore, "recall", new=recall):
            run = self.submit(text="Explain aurora.")
        self.assertNotIn("PRIVATE_RECALL_MARKER", json.dumps(self.calls[0][1]))
        self.assertIn("PRIVATE_RECALL_MARKER", json.dumps(self.calls[1][1]))
        self.assertEqual(self.messages()[-1]["memory_ids"], [memory_id])
        self.assertTrue(run["permissions"]["memory_derived"])
        self.assert_usage(run, 2)

    def withdrawn_recall_before_dispatch(self, revise):
        marker = "PRIVATE_RECALL_WITHDRAWAL_61"
        remembered = self.client.post("/api/memory", json={"content": "Aurora examples should use " + marker}, headers=self.headers)
        self.assertEqual(remembered.status_code, 200, remembered.text)
        memory_id = remembered.json()["id"]
        original, changed = self.fixture.inference, []

        def metadata(config, path, payload, deadline):
            if path == "/api/show":
                with closing(sqlite3.connect(backend.DATABASE)) as db:
                    row = db.execute("SELECT kind FROM research_stages WHERE state='reserved' ORDER BY created_at DESC LIMIT 1").fetchone()
                if row and row[0] == "direct" and not changed:
                    memory = MemoryStore(backend.DATABASE, backend.TIMEZONE)
                    if revise:
                        memory.update(memory_id, "A revised Aurora preference.")
                    else:
                        memory.forget(memory_id)
                    changed.append(True)
            return original(config, path, payload, deadline)

        self.fixture.inference = metadata
        payload = self.payload(text="Explain aurora.")
        with patch.object(MemoryStore, "recall", new=REAL_RECALL):
            admitted = self.post(payload)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertTrue(changed)
        self.assertEqual(run["state"], "failed")
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        self.assertNotIn(marker, json.dumps([self.calls, self.messages()]))
        self.assert_usage(run, 1)
        ledger = backend.provider().read_state()["ledger"]
        self.assertEqual([entry["status"] for entry in ledger], ["settled", "failed"])
        self.assertEqual(ledger[-1]["model_calls"], 0)
        self.assertFalse(self.post(payload)["created"])
        self.assertEqual(len(self.calls), 1)

    def test_forgetting_recalled_memory_before_dispatch_withholds_the_direct_prompt(self):
        self.withdrawn_recall_before_dispatch(revise=False)

    def test_revising_recalled_memory_before_dispatch_withholds_the_stale_direct_prompt(self):
        self.withdrawn_recall_before_dispatch(revise=True)

    def test_forgetting_after_direct_dispatch_preserves_the_returned_reply_without_replay(self):
        remembered = self.client.post("/api/memory", json={"content": "Aurora examples should use PRIVATE_DISPATCHED_RECALL."}, headers=self.headers)
        self.assertEqual(remembered.status_code, 200, remembered.text)
        self.direct_hook = lambda payload: MemoryStore(backend.DATABASE, backend.TIMEZONE).forget(remembered.json()["id"])
        with patch.object(MemoryStore, "recall", new=REAL_RECALL):
            run = self.submit(text="Explain aurora.")
        self.assertEqual(run["state"], "answered")
        self.assertIn("PRIVATE_DISPATCHED_RECALL", json.dumps(self.calls[-1][1]))
        self.assertEqual(self.messages()[-1]["text"], self.reply)
        self.assert_usage(run, 2)

    def test_disabled_recall_ceiling_is_never_granted_by_direct_child_stage(self):
        with backend.workspace_transaction() as state:
            state.setdefault("work_config", {})["memory_recall_count"] = 0
        run = self.submit()
        self.assertEqual(run["state"], "answered")
        self.assertFalse(run["chat_route"]["direct_memory_allowed"])
        self.assertFalse(self.envelope(self.calls[-1][1])["permissions"]["memory_recall"])
        self.recall.assert_not_called()
        self.assert_usage(run, 2)

    def test_published_result_pointer_adds_availability_only_after_direct_decision(self):
        self.route = "research"
        self.fixture.capture()
        previous = self.submit()
        self.assertEqual(previous["state"], "accepted")
        pointer = self.messages()[-1]
        self.assertEqual(pointer["research_run_id"], previous["id"])
        self.route = "direct"
        self.calls.clear()
        run = self.submit(text="Rewrite the previous Research answer without adding facts.")
        self.assertEqual(run["state"], "answered")
        route, direct = [json.dumps(payload) for _, payload in self.calls]
        self.assertNotIn("result-navigation link", route)
        self.assertIn("result-navigation link", direct)
        self.assertNotIn("Acme FY2025 revenue in USD was 10.", direct)
        self.assert_usage(run, 2)

    def test_only_canonical_live_assistant_result_pointer_has_availability_signal(self):
        from backend.chat_routing import is_result_pointer
        identity = uuid.uuid4().hex
        message = {"role": "assistant", "research_run_id": identity,
                   "text": "Reviewed request outcome: [View result and findings](?research_run=" + identity + ")."}
        self.assertTrue(is_result_pointer(message))
        for changes in ({"role": "user"}, {"demo": True}, {"research_run_id": "not-a-run"},
                        {"research_run_id": None}, {"text": "An actual direct reply with content."},
                        {"text": message["text"] + " Additional supplied text."}):
            with self.subTest(changes=changes):
                self.assertFalse(is_result_pointer({**message, **changes}))

    def test_recall_policy_change_before_direct_dispatch_stops_without_private_context(self):
        def change(payload):
            with backend.workspace_transaction() as state:
                state.setdefault("work_config", {})["memory_recall_count"] = 0
        self.route_hook = change
        run = self.submit()
        self.assertEqual(run["state"], "failed")
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        self.recall.assert_not_called()
        self.assert_usage(run, 1)

    def test_submission_is_idempotent_and_cannot_switch_model_or_research_origin(self):
        payload = self.payload()
        first = self.post(payload)
        repeated = self.post(payload)
        self.assertFalse(repeated["created"])
        self.assertEqual(repeated["run"]["id"], first["run"]["id"])
        self.assertEqual(len(self.messages()), 2)
        self.assertEqual(len(self.calls), 2)
        changed = self.client.post("/api/chat/reviewed", json={**payload, "model": "other-model:latest"}, headers=self.headers)
        self.assertEqual(changed.status_code, 409)
        research = self.requirements.payload(submission_id=payload["submission_id"], workflow="research_answer", chat_id=self.chat_id)
        changed = self.client.post("/api/research/runs", json=research, headers=self.headers)
        self.assertEqual(changed.status_code, 409)

    def test_model_override_and_original_conversation_survive_active_chat_switch(self):
        override = "synthetic-override:latest"
        with backend.provider().transaction() as state:
            state["models"].append(override)
        other = []
        self.direct_hook = lambda payload: other.append(self.archive.chat())
        run = self.submit(model=override)
        self.assertEqual(run["state"], "answered")
        self.assertTrue(all(payload["model"] == override for _, payload in self.calls))
        self.assertEqual(self.messages()[-1]["model"], override)
        self.assertEqual(self.messages(other[0]), [])
        self.assertEqual(run["chat_id"], self.chat_id)
        self.assert_usage(run, 2)

    def test_omitted_model_is_captured_before_a_queued_default_change(self):
        payload = self.payload()
        payload.pop("model")
        original = backend.requirements_model()
        with patch.object(backend, "execute_research_run"):
            admitted = self.post(payload)
        self.assertEqual(admitted["run"]["chat_route"]["model"], original)
        self.assertEqual(admitted["run"]["chat_route"]["requested_model"], "")
        with backend.provider().transaction() as state:
            changed = "synthetic-new-default:latest"
            state["models"].append(changed)
            state["config"].update(model=changed, orchestrator_model=changed)
        backend.execute_research_run(admitted["run"]["id"])
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "answered")
        self.assertEqual([payload["model"] for _, payload in self.calls], [original, original])
        repeated = self.post(payload)
        self.assertFalse(repeated["created"])
        self.assertEqual(repeated["run"]["id"], run["id"])
        self.assertEqual(len(self.calls), 2)
        explicit = self.client.post("/api/chat/reviewed", json={**payload, "model": original}, headers=self.headers)
        self.assertEqual(explicit.status_code, 409)

    def test_queued_route_uses_original_request_time_across_local_midnight(self):
        zone = ZoneInfo("Europe/Stockholm")
        instant = [datetime(2026, 11, 28, 23, 59, 30, tzinfo=zone)]
        with patch.object(backend, "TIMEZONE", zone), \
                patch.object(backend, "datetime", wraps=datetime) as server_datetime, \
                patch("backend.provider.time.time", side_effect=lambda: instant[0].timestamp()), \
                patch.object(backend.ResearchStore, "clock", side_effect=lambda: instant[0].timestamp()):
            server_datetime.now.side_effect = lambda timezone=None: instant[0].astimezone(timezone)
            with patch.object(backend, "execute_research_run"):
                admitted = self.post(text="Explain how today's date is determined.")
            original_time = admitted["run"]["created_at"]
            self.assertEqual(datetime.fromisoformat(original_time).astimezone(zone).day, 28)
            self.assertEqual(datetime.fromisoformat(admitted["run"]["budget"]["deadline"]).day, 29)
            instant[0] += timedelta(seconds=60)
            backend.execute_research_run(admitted["run"]["id"])
            run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "answered")
        self.assertEqual([kind for kind, _ in self.calls], ["route", "direct"])
        prompt = self.calls[0][1]["messages"][0]["content"]
        self.assertIn("Server request time: " + original_time + ". Server timezone: Europe/Stockholm.", prompt)
        self.assertFalse(self.envelope(self.calls[0][1])["permissions"]["memory_recall"])
        self.assert_usage(run, 2)

    def test_legacy_empty_model_capture_stops_instead_of_resolving_current_settings(self):
        payload = self.payload(model="")
        with patch.object(backend, "execute_research_run"):
            admitted = self.post(payload)
        with backend.research_store()._transaction() as db:
            row = backend.research_store()._row(db, admitted["run"]["id"])
            saved = json.loads(row[8])
            saved["chat_route"]["model"] = ""
            saved["chat_route"].pop("requested_model")
            db.execute("UPDATE research_runs SET payload=? WHERE id=?", (json.dumps(saved), row[0]))
        backend.execute_research_run(admitted["run"]["id"])
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "failed")
        self.assertEqual(self.calls, [])
        self.assertFalse(self.post(payload)["created"])

    def test_explicit_forbid_search_constraint_survives_automatic_research_routing(self):
        self.route = "research"
        self.search()
        config = self.client.get("/api/context").json()["config"]
        self.client.put("/api/context", json={**config, "enabled": True}, headers=self.headers)
        self.assessment["constraints"] = [{"kind": "search", "strength": "forbid", "item_ids": [], "criterion": "Do not search the web"}]
        run = self.submit(text=requirements.REQUEST + " Do not search the web.")
        self.assertTrue(run["permissions"]["hosted_allowed"])
        self.assertEqual(run["state"], "partial")
        self.assertEqual(WebSearch(backend.DATABASE, backend.TIMEZONE).summary()["searches_today"], 0)
        self.assert_usage(run, 1)

    def test_memory_derived_history_never_enters_assessment_or_grants_hosted_scope(self):
        self.route = "research"
        self.search()
        with backend.workspace_transaction() as state:
            backend.selected_chat(state, self.chat_id)["messages"].append({"id": "private-prior", "role": "assistant",
                "text": "PRIVATE_HISTORY_MUST_STAY_LOCAL", "memory_ids": ["private-memory"]})
        run = self.submit()
        self.assertFalse(run["permissions"]["hosted_allowed"])
        self.assertTrue(run["permissions"]["memory_derived"])
        self.assertNotIn("PRIVATE_HISTORY_MUST_STAY_LOCAL", json.dumps(self.calls[0][1]))
        self.recall.assert_not_called()
        self.assert_usage(run, 1)

    def test_untested_search_settings_cannot_grant_hosted_scope(self):
        self.route = "research"
        self.search(tested=False)
        run = self.submit()
        self.assertEqual(run["permissions"]["source_mode"], "saved_only")
        self.assertEqual(run["budget"]["total"]["hosted_searches"], 0)
        self.assert_usage(run, 1)

    def test_cancel_during_route_settles_usage_and_prevents_direct_reply(self):
        def cancel(payload):
            store, run_id, _ = self.current()
            store.cancel(run_id)
        self.route_hook = cancel
        run = self.submit()
        self.assertEqual(run["state"], "cancelled")
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        self.assertNotIn(self.reply, [item["text"] for item in self.messages()])
        self.assert_usage(run, 1)

    def test_cancelled_direct_message_keeps_usage_pending_then_refreshes_exact_totals(self):
        snapshots = []
        def cancel(payload):
            store, run_id, _ = self.current()
            store.cancel(run_id)
            snapshots.append(deepcopy(self.messages()[-1]))
        self.direct_hook = cancel
        run = self.submit()
        self.assertEqual(run["state"], "cancelled")
        pending, settled = snapshots[0], self.messages()[-1]
        self.assertEqual(pending.get("usage_status"), "pending")
        self.assertIsNone(pending["input_tokens"])
        self.assertIsNone(pending["output_tokens"])
        self.assertEqual(settled.get("usage_status"), "known")
        self.assertEqual((settled["input_tokens"], settled["output_tokens"]), (82, 14))
        self.assertEqual((settled["id"], settled["text"]), (pending["id"], pending["text"]))
        self.assertEqual(len(self.messages()), 2)
        self.assert_usage(run, 2)

    def test_cancelled_unknown_usage_stays_unknown_after_conservative_restart_recovery(self):
        snapshots = []
        def unknown(payload):
            store, run_id, _ = self.current()
            store.cancel(run_id)
            snapshots.append(deepcopy(self.messages()[-1]))
            raise LocalUncertain("Synthetic direct completion unknown.", False)
        self.direct_hook = unknown
        run = self.submit()
        message = self.messages()[-1]
        self.assertEqual(message.get("usage_status"), "unknown")
        self.assertIsNone(message["input_tokens"])
        self.assertIsNone(message["output_tokens"])
        entry = next(item for item in backend.provider().read_state()["ledger"] if item["status"] == "reserved")
        with patch("backend.provider.background_network", return_value={"models": []}):
            backend.provider().recover_local(entry["id"], True, entry["connection_config"]["base_url"])
        recovered = self.requirements.get(run["id"])
        self.assertEqual(recovered["budget"]["reserved"]["tokens"], 0)
        self.assertEqual(self.messages()[-1], message)
        self.assertEqual((message["id"], message["text"]), (snapshots[0]["id"], snapshots[0]["text"]))
        self.assertEqual(len(self.calls), 2)

    def test_cancelled_dispatched_rejection_keeps_missing_usage_unknown(self):
        snapshots = []

        def reject(payload):
            store, run_id, _ = self.current()
            store.cancel(run_id)
            snapshots.append(deepcopy(self.messages()[-1]))
            raise ProviderFailure("Synthetic HTTP 400 without token usage.", False)

        self.direct_hook = reject
        run = self.submit()
        message = self.messages()[-1]
        self.assertEqual(message["usage_status"], "unknown")
        self.assertIsNone(message["input_tokens"])
        self.assertIsNone(message["output_tokens"])
        self.assertEqual(run["state"], "cancelled")
        self.assertEqual(snapshots[0]["usage_status"], "pending")
        self.assertEqual((message["id"], message["text"]), (snapshots[0]["id"], snapshots[0]["text"]))
        self.assertEqual(len(self.messages()), 2)
        ledger = backend.provider().read_state()["ledger"]
        self.assertEqual([(entry["status"], entry["model_calls"]) for entry in ledger], [("settled", 1), ("failed", 1)])
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertEqual(backend.research_store()._chat_usage(db, run["id"])["usage_status"], "unknown")
        self.assert_usage(run, 2)
        self.assertEqual(backend.provider().reconcile_research(), 0)
        backend.execute_research_run(run["id"])
        self.assertEqual(self.messages()[-1], message)
        self.assertEqual([kind for kind, _ in self.calls], ["route", "direct"])

    def test_cancelled_undispatched_rejection_keeps_known_route_usage(self):
        def reject_before_dispatch(config, path, payload, deadline):
            if path == "/api/show":
                with closing(sqlite3.connect(backend.DATABASE)) as db:
                    direct = db.execute("SELECT 1 FROM research_stages WHERE kind='direct' AND state='reserved'").fetchone()
                if direct:
                    store, run_id, _ = self.current()
                    store.cancel(run_id)
                    raise ProviderFailure("Synthetic model check rejected before dispatch.", False)
            return self.inference(config, path, payload, deadline)

        with patch("backend.provider.background_network", side_effect=reject_before_dispatch):
            run = self.submit()
        message = self.messages()[-1]
        self.assertEqual(run["state"], "cancelled")
        self.assertEqual(message["usage_status"], "known")
        self.assertEqual((message["input_tokens"], message["output_tokens"]), (41, 7))
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        ledger = backend.provider().read_state()["ledger"]
        self.assertEqual([(entry["status"], entry["model_calls"]) for entry in ledger], [("settled", 1), ("failed", 0)])
        self.assert_usage(run, 1)

    def test_workspace_growth_after_cancellation_cannot_block_known_accounting(self):
        def cancel_and_grow(payload):
            store, run_id, _ = self.current()
            store.cancel(run_id)
            with backend.workspace_transaction() as state:
                state["synthetic_padding"] = "x" * MAX_PROVIDER_STATE_BYTES
        self.direct_hook = cancel_and_grow
        run = self.submit()
        self.assertEqual(run["state"], "cancelled")
        self.assert_usage(run, 2)
        message = self.messages()[-1]
        self.assertEqual(message["usage_status"], "known")
        self.assertEqual((message["input_tokens"], message["output_tokens"]), (82, 14))
        self.assertEqual(len(self.messages()), 2)

    def leave_workspace_room(self, room):
        with backend.workspace_transaction() as state:
            state["synthetic_padding"] = ""
            size = len(json.dumps(state).encode("utf-8"))
            state["synthetic_padding"] = "x" * (MAX_PROVIDER_STATE_BYTES - size - room)

    def test_provider_switch_withholds_terminal_publication_containing_current_remote_key(self):
        marker = "synthetic-reviewed-remote-key"
        endpoint = "https://synthetic.invalid/v1"
        self.archive.keys[endpoint] = marker
        with backend.workspace_transaction() as state:
            state.setdefault("work_config", {}).update(enabled=True, idle_seconds=3600)
        original = deepcopy(backend.selected_chat(backend.read_workspace(), self.chat_id))

        def switch_provider(payload):
            config = {**self.requirements.config, "protocol": "responses", "base_url": endpoint,
                      "model": "synthetic-remote-model", "orchestrator_model": "", "chat_routing": "direct"}
            response = self.client.put("/api/provider", headers=self.headers,
                                       json={"config": config, "api_key": "", "persist": False})
            self.assertEqual(response.status_code, 200, response.text)
        self.route_hook = switch_provider
        admitted = self.post(text="Explain " + marker + ".")
        run = backend.research_store().get(admitted["run"]["id"])
        self.assertEqual(run["state"], "failed")
        self.assertFalse(run["chat_route"]["published"])
        self.assertIn("chat_withheld", [event["kind"] for event in run["events"]])
        self.assertEqual(backend.selected_chat(backend.read_workspace(), self.chat_id), original)
        response = self.client.get("/api/workspace")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(marker, response.text)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_checkpoints WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_jobs WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
        self.assert_usage(run, 1)
        ledger = backend.provider().read_state()["ledger"]
        self.assertEqual([(entry["status"], entry["input_tokens"], entry["output_tokens"]) for entry in ledger], [("settled", 41, 7)])
        backend.execute_research_run(run["id"])
        self.assertEqual([kind for kind, _ in self.calls], ["route"])

    def test_oversized_publication_keeps_known_usage_without_exchange_or_reflection_orphans(self):
        with backend.workspace_transaction() as state:
            state.setdefault("work_config", {}).update(enabled=True, idle_seconds=3600)
        original = deepcopy(backend.selected_chat(backend.read_workspace(), self.chat_id))
        self.direct_hook = lambda payload: self.leave_workspace_room(128)
        payload = self.payload()
        admitted = self.post(payload)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "failed")
        self.assertEqual(backend.selected_chat(backend.read_workspace(), self.chat_id), original)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertLessEqual(db.execute("SELECT length(CAST(value AS BLOB)) FROM workspace WHERE id=1").fetchone()[0], MAX_PROVIDER_STATE_BYTES)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_checkpoints WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_jobs WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
        self.assert_usage(run, 2)
        self.assertTrue(all(entry["status"] == "settled" for entry in backend.provider().read_state()["ledger"]))
        self.assertFalse(self.post(payload)["created"])
        self.assertEqual(len(self.calls), 2)

    def assert_normalized_title_withheld(self, *, rotate=False):
        from backend.provider import commit_chat_exchange

        marker = "synthetic publication key"
        self.archive.keys[ENDPOINT] = marker
        with backend.workspace_transaction() as state:
            state.setdefault("work_config", {}).update(enabled=True, idle_seconds=3600)
        payload = self.payload(text="synthetic\npublication\tkey")

        def commit_and_rotate(*args, **kwargs):
            result = commit_chat_exchange(*args, **kwargs)
            if rotate:
                self.archive.keys[ENDPOINT] = "synthetic replacement publication key"
            return result

        with patch("backend.provider.commit_chat_exchange", side_effect=commit_and_rotate):
            admitted = self.post(payload)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "failed")
        self.assertTrue(run["chat_route"]["published"])
        self.assertEqual(backend.selected_chat(backend.read_workspace(), self.chat_id)["title"], "Reviewed request")
        self.assertEqual([message["text"] for message in self.messages()], [payload["text"],
            "Reviewed request outcome: [View result and findings](?research_run=" + run["id"] + ")."])
        self.assertNotIn(self.reply, [message["text"] for message in self.messages()])
        self.assertFalse(self.messages()[0]["reflection_eligible"])
        response = self.client.get("/api/workspace")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(marker, response.text)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            saved = db.execute("SELECT value FROM workspace WHERE id=1").fetchone()[0]
            self.assertNotIn(marker, saved)
            self.assertEqual(db.execute("SELECT source_id FROM reflection_checkpoints WHERE chat_id=?", (self.chat_id,)).fetchone()[0], self.messages()[0]["id"])
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_jobs WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
        self.assert_usage(run, 2)
        self.assertTrue(all(entry["status"] == "settled" for entry in backend.provider().read_state()["ledger"]))
        self.assertFalse(self.post(payload)["created"])
        backend.execute_research_run(run["id"])
        self.assertEqual([kind for kind, _ in self.calls], ["route", "direct"])

    def test_normalized_title_cannot_publish_credentials_or_reflection_side_effects(self):
        self.assert_normalized_title_withheld()

    def test_normalized_title_keeps_observed_credentials_screened_during_rotation(self):
        self.assert_normalized_title_withheld(rotate=True)

    def assert_intermediate_title_withheld(self, *, clarify=False, observed_stage="direct", final_screen=False,
                                          fail_post_read=False, manual=False):
        from backend.provider import screen_research_content

        marker = "Reviewed request" if fail_post_read else "synthetic intermediate ABC key"
        self.archive.keys[ENDPOINT] = "synthetic initial unrelated key"
        if clarify:
            self.route = "clarify"
            self.assessment = {"version": 1, "decision": "clarify", "subjects": [], "items": [], "constraints": [],
                               "clarifications": [{"kind": "security", "item_ids": [], "quote": "ABC"}]}
        with backend.workspace_transaction() as state:
            state.setdefault("work_config", {}).update(enabled=True, idle_seconds=3600)
            if manual:
                backend.selected_chat(state, self.chat_id).update(title="My reviewed chat", title_source="manual")
        original_title = backend.selected_chat(backend.read_workspace(), self.chat_id)["title"]
        observed, failed_reads = [], []
        source_secrets = backend.source_secrets

        def transport(config, path, payload, deadline):
            if path == "/api/show" and not final_screen:
                with closing(sqlite3.connect(backend.DATABASE)) as db:
                    active = db.execute("SELECT kind FROM research_stages WHERE state='reserved'").fetchone()
                if active and active[0] == observed_stage:
                    self.archive.keys[ENDPOINT] = marker
                    observed.append("metadata")
            return self.inference(config, path, payload, deadline)

        def rotate(payload):
            self.archive.keys[ENDPOINT] = marker if final_screen else "synthetic final unrelated key"
            observed.append("inference")

        def screen(packet, instructions, messages, state, output=None, *, secrets=()):
            retained = screen_research_content(packet, instructions, messages, state, output, secrets=secrets)
            if final_screen and output is not None and packet["kind"] == observed_stage:
                self.archive.keys[ENDPOINT] = "synthetic final unrelated key"
                observed.append("final_screen")
            return retained

        def read_secrets(*args, **kwargs):
            if fail_post_read and "inference" in observed and not failed_reads:
                failed_reads.append(True)
                raise OSError("Synthetic credential read unavailable after completed inference.")
            return source_secrets(*args, **kwargs)

        if observed_stage == "route":
            self.route_hook = rotate
        else:
            self.direct_hook = rotate
        payload = self.payload(text="What is ABC?" if fail_post_read else "synthetic\nintermediate\tABC key")
        with patch("backend.provider.background_network", side_effect=transport), \
                patch("backend.provider.screen_research_content", side_effect=screen), \
                patch.object(backend, "source_secrets", side_effect=read_secrets):
            admitted = self.post(payload)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertIn("final_screen" if final_screen else "metadata", observed)
        self.assertEqual(len(failed_reads), int(fail_post_read))
        safe_success = manual and not fail_post_read
        self.assertEqual(run["state"], ("clarification" if clarify else "answered") if safe_success else "failed")
        chat = backend.selected_chat(backend.read_workspace(), self.chat_id)
        self.assertEqual(chat["title"], original_title if fail_post_read else "My reviewed chat" if manual else "Reviewed request")
        if fail_post_read:
            self.assertFalse(run["chat_route"]["published"])
            self.assertEqual(self.messages(), [])
        elif not safe_success:
            self.assertNotIn(self.reply, [message["text"] for message in self.messages()])
            self.assertFalse(self.messages()[0]["reflection_eligible"])
        response = self.client.get("/api/workspace")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(marker, response.text)
        self.assertNotIn("research_secrets", response.text)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertNotIn(marker, "\n".join(db.iterdump()))
            if not safe_success:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_jobs WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
        calls = 1 if clarify or fail_post_read and observed_stage == "route" else 2
        self.assert_usage(run, calls)
        self.assertTrue(all(entry["status"] == "settled" for entry in backend.provider().read_state()["ledger"]))
        self.assertFalse(self.post(payload)["created"])
        backend.execute_research_run(run["id"])
        self.assertEqual(len(self.calls), calls)

    def test_direct_retains_intermediate_provider_credential_for_publication(self):
        self.assert_intermediate_title_withheld()

    def test_direct_retains_route_credential_through_the_second_stage(self):
        self.assert_intermediate_title_withheld(observed_stage="route")

    def test_clarification_retains_intermediate_provider_credential_for_publication(self):
        self.assert_intermediate_title_withheld(clarify=True, observed_stage="route")

    def test_direct_retains_credential_first_observed_by_final_provider_screen(self):
        self.assert_intermediate_title_withheld(final_screen=True)

    def test_clarification_retains_credential_first_observed_by_final_provider_screen(self):
        self.assert_intermediate_title_withheld(clarify=True, observed_stage="route", final_screen=True)

    def test_post_call_credential_read_failure_retains_provider_snapshots(self):
        self.assert_intermediate_title_withheld(clarify=True, observed_stage="route", final_screen=True, fail_post_read=True)

    def test_intermediate_credential_rotation_preserves_safe_manual_title(self):
        self.assert_intermediate_title_withheld(manual=True)

    def assert_research_rotation_safe(self, *, failure=None, rotate_stage=None, malformed=False, rewrite=False, cancel=False, manual=False):
        self.route = "research"
        self.fixture.capture()
        marker = "synthetic publication key"
        self.archive.keys[ENDPOINT] = marker
        if manual:
            with backend.workspace_transaction() as state:
                backend.selected_chat(state, self.chat_id).update(title="My research", title_source="manual")

        def rotate(*args):
            self.archive.keys[ENDPOINT] = "synthetic replacement publication key"
            if cancel:
                _, run_id, _ = self.current()
                self.assertEqual(self.client.post("/api/research/runs/" + run_id + "/cancel", headers=self.headers).status_code, 200)
                self.assertNotIn(marker, self.client.get("/api/workspace").text)
            if failure:
                raise ProviderFailure("Synthetic Research rejection without token usage.", False)

        if malformed:
            self.fixture.review_builder = lambda selected: {}
        if rewrite:
            def writer(selected):
                text = "Acme reported FY2025 revenue of USD " + ("10." if "correction" in selected else "100.")
                return {"version": 2, "items": {"i1": {"kind": "fact", "text": text, "support_indexes": [0], "gap_reason": None}}}

            def reviewer(selected):
                raw = self.fixture.accepted(selected)
                if selected["draft"]["items"][0]["text"].endswith("100."):
                    raw.update(outcome="writing_defect", reason="The draft changes the source amount.")
                    raw["items"]["i1"].update(outcome="writing_defect", reason="100 must be 10.")
                return raw

            self.fixture.fixture.writer_builder = writer
            self.fixture.review_builder = reviewer
        if (rotate_stage or failure) == "evidence":
            self.evidence.chat_hook = rotate
        elif failure == "writer":
            self.fixture.fixture.writer_hook = rotate
        else:
            self.fixture.review_hook = rotate
        admitted = self.post(text="synthetic\npublication\tkey. " + requirements.REQUEST)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertTrue(run["chat_route"]["published"])
        self.assertEqual(run["state"], "cancelled" if cancel else "failed" if failure or malformed else "accepted")
        self.assertEqual(backend.selected_chat(backend.read_workspace(), self.chat_id)["title"], "My research" if manual else "Reviewed request")
        self.assertEqual([message["text"] for message in self.messages()], ["synthetic\npublication\tkey. " + requirements.REQUEST,
            "Reviewed request outcome: [View result and findings](?research_run=" + run["id"] + ")."])
        self.assertFalse(self.messages()[0]["reflection_eligible"])
        response = self.client.get("/api/workspace")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(marker, response.text)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertNotIn(marker, db.execute("SELECT value FROM workspace WHERE id=1").fetchone()[0])
            self.assertEqual(db.execute("SELECT source_id FROM reflection_checkpoints WHERE chat_id=?", (self.chat_id,)).fetchone()[0], self.messages()[0]["id"])
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_jobs WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 0)
        calls = 6 if rewrite else {"evidence": 2, "writer": 3}.get(failure, 4)
        self.assert_usage(run, calls)
        ledger = backend.provider().read_state()["ledger"]
        self.assertEqual(len(ledger), calls)
        self.assertTrue(all(entry["status"] == "settled" for entry in ledger[:-1]))
        self.assertEqual(ledger[-1]["status"], "failed" if failure else "settled")
        if not failure and not malformed and not cancel:
            self.assertEqual(run["final_review"]["outcome"], "accepted")
        if rewrite:
            self.assertEqual((run["revision"]["count"], run["revision"]["action"]), (1, "rewrite"))
        backend.execute_research_run(run["id"])
        self.assertEqual(backend.provider().read_state()["ledger"], ledger)
        self.assertEqual(len(self.messages()), 2)

    def test_research_completion_keeps_rotated_credentials_out_of_title(self):
        self.assert_research_rotation_safe()

    def test_research_reviewer_failure_keeps_rotated_credentials_out_of_title(self):
        self.assert_research_rotation_safe(failure="reviewer")

    def test_research_evidence_failure_keeps_rotated_credentials_out_of_title(self):
        self.assert_research_rotation_safe(failure="evidence")

    def test_research_writer_failure_keeps_rotated_credentials_out_of_title(self):
        self.assert_research_rotation_safe(failure="writer")

    def test_research_earlier_evidence_rotation_survives_later_completion(self):
        self.assert_research_rotation_safe(rotate_stage="evidence")

    def test_research_malformed_review_keeps_rotated_credentials_out_of_title(self):
        self.assert_research_rotation_safe(malformed=True)

    def test_research_rotation_survives_the_bounded_rewrite_cycle(self):
        self.assert_research_rotation_safe(rewrite=True)

    def test_research_rotation_during_cancellation_uses_a_safe_result_title(self):
        self.assert_research_rotation_safe(cancel=True)

    def test_research_result_preserves_manual_title_during_key_rotation(self):
        self.assert_research_rotation_safe(manual=True)

    def test_bounded_publication_remains_answered_and_readable_near_workspace_limit(self):
        self.direct_hook = lambda payload: self.leave_workspace_room(4096)
        run = self.submit()
        self.assertEqual(run["state"], "answered")
        self.assertEqual(self.messages()[-1]["text"], self.reply)
        with closing(sqlite3.connect(backend.DATABASE)) as db:
            self.assertLessEqual(db.execute("SELECT length(CAST(value AS BLOB)) FROM workspace WHERE id=1").fetchone()[0], MAX_PROVIDER_STATE_BYTES)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM reflection_checkpoints WHERE chat_id=?", (self.chat_id,)).fetchone()[0], 1)
        self.assert_usage(run, 2)

    def test_delete_during_direct_reply_prevents_late_exchange_append(self):
        def delete(payload):
            store, run_id, _ = self.current()
            store.delete(run_id)
        self.direct_hook = delete
        admitted = self.post()
        self.assertEqual(self.client.get("/api/research/runs/" + admitted["run"]["id"]).status_code, 404)
        self.assertEqual(self.messages(), [])
        self.assertEqual(len(self.calls), 2)

    def test_deleted_submission_cannot_replay_or_create_another_exchange(self):
        payload = self.payload()
        admitted = self.post(payload)
        backend.research_store().delete(admitted["run"]["id"])
        repeated = self.client.post("/api/chat/reviewed", json=payload, headers=self.headers)
        self.assertEqual(repeated.status_code, 409)
        self.assertEqual(len(self.calls), 2)
        self.assertEqual(len(self.messages()), 2)

    def test_restart_marks_queued_admission_interrupted_without_replay(self):
        payload = self.payload()
        with patch.object(backend, "execute_research_run") as deferred:
            admitted = self.post(payload)
        deferred.assert_called_once_with(admitted["run"]["id"])
        backend.research_store().recover()
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "interrupted")
        self.assertEqual(self.calls, [])
        self.assertFalse(self.post(payload)["created"])
        backend.execute_research_run(run["id"])
        self.assertEqual(self.calls, [])
        self.assertEqual(len(self.messages()), 2)

    def test_unknown_direct_completion_retains_reservation_and_never_replays(self):
        def unknown(payload):
            raise LocalUncertain("Synthetic direct completion unknown.", False)
        self.direct_hook = unknown
        payload = self.payload()
        admitted = self.post(payload)
        run = self.requirements.get(admitted["run"]["id"])
        self.assertEqual(run["state"], "failed")
        self.assertGreater(run["budget"]["reserved"]["tokens"], 0)
        self.assertEqual(run["budget"]["consumed"]["model_calls"], 1)
        self.assertFalse(self.post(payload)["created"])
        backend.execute_research_run(run["id"])
        self.assertEqual(len(self.calls), 2)
        self.assertNotIn(self.reply, [item["text"] for item in self.messages()])

    def test_answered_export_requires_original_completed_route_direct_and_linked_message(self):
        run = self.submit()
        original = deepcopy(run)
        cases = [lambda value: value.update(chat_route=None),
                 lambda value: value.update(request="A different request."),
                 lambda value: value["chat_route"].update(decision="research"),
                 lambda value: value["chat_route"].update(published=False),
                 lambda value: value["chat_route"].update(direct_stage_id=uuid.uuid4().hex),
                 lambda value: value["chat_route"].update(direct_memory_allowed=False)]
        for mutate in cases:
            with self.subTest(mutate=mutate):
                changed = deepcopy(original)
                mutate(changed)
                with self.assertRaises(ValueError):
                    backend.safe_research_run(changed, secrets=())
        with backend.workspace_transaction() as state:
            backend.selected_chat(state, self.chat_id)["messages"][-1]["text"] = "A different unproven reply."
        self.assertEqual(self.client.get("/api/research/runs/" + run["id"]).status_code, 404)
        self.assertEqual(len(self.calls), 2)

    def test_direct_export_rechecks_current_credentials_and_completed_output(self):
        run = self.submit()
        self.archive.keys[ENDPOINT] = self.reply
        self.assertEqual(self.client.get("/api/research/runs/" + run["id"]).status_code, 404)
        self.archive.keys.clear()
        self.assertEqual(self.client.get("/api/research/runs/" + run["id"]).status_code, 200)
        with closing(sqlite3.connect(backend.DATABASE)) as db, db:
            db.execute("UPDATE research_stages SET output=? WHERE id=?",
                       (json.dumps({"reply": "Replaced raw output."}), run["chat_route"]["direct_stage_id"]))
        self.assertEqual(self.client.get("/api/research/runs/" + run["id"]).status_code, 404)
        self.assertEqual(len(self.calls), 2)

    def test_direct_publication_rechecks_policy_after_inference(self):
        def withdraw(payload):
            with backend.workspace_transaction() as state:
                state.setdefault("work_config", {})["memory_recall_count"] = 0
        self.direct_hook = withdraw
        run = self.submit()
        self.assertEqual(run["state"], "failed")
        self.assertNotIn(self.reply, [message["text"] for message in self.messages()])
        self.assert_usage(run, 2)

    def test_malformed_combined_route_stops_without_fallback_or_extra_inference(self):
        self.route = "unknown"
        run = self.submit()
        self.assertEqual(run["state"], "failed")
        self.assertEqual([kind for kind, _ in self.calls], ["route"])
        self.recall.assert_not_called()
        self.assert_usage(run, 1)


if __name__ == "__main__":
    unittest.main()
