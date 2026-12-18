# Maestro

A local web interface for persistent chats with your chosen model, usage tracking and to-dos. Workspace, Tasks, Memory, Evidence and Settings expose live conversation, user-created and reviewed AI-created tasks, private memory, saved source versions and configuration.

The [architectural overview](docs/ARCHITECTURE.md) defines the planned reviewed search workflow, source storage and shared limits separately from implemented behavior. New UI work follows its [React page and component composition](docs/ARCHITECTURE.md#frontend-composition-and-visible-increments), using small JS/JSX pages, cohesive data hooks and reusable parameterized components.

Start with the [session handoff](docs/HANDOFF.md) for current delivery, validation, worktrees and the next step.

Maestro saves one provider connection with chat and orchestrator models. Local chat can use either as its default, with per-message model choices, Markdown and private memory. Opt-in background reflection curates reviewed memories automatically, maintains working notes and provides a private journal. It can also create independently reviewed task suggestions. Task execution and delegation remain future work. Optional Ollama web search is the only model-selected tool. The [development plan](DEVELOPMENT_PLAN.md) and [memory/reflection architecture](docs/MEMORY_AND_REFLECTION.md) describe working behavior and the next increments.

## Run locally

Windows, Python 3.11+, and Node.js 20.19+ or 22.12+:

```powershell
.\scripts\start.ps1 -NoBrowser
```

Open the URL printed by the launcher; the default is [http://127.0.0.1:8765](http://127.0.0.1:8765). Choose a fixed port with `-Port 8791`, or use `-Port 0` to let Windows assign an available loopback port. An explicit `-Port` overrides `MAESTRO_PORT`; without either, the default is 8765. The launcher records the actual port and process identity in `server.json` under the private data directory and sets `MAESTRO_PORT` in the launching PowerShell session. Running it again without an explicit port, or with port 0, reopens the matching running instance. Stop with `.\scripts\stop.ps1` before requesting a different fixed port. If script execution is blocked, run `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start.ps1 -NoBrowser`.

For frontend development, start the backend first, then run `npm run dev` from `frontend` in the same PowerShell session. Vite reads the actual backend `MAESTRO_PORT` for its API proxy; in a separate shell, set that variable to the backend's printed port. The production interface uses relative API URLs. Maestro's port is independent of the saved Ollama address and any container tunnel; see the [startup guidance](docs/WINDOWS_BACKGROUND.md#application-lifetime-and-startup).

For a non-root Podman container, private workspace volume and host Ollama, follow the [container runbook](docs/CONTAINERS.md). It includes build/start/stop, loopback networking, mounted secrets, migration and backup/restore.

## Connect and chat

For local Ollama:

1. Start Ollama and install a chat model using its app or `ollama pull <model>`.
2. In Maestro **Settings**, choose **Model provider → Ollama · local**. The default server is `http://127.0.0.1:11434`.
3. Click **Connect and load models**, select an installed model, then **Save connection**.
4. Return to **Workspace** and send a message. Tokens are reported by Ollama and provider API charges are $0; hardware and electricity costs are not estimated.

The installed-model list is the same inventory shown by `ollama list`. In **Settings → Model provider → Chat routing**, choose **Chat model** or **Orchestrator model** and save the connection. A blank orchestrator choice uses the chat model. The model picker below the message field overrides the default for a message, preserving the conversation and draft. Each answer records the model actually used. After adding or removing installed models, use **Connect and load models** to update the list. Both routes use the chat role and existing inference/search allowances. Separate assessment, live progress and delegation remain planned. Saving a task does not execute it.

New replies reveal progressively after generation finishes; saved history appears immediately. This display effect respects reduced-motion preferences and does not stream tokens from the provider or shorten the initial wait.

Ollama mode uses the native local API without a key or price entry. Only loopback endpoints, the exact trusted container host endpoint and installed local chat models are accepted; cloud models are excluded and there is no cloud fallback. Output and conversation token limits still apply, including when dollar budgets are zero. Models and Ollama's own configuration stay outside this repository. See [Ollama's local API](https://docs.ollama.com/api/authentication).

Expand **Local worker settings** to control context size (default 32,768 tokens), CPU threads (0 lets Ollama choose), and idle keep-loaded time (default 5 minutes; 0 unloads after each reply). Save changes before the next message. Larger contexts use more memory; these settings do not limit GPU utilization. Maestro conservatively checks conversation size plus the reply allowance before dispatch and asks for a new chat or a larger context when it would not fit. Ollama runs inference on demand; these settings do not start a background task runner. See [Ollama's context and keep-alive settings](https://docs.ollama.com/faq).

For OpenAI or another API provider:

1. Open **Settings** and choose **Model provider → OpenAI** or **Custom API**. For a custom provider, enter its compatible HTTPS endpoint/local loopback server and API protocol.
2. Enter the API key and **Connect and load models**. This saves the key and fetches the model list without generating a response. Default storage is Windows Credential Manager. Uncheck persistence to keep a new key only in server memory.
3. Select/type the desired model ID. The key authorizes your account/project; the saved model is used for subsequent chat requests. Models listed by an API are not necessarily chat-capable.
4. Selecting the exact `gpt-6-luna`, `gpt-6.1-sol` or `gpt-6-astra` ID fills standard OpenAI short-context prices when the dated snapshot is at most 30 days old. For other models/providers or an older snapshot, enter verified input/output prices in USD per million tokens and enable **Use these prices for cost estimates**. Save the connection. Saved prices remain in effect until updated; zero prices are valid only for genuinely free inference.
5. Return to **Workspace**, send a message, and inspect the answer, token counts and estimated cost. Successful model-list access alone does not verify generation.

OpenAI uses the Responses API. The Chat Completions option supports compatible providers; compatibility and model access depend on that provider. Chat uses actual provider responses and has no canned fallback. Missing settings, unsupported models, exhausted limits and provider errors produce explicit errors. The first version waits for a complete response rather than streaming it.

Each chat keeps its own history, and only that chat's messages are sent with later requests. **New chat** preserves previous chats; select them in the sidebar to continue. Chats can be renamed or deleted; deletion removes the conversation and keeps usage accounting. Earlier live history migrates into one **Previous conversation**.

After the first successful reply, Maestro tries once to name the chat using the same model, a bounded first message and the remaining request allowance, without tools. If naming fails, model settings change or the allowance is insufficient, a short title from the first message remains. A manual rename always takes precedence. Usage totals include title calls. Project grouping is a later increment.

To-dos can be added, completed/reopened and deleted without model calls. Each task identifies its initiator and suggests either you or Maestro as its worker; you can change that suggestion without changing the initiator. Optional periodic reflection can add up to two independently reviewed tasks per pass to the same list. Matching open/completed task titles and dismissed AI titles suppress repeats. Saving or suggesting a worker does not execute a task.

Shared local generation and opt-in background reflection now reuse the chat usage ledger. The next execution increment is one durable text-only task, completing with the browser closed and supporting pause/restart recovery. Multiple saved model profiles and bounded delegation follow that working path. See the [build sequence](docs/ARCHITECTURE.md#next-build-sequence).

## Optional automatic web search

Ollama web search is a hosted tool, separate from local model inference. Creating an Ollama API key does not automatically add it to chat. Maestro explicitly offers one search tool to a compatible local model; when the model requests it, the backend calls the fixed hosted search API and supplies bounded excerpts for one final local reply. Result websites are not crawled or fetched by Maestro. See [Ollama's web search API](https://docs.ollama.com/capabilities/web-search).

1. In **Settings**, select your local Ollama model, expand **Local worker settings**, start with **32768** context tokens, and save the model connection. Smaller contexts need a smaller output allowance to leave room for prompts.
2. In **Optional web search**, enter the Ollama search API key. Leave **Save search key in Windows Credential Manager** checked for persistence outside Git, or uncheck it for server-memory storage.
3. Set a **Daily search cap** (default 20; 0 stops search) and **Results per search** (1-3). Click **Test search connection**. It saves the key if necessary and sends one fixed public query, which counts against the cap. Testing keeps automatic search disabled.
4. After a successful test, check **Let Maestro decide when to search** and **Save search settings**. Chat will show the actual query and numbered source links when search is used. The key remains separate from the local model connection.

Automatic search sends the model's chosen query to Ollama.com; queries can contain terms from the conversation. The key is sent only to the hosted search endpoint and never to the local model. Local models must report tool support. Maestro permits at most one search and two local model calls for an answer, sharing the reply token allowance and recording both calls' actual usage. The optional first-chat title call uses only the remaining allowance. Ordinary replies can complete without search. Failed searches show explicit errors and preserve known model usage; they do not silently generate a purported search answer.

Search attempts, including tests, failures and interrupted requests, count toward the daily cap. Requests are at least five seconds apart, have a 30-second search timeout and no automatic retry. Rate-limit responses pause further searches and respect `Retry-After` (60 seconds if absent). These controls use the hosted service normally and do not evade site or service restrictions. Search counts are visible in usage, and cooldowns appear beside the search controls in Settings; the search API supplies no billing feed, so search fees are not included in the local model's $0 inference figure. [Ollama's announcement](https://ollama.com/blog/web-search) describes free searches and subscription rate limits without a numerical quota or per-search price.

Rejected key/account access disables automatic search until the key is successfully retested and search is explicitly enabled again. Ordinary local chat remains available.

## Saved evidence

Open **Evidence** in the sidebar to inspect source versions already saved in the configured archive and local index. The list updates automatically while the view is open. The table loads metadata; **View saved text** checks the exact saved version before displaying its text. Retrieval dates, unknown publication dates and excerpt/truncation labels describe the evidence available. Browsing uses no searches or model calls.

In **Settings → Source archive**, inspect the actual source-archive, private database and index locations, storage availability and last recorded logical usage. Enable or disable saving through the existing configuration service; disabling retains saved files. Evidence shows the same storage status and links back to these settings. Both views update automatically while visible.

For permanent native storage, follow the [Windows archive setup](docs/WINDOWS_BACKGROUND.md#permanent-source-archive-on-windows): keep the existing private data directory, choose a separate archive through `MAESTRO_CONTEXT_ARCHIVE_DIR`, and restart the server before enabling saving. A fresh OneDrive folder such as `Maestro-SearchArchive` can hold eligible public source files; private database/index files stay outside OneDrive. The app does not import the earlier scaffold or seed demo sources into personal storage. Logical archive bytes do not measure local disk allocation or cloud quota.

Use **Keywords**, **Exact source domain** and inclusive UTC retrieval dates to search saved titles/text, then open the same pinned source viewer. **Clear filters** restores the date-ordered inventory and its pagination. Search returns at most 20 verified versions: exact-query matches first, then keyword rank; domain/date-only results use newest retrieval first. Limited or skipped results are labelled; narrow the search to find more. These [#43](https://github.com/erikmalm/maestro/issues/43) controls reuse [#22](https://github.com/erikmalm/maestro/issues/22)'s local `POST /api/context/search`, with query text in the body, zero model/hosted calls and no lookup writes. Matches still need request-specific evidence review. See the [API contract and bounds](docs/SEARCH_CONTEXT_STORAGE.md#local-candidate-lookup-22).

## Research with saved evidence and optional web search

Main `79cd05e` includes the reviewed evidence loop, bounded capture/storage, searchable Evidence, targeted acquisition ([PR #59](https://github.com/erikmalm/maestro/pull/59)), one bounded correction cycle ([PR #60](https://github.com/erikmalm/maestro/pull/60)) and the opt-in reviewed-chat API foundation ([PR #69](https://github.com/erikmalm/maestro/pull/69)). Research remains saved-only by default. The Workspace review controls remain unmerged in PR #61. Automatic calculations remain deferred to [#52](https://github.com/erikmalm/maestro/issues/52).

Choose an installed Local Ollama model in Settings and test the connection. Open **Research**, enter a request, and choose **Review saved-evidence answer**. The configured local orchestrator model is used, falling back to the local chat model. One call extracts requirements; material ambiguity stops with **Clarification needed**. A clear request proceeds to bounded local candidates, evidence review, drafting and final review when evidence and allowance permit. New answer runs share at most seven model calls and 180 cumulative seconds, with unchanged token/spending caps. Earlier runs retain their captured allowances. The final stage can use available time up to 90 seconds, including model loading, within that same run deadline.

To fill a recorded gap from the web, select **Allow one web search for missing evidence**, then **Review research answer**. This is off by default and requires the existing tested/enabled search connection and an enabled eligible source archive. A memory-derived originating conversation cannot enable it. Maestro derives a public query from one recorded unmet requirement; at most one search uses the shared daily allowance of 20 or lower. Known reassessment and finishing inputs must fit before dispatch. Partial saved coverage may leave too few calls, in which case the run keeps its gaps without searching. Accepted excerpts are captured before reassessment/writing and survive answer failure; failed or disabled saving is explicit. Activity distinguishes dispatch, receipt and durable saving. There is no automatic retry.

The request field and submission button stay locked while queued or running, including when another history row is selected. The matching submitted text clears on completion; rejected or unconfirmed submissions and unrelated drafts retain their text. Request text is not stored in browser storage.

A written draft remains unreviewed until final review accepts the complete request. **Reviewed answer** requires every mandatory item supported and accepted, with no missing, stale, conflicting or calculation-gap item. A clear writing defect can trigger one rewrite and review; a canonical evidence gap can use the same single-search allowance if still available. Both stay within the original run and budget. Unchanged drafts/evidence, insufficient capacity, ambiguous or mixed findings stop correction. Calculations remain unsupported: cited Acme FY2025 revenue of USD 42 million cannot provide missing operating profit or a requested operating margin. Activity records the correction or why it stopped; other outcomes remain visibly unaccepted.

Passages can come from beyond the first 1,200 characters of retained text. Supported archive objects are bounded to 256 KiB of UTF-8 text; the separately configured future-write limit can be lower. Earlier objects remain readable. These are saved excerpts, not full origin documents. Exact hashes and Unicode offsets bind evidence to the saved versions. Historical evidence can suit an explicit period outside its retrieval reuse window; current/refresh claims require independent origin verification, which these excerpts do not provide. A fresh search does not bypass that rule. Unknown dates remain unknown. Missing describes the inspected packet, with lookup and selection limits visible.

Requirements receive only the request, server time, privacy and shared allowance. Later local model stages add recorded requirements and selected public saved passages, without history, private-memory recall or search tools. Optional acquisition runs through the owned backend journal. Originating conversation restrictions persist. Code checks structure, citations, provenance and mandatory-gap barriers; the final model stage checks prose support, figures, dates, units/currencies, interpretation, contradictions and the full original request. Review assesses support within the supplied evidence; it does not independently prove publisher truth or general model accuracy.

Reopening restores requirements, coverage, the available draft, final-review findings and activity. Detail reads recheck source pins, eligibility and credentials, withdrawing prose and earlier acceptance if evidence becomes unavailable. Duplicate submissions reuse one run. Invalid or late output fails with actual usage retained; cancellation, deletion and restart fence late work without automatic replay. Run/chat deletion removes private requests, assessments, drafts, reviews and stage prose while retaining opaque usage/submission guards and preserving saved source files.

New Research submissions select `research_answer`, with saved-only as the default source mode. Historical draft, evidence-review, requirements-only and lookup records remain compatible under #31. Ordinary Send and routing/model defaults are unchanged. PR #69 is delivered; #61's repaired opt-in UI remains a candidate for its own human merge decision, with final source/review status in the [handoff](docs/HANDOFF.md). No personal storage migration or deployment is implied. See the [final-review contract](docs/ARCHITECTURE.md#final-answer-review-27) and [delivery sequence](DEVELOPMENT_PLAN.md#next-delivery-sequence).

Two Research refresh defects are inherited from main: an already-returned source withdrawal can remain undisplayed while history stalls (P2), and older running detail can contradict newer terminal history (P3). They are separate follow-ups, not #61 regressions. Address the withdrawal P2 before either research leg of the proposed live pilot; the UI merge decision does not authorize recovery, model/search calls or default routing.

The merged [#28 acquisition journal](https://github.com/erikmalm/maestro/issues/28) records owned attempts and prevents duplicate/uncertain redispatch through the existing shared quota ledger. Merged #57 supplies [#36](https://github.com/erikmalm/maestro/issues/36)'s bounded capture/storage slice. Settings displays its source/warning/batch/free-space limits and capture warnings; the existing strict `PUT /api/context` configures them. See the [contract and ranges](docs/ARCHIVE_POLICY.md#bounded-capture-candidate-36). Whole-source refusals are explicit; a warning on a successfully saved large source is separate from a storage error.

Local candidate reads share a 2 MiB body budget across run queries. Passage selection retains its 2 MiB input, two-second and ten-million SQLite-step allowances, with a 7,000-byte/six-passage model packet. Dense-source omissions remain explicit. Legacy chat keeps its 1,200-character clipping and 131,072-byte response cap. Targeted acquisition instead binds a 2 MiB response cap and configured source/batch limits into booking/attempt identity, retaining complete accepted returned text and refusing oversized input. Accounting labels (#20), routing (#38), code retirement (#31) and full-page/PDF fetching remain separate.

## Reviewed-chat API foundation (preview)

The opt-in `POST /api/chat/reviewed` endpoint accepts an opaque submission ID, the original text, originating chat ID and selected model under the existing session/CSRF checks. One owned memory-free assessment chooses direct, clarification or Research; ordinary Send stays unchanged. Direct recall remains local and respects the captured privacy policy. Research uses the existing stages and cumulative allowances.

Delivered PR #69 includes pre-dispatch memory withdrawal/revision checks, atomic bounded chat publication, credential screening through publication and consolidated routing validation. Its recorded 1,061 backend tests and 59 focused checks use synthetic providers; they do not establish broad model reliability. PR #61's December 18 navigation repair is tested at `aa90d2410f63de0be2a886c0d3b47fa42a06c102`: a newer Research selection invalidates old success/error and busy cleanup, including A-to-B-to-A, while preserving drafts, model choice, native links and actual send targets. All 160 browser tests, 18 focused checks and the production build pass; independent correctness/simplicity reviews are clear. The [current handoff](docs/HANDOFF.md) records the exact published/reviewed head, fresh GitHub review status and merge recommendation. #61 remains draft/unmerged before its separate human decision; the December 11 review does not clear this later repair. Documentation #71 has its own human decision, and allocation #72 is independent. No default rollout or caller retirement is included. Hosted capture/exact reuse (#59) and bounded correction (#60) are delivered on main.

Routing's frozen result remains 6/10, with the original 41 attempts spent. A separately approved diagnostic stopped after one of eight new route attempts and four of 35 metadata requests on unknown completion; no response or token receipt arrived. Its unknown hold and invocation lock remain, with seven unattempted slots requiring review/new authorization. No retry/recovery/restart followed, and no cap comparison or quality improvement is established. See the [current checkpoint](DEVELOPMENT_PLAN.md#maestro-development-plan).

## Private memory

Open **Memory** from the sidebar or **Open memory** in Settings to explore the map of facts, preferences, working identity and lessons. Select a memory to read its sources, edit it or forget it. Search and scope filters narrow the map; **List** provides a text view. You can also save a fact/preference for all local chats or just the current conversation. Facts/preferences use scoped keyword recall; working notes share the configured recall allowance. Memory stays in local Ollama chat without hosted search. Saving memory makes no model call.

Memories and replies derived from them stay local: start a new conversation before switching that history to a remote provider or active hosted search. Chat deletion removes scoped/source-linked memory and reflection proposals; unlinked workspace records remain. Forgetting affects future recall and retains earlier messages/backups.

**Settings → Task models & reflection** saves task models and resource limits. Set background context to at least 8,192 tokens, then enable automatic memory curation and independent reflection for reviewed updates and working notes every six hours. Durable jobs use captured background context/output independently of foreground caps, with shared workspace/daily budgets and the generation slot. Read results in **Memory → Private reflection journal**; edit to pin a memory or forget it. Chat curation uses the memory model followed by the reflection model; periodic reflection reverses those roles. Blank choices use recommended installed models or chat fallback. Automatic options default off; the earlier accept/reject proposal workflow remains available in Memory. See the [usage guide and design](docs/MEMORY_AND_REFLECTION.md#using-background-reflection), [model assessment](docs/LOCAL_MODELS.md) and [Windows lock/sleep guidance](docs/WINDOWS_BACKGROUND.md).

The interval accepts 5 minutes to seven days; try 15 minutes while evaluating repeated reflection passes. The default remains six hours. Runs wait for chat to be idle and share one generation slot. At 15 minutes there can be 96 scheduled passes per day, so allow enough daily jobs alongside chat curation; the daily token limit still bounds work. Missed intervals do not accumulate a catch-up backlog.

Optional thumbs and comments on answers provide local feedback for the next scheduled reflection. It reviews complete selected exchanges against intent, accuracy and clarity without adding a model call when you rate an answer. Background context defaults to 32,768 tokens, with 16 exchanges, 8,192 output tokens per call, 50 jobs/2,000,000 tokens per day, and recall of up to 40 memories/32,000 characters. These limits are configurable separately from chat; saved settings retain their values after upgrades.

Independent reflection also reviews Maestro's capabilities and working practices without new chats. It can refine practices and propose measurable self-improvement experiments, distinguishing untested ideas from observed issues. Enable **AI can create tasks during reflection** in **Task models & reflection** to save reviewed follow-ups and improvement ideas as to-dos. It defaults off and reuses the same two model calls, source checks and budgets. Results appear in **Tasks**, labeled **Initiated by** and **Suggested for**, with attribution in the private reflection journal. There is no task runner or automatic execution.

## Usage and limits

The header shows today's tokens and estimated USD. Each answer shows its model, input/output tokens and estimated cost. Usage details include day/month totals and reserved/uncertain charges.

Tokens come from provider responses. USD uses your configured prices and excludes cache discounts; it is not an invoice or a billing feed. Maestro does not adjust saved rates for longer contexts; update them manually using the provider's applicable rates. [OpenAI pricing](https://developers.openai.com/api/docs/pricing) lists separate short- and long-context rates. Changing prices does not recalculate earlier requests. Spend and conservative token reservations are checked before dispatch. One chat request runs at a time, with a configured output cap and no automatic retries.

Paid API requests with unknown usage retain a reservation and block further chat until their billed amount is verified in **Usage & limits** (open it from the header or **Open usage** in Settings). Known access/quota rejections release the reservation. Confirmed local Ollama failures release their zero-cost reservation. A generation timeout, interrupted local call, or response without confirmed completion keeps the generation slot reserved. An empty Ollama model list can omit loading or queued work, so it does not release the slot automatically. Stop other work on the original Ollama server, quit/stop that server completely and restart it. In **Usage & limits**, confirm that you restarted the server shown for the interrupted request and click **Verify and release slot**. Maestro checks that original server is reachable and has no loaded models before releasing that request. Restarting Maestro alone preserves the block; recorded usage remains accounted.

An older interrupted local call may lack a saved server address. Enter its original **Ollama server URL** in the recovery form and confirm that you restarted that server. Saving or testing a new model connection does not assign an address to the interrupted request. This confirmation is your acknowledgement of restarting the original server; Maestro cannot detect a daemon restart from its model list. Keep other Ollama clients idle during recovery. Restarting the server interrupts their work too.

## Private credentials and data

Keys never go into Git, the workspace database, browser storage, prompts, read API responses or logs. The password field clears on submission. Windows persists keys in endpoint-scoped Credential Manager entries. Linux supports session-only keys and externally managed mounted secrets; the UI reflects those capabilities. Session-only keys disappear when the server stops. Remove `OPENAI_API_KEY` from the server environment and restart Maestro before removing an OpenAI key through the UI.

The Ollama search key uses its own credential scope for `https://ollama.com/api/web_search`. Removing it disables automatic search and leaves the local model connection intact.

Tasks, conversations, model settings and accounting live in `%LOCALAPPDATA%\Maestro\preview`, outside the checkout. An alternative `MAESTRO_DATA_DIR` must also resolve outside it. The launcher reuses a running server only for the same private directory; stop that instance before switching directories. A public repository contains only reusable source, documentation and synthetic fixtures.

Earlier prototype runs, memory records and simulated accounting remain archived in the private database; their APIs and demo screens have been removed. Simulated chat messages are excluded from active history and model context. Real conversations, provider settings and usage accounting are preserved.

When you send API chat, its history and your key go to the configured provider. In Ollama mode, history goes to your local server without any saved provider key. Provider retention rules still apply. OpenAI requests use `store: false`; see [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data). The backend binds to loopback and requires local session/CSRF protection.

## Validation

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py"
cd frontend
npm run build
npx playwright install chromium
npm run test:ui
```

Browser tests exercise setup, separate chats, rename/delete, usage and automatic search with source persistence against synthetic API/Ollama/search services in a temporary workspace. Run the full UI suite: its scenarios share that workspace and build on earlier provider setup. Windows credential tests use a synthetic key and remove it afterward. Automated checks require no personal credentials or paid calls. Real local tool selection and final generation are verified with synthetic hosted search results; hosted authentication must be verified with the user's key through **Test search connection**. A real LLM check requires either a running local Ollama model or a configured provider key, model and prices.

Requirements extraction also has a versioned [quality corpus](tests/fixtures/research_requirements_quality.json), with checks for multiple deliverables, qualifier binding, source/search wording, constraint strength/scope and clarification. Run it explicitly against an installed local model, using your numeric loopback Ollama URL:

```powershell
.\.venv\Scripts\python.exe scripts/check_research_requirements.py --model gpt-oss:20b --base-url http://127.0.0.1:11434 --report "$env:TEMP\maestro-requirements-quality.json"
```

This makes real local calls in a retained synthetic workspace, with no existing workspace/credential reads, memory recall, evidence lookup or hosted search. It is excluded from normal unit tests. `--case` selects a single fixture; there are no automatic retries. Reports use new files and retain the workspace and raw accounting after errors. An uncertain completion stops the run with exit code 2 and `recovery_required`; use the supported recovery procedure, including a confirmed restart of the original Ollama server, before further inference. A passing corpus establishes only those annotated cases for the selected model/configuration, not general semantic accuracy.

Add `--routing` and a new report filename to measure the ten frozen [reviewed-chat routing cases](tests/fixtures/reviewed_routing_quality.json), including a prior-result rewrite and an edit requesting current facts. This mode defaults to 32K context and makes at most one actual route/requirements call per case. Direct continuations are synthetic and the Research archive is empty; no hosted search or recall is allowed. Reports separate actual/synthetic calls, route errors, latency, tokens and held allowances. A recorded restriction violation or a failed restricted routing assessment stops before any later fixture; the frozen grader may fail before checking its restrictions. This conservatively includes qualifier-only errors on restricted fixtures, while unrestricted assessment errors can continue. Uncertain completion still takes recovery precedence. This measures routing and requirements only; it does not prove cited-rewrite quality or a fully real answer pipeline. Respect any pending shared-server recovery gate before running it.

For an explicitly bounded reasoning-profile comparison, add `--thinking on`, `off`, `low`, `medium` or `high`. The runner checks the installed model's advertised [thinking controls](https://docs.ollama.com/capabilities/thinking) before creating model stages and rejects unsupported values without inference. This overrides only the trial's `think` request field; omitting the option preserves production behavior. Reports record the requested profile and each real request's exact sent value/presence, which does not prove the model's internal reasoning. Context/output limits, owned accounting, synthetic direct continuations and the stop on unknown completion remain unchanged; saved settings and rollout defaults are unaffected.

Returned real responses also record `actual_completion`: the reported Boolean `done`, an allowlisted `done_reason` (`stop` or `length`), and the Unicode character count of a separate `message.thinking` string. Missing or malformed values are `null`; an empty thinking string counts as zero. When no real response returns, the whole object is `null`. The `message.thinking` text is never exported. These [completion fields](https://docs.ollama.com/api/chat) are observations, not a causal diagnosis or acceptance/recovery authority; character counts are not token counts. Synthetic direct replies do not overwrite them. Existing grades, usage settlement and uncertainty holds remain authoritative, and earlier reports are unchanged.

Saved-evidence review has a separate opt-in local check using public synthetic saved sources, including historical/current dates, conflicting figures, support beyond character 1,200 and two-item partial coverage with an explicit missing metric:

```powershell
.\.venv\Scripts\python.exe scripts/check_research_evidence.py --model gpt-oss:20b --base-url http://127.0.0.1:11434 --report "$env:TEMP\maestro-evidence-quality.json"
```

To include the cited-draft writer in this trial, add `--workflow research_draft` and use a distinct report filename, such as `--report "$env:TEMP\maestro-draft-quality.json"`.

Use `--workflow research_answer --case historical_tail` to include all four actual model stages and require a canonical accepted final review for that supported fixture. The report contains the review, stage ceiling and actual accounting. Use a new report filename for each trial.

For the final-review gate, run `scripts/check_research_final_review.py` with explicit `--model`, numeric loopback `--base-url`, `--context-tokens`, `--output-tokens` and `--timezone Europe/Stockholm`. `--case supported_fact` selects one frozen case, and `--report` creates a new synthetic-only JSON report. The nine-case corpus seeds the three upstream replies and makes at most one actual reviewer call per case; it measures error detection separately from a fully real pipeline. False acceptance/rejection counts require valid semantic decisions; invalid/unknown reviews are separate. Unknown completion stops further trials until the original server is recovered. Measured results and limits are recorded in the development plan.

It creates a disposable private workspace and source archive, uses an explicitly chosen numeric loopback Ollama endpoint, and does not read the personal workspace, model configuration or credentials. Set `--timezone Europe/Stockholm` to match that preview timezone; isolated trials default to UTC and record their selected timezone. Hosted search and implicit memory are blocked. It is excluded from normal tests and makes real local calls. Unknown completion stops further cases and requires recovery of the original Ollama server before another check. Passing fixtures establish only the measured model/configuration behavior, not general factual or semantic accuracy.

The [architecture](docs/ARCHITECTURE.md) distinguishes the implemented runtime from planned task execution. Automated checks use synthetic providers; they do not establish remote model access or hosted search authentication.
