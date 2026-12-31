// Smoke test: every generator, drill, and question loads and is well formed, and everything cites a source.
// Run with `npm test` (or `node test/smoke.js`). Exits with an error on any failure.
globalThis.window = globalThis;
require("../js/theory.js");
require("../js/harmony.js");
require("../js/generators.js");
require("../js/drills.js");
require("../js/facts.js");
require("../js/levels.js");
const { G } = Gen,
  { D } = Drills;
const problems = [];

// every generator, with the options the exam items use, across many seeds
const calls = AGO_LEVELS.LEVELS.flatMap((L) => L.sections.flatMap((s) => s.items))
  .flatMap((it) => (it.gen ? [it.gen].concat(it.alt || []) : []))
  .concat([
    ["analysis", { level: "ChM" }],
    ["analysis", { level: "CAGO" }],
  ]);
let n = 0;
for (let s = 1; s <= 25; s++) {
  for (const [f, o] of calls) {
    n++;
    try {
      const x = G[f](Theory.rng(s * 101 + n), Object.assign({ level: "AAGO" }, o));
      if (!x.title || !x.prompt) throw new Error("no title or prompt");
    } catch (e) {
      problems.push(f + " seed " + s + ": " + e.message);
    }
  }
  for (const f of Object.keys(D)) {
    n++;
    try {
      const x = D[f](Theory.rng(s * 7 + n));
      if (!(x.answer >= 0 && x.choices.length >= 2 && new Set(x.choices).size === x.choices.length))
        throw new Error("bad choices " + JSON.stringify(x.choices));
      if (!x.src || !x.trains) throw new Error("no citation");
    } catch (e) {
      problems.push(f + " seed " + s + ": " + e.message);
    }
  }
}

// the question bank
const ids = new Set();
for (const f of AGO_FACTS) {
  if (ids.has(f.id)) problems.push("duplicate fact id " + f.id);
  ids.add(f.id);
  if (!f.choices.includes(f.answer)) problems.push(f.id + ": answer is not one of the choices");
  if (new Set(f.choices).size !== f.choices.length) problems.push(f.id + ": repeated choice");
  if (!f.src) problems.push(f.id + ": no src");
  // checked, when present, records who checked the answer against the source and when: "YYYY-MM-DD, <who>"
  if (f.checked !== undefined && !/^\d{4}-\d{2}-\d{2}, \S/.test(f.checked))
    problems.push(f.id + ': checked should read "YYYY-MM-DD, <who>", not ' + JSON.stringify(f.checked));
  // crossChecked records a check against a source other than src: "YYYY-MM-DD, <who>, against <source>"
  if (f.crossChecked !== undefined && !/^\d{4}-\d{2}-\d{2}, [^,]+, against \S/.test(f.crossChecked))
    problems.push(
      f.id + ': crossChecked should read "YYYY-MM-DD, <who>, against <source>", not ' + JSON.stringify(f.crossChecked),
    );
}
const topics = new Set(AGO_FACTS.map((f) => f.topic));
for (const [L, mix] of Object.entries(AGO_LEVELS.DAILY)) {
  if (!mix) continue; // no daily quiz for this level (SPC)
  for (const [t] of mix.facts)
    if (!topics.has(t)) problems.push("DAILY." + L + " uses topic " + t + ", which has no questions");
  for (const [d] of mix.drills) if (!D[d]) problems.push("DAILY." + L + " uses drill " + d + ", which doesn't exist");
}

// a level's quiz asks only drills that train one of that level's written or ear items, as each drill's `trains` names
// them ("CAGO C9; AAGO A10 (dictation)": level, then item ids)
const quizKinds = new Set(["ear", "written", "knowledge"]);
for (const level of AGO_LEVELS.LEVELS) {
  const mix = AGO_LEVELS.DAILY[level.id];
  if (!mix) continue;
  const quizItems = new Set(
    level.sections.flatMap((section) =>
      section.items.filter((item) => quizKinds.has(item.kind)).map((item) => item.id),
    ),
  );
  for (const [drillName] of mix.drills) {
    if (!D[drillName]) continue;
    const trains = D[drillName](Theory.rng(1)).trains.replace(/\([^)]*\)/g, "");
    const named = trains
      .split(";")
      .map((part) => part.trim().split(/[\s,]+/))
      .filter(([levelId]) => levelId === level.id)
      .flatMap(([, ...itemIds]) => itemIds);
    if (!named.some((itemId) => quizItems.has(itemId)))
      problems.push(
        "DAILY." + level.id + " uses drill " + drillName + ", which trains none of its written or ear items",
      );
  }
}

// every question can be reached: its topic is in some level's daily quiz or some exam item's practice questions
const reachable = new Set(
  Object.values(AGO_LEVELS.DAILY)
    .filter(Boolean)
    .flatMap((mix) => mix.facts.map(([topic]) => topic))
    .concat(
      AGO_LEVELS.LEVELS.flatMap((level) => level.sections.flatMap((s) => s.items.flatMap((item) => item.topics || []))),
    ),
);
for (const topic of topics) if (!reachable.has(topic)) problems.push("no quiz or exam item uses the topic " + topic);

