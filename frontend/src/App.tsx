import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Reply from "./Reply";
import AnswerFeedback from "./AnswerFeedback";
import MemorySetup from "./MemorySetup";
import WorkSetup from "./WorkSetup";
import ReflectionJournal from "./ReflectionJournal";
import Evidence from "./pages/Evidence";
import Research, {
  researchPageRequested,
  rememberPendingResearch,
  resolvePendingResearch,
} from "./pages/Research";
import ArchiveSettings from "./pages/ArchiveSettings";
import useArchiveSettings from "./pages/ArchiveSettings/useArchiveSettings";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CheckSquare,
  Coins,
  Database,
  LoaderCircle,
  Menu,
  MessageCircle,
  Network,
  Pencil,
  Plus,
  Settings2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import * as api from "./api";
import type {
  Limits,
  LocalRequest,
  MessageFeedback,
  Task,
  WorkConfig,
  WorkStatus,
  Workspace,
} from "./api";
import ProviderSetup from "./ProviderSetup";
import OllamaSearchSetup from "./OllamaSearchSetup";

type Page =
  "workspace" | "tasks" | "memory" | "evidence" | "research" | "settings";
type Panel = "task" | "usage" | "rename-chat" | "delete-chat" | null;
const money = (value: number) =>
  `$${value.toFixed(value > 0 && value < 0.01 ? 4 : 2)}`;
const tokens = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
const navigation = [
  { id: "workspace", name: "Workspace", icon: MessageCircle },
  { id: "tasks", name: "Tasks", icon: CheckSquare },
  { id: "memory", name: "Memory", icon: Network },
  { id: "evidence", name: "Evidence", icon: Database },
  { id: "research", name: "Research", icon: Search },
  { id: "settings", name: "Settings", icon: Settings2 },
] as const;

function sourceURL(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function LimitsForm({
  limits,
  onSave,
  busy,
}: {
  limits: Limits;
  onSave: (limits: Limits) => void;
  busy: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const savedLimits = useRef(limits);
  useEffect(() => {
    // Update saved fields without replacing drafts in the other limits form.
    for (const key of Object.keys(limits) as (keyof Limits)[]) {
      const input = form.current?.elements.namedItem(key) as HTMLInputElement;
      if (input?.value && Number(input.value) === savedLimits.current[key]) {
        input.value = String(limits[key]);
      }
    }
    savedLimits.current = limits;
  }, [limits]);
  return (
    <form
      ref={form}
      className="limits-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSave({
          run_usd: Number(data.get("run_usd")),
          daily_usd: Number(data.get("daily_usd")),
          monthly_usd: Number(data.get("monthly_usd")),
          max_tokens: Number(data.get("max_tokens")),
        });
      }}
    >
      <div className="form-section-label">SPENDING LIMITS · USD</div>
      <div className="budget-inputs">
        {(
          [
            { key: "run_usd", label: "Per chat request", max: 10000 },
            { key: "daily_usd", label: "Per day", max: 100000 },
            { key: "monthly_usd", label: "Per month", max: 1000000 },
          ] as const
        ).map((field) => (
          <label key={field.key}>
            {field.label}
            <input
              required
              type="number"
              min="0"
              max={field.max}
              step="0.01"
              name={field.key}
              defaultValue={limits[field.key]}
            />
          </label>
        ))}
      </div>
      <label>
        Tokens per chat request
        <input
          required
          type="number"
          min="0"
          max="10000000"
          step="1"
          name="max_tokens"
          defaultValue={limits.max_tokens}
        />
      </label>
      <p className="form-note">
        Spending and token limits are checked before each chat request. Local
        inference has no provider API charge.
      </p>
      <div className="form-actions">
        <button className="button primary" type="submit" disabled={busy}>
          {busy ? (
            <LoaderCircle size={16} className="spin" />
          ) : (
            <Check size={16} />
          )}{" "}
          Save limits
        </button>
      </div>
    </form>
  );
}

