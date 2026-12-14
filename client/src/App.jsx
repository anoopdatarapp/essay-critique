import { useState } from "react";
import EssayEditor from "./EssayEditor.jsx";

export default function App() {
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function suggestTopic() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previous: topic || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.topic) {
        throw new Error(data.error || "Couldn't get a topic. Please try again.");
      }
      setTopic(data.topic);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Type your own topic, or ask for one"
          />
          <button type="button" className="primary" onClick={suggestTopic} disabled={loading}>
            {loading ? "Thinking…" : "Give me a topic"}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>

      <EssayEditor />
    </main>
  );
}
