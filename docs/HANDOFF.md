# Maestro session handoff

Checkpoint: 2026-11-30, Europe/Stockholm. Check live GitHub before acting; this is a checkpoint, not a status feed. Follow `AGENTS.md`.

## Delivered on main

- Main is `218b304`: PR #57 bounded capture/storage, PR #58 Evidence search and the user-merged PR #65 bare-recency historical-period guard. The guard's file tree matches reviewed `cfbd176`; 909 backend tests/build and independent review pass. Public Research remains saved-evidence-only. This branch integrates main without changing acquisition behavior; its refreshed verification is recorded separately below.
- Accepted supplied source text is bounded at 256 KiB. Keep #36 open for remaining acceptance and #20 separate. Legacy chat retains its excerpt clipping.
- November 30 refresh: runtime `33ba589` integrates main `218b304` and passes **936 backend tests (180.865s)**. The subsequent fixture-only `428c4c9` scopes the numeric credential to the real diagnostic screen, preserving production fences and requiring one generic failure event; seven HTTP checks and five independent repetitions pass. New production **+0/-0**, fixture **+14/-4**, docs separate. The routing handoff records the refreshed combined stack validation.

## Candidates

- **PR #59 / #29**, runtime `9a5416f`: explicit default-off acquisition, durable capture, reassessment, writing and review. Safe numeric HTTP failures now survive into existing Research activity without provider error bodies; authentication, cooldown, shared quota and no-retry behavior remain unchanged. Independent correctness/simplicity reviews are clear; **932 backend tests (183.690s)**, 96 focused checks and 24 independent checks pass on the identical reviewed tree. Production follow-up **+43/-11**, tests **+143/-0**; no frontend/schema/dependency/datastore change. The unchanged frontend retains its 127-browser/build baseline. Acquisition plus exact saved reuse remains blocked by the live provider result below.

- **PR #60 / #30**, `feat/research-review-triage`, stacked on #59: one justified rewrite or evidence-gap correction in the original run. New answers capture the approved **7 calls / 180 cumulative seconds**; token/spend caps and one hosted search stay unchanged. Old runs retain captured policies; #29 alone keeps 4 calls/120 seconds. The targeted-row no-progress finding is fixed locally: accepted-row paraphrases cannot replace an unchanged rejection. All **70 focused checks**, **39 combined acquisition/correction checks** and independent integration review pass. Final broad validation, fresh GitHub review and real-model triage measurement remain; no improved model classification is yet claimed.

## Live acceptance checkpoint

The user approved one new bounded check on 2026-11-29. At reviewed `67eb727`, it made **one local call / one hosted request**; hosted search returned **HTTP 402** before receipt/capture. The run stopped partial, saved no source, made no retry and released every reservation. The exact account/service condition is not established by the numeric status. The authorized hosted allowance is spent; another attempt requires resolved provider access and new bounded authorization. The original workspace was read-only; the retained isolated ledger accounts for the test's hosted attempt.

Receipt: `%TEMP%/maestro-pr59-live-mfvzqaf_/report.json`. The independently reviewed private diagnostic harness and 14 diagnostic / seven recovery checks are at `%TEMP%/maestro-pr59-diagnostic-harness-20261129-f0bb81caae9a4ce19782e48786b59537/`. It pins the earlier live-tested head, so inspect/re-pin deliberately before any future authorized run. Do not replay it by default. Preserve prior unknown/recovery receipts unchanged.

The user previously waived new GitHub/Copilot requests because its budget is exhausted. Retain independent local review and human merge approval. No merge or default cutover is authorized. The [routing-branch handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) records the newer correction/routing trials and independent candidates.

## Next steps

1. Resolve hosted access after HTTP 402; with a new bounded authorization, demonstrate one acquisition plus repeat reuse of the exact saved pins. Obtain user merge approval only when ready.
2. Finish #60 validation/review and bounded local triage trial. Merge #59 first, retarget #60 to main and retain user merge approval.
3. Continue #38 routing, then #31 obsolete program-code retirement. #38's issue records the prepared scope and eight frozen routing cases. Combine route and requirements in one memory-free assessment under the same owner/budget; default cutover follows measured results and human guidance.

## Working bounds

Reuse existing services; no new dependency, datastore or generic engine. Current/refresh claims still require independent origin verification. Preserve source versions, private memory and history; no personal migration or deployment. Graphs, calculations #52, full-page/PDF capture and financial actions are outside this milestone.

Argus at `C:\GitHub\argus` was inspected read-only. It owns market/financial/portfolio records; future integration should consume its API. Preserve its uncommitted work.

| Checkout | Purpose |
| --- | --- |
| `C:\GitHub\maestro` | Synced main |
| `C:\GitHub\maestro-targeted-research-acquisition` | PR #59 |
| `C:\GitHub\maestro-review-triage` | PR #60 |

Other worktrees remain preserved; use `git worktree list` to locate them. Use the pinned `.venv` for backend checks. Browser suites share port 8777: coordinate runs and never stop another user's preview. The intermittent native shutdown issue is tracked in #56.
