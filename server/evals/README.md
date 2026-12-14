# Evals

These evals run the app's real Claude prompts (the same functions the API calls) on a set of sample student inputs, then score each reply two ways:

1. **Code checks** (`checks.js`): things a script can verify, such as three topics in angle order, word limits on questions and suggestions, ratings within an expected range (a fact-only thesis shouldn't be rated "strong"), and overall essay scores within a range (the strong essay should score 70+, the weak one 65 or below).
2. **Judge checks** (`judge.js`): a second Claude call grades each reply against a yes/no rubric: is the feedback grounded in the student's own text, are the ratings fair, does it avoid writing the essay for the student, is each suggestion actionable, does the summary name the right first fix.

The prompts themselves are laid out in [docs/PROMPTS.md](../../docs/PROMPTS.md).

## Run

Needs an Anthropic API key with credit (`ANTHROPIC_API_KEY`), the same one the app uses.

```bash
cd server
npm install
export ANTHROPIC_API_KEY=sk-ant-...
npm run eval                          # every agent, every case
npm run eval -- --agent outline       # one agent: topics, outline or essay
npm run eval -- --case weak           # only cases with this id
npm run eval -- --repeat 3            # each case 3 times, to see how consistent replies are
npm run eval -- --no-judge            # code checks only, half the calls
```

Each run prints a pass count per case and writes a readable report (`.md`, with every failed check and the full reply) and the raw results (`.json`) to `server/evals/results/`, which git ignores. A full run is 13 cases, so 26 Claude calls with the judge, and the report states the token use and approximate cost.

Set `EVAL_JUDGE_MODEL` to grade with a different model than the app uses (default `claude-opus-5-5`).

## Files

- `cases.js` sample inputs and what a good reply must look like. Add a case here to cover a new situation.
- `checks.js` code checks.
- `judge.js` the judge rubric for each agent and the judge call.
- `run.js` the runner and report.
- `agents.js` the three agents, used by the runner and by `prompts-doc.js`, which writes `docs/PROMPTS.md`.

`npm test` runs the runner against a fake Claude client, so it never spends credit, and fails if `docs/PROMPTS.md` no longer matches the prompts in `server/src`. After changing a prompt, run `npm run prompts` to update the doc.
