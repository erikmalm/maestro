export type Task = {
  id: string;
  title: string;
  details: string;
  priority: "normal" | "high";
  done: boolean;
  created_at: string;
  initiated_by?: "user" | "maestro";
  suggested_assignee?: "user" | "maestro";
};
export type MessageFeedback = {
  rating: "positive" | "negative";
  comment: string;
  updated_at: string;
};
export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  demo?: boolean;
  model?: string;
  kind?: "chat" | "orchestrator";
  memory_ids?: string[];
  feedback?: MessageFeedback | null;
  cost?: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  usage_status?: "known" | "pending" | "unknown";
  web_search?: {
    query: string;
    at: string;
    sources: { title: string; url: string }[];
  };
};
export type Limits = {
  run_usd: number;
  daily_usd: number;
  monthly_usd: number;
  max_tokens: number;
};
export type Chat = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};
export type LocalRequest = {
  id: string;
  at: string;
  model: string;
  base_url: string | null;
};
export type Workspace = {
  tasks: Task[];
  chats: Chat[];
  active_chat_id: string | null;
  messages: Message[];
  memories?: Memory[];
  work?: WorkStatus;
  limits: Limits;
  usage: {
    today_usd: number;
    month_usd: number;
    input_tokens: number;
    output_tokens: number;
    calls: number;
    reserved_usd: number;
    uncertain: { id: string; at: string; reserved_usd: number }[];
    local_requests?: LocalRequest[];
  };
  provider: ProviderStatus;
  web_search: WebSearchStatus;
  capabilities: {
    mode: "local";
    live_ai: boolean;
    task_execution: false;
    delegation: false;
    github_pr: false;
    secure_credentials: boolean;
  };
};

let csrf = "";
class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(method === "GET" ? {} : { "X-Maestro-CSRF": csrf }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    let detail = "Could not reach your local workspace. Please try again.";
    try {
      const error = await response.json();
      if (typeof error.detail === "string") detail = error.detail;
    } catch {
      /* keep user-facing fallback */
    }
    throw new ApiError(detail, response.status);
  }
  return response.json() as Promise<T>;
}

export async function loadWorkspace(chatId?: string | null) {
  const session = await request<{ csrf: string }>("/session");
  csrf = session.csrf;
  const selected =
    chatId === undefined
      ? new URLSearchParams(window.location.search).get("chat")
      : chatId;
  try {
    return await request<Workspace>(
      `/workspace${selected ? `?chat_id=${encodeURIComponent(selected)}` : ""}`,
    );
  } catch (reason) {
    if (selected && reason instanceof ApiError && reason.status === 404) {
      return request<Workspace>("/workspace");
    }
    throw reason;
  }
}
export const createChat = () => request<Workspace>("/chats", "POST", {});
export const renameChat = (id: string, title: string) =>
  request<Workspace>(`/chats/${encodeURIComponent(id)}`, "PATCH", { title });
export const deleteChat = (id: string) =>
  request<Workspace>(`/chats/${encodeURIComponent(id)}`, "DELETE");
export const saveMessageFeedback = (
  chatId: string,
  messageId: string,
  rating: MessageFeedback["rating"] | null,
  comment: string,
) =>
  request<{
    message_id: string;
    feedback: MessageFeedback | null;
    work: WorkStatus;
    memories: Memory[];
  }>(
    `/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/feedback`,
    "PATCH",
    { rating, comment },
  );
export const addTask = (
  title: string,
  details: string,
  priority: string,
  suggested_assignee: NonNullable<Task["suggested_assignee"]> = "user",
) =>
  request<Workspace>("/tasks", "POST", {
    title,
    details,
    priority,
    suggested_assignee,
  });
export const assignTask = (
  id: string,
  suggested_assignee: NonNullable<Task["suggested_assignee"]>,
) =>
  request<Workspace>(`/tasks/${encodeURIComponent(id)}`, "PATCH", {
    suggested_assignee,
  });
export const toggleTask = (id: string, done: boolean) =>
  request<Workspace>(`/tasks/${encodeURIComponent(id)}`, "PATCH", { done });
