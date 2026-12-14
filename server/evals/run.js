// Runs the real agent prompts on the sample cases and scores the replies.
//   npm run eval --prefix server                       all agents, all cases
//   npm run eval --prefix server -- --agent outline    one agent
//   npm run eval --prefix server -- --case strong      cases with this id
//   npm run eval --prefix server -- --repeat 3         run each case 3 times
//   npm run eval --prefix server -- --no-judge         code checks only (cheaper)
// Needs ANTHROPIC_API_KEY. Writes a report to server/evals/results/.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { AGENTS, recordingClient } from "./agents.js";
import { CASES } from "./cases.js";
import { CHECKS } from "./checks.js";
import { judge } from "./judge.js";

const here = path.dirname(fileURLToPath(import.meta.url));

// Approximate list prices per million tokens, used only for the cost line in the report.
const PRICE = { input: 4, output: 20 };

export async function runEvals(client, { agent, caseId, repeat = 1, useJudge = true, concurrency = 4, log = () => {} } = {}) {
  const jobs = [];
  for (const [agentId, cases] of Object.entries(CASES)) {
    if (agent && agent !== agentId) continue;
    for (const c of cases) {
      if (caseId && caseId !== c.id) continue;
      for (let run = 1; run <= repeat; run++) jobs.push({ agentId, c, run });
    }
  }

  const { client: recorded, calls } = recordingClient(client);
  const results = [];
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const { agentId, c, run } = jobs[next++];
      const label = `${agentId}/${c.id}${repeat > 1 ? ` #${run}` : ""}`;
      const started = Date.now();
      const result = { agent: agentId, case: c.id, run, note: c.note, checks: [], output: null, error: null };
      try {
        result.output = await AGENTS[agentId].run(recorded, c.input);
        result.checks.push(...CHECKS[agentId](result.output, c.expect));
        if (useJudge) result.checks.push(...(await judge(recorded, agentId, c.input, result.output)));
      } catch (err) {
        result.error = err.message;
      }
      result.ms = Date.now() - started;
      results.push(result);
      const passed = result.checks.filter((x) => x.pass).length;
      log(`${result.error ? "ERROR" : `${passed}/${result.checks.length}`}  ${label}${result.error ? `: ${result.error}` : ""}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));

  const order = (r) => `${Object.keys(CASES).indexOf(r.agent)}-${CASES[r.agent].findIndex((c) => c.id === r.case)}-${r.run}`;
  results.sort((a, b) => order(a).localeCompare(order(b), undefined, { numeric: true }));

  const usage = calls.reduce(
    (sum, c) => ({ input: sum.input + (c.usage.input_tokens ?? 0), output: sum.output + (c.usage.output_tokens ?? 0) }),
    { input: 0, output: 0 },
  );
  const cost = (usage.input * PRICE.input + usage.output * PRICE.output) / 1e6;
  return { results, usage, cost, calls: calls.length };
}

export function summarize({ results }) {
  const byAgent = {};
  for (const r of results) {
    const s = (byAgent[r.agent] ??= { cases: 0, errors: 0, checks: 0, passed: 0, judgeChecks: 0, judgePassed: 0 });
    s.cases++;
    if (r.error) s.errors++;
    for (const c of r.checks) {
      const isJudge = c.id.startsWith("judge:");
      s.checks++;
      if (c.pass) s.passed++;
      if (isJudge) {
        s.judgeChecks++;
        if (c.pass) s.judgePassed++;
      }
    }
  }
  return byAgent;
}

const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "–");

export function renderReport(run, { startedAt = new Date() } = {}) {
  const summary = summarize(run);
  const lines = [];
  lines.push(`# Eval run ${startedAt.toISOString()}`);
  lines.push("");
  lines.push(`${run.calls} Claude calls, ${run.usage.input.toLocaleString("en-US")} input and ${run.usage.output.toLocaleString("en-US")} output tokens, about $${run.cost.toFixed(2)}.`);
  lines.push("");
  lines.push("| Agent | Cases | Errors | Code checks passed | Judge checks passed | All checks passed |");
  lines.push("|---|---|---|---|---|---|");
  for (const [agent, s] of Object.entries(summary)) {
    const code = s.checks - s.judgeChecks;
    const codePassed = s.passed - s.judgePassed;
    lines.push(`| ${agent} | ${s.cases} | ${s.errors} | ${pct(codePassed, code)} | ${pct(s.judgePassed, s.judgeChecks)} | ${pct(s.passed, s.checks)} |`);
  }
  lines.push("");
  for (const r of run.results) {
    const failed = r.checks.filter((c) => !c.pass);
    lines.push(`## ${r.agent} / ${r.case}${r.run > 1 ? ` (run ${r.run})` : ""}`);
    lines.push("");
    lines.push(`_${r.note}_`);
    lines.push("");
    if (r.error) {
      lines.push(`**Error:** ${r.error}`);
      lines.push("");
      continue;
    }
    if (r.output?.score !== undefined) lines.push(`Overall score: **${r.output.score}/100**`);
    if (r.output?.criteria) {
      lines.push(`Areas: ${r.output.criteria.map((c) => `${c.id} ${c.rating ?? (c.applicable === false ? "N/A" : c.score)}`).join(", ")}`);
    }
    lines.push(`Passed ${r.checks.length - failed.length} of ${r.checks.length} checks in ${(r.ms / 1000).toFixed(1)}s.`);
    lines.push("");
    if (failed.length) {
      lines.push("Failed:");
      for (const c of failed) lines.push(`- \`${c.id}\` ${c.detail}`);
      lines.push("");
    }
    lines.push("<details><summary>Reply</summary>");
    lines.push("");
    lines.push("```json");
    lines.push(JSON.stringify(r.output, null, 2));
    lines.push("```");
    lines.push("</details>");
    lines.push("");
  }
  return lines.join("\n");
}

function parseArgs(argv) {
  const opts = { useJudge: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--agent") opts.agent = argv[++i];
    else if (a === "--case") opts.caseId = argv[++i];
    else if (a === "--repeat") opts.repeat = Number(argv[++i]);
    else if (a === "--concurrency") opts.concurrency = Number(argv[++i]);
    else if (a === "--no-judge") opts.useJudge = false;
    else throw new Error(`Unknown option ${a}`);
  }
  if (opts.agent && !CASES[opts.agent]) throw new Error(`--agent must be one of ${Object.keys(CASES).join(", ")}`);
  return opts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = new Date();
  const run = await runEvals(new Anthropic(), { ...opts, log: console.log });
  const dir = path.join(here, "results");
  await mkdir(dir, { recursive: true });
  const stamp = startedAt.toISOString().replace(/[:.]/g, "-");
  await writeFile(path.join(dir, `${stamp}.json`), JSON.stringify(run, null, 2));
  await writeFile(path.join(dir, `${stamp}.md`), renderReport(run, { startedAt }));
  console.log("");
  for (const [agent, s] of Object.entries(summarize(run))) {
    console.log(`${agent}: ${s.passed}/${s.checks} checks passed, ${s.errors} errors`);
  }
  console.log(`About $${run.cost.toFixed(2)}. Report: server/evals/results/${stamp}.md`);
  if (run.results.some((r) => r.error)) process.exitCode = 1;
}
