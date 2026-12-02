# Maestro session handoff

Checkpoint: 2026-12-02, Europe/Stockholm. The model screen and independent PR refreshes below are new; combined application validation remains the November 30 baseline. Check live GitHub before acting; this is a checkpoint, not a status feed. Follow `AGENTS.md`. This routing-branch handoff is newer than main's handoff, which links here.

## December 2 continuation

- The user authorized independent continuation while retaining merge/default-cutover approval. The existing guarded runner screened installed `qwen3.5:9b-q4_K_M` at clean `aa3c489`, with production-selected `think=false`, 32K context/1,024 output and unchanged frozen controls/graders. It passed **3/4**: Library hours incorrectly sets `period=latest` while retaining the correct `freshness=latest`; the other controls pass. Exactly **four actual calls / 13,903 tokens / 22.874 transport seconds / zero hosted requests**, all run/stage reservations zero, no pending provider/finishing/acquisition rows, no retry or unknown completion. Independent read-only audit is clear. The conditional original pair was not run; this screen reached **23/26 attempts**. No saved model, prompt, schema, validator or rollout change was adopted.
- The reviewed plan, copied existing wrapper/fixtures, output and byte-identical receipts are retained outside Git at `C:\Users\malme\AppData\Local\Maestro\handoff-evidence\2026-12-02-qwen-screen`. Under `artifacts/`, the report is `maestro-qualifier-control-trial-m3uwfxva/report.json` (SHA-256 `b8ac285bf5326354d0acac2ec456e7cf6d7c1f13d54418f3e466bae8ba95ca7d`); its workspace is `maestro-requirements-quality-4dgtcd8t/private/workspace.sqlite3` (SHA-256 `fd715ce1d927afc72fd2c9312402ec157ef43094603c9e3471ff70168ef3ad02`). Originals remain unchanged. No further inference is planned from this failed screen.
- A separate validation-only candidate, `feat/quality-thinking-controls`, reviewed code `dcf248087435ef2f2b7d183201796f96c437a109`, adds optional advertised `--thinking` profiles to the existing runner with a typed preflight/transport check and exact sent-value reporting. Application production **+0/-0**, runner **+27/-6**, tests **+75/-3**, docs separate; no new abstraction, dependency or datastore. **1,015 backend tests (235.183s)**, 24 focused checks and independent correctness/simplicity review pass. Production provider settings and defaults are unchanged.
- Its separately reviewed thinking-on comparison passed **2/2** selected frozen controls (Library hours and rainfall), versus **1/2** for the same pair with thinking off. Exactly **two actual calls / 8,312 tokens / 29.249 transport seconds / zero hosted requests**, exact sent Boolean `true`, all accounting settled; independent read-only audit is clear. Library hours now has null period and correct latest freshness; rainfall passes both profiles. This is finite evidence, not the four-control/ten-case rollout gate. The phase is now **25/26 attempts**, with no further inference planned. The new private root `C:\Users\malme\AppData\Local\Maestro\handoff-evidence\2026-12-02-qwen-thinking-screen` preserves the reviewed plan/wrapper and byte-identical `artifacts/maestro-qualifier-control-trial-fq3ud8wz/report.json` (SHA-256 `af565610c311830072ca4df7903ec9af3726ec243f72f00c6f94b2d4e07d06db`) plus `artifacts/maestro-requirements-quality-xn1nswej/private/workspace.sqlite3` (SHA-256 `d43fd15b7027f40080efa84e87eadea0156d916434cab53bf80c3798c84d158f`). Originals and earlier failed results remain unchanged.
- Independent **PR #62** is refreshed onto main `218b304`, reviewed runtime `90da6c1`, with **910 backend tests passing (190.091s)**. **PR #63** is refreshed at reviewed runtime `f408950`, with **918 backend tests (159.707s), 126 browser tests and build passing**. Its initial full run hit the known #56 shutdown race; focused native checks and the complete rerun passed without guard changes. Both keep their original production/test diffs and are ready for human review. **PR #64**, current head `ec5040d` and independently reviewed runtime `50252e4`, is also ready after a fresh clear audit and **30 focused checks (57.739s)**; its 959 standalone/1,010 combined full-suite results remain historical baselines. All three await human merge approval.
- Main `http://127.0.0.1:8765` and routing candidate `http://127.0.0.1:8791` were started in separate empty synthetic workspaces, with archive saving/background reflection off. Fresh builds and health/API checks pass. Personal storage is unchanged. Ollama is running; hosted HTTP 402 remains unresolved and no hosted attempt was made.