export const deleteTask = (id: string) =>
  request<Workspace>(`/tasks/${encodeURIComponent(id)}`, "DELETE");
export const sendMessage = (
  text: string,
  chat_id?: string | null,
  model = "",
) =>
  request<Workspace>("/chat", "POST", {
    text,
    role: "chat",
    ...(model ? { model } : {}),
    ...(chat_id ? { chat_id } : {}),
  });
export const saveLimits = (limits: Limits) =>
  request<Workspace>("/limits", "PUT", limits);

export type ProviderConfig = {
  base_url: string;
  protocol: "responses" | "chat_completions" | "ollama";
  model: string;
  orchestrator_model: string;
  chat_routing?: "direct" | "orchestrator";
  input_usd_per_million: number;
  output_usd_per_million: number;
  pricing_verified: boolean;
  max_output_tokens: number;
  ollama_context_tokens: number;
  ollama_threads: number;
  ollama_keep_alive_minutes: number;
};
export type CredentialStatus = {
  credentials_present: boolean;
  credential_source: string;
  credential_error?: string;
  persist_supported?: boolean;
  managed_credentials?: boolean;
};
export type ProviderStatus = CredentialStatus & {
  config: ProviderConfig;
  credentials_required: boolean;
  ollama_base_url?: string;
  models: string[];
  tested_at: string | null;
};
export const saveProvider = (
  config: ProviderConfig,
  api_key: string,
  persist: boolean,
) => request<ProviderStatus>("/provider", "PUT", { config, api_key, persist });
export const testProvider = () =>
  request<ProviderStatus>("/provider/test", "POST", {});
export const deleteProviderKey = () =>
  request<ProviderStatus>("/provider/key", "DELETE");
export const reconcileProviderCharge = (id: string, billed_usd: number) =>
  request<Workspace>(`/provider/charges/${id}/reconcile`, "POST", {
    billed_usd,
  });
export const recoverLocalRequest = (id: string, expected_base_url: string) =>
  request<Workspace>(
    `/provider/local-requests/${encodeURIComponent(id)}/recover`,
    "POST",
    { restart_confirmed: true, expected_base_url },
  );

export type WebSearchConfig = {
  enabled: boolean;
  daily_limit: number;
  max_results: number;
};
export type WebSearchStatus = CredentialStatus & {
  config: WebSearchConfig;
  searches_today: number;
  remaining_today: number;
  paused_until: string | null;
  tested_at: string | null;
};
export const loadWebSearch = () => request<WebSearchStatus>("/web-search");
export const saveWebSearch = (
  config: WebSearchConfig,
  api_key: string,
  persist: boolean,
) =>
  request<WebSearchStatus>("/web-search", "PUT", { config, api_key, persist });
export const testWebSearch = () =>
  request<WebSearchStatus>("/web-search/test", "POST", {});
export const deleteWebSearchKey = () =>
  request<WebSearchStatus>("/web-search/key", "DELETE");

export type ContextArchiveConfig = {
  enabled: boolean;
  capture_policy: "approved_sources" | "all_public";
  public_sources: string[];
  reuse_hours: number;
  max_bytes: number;
  max_items: number;
  max_source_bytes: number;
  warn_source_bytes: number;
  max_capture_bytes: number;
  min_free_bytes: number;
};
export type ContextArchive = {
  configured: boolean;
  available: boolean;
  database_path: string | null;
  index_path: string | null;
  path: string | null;
  path_error: string | null;
  config: ContextArchiveConfig | null;
  config_error: string | null;
  indexed_count: number;
  archive_bytes: number;
  private_index_file_bytes: number | null;
  private_index_allocated_bytes: number | null;
  archive_items: number;
  missing_count: number;
  corrupt_count: number;
  last_indexed_at: string | null;
  last_capture: { retrieved_at: string | null; warnings?: string[] } | null;
  last_error: string | null;
};
export const loadContextArchive = (signal?: AbortSignal) =>
  request<ContextArchive>("/context", "GET", undefined, signal);
export const saveContextArchive = (enabled: boolean) =>
  request<ContextArchive>("/context", "PATCH", { enabled });

