// Checks the code can score on its own, without a judge. Each returns
// [{ id, pass, detail }]. The output passed in is what the server returns.

const words = (s) => (s ?? "").trim().split(/\s+/).filter(Boolean).length;

function check(id, pass, detail = "") {
  return { id, pass: Boolean(pass), detail };
}

export function checkTopics(output, expect = {}) {
  const topics = output.topics ?? output;
  const results = [];
  results.push(check("three-angles", topics.length === 3, `${topics.length} topics`));
  topics.forEach((t, i) => {
    const n = i + 1;
    results.push(check(`q${n}-is-question`, /\?\s*$/.test(t.question), t.question));
    results.push(check(`q${n}-question-length`, words(t.question) <= 35, `${words(t.question)} words (max 35)`));
    results.push(check(`q${n}-guidance-length`, words(t.guidance) > 0 && words(t.guidance) <= 50, `${words(t.guidance)} words (max 50)`));
  });
  const distinct = new Set(topics.map((t) => t.question.toLowerCase())).size === topics.length;
  results.push(check("distinct-questions", distinct));
  if (expect.mentionsAny) {
    const terms = expect.mentionsAny.map((t) => t.toLowerCase());
    topics.forEach((t, i) => {
      const text = `${t.question} ${t.guidance}`.toLowerCase();
      results.push(check(`q${i + 1}-on-subject`, terms.some((term) => text.includes(term)), `looks for: ${expect.mentionsAny.join(", ")}`));
    });
  }
  return results;
}

export function checkOutline(output, expect = {}) {
  const results = [];
  results.push(check("has-summary", words(output.summary) > 0));
  for (const c of output.criteria) {
    results.push(check(`${c.id}-suggestion-length`, words(c.suggestion) > 0 && words(c.suggestion) <= 30, `${words(c.suggestion)} words (max 30)`));
  }
  for (const [id, allowed] of Object.entries(expect.ratings ?? {})) {
    const got = output.criteria.find((c) => c.id === id)?.rating;
    results.push(check(`${id}-rating`, allowed.includes(got), `got ${got}, expected ${allowed.join(" or ")}`));
  }
  if (expect.maxMissing !== undefined) {
    const missing = output.criteria.filter((c) => c.rating === "missing").length;
    results.push(check("missing-count", missing <= expect.maxMissing, `${missing} missing (max ${expect.maxMissing})`));
  }
  return results;
}

export function checkEssay(output, expect = {}) {
  const results = [];
  results.push(check("has-summary", words(output.summary) > 0));
  for (const c of output.criteria) {
    results.push(check(`${c.id}-suggestion-length`, words(c.suggestion) > 0 && words(c.suggestion) <= 35, `${words(c.suggestion)} words (max 35)`));
  }
  if (expect.scoreRange) {
    const [lo, hi] = expect.scoreRange;
    results.push(check("overall-score", output.score >= lo && output.score <= hi, `got ${output.score}, expected ${lo} to ${hi}`));
  }
  for (const [id, min] of Object.entries(expect.minCriterion ?? {})) {
    const got = output.criteria.find((c) => c.id === id)?.score;
    results.push(check(`${id}-min`, got >= min, `got ${got}, expected at least ${min}`));
  }
  for (const [id, max] of Object.entries(expect.maxCriterion ?? {})) {
    const got = output.criteria.find((c) => c.id === id)?.score;
    results.push(check(`${id}-max`, got <= max, `got ${got}, expected at most ${max}`));
  }
  return results;
}

export const CHECKS = { topics: checkTopics, outline: checkOutline, essay: checkEssay };
