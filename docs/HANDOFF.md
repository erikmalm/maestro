# Maestro session handoff

Checkpoint: 2026-11-28, Europe/Stockholm. Check live GitHub before acting; this is a checkpoint, not a status feed. Follow `AGENTS.md`.

## Delivered on main

- Main is `b02b193`: PR #57 bounded capture/storage (`63979fc`), then PR #58 keyword/domain/UTC-date Evidence search. Fresh Copilot reviews recommended approval; the user approved both merges. Main is clean and public Research remains saved-evidence-only.
- Accepted supplied source text is bounded at 256 KiB. Keep #36 open for remaining acceptance and #20 separate. Legacy chat retains its excerpt clipping.

## Candidates

- **PR #59 / #29**, head `67eb727`, tested runtime `a25eee7`: explicit default-off acquisition, durable capture, reassessment, writing and review. The **925 backend / 127 browser tests and build**, 162 focused checks and independent reviews remain the baseline. Copilot's latest review has no open code findings; live acquisition/reuse remains unverified after the bounded failure below.
- **PR #60 / #30**, head `197340b`, tested runtime `fe21ca4`, stacked on #59: one correction, **7 calls / 180 cumulative seconds** for new answers, existing token/spend/search caps. Its **947 backend / 26 Research browser tests and build**, focused checks and independent reviews remain the baseline. The latest local trials below now measure wrong-unit triage and a complete hybrid rewrite cycle, with a remaining calculation-category miss.
- **PR #61 / #38**, runtime `f3f162f` (tree-identical to tested `39c42d8`), now stacked on #64/#60: opt-in **Review request**, captured request time across midnight and clearer routing/edit instructions. **997 backend tests pass (219.994s)**. The **136-browser/build** baseline is at `d568e78`; the frontend tree is identical. One earlier full run at `39c42d8` hit two tracked #56 shutdown failures; all eight native checks and the complete rerun passed. Independent correctness/simplicity reviews are clear. Latest actual routing is **4/10**, so default rollout and caller retirement are not ready.
- **Draft PR #62 / #56**, `3e0db7e`, based on main: native Windows HTTP selects the standard Selector loop without changing the process-wide policy. **906 backend tests**, nine native checks and **60 stress executions / 240 reset peers** pass. Independent/root review is clear; shutdown/security guards are unchanged.
- **Draft PR #63 / partial #20**, `ae697bc`, based on main: fixed-path metadata reports logical private-index file bytes and distinguishes unmeasured allocation/unknown cloud quota. **914 backend / 126 browser tests and build**, desktop/mobile inspection and independent/root reviews pass. Keep #20/#36 open; resident/staging allocation is not measured.
- **Draft PR #64**, `331fdb7`, stacked on #60: retained quality-trial workspaces/reports, safe recovery projections, and the original four-call/120-second initial-pipeline trial boundary. **959 backend tests (190.302s)** and 30 focused checks pass. This was split from #61 without changing the tested combined file tree.

The user authorized a few hours of independent work and explicitly waived new GitHub/Copilot reviews because its budget is exhausted. Retain independent local review and human merge approval. No merge or default cutover is authorized. Copilot's last #61 review covered `c289eb4`, not the new runtime.

Since reviewed `c289eb4`, #61's new application changes are **+29/-6**, routing runner **+7/-4**, tests/fixtures **+56/-6**; docs are separate. Split #64 has no application change, quality runners **+263/-183**, tests **+221/-4**. No dependency/datastore was added. Its shared `safe_accounting` helper only exports recovery identities and scalar usage; complete original ledgers remain in retained private databases.

## Live acceptance checkpoint

