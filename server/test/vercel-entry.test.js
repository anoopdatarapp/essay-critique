import { describe, it, expect } from "vitest";
import request from "supertest";

describe("Vercel entry (api/index.js)", () => {
  it("exports the Express app so /api routes work as a serverless function", async () => {
    process.env.ANTHROPIC_API_KEY ||= "test-key";
    const { default: handler } = await import("../../api/index.js");
    const res = await request(handler).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
