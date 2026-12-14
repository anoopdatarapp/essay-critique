import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { generateTopics, TopicError } from "./topic.js";
import { reviewOutline, OutlineError, MAX_OUTLINE_CHARS } from "./outline.js";
import { critiqueEssay, EssayError, MAX_ESSAY_CHARS } from "./essay.js";

export function createApp({ client }) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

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

  app.post("/api/outline-feedback", async (req, res) => {
    const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const outline = text(req.body?.outline, MAX_OUTLINE_CHARS);
    if (!outline) {
      return res.status(400).json({ error: "Write your outline first, then ask what I think." });
    }
    try {
      const feedback = await reviewOutline(client, {
        topic: text(req.body?.topic, 500) || undefined,
        guidance: text(req.body?.guidance, 1000) || undefined,
        outline,
      });
      res.json(feedback);
    } catch (err) {
      sendError(res, err, OutlineError, "Couldn't reach the outline reviewer. Please try again.", "Something went wrong reviewing your outline.");
    }
  });

  app.post("/api/essay-critique", async (req, res) => {
    const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const essay = text(req.body?.essay, MAX_ESSAY_CHARS);
    if (!essay) {
      return res.status(400).json({ error: "Write your essay first, then ask for a critique." });
    }
    try {
      const critique = await critiqueEssay(client, {
        topic: text(req.body?.topic, 500) || undefined,
        guidance: text(req.body?.guidance, 1000) || undefined,
        outline: text(req.body?.outline, MAX_OUTLINE_CHARS) || undefined,
        citationStyle: text(req.body?.citationStyle, 20),
        essay,
      });
      res.json(critique);
    } catch (err) {
      sendError(res, err, EssayError, "Couldn't reach the essay reviewer. Please try again.", "Something went wrong critiquing your essay.");
    }
  });

  return app;
}

function sendError(res, err, KnownError, apiMessage, fallbackMessage) {
  if (err instanceof KnownError) {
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
    return res.status(502).json({ error: apiMessage });
  }
  console.error(err);
  res.status(500).json({ error: fallbackMessage });
}
