# Your Essay Guide

A React + Node app that helps college students write essays.

Page layout (Jira EC-1):

- Header "Your Essay Guide"
- **Essay Topic** text field, with a **Give me a topic** button (Jira EC-2). It asks Claude (`claude-opus-5-5` via the Anthropic API) for three college-level essay prompts, one from each angle: Foundational / Core, Contemporary / Applied, and Interdisciplinary / Counter-intuitive. Each is a driving question plus brief guidance on what to analyze or defend, scoped for a 1,500 to 2,500 word essay. Picking one fills the topic box and shows its guidance under it. If the student typed a subject first, the prompts are about that subject; otherwise the server picks a subject area at random.
- **Critique My Essay** under the essay (Jira EC-5): sends the essay, topic, outline and chosen citation style (MLA, APA or Chicago) to Claude, which scores it 0 to 10 on a six-part rubric: Thesis & Prompt Alignment (25%), Evidence & Analysis (25%), Organization & Cohesion (20%), Counterargument & Depth (10%, may be N/A), Clarity, Style & Mechanics (10%), Citations & Unsourced Claims (10%). The server computes a weighted score out of 100, and the feedback shows to the right of the essay.
- A rich text editor (Tiptap: bold, italic, underline, strikethrough, headings, lists, quotes, undo/redo) with a 2,500-word limit and a live `N / 2,500 words` counter. Edits that would go past the limit are blocked, with a short notice; deleting is always allowed.

## Run it

Needs Node 20+ and an Anthropic API key.

```bash
npm run install:all
export ANTHROPIC_API_KEY=sk-ant-...   # see .env.example
npm run dev:server                    # API on http://localhost:3001
npm run dev:client                    # app on http://localhost:5173 (proxies /api to the server)
```

Production: `npm run build && npm start`, then open http://localhost:3001.

## Deploy to Vercel

The repo deploys to Vercel as is: `vercel.json` installs both packages, builds the client into `client/dist`, and `api/index.js` runs the same Express app as a serverless function for every `/api/*` request.

1. Import the GitHub repo in Vercel (Add New → Project). Leave Framework Preset as "Other"; `vercel.json` sets the build.
2. Add the environment variable `ANTHROPIC_API_KEY` (Production and Preview).
3. Deploy. Every push to `main` deploys to production, and every pull request gets its own preview link.

## Tests

```bash
npm test
```

## Prompts and evals

- [docs/PROMPTS.md](docs/PROMPTS.md) shows every prompt the app sends to Claude (system prompt, an example user message, and the output schema), generated from the code. After editing a prompt, run `npm run prompts --prefix server`.
- [server/evals](server/evals/README.md) runs those prompts on sample student inputs and scores the replies with code checks and a Claude judge: `npm run eval --prefix server` (needs `ANTHROPIC_API_KEY`).

## Layout

- `api/index.js` Vercel entry point; wraps the Express app from `server/src/app.js`.
- `server/` Express API. `POST /api/topics` takes an optional `{ subject }` and returns `{ topics: [{ angle, label, question, guidance }] }` (three, in angle order). The prompt and rules live in `server/src/topic.js`; the reply is constrained to a JSON schema with structured outputs. The key is read from `ANTHROPIC_API_KEY` on the server and never sent to the browser. Refusals fall back to another model server-side (`fallbacks: "default"`).
- `server/src/essay.js` `POST /api/essay-critique` takes `{ essay, topic?, guidance?, outline?, citationStyle? }` and returns `{ summary, score, citationStyle, criteria: [{ id, label, weight, score, applicable, feedback, suggestion }] }`.
- `client/` Vite + React page. `src/WordLimit.js` enforces the word limit inside the editor.
