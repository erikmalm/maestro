import useResearchRuns from "./useResearchRuns";
import RunDetails, { stateLabel } from "./RunDetails";
import "./styles.css";

export {
  researchPageRequested,
  rememberPendingResearch,
  resolvePendingResearch,
} from "./useResearchRuns";

export default function Research({
  chatId,
  chatBusy,
  onOpenChat,
  onSelectionChange,
}) {
  const data = useResearchRuns(chatId, onSelectionChange);
  return (
    <main className="page-content research-page">
      <div className="page-heading">
        <div>
          <h1>Research</h1>
          <p>
            Review an answer against saved evidence, with optional web search.
          </p>
        </div>
        <span className="badge neutral">Preview</span>
      </div>
      <p className="page-note">
        Research reviews a bounded selection of saved evidence, drafts a cited
        answer and checks it against your request. Initial assessment and
        Research stages use no personal memory. Direct local chat replies may
        use enabled memory settings. Each run records its sharing permissions,
        limits and findings.
      </p>
      <form
        className="card entry-form research-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (data.request.trim() && !data.formLocked)
            void data.submit(data.request.trim());
        }}
      >
        <h2>
          {data.sourceMode === "research"
            ? "Review research answer"
            : "Review saved-evidence answer"}
        </h2>
        <label>
          Research request
          <textarea
            required
            maxLength={32000}
            rows={4}
            value={data.request}
            disabled={data.formLocked}
            onChange={(event) => data.updateRequest(event.target.value)}
          />
        </label>
        <label className="research-search-choice">
          <input
            type="checkbox"
            checked={data.sourceMode === "research"}
            disabled={data.formLocked}
            onChange={(event) =>
              data.updateSourceMode(
                event.target.checked ? "research" : "saved_only",
              )
            }
            aria-describedby="research-search-note"
          />
          Allow one web search for missing evidence
        </label>
        <p id="research-search-note" className="form-note">
          When enabled, Maestro may send a query based on this request to
          Ollama.com if saved evidence is insufficient. Existing search
          settings, daily limits and conversation restrictions still apply.
          Eligible results are saved before writing; search results are
          excerpts, with no independent verification of the original page.
        </p>
        <p className="form-note">
          The current conversation's sharing restrictions are retained. Material
          ambiguity stops the run for clarification. Missing evidence and
          calculation limitations prevent full acceptance. Review does not
          independently verify the publisher's facts. A clear review finding may
          trigger one correction within the same allowance; ambiguous findings
          or unchanged results stop the run.
        </p>
        <div className="research-actions">
          <button
            className="button primary"
            disabled={!data.request.trim() || data.formLocked}
            aria-busy={data.busy === "submit" || data.working}
          >
            {data.sourceMode === "research"
              ? "Review research answer"
              : "Review saved-evidence answer"}
          </button>
        </div>
        {data.working && (
          <p className="form-note" role="status">
            Research is running. The request field will unlock when it finishes.
          </p>
        )}
        {data.pendingId && !data.busy && (
          <div className="research-pending" role="status">
            <p>
              An earlier submission may already have been recorded. Recent runs
              are checked automatically.
            </p>
            <div className="research-actions">
              {data.canRetry && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={data.retry}
                >
                  Retry same submission
                </button>
              )}
              <button
                type="button"
                className="button subtle"
                onClick={data.newSubmission}
              >
                Start a new submission
              </button>
            </div>
          </div>
        )}
      </form>
      {(data.readError || data.actionError) && (
        <p className="error-banner" role="alert">
          {data.actionError || data.readError}
        </p>
      )}
      {data.notice && (
        <p role="status" className="research-notice">
          {data.notice}
        </p>
      )}
      <div className="research-columns">
        <section
          className="card research-history"
          aria-label="Recent research runs"
        >
          <h2>Recent runs</h2>
          {data.loading && <p role="status">Loading research runs…</p>}
          {!data.loading && !data.runs.length && (
            <p className="form-note">No recorded runs are available.</p>
          )}
          <ul>
            {data.runs.map((run) => (
              <li key={run.id}>
                <button
                  disabled={Boolean(data.busy)}
                  aria-pressed={run.id === data.selectedId}
                  onClick={() => data.select(run)}
                >
                  <span>
                    {run.request.length > 100
                      ? run.request.slice(0, 100) + "…"
                      : run.request}
                  </span>
                  <small>{stateLabel(run.state)}</small>
                </button>
              </li>
            ))}
          </ul>
          {data.skipped > 0 && (
            <p className="form-note">
              {data.skipped} unavailable records were omitted.
            </p>
          )}
        </section>
        <div>
          {data.detailLoading && !data.selected && (
            <p role="status">Loading recorded activity…</p>
          )}
          {data.selected && (
            <RunDetails
              run={data.selected}
              busy={data.busy}
              onCancel={data.cancel}
              onDelete={data.remove}
              onOpenChat={onOpenChat}
              chatBusy={chatBusy}
            />
          )}
          {!data.detailLoading && !data.selected && (
            <p className="page-note">
              Select a recorded run to inspect its activity.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
