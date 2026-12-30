// Checks 200 voiced four-part passages against the voice-leading rules the README says the voicer enforces:
// no parallel 5ths or octaves, no hidden 5ths or octaves in the outer voices with a soprano leap, no augmented
// melodic intervals, leading tones rise in the outer voices, chord 7ths resolve down by step, no doubled leading
// tone or 7th, no voice crossing or overlap, and upper voices within an octave of each other. Also fails on any
// passage that could not be voiced.
// The checks are written here from the rules, without calling harmony.js's own checks, so a mistake in those
// shows up as a failure. They read only each chord's spelling (tones, inversion, degree) from the passage.
// Run with `npm test` (or `node test/check_voicing.js`). Exits with an error on any failure.
const T = require("../js/theory.js");
const H = require("../js/harmony.js");

const midiOf = T.midi;
const letterSteps = (from, to) => T.dia(to) - T.dia(from);
// same pitch class, enharmonics included; works for notes and for pitch classes without an octave
const sameClass = (x, y) => T.pcOf(x) === T.pcOf(y);
const VOICE = ["bass", "tenor", "alto", "soprano"];

const failures = {};
function fail(kind, message) {
  (failures[kind] = failures[kind] || []).push(message);
}
let unvoiced = 0;

// the leading tone of a chord's key: a semitone below the tonic, on the letter below it
function leadingToneOf(key) {
  const letter = (key.t.L + 6) % 7;
  const tonicMidi = midiOf({ L: key.t.L, a: key.t.a, o: 4 });
  const plain = midiOf({ L: letter, a: 0, o: letter > key.t.L ? 3 : 4 });
  return { L: letter, a: tonicMidi - 1 - plain };
}
// dominant-function chords in their own key (V, V7, vii°, vii°7), not applied dominants
const isDominantFunction = (chord) => !chord.sec && (chord.deg === 4 || chord.deg === 6);

for (let s = 1; s <= 200; s++) {
  const r = T.rng(s);
  const mode = r.pick(["major", "minor"]);
  const keyChoice = r.pick(T.KEY_LIST[mode]);
  const key = T.mkKey(keyChoice[0], keyChoice[1], mode);
  const passage = H.makePassage({
    seed: r,
    key,
    phrases: [{ cadence: "HC" }, { cadence: "PAC" }],
    meter: r.pick(["4/4", "3/4", "6/8"]),
  });
  if (!passage) {
    unvoiced++;
    console.log("could not voice a passage in", T.keyName(key));
    continue;
  }
  const { voicing, chords } = passage;
  for (let i = 0; i < voicing.length; i++) {
    const notes = voicing[i];
    const where = "seed " + s + " chord " + i + " (" + T.keyName(key) + ", " + chords[i].sym + ")";
    // order and spacing within the chord
    for (let v = 1; v < 4; v++)
      if (midiOf(notes[v]) <= midiOf(notes[v - 1]))
        fail("crossing", where + ": " + VOICE[v] + " not above " + VOICE[v - 1]);
    if (midiOf(notes[3]) - midiOf(notes[2]) > 12)
      fail("spacing", where + ": soprano and alto more than an octave apart");
    if (midiOf(notes[2]) - midiOf(notes[1]) > 12) fail("spacing", where + ": alto and tenor more than an octave apart");
    // doubling
    const chord = chords[i];
    const count = (pc) => notes.filter((n) => sameClass(n, pc)).length;
    if (isDominantFunction(chord) && count(leadingToneOf(chord.key)) > 1) fail("doubled leading tone", where);
    if (chord.seventh && count(chord.tones[3]) > 1) fail("doubled 7th", where);

    if (i === 0) continue;
    const prev = voicing[i - 1],
      prevChord = chords[i - 1];
    for (let v = 0; v < 4; v++) {
      const semitones = midiOf(notes[v]) - midiOf(prev[v]);
      const steps = Math.abs(letterSteps(prev[v], notes[v]));
      const size = Math.abs(semitones);
      // augmented 2nd (1 letter, 3 semitones), 3rd (2, 5), 4th (3, 6) and 5th (4, 8)
      if (
        (steps === 1 && size === 3) ||
        (steps === 2 && size === 5) ||
        (steps === 3 && size === 6) ||
        (steps === 4 && size === 8)
      )
        fail("augmented melodic interval", where + ": " + VOICE[v]);
      // overlap: no voice moves past where its neighbor just was
      if (v < 3 && midiOf(notes[v]) >= midiOf(prev[v + 1]))
        fail("overlap", where + ": " + VOICE[v] + " above the old " + VOICE[v + 1]);
      if (v > 0 && midiOf(notes[v]) <= midiOf(prev[v - 1]))
        fail("overlap", where + ": " + VOICE[v] + " below the old " + VOICE[v - 1]);
      // parallel 5ths and octaves, counted in semitones
      for (let w = v + 1; w < 4; w++) {
        const before = (((midiOf(prev[w]) - midiOf(prev[v])) % 12) + 12) % 12,
          after = (((midiOf(notes[w]) - midiOf(notes[v])) % 12) + 12) % 12;
        const moved = midiOf(prev[v]) !== midiOf(notes[v]) || midiOf(prev[w]) !== midiOf(notes[w]);
        if (moved && before === after && (after === 0 || after === 7))
          fail("parallels", where + ": " + VOICE[v] + "/" + VOICE[w]);
      }
    }
    // hidden 5ths and octaves: outer voices move the same way into a perfect interval while the soprano leaps
    const bassMove = midiOf(notes[0]) - midiOf(prev[0]),
      sopranoMove = midiOf(notes[3]) - midiOf(prev[3]);
    const outer = (((midiOf(notes[3]) - midiOf(notes[0])) % 12) + 12) % 12;
    if (
      (outer === 0 || outer === 7) &&
      bassMove !== 0 &&
      Math.sign(bassMove) === Math.sign(sopranoMove) &&
      Math.abs(sopranoMove) > 2
    )
      fail("hidden 5th/8ve", where);
    // a leading tone in an outer voice rises a semitone when a dominant goes to its tonic
    const goesToTonic =
      isDominantFunction(prevChord) && !chord.sec && chord.deg === 0 && sameClass(chord.key.t, prevChord.key.t);
    if (goesToTonic)
      for (const v of [0, 3])
        if (sameClass(prev[v], leadingToneOf(prevChord.key)) && midiOf(notes[v]) - midiOf(prev[v]) !== 1)
          fail("leading tone", where + ": " + VOICE[v] + " leading tone does not rise to the tonic");
    // a chord 7th resolves down by step, unless the next chord keeps the same root
    if (prevChord.seventh && !sameClass(chord.root, prevChord.root))
      for (let v = 0; v < 4; v++)
        if (sameClass(prev[v], prevChord.tones[3])) {
          const move = midiOf(notes[v]) - midiOf(prev[v]);
          if (move !== -1 && move !== -2) fail("unresolved 7th", where + ": " + VOICE[v]);
        }
  }
}
const kinds = Object.keys(failures);
console.log({ passages: 200, unvoiced, failures: Object.fromEntries(kinds.map((k) => [k, failures[k].length])) });
for (const k of kinds) console.log("\n" + k + ":\n  " + failures[k].slice(0, 5).join("\n  "));
if (kinds.length || unvoiced) process.exit(1);
