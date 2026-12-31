# AGO Exam Prep

This is a study app for the certification exams of the American Guild of Organists (AGO), following the published requirements for **2027**. It covers the five exams: Service Playing (SPC), Colleague (CAGO), Associateship (AAGO), Choir Master (ChM), and Fellowship (FAGO). They are separate exams rather than a ladder. SPC, CAGO, AAGO, and ChM can be taken in any order, and the AAGO must be held at least a year before the FAGO.

You can use the app at https://choyun1.github.io/ago-exam-prep/ or open `index.html` in a browser. It has no build step and no server.

## Running the app

Clone or download the repository and open `index.html` in a browser. Everything it needs, including the abcjs score renderer in `vendor/`, is in the repository, so it works offline. Only the web fonts come from Google Fonts, and without a connection the browser uses its own fonts instead. To carry the app to a tablet or phone, run `npm run build`, which writes it into one file, `dist/ago-exam-prep.html`, with abcjs included, so its scores also render offline.

To publish it with GitHub Pages, open the repository's **Settings → Pages**, set the source to _Deploy from a branch_, and choose branch `main` and folder `/ (root)`. GitHub then publishes the site at `https://<user>.github.io/ago-exam-prep/` a minute or two after each push to `main`. No workflow is needed, because the site is just the repository's files.

The app keeps your progress (quiz history, streak, review schedule, and chosen level) in the browser's `localStorage`, under keys that start with `agoprep:`. The progress stays on that device and browser, and clearing the site's data resets it.

## Daily quiz

Each exam except the SPC has a daily quiz of 12 questions, built only from that exam's written and ear items. The SPC has none, because the whole exam is played at the console.

Up to half of a quiz comes from a bank of 297 knowledge questions, for the exams whose requirements ask for that knowledge. The ChM draws on chant, hymnody, liturgy, choir training, and choral repertoire, and for general musical knowledge (item Ch10) on music history, organ history, organ repertoire, and performance practice. The AAGO uses registration and organ repertoire (item A11) as well as theory and fugue, the FAGO uses counterpoint and orchestration, and the CAGO uses theory and fugue. The rest of the quiz is generated drills, some with organ-tone playback. For the CAGO (items C9–C13), the drills cover missing-tone two-part dictation, cadences, chord qualities, non-chord tones, fugue answers and entry keys, figured bass, and binary and ternary form. The AAGO drills (A8–A12) add suspension types (4–3, 7–6, 9–8, and 2–3), musical forms, ear tests, and the pitches of mutation stops. The ChM quiz adds chant modes, two-part dictation, and ear tests to the knowledge questions. The FAGO drills (F7–F12) cover motion in first-species counterpoint (parallels, direct 5ths and octaves, dissonance), fugue answers, dictation, orchestral transpositions, and instrument ranges. Every drill in a level's quiz trains one of that level's written or ear items, and `test/smoke.js` checks this against each drill's list of the items it trains.

A question you miss comes back the next day. After each right answer in a row, it waits longer before returning: 3, 7, 16, 35, and then 90 days. Reviews fill at most half of a quiz's knowledge questions, so new ones keep appearing. No question is asked twice on one day, even in extra rounds, and two questions that look alike (such as the reciting tones of two modes) are never in the same quiz. When no new or due question is left, drills fill the gap.

## Exam items and study plan

The Exam items view lists every item of every exam with its points, format, and study advice. For the 35 items that can be generated, a button makes a new exercise each time, with a solution. These include open-score and trio sight-reading, transposition, figured-bass realization, harmonization of a melody or an unfigured bass, progressions, dictation with audio, error detection, fugue subjects with computed tonal or real answers, ground basses, improvisation themes, cantus firmi, analysis assignments, essay and orchestration prompts, and ChM rehearsal scenarios. The "Generate a full mock exam" button fills every item at once.

The Study plan view divides the time from today to the exam into phases, suggests a weekly rotation of keyboard skills, and lists the AGO's 2027 resources.

## Citations

The app shows a source for every question and exercise, and `test/smoke.js` fails if one is missing.

Each knowledge question in `js/facts.js` has a `src` that names a standard reference where its answer can be checked. Most are Grove Music Online articles; others are the Canterbury Dictionary of Hymnology, the Book of Common Prayer, Stevens Irwin's _Dictionary of Pipe Organ Stops_, Douglass's _Language of the Classical French Organ_, Adler's _Study of Orchestration_, and standard harmony and counterpoint texts. A citation names the article or entry, not a page. The sources were chosen when the questions were written, and the answers have not yet been checked against them one by one, so treat an answer as unverified until its question has `checked: "YYYY-MM-DD, <who>"`. The app shows that date under the answer. Neither Grove nor Irwin was available for the first check, so 74 of the 79 questions the AAGO quiz uses (registration, organ repertoire, theory, and fugue) were instead checked against free sources, mostly Edward L. Stauff's online _Encyclopedia of Organ Stops_ and Wikipedia, on Dec. 31, 2026, by Claude, an AI assistant. Those questions have `crossChecked: "YYYY-MM-DD, <who>, against <source>"`, which the app shows as a separate line. This is weaker than a check against the cited source, because a free source can repeat the same mistake. The other 223 questions, including the 5 registration questions that no free source confirmed, have not been checked against any source.

