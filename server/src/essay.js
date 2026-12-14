import { MODEL } from "./topic.js";

/** Max essay characters we accept (the essay box caps at 2,500 words). */
export const MAX_ESSAY_CHARS = 30000;

/** The six rubric areas and their weights, in the order they're shown (Jira EC-5). */
export const CRITERIA = [
  { id: "thesis", label: "Thesis & Prompt Alignment", weight: 25 },
  { id: "evidence", label: "Evidence & Analysis", weight: 25 },
  { id: "organization", label: "Organization & Cohesion", weight: 20 },
  { id: "counterargument", label: "Counterargument & Depth", weight: 10 },
  { id: "clarity", label: "Clarity, Style & Mechanics", weight: 10 },
  { id: "citations", label: "Citations & Unsourced Claims", weight: 10 },
];

export const CITATION_STYLES = ["MLA", "APA", "Chicago"];

export const SYSTEM_PROMPT = `You are a supportive but rigorous college writing instructor grading a student's essay draft against a rubric. Be honest and specific: name what works, then what to fix, and point to the student's own sentences or paragraphs.

Grade the essay on exactly these six areas (weights in parentheses):
1. thesis (Thesis & Prompt Alignment, 25%): Is the thesis clear, arguable, and sustained throughout the essay? Does it answer the essay prompt?
2. evidence (Evidence & Analysis, 25%): Are claims supported by credible evidence, and does the student analyze how the evidence proves their point rather than just presenting it?
3. organization (Organization & Cohesion, 20%): Do paragraphs open with strong topic sentences and transition logically?
4. counterargument (Counterargument & Depth, 10%): Are alternative perspectives addressed and refuted effectively? If the prompt is not argumentative and a counterargument would not be expected, set applicable to false.
5. clarity (Clarity, Style & Mechanics, 10%): Is the prose clear, formal, and free of distracting grammatical errors?
6. citations (Citations & Unsourced Claims, 10%): Are factual claims properly cited according to the requested citation style? Point out specific claims that need a source and any citations that don't follow the style.

For each area give:
- score: a whole number from 0 to 10 (9-10 excellent, 7-8 good, 5-6 developing, 3-4 weak, 0-2 missing).
- applicable: true, unless the area genuinely doesn't apply (only the counterargument area may be false).
- feedback: two to four sentences that quote or point to specific parts of the essay.
- suggestion: one concrete revision the student can make next, phrased as an action (at most 35 words).

Also give a two or three sentence overall summary that names the single most important revision to make first.

Speak directly to the student ("your thesis…"). Do not rewrite the essay or write new paragraphs for them; short quoted phrases from their essay are fine. If the essay is very short, unfinished, or off-topic, grade accordingly and say what's needed.`;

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
          score: { type: "integer" },
          applicable: { type: "boolean" },
          feedback: { type: "string" },
          suggestion: { type: "string" },
        },
        required: ["id", "score", "applicable", "feedback", "suggestion"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "criteria"],
  additionalProperties: false,
};

/**
 * Ask Claude to critique the student's essay against the EC-5 rubric.
 * Returns { summary, score, citationStyle, criteria: [{ id, label, weight, score, applicable, feedback, suggestion }] }
 * with criteria in CRITERIA order and `score` the weighted overall out of 100.
 */
export async function critiqueEssay(client, { topic, guidance, outline, essay, citationStyle }) {
  const style = CITATION_STYLES.includes(citationStyle) ? citationStyle : "MLA";
  const parts = [];
  parts.push(
    topic
      ? `<essay_prompt>\n${topic}\n</essay_prompt>`
      : "<essay_prompt>(The student hasn't entered a topic. Judge prompt alignment by whether the thesis states a clear, arguable position, and mention that a topic would help.)</essay_prompt>",
  );
  if (guidance) parts.push(`<prompt_guidance>\n${guidance}\n</prompt_guidance>`);
  if (outline) parts.push(`<student_outline>\n${outline}\n</student_outline>`);
  parts.push(`<citation_style>${style}</citation_style>`);
  parts.push(`<essay>\n${essay}\n</essay>`);
  parts.push("Critique this essay on the six areas.");

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 12000,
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
    throw new EssayError("The reviewer declined to critique this essay. Please revise it and try again.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new EssayError("The critique was cut off. Please try again.");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new EssayError("The critique came back garbled. Please try again.");
  }

  const criteria = CRITERIA.map(({ id, label, weight }) => {
    const found = parsed?.criteria?.find((c) => c?.id === id);
    const feedback = str(found?.feedback);
    if (!feedback || !Number.isFinite(found?.score)) return null;
    const score = Math.max(0, Math.min(10, Math.round(found.score)));
    const applicable = id === "counterargument" ? found.applicable !== false : true;
    return { id, label, weight, score, applicable, feedback, suggestion: str(found?.suggestion) };
  });

  if (criteria.some((c) => !c)) {
    throw new EssayError("Some of the critique didn't come back. Please try again.");
  }
  return { summary: str(parsed?.summary), score: overallScore(criteria), citationStyle: style, criteria };
}

/** Weighted score out of 100; areas marked not applicable drop out and the rest are rescaled. */
export function overallScore(criteria) {
  const counted = criteria.filter((c) => c.applicable);
  const totalWeight = counted.reduce((sum, c) => sum + c.weight, 0);
  if (!totalWeight) return 0;
  const points = counted.reduce((sum, c) => sum + (c.score / 10) * c.weight, 0);
  return Math.round((points / totalWeight) * 100);
}

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

export class EssayError extends Error {}
