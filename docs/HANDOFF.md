# Maestro session handoff

Checkpoint: 2026-12-04, Europe/Stockholm. PR #64 retained-trial parent refresh after the user merged #62/#63; check live GitHub before acting and follow `AGENTS.md`.

## Current increment

- Outcome: integrate refreshed #60 `09bc6aec9524ca2a296fe842b0f32763d9d2aa8f` into PR #64, including #59 `154b7a8` and delivered main `ffe8613`, while preserving the reviewed retained-trial implementation. Only this handoff conflicted; source/tests combine cleanly. Independent correctness/simplicity merged-head review is clear at tested merge `e8d33771463c87f38cc26d6ae7c5051d8c87dfd7`; subsequent changes record validation only. Manual resolution adds no application/runner/test lines, abstraction, dependency or datastore.
- Acceptance: preserve workspaces and an exclusive incomplete report before setup; retain original ledgers after unknown completion and setup/readback failures; stop later cases without replay; export only allowlisted scalar recovery metadata, never configuration/prompts/keys/payloads; distinguish actual and synthetic counts. Both runners keep the initial **four-call/120-second** measurement with continuation disabled, independently of #60's production seven-call/180-second policy. Accepted and rejected initial answers must both stop within four counted inference requests in synthetic regressions.
- The existing small shared `safe_accounting` helper gives both report exporters the same explicit scalar allowlist. It samples retained synthetic ledgers without rewriting them; no generic accounting engine or new datastore is introduced. Runner/quality-test source must remain byte-identical to prior #64 `ec5040d` and reviewed runtime `50252e4`; all application/frontend files must match parent #60 exactly.
- #60's fresh baseline is **968 backend tests (192.266s), 128 browser tests (1.5m) and build passing**. This checkout uses main's pinned Python environment with this worktree as cwd; requirements/package/lock files match. The frontend is unchanged from the reviewed parent, so its fresh browser/build and prior visual baseline apply without another dependency installation or UI run. Fresh #64 validation passes **30 focused runner/corpus checks (48.687s)** and **980 full backend tests (205.255s)** with fake transports. No new UI/build run was needed for the byte-identical frontend. Parent-relative application remains **+0/-0**, runners **+263/-183**, tests **+221/-4**; docs separate.
- **No live model/search/account request, recovery/restart, parent/child PR merge, schema/validator/grader/prompt/profile/default change or caller retirement is included.** Parent #59's successful hosted capture/exact reuse and human merge approval remain required. The two approved account-reporting GETs are complete; they do not establish search access. **41/41 local attempts** and the earlier hosted allowance remain spent; routing stays **6/10**. Use the [current routing handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) for private-evidence receipts and support status. Existing worktrees, previews and personal data remain preserved.

## Delivered on main

- Main is `ffe861302b5b75d234ccc72f21c87b8d534391be`: #62/#63 are delivered alongside bounded capture/storage, searchable Evidence and the bare-recency historical-period guard. Public Research remains saved-evidence-only. This branch's explicit acquisition remains default-off.
- Accepted supplied source text is bounded at 256 KiB. Logical archive/private-index file sizes are distinguished from unmeasured allocation/cloud storage. Keep #36/#20 open for remaining acceptance; legacy chat retains its excerpt clipping.

## Historical PR #64 readiness (December 2)

- **PR #64**, independently reviewed runtime `50252e4cd1c32e40407b29798e44bab9b93a494c`, has no identified branch-local correctness/simplicity blocker for human review. The scalar accounting allowlist excludes nested configuration and payloads; original ledgers/workspaces remain retained, unknown completion stops later cases, and the initial four-call/120-second trial disables correction without automatic replay.
- All **30 focused runner/corpus checks pass (57.739s)** in the existing pinned project environment using fake transports. The earlier **959 standalone backend tests (190.302s)** and **1,010 combined integration tests (219.099s)** remain historical baselines; no full suite was rerun for this readiness review.
- This checkpoint changes only documentation: application/runner/tests **+0/-0**, no new abstraction, dependency or datastore, and zero live model/hosted calls. Human merge approval and the parent sequence **#59 -> #60 -> #64 -> #61** remain required; readiness for review does not authorize a merge or default cutover.

## Historical candidate baselines (November 30)

