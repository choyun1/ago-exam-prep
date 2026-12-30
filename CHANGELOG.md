# Changelog

Changes that alter what the app generates or shows, newest first. `test/golden.js` fingerprints the output of every generator, drill, and the four-part voicer for fixed seeds; a change that moves a fingerprint gets a line here saying how many of them changed and why.

## Unreleased

- Lists of three or more items take a comma before the final "and" or "or" (the Oxford comma) in the README, the app's text, the questions, and comments. Two generated prompts changed, which moves 2 of the 60 fingerprints. The FAGO 16th-century counterpoint exercise now ends its list of rules with "and no parallel perfect intervals", and the FAGO sight-reading prompt now reads "with manual and registration changes and with appropriate tempo and phrasing". The exercises themselves (notes and solutions) did not change.

- Reader-facing text is written in full sentences: the README, the header and footer, the study advice for all 57 exam items, where each exam is held and who may take it, the quiz notes, and the study-plan phases and notes. Generated exercises did not change (60 fingerprints unchanged).

- Exam items view: dates, fees, pass marks, and eligibility now cite the 2027 requirements (p. 1) with the date they were checked there (Dec. 30, 2026; all matched).
- FAGO's "Apply" line showed the AAGO prerequisite instead of the deadline; it now reads "Application Jan. 1 – Apr. 1, 2027".
- Study plan: the note on applications said "open Jan. 1 and close Apr. 1" for CAGO too, whose May sitting closes Mar. 1; it now uses each level's own deadline and also shows for FAGO.
- Each knowledge question's feedback shows whether its answer has been checked against its source (none yet).
- Added `test/golden.js` and this changelog. No generated exercise changed.
