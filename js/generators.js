/* Exercise generators for every 2027 exam item that can be produced fresh.
 * Each generator returns { title, prompt, scores:[{abc, caption}], solution:{text, scores}, audio?, notes? } */
(function (root) {
  "use strict";
  const T = root.Theory,
    H = root.Harmony;

  // ---------- helpers ----------
  function randomKey(r, opts) {
    opts = opts || {};
    const mode = opts.mode || (r.chance(opts.minorP == null ? 0.4 : opts.minorP) ? "minor" : "major");
    const list = T.KEY_LIST[mode].filter(([letter, alteration]) => {
      const candidate = T.mkKey(letter, alteration, mode);
      return Math.abs(T.sigCount(candidate)) <= (opts.maxAcc == null ? 4 : opts.maxAcc);
    });
    const [letter, alteration] = r.pick(list);
    return T.mkKey(letter, alteration, mode);
  }
  function passage(r, key, plan, meter) {
    for (let i = 0; i < 6; i++) {
      const voiced = H.makePassage({ seed: r, key, phrases: plan, meter });
      if (voiced) return voiced;
    }
    throw new Error("could not voice passage");
  }
  function grandStaff(events, opts) {
    opts = opts || {};
    return [
      {
        clef: "treble",
        voices: [
          { id: "S", events: events[3], stem: "up" },
          { id: "A", events: events[2], stem: "down" },
        ],
      },
      {
        clef: "bass",
        voices: [
          { id: "T", events: events[1], stem: "up" },
          { id: "B", events: events[0], stem: "down" },
        ],
      },
    ];
  }
  // melodic decoration settings for H.toEvents: chance of a passing tone, neighbor tone, and suspension per chord
  function decor(passing, suspension) {
    return { passing, neighbor: passing * 0.4, suspension };
  }
  function render(key, meter, staves, extra) {
    return H.renderABC(
      Object.assign({ key, meter, staves, brace: staves.length === 2 && !(extra && extra.noBrace) }, extra || {}),
    );
  }
  function planFor(r, nPhrases, opts) {
    opts = opts || {};
    const plans = {
      1: [[{ cadence: "PAC" }]],
      2: [
        [{ cadence: "HC" }, { cadence: "PAC" }],
        [{ cadence: "IAC" }, { cadence: "PAC" }],
        [{ cadence: "DC" }, { cadence: "PAC" }],
      ],
      3: [
        [{ cadence: "HC" }, { cadence: "DC" }, { cadence: "PAC" }],
        [{ cadence: "IAC" }, { cadence: "HC" }, { cadence: "PAC" }],
      ],
      4: [
        [{ cadence: "HC" }, { cadence: "PAC" }, { cadence: "DC" }, { cadence: "PAC" }],
        [{ cadence: "IAC" }, { cadence: "HC" }, { cadence: "DC" }, { cadence: "PAC" }],
      ],
    };
    return r.pick(plans[nPhrases]).map((phrase) => Object.assign({}, phrase));
  }
  // modulating plan: phrase 2 cadences in the dominant (major) or relative major (minor)
  function modulatingPlan(r, key) {
    const target = key.mode === "major" ? T.dominantKey(key) : T.relMajor(key);
    const pivot = key.mode === "major" ? r.pick(["IV", "vi"]) : r.pick(["vi", "IV"]);
    const label =
      key.mode === "major"
        ? pivot === "IV"
          ? "pivot: I in " + T.keyShort(key) + " = IV in " + T.keyShort(target)
          : "pivot: iii in " + T.keyShort(key) + " = vi in " + T.keyShort(target)
        : pivot === "vi"
          ? "pivot: i in " + T.keyShort(key) + " = vi in " + T.keyShort(target)
          : "pivot: VI in " + T.keyShort(key) + " = IV in " + T.keyShort(target);
    return {
      plan: [{ cadence: "HC" }, { cadence: "PAC", key: target, pivot, pivotLabel: label }, { cadence: "PAC" }],
      target,
    };
  }
  function analysisText(voiced) {
    const lines = [];
    let currentPhrase = -1,
      phraseSyms = [];
    voiced.chords.forEach((chord) => {
      if (chord.phrase !== currentPhrase) {
        if (phraseSyms.length) lines.push(phraseSyms.join(" – "));
        phraseSyms = [];
        currentPhrase = chord.phrase;
      }
      phraseSyms.push(
        chord.sym +
          (chord.pivot ? " [" + chord.pivot + "]" : "") +
          (chord.cadence
            ? " (" + chord.cadence + (chord.key !== voiced.key ? " in " + T.keyShort(chord.key) : "") + ")"
            : ""),
      );
    });
    if (phraseSyms.length) lines.push(phraseSyms.join(" – "));
    return lines.map((line, i) => "Phrase " + (i + 1) + ": " + line).join("\n");
  }

  // transposition key choice: allow enharmonic re-spelling to the simpler key
  function transposeChoice(key, semis) {
    const candidates = [];
    for (let ds = -3; ds <= 3; ds++) {
      const transposed = T.transposeKey(key, ds, semis);
      if (Math.abs(transposed.t.a) > 1) continue;
      candidates.push({ ds, k: transposed, acc: Math.abs(T.sigCount(transposed)) });
    }
    const base = Math.round((semis * 7) / 12);
    candidates.sort((x, y) => x.acc - y.acc || Math.abs(x.ds - base) - Math.abs(y.ds - base));
    return candidates[0];
  }
  function transposeEvents(events, ds, semis) {
    return events.map((v) => v.map((e) => Object.assign({}, e, { n: e.n ? T.transposeNote(e.n, ds, semis) : null })));
  }

  // tempo marking as shown to the player: audio tempos are quarter-note speeds, so 6/8 shows the dotted quarter
  function tempoMark(meter, tempo) {
    return meter === "6/8" ? "♩. = " + Math.round((tempo * 2) / 3) : "♩ = " + tempo;
  }

  // events -> audio notes
  function audioFrom(eventsByVoice, tempo, which) {
    const secondsPerEighth = 60 / (tempo || 80) / 2; // seconds per eighth
    const notes = [];
    eventsByVoice.forEach((list, voiceIndex) => {
      if (which && !which.includes(voiceIndex)) return;
      let position = 0;
      // A tied note is held into the next note of the same pitch instead of being struck again, so a suspension
      // sounds held, as the score writes it. heldNote is the note a tie carries on, and heldEighths its length so far.
      let heldNote = null,
        heldEighths = 0;
      list.forEach((event) => {
        const midiNumber = event.n ? T.midi(event.n) : null;
        if (heldNote && heldNote.midi === midiNumber) {
          heldEighths += event.dur;
          heldNote.dur = heldEighths * secondsPerEighth * 0.96;
        } else if (event.n) {
          heldNote = { midi: midiNumber, start: position * secondsPerEighth, dur: 0, voice: voiceIndex };
          heldEighths = event.dur;
          heldNote.dur = heldEighths * secondsPerEighth * 0.96;
          notes.push(heldNote);
        }
        if (!event.tie || !event.n) heldNote = null;
        position += event.dur;
      });
    });
    return { notes, tempo };
  }

  // ---------- keyboard & written generators ----------
  const G = {};

  G.sightReadGrand = function (r, opts) {
    // SPC S8
    const key = randomKey(r, { maxAcc: 3 });
    const meter = r.pick(["4/4", "3/4"]);
    const voiced = passage(r, key, planFor(r, 2), meter);
    const events = H.toEvents(voiced, decor(0.3, 0.25), r);
    return {
      title: "Sight-reading",
      prompt:
        opts.prompt ||
        "Play this passage at sight on the manuals. It is in " +
          T.keyShort(key) +
          ", and you may add pedal if you like.",
      scores: [{ abc: render(key, meter, grandStaff(events)) }],
      audio: audioFrom(events, 72),
    };
  };

  G.sightReadTrio = function (r, opts) {
    // CAGO C5, FAGO F2
    const key = randomKey(r, { maxAcc: opts.maxAcc || 3 });
    const meter = r.pick(["4/4", "3/4"]);
    const voiced = passage(r, key, planFor(r, opts.phrases || 2), meter);
    const events = H.toEvents(voiced, decor(0.55, 0.3), r);
    const staves = [
      { clef: "treble", name: "Man. I", voices: [{ id: "RH", events: events[3] }] },
      { clef: "bass", name: "Man. II", voices: [{ id: "LH", events: events[1] }] },
      { clef: "bass", name: "Ped.", voices: [{ id: "P", events: events[0] }] },
    ];
    const tempo = r.pick([60, 66, 72, 76]);
    return {
      title: "Trio sight-reading",
      prompt:
        (opts.prompt ||
          "Sight-read this trio, which has the right hand, the left hand, and the pedal on separate staves.") +
        " Play it at ♩ = " +
        tempo +
        ", with a registration that separates the two manual lines.",
      scores: [{ abc: render(key, meter, staves, { bracket: true }) }],
      audio: audioFrom([events[0], events[1], [], events[3]], tempo),
    };
  };

  G.openScore = function (r, opts) {
    // AAGO A3 (G & F clefs), FAGO F3 (C & F clefs)
    const key = randomKey(r, { maxAcc: 4 });
    const meter = r.pick(["4/4", "3/4"]);
    const voiced = passage(r, key, planFor(r, 3), meter);
    const events = H.toEvents(voiced, decor(0.45, 0.35), r);
    const clefs = opts.cClefs ? ["alto1", "alto", "tenor", "bass"] : ["treble", "treble", "bass", "bass"];
    const names = ["S", "A", "T", "B"];
    const staves = [3, 2, 1, 0].map((voiceIndex, i) => ({
      clef: clefs[i],
      name: names[i],
      voices: [{ id: names[i] + "v", events: events[voiceIndex] }],
    }));
    const clefNote = opts.cClefs
      ? "The four voices are in soprano, alto, tenor, and bass clefs."
      : "The soprano and alto are in treble clef, and the tenor and bass are in bass clef.";
    return {
      title: opts.cClefs ? "Clef reading" : "Open-score sight-reading",
      prompt: "Play this four-part passage from open score at sight. " + clefNote + " Pedal by coupler is optional.",
      scores: [{ abc: render(key, meter, staves, { bracket: true }) }],
      audio: audioFrom(events, 72),
      solution: { text: "The key is " + T.keyShort(key) + ".\n" + analysisText(voiced) },
    };
  };

  G.transposition = function (r, opts) {
    // CAGO C7, AAGO A5, FAGO F5
    const key = randomKey(r, { maxAcc: 3 });
    const meter = r.pick(["4/4", "3/4"]);
    const voiced = passage(r, key, planFor(r, opts.phrases || 2), meter);
    const events = H.toEvents(
      voiced,
      opts.embellish === 0 ? 0 : decor(opts.embellish == null ? 0.25 : opts.embellish, 0.2),
      r,
    );
    const choices = opts.intervals; // [[label, semis]]
    const picks = r.shuffle(choices).slice(0, opts.count || 2);
    const outs = picks.map(([label, semis]) => {
      const choice = transposeChoice(key, semis);
      return { label, ...choice };
    });
    const solutionScores = outs.map((x) => ({
      abc: render(x.k, meter, grandStaff(transposeEvents(events, x.ds, semisOf(x)))),
      caption: "Transposed " + x.label + ", the passage is in " + T.keyShort(x.k) + ".",
    }));
    function semisOf(x) {
      return picks.find((pick) => pick[0] === x.label)[1];
    }
    return {
      title: "Transposition",
      prompt:
        "Transpose this passage " +
        outs.map((x) => x.label).join(", then ") +
        ". " +
        (opts.pedal ? "Use the pedals." : "You may use the pedals or not.") +
        (opts.original === false
          ? " Don't play it in the original key first."
          : " You may play it once in the original key first."),
      scores: [{ abc: render(key, meter, grandStaff(events)), caption: "The original is in " + T.keyShort(key) + "." }],
      solution: {
        text: "The transposed passages are below, each with its key.",
        scores: solutionScores,
      },
      audio: audioFrom(events, 76),
    };
  };

  G.figuredBass = function (r, opts) {
    // CAGO C12 (written), AAGO A7 (played)
    const key = randomKey(r, { maxAcc: 4, minorP: 0.5 });
    const meter = r.pick(["4/4", "3/4", "4/4"]);
    const voiced = passage(r, key, planFor(r, opts.phrases || 2), meter);
    const sig = T.keySig(key);
    const events = H.toEvents(voiced, { suspension: 0.45 }, r); // the bass stays undecorated, one note per chord;
    const bass = events[0].map((e) =>
      Object.assign({}, e, { ann: H.figures(voiced.chords[e.ci], e.n, sig, events.suspensions[e.ci]) }),
    );
    const prompt = opts.written
      ? "Realize the figured bass in writing, mostly with three-voice right-hand chords above the given bass and with common-practice voice leading."
      : "Realize this figured bass at the organ, as you would for a chorale or a short instrumental movement. You may use the pedals or not.";
    const staves = [
      { clef: "treble", voices: [{ id: "RH", events: events[3].map((e) => Object.assign({}, e, { hidden: true })) }] },
      { clef: "bass", voices: [{ id: "BC", events: bass }] },
    ];
    const solStaves = grandStaff(events);
    solStaves[1].voices[1].events = bass;
    return {
      title: "Figured bass",
      prompt,
      scores: [{ abc: render(key, meter, staves) }],
      solution: {
        text: "One correct realization (others are possible).\n" + analysisText(voiced),
        scores: [{ abc: render(key, meter, solStaves) }],
      },
      audio: audioFrom(events, 76),
    };
  };

  G.harmonize = function (r, opts) {
    // AAGO A4: melody part + unfigured bass part; CAGO C6 / ChM melody only
    const key = randomKey(r, { maxAcc: 4, minorP: 0.35 });
    const meter = r.pick(["4/4", "3/4"]);
    const voiced = passage(r, key, planFor(r, opts.phrases || 2), meter);
    const events = H.toEvents(voiced, { suspension: 0.2 }, r);
    const phraseCount = voiced.phrases.length;
    const split = opts.mixed ? Math.ceil(phraseCount / 2) : phraseCount; // phrases [0, split) melody-only; [split, n) bass-only
    const hide = (list, keep) => list.map((e) => Object.assign({}, e, { hidden: !keep(e) }));
    const phraseOf = (e) => voiced.chords[e.ci].phrase;
    const soprano = hide(events[3], (e) => phraseOf(e) < split),
      bass = hide(events[0], (e) => phraseOf(e) >= split);
    const staves = [
      { clef: "treble", voices: [{ id: "S", events: soprano }] },
      { clef: "bass", voices: [{ id: "B", events: bass }] },
    ];
    const prompt = opts.mixed
      ? "Harmonize this passage in four parts without stopping. The first phrase gives the melody in the treble, and the rest gives an unfigured bass. You may use the pedals or not."
      : opts.prompt || "Harmonize this melody in four parts at the keyboard. You may use the pedals or not.";
    return {
      title: "Harmonization",
      prompt,
      scores: [{ abc: render(key, meter, staves) }],
      solution: {
        text: "One solution (others are possible).\n" + analysisText(voiced),
        scores: [{ abc: render(key, meter, grandStaff(events)) }],
      },
      audio: audioFrom(events, 76),
    };
  };

  G.progressions = function (r) {
    // ChM Ch2
    const items = [];
    const out = [];
    for (let i = 0; i < 3; i++) {
      const key = randomKey(r, { maxAcc: 4, minorP: 0.4 });
      const voiced = passage(r, key, [{ cadence: r.pick(["PAC", "PAC", "HC", "DC"]) }], "4/4");
      items.push(T.keyShort(key) + ":  " + voiced.chords.map((c) => c.sym).join(" – "));
      const events = H.toEvents(voiced, 0, r);
      out.push({
        abc: render(key, "4/4", grandStaff(events)),
        caption: "This progression is in " + T.keyShort(key) + ".",
      });
    }
    return {
      title: "Harmonic progressions",
      prompt:
        "Play each progression in four parts at the piano or organ, with smooth voice leading:\n" + items.join("\n"),
      scores: [],
      solution: { text: "Here is one voicing of each progression.", scores: out },
    };
  };

  // ---- dictation ----
  G.dictation = function (r, opts) {
    // C9 (two-part missing tones), A10 (melody + two-part), F10 (four-part + two-part), Ch3 (two-part)
    const key = randomKey(r, { maxAcc: 3, minorP: 0.35 });
    const meter = r.pick(["4/4", "3/4", "6/8"]); // 6/8 appeared in the 2024 AAGO two-part test
    const voiced = passage(r, key, planFor(r, opts.phrases || 1), meter);
    const events = H.toEvents(voiced, decor(opts.embellish == null ? 0.4 : opts.embellish, 0.15), r);
    const tempo = opts.tempo || 72;
    let staves, solStaves, which;
    if (opts.kind === "melody") {
      staves = [
        {
          clef: "treble",
          voices: [{ id: "S", events: events[3].map((e, i) => Object.assign({}, e, { hidden: i > 0 })) }],
        },
      ];
      solStaves = [{ clef: "treble", voices: [{ id: "S", events: events[3] }] }];
      which = [3];
    } else if (opts.kind === "four") {
      staves = grandStaff(events.map((v) => v.map((e, i) => Object.assign({}, e, { hidden: !(i === 0) }))));
      solStaves = grandStaff(events);
      which = [0, 1, 2, 3];
    } else {
      // two-part (outer voices); "missing" hides about half
      const missingOnly = opts.missing;
      const hideFn = (e, i) => (missingOnly ? i > 0 && r.chance(0.5) : i > 0);
      staves = [
        {
          clef: "treble",
          voices: [{ id: "S", events: events[3].map((e, i) => Object.assign({}, e, { hidden: hideFn(e, i) })) }],
        },
        {
          clef: "bass",
          voices: [{ id: "B", events: events[0].map((e, i) => Object.assign({}, e, { hidden: hideFn(e, i) })) }],
        },
      ];
      solStaves = [
        { clef: "treble", voices: [{ id: "S", events: events[3] }] },
        { clef: "bass", voices: [{ id: "B", events: events[0] }] },
      ];
      which = [0, 3];
    }
    return {
      title: "Aural dictation",
      prompt:
        (opts.prompt || "Notate what you hear.") +
        " Play the tonic chord, then the excerpt four times, with 45 seconds between playings. The tempo is " +
        tempoMark(meter, tempo) +
        ".",
      scores: [{ abc: render(key, meter, staves) }],
      audio: audioFrom(events, tempo, which),
      playTonic: key,
      repeats: 4,
      solution: { text: "The key is " + T.keyShort(key) + ".", scores: [{ abc: render(key, meter, solStaves) }] },
    };
  };

  G.errorDetection = function (r) {
    // ChM Ch3 part 2
    const key = randomKey(r, { maxAcc: 3, minorP: 0.3 });
    const voiced = passage(r, key, planFor(r, 2), "4/4");
    const events = H.toEvents(voiced, 0, r);
    const shown = events.map((v) => v.map((e) => Object.assign({}, e)));
    const errors = [];
    const errorCount = 3;
    const used = new Set();
    while (errors.length < errorCount) {
      const voiceIndex = r.int(4),
        i = 1 + r.int(shown[voiceIndex].length - 2);
      if (used.has(i)) continue;
      used.add(i);
      const event = shown[voiceIndex][i];
      const dir = r.chance(0.5) ? 1 : -1;
      const wrongNote = T.fromDia(T.dia(event.n) + dir * (r.chance(0.7) ? 1 : 2), 0);
      const chordKey = voiced.chords[event.ci].key;
      const deg = (((wrongNote.L - chordKey.t.L) % 7) + 7) % 7;
      wrongNote.a = T.degreePC(chordKey, deg).a;
      const bar = Math.floor(shown[voiceIndex].slice(0, i).reduce((s, x) => s + x.dur, 0) / 8) + 1;
      const beat = Math.floor((shown[voiceIndex].slice(0, i).reduce((s, x) => s + x.dur, 0) % 8) / 2) + 1;
      errors.push({
        voice: ["bass", "tenor", "alto", "soprano"][voiceIndex],
        bar,
        beat,
        printed: T.name(wrongNote, 1),
        played: T.name(event.n, 1),
      });
      event.n = wrongNote;
    }
    errors.sort((a, b) => a.bar - b.bar || a.beat - b.beat);
    return {
      title: "Error detection",
      prompt:
        "The printed hymn-style passage contains three errors. Listen to the four playings and circle each note that differs from what you hear.",
      scores: [{ abc: render(key, "4/4", grandStaff(shown)) }],
      audio: audioFrom(events, 69),
      playTonic: key,
      repeats: 4,
      solution: {
        text: errors
          .map(
            (e) =>
              "Bar " + e.bar + ", beat " + e.beat + ", " + e.voice + ": printed " + e.printed + ", played " + e.played,
          )
          .join("\n"),
        scores: [{ abc: render(key, "4/4", grandStaff(events)) }],
      },
    };
  };

  // ---- aural perception (auto-graded) ----
  // AAGO A11 / CAGO C10 ask about "compositional devices, cadence types, harmonies" from a melodic or skeleton score.
  // Here: the soprano line is printed as the melodic score, with a numbered spot for the harmony question.
  const SUSP_NAMES = { 4: "4–3", 7: "7–6", 9: "9–8" };
  G.auralPerception = function (r) {
    const key = randomKey(r, { maxAcc: 3, minorP: 0.4 });
    let meter, voiced, events, kinds;
    // prefer a passage whose suspensions are all of one kind, so "which suspension?" has one answer
    for (let tries = 0; tries < 12; tries++) {
      meter = r.pick(["4/4", "3/4", "6/8"]);
      voiced = passage(r, key, planFor(r, 2), meter);
      events = H.toEvents(voiced, decor(0.3, 0.5), r);
      kinds = new Set(Object.values(events.suspensions).map((x) => SUSP_NAMES[x.sus]));
      if (kinds.size === 1) break;
    }
    const first = voiced.phrases[0].cadence;
    const questions = [
      { q: "What is the meter?", choices: ["4/4", "3/4", "6/8"], answer: ["4/4", "3/4", "6/8"].indexOf(meter) },
      {
        q: "Is the excerpt in a major or a minor key?",
        choices: ["Major", "Minor"],
        answer: key.mode === "major" ? 0 : 1,
      },
      {
        q: "Which cadence ends the first phrase?",
        choices: ["Perfect authentic", "Imperfect authentic", "Half", "Deceptive"],
        answer: ["PAC", "IAC", "HC", "DC"].indexOf(first),
      },
    ];
    if (kinds.size <= 1) {
      const correct = kinds.size ? [...kinds][0] : "No suspension";
      const choices = ["4–3", "7–6", "9–8", "No suspension"];
      questions.push({ q: "Which suspension do you hear?", choices, answer: choices.indexOf(correct) });
    }
    // harmony at a numbered downbeat: a bar start where a chord begins and the soprano attacks
    const barLen = meter === "4/4" ? 8 : 6;
    const starts = [];
    let position = 0;
    voiced.chords.forEach((c, i) => {
      starts.push({ t: position, i });
      position += c.dur;
    });
    let pos = 0;
    const sopAt = {};
    events[3].forEach((event, index) => {
      sopAt[pos] = index;
      pos += event.dur;
    });
    const spots = starts.filter(
      (x) => x.t > 0 && x.t % barLen === 0 && sopAt[x.t] != null && !voiced.chords[x.i].fermata,
    );
    const melody = events[3].map((e) => Object.assign({}, e));
    if (spots.length) {
      const spot = r.pick(spots);
      const chord = voiced.chords[spot.i];
      melody[sopAt[spot.t]].annAbove = "1.";
      const pool = ["I", "ii", "ii6", "IV", "V", "V7", "vi", "I6", "V6", "I64", "vii°6"].map((x) =>
        H.modeSym(x, chord.key.mode),
      );
      const others = r.shuffle(pool.filter((x) => x !== chord.sym)).slice(0, 3);
      const choices = r.shuffle([chord.sym].concat(others));
      questions.push({
        q:
          "What is the harmony at the note marked 1 (bar " +
          (spot.t / barLen + 1) +
          ")" +
          (chord.key !== key ? " (in " + T.keyShort(chord.key) + ")" : "") +
          "?",
        choices,
        answer: choices.indexOf(chord.sym),
      });
    }
    return {
      title: "Aural perception",
      prompt:
        "Listen four times while following the melodic score below, which shows the top part, and then answer the questions. The passage is a generated chorale texture, while the exam uses recorded organ music.",
      scores: [
        {
          abc: render(key, meter, [{ clef: "treble", voices: [{ id: "S", events: melody }] }]),
          caption: "The melodic score shows the top part.",
        },
      ],
      audio: audioFrom(events, 76),
      playTonic: null,
      quiz: questions,
      repeats: 4,
      solution: {
        text: "The key is " + T.keyShort(key) + " and the meter is " + meter + ".\n" + analysisText(voiced),
        scores: [{ abc: render(key, meter, grandStaff(events)) }],
      },
    };
  };

  // ---- fugue ----
  // Melody tokens, used for fugue subjects and ground basses: "<degree><alt><octave>:<length>"
  //   degree  1–7, counted in the key's own scale (natural minor in minor keys)
  //   alt     optional "#" (a semitone higher) or "b" (a semitone lower), e.g. "7#" = raised leading tone in minor
  //   octave  optional "+" / "-" per octave above / below the tonic's octave
  //   length  in eighth notes (2 = quarter, 4 = half, 6 = dotted half)
  // Example: "5:2 1+:2 7#:1" = dominant (quarter), tonic an octave up (quarter), raised 7th (eighth).
  const SUBJECTS = [
    { mode: "major", s: "1:2 3:2 5:2 4:1 3:1 2:1 3:1 4:1 2:1 7-:2 1:2" },
    { mode: "major", s: "5:2 1+:2 7:1 6:1 5:1 4:1 3:2 4:1 3:1 2:2 1:2" },
    { mode: "major", s: "1:3 2:1 3:1 4:1 5:2 3:1 1:1 6:2 5:1 4:1 3:2" },
    { mode: "major", s: "5:2 6:1 5:1 4:1 3:1 2:2 5:2 1:2 7-:1 6-:1 7-:2" },
    { mode: "major", s: "1:1 2:1 3:1 1:1 5:2 5-:2 6-:1 7-:1 1:1 2:1 3:2 2:2" },
    { mode: "major", s: "1:2 5:3 4:1 3:1 1:1 2:1 7-:1 1:2 2:1 3:1 4:1 3:1" },
    { mode: "minor", s: "1:2 5:2 6:3 5:1 4:1 3:1 1:2 7#-:2 1:2" },
    { mode: "minor", s: "5:2 1+:2 7#:1 6#:1 7#:2 1+:4 5:1 4:1 3:2" },
    { mode: "minor", s: "1:3 7#-:1 1:2 3:2 2:2 1:1 7#-:1 1:2 5-:2" },
    { mode: "minor", s: "1:2 3:2 2:1 1:1 7#-:1 1:1 2:2 5-:2 6-:2 5-:2" },
    { mode: "minor", s: "5:2 6:1 5:1 4:2 3:2 1:2 7#-:2 1:2 5-:2" },
    { mode: "minor", s: "1:1 2:1 3:1 4:1 5:2 6:2 2:2 7#-:3 1:1 1:2" },
  ];
  function parseTokens(text) {
    return text.split(/\s+/).map((tok) => {
      const match = /^([1-7])(#|b)?([+-]*):(\d+)$/.exec(tok);
      if (!match) throw new Error("bad melody token " + tok);
      const oct = (match[3].match(/\+/g) || []).length - (match[3].match(/-/g) || []).length;
      return {
        deg: parseInt(match[1], 10) - 1,
        alt: match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0,
        oct,
        dur: parseInt(match[4], 10),
      };
    });
  }
  // Pitch of scale degree `deg` (0–6, may run past 6 or below 0) of `key`, `alt` semitones off,
  // with the tonic placed in octave `baseOct` (A and B tonics drop an octave so lines stay in range).
  function degreeNote(key, deg, alt, baseOct) {
    const pitchClass = T.degreePC(key, deg);
    const tonicDia = (key.t.L >= 5 ? baseOct - 1 : baseOct) * 7 + key.t.L;
    const stepNumber = tonicDia + deg;
    return { L: pitchClass.L, a: pitchClass.a + alt, o: Math.floor(stepNumber / 7) };
  }
  function realize(tokens, key, baseOct) {
    return tokens.map((token) => ({
      n: degreeNote(key, token.deg + token.oct * 7, token.alt, baseOct),
      dur: token.dur,
    }));
  }

  // Fugal answer. A real answer moves the whole subject up a 5th into the dominant key.
  // A tonal answer is needed when ^5 appears in the subject's head (its opening run of ^1 and ^5):
  // ^5 is answered by ^1 and ^1 by ^5. Notes answered "up a 4th" stay in the tonic key; the answer
  // changes over to "up a 5th" (the mutation) at the first leap after the head, so the only interval
  // that changes is a leap that grows or shrinks by one step. Every subject in SUBJECTS is written
  // to have such a leap; test/music.js checks it.
  function answerFor(subject, key) {
    const tokens = parseTokens(subject.s);
    let headLen = 0;
    while (headLen < tokens.length && (tokens[headLen].deg === 0 || tokens[headLen].deg === 4) && !tokens[headLen].alt)
      headLen++;
    const tonal = tokens.slice(0, headLen).some((token) => token.deg === 4);
    const dominant = T.dominantKey(key);
    const subj = realize(tokens, key, 4);
    // which notes are answered up a 4th (in the tonic key) instead of up a 5th (in the dominant)
    const upFourth = tokens.map(() => false);
    if (tonal) {
      let inFourth = false;
      tokens.forEach((token, i) => {
        if (i < headLen) inFourth = token.deg === 4;
        else if (inFourth && Math.abs(T.dia(subj[i].n) - T.dia(subj[i - 1].n)) >= 2) inFourth = false;
        upFourth[i] = inFourth;
      });
    }
    const ans = tokens.map((token, i) => {
      const deg = token.deg + token.oct * 7;
      if (upFourth[i]) return { n: degreeNote(key, deg + 3, token.alt, 4), dur: token.dur };
      return { n: shiftOctaveNear(degreeNote(dominant, deg, token.alt, 4), subj[i].n, 4), dur: token.dur };
    });
    return { subj, ans, tonal, upFourth };
  }
  // put `n` in the octave that makes it `steps` diatonic steps above `ref`
  function shiftOctaveNear(n, ref, steps) {
    const want = T.dia(ref) + steps;
    const o = n.o + Math.round((want - T.dia(n)) / 7);
    return { L: n.L, a: n.a, o };
  }

  G.fugue = function (r, opts) {
    const subject = r.pick(SUBJECTS);
    const key = randomKey(r, { mode: subject.mode, maxAcc: 3 });
    const { subj, ans, tonal, upFourth } = answerFor(subject, key);
    const voices = opts.voices || 3;
    const voiceNames = voices === 4 ? ["soprano", "alto", "tenor", "bass"] : ["soprano", "alto", "bass"];
    const startVoice = r.pick(voiceNames);
    const oneStaff = (notes, clef) =>
      H.renderABC({ key, meter: "4/4", staves: [{ clef: clef || "treble", voices: [{ id: "X", events: notes }] }] });
    const shift = (notes, octaves) => notes.map((e) => ({ n: { L: e.n.L, a: e.n.a, o: e.n.o + octaves }, dur: e.dur }));
    const clefFor = (voiceName) => (voiceName === "bass" || voiceName === "tenor" ? "bass" : "treble");
    const octFor = (voiceName) => (voiceName === "bass" ? -1 : voiceName === "tenor" ? -1 : 0);
    const dominant = T.dominantKey(key);
    let prompt =
      "Write the exposition of a " +
      voices +
      "-voice fugue on this subject in " +
      T.keyShort(key) +
      ", with a consistent countersubject" +
      (voices === 4 ? " in invertible counterpoint" : "") +
      ". The subject begins in the " +
      startVoice +
      ".";
    if (opts.episode) prompt += " Then write an episode leading to an entry in a related key.";
    if (opts.analysis)
      prompt =
        "Name the key, say whether the answer should be tonal or real, and give the first note of the answer. Then sketch the answer.";
    const mutationAt = upFourth.lastIndexOf(true) + 2; // 1-based note number where the answer switches to the dominant
    const why = tonal
      ? "tonal. The head of the subject has ^5, which is answered by ^1 (and ^1 by ^5), so the answer starts in " +
        T.keyShort(key) +
        " and moves into " +
        T.keyShort(dominant) +
        " at note " +
        mutationAt +
        ", where a leap changes by one step."
      : "real. The head of the subject has no ^5, so the answer is the subject moved exactly up a perfect 5th, into " +
        T.keyShort(dominant) +
        ".";
    return {
      title: opts.analysis ? "Fugue analysis" : "Fugue",
      prompt,
      scores: [
        { abc: oneStaff(shift(subj, octFor(startVoice)), clefFor(startVoice)), caption: "This is the subject." },
      ],
      solution: {
        text:
          "The key is " +
          T.keyShort(key) +
          ".\nThe answer is " +
          why +
          "\nThe answer begins on " +
          T.name(ans[0].n) +
          ".",
        scores: [{ abc: oneStaff(ans), caption: "This is the answer." }],
      },
      audio: audioFrom([subj], 84),
    };
  };

  // ---- improvisation ----
  const GROUNDS = [
    { name: "descending tetrachord (lament)", mode: "minor", meter: "3/4", s: "1:6 7-:6 6-:6 5-:6" },
    { name: "chromatic lament", mode: "minor", meter: "3/4", s: "1:6 7#-:6 7-:6 6#-:6 6-:6 5-:6" },
    { name: "passacaglia", mode: "minor", meter: "3/4", s: "1:4 7-:2 6-:4 5-:2 4-:4 5-:2 1-:6" },
    { name: "chaconne (major)", mode: "major", meter: "3/4", s: "1:6 5-:6 6-:6 3-:6 4-:6 1-:6 4-:6 5-:6" },
    { name: "folia-type", mode: "minor", meter: "3/4", s: "1:6 5-:6 1:6 7-:6 3:6 7-:6 1:4 5-:2 5-:6" },
    { name: "bergamasca", mode: "major", meter: "4/4", s: "1:2 4:2 5:2 1:2" },
    { name: "walking ground", mode: "major", meter: "4/4", s: "1:2 3:2 4:2 5:2 6:2 4:2 5:2 5-:2 1:8" },
    { name: "minor ground", mode: "minor", meter: "4/4", s: "1:2 3:2 4:2 5:2 6-:4 5-:4 1:8" },
  ];
  const HYMN_TUNES = [
    "OLD HUNDREDTH",
    "ST. ANNE",
    "NICAEA",
    "LASST UNS ERFREUEN",
    "HYFRYDOL",
    "WINCHESTER NEW",
    "DUKE STREET",
    "EIN FESTE BURG",
    "WACHET AUF",
    "LOBE DEN HERREN",
    "DIVINUM MYSTERIUM",
    "VENI EMMANUEL",
    "PICARDY",
    "AURELIA",
    "REGENT SQUARE",
    "WESTMINSTER ABBEY",
    "CWM RHONDDA",
    "TALLIS' CANON",
    "ST. THEODULPH",
    "EASTER HYMN",
    "DUNDEE",
    "ITALIAN HYMN",
    "IN BABILONE",
    "ABBOT'S LEIGH",
    "WINCHESTER OLD",
  ];
  const CHANTS = [
    ["Veni Creator Spiritus", "mode 8"],
    ["Pange lingua gloriosi", "mode 3"],
    ["Ave maris stella", "mode 1"],
    ["Victimae paschali laudes", "mode 1"],
    ["Ubi caritas", "mode 6"],
    ["Conditor alme siderum", "mode 4"],
    ["Adoro te devote", "mode 5"],
    ["Puer natus est", "mode 7"],
    ["Salve Regina (simple tone)", "mode 5"],
    ["Regina caeli (simple tone)", "mode 6"],
    ["Rorate caeli", "mode 1"],
    ["Lux aeterna", "mode 8"],
    ["Ave Regina caelorum", "mode 6"],
  ];

  G.improv = function (r, opts) {
    const kind = opts.kind || r.pick(["ground", "hymn", "chant"]);
    if (kind === "ground") {
      const ground = r.pick(GROUNDS);
      const key = randomKey(r, { mode: ground.mode, maxAcc: 3 });
      const groundEvents = realize(parseTokens(ground.s), key, 3);
      return {
        title: "Improvisation: ground bass",
        prompt:
          "Improvise five or six variations over this ground bass (" +
          ground.name +
          ", " +
          T.keyShort(key) +
          "). Plan the shape of the set, starting with a thin texture and building to a climax, and include one contrasting variation with a change of figuration or manual.",
        scores: [
          {
            abc: H.renderABC({
              key,
              meter: ground.meter,
              staves: [{ clef: "bass", voices: [{ id: "G", events: groundEvents }] }],
            }),
          },
        ],
        solution: {
          text: "One possible plan starts with a chordal statement, then has running eighths in the right hand, imitation between the hands, a quiet variation on a solo reed, and broken-chord figuration, and ends on the full plenum, perhaps with the ground in octaves.",
        },
      };
    }
    if (kind === "hymn") {
      const tune = r.pick(HYMN_TUNES);
      return {
        title: "Improvisation: hymn prelude",
        prompt:
          "Improvise a brief prelude on the hymn tune " +
          tune +
          ". Before you start, choose a form, such as a cantus firmus in the soprano or tenor, a trio, or a fughetta on the first phrase.",
        scores: [],
        solution: {
          text: "Keep the tune recognizable, cadence at the ends of its phrases, and aim for about 1½ to 2½ minutes.",
        },
      };
    }
    if (kind === "chant") {
      const chant = r.pick(CHANTS);
      return {
        title: "Improvisation: chant prelude",
        prompt:
          "Improvise a brief prelude on the chant " +
          chant[0] +
          " (" +
          chant[1] +
          "). Keep the sound of the mode by cadencing on the final and the reciting tone, and avoid leading-tone cadences unless you want one.",
        scores: [],
        solution: {
          text: "You could put the chant in the pedal as a cantus firmus under flowing modal counterpoint, put its phrases in the soprano and harmonize them in parallel triads or quartal chords, or write a short versicle-style setting in the French manner.",
        },
      };
    }
    if (kind === "phrases") {
      // CAGO C8 option 1/2
      const key = randomKey(r, { maxAcc: 3 });
      const target = key.mode === "major" ? T.dominantKey(key) : T.relMajor(key);
      const voiced = passage(r, key, [{ cadence: "PAC" }], "4/4");
      const motif = H.toEvents(voiced, 0.6, r)[3].slice(0, 5);
      const events = motif.map((e) => Object.assign({}, e));
      const used = events.reduce((s, e) => s + e.dur, 0);
      if (used % 8) events.push({ n: null, dur: 8 - (used % 8) });
      return {
        title: "Improvisation: modulating phrases",
        prompt:
          "Using this motif, improvise a 16-measure passage in two 8-measure phrases in " +
          T.keyShort(key) +
          ". The first phrase modulates to " +
          T.keyShort(target) +
          ", and the second returns to the home key. Make both cadences clear.",
        scores: [
          {
            abc: H.renderABC({
              key,
              meter: "4/4",
              staves: [{ clef: "treble", voices: [{ id: "M", events: events }] }],
            }),
            caption: "This is the motif.",
          },
        ],
        solution: {
          text:
            "One plan has the motif and a sequence in phrase 1, then a pivot chord into " +
            T.keyShort(target) +
            " and a perfect authentic cadence there. Phrase 2 starts with the motif in the new key, returns through the V7 of " +
            T.keyShort(key) +
            ", and ends with a perfect authentic cadence in the home key.",
        },
      };
    }
    if (kind === "bridge") {
      // CAGO C8 option 3
      const fromKey = randomKey(r, { mode: "major", maxAcc: 4 });
      let toKey;
      do {
        toKey = randomKey(r, { mode: "major", maxAcc: 4 });
      } while (T.sameClass(fromKey.t, toKey.t));
      return {
        title: "Improvisation: hymn bridge",
        prompt:
          "Improvise a 30-second bridge from a hymn ending in " +
          T.keyShort(fromKey) +
          " to a hymn beginning in " +
          T.keyShort(toKey) +
          ". End on the new key's V or V7 so a congregation can enter confidently.",
        scores: [],
        solution: {
          text:
            "Find a pivot chord common to both keys, or move by sequence through the circle of fifths, and then establish " +
            T.keyShort(toKey) +
            "'s dominant with a clear pedal point.",
        },
      };
    }
    // ternary (FAGO F6)
    const key = randomKey(r, { maxAcc: 3 });
    const voiced = passage(r, key, [{ cadence: "HC" }, { cadence: "PAC" }], r.pick(["4/4", "3/4"]));
    const events = H.toEvents(voiced, decor(0.5, 0.3), r);
    return {
      title: "Improvisation: ternary form",
      prompt:
        "Improvise a piece of 3 to 4 minutes in ternary form (ABA) on this theme. The B section needs a clearly identifiable secondary theme, and a contrasting key and texture will help it stand out.",
      scores: [
        {
          abc: H.renderABC({
            key,
            meter: voiced.meter,
            staves: [{ clef: "treble", voices: [{ id: "M", events: events[3] }] }],
          }),
          caption: "This is the theme.",
        },
      ],
      solution: {
        text:
          "One plan states the theme in " +
          T.keyShort(key) +
          " and develops it briefly, moves to " +
          T.keyShort(key.mode === "major" ? T.relMinor(key) : T.relMajor(key)) +
          " or the subdominant with a new registration for B, returns over a dominant pedal, and ends with a shortened A and a coda.",
      },
    };
  };

  // ---- composition starters ----
  // registrations and tempo words for the A12 opening, in the manner of recent papers (e.g. Fonds 8′ / Ped. 16′, 8′)
  const COMPOSITION_REGS = [
    ["Fonds 8′", "16′, 8′"],
    ["Flûte 8′, 4′", "Bourdon 16′, 8′"],
    ["Principal 8′, 4′", "16′, 8′, 4′"],
    ["Strings 8′ (Swell, box closed)", "soft 16′, 8′"],
  ];
  G.compositionStart = function (r, opts) {
    // AAGO A12: complete a given organ passage
    const key = randomKey(r, { maxAcc: 3 });
    const meter = r.pick(["4/4", "3/4", "6/8"]);
    const voiced = passage(r, key, [{ cadence: "HC" }], meter);
    const events = H.toEvents(voiced, decor(0.6, 0.35), r);
    const [manuals, pedal] = r.pick(COMPOSITION_REGS);
    const tempo = r.pick(["Andante", "Moderato", "Allegretto", "Adagio"]);
    // organ score: right hand (soprano and alto), left hand (tenor), pedal (bass)
    const staves = [
      {
        clef: "treble",
        name: "Man.",
        voices: [
          { id: "S", events: events[3], stem: "up" },
          { id: "A", events: events[2], stem: "down" },
        ],
      },
      { clef: "bass", voices: [{ id: "T", events: events[1] }] },
      { clef: "bass", name: "Ped.", voices: [{ id: "P", events: events[0] }] },
    ];
    return {
      title: "Composition",
      prompt:
        "Continue and finish this organ passage in about 16 measures. It is marked " +
        tempo +
        ", with " +
        manuals +
        " on the manuals and " +
        pedal +
        " in the pedal. Keep the style and texture consistent, write idiomatically for the organ, develop the opening motive, and end with a clear cadence. You don't need to copy out the given measures.",
      scores: [
        { abc: render(key, meter, staves, { organ: true, noBrace: true }), caption: "This is the given opening." },
      ],
      solution: {
        text: "When you check your work, see that it modulates and returns, that the motive is developed by sequence, inversion, or fragmentation, that the cadences are clear, that two hands and feet can play the texture, and that the pedal line suits the registration.",
      },
    };
  };

  G.cantusFirmus = function (r) {
    // FAGO F7
    const finals = [
      ["D", "Dorian"],
      ["E", "Phrygian"],
      ["G", "Mixolydian"],
      ["A", "Aeolian"],
    ];
    const [final, modeName] = r.pick(finals);
    const finalLetter = T.LETTERS.indexOf(final);
    let height = 0;
    const line = [0];
    const noteCount = 9 + r.int(4);
    while (line.length < noteCount - 2) {
      const step = r.weighted([
        [1, 4],
        [-1, 4],
        [2, 2],
        [-2, 2],
        [3, 1],
        [-3, 1],
      ]);
      const next = height + step;
      if (next < -2 || next > 6) continue;
      if (
        Math.abs(step) >= 2 &&
        line.length > 1 &&
        Math.sign(line[line.length - 1] - line[line.length - 2]) === Math.sign(step) &&
        Math.abs(line[line.length - 1] - line[line.length - 2]) >= 2
      )
        continue;
      height = next;
      line.push(height);
    }
    line.push(1, 0);
    const cantusEvents = line.map((x) => ({
      n: T.fromDia(4 * 7 + finalLetter + x - (finalLetter >= 5 ? 7 : 0), 0),
      dur: 8,
    }));
    const key = T.mkKey("C", 0, "major");
    return {
      title: "16th-century counterpoint",
      prompt:
        "Write two (or three) voices above or below this cantus firmus in the " +
        modeName +
        ' mode, in the style of Palestrina: mostly stepwise, consonant downbeats, suspensions prepared and resolved, and no parallel perfect intervals. Set the text "Kyrie eleison" with correct syllable stress.',
      scores: [
        {
          abc: H.renderABC({
            key,
            meter: "4/4",
            staves: [{ clef: "treble", voices: [{ id: "CF", events: cantusEvents }] }],
          }),
          caption: "This is the cantus firmus, in the " + modeName + " mode.",
        },
      ],
      solution: {
        text: "When you check your work, see that the first and last intervals are perfect, that the cadences use the 2–1 and 7–8 clausulae with the leading tone raised where the mode allows it (not in Phrygian), and that each leap is followed by a step in the opposite direction.",
      },
    };
  };

  // ---- written prompts from banks ----
  const ANALYSIS_PIECES = [
    "Mozart, Piano Sonata in C major, K. 545, first movement (sonata form)",
    'Haydn, Symphony No. 94 "Surprise", second movement (theme and variations)',
    "Mozart, Eine kleine Nachtmusik, K. 525, third movement (minuet and trio)",
    "Beethoven, Piano Sonata Op. 49 No. 2, first movement",
    "Beethoven, Piano Sonata Op. 2 No. 1, third movement (minuet and trio)",
    'Schumann, Album for the Young, Op. 68 No. 10 "Fröhlicher Landmann"',
    'Schumann, Album for the Young, Op. 68 No. 8 "Wilder Reiter"',
    "Chopin, Prelude in E minor, Op. 28 No. 4",
    "Chopin, Prelude in C minor, Op. 28 No. 20",
    "Brahms, Intermezzo in A major, Op. 118 No. 2 (ternary)",
    "Bach, Invention No. 1 in C major, BWV 772",
    "Bach, Invention No. 8 in F major, BWV 779",
    "Bach, Prelude in C major from The Well-Tempered Clavier I, BWV 846",
    'Schubert, "Heidenröslein", D. 257',
    "Haydn, Piano Sonata in C major, Hob. XVI:35, first movement",
    "Mendelssohn, Organ Sonata No. 2, Grave–Adagio",
    // Recent AAGO papers have used orchestral scores with transposing instruments.
    "Haydn, Symphony No. 104 in D major, third movement (horns and trumpets in D)",
    "Mozart, Symphony No. 40 in G minor, K. 550, third movement (horns in G and B♭)",
    "Beethoven, Symphony No. 1 in C major, Op. 21, third movement (horns in C)",
  ];
  // CAGO C13 asks for "a short binary or ternary piece", and its first question asks which of the two it is, so
  // the CAGO list holds only pieces whose form a published index records as binary or ternary. Each entry keeps
  // the form as that index labels it (rounded binary is a kind of binary form; compound ternary is ternary with
  // sections that are themselves binary), and the solution shows it so the reader can check their answer. The
  // prompt leaves the form out, because naming it would give the answer away.
  const UTK_INDEX = "Music Theory Materials (University of Tennessee, Knoxville), Composition Index: ";
  const UTK_BINARY = UTK_INDEX + "Binary Form, https://musictheorymaterials.utk.edu/composition-index-binary-form";
  const UTK_ROUNDED =
    UTK_INDEX + "Rounded Binary Form, https://musictheorymaterials.utk.edu/composition-index-rounded-binary-form";
  const UTK_TERNARY = UTK_INDEX + "Ternary Form, https://musictheorymaterials.utk.edu/composition-index-ternary-form";
  const BINARY_TERNARY_PIECES = [
    { piece: "Chopin, Prelude in E minor, Op. 28 No. 4", form: "binary", src: UTK_BINARY },
    { piece: "Chopin, Prelude in B minor, Op. 28 No. 6", form: "binary", src: UTK_BINARY },
    { piece: "Chopin, Prelude in A major, Op. 28 No. 7", form: "binary", src: UTK_BINARY },
    { piece: "Chopin, Prelude in C minor, Op. 28 No. 20", form: "binary", src: UTK_BINARY },
    { piece: "Brahms, Waltz, Op. 39 No. 3", form: "binary", src: UTK_BINARY },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 4 "Ein Choral"', form: "binary", src: UTK_BINARY },
    { piece: "Mozart, Allegro in B♭ major, K. 3", form: "rounded binary", src: UTK_ROUNDED },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 1 "Melodie"', form: "rounded binary", src: UTK_ROUNDED },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 2 "Soldatenmarsch"', form: "rounded binary", src: UTK_ROUNDED },
    {
      piece: 'Schumann, Album for the Young, Op. 68 No. 10 "Fröhlicher Landmann"',
      form: "rounded binary",
      src: UTK_ROUNDED,
    },
    {
      piece: 'Schumann, Album for the Young, Op. 68 No. 17 "Kleiner Morgenwanderer"',
      form: "rounded binary",
      src: UTK_ROUNDED,
    },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 3 "Trällerliedchen"', form: "ternary", src: UTK_TERNARY },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 8 "Wilder Reiter"', form: "ternary", src: UTK_TERNARY },
    { piece: 'Schumann, Album for the Young, Op. 68 No. 9 "Volksliedchen"', form: "ternary", src: UTK_TERNARY },
    { piece: 'Schumann, "Vogel als Prophet", Waldszenen, Op. 82 No. 7', form: "ternary", src: UTK_TERNARY },
    { piece: "Mendelssohn, Song without Words, Op. 19b No. 1", form: "ternary", src: UTK_TERNARY },
    { piece: "Brahms, Intermezzo in A major, Op. 76 No. 6", form: "ternary", src: UTK_TERNARY },
    { piece: "Brahms, Intermezzo in A major, Op. 118 No. 2", form: "compound ternary", src: UTK_TERNARY },
    { piece: "Chopin, Mazurka in A minor, Op. 7 No. 2", form: "compound ternary", src: UTK_TERNARY },
    { piece: "Schubert, Moment musical in A♭ major, Op. 94 No. 6, D. 780", form: "compound ternary", src: UTK_TERNARY },
  ];
  // ChM Ch4 is the analysis of a choral work. All public domain in the U.S.; scores on IMSLP or CPDL.
  const CHORAL_PIECES = [
    'Tallis, "If ye love me"',
    "Byrd, Ave verum corpus",
    "Victoria, O magnum mysterium (motet)",
    "Palestrina, Missa Papae Marcelli, Kyrie",
    'Schütz, "Die mit Tränen säen", SWV 378 (Geistliche Chormusik)',
    'Bach, Jesu, meine Freude, BWV 227, first movement and the fugue "Ihr aber seid nicht fleischlich"',
    "Mozart, Ave verum corpus, K. 618",
    'Mendelssohn, "Richte mich, Gott", Op. 78 No. 2',
    "Bruckner, Locus iste",
    'Brahms, "Wie lieblich sind deine Wohnungen" (Ein deutsches Requiem, fourth movement)',
    "Fauré, Cantique de Jean Racine, Op. 11",
    "Stanford, Beati quorum via, Op. 38 No. 3",
    'Parry, "My soul, there is a country" (Songs of Farewell)',
    "Rachmaninoff, Bogoroditse Devo (All-Night Vigil, No. 6)",
  ];
  const ANALYSIS_QUESTIONS = {
    CAGO: [
      "Identify the form (binary or ternary) and chart the phrase structure.",
      "Mark every cadence and name its type.",
      "Identify the thematic material and any return.",
      "Name two significant harmonic features with measure numbers (e.g., a secondary dominant, a Neapolitan).",
      "Suggest a composer and stylistic period, giving reasons.",
    ],
    AAGO: [
      "Give an opinion on the composer and approximate date of composition. (2 points)",
      "Identify the overall form. (1 point)",
      "Using measure numbers, chart the main sections, tonal centers, and phrase endings, labeling cadences PAC, IAC, HC, or DC. (10–12 points)",
      "Provide a Roman-numeral analysis of one passage that tonicizes several keys. (9–10 points)",
      "Answer short questions on compositional devices (sequence, pedal point, augmented sixth, stretto) and performance markings. (3 points)",
    ],
    ChM: [
      "Chart the form against the text: where each line or verse of text begins, and how the music marks it.",
      "Describe the texture section by section (homophony, points of imitation, canon, polychoral writing), with measure numbers.",
      "Mark the main cadences and tonal (or modal) centers, and name one striking harmony and how it is reached.",
      "Show how the composer sets the words: syllabic or melismatic writing, word painting, and stress.",
      "Suggest a composer and period, and name two things a choir would need to rehearse in this piece.",
    ],
  };
  G.analysis = function (r, opts) {
    const choral = opts.level === "ChM";
    const formPiece = opts.level === "CAGO" ? r.pick(BINARY_TERNARY_PIECES) : null;
    const piece = formPiece ? formPiece.piece : r.pick(choral ? CHORAL_PIECES : ANALYSIS_PIECES);
    const questions = ANALYSIS_QUESTIONS[opts.level] || ANALYSIS_QUESTIONS.AAGO;
    const where = choral ? "IMSLP or CPDL have public-domain editions" : "IMSLP has a public-domain edition";
    return {
      title: choral ? "Choral analysis" : "Analysis",
      prompt:
        "Use a score of " +
        piece +
        " (" +
        where +
        "). Answer as you would on the exam, as if you didn't know the composer.\n" +
        questions.map((question, i) => i + 1 + ". " + question).join("\n") +
        (/Symphony/.test(piece) ? "\nRead the transposing instruments at sounding pitch when you name chords." : ""),
      scores: [],
      solution: {
        text:
          "Give yourself about " +
          (choral ? "35" : "70") +
          " minutes for this item, then check your answers against a published analysis or with a colleague." +
          (formPiece
            ? " The composition index of Music Theory Materials (University of Tennessee, Knoxville) lists this piece as " +
              formPiece.form +
              "."
            : ""),
      },
    };
  };
  const ESSAYS = [
    "Trace how orchestral imitative stops on early 20th-century American instruments shaped the repertoire written for them. Discuss at least two builders and three composers.",
    "The municipal and concert-hall organ in America, 1890–1930: who played it, what was played, and why did the culture fade?",
    "Transcriptions and original works: assess the place of orchestral transcriptions in the American symphonic organ tradition.",
    "Describe the 'American Classic' ideal and how it modified the symphonic organ. What repertoire did it seek to serve?",
    "Compare the registration demands of a Sowerby work and a late-Romantic French work on a 1920s American symphonic organ.",
    "The revival of interest in the American symphonic organ since the late 20th century: restorations, recordings, and new repertoire.",
  ];
  G.essay = function (r) {
    const pick = r.shuffle(ESSAYS).slice(0, 3);
    return {
      title: "Essay",
      prompt:
        'The 2027 essay subject is "The American Symphonic Organ: Its Development and Associated Repertoire." The exam gives three topics of its own; the three below were written for this app as practice. Choose one and write for about an hour.\n' +
        pick.map((topic, i) => i + 1 + ". " + topic).join("\n"),
      scores: [],
      solution: {
        text: "A strong essay makes an argument and supports it with specific instruments, their builders and dates, named repertoire, and accurate terminology. Spend about 10 minutes on an outline before you write.",
      },
    };
  };
  const ENSEMBLES = [
    "flute, oboe, clarinet in B♭, bassoon, horn in F, and strings",
    "2 flutes, 2 clarinets in B♭, 2 horns in F, and strings",
    "string quartet",
    "brass quintet: 2 trumpets in B♭, horn in F, trombone, tuba",
    "woodwind quintet: flute, oboe, clarinet in A, horn in F, bassoon",
    "oboe, English horn, 2 bassoons, and strings",
  ];
  G.orchestration = function (r) {
    const ensemble = r.pick(ENSEMBLES);
    const key = randomKey(r, { maxAcc: 3 });
    const voiced = passage(r, key, planFor(r, 2), "4/4");
    const events = H.toEvents(voiced, decor(0.4, 0.3), r);
    return {
      title: "Orchestration",
      prompt:
        "Orchestrate this keyboard passage for " +
        ensemble +
        ". Write the transposing instruments at their written pitch and keep every part within a practical range.",
      scores: [{ abc: render(key, "4/4", grandStaff(events)) }],
      solution: {
        text: "Check the transpositions: the B♭ clarinet and trumpet are written a major 2nd higher than they sound, the A clarinet a minor 3rd higher, the F horn and English horn a perfect 5th higher, and the double bass an octave higher.",
      },
    };
  };
  const TEXTS = [
    "Ubi caritas et amor, Deus ibi est.",
    "Ave verum corpus, natum de Maria Virgine.",
    "O salutaris hostia, quae caeli pandis ostium.",
    "The Lord is my shepherd: therefore can I lack nothing.",
    "I was glad when they said unto me: We will go into the house of the Lord.",
    "Lord, let me know mine end, and the number of my days.",
    "Kyrie eleison. Christe eleison. Kyrie eleison.",
    "Nunc dimittis servum tuum, Domine, secundum verbum tuum in pace.",
  ];
  G.choralComposition = function (r) {
    const text = r.pick(TEXTS);
    const voiceParts = r.pick(["SATB", "SSA", "TTBB", "SAB"]);
    const measures = r.pick([16, 20, 24]);
    return {
      title: "Composition for voices",
      prompt:
        "Compose a work for unaccompanied " +
        voiceParts +
        ' voices on the text "' +
        text +
        '" Make it about ' +
        measures +
        " measures long. The requirements ask for musical imagination and a clear structure, and the parts should be singable.",
      scores: [],
      solution: {
        text: "When you check your work, see that stressed syllables fall on strong beats, that each part is singable in range and without awkward leaps, that the harmony has a clear plan with at least one tonicization, and that the texture contrasts homophony with imitation.",
      },
    };
  };
  const CHM_PIECES = [
    [
      "Palestrina, Sicut cervus / Sitivit anima mea",
      [
        "matching vowels on long melismas",
        "balancing entries so each point of imitation is heard",
        "tactus: conducting in a steady half-note pulse",
        "tuning open fifths and octaves at cadences",
      ],
    ],
    [
      "Brahms, Geistliches Lied",
      [
        "the double canon: making the canonic voices audible",
        "legato over long German phrases",
        "the final Amen: pacing the crescendo",
        "consonants placed together on German text",
      ],
    ],
    [
      "Britten, Jubilate Deo in C",
      [
        "rhythmic precision in syncopated entries",
        "crisp diction at speed",
        "dynamic contrast between sections",
        "coordinating with the accompanist",
      ],
    ],
    [
      "Finzi, I Praise the Tender Flower",
      [
        "shaping long lines in strophic verses",
        "intonation in close harmony",
        "text-led rubato",
        "blend in the lower parts",
      ],
    ],
    [
      "French, Tantum ergo",
      [
        "Latin vowels and ecclesiastical pronunciation",
        "tuning sustained chords",
        "phrase shape and breath planning",
        "dynamic control at soft levels",
      ],
    ],
  ];
  G.rehearsal = function (r) {
    const [piece, issues] = r.pick(CHM_PIECES);
    const pick = r.shuffle(issues).slice(0, 2);
    return {
      title: "Rehearsal and direction",
      prompt:
        "Suppose the examiners ask you to rehearse a section of " +
        piece +
        " with a choir of four singers, since the requirements promise at least four (SATB). Plan about 8 minutes of rehearsal (a practice length; the requirements set none), saying what you will fix first, how you will demonstrate, and how you will check that it worked. In this piece, work especially on " +
        pick[0] +
        ", and also on " +
        pick[1] +
        ".",
      scores: [],
      solution: {
        text: "A good rehearsal starts with a sing-through, finds the problems, fixes them one specific instruction at a time with a repeat after each, and ends with a run in context. Keep talking to a minimum and conduct the pulse clearly.",
      },
    };
  };

  // The rules each generator applies, so every exercise can cite them. The exam item it follows
  // comes from js/levels.js (AGO Professional Certification Requirements for 2027).
  const ALDWELL =
    "Aldwell, Schachter & Cadwallader, Harmony and Voice Leading (5th ed., 2019): four-part voice leading (no parallel 5ths/8ves, resolved leading tones and 7ths)";
  const SRC = {
    sightReadGrand: ALDWELL,
    sightReadTrio: ALDWELL + "; trio texture modeled on Bach, Trio Sonatas BWV 525–530",
    openScore: ALDWELL + "; R. O. Morris & H. Ferguson, Preparatory Exercises in Score Reading (1931)",
    transposition: ALDWELL + '; Grove Music Online, s.v. "Transposition"',
    figuredBass:
      "Figures derived from the voiced chord (" +
      "Kostka, Payne & Almén, Tonal Harmony, figured bass); F. T. Arnold, The Art of Accompaniment from a Thorough-Bass (1931)",
    harmonize: ALDWELL + "; Frackenpohl, Harmonization at the Piano (6th ed., 1991)",
    progressions: ALDWELL + "; Frackenpohl, Harmonization at the Piano",
    dictation: ALDWELL,
    errorDetection: ALDWELL,
    auralPerception: "Kostka, Payne & Almén, Tonal Harmony: cadences and chord functions",
    fugue:
      "Tonal/real answer rules: Gauldin, A Practical Approach to 18th-Century Counterpoint (1988); Gedalge, Traité de la fugue (1901)",
    improv: "Gerre Hancock, Improvising: How to Master the Art (1994); Jeffrey Brillhart, Breaking Free (2011)",
    compositionStart: ALDWELL,
    cantusFirmus: "Fux, Gradus ad Parnassum (1725), trans. Mann; Jeppesen, Counterpoint (1939)",
    analysis:
      "Caplin, Classical Form (1998); Kostka, Payne & Almén, Tonal Harmony; the forms of the CAGO pieces from the " +
      "composition index of Music Theory Materials (University of Tennessee, Knoxville)",
    essay:
      "Subject as stated for FAGO F9 in the 2027 requirements; the three practice topics are written for this app, since the exam sets its own",
    orchestration: "Samuel Adler, The Study of Orchestration (4th ed., 2016): transpositions and ranges",
    choralComposition: "Topic as stated for FAGO F12 in the 2027 requirements",
    rehearsal:
      "Repertoire and choir size as listed for ChM Ch1 in the 2027 requirements; " +
      "Collins, Teaching Choral Music (2nd ed., 1999)",
  };

  const api = {
    G,
    SRC,
    randomKey,
    passage,
    render,
    grandStaff,
    audioFrom,
    SUBJECTS,
    answerFor,
    parseTokens,
    realize,
    transposeChoice,
    GROUNDS,
    HYMN_TUNES,
    CHANTS,
    analysisText,
    BINARY_TERNARY_PIECES,
  };
  root.Gen = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
