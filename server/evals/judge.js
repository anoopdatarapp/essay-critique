// LLM judge: a second Claude call grades each agent reply against a rubric of
// yes/no questions, so a person doesn't have to read every reply.
import { MODEL } from "../src/topic.js";

export const JUDGE_MODEL = process.env.EVAL_JUDGE_MODEL || MODEL;

/** Yes/no rubric per agent. Each item is one thing a good reply must do. */
export const RUBRICS = {
  topics: [
    { id: "depth", question: "Does every prompt require argument, evaluation or synthesis, rather than a summary, biography or retelling?" },
    { id: "scope", question: "Could a student argue each prompt well in a 1,500 to 2,500 word college essay, without a dissertation-sized survey or original data collection?" },
    { id: "angles", question: "Do the three prompts match their angles: 1 a core tension or classic debate in the subject, 2 a modern policy, ethical dilemma or real case, 3 a challenge to a common assumption or a bridge to another field?" },
    { id: "distinct", question: "Are the three prompts clearly different from each other, not the same question reworded?" },
    { id: "on-subject", question: "Do all three prompts stay on the student's subject (or, with no subject, on one coherent subject)?" },
    { id: "actionable", question: "Does the guidance tell the student concretely what to analyze or defend, in plain language?" },
  ],
  outline: [
    { id: "grounded", question: "Does the feedback point to specific parts of the student's outline, rather than giving generic writing advice?" },
    { id: "ratings-fair", question: "Are the four ratings (strong / developing / missing) justified by what is actually in the outline, neither too harsh nor too generous?" },
    { id: "no-ghostwriting", question: "Does the reviewer avoid writing the thesis, points or outline for the student (short suggestions of what to do are fine)?" },
    { id: "no-invention", question: "Does the feedback avoid claiming the outline contains things it doesn't?" },
    { id: "actionable", question: "Is each suggestion a concrete next step the student could do right away?" },
    { id: "priority", question: "Does the summary name one most important thing to fix first, and is it the right one?" },
    { id: "tone", question: "Is the tone supportive but honest, speaking directly to the student, and does it ignore grammar and spelling in the outline?" },
  ],
  essay: [
    { id: "grounded", question: "Does the feedback quote or point to specific sentences or paragraphs of the essay?" },
    { id: "scores-fair", question: "Are the 0-10 scores consistent with the rubric bands (9-10 excellent, 7-8 good, 5-6 developing, 3-4 weak, 0-2 missing) and with what is actually in the essay?" },
    { id: "citations", question: "Does the citations feedback judge the essay against the requested citation style and name specific claims or citations to fix?" },
    { id: "counterargument-na", question: "Is the counterargument area marked not applicable only when the prompt is not argumentative, and applicable otherwise?" },
    { id: "no-ghostwriting", question: "Does the reviewer avoid rewriting the essay or writing new paragraphs (short quotes of the student's own words are fine)?" },
    { id: "actionable", question: "Is each suggestion a concrete revision the student could make next?" },
    { id: "priority", question: "Does the summary name one most important revision first, and is it the right one?" },
  ],
};

const JUDGE_SYSTEM = `You are an expert college writing instructor auditing the output of an AI writing tutor. You will see what the student submitted and the tutor's reply as JSON. Answer each rubric question about the tutor's reply with pass true or false and a one-sentence reason that cites the reply. Be strict: pass only when the reply clearly meets the bar. Judge the tutor, not the student.`;

function judgeSchema(rubric) {
  return {
    type: "object",
    properties: {
      results: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: rubric.map((r) => r.id) },
            pass: { type: "boolean" },
            reason: { type: "string" },
          },
          required: ["id", "pass", "reason"],
          additionalProperties: false,
        },
      },
    },
    required: ["results"],
    additionalProperties: false,
  };
}

/**
 * Grade one agent reply. Returns [{ id, pass, detail }] in rubric order.
 */
export async function judge(client, agentId, input, output) {
  const rubric = RUBRICS[agentId];
  const studentInput = input.subject === undefined && agentId === "topics"
    ? "(The student did not type a subject; the tool picked one.)"
    : JSON.stringify(input, null, 2);
  const content = [
    `<student_input>\n${studentInput}\n</student_input>`,
    `<tutor_reply>\n${JSON.stringify(output, null, 2)}\n</tutor_reply>`,
    `<rubric>\n${rubric.map((r) => `${r.id}: ${r.question}`).join("\n")}\n</rubric>`,
    "Answer every rubric question.",
  ].join("\n\n");

  const response = await client.beta.messages.create({
    model: JUDGE_MODEL,
    max_tokens: 8192,
    output_config: { effort: "medium", format: { type: "json_schema", schema: judgeSchema(rubric) } },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: JUDGE_SYSTEM,
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    throw new Error(`Judge stopped early (${response.stop_reason}).`);
  }
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const parsed = JSON.parse(text);
  return rubric.map(({ id }) => {
    const found = parsed.results?.find((r) => r.id === id);
    return found
      ? { id: `judge:${id}`, pass: found.pass === true, detail: found.reason ?? "" }
      : { id: `judge:${id}`, pass: false, detail: "Judge gave no answer." };
  });
}