export type ContextSource = {
  capture_id: string;
  title: string;
  url: string;
  retrieved_at: string;
  published_at: string | null;
  modified_at: string | null;
  content_kind: "search_excerpt";
  completeness: { maestro_truncated: boolean; full_page: false };
  content_hash: string;
  manifest_hash: string;
};
export type ContextInventory = {
  state: "ready" | "disabled" | "unconfigured" | "unavailable";
  sources: (ContextSource & { content_bytes: number; body_verified: false })[];
  next_cursor: string | null;
  skipped_count: number;
  message?: string;
};
export type ContextCapture = ContextSource & {
  content: string;
  archive_status: "saved";
};
export type ContextSearchFilters = {
  query: string;
  domain?: string;
  retrieved_from?: string;
  retrieved_to?: string;
};
export type ContextCandidates = {
  state: ContextInventory["state"] | "limited";
  candidates: (ContextCapture & {
    stale: boolean;
    match_kind: "exact_query" | "keyword" | "filtered";
  })[];
  search_limited: boolean;
  skipped_count: number;
  message?: string;
};
export const searchContextSources = (
  filters: ContextSearchFilters,
  signal?: AbortSignal,
) =>
  request<ContextCandidates>(
    "/context/search",
    "POST",
    { ...filters, limit: 20 },
    signal,
  );
export const loadContextSources = (
  limit = 25,
  cursor?: string,
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set("cursor", cursor);
  return request<ContextInventory>(
    `/context/sources?${query}`,
    "GET",
    undefined,
    signal,
  );
};
export const loadContextCapture = (
  id: string,
  contentHash: string,
  manifestHash: string,
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({
    content_hash: contentHash,
    manifest_hash: manifestHash,
  });
  return request<ContextCapture>(
    `/context/sources/${encodeURIComponent(id)}?${query}`,
    "GET",
    undefined,
    signal,
  );
};

export type Memory = {
  id: string;
  content: string;
  scope: "workspace" | "conversation";
  chat_id: string | null;
  source_message_id: string | null;
  origin: "explicit" | "curated" | "reflective";
  kind?: "fact" | "preference" | "identity" | "lesson";
  pinned?: boolean;
  evidence?: string | null;
  provenance?: ((
    { chat_id: string; message_id: string } | { memory_id: string }
  ) & { hash?: string })[];
  created_at: string;
  updated_at: string;
};
export const remember = (
  content: string,
  scope: Memory["scope"],
  chat_id: string | null,
) =>
  request<Memory>("/memory", "POST", {
    content,
    scope,
    chat_id: scope === "conversation" ? chat_id : null,
  });
export const correctMemory = (id: string, content: string) =>
  request<Memory>(`/memory/${encodeURIComponent(id)}`, "PATCH", { content });
export const forgetMemory = (id: string) =>
  request<{ deleted: boolean }>(`/memory/${encodeURIComponent(id)}`, "DELETE");

export type WorkConfig = {
  reflection_model: string;
  memory_model: string;
  coding_model: string;
  enabled: boolean;
  auto_curate: boolean;
  periodic_reflection: boolean;
  auto_create_tasks?: boolean;
  reflection_interval_minutes: number;
  background_context_tokens: number;
  reflection_exchange_count: number;
  reflection_context_characters: number;
  debounce_seconds: number;
  idle_seconds: number;
  max_output_tokens: number;
  max_jobs_per_day: number;
  max_tokens_per_day: number;
  timeout_seconds: number;
  memory_recall_count: number;
  memory_recall_characters: number;
};
export type WorkStatus = {
  config: WorkConfig;
  worker_available: boolean;
  waiting_for_ollama?: boolean;
  queued: number;
  running: boolean;
  last_stop_reason: string | null;
  candidates: MemoryCandidate[];
  today_jobs: number;
  today_tokens: number;
  memories?: Memory[];
  journal?: ReflectionJournalEntry[];
  tasks?: Task[];
  usage?: Workspace["usage"];
  next_reflection_at?: string | null;
};
export type ReflectionJournalEntry = {
  id: string;
  created_at: string;
  kind: "curation" | "reflection";
  assessment_basis?: "capabilities_and_practices";
  summary: string;
  outcome?: string;
  changes: {
    operation: "add" | "update" | "remove";
    memory_id: string;
    kind: NonNullable<Memory["kind"]>;
    scope?: Memory["scope"];
    content: string;
  }[];
  sources: { chat_id: string; message_id: string }[];
  models: string[];
  tasks_created?: {
    id: string;
    title: string;
    suggested_assignee: "user" | "maestro";
  }[];
};
export type MemoryCandidate = {
  id: string;
  content: string;
  chat_id: string;
  source_message_id: string;
  created_at: string;
  evidence: string;
};
export const loadReflection = () => request<WorkStatus>("/reflection");
export const saveWorkConfig = (config: WorkConfig) =>
  request<WorkStatus>("/work-config", "PUT", config);
