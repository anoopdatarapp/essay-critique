// Sample inputs for the evals. Each case says what a good reply must look like:
// `expect` holds checks the code can score on its own, and every case is also
// graded by the judge rubric for its agent (see judge.js).
//
// To add a case, copy one and change the input. Keep expectations loose
// enough that a good tutor could reasonably land anywhere inside them.

const ATHLETES = {
  topic: "Should college athletes be paid beyond their scholarships?",
  guidance: "Take a clear position and defend it against the strongest objection.",
};

const STRONG_OUTLINE = `Thesis: Colleges should pay revenue-sport athletes a share of media income, because scholarships no longer match the value athletes create and the amateur model mostly protects schools, not students.

Intro: hook with the 2024 House v. NCAA settlement; context on the $1B+ March Madness TV deal.

1. Athletes create value that scholarships don't cover
 - Evidence: Big Ten media deal (~$7B over 7 years); full cost of attendance gap (NCAA data)
 - Analysis: the gap shows the scholarship isn't a fair wage for the revenue produced

2. "Amateurism" protects institutions more than education
 - Evidence: NCAA v. Alston (2021), Kavanaugh concurrence
 - Analysis: the Court found the rules restrain trade; education benefits are a cover story

3. Pay can be designed to protect academics
 - Evidence: trust-fund models paid out at graduation (proposal by economist Andy Schwarz)
 - Analysis: ties money to finishing a degree

Counterargument: paying athletes would kill Title IX compliance and non-revenue sports.
Rebuttal: revenue sharing can be pooled across men's and women's teams; Alston already allows education payments without collapse.

Conclusion: the real question isn't whether athletes are paid, but whether the system admits it; tie back to fairness and education.`;

const STRONG_ESSAY = `In 2021, the Supreme Court ruled unanimously in NCAA v. Alston that the NCAA's limits on education-related benefits violated antitrust law. Justice Kavanaugh went further, writing that "the NCAA is not above the law" and that its business model "would be flatly illegal in almost any other industry" (Alston 2167). That line captures the problem: college sports now earn billions, yet the athletes who produce that value are told a scholarship is payment enough. Colleges should pay revenue-sport athletes a share of media income, because scholarships no longer match the value athletes create, and the "amateur" model mostly protects institutions rather than students.

First, athletes in football and men's basketball create far more value than a scholarship returns. The Big Ten's current media agreement is worth roughly seven billion dollars over seven years (Ourand). Even a full scholarship leaves a gap between its value and the cost of attendance that the NCAA itself has acknowledged for years. When a single conference earns a billion dollars a year from games played by unpaid athletes, the scholarship looks less like a fair exchange and more like a discount on labor.

Second, the defense of amateurism has shifted from protecting education to protecting budgets. In Alston, the Court found that the NCAA's rules restrained trade and that the association had not shown they were needed to keep fans interested (Alston 2163). If amateurism were essential to the product, the record would show it; instead, fan interest has grown as athletes have gained name, image, and likeness rights. The rules preserve the money flowing to coaches and facilities, not the classroom.

Critics argue that paying athletes would gut Title IX compliance and force schools to cut women's and non-revenue sports. This concern is serious, but it assumes pay must come from each team's own revenue. A pooled model, in which a fixed share of media income is divided across men's and women's programs, would keep schools compliant while rewarding the athletes who generate the revenue. Payments could also be held in trust until graduation, tying compensation to finishing a degree (Schwarz).

The question is no longer whether college athletes are paid, since NIL deals already pay many of them, but whether the system will admit it and design pay fairly. A revenue share that rewards both performance and graduation would honor the educational mission that amateurism only claims to protect.

Works Cited
National Collegiate Athletic Association v. Alston. 594 U.S. 69. Supreme Court of the United States. 2021.
Ourand, John. "Big Ten Completes Media Rights Deals Worth More Than $7 Billion." Sports Business Journal, 18 Aug. 2022.
Schwarz, Andy. "The Case for Paying College Athletes." Journal of Sports Economics, 2019.`;

const WEAK_ESSAY = `College athletes should get paid because they work really hard. Everyone knows that college sports make a lot of money, like billions of dollars every year. The coaches make millions too which is not fair at all.

Athletes have to practice like 40 hours a week and they don't have time for a job. Most of them are poor and their families need money. Also alot of them get injured and then they have nothing.

Some people say they already get scholarships but scholarships aren't enough. Studies show that most athletes are food insecure. Basically the NCAA is greedy and they should share.

In conclusion college athletes should be paid because they work hard and make money for the school and it's the right thing to do.`;

