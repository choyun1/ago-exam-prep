# AGENTS.md

Rules for coding agents (and people) working on this repository. The README explains what the app does and where everything lives.

## Project

A static study app for the American Guild of Organists certification exams, following the **2027** requirements. There is no build step and no server: open `index.html`. Node 18 or later runs the tests with nothing to install.

## Commands

- `npm test`: runs `test/smoke.js`, `test/quiz.js` (simulates months of daily quizzes), `test/check_voicing.js` and `test/music.js`.
- `npx prettier --check <files>`: formatting (`.prettierrc.json`, print width 120). `js/facts.js` and `js/levels.js` are ignored on purpose.
- `npm run build` (`python3 -I scripts/build-single.py`): writes the single-file app to `dist/ago-exam-prep.html`.
- `npm run screenshots`: screenshots of every view, saved to `test/` (needs Playwright).

## Definition of done

- `npm test` passes.
- Prettier is clean on the files you changed. `css/style.css` and `index.html` already had Prettier warnings before; don't reformat them unless that is the task.

## Rules

- **Never commit past AGO exams or any PDF.** They are copyrighted. `.gitignore` blocks `*.pdf`, `past-exams/` and `dist/`; don't work around it.
- **Cite everything.** Every knowledge question needs a `src`, every drill cites its rule and the 2027 exam items it trains, and every generator cites its exam item in the _AGO Professional Certification Requirements for 2027_. `test/smoke.js` fails without them.
- **Only ask what each exam tests.** SPC is entirely at the console, so it has no daily quiz. The CAGO written section (C9–C13) is skills, with no general-knowledge questions. Only ChM has general-knowledge questions; AAGO keeps registration and organ repertoire (A11) and FAGO keeps counterpoint and orchestration.
- **American spelling**, unless the text is explicitly British. Quoted titles keep their spelling (for example the Grove articles "Long Metre" and "Liturgical colours").
- **One entry per line** in `js/facts.js` and `js/levels.js`. Readability matters more than line length there.
- Questions are written in original wording, never copied from past exams.
