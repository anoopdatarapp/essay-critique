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

      <div className={`workspace ${critique.critique || critique.loading ? "has-critique" : ""}`}>
        <EssayEditor
          id="notes"
          className="notes"
          label="Outline & Notes"
          ariaLabel="Outline and notes"
          hint="Plan your argument here: thesis, main points, evidence, and rough notes."
          limit={NOTES_WORD_LIMIT}
          onTextChange={setOutline}
        >
          <OutlineReview topic={topic} guidance={guidance} outline={outline} />
        </EssayEditor>
        <EssayEditor onTextChange={setEssay}>
          <CritiqueButton state={critique} />
        </EssayEditor>
        <aside className="essay-side" aria-label="Essay feedback">
          <CritiquePanel state={critique} />
        </aside>
      </div>
    </main>
  );
}
