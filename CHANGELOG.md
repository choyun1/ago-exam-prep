# Changelog

Changes that alter what the app generates or shows, newest first. `test/golden.js` fingerprints the output of every generator, drill, and the four-part voicer for fixed seeds; a change that moves a fingerprint gets a line here saying how many of them changed and why.

## Unreleased

- The CAGO composition analysis (item C13) now picks only from 20 short pieces that the composition index of Music Theory Materials (University of Tennessee, Knoxville) lists as binary, rounded binary, ternary, or compound ternary. It used to pick from the AAGO list, which includes pieces in other forms, such as the sonata-form first movement of Mozart's K. 545. The CAGO solution now says which form the index gives. 1 of the 55 fingerprints changed (the CAGO analysis); the AAGO and ChM analyses are unchanged (#18).
- A second review against the working rules found 25 gaps, and this change fixes them. 52 of the 55 fingerprints changed and 5 were removed, as follows. A comparison of every generator's and drill's output for 15 seeds before and after, with the text fields left out, found the notes, scores, audio, and answers unchanged.
  - Every exercise prompt, solution note, score caption, and quiz explanation is now written in full sentences, which changes the text of all 39 generator fingerprints and 13 of the 15 remaining drills. Some wording also became more accurate. The F9 essay says its three topics are practice topics written for the app, because the exam sets its own; the ChM rehearsal no longer says the examiners give 8 minutes, which the requirements don't state; dictation and error-detection notes say that the exam plays a measure of metronome after the tonic chord and the app does not; and "A appoggiatura" and "trumpet in b♭" are corrected.
  - Five drills that no daily quiz used were removed: key signatures, intervals, clef reading, key of a transposition, and key relationships. They trained practical items, which the quizzes leave out.
  - The ChM, FAGO, and AAGO quizzes no longer ask drills that train none of their exam's written or ear items. The ChM quiz dropped cadences, figured bass, and key relationships and gained two-part dictation and intervals (item Ch3). The FAGO quiz dropped suspension types, and the AAGO quiz dropped figured bass (item A7 is played, not written). Three drills now also name ChM Ch3 or FAGO F10, which they train.
  - The ChM quiz and item Ch10 now use the 36 questions on organ history and performance practice, which nothing showed before, and the ChM quiz also uses organ repertoire, as Ch10 already did.
- The FAGO eligibility line said ARCO and ARCCO holders also had to wait a year. The requirements (p. 1) say only that they send a copy of their certificate.
- The study plan's Saturday written item now changes each week instead of always being the first written item, and the AAGO pass line no longer repeats the five-year rule, which the study plan gives for every level.
- The single-file build now includes abcjs, so its scores render without a network connection.

- Lists of three or more items take a comma before the final "and" or "or" (the Oxford comma) in the README, the app's text, the questions, and comments. Two generated prompts changed, which moves 2 of the 60 fingerprints. The FAGO 16th-century counterpoint exercise now ends its list of rules with "and no parallel perfect intervals", and the FAGO sight-reading prompt now reads "with manual and registration changes and with appropriate tempo and phrasing". The exercises themselves (notes and solutions) did not change.

- Reader-facing text is written in full sentences: the README, the header and footer, the study advice for all 57 exam items, where each exam is held and who may take it, the quiz notes, and the study-plan phases and notes. Generated exercises did not change (60 fingerprints unchanged).

- The Exam items view now cites the 2027 requirements (p. 1) for dates, fees, pass marks, and eligibility, with the date they were checked there (Dec. 30, 2026). That check found them all matching, but a second review found the FAGO eligibility line wrong (see the entry above).
- FAGO's "Apply" line showed the AAGO prerequisite instead of the deadline; it now reads "Application Jan. 1 – Apr. 1, 2027".
- In the study plan, the note on applications said "open Jan. 1 and close Apr. 1" for CAGO too, whose May sitting closes Mar. 1; it now uses each level's own deadline and also shows for FAGO.
- Each knowledge question's feedback shows whether its answer has been checked against its source (none yet).
- Added `test/golden.js` and this changelog. No generated exercise changed.
