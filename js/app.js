/* UI: level selection, daily quiz, exam items with generated exercises, study plan. */
(function () {
  "use strict";
  const T = window.Theory,
    Gen = window.Gen,
    Drills = window.Drills,
    Audio = window.OrganAudio,
    Quiz = window.Quiz;
  const { LEVELS, DAILY, RESOURCES, REQUIREMENTS, LINKS } = window.AGO_LEVELS;
  const FACTS = window.AGO_FACTS || [];
  const QUIZ_LEN = 12;

  // ---------- storage (best-effort) ----------
  const store = {
    get(name, fallback) {
      try {
        const stored = localStorage.getItem("agoprep:" + name);
        return stored == null ? fallback : JSON.parse(stored);
      } catch (e) {
        return fallback;
      }
    },
    set(name, value) {
      try {
        localStorage.setItem("agoprep:" + name, JSON.stringify(value));
      } catch (e) {
        /* storage unavailable */
      }
    },
  };

  // ---------- helpers ----------
  const $ = (sel, el) => (el || document).querySelector(sel);
  // h(tag, attrs, ...children) makes a DOM element: attrs sets attributes, "class", "text" (textContent) and on<event>
  // handlers; children are elements or strings. It is used on nearly every line of the UI, so it keeps a short name.
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const name in attrs || {}) {
      const value = attrs[name];
      if (name === "class") el.className = value;
      else if (name === "text") el.textContent = value;
      else if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
      else if (value !== false && value != null) el.setAttribute(name, value);
    }
    for (const child of kids.flat())
      if (child != null) el.append(child.nodeType ? child : document.createTextNode(child));
    return el;
  };
  const ymd = (d) =>
    d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const todayStr = () => ymd(new Date());
  // today is the local date; arithmetic on date strings is Quiz's, which gives the same answer in every time zone
  const { addDays, daysBetween } = Quiz;
  // citation line shown under every answer and exercise
  const cite = (label, text, extra) =>
    h("p", { class: "cite" }, h("span", { class: "cite-l" }, label + ": "), text, extra || null);
  const extLink = (url, label) => h("a", { href: url, target: "_blank", rel: "noopener" }, label);
  // the AGO's pages for a level: its resources page (archived site), any current exam page, and the shared links
  function agoLinks(level) {
    return [
      { label: level.name + " resources page (archived AGO site; may not list the latest exams)", url: level.agoPage },
    ].concat(LINKS[level.id] || [], LINKS.common);
  }
  const reqLink = () => h("a", { href: REQUIREMENTS.url, target: "_blank", rel: "noopener" }, REQUIREMENTS.title);
  function citeQ(q) {
    const out = [];
    if (q.src) out.push(cite("Source", q.src));
    // a question's answer counts as verified only once someone has checked it against the source
    if (q.factId) out.push(cite("Checked", q.checked || "not yet checked against the source"));
    // a check against some other, freely available source is shown separately, because it is weaker evidence
    if (q.crossChecked) out.push(cite("Checked elsewhere", q.crossChecked));
    if (q.trains) out.push(cite("Exam items", q.trains + ", per ", reqLink()));
    return out;
  }
  const dayCount = (count) => count + (count === 1 ? " day" : " days");
  const fmtDate = (s) =>
    new Date(s + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  function renderScore(el, abc) {
    if (!window.ABCJS) {
      el.append(h("pre", { class: "abc-src" }, abc));
      return;
    }
    const containerWidth = el.clientWidth || 600;
    const staffWidth = Math.max(260, Math.min(760, containerWidth - 10));
    const opts = {
      responsive: "resize",
      staffwidth: staffWidth,
      paddingtop: 4,
      paddingbottom: 4,
      paddingleft: 4,
      paddingright: 4,
      foregroundColor: "currentColor",
      add_classes: true,
    };
    if (/\|/.test(abc) && /M:(?!none)/.test(abc))
      opts.wrap = { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: containerWidth < 520 ? 2 : 4 };
    window.ABCJS.renderAbc(el, abc, opts);
  }

  // ---------- state ----------
  let level = store.get("level", "AAGO");
  if (!LEVELS.some((l) => l.id === level)) level = "AAGO";
  const levelObj = () => LEVELS.find((l) => l.id === level);

  // ---------- level knobs ----------
  function drawKnobs() {
    const jamb = $("#jamb");
    jamb.innerHTML = "";
    LEVELS.forEach((l) => {
      const isCurrent = l.id === level;
      const knob = h(
        "button",
        {
          class: "knob" + (isCurrent ? " drawn" : ""),
          "aria-pressed": isCurrent ? "true" : "false",
          id: "knob-" + l.id,
          onclick: () => {
            level = l.id;
            store.set("level", level);
            drawKnobs();
            route();
          },
        },
        h("span", { class: "knob-face" }, h("span", { class: "knob-abbr" }, l.short)),
        h("span", { class: "knob-name" }, l.name),
      );
      jamb.append(knob);
    });
    const days = daysBetween(todayStr(), levelObj().examDate);
    $("#countdown").textContent =
      days >= 0
        ? level === "SPC"
          ? "The SPC exam window closes in " + dayCount(days) + "."
          : "The " + levelObj().short + " exam is in " + dayCount(days) + "."
        : "";
  }

  // ---------- spaced repetition for facts (selection rules in js/quiz.js) ----------
  function srs() {
    return store.get("srs", {});
  }
  function gradeFact(id, correct) {
    const records = srs();
    records[id] = Quiz.grade(records[id], correct, todayStr());
    store.set("srs", records);
  }
  function factToQ(f, r) {
    const order = r.shuffle(f.choices.map((c, i) => i));
    return {
      topic: f.topic,
      kind: topicLabel(f.topic),
      q: f.q,
      choices: order.map((i) => f.choices[i]),
      answer: order.indexOf(f.choices.indexOf(f.answer)),
      explain: f.explain,
      src: f.src,
      checked: f.checked,
      crossChecked: f.crossChecked,
      factId: f.id,
    };
  }
  const TOPIC_LABELS = {
    chant: "Chant",
    hymnody: "Hymnody",
    liturgy: "Liturgy",
    choir: "Choir training",
    "choral-rep": "Choral repertoire",
    "organ-history": "Organ history",
    registration: "Registration",
    "organ-rep": "Organ repertoire",
    theory: "Theory",
    fugue: "Fugue",
    counterpoint: "Counterpoint",
    orchestration: "Orchestration",
    history: "Music history",
    performance: "Performance practice",
    ear: "Ear training",
  };
  function topicLabel(t) {
    return TOPIC_LABELS[t] || t;
  }

  // pinnedIds: the knowledge questions to use instead of picking them, so that today's quiz stays the same quiz when
  // it is opened again. Facts, drills, and the order each draw from their own random stream, so pinning the facts
  // leaves the drills and the order as they were.
  function buildQuiz(seedStr, lvl, pinnedIds) {
    const factRandom = T.rng(T.hashString(seedStr + ":facts"));
    const drillRandom = T.rng(T.hashString(seedStr + ":drills"));
    const orderRandom = T.rng(T.hashString(seedStr + ":order"));
    const mix = DAILY[lvl];
    const nFacts = FACTS.length && mix.facts.length ? Math.round(QUIZ_LEN / 2) : 0;
    // fewer than nFacts when nothing new or due is left; drills fill the rest rather than repeating questions
    const facts = pinnedIds
      ? pinnedIds.map((id) => FACTS.find((f) => f.id === id)).filter(Boolean)
      : Quiz.pickFacts(factRandom, FACTS, nFacts, mix.facts, srs(), todayStr());
    const qs = facts.map((f) => factToQ(f, orderRandom));
    // a drill can come out the same twice (e.g. the same key signature), so skip exact repeats within a quiz
    const seen = new Set();
    let tries = 0;
    while (qs.length < QUIZ_LEN && tries++ < QUIZ_LEN * 20) {
      const kind = drillRandom.weighted(mix.drills);
      try {
        const drill = Drills.D[kind](drillRandom);
        const key = JSON.stringify([drill.q, drill.abc, drill.audio, drill.choices[drill.answer]]);
        if (seen.has(key) && tries < QUIZ_LEN * 10) continue;
        seen.add(key);
        qs.push(drill);
      } catch (e) {
        console.warn(kind, e);
      }
    }
    return { qs: orderRandom.shuffle(qs), factIds: facts.map((f) => f.id) };
  }

  // Today's quiz for each level, kept so that leaving the quiz and coming back (or reloading) opens the same questions
  // where you left off, instead of a new quiz: { [level]: { date, factIds, progress } }, where progress is
  // { i, right, byKind, marks } while the quiz is unfinished and null once it is finished.
  function savedDaily(lvl, date) {
    const saved = store.get("dailyQuiz", {})[lvl];
    return saved && saved.date === date ? saved : null;
  }
  function saveDaily(lvl, record) {
    const all = store.get("dailyQuiz", {});
    all[lvl] = record;
    store.set("dailyQuiz", all);
  }

  // ---------- daily view ----------
  function history() {
    return store.get("history", []);
  }
  function streak() {
    const days = new Set(history().map((x) => x.date));
    let count = 0;
    let day = todayStr();
    if (!days.has(day)) day = addDays(day, -1);
    while (days.has(day)) {
      count++;
      day = addDays(day, -1);
    }
    return count;
  }
  function statsByKind() {
    const agg = {};
    history()
      .slice(-60)
      .forEach((x) =>
        Object.entries(x.byKind || {}).forEach(([k, v]) => {
          agg[k] = agg[k] || [0, 0];
          agg[k][0] += v[0];
          agg[k][1] += v[1];
        }),
      );
    return Object.entries(agg)
      .filter(([, v]) => v[1] >= 2)
      .map(([k, v]) => ({ k, right: v[0], n: v[1], pct: v[0] / v[1] }))
      .sort((a, b) => a.pct - b.pct);
  }

  function viewDaily(main, extraSeed) {
    const date = todayStr();
    const seed = "daily:" + date + ":" + level + (extraSeed ? ":" + extraSeed : "");
    const done = history().find((x) => x.date === date && x.level === level && !extraSeed);
    const saved = extraSeed ? null : savedDaily(level, date);
    const built = buildQuiz(seed, level, saved && saved.factIds);
    const qs = built.qs;
    const progressSaved = saved && saved.progress && saved.progress.i < qs.length ? saved.progress : null;
    let i = progressSaved ? progressSaved.i : 0,
      right = progressSaved ? progressSaved.right : 0;
    const byKind = progressSaved ? progressSaved.byKind : {};
    const marks = progressSaved ? progressSaved.marks.slice(0, i) : [];
    const saveProgress = (progress) => {
      if (!extraSeed) saveDaily(level, { date, factIds: built.factIds, progress });
    };
    if (!saved) saveProgress({ i: 0, right: 0, byKind: {}, marks: [] });
    const head = h(
      "div",
      { class: "view-head" },
      h(
        "div",
        {},
        h("p", { class: "eyebrow" }, extraSeed ? "Extra round" : "Daily quiz · " + fmtDate(date)),
        h("h2", {}, levelObj().name + ": " + QUIZ_LEN + " questions"),
      ),
      h(
        "div",
        { class: "stat-row" },
        h(
          "div",
          { class: "stat" },
          h("span", { class: "stat-n" }, String(streak())),
          h("span", { class: "stat-l" }, "day streak"),
        ),
        h(
          "div",
          { class: "stat" },
          h("span", { class: "stat-n" }, String(history().length)),
          h("span", { class: "stat-l" }, "quizzes done"),
        ),
      ),
    );
    const progress = h(
      "div",
      { class: "pips" },
      qs.map((q, j) => h("span", { class: "pip" + (marks[j] ? " " + marks[j] : "") })),
    );
    const stage = h("div", { class: "stage" });
    main.append(head);
    const startExtraRound = () => {
      main.innerHTML = "";
      viewDaily(main, String(Date.now()));
    };
    if (done && !extraSeed)
      main.append(
        h(
          "p",
          { class: "note" },
          "You finished today's quiz (" +
            done.right +
            "/" +
            done.n +
            "). You can retake it below, and a retake doesn't change when its questions come back. You can also start an extra round with new questions. ",
          h("button", { class: "btn", id: "extra-round-top", onclick: startExtraRound }, "Extra round"),
        ),
      );
    if (DAILY[level].note) main.append(h("p", { class: "note" }, DAILY[level].note));
    main.append(progress, stage, weakPanel());
    const refreshStats = () => {
      const statNumbers = head.querySelectorAll(".stat-n");
      statNumbers[0].textContent = String(streak());
      statNumbers[1].textContent = String(history().length);
    };

    function showQ() {
      stage.innerHTML = "";
      const q = qs[i];
      [...progress.children].forEach((p, j) => p.classList.toggle("cur", j === i));
      const card = h(
        "div",
        { class: "qcard" },
        h("p", { class: "eyebrow" }, i + 1 + " / " + qs.length + " · " + (q.kind || topicLabel(q.topic))),
        h("p", { class: "qtext" }, q.q),
      );
      if (q.abc) {
        const scoreBox = h("div", { class: "abc small" });
        card.append(scoreBox);
        requestAnimationFrame(() => renderScore(scoreBox, q.abc));
      }
      if (q.audio) card.append(audioControls(q.audio));
      const opts = h("div", { class: "choices" });
      const feedback = h("div", { class: "feedback", hidden: true });
      q.choices.forEach((c, ci) => {
        opts.append(
          h(
            "button",
            {
              class: "choice",
              id: "c" + i + "-" + ci,
              onclick: (ev) => {
                if (opts.dataset.done) return;
                opts.dataset.done = "1";
                const correct = ci === q.answer;
                if (correct) right++;
                const kindLabel = q.kind || topicLabel(q.topic);
                byKind[kindLabel] = byKind[kindLabel] || [0, 0];
                byKind[kindLabel][1]++;
                if (correct) byKind[kindLabel][0]++;
                if (q.factId) gradeFact(q.factId, correct);
                ev.currentTarget.classList.add(correct ? "right" : "wrong");
                opts.children[q.answer].classList.add("right");
                progress.children[i].classList.add(correct ? "ok" : "miss");
                marks[i] = correct ? "ok" : "miss";
                saveProgress({ i: i + 1, right, byKind, marks });
                feedback.hidden = false;
                feedback.className = "feedback " + (correct ? "ok" : "miss");
                feedback.append(h("strong", {}, correct ? "Correct. " : "Not quite. "), q.explain || "");
                feedback.append(...citeQ(q));
                feedback.append(
                  h(
                    "div",
                    { class: "fb-actions" },
                    h(
                      "button",
                      { class: "btn primary", id: "next-q", onclick: next },
                      i === qs.length - 1 ? "Finish" : "Next",
                    ),
                  ),
                );
                $("#next-q").focus();
              },
            },
            c,
          ),
        );
      });
      card.append(opts, feedback);
      stage.append(card);
    }
    function next() {
      Audio.stop();
      i++;
      if (i < qs.length) showQ();
      else finish();
    }
    function finish() {
      const hist = history();
      if (!extraSeed) {
        const idx = hist.findIndex((x) => x.date === date && x.level === level);
        const rec = { date, level, right, n: qs.length, byKind };
        if (idx >= 0) hist[idx] = rec;
        else hist.push(rec);
      } else hist.push({ date, level, right, n: qs.length, byKind, extra: true });
      saveProgress(null);
      store.set("history", hist.slice(-400));
      stage.innerHTML = "";
      stage.append(
        h(
          "div",
          { class: "qcard done" },
          h("p", { class: "eyebrow" }, "Done"),
          h("p", { class: "big-score" }, right + " / " + qs.length),
          h(
            "p",
            {},
            right / qs.length >= 0.7
              ? "Your score is above the 70% pass line."
              : "Your score is below the 70% pass line. Questions you missed come back tomorrow.",
          ),
          h(
            "div",
            { class: "fb-actions" },
            h(
              "button",
              {
                class: "btn primary",
                id: "extra-round",
                onclick: startExtraRound,
              },
              "Extra round",
            ),
            h("a", { class: "btn", href: "#exam" }, "Practice exam items"),
          ),
        ),
      );
      const oldPanel = $(".weak");
      if (oldPanel) oldPanel.replaceWith(weakPanel());
      refreshStats();
    }
    showQ();
  }
  function weakPanel() {
    const stats = statsByKind();
    const box = h("section", { class: "weak" }, h("h3", {}, "Accuracy by topic (last 60 quizzes)"));
    if (!stats.length) {
      box.append(h("p", { class: "muted" }, "Topics appear here after a few quizzes, weakest first."));
      return box;
    }
    const list = h("div", { class: "bars" });
    stats.slice(0, 10).forEach((x) =>
      list.append(
        h(
          "div",
          { class: "bar-row" },
          h("span", { class: "bar-l" }, x.k),
          h(
            "span",
            { class: "bar-track" },
            h("span", {
              class: "bar-fill" + (x.pct < 0.7 ? " low" : ""),
              style: "width:" + Math.round(x.pct * 100) + "%",
            }),
          ),
          h("span", { class: "bar-n" }, Math.round(x.pct * 100) + "% · " + x.n),
        ),
      ),
    );
    box.append(list);
    return box;
  }

  // ---------- audio controls ----------
  function audioControls(a, opts) {
    opts = opts || {};
    const wrap = h("div", { class: "audio" });
    if (!Audio.available()) {
      wrap.append(h("span", { class: "muted" }, "Audio is not available in this browser."));
      return wrap;
    }
    const status = h("span", { class: "muted audio-status" });
    let timer = null;
    const play = () => {
      clearTimeout(timer);
      const dur = Audio.play(a.notes);
      status.textContent = "Playing…";
      timer = setTimeout(
        () => {
          status.textContent = "";
        },
        dur * 1000 + 300,
      );
    };
    const key = opts.tonicKey || a.tonicKey;
    if (key)
      wrap.append(
        h(
          "button",
          {
            class: "btn",
            onclick: () => {
              Audio.play(Audio.tonicChord(key, T));
            },
          },
          "Tonic chord",
        ),
      );
    wrap.append(h("button", { class: "btn primary", onclick: play }, "▶ Play"));
    wrap.append(
      h(
        "button",
        {
          class: "btn",
          onclick: () => {
            Audio.stop();
            status.textContent = "";
          },
        },
        "Stop",
      ),
    );
    wrap.append(status);
    return wrap;
  }

  const L_short = () => levelObj().short;
  // ---------- exercise card ----------
  function exerciseCard(item, spec, seed) {
    const [fn, o] = spec;
    const r = T.rng(seed);
    let ex;
    try {
      ex = Gen.G[fn](r, Object.assign({ level }, o));
    } catch (e) {
      return h("p", { class: "note" }, "Could not generate this one (" + e.message + "). Try again.");
    }
    const card = h("div", { class: "exercise" });
    card.append(h("p", { class: "ex-prompt" }, ex.prompt));
    card.append(
      cite(
        "Follows",
        L_short() + " " + item.id + ", " + item.name + ", in ",
        h("span", {}, reqLink(), ", " + REQUIREMENTS.pub),
      ),
    );
    if (Gen.SRC[fn]) card.append(cite("Rules", Gen.SRC[fn]));
    (ex.scores || []).forEach((s) => {
      const box = h("figure", { class: "score" });
      const div = h("div", { class: "abc" });
      box.append(div);
      if (s.caption) box.append(h("figcaption", {}, s.caption));
      card.append(box);
      requestAnimationFrame(() => renderScore(div, s.abc));
    });
    if (ex.audio) {
      card.append(audioControls(ex.audio, { tonicKey: ex.playTonic }));
      if (ex.repeats)
        card.append(
          h(
            "p",
            { class: "muted small-note" },
            ex.playTonic
              ? "In the exam, the tonic chord and a measure of metronome come first, then the excerpt " +
                  ex.repeats +
                  " times with 45 seconds between playings. The app plays the chord but not the metronome."
              : "In the exam, the excerpt is played " + ex.repeats + " times with 45 seconds between playings.",
          ),
        );
    }
    if (ex.quiz) {
      ex.quiz.forEach((q, qi) => {
        const opts = h("div", { class: "choices compact" });
        q.choices.forEach((c, ci) =>
          opts.append(
            h(
              "button",
              {
                class: "choice",
                onclick: (e) => {
                  if (opts.dataset.done) return;
                  opts.dataset.done = 1;
                  e.currentTarget.classList.add(ci === q.answer ? "right" : "wrong");
                  opts.children[q.answer].classList.add("right");
                },
              },
              c,
            ),
          ),
        );
        card.append(h("div", { class: "mini-q" }, h("p", {}, qi + 1 + ". " + q.q), opts));
      });
    }
    if (ex.solution) {
      const sol = h("div", { class: "solution", hidden: true });
      if (ex.solution.text) sol.append(h("p", { class: "sol-text" }, ex.solution.text));
      const btn = h(
        "button",
        {
          class: "btn ghost",
          onclick: () => {
            sol.hidden = !sol.hidden;
            btn.textContent = sol.hidden ? "Show solution" : "Hide solution";
            if (!sol.hidden && !sol.dataset.r) {
              sol.dataset.r = 1;
              (ex.solution.scores || []).forEach((s) => {
                const figure = h("figure", { class: "score" });
                const scoreBox = h("div", { class: "abc" });
                figure.append(scoreBox);
                if (s.caption) figure.append(h("figcaption", {}, s.caption));
                sol.append(figure);
                renderScore(scoreBox, s.abc);
              });
            }
          },
        },
        "Show solution",
      );
      card.append(btn, sol);
    }
    return card;
  }

  function factBlock(topics, n, seed) {
    const r = T.rng(seed);
    const pool = r.shuffle(FACTS.filter((f) => topics.includes(f.topic))).slice(0, n);
    const wrap = h("div", { class: "exercise" });
    if (!pool.length) {
      wrap.append(h("p", { class: "muted" }, "The question bank for this topic is empty."));
      return wrap;
    }
    pool.forEach((f, qi) => {
      const q = factToQ(f, r);
      const opts = h("div", { class: "choices compact" });
      const feedback = h("div", { class: "muted", hidden: true }, h("p", {}, q.explain || ""), ...citeQ(q));
      q.choices.forEach((c, ci) =>
        opts.append(
          h(
            "button",
            {
              class: "choice",
              onclick: (e) => {
                if (opts.dataset.done) return;
                opts.dataset.done = 1;
                e.currentTarget.classList.add(ci === q.answer ? "right" : "wrong");
                opts.children[q.answer].classList.add("right");
                feedback.hidden = false;
                gradeFact(f.id, ci === q.answer);
              },
            },
            c,
          ),
        ),
      );
      wrap.append(h("div", { class: "mini-q" }, h("p", {}, qi + 1 + ". " + q.q), opts, feedback));
    });
    return wrap;
  }

  // ---------- exam view ----------
  function viewExam(main) {
    const levelInfo = levelObj();
    const total = levelInfo.sections.reduce((s, sec) => s + sec.items.reduce((a, it) => a + it.pts, 0), 0);
    main.append(
      h(
        "div",
        { class: "view-head" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "2027 requirements"),
          h("h2", {}, levelInfo.name + " (" + levelInfo.short + ")"),
        ),
        h(
          "dl",
          { class: "facts" },
          h("div", {}, h("dt", {}, "Exam"), h("dd", {}, levelInfo.date)),
          h("div", {}, h("dt", {}, "Apply"), h("dd", {}, levelInfo.deadline)),
          h("div", {}, h("dt", {}, "Fee"), h("dd", {}, levelInfo.fee)),
          h("div", {}, h("dt", {}, "Pass"), h("dd", {}, levelInfo.pass)),
          h("div", {}, h("dt", {}, "Eligibility"), h("dd", {}, levelInfo.eligibility)),
        ),
        cite(
          "Source",
          REQUIREMENTS.title + ", " + REQUIREMENTS.logistics,
          " (checked " + REQUIREMENTS.logisticsChecked.split(",")[0] + ")",
        ),
      ),
    );
    main.append(
      h(
        "p",
        { class: "ago-links" },
        h("span", { class: "cite-l" }, "AGO pages: "),
        agoLinks(levelInfo)
          .slice(0, 3 + (LINKS[levelInfo.id] || []).length)
          .flatMap((x, i) => [i ? " · " : "", extLink(x.url, x.label)]),
      ),
    );
    const mockBtn = h(
      "button",
      {
        class: "btn primary",
        id: "mock-all",
        onclick: () => {
          const base = Math.floor(Math.random() * 9000) + 1000;
          main.querySelectorAll(".item").forEach((el, i) => {
            const button = el.querySelector(".gen-btn");
            if (button) button.dispatchEvent(new CustomEvent("gen", { detail: base * 31 + i }));
          });
          mockLabel.textContent = "Mock exam #" + base + " generated below.";
        },
      },
      "Generate a full mock exam",
    );
    const mockLabel = h("span", { class: "muted" }, "Or generate items one at a time.");
    main.append(h("div", { class: "toolbar" }, mockBtn, mockLabel));
    main.append(h("p", { class: "muted" }, levelInfo.where + " The exam has " + total + " points in all."));
    levelInfo.sections.forEach((sec) => {
      const section = h("section", { class: "exam-section" }, h("h3", {}, sec.name));
      sec.items.forEach((it) => section.append(itemRow(it)));
      main.append(section);
    });
  }
  function itemRow(it) {
    const row = h("article", { class: "item kind-" + it.kind, id: "item-" + it.id });
    const out = h("div", { class: "item-out" });
    row.append(
      h(
        "header",
        { class: "item-head" },
        h("span", { class: "item-id" }, it.id),
        h("span", { class: "item-name" }, it.name),
        h("span", { class: "item-pts" }, it.pts + " pts"),
      ),
    );
    row.append(h("p", { class: "item-guide" }, it.guide));
    const specs = it.gen ? [it.gen].concat(it.alt || []) : null;
    if (specs || it.topics) {
      let rotation = 0;
      const gen = (seed) => {
        out.innerHTML = "";
        if (it.topics) out.append(factBlock(it.topics, 6, seed));
        else {
          const spec = specs[rotation % specs.length];
          rotation++;
          out.append(exerciseCard(it, spec, seed));
        }
      };
      const button = h(
        "button",
        { class: "btn gen-btn", onclick: () => gen(Math.floor(Math.random() * 1e9)) },
        it.topics ? "Practice questions" : specs.length > 1 ? "New exercise (rotates options)" : "New exercise",
      );
      button.addEventListener("gen", (e) => gen(e.detail));
      row.append(h("div", { class: "item-actions" }, button), out);
    } else {
      row.append(
        h(
          "p",
          { class: "muted small-note" },
          it.kind === "rep"
            ? "This is prepared repertoire, so practice it at the organ and record yourself."
            : "You prepare this item at the instrument, so the app has no exercise for it.",
        ),
      );
    }
    return row;
  }

  // ---------- plan view ----------
  function viewPlan(main) {
    const levelInfo = levelObj();
    const today = todayStr();
    const examDate = levelInfo.examDate;
    const days = daysBetween(today, examDate);
    const weeks = Math.max(1, Math.floor(days / 7));
    main.append(
      h(
        "div",
        { class: "view-head" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "Study plan"),
          h("h2", {}, levelInfo.name + ": " + weeks + " weeks to go"),
        ),
        h(
          "p",
          { class: "muted" },
          "This plan runs from " + fmtDate(today) + " to the exam on " + fmtDate(examDate) + ".",
        ),
      ),
    );
    const phases = [
      [
        "Learning the material",
        0.35,
        "Learn the repertoire, start 25 minutes of keyboard skills a day, and take the daily quiz. Once a week, work through the written items of one past exam without a time limit.",
      ],
      [
        "Weekly rotation of every item",
        0.4,
        "Rotate every keyboard item through the week, as in the practice week below. Do one timed written item each weekend, and have a lesson or coaching session every 2 to 3 weeks.",
      ],
      [
        "Mock exams",
        0.17,
        "Each week, take one full section under exam conditions, alternating between the practical and the written. Play your repertoire on organs you don't know.",
      ],
      [
        "The last weeks before the exam",
        0.08,
        "Play the repertoire through in recital order, keep keyboard skills to short warmups, review the quiz topics you missed, and rest.",
      ],
    ];
    let cursor = today;
    const timeline = h("ol", { class: "timeline" });
    phases.forEach(([nm, frac, txt], i) => {
      const len = i === phases.length - 1 ? Math.max(0, daysBetween(cursor, examDate)) : Math.round(days * frac);
      const end = addDays(cursor, len);
      timeline.append(
        h(
          "li",
          {},
          h("div", { class: "tl-when" }, fmtDate(cursor) + " – " + fmtDate(end)),
          h("div", { class: "tl-what" }, h("strong", {}, nm), h("p", {}, txt)),
        ),
      );
      cursor = end;
    });
    main.append(h("section", { class: "plan-sec" }, h("h3", {}, "Phases"), timeline));
    // SPC is one sitting with no sections; the other exams give credit for sections passed in the last five years
    // (Requirements for 2027, Repeated attempts)
    if (level !== "SPC")
      main.append(
        h(
          "p",
          { class: "note" },
          "You can take one section now and the other later, and a section you pass counts for five years. The application dates are listed under Exam items.",
        ),
      );

    // weekly rotation of keyboard + ear items
    const keyboardItems = levelInfo.sections
      .flatMap((s) => s.items)
      .filter((it) => it.kind === "keyboard" || it.kind === "ear");
    const writtenItems = levelInfo.sections
      .flatMap((s) => s.items)
      .filter((it) => it.kind === "written" || it.kind === "knowledge");
    const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    // the written items take turns on Saturdays, one a week, counted in whole weeks from Monday, Jan. 4, 2027, so the
    // item changes every Monday and is the same for everyone that week
    const weekNumber = Math.floor(daysBetween("2027-01-04", todayStr()) / 7);
    const saturdayItem = writtenItems.length
      ? writtenItems[((weekNumber % writtenItems.length) + writtenItems.length) % writtenItems.length]
      : null;
    const grid = h("div", { class: "week" });
    daysOfWeek.forEach((d, i) => {
      // two keyboard items a day, three places apart in the list. With six items each comes twice a week; with seven
      // (AAGO), two of them come once and the others twice, and with two (SPC, ChM) both come every day.
      const first = keyboardItems[i % Math.max(1, keyboardItems.length)],
        second = keyboardItems[(i + 3) % Math.max(1, keyboardItems.length)];
      const items = [first, second].filter((x, j, arr) => x && arr.indexOf(x) === j);
      grid.append(
        h(
          "div",
          { class: "day" },
          h("span", { class: "day-n" }, d),
          items.map((x) => h("span", { class: "chip" }, x.id + " " + x.name)),
          h("span", { class: "chip quiz" }, "Daily quiz"),
          i === 5 && saturdayItem
            ? h("span", { class: "chip written" }, "Timed " + saturdayItem.id + " " + saturdayItem.name)
            : null,
        ),
      );
    });
    main.append(
      h(
        "section",
        { class: "plan-sec" },
        h("h3", {}, "A practice week"),
        h(
          "p",
          { class: "muted" },
          "Each day has about 25 minutes of keyboard skills plus repertoire. On Saturdays you do one written item under exam timing, and the written items take turns, one each week." +
            (saturdayItem ? " This week's is " + saturdayItem.id + ", " + saturdayItem.name + "." : ""),
        ),
        grid,
      ),
    );

    const links = h("ul", { class: "res" });
    agoLinks(levelInfo).forEach((x) => links.append(h("li", {}, extLink(x.url, x.label))));
    main.append(h("section", { class: "plan-sec" }, h("h3", {}, "AGO pages"), links));

    const res = h("ul", { class: "res" });
    (RESOURCES[level] || []).concat(RESOURCES.common).forEach((x) => res.append(h("li", {}, x)));
    main.append(h("section", { class: "plan-sec" }, h("h3", {}, "Resources (AGO 2027 list and others)"), res));
  }

  // ---------- routing ----------
  const VIEWS = { daily: viewDaily, exam: viewExam, plan: viewPlan };
  function route() {
    Audio.stop();
    // levels with no written or ear section (SPC) have no daily quiz, so open their exam items instead
    const hasQuiz = !!DAILY[level];
    const v = (location.hash || (hasQuiz ? "#daily" : "#exam")).slice(1);
    const view = VIEWS[v] && (v !== "daily" || hasQuiz) ? v : hasQuiz ? "daily" : "exam";
    document.querySelectorAll(".tabs a").forEach((a) => {
      a.setAttribute("aria-current", a.getAttribute("href") === "#" + view ? "page" : "false");
      if (a.getAttribute("href") === "#daily") a.hidden = !hasQuiz;
    });
    const main = $("#main");
    main.innerHTML = "";
    VIEWS[view](main);
  }
  window.addEventListener("hashchange", route);
  drawKnobs();
  route();
  if (!FACTS.length) console.warn("The question bank did not load, so the daily quiz uses generated drills only.");
})();
