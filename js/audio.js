/* Small additive organ synth for the ear tests and drills. Each note sums four sine partials: the fundamental (8′),
 * the octave (4′), the twelfth (2⅔′), and the fifteenth (2′), with a fast attack and release and no chiff. */
(function (root) {
  "use strict";
  let context = null,
    master = null,
    live = [];
  function ensure() {
    if (!context) {
      const AudioContextClass = root.AudioContext || root.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      // Four voices of four partials sum to a peak of about 4 × 1.7 = 6.8, so 0.16 keeps the mix near full scale
      // (6.8 × 0.16 ≈ 1.1) and the compressor catches the rest. The value was set by trial, not by a listening test.
      master.gain.value = 0.16;
      const compressor = context.createDynamicsCompressor();
      master.connect(compressor);
      compressor.connect(context.destination);
    }
    if (context.state === "suspended") context.resume();
    return context;
  }
  // frequency in hertz of a MIDI note number (A4 = 69 = 440 Hz)
  const hertz = (midiNumber) => 440 * Math.pow(2, (midiNumber - 69) / 12);
  function voiceAt(midiNumber, startTime, duration) {
    const envelope = context.createGain();
    // a 25 ms rise and a 30 ms fall, short enough to sound like an organ's speech but long enough to avoid clicks
    // (set by trial)
    envelope.gain.setValueAtTime(0, startTime);
    envelope.gain.linearRampToValueAtTime(1, startTime + 0.025);
    envelope.gain.setValueAtTime(1, startTime + Math.max(0.03, duration - 0.04));
    envelope.gain.linearRampToValueAtTime(0, startTime + duration + 0.03);
    envelope.connect(master);
    // [harmonic number, amplitude, waveform]: a soft principal-like chorus. The amplitudes were set by trial, not
    // matched to a recorded organ.
    const partials = [
      [1, 1.0, "sine"],
      [2, 0.42, "sine"],
      [3, 0.12, "sine"],
      [4, 0.16, "sine"],
    ];
    const oscillators = partials.map(([multiple, amplitude, type]) => {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = hertz(midiNumber) * multiple;
      const partialGain = context.createGain();
      // notes above E5 (MIDI 76) are turned down to 0.7 so the top line doesn't stand out; this value too was set by trial
      partialGain.gain.value = amplitude * (midiNumber > 76 ? 0.7 : 1);
      oscillator.connect(partialGain);
      partialGain.connect(envelope);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + 0.06);
      return oscillator;
    });
    live.push(...oscillators);
  }
  // notes: [{midi, start, dur}] (seconds)
  function play(notes, opts) {
    if (!ensure()) return 0;
    stop();
    const startTime = context.currentTime + 0.06 + ((opts && opts.offset) || 0);
    let end = 0;
    for (const note of notes) {
      voiceAt(note.midi, startTime + note.start, note.dur);
      end = Math.max(end, note.start + note.dur);
    }
    return end;
  }
  function stop() {
    for (const oscillator of live) {
      try {
        oscillator.stop();
      } catch (e) {
        /* already stopped */
      }
    }
    live = [];
  }
  // The tonic chord the exam plays before an ear test, as notes to play first. It is the chord only: the exam's measure
  // of metronome is not played.
  function tonicChord(key, T) {
    const tonic = T.degreePC(key, 0),
      third = T.degreePC(key, 2),
      fifth = T.degreePC(key, 4);
    const midiAt = (pitchClass, octave) => T.midi({ L: pitchClass.L, a: pitchClass.a, o: octave });
    return [midiAt(tonic, 3), midiAt(third, 4), midiAt(fifth, 4), midiAt(tonic, 5)].map((midiNumber) => ({
      midi: midiNumber,
      start: 0,
      dur: 1.4,
    }));
  }
  root.OrganAudio = { play, stop, tonicChord, available: () => !!(root.AudioContext || root.webkitAudioContext) };
})(typeof window !== "undefined" ? window : globalThis);
