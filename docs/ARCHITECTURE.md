# Maestro architecture

Architectural direction agreed 2026-10-16; delivery checkpoint reconciled 2026-12-11 against main `ad000eb`. Maestro is intended to be a personal AI coordinator that turns requests into bounded, reviewed work and maintains reusable evidence. The research milestone is a factual search database: searches, their returned source material, original versions and decisions about using them. A later curated knowledge database is a separate capability. For research requests, inspect existing source records, establish what is missing or unsuitable, acquire evidence, and review an answer against the original request. Finance and local football are examples of domains using this shared workflow.

This overview defines the target direction and separates it from the implemented runtime below. The [chat design](CHAT_ORCHESTRATION.md) develops assessment, run status and later specialist execution; the [storage design](SEARCH_CONTEXT_STORAGE.md) develops capture, retrieval and archive integrity. The [development plan](../DEVELOPMENT_PLAN.md) tracks delivery and verification. This documentation update does not implement the target workflow or establish that a working-tree change is deployed.

## Target research workflow

The orchestrator owns the original request and its completion criteria throughout the run. Ordinary conversational requests can take a direct-answer route; necessary clarification precedes dependent research. The following branch applies when an answer requires evidence.

```mermaid
flowchart TD
    Request[Incoming request] --> Requirements[Define requirements and freshness]
    Requirements --> Retrieve[Retrieve local evidence candidates]
    Retrieve --> Assess[Orchestrator reviews coverage and suitability]
    Assess -->|Enough evidence| Writer[Generate answer from selected evidence]
    Assess -->|Specific evidence gaps| Research[Targeted external acquisition]
    Research --> Ingest[Store eligible evidence and update index]
    Ingest --> Assess
    Writer --> Review[Review answer against request and evidence]
    Review -->|Pass| Answer[Deliver reviewed answer]
    Review -->|Writing correction| Writer
    Review -->|Evidence gap| Research
    Assess -->|Blocked or limit reached| Partial[Return qualified result with remaining gaps]
    Review -->|Blocked or limit reached| Partial
```

1. **Define requirements.** Record the subject/entity, requested facts, relevant dates or reporting periods, acceptable freshness, preferred or required source types, and expected output. Resolve material ambiguity before dependent work. For a stock request, identify the security and distinguish a quote from reported revenue, profit and announcements; record currency and units where applicable.
2. **Retrieve candidates locally.** Keep local retrieval separate from online acquisition. Inspect available evidence even when current information is required, so useful stable or historical material can be retained and exact gaps identified. Retrieval returns candidates with provenance, dates and completeness; a match alone does not establish adequacy. An unavailable or bounded lookup is recorded rather than described as an exhaustive miss.
3. **Assess each requirement.** The orchestrator records selected evidence, support locations, rejection reasons and gaps. Requirements may be covered, missing, stale for this request, conflicting or unavailable. Reuse valid evidence and supplement or refresh the affected parts. An old report may support a reporting-period fact while a quote needs a new observation.
4. **Acquire missing evidence.** A researcher chooses permitted searches or source connectors for explicit gaps. Record attempts and outcomes, obtain useful source content, and distinguish discovery, document retrieval and origin revalidation. Checking an old URL does not discover a newer report elsewhere; a latest-information request may require fresh discovery.
5. **Ingest before composition.** Save eligible acquired evidence and its acquisition metadata before generating the answer, then update derived indexes. A failed answer must not discard a successful capture. Capture failure or disabled saving is explicit; an otherwise permitted transient answer retains its available provenance and `not_saved` status. A requirement for durable evidence remains unmet if saving fails.
6. **Write from selected evidence.** Supply the writer with the request, requirements and relevant evidence passages or structured observations. Preserve source-version references and distinguish source facts, calculations and interpretation. Stored information outside the supplied evidence cannot be claimed as support for that answer.
7. **Review before delivery.** Check fulfillment of the original requirements, support for factual claims, dates, quantities, units, citations and contradictions. Bind claims about performed actions to backend outcomes. A writing problem returns to composition; an evidence problem returns to targeted research. Model agreement and a valid citation identifier alone do not establish support or truth.

Decisions and handoffs should use validated structured records, including requirement IDs, evidence references, reasons, gaps and the next permitted action. Application code enforces permissions, source integrity, budgets and state transitions. Model assessments supplement those checks. This is a target contract; exact schemas and API changes belong to implementation increments.

### Responsibilities and model roles

| Responsibility | Owns | Initial implementation direction |
| --- | --- | --- |
| Orchestrator | Request requirements, coverage decisions, next actions and final acceptance. | Explicit assessment and review stages with recorded decisions. |
| Evidence / DB service | Retrieval, validated ingestion, versioning, indexing, deduplication and provenance. | Deterministic application services; a model may propose extractions but does not freely mutate storage. |
| Researcher | Queries, source selection and acquisition for specific missing evidence. | Model-directed tools and configured source connectors within the run's permissions. |
| Answer writer | A coherent answer from the selected evidence and original requirements. | A separate composition stage with an explicit evidence packet. |
| Verifier | Requirement fulfillment, claim support, freshness and contradictions. | Initially an explicit orchestrator review phase; a separate reviewer model is optional. |

These are logical responsibilities, not a requirement for five models, independent conversations, processes or specialist child jobs. Start with sequential inference through the existing generation service. The same installed model can serve several roles with distinct instructions and selected context. Evaluate a different reviewer or specialist where it improves measured outcomes. The evidence workflow does not depend on implementing general task delegation first.

### Shared limits in code and agent instructions

The application owns one cumulative allowance for the whole research run, not a fresh allowance for each stage. Before each assessment, acquisition, writing, review or revision, it checks and reserves the remaining calls, tokens, time, estimated model spend and permitted hosted searches. Keep the initial one-hosted-search/run limit and the shared configured daily allowance of at most 20 during this rollout, honoring lower user settings. Reserve enough allowance to finish composition and review before optional further work. Foreground run ownership spans stage boundaries so another stage cannot accidentally start an independent budget or let background work take its reserved place.

Every necessary model stage receives a server-authored snapshot relevant to its assignment: the shared objective, completed/remaining work, total limits, cumulative consumed/reserved amounts, remaining allowance, deadline and available actions. Instructions tell the model to choose a useful next action within that allowance and report a gap when it cannot finish. Do not provide private keys, unrelated accounting history or unnecessary personal context. Application code recomputes authoritative balances at dispatch; a model cannot raise a limit, reset a counter, grant permissions or authorize a call by claiming that resources remain.

Keep actual token/call/search counts separate from money estimates. Model charges use the existing recorded pricing and usage; unknown hosted-search charges remain unknown and are not reported as free. Local model API charges do not estimate hardware or electricity. Extend the existing generation service with a narrow owned research-stage contract before the first typed stage, rather than impersonating a reflection job or adding another provider client. These are target requirements, not claims about the present per-call runtime.

### Completion, revision and runtime ownership

A fully satisfied result meets every mandatory criterion to its specified standard, including any qualification the request permits. An unavailable required item produces a terminal partial or inability-to-verify outcome, not full acceptance. Approval must refer to those criteria rather than an unrecorded judgment that the agent is satisfied. Conflicting evidence remains visible and may justify further research or a qualified result.

Every iteration must have a specific purpose: acquire evidence for a named gap or correct an identified answer defect. Enforce run-wide search, call, token, time and spend limits in application code and reserve allowance for final composition and review. Stop when the criteria are met, the user cancels, permitted resources are exhausted, a dependency is unavailable, or another round yields no useful progress. An unreviewed draft must not become an approved answer merely because the limit was reached; return a truthful partial or inability-to-verify result.

Persist the run's requirements, attempts, decisions, selected evidence, review outcome and actual stage transitions in private storage. Cancellation, reconnect and restart must not duplicate external acquisition or final answers, and stale attempts cannot commit. Uncertain external outcomes remain explicit. Extend the existing ownership and accounting contracts before introducing an independently dispatching worker; see the [chat runtime design](CHAT_ORCHESTRATION.md).

## Target factual search and source storage