- November 30 refresh: runtime `33ba589` integrates main `218b304` and passes **936 backend tests (180.865s)**. The subsequent fixture-only `428c4c9` scopes the numeric credential to the real diagnostic screen, preserving production fences and requiring one generic failure event; seven HTTP checks and five independent repetitions pass. New production **+0/-0**, fixture **+14/-4**, docs separate. The routing handoff records the refreshed combined stack validation.

### Earlier candidates

- **PR #59 / #29**, runtime `9a5416f`: explicit default-off acquisition, durable capture, reassessment, writing and review. Safe numeric HTTP failures now survive into existing Research activity without provider error bodies; authentication, cooldown, shared quota and no-retry behavior remain unchanged. Independent correctness/simplicity reviews are clear; **932 backend tests (183.690s)**, 96 focused checks and 24 independent checks pass on the identical reviewed tree. Production follow-up **+43/-11**, tests **+143/-0**; no frontend/schema/dependency/datastore change. The unchanged frontend retains its 127-browser/build baseline. Acquisition plus exact saved reuse remains blocked by the live provider result below.

- **PR #60 / #30**, `feat/research-review-triage`, stacked on #59: one justified rewrite or evidence-gap correction in the original run. New answers capture the approved **7 calls / 180 cumulative seconds**; token/spend caps and one hosted search stay unchanged. Old runs retain captured policies; #29 alone keeps 4 calls/120 seconds. The targeted-row no-progress finding is fixed locally: accepted-row paraphrases cannot replace an unchanged rejection. All **70 focused checks**, **39 combined acquisition/correction checks** and independent integration review pass. Final broad validation, fresh GitHub review and real-model triage measurement remain; no improved model classification is yet claimed.

## Live acceptance checkpoint

The user approved one new bounded check on 2026-11-29. At reviewed `67eb727`, it made **one local call / one hosted request**; hosted search returned **HTTP 402** before receipt/capture. The run stopped partial, saved no source, made no retry and released every reservation. The exact account/service condition is not established by the numeric status. The authorized hosted allowance is spent; another attempt requires resolved provider access and new bounded authorization. The original workspace was read-only; the retained isolated ledger accounts for the test's hosted attempt.

Receipt: `%TEMP%/maestro-pr59-live-mfvzqaf_/report.json`. The independently reviewed private diagnostic harness and 14 diagnostic / seven recovery checks are at `%TEMP%/maestro-pr59-diagnostic-harness-20261129-f0bb81caae9a4ce19782e48786b59537/`. It pins the earlier live-tested head, so inspect/re-pin deliberately before any future authorized run. Do not replay it by default. Preserve prior unknown/recovery receipts unchanged.

The user previously waived new GitHub/Copilot requests because its budget is exhausted. Retain independent local review and human merge approval. No merge or default cutover is authorized. The [routing-branch handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) records the newer correction/routing trials and independent candidates.

## Next steps

1. Resolve hosted access after HTTP 402; with a new bounded authorization, demonstrate one acquisition plus repeat reuse of the exact saved pins. Obtain user merge approval only when ready.
2. This refresh prepares #64 on current #60 while provider access is unresolved. Merge order remains #59 -> #60 -> #64 -> #61, with each parent acceptance gate and separate human approval retained. Refresh #61 and its quality-runner children independently; do not merge them through this review.
3. Routing #38 and retirement #31 remain gated by the unchanged measured quality requirements and human approval. The full routing corpus is 6/10 and all 41 approved local attempts are spent. Any further live experiment needs a new bounded purpose, independent review and applicable authorization.

## Working bounds

Reuse existing services; no new dependency, datastore or generic engine. Current/refresh claims still require independent origin verification. Preserve source versions, private memory and history; no personal migration or deployment. Graphs, calculations #52, full-page/PDF capture and financial actions are outside this milestone.

Argus at `C:\GitHub\argus` was inspected read-only. It owns market/financial/portfolio records; future integration should consume its API. Preserve its uncommitted work.

| Checkout | Purpose |
| --- | --- |
| `C:\GitHub\maestro` | Synced main |
| `C:\GitHub\maestro-targeted-research-acquisition` | PR #59 |
| `C:\GitHub\maestro-review-triage` | PR #60 |

Other worktrees remain preserved; use `git worktree list` to locate them. Use the pinned `.venv` for backend checks. Browser suites share port 8777: coordinate runs and never stop another user's preview. The native shutdown fix is delivered by #62; preserve its lifecycle/security regression checks.
