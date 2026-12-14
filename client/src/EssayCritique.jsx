import { useState } from "react";

export const CITATION_STYLES = ["MLA", "APA", "Chicago"];

/**
 * State for "Critique My Essay" (Jira EC-5). The button goes under the essay
 * editor and the panel beside the essay, so App owns the hook and passes it to both.
 */
export function useEssayCritique({ topic = "", guidance = "", outline = "", essay = "" }) {
  const [critique, setCritique] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [citationStyle, setCitationStyle] = useState("MLA");

  async function run() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/essay-critique", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), guidance, outline, essay, citationStyle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.criteria)) {
        throw new Error(data.error || "Couldn't get a critique. Please try again.");
      }
      setCritique(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return {
    critique,
    loading,
    error,
    citationStyle,
    setCitationStyle,
    empty: !essay.trim(),
    run,
    hide: () => setCritique(null),
  };
}

/** The button and citation style picker, shown under the essay. */
export function CritiqueButton({ state }) {
  return (
    <div className="essay-critique-actions">
      <button type="button" className="primary" onClick={state.run} disabled={state.loading || state.empty}>
        {state.loading ? "Reading your essay…" : "Critique My Essay"}
      </button>
      <label className="citation-style">
        Citation style{" "}
        <select value={state.citationStyle} onChange={(e) => state.setCitationStyle(e.target.value)}>
          {CITATION_STYLES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {state.empty && <span className="hint">Write your essay first to get a critique.</span>}
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
}

function band(score) {
  if (score >= 8) return "strong";
  if (score >= 5) return "developing";
  return "missing";
}

/** The rubric feedback, shown to the right of the essay. Renders nothing until there is a critique. */
export function CritiquePanel({ state }) {
  const { critique } = state;
  if (!critique) {
    return state.loading ? <p className="hint essay-critique-wait">Reading your essay against the rubric…</p> : null;
  }
  return (
    <section className="essay-critique" aria-label="Essay critique">
      <div className="essay-critique-head">
        <span>Essay critique</span>
        <button type="button" className="link" onClick={state.hide}>
          Hide
        </button>
      </div>
      <div className="essay-critique-score">
        <span className={`essay-score is-${band(critique.score / 10)}`} data-testid="essay-score">
          {critique.score}
        </span>
        <span className="hint">out of 100, weighted by the rubric · {critique.citationStyle} citations</span>
      </div>
      {critique.summary && <p className="essay-critique-summary">{critique.summary}</p>}
      <ul>
        {critique.criteria.map((c) => (
          <li key={c.id} className={`essay-criterion is-${c.applicable ? band(c.score) : "na"}`}>
            <div className="essay-criterion-head">
              <span className="essay-criterion-label">
                {c.label} <span className="essay-criterion-weight">({c.weight}%)</span>
              </span>
              <span className={`rating rating--${c.applicable ? band(c.score) : "na"}`}>
                {c.applicable ? `${c.score} / 10` : "N/A"}
              </span>
            </div>
            <p>{c.feedback}</p>
            {c.suggestion && (
              <p className="essay-criterion-next">
                <strong>Next step:</strong> {c.suggestion}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
