# AGO Exam Prep

Practice for the American Guild of Organists certification exams: Service Playing (SPC), Colleague (CAGO), Associateship (AAGO), Choir Master (ChM), and Fellowship (FAGO), following the **2027** published requirements.

The levels are separate exams, not a ladder: SPC, CAGO, AAGO, and ChM can be taken in any order, and the FAGO needs the AAGO held at least a year first. Each level's exam page shows this.

Use it online at https://choyun1.github.io/ago-exam-prep/, or open `index.html` in a browser. There is no build step and no server.

## Running it

- **In a browser:** clone or download the repository and open `index.html`. Everything, including the abcjs score renderer in `vendor/`, is local, so it works offline.
- **As one file:** `npm run build` writes `dist/ago-exam-prep.html`, which you can copy to a tablet or phone and open directly.
- **On GitHub Pages:** in the repository's **Settings → Pages**, set the source to _Deploy from a branch_, branch `main`, folder `/ (root)`. GitHub publishes the site at `https://<user>.github.io/ago-exam-prep/` a minute or two after each push to `main`. No workflow or build is needed, because the site is the repository's static files.

Progress (quiz history, streak, review schedule, chosen level) is kept in the browser's `localStorage` under keys starting `agoprep:`. It stays on that device and browser; clearing site data resets it.

## What it does

- **Daily quiz:** 12 questions a day, built only from the selected exam's written and ear items, so each level gets a different quiz. Up to half are knowledge questions from a curated bank of about 300 where the exam asks for them (mainly ChM; registration and repertoire for AAGO A11; counterpoint and orchestration for FAGO; theory and fugue for CAGO). The rest are generated drills with built-in organ-tone playback:
  - **CAGO (C9–C13):** missing-tone two-part dictation, cadences, chord qualities, non-chord tones, fugue answers and entry keys, figured bass, and binary/ternary form charts.
  - **AAGO (A8–A12):** suspension types (4–3, 7–6, 9–8, 2–3), non-chord tones, forms, fugue answers, missing-tone dictation, ear tests, and mutation-stop pitches.
  - **ChM:** chant modes and ear tests alongside the knowledge bank.
  - **FAGO (F7–F12):** first-species motion (parallels, direct 5ths and octaves, dissonance), fugue answers, dictation, orchestral transpositions, and instrument ranges.
  - **SPC** has no daily quiz, because the whole exam is played at the console.

  Missed questions come back the next day; right answers space out to 3, 7, 16, 35, and 90 days. Reviews take at most half of a quiz's knowledge questions so new ones keep coming, no question repeats on the same day (extra rounds included), and look-alike questions (such as the reciting tones of two modes) never share a quiz. When nothing new or due is left, drills fill the gap. Progress is stored in your browser.

- **Exam items:** every item of every exam with points, format, and study advice. The 35 items that can be generated produce a new exercise each time, with a solution: open-score and trio sight-reading, transposition, figured-bass realization, melody/unfigured-bass harmonization, progressions, dictation with audio, error detection, fugue subjects with computed tonal or real answers, ground basses, modulating-phrase and ternary improvisation themes, cantus firmi, analysis assignments, essay and orchestration prompts, and ChM rehearsal scenarios. "Generate a full mock exam" fills every item at once.
- **Study plan:** a phased timeline from today to the exam date, a weekly rotation of keyboard skills, and the AGO's 2027 resource list.

## Citations

Every question and exercise shows where its answer comes from.

- **Knowledge questions** (`js/facts.js`) each carry a `src`: a standard reference where the answer can be checked, usually a Grove Music Online article, the Canterbury Dictionary of Hymnology, the Book of Common Prayer, Stevens Irwin's _Dictionary of Pipe Organ Stops_, Douglass's _Language of the Classical French Organ_, Adler's _Study of Orchestration_, or a standard harmony or counterpoint text. Citations are to the article or entry, not a page. The sources were chosen when the questions were written, and the answers have not yet been checked against them one by one. A question whose answer has been checked gets `checked: "YYYY-MM-DD, <who>"`, and the app shows that date under the answer.
- **Daily drills** (`js/drills.js`) cite the rule they apply and the 2027 exam items they train. `DAILY` in `js/levels.js` sets which drills and topics each level's quiz uses.
- **Generated exercises** (`js/generators.js`) cite the exam item they follow in the _AGO Professional Certification Requirements for 2027_ (The American Organist, July 2026) and the voice-leading or counterpoint rules the generator enforces.

