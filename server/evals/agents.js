// The three Claude "agents" the app uses, described in one place so the
// prompt doc and the eval runner both call the real code that ships.
import { generateTopics, SYSTEM_PROMPT as TOPIC_PROMPT, ANGLES } from "../src/topic.js";
import { reviewOutline, SYSTEM_PROMPT as OUTLINE_PROMPT, CRITERIA as OUTLINE_CRITERIA } from "../src/outline.js";
import { critiqueEssay, SYSTEM_PROMPT as ESSAY_PROMPT, CRITERIA as ESSAY_CRITERIA } from "../src/essay.js";

export const AGENTS = {
  topics: {
    title: "Topic suggestions (Give me a topic)",
    jira: "EC-2",
    endpoint: "POST /api/topics",
    source: "server/src/topic.js",
    systemPrompt: TOPIC_PROMPT,
    run: (client, input) => generateTopics(client, { ...input, random: () => 0 }),
    sampleInput: { subject: "climate change" },
    sampleInputLabel: "student typed the subject \"climate change\"",
    labels: ANGLES,
  },
  outline: {
    title: "Outline review (What Do You Think?)",
    jira: "EC-4",
    endpoint: "POST /api/outline-feedback",
    source: "server/src/outline.js",
    systemPrompt: OUTLINE_PROMPT,
    run: (client, input) => reviewOutline(client, input),
    sampleInput: {
      topic: "Should college athletes be paid?",
      guidance: "Take a clear side and defend it.",
      outline: "Thesis: ...\n1. ...\n2. ...",
    },
    sampleInputLabel: "a topic, its guidance and a short outline",
    labels: OUTLINE_CRITERIA,
  },
  essay: {
    title: "Essay critique (Critique My Essay)",
    jira: "EC-5",
    endpoint: "POST /api/essay-critique",
    source: "server/src/essay.js",
    systemPrompt: ESSAY_PROMPT,
    run: (client, input) => critiqueEssay(client, input),
    sampleInput: {
      topic: "Should college athletes be paid?",
      guidance: "Take a clear side and defend it.",
      outline: "Thesis: ...",
      citationStyle: "MLA",
      essay: "College athletes generate ...",
    },
    sampleInputLabel: "a topic, guidance, outline, citation style and essay",
    labels: ESSAY_CRITERIA,
  },
};

/**
 * Run an agent against a client that records the request instead of calling
 * Claude, and return that request. Used to document exactly what is sent.
 */
export async function captureRequest(agentId, input) {
  const agent = AGENTS[agentId];
  let captured;
  const client = {
    beta: {
      messages: {
        create: async (args) => {
          captured = args;
          throw new CaptureDone();
        },
      },
    },
  };
  try {
    await agent.run(client, input ?? agent.sampleInput);
  } catch (err) {
    if (!(err instanceof CaptureDone)) throw err;
  }
  return captured;
}

class CaptureDone extends Error {}

/**
 * Wrap an Anthropic client so every call's token usage and latency are recorded.
 * Returns { client, calls } where calls fills in as requests complete.
 */
export function recordingClient(inner) {
  const calls = [];
  const client = {
    beta: {
      messages: {
        create: async (args, options) => {
          const started = Date.now();
          const response = await inner.beta.messages.create(args, options);
          calls.push({ ms: Date.now() - started, model: response.model, usage: response.usage ?? {} });
          return response;
        },
      },
    },
  };
  return { client, calls };
}
