# Maestro session handoff

Checkpoint: 2026-12-02, Europe/Stockholm. PR #64 readiness checkpoint; check live GitHub before acting and follow `AGENTS.md`.

## Current readiness review

- **PR #64**, independently reviewed runtime `50252e4cd1c32e40407b29798e44bab9b93a494c`, has no identified branch-local correctness/simplicity blocker for human review. The scalar accounting allowlist excludes nested configuration and payloads; original ledgers/workspaces remain retained, unknown completion stops later cases, and the initial four-call/120-second trial disables correction without automatic replay.
- All **30 focused runner/corpus checks pass (57.739s)** in the existing pinned project environment using fake transports. The earlier **959 standalone backend tests (190.302s)** and **1,010 combined integration tests (219.099s)** remain historical baselines; no full suite was rerun for this readiness review.
- This checkpoint changes only documentation: application/runner/tests **+0/-0**, no new abstraction, dependency or datastore, and zero live model/hosted calls. Human merge approval and the parent sequence **#59 -> #60 -> #64 -> #61** remain required; readiness for review does not authorize a merge or default cutover.

The lower candidate paragraphs preserve earlier checkpoints. Use the [current routing handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) for current stack heads and remaining hosted/routing gates.

## Delivered on main

- Main is `218b304`: PR #57 bounded capture/storage, PR #58 Evidence search and the user-merged PR #65 bare-recency historical-period guard. Its file tree matches reviewed `cfbd176`; 909 backend tests/build and independent review pass. Public Research remains saved-evidence-only.
- Accepted supplied source text is bounded at 256 KiB. Keep #36 open for remaining acceptance and #20 separate. Legacy chat retains its excerpt clipping.
- November 30 refresh: runtime `33ba589` integrates main `218b304` and passes **936 backend tests (180.865s)**. The subsequent fixture-only `428c4c9` scopes the numeric credential to the real diagnostic screen, preserving production fences and requiring one generic failure event; seven HTTP checks and five independent repetitions pass. New production **+0/-0**, fixture **+14/-4**, docs separate. The routing handoff records the refreshed combined stack validation.

## Candidates

- **Stack refresh in progress:** main's merged guard is being integrated bottom-up through #59 -> #60 -> #64 -> #61. This also brings #59's already-reviewed HTTP-status diagnostics into the later candidates. Preserve the following earlier validation baselines until the refreshed combined checks finish; no acquisition retry, default cutover or further merge is implied.

- **PR #59 / #29**, head `82f0fa3`, runtime `9a5416f`: safe numeric hosted HTTP failures are retained in existing activity without provider bodies/headers, duplicate unavailable events, accounting changes or retry. Independent reviews are clear; **932 backend tests (183.690s)**, 96 focused checks and 24 independent checks pass. The unchanged frontend retains its 127-browser/build baseline. Acquisition/reuse remains unverified after HTTP 402 below.

- **PR #60 / #30**, head `197340b`, tested runtime `fe21ca4`, stacked on #59: one correction, **7 calls / 180 cumulative seconds** for new answers, existing token/spend/search caps. Its **947 backend / 26 Research browser tests and build**, focused checks and independent reviews remain the baseline. The latest local trials below now measure wrong-unit triage and a complete hybrid rewrite cycle, with a remaining calculation-category miss.
- **PR #61 / #38**, reviewed runtime `c39de25` (tree-identical to `2eb6c58`), stacked on #64/#60: outer routing examples, exact qualifier-preserving edits and a same-chat navigation-pointer availability signal. **999 backend tests pass (208.917s)**, with 40 focused tests and the fresh production build. One earlier full run hit tracked #56 shutdown failure; all eight native checks and this full rerun pass without guard changes. The unchanged frontend retains its 136-browser/desktop/mobile baseline. Independent correctness/simplicity and prose reviews are clear. Latest routing is **8/10**, with all ten route choices correct but two qualifier-assignment failures; defaults/caller retirement remain gated. Both three-case direct trials now pass as detailed below.

- **Draft PR #62 / #56**, `3e0db7e`, based on main: native Windows HTTP selects the standard Selector loop without changing the process-wide policy. **906 backend tests**, nine native checks and **60 stress executions / 240 reset peers** pass. Independent/root review is clear; shutdown/security guards are unchanged.
- **Draft PR #63 / partial #20**, `ae697bc`, based on main: fixed-path metadata reports logical private-index file bytes and distinguishes unmeasured allocation/unknown cloud quota. **914 backend / 126 browser tests and build**, desktop/mobile inspection and independent/root reviews pass. Keep #20/#36 open; resident/staging allocation is not measured.
- **Draft PR #64**, `331fdb7`, stacked on #60: retained quality-trial workspaces/reports, safe recovery projections, and the original four-call/120-second initial-pipeline trial boundary. **959 backend tests (190.302s)** and 30 focused checks pass. This was split from #61 without changing the tested combined file tree.

