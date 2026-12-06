# Maestro session handoff

Checkpoint: 2026-12-06, Europe/Stockholm. User-approved #70 consolidation into #69; check live GitHub and follow `AGENTS.md`.

## Current increment: #70 merged into #69

- Outcome: the user explicitly approved #70 into #69. GitHub merged reviewed head `e8fb0e46e0c0b89cacfafb790938591a9408b9ff` as `409b2b6709f7c43eb5376b95e2bab5488b6d4b4b` into `feat/owned-reviewed-chat-api`. #70 is closed/merged and retains prior approved #67-to-#66 `a243473` and #66-to-#70 `afa5c966`. #69 remains an open draft targeting #60 `f46e41b`; main stays `ffe8613`. UI-only #61 requires its planned refresh against this parent before merging.
- Verification: the merge has parents `a99d7ad` and approved `e8fb0e4`; its exact tree `e64cbca8c1e7df94eef1d05270185a9bb2dcd1bc` equals the reviewed/tested #70 tree. Independent post-merge ancestry/scope audit is clear; reviewed source remains in history. Existing **1,039 combined backend tests (272.336s)** and clear repeated head-specific independent reviews apply without another unchanged-source run. Parent API baseline remains 91 focused/1,016 backend checks; routing baseline remains 32 focused/1,038 backend checks, plus seven routing and four additional credential-rotation fake-transport probes. Subsequent changes only record this handoff.
- Combined scope against #60: application **+512/-40**, validation runner **+231/-71**, tests/corpus **+1,202/-1**, README **+13/-1**; handoff separate. Application changes are reviewed routing/direct/clarification/Research handoff, final memory revision checks, atomic bounded publication and current-provider credential screening. Validation retains strict transport/counting, frozen corpus/grader, exact trial thinking controls, scalar diagnostics and conservative restricted-assessment/recovery stops. No new abstraction, dependency, datastore, schema, validator, grader, corpus, prompt or rollout-default change from this consolidation. Workspace UI remains separate in #61; frontend changes here are only the typed API contract.
- The user chose self-review instead of another Copilot request. Current-provider publication fix `23e1e3d` and runner correction `26bab74` are tested and independently reviewed; the last repeated reviews cleared exact heads `a99d7ad`/`e8fb0e4`. No additional review request was sent. Original/refreshed worktrees, reviewed commits and all source/evidence remain preserved. The primary [UI handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) retains complete private manifests/provider-support context.
- Only this feature-branch consolidation was newly approved. No other PR merge, live model/search/account request, recovery/restart or rollout ran. Routing stays **6/10**, all **41 approved local attempts** and both account-reporting GETs are spent, and #59's successful hosted capture/exact reuse remains outstanding after HTTP 402. New live calls need new bounded authorization and each further merge needs human approval. Main delivery, default cutover and legacy-caller retirement remain gated.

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
2. #64 is already merged into #60. The proposed sequence is #59 -> #60 -> backend/API foundation, followed by its separate UI #61 and validation-tooling children. #66 follows validation and #67 follows #66; the validation child absorbs #68. Each parent acceptance gate and separate human approval remain required.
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
