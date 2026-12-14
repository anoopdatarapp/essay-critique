import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { MODEL } from "../src/topic.js";

function fakeClient(response) {
  return { beta: { messages: { create: vi.fn().mockResolvedValue(response) } } };
}

describe("POST /api/topic", () => {
  it("returns the topic text from Claude", async () => {
    const client = fakeClient({
      stop_reason: "end_turn",
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: '"Should universities abolish legacy admissions?"' },
      ],
    });
    const res = await request(createApp({ client })).post("/api/topic").send({});
    expect(res.status).toBe(200);
    expect(res.body.topic).toBe("Should universities abolish legacy admissions?");

    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.model).toBe(MODEL);
    expect(args.fallbacks).toBe("default");
  });

  it("passes the previous topic so a new one is suggested", async () => {
    const client = fakeClient({ stop_reason: "end_turn", content: [{ type: "text", text: "B" }] });
    await request(createApp({ client })).post("/api/topic").send({ previous: "Topic A" });
    const args = client.beta.messages.create.mock.calls[0][0];
    expect(args.messages[0].content).toContain("Topic A");
  });

  it("reports a refusal as an error", async () => {
    const client = fakeClient({ stop_reason: "refusal", content: [] });
    const res = await request(createApp({ client })).post("/api/topic").send({});
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/declined/);
  });

  it("handles unexpected failures", async () => {
    const client = { beta: { messages: { create: vi.fn().mockRejectedValue(new Error("boom")) } } };
    const res = await request(createApp({ client })).post("/api/topic").send({});
    expect(res.status).toBe(500);
  });
});
