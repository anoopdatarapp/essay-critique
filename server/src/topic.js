import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

const SYSTEM_PROMPT = `You suggest essay topics for college-level students.
Reply with exactly one essay topic: a single sentence or question, at most 30 words.
Make it specific and arguable, suitable for a 1,000 to 2,500 word essay.
Vary subjects across the humanities, social sciences, sciences, ethics and current affairs.
Do not add quotes, numbering, a preamble or an explanation.`;

/**
 * Ask Claude for one college-level essay topic.
 * `previous` lets the caller avoid repeating the topic already on screen.
 */
export async function generateTopic(client, { previous } = {}) {
  let request = "Give me one new essay topic for a college-level student.";
  if (previous) {
    request += `\nIt must be different from this one: ${previous}`;
  }

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 1024,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: request }],
  });

  if (response.stop_reason === "refusal") {
    throw new TopicError("The model declined to suggest a topic. Please try again.");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .trim();

  if (!text) {
    throw new TopicError("No topic came back. Please try again.");
  }
  return text;
}

export class TopicError extends Error {}

export function createClient() {
  // Reads ANTHROPIC_API_KEY from the environment.
  return new Anthropic();
}