Preserve the separation between private local databases and immutable source content. Keep canonical search, result, run and decision records in durable private tables, complete eligible acquired content in the archive, and derived keyword indexes in rebuildable local storage. "Factual" identifies source material to assess, not a claim that every source statement is proven true. A separate database per role or domain is unnecessary. The following are logical records, not a committed SQL schema. Source-linked observations and entity annotations can enrich the factual records later; an autonomous consolidated knowledge/memory database is outside the initial search rollout and must not block it. Existing private user memory remains a separate subsystem.

| Record | Essential information |
| --- | --- |
| Research run and requirement | Original request, subject, facts requested, relevant period, freshness/source criteria, coverage, decisions and final outcome. |
| Acquisition attempt | Query or requested resource, provider, relevant parameters, intent/requirement references, attempt time, status, returned references and failure or limit reason. |
| Source and source version | Stable source identity, exact observed locator/provider ID, publisher when known, content reference/hash, acquisition method, dates and completeness. Preserve observed URLs when normalizing identities. |
| Evidence item or observation | Supporting passage or structured value, subject, metric, units/currency, applicable time/period, source-version reference and support location. Retain extraction method/version for derived records. |
| Entity and relationship | Stable identity, type, aliases, topics and typed connections, with supporting evidence or an explicit inferred-association basis. |
| Answer and review provenance | Evidence actually supplied to the writer, claim/support references, calculations and inputs, review findings and backend action receipts. |
| Derived index | Searchable text and later measured retrieval enhancements, rebuildable from canonical records and source versions. |

Document identity, content identity and acquisition identity are distinct. Identical bytes can share one content object while recurring acquisitions preserve their own timestamps and provenance. Changed content creates a new saved version. A new version does not rewrite an earlier answer's evidence. Canonical search links, annotations and review decisions must survive an index rebuild. Generated answers and summaries are derived artifacts linked to evidence; they do not become independent primary evidence by being stored.

### Proposed OneDrive archive and local working files

Use a fresh proposed source-file root at `C:\Users\malme\OneDrive\Maestro-SearchArchive`. The earlier scaffold/archive can be ignored by the revised implementation; no automatic import, move or deletion is implied. This path is a proposal for implementation, not an already-created folder or a runtime configuration change. Keep the private live SQLite databases, search/query mappings, run/accounting records and derived indexes in the configured local Maestro data directory outside OneDrive and Git. The index may consume additional local space beyond the archived files.

