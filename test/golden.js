// Fingerprints of generated output, so no change to the exercises goes unnoticed.
// For fixed seeds it hashes what every generator, every drill, and the four-part voicer produce, and compares the
// hashes with test/golden.json. A change that alters output on purpose is recorded by running
// `node test/golden.js --update` and adding a CHANGELOG.md line that says how many fingerprints changed.
// Run with `npm test` (or `node test/golden.js`). Exits with an error if any fingerprint differs.
globalThis.window = globalThis;
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("../js/theory.js");
require("../js/harmony.js");
require("../js/generators.js");
require("../js/drills.js");
require("../js/facts.js");
require("../js/levels.js");
require("../js/quiz.js");

const SEEDS = 10;
const goldenPath = path.join(__dirname, "golden.json");
const hash = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);

const current = {};
// every generator with the options each exam item passes it (the same list test/smoke.js runs)
const generatorCalls = AGO_LEVELS.LEVELS.flatMap((level) => level.sections.flatMap((section) => section.items))
  .flatMap((item) => (item.gen ? [item.gen].concat(item.alt || []) : []))
  .concat([
    ["analysis", { level: "ChM" }],
    ["analysis", { level: "CAGO" }],
  ]);
generatorCalls.forEach(([name, options], callIndex) => {
  const outputs = [];
  for (let seed = 1; seed <= SEEDS; seed++)
    outputs.push(Gen.G[name](Theory.rng(seed * 1000 + callIndex), Object.assign({ level: "AAGO" }, options)));
  current["generator " + name + " " + JSON.stringify(options || {})] = hash(outputs);
});
for (const name of Object.keys(Drills.D)) {
  const outputs = [];
  for (let seed = 1; seed <= SEEDS; seed++) outputs.push(Drills.D[name](Theory.rng(seed)));
  current["drill " + name] = hash(outputs);
}
{
  const voicings = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const random = Theory.rng(seed);
    const key = Theory.mkKey("D", 0, seed % 2 ? "major" : "minor");
    const passage = Harmony.makePassage({
      seed: random,
      key,
      phrases: [{ cadence: "HC" }, { cadence: "PAC" }],
      meter: "4/4",
    });
    voicings.push(passage && passage.voicing);
  }
  current["voicer makePassage"] = hash(voicings);
}

if (process.argv.includes("--update")) {
  fs.writeFileSync(goldenPath, JSON.stringify(current, null, 2) + "\n");
  console.log({ fingerprints: Object.keys(current).length, written: "test/golden.json" });
  process.exit(0);
}
const stored = JSON.parse(fs.readFileSync(goldenPath, "utf8"));
const changed = Object.keys(current).filter((k) => stored[k] !== current[k]);
const removed = Object.keys(stored).filter((k) => !(k in current));
console.log({ fingerprints: Object.keys(current).length, changed: changed.length, removed: removed.length });
if (changed.length || removed.length) {
  console.log(changed.concat(removed.map((k) => k + " (removed)")).join("\n"));
  console.log("If this change is intended, run `node test/golden.js --update` and note it in CHANGELOG.md.");
  process.exit(1);
}
