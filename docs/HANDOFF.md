# Maestro session handoff

Checkpoint: 2026-12-04, Europe/Stockholm. Copilot feedback on #69/#70; check live GitHub and follow `AGENTS.md`.

## Current increment: stop unverified restricted routing assessments

- Outcome: address [Copilot #70 comment 4799993857](https://github.com/erikmalm/maestro/pull/70#discussion_r4799993857), reviewed at `f9bc3c1`. The frozen grader can fail on a qualifier before checking constraints, masking a simultaneous restriction defect. The runner now stops after `assessment_error` on a fixture with expected restrictions instead of dispatching another case. It retains the original failure category and pass/fail criteria, without pretending that restrictions were verified.
- Acceptance/tradeoff: combined missing-period/missing-constraint output stops at one request/run/stage with settled usage, zero holds and no recovery; the same conservative bound also stops restricted period-only errors. Unrestricted assessment errors and known invalid-schema cases can still continue; valid restricted cases, unknown/held recovery precedence and original requirements mode remain unchanged. The corpus, grader, schemas, validators, prompts, application/frontend and rollout defaults are byte-identical to prior #70.
- Both new stop scenarios demonstrated **two requests before the fix and one afterward**. All **32 focused checks (38.018s)** pass with fake transports. **All 1,038 full backend tests (249.713s)** pass with fake transports. Independent correctness/simplicity review is clear at runtime `26bab74`; subsequent handoff edits preserve its source/test blobs. Application/frontend are unchanged, so the existing foundation build/UI evidence applies without another UI run. Fix scope: application **+0/-0**, runner **+4/-2**, tests **+39/-7**, README **+1/-1**; handoff separate. No new abstraction, dependency, datastore or second grader is introduced.
- [Copilot #69 review 6189229441](https://github.com/erikmalm/maestro/pull/69#pullrequestreview-6189229441) covers current API head `61ee0c0` and reports no open code issues. Its closer-look note reiterates the existing HTTP 402/capture/exact-reuse and 6/10 routing gates; no #69 code change or gate waiver follows. #70's review `6189203924` contains the single runner-stop finding above. The substantive corrected #70 head still needs fresh review; the previous quota waiver for assistant-initiated requests remains in effect until changed by the user.
- User-approved consolidations remain #67 into #66 (`a243473`) and #66 into #70 (`afa5c966`), with exact tested source and history preserved; #66/#67 are closed/merged. #70 remains on API #69 `61ee0c0`, independently of UI-only #61. Main stays `ffe8613`. The primary [UI handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) retains complete merge receipts and private manifests/provider-support context.
- No additional merge, live model/search/account request, recovery/restart or rollout ran. Routing stays **6/10**, all **41 approved local attempts** and both account-reporting GETs are spent, and #59's successful hosted capture/exact reuse remains outstanding after HTTP 402. New live calls need new bounded authorization and each further merge needs human approval. Existing worktrees, previews, source/evidence and private data remain preserved.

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