## Delivered on main

- Main is `218b304`: PR #57 bounded capture/storage, PR #58 Evidence search and the user-merged PR #65 bare-recency historical-period guard. Its file tree matches reviewed `cfbd176`; 909 backend tests/build and independent review pass. Public Research remains saved-evidence-only.
- Accepted supplied source text is bounded at 256 KiB. Keep #36 open for remaining acceptance and #20 separate. Legacy chat retains its excerpt clipping.

## Candidates

- **Stack refreshed bottom-up:** main `218b304` -> #59 -> #60 -> #64 -> #61, preserving reviewed history and keeping inherited fixes out of #61's base-relative diff. Current #59/#60/#64 heads are `585c374` / `ea7f40f` / `ec5040d`; #61 application runtime is `e8b4339`, with December 2 documentation only above it. This includes both the merged guard and #59's previously reviewed HTTP diagnostics. Independent integration review is clear at `e8b4339`. A numeric-credential fixture collision was corrected in `428c4c9`: production **+0/-0**, test **+14/-4**, no new abstraction; seven HTTP checks and five independent repetitions pass. The refreshed routing baseline passes **1,010 backend tests (219.099s)**, 71 focused checks and the fresh build. Frontend files are unchanged from the 136-browser/desktop/mobile baseline.

- **PR #59 / #29**, head `585c374`, refreshed production runtime `33ba589`: safe numeric hosted HTTP failures are retained without provider bodies/headers, accounting changes or retry. **936 backend tests (180.865s)** pass after main integration; the fixture-only follow-up above is independently reviewed. The earlier 96 focused / 24 independent checks and unchanged 127-browser/build baseline remain recorded. Acquisition/reuse remains unverified after HTTP 402 below.

- **PR #60 / #30**, head `197340b`, tested runtime `fe21ca4`, stacked on #59: one correction, **7 calls / 180 cumulative seconds** for new answers, existing token/spend/search caps. Its **947 backend / 26 Research browser tests and build**, focused checks and independent reviews remain the baseline. The latest local trials below now measure wrong-unit triage and a complete hybrid rewrite cycle, with a remaining calculation-category miss.
- **PR #61 / #38**, reviewed runtime `c39de25` (tree-identical to `2eb6c58`), stacked on #64/#60: outer routing examples, exact qualifier-preserving edits and a same-chat navigation-pointer availability signal. **999 backend tests pass (208.917s)**, with 40 focused tests and the fresh production build. One earlier full run hit tracked #56 shutdown failure; all eight native checks and this full rerun pass without guard changes. The unchanged frontend retains its 136-browser/desktop/mobile baseline. Independent correctness/simplicity and prose reviews are clear. Latest routing is **8/10**, with all ten route choices correct but two qualifier-assignment failures; defaults/caller retirement remain gated. Both three-case direct trials now pass as detailed below.

- **PR #62 / #56**, `e9c7a57`, ready for human review on main `218b304`: native Windows HTTP selects the standard Selector loop without changing the process-wide policy. **910 backend tests**, including nine native checks, pass. Earlier **60 stress executions / 240 reset peers** remain the historical baseline. Fresh independent/root review is clear; shutdown/security guards are unchanged.
- **PR #63 / partial #20**, `7d4bf0f`, ready for human review on main `218b304`: fixed-path metadata reports logical private-index file bytes and distinguishes unmeasured allocation/unknown cloud quota. **918 backend / 126 browser tests and build** pass; the unchanged frontend retains earlier desktop/mobile inspection. Fresh independent/root review is clear. Keep #20/#36 open; resident/staging allocation is not measured.
- **PR #64**, `ec5040d`, ready for human review and stacked on #60: retained quality-trial workspaces/reports, safe recovery projections, and the original four-call/120-second initial-pipeline trial boundary. Fresh independent review and **30 focused checks (57.739s)** pass; **959 backend tests (190.302s)** remain the standalone full-suite baseline. This was split from #61 without changing the tested combined file tree.

