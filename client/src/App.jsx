import { useState } from "react";
import EssayEditor from "./EssayEditor.jsx";
import TopicOptions from "./TopicOptions.jsx";
import OutlineReview from "./OutlineReview.jsx";
import { useEssayCritique, CritiqueButton, CritiquePanel } from "./EssayCritique.jsx";
import { NOTES_WORD_LIMIT } from "./wordCount.js";

export default function App() {
  const [topic, setTopic] = useState("");
  const [guidance, setGuidance] = useState("");
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outline, setOutline] = useState("");
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [essay, setEssay] = useState("");
  const critique = useEssayCritique({ topic, guidance, outline, essay });

  async function suggestTopics() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: topic.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.topics) || data.topics.length === 0) {
        throw new Error(data.error || "Couldn't get topics. Please try again.");
      }
      setOptions(data.topics);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function chooseTopic(option) {
    setTopic(option.question);
    setGuidance(option.guidance);
    setOptions([]);
  }

  return (
    <main className="page">
      <header className="page-header">
        <h1>Your Essay Guide</h1>
      </header>

      <section className="topic">
        <label className="field-label" htmlFor="essay-topic">Essay Topic</label>
        <div className="topic-row">
          <input
            id="essay-topic"
            type="text"
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setGuidance("");
            }}
            placeholder="Type a subject or your own topic, or ask for one"
          />
          <button type="button" className="primary" onClick={suggestTopics} disabled={loading}>
            {loading ? "Thinking…" : "Give me a topic"}
          </button>
        </div>
        {!loading && !error && options.length === 0 && !guidance && (
          <p className="hint">Tip: type a subject first (for example, "climate policy") to get topics about it.</p>
        )}
        {guidance && (
          <p className="topic-guidance" data-testid="topic-guidance">
            <strong>What to analyze or defend:</strong> {guidance}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {options.length > 0 && (
          <TopicOptions options={options} onChoose={chooseTopic} onClose={() => setOptions([])} />
        )}
      </section>

      <section className="outline-section" aria-labelledby="outline-toggle">
        <h2 className="section-heading">
          <button
            type="button"
            id="outline-toggle"
            className="section-toggle"
            aria-expanded={outlineOpen}
            aria-controls="outline-body"
            onClick={() => setOutlineOpen((open) => !open)}
          >
            <span className="chevron" aria-hidden="true">{outlineOpen ? "▾" : "▸"}</span>
            Outline &amp; Notes
          </button>
        </h2>
        {/* Kept mounted while collapsed so the outline text isn't lost. */}
        <div id="outline-body" className="split outline-row" hidden={!outlineOpen}>
          <EssayEditor
            id="notes"
            className="notes"
            label="Outline & Notes"
            showLabel={false}
            ariaLabel="Outline and notes"
            hint="Plan your argument here: thesis, main points, evidence, and rough notes."
            limit={NOTES_WORD_LIMIT}
            onTextChange={setOutline}
          />
          <aside className="side-panel outline-side" aria-label="Outline feedback panel">
            <OutlineReview topic={topic} guidance={guidance} outline={outline} />
          </aside>
        </div>
      </section>

      <div className="split essay-row">
        <EssayEditor onTextChange={setEssay}>
          <CritiqueButton state={critique} />
        </EssayEditor>
        <aside className="side-panel essay-side" aria-label="Essay feedback">
          {critique.critique || critique.loading ? (
            <CritiquePanel state={critique} />
          ) : (
            <p className="hint">Feedback on your essay will appear here.</p>
          )}
        </aside>
      </div>
    </main>
  );
}
