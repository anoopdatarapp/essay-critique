// Vercel serverless entry point. Vercel runs this file as a Node function and
// vercel.json rewrites every /api/* request here, so the same Express app that
// runs locally (server/src/app.js) handles them. The original URL is kept, so
// Express routes like POST /api/topics match as usual.
import { createApp } from "../server/src/app.js";
import { createClient } from "../server/src/topic.js";

if (!process.env.ANTHROPIC_API_KEY) {
  console.warn("Warning: ANTHROPIC_API_KEY is not set. 'Give me a topic' will fail until it is.");
}

export default createApp({ client: createClient() });
