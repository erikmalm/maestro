# Public-source archive policy

Checkpoint: 2026-11-27, main `9743c3e`. This is the merged archive foundation extracted from superseded PR #8. `backend/context_policy.py` contains pure source-policy validation (R8-03a) and capture-manifest validation/projection (R8-03d); `backend/storage.py` provides bounded file access/publication (R8-03b) and local ownership/inventory (R8-03c). `backend/context_store.py` integrates configuration, capture/private indexing and pinned readback (R8-03e), plus merged #22's bounded local candidate lookup. `backend/app.py` adds configuration/status API and runtime ownership (R8-03f); the merged saved-evidence research stages through #27/PR #54 and internal acquisition journal #28/PR #55 reuse these storage and source checks. Public Research remains saved-evidence-only with zero hosted searches. This unmerged branch, [PR #57](https://github.com/erikmalm/maestro/pull/57) (`feat/bounded-source-content`), adds the narrow #36 capture/storage safety candidate on documentation baseline `93bd9c1`; #29 later supplies a separate untruncated targeted acquisition client and connects public research acquisition; archive deletion and reconstruction endpoints remain separate work. See the [current delivery sequence](../DEVELOPMENT_PLAN.md#next-delivery-sequence).

### Private index size reporting (#20)

The existing status API adds `private_index_file_bytes`: sampled logical lengths
of `context/index.sqlite3` and its `-journal`, `-wal` and `-shm` companions. Confirmed
absence is zero; inaccessible, linked, nonregular or cloud-placeholder paths return
null. The measurement checks ancestor metadata and these four names without
opening file contents, scanning the archive or creating storage. Concurrent file
changes can affect the snapshot; it is not a physical disk-allocation measurement.

