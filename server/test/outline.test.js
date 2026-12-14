import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "../src/app.js";
import { MODEL } from "../src/topic.js";
import { CRITERIA } from "../src/outline.js";

const FEEDBACK = {
  summary: "Sharpen the thesis first.",
  criteria: [
    { id: "completeness", rating: "missing", feedback: "No counterargument.", suggestion: "Add one." },
    { id: "thesis", rating: "developing", feedback: "Thesis is a fact.", suggestion: "Make it arguable." },
    { id: "evidence", rating: "strong", feedback: "Good sources.", suggestion: "Keep going." },
    { id: "body", rating: "bogus", feedback: "Points overlap.", suggestion: "Merge 2 and 3." },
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

const BODY = { topic: "Is social media good for democracy?", guidance: "Take a side.", outline: "Thesis: yes.\n1. Access\n2. Speed" };

describe("POST /api/outline-feedback", () => {
  it("returns feedback on all four areas in order", async () => {
    const client = fakeClient(reply(FEEDBACK));
    const res = await request(createApp({ client })).post("/api/outline-feedback").send(BODY);
    expect(res.status).toBe(200);
    expect(res.body.summary).toBe("Sharpen the thesis first.");
    expect(res.body.criteria.map((c) => c.id)).toEqual(CRITERIA.map((c) => c.id));
    expect(res.body.criteria[0]).toEqual({
      id: "thesis",
      label: "Thesis & Prompt Alignment",
      rating: "developing",
      feedback: "Thesis is a fact.",
      suggestion: "Make it arguable.",
    });
    expect(res.body.criteria[1].rating).toBe("developing"); // unknown rating falls back

    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.model).toBe(MODEL);
    expect(args.output_config.format.type).toBe("json_schema");
    expect(args.system).toMatch(/counterargument/);
    expect(args.messages[0].content).toContain("<essay_prompt>\nIs social media good for democracy?");
    expect(args.messages[0].content).toContain("<prompt_guidance>\nTake a side.");
    expect(args.messages[0].content).toContain("1. Access");
  });

  it("asks for an outline when it is empty", async () => {
    const client = fakeClient(reply(FEEDBACK));
    const res = await request(createApp({ client })).post("/api/outline-feedback").send({ topic: "x", outline: "   " });
    expect(res.status).toBe(400);
    expect(client.beta.messages.create).not.toHaveBeenCalled();
  });

  it("still reviews when no topic is given", async () => {
    const client = fakeClient(reply(FEEDBACK));
    const res = await request(createApp({ client })).post("/api/outline-feedback").send({ outline: "Thesis: x" });
    expect(res.status).toBe(200);
    expect(client.beta.messages.create.mock.calls[0][0].messages[0].content).toMatch(/hasn't entered a topic/);
  });

  it("reports missing areas, garbled output and refusals as 502", async () => {
    const partial = { summary: "", criteria: FEEDBACK.criteria.slice(0, 2) };
    for (const r of [reply(partial), reply("not json"), reply("", "refusal")]) {
      const res = await request(createApp({ client: fakeClient(r) })).post("/api/outline-feedback").send(BODY);
      expect(res.status).toBe(502);
      expect(res.body.error).toBeTruthy();
    }
  });

  it("explains a bad API key", async () => {
    const client = fakeClient(() => {
      throw new Anthropic.AuthenticationError(401, { type: "error" }, "invalid x-api-key", new Headers());
    });
    const res = await request(createApp({ client })).post("/api/outline-feedback").send(BODY);
    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/API key/);
  });
});
