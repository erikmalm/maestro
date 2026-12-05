# Maestro session handoff

Checkpoint: 2026-12-05, Europe/Stockholm. Self-review of API foundation #69; check live GitHub and follow `AGENTS.md`.

## Current increment: screen publication against current provider credentials

- Outcome: the user chose self-review instead of another Copilot request. Fresh review of #69 `61ee0c0` found one P2 boundary: terminal failure publication loaded current provider settings but screened as local Ollama. A supported Settings switch during inference could make a newly current remote key appear in the original request, then copy that request into chat/title after the stage correctly failed. Runtime fix `23e1e3d` screens with the already-loaded current provider configuration inside the existing publication transaction.
- Acceptance: the synthetic regression rotates provider settings through `PUT /api/provider` during route inference. It demonstrates failing-before publication and verifies no new chat/title/reflection copy, `published=false`, `chat_withheld`, withheld key in workspace readback, known 41/7 token usage, settled zero holds and no replay. Existing lifecycle, size-savepoint, read-binding, privacy and once-only dispatch behavior remain intact. No new abstraction, dependency, datastore, schema, validator, grader, prompt, API contract or rollout default is introduced.
- All **91 focused checks (10.110s)** pass with fake transports. Independent implementation/boundary review is clear at exact runtime `23e1e3ddd8ef8e2b8f894f841236ea31b23d40e8`; the publication guard runs before exchange/title/reflection mutation. **All 1,016 backend tests (233.075s)** pass in this exact runtime with the pinned environment and fake transports; the child integration has its own validation record. Incremental scope: production **+1/-1**, tests **+33/-0**, docs separate. Application/frontend outside this guard and regression remain unchanged; inherited build/UI evidence applies without a redundant UI run.
- Copilot #69 review `6189229441` at `61ee0c0` reported no open code issues; its closer-look note reiterates the existing HTTP 402/capture/exact-reuse and 6/10 gates. The additional P2 above was found by this deeper self-review and is fixed before consolidation. The user explicitly waived a fresh Copilot request in favor of self-review on December 5; no further request or review-thread message was sent.
- Validation #70 retains its corrected frozen-grader continuation fence at `3a7c4d9`, which passed fresh independent self-review and seven fake-transport boundary scenarios. Its schema/validator/grader/corpus/defaults remain unchanged. Carry this parent fix into #70 before its next consolidation; UI-only #61 still needs its planned parent refresh before merging. Existing #67-to-#66 `a243473` and #66-to-#70 `afa5c966` consolidations remain preserved; main stays `ffe8613`.
- No new PR merge, live model/search/account request, recovery/restart or rollout ran. Routing stays **6/10**, all **41 approved local attempts** and both account-reporting GETs are spent, and #59's successful hosted capture/exact reuse remains outstanding after HTTP 402. New live calls need new bounded authorization and each further merge needs human approval. The primary [UI handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) retains private manifests/provider-support context; existing source, evidence, worktrees, previews and private data remain preserved.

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
