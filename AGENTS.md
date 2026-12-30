# AGENTS.md

Rules for coding agents (and people) working on this repository. The README explains what the app does and where everything lives.

## Project

A static study app for the American Guild of Organists certification exams, following the **2027** requirements. There is no build step and no server: open `index.html`. Node 18 or later runs the tests with nothing to install.

## Commands

- `npm test`: runs `test/smoke.js`, `test/quiz.js` (simulates months of daily quizzes), `test/check_voicing.js`, `test/music.js`, and `test/golden.js` (fingerprints of generated output).
- `node test/golden.js --update`: records new fingerprints after a change that alters output on purpose.
- `npx prettier@3.10.2 --check <files>`: formatting (`.prettierrc.json`, print width 120). The version is pinned so a new Prettier release can't change what counts as clean; upgrading it is a change of its own. `js/facts.js` and `js/levels.js` are ignored on purpose.
- `npm run build` (`python3 -I scripts/build-single.py`): writes the single-file app to `dist/ago-exam-prep.html`.
- `npm run screenshots`: screenshots of every view, saved to `test/` (needs Playwright).

## Definition of done

- `npm test` passes.
- A change that alters generated output updates `test/golden.json` and adds a line to `CHANGELOG.md` saying how many fingerprints changed and why. A change that isn't meant to alter output leaves `test/golden.js` passing as it is.
- Every new claim in the README, the app, or a comment has a test or a checker, or says that it is unchecked.
- Prettier is clean on the files you changed. `css/style.css` and `index.html` already had Prettier warnings before; don't reformat them unless that is the task.

## Workflow

These come from Cho's working rules, which apply to every project; this file adds what is specific to this repository.

- **Branch and pull request.** Work on a branch and open a pull request. Cho reviews and merges every pull request.
- **Commits are authored as Adrian Cho** (`Adrian Cho <1691636+choyun1@users.noreply.github.com>`), with a `Co-Authored-By` trailer for the AI assistant. Cloud containers default to a Claude identity, so set `git config user.name` and `user.email` before the first commit.
- **Ask before large additions.** For anything bigger than a fix, write the options, a recommendation, and the reasons, and get Cho's answer before building.
- **Tickets.** Open a GitHub issue for a bug or idea that isn't being done right away, saying what is wrong or wanted, how it was found, and what would count as done. Label it when you open it, using the repository's existing labels, and ask Cho before creating a new label. A pull request that finishes one says `Closes #N`. Close a declined idea as "not planned" with its reason.
- **Say only what was checked.** README and app text claim no more than a test, a source, or Cho's own check showed.
- **Write public text plainly.** The README and every text the app shows readers (headings, notes, study advice) use complete sentences: no verbless fragments, taglines, or "Label: ..." captions, and no headings written as catchy phrases. This covers exercise prompts, solutions, score captions, and quiz questions and explanations too. Say each thing once. Controls (button labels, tab names), item names, answer choices, and bibliographic references are exempt.

## Rules

- **Never commit past AGO exams or any PDF.** They are copyrighted. `.gitignore` blocks `*.pdf`, `past-exams/`, and `dist/`; don't work around it.
- **Cite everything.** Every knowledge question needs a `src`, every drill cites its rule and the 2027 exam items it trains, and every generator cites its exam item in the _AGO Professional Certification Requirements for 2027_. `test/smoke.js` fails without them.
- **Only ask what each exam tests.** SPC is entirely at the console, so it has no daily quiz. Every drill in a level's `DAILY` mix must name one of that level's written or ear items in its `trains`, and every question topic must be used by some quiz or exam item; `test/smoke.js` checks both. The CAGO written section (C9–C13) is skills, with no general-knowledge questions. Only ChM has general-knowledge questions; AAGO keeps registration and organ repertoire (A11) and FAGO keeps counterpoint and orchestration.
- **Oxford comma.** A list of three or more items takes a comma before the final "and" or "or". Quoted text and titles keep their own punctuation.
- **American spelling**, unless the text is explicitly British. Quoted titles keep their spelling (for example the Grove articles "Long Metre" and "Liturgical colours").
- **One entry per line** in `js/facts.js` and `js/levels.js`. Readability matters more than line length there.
- Questions are written in original wording, never copied from past exams.
- **Readable names**, locals included. Short names are fine only where `js/theory.js` defines them in its glossary (`L`, `a`, `o`, `ds`, `ss`, ...) or a docstring defines them; elsewhere, spell the word out.
- **Code says its reasons in words.** A comment on a choice (a weight, a limit, a rule) says why, not only what.
- **One copy of each formula** in `js/`. Tests keep their own copies on purpose, so they check the app independently.
