import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";
import { createClient } from "./topic.js";

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn("Warning: ANTHROPIC_API_KEY is not set. 'Give me a topic' will fail until it is.");
}

const app = createApp({ client: createClient() });

// In production, serve the built React app from client/dist.
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../../client/dist");
app.use(express.static(dist));
app.get(/^\/(?!api\/).*/, (_req, res, next) =>
  res.sendFile(path.join(dist, "index.html"), (err) => err && next()),
);

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => console.log(`Essay Guide API listening on http://localhost:${port}`));