The allocation follow-up adds nullable `private_index_allocated_bytes` for the same
four names. Windows queries the filesystem's `AllocationSize` using metadata-only
handles with desired access zero, `OPEN_EXISTING`, `OPEN_REPARSE_POINT` and
`OPEN_NO_RECALL`; unsafe handle attributes are checked before and after the size
query, and every acquired handle has `CloseHandle` attempted; a close failure makes
the sample unknown. Other platforms use `st_blocks * 512`
when supported. These primitives report allocation without reading file data;
see [Windows metadata access](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew),
[allocation information](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_standard_info)
and [Python block counts](https://docs.python.org/3.13/library/os.html#os.stat_result.st_blocks).

Existing ancestor/file guards remain. Confirmed absent files contribute zero; an
unsafe, unsupported, observably inconsistent or failed sample makes the whole allocation total unknown,
without publishing a partial sum. Multiply-linked files are unknown rather than
potentially counting shared allocation twice. No rounding estimate replaces an
unknown or valid zero. Allocation is an optional sample: failure does not alter
logical bytes, index readiness, indexed-source counts or existing archive errors.

Settings and Evidence show logical lengths and filesystem-reported allocation
separately. This remains a snapshot, not protection against hostile ancestor
replacement, proof of cloud residency, unique physical disk use or filesystem
overhead. Local archive/staging allocation stays unmeasured and cloud quota stays
unknown. Temporary archive files already contribute to recorded archive bytes.
No source traversal, hydration, eviction, migration or provider call is added.
This partial accounting increment leaves #20 and #36 open.

### Bounded capture candidate (#36)

Main's earlier source ceiling is 8 KiB. This unmerged candidate keeps complete accepted supplied text under a fixed supported source/read ceiling of 256 KiB, independently of settings that control future writes:

| Setting | Supported range | Default |
| --- | --- | --- |
| `max_source_bytes` | 8-256 KiB | 256 KiB |
| `warn_source_bytes` | 1-256 KiB | 64 KiB |
| `max_capture_bytes` | 8-768 KiB | 768 KiB |
| `min_free_bytes` | 64 KiB-10 GiB | 64 MiB |

The 256 KiB ceiling is a starting point for supplied excerpts. Revisit it against measured provider payload sizes and rejected sources in #29. Increase transport, capture, read, credential-screening and processing bounds together, preserving existing pins and the independently bounded model packet.

The existing strict `PUT /api/context` requires integer limits and `warn_source_bytes <= max_source_bytes <= max_capture_bytes`. Older configurations receive defaults for omitted new fields. Settings shows configured limits and capture warnings, without a new limits-editing form. Source/batch limits also bound disabled/transient capture results before larger encoding/screening work. Whole-source refusals are explicit; accepted large content retains its saved status with a size warning separate from `last_error`. Existing source IDs, hashes, dates and completeness flags remain unchanged. Lowering future-write limits does not make older supported objects unreadable.

Before publication, reserve archive growth and conservative private index/FTS/journal growth of eight times raw source bytes plus 64 KiB. Combine reservations when archive and index share a device; otherwise check each device before retaining the configured free-space floor. This is a finite capacity guard, not measured index allocation or cloud quota. Candidate body allowances share a 2 MiB budget across run queries. Object reads use the validated manifest length plus one rejection sentinel byte; the shared 200-candidate scan cap bounds that extra work to at most 200 bytes, including corrupt objects. Passage selection/revalidation remain bounded; selection uses two seconds, ten million SQLite steps and 2 MiB input, omitting a whole candidate with more than 512 matching token instances before native highlighting. The six-passage/7,000-byte model packet and exact tail offsets/hashes remain separate and unchanged.

Legacy hosted chat's 1,200-character clipping and 131,072-byte response cap remain unchanged. #29 must add a separate bounded untruncated targeted acquisition client and bind transport limits into booking/attempt identity before capture, reassessment, writing and review. Full-page/PDF fetching is outside this slice. #20's storage-accounting labels remain separate, and #36 stays open until all its criteria are delivered.

New archive settings propose `all_public` with capture disabled, a 24-hour reuse window, 10 GiB and at most 200,000 files/directories. Legacy settings that omit the policy retain `approved_sources`; they require an approved HTTPS scope before enabling capture. Validation accepts byte caps up to 100 GiB and reuse windows from one to 168 hours.

Public HTTP/HTTPS links use their normal ports under `all_public`. Approved scopes require HTTPS. URLs with credentials, fragments, private destinations, unsafe characters or ambiguous encoded paths are rejected. Host casing, IDNA and normal ports are normalized; scheme, path and the complete query retain their identity.

A path scope matches its exact origin and path components, excluding query URLs. An explicitly approved query URL matches only that complete normalized URL; changing values, parameter order or encoding requires another approval. Eligibility also excludes known authenticated paths and credential, signed, session or personal query forms.

Credential checks inspect bounded percent-encoded and HTML-escaped safety views without changing stored text or URL identity. Invalid or excessively escaped inputs are rejected when they cannot be checked. Callers must supply the known credentials and apply these checks before export. Research-stage screening charges original, serialized and decoded views to a shared 4,194,304-character allowance, with a 65,536-node cap and depth 32. Its JSON-escape-run ceiling derives from that same allowance, so supported newline- or quote-heavy content remains usable without removing credential checks.

Retrieval timestamps require a timezone and normalize to UTC. Canonical metadata hashes preserve the metadata values and ignore dictionary key order. Manifest metadata validation does not establish that source claims are correct. The merged research coverage and final-review stages assess relevance and support separately; neither valid manifests nor model agreement establishes publisher truth. Backend action verification remains future execution work.

The policy performs no network request, file publication or settings mutation. URL eligibility is a conservative export filter; it cannot prove the access policy or factual reliability of a publisher behind a public link.

## Capture metadata

`validate_capture_manifest` checks the supported exact schema, strict integer/boolean fields, eligible URL and canonical source identity, bounded UTF-8 title, UTC observation path, excerpt completeness and object path/hash/encoding/byte contract. It preserves the supplied metadata and URL/query identity. `capture_source` projects an already verified durable capture for callers; it performs no storage action.

`ContextStore.get_capture` combines those checks with bounded object reads, size/hash/UTF-8 verification, current eligibility and portable deletion markers, binding the index and requested capture IDs and metadata/content pins. Known-credential screening remains required at export and inference boundaries. The pure policy functions perform no filesystem, private-index or chat action.

Cold construction/state/status reads create no storage. Enabled initialization reuses configuration recovery under the mutation lock to clear stale availability errors and refresh bounded byte/item inventory without changing source permissions or private query mappings. Operational configuration failures, including refused writer claims, record unavailability under the same mutation lock; invalid settings leave healthy state intact. Root/index attribute-access errors use the existing unavailable/index-error responses. Explicit opt-in capture screens an independent source snapshot, takes writer ownership, enforces byte/item/free-space limits and publishes the immutable object, manifest and private index in that order. The capture mutation lock remains held through failure recovery so an older error cannot overwrite a successful retry's receipt. Repeated observations share objects while retaining distinct capture IDs/dates; private query mappings never enter the archive. Receipts count confirmed new bytes and successfully indexed captures independently of full inventory, reporting skipped, refused or partially failed evidence truthfully. The configuration/status API owns no acquisition or chat capture. Disabled startup creates no archive; failed enables release new claims, and lifecycle failures clear ownership metadata. Scope and private-content credential checks inspect bounded safety views while retaining original URL/text identity. Reconstruction will add its mutation-invalidation hooks with R8-04d.

API configuration validates source scopes and limits before claiming lifetime ownership. Initial claim refusals record unavailable status and a fixed error while retaining the previous settings; failure recording shares the mutation lock with retries. A successful enable clears the error, and invalid settings leave readiness and ownership unchanged.

API scope checks inspect both the original input and normalized URLs before saving. Archive status, configuration-save receipts and workspace snapshots also screen saved scopes against current provider/search credentials. If a saved scope matches a credential configured later, the whole editable configuration is withheld (`config: null`, with a fixed `config_error` message); source permissions remain stored unchanged. Safe settings return `config_error: null`. A filtered list must never be presented as the complete editable configuration. Source-list and pinned-read responses recheck their fields against current provider/search credentials, including encoded forms and normalized source URLs: credentials may have been configured after capture. Listing skips blocked metadata while preserving its continuation cursor and performs no source-body read. Pinned opening rejects blocked captures with a generic unavailable response rather than redacting bytes presented as exact evidence. These checks do not modify archived files or hashes.

## File access and publication

Callers supply a resolved archive root, enforce ownership/capacity and choose read limits. Paths reject traversal, drive/alternate-stream syntax, reserved Windows names, symlinks and junctions, including replaced roots and ancestors. Reads consume at most the limit plus one byte and reject oversized or excessively nested JSON documents.

Publication writes an exclusive staging file, flushes and syncs its bytes, then uses an atomic hard link to create the destination without replacing it. Identical existing content is reused; conflicting content or a publication race raises an error. Owned staging cleanup is attempted after success or failure; cleanup errors propagate even if the complete destination already exists. Unrelated staging collisions remain untouched.

The destination filesystem must support hard links. Unsupported publication fails without a replacement fallback. File helpers do not validate manifests or connect capture to chat; callers obtain ownership separately. Existing workspace locking and SQLite snapshots retain their behavior.

## Local ownership and inventory

Archive ownership uses an exclusive, synced `writer-owner.tmp` claim and one process-local token/count map. Nested and overlapping lifetimes for the same owner retain the claim until their last exit, and each reentrant entry verifies its current claim. Other owners are refused. Entry guards the archive path before creating directories; release verifies the token and waits for the caller's write lock before removing its claim. No thread lock remains held across the ownership context's body.

A stale, missing or changed live claim blocks further writes; stale/changed claims are preserved for explicit cleanup after their previous runtime has stopped. Readiness inspects the guarded path, registry and current token without creating storage. This is local filesystem ownership for the supported Windows/container setup, not a cross-machine lease over synced copies.

Inventory accepts an explicit item cap, checking a ten-second scan allowance during traversal and after every directory, including empty ones. Filesystem calls are synchronous. It counts directories and files, measures logical file bytes and returns capture-manifest paths without parsing content or initializing an index. Capture and recovery callers choose their existing caps; inventory itself neither changes configuration nor prunes data. These helpers do not claim protection against hostile concurrent directory replacement.