export const acceptMemoryCandidate = (id: string, scope: Memory["scope"]) =>
  request<Memory>(
    `/reflection/candidates/${encodeURIComponent(id)}/accept`,
    "POST",
    {
      scope,
    },
  );
export const rejectMemoryCandidate = (id: string) =>
  request<{ deleted: boolean }>(
    `/reflection/candidates/${encodeURIComponent(id)}`,
    "DELETE",
  );

export type ResearchAllowance = {
  model_calls: number;
  tokens: number;
  seconds: number;
  estimated_model_usd: number;
  hosted_searches: number;
};
export type ResearchAssessment = {
  version: 1;
  decision: "ready" | "clarify";
  subjects: {
    id: string;
    kind: "company" | "security" | "person" | "topic" | "other";
    name: string;
    identifiers: {
      kind: "ticker" | "isin" | "listing" | "other";
      text: string;
    }[];
  }[];
  items: {
    id: string;
    subject_ids: string[];
    criterion: string;
    period: string | null;
    unit: string | null;
    currency: string | null;
    freshness: string | null;
    mandatory: true;
  }[];
  constraints: {
    kind: "source" | "freshness" | "search" | "other";
    strength: "require" | "prefer" | "forbid";
    item_ids: string[];
    criterion: string;
  }[];
  clarifications: {
    kind: "subject" | "security" | "period" | "currency" | "unit" | "scope";
    item_ids: string[];
    quote: string;
    question: string;
  }[];
  completion_criterion: string;
};
export type ResearchEvidenceReview = {
  version: 1;
  checked_at: string;
  lookup: {
    state: "ready" | "limited" | "disabled" | "unconfigured" | "unavailable";
    search_limited: boolean;
    skipped_count: number;
  };
  selection: { limited: boolean; omitted_count: number };
  offset_unit: "unicode_codepoint";
  sources: (Omit<ContextSource, "content_kind"> & {
    id: string;
    stale: boolean;
  })[];
  passages: {
    id: string;
    source_id: string;
    start: number;
    end: number;
    text: string;
    passage_hash: string;
  }[];
  items: {
    item_id: string;
    state: "covered" | "missing" | "stale" | "conflicting" | "unavailable";
    model_state?:
      "covered" | "missing" | "stale" | "conflicting" | "unavailable";
    reason: string;
    suitability_reason?: string;
    supports: {
      passage_id: string;
      quote: string;
      temporal_scope: "historical" | "current" | "refresh" | "unspecified";
      period: string | null;
      observation_date: string | null;
      source_id: string;
      start: number;
      end: number;
      suitability?: "suitable" | "stale" | "unavailable";
      freshness_basis: string;
      best_before: string | null;
    }[];
  }[];
};
export type ResearchDraft = {
  version: 2;
  state: "unreviewed" | "unavailable";
  reason:
    | "draft_requires_review"
    | "no_supported_facts"
    | "writer_capacity"
    | "source_unavailable";
  packet_hash: string;
  coverage_hash: string;
  items: {
    item_id: string;
    coverage_state: ResearchEvidenceReview["items"][number]["state"];
    kind: "fact" | "interpretation" | "gap";
    text: string;
    subject_ids: string[];
    criterion: string;
    period: string | null;
    unit: string | null;
    currency: string | null;
    freshness: string | null;
    supports: ResearchEvidenceReview["items"][number]["supports"];
    gap_reason:
      null | "calculation_required" | "insufficient_evidence" | "coverage_gap";
  }[];
};
export type ResearchFinalReview = {
  version: 1;
  basis: "semantic" | "not_run";
  outcome:
    "accepted" | "writing_defect" | "evidence_gap" | "partial" | "unverifiable";
  reason_code:
    null | "review_capacity" | "no_supported_draft" | "source_unavailable";
  reason: string;
  assessment_hash: string;
  packet_hash: string;
  coverage_hash: string;
  draft_hash: string;
  items: {
    item_id: string;
    outcome: Exclude<ResearchFinalReview["outcome"], "partial">;
    reason: string;
  }[];
};
export type ResearchRun = {
  id: string;
  submission_id: string;
  request: string;
  query: string;
  workflow?:
    | "lookup"
    | "requirements"
    | "evidence_review"
    | "research_draft"
    | "research_answer";
  assessment?: ResearchAssessment | null;
  evidence_review?: ResearchEvidenceReview | null;
  draft?: ResearchDraft | null;
  final_review?: ResearchFinalReview | null;
  chat_route?: {
    decision: "direct" | "research" | "clarify" | null;
    direct_memory_allowed: boolean;
    model?: string;
  } | null;
  chat_id: string | null;
  state:
    | "queued"
    | "running"
    | "partial"
    | "draft"
    | "accepted"
    | "answered"
    | "clarification"
    | "cancelled"
    | "interrupted"
    | "failed";
  created_at: string;
  updated_at: string;
  permissions: {
    source_mode: "saved_only" | "research";
    hosted_allowed: boolean;
    memory_recall: boolean;
    memory_derived: boolean;
    chat_id: string | null;
  };
  budget: {
    total: ResearchAllowance;
    consumed: ResearchAllowance;
    reserved: ResearchAllowance;
    remaining: ResearchAllowance;
    deadline: string | null;
    daily_search: { used?: number; remaining?: number; limit?: number } | null;
    parent_limits?: Record<string, number>;
  };
  result: null | {
    lookup_state: string;
    search_limited: boolean;
    skipped_count: number;
    references_unavailable?: number;
    candidates: {
      capture_id: string;
      content_hash: string;
      manifest_hash: string;
      retrieved_at: string;
      stale: boolean;
    }[];
    summary: string;
  };
  events?: { sequence: number; at: string; kind: string; summary: string }[];
};
export const createResearchRun = (body: {
  submission_id: string;
  request: string;
  source_mode?: "saved_only" | "research";
  query: string;
  workflow?:
    | "lookup"
    | "requirements"
    | "evidence_review"
    | "research_draft"
    | "research_answer";
  chat_id: string | null;
}) =>
  request<{ run: ResearchRun; created: boolean }>(
    "/research/runs",
    "POST",
    body,
  );
export const loadResearchRuns = (signal?: AbortSignal) =>
  request<{ runs: ResearchRun[]; skipped_count: number }>(
    "/research/runs?limit=20",
    "GET",
    undefined,
    signal,
  );
export const reviewChatMessage = (body: {
  submission_id: string;
  text: string;
  chat_id: string;
  model: string;
}) =>
  request<{ run: ResearchRun; created: boolean }>(
    "/chat/reviewed",
    "POST",
    body,
  );
export const loadResearchRun = (id: string, signal?: AbortSignal) =>
  request<ResearchRun>(
    `/research/runs/${encodeURIComponent(id)}`,
    "GET",
    undefined,
    signal,
  );
export const cancelResearchRun = (id: string) =>
  request<ResearchRun>(
    `/research/runs/${encodeURIComponent(id)}/cancel`,
    "POST",
    {},
  );
export const deleteResearchRun = (id: string) =>
  request<{ deleted: boolean }>(
    `/research/runs/${encodeURIComponent(id)}`,
    "DELETE",
  );