The user authorized a few hours of independent work and explicitly waived new GitHub/Copilot reviews because its budget is exhausted. Retain independent local review and human merge approval. No merge or default cutover is authorized. Copilot's last #61 review covered `c289eb4`, not the new runtime.

Since previous delivery head `1d2cbd7`, retained #61 production changes are **+47/-1**, tests **+30/-0**; docs are separate. One new pure classifier recognizes the stored canonical navigation message inside the owned chat without resolving its target. No schema, validator, dependency or datastore changed. The schema-description/legacy-allowlist experiment failed one of two probes and was reverted; runtime `c39de25` has exactly the same tracked tree as reviewed direct-trial runtime `2eb6c58`. #59's separate follow-up is production **+43/-11**, tests **+143/-0**. Split #64 and its safe-accounting scope remain unchanged.


## Live acceptance checkpoint

- Empty **32K gpt-oss:20b preload succeeded in 32.205s**. No workaround, process restart or permanent setting change was performed this session. The previous CUDA failure is historical, not the current readiness gate.
- The November 28 authorized #59 retry failed without retaining an HTTP status. The **newly authorized November 29 check** at `67eb727` made **one local call / one hosted request**, received **HTTP 402** before receipt/capture, stopped partial, saved no source and released every reservation. No replay or recovery ran. The exact account/service condition is not established by that status. This hosted allowance is spent. The original workspace stayed read-only; the retained isolated trial ledger records the hosted attempt.

- A fully real saved-source answer passed **four actual stages / 10,567 tokens / 27.43s**, citing support at character **2,730**. This uses a frozen synthetic saved source, not hosted acquisition.
- Four isolated real reviewer calls graded **3/4**: supported, wrong-unit rewrite and missing-evidence acquisition categories passed. The calculation case used `evidence_gap` instead of `unverifiable`; application triage still stopped it as `calculation_required`. No false acceptance occurred in these four cases.
- A hybrid wrong-unit correction passed: **three synthetic original stages + three actual reviewer/writer/reviewer calls**, one rewrite, USD 42 million accepted, original rejected artifacts/pins retained, **8,349 actual tokens / 21.371s**, six owned calls within 7/180.
- Routing development trials remain finite: the prior 4/10 improved to **8/10** at the same 32K/1,024 limits, with unchanged graders and zero hosted calls. All ten route decisions are correct; the sport event year is omitted, and current population puts `current` in period instead of freshness. A two-case schema-description probe passed only population and broke sport span provenance; it was reverted without running the proposed full corpus. Defaults and callers remain unchanged.
- **Latest direct parity passes its measured cases.** Three actual isolated writer calls (synthetic routes) and six actual route/writer calls pass the unchanged three-case checks and independent prose review. Fictional framing, USD 42 million, URL and retrieval date survive; genuine published-result followups disclose absent text and ask for it pasted. The prior accepted Research is explicitly synthetic (four model replies); no hosted search occurs. The new signal describes only navigation text already present in the owned chat. It does not dereference links or add source prose. A full source-context adapter still requires provenance/withdrawal handling across publication, reads and future history; do not imply it exists. Earlier failed direct receipts remain preserved. Those completed trials released their allowances; a newer unknown Devstral attempt is recorded below.


**Latest continuation and recovery:** runtime `2476551` has exactly the tracked tree of `1f41a3d`; the prompt-composition experiment was reverted after trading errors. The rechecked original pair scored 1/2 (sport varies), and four separately frozen development controls scored gpt-oss **2/4**, simplified-prompt gpt-oss **2/4**, and Qwen 2.5 7B **0/4**. Devstral's first control reached 45 seconds with **unknown completion**; remaining cases stopped. This continuation used **15 actual local attempts / zero hosted searches**; saved model choices and defaults are unchanged.

**Recovery completed on November 30 after the user restarted Ollama.** New app/server identities and the loopback listener were verified. The reviewed helper used only the existing `Provider.recover_local` method and one credential-free `GET /api/ps`: zero inference, hosted requests, retries or assistant-initiated restarts. Independent read-only audit confirms every trial run/stage reservation is zero, no pending provider/stage/finishing rows remain, and the linked message's usage stays unknown with null token counts. The prior attempt is conservatively charged one call / 20,428 tokens; its run's 180 seconds is the elapsed cap, not measured inference time.

Preserve the original unknown report and ledger history at `%TEMP%/maestro-requirements-quality-_ltt1_kd/private/workspace.sqlite3`, entry `544550184fd747408b5b6537c205f793`. The original report and before-image hashes are unchanged. The separate receipt is `%TEMP%/maestro-unknown-recovery-20261129-3_9u8rt4/recovery-receipt.json`; eight offline recovery checks plus independent post-recovery audit pass. The prepared assistant restart script was never executed. This resolves only the local recovery gate; routing quality and hosted HTTP 402 remain unresolved.

