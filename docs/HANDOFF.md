# Maestro session handoff

Checkpoint: 2026-12-02, Europe/Stockholm. PR #63 readiness refresh; check live GitHub before acting.

## Current increment

- **PR #63 / partial #20**, reviewed runtime `f4089506eccd48a9c0cb957f298aceebcefb1ea3`, is refreshed onto main `218b304` (including merged PR #65). Its metadata-only private-index logical file sizes and truthful unknown allocation/cloud labels are unchanged. Independent correctness/simplicity review is clear; this refresh adds no production code, tests, abstraction, dependency or datastore.
- Refreshed validation: **918 backend tests pass (159.707s)**, **126 browser tests pass (1.6m)** and the production build passes. All 50 focused accounting/status/store checks pass. The first full run had only the known #56 Windows Proactor shutdown failure (918 tests, 192.801s); all eight native checks then passed independently (13.213s) before the complete passing rerun. No shutdown guard or timeout changed. The unchanged frontend retains its earlier desktop/mobile visual-inspection baseline.
- Base-relative application production **+50/-6**, tests **+178/-2**; documentation is separate. The existing small `_index_file_bytes` helper samples only four fixed file names and ancestor metadata; it neither measures physical allocation nor traverses the archive. Keep #20/#36 open. All workspaces/transports were synthetic; zero live model/hosted calls, personal-data migration, PR merge or default cutover.
- Main remains saved-evidence-only. The #59 -> #60 -> #64 -> #61 stack and remaining hosted/routing gates are recorded in the [current routing handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md). New Copilot requests remain waived because its budget is exhausted; human merge approval is still required.

## Historical recency-guard checkpoint (November 30)

- Main is `b02b193`: PR #57 bounded source storage and PR #58 Evidence search are merged; public Research remains saved-evidence-only. For the separate #59 -> #60 -> #64 -> #61 candidate stack and #18 delivery sequence, use the [current routing handoff](https://github.com/erikmalm/maestro/blob/feat/reviewed-chat-routing/docs/HANDOFF.md). The user's Ollama restart and supported recovery released the unknown trial's holds without inference or retries; routing quality and hosted HTTP 402 remain unresolved.
- `fix/recency-period-guard`, reviewed code `496413d`, is based directly on main. Bare `current`/`latest` (trimmed, case-insensitive) cannot establish a historical period. Old and newly retrieved excerpts remain unavailable, saved-review validation recomputes suitability, and synthetic API checks stop before writing or final acceptance. Genuine year/date/FY/event periods and `current ratio` retain existing behavior. This is not a routing fix or a general relative-period parser; records and sources are retained without migration.
- Validation: **909 backend tests pass (175.869s)**, with 65 focused evidence/draft/final API checks and the fresh frontend production build. Frontend files are unchanged. All four new regression methods pass independently; before the fix they reproduced both recency-word answers being accepted. Independent correctness/simplicity review is clear at `496413d54b7ba659616822d9e768e2931d9c6c91`. Production **+2/-0**, tests **+68/-0**, docs **+11/-2**; no new abstraction, schema, dependency or datastore. Zero model/hosted calls for this change.
- The user waived new Copilot requests because its budget is exhausted. Human approval remains required before any merge or default cutover.

The remaining sections preserve the November 28 checkpoint; use the current links above for candidate status and next actions.

## Historical delivery (November 28)

- **PR #57 merged as `63979fc`**, with the same file tree as reviewed head
  `936ee28`. Fresh Copilot review [6096498883](https://github.com/erikmalm/maestro/pull/57#pullrequestreview-6096498883)
  recommends approval with no open findings. The user explicitly approved merging.
  Recorded validation: 905 backend tests; 113 browser tests and production build.
  Independent simplicity review found no additional issue. Keep #36 open; #20's
  remaining accounting labels are separate.
- Main now supports complete accepted supplied source text up to 256 KiB, with
  capture/capacity and processing bounds. Legacy chat still clips search excerpts
  to 1,200 characters. Public Research on main remains saved-evidence-only.
- **Candidate #43:** `feat/evidence-search` adds local keyword/domain/UTC-date
  search to the existing Evidence page. No new datastore, dependency or module.
  Baseline 123 browser tests and the production build pass. The PR #58 review
  found a ready-but-skipped results diagnostic gap; two failing regressions now
  pass with all 24 Evidence tests and the build. Independent follow-up review is
  clear; fresh GitHub review is pending. A disposable real-backend
  check verified combined filters, ordering, exact pins and source withdrawal.
  Desktop/mobile layouts were inspected. All data/transports were synthetic;
  zero hosted/model calls. GitHub review and merge are still delivery gates.
- **In progress #29:** `feat/targeted-research-acquisition` adds an explicit,
  default-off research mode, one gap-driven acquisition, capture, reassessment,
  writing and review. UI build/26 browser tests and independent frontend review
  pass; backend implementation, full validation and review are still in progress.
  Do not treat the branch as a delivered or live-verified acquisition path.

## Autonomous pilot

The user authorized focused automatic progress toward the search/evidence-library
goal. Follow `AGENTS.md`: small demonstrable PRs, independent correctness/simplicity
review and fresh GitHub review after substantive changes. The user retains merge
approval. Resolve routine implementation issues; stop for material product or
architecture decisions. Copilot quota was increased; keep review requests sensible.

Argus was inspected read-only at `C:\GitHub\argus`. It already owns market,
financial and private portfolio records. Future integration should use its API;
this milestone adds no financial actions or finance-specific store to Maestro.
Preserve Argus's existing uncommitted work.

## Next actions and bounds

1. Finish #43 review and obtain merge approval. Refresh its branch against main.
2. Finish #29 with the existing journal/store/provider services. Preserve four
   model calls, 120 seconds, one hosted search/run and the shared daily cap.
   Protect reassessment plus writing/review capacity at actual dispatch. Capture
   survives answer failure; failed/disabled saving has no invented capture IDs.
3. Verify acquired content beyond character 1,200 and a repeat that reuses its
   exact saved version without another hosted request. Live verification remains
   a separate bounded acceptance step after fixture checks and review.
4. Continue #30 bounded correction, #38 routing/caller migration, then #31 code
   retirement. Calculations #52, graphs and full-page/PDF acquisition remain later.

The user approved up to seven calls/180 cumulative seconds for #30, with unchanged
token/spending limits and one hosted search. #29 retains four calls/120 seconds.

Current/refresh claims still require independent origin verification; a newly
retrieved provider snippet cannot bypass that policy. Keep source pins, dates,
privacy and credential fences. Do not migrate or seed personal storage. The
intermittent Windows shutdown issue remains tracked separately in #56.

## Working locations

| Checkout | Purpose |
| --- | --- |
| `C:\GitHub\maestro` | Synced main at `63979fc` |
| `C:\GitHub\maestro-bounded-source-content` | Preserved reviewed #57 branch |
| `C:\GitHub\maestro-evidence-search` | #43 candidate and pilot instructions |
| `C:\GitHub\maestro-targeted-research-acquisition` | #29 implementation |

Use the project's pinned `.venv` for backend checks. Browser suites use port 8777;
coordinate runs across worktrees and never stop another user's preview to free it.
