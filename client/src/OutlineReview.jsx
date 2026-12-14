import { useState } from "react";

const RATING_LABEL = { strong: "Strong", developing: "Needs work", missing: "Missing" };

/**
 * "What Do You Think?" button and the feedback it brings back (Jira EC-4).
 * Shown under the Outline section; reviews `outline` against the essay `topic`.
 */
export default function OutlineReview({ topic = "", guidance = "", outline = "" }) {
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const empty = !outline.trim();

  async function review() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/outline-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), guidance, outline }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.criteria)) {
        throw new Error(data.error || "Couldn't get feedback. Please try again.");
      }
      setFeedback(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="outline-review">
      <div className="outline-review-actions">
        <button type="button" className="primary" onClick={review} disabled={loading || empty}>
          {loading ? "Reading your outline…" : "What Do You Think?"}
        </button>
        {empty && <span className="hint">Write an outline first to get feedback.</span>}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <section className="outline-feedback" aria-label="Outline feedback">
          <div className="outline-feedback-head">
            <span>Feedback on your outline</span>
            <button type="button" className="link" onClick={() => setFeedback(null)}>
              Hide
            </button>
          </div>
          {feedback.summary && <p className="outline-feedback-summary">{feedback.summary}</p>}
          <ul>
            {feedback.criteria.map((c) => (
              <li key={c.id} className={`outline-criterion is-${c.rating}`}>
                <div className="outline-criterion-head">
                  <span className="outline-criterion-label">{c.label}</span>
                  <span className={`rating rating--${c.rating}`}>{RATING_LABEL[c.rating] ?? c.rating}</span>
                </div>
                <p>{c.feedback}</p>
                {c.suggestion && (
                  <p className="outline-criterion-next">
                    <strong>Next step:</strong> {c.suggestion}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