Key receipts remain outside Git under `%TEMP%`:

| Check | Receipt |
| --- | --- |
| Current original-pair recheck | `maestro-requirements-quality-u84ljsuj/report.json` |
| Frozen development controls | `maestro-qualifier-controls-20261129-t9vzcob8/` |
| Control baseline / rejected simplification | `maestro-qualifier-control-trial-6gs0brn1/report.json` / `maestro-qualifier-control-trial-rte0l8ye/report.json` |
| Qwen comparison | `maestro-qualifier-control-trial-50923u67/report.json` |
| Original Devstral unknown (preserved) | `maestro-qualifier-control-trial-cq5y1vv6/report.json` |
| November 30 supported recovery | `maestro-unknown-recovery-20261129-3_9u8rt4/recovery-receipt.json` |
| #59 failed retry | `maestro-pr59-live-oyz1wl61/report.json` |
| November 29 HTTP 402 check | `maestro-pr59-live-mfvzqaf_/report.json` |
| Latest routing 8/10 | `maestro-requirements-quality-euylpprg/report.json` |
| Latest isolated direct pass | `maestro-direct-stage-9no_zeov/report.json` |
| Latest combined direct pass | `maestro-direct-parity-2kgu6nug/report.json` |
| Reverted qualifier probe | `maestro-requirements-quality-xddiijdl/report.json` |
| Fully real saved tail | `maestro-real-saved-tail-20261128-d210edc13f274dd991cbb28990d3f992.json` |
| Reviewer triage | `maestro-triage-live-20261128-493ac4b2d26449c19e234dcb16756e7e.json` |
| Hybrid correction | `maestro-hybrid-correction-20261128-3deiui0v/report.json` |
| Latest routing | `maestro-routing-edits-20261128-1978e075340447a5bd4217d89139fcac.json` |
| Actual direct parity | `maestro-direct-parity-_ojprk0j/report.json` |
| Isolated direct component | `maestro-direct-stage-tjxubk5w/report.json` |

Preserve the original 45-second unknown trial at `maestro-pr59-live-6ubiikvu/report.json` unchanged. Its earlier approved restart/recovery settled conservatively; evidence is in `maestro-pr59-recovery-f77e1e8220224c76a9e308ac4db6fd4d/`. Private correction/direct harnesses pin their reviewed runtime; inspect and re-pin deliberately before future use, never bypass their unknown-completion stop.

## Next steps

1. Local recovery is complete; retain its conservative accounting and do not replay the original unknown request.
2. Resolve hosted access after HTTP 402; another acceptance attempt requires new bounded authorization. Acquisition plus exact saved reuse remains a merge gate for #59.
3. Keep #60's measured correction success and calculation-category limitation explicit. Core dependencies are #59 -> #60 -> validation-only #64 -> #61. Merge only after human approval; retarget stacked branches afterward.
4. Resolve the remaining routing qualifier failures before default cutover/caller migration and #31 retirement. The finite direct/missing-text cases now pass; published Research still stores only a result link. A validated source-context adapter is separate work, not permission to copy unbound source prose into chat.

## Working bounds

Reuse existing services; no new dependency, datastore or generic engine. Current/refresh claims still require independent origin verification. Preserve source versions, private memory and history; no personal migration or deployment. Graphs, calculations #52, full-page/PDF capture and financial actions are outside this milestone.

Argus at `C:\GitHub\argus` was inspected read-only. It owns market/financial/portfolio records; future integration should consume its API. Preserve its uncommitted work.

| Checkout | Purpose |
| --- | --- |
| `C:\GitHub\maestro` | Synced main |
| `C:\GitHub\maestro-targeted-research-acquisition` | PR #59 |
| `C:\GitHub\maestro-research-http-status` | Preserved independent #59 status review tree |
| `C:\GitHub\maestro-review-triage` | PR #60 |
| `C:\GitHub\maestro-reviewed-chat-routing` | #38 opt-in candidate |
| `C:\GitHub\maestro-index-storage-accounting` | Separate partial #20 file-size/unknown-label candidate |
| `C:\GitHub\maestro-native-shutdown-fix` | Separate #56 Windows native-loop candidate |
| `C:\GitHub\maestro-retained-quality-trials` | Split #64, `fix/retained-research-trials` |

The independent #62/#63 drafts await human review/merge approval. The pre-split #61 history is preserved at local `backup/reviewed-routing-before-quality-split-20261128`; the rebased combined tree matched it exactly (`635e8361`) before this documentation follow-up. Main preview `http://127.0.0.1:8765` uses a fresh synthetic workspace; existing personal data/services remain preserved. Other worktrees remain preserved; use `git worktree list`. Use the pinned `.venv`. Browser suites share port 8777: coordinate runs and never stop another user's preview.