The user authorized focused independent work and explicitly waived new GitHub/Copilot reviews because its budget is exhausted. Retain independent local review and human merge approval. No further merge or default cutover is authorized. Copilot's last #61 review covered `c289eb4`, not the new runtime. The #60/#61/#64 paragraphs above preserve pre-refresh validation baselines; use the refreshed runtime/checkpoint for current integration results.

Since previous delivery head `1d2cbd7`, retained #61 production changes are **+47/-1**, tests **+30/-0**; docs are separate. One new pure classifier recognizes the stored canonical navigation message inside the owned chat without resolving its target. No schema, validator, dependency or datastore changed. The schema-description/legacy-allowlist experiment failed one of two probes and was reverted; runtime `c39de25` has exactly the same tracked tree as reviewed direct-trial runtime `2eb6c58`. #59's separate follow-up is production **+43/-11**, tests **+143/-0**. Split #64 and its safe-accounting scope remain unchanged.


## Live acceptance checkpoint

- **November 30 routing experiment rejected:** isolated `d22c7fc` changes only the final extraction message into an ordered checklist (experiment production **+18/-9**, no tests/abstraction added). Its 1,010 backend tests (230.602s), 49 focused checks, six fake wrapper checks and independent static review pass, but actual gpt-oss scores **3/4** on the unchanged four development controls. The failed Library-hours case puts `latest` in period and invents `current` freshness absent from the request; canonical provenance validation rejects it. The other three controls pass. This is not retained in #61 and the ten-case corpus was not rerun. Exactly **four actual calls / 14,999 tokens / 41.655 measured seconds / zero hosted requests**, all reservations zero, no unknown completion or retry. Independent read-only audit confirms the report/database unchanged. Combined with the preceding 15 attempts, this comparison phase has used **19 of its 26 local attempts**; no further model call is planned from this result.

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

**Permanent private evidence archive:** `C:\Users\malme\AppData\Local\Maestro\handoff-evidence\2026-12-01-resume`. Read its `README.txt` and `retention-manifest.json` before inspecting archived data. The December 1 preservation pass copied **168 files / 38 artifact roots / 7,039,196 source bytes**, including **36 SQLite files**, complete linked synthetic archive/index workspaces, private harnesses and recovery before-images. Every source and copied file's size/SHA-256 matched before and after copying; originals remain unchanged. No model/hosted call, restart, application change or merge ran. Only documentation is added to Git.

| Archive file (relative to the permanent root) | SHA-256 |
| --- | --- |
| `retention-manifest.json` | `71b152adbb0a1296f1d99943c9cea4a6ee6460835f402a2860d7e9c8659c8b9e` |
| `retention-plan.json` | `b3fcc0cffcd74eb95f6c0afbeaf32fd6cf6ebe9cebf8c2e4ac585df2ad066a67` |
| `repository/rejected-routing-history.bundle` | `9887df3d5e1b4ab4ef919a234267aae7066e38406253fc22885e3e78a52e49b9` |
| `preserve_evidence.py` | `d068394f915be405ec069b9e6114eb37639c5c362ee0e8eb44baf0b16cf4bd37` |
| `independent-verification.json` | `0c9fa40f80b3c3599138181db34a6fed7f4bde171656df69cab9896a61d58432` |