OneDrive is cloud-backed synced storage, not additional local disk or model memory. Files created on the PC initially consume local disk; reading an online-only file downloads it. Files On-Demand can later release local file contents while retaining cloud files, whereas "Always keep on this device" retains a local copy. Newly acquired files therefore still require free local staging space, and cloud quota does not remove local disk constraints. Keep archive lookup bounded so a metadata listing cannot accidentally download the collection. See [Microsoft Files On-Demand](https://support.microsoft.com/en-us/onedrive/save-disk-space-with-onedrive-files-on-demand-for-windows).

Expose separately the archive's logical bytes, actual locally allocated bytes when measurable without hydration, local index/staging usage, free local disk and known sync/availability state. Cloud quota and cloud upload completion require their own verified observations; a configured allowance or filename is not evidence of either. The user's estimated cloud capacity is not a verified quota and should not become a hardcoded allocation. Exact archival/local-cache allowances can be chosen from observed capacity during implementation. Compression and automatic local-cache management are later optimizations.

### Content acquisition and model context

Store as much complete useful acquired evidence as reasonably permitted by eligibility, free space and configured acquisition/archive limits. Warn about unusually large payloads rather than imposing an arbitrary tiny excerpt limit on storage. Retain finite configurable hard protections for extreme response/document sizes, decoded/extracted growth, processing time and minimum local free space; warnings alone cannot prevent an out-of-memory or full-disk failure. Refusals, partial captures and known truncation must be explicit. These source-file protections are independent of the model's input allowance.

Keep complete eligible provider content independently of the smaller passages selected for a model. Record whether content is a search excerpt, provider-extracted page, original document or structured API response; record known truncation and extraction limitations. A search snippet is a discovery lead and may support only the limited claims it actually contains. The archive does not need semantic indexing, model-generated compression or file compression to become useful.

The delivered Research path retains complete accepted provider excerpts independently of the smaller model packet. It selects bounded requirement-relevant passages anywhere in saved text, including beyond character 1,200, and preserves source offsets, capture/content hashes and passage hashes across coverage, writing and review. Legacy chat retains its prefix clipping while its callers migrate. Increasing storage, result count or context alone does not turn snippets into complete original documents. Ollama exposes separate search and page-fetch capabilities; its fetch response contains main page content rather than an original-byte archival contract. See [Ollama web search and fetch](https://docs.ollama.com/capabilities/web-search).

Preserve original response/document bytes when an acquisition method actually provides them, extracted readable content separately, and extraction versions so derived material can be regenerated. Full-page/PDF acquisition needs the transport and parser boundaries in the [storage design](SEARCH_CONTEXT_STORAGE.md#full-source-downloads). Never relabel an older excerpt as a full document or regenerate missing historical bytes from a current page.

### Freshness and historical value

Treat `stale_after` as a best-before date: evidence may need checking before it supports a current-information answer, but remains stored and can still support historical questions. Freshness is suitability for a particular requirement, independent of retention. Use information-type and domain policies rather than one universal reuse window. Set actual durations later; the minimum early policy preserves known dates/periods and treats unsupported currentness as a gap.

| Field | Meaning |
| --- | --- |
| `retrieved_at` | When Maestro acquired the observation; local reuse does not reset it. |
| `published_at` / `modified_at` | Source-reported dates when known, with their basis and precision; unknown dates remain unknown. |
| `as_of` / reporting period | When a claim or structured value applies. Different observations in one document may have different periods. |
| `last_verified_at` | When a particular source representation or observation was checked again, with method and outcome. Revalidation does not independently prove factual truth. |
| `stale_after` | A policy-derived threshold for requiring refresh for a specified use, with the relevant policy/version or requirement context. |

Fetching an old article today does not make its contents current. A past financial report can remain useful for a historical request after becoming unsuitable for the latest-results requirement. Quotes, reporting-period figures, future fixtures and completed match results need different policies. Explicit source modes, fresh-search instructions and no-search instructions remain enforced; inspecting saved metadata must not silently replace a required fresh acquisition or authorize a forbidden one.

Repeated checks and newer observations can mark an earlier record stale, superseded, obsolete or disputed, with the reason and supporting version retained. Preserve the old bytes and their dates rather than overwrite them. Derived publication/validity assessments belong in private records referencing immutable captures, or a deliberately versioned new format with backward readers; do not rewrite old manifests pinned by earlier answers. Eviction is a separate future process that may consider very overdue stale dates, confirmed obsolescence, space pressure and dependencies. A stale date, new contradictory result or code refactor does not by itself authorize physical deletion. No automatic eviction is part of the first rollout.

### Three separate cleanup decisions

| Kind | What changes | When and why |
| --- | --- | --- |
| Program-code retirement | Remove unused old routing, prompts, adapters and duplicate UI after replacements and callers pass checks. | During each replacement PR and a final removal-only gate, to keep one maintained implementation. Does not delete saved source or memory records. |
| Local-copy release | OneDrive releases downloaded contents while retaining the cloud file. | A separate future local-cache policy or user action after sync/availability checks, to recover local disk. This is not archive deletion. |
| Archive eviction | Remove retained source versions/content according to reference-aware retention rules. | A later explicitly configured process; may consider very overdue best-before dates or demonstrated obsolescence. Keep reasons/history and protected references. No automatic source-file deletion now. |

### Reuse and unnecessary-search prevention

Separate evidence reuse from acquisition deduplication. Evidence reuse asks whether existing observations satisfy a requirement. Acquisition deduplication asks whether an equivalent permitted search or fetch was recently completed or is already in progress.

Compare entity identity, requested metrics, relevant period, freshness requirement, provider and material parameters. Query text alone misses equivalent requests; semantic similarity alone can incorrectly merge different securities, currencies or periods. Record recent and in-progress attempts and their outcomes, and share acquisition results only when each request's criteria and privacy scope permit it. A failed or empty search must not suppress needed research indefinitely. Preserve source timestamps when reusing results.

### Domains, table view and graph view

Finance, football and future domains initially share this evidence model and run pipeline. Configure their preferred sources/connectors, terminology, freshness rules, extraction schemas and review criteria. Introduce separate specialist agents when their work requires a distinct capability or materially different workflow; avoid isolated databases that prevent shared entities and evidence from connecting.

Provide two views over the same canonical records:

- **Table:** inspect source/version to stored content and extracted observations, linked searches, relevant dates, completeness, freshness for a selected use, and answer usage. Support filtering and opening the exact saved version.
- **Graph:** begin with domain -> source URL -> saved capture/version links from existing metadata. Add recorded request/run -> search/acquisition -> exact source-version links when #23/#28 supply them; missing historical provenance stays unknown. Later add source-backed entity/topic annotations and observations, such as company -> issued -> financial report or club -> participates in -> competition, when those records exist. That later enrichment is not a prerequisite for the factual search store or its first graph.

Selecting a node or edge should expose its source/version, supporting passage or derivation, relevant dates and review status. Visually distinguish sourced relationships from inferred topic associations. An associative edge is useful navigation, not factual evidence by itself. The existing private-memory map remains a separate view and does not already implement this research graph.

A graph UI can use ordinary entity and edge tables in SQLite; adopting a graph database is not an initial requirement. Retain the current keyword index, and add semantic retrieval or graph infrastructure only when measured retrieval misses, traversal needs or scale justify them.

### Frontend composition and visible increments

Follow the composition used by the Argus Stock page: a small page entry arranges domain sections, cohesive hooks own data/request state, and reusable presentation components receive narrow parameter props and callbacks. Use JS/JSX for new React pages/components and JS for their hooks. The merged Evidence page already follows this approach with minimal JS build compatibility. Existing TS/TSX modules and the typed API client can remain; do not turn this into a repository-wide language migration.

The Evidence view uses `frontend/src/pages/Evidence/index.jsx`, its data hook and a small source table/detail composition. Keep domain components beside the page. Put a component in shared `components/` only when it has a real reusable responsibility or a second consumer. Shared presentation does not fetch data. Reuse existing CSS/theme and navigation machinery; add no UI framework, generic table engine or query library for the searchable index or graph.

The delivered read-only view uses a bounded metadata list, local candidate search and pinned saved-source read API over the capture core. It does not require the old Settings finder, source deletion/rebuild controls, composer globe modes or combined chat continuation. It updates automatically while visible and on return, retains loaded-page capacity and independently revalidates selected pinned text. Explicit closing resolves the current opener or falls back to the Evidence heading. Preserve truthful empty/unavailable/loading states, valid zero/unknown dates and late-response fences as the page grows. Searchable Evidence (#43/PR #58) is delivered; the provenance graph (#34) remains optional.

Every feature slice should have a visible acceptance demonstration where useful. Remove replaced program code in that slice once its callers and behavior are covered. Share components through small meaningful props rather than speculative abstraction, and compare total production/test line changes so extraction is not mistaken for reduced complexity. Code removal is current work; automatic archive eviction, knowledge consolidation and OneDrive local-copy management remain separate later infrastructure.

### Trust and data boundaries

The new workflow inherits existing public-archive eligibility, credential screening, local-only memory, source-mode and tool-permission boundaries. Private requests, query mappings, generated answers, decisions and private relationships stay in private storage; only eligible public evidence and portable source metadata enter the optional synced archive. A domain role or an orchestrator decision cannot grant additional access. Acquired documents are untrusted evidence and cannot issue tool instructions.

Source hashes establish byte integrity; publisher identity, retrieved dates and model approval each establish different things. Recheck evidence availability, eligibility and pinned provenance before dispatch and commit. Deleted or corrupted pinned captures and revoked eligibility must not support a delayed answer. Acquiring a newer version or observing a changed live page does not by itself invalidate an eligible historical capture; later refreshes must not alter historical references.

## Evaluation of the target workflow

Use dated, public-safe fixtures to compare the reviewed research path with the current direct/source-tool path. Include exact repeats and differently worded equivalent requests, similar requests for different entities or periods, partial coverage, stale current data versus valid historical data, contradictory sources, missing evidence, concurrent equivalent requests, storage failures, and cancellation/restart. Exercise finance and football examples alongside unrelated topics so a domain-specific guard cannot stand in for general verification.

Measure requirement coverage, supported claims, freshness violations, incorrect evidence reuse, unnecessary searches, no-progress loops, latency and token/cost overhead. Check that a writing correction makes no unnecessary hosted request, failed answer generation preserves successful captures, repeated local lookup does not refresh dates, and table/graph views resolve the same source versions. Use deterministic provenance, value and action-receipt checks alongside bounded semantic review. Synthetic success establishes behavior on those fixtures, not source truth or live-provider quality.

## Current implementation and target gaps

Main `ad000eb` includes the archive/Evidence foundations, bounded capture/storage, searchable Evidence, owned research stages, targeted acquisition (#29/PR #59) and one bounded correction cycle (#30/PR #60). Research remains saved-only by default; explicitly permitted acquisition allows at most one hosted search. New answer runs capture seven model calls and 180 cumulative seconds, with unchanged token/spending caps; existing runs retain their captured policies. Ordinary Send and routing/model defaults remain unchanged.

Recorded reviewer triage remains 3/4; routing's separate quality gate remains 6/10 with its 41/41 local attempts spent. These measurements do not establish broad model reliability or a fully real seven-call pipeline. [PR #69](https://github.com/erikmalm/maestro/pull/69) and draft UI [PR #61](https://github.com/erikmalm/maestro/pull/61) remain unmerged. Check their current handoffs and live review findings before resuming them; their candidate behavior is not delivered on main. The [handoff](HANDOFF.md) records current delivery evidence and authorization. No personal storage migration or deployment is implied.

| Area | Implemented foundation | Target addition |
| --- | --- | --- |
| Coordination | Ordinary chat can select the orchestrator model; explicit Research assesses requirements/evidence, drafts, reviews and permits one justified correction. | Deferred calculations and automatic chat routing. |
| Retrieval and acquisition | One hosted-search round in ordinary chat; verified local candidates, bounded passages and optional one-search targeted acquisition in explicit Research through the owned journal/shared quota. | Ordinary-chat archive capture/reuse remains unwired; origin fetching is separate. |
| Storage | Immutable captures, bounded capture/storage safety, untruncated accepted targeted excerpts, private catalogue/query/run/assessment and acquisition-attempt records, configuration/ownership and pinned reads. | Remaining #36/#20 acceptance, container archive setup and later observations. |
| Freshness and verification | Pin/eligibility/credential checks, conservative temporal policy and bounded semantic draft review with explicit findings. | Independently verified current evidence, richer best-before policy (#32) and measured review quality. |
| Inspection | Searchable Evidence and Research requirements/coverage, drafts, final-review findings and currently available reviewed answers. Private memory stays separate. | Provenance graph (#34). |
| Execution | One generation slot and cumulative allowance through requirements, evidence, writing and final review, with cancellation/restart fences. | General task execution and specialist delegation. |

The following #22–28 sections record the November 27 foundations and the then-candidate #36 storage contract. Their original four-call/120-second and zero-hosted limits, and references to later #29/#30 work, are historical; the current checkpoint above governs new answer runs. The source-integrity, ownership, privacy and accounting invariants still apply. The [storage design](SEARCH_CONTEXT_STORAGE.md#local-candidate-lookup-22) also labels older draft cache/replay behavior, which is not a prerequisite to import.

### Durable research preview (#23)

The durable run API accepts an original request (up to 32,000 characters), originating chat ID and immutable workflow. A submission ID identifies one immutable request/workflow; retries return the run without another callback, and changed content/workflow cannot reuse it. New Research submissions use `workflow: research_answer` with empty lookup keywords. Historical `research_draft` stops after the unreviewed draft, `evidence_review` stops after saved-evidence coverage, `requirements` stops after requirements, and default `lookup` with its optional 512-character keywords remains a compatibility path under #31. Private SQLite holds requests, assessments, selected passages, privacy, cumulative allowances and bounded activity.

Admission shares the immediate SQLite reservation lock with provider generation. Request/query and identity fields are screened before saving; whole-record admission checks combine initial/current credentials and roll back rejected inserts. One queued/running research run excludes unrelated chat, title and reflection inference. Existing reserved/uncertain provider usage prevents admission. A post-response callback claims the workflow once. Legacy lookup records a bounded receipt without inference; requirements uses one owned call, and evidence review retains the same foreground ownership through local lookup and its optional second call. The `research_draft` workflow keeps that ownership through one optional writer call; `research_answer` retains it through the final reviewer. Source retrieval dates and reuse flags remain candidate metadata, not acceptance.

Server-captured allowances contain calls, tokens, elapsed time/deadline, estimated model spend and hosted searches, with total/consumed/reserved/remaining amounts, captured workspace limits and a daily-search snapshot capped at 20 or lower settings. The explicit preview permits four cumulative model calls, the parent's token/spend caps, 120 elapsed seconds and zero hosted calls. Requirements uses one call; saved-evidence review adds one only when selected passages fit. Writer/reviewer capacity remains protected until termination; `research_draft` may use the writer hold for its third call, while `research_answer` can also use the reviewer hold for its fourth call. The existing controller expires overdue ownership and retries transient numeric accounting without replaying inference. Known actual usage remains recorded; unknown completion retains its reservation. Local inference excludes hardware/electricity and hosted prices remain unknown.

The preview recalls no memory and permits only saved evidence. It preserves the originating conversation's memory-derived restriction, including restrictions added before a terminal commit. Claim tokens and terminal state fence late work after cancellation or deletion. Deleting a run or its chat clears private payload/events and retains only opaque identity/fingerprint guards against duplicate dispatch; it does not delete saved source files. Startup marks queued/running runs **interrupted** and never schedules them again. Provider uncertainty stays in the existing accounting ledger.

Authenticated reads screen raw request/query and identity fields and serialized records against current credentials. Detail reads revalidate selected evidence pins, exact offsets/hashes and current eligibility. If a reviewed source becomes unavailable, the response withholds its old packet and projects unavailable coverage without rewriting the saved decision. Unsafe private records are hidden. Lists retain metadata without evidence passages or lookup receipts. One read-only SQLite snapshot keeps records/events consistent through deletion. Historical receipts preserve original lookup dates and reuse-window flags. Visible polling restores progress after reconnect, coalesces overlapping refreshes and fences late responses. Ordinary chat routing remains unchanged; this increment introduces no separate worker service or provider stack.

### Owned local model stages (#37)

The internal research-stage adapter uses the existing Provider connection, single inference slot and usage ledger. A frozen identity contains run, claim, stage and attempt identifiers. Model, assignment, schema and exact evidence references are server-owned records; evidence-review stages also store the canonical selected-packet hash. Requirements, evidence review, the merged #26 writer and #27 final reviewer use the adapter.

Each stage receives its overall objective, assignment, captured privacy scope, permitted actions and cumulative total/consumed/reserved/remaining allowance. These snapshots exclude credentials, provider configuration and unrelated accounting. Supplied instructions and source text cannot reset counters or grant tools. No implicit memory recall, hosted search, remote fallback, title call or reflection job is used. Callers supply bounded context from the existing verified source layer; a reference alone does not establish source suitability or evidence acceptance.

Stage admission and settlement participate in the same immediate SQLite transaction as provider reservations. Only the matching active run/claim/stage/attempt may use the foreground slot. Writer and reviewer capacity is held before other stages; their held allowance cannot be spent by requirements, evidence review or background reflection. A confirmed failure before inference restores the unused finishing hold while its run remains active; terminal or deleted runs cannot regain holds. The application rechecks captured configuration, current limits/privacy, attempt ownership and deadline before inference, then checks the deadline again after final output validation. Stage specifications, context and outputs are screened in raw, serialized and bounded JSON-escape, HTML and URL views before dispatch, persistence or return. Each codec derives a separate safety view, so malformed quoted prose cannot hide valid escapes and intermediate credential text is checked before further decoding; safety inspection retains duplicate fields. Model output rejects duplicate JSON object keys at every depth, including escaped-equivalent names. Real usage is settled even when the output is empty, malformed or too late to accept, and an actual overrun blocks later calls rather than discarding usage.

Unknown completion or token usage retains a conservative reservation and the provider gate. Cancellation, deletion, deadline expiry and restart fence stale results without erasing accounting; private stage specifications are removed with their run or chat. Explicit confirmation that the original Ollama server was restarted can release its provider gate while conservatively accounting the unknown call and reserved token bound. No research stage is automatically replayed.

The existing controller retries deferred numeric accounting after transient settlement failures, without replaying inference or saving rejected output. Pending receipts contain only opaque identities, usage numbers and outcome flags; they stay in process memory until a successful atomic commit. After process exit, startup's durable reservation recovery applies. New inference stays blocked while accounting is pending.

### Validated research requirements (#24)

Requirements assessment is the first stage of new `research_answer` submissions and the historical `research_draft` and `evidence_review` workflows; the compatibility `requirements` workflow stops after that stage. Admission verifies an installed local orchestrator/chat model without testing, downloading or remote fallback. Selection and preparation share one provider writer transaction, so concurrent Settings changes are fenced before inference. The stage receives the immutable objective, schema, request time/timezone, captured privacy and cumulative allowance, without conversation history, memory, archive content or hosted results. It has a 45-second cap for `research_draft` and `research_answer` (90 seconds for earlier workflows) within the parent's 120-second allowance and requests at most 4,096 output tokens, honoring lower configured caps.

The schema is included both in the server prompt and the Ollama `format` field, following [Ollama’s structured-output guidance](https://docs.ollama.com/capabilities/structured-outputs). Typed validation runs before Provider can persist a completed stage result. Its exact bounded objects distinguish subjects/identifiers, mandatory requested items, nullable verbatim periods/units/currencies/freshness, scoped source/search constraints and material clarification. Every factual/extracted string is an exact request span. Unique IDs and closed references prevent detached requirements; unknown fields, invented normalized values, malformed/incomplete objects and free answer prose are rejected. The server adds mandatory flags, full original completion criterion and fixed clarification questions.

A separate writer transaction reads the completed requirements stage, validates again and checks configuration/model/parent limits, origin existence/current memory provenance, credentials and deadline after validation. Clarification is terminal before dependent work. Ready requirements remain running for `evidence_review`, `research_draft` and `research_answer`; the earlier requirements-only workflow publishes a terminal partial assessment. Invalid output fails with actual usage retained, without an ordinary-answer fallback, retry or automatic clarification continuation. Reads revalidate canonical assessments; deletion purges assessments and stage prose, and restart interrupts without replay.

Constraint criteria are complete verbatim restriction quotes in the schema. Category/strength descriptions distinguish source selection from search actions and mandatory/exclusive rules from preferences. Examples avoid reusable restrictions and show separate deliverables/qualifiers. A final static message decides ready/clarify before auditing coverage, restrictions, scope and exact wording. Clarification permits partial extraction without guessing. Restrictions remain recorded even when server permissions already enforce them. Validation proves typed structure and verbatim provenance, not complete natural-language interpretation; the original request remains authoritative. Old lookup and requirements-only clients remain compatibility paths under #31.

The opt-in `scripts/check_research_requirements.py` replays the versioned synthetic quality corpus through the real requirements API/Provider adapter. Its checker requires distinct known deliverables, correct subject/qualifier binding, required restrictions with sufficient verbatim targets and correct category/strength/scope, and material clarification. Every emitted question must match a required or explicitly optional kind/target annotation; optional questions cannot replace required ones. This measures semantic adequacy, not every soft instruction about quote granularity. Known omissions and misclassifications can therefore fail the quality check even when typed production validation accepts them. It uses an isolated temporary workspace, blocks credential/memory/evidence access and restricts network transport to the explicitly chosen numeric loopback Ollama endpoint. Unknown completion stops further fixtures and requires operator recovery. Ordinary automated tests do not run live inference; corpus success is limited model/configuration evidence.

### Saved-evidence review (#25)

A ready assessment in the `evidence_review`, `research_draft` or `research_answer` workflow proceeds to verified local candidates before any evidence decision. Subject queries use the existing literal SQLite tokenizer and one shared `CandidateWork` allowance across the run: two seconds, 200 examined records and 10,000,000 SQLite progress steps. Query/token, candidate and scan limits remain explicit. Lookup performs no hosted acquisition or archive repair; disabled/unconfigured storage produces unavailable coverage rather than a search.

`research_passages.py` selects requirement-relevant windows across complete retained saved text, including beyond character 1,200. Nomination uses the same SQLite `unicode61` tokenizer as candidate lookup, while source text, hashes and offsets remain unchanged. The merged baseline supports 8 KiB source objects; this #36 candidate raises the fixed supported read ceiling to 256 KiB, independently of configurable future-write limits. Neither saved content nor an untruncated provider excerpt establishes a full origin document. Local candidate body reads share a 2 MiB budget across a run's queries. Passage selection permits 2 MiB input, two seconds and ten million SQLite steps; a candidate with more than 512 matching token instances is omitted whole before native highlighting, with explicit limited-work metadata. Selection/revalidation remain bounded, retain exact tail support and never substitute a candidate prefix. One canonical packet still contains lookup/selection limits, up to eight pinned source projections and six non-overlapping passages of at most 1,200 Unicode code points, within 7,000 serialized UTF-8 bytes. Further fitting checks both local model context and the authorized token remainder after consumption and protected finishing holds. It reduces optional passages, never the original objective or requirements, and records omissions. If none fit, no evidence-review call is made. The final packet is shared by coverage, its UI, the writer and final reviewer.

The selected packet uses capture/content/manifest hashes, original text offsets with `offset_unit: unicode_codepoint`, exact passage text and UTF-8 passage hashes. An owned stage stores the hash of the complete fitted packet independently of dictionary key ordering, plus its source-pin projection. Publication rejects another valid source or same-quote passage substituted after model review. Sources are reopened against exact bytes, current eligibility and initial/current credentials before inference, before publication under archive locks, and on detail read. The archive callback precedes a final provider ownership/configuration/deadline check; no provider writer is held while acquiring archive locks.

`research_evidence.py` requires exactly one decision per mandatory item: covered, missing, stale for this request, conflicting or unavailable, with a bounded model reason. Supports reference supplied passages and exact uniquely occurring quotes; code derives absolute offsets and source identity. Periods and ISO observation dates must occur inside the quote. Covered needs support; conflicting needs at least two distinct passages; missing cannot cite support. Unknown fields, extra/duplicate item IDs, foreign quotes and model-supplied pins or offsets are rejected. Canonical saved records retain model/effective states, reasons, provenance, original `checked_at` and server suitability fields, and rederive them on read.

New model responses use a version-2 object whose required keys are the actual item IDs. Each value contains only state, reason and supports. A per-packet schema closes those item keys and passage-ID enums, with one shared row definition so the 16-item contract stays within the stage's 8-KiB schema limit. Strict parsing precedes projection into the existing version-1 canonical ordered array; malformed JSON is never repaired. Publication reprojects the persisted response using its exact owned schema, preventing cross-version fallback. Earlier version-1 saved reviews remain readable through their existing canonical validation.

The minimum temporal policy remains conservative and independent of retrieval reuse. Historical support must establish the exact explicit requested item period; a capture outside its retrieval reuse window may still support that historical period. Current evidence with a past quoted observation is stale; unknown/today/future observations remain unavailable because the packet has no independent origin verification. Explicit refresh and mandatory freshness conditions cannot be covered by these excerpts alone. Unspecified support is permitted only without temporal requirements or supplied period/observation fields. Every support for covered must qualify, otherwise code downgrades the decision and explains why. Unknown best-before is `null`; no TTL or verification event is invented. Stale marks a requested-use check, not deletion.

The model judges whether support actually matches the subject, metric, units/currency, source restrictions or conflict. Exact provenance and the temporal policy do not independently prove these semantic judgments or source truth. Both model reasons and server suitability explanations remain visible. Missing describes the inspected packet rather than exhaustive archive absence; lookup and passage-selection incompleteness are separate. The `evidence_review` workflow writes no answer and performs no final review, even when every item is covered. The `research_draft` and `research_answer` workflows may compose from that result without changing its evidence decisions.

A second local call runs only when passages fit. Empty/unavailable storage or omitted optional evidence can produce a server-authored gap record after requirements alone. The evidence-only workflow ends partial and releases foreground/unused finishing holds; `research_draft` may continue to its writer and `research_answer` to its writer and final reviewer under the same ownership and allowance. Clarification stops after the first call; invalid/late review fails while preserving settled usage. Uncertain completion retains its reservation, with no further call or automatic replay. Run/chat deletion purges private assessments, passages and stage prose while retaining opaque accounting/submission guards and preserving source files.

The opt-in `scripts/check_research_evidence.py` exercises public synthetic sources in a disposable private workspace/archive through the real API/Provider path and an explicitly chosen numeric loopback Ollama endpoint. It blocks ambient workspace/configuration/credential access, private-memory recall and hosted search. Unknown completion stops further fixtures for operator recovery. Ordinary tests use synthetic providers; neither automated fixtures nor a passing local trial establishes general model accuracy. Final branch verification is recorded in the development plan.

### Cited unreviewed draft (#26)

The smaller writer increment consumes the original request, validated requirements, per-item evidence decisions and the same owned selected-passage packet. It adds one bounded local composition stage through the existing generation service and cumulative allowance. It does not acquire sources, recall private memory, perform automatic calculations or add a separate agent, datastore or provider path.

The saved draft distinguishes cited source facts, labelled interpretation and explicit gaps. The writer selects indexes into each covered item's existing accepted supports; code projects those whole supports into citations, without accepting new quote text or model-supplied offsets. Periods, currencies, units, uncertainty and unresolved conflicts remain visible; stored material outside the packet is not support. Requested derived results remain incomplete with a calculation gap, pending [#52](https://github.com/erikmalm/maestro/issues/52). A source may report a numerical result directly, but that does not authorize the writer to derive a new one. The model is instructed to preserve source figures and identify calculation needs; reference validation does not mechanically prove those semantic choices.

For example, a passage stating Acme FY2025 revenue was USD 42 million can support that cited revenue fact. Absent operating profit remains missing. A requested margin or other derived result stays incomplete rather than appearing as an unsupported or automatically calculated answer.

The result is explicitly an **unreviewed draft**, including when every evidence item is covered. Structure, owned packet identity, exact references and lifecycle checks do not prove that a claim follows from its citation or that a publisher is correct. Merged PR #54 implements #27's explicit gate: deterministic reference/provenance checks plus bounded semantic review against the original request, facts and interpretation. A rejected, unavailable or unreviewed result must not become approved because its allowance is exhausted.

The writer inherits current source eligibility/credentials, originating privacy, cancellation/deletion and restart barriers. Reopening must retain the source-version checks and withhold content whose evidence is no longer available. Existing evidence-only and requirements-only records remain compatible until the #31 caller/migration gates are met; no saved sources or private memory are retired as part of this increment.

### Final answer review (#27)

This section records the original #27 baseline. New answer runs now use the seven-call/180-second policy and optional acquisition/correction described in [Current implementation and target gaps](#current-implementation-and-target-gaps); existing runs retain their captured policies.

The explicit `research_answer` workflow extends #26 with one sequential reviewer through the same Provider, owned stages and four-call/120-second cumulative allowance. The last stage uses remaining available time up to 90 seconds for loading and review; reservations and the parent deadline still bound it. A 60-second result can be accepted while a result after the parent's 120-second deadline is rejected with usage settled. Existing `research_draft` callers retain their unreviewed terminal artifact. No new agent, database, provider client, calculation execution, rewrite or acquisition loop is introduced.

Before inference and publication, code revalidates canonical requirements, coverage, draft and exact saved passages. The reviewer stage captures the assessment, packet, coverage and draft hashes; publication requires those identities, exact source pins, matching schema and the completed owned response. The writer artifact stays immutable and `unreviewed`; acceptance is a separate bound record. Model findings cover prose entailment, figures, dates/periods, units/currencies, interpretation, contradictions and all original request restrictions, including requirements omitted by extraction.

Canonical outcomes are `accepted`, `writing_defect`, `evidence_gap`, `partial` or `unverifiable`, with bounded overall/per-item reasons. Full acceptance requires every item accepted; a draft gap or non-covered evidence item cannot be approved even by a positive model response. Calculation limitations remain incomplete. Invalid output is withheld with actual usage settled. Capacity/no-supported-draft outcomes are server-authored `basis: not_run`, always unverifiable; no exhausted allowance can approve a draft.

Current source/configuration/credential, cancellation, deletion, deadline and restart barriers apply through reviewer dispatch, settlement, publication and readback. Uncertain completion keeps its reservation and is never retried automatically. Detail reads withdraw earlier acceptance when evidence becomes unavailable without changing historical records; metadata lists omit review content and unverified acceptance. **Reviewed answer** is displayed only for a currently available semantically accepted result. These checks establish recorded support and ownership, not independent factual truth. Seeded-error model trials report false acceptance, false rejection and invalid output separately from deterministic fixture tests.

### Acquisition journal (#28)

This section records the original #28 admission boundary. Delivered #29 now connects explicitly permitted one-search acquisition through this journal; Research remains saved-only by default. See [Current implementation and target gaps](#current-implementation-and-target-gaps).

Merged PR #55 delivers the internal `AcquisitionJournal` over the existing private workspace database and `WebSearch` ledger. Public Research admission remains `saved_only`, with zero hosted searches and no new acquisition API or UI. Synthetic tests create explicitly authorized future-run fixtures to exercise this contract. Ordinary chat and connection tests keep their existing hosted-search behavior through the refactored `reserve`, `dispatch` and `finalize` operations.

The merged tree at `9743c3e` matches reviewed `d735d81`. Recorded validation at that checkpoint passed **867 backend tests**, **113 browser tests** and the production build; the second Copilot review recommended approval with no open issues. This establishes the tested internal journal and accounting boundaries, not a public Research acquisition flow.

Search accounting can settle when credentials become unavailable. Ordinary finalization does not reread a key; connection-test verification alone checks it and clears its verification marker on credential errors without rolling back the ledger. A later journal receipt screen also withholds a response on credential-store errors while preserving the settled charge. Repairing the key permits a separate eligible attempt, never replay of the earlier dispatch.

An attempt requires a running run's claim token, resolved requirements and named missing, stale, conflicting or unavailable evidence items. Before creating an attempt or booking, the journal requires the configured provider protocol to be local Ollama; missing or remote provider configuration is refused. That gate and the bound provider configuration hash are rechecked during authorization. Exact identity includes the provider, unchanged query, result limit and selected structured subjects, periods, units/currencies and constraints; a separate scope hash covers captured permissions and chat association. Assessment/review hashes, provider configuration and parent limits are retained and rechecked. A relevant recorded search prohibition blocks acquisition. There is no semantic query equivalence. Preparation is bounded to four attempt records per run; matching prepared work can reuse its own identity, while active or uncertain equivalent work cannot dispatch again.

Reservation atomically links one attempt and its run's hosted/time reservation to one booking in the existing daily ledger. Research authorization requires captured hosted permission, no memory recall or memory-derived context, unchanged limits, sufficient remaining and finishing allowance, and at most one hosted search per run. Before reservation or dispatch, unclamped consumed plus reserved usage must not exceed the total for any resource: model calls, tokens, elapsed time, estimated model spend or hosted searches. A remaining value clamped to zero cannot authorize transport that spends an existing finishing hold; actual consumed usage is retained. The daily cap is the minimum of 20, current configured limit and the run's captured limit, including searches from ordinary chat and connection tests. Every booking stays charged, including failed or undispatched cancelled attempts. Credentials/settings, privacy, ownership and allowance are rechecked when dispatch is claimed. Journal state and the hosted ledger change together in that transaction; HTTP transport runs after the write lock is released. The dispatch claim records its actual time separately from the quota booking date, preserving five-second spacing across delayed bookings and failed/unknown calls. A local model stage cannot prepare or dispatch while hosted work is pending, dispatched or uncertain, and hosted booking rejects prepared, reserved or uncertain local stages.

| Journal state | Meaning |
| --- | --- |
| `prepared` | Bounded owned intent; no hosted booking yet. |
| `pending` | Quota and run allowance booked; no transport claim yet. |
| `dispatched` | One dispatch claim won; the provider outcome may be unknown. |
| `response_received` | A usable response was received and charged; reusable evidence has not been published. |
| `completed` | Exact eligible saved-source pins validate against the received response. |
| `failed` / `uncertain` | Known unsuccessful work or unknown dispatch completion; neither automatically retries the attempt. |

The journal stores bounded private specifications, response metadata and source references, not another authoritative source body store. Both the complete returned receipt, including its retained source content, and its candidate metadata must pass current credential/content checks before a receipt becomes persistable or authorizes returning the response to the caller. A failed check stores no rejected receipt and withholds the response, including when a credential rotates after the transport screen. `response_received` retains returned URLs, titles, content hashes and the original response time. Publication reads the same workspace's archive/index outside the private database write lock, verifies capture/content/manifest pins, source URL/title, exact response-content hash and original retrieval timestamp, then rechecks the owned record before committing `completed`. Reuse revalidates these pins and the caller's retrieval threshold without refreshing dates, and is restricted to the same still-owned run. Cross-run reuse and acquisition-to-ingestion wiring remain #29.

Publication and reuse capture the archive's private `policy_generation` before reading source pins, then compare it and the owned attempt again inside the final workspace writer transaction. `ContextStore.configure` persists a new UUID generation for every successful configuration save, including identical saves; the existing PUT/PATCH configuration routes funnel through it. The generation fences mixed-policy reads, disabling after the last read, and A-to-B-to-A changes across separate instances or processes without holding a database writer over archive I/O. Legacy saved configurations without a generation retain `None` compatibility until the next save rotates it. The token is private policy metadata; source manifests and archive objects are not rewritten.

Cancellation, terminal outcomes and restart fence late work: undispatched attempts fail, dispatched work becomes uncertain, and booked usage is settled once. A response received before interruption is not replayed or promoted after its owner terminates; a late transport reply is withheld from the caller after ownership changes. Run/chat deletion removes specifications, response metadata and saved-source references while preserving opaque identity/quota guards against replay; it does not delete archived sources. Known failed or empty searches do not block a fresh later run indefinitely. Uncertain identity guards remain until a separately authorized recovery policy exists. Source/credential checks still apply to returned and saved metadata, including the original transport key after rotation.

#28 does not complete bounded-content acquisition. This unmerged #36 candidate retains complete accepted supplied source text up to a fixed 256 KiB supported read ceiling. Future-write, warning, batch and minimum-free-space settings are independent within the [candidate ranges](ARCHIVE_POLICY.md#bounded-capture-candidate-36). Existing strict configuration validates warning <= source <= batch and defaults older settings; Settings displays the values and capture warnings without a new edit form. Whole-source refusal is explicit; a saved large source carries a separate size warning. Disabled/transient paths retain the same source/batch bounds. Lowering write limits leaves older supported source objects and their original pins readable.

Publication reserves archive growth and eight times raw bytes plus 64 KiB for private index/FTS/journal growth. Reservations are combined for a shared device, or checked on each separate device, before preserving the configured free-space floor. These finite estimates do not measure cloud quota. The legacy hosted adapter keeps its 1,200-character clipping and 131,072-byte response cap. #29 must add the separate bounded untruncated targeted client and bind its transport limits into booking/attempt identity before capture, reassessment, writing and review. Full-page/PDF fetching is outside this slice. Storage-accounting labels remain separate under #20; #36 stays open for remaining acceptance. Automatic continuation, cross-run reuse, calculations and wider routing remain separate increments.

## Implemented boundaries

```mermaid
flowchart LR
    subgraph Computer[Your computer]
        UI[React interface]
        API[FastAPI local API]
        Chat[Provider chat and accounting]
        Memory[Typed memory and bounded recall]
        Reflection[Curation, scheduled reflection and journal]
        DB[(Private SQLite workspace)]
        Keys[Windows credentials or server memory]
        Ollama[Local Ollama model]
        Context[Capture core and saved-source API]
        Index[(Private search index)]
        UI --> API
        API --> DB
        API --> Chat
        Chat --> DB
        Chat --> Memory
        API --> Memory
        API --> Reflection
        Reflection --> DB
        Reflection --> Chat
        Memory --> DB
        Chat --> Keys
        Chat --> Ollama
        API --> Context
        Context --> Index
    end
    Context --> Archive[(Opt-in public OneDrive archive)]
    Chat --> Remote[Configured Responses or Chat Completions API]
    Chat --> Search[Optional hosted Ollama web search]
```

The built frontend is served by FastAPI on one loopback origin. Workspace contains chat, Tasks contains attributed to-dos, Memory contains its separate map/list and reflection journal, and Evidence browses saved source metadata and exact text versions. Settings configures models, credentials, search, reflection and limits. The header and usage view report actual model usage and estimated spend.

`backend/app.py` owns session/CSRF protection, validation, CRUD and application lifespan. `backend/provider.py` owns the single connection, shared generation slot and usage ledger. `backend/reflection.py` owns durable idle jobs and reviewed memory/working notes. `backend/work_config.py` validates task models and worker policy; `backend/memory.py` owns accepted records and read-only recall. `backend/web_search.py` owns hosted search readiness and limits. `backend/context_store.py` owns capture eligibility, immutable objects/manifests, private indexing, bounded metadata listing, pinned readback and archive ownership. Inventory reads do not repair or initialize storage; an explicit write-side setup maintains the ordered pagination index. SQLite writes use immediate transactions; generation runs outside locks. One worker runs inside the sole API process under exclusive workspace ownership.

Ollama uses its native loopback API, accepts installed local models and has no cloud fallback. Other adapters use Responses or Chat Completions. The UI always uses the chat role. Saved `chat_routing` selects the direct chat default or configured orchestrator model for local chat; a blank orchestrator selection uses the chat model and an explicit per-message choice wins. Existing connections default to direct routing. Coordinator instructions use the existing source-tool path, without another assessment call or specialist dispatch. Chat sends the selected conversation and optional local memory; the frontend progressively reveals the completed backend reply and renders safe Markdown. Reflection receives explicitly selected bounded evidence/memory, without implicit recall, tools, hosted search or conversation titles. Chat curation forms then reviews facts/preferences; scheduled reflection forms then reviews identity/lesson notes. Both use one shared slot and at most two calls.

Chats have stable IDs, separate message lists and editable titles. Workspace responses include chat summaries, `active_chat_id` and the selected chat's messages; generation captures an explicit chat ID. New chat preserves existing conversations. Deletion removes a chat's content while retaining the shared usage ledger, and is blocked while that chat has a reserved request. Previous live history migrates once into one conversation. Projects remain a later feature.

Manual task creation, completion/reopening, suggested-assignee changes and deletion only update local records. The server assigns immutable `initiated_by` (`user` or `maestro`); `suggested_assignee` uses the same values and remains editable. Older records expose `user` defaults without rewriting storage on reads.

Periodic reflection receives a server-authored capability overview and improvement goals alongside current practices and optional exchanges. `backend/capabilities.py` shares declared capabilities with the workspace API. It may propose useful practices or experiments without chat evidence; prompts distinguish untested ideas from observed outcomes. The journal records this assessment basis without inventing source messages or feeding journal prose back as evidence.

With `auto_create_tasks` enabled, periodic reflection may propose at most two follow-up or self-improvement tasks in its existing formation call, and the independent reviewer approves task indices in its existing second call. Approved tasks enter the same list in the final checked transaction; no extra model call or approval queue is added. Existing open/completed titles and bounded hashes of deleted AI titles suppress repeats. A suggested assignee is a label, not a dispatch instruction. There are no tools for task execution, repository changes, integration access or agent handoffs.

## Generation and usage

1. Read the active model configuration and the requested chat's context.
2. Check context/output token limits and configured spend allowances. Reserve conservative estimated usage in an immediate transaction.
3. Dispatch one generation, or the bounded Ollama search flow described below. The reservation permits one request at a time across chat and explicit-context calls.
4. Persist the reply and settle provider-reported token usage with the configured price snapshot. After a chat's first successful exchange, optionally generate its title once with the original model and remaining request allowance. The title call uses a bounded first message and no tools, and is skipped if model settings change. Failure keeps the first-message fallback and the successful reply; a manual rename wins over a delayed generated title. Unknown paid title usage still requires reconciliation.
5. Keep unresolved paid usage reserved until the user verifies and reconciles its amount. Known access/quota rejections and confirmed local failures release their reservations. Local chat, titles, and background calls with unknown completion retain a zero-cost slot. Only an explicit acknowledgement that the original Ollama server was restarted, followed by an empty model check on that original endpoint, releases the interrupted request. Loading and queued work can be absent from the model list, so it cannot acknowledge termination automatically. Recovery rechecks request ownership and endpoint under the ledger lock and never releases an active foreground call or reflection phase.

Local model API charges are zero; hardware and electricity costs are outside this accounting. Remote charges are estimates from saved prices, not invoices. Earlier entries keep their recorded prices. An API restart marks interrupted paid requests uncertain. This startup recovery assumes there is no independent live worker and must change before cross-process dispatch is enabled.

## Optional search

When automatic search is enabled and a separate search key has been tested, a tool-capable local Ollama model may request one `web_search` round. The backend calls only `https://ollama.com/api/web_search`, supplies bounded untrusted excerpts and performs at most one final answer-model continuation. Both model calls share the reply allowance and accounting. Query/source links persist beside the answer; main does not yet look up saved evidence or call archive capture from this flow.

Search tests and dispatched failures/interrupted attempts count toward the configured daily cap. One in-flight search, five-second spacing, a 30-second timeout, response-size limits and provider cooldowns apply. Failed attempts are not automatically retried. The default daily cap is 20; the reviewed-research rollout retains 20 or a lower user setting. A one-time title call may use remaining allowance. Result pages are not fetched. Hosted search fees remain unknown and excluded from local inference's zero API charge.

This is a bounded tool call inside chat. It does not delegate a task or create an autonomous agent.

The separate opt-in [capture core](SEARCH_CONTEXT_STORAGE.md) can save eligible public excerpts in immutable files, deduplicate content and maintain a private catalogue/FTS. Configuration defaults are disabled `all_public` capture with 10 GiB/200,000 file-and-directory allowances; persisted restricted policies remain unchanged. Configuration, metadata listing, local search and pinned text APIs are merged. They screen current credentials and enforce source eligibility without changing saved bytes. Searchable Evidence uses these read APIs, makes no hosted/model calls, and treats inventory metadata as unverified until opening the exact version. Automatic ordinary-chat capture/reuse, full-document downloads and automatic retention remain future work.

## Private state and credentials

Tasks, live messages, typed memories, reflection journals, limits, settings and ledgers live in SQLite outside the checkout. The default directory is `%LOCALAPPDATA%\Maestro\preview`; `MAESTRO_DATA_DIR` must also resolve outside the repository. Provider/search credentials live in Windows Credential Manager, server memory or mounted secret files. The OpenAI endpoint can use a server-environment key fallback. Read APIs expose credential presence, never values.

The separate `MAESTRO_CONTEXT_ARCHIVE_DIR` holds only eligible public source excerpts and portable metadata under the enabled capture policy. Queries and capture references stay in the workspace database; the private index lives alongside it at `context/index.sqlite3`. Neither private workspace data nor a live SQLite file belongs in the synced archive. PR #44's first #36 slice documents native setup and verifies app restarts against unchanged disposable paths; container archive mounting remains later work. Local candidate lookup performs no writes or initialization. Documentation does not change active paths.

The API validates Host and Origin, requires a local session and protects mutations with CSRF checks. Remote provider requests send the selected conversation history to that provider; Ollama sends it to the local server. OpenAI requests set `store: false`. The repository and synthetic test fixtures contain no private workspace records or personal credentials.

Earlier prototype-only records remain archived in the private database, and old reflection tables remain inactive. Simulated messages are excluded from active chat and provider context. Private memory uses a separate table with typed origin/provenance metadata, save/edit/pin/forget and bounded local recall. Optional automatic curation protects human edits and records changes in a private journal. Memory-derived conversations cannot later dispatch to remote providers or active hosted search. The [memory/reflection design](MEMORY_AND_REFLECTION.md) documents formation/review, persistent schedules, correction and deletion boundaries.

The memory map is a frontend view of those records: type groups, bounded selectable nodes, search/scope filters and existing source references. It shares editing and forgetting with the list view and requires neither another database nor model inference. Recorded source dependencies describe how a memory was derived; they do not establish semantic similarity.

## API surface

| Routes | Purpose |
| --- | --- |
| `GET /health`, `GET /api/session` | Local health and session/CSRF setup. |
| `GET /api/workspace?chat_id={id}` | Chat summaries, selected messages, tasks, limits, shared usage and capability status; selection is optional. |
| `POST /api/chats`, `PATCH /api/chats/{id}`, `DELETE /api/chats/{id}` | Create, rename or delete a conversation, retaining accounting. |
| `POST /api/tasks`, `PATCH /api/tasks/{id}`, `DELETE /api/tasks/{id}` | Create a user-initiated task; change completion/suggested assignee or delete it. Initiator is server-owned. |
| `POST /api/chat` | Generate a reply for the submitted `chat_id` and persist it in that conversation. |
| `POST /api/research/runs` | Idempotent workflow submission; return 202 for owned requirements plus saved-evidence review, or compatible requirements-only/legacy lookup. |
| `GET /api/research/runs`, `GET /api/research/runs/{id}` | Up to 50 recent metadata records without events/evidence bodies, or one recorded requirements/coverage/activity view; current credential and exact-source fences, no automatic execution. |
| `POST /api/research/runs/{id}/cancel`, `DELETE /api/research/runs/{id}` | Terminal cancellation or private-record deletion with late-commit and duplicate-submission fences. |
| `PATCH /api/chats/{chat_id}/messages/{message_id}/feedback` | Save/edit/clear an optional rating and comment on an existing answer, without inference. |
| `GET /api/memory`, `POST /api/memory`, `PATCH /api/memory/{id}`, `DELETE /api/memory/{id}` | Inspect, save, edit/pin or forget private memory; snapshots also include records. |
| `GET /api/work-config`, `PUT /api/work-config` | Saved task models, recall allowances and reflection enable/pause policy. |
| `GET /api/reflection` | Read-only worker status, daily usage, current memories, journal and legacy proposals. |
| `POST /api/reflection/candidates/{id}/accept`, `DELETE /api/reflection/candidates/{id}` | Accept a source-backed proposal into scoped private memory or reject it. |
| `GET /api/provider`, `PUT /api/provider`, `POST /api/provider/test`, `DELETE /api/provider/key` | Active connection settings including local chat routing, model-list access and credential removal. |
| `POST /api/provider/charges/{id}/reconcile` | Settle a provider-verified uncertain amount. |
| `GET /api/web-search`, `PUT /api/web-search`, `POST /api/web-search/test`, `DELETE /api/web-search/key` | Search readiness, settings and separate credential lifecycle. |
| `GET /api/context`, `PUT /api/context` | Archive readiness, validated configuration/scopes, storage limits and ownership lifecycle. |
| `GET /api/context/sources` | Bounded read-only metadata pagination with opaque continuation; no source-body read, repair, model or hosted request. |
| `GET /api/context/sources/{id}` | Open a saved excerpt with required content/manifest hashes; verify exact bytes, eligibility and current credential screening. |
| `POST /api/context/search` | Merged #22: bounded local exact-query/literal-keyword candidates, optional exact domain and inclusive UTC retrieval-date filters. Verify saved bytes/pins, eligibility and current credentials; preserve dates and mechanical stale labels. No lookup writes, model or hosted call; no freshness-acceptance verdict. |
| `PUT /api/limits` | Save the enforced chat spend/token allowances. |

## Next build sequence

The [Podman deployment checklist](../DEVELOPMENT_PLAN.md#podman-deployment) runs alongside this functional sequence. The [container runbook](CONTAINERS.md) covers one application container, persistent private storage and host Ollama. Native and container runtimes acquire an exclusive workspace lock before recovery; keep one API owner per workspace until worker ownership and leases are implemented. Local chat and planning roles can choose distinct models through the same reservation ledger; named endpoint profiles and task routing remain separate work.

The shared generation foundation is implemented: `Provider.generate_context` accepts bounded selected context and an installed local model through the same ledger as chat, without tools, titles or chat persistence.

Architecture [PR #40](https://github.com/erikmalm/maestro/pull/40), #17/#41/#42, PR #44's first [#36](https://github.com/erikmalm/maestro/issues/36) setup/status/restart slice, PR #45/#22 local candidates and PR #46/#23 local research runs are merged, and baseline #35 is complete. Old integration #8 and its fixture PR #39 are closed as superseded. Synthetic sources belong in a separate disposable store, without populating or migrating personal storage. The normal archive may remain empty until acquisition is wired. Do not import or delete the earlier scaffold. Remaining #36/#20 storage/accounting refinements stay separate.

Merged #37/PR #47 supplies owned stages and cumulative reservation/settlement; #24/PR #48 supplies validated requirements and #25/PR #49 supplies per-item saved-evidence decisions using exact selected passages. Merged PR #53 delivers the smaller [#26](https://github.com/erikmalm/maestro/issues/26) cited unreviewed draft; PR #54 delivered [#27](https://github.com/erikmalm/maestro/issues/27) final review and merged on November 27 after the maintainer visual checks. Keep the original criterion, support packet, temporal reasoning and cumulative limits throughout. Automatic calculations are deferred to [#52](https://github.com/erikmalm/maestro/issues/52); PR #50 is superseded. Fixed fixtures use synthetic/public-safe data without hosted searches.

The journal (#28/PR #55), bounded capture/storage (#36/PR #57), targeted acquisition (#29/PR #59) and bounded correction (#30/PR #60) are delivered. Preserve one hosted search/run and at most 20/day or lower limits; storage/accounting acceptance under #36/#20 remains separate. Next refresh and independently review PR #69 against current main, then refresh/review draft UI PR #61 against the updated API parent. Check current branch handoffs and live review findings, and obtain a separate human merge decision for each. Resolve routing's measured gate (#38) before default cutover/caller migration, then perform removal-only cleanup (#31), preserving private memory and source content.

Searchable Evidence (#43/PR #58) is delivered. A recorded request/search/source-version graph ([#34](https://github.com/erikmalm/maestro/issues/34)) and calculations (#52) remain separate. Entity annotations (#33), a graph database engine and curated knowledge remain later choices. Full-page/PDF fetching, compression and automatic eviction remain later policies. [Tracker #18](https://github.com/erikmalm/maestro/issues/18) owns the dependencies.

The [development plan](../DEVELOPMENT_PLAN.md#next-delivery-sequence) owns delivery and acceptance. [CHAT-01 and CHAT-02](CHAT_ORCHESTRATION.md#implementation-increments) supply status and assessment foundations; the research branch adds the evidence decisions and final-review stages described here. CHAT-03 and CHAT-04 remain later specialist increments. Bind source claims to evidence and action claims to backend outcomes before broader acquisition or delegation; model agreement alone is not verification. Exact schemas, thresholds, migrations and graph technology are implementation decisions to validate against this overview.

Task execution requires durable claims, leases and ownership-aware recovery: API restart must not release a live worker's reservation, and stale attempts cannot commit after a newer claim. Descendants share the parent's bounded context, tools and call/token/time/spend allowance, with cancellation and no-progress stops. A first local specialist can reuse saved model choices once attempt ownership works; named profiles broaden routing afterward. Explicit memory and [durable background reflection](MEMORY_AND_REFLECTION.md) are already usable independently; automatic promotion, scheduled notes and reviewed task suggestions are optional, with broader quality evaluation still needed. Scoped integrations and isolated coding require the execution path. [Local model research](LOCAL_MODELS.md) records preliminary measurements.
