import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

/** The three angles every set of suggestions covers, in order (Jira EC-2). */
export const ANGLES = [
  { id: "foundational", label: "Foundational / Core" },
  { id: "contemporary", label: "Contemporary / Applied" },
  { id: "interdisciplinary", label: "Interdisciplinary / Counter-intuitive" },
];

/**
 * Used when the student hasn't typed a subject, so repeated clicks don't
 * keep landing on the same few fields.
 */
export const SUBJECT_AREAS = [
  "philosophy",
  "history",
  "literature",
  "political science",
  "economics",
  "sociology",
  "psychology",
  "anthropology",
  "environmental science",
  "biology and medicine",
  "physics and astronomy",
  "computer science",
  "education",
  "law and justice",
  "art and music",
  "media and communication",
  "public health",
  "urban studies",
  "religion",
  "linguistics",
];

export const SYSTEM_PROMPT = `You are an essay-topic advisor for college students. Each time, you write exactly three essay prompts on one subject.

Rules for every prompt:
- Cognitive depth: the prompt must require critical synthesis, evaluation, or original argumentation. Never ask for a summary, a biography, or a "book report" retelling.
- Scope: narrow enough to argue well in a standard college essay of 1,500 to 2,500 words. Avoid questions that would need a dissertation, a survey of a whole field, or original data collection.
- Framing: a clear, open-ended driving question (one sentence, at most 35 words), followed by brief guidance (one or two sentences, at most 50 words) on what the student must analyze or defend.

The three prompts must take distinct angles, in this order:
1. foundational: a central tension, primary theory, or classic debate within the subject.
2. contemporary: connect the subject to a modern policy, ethical dilemma, or real-world case study.
3. interdisciplinary: challenge a common assumption about the subject, or bridge it with another field such as technology, sociology, or economics.

If the student's subject is broad, pick a specific corner of it for each prompt. If it is already a specific question or topic, keep the prompts close to it. Write in plain, direct language a student can act on.`;

const TOPICS_SCHEMA = {
  type: "object",
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        properties: {
          angle: { type: "string", enum: ANGLES.map((a) => a.id) },
          question: { type: "string" },
          guidance: { type: "string" },
        },
        required: ["angle", "question", "guidance"],
        additionalProperties: false,
      },
    },
  },
  required: ["topics"],
  additionalProperties: false,
};

function pickSubjectArea(random) {
  return SUBJECT_AREAS[Math.floor(random() * SUBJECT_AREAS.length)];
}

/**
 * Ask Claude for three essay prompts, one per angle in ANGLES.
 * `subject` is whatever the student typed in the topic box (optional).
 * Returns [{ angle, label, question, guidance }] in ANGLES order.
 */
export async function generateTopics(client, { subject, random = Math.random } = {}) {
  const request = subject
    ? `The student's subject: ${subject}\n\nWrite the three essay prompts on this subject.`
    : `The student hasn't chosen a subject. Write the three essay prompts on a subject within ${pickSubjectArea(random)}.`;

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4096,
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: TOPICS_SCHEMA },
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: request }],
  });

  if (response.stop_reason === "refusal") {
    throw new TopicError("The model declined to suggest topics. Please try a different subject.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new TopicError("The topic suggestions were cut off. Please try again.");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new TopicError("The topic suggestions came back garbled. Please try again.");
  }

  const topics = ANGLES.map(({ id, label }) => {
    const found = parsed?.topics?.find((t) => t?.angle === id);
    const question = clean(found?.question);
    const guidance = clean(found?.guidance);
    return question ? { angle: id, label, question, guidance } : null;
  });

  if (topics.some((t) => !t)) {
    throw new TopicError("Not all three topic suggestions came back. Please try again.");
  }
  return topics;
}

function clean(value) {
  return typeof value === "string" ? value.trim().replace(/^["'“”]+|["'“”]+$/g, "").trim() : "";
}

export class TopicError extends Error {}

export function createClient() {
  // Reads ANTHROPIC_API_KEY from the environment.
  return new Anthropic();
}