Each daily drill in `js/drills.js` cites the rule it applies and the 2027 exam items it trains, and `DAILY` in `js/levels.js` sets which drills and topics each level's quiz uses. Each generator in `js/generators.js` cites the exam item it follows in the _AGO Professional Certification Requirements for 2027_ (The American Organist, July 2026), and the voice-leading or counterpoint rules it enforces.

## How the music is generated

`js/harmony.js` builds functional progressions, including cadential 6/4 chords, applied dominants, and pivot-chord modulations, in phrases of varying length. It voices them in four parts by dynamic programming over voice-leading costs. It rejects outright any voicing with parallel 5ths or octaves, hidden 5ths or octaves in the outer voices approached by a leap in the soprano, augmented melodic intervals, a leading tone that doesn't rise in an outer voice, an unresolved 7th, a doubled leading tone, crossing or overlapping voices, or upper voices more than an octave apart. `test/check_voicing.js` checks each of these on 200 passages with its own code. The upper voices are then decorated with passing tones, neighbor tones, and prepared 4–3, 7–6, and 9–8 suspensions. Figured-bass figures are worked out from the voiced chord against the key signature.

Fugue answers are computed from the subject. A real answer moves the subject up a perfect 5th. A tonal answer answers ^5 with ^1 (and ^1 with ^5), then changes over to the dominant at the first leap after the head of the subject. `test/music.js` checks both rules from the pitches of every subject in every key it uses.

## Editing the content

The questions are in `js/facts.js`, one per line. The `answer` field holds the exact text of the right choice, so the choices can be listed in any order, and every question needs a `src`. The exam requirements and each level's daily mix are in `js/levels.js`. There, `examDate` drives the countdown and the study plan, and `gen` names the generator in `js/generators.js` that makes practice for an item. Fugue subjects and ground basses are `SUBJECTS` and `GROUNDS` in `js/generators.js`, written as scale-degree tokens that the comment above them explains. The short names used in the music code (`L`, `a`, `o`, `dia`, `ds`, `ss`) are defined at the top of `js/theory.js`.

## Tests

`npm test` needs Node 18 or later and nothing else installed. It runs five scripts:

| Script                  | What it checks                                                                                                                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/smoke.js`         | Every generator and drill runs for 25 seeds, every question has a valid answer and a source, every quiz drill trains an item of its level, every question topic is used somewhere, and the counts in this README and the header match the app.                                                                              |
| `test/quiz.js`          | Four months of simulated daily quizzes per level never repeat a question on one day, never put look-alike questions in one quiz, and never bring a right answer back the next day. In the first month they show at least 90% of the level's questions, or at least 81 different questions when the bank holds more than 90. |
| `test/check_voicing.js` | 200 voiced passages break none of the voice-leading rules in the section above.                                                                                                                                                                                                                                             |
| `test/golden.js`        | What every generator, drill, and the voicer produce for fixed seeds still matches the fingerprints in `test/golden.json`.                                                                                                                                                                                                   |
| `test/music.js`         | Every generated score has whole bars and no wrong double sharps or flats, every fugue answer keeps its subject's shape and follows the tonal or real answer rule, decorated passages have no parallels on any eighth note, and every suspension resolves down by step.                                                      |

After a change that alters the exercises on purpose, run `node test/golden.js --update` and add a line to `CHANGELOG.md`. `npm run screenshots` opens the app in Chromium (it needs Playwright) and saves a screenshot of every view to `test/`.

## Files

| Path                        | Contents                                                        |
| --------------------------- | --------------------------------------------------------------- |
| `js/theory.js`              | pitches, keys, intervals, chord spelling, seeded RNG            |
| `js/harmony.js`             | progression grammar, SATB voicing, figured bass, ABC output     |
| `js/generators.js`          | exam-item exercise generators                                   |
| `js/drills.js`              | auto-graded daily drills                                        |
| `js/levels.js`              | 2027 requirements, study advice, daily mix per level            |
| `js/facts.js`               | the knowledge-question bank (original wording)                  |
| `js/quiz.js`                | which knowledge questions go into a quiz, and spaced repetition |
| `js/audio.js`               | small additive organ synth (Web Audio)                          |
| `js/app.js`                 | interface                                                       |
| `vendor/abcjs-basic-min.js` | abcjs, renders ABC notation as scores                           |
| `scripts/build-single.py`   | single-file build                                               |
| `test/`                     | tests and the screenshot script                                 |

## Past exams and copyright

Past AGO exams and the AGO's PDFs are copyrighted by the American Guild of Organists. They are not included here and must never be committed to this repository, not even in a branch or pull request, because git history keeps a file after it is deleted. You can get them from agohq.org (Certification → Document Center) and keep them outside the repository or in a local `past-exams/` folder. `.gitignore` excludes `*.pdf`, `past-exams/`, and `dist/`, so a local archive can't be added by accident; don't force-add around it. Every question and exercise here is newly written, and the generators follow the published requirements rather than copying exam papers.

This project is not affiliated with or endorsed by the AGO. Confirm requirements, dates, and fees at agohq.org.

## AI assistance

Claude, Anthropic's AI assistant, wrote most of the code, questions, and documentation, in pull requests that Adrian Cho reviewed and merged. Commits made this way carry a `Co-Authored-By: Claude` trailer.

## License

The code and the newly written questions are under the [MIT license](LICENSE), © 2026 Adrian Cho. The license does not cover AGO materials. The bundled `vendor/abcjs-basic-min.js` is [abcjs](https://github.com/paulrosen/abcjs) 6.5.2, which is also MIT-licensed; its license is in `vendor/abcjs_basic.LICENSE`.
