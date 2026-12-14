import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { MODEL, ANGLES, generateTopics, SUBJECT_AREAS } from "../src/topic.js";

const THREE = {
  topics: [
    { angle: "interdisciplinary", question: "Q3?", guidance: "G3." },
    { angle: "foundational", question: '"Q1?"', guidance: "G1." },
    { angle: "contemporary", question: "Q2?", guidance: "G2." },
  ],
};

function reply(payload, stop_reason = "end_turn") {
  return {
    stop_reason,
    content: [
      { type: "thinking", thinking: "" },
      { type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload) },
    ],
  };
}

function fakeClient(response) {
  return { beta: { messages: { create: vi.fn().mockResolvedValue(response) } } };
}

describe("POST /api/topics", () => {
  it("returns three topics, one per angle, in order", async () => {
    const client = fakeClient(reply(THREE));
    const res = await request(createApp({ client })).post("/api/topics").send({});
    expect(res.status).toBe(200);
    expect(res.body.topics.map((t) => t.angle)).toEqual(ANGLES.map((a) => a.id));
    expect(res.body.topics[0]).toEqual({
      angle: "foundational",
      label: "Foundational / Core",
      question: "Q1?",
      guidance: "G1.",
    });

    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.model).toBe(MODEL);
    expect(args.fallbacks).toBe("default");
    expect(args.output_config.format.type).toBe("json_schema");
    expect(args.system).toMatch(/1,500 to 2,500 words/);
  });

  it("uses the subject the student typed", async () => {
    const client = fakeClient(reply(THREE));
    await request(createApp({ client })).post("/api/topics").send({ subject: "  climate policy " });
    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.messages[0].content).toContain("The student's subject: climate policy");
  });

  it("picks a subject area when none is given", async () => {
    const client = fakeClient(reply(THREE));
    await generateTopics(client, { random: () => 0 });
    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.messages[0].content).toContain(SUBJECT_AREAS[0]);
  });

  it("reports a refusal as an error", async () => {
    const client = fakeClient({ stop_reason: "refusal", content: [] });
    const res = await request(createApp({ client })).post("/api/topics").send({});
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/declined/);
  });

  it("rejects an incomplete set of topics", async () => {
    const client = fakeClient(reply({ topics: THREE.topics.slice(0, 2) }));
    const res = await request(createApp({ client })).post("/api/topics").send({});
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/three/);
  });

  it("rejects output that isn't JSON", async () => {
    const client = fakeClient(reply("not json"));
    const res = await request(createApp({ client })).post("/api/topics").send({});
    expect(res.status).toBe(502);
  });

  it("handles unexpected failures", async () => {
    const client = { beta: { messages: { create: vi.fn().mockRejectedValue(new Error("boom")) } } };
    const res = await request(createApp({ client })).post("/api/topics").send({});
    expect(res.status).toBe(500);
  });
});
