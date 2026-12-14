import { MODEL } from "./topic.js";

/** Max outline characters we accept (EC-3 caps the outline box at 1,000 words). */
export const MAX_OUTLINE_CHARS = 12000;

/** The four review areas, in the order they're shown (Jira EC-4). */
export const CRITERIA = [
  { id: "thesis", label: "Thesis & Prompt Alignment" },
  { id: "body", label: "Body Paragraph Logic" },
  { id: "evidence", label: "Evidence & Analysis" },
  { id: "completeness", label: "Completeness" },
];

export const RATINGS = ["strong", "developing", "missing"];

export const SYSTEM_PROMPT = `You are a supportive but honest writing tutor reviewing a college student's essay OUTLINE and notes, before they write the essay. Review the plan, not the prose: outlines are meant to be rough, so ignore grammar, spelling, and fragments.

Review the outline against the essay prompt on exactly these four areas:
1. thesis (Thesis & Prompt Alignment): Does the thesis directly answer the prompt? Does it make an arguable claim, not a fact or a summary? If there is no clear thesis, say so.
2. body (Body Paragraph Logic): Are the main points distinct from each other, in a logical order, and does each one directly support the thesis?
3. evidence (Evidence & Analysis): Is concrete evidence (examples, data, sources, quotations) planned for each main point, along with how it proves the claim?
4. completeness (Completeness): Is there an introduction hook or context, a counterargument and rebuttal (if the essay is argumentative), and a conclusion that synthesizes rather than repeats?

For each area give:
- rating: "strong" (no real gaps), "developing" (present but needs work), or "missing" (absent).
- feedback: two or three sentences that point to specific parts of the student's outline. Name what works, then what to fix.
- suggestion: one concrete next step the student can take, phrased as an action (at most 30 words).

Also give a one or two sentence overall summary that names the single most important thing to fix first.

Speak directly to the student ("your thesis…"). Do not write any part of the essay or outline for them, and do not invent content that isn't in the outline. If the outline is very short or off-topic, rate accordingly and explain what's needed.`;

const FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    criteria: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: CRITERIA.map((c) => c.id) },
          rating: { type: "string", enum: RATINGS },
          feedback: { type: "string" },
          suggestion: { type: "string" },
        },
        required: ["id", "rating", "feedback", "suggestion"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "criteria"],
  additionalProperties: false,
};

/**
 * Ask Claude to review the student's outline against their essay topic.
 * Returns { summary, criteria: [{ id, label, rating, feedback, suggestion }] } in CRITERIA order.
 */
export async function reviewOutline(client, { topic, guidance, outline }) {
  const parts = [];
  parts.push(topic ? `<essay_prompt>\n${topic}\n</essay_prompt>` : "<essay_prompt>(The student hasn't entered a topic. Judge prompt alignment by whether the thesis states a clear, arguable position, and mention that a topic would help.)</essay_prompt>");
  if (guidance) parts.push(`<prompt_guidance>\n${guidance}\n</prompt_guidance>`);
  parts.push(`<outline>\n${outline}\n</outline>`);
  parts.push("Review this outline on the four areas.");

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8192,
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: FEEDBACK_SCHEMA },
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: parts.join("\n\n") }],
  });

  if (response.stop_reason === "refusal") {
    throw new OutlineError("The reviewer declined to review this outline. Please revise it and try again.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new OutlineError("The feedback was cut off. Please try again.");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new OutlineError("The feedback came back garbled. Please try again.");
  }

  const criteria = CRITERIA.map(({ id, label }) => {
    const found = parsed?.criteria?.find((c) => c?.id === id);
    const feedback = str(found?.feedback);
    if (!feedback) return null;
    const rating = RATINGS.includes(found?.rating) ? found.rating : "developing";
    return { id, label, rating, feedback, suggestion: str(found?.suggestion) };
  });

  if (criteria.some((c) => !c)) {
    throw new OutlineError("Some of the feedback didn't come back. Please try again.");
  }
  return { summary: str(parsed?.summary), criteria };
}

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

export class OutlineError extends Error {}
