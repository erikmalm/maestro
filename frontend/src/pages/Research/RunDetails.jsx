import { sourceDate } from "../Evidence/useEvidence";
import Assessment from "./Assessment";
import EvidenceReview from "./EvidenceReview";
import Draft, { draftSourcesAvailable } from "./Draft";
import FinalReview, { reviewOutcomeLabel } from "./FinalReview";

const number = (value) =>
  typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : "Unknown";
const date = (value) => sourceDate(value) || "Unknown";
export const stateLabel = (state) =>
  ({
    queued: "Queued",
    running: "Running",
    draft: "Draft — not finally reviewed",
    accepted: "Reviewed answer",
    answered: "Direct reply recorded",
    partial: "Partial — no reviewed answer",
    clarification: "Clarification needed — no reviewed answer",
    cancelled: "Cancelled",
    interrupted: "Interrupted",
    failed: "Failed",
  })[state] || "Unknown";
const lookupLabels = {
  ready: "Saved-evidence lookup completed.",
  limited: "Saved-evidence lookup was incomplete.",
  disabled: "Source saving is disabled. Saved evidence was not inspected.",
  unconfigured: "No source archive is configured.",
  unavailable:
    "Saved evidence was unavailable. This is not an exhaustive no-match.",
};

export default function RunDetails({
  run,
  busy,
  onCancel,
  onDelete,
  onOpenChat,
  chatBusy,
}) {
  const openingChat = chatBusy?.startsWith("research-chat:");
  const structured = [
    "requirements",
    "evidence_review",
    "research_draft",
    "research_answer",
  ].includes(run.workflow);
  const direct = run.chat_route?.decision === "direct";
  const requirements = structured && !direct;
  const accepted =
    run.state === "accepted" &&
    run.final_review?.basis === "semantic" &&
    run.final_review.outcome === "accepted" &&
    draftSourcesAvailable(run.draft, run.evidence_review);
  const result = run.result;
  const candidates = result?.candidates || [];
  return (
    <section
      className="card research-detail"
      aria-label="Selected research run"
    >
      <div className="research-detail-heading">
        <div>
          <h2>
            {run.chat_route ? "Recorded request run" : "Recorded research run"}
          </h2>
          <p role="status">
            {run.state === "accepted" && !accepted
              ? "Review unavailable"
              : run.state === "partial" &&
                  run.final_review?.basis === "semantic"
                ? `${reviewOutcomeLabel(run.final_review.outcome)} — not accepted`
                : stateLabel(run.state)}
          </p>
        </div>
        <div className="research-actions">
          {["queued", "running"].includes(run.state) && (
            <button
              className="button secondary"
              disabled={Boolean(busy)}
              onClick={onCancel}
            >
              {busy === "cancel" ? "Cancelling…" : "Cancel run"}
            </button>
          )}
          <button
            className="button subtle"
            disabled={Boolean(busy)}
            onClick={onDelete}
          >
            {busy === "delete" ? "Deleting…" : "Delete run"}
          </button>
        </div>
      </div>
      <dl className="research-metadata">
        <div>
          <dt>Request</dt>
          <dd className="research-request">{run.request}</dd>
        </div>
        {!structured && (
          <div>
            <dt>Saved-evidence keywords</dt>
            <dd>{run.query || "No keywords — bounded saved inventory"}</dd>
          </div>
        )}
        <div>
          <dt>Run ID</dt>
          <dd>
            <code>{run.id}</code>
          </dd>
        </div>
        <div>
          <dt>Updated</dt>
          <dd>{date(run.updated_at)}</dd>
        </div>
      </dl>
      {run.chat_route && (
        <p className="form-note">
          <span>
            Selected path:{" "}
            {{
              direct: "direct reply",
              research: "Research",
              clarify: "clarification",
            }[run.chat_route.decision] || "assessing request"}
            .
            {run.chat_id && (
              <>
                {" "}
                <a
                  href={`/?chat=${encodeURIComponent(run.chat_id)}`}
                  aria-disabled={Boolean(busy || chatBusy) || undefined}
                  aria-busy={openingChat || undefined}
                  title={
                    busy || chatBusy
                      ? "Wait for the current action to finish."
                      : undefined
                  }
                  onClick={(event) => {
                    if (
                      onOpenChat &&
                      !event.defaultPrevented &&
                      event.button === 0 &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey
                    ) {
                      event.preventDefault();
                      if (!busy && !chatBusy) onOpenChat(run.chat_id);
                    }
                  }}
                >
                  {openingChat
                    ? "Opening conversation…"
                    : "Open originating conversation"}
                </a>
                .
              </>
            )}
            {direct &&
              run.state === "answered" &&
              " The direct reply is saved there; it has no final evidence review."}
          </span>
        </p>
      )}
      {requirements && (
        <Assessment
          assessment={run.assessment}
          hasFinalReview={Boolean(run.final_review)}
        />
      )}
      {run.draft && (
        <Draft
          draft={run.draft}
          assessment={run.assessment}
          review={run.evidence_review}
          accepted={accepted}
          reviewed={run.final_review?.basis === "semantic"}
        />
      )}
      {run.final_review && (
        <FinalReview review={run.final_review} assessment={run.assessment} />
      )}
      {run.evidence_review && (
        <EvidenceReview
          review={run.evidence_review}
          assessment={run.assessment}
          hasDraft={Boolean(run.draft)}
          hasFinalReview={Boolean(run.final_review)}
        />
      )}
      <section
        aria-label="Captured sharing permissions"
        className="research-section"
      >
        <h3>Captured sharing permissions</h3>
        <dl className="research-metadata research-permissions">
          <div>
            <dt>Sources</dt>
            <dd>
              {direct
                ? "Local direct reply"
                : run.permissions.source_mode === "saved_only"
                  ? "Saved evidence only"
                  : run.permissions.source_mode === "research"
                    ? "Saved evidence, with up to one web search for a gap"
                    : "Unknown"}
            </dd>
          </div>
          <div>
            <dt>Hosted search permission</dt>
            <dd>
              {!direct && run.permissions.hosted_allowed
                ? "Permitted"
                : "Not permitted"}
            </dd>
          </div>
          <div>
            <dt>Personal memory recall</dt>
            <dd>
              {(
                direct
                  ? run.chat_route.direct_memory_allowed
                  : run.permissions.memory_recall
              )
                ? "Permitted for the local reply"
                : "Not permitted"}
            </dd>
          </div>
          <div>
            <dt>Conversation restrictions</dt>
            <dd>
              {run.permissions.memory_derived
                ? "Memory-derived conversation restrictions retained"
                : run.chat_id
                  ? "Originating conversation retained"
                  : "No conversation attached"}
            </dd>
          </div>
        </dl>
      </section>
      <section aria-label="Recorded activity" className="research-section">
        <h3>Recorded activity</h3>
        {run.events?.length ? (
          <ol className="research-events">
            {run.events.map((event) => (
              <li key={event.sequence}>
                <p>{event.summary}</p>
                <time dateTime={event.at}>{date(event.at)}</time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="form-note">No recorded activity is available yet.</p>
        )}
      </section>
      {!structured && (
        <section
          aria-label="Saved-version receipt"
          className="research-section"
        >
          <h3>Saved-version receipt</h3>
          {result ? (
            <>
              <p>
                {lookupLabels[result.lookup_state] ||
                  "Lookup outcome is unavailable."}
              </p>
              {result.summary && <p className="form-note">{result.summary}</p>}
              <p>
                {number(candidates.length)} available saved-version references.
              </p>
              {result.references_unavailable > 0 && (
                <p className="form-note">
                  {number(result.references_unavailable)} previously recorded{" "}
                  {result.references_unavailable === 1
                    ? "reference is"
                    : "references are"}{" "}
                  no longer available.
                </p>
              )}
              {(result.search_limited || result.skipped_count > 0) && (
                <p className="form-note">
                  Results may be incomplete. {number(result.skipped_count)}{" "}
                  records were skipped.
                </p>
              )}
              {candidates.map((candidate) => (
                <details
                  className="research-candidate"
                  key={candidate.capture_id}
                >
                  <summary>
                    Saved version <code>{candidate.capture_id}</code>
                  </summary>
                  <dl className="research-metadata">
                    <div>
                      <dt>Retrieved</dt>
                      <dd>{date(candidate.retrieved_at)}</dd>
                    </div>
                    <div>
                      <dt>Reuse-window flag at lookup</dt>
                      <dd>
                        {candidate.stale
                          ? "Outside reuse window"
                          : "Within reuse window"}
                      </dd>
                    </div>
                    <div>
                      <dt>Content hash</dt>
                      <dd>
                        <code>{candidate.content_hash}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Manifest hash</dt>
                      <dd>
                        <code>{candidate.manifest_hash}</code>
                      </dd>
                    </div>
                  </dl>
                </details>
              ))}
              <p className="form-note">
                These are saved-version candidates, not accepted evidence.
                Retrieval time and the reuse-window flag do not establish that
                facts are current.
              </p>
            </>
          ) : (
            <p className="form-note">No lookup receipt has been recorded.</p>
          )}
        </section>
      )}
      {run.budget && (
        <section aria-label="Shared allowance" className="research-section">
          <h3>Shared allowance</h3>
          <div
            className="research-table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Allowance table"
          >
            <table className="research-budget">
              <caption>Recorded shared allowance</caption>
              <thead>
                <tr>
                  <th scope="col">Resource</th>
                  {["Total", "Consumed", "Reserved", "Remaining"].map(
                    (label) => (
                      <th scope="col" key={label}>
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {[
                  ["model_calls", "Model calls"],
                  ["tokens", "Tokens"],
                  ["seconds", "Time (seconds)"],
                  ["estimated_model_usd", "Estimated model USD"],
                  ["hosted_searches", "Hosted searches"],
                ].map(([key, label]) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    {["total", "consumed", "reserved", "remaining"].map(
                      (field) => (
                        <td key={field}>{number(run.budget[field]?.[key])}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="form-note">
            Deadline: {date(run.budget.deadline)}. Daily hosted allowance
            remaining at submission:{" "}
            {number(run.budget.daily_search?.remaining)}. Model spend excludes
            hardware and electricity.
          </p>
        </section>
      )}
    </section>
  );
}
