/* Auto-graded drill generators for the daily quiz. Each returns
 * { topic, kind, q, choices, answer, explain, abc?, audio? } with the correct choice at index `answer`. */
(function (root) {
  "use strict";
  const T = root.Theory,
    H = root.Harmony,
    Gen = root.Gen;

  function multipleChoice(r, correct, distractors, count) {
    const pool = [];
    const seen = new Set([correct]);
    for (const distractor of distractors)
      if (!seen.has(distractor)) {
        seen.add(distractor);
        pool.push(distractor);
      }
    const choices = r.shuffle([correct].concat(r.shuffle(pool).slice(0, (count || 4) - 1)));
    return { choices, answer: choices.indexOf(correct) };
  }
  const oneNote = (key, n, clef, extra) =>
    H.renderABC(
      Object.assign(
        { key, meter: "none", staves: [{ clef: clef || "treble", voices: [{ id: "X", events: [{ n, dur: 4 }] }] }] },
        extra || {},
      ),
    );
  const D = {};

  D.keySignature = function (r) {
    const mode = r.pick(["major", "minor"]);
    const [letter, alteration] = r.pick(T.KEY_LIST[mode]);
    const key = T.mkKey(letter, alteration, mode);
    const abc = "X:1\nM:none\nL:1/4\nK:" + H.abcKey(key) + "\nx4|]\n";
    const correct = T.keyShort(key);
    const others = T.KEY_LIST[mode]
      .map(([otherLetter, otherAlteration]) => T.keyShort(T.mkKey(otherLetter, otherAlteration, mode)))
      .filter((keyName) => keyName !== correct);
    const choiceSet = multipleChoice(r, correct, others);
    return {
      topic: "theory",
      kind: "Key signatures",
      q: "Which " + mode + " key has this signature?",
      abc,
      ...choiceSet,
      explain: correct + " has " + Math.abs(T.sigCount(key)) + (T.sigCount(key) >= 0 ? " sharp(s)." : " flat(s)."),
    };
  };

  D.interval = function (r) {
    const names = ["m2", "M2", "m3", "M3", "P4", "A4", "d5", "P5", "m6", "M6", "m7", "M7"];
    for (;;) {
      const low = { L: r.int(7), a: r.pick([0, 0, 0, 1, -1]), o: 4 };
      const intervalName = r.pick(names);
      const [ds, ss] = T.INTERVALS[intervalName];
      const high = T.transposeNote(low, ds, ss);
      if (Math.abs(high.a) > 1) continue;
      const key = T.mkKey("C", 0, "major");
      const abc = H.renderABC({
        key,
        meter: "none",
        staves: [
          {
            clef: "treble",
            voices: [
              {
                id: "X",
                events: [
                  { n: low, dur: 4 },
                  { n: high, dur: 4 },
                ],
              },
            ],
          },
        ],
      });
      const choiceSet = multipleChoice(
        r,
        T.INTERVAL_NAMES[intervalName],
        names.map((x) => T.INTERVAL_NAMES[x]),
      );
      return {
        topic: "theory",
        kind: "Intervals",
        q: "Name the interval.",
        abc,
        ...choiceSet,
        explain: T.name(low) + " up to " + T.name(high) + " is a " + T.INTERVAL_NAMES[intervalName] + ".",
      };
    }
  };

  D.figuredToRoman = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.45 });
    const passage = Gen.passage(r, key, [{ cadence: r.pick(["PAC", "HC", "DC"]) }], "4/4");
    const candidates = passage.chords.filter((c) => c.key === key);
    const chord = r.pick(candidates);
    const chordIndex = passage.chords.indexOf(chord);
    const bass = passage.voicing[chordIndex][0];
    const figs = H.figures(chord, bass, T.keySig(key));
    const abc = H.renderABC({
      key,
      meter: "none",
      staves: [
        { clef: "bass", voices: [{ id: "B", events: [{ n: bass, dur: 4, ann: figs.length ? figs : ["(none)"] }] }] },
      ],
    });
    const pool = [
      "I",
      "I6",
      "I64",
      "ii",
      "ii6",
      "ii65",
      "IV",
      "IV6",
      "V",
      "V6",
      "V7",
      "V65",
      "V43",
      "V42",
      "vi",
      "vii°6",
      "iii",
    ].map((s) => H.modeSym(s, key.mode));
    const choiceSet = multipleChoice(r, chord.sym, pool);
    return {
      topic: "theory",
      kind: "Figured bass",
      q: "In " + T.keyShort(key) + ", which chord do this bass note and figure indicate?",
      abc,
      ...choiceSet,
      explain:
        "Bass " +
        T.name(bass) +
        (figs.length ? " with " + figs.join("/") : " with no figure (root-position triad)") +
        " = " +
        chord.sym +
        ": " +
        chord.tones.map(T.pcName).join("–") +
        ".",
    };
  };

  D.clefReading = function (r) {
    const clef = r.pick([
      ["alto", "alto"],
      ["tenor", "tenor"],
      ["alto1", "soprano"],
    ]);
    const key = T.mkKey("C", 0, "major");
    const base = clef[0] === "alto1" ? 4 * 7 : clef[0] === "alto" ? 3 * 7 + 3 : 3 * 7 + 1;
    const step = base + r.int(10);
    const n = T.fromDia(step, 0);
    const abc = oneNote(key, n, clef[0]);
    const correct = T.name(n, true);
    const others = [-2, -1, 1, 2, 7, -7].map((offset) => T.name(T.fromDia(step + offset, 0), true));
    const choiceSet = multipleChoice(r, correct, others);
    return {
      topic: "theory",
      kind: "C clefs",
      q: "Name this note in the " + clef[1] + " clef (middle C = C4).",
      abc,
      ...choiceSet,
      explain:
        "In the " +
        clef[1] +
        " clef, middle C sits on the " +
        (clef[0] === "alto1" ? "bottom line" : clef[0] === "alto" ? "middle line" : "fourth line") +
        ".",
    };
  };

  D.transposeKey = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.3 });
    const opts = [
      ["up a major 2nd", 2],
      ["down a minor 2nd", -1],
      ["up a minor 2nd", 1],
      ["down a major 2nd", -2],
      ["up a minor 3rd", 3],
      ["down a major 3rd", -4],
    ];
    const [label, semis] = r.pick(opts);
    const transposed = Gen.transposeChoice(key, semis);
    const correct = T.keyShort(transposed.k);
    const others = [-2, -1, 1, 2, 3, -3]
      .filter((offset) => offset !== semis)
      .map((offset) => T.keyShort(Gen.transposeChoice(key, offset).k));
    const choiceSet = multipleChoice(r, correct, others);
    return {
      topic: "theory",
      kind: "Transposition",
      q: "A passage in " + T.keyShort(key) + " is transposed " + label + ". What is the new key?",
      ...choiceSet,
      explain:
        correct +
        " (" +
        Math.abs(T.sigCount(transposed.k)) +
        " accidental" +
        (Math.abs(T.sigCount(transposed.k)) === 1 ? "" : "s") +
        " in the signature).",
    };
  };

  D.keyRelations = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 5 });
    const relation = r.pick(["dominant", "subdominant", "relative"]);
    const target =
      relation === "dominant"
        ? T.dominantKey(key)
        : relation === "subdominant"
          ? T.subdominantKey(key)
          : key.mode === "major"
            ? T.relMinor(key)
            : T.relMajor(key);
    const correct = T.keyShort(target);
    const others = [
      T.dominantKey(key),
      T.subdominantKey(key),
      key.mode === "major" ? T.relMinor(key) : T.relMajor(key),
      T.transposeKey(key, 1, 2),
      T.transposeKey(target, 0, 0),
    ]
      .map((k) => T.keyShort(k))
      .concat([T.keyShort({ t: target.t, mode: target.mode === "major" ? "minor" : "major" })]);
    const choiceSet = multipleChoice(r, correct, others);
    return {
      topic: "theory",
      kind: "Key relationships",
      q: "What is the " + relation + " key of " + T.keyShort(key) + "?",
      ...choiceSet,
      explain: "The " + relation + " of " + T.keyShort(key) + " is " + correct + ".",
    };
  };

  const MODES = [
    ["1", "D", "A", "Dorian (authentic)"],
    ["2", "D", "F", "Hypodorian (plagal)"],
    ["3", "E", "C", "Phrygian (authentic)"],
    ["4", "E", "A", "Hypophrygian (plagal)"],
    ["5", "F", "C", "Lydian (authentic)"],
    ["6", "F", "A", "Hypolydian (plagal)"],
    ["7", "G", "D", "Mixolydian (authentic)"],
    ["8", "G", "C", "Hypomixolydian (plagal)"],
  ];
  D.chantMode = function (r) {
    const [number, final, reciting, modeName] = r.pick(MODES);
    const kind = r.int(3);
    if (kind === 0) {
      const correct = "final " + final + ", reciting tone " + reciting;
      const others = MODES.filter((x) => x[0] !== number).map((x) => "final " + x[1] + ", reciting tone " + x[2]);
      return {
        topic: "chant",
        kind: "Chant modes",
        q: "Mode " + number + ": what are its final and reciting tone (dominant)?",
        ...multipleChoice(r, correct, others),
        explain: "Mode " + number + " is " + modeName + ": final " + final + ", reciting tone " + reciting + ".",
      };
    }
    if (kind === 1) {
      const correct = "Mode " + number;
      return {
        topic: "chant",
        kind: "Chant modes",
        q: "A chant ends on " + final + " and recites on " + reciting + ". Which mode is it?",
        ...multipleChoice(
          r,
          correct,
          MODES.map((x) => "Mode " + x[0]),
        ),
        explain: modeName + ".",
      };
    }
    const correct = modeName.split(" ")[0];
    return {
      topic: "chant",
      kind: "Chant modes",
      q: "What is the traditional name of mode " + number + "?",
      ...multipleChoice(
        r,
        correct,
        MODES.map((x) => x[3].split(" ")[0]),
      ),
      explain: "Mode " + number + " = " + modeName + ". Odd-numbered modes are authentic, even-numbered plagal.",
    };
  };

  const STOPS = [
    ["Principal 8′ / Diapason", "8′", "unison"],
    ["Octave 4′ / Principal 4′", "4′", "octave"],
    ["Nazard", "2⅔′", "twelfth"],
    ["Fifteenth / Doublette", "2′", "two octaves (fifteenth)"],
    ["Tierce", "1⅗′", "seventeenth"],
    ["Larigot", "1⅓′", "nineteenth"],
    ["Septième", "1⅐′", "twenty-first (flat seventh)"],
    ["Quint (manual)", "5⅓′", "fifth above 8′ (sub-twelfth of 16′)"],
  ];
  D.mutation = function (r) {
    const kind = r.int(3);
    if (kind === 0) {
      const stop = r.pick(STOPS.slice(2));
      return {
        topic: "registration",
        kind: "Registration",
        q: "Which pitch does a " + stop[0] + " normally speak at?",
        ...multipleChoice(
          r,
          stop[1],
          STOPS.map((x) => x[1]),
        ),
        explain: stop[0] + " = " + stop[1] + ", sounding the " + stop[2] + " above 8′ pitch.",
      };
    }
    if (kind === 1) {
      const stop = r.pick(STOPS.slice(2, 7));
      return {
        topic: "registration",
        kind: "Registration",
        q: "A rank at " + stop[1] + " pitch sounds what interval above the 8′ unison?",
        ...multipleChoice(
          r,
          stop[2],
          STOPS.map((x) => x[2]),
        ),
        explain: stop[1] + " sounds the " + stop[2] + ".",
      };
    }
    const pairs = [
      ["Cornet", "8′ 4′ 2⅔′ 2′ 1⅗′"],
      ["Sesquialtera", "2⅔′ 1⅗′"],
      ["Jeu de tierce (French Classical)", "8′ 4′ 2⅔′ 2′ 1⅗′ (with foundations)"],
    ];
    const pair = r.pick(pairs.slice(0, 2));
    return {
      topic: "registration",
      kind: "Registration",
      q: "Which ranks make up a " + pair[0] + "?",
      ...multipleChoice(r, pair[1], ["8′ 4′ 2⅔′ 2′ 1⅗′", "2⅔′ 1⅗′", "8′ 4′ 2′ 1′", "4′ 2⅔′ 2′", "2⅔′ 2′ 1⅓′"]),
      explain: pair[0] + ": " + pair[1] + ".",
    };
  };

  const XPOSE = [
    ["clarinet in B♭", 1, -2, "a major 2nd lower"],
    ["clarinet in A", 2, -3, "a minor 3rd lower"],
    ["horn in F", 4, -7, "a perfect 5th lower"],
    ["English horn", 4, -7, "a perfect 5th lower"],
    ["trumpet in B♭", 1, -2, "a major 2nd lower"],
    ["alto saxophone (E♭)", 5, -9, "a major 6th lower"],
    ["double bass", 7, -12, "an octave lower"],
    ["piccolo", -7, 12, "an octave higher"],
    ["bass clarinet in B♭ (treble clef)", 8, -14, "a major 9th lower"],
    ["alto flute in G", 3, -5, "a perfect 4th lower"],
    ["contrabassoon", 7, -12, "an octave lower"],
    ["glockenspiel", -14, 24, "two octaves higher"],
  ];
  D.orchestral = function (r) {
    const [inst, ds, ss, direction] = r.pick(XPOSE);
    const written = { L: r.pick([0, 1, 2, 3, 4, 5]), a: 0, o: 5 };
    const sounding = T.transposeNote(written, -ds, ss);
    const correct = T.name(sounding, true);
    const others = [
      [-1, -2],
      [-2, -3],
      [-4, -7],
      [-5, -9],
      [-7, -12],
      [1, 2],
      [7, 12],
      [-3, -5],
    ].map(([steps, semitones]) => T.name(T.transposeNote(written, steps, semitones), true));
    return {
      topic: "orchestration",
      kind: "Orchestral transposition",
      q: "A " + inst + " plays written " + T.name(written, true) + ". What pitch sounds?",
      ...multipleChoice(r, correct, others),
      explain: "The " + inst + " sounds " + direction + " than written.",
    };
  };

  D.tonalAnswer = function (r) {
    const subject = r.pick(Gen.SUBJECTS);
    const key = Gen.randomKey(r, { mode: subject.mode, maxAcc: 3 });
    const { subj, ans, tonal } = Gen.answerFor(subject, key);
    const kind = r.chance(0.5);
    const abc = H.renderABC({ key, meter: "4/4", staves: [{ clef: "treble", voices: [{ id: "S", events: subj }] }] });
    if (kind) {
      return {
        topic: "fugue",
        kind: "Fugue",
        q: "Should this subject (" + T.keyShort(key) + ") get a tonal or a real answer?",
        abc,
        ...multipleChoice(r, tonal ? "Tonal" : "Real", ["Tonal", "Real"], 2),
        explain: tonal
          ? "The head of the subject contains ^5, which is answered by ^1 to keep the tonic: tonal answer."
          : "The head stays on ^1 without stressing ^5, so the answer is an exact transposition to the dominant: real answer.",
      };
    }
    const correct = T.name(ans[0].n);
    const others = [
      T.name(subj[0].n),
      T.name(T.transposeNote(subj[0].n, 4, 7)),
      T.name(T.transposeNote(subj[0].n, 3, 5)),
      T.name(T.transposeNote(subj[0].n, 1, 2)),
    ];
    return {
      topic: "fugue",
      kind: "Fugue",
      q: "On which note does the answer to this subject (" + T.keyShort(key) + ") begin?",
      abc,
      ...multipleChoice(r, correct, others),
      explain:
        "Answer begins on " +
        correct +
        (tonal
          ? " (tonal answer: the opening ^5 becomes ^1, and ^1 becomes ^5)."
          : " (real answer: up a perfect 5th)."),
    };
  };

  // ---------- ear ----------
  function chordNotes(midis, start, dur) {
    return midis.map((midiNumber) => ({ midi: midiNumber, start, dur }));
  }
  D.earCadence = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.35 });
    const cadence = r.pick(["PAC", "IAC", "HC", "DC", "PL"]);
    let passage;
    if (cadence === "PL") {
      // plagal: IV – I
      for (let i = 0; i < 8 && !passage; i++) {
        const chords = ["I", "IV", "I"].map((symbol) =>
          H.decorateChord(key, H.modeSym(symbol, key.mode), { dur: 4, final: symbol === "I" }),
        );
        const voicing = H.voice(chords, r);
        if (voicing) passage = { chords, voicing };
      }
    } else passage = Gen.passage(r, key, [{ cadence: cadence }], "4/4");
    const chordCount = passage.chords.length;
    const from = Math.max(0, chordCount - 4);
    const notes = [];
    let time = 0;
    for (let i = from; i < chordCount; i++) {
      const seconds = i === chordCount - 1 ? 1.6 : 0.75;
      notes.push(...chordNotes(passage.voicing[i].map(T.midi), time, seconds * 0.95));
      time += seconds;
    }
    const label = { PAC: "Perfect authentic", IAC: "Imperfect authentic", HC: "Half", DC: "Deceptive", PL: "Plagal" };
    return {
      topic: "ear",
      kind: "Ear: cadences",
      q: "Listen. Which cadence ends the excerpt?",
      audio: { notes, tonicKey: key },
      ...multipleChoice(r, label[cadence], Object.values(label), 5),
      explain:
        "It was " +
        label[cadence].toLowerCase() +
        " (" +
        T.keyShort(key) +
        "): " +
        passage.chords
          .slice(from)
          .map((c) => c.sym)
          .join(" – ") +
        ".",
    };
  };
  const QUAL = [
    ["Major triad", [0, 4, 7]],
    ["Minor triad", [0, 3, 7]],
    ["Diminished triad", [0, 3, 6]],
    ["Augmented triad", [0, 4, 8]],
    ["Dominant seventh", [0, 4, 7, 10]],
    ["Major seventh", [0, 4, 7, 11]],
    ["Minor seventh", [0, 3, 7, 10]],
    ["Half-diminished seventh", [0, 3, 6, 10]],
    ["Fully diminished seventh", [0, 3, 6, 9]],
  ];
  D.earChord = function (r) {
    const [quality, intervals] = r.pick(QUAL);
    const base = 48 + r.int(12);
    const notes = intervals
      .map((x, i) => ({ midi: base + x, start: i * 0.35, dur: 0.33 }))
      .concat(
        chordNotes(
          intervals.map((x) => base + x),
          intervals.length * 0.35 + 0.15,
          1.6,
        ),
      );
    return {
      topic: "ear",
      kind: "Ear: chord quality",
      q: "Listen (arpeggiated, then together). Name the chord quality.",
      audio: { notes },
      ...multipleChoice(
        r,
        quality,
        QUAL.map((x) => x[0]),
        5,
      ),
      explain: "It was a " + quality.toLowerCase() + ".",
    };
  };
  D.earInterval = function (r) {
    const intervals = [
      ["m2", 1],
      ["M2", 2],
      ["m3", 3],
      ["M3", 4],
      ["P4", 5],
      ["A4/d5", 6],
      ["P5", 7],
      ["m6", 8],
      ["M6", 9],
      ["m7", 10],
      ["M7", 11],
      ["P8", 12],
    ];
    const [intervalName, semitones] = r.pick(intervals);
    const lowMidi = 55 + r.int(10);
    const harmonic = r.chance(0.4);
    const notes = harmonic
      ? chordNotes([lowMidi, lowMidi + semitones], 0, 1.5)
      : [
          { midi: lowMidi, start: 0, dur: 0.7 },
          { midi: lowMidi + semitones, start: 0.8, dur: 0.9 },
        ];
    const fullName = (x) => (x === "A4/d5" ? "Tritone" : T.INTERVAL_NAMES[x]);
    return {
      topic: "ear",
      kind: "Ear: intervals",
      q: "Listen. Name the " + (harmonic ? "harmonic" : "melodic") + " interval.",
      audio: { notes },
      ...multipleChoice(
        r,
        fullName(intervalName),
        intervals.map((x) => fullName(x[0])),
        5,
      ),
      explain: "It was a " + fullName(intervalName).toLowerCase() + ".",
    };
  };

  // ---------- drills for the written and ear items (C9–C13, A8–A11, F7–F11) ----------
  // a scale-degree note: `degree` counts from the tonic (0 = ^1, -1 = ^7 below, 7 = ^1 an octave up), `o` = the tonic's octave.
  // In minor, ^7 is raised (it is the leading tone of V in every pattern below).
  function degreeNote(key, degree, o) {
    const degreeInOctave = ((degree % 7) + 7) % 7;
    const pitchClass = T.degreePC(key, degreeInOctave, { raise7: true });
    return {
      L: pitchClass.L,
      a: pitchClass.a,
      o: o + Math.floor(degree / 7) + (key.t.L + degreeInOctave >= 7 ? 1 : 0),
    };
  }
  const twoStaves = (key, upper, lower) =>
    H.renderABC({
      key,
      meter: "4/4",
      staves: [
        { clef: "treble", voices: [{ id: "U", events: upper }] },
        { clef: "bass", voices: [{ id: "L", events: lower }] },
      ],
    });
  const audioOf = (key, lists, tempo) => Object.assign(Gen.audioFrom(lists, tempo || 76), { tonicKey: key });

  // Non-chord tones over I – V: [degree, eighths, is the non-chord tone, tied to the next note]
  const NCT = {
    "Passing tone": {
      mel: [
        [2, 2],
        [3, 2, 1],
        [4, 4],
      ],
      why: "approached and left by step in the same direction",
    },
    "Neighbor tone": {
      mel: [
        [4, 2],
        [5, 2, 1],
        [4, 4],
      ],
      why: "steps away from a chord tone and back to the same note",
    },
    "Lower neighbor tone": {
      mel: [
        [4, 2],
        [3, 2, 1],
        [4, 4],
      ],
      why: "steps down from a chord tone and back up to it",
    },
    "Escape tone": {
      mel: [
        [0, 2],
        [1, 2, 1],
        [-1, 4],
      ],
      why: "left by leap in the opposite direction after a step",
    },
    Appoggiatura: {
      mel: [
        [2, 4],
        [0, 2, 1],
        [1, 2],
      ],
      why: "approached by leap on the strong beat and resolved by step",
    },
    Anticipation: {
      mel: [
        [2, 2],
        [1, 2, 1],
        [1, 4],
      ],
      why: "sounds a note of the next chord before the chord arrives",
    },
    Suspension: {
      mel: [
        [0, 4, 0, 1],
        [0, 2, 1],
        [-1, 2],
      ],
      why: "held over from the previous chord and resolved down by step",
    },
  };
  D.nonChordTone = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.35 });
    const kind = r.pick(Object.keys(NCT));
    const upper = NCT[kind].mel.map(([degree, dur, isNonChordTone, tie]) => ({
      n: degreeNote(key, degree, 4),
      dur,
      tie: !!tie,
      annAbove: isNonChordTone ? "*" : undefined,
    }));
    const lower = [
      { n: degreeNote(key, 0, 3), dur: 4, ann: [key.mode === "minor" ? "i" : "I"] },
      { n: degreeNote(key, 4, 2), dur: 4, ann: ["V"] },
    ];
    return {
      topic: "theory",
      kind: "Non-chord tones",
      q: "What kind of non-chord tone is the note marked * (" + T.keyShort(key) + ")?",
      abc: twoStaves(key, upper, lower),
      audio: audioOf(key, [lower, upper]),
      ...multipleChoice(r, kind, Object.keys(NCT), 4),
      explain: "A " + kind.toLowerCase() + " is " + NCT[kind].why + ".",
    };
  };

  // Suspensions: the upper voice (or, for 2–3, the bass) is prepared, held against the new chord, and resolved.
  // [upper notes, lower notes], each [degree, octave, eighths, tied]
  const SUSP = {
    "4–3": [
      [
        [0, 4, 4, 1],
        [0, 4, 2],
        [-1, 4, 2],
      ],
      [
        [0, 3, 4],
        [4, 2, 4],
      ],
    ],
    "7–6": [
      [
        [0, 4, 4, 1],
        [0, 4, 2],
        [-1, 4, 2],
      ],
      [
        [2, 3, 4],
        [1, 3, 4],
      ],
    ],
    "9–8": [
      [
        [1, 4, 4, 1],
        [1, 4, 2],
        [0, 4, 2],
      ],
      [
        [4, 2, 4],
        [0, 3, 4],
      ],
    ],
    "2–3 (in the bass)": [
      [
        [0, 4, 4],
        [3, 4, 4],
      ],
      [
        [2, 3, 4, 1],
        [2, 3, 2],
        [1, 3, 2],
      ],
    ],
  };
  D.suspensionType = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.35 });
    const kind = r.pick(Object.keys(SUSP));
    const toEvents = (list) =>
      list.map(([degree, o, dur, tie]) => ({ n: degreeNote(key, degree, o), dur, tie: !!tie }));
    const [upper, lower] = SUSP[kind].map(toEvents);
    return {
      topic: "theory",
      kind: "Suspensions",
      q: "Listen and look. Which suspension is this (" + T.keyShort(key) + ")?",
      abc: twoStaves(key, upper, lower),
      audio: audioOf(key, [lower, upper], 66),
      ...multipleChoice(r, kind, Object.keys(SUSP), 4),
      explain:
        kind === "2–3 (in the bass)"
          ? "The bass is held while the upper voice moves to a 2nd (9th) above it, then the bass steps down to make a 3rd."
          : "Count the interval between the held note and the bass, then the interval after it resolves down by step: " +
            kind +
            ".",
    };
  };

  // Missing-tone dictation (CAGO C9): soprano and bass of a generated phrase, one note hidden.
  D.missingTone = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 3, minorP: 0.3 });
    const passage = Gen.passage(r, key, [{ cadence: r.pick(["PAC", "HC", "IAC"]) }], "4/4");
    const upper = passage.chords.map((c, i) => ({ n: passage.voicing[i][3], dur: c.dur }));
    const lower = passage.chords.map((c, i) => ({ n: passage.voicing[i][0], dur: c.dur }));
    const inBass = r.chance(0.5);
    const line = inBass ? lower : upper;
    const hidden = 1 + r.int(line.length - 2);
    const missing = line[hidden].n;
    const audio = audioOf(key, [lower.map((e) => ({ ...e })), upper.map((e) => ({ ...e }))], 72);
    line[hidden] = { n: null, dur: line[hidden].dur, annAbove: "?" }; // shown as a rest marked ?
    // the diatonic notes around it, plus the same letter with the other accidental
    const others = [-2, -1, 1, 2].map((offset) => {
      const note = T.fromDia(T.dia(missing) + offset, 0);
      note.a = T.keySig(key)[note.L];
      return T.name(note);
    });
    others.push(
      T.name({
        L: missing.L,
        a: missing.a === 0 ? T.keySig(key)[missing.L] || (r.chance(0.5) ? 1 : -1) : 0,
        o: missing.o,
      }),
    );
    return {
      topic: "ear",
      kind: "Ear: missing tones",
      q: "Listen. Which note is missing at the ? in the " + (inBass ? "bass" : "soprano") + "?",
      abc: twoStaves(key, upper, lower),
      audio,
      ...multipleChoice(r, T.name(missing), others, 4),
      explain:
        "The missing note was " +
        T.name(missing) +
        " (" +
        passage.chords[hidden].sym +
        " in " +
        T.keyShort(key) +
        "). Sing the line by scale degree from the note before it.",
    };
  };

  // Binary and ternary forms (CAGO C13, AAGO A8), described as a section/key/cadence chart.
  const FORMS = {
    "Sectional binary": "two repeated halves; the first ends on a PAC in the tonic, and the opening does not return",
    "Continuous binary": "two repeated halves; the first ends away from the tonic (in a new key or on a half cadence)",
    "Rounded binary": "the second half ends by bringing back the opening phrase in the tonic, shortened",
    "Balanced binary": "the closing bars of the first half return at the end of the second half, now in the tonic",
    "Ternary (ABA)": "a closed A section in the tonic, a contrasting B section, and a full return of A",
  };
  D.formType = function (r) {
    const key = Gen.randomKey(r, { maxAcc: 4, minorP: 0.3 });
    const home = T.keyShort(key);
    const other = T.keyShort(key.mode === "minor" ? T.relMajor(key) : T.dominantKey(key));
    const contrast = T.keyShort(
      r.pick([T.subdominantKey(key), key.mode === "minor" ? T.relMajor(key) : T.relMinor(key)]),
    );
    const bars = r.pick([8, 8, 12, 16]);
    const form = r.pick(Object.keys(FORMS));
    const rows = {
      "Sectional binary": [
        "||: A (" + bars + " bars): " + home + ", ends with a PAC in " + home + " :||",
        "||: B (" + bars + " bars): new material, through " + other + ", ends with a PAC in " + home + " :||",
      ],
      "Continuous binary": [
        "||: A (" + bars + " bars): " + home + " → " + other + ", ends with a PAC in " + other + " :||",
        "||: B (" + bars + " bars): " + other + " → " + home + ", new material, ends with a PAC in " + home + " :||",
      ],
      "Rounded binary": [
        "||: A (" + bars + " bars): " + home + " → " + other + ", PAC in " + other + " :||",
        "||: B (" +
          bars / 2 +
          " bars) on a dominant pedal, then the first " +
          bars / 2 +
          " bars of A in " +
          home +
          ", PAC in " +
          home +
          " :||",
      ],
      "Balanced binary": [
        "||: A (" +
          bars +
          " bars): " +
          home +
          " → " +
          other +
          "; last 4 bars are a closing figure, PAC in " +
          other +
          " :||",
        "||: B (" +
          (bars + 4) +
          " bars): new material back to " +
          home +
          "; ends with A's closing figure transposed to " +
          home +
          " :||",
      ],
      "Ternary (ABA)": [
        "A (" + bars + " bars): " + home + ", closes with a PAC in " + home,
        "B (" + bars + " bars): " + contrast + ", new theme and texture, ends on a half cadence (retransition)",
        "A (" + bars + " bars): the whole of A again, PAC in " + home,
      ],
    }[form];
    return {
      topic: "theory",
      kind: "Form",
      q: "Which form does this chart describe?\n" + rows.join("\n"),
      ...multipleChoice(r, form, Object.keys(FORMS), 4),
      explain: form + ": " + FORMS[form] + ".",
    };
  };

  // Fugue analysis (CAGO C11, AAGO A9): the answer's key, or real vs tonal from the written answer.
  D.fugueEntry = function (r) {
    const subject = r.pick(Gen.SUBJECTS);
    const key = Gen.randomKey(r, { mode: subject.mode, maxAcc: 3 });
    const { subj, ans, tonal } = Gen.answerFor(subject, key);
    const abc = H.renderABC({
      key,
      meter: "4/4",
      staves: [
        { clef: "treble", name: "Subject", voices: [{ id: "S", events: subj }] },
        { clef: "treble", name: "Answer", voices: [{ id: "A", events: ans }] },
      ],
    });
    if (r.chance(0.5)) {
      const dominant = T.dominantKey(key);
      return {
        topic: "fugue",
        kind: "Fugue",
        q: "The subject is in " + T.keyShort(key) + ". In which key does the answer enter?",
        abc,
        ...multipleChoice(
          r,
          T.keyShort(dominant),
          [
            T.keyShort(T.subdominantKey(key)),
            T.keyShort(key),
            T.keyShort(key.mode === "minor" ? T.relMajor(key) : T.relMinor(key)),
          ],
          4,
        ),
        explain:
          "The answer enters in the dominant, " + T.keyShort(dominant) + ", a 5th above (or 4th below) the tonic.",
      };
    }
    return {
      topic: "fugue",
      kind: "Fugue",
      q: "Is this answer real or tonal?",
      abc,
      ...multipleChoice(r, tonal ? "Tonal" : "Real", ["Tonal", "Real"], 2),
      explain: tonal
        ? "Some notes of the head are answered a 4th up instead of a 5th (^5 answered by ^1), so it is tonal."
        : "Every note is a perfect 5th higher (or 4th lower), so it is a real answer.",
    };
  };

  // First-species counterpoint (FAGO F7): is the move from bar 1 to bar 2 allowed?
  const SPECIES = [
    "Allowed",
    "Parallel fifths",
    "Parallel octaves",
    "Similar motion into a perfect consonance",
    "Dissonant interval",
  ];
  D.speciesMotion = function (r) {
    const key = Gen.randomKey(r, { mode: "major", maxAcc: 3 });
    const sig = T.keySig(key);
    const noteAt = (step) => {
      const note = T.fromDia(step, 0);
      note.a = sig[note.L];
      return note;
    };
    const want = r.pick(SPECIES);
    const kindOf = (lower, upper) => {
      const semitones = T.intervalClass(lower, upper);
      if (semitones === 0) return "P8";
      if (semitones === 7) return "P5";
      if ([3, 4, 8, 9].includes(semitones)) return "imp";
      return "dis";
    };
    for (let tries = 0; tries < 400; tries++) {
      const lower1 = noteAt(T.dia({ ...key.t, o: 3 }) + r.int(5));
      const lower2 = noteAt(T.dia(lower1) + r.pick([-2, -1, 1, 2]));
      const upper1 = noteAt(T.dia(lower1) + r.pick([2, 4, 5, 7, 9]));
      const upper2 = noteAt(T.dia(lower2) + r.pick([2, 3, 4, 5, 6, 7, 9, 11]));
      const kind1 = kindOf(lower1, upper1),
        kind2 = kindOf(lower2, upper2);
      if (kind1 === "dis") continue;
      const lowerMove = Math.sign(T.midi(lower2) - T.midi(lower1)),
        upperMove = Math.sign(T.midi(upper2) - T.midi(upper1));
      const similar = lowerMove !== 0 && lowerMove === upperMove;
      const got =
        kind2 === "dis"
          ? "Dissonant interval"
          : similar && kind1 === "P5" && kind2 === "P5"
            ? "Parallel fifths"
            : similar && kind1 === "P8" && kind2 === "P8"
              ? "Parallel octaves"
              : similar && (kind2 === "P5" || kind2 === "P8")
                ? "Similar motion into a perfect consonance"
                : "Allowed";
      if (got !== want) continue;
      return {
        topic: "counterpoint",
        kind: "Species counterpoint",
        q: "First species, " + T.keyShort(key) + ": is the move from the first to the second interval allowed?",
        abc: twoStaves(
          key,
          [
            { n: upper1, dur: 8 },
            { n: upper2, dur: 8 },
          ],
          [
            { n: lower1, dur: 8 },
            { n: lower2, dur: 8 },
          ],
        ),
        audio: audioOf(
          key,
          [
            [
              { n: lower1, dur: 8 },
              { n: lower2, dur: 8 },
            ],
            [
              { n: upper1, dur: 8 },
              { n: upper2, dur: 8 },
            ],
          ],
          60,
        ),
        ...multipleChoice(r, want, SPECIES, 4),
        explain:
          want === "Allowed"
            ? "Both intervals are consonant and the move breaks no rule of first species."
            : want === "Dissonant interval"
              ? "First species uses only consonances (unison, 3rds, perfect 5th, 6ths, octave); the second interval is dissonant."
              : want === "Similar motion into a perfect consonance"
                ? "A perfect 5th or octave may be approached only by contrary or oblique motion (a hidden or direct " +
                  (kind2 === "P5" ? "5th" : "octave") +
                  ")."
                : "Two perfect " +
                  (want === "Parallel fifths" ? "5ths" : "octaves") +
                  " in a row in similar motion are forbidden.",
      };
    }
    throw new Error("no species example for " + want);
  };

  // Lowest sounding notes (Adler, The Study of Orchestration)
  const RANGE = [
    ["Flute", { L: 0, a: 0, o: 4 }],
    ["Oboe", { L: 6, a: -1, o: 3 }],
    ["Clarinet in B♭", { L: 1, a: 0, o: 3 }],
    ["Bassoon", { L: 6, a: -1, o: 1 }],
    ["Trumpet in B♭", { L: 2, a: 0, o: 3 }],
    ["Tenor trombone", { L: 2, a: 0, o: 2 }],
    ["Violin", { L: 4, a: 0, o: 3 }],
    ["Viola", { L: 0, a: 0, o: 3 }],
    ["Cello", { L: 0, a: 0, o: 2 }],
    ["Double bass", { L: 2, a: 0, o: 1 }],
  ];
  D.instrumentRange = function (r) {
    if (r.chance(0.5)) {
      const [inst, low] = r.pick(RANGE);
      return {
        topic: "orchestration",
        kind: "Orchestration",
        q: "What is the lowest sounding note of the " + inst.toLowerCase() + " (standard range)?",
        ...multipleChoice(
          r,
          T.name(low, true),
          RANGE.map((x) => T.name(x[1], true)),
          4,
        ),
        explain: "The " + inst.toLowerCase() + " goes down to " + T.name(low, true) + " (middle C = C4).",
      };
    }
    for (;;) {
      const n = r.pick(RANGE)[1];
      const cannotPlay = RANGE.filter((x) => T.midi(x[1]) > T.midi(n));
      const canPlay = RANGE.filter((x) => T.midi(x[1]) <= T.midi(n));
      if (!cannotPlay.length || canPlay.length < 3) continue;
      const [inst, low] = r.pick(cannotPlay);
      return {
        topic: "orchestration",
        kind: "Orchestration",
        q: "Which of these instruments cannot play this sounding pitch?",
        abc: oneNote(T.mkKey("C", 0, "major"), n, T.midi(n) < 60 ? "bass" : "treble"),
        ...multipleChoice(
          r,
          inst,
          canPlay.map((x) => x[0]),
          4,
        ),
        explain:
          "The note is " +
          T.name(n, true) +
          "; the " +
          inst.toLowerCase() +
          " goes down only to " +
          T.name(low, true) +
          ".",
      };
    }
  };

  // Where each drill's answer comes from (the rule it applies) and which 2027 exam items it supports.
  const KPA = "Kostka, Payne & Almén, Tonal Harmony (8th ed., 2018)";
  const SRC = {
    keySignature: {
      rule: KPA + ", key signatures and the circle of fifths",
      items: "SPC S2; CAGO C7; AAGO A5; FAGO F5 (transposition)",
    },
    interval: { rule: KPA + ", intervals", items: "CAGO C9; AAGO A10 (dictation)" },
    figuredToRoman: {
      rule: KPA + ", figured bass and inversions; F. T. Arnold, The Art of Accompaniment from a Thorough-Bass (1931)",
      items: "CAGO C12; AAGO A7 (continuo realization)",
    },
    clefReading: {
      rule: 'Grove Music Online, s.v. "Clef"; R. O. Morris & H. Ferguson, Preparatory Exercises in Score Reading (1931)',
      items: "FAGO F3 (clef reading)",
    },
    transposeKey: {
      rule: KPA + ", key signatures; transposition by interval",
      items: "SPC S2; CAGO C7; AAGO A5; FAGO F5 (transposition)",
    },
    keyRelations: {
      rule: KPA + ", closely related keys and modulation",
      items: "CAGO C8; AAGO A2 (modulating improvisation and interludes)",
    },
    chantMode: {
      rule: 'Grove Music Online, s.v. "Mode" §II (finals and dominants of the eight modes); Liber Usualis (1961)',
      items: "ChM Ch5 (Gregorian chant)",
    },
    mutation: {
      rule: "Stevens Irwin, Dictionary of Pipe Organ Stops (2nd ed., 1983): pitch of a rank = 8′ ÷ harmonic number",
      items: "AAGO A11 (aural perception: registration)",
    },
    orchestral: {
      rule: "Samuel Adler, The Study of Orchestration (4th ed., 2016), transposing instruments",
      items: "FAGO F11 (orchestration)",
    },
    tonalAnswer: {
      rule: "Robert Gauldin, A Practical Approach to 18th-Century Counterpoint (1988), fugal answer; Gedalge, Traité de la fugue (1901)",
      items: "CAGO C11; AAGO A9; FAGO F8 (fugue)",
    },
    earCadence: { rule: KPA + ", cadences", items: "CAGO C10; AAGO A11 (aural perception)" },
    earChord: { rule: KPA + ", triads and seventh chords", items: "CAGO C10; AAGO A11; ChM Ch3 (aural tests)" },
    earInterval: { rule: KPA + ", intervals", items: "CAGO C9; AAGO A10; FAGO F10 (dictation)" },
    nonChordTone: {
      rule: KPA + ", non-chord tones (passing, neighbor, appoggiatura, escape, anticipation, suspension)",
      items: "CAGO C10, C13; AAGO A8, A11 (analysis, aural perception)",
    },
    suspensionType: {
      rule: KPA + ", suspensions (4–3, 7–6, 9–8, 2–3)",
      items: "AAGO A8, A11 (analysis; aural perception asks the suspension type)",
    },
    missingTone: { rule: KPA + ", melodic and two-part dictation", items: "CAGO C9; AAGO A10 (two-part dictation)" },
    formType: {
      rule: KPA + ", binary and ternary forms; William E. Caplin, Classical Form (1998)",
      items: "CAGO C13; AAGO A8 (composition analysis)",
    },
    fugueEntry: {
      rule: "Robert Gauldin, A Practical Approach to 18th-Century Counterpoint (1988), the fugal exposition",
      items: "CAGO C11; AAGO A9; FAGO F8 (fugue)",
    },
    speciesMotion: {
      rule: "Knud Jeppesen, Counterpoint (1939), first species; Fux, Gradus ad Parnassum (1725)",
      items: "FAGO F7 (16th-century counterpoint)",
    },
    instrumentRange: {
      rule: "Samuel Adler, The Study of Orchestration (4th ed., 2016), instrument ranges",
      items: "FAGO F11 (orchestration)",
    },
  };
  for (const drillName of Object.keys(SRC)) {
    const generate = D[drillName];
    D[drillName] = function (r) {
      const drill = generate(r);
      drill.src = SRC[drillName].rule;
      drill.trains = SRC[drillName].items;
      return drill;
    };
  }

  const api = { D, MODES, SRC };
  root.Drills = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