The manifest maps each original absolute path to its preserved relative path and per-file hash. Resolve the receipt names in the table below under the permanent root's `artifacts/` directory; their historical `%TEMP%` originals still exist but are no longer required for preservation. Reports, scripts and databases retain their original bytes and embedded paths. Use the mapping instead of editing them. Do not execute archived harnesses or the stale restart helper; inspect, copy and deliberately re-pin a new reviewed harness before any separately authorized live trial. The utility's `verify` mode checks copies/bundle without trial execution or source TEMP files.

The Git bundle preserves full history for rejected experiment `d22c7fcbc87c73ad95ca4647281c55fc3ed07a6f` (`fix/routing-extraction-checklist`) and pre-split backup `6e94635d5a77a195a07928c35ddd6c75cf51578a`. Independent verification imported both exact refs and verified baseline ancestry in a fresh empty bare repository using only the local bundle. The rejected experiment remains outside the active PR and is not adopted. Raw artifacts/bundle remain local and outside Git; using them on another computer requires copying this private archive separately.

| Check | Receipt |
| --- | --- |
| Current original-pair recheck | `maestro-requirements-quality-u84ljsuj/report.json` |
| Frozen development controls | `maestro-qualifier-controls-20261129-t9vzcob8/` |
| Control baseline / rejected simplification | `maestro-qualifier-control-trial-6gs0brn1/report.json` / `maestro-qualifier-control-trial-rte0l8ye/report.json` |
| Qwen comparison | `maestro-qualifier-control-trial-50923u67/report.json` |
| Original Devstral unknown (preserved) | `maestro-qualifier-control-trial-cq5y1vv6/report.json` |
| November 30 supported recovery | `maestro-unknown-recovery-20261129-3_9u8rt4/recovery-receipt.json` |
| Rejected ordered-checklist controls | `maestro-qualifier-control-trial-_w_qr0nx/report.json` (runtime `d22c7fc`) |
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
2. The user's pending action is to check the hosted provider's account access, quota and billing status behind HTTP 402 and report when access is restored. The exact cause is unknown. Then prepare/re-pin and independently review one acquisition/reuse check; another hosted attempt requires new bounded authorization. Acquisition plus exact saved reuse remains a merge gate for #59.
3. Keep #60's measured correction success and calculation-category limitation explicit. Core dependencies are #59 -> #60 -> validation-only #64 -> #61. Merge only after human approval; retarget stacked branches afterward.
4. The December 2 Qwen production-profile screen is complete at 3/4; its conditional original pair was correctly skipped. The separate thinking-on comparison passes only its selected two controls. The phase has used 25/26 local attempts; no further inference is planned. A future complete control/corpus comparison needs new bounded authorization and independent review; keep schemas, validators, graders and rollout defaults unchanged. Do not adopt another prompt/model/profile without the agreed controls and full rollout gate.
5. Routing qualifier failures still gate default cutover/caller migration and #31 retirement. The finite direct/missing-text cases now pass; published Research still stores only a result link. A validated source-context adapter is separate work, not permission to copy unbound source prose into chat. Human approval is required for every further merge; PR #65 is already merged.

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
| `C:\GitHub\maestro-routing-extraction-checklist` | Rejected local-only experiment `d22c7fc`; preserve, do not adopt |
| `C:\GitHub\maestro-index-storage-accounting` | Separate partial #20 file-size/unknown-label candidate |
| `C:\GitHub\maestro-native-shutdown-fix` | Separate #56 Windows native-loop candidate |
| `C:\GitHub\maestro-retained-quality-trials` | Split #64, `fix/retained-research-trials` |

The independent #62/#63 candidates and stacked #64 are ready for human review and await merge approval. The pre-split #61 history is preserved at local `backup/reviewed-routing-before-quality-split-20261128`; the rebased combined tree matched it exactly (`635e8361`) before this documentation follow-up. Main preview `http://127.0.0.1:8765` uses a fresh synthetic workspace; existing personal data/services remain preserved. Other worktrees remain preserved; use `git worktree list`. Use the pinned `.venv`. Browser suites share port 8777: coordinate runs and never stop another user's preview.