- Empty **32K gpt-oss:20b preload succeeded in 32.205s**. No workaround, process restart or permanent setting change was performed this session. The previous CUDA failure is historical, not the current readiness gate.
- The one authorized #59 retry spent **one local call / one hosted request**, ended partial with `acquisition_failed`, saved no capture and released all reservations. **No automatic retry ran; the hosted allowance is spent.** The original harness did not retain HTTP status, so do not infer a credential/service cause. Its guarded successor records a safe numeric status for future authorized checks.
- A fully real saved-source answer passed **four actual stages / 10,567 tokens / 27.43s**, citing support at character **2,730**. This uses a frozen synthetic saved source, not hosted acquisition.
- Four isolated real reviewer calls graded **3/4**: supported, wrong-unit rewrite and missing-evidence acquisition categories passed. The calculation case used `evidence_gap` instead of `unverifiable`; application triage still stopped it as `calculation_required`. No false acceptance occurred in these four cases.
- A hybrid wrong-unit correction passed: **three synthetic original stages + three actual reviewer/writer/reviewer calls**, one rewrite, USD 42 million accepted, original rejected artifacts/pins retained, **8,349 actual tokens / 21.371s**, six owned calls within 7/180.
- Routing development trials were 3/8 initially, an intermediate 5/8, then **4/10** after adding prior-result rewrite and factual-update cases. An installed Qwen 3.5 9B comparison was 3/8; saved model settings were not changed. Current/factual routing, exact spans and freshness remain unreliable; these are development fixtures, not broad accuracy claims.
- Actual route/direct parity failed. A separate direct-component trial with three seeded routes preserved the rewrite URL/date/amount but expanded USD to US dollars, failing strict code preservation. The genuine published-result followup still forwarded its link instead of requesting missing text. **Exact rewrite and published-result followup parity remain unmet.** No newly unknown completion or held allowance remains from any real trial.

Key receipts remain outside Git under `%TEMP%`:

| Check | Receipt |
| --- | --- |
| #59 failed retry | `maestro-pr59-live-oyz1wl61/report.json` |
| Fully real saved tail | `maestro-real-saved-tail-20261128-d210edc13f274dd991cbb28990d3f992.json` |
| Reviewer triage | `maestro-triage-live-20261128-493ac4b2d26449c19e234dcb16756e7e.json` |
| Hybrid correction | `maestro-hybrid-correction-20261128-3deiui0v/report.json` |
| Latest routing | `maestro-routing-edits-20261128-1978e075340447a5bd4217d89139fcac.json` |
| Actual direct parity | `maestro-direct-parity-_ojprk0j/report.json` |
| Isolated direct component | `maestro-direct-stage-tjxubk5w/report.json` |

Preserve the original 45-second unknown trial at `maestro-pr59-live-6ubiikvu/report.json` unchanged. Its earlier approved restart/recovery settled conservatively; evidence is in `maestro-pr59-recovery-f77e1e8220224c76a9e308ac4db6fd4d/`. Private correction/direct harnesses pin their reviewed runtime; inspect and re-pin deliberately before future use, never bypass their unknown-completion stop.

## Next steps

1. Diagnose the hosted failure without replay; another hosted acceptance attempt requires a new bounded authorization. Acquisition plus exact saved reuse remains a merge gate for #59.
2. Keep #60's measured correction success and calculation-category limitation explicit. Core dependencies are #59 -> #60 -> validation-only #64 -> #61. Merge only after human approval; retarget stacked branches afterward.
3. Resolve combined routing and source-followup parity before default cutover/caller migration and #31 retirement. Published Research stores only a result link; a validated source-context adapter is not implemented. Do not solve this by blindly copying source text into chat or relaxing pins/privacy.

## Working bounds

Reuse existing services; no new dependency, datastore or generic engine. Current/refresh claims still require independent origin verification. Preserve source versions, private memory and history; no personal migration or deployment. Graphs, calculations #52, full-page/PDF capture and financial actions are outside this milestone.

Argus at `C:\GitHub\argus` was inspected read-only. It owns market/financial/portfolio records; future integration should consume its API. Preserve its uncommitted work.

| Checkout | Purpose |
| --- | --- |
| `C:\GitHub\maestro` | Synced main |
| `C:\GitHub\maestro-targeted-research-acquisition` | PR #59 |
| `C:\GitHub\maestro-review-triage` | PR #60 |
| `C:\GitHub\maestro-reviewed-chat-routing` | #38 opt-in candidate |
| `C:\GitHub\maestro-index-storage-accounting` | Separate partial #20 file-size/unknown-label candidate |
| `C:\GitHub\maestro-native-shutdown-fix` | Separate #56 Windows native-loop candidate |
| `C:\GitHub\maestro-retained-quality-trials` | Split #64, `fix/retained-research-trials` |

The independent #62/#63 drafts await human review/merge approval. The pre-split #61 history is preserved at local `backup/reviewed-routing-before-quality-split-20261128`; the rebased combined tree matched it exactly (`635e8361`) before this documentation follow-up. Main preview `http://127.0.0.1:8765` uses a fresh synthetic workspace; existing personal data/services remain preserved. Other worktrees remain preserved; use `git worktree list`. Use the pinned `.venv`. Browser suites share port 8777: coordinate runs and never stop another user's preview.