// the counts the README and index.html give readers match the app
{
  const fs = require("fs");
  const path = require("path");
  const readme = fs.readFileSync(path.join(__dirname, "../README.md"), "utf8");
  const indexHtml = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  const items = AGO_LEVELS.LEVELS.flatMap((level) => level.sections.flatMap((section) => section.items));
  const generated = items.filter((item) => item.gen).length;
  const expect = (text, file, what) => {
    if (!text) problems.push(file + " no longer states " + what + "; update this check");
  };
  const bank = readme.match(/a bank of (\d+) knowledge questions/);
  expect(bank, "README.md", "the size of the question bank");
  if (bank && +bank[1] !== AGO_FACTS.length)
    problems.push("README.md says " + bank[1] + " knowledge questions; js/facts.js has " + AGO_FACTS.length);
  const readmeItems = readme.match(/For the (\d+) items that can be generated/);
  expect(readmeItems, "README.md", "how many items can be generated");
  if (readmeItems && +readmeItems[1] !== generated)
    problems.push("README.md says " + readmeItems[1] + " generated items; js/levels.js has " + generated);
  const tagline = indexHtml.match(/exercises for (\d+) of the (\d+) items/);
  expect(tagline, "index.html", "how many items can be generated");
  if (tagline && (+tagline[1] !== generated || +tagline[2] !== items.length))
    problems.push(
      "index.html says " +
        tagline[1] +
        " of " +
        tagline[2] +
        " items; js/levels.js has " +
        generated +
        " of " +
        items.length,
    );
  const quizLength = readme.match(/a daily quiz of (\d+) questions/);
  const appQuizLength = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8").match(/const QUIZ_LEN = (\d+);/);
  expect(quizLength, "README.md", "the quiz length");
  if (quizLength && appQuizLength && quizLength[1] !== appQuizLength[1])
    problems.push("README.md says " + quizLength[1] + " questions a quiz; js/app.js has " + appQuizLength[1]);
  // how many of the AAGO quiz's questions (registration, organ repertoire, theory, fugue) were checked against free sources, and how many are unchecked
  const aagoTopics = AGO_FACTS.filter((f) => ["registration", "organ-rep", "theory", "fugue"].includes(f.topic));
  const crossCount = readme.match(/so (\d+) of the (\d+) questions the AAGO quiz uses/);
  expect(crossCount, "README.md", "how many AAGO questions were checked against free sources");
  if (crossCount) {
    const crossChecked = aagoTopics.filter((f) => f.crossChecked).length;
    if (+crossCount[1] !== crossChecked || +crossCount[2] !== aagoTopics.length)
      problems.push(
        "README.md says " +
          crossCount[1] +
          " of " +
          crossCount[2] +
          "; js/facts.js has " +
          crossChecked +
          " of " +
          aagoTopics.length,
      );
  }
  const uncheckedCount = readme.match(/The other (\d+) questions, including/);
  const unchecked = AGO_FACTS.filter((f) => !f.checked && !f.crossChecked).length;
  expect(uncheckedCount, "README.md", "how many questions are unchecked");
  if (uncheckedCount && +uncheckedCount[1] !== unchecked)
    problems.push("README.md says " + uncheckedCount[1] + " questions are unchecked; js/facts.js has " + unchecked);
}

// every level links its AGO resources page and says who may take it
for (const L of AGO_LEVELS.LEVELS) if (!L.eligibility) problems.push(L.id + " has no eligibility");
for (const L of AGO_LEVELS.LEVELS)
  if (!/^https:\/\//.test(L.agoPage || "")) problems.push(L.id + " has no agoPage link");

// the exam dates, fees, and pass marks name where they come from and when they were last checked there
if (!AGO_LEVELS.REQUIREMENTS.logistics) problems.push("REQUIREMENTS.logistics names no source for dates and fees");
if (!/^\d{4}-\d{2}-\d{2}, \S/.test(AGO_LEVELS.REQUIREMENTS.logisticsChecked || ""))
  problems.push('REQUIREMENTS.logisticsChecked should read "YYYY-MM-DD, <who>, ..."');

// CAGO C13 is "a short binary or ternary piece": every CAGO analysis piece records one of those forms and a source,
// and the generator picks only from that list.
const binaryOrTernary = /^(rounded binary|binary|ternary|compound ternary)$/;
for (const entry of Gen.BINARY_TERNARY_PIECES)
  if (!binaryOrTernary.test(entry.form) || !/^https:\/\//.test(entry.src.split(", ").pop()))
    problems.push("CAGO analysis piece without a binary or ternary form and a source: " + JSON.stringify(entry));
const cagoPieces = new Set(Gen.BINARY_TERNARY_PIECES.map((entry) => entry.piece));
for (let s = 1; s <= 200; s++) {
  const prompt = G.analysis(Theory.rng(s), { level: "CAGO" }).prompt;
  const named = prompt.match(/^Use a score of (.*) \(IMSLP/)[1];
  if (!cagoPieces.has(named)) problems.push("CAGO analysis seed " + s + " picked " + named);
}

// every generator cites the rules it applies
for (const k of Object.keys(G)) if (!Gen.SRC[k]) problems.push("generator " + k + " has no entry in Gen.SRC");

console.log({ generated: n, facts: AGO_FACTS.length, problems: problems.length });
if (problems.length) {
  console.log(problems.slice(0, 20).join("\n"));
  process.exit(1);
}
