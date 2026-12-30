/* Four-part progression generator, SATB voicing (dynamic programming over voice-leading costs),
 * figured-bass figures, and ABC rendering. Depends on Theory. */
(function (root) {
  "use strict";
  const T = root.Theory || (typeof require !== "undefined" ? require("./theory.js") : null);

  // ---------- progression grammar (major-mode symbols; mapped for minor) ----------
  const NEXT = {
    I: [
      ["IV", 3],
      ["ii", 2],
      ["ii6", 3],
      ["vi", 3],
      ["V", 2],
      ["V6", 2],
      ["I6", 2],
      ["IV6", 1],
      ["vii°6", 1],
      ["V43", 1],
      ["ii65", 1],
    ],
    I6: [
      ["IV", 3],
      ["ii6", 2],
      ["ii", 1],
      ["V", 2],
      ["ii65", 2],
      ["V43", 1],
    ],
    ii: [
      ["V", 4],
      ["V7", 3],
      ["I64", 2],
      ["vii°6", 1],
    ],
    ii6: [
      ["V", 4],
      ["V7", 3],
      ["I64", 3],
      ["V/V", 1],
    ],
    ii65: [
      ["V", 3],
      ["V7", 2],
      ["I64", 3],
    ],
    iii: [
      ["vi", 3],
      ["IV", 2],
    ],
    IV: [
      ["V", 3],
      ["V7", 2],
      ["I", 2],
      ["I64", 2],
      ["vii°6", 1],
      ["V/V", 1],
      ["ii6", 1],
    ],
    IV6: [
      ["V", 2],
      ["V6", 1],
      ["ii65", 1],
    ],
    V: [
      ["I", 4],
      ["vi", 2],
      ["V7", 1],
      ["I6", 1],
    ],
    V6: [["I", 4]],
    V7: [
      ["I", 4],
      ["vi", 2],
    ],
    V65: [["I", 4]],
    V43: [
      ["I", 3],
      ["I6", 2],
    ],
    V42: [["I6", 4]],
    "vii°6": [
      ["I", 3],
      ["I6", 2],
    ],
    vi: [
      ["ii", 3],
      ["IV", 3],
      ["ii6", 3],
      ["V", 1],
      ["IV6", 1],
      ["ii65", 1],
      ["iii", 1],
    ],
    I64: [
      ["V", 3],
      ["V7", 3],
    ],
    "V/V": [
      ["V", 3],
      ["I64", 1],
    ],
    "V7/V": [["V", 3]],
    "V65/V": [["V", 3]],
  };
  const PREDOM = ["ii", "ii6", "ii65", "IV", "IV6", "V/V", "V7/V", "V65/V"];
  const MINOR_MAP = {
    I: "i",
    I6: "i6",
    I64: "i64",
    ii: "ii°",
    ii6: "ii°6",
    ii65: "iiø65",
    iii: "III",
    IV: "iv",
    IV6: "iv6",
    vi: "VI",
    "vii°6": "vii°6",
    "V/V": "V/V",
    "V7/V": "V7/V",
    "V65/V": "V65/V",
  };
  function modeSym(sym, mode) {
    return mode === "minor" ? MINOR_MAP[sym] || sym : sym;
  }

  // Builds a phrase of n chords ending with a cadence. Returns array of major-style symbols.
  function buildPhrase(r, chordCount, cadence, opts) {
    opts = opts || {};
    const allowMinorBad = (symbol) => !(opts.mode === "minor" && (symbol === "ii" || symbol === "iii")); // ii° root position avoided; skip III in walk
    for (let tries = 0; tries < 400; tries++) {
      let tail;
      if (cadence === "PAC")
        tail = r.pick([
          ["ii6", "V7", "I"],
          ["IV", "V", "I"],
          ["I64", "V7", "I"],
          ["I64", "V", "I"],
          ["ii65", "V", "I"],
          ["ii", "V7", "I"],
        ]);
      else if (cadence === "IAC")
        tail = r.pick([
          ["IV", "V", "I"],
          ["ii6", "V7", "I"],
          ["I", "V65", "I"],
          ["IV", "vii°6", "I"],
          ["ii6", "V", "I"],
        ]);
      else if (cadence === "HC")
        tail = r.pick([
          ["I6", "ii6", "V"],
          ["ii6", "I64", "V"],
          ["IV", "I64", "V"],
          ["I", "IV", "V"],
          ["vi", "V/V", "V"],
          ["I", "ii6", "V"],
        ]);
      else
        tail = r.pick([
          ["ii6", "V7", "vi"],
          ["IV", "V", "vi"],
          ["I64", "V7", "vi"],
        ]); // DC
      const head = [opts.start || "I"];
      while (head.length < chordCount - tail.length) {
        const choices = (NEXT[head[head.length - 1]] || []).filter(
          ([symbol]) => allowMinorBad(symbol) && symbol !== "I64",
        );
        if (!choices.length) break;
        head.push(r.weighted(choices));
      }
      if (head.length !== chordCount - tail.length) continue;
      const last = head[head.length - 1];
      if (!(NEXT[last] || []).some(([symbol]) => symbol === tail[0])) continue;
      if (!allowMinorBad(tail[0])) continue;
      // avoid immediate repeats
      const full = head.concat(tail);
      let hasRepeat = false;
      for (let i = 1; i < full.length; i++) if (full[i] === full[i - 1]) hasRepeat = true;
      if (hasRepeat) continue;
      return full;
    }
    // fallback (rarely reached): a plain opening walk into the first cadence formula
    const tail =
      cadence === "PAC"
        ? ["ii6", "V7", "I"]
        : cadence === "IAC"
          ? ["IV", "V", "I"]
          : cadence === "HC"
            ? ["I", "ii6", "V"]
            : ["IV", "V", "vi"];
    const fill = ["I", "vi", "IV", "I6", "ii", "I", "vi", "IV"];
    const head = fill.slice(0, Math.max(0, chordCount - tail.length));
    if (head[head.length - 1] === tail[0]) head[head.length - 1] = "vi";
    return head.concat(tail);
  }

  // ---------- voicing ----------
  const RANGE = { B: [40, 60], T: [48, 67], A: [55, 74], S: [60, 79] };

  function notesInRange(pcs, lowMidi, highMidi) {
    const out = [];
    for (let o = 1; o <= 6; o++)
      for (const pitchClass of pcs) {
        const n = { L: pitchClass.L, a: pitchClass.a, o };
        const midiNumber = T.midi(n);
        if (midiNumber >= lowMidi && midiNumber <= highMidi) out.push(n);
      }
    return out.sort((x, y) => T.midi(x) - T.midi(y));
  }

  // Voicing costs. Hard rules return Infinity (or skip the candidate); everything else adds a cost, and the voicer
  // keeps the cheapest path through the passage. One unit is roughly "one small fault a teacher would mark". The
  // sizes below were set by trial (generate passages, look at the scores, adjust), not derived from a source, so
  // read them as the order of preference they produce rather than as measured values.
  function candidates(chord, ctx) {
    const tones = chord.tones;
    const bassNotes = notesInRange([chord.bassPC], RANGE.B[0], RANGE.B[1]);
    const upper = {
      T: notesInRange(tones, RANGE.T[0], RANGE.T[1]),
      A: notesInRange(tones, RANGE.A[0], RANGE.A[1]),
      S: notesInRange(tones, RANGE.S[0], RANGE.S[1]),
    };
    const leadingTone = chord.ltPC;
    const seventhTone = chord.seventh ? tones[3] : null;
    const fifth = tones[2];
    const out = [];
    for (const bass of bassNotes)
      for (const tenor of upper.T)
        for (const alto of upper.A)
          for (const soprano of upper.S) {
            const bassMidi = T.midi(bass),
              tenorMidi = T.midi(tenor),
              altoMidi = T.midi(alto),
              sopranoMidi = T.midi(soprano);
            if (!(sopranoMidi > altoMidi && altoMidi > tenorMidi && tenorMidi > bassMidi)) continue;
            if (sopranoMidi - altoMidi > 12 || altoMidi - tenorMidi > 12 || tenorMidi - bassMidi > 19) continue;
            const voices = [bass, tenor, alto, soprano];
            // completeness
            let cost = 0;
            let ok = true;
            for (let i = 0; i < tones.length; i++) {
              const present = voices.some((n) => T.sameClass(n, tones[i]));
              if (!present) {
                // only the 5th may be left out, and only in root position: freely in a 7th chord (cheap), and in a
                // final triad, where a tripled root is the usual reason (dearer, so a complete chord still wins)
                if (i === 2 && (chord.seventh ? chord.inv === 0 : chord.final && chord.inv === 0))
                  cost += chord.seventh ? 0.5 : 1.5;
                else {
                  ok = false;
                  break;
                }
              }
            }
            if (!ok) continue;
            const count = (pc) => voices.filter((n) => T.sameClass(n, pc)).length;
            if (leadingTone && count(leadingTone) > 1) continue;
            if (seventhTone && count(seventhTone) > 1) continue;
            // doubling preferences: cadential 6/4 doubles the bass (strong, 4); a diminished triad doubles its 3rd;
            // a root-position triad prefers the root, then the 5th (1), then the 3rd (3 in major, where a doubled
            // major 3rd sounds heavy; 1.2 in minor); a deceptive vi doubles its 3rd; a major first-inversion triad
            // avoids doubling its bass, the chord's 3rd (1)
            const doubled = tones.filter((tone) => count(tone) >= 2);
            if (chord.cad64) {
              if (!T.sameClass(doubled[0] || {}, chord.bassPC)) cost += 4;
            } else if (chord.quality === "d") {
              if (!doubled.some((tone) => T.sameClass(tone, tones[1]))) cost += 1;
            } else if (!chord.seventh) {
              if (chord.inv === 0) {
                if (doubled.some((tone) => T.sameClass(tone, tones[0]))) cost += 0;
                else if (doubled.some((tone) => T.sameClass(tone, fifth))) cost += 1;
                else cost += chord.quality === "M" ? 3 : 1.2;
                if (chord.dcVi) {
                  if (!doubled.some((tone) => T.sameClass(tone, tones[1]))) cost += 1;
                }
              } else if (chord.inv === 1) {
                if (doubled.some((tone) => T.sameClass(tone, chord.bassPC)) && chord.quality === "M") cost += 1;
              }
            }
            // cadence soprano constraints
            if (chord.sopTarget === "tonic" && !T.sameClass(soprano, chord.tonicPC)) continue;
            if (chord.sopTarget === "notTonic" && T.sameClass(soprano, chord.tonicPC)) continue;
            // the first chord's soprano should be a chord tone a melody can start from (root, 3rd or 5th)
            if (
              chord.first &&
              !(T.sameClass(soprano, tones[0]) || T.sameClass(soprano, tones[1]) || T.sameClass(soprano, fifth))
            )
              cost += 1;
            // keep the soprano in a singable middle (MIDI 63–76, E♭4–E5) and the bass out of the tenor's range
            // (above MIDI 56, A♭3); small costs, so they only break ties between otherwise good voicings
            if (sopranoMidi > 76) cost += 0.8;
            if (sopranoMidi < 63) cost += 0.6;
            if (bassMidi > 56) cost += 0.4;
            out.push({ v: voices, cost });
          }
    return out;
  }

  function semis(from, to) {
    return T.midi(to) - T.midi(from);
  }
  function steps(from, to) {
    return T.dia(to) - T.dia(from);
  }

  // The cost of moving from voicing `prev` of chord `prevChord` to voicing `next` of chord `nextChord`.
  // Voicings are [bass, tenor, alto, soprano].
  function transitionCost(prev, prevChord, next, nextChord) {
    let cost = 0;
    const prevNotes = prev.v,
      nextNotes = next.v;
    for (let i = 0; i < 4; i++) {
      const ds = Math.abs(steps(prevNotes[i], nextNotes[i]));
      const leap = Math.abs(semis(prevNotes[i], nextNotes[i])); // size of the move in semitones
      // augmented melodic intervals: 2nd, 3rd, 4th, 5th (hard rule: awkward to sing)
      if ((ds === 1 && leap === 3) || (ds === 3 && leap === 6) || (ds === 4 && leap === 8) || (ds === 2 && leap === 5))
        return Infinity;
      if (ds === 4 && leap === 6 && i !== 0) return Infinity; // diminished 5th leap in upper voices
      if (i === 3) {
        // soprano: no leap over a major 6th except the octave; steps are free, a 3rd costs a little, a larger leap
        // or a repeated note costs most (2.2), so the top line moves mostly by step and doesn't stall
        if (leap > 9 && leap !== 12) return Infinity;
        cost += leap === 0 ? 2.2 : leap <= 2 ? 0 : leap <= 4 ? 0.9 : 2.2;
      } else if (i > 0) {
        // alto and tenor: stay close to the last note (0.32 per semitone), with extra cost for a 4th or wider (1)
        // and for anything wider than a 5th (3), so inner voices move as little as the chord allows
        if (leap > 9) return Infinity;
        cost += leap * 0.32 + (leap > 7 ? 3 : leap > 4 ? 1 : 0);
      } else {
        // bass: leaps are normal (only 0.08 per semitone, up to an octave), but repeating a note costs 1 so the bass
        // line keeps moving
        if (leap > 12) return Infinity;
        cost += leap * 0.08 + (leap === 0 ? 1.0 : 0);
      }
      // overlap: a voice may not move past where the voice next to it just was
      if (i < 3 && T.midi(nextNotes[i]) >= T.midi(prevNotes[i + 1])) return Infinity;
      if (i > 0 && T.midi(nextNotes[i]) <= T.midi(prevNotes[i - 1])) return Infinity;
    }
    // parallel / consecutive perfect intervals
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++)
        if (T.parallelPerfect(prevNotes[i], prevNotes[j], nextNotes[i], nextNotes[j])) return Infinity;
    // hidden (direct) 5ths and octaves: bass and soprano move the same way into a perfect interval with the
    // soprano leaping (more than a whole step); allowed when the soprano moves by step
    {
      const bassMove = semis(prevNotes[0], nextNotes[0]),
        sopranoMove = semis(prevNotes[3], nextNotes[3]);
      const outer = T.intervalClass(nextNotes[0], nextNotes[3]);
      const sameWay = Math.sign(bassMove) === Math.sign(sopranoMove) && bassMove !== 0;
      if ((outer === 0 || outer === 7) && sameWay && Math.abs(sopranoMove) > 2) return Infinity;
    }
    // tendency tones
    const resolvesToTonic = prevChord.ltPC && nextChord.rootPCInKey && nextChord.isTonicOf(prevChord);
    for (let i = 0; i < 4; i++) {
      if (prevChord.ltPC && T.sameClass(prevNotes[i], prevChord.ltPC) && resolvesToTonic) {
        const rises = semis(prevNotes[i], nextNotes[i]) === 1;
        if (!rises) {
          // the leading tone must rise in the outer voices and before a deceptive vi; an inner voice may drop to
          // the 5th to complete the tonic chord, at a cost (1.8) that makes rising the usual choice
          if (i === 3 || i === 0 || nextChord.dcVi) return Infinity;
          cost += 1.8;
        }
      }
      if (prevChord.seventh && T.sameClass(prevNotes[i], prevChord.tones[3])) {
        const sameRoot =
          T.sameClass(prevChord.tones[0], nextChord.tones[0]) &&
          prevChord.sym.replace(/\d/g, "") === nextChord.sym.replace(/\d/g, "");
        // a chord 7th resolves down by step unless the next chord is the same harmony
        const move = semis(prevNotes[i], nextNotes[i]);
        if (!sameRoot && !(move === -1 || move === -2)) return Infinity;
      }
      if (prevChord.cad64 && i > 0) {
        // 6th and 4th above bass resolve down by step
        const aboveBass = ((steps(prevNotes[0], prevNotes[i]) % 7) + 7) % 7;
        if (aboveBass === 5 || aboveBass === 3) {
          const move = semis(prevNotes[i], nextNotes[i]);
          if (!(move === -1 || move === -2)) return Infinity;
        }
      }
    }
    return cost;
  }

  function decorateChord(k, sym, flags) {
    const spec = T.chordSpec(k, sym);
    const tonic = T.degreePC(k, 0);
    spec.tonicPC = tonic;
    // leading tone if dominant-function or secondary dominant
    if (spec.sec)
      spec.ltPC = spec.tones[1]; // 3rd of a secondary dominant is the applied leading tone
    else if (spec.deg === 4 && (spec.quality === "M" || spec.quality === "Mm7")) spec.ltPC = spec.tones[1];
    else if (spec.deg === 6) spec.ltPC = spec.tones[0];
    spec.rootPCInKey = true;
    spec.isTonicOf = function (prev) {
      if (!prev.ltPC) return false;
      const target = T.transposeNote({ L: prev.ltPC.L, a: prev.ltPC.a, o: 4 }, 1, 1);
      return this.tones.some((tone) => T.sameClass(tone, target));
    };
    Object.assign(spec, flags || {});
    return spec;
  }

  // Choose one voicing per chord with the lowest total cost (dynamic programming over the candidates). Each candidate
  // gets a random 0–0.9 added, under one small fault, so the same progression is voiced differently from seed to
  // seed without the noise overriding a real preference.
  function voice(chords, r) {
    const options = chords.map((chord) => candidates(chord).map((c) => ({ v: c.v, cost: c.cost + r() * 0.9 })));
    for (let i = 0; i < options.length; i++) if (!options[i].length) return null;
    // bestCost[i][j]: cheapest total cost of chords 0..i ending with option j; from[i][j]: the option of chord i-1 on
    // that path
    const bestCost = [options[0].map((c) => c.cost)],
      from = [options[0].map(() => -1)];
    for (let i = 1; i < chords.length; i++) {
      const rowCost = [],
        rowFrom = [];
      for (let j = 0; j < options[i].length; j++) {
        let cheapest = Infinity,
          cheapestPrev = -1;
        for (let prevOption = 0; prevOption < options[i - 1].length; prevOption++) {
          if (bestCost[i - 1][prevOption] === Infinity) continue;
          const total =
            bestCost[i - 1][prevOption] +
            transitionCost(options[i - 1][prevOption], chords[i - 1], options[i][j], chords[i]);
          if (total < cheapest) {
            cheapest = total;
            cheapestPrev = prevOption;
          }
        }
        rowCost.push(cheapest + options[i][j].cost);
        rowFrom.push(cheapestPrev);
      }
      bestCost.push(rowCost);
      from.push(rowFrom);
    }
    const lastRow = bestCost[bestCost.length - 1];
    let pick = 0;
    for (let j = 1; j < lastRow.length; j++) if (lastRow[j] < lastRow[pick]) pick = j;
    if (lastRow[pick] === Infinity) return null;
    const out = [];
    for (let i = chords.length - 1; i >= 0; i--) {
      out.unshift(options[i][pick].v);
      pick = from[i][pick];
    }
    return out;
  }

  // ---------- passage generation ----------
  // Phrase lengths: [number of chords, length of the final chord in eighths]. Every chord but the last lasts one
  // beat (a quarter note; a dotted quarter in 6/8), so each choice fills whole bars
  // (4/4: 2, 2, 3 bars; 3/4: 3, 2, 4 bars; 6/8: 4, 3, 5 bars).
  const PHRASE_SHAPES = {
    "4/4": [
      [[7, 4], 3],
      [[5, 8], 1],
      [[9, 8], 1],
    ],
    "3/4": [
      [[7, 6], 3],
      [[4, 6], 1],
      [[10, 6], 1],
    ],
    "6/8": [
      [[7, 6], 3],
      [[5, 6], 1],
      [[9, 6], 1],
    ],
  };
  const BEAT = { "4/4": 2, "3/4": 2, "6/8": 3 }; // eighths per beat
  const BAR = { "4/4": 8, "3/4": 6, "6/8": 6 }; // eighths per bar
  // opts: { seed, key, phrases:[{cadence, key?, pivot?, pivotLabel?}], meter: "4/4"|"3/4"|"6/8", sameLength? }
  // sameLength: true keeps every phrase at 7 chords (used where an exercise expects a fixed shape).
  function makePassage(opts) {
    const r = typeof opts.seed === "function" ? opts.seed : T.rng(opts.seed || 1);
    const home = opts.key;
    const meter = opts.meter || "4/4";
    for (let attempt = 0; attempt < 30; attempt++) {
      const chords = [],
        meta = [];
      opts.phrases.forEach((phrase, phraseIndex) => {
        const k = phrase.key || home;
        const [chordCount, finalDur] = opts.sameLength ? PHRASE_SHAPES[meter][0][0] : r.weighted(PHRASE_SHAPES[meter]);
        const durs = Array(chordCount - 1)
          .fill(BEAT[meter])
          .concat([finalDur]);
        let start = phraseIndex === 0 ? "I" : phrase.pivot || r.pick(["I", "I", "vi", "IV", "I6"]);
        if (k.mode === "minor" && start === "iii") start = "I";
        const syms = buildPhrase(r, chordCount, phrase.cadence, { start, mode: k.mode });
        syms.forEach((localSym, i) => {
          const sym = modeSym(localSym, k.mode);
          const last = i === syms.length - 1;
          const flags = {
            phrase: phraseIndex,
            idx: i,
            dur: durs[i],
            fermata: last,
            first: chords.length === 0,
            final: last && phraseIndex === opts.phrases.length - 1,
            sopTarget: last
              ? phrase.cadence === "PAC"
                ? "tonic"
                : phrase.cadence === "IAC"
                  ? "notTonic"
                  : null
              : null,
            dcVi: last && phrase.cadence === "DC",
            cadence: last ? phrase.cadence : null,
            pivot: i === 0 && phrase.pivotLabel ? phrase.pivotLabel : null,
            local: localSym,
          };
          chords.push(decorateChord(k, sym, flags));
        });
        meta.push({ key: k, cadence: phrase.cadence });
      });
      const voicing = voice(chords, r);
      if (voicing) return { key: home, meter, chords, voicing, phrases: meta };
    }
    return null;
  }

  // ---------- melodic decoration: passing tones, neighbor tones, suspensions ----------
  // Turns a voiced passage into per-voice note lists [{n, dur, ci, ...}] (durations in eighths; ci = chord index).
  // decor: a number (chance of a passing tone, as before) or
  //   { passing, neighbor, suspension }: the chance, for each pair of neighboring chords, of trying each decoration.
  // At most one voice is decorated per chord, so two voices never move in eighths against each other.
  // Suspensions are 4–3, 7–6, or 9–8 in an upper voice, prepared by the same note in the chord before and resolved
  // down by step; the result lists them in `.suspensions` (chord index -> {voice, sus, res}) for figured bass.
  function toEvents(passage, decor, r) {
    const chances = typeof decor === "number" ? { passing: decor } : decor || {};
    const { chords, voicing } = passage;
    const chordCount = chords.length;
    // slots[voiceIndex][i] = the notes that voice plays during chord i
    const slots = [0, 1, 2, 3].map((voiceIndex) =>
      chords.map((chord, i) => [{ n: voicing[i][voiceIndex], dur: chord.dur, ci: i, fermata: chord.fermata }]),
    );
    const busy = new Set(); // chords already decorated
    const suspensions = {};
    for (let i = 0; i < chordCount - 1; i++) {
      if (busy.has(i)) continue;
      if (chances.suspension && !busy.has(i + 1) && r.chance(chances.suspension)) {
        const suspension = trySuspension(passage, i, r);
        if (suspension) {
          // held for the first half of the chord (two eighths of a dotted quarter), resolved on the rest
          const next = chords[i + 1],
            held = Math.ceil(next.dur / 2);
          slots[suspension.voice][i + 1] = [
            { n: voicing[i][suspension.voice], dur: held, ci: i + 1, susp: i + 1 },
            { n: voicing[i + 1][suspension.voice], dur: next.dur - held, ci: i + 1, fermata: next.fermata },
          ];
          slots[suspension.voice][i][slots[suspension.voice][i].length - 1].tie = true;
          suspensions[i + 1] = suspension;
          busy.add(i + 1);
          continue;
        }
      }
      if (chords[i].dur < 2 || chords[i].dur > 3 || chords[i].fermata) continue;
      let deco = null;
      if (chances.passing && r.chance(chances.passing)) deco = tryPassing(passage, i, r);
      if (!deco && chances.neighbor && r.chance(chances.neighbor)) deco = tryNeighbor(passage, i, r);
      if (deco) {
        slots[deco.voice][i] = [
          { n: voicing[i][deco.voice], dur: chords[i].dur - 1, ci: i }, // in 6/8: quarter + eighth
          { n: deco.note, dur: 1, ci: i, passing: true },
        ];
        busy.add(i);
      }
    }
    const barLen = BAR[passage.meter] || 8;
    const voices = slots.map((list) => mergeTies(list.flat(), barLen));
    voices.suspensions = suspensions;
    return voices;
  }
  // A tied note that stays inside one bar is written as one longer note (e.g. quarter tied to eighth = dotted quarter).
  function mergeTies(events, barLen) {
    const out = [];
    let pos = 0;
    for (const event of events) {
      const prev = out[out.length - 1];
      if (
        prev &&
        prev.tie &&
        prev.n &&
        event.n &&
        T.midi(prev.n) === T.midi(event.n) &&
        [3, 4, 6, 8].includes(prev.dur + event.dur) &&
        Math.floor((pos - prev.dur) / barLen) === Math.floor((pos + event.dur - 1) / barLen)
      ) {
        out[out.length - 1] = Object.assign({}, prev, { dur: prev.dur + event.dur, tie: false, susp: event.susp }); // keeps the earlier chord index
      } else out.push(Object.assign({}, event));
      pos += event.dur;
    }
    return out;
  }
  // Would an eighth note `eighth` in voice `voiceIndex`, on the second half of chord i, make parallels or crossings?
  function eighthIsClean(voicing, i, voiceIndex, eighth) {
    const nextNote = voicing[i + 1][voiceIndex];
    for (let other = 0; other < 4; other++) {
      if (other === voiceIndex) continue;
      const otherHeld = voicing[i][other],
        otherNext = voicing[i + 1][other];
      // the lower and higher of two notes, so intervals are measured upward
      const lowHigh = (x, y) => (T.midi(x) < T.midi(y) ? [x, y] : [y, x]);
      const [prevLow, prevHigh] = lowHigh(eighth, otherHeld),
        [nextLow, nextHigh] = lowHigh(nextNote, otherNext);
      if (T.parallelPerfect(prevLow, prevHigh, nextLow, nextHigh)) return false;
      if (other < voiceIndex && T.midi(eighth) <= T.midi(otherHeld)) return false;
      if (other > voiceIndex && T.midi(eighth) >= T.midi(otherHeld)) return false;
    }
    return true;
  }
  // the diatonic note one step up or down from `from` in key k (raising ^6/^7 in minor where a line rises to the tonic)
  function stepFrom(k, from, dir, target) {
    const targetDia = T.dia(from) + dir;
    const L = ((targetDia % 7) + 7) % 7;
    const deg = (((L - k.t.L) % 7) + 7) % 7;
    const raise =
      k.mode === "minor"
        ? {
            raise7: deg === 6 && (dir > 0 || !target),
            raise6: dir > 0 && deg === 5 && target && T.sameClass(target, T.degreePC(k, 6, { raise7: true })),
          }
        : null;
    const pitchClass = T.degreePC(k, deg, raise);
    const note = { L: pitchClass.L, a: pitchClass.a, o: Math.floor(targetDia / 7) };
    const semitones = Math.abs(T.midi(note) - T.midi(from));
    return semitones >= 1 && semitones <= 2 ? note : null;
  }
  // passing tone: a voice that moves a third fills it in with a step
  function tryPassing(passage, i, r) {
    const { chords, voicing } = passage;
    for (const voiceIndex of r.shuffle([1, 2, 3, 0])) {
      const fromNote = voicing[i][voiceIndex],
        toNote = voicing[i + 1][voiceIndex];
      if (Math.abs(T.dia(toNote) - T.dia(fromNote)) !== 2) continue;
      const passingNote = stepFrom(chords[i].key, fromNote, T.dia(toNote) > T.dia(fromNote) ? 1 : -1, toNote);
      if (
        !passingNote ||
        Math.abs(T.midi(toNote) - T.midi(passingNote)) > 2 ||
        Math.abs(T.midi(toNote) - T.midi(passingNote)) < 1
      )
        continue;
      if (eighthIsClean(voicing, i, voiceIndex, passingNote)) return { voice: voiceIndex, note: passingNote };
    }
    return null;
  }
  // neighbor tone: an upper voice that repeats a note steps away and back
  function tryNeighbor(passage, i, r) {
    const { chords, voicing } = passage;
    for (const voiceIndex of r.shuffle([1, 2, 3])) {
      const repeated = voicing[i][voiceIndex];
      if (T.midi(repeated) !== T.midi(voicing[i + 1][voiceIndex])) continue;
      const neighborNote = stepFrom(chords[i].key, repeated, r.chance(0.5) ? 1 : -1, null);
      if (neighborNote && eighthIsClean(voicing, i, voiceIndex, neighborNote))
        return { voice: voiceIndex, note: neighborNote };
    }
    return null;
  }
  // suspension: an upper voice that steps down into chord i+1 holds its note over the beat, then resolves
  function trySuspension(passage, i, r) {
    const { chords, voicing } = passage;
    const prev = chords[i],
      next = chords[i + 1];
    if (next.dur < 2 || next.cad64 || prev.cad64 || next.seventh) return null;
    const bass = voicing[i + 1][0];
    for (const voiceIndex of r.shuffle([1, 2, 3])) {
      const heldNote = voicing[i][voiceIndex],
        resolution = voicing[i + 1][voiceIndex];
      if (
        T.dia(heldNote) - T.dia(resolution) !== 1 ||
        T.midi(heldNote) - T.midi(resolution) > 2 ||
        T.midi(heldNote) - T.midi(resolution) < 1
      )
        continue;
      if ((prev.ltPC && T.sameClass(heldNote, prev.ltPC)) || (prev.seventh && T.sameClass(heldNote, prev.tones[3])))
        continue;
      const above = T.dia(heldNote) - T.dia(bass);
      const simpleSteps = above % 7;
      const kind =
        simpleSteps === 3 ? [4, 3] : simpleSteps === 6 ? [7, 6] : simpleSteps === 1 && above > 7 ? [9, 8] : null;
      if (!kind) continue;
      // the note of resolution must not sound in another upper voice against the suspension (9–8 doubles the bass, which is fine)
      if ([1, 2, 3].some((other) => other !== voiceIndex && T.sameClass(voicing[i + 1][other], resolution))) continue;
      // the held note must not cross the voices around it
      if (
        (voiceIndex < 3 && T.midi(heldNote) >= T.midi(voicing[i + 1][voiceIndex + 1])) ||
        T.midi(heldNote) <= T.midi(voicing[i + 1][voiceIndex - 1])
      )
        continue;
      return { voice: voiceIndex, sus: kind[0], res: kind[1], note: heldNote };
    }
    return null;
  }

  // ---------- figured bass ----------
  const FIG_STD = { 0: [], 1: ["6"], 2: ["6", "4"] };
  const FIG7 = { 0: ["7"], 1: ["6", "5"], 2: ["4", "3"], 3: ["4", "2"] };
  // Figures for chord `chord` over `bassNote`, with accidentals relative to key signature `sig`.
  // susp (optional, from toEvents): {sus, res, note} writes the suspension as "4–3", "7–6" or "9–8".
  function figures(chord, bassNote, sig, susp) {
    const base = (chord.seventh ? FIG7 : FIG_STD)[String(chord.inv)].slice();
    const marks = {};
    const extras = [];
    const accFor = (tone) => (tone.a - sig[tone.L] > 0 ? (tone.a === 0 ? "♮" : "♯") : tone.a === 0 ? "♮" : "♭");
    for (let i = 0; i < chord.tones.length; i++) {
      if (i === chord.inv) continue;
      const tone = chord.tones[i];
      if (tone.a === sig[tone.L]) continue;
      const num = (((tone.L - bassNote.L) % 7) + 7) % 7; // 2=3rd,4=5th,5=6th,3=4th,1=2nd,6=7th
      const fig = String({ 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }[num]);
      const acc = accFor(tone);
      if (base.includes(fig)) marks[fig] = acc;
      else if (fig === "3") extras.push({ fig: "3", acc, bare: true });
      else extras.push({ fig, acc });
    }
    let out = base.map((figure) => (marks[figure] ? marks[figure] + figure : figure));
    for (const extra of extras) {
      if (extra.bare)
        out.push(extra.acc); // a lone accidental means the 3rd
      else out.unshift(extra.acc + extra.fig);
    }
    if (susp) {
      // the resolution figure (a bare accidental means the 3rd) joins the suspension figure: 4–3, 4–♯, 7–6, 9–8
      const isRes = (s) => (susp.res === 3 ? !/\d/.test(s) || /3$/.test(s) : new RegExp(susp.res + "$").test(s));
      const resIndex = out.findIndex(isRes);
      const resTxt =
        resIndex >= 0
          ? /\d/.test(out[resIndex])
            ? out[resIndex]
            : out[resIndex] || String(susp.res)
          : String(susp.res);
      if (resIndex >= 0) out.splice(resIndex, 1);
      const susNote = susp.note,
        susAccidental = susNote.a === sig[susNote.L] ? "" : accFor(susNote);
      out.push(susAccidental + susp.sus + "–" + resTxt);
    }
    // order top-down by numeric value (first number of each figure; a bare accidental counts as 3)
    const figureValue = (s) => (/\d/.test(s) ? parseInt(s.match(/\d/)[0], 10) : 3);
    out.sort((x, y) => figureValue(y) - figureValue(x));
    return out;
  }

  // ---------- ABC rendering ----------
  const ABC_ACC = { "-2": "__", "-1": "_", 0: "=", 1: "^", 2: "^^" };
  function abcPitch(n) {
    let text = T.LETTERS[n.L];
    if (n.o >= 5) {
      text = text.toLowerCase();
      text += "'".repeat(n.o - 5);
    } else text += ",".repeat(4 - n.o);
    return text;
  }
  function durStr(eighths) {
    return eighths === 1 ? "" : String(eighths);
  }
  function abcKey(k) {
    const tonicName = T.LETTERS[k.t.L] + (k.t.a === 1 ? "#" : k.t.a === -1 ? "b" : "");
    return tonicName + (k.mode === "minor" ? "m" : "");
  }

  // events: [{n|null, dur, hidden?, fermata?, ann?: [strings below], annAbove?}]
  function voiceToABC(events, sig, barLen) {
    let out = "",
      pos = 0,
      state = {};
    events.forEach((event) => {
      if (pos > 0 && pos % barLen === 0) {
        out += " | ";
        state = {};
      }
      let token = "";
      if (event.annAbove) token += '"^' + event.annAbove + '"';
      if (event.ann) for (const annotation of event.ann) token += '"_' + annotation + '"';
      if (event.fermata) token += "H";
      if (!event.n) token += "z" + durStr(event.dur);
      else if (event.hidden) token += "x" + durStr(event.dur);
      else {
        const key = event.n.L + ":" + event.n.o;
        const current = key in state ? state[key] : sig[event.n.L];
        if (event.n.a !== current) {
          token += ABC_ACC[String(event.n.a)];
          state[key] = event.n.a;
        }
        token += abcPitch(event.n) + durStr(event.dur) + (event.tie ? "-" : "");
      }
      out += token + " ";
      pos += event.dur;
    });
    return out + "|]";
  }

  // layout: "grand" (S+A treble, T+B bass), "open" (4 staves), "trio" (RH, LH, Ped), or custom staves
  function renderABC(opts) {
    const sig = T.keySig(opts.key);
    const barLen = BAR[opts.meter] || 8;
    let abc = "X:1\n";
    if (opts.title) abc += "T:" + opts.title + "\n";
    abc += "M:" + opts.meter + "\nL:1/8\n";
    if (opts.tempo) abc += "Q:1/4=" + opts.tempo + "\n";
    const staves = opts.staves; // [{id, clef, voices:[{id, events, stem}]}]
    const groups = staves.map((staff) =>
      staff.voices.length > 1
        ? "(" + staff.voices.map((staffVoice) => staffVoice.id).join(" ") + ")"
        : staff.voices[0].id,
    );
    // brace: all staves; bracket: all staves; organ: brace the two manual staves, pedal staff below
    const brace = opts.organ
      ? "{" + groups.slice(0, 2).join(" ") + "} " + groups.slice(2).join(" ")
      : opts.brace
        ? "{" + groups.join(" ") + "}"
        : opts.bracket
          ? "[" + groups.join(" ") + "]"
          : groups.join(" ");
    if (staves.length > 1 || staves[0].voices.length > 1) abc += "%%score " + brace + "\n";
    staves.forEach((staff) =>
      staff.voices.forEach((staffVoice) => {
        abc +=
          "V:" +
          staffVoice.id +
          " clef=" +
          staff.clef +
          (staffVoice.stem ? " stem=" + staffVoice.stem : "") +
          (staff.name && staffVoice === staff.voices[0] ? ' name="' + staff.name + '"' : "") +
          "\n";
      }),
    );
    abc += "K:" + abcKey(opts.key) + "\n";
    staves.forEach((staff) =>
      staff.voices.forEach((staffVoice) => {
        abc += "[V:" + staffVoice.id + "] " + voiceToABC(staffVoice.events, sig, barLen) + "\n";
      }),
    );
    return abc;
  }

  const api = {
    NEXT,
    PREDOM,
    modeSym,
    buildPhrase,
    decorateChord,
    voice,
    makePassage,
    toEvents,
    figures,
    renderABC,
    voiceToABC,
    abcPitch,
    abcKey,
    RANGE,
  };
  root.Harmony = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
