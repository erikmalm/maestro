# Maestro session handoff

Checkpoint: 2026-12-04, Europe/Stockholm. PR #60 parent refresh after the user merged #62/#63; check live GitHub before acting and follow `AGENTS.md`.

## Current increment

- Outcome: integrate refreshed parent #59 `154b7a8d1afaa56ed509bde0d627fc9f1520cda6` into PR #60, including delivered main `ffe861302b5b75d234ccc72f21c87b8d534391be`, while preserving the reviewed correction implementation. New answers retain at most **seven calls / 180 cumulative seconds**, unchanged token/spending/search caps and one justified correction; old runs retain their captured four-call/120-second policy. Only this handoff conflicted; application, test and frontend changes combine cleanly. Independent correctness/simplicity integration review is clear at tested merge `bb73eaf44d6d39edc6180c07ac64471f2620c6ae`; subsequent changes record validation only.
- Fresh combined validation: **968 backend tests pass (192.266s)**, including all 19 continuation regressions and the inherited native/accounting checks; **128 browser tests pass (1.5m)** and the production build passes. All workspaces/transports are disposable and synthetic, with zero live model/search/account requests. The unchanged correction and inherited accounting UI retain their respective reviewed desktop/mobile visual baselines. Current-parent-relative application remains **+211/-19**, runner **+24/-2**, tests **+482/-1**; docs/instructions are separate.
- Acceptance uses existing synthetic regressions for useful correction, targeted rejected-item progress, one-cycle stopping, shared capacity, cancellation/deletion/source withdrawal, settings changes, unknown completion/no replay, useful acquisition and equivalent-query stops. Preserve exact parent native/accounting files, the existing reviewed correction source and both API type changes. Manual resolution adds no production/test lines, abstraction, dependency or datastore.
- The user merged #62/#63. Main's exact tested/reviewed #63 `8ca45b6` tree passed **919 backend tests, 126 browser tests and build**; refreshed #59 `154b7a8` passed **946 backend tests, 128 browser tests and build**. These are delivered/parent baselines, not fresh #60 results. Keep #20/#36 open for physical allocation/staging/cloud acceptance.
- **No PR merge, live model/search/account read, recovery, prompt/profile/schema/validator/grader/default change or caller retirement is included.** #59's successful hosted capture plus exact saved reuse remains required before its merge; #60 remains dependent on #59 and human approval. Keep the finite wrong-unit correction success and calculation-category limitation explicit; this integration does not establish improved model quality.
- The [current routing handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md) records the verified provider-account investigation and private evidence. Its two approved metadata GETs are complete, with no search/model call and no restored-search claim. The earlier hosted allowance and **41/41 local attempts** remain spent; routing stays **6/10**. Ollama support is pending. Other worktrees, previews, personal data and retained receipts remain preserved; refresh the dependent #64/#61/#66/#67/#68 candidates separately.

## Delivered on main

- Main is `ffe861302b5b75d234ccc72f21c87b8d534391be`: #62/#63 are delivered alongside bounded capture/storage, searchable Evidence and the bare-recency historical-period guard. Public Research remains saved-evidence-only. This branch's explicit acquisition remains default-off.
- Accepted supplied source text is bounded at 256 KiB. Logical archive/private-index file sizes are distinguished from unmeasured allocation/cloud storage. Keep #36/#20 open for remaining acceptance; legacy chat retains its excerpt clipping.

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
2. This refresh prepares #60 on current #59 while provider access is unresolved. After #59 meets its gates and the user approves its merge, retarget #60 to main and retain separate human approval; follow with #64 and #61. Preserve correction results and the calculation-category limitation; refresh dependent branches bottom-up.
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
