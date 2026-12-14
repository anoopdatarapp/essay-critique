import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { generateTopics, TopicError } from "./topic.js";

export function createApp({ client }) {
  const app = express();
  app.use(express.json({ limit: "16kb" }));

  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  app.post("/api/topics", async (req, res) => {
    const subject =
      typeof req.body?.subject === "string" ? req.body.subject.trim().slice(0, 500) : "";
    try {
      const topics = await generateTopics(client, { subject: subject || undefined });
      res.json({ topics });
    } catch (err) {
      if (err instanceof TopicError) {
        return res.status(502).json({ error: err.message });
      }
      if (err instanceof Anthropic.AuthenticationError) {
        console.error("Anthropic auth failed:", err.message);
        return res.status(500).json({ error: "The server's Anthropic API key is missing or invalid." });
      }
      if (err instanceof Anthropic.RateLimitError) {
        return res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
      }
      if (err instanceof Anthropic.APIError) {
        console.error("Anthropic API error:", err.status, err.message);
        return res.status(502).json({ error: "Couldn't reach the topic generator. Please try again." });
      }
      console.error(err);
      res.status(500).json({ error: "Something went wrong generating topics." });
    }
  });

  return app;
}
