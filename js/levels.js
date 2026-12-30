/* 2027 AGO certification structure (from "AGO Professional Certification Requirements for 2027", TAO July 2026),
 * with study guidance and links to the generators that produce practice for each item.
 * Each level: agoPage (the AGO's resources page for that level), examDate (YYYY-MM-DD, drives the countdown and study plan), display text (date, deadline, fee, where, pass;
 * sourced as REQUIREMENTS.logistics says),
 * and sections of items. Each item: id and points as in the requirements, kind (rep, service, keyboard, ear, written,
 * knowledge, choir), guide (study advice), and optionally gen: [generator name in js/generators.js, options] plus alt
 * (other options the "New exercise" button rotates through) or topics (question-bank topics for knowledge items). */
(function (root) {
  "use strict";
  // transposition intervals allowed by the requirements: up to a major 2nd (SPC, CAGO, AAGO) or a major 3rd (FAGO)
  const transpositionIntervals = { M2: [["up a major 2nd", 2], ["down a major 2nd", -2], ["up a minor 2nd", 1], ["down a minor 2nd", -1]] };
  transpositionIntervals.M3 = transpositionIntervals.M2.concat([["up a minor 3rd", 3], ["down a minor 3rd", -3], ["up a major 3rd", 4], ["down a major 3rd", -4]]);

  const LEVELS = [
    {
      id: "SPC", agoPage: "https://old.agohq.org/service-playing-test/", examDate: "2027-03-31", name: "Service Playing", short: "SPC", date: "Any date Oct. 1, 2026 – Mar. 31, 2027", deadline: "Application closes Mar. 1, 2027", fee: "$250",
      where: "Any chapter with a suitable organ and a recording setup can hold it, and your own church organ is allowed.",
      eligibility: "You can take it in any order, and no other certificate is needed.", pass: "More than 50% on every item and more than 70% overall.",
      sections: [{ name: "Service (one sitting)", items: [
        { id: "S1", name: "Prelude repertoire", pts: 20, kind: "rep", guide: "You play one polished piece from List A, B, or C. Record yourself weekly and listen the next day for steadiness and articulation." },
        { id: "S2", name: "Opening hymn in two transpositions", pts: 20, kind: "keyboard", gen: ["transposition", { intervals: transpositionIntervals.M2, count: 2, phrases: 2, embellish: 0, original: false }], guide: "The booklet names the two keys. Practice each stanza in both keys until you can lead at tempo with no hesitation. Think in scale degrees and intervals, not new note names." },
        { id: "S3", name: "Psalm with singer", pts: 20, kind: "service", guide: "You accompany the refrain and all verses as you would for a congregation. Rehearse with your actual singer and breathe with the text." },
        { id: "S4", name: "Anthem accompaniment", pts: 20, kind: "service", guide: "Where the accompaniment is marked tacet, play the vocal parts. Mark registration changes and cue points in your copy." },
        { id: "S5", name: "Middle hymn", pts: 20, kind: "service", guide: "Play an introduction and three stanzas, with pedal in at least one stanza, some contrast between stanzas, and the booklet harmonization for stanza 1." },
        { id: "S6", name: "Vocal solo: Fauré Pie Jesu", pts: 20, kind: "service", guide: "The exam uses the Rutter edition. Follow the score exactly and support the singer's breathing." },
        { id: "S7", name: "Offertory repertoire", pts: 20, kind: "rep", guide: "This is a second list piece, different from the one in S1." },
        { id: "S8", name: "Sight-reading", pts: 20, kind: "keyboard", gen: ["sightReadGrand", {}], guide: "The examiners grade notes, rhythm, and steadiness of tempo. Choose a tempo you can hold and keep going through mistakes." },
        { id: "S9", name: "Closing hymn", pts: 20, kind: "service", guide: "The requirements are the same as for S5, with a third hymn." },
        { id: "S10", name: "Postlude repertoire", pts: 20, kind: "rep", guide: "This is the third list piece." }
      ] }]
    },
    {
      id: "CAGO", agoPage: "https://old.agohq.org/ago-colleague-certification/", examDate: "2027-05-14", name: "Colleague", short: "CAGO", date: "Fri., Nov. 13, 2026 or Fri., May 14, 2027", deadline: "May sitting: application Jan. 1 – Mar. 1, 2027", fee: "$350 (section $200)",
      where: "Any chapter can hold it, on an organ you don't normally play.", eligibility: "You can take it in any order, and no other certificate is needed.", pass: "More than 50% on every item and more than 70% per section.",
      sections: [
        { name: "Section 1: Practical", items: [
          { id: "C1", name: "Repertoire (Lists A, B, C)", pts: 60, kind: "rep", guide: "You play one piece from each list. The examiners judge registration as well as notes, so plan registrations for an unfamiliar organ, with alternatives." },
          { id: "C2", name: "Choral accompaniment: Stanford Nunc dimittis in G", pts: 20, kind: "rep", guide: "Accompany as you would for a choir, with a steady tempo, clear entries, and good balance." },
          { id: "C3", name: "Vocal solo: Vaughan Williams \"The Call\"", pts: 20, kind: "rep", guide: "The examiners listen for phrasing and style, and for a registration that doesn't cover the voice." },
          { id: "C4", name: "Two hymns", pts: 20, kind: "service", guide: "Each hymn has an introduction and three stanzas, with pedal in at least one stanza and the booklet harmonization for stanza 1." },
          { id: "C5", name: "Trio sight-reading", pts: 20, kind: "keyboard", gen: ["sightReadTrio", {}], guide: "You read three staves at the marked tempo. For 10 minutes a day, read trio sonata slow movements and chorale preludes at the level of the Orgelbüchlein." },
          { id: "C6", name: "Harmonization", pts: 20, kind: "keyboard", gen: ["harmonize", {}], guide: "The melody is a simple hymn tune, a plainsong, or a folk-style tune. Decide the cadences first, then write the bass, then the inner voices." },
          { id: "C7", name: "Transposition (≤ M2)", pts: 20, kind: "keyboard", gen: ["transposition", { intervals: transpositionIntervals.M2, count: 1, phrases: 2, original: false }], guide: "The passage is in four homophonic parts and up to 8 measures long, played at a steady, moderate pace. Practice daily from a hymnal in random keys." },
          { id: "C8", name: "Improvisation", pts: 20, kind: "keyboard", gen: ["improv", { kind: "phrases" }], alt: [["improv", { kind: "bridge" }]], guide: "You choose one of three tasks: 8 measures in two phrases with a modulation, 16 measures on a given motif, or a 30-second bridge between two hymns in different keys. The 30 minutes of preparation at the piano cover C6 to C8 together." }
        ] },
        { name: "Section 2: Written (2 hours)", items: [
          { id: "C9", name: "Aural dictation: missing tones, two parts", pts: 20, kind: "ear", gen: ["dictation", { missing: true, phrases: 1 }], guide: "The proctor plays the tonic chord and one measure of metronome, then the excerpt four times with 45 seconds between playings. Fill in the bass first, then the soprano." },
          { id: "C10", name: "Aural perception", pts: 20, kind: "ear", gen: ["auralPerception", {}], guide: "You get a score of the top part only and answer questions on devices, cadences, harmonies, and style. Listen to a lot of organ music while following the score." },
          { id: "C11", name: "Fugue analysis", pts: 20, kind: "written", gen: ["fugue", { analysis: true }], guide: "The questions ask for the key, the order of entries, whether the answer is tonal or real, the countersubject, and other devices. Practice by analyzing fugue expositions from the Well-Tempered Clavier." },
          { id: "C12", name: "Continuo realization (written)", pts: 20, kind: "written", gen: ["figuredBass", { written: true }], guide: "Write three-voice right-hand chords over a figured bass, using common-practice voice leading." },
          { id: "C13", name: "Composition analysis", pts: 20, kind: "written", gen: ["analysis", { level: "CAGO" }], guide: "You analyze a short binary or ternary piece for its phrases, cadences, themes, and chords, and suggest its composer and period." }
        ] }
      ]
    },
    {
      id: "AAGO", agoPage: "https://old.agohq.org/associateship-certification/", examDate: "2027-06-03", name: "Associateship", short: "AAGO", date: "Thu., June 3 – Fri., June 4, 2027", deadline: "Application Jan. 1 – Apr. 1, 2027", fee: "$475 (section $300)",
      where: "The practical section is at a designated exam center with two examiners. The written section may be taken at any chapter.", eligibility: "You can take it in any order, and no other certificate is needed. You must hold it at least a year before taking the FAGO.", pass: "More than 50% on every item and more than 70% per section.",
      sections: [
        { name: "Section 1: Practical", items: [
          { id: "A1", name: "Repertoire (Lists A–D, one slow movement)", pts: 80, kind: "rep", guide: "You play four pieces in recital order, exactly one of them a marked slow movement. Have them ready to perform by March so that April and May can go to keyboard skills." },
          { id: "A2", name: "Hymn with interlude", pts: 20, kind: "service", guide: "Play an introduction and three stanzas, with an interlude between stanzas 2 and 3 that may modulate. Prepare a written-out interlude you trust." },
          { id: "A3", name: "Open-score sight-reading (G and F clefs)", pts: 20, kind: "keyboard", gen: ["openScore", {}], guide: "You read four staves. Read Bach chorales and Renaissance motets from open score daily. Keep the outer voices accurate first; the inner voices can be simplified." },
          { id: "A4", name: "Harmonization: melody, then unfigured bass", pts: 20, kind: "keyboard", gen: ["harmonize", { mixed: true }], guide: "Part of the exercise gives a melody and part gives an unfigured bass. During the 30 minutes of preparation, find the cadences and their keys." },
          { id: "A5", name: "Transposition with pedals (≤ M2)", pts: 20, kind: "keyboard", gen: ["transposition", { intervals: transpositionIntervals.M2, count: 1, phrases: 2, pedal: true }], guide: "Pedals are required, and you may play the passage once in the original key. Practice transposing hymns up and down by half and whole steps." },
          { id: "A6", name: "Improvisation", pts: 20, kind: "keyboard", gen: ["improv", { kind: "ground" }], alt: [["improv", { kind: "hymn" }], ["improv", { kind: "chant" }]], guide: "You choose five or six variations on a ground bass, a hymn prelude, or a chant prelude. Prepare a set of reliable variation textures in advance." },
          { id: "A7", name: "Continuo realization (played)", pts: 20, kind: "keyboard", gen: ["figuredBass", {}], guide: "You get only the bass and figures of a chorale or a short instrumental movement. Play the figures as three-voice right-hand chords and keep the soprano smooth." }
        ] },
        { name: "Section 2: Written, part 1 (3 hours)", items: [
          { id: "A8", name: "Analysis", pts: 60, kind: "written", gen: ["analysis", { level: "AAGO" }], guide: "The questions ask for the composer and date, the form, a chart of sections, keys, and cadences, a Roman-numeral analysis of a passage, and short questions on devices. Recent exams used orchestral and keyboard scores." },
          { id: "A9", name: "Fugue exposition (3 voices)", pts: 40, kind: "written", gen: ["fugue", { voices: 3 }], guide: "The subject may begin in any voice and must appear in all three. A consistent countersubject is expected, and no cadence is required." }
        ] },
        { name: "Section 2: Written, part 2 (3 hours)", items: [
          { id: "A10", name: "Aural dictation: melody and two parts", pts: 30, kind: "ear", gen: ["dictation", { kind: "melody", phrases: 2 }], alt: [["dictation", { phrases: 1 }]], guide: "The proctor plays the tonic chord and a measure of metronome, then the excerpt four times with 45 seconds between playings. Write the rhythm first, then the pitches by scale degree." },
          { id: "A11", name: "Aural perception (pre- and post-1750)", pts: 40, kind: "ear", gen: ["auralPerception", {}], guide: "You hear two organ excerpts and get a melodic score and a skeleton score. Expect questions on registration (cornet, cromorne, voix humaine, strings, flutes), meter, cadences, the final chord, and the composer and nationality." },
          { id: "A12", name: "Composition: complete a passage", pts: 30, kind: "written", gen: ["compositionStart", {}], guide: "Continue and finish a given organ passage in a consistent style that suits the organ. Practice finishing the openings of chorale preludes in 45 minutes." }
        ] }
      ]
    },
    {
      id: "ChM", agoPage: "https://old.agohq.org/choirmaster/", examDate: "2027-06-02", name: "Choir Master", short: "ChM", date: "Wed., June 2, 2027", deadline: "Application Jan. 1 – Apr. 1, 2027", fee: "$500 (section $300)",
      where: "The practical section is at a designated exam center with a live ensemble. The written section may be taken at any chapter.", eligibility: "You can take it in any order, and no other certificate is needed. It is a separate choral certificate, not a step after the AAGO.", pass: "More than 50% on every item and more than 70% per section.",
      sections: [
        { name: "Section 1: Practical", items: [
          { id: "Ch1", name: "Rehearsal and direction", pts: 120, kind: "choir", gen: ["rehearsal", {}], guide: "The works are Palestrina's Sicut cervus and Sitivit, Brahms's Geistliches Lied, and one of Britten's Jubilate in C, Finzi's I Praise the Tender Flower, or French's Tantum ergo. The examiners choose the sections, so plan specific fixes for each." },
          { id: "Ch2", name: "Keyboard skills", pts: 60, kind: "keyboard", gen: ["progressions", {}], alt: [["harmonize", {}]], guide: "You harmonize a melody, play harmonic progressions, and perform a hymn from the booklet. Practice progressions in all keys from Roman numerals." }
        ] },
        { name: "Section 2: Written (3 hours)", items: [
          { id: "Ch3", name: "Dictation and error detection", pts: 30, kind: "ear", gen: ["dictation", { phrases: 1 }], alt: [["errorDetection", {}]], guide: "The item has a two-part dictation and a hymn-style passage in which you find the errors." },
          { id: "Ch4", name: "Analysis of a choral work", pts: 20, kind: "written", gen: ["analysis", { level: "ChM" }], guide: "Analyze the work's form, harmony, and compositional technique." },
          { id: "Ch5", name: "Gregorian chant", pts: 20, kind: "knowledge", topics: ["chant"], guide: "Expect questions on modes, ranges, finals, and dominants, and on reading and transcribing square notation." },
          { id: "Ch6", name: "Hymnody", pts: 20, kind: "knowledge", topics: ["hymnody"], guide: "This item asks about hymn texts and tunes, their history, and hymn repertoire." },
          { id: "Ch7", name: "Liturgy", pts: 20, kind: "knowledge", topics: ["liturgy"], guide: "Know the historic Western liturgies and at least one present-day denominational practice." },
          { id: "Ch8", name: "Choir training", pts: 20, kind: "knowledge", topics: ["choir"], guide: "Questions here concern vocal and musical development in adult and children's choirs." },
          { id: "Ch9", name: "Choral repertoire", pts: 20, kind: "knowledge", topics: ["choral-rep"], guide: "Study choral music for many kinds of ensemble and occasion." },
          { id: "Ch10", name: "General musical knowledge", pts: 20, kind: "knowledge", topics: ["history", "organ-history", "organ-rep", "performance"], guide: "General questions come from music history and literature, including the history of the organ and performance practice." }
        ] }
      ]
    },
    {
      id: "FAGO", agoPage: "https://old.agohq.org/fellowship-certification/", examDate: "2027-06-03", name: "Fellowship", short: "FAGO", date: "Thu., June 3 – Fri., June 4, 2027", deadline: "Application Jan. 1 – Apr. 1, 2027", fee: "$475 (section $300)",
      where: "The practical section is at a designated exam center with two examiners. The written section may be taken at any chapter.", eligibility: "You must have held the AAGO for at least a year, or hold the ARCO or ARCCO and send a copy of the certificate with your application.", pass: "More than 50% on every item and more than 70% per section.",
      sections: [
        { name: "Section 1: Practical", items: [
          { id: "F1", name: "Repertoire (Lists A–D, one slow movement)", pts: 100, kind: "rep", guide: "You play four pieces in recital order, exactly one of them a slow movement." },
          { id: "F2", name: "Sight-reading (three staves)", pts: 20, kind: "keyboard", gen: ["sightReadTrio", { phrases: 3, maxAcc: 4, prompt: "Play at sight with manual and registration changes and with appropriate tempo and phrasing." }], guide: "The examiners expect manual and registration changes." },
          { id: "F3", name: "Clef reading (C and F clefs)", pts: 20, kind: "keyboard", gen: ["openScore", { cClefs: true }], guide: "The passage is 16th-century polyphony in C clefs, and the voices may cross. Practice reading Palestrina and Victoria in their original clefs." },
          { id: "F4", name: "Piano adaptation", pts: 20, kind: "keyboard", guide: "You adapt the piano accompaniment of a vocal score for organ at sight. Practice with oratorio vocal scores such as Messiah, Elijah, and the Brahms Requiem." },
          { id: "F5", name: "Transposition (≤ M3)", pts: 20, kind: "keyboard", gen: ["transposition", { intervals: transpositionIntervals.M3, count: 1, phrases: 2, pedal: true }], guide: "You transpose up or down by as much as a major third." },
          { id: "F6", name: "Improvisation: ternary form", pts: 20, kind: "keyboard", gen: ["improv", { kind: "ternary" }], guide: "Improvise for 3 to 4 minutes on a given theme, with a contrasting second theme that the listener can clearly recognize." }
        ] },
        { name: "Section 2: Written, part 1 (3½ hours)", items: [
          { id: "F7", name: "16th-century counterpoint", pts: 30, kind: "written", gen: ["cantusFirmus", {}], guide: "Complete a passage that sets a text, with at least one voice given." },
          { id: "F8", name: "Fugue: 4-voice exposition + episode", pts: 40, kind: "written", gen: ["fugue", { voices: 4, episode: true }], guide: "Write a consistent countersubject in invertible counterpoint, then an episode that leads to an entry in a related key." },
          { id: "F9", name: "Essay: the American Symphonic Organ", pts: 30, kind: "written", gen: ["essay", {}], guide: "You write on one of three topics about the instrument's development and its repertoire." }
        ] },
        { name: "Section 2: Written, part 2 (3½ hours)", items: [
          { id: "F10", name: "Dictation: four parts and two-part counterpoint", pts: 30, kind: "ear", gen: ["dictation", { kind: "four", phrases: 1, embellish: 0.2 }], alt: [["dictation", { phrases: 1, embellish: 0.6 }]], guide: "The excerpt is played four times with 45 seconds between playings." },
          { id: "F11", name: "Orchestration", pts: 40, kind: "written", gen: ["orchestration", {}], guide: "You score for the instruments given, and the transpositions and ranges must be right." },
          { id: "F12", name: "Composition for voices", pts: 30, kind: "written", gen: ["choralComposition", {}], guide: "Write for unaccompanied voices on a given text. The examiners look for imagination and a clear structure." }
        ] }
      ]
    }
  ];

  // Daily-quiz mix per level: question-bank topics and drill kinds, each with a weight for how often it is picked.
  // Every drill named here must train one of that level's written or ear items (test/smoke.js checks its `trains`).
  // The weights were set by judgment when the per-exam quizzes were written, not measured: the skills the exam spends
  // most points on, or that need the most repetition (dictation, continuo, fugue entries), get 2 or 3, and the rest 1.
  const DAILY = {
    // SPC is played entirely at the console (S1–S10): no written or ear section, so no daily quiz.
    SPC: null,
    // CAGO's written section (C9–C13) is ear tests, fugue analysis, continuo, and form analysis: no general-knowledge questions.
    CAGO: { facts: [["theory", 2], ["fugue", 2]], drills: [["missingTone", 3], ["earInterval", 1], ["earCadence", 2], ["earChord", 1], ["nonChordTone", 2], ["tonalAnswer", 1], ["fugueEntry", 2], ["figuredToRoman", 3], ["formType", 2]],
      note: "The CAGO written section (2 hours) covers dictation, aural perception, fugue analysis, continuo, and form analysis only, so this quiz sticks to those skills." },
    // AAGO's written and ear items are A8–A12; A11 asks about registration, composer, and nationality, so those topics stay.
    AAGO: { facts: [["registration", 3], ["organ-rep", 2], ["theory", 1], ["fugue", 1]], drills: [["formType", 1], ["nonChordTone", 2], ["suspensionType", 3], ["tonalAnswer", 1], ["fugueEntry", 2], ["missingTone", 2], ["earInterval", 1], ["earCadence", 1], ["earChord", 1], ["mutation", 1]],
      note: "This quiz is built from the written and ear items (A8–A12), which cover analysis, fugue, dictation, and aural perception, including questions on registration and repertoire." },
    // ChM's written items are Ch3–Ch10: two-part dictation and error identification (Ch3), choral analysis (Ch4), and the
    // six knowledge items Ch5–Ch10. Ch10 (music history and literature) draws on four topics at weight 1 each, so it gets
    // a little more than the 3 of each other knowledge item; the weights are set by judgment, not measured.
    ChM: { facts: [["chant", 3], ["hymnody", 3], ["liturgy", 3], ["choir", 2], ["choral-rep", 3], ["history", 1], ["organ-history", 1], ["organ-rep", 1], ["performance", 1]], drills: [["chantMode", 3], ["missingTone", 1], ["earInterval", 1], ["earChord", 1]],
      note: "This quiz is built from the written items (Ch3–Ch10): chant, hymnody, liturgy, choir training, choral repertoire, and general musical knowledge, with two-part dictation and ear tests." },
    // FAGO's written and ear items are F7–F12: counterpoint, fugue, essay, dictation, orchestration, composition.
    FAGO: { facts: [["orchestration", 2], ["counterpoint", 2]], drills: [["speciesMotion", 3], ["tonalAnswer", 1], ["fugueEntry", 1], ["earChord", 1], ["earInterval", 1], ["missingTone", 1], ["orchestral", 2], ["instrumentRange", 2]],
      note: "This quiz is built from the written and ear items (F7–F12), which cover counterpoint, fugue, dictation, and orchestration." },
  };

  const RESOURCES = {
    common: ["Joyce Shupe Kull, \"100 Strategies for Successful AGO Certification\".", "Aural training: Auralia, EarMaster, or teoria.com exercises."],
    CAGO: ["2027 CAGO Study Guide (AGO).", "Harmonization: Frackenpohl, Harmonization at the Piano.", "Transposition: Lang, Transposition at the keyboard; TAO articles by Grinnell and Hall."],
    AAGO: ["Continuo: Arnold, The Art of Accompaniment from a Thorough-Bass; Christensen; Keaney.", "Fugue: Gauldin, A Practical Approach to 18th-Century Counterpoint; Oldroyd; Hilse's TAO articles.", "Improvisation: Brillhart; Dupré; Hancock; Lanning; Overduin.", "Sight-reading: Gleason; Sutton; Hall, \"Ten Tips on Sight-Reading\".", "AGO webinars: Fugue (2023–24), Ear Tests (2024), Compositional Techniques (2024), Transposition (2023)."],
    ChM: ["Chant: Hiley, Gregorian Chant; Berry; Pugsley.", "Hymnody: Hymnal 1982 Companion; Eskew and McElrath; Routley; Watson; hymnary.org.", "Liturgy: Jones/Wainwright/Yarnold, The Study of Liturgy; White; Westermeyer.", "Choral repertoire: Jeffers; Shrock; Ulrich."],
    FAGO: ["Counterpoint: Jeppesen; Gauldin; Soderlund.", "Orchestration: Adler; Kennan and Grantham; Piston.", "Score reading: Morris/Ferguson; Creuzburg; Bach chorales.", "Piano adaptation: Buck; Ellingford; Ritchie and Stauffer."]
  };

  // The document every exam item in LEVELS follows; item ids (S1, C7, A5, …) are the document's own.
  const REQUIREMENTS = {
    title: "AGO Professional Certification Requirements for 2027",
    pub: "The American Organist, July 2026",
    url: "https://www.agohq.org/common/Uploaded%20files/Website%20Files/2026/2026-27%20AGO%20Professional%20Certification%20Requirements_.pdf",
    // where each level's date, deadline, fee, pass, and eligibility text comes from, and who last checked it there
    logistics: "p. 1: Examination dates, Examination fees, Eligibility, Grading policy, Repeated attempts",
    logisticsChecked: "2026-12-30, Claude, against the PDF at the url above"
  };

  // AGO web pages, shown on the Exam items and Study plan views. Each level's own resources page is its agoPage above.
  // Those old.agohq.org pages are an archived copy of the AGO site and may not list the most recent exams, so the
  // current site's certification page and Document Center are linked too.
  const LINKS = {
    common: [
      { label: "AGO Professional Certification: current dates, fees, and applications", url: "https://agohq.org/Ago/Education/Professional-Certification.aspx" },
      { label: "AGO Document Center: past exams, solutions, ear-test audio, and study guides", url: "https://agohq.org/Ago/Ago/Document-Center/Directory.aspx?hkey=d1ae94dd-7e9b-441b-9309-074113c3fa3f" },
      { label: REQUIREMENTS.title, url: REQUIREMENTS.url },
      { label: "AGO webinars for exam preparation", url: "https://wp.agohq.org/webinars/" }
    ],
    AAGO: [{ label: "Associate exam page (current)", url: "https://wp.agohq.org/associate-certification-exam/" }],
    ChM: [{ label: "Choir Master exam page (current)", url: "https://wp.agohq.org/choirmaster-certification-exam/" }]
  };

  root.AGO_LEVELS = { LEVELS, DAILY, RESOURCES, REQUIREMENTS, LINKS };
  if (typeof module !== "undefined") module.exports = root.AGO_LEVELS;
})(typeof window !== "undefined" ? window : globalThis);