function UsageDetails({ workspace }: { workspace: Workspace }) {
  const { usage, limits, web_search } = workspace;
  return (
    <div className="usage-details">
      <div className="usage-total">
        <span>Estimated spend today</span>
        <strong>
          {money(usage.today_usd)} <small>/ {money(limits.daily_usd)}</small>
        </strong>
      </div>
      <div className="usage-breakdown">
        {(
          [
            ["Input tokens", usage.input_tokens],
            ["Output tokens", usage.output_tokens],
            ["API requests", usage.calls],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div className="usage-month">
        <span>Estimated month to date</span>
        <strong>
          {money(usage.month_usd)} / {money(limits.monthly_usd)}
        </strong>
      </div>
      <div className="usage-month">
        <span>Web searches today</span>
        <strong>
          {web_search.searches_today} / {web_search.config.daily_limit}
        </strong>
      </div>
      <p className="form-note">
        Tokens come from provider responses. USD uses your configured prices;
        cache discounts and search fees are excluded. Reserved or uncertain
        spend: {money(usage.reserved_usd)}.
      </p>
    </div>
  );
}

function LocalRequestRecovery({
  entry,
  busy,
  onRecover,
}: {
  entry: LocalRequest;
  busy: boolean;
  onRecover: (id: string, originalURL: string) => void;
}) {
  const [originalURL, setOriginalURL] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const endpoint = entry.base_url ?? originalURL.trim();
  return (
    <form
      className="entry-form charge-form local-recovery-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || !confirmed || !endpoint) return;
        onRecover(entry.id, endpoint);
      }}
    >
      <div>
        <h3>Interrupted local request</h3>
        <p>
          Model: {entry.model || "Unknown model"}. Requested{" "}
          <time dateTime={entry.at}>{new Date(entry.at).toLocaleString()}</time>
          .
        </p>
        {entry.base_url ? (
          <p>
            Original Ollama server: <strong>{entry.base_url}</strong>
          </p>
        ) : (
          <p>
            This older request has no saved server URL. Enter its original
            Ollama server URL; Maestro cannot determine it from your current
            connection settings.
          </p>
        )}
        <p>
          The request may still be running and holds the generation slot. Stop
          this same original Ollama server completely and restart it before
          confirming below. Keep other clients idle during recovery. Restarting
          interrupts other work on this server. Maestro cannot verify that
          restart automatically. After your confirmation, it checks that the
          server has no loaded models before releasing the slot.
        </p>
      </div>
      {!entry.base_url && (
        <label>
          Original Ollama server URL
          <input
            type="url"
            required
            maxLength={2048}
            value={originalURL}
            disabled={busy}
            onChange={(event) => {
              setOriginalURL(event.target.value);
              setConfirmed(false);
            }}
          />
        </label>
      )}
      <label className="reflection-check">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={busy || !endpoint}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I stopped this original Ollama server completely and restarted it.
      </label>
      <button
        className="button secondary"
        type="submit"
        disabled={busy || !confirmed || !endpoint}
      >
        {busy && <LoaderCircle size={16} className="spin" />}
        Verify and release slot
      </button>
    </form>
  );
}

function TaskRow({
  task,
  busy,
  onToggle,
  onDelete,
  onAssign,
}: {
  task: Task;
  busy: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onAssign: (assignee: NonNullable<Task["suggested_assignee"]>) => void;
}) {
  return (
    <div className={`task-row ${task.done ? "task-done" : ""}`}>
      <button
        className={`task-checkbox ${task.done ? "checked" : ""}`}
        disabled={busy}
        onClick={onToggle}
        aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`}
        aria-pressed={task.done}
      >
        {task.done && <Check size={14} />}
      </button>
      <div className="task-copy">
        <span className="task-title">{task.title}</span>
        {task.details && <p>{task.details}</p>}
        {task.priority === "high" && (
          <span className="priority-tag">High priority</span>
        )}
        <div className="task-metadata">
          <span>
            Initiated by {task.initiated_by === "maestro" ? "Maestro" : "You"}
          </span>
          <label>
            Suggested for
            <select
              aria-label={`Suggested assignee for ${task.title}`}
              value={task.suggested_assignee ?? "user"}
              disabled={busy}
              onChange={(event) =>
                onAssign(
                  event.target.value as NonNullable<Task["suggested_assignee"]>,
                )
              }
            >
              <option value="user">You</option>
              <option value="maestro">Maestro</option>
            </select>
          </label>
        </div>
      </div>
      <button
        className="icon-button"
        disabled={busy}
        onClick={onDelete}
        aria-label={`Delete ${task.title}`}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [page, setPage] = useState<Page>(() =>
    researchPageRequested() ? "research" : "workspace",
  );
  const currentPage = useRef(page);
  currentPage.current = page;
  const archive = useArchiveSettings(
    page === "settings" || page === "evidence",
    page === "settings",
  );
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [chat, setChat] = useState("");
  const chatDraftRevision = useRef(0);
  const [replyId, setReplyId] = useState("");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [model, setModel] = useState("");
  const modelPicker = useRef<HTMLDivElement>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const navigationDrawer = useRef<HTMLElement>(null);
  const navigationMenu = useRef<HTMLButtonElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const workspaceRevision = useRef(0);
  const reflectionPolling = useRef(false);
  const [reflectionActions, setReflectionActions] = useState(0);
  const reflectionVisible = page === "settings" || page === "memory";
  const reflectionEnabled = workspace?.work?.config.enabled;
  const reflectionPending =
    !!workspace?.work && (workspace.work.queued > 0 || workspace.work.running);

  useEffect(() => {
    let active = true;
    void api.loadWorkspace().then(
      (next) => {
        if (active) applyWorkspace(next);
      },
      (reason: Error) => {
        if (active) setError(reason.message);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [workspace?.messages.length]);
  useEffect(() => {
    if (
      busy ||
      feedbackSaving ||
      reflectionActions ||
      !(reflectionEnabled || reflectionPending)
    )
      return;
    let active = true;
    async function poll() {
      if (!active || document.hidden || reflectionPolling.current) return;
      reflectionPolling.current = true;
      const revision = workspaceRevision.current;
      try {
        const work = await api.loadReflection();
        if (active && !document.hidden) applyReflection(work, revision);
      } catch (reason) {
        if (
          active &&
          !document.hidden &&
          revision === workspaceRevision.current
        )
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not refresh reflection.",
          );
      } finally {
        reflectionPolling.current = false;
      }
    }
    const timer = window.setInterval(() => void poll(), 3000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [
    busy,
    feedbackSaving,
    reflectionActions,
    reflectionEnabled,
    reflectionPending,
  ]);
  useEffect(() => {
    if (!mobileNav) return;
    const mobile = window.matchMedia("(max-width: 760px)");
    if (!mobile.matches) {
      setMobileNav(false);
      return;
    }
    const drawer = navigationDrawer.current;
    if (!drawer) return;
    const buttons = () =>
      Array.from(
        drawer.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
      );
    buttons()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function trapFocus(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileNav(false);
      } else if (event.key === "Tab") {
        const available = buttons();
        const first = available[0];
        const last = available[available.length - 1];
        if (
          !drawer?.contains(document.activeElement) ||
          (event.shiftKey
            ? document.activeElement === first
            : document.activeElement === last)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    }
    function resize() {
      if (!mobile.matches) setMobileNav(false);
    }
    document.addEventListener("keydown", trapFocus);
    mobile.addEventListener("change", resize);
    return () => {
      document.removeEventListener("keydown", trapFocus);
      mobile.removeEventListener("change", resize);
      document.body.style.overflow = previousOverflow;
      if (mobile.matches) navigationMenu.current?.focus();
    };
  }, [mobileNav]);

  function setChatUrl(id: string | null) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("chat", id);
    else url.searchParams.delete("chat");
    window.history.replaceState(null, "", url);
  }
  function applyWorkspace(next: Workspace) {
    workspaceRevision.current += 1;
    setChatUrl(next.active_chat_id);
    setWorkspace(next);
  }
  function refreshWorkspace() {
    const revision = ++workspaceRevision.current;
    return api
      .loadWorkspace()
      .then((next) => {
        if (workspaceRevision.current === revision) applyWorkspace(next);
      })
      .catch((reason: Error) => {
        if (workspaceRevision.current === revision) setError(reason.message);
      });
  }
  function applyReflection(work: WorkStatus, revision: number) {
    setWorkspace((current) =>
      current && workspaceRevision.current === revision
        ? {
            ...current,
            work,
            ...(work.memories ? { memories: work.memories } : {}),
            ...(work.tasks ? { tasks: work.tasks } : {}),
            ...(work.usage ? { usage: work.usage } : {}),
          }
        : current,
    );
  }
  async function reflectionAction<T>(action: () => Promise<T>) {
    workspaceRevision.current += 1;
    setReflectionActions((count) => count + 1);
    try {
      return await action();
    } catch (reason) {
      refreshWorkspace();
      throw reason;
    } finally {
      setReflectionActions((count) => count - 1);
    }
  }
  function saveWorkConfig(config: WorkConfig) {
    return reflectionAction(async () => {
      const revision = workspaceRevision.current;
      const work = await api.saveWorkConfig(config);
      if (workspaceRevision.current === revision)
        applyReflection(work, revision);
      else refreshWorkspace();
      return work;
    });
  }
  async function perform(
    key: string,
    action: () => Promise<Workspace>,
    success?: string,
    selectReturnedChat = false,
  ) {
    let revision = ++workspaceRevision.current;
    let completed = false;
    setBusy(key);
    setError("");
    try {
      let next = await action();
      completed = true;
      const selected = selectReturnedChat
        ? next.active_chat_id
        : new URLSearchParams(window.location.search).get("chat");
      if (
        workspaceRevision.current !== revision ||
        (selected && next.active_chat_id !== selected)
      ) {
        if (selectReturnedChat) setChatUrl(selected);
        revision = ++workspaceRevision.current;
        next = await api.loadWorkspace(selected);
      }
      if (workspaceRevision.current === revision) applyWorkspace(next);
      if (success) setToast(success);
      return true;
    } catch (reason) {
      refreshWorkspace();
      setError(reason instanceof Error ? reason.message : "Please try again.");
      return completed;
    } finally {
      setBusy("");
    }
  }
  function navigate(next: Page) {
    if (page === "research" && next !== "research")
      workspaceRevision.current += 1;
    if (next !== "workspace") setReplyId("");
    if (next !== "research") {
      const url = new URL(window.location.href);
      url.searchParams.delete("research_run");
      window.history.replaceState(null, "", url);
    }
    if (next === "workspace" && page !== "workspace") void refreshWorkspace();
    setPage(next);
    setMobileNav(false);
  }
  async function openResearchChat(id: string) {
    if (busy) return;
    const revision = ++workspaceRevision.current;
    // Each read owns its cleanup, even after another read targets the same chat.
    const key = `research-chat:${revision}`;
    setBusy(key);
    setError("");
    try {
      const next = await api.loadWorkspace(id);
      if (
        workspaceRevision.current !== revision ||
        currentPage.current !== "research"
      )
        return;
      if (next.active_chat_id !== id)
        throw new Error("This conversation is unavailable.");
      applyWorkspace(next);
      setReplyId("");
      navigate("workspace");
    } catch (reason) {
      if (
        workspaceRevision.current === revision &&
        currentPage.current === "research"
      )
        setError(
          reason instanceof Error ? reason.message : "Please try again.",
        );
    } finally {
      setBusy((current) => (current === key ? "" : current));
    }
  }
  function researchSelectionChanged() {
    workspaceRevision.current += 1;
    setBusy((current) => (current.startsWith("research-chat:") ? "" : current));
  }
  async function switchChat(action: () => Promise<Workspace>) {
    if (await perform("select-chat", action, undefined, true)) {
      setReplyId("");
      setChat("");
      navigate("workspace");
    }
  }
  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (
      await perform(
        "task",
        () =>
          api.addTask(
            String(data.get("title")),
            String(data.get("details")),
            String(data.get("priority")),
            String(data.get("suggested_assignee")) as NonNullable<
              Task["suggested_assignee"]
            >,
          ),
        "Task saved locally.",
      )
    )
      setPanel(null);
  }
  async function submitChat(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!chat.trim() || busy || !ready) return;
    const submitted = chat;
    if (
      await perform("chat", async () => {
        let id = workspace?.active_chat_id;
        if (!id) {
          const next = await api.createChat();
          applyWorkspace(next);
          id = next.active_chat_id;
        }
        if (!id)
          throw new Error("Could not create a conversation. Please try again.");
        const next = await api.sendMessage(submitted, id, requestedModel);
        const reply = next.messages.at(-1);
        if (reply?.role === "assistant") setReplyId(reply.id);
        return next;
      })
    )
      setChat((draft) => (draft === submitted ? "" : draft));
  }
  async function submitReviewedChat() {
    if (!workspace || !local || !chat.trim() || busy || !ready) return;
    if (researchPageRequested()) {
      navigate("research");
      return;
    }
    const submitted = chat;
    const submittedRevision = chatDraftRevision.current;
    const submissionId = crypto.randomUUID().replaceAll("-", "");
    let runId = "";
    let origin = workspace.active_chat_id;
    let unconfirmed = false;
    rememberPendingResearch(submissionId);
    await perform("chat", async () => {
      try {
        if (!origin) {
          const next = await api.createChat();
          applyWorkspace(next);
          origin = next.active_chat_id;
        }
        if (!origin) throw new Error("Could not create a conversation.");
        unconfirmed = true;
        const { run } = await api.reviewChatMessage({
          submission_id: submissionId,
          text: submitted,
          chat_id: origin,
          model: selectedModel,
        });
        if (
          !/^[a-f0-9]{32}$/.test(run?.id || "") ||
          run.submission_id !== submissionId ||
          run.chat_id !== origin
        )
          throw new Error("The submission response was not confirmed.");
        runId = run.id;
        unconfirmed = false;
      } catch (reason) {
        if (
          !unconfirmed ||
          (reason instanceof Error &&
            "status" in reason &&
            typeof reason.status === "number" &&
            reason.status < 500)
        ) {
          unconfirmed = false;
          resolvePendingResearch(submissionId);
        }
        throw reason;
      }
      return api.loadWorkspace(origin);
    });
    if (runId) {
      setChat((draft) =>
        chatDraftRevision.current === submittedRevision && draft === submitted
          ? ""
          : draft,
      );
      setToast("Request recorded. Follow it in Research.");
    }
    if (
      (runId || unconfirmed) &&
      currentPage.current === "workspace" &&
      new URLSearchParams(window.location.search).get("chat") === origin
    ) {
      const url = new URL(window.location.href);
      if (runId) url.searchParams.set("research_run", runId);
      window.history.replaceState(null, "", url);
      setPage("research");
    }
  }
  async function saveLimits(limits: Limits) {
    if (await perform("limits", () => api.saveLimits(limits), "Limits saved."))
      setPanel(null);
  }
  async function saveFeedback(
    chatId: string,
    messageId: string,
    rating: MessageFeedback["rating"] | null,
    comment: string,
  ) {
    const revision = workspaceRevision.current;
    setFeedbackSaving(true);
    try {
      const result = await api.saveMessageFeedback(
        chatId,
        messageId,
        rating,
        comment,
      );
      if (revision !== workspaceRevision.current) {
        refreshWorkspace();
        return false;
      }
      workspaceRevision.current += 1;
      setWorkspace((current) =>
        current?.active_chat_id === chatId
          ? {
              ...current,
              work: result.work ?? current.work,
              memories: result.memories ?? current.memories,
              tasks: result.work?.tasks ?? current.tasks,
              messages: current.messages.map((message) =>
                message.id === result.message_id
                  ? { ...message, feedback: result.feedback }
                  : message,
              ),
            }
          : current,
      );
      return true;
    } catch (reason) {
      refreshWorkspace();
      throw reason;
    } finally {
      setFeedbackSaving(false);
    }
  }

  if (!workspace)
    return (
      <div className="loading-screen">
        <h1>Maestro</h1>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              className="button primary"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </>
        ) : (
          <p>
            <LoaderCircle size={16} className="spin" /> Opening workspace…
          </p>
        )}
      </div>
    );
  const openTasks = workspace.tasks.filter((task) => !task.done);
  const activeChat = workspace.chats.find(
    (thread) => thread.id === workspace.active_chat_id,
  );
  const local = workspace.provider.config.protocol === "ollama";
  const requestedModel = local ? model : "";
  const defaultModel =
    local && workspace.provider.config.chat_routing === "orchestrator"
      ? workspace.provider.config.orchestrator_model ||
        workspace.provider.config.model
      : workspace.provider.config.model;
  const selectedModel = requestedModel || defaultModel;
  const unavailableModel =
    local &&
    !!selectedModel &&
    !workspace.provider.models.includes(selectedModel);
  const ready =
    (workspace.provider.credentials_required === false ||
      workspace.provider.credentials_present) &&
    !unavailableModel &&
    !!selectedModel &&
    workspace.provider.config.pricing_verified;

  return (
    <div className="app-shell">
      <aside
        ref={navigationDrawer}
        id="navigation-drawer"
        className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}
        role={mobileNav ? "dialog" : undefined}
        aria-modal={mobileNav || undefined}
        aria-label={mobileNav ? "Navigation" : undefined}
      >
        <div className="brand">
          <strong>maestro.</strong>
          <button
            className="icon-button mobile-close"
            onClick={() => setMobileNav(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => navigate(item.id)}
              aria-current={page === item.id ? "page" : undefined}
            >
              <item.icon size={18} />
              <span>{item.name}</span>
              {item.id === "tasks" && <small>{openTasks.length}</small>}
            </button>
          ))}
        </nav>
        <section className="chat-sidebar" aria-label="Recent chats">
          <button
            className="button secondary new-chat"
            disabled={!!busy}
            onClick={() => void switchChat(api.createChat)}
          >
            <Plus size={16} /> New chat
          </button>
          <div className="chat-list">
            {workspace.chats.map((thread) => (
              <button
                key={thread.id}
                className={`chat-link ${thread.id === workspace.active_chat_id ? "active" : ""}`}
                aria-label={`Open chat: ${thread.title}`}
                aria-pressed={thread.id === workspace.active_chat_id}
                title={thread.title}
                disabled={!!busy}
                onClick={() =>
                  void switchChat(() => api.loadWorkspace(thread.id))
                }
              >
                {thread.title}
              </button>
            ))}
          </div>
        </section>
        <p className="sidebar-note">
          Tasks, conversations and settings are stored on this computer.
        </p>
      </aside>
      {mobileNav && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          tabIndex={-1}
          onClick={() => setMobileNav(false)}
        />
      )}
      <div className="main-shell" inert={mobileNav}>
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            ref={navigationMenu}
            aria-label="Open navigation"
            aria-expanded={mobileNav}
            aria-controls="navigation-drawer"
            onClick={() => setMobileNav(true)}
          >
            <Menu size={19} />
          </button>
          <span className="page-label">
            {navigation.find((item) => item.id === page)?.name}
          </span>
          <button
            className="usage-strip"
            onClick={() => setPanel("usage")}
            aria-label="View usage and manage budgets"
          >
            <Coins size={15} />
            <strong>{money(workspace.usage.today_usd)}</strong>
            <small>today · est.</small>
            <span className="usage-tokens">
              {tokens(
                workspace.usage.input_tokens + workspace.usage.output_tokens,
              )}{" "}
              tokens
            </span>
            <SlidersHorizontal size={15} />
          </button>
        </header>
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            {!!workspace.usage.local_requests?.length && (
              <button
                className="button secondary"
                onClick={() => setPanel("usage")}
              >
                Open local recovery
              </button>
            )}
            <button
              className="icon-button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {page === "workspace" && (
          <main className="conversation-pane">
            <div className="page-heading">
              <div>
                <h1>{activeChat?.title ?? "Chat"}</h1>
                <p>
                  {selectedModel ||
                    "Connect a model in Settings to start a conversation."}
                </p>
              </div>
              {activeChat && (
                <div className="chat-actions">
                  <button
                    className="icon-button"
                    aria-label="Rename chat"
                    disabled={!!busy}
                    onClick={() => setPanel("rename-chat")}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Delete chat"
                    disabled={!!busy}
                    onClick={() => setPanel("delete-chat")}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              )}
            </div>
            {!ready && (
              <button
                className="button primary connection-prompt"
                onClick={() => navigate("settings")}
              >
                Set up model connection
              </button>
            )}
            {workspace.messages.length === 0 ? (
              <div className="empty-conversation">
                <MessageCircle size={30} />
                <h2>Start a conversation</h2>
                <p>
                  Messages go to your configured model. Tasks are managed
                  separately.
                </p>
              </div>
            ) : (
              <div className="chat-history" aria-live="polite">
                {workspace.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`chat-message ${message.role}`}
                  >
                    <span className="message-author">
                      {message.role === "assistant"
                        ? `${message.kind === "orchestrator" ? "Orchestrator" : "Maestro"} · ${message.model ?? workspace.provider.config.model}`
                        : "You"}
                    </span>
                    {message.role === "assistant" ? (
                      <Reply
                        text={message.text}
                        animate={message.id === replyId}
                      />
                    ) : (
                      <p>{message.text}</p>
                    )}
                    {message.cost !== undefined && (
                      <small className="message-usage">
                        {message.usage_status === "pending" ? (
                          "Token usage pending"
                        ) : message.usage_status === "unknown" ? (
                          "Token usage unknown"
                        ) : message.input_tokens == null ||
                          message.output_tokens == null ? (
                          "Token usage unavailable"
                        ) : (
                          <>
                            {message.input_tokens} input ·{" "}
                            {message.output_tokens} output tokens
                          </>
                        )}
                        {" · "}
                        {money(message.cost)} estimated
                      </small>
                    )}
                    {!!message.memory_ids?.length && (
                      <small className="message-usage">
                        Used {message.memory_ids.length} saved{" "}
                        {message.memory_ids.length === 1
                          ? "memory"
                          : "memories"}
                      </small>
                    )}
                    {message.web_search && (
                      <div className="message-sources">
                        <p>Search query: {message.web_search.query}</p>
                        <ol>
                          {message.web_search.sources.map((source, index) => {
                            const url = sourceURL(source.url);
                            return (
                              <li key={index}>
                                {url ? (
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {source.title || source.url}
                                  </a>
                                ) : (
                                  source.title
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}
                    {message.role === "assistant" &&
                      !message.demo &&
                      workspace.active_chat_id && (
                        <AnswerFeedback
                          key={`${workspace.active_chat_id}:${message.id}`}
                          feedback={message.feedback}
                          disabled={!!busy || feedbackSaving}
                          onSave={(rating, comment) =>
                            saveFeedback(
                              workspace.active_chat_id!,
                              message.id,
                              rating,
                              comment,
                            )
                          }
                        />
                      )}
                  </div>
                ))}
                <div ref={chatEnd} />
              </div>
            )}
            <div className="composer-area">
              <form className="composer" onSubmit={submitChat}>
                <textarea
                  aria-label="Message Maestro"
                  placeholder="Write a message…"
                  maxLength={32000}
                  rows={3}
                  value={chat}
                  onChange={(event) => {
                    chatDraftRevision.current += 1;
                    setChat(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    )
                      void submitChat(event);
                  }}
                />
                <div className="composer-bottom">
                  {local ? (
                    <div className="model-control">
                      <button
                        className="model-trigger"
                        type="button"
                        popoverTarget="chat-model-picker"
                        disabled={!!busy}
                        aria-label={`Choose model: ${selectedModel || "none"}`}
                      >
                        {selectedModel || "Choose a model"}
                        <ChevronDown size={14} />
                      </button>
                      <div
                        id="chat-model-picker"
                        className="model-picker"
                        popover="auto"
                        ref={modelPicker}
                      >
                        <p>Chat model</p>
                        {[
                          ...new Set([
                            defaultModel,
                            ...workspace.provider.models,
                          ]),
                        ]
                          .filter(Boolean)
                          .map((choice) => (
                            <button
                              key={choice}
                              type="button"
                              disabled={
                                !!busy ||
                                !workspace.provider.models.includes(choice)
                              }
                              aria-pressed={selectedModel === choice}
                              onClick={() => {
                                setModel(choice === defaultModel ? "" : choice);
                                modelPicker.current?.hidePopover();
                              }}
                            >
                              <span>
                                {choice}
                                {choice === defaultModel && (
                                  <small>Default</small>
                                )}
                              </span>
                              {selectedModel === choice && <Check size={16} />}
                            </button>
                          ))}
                      </div>
                    </div>
                  ) : (
                    <small>{selectedModel || "No model selected"}</small>
                  )}
                  <div className="composer-send-actions">
                    {local && (
                      <button
                        className="button secondary reviewed-send"
                        type="button"
                        disabled={!chat.trim() || !!busy || !ready}
                        onClick={() => void submitReviewedChat()}
                      >
                        Review request
                      </button>
                    )}
                    <button
                      className="send-button"
                      type="submit"
                      aria-label="Send message"
                      disabled={!chat.trim() || !!busy || !ready}
                    >
                      {busy === "chat" ? (
                        <LoaderCircle size={18} className="spin" />
                      ) : (
                        <ArrowRight size={19} />
                      )}
                    </button>
                  </div>
                </div>
              </form>
              {unavailableModel && (
                <p className="composer-note" role="status">
                  The chosen model is no longer installed. Please choose another
                  model before sending.
                </p>
              )}
              <p className="composer-note">
                Chat is saved locally and sent to your configured model provider
                when you send a message.
              </p>
              {local && (
                <p className="composer-note">
                  Review request uses the saved-evidence workflow when needed.
                  Initial assessment uses no personal memory. Follow progress in
                  Research; your search settings apply.
                </p>
              )}
              {workspace.provider.config.protocol === "ollama" &&
                workspace.web_search.config.enabled && (
                  <p className="composer-note">
                    Automatic web search · one search maximum per message ·{" "}
                    {workspace.web_search.searches_today} /{" "}
                    {workspace.web_search.config.daily_limit} today. Queries go
                    to Ollama.com.
                  </p>
                )}
            </div>
          </main>
        )}

        {page === "tasks" && (
          <main className="page-content">
            <div className="page-heading">
              <div>
                <h1>Tasks</h1>
                <p>
                  {openTasks.length} open ·{" "}
                  {workspace.tasks.length - openTasks.length} completed
                </p>
              </div>
              <button
                className="button primary"
                onClick={() => setPanel("task")}
              >
                <Plus size={16} /> New task
              </button>
            </div>
            <p className="page-note">
              Create and track tasks here. Maestro can suggest tasks during
              background reflection; tasks do not run automatically.
            </p>
            <div className="card task-board">
              {workspace.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  busy={!!busy}
                  onAssign={(assignee) =>
                    void perform("assign-task", () =>
                      api.assignTask(task.id, assignee),
                    )
                  }
                  onToggle={() =>
                    void perform("toggle", () =>
                      api.toggleTask(task.id, !task.done),
                    )
                  }
                  onDelete={() =>
                    void perform(
                      "delete",
                      () => api.deleteTask(task.id),
                      "Task removed.",
                    )
                  }
                />
              ))}
              {workspace.tasks.length === 0 && (
                <div className="empty-state">
                  <CheckSquare size={30} />
                  <h2>No tasks yet</h2>
                  <p>Add a task to keep track of your work.</p>
                </div>
              )}
            </div>
          </main>
        )}

        {page === "evidence" && (
          <Evidence
            archive={archive}
            onOpenSettings={() => navigate("settings")}
          />
        )}
        {page === "research" && (
          <Research
            chatId={workspace.active_chat_id}
            chatBusy={busy}
            onOpenChat={openResearchChat}
            onSelectionChange={researchSelectionChanged}
          />
        )}
        {reflectionVisible && (
          <main className="page-content" hidden={page !== "settings"}>
            <div className="page-heading">
              <div>
                <h1>Settings</h1>
                <p>Configure your model, optional search and usage limits.</p>
              </div>
              <button
                className="button secondary"
                onClick={() => navigate("memory")}
              >
                <Network size={16} />
                Open memory
              </button>
            </div>
            <div className="settings-layout">
              <div className="card settings-card">
                <h2>Spending limits</h2>
                <LimitsForm
                  limits={workspace.limits}
                  onSave={(limits) => void saveLimits(limits)}
                  busy={!!busy}
                />
                <button
                  className="button secondary"
                  onClick={() => setPanel("usage")}
                >
                  Open usage
                </button>
              </div>
              <div className="settings-side">
                <ArchiveSettings data={archive} editable />
                {workspace.work && (
                  <WorkSetup
                    initialStatus={workspace.work}
                    provider={workspace.provider}
                    onSave={saveWorkConfig}
                  />
                )}
                <ProviderSetup
                  initialStatus={workspace.provider}
                  onChange={refreshWorkspace}
                />
                <OllamaSearchSetup
                  initialStatus={workspace.web_search}
                  provider={workspace.provider}
                  onChange={refreshWorkspace}
                />
              </div>
            </div>
          </main>
        )}
        {reflectionVisible && (
          <main className="page-content" hidden={page !== "memory"}>
            <div className="page-heading">
              <div>
                <h1>Memory</h1>
                <p>
                  Explore private memories, their sources and reflection
                  history.
                </p>
              </div>
              <button
                className="button secondary"
                onClick={() => navigate("settings")}
              >
                <Settings2 size={16} />
                Memory settings
              </button>
            </div>
            <div className="settings-side">
              <MemorySetup
                memories={workspace.memories ?? []}
                candidates={workspace.work?.candidates ?? []}
                automatic={workspace.work?.config.auto_curate ?? false}
                chats={workspace.chats}
                chatId={workspace.active_chat_id}
                onChange={refreshWorkspace}
                onAction={reflectionAction}
              />
              {workspace.work && (
                <ReflectionJournal
                  status={workspace.work}
                  chats={workspace.chats}
                />
              )}
            </div>
          </main>
        )}
      </div>

      {panel === "task" && (
        <Modal title="New task" onClose={() => setPanel(null)}>
          <form
            className="entry-form"
            onSubmit={(event) => void createTask(event)}
          >
            <label>
              What would you like to do?
              <input autoFocus required maxLength={200} name="title" />
            </label>
            <label>
              Context & completion criteria
              <textarea rows={4} maxLength={16000} name="details" />
            </label>
            <label>
              Priority
              <select name="priority" defaultValue="normal">
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>
              Suggested assignee
              <select name="suggested_assignee" defaultValue="user">
                <option value="user">You</option>
                <option value="maestro">Maestro</option>
              </select>
            </label>
            <p className="form-note">
              <ShieldCheck size={15} /> Saving a task makes no model calls.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setPanel(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button primary"
                disabled={!!busy}
              >
                <Plus size={16} /> Save task
              </button>
            </div>
          </form>
        </Modal>
      )}
      {panel === "usage" && (
        <Modal title="Usage & limits" onClose={() => setPanel(null)}>
          <UsageDetails workspace={workspace} />
          {!!workspace.usage.local_requests?.length && error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}
          {(workspace.usage.local_requests ?? []).map((entry) => (
            <LocalRequestRecovery
              key={JSON.stringify([
                entry.id,
                entry.at,
                entry.model,
                entry.base_url,
              ])}
              entry={entry}
              busy={!!busy}
              onRecover={(id, originalURL) =>
                void perform(
                  "recover-local",
                  () => api.recoverLocalRequest(id, originalURL),
                  "Local request released.",
                )
              }
            />
          ))}
          <LimitsForm
            limits={workspace.limits}
            onSave={(limits) => void saveLimits(limits)}
            busy={!!busy}
          />
          {workspace.usage.uncertain.map((entry) => (
            <form
              className="entry-form charge-form"
              key={entry.id}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void perform("reconcile", () =>
                  api.reconcileProviderCharge(
                    entry.id,
                    Number(data.get("cost")),
                  ),
                );
              }}
            >
              <p>
                Unknown charge from {new Date(entry.at).toLocaleString()}:{" "}
                {money(entry.reserved_usd)} reserved. Confirm actual billed USD
                from your provider before retrying.
              </p>
              <label>
                Verified billed USD
                <input
                  name="cost"
                  type="number"
                  required
                  min="0"
                  max="100000"
                  step="any"
                />
              </label>
              <button className="button secondary" disabled={!!busy}>
                Reconcile charge
              </button>
            </form>
          ))}
        </Modal>
      )}
      {panel === "rename-chat" && activeChat && (
        <Modal title="Rename chat" onClose={() => setPanel(null)}>
          <form
            className="entry-form"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              if (
                await perform(
                  "rename-chat",
                  () =>
                    api.renameChat(activeChat.id, String(data.get("title"))),
                  undefined,
                  true,
                )
              )
                setPanel(null);
            }}
          >
            <label>
              Chat title
              <input
                autoFocus
                required
                maxLength={120}
                name="title"
                defaultValue={activeChat.title}
                pattern=".*\S.*"
              />
            </label>
            <div className="form-actions">
              <button className="button primary" disabled={!!busy}>
                Save title
              </button>
            </div>
          </form>
        </Modal>
      )}
      {panel === "delete-chat" && activeChat && (
        <Modal title="Delete chat" onClose={() => setPanel(null)}>
          <p className="delete-chat-note">
            Delete “{activeChat.title}” and its messages? Usage totals are
            retained.
          </p>
          <div className="form-actions">
            <button className="button secondary" onClick={() => setPanel(null)}>
              Cancel
            </button>
            <button
              className="button primary"
              disabled={!!busy}
              onClick={async () => {
                if (
                  await perform(
                    "delete-chat",
                    () => api.deleteChat(activeChat.id),
                    undefined,
                    true,
                  )
                ) {
                  setPanel(null);
                  setChat("");
                }
              }}
            >
              Delete chat
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}