`test/smoke.js` fails if a question, drill, or generator has no citation.

The daily quiz only asks what each exam tests. The SPC is played entirely at the console, so it has no daily quiz and opens on its exam items. The CAGO written section (C9–C13) is ear tests, fugue analysis, continuo, and form analysis, so its quiz has no general-knowledge questions.

## How the music is generated

`js/harmony.js` builds functional progressions (including cadential 6/4, applied dominants, and pivot-chord modulations) in phrases of varying length, and voices them in four parts with dynamic programming over voice-leading costs. Parallel fifths and octaves, hidden outer-voice perfect intervals, augmented melodic intervals, leading tones that don't rise in the outer voices, unresolved sevenths, doubled leading tones, voice crossing and overlap, and upper voices more than an octave apart are rejected outright; `test/check_voicing.js` checks each of these independently on 200 passages. Upper voices are then decorated with passing tones, neighbor tones, and prepared 4–3, 7–6, and 9–8 suspensions. Figures are derived from the voiced chord against the key signature, with suspensions written as 4–3, 7–6, or 9–8.

Fugue answers are computed from the subject: real answers move up a perfect 5th; tonal answers answer ^5 with ^1 (and ^1 with ^5) and change over to the dominant at the first leap after the head.

## Editing

- **Questions:** `js/facts.js`, one question per line. `answer` is the exact text of the right choice, so choices can be reordered freely. Every question needs a `src`.
- **Exam requirements and daily mix:** `js/levels.js`. `examDate` drives the countdown and study plan; `gen` names the generator in `js/generators.js` that makes practice for an item.
- **Fugue subjects and ground basses:** `SUBJECTS` and `GROUNDS` in `js/generators.js`, written as scale-degree tokens explained in the comment above them.
- **Short names** (`L`, `a`, `o`, `dia`, `ds`, `ss`) are explained at the top of `js/theory.js`.

## Tests

`npm test` (Node 18 or later, nothing to install) runs:

- `test/smoke.js`: every generator and drill runs for 25 seeds; every question has a valid answer and a source.
- `test/quiz.js`: simulates four months of daily quizzes per level and checks that nothing repeats the same day, look-alike questions never share a quiz, a right answer never returns the next day, and the first month reaches most of the bank.
- `test/check_voicing.js`: 200 voiced passages break none of the voice-leading rules listed under How the music is generated (checked with its own code, not the voicer's).
- `test/golden.js`: fingerprints of what every generator, drill and the voicer produce for fixed seeds, so a change to the exercises can't pass unnoticed. After an intended change, run `node test/golden.js --update` and note it in `CHANGELOG.md`.
- `test/music.js`: every generated score has whole bars and no wrong double sharps or flats; every fugue answer keeps its subject's shape; decorated passages have no parallels on any eighth note and every suspension resolves down by step.

`npm run screenshots` opens the app in Chromium (needs Playwright) and saves screenshots of every view to `test/`.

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

`npm run build` (or `python3 -I scripts/build-single.py`) writes `dist/ago-exam-prep.html`, a single self-contained file. `dist/` is git-ignored.

## Copyright note: never commit past exams

Past AGO exams and the AGO's PDFs are copyrighted by the American Guild of Organists. They are **not** included and must **never** be committed to this repository, not even in a branch or pull request, because git history keeps them after deletion. Get them from agohq.org (Certification → Document Center) and keep them outside the repository or in a local `past-exams/` folder. `.gitignore` excludes `*.pdf` and `past-exams/` so a local archive can't be added by accident; don't force-add around it. Every question and exercise here is newly written, and generated exercises follow the published requirements rather than copying exam papers.

Not affiliated with or endorsed by the AGO. Always confirm requirements, dates, and fees at agohq.org.

## AI assistance

Claude (Anthropic's AI assistant) wrote most of the code, questions and documentation, working in pull requests that Adrian Cho reviewed and merged. Commits carry a `Co-Authored-By: Claude` trailer. Treat a question's answer as unverified until it has a `checked` date (see Citations).

## License

[MIT](LICENSE), © 2026 Adrian Cho. The bundled `vendor/abcjs-basic-min.js` is [abcjs](https://github.com/paulrosen/abcjs), also MIT-licensed. The license covers this code and the newly written questions, not AGO materials.
