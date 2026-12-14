# Your Essay Guide

A React + Node app that helps college students write essays.

Page layout (Jira EC-1):

- Header "Your Essay Guide"
- **Essay Topic** text field, with a **Give me a topic** button that asks Claude (`claude-opus-5-5` via the Anthropic API) for a college-level essay topic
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

## Tests

```bash
npm test
```

## Layout

- `server/` Express API. `POST /api/topic` returns `{ topic }`. The key is read from `ANTHROPIC_API_KEY` on the server and never sent to the browser. Refusals fall back to another model server-side (`fallbacks: "default"`).
- `client/` Vite + React page. `src/WordLimit.js` enforces the word limit inside the editor.
