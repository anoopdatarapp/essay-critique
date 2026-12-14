import { describe, it, expect, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { runEvals, renderReport, summarize } from "../evals/run.js";
import { CASES } from "../evals/cases.js";
import { RUBRICS } from "../evals/judge.js";
import { checkEssay, checkOutline, checkTopics } from "../evals/checks.js";
import { buildPromptsDoc, DOC_PATH } from "../evals/prompts-doc.js";

const TOPICS = {
  topics: [
    { angle: "foundational", question: "Is Federalist No. 10 right that factions are best controlled by a large republic?", guidance: "Evaluate Madison's argument." },
    { angle: "contemporary", question: "Does online polarization show Madison's large-republic cure for faction has failed?", guidance: "Use a modern case." },
    { angle: "interdisciplinary", question: "What can network science tell us about Madison's theory of faction?", guidance: "Bridge to network science." },
  ],
};
const OUTLINE = {
  summary: "Fix the thesis first.",
  criteria: ["thesis", "body", "evidence", "completeness"].map((id) => ({ id, rating: "developing", feedback: "Your point 2 is vague.", suggestion: "Add a source to point 2." })),
};
const ESSAY = {
  summary: "Add citations first.",
  criteria: ["thesis", "evidence", "organization", "counterargument", "clarity", "citations"].map((id) => ({
    id, score: 6, applicable: true, feedback: "Your second paragraph claims X.", suggestion: "Cite a source for X.",
  })),
};

function reply(obj) {
  return { stop_reason: "end_turn", model: "claude-opus-5-5", usage: { input_tokens: 1000, output_tokens: 200 }, content: [{ type: "text", text: JSON.stringify(obj) }] };
}

function fakeClient() {
  const create = vi.fn(async (args) => {
    if (args.system.startsWith("You are an expert college writing instructor auditing")) {
      const ids = args.output_config.format.schema.properties.results.items.properties.id.enum;
      return reply({ results: ids.map((id) => ({ id, pass: id !== "priority", reason: "ok" })) });
    }
    if (args.system.includes("essay-topic advisor")) return reply(TOPICS);
    if (args.system.includes("OUTLINE")) return reply(OUTLINE);
    return reply(ESSAY);
  });
  return { beta: { messages: { create } } };
}

describe("eval runner", () => {
  it("runs every case through the real agent code, the code checks and the judge", async () => {
    const client = fakeClient();
    const run = await runEvals(client, {});
    const total = Object.values(CASES).flat().length;
    expect(run.results).toHaveLength(total);
    expect(run.results.every((r) => !r.error)).toBe(true);
    expect(run.calls).toBe(total * 2);
    expect(run.usage).toEqual({ input: total * 2 * 1000, output: total * 2 * 200 });

    const strong = run.results.find((r) => r.agent === "outline" && r.case === "strong");
    expect(strong.checks.find((c) => c.id === "thesis-rating")).toMatchObject({ pass: false });
    expect(strong.checks.filter((c) => c.id.startsWith("judge:"))).toHaveLength(RUBRICS.outline.length);
    expect(strong.checks.find((c) => c.id === "judge:priority").pass).toBe(false);

    const s = summarize(run);
    expect(Object.keys(s)).toEqual(["topics", "outline", "essay"]);
    const report = renderReport(run, { startedAt: new Date(0) });
    expect(report).toContain("## essay / weak");
    expect(report).toContain("`thesis-rating` got developing, expected strong");
  });

  it("filters by agent and case, and can skip the judge", async () => {
    const client = fakeClient();
    const run = await runEvals(client, { agent: "essay", caseId: "strong", repeat: 2, useJudge: false });
    expect(run.results.map((r) => `${r.agent}/${r.case}/${r.run}`)).toEqual(["essay/strong/1", "essay/strong/2"]);
    expect(client.beta.messages.create).toHaveBeenCalledTimes(2);
  });

  it("records an agent error instead of stopping the run", async () => {
    const client = { beta: { messages: { create: vi.fn(async () => ({ stop_reason: "max_tokens", content: [] })) } } };
    const run = await runEvals(client, { agent: "topics", caseId: "broad-subject" });
    expect(run.results[0].error).toMatch(/cut off/);
  });
});

describe("code checks", () => {
  it("flags long or non-question topics and off-subject prompts", () => {
    const bad = { topics: [{ question: "Discuss climate.", guidance: "x" }, ...TOPICS.topics.slice(1)] };
    const results = checkTopics(bad, { mentionsAny: ["Madison"] });
    expect(results.find((r) => r.id === "q1-is-question").pass).toBe(false);
    expect(results.find((r) => r.id === "q1-on-subject").pass).toBe(false);
    expect(results.find((r) => r.id === "q2-on-subject").pass).toBe(true);
  });

  it("checks outline ratings and essay score ranges", () => {
    expect(checkOutline(OUTLINE, { ratings: { thesis: ["developing"] }, maxMissing: 0 }).every((r) => r.pass)).toBe(true);
    const essay = { ...ESSAY, score: 60 };
    const results = checkEssay(essay, { scoreRange: [70, 100], maxCriterion: { citations: 5 }, minCriterion: { thesis: 6 } });
    expect(results.find((r) => r.id === "overall-score").pass).toBe(false);
    expect(results.find((r) => r.id === "citations-max").pass).toBe(false);
    expect(results.find((r) => r.id === "thesis-min").pass).toBe(true);
  });
});

describe("docs/PROMPTS.md", () => {
  it("matches the prompts in server/src (run `npm run prompts --prefix server` to update)", async () => {
    const current = await readFile(DOC_PATH, "utf8");
    expect(current).toBe(await buildPromptsDoc());
  });
});
