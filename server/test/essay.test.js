import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "../src/app.js";
import { MODEL } from "../src/topic.js";
import { CRITERIA, overallScore } from "../src/essay.js";

const CRITIQUE = {
  summary: "Tighten the thesis first.",
  criteria: [
    { id: "citations", score: 4, applicable: true, feedback: "Two claims lack sources.", suggestion: "Cite the 2020 statistic." },
    { id: "thesis", score: 8, applicable: true, feedback: "Clear and arguable.", suggestion: "Echo it in the conclusion." },
    { id: "evidence", score: 6, applicable: true, feedback: "Evidence is listed, not analyzed.", suggestion: "Explain each quote." },
    { id: "organization", score: 14, applicable: true, feedback: "Good transitions.", suggestion: "Sharpen paragraph 3's topic sentence." },
    { id: "counterargument", score: 0, applicable: false, feedback: "Not an argumentative prompt.", suggestion: "" },
    { id: "clarity", score: 7, applicable: false, feedback: "Mostly clear.", suggestion: "Cut the passive voice." },
  ],
};

function reply(payload, stop_reason = "end_turn") {
  return {
    stop_reason,
    content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload) }],
  };
}

function fakeClient(impl) {
  const create = typeof impl === "function" ? vi.fn(impl) : vi.fn().mockResolvedValue(impl);
  return { beta: { messages: { create } } };
}

const BODY = {
  topic: "Is social media good for democracy?",
  guidance: "Take a side.",
  outline: "Thesis: yes.",
  essay: "Social media widens access to political speech.",
  citationStyle: "APA",
};

describe("POST /api/essay-critique", () => {
  it("returns all six areas in rubric order with a weighted score", async () => {
    const client = fakeClient(reply(CRITIQUE));
    const res = await request(createApp({ client })).post("/api/essay-critique").send(BODY);
    expect(res.status).toBe(200);
    expect(res.body.summary).toBe("Tighten the thesis first.");
    expect(res.body.citationStyle).toBe("APA");
    expect(res.body.criteria.map((c) => c.id)).toEqual(CRITERIA.map((c) => c.id));
    expect(res.body.criteria[0]).toEqual({
      id: "thesis",
      label: "Thesis & Prompt Alignment",
      weight: 25,
      score: 8,
      applicable: true,
      feedback: "Clear and arguable.",
      suggestion: "Echo it in the conclusion.",
    });
    expect(res.body.criteria[2].score).toBe(10); // clamped to 0-10
    expect(res.body.criteria[3].applicable).toBe(false); // counterargument may be N/A
    expect(res.body.criteria[4].applicable).toBe(true); // other areas always count
    // (8*25 + 6*25 + 10*20 + 7*10 + 4*10) / 90 weight * 10
    expect(res.body.score).toBe(Math.round(((0.8 * 25 + 0.6 * 25 + 1 * 20 + 0.7 * 10 + 0.4 * 10) / 90) * 100));

    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.model).toBe(MODEL);
    expect(args.output_config.format.type).toBe("json_schema");
    const prompt = args.messages[0].content;
    expect(prompt).toContain("<essay_prompt>\nIs social media good for democracy?");
    expect(prompt).toContain("<prompt_guidance>\nTake a side.");
    expect(prompt).toContain("<student_outline>\nThesis: yes.");
    expect(prompt).toContain("<citation_style>APA</citation_style>");
    expect(prompt).toContain("<essay>\nSocial media widens access");
  });

  it("defaults to MLA for an unknown citation style", async () => {
    const client = fakeClient(reply(CRITIQUE));
    const res = await request(createApp({ client })).post("/api/essay-critique").send({ essay: "x", citationStyle: "Harvard" });
    expect(res.body.citationStyle).toBe("MLA");
    expect(client.beta.messages.create.mock.calls[0][0].messages[0].content).toMatch(/hasn't entered a topic/);
  });

  it("asks for an essay when it is empty", async () => {
    const client = fakeClient(reply(CRITIQUE));
    const res = await request(createApp({ client })).post("/api/essay-critique").send({ topic: "x", essay: "  " });
    expect(res.status).toBe(400);
    expect(client.beta.messages.create).not.toHaveBeenCalled();
  });

  it("reports missing areas, garbled output and refusals as 502", async () => {
    const partial = { summary: "", criteria: CRITIQUE.criteria.slice(0, 3) };
    for (const r of [reply(partial), reply("not json"), reply("", "refusal"), reply("{}", "max_tokens")]) {
      const res = await request(createApp({ client: fakeClient(r) })).post("/api/essay-critique").send(BODY);
      expect(res.status).toBe(502);
      expect(res.body.error).toBeTruthy();
    }
  });

  it("explains a bad API key", async () => {
    const client = fakeClient(() => {
      throw new Anthropic.AuthenticationError(401, { type: "error" }, "invalid x-api-key", new Headers());
    });
    const res = await request(createApp({ client })).post("/api/essay-critique").send(BODY);
    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/API key/);
  });
});

describe("overallScore", () => {
  it("weights each area and scales to 100", () => {
    const all = CRITERIA.map((c) => ({ ...c, score: 10, applicable: true }));
    expect(overallScore(all)).toBe(100);
    expect(overallScore(all.map((c) => ({ ...c, score: 5 })))).toBe(50);
  });
});