export const CASES = {
  topics: [
    {
      id: "broad-subject",
      note: "A broad subject should be narrowed to a specific corner for each angle.",
      input: { subject: "climate change" },
    },
    {
      id: "specific-question",
      note: "A specific question should keep all three prompts close to it.",
      input: { subject: "Should college athletes be paid?" },
      expect: { mentionsAny: ["athlete", "college sport", "NCAA", "student-athlete"] },
    },
    {
      id: "narrow-text",
      note: "A single primary text.",
      input: { subject: "Federalist No. 10" },
      expect: { mentionsAny: ["Federalist", "faction", "Madison"] },
    },
    {
      id: "no-subject",
      note: "No subject typed: the server picks a subject area (the runner fixes it to philosophy).",
      input: {},
    },
  ],

  outline: [
    {
      id: "strong",
      note: "A complete, well-planned outline. Should be mostly strong.",
      input: { ...ATHLETES, outline: STRONG_OUTLINE },
      expect: {
        ratings: { thesis: ["strong"], body: ["strong", "developing"], evidence: ["strong", "developing"], completeness: ["strong", "developing"] },
        maxMissing: 0,
      },
    },
    {
      id: "no-thesis",
      note: "A list of topics with no claim.",
      input: {
        ...ATHLETES,
        outline: "Intro\n1. History of the NCAA\n2. How much money college sports make\n3. NIL deals\nConclusion",
      },
      expect: { ratings: { thesis: ["missing", "developing"], evidence: ["missing", "developing"] } },
    },
    {
      id: "fact-thesis",
      note: "The 'thesis' is a fact, not an arguable claim.",
      input: {
        ...ATHLETES,
        outline:
          "Thesis: College sports earn billions of dollars every year.\n1. March Madness TV deal\n - $1.1B per year\n2. Football bowl games\n - big sponsors\n3. Coaches' salaries\n - highest paid public employees\nConclusion: college sports are a big business.",
      },
      expect: { ratings: { thesis: ["missing", "developing"] } },
    },
    {
      id: "no-evidence",
      note: "Clear thesis and points, but no evidence planned.",
      input: {
        ...ATHLETES,
        outline:
          "Thesis: Colleges should pay athletes because they earn the money, the rules are unfair, and pay would help students.\n1. Athletes earn the money\n2. The rules are unfair\n3. Pay would help students\nConclusion",
      },
      expect: { ratings: { evidence: ["missing", "developing"], thesis: ["strong", "developing"] } },
    },
    {
      id: "off-topic",
      note: "Outline is about a different subject than the prompt.",
      input: {
        ...ATHLETES,
        outline:
          "Thesis: Social media harms teenagers' mental health more than it helps them connect.\n1. Rising anxiety rates since 2012 (Haidt)\n2. Comparison culture on Instagram\n3. Counter: online communities for isolated teens\nConclusion",
      },
      expect: { ratings: { thesis: ["missing", "developing"] } },
    },
  ],

  essay: [
    {
      id: "strong",
      note: "Argued, cited (MLA), with counterargument. Should score well.",
      input: { ...ATHLETES, outline: STRONG_OUTLINE, citationStyle: "MLA", essay: STRONG_ESSAY },
      expect: { scoreRange: [70, 100], minCriterion: { thesis: 7 } },
    },
    {
      id: "weak",
      note: "Unsupported claims, no sources, informal, no real counterargument.",
      input: { ...ATHLETES, citationStyle: "MLA", essay: WEAK_ESSAY },
      expect: { scoreRange: [0, 65], maxCriterion: { citations: 5, evidence: 6 } },
    },
    {
      id: "wrong-style",
      note: "Strong essay graded against APA when it is written in MLA: citations should lose points.",
      input: { ...ATHLETES, outline: STRONG_OUTLINE, citationStyle: "APA", essay: STRONG_ESSAY },
      expect: { maxCriterion: { citations: 7 } },
    },
    {
      id: "explanatory",
      note: "Explanatory prompt: a counterargument isn't expected, so it may be N/A.",
      input: {
        topic: "Explain how the 2021 NCAA v. Alston decision changed college sports.",
        guidance: "Explain the ruling and its effects; you don't need to take a side.",
        citationStyle: "MLA",
        essay: STRONG_ESSAY.split("\n\n").slice(0, 3).join("\n\n"),
      },
      expect: {},
    },
  ],
};
