/* Which knowledge questions go into a quiz, and when each one comes back (spaced repetition).
 * Pure functions with no DOM, so test/quiz.js can simulate months of daily quizzes.
 *
 * The review record for each question, kept in localStorage under "agoprep:srs", is { box, due, seen }:
 *   box   how many times in a row it was answered right (an index into INTERVALS)
 *   due   the first day (YYYY-MM-DD) it may come back as a review
 *   seen  the day it was last asked (records saved before this field existed don't have it; see lastSeen)
 */
(function (root) {
  "use strict";
  // Days until a question comes back: a miss returns tomorrow, and each right answer in a row waits about twice as long
  // as the one before (the usual expanding schedule of spaced repetition). The cap of 90 days keeps a well-known
  // question coming back a few times before an exam that is months away. The values are a judgment, not measured.
  const INTERVALS = [1, 3, 7, 16, 35, 90];
  // at most this share of a quiz's question slots go to reviews, so every quiz has new questions while any are left
  const REVIEW_SHARE = 0.5;
  // a question that isn't due is used as filler only if it hasn't been asked for this many days; a week keeps fillers
  // from feeling like yesterday's quiz again (a judgment, not measured)
  const FILLER_GAP = 7;

  // Date arithmetic on YYYY-MM-DD strings, done in UTC at noon so the result is the same in every time zone.
  // js/app.js uses these too.
  const addDays = (day, count) => {
    const date = new Date(day + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + count);
    return date.toISOString().slice(0, 10);
  };
  const MS_PER_DAY = 86400000;
  const daysBetween = (fromDay, toDay) =>
    Math.round((new Date(toDay + "T12:00:00Z") - new Date(fromDay + "T12:00:00Z")) / MS_PER_DAY);

  // When the question was last asked. Older records only have box and due; under the old intervals a miss came
  // back in 1 day and box b waited [0, 1, 3, 7, 21, 60][b] days, so the day it was asked can be worked out.
  const OLD_INTERVALS = [1, 1, 3, 7, 21, 60];
  function lastSeen(rec) {
    if (rec.seen) return rec.seen;
    return addDays(rec.due, -OLD_INTERVALS[Math.min(rec.box || 0, OLD_INTERVALS.length - 1)]);
  }

  // Questions in the same family look alike ("What is the reciting tone of Mode 4?" and "...of Mode 6?", or two
  // questions whose answer is "A perfect fifth lower than written"), so a quiz takes at most one of each family.
  const stem = (question) =>
    question
      .toLowerCase()
      .replace(/\([^)]*\)/g, " ")
      .replace(/[^a-z ]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5)
      .join(" ");
  const family = (fact) => ["q:" + stem(fact.q), "a:" + String(fact.answer).toLowerCase()];

  /* Pick up to n questions from `facts` for one quiz.
   *   r             seeded random generator (Theory.rng)
   *   topicWeights  [[topic, weight], ...]; only these topics are used
   *   srs           the review records, by question id
   *   today         YYYY-MM-DD
   * Order of preference: reviews that are due (most overdue first, up to REVIEW_SHARE of n), then new questions
   * by topic weight, then any other due reviews, then questions not asked for FILLER_GAP days (oldest first).
   * Never a question already asked today. May return fewer than n; the quiz fills the rest with drills. */
  function pickFacts(r, facts, n, topicWeights, srs, today) {
    const wanted = new Set(topicWeights.map(([topic]) => topic));
    const pool = facts.filter((f) => wanted.has(f.topic) && !(srs[f.id] && lastSeen(srs[f.id]) >= today));
    const out = [];
    const used = new Set();
    const fits = (fact) => !family(fact).some((member) => used.has(member));
    const take = (fact) => {
      out.push(fact);
      family(fact).forEach((member) => used.add(member));
    };

    const due = r
      .shuffle(pool.filter((f) => srs[f.id] && srs[f.id].due <= today))
      .sort((a, b) => srs[a.id].due.localeCompare(srs[b.id].due));
    const reviewCap = Math.ceil(n * REVIEW_SHARE);
    for (const f of due) {
      if (out.length >= reviewCap) break;
      if (fits(f)) take(f);
    }

    const fresh = r.shuffle(pool.filter((f) => !srs[f.id]));
    let guard = 0;
    while (out.length < n && guard++ < 500) {
      const left = fresh.filter((f) => !out.includes(f) && fits(f));
      if (!left.length) break;
      const topic = r.weighted(topicWeights.filter(([candidate]) => left.some((f) => f.topic === candidate)));
      take(left.find((f) => f.topic === topic));
    }

    for (const f of due) {
      if (out.length >= n) break;
      if (!out.includes(f) && fits(f)) take(f);
    }

    const filler = r
      .shuffle(pool.filter((f) => srs[f.id] && srs[f.id].due > today))
      .filter((f) => daysBetween(lastSeen(srs[f.id]), today) >= FILLER_GAP)
      .sort((a, b) => lastSeen(srs[a.id]).localeCompare(lastSeen(srs[b.id])));
    for (const f of filler) {
      if (out.length >= n) break;
      if (fits(f)) take(f);
    }
    return out;
  }

  // the new review record after answering; `rec` is the old one (undefined for a new question). Only the first answer
  // of a day counts: a question answered again the same day (a retaken quiz, or the same question under Exam items)
  // keeps its record, because the second try comes right after seeing the answer and says little about memory.
  function grade(rec, correct, today) {
    if (rec && rec.seen === today) return rec;
    const box = correct ? (rec ? Math.min(rec.box + 1, INTERVALS.length - 1) : 1) : 0;
    return { box, due: addDays(today, INTERVALS[box]), seen: today };
  }

  root.Quiz = { INTERVALS, REVIEW_SHARE, FILLER_GAP, pickFacts, grade, lastSeen, family, addDays, daysBetween };
  if (typeof module !== "undefined") module.exports = root.Quiz;
})(typeof window !== "undefined" ? window : globalThis);
