(function () {
  // ECON 102 final exam practice. The page shows the questions and four answer choices; the bot (API) says
  // "correct" or "not correct" and where to look in the lecture notes. The answer keys are never on this page.
  var API = "https://econ102-final-prep.vpecheu.workers.dev";
  var IMG = "econ102-practice/";

  var root = document.getElementById("practice102");
  if (!root) return;

  var INTRO = "I will ask you multiple choice questions from the MyLab problem sets, like the ones on the final.\n\nYou get two tries per question. I only say whether your answer is correct. I never give the answers.\n\nFirst answer not correct: I tell you where to look in the lecture notes, and for some questions which graph video explains it.\nSecond answer not correct: the question closes and I give you a prompt for your own AI chatbot (ChatGPT / Claude / Gemini / etc.).\n\nReset (top right) reopens every question. Questions with numbers come back with new numbers, so work out each answer rather than remembering it.";
  // Shown once, after the student presses "Start practicing": the student ticks the box, then continues.
  var GATE = "The questions here come from the MyLab problem sets and are like the multiple choice questions on the final exam. They are included to guide your preparation as well as possible. In the questions with numbers, the numbers may be different from the ones in MyLab, and they change after a reset. This is a beta version: if you think the bot is wrong about an answer, please let me know.";
  var TEXTBOOK = "Microeconomics by Glenn Hubbard and Anthony Patrick O'Brien, published by Pearson";

  // Graph videos, offered next to "Start practicing" on the first screen. The files (.mp4 and a .jpg cover) are in econ102-videos/.
  var VID = "econ102-videos/";
  var VIDEOS = [
    ["cost-curve-shapes", "1. The shapes of the cost curves: MC, ATC, AVC, AFC"],
    ["horizontal-demand", "2. Why demand is horizontal in perfect competition"],
    ["reading-the-graph", "3. Reading a firm's graph: marginal vs average"],
    ["why-mr-equals-mc", "4. Why the firm produces where MR = MC"],
    ["rewriting-profit", "5. Rewriting profit: from TR − TC to Q × (P − ATC)"],
    ["profit-max-perfect-competition", "6. Profit maximization: perfectly competitive firm"],
    ["three-firms", "7. Same price, different costs: three firms"],
    ["long-run-adjustment", "8. Long-run adjustment: entry and exit"],
    ["downward-demand", "9. Why demand slopes down in monopolistic competition"],
    ["profit-max-monopolistic-competition", "10. Profit maximization: monopolistically competitive firm"]
  ];
  var VIDEO_INTRO = "Short animations that solve the graphs you need to know for the written part of the final and more.\nHow to watch them: In every video each step opens with a sound and a question. Pause the video and try to answer it before the explanation appears.\n\nThe videos go from the basics to the harder ones: if you are new to these graphs, start with video 1 and go in order.\n\nPick a video below:";
  // Questions whose answer is explained in one of the videos: after a wrong answer, the bot offers that video.
  // Question id: [video file name, the steps that answer it ("" = the whole video)].
  var QVIDEO = {
    "ps10-02": ["rewriting-profit", "step 3"],
    "ps10-05": ["cost-curve-shapes", "step 4"],
    "ps10-06": ["cost-curve-shapes", "steps 2 and 3"],
    "ps10-07": ["horizontal-demand", ""],
    "ps10-08": ["why-mr-equals-mc", ""],
    "ps10-09": ["profit-max-perfect-competition", "steps 1 and 2"],
    "ps10-10": ["why-mr-equals-mc", ""]
  };

  // Problem Set 11 practice: new versions of the two questions of Problem Set 11 (the practice for the written part of the final),
  // with other curves and other numbers. The bot only says whether each answer is correct or not correct, and gives the slides
  // and the graph videos where the answer is. It cannot check drawings, and it never gives the answers.
  var PS11_BEFORE = [
    "These are new versions of the two questions of Problem Set 11, the practice for the written part of the final: the same questions, with other curves and other numbers. Work them out on paper, as you will on the final, then type your answers here.",
    "Every number can be read on the grid of the graph, or computed from numbers read there.",
    "I only say whether each answer is correct or not correct. I cannot check what you draw on the graph or what you write. For those parts, and after an answer that is not correct, I tell you where to look in the slides and, when there is one, which graph video explains it. I never give the answers."
  ];

  // An extra sentence for the "Before you start" box, for example to tell students that their answers are recorded. Empty = no sentence.
  var NOTICE = "";

  // ---- Usage data. What is done in the bot is recorded with a random code for this browser and for this visit:
  // no name, no ID. Answers are recorded by the bot when it checks them; the other events wait here and travel with
  // the next answer (or are sent when the student leaves the page).
  var T = (function (COURSE) {
    function get(kind, k) { try { return window[kind].getItem(k); } catch (e) { return null; } }
    function put(kind, k, v) { try { window[kind].setItem(k, String(v)); } catch (e) {} }
    function rnd() {
      var a = "abcdefghijklmnopqrstuvwxyz0123456789", out = "", i, b;
      try { b = new Uint8Array(14); crypto.getRandomValues(b); for (i = 0; i < 14; i++) out += a[b[i] % 36]; }
      catch (e) { for (out = "", i = 0; i < 14; i++) out += a[Math.floor(Math.random() * 36)]; }
      return out;
    }
    var uid = get("localStorage", "econ-practice-browser"); if (!uid) { uid = rnd(); put("localStorage", "econ-practice-browser", uid); }
    var K = "econ" + COURSE + "-visit", sid = get("sessionStorage", K), t0 = Number(get("sessionStorage", K + "-t0")), seq = Number(get("sessionStorage", K + "-n")) || 0;
    if (!sid || !t0) { sid = rnd(); t0 = Date.now(); seq = 0; put("sessionStorage", K, sid); put("sessionStorage", K + "-t0", t0); }
    var queue = [], timer = 0, hiddenAt = 0, on = false;
    function stamp() { seq++; put("sessionStorage", K + "-n", seq); return { n: seq, ct: Date.now() - t0 }; }
    function ev(name, d) {
      var e = d || {}, s = stamp(); e.e = name; e.n = s.n; e.ct = s.ct;
      queue.push(e); if (queue.length > 150) queue.shift();
      if (queue.length >= 15) flush(); else if (!timer) timer = setTimeout(function () { timer = 0; flush(); }, 30000);
    }
    function meta() {
      var tz = "", ref = "";
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
      try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
      return { uid: uid, sid: sid, w: window.innerWidth, lang: navigator.language || "", tz: tz, ref: ref };
    }
    function take() { var a = queue; queue = []; if (timer) { clearTimeout(timer); timer = 0; } return a; }
    function giveBack(a) { queue = (a || []).concat(queue).slice(-150); }
    function flush(leaving) {
      if (!queue.length) return;
      var a = take(), body = JSON.stringify({ log: meta(), ev: a });
      try {
        if (leaving && navigator.sendBeacon) { if (!navigator.sendBeacon(API + "/api/log", body)) giveBack(a); return; }
        fetch(API + "/api/log", { method: "POST", body: body, keepalive: true }).catch(function () { giveBack(a); });
      } catch (e) { giveBack(a); }
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); flush(true); }
      else if (hiddenAt) { if (on) ev("back", { ms: Date.now() - hiddenAt }); hiddenAt = 0; }
    });
    window.addEventListener("pagehide", function () { flush(true); });
    return { ev: ev, stamp: stamp, meta: meta, take: take, giveBack: giveBack, started: function () { on = true; } };
  })("102");

  var gen = 0, bank = null, busy = false, pick = false, setId = "all", queue = [], current = null, acked = false, atMenu = true;
  // The question on screen, for the usage data: since when, and whether the student has finished with it.
  var seen = null;
  function leave() {
    if (seen && !seen.done) T.ev("skip", { qid: seen.q.id, v: ver[seen.q.id] || 0, grp: seen.q.ps, mode: seen.mode, try: st(seen.q).wrong.length + 1, ms: Date.now() - seen.t });
    seen = null;
  }
  // Per question: wrong = letters already tried and not correct; closed = "ok" (right on the first try), "ok2" (right on the second try), "miss" (two wrong answers);
  // refs = where the question is covered in the lecture notes, as the bot said after an answer.
  var state = {};
  // Questions with numbers have several versions. ver = the version of each question for this round (it changes at every Reset).
  var ver = {};
  function lastSeen() { try { return JSON.parse(localStorage.getItem("econ102-versions") || "{}") || {}; } catch (e) { return {}; } }
  function assignVersions() {
    var last = lastSeen(), now = {};
    bank.questions.forEach(function (q) {
      var n = q.versions.length, v = 0;
      if (n > 1) { v = Math.floor(Math.random() * n); if (v === last[q.id]) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n; now[q.id] = v; }
      ver[q.id] = v;
    });
    try { localStorage.setItem("econ102-versions", JSON.stringify(now)); } catch (e) {}
  }
  function cur(q) { return q.versions[ver[q.id] || 0]; }

  // Progress is kept in this browser tab, so reloading the page (or a phone reopening the tab) does not act as a Reset.
  // Closing the tab or pressing Reset starts afresh.
  var KEEP = "econ102-progress";
  function save() { try { sessionStorage.setItem(KEEP, JSON.stringify({ state: state, ver: ver })); } catch (e) {} }
  function kept() { try { var d = JSON.parse(sessionStorage.getItem(KEEP) || "null"); return d && typeof d === "object" && d.state && d.ver ? d : null; } catch (e) { return null; } }
  function restore(d) {
    state = {}; ver = {};
    bank.questions.forEach(function (q) {
      var v = d.ver[q.id]; ver[q.id] = (typeof v === "number" && v === Math.floor(v) && v >= 0 && v < q.versions.length) ? v : 0;
      var s = d.state[q.id]; if (!s || typeof s !== "object") return;
      var keys = q.versions[ver[q.id]].options.map(function (o) { return o.k; });
      var wrong = (Array.isArray(s.wrong) ? s.wrong : []).filter(function (k, i, a) { return keys.indexOf(k) >= 0 && a.indexOf(k) === i; }).slice(0, 2);
      var closed = ["ok", "ok2", "miss"].indexOf(s.closed) >= 0 ? s.closed : (wrong.length > 1 ? "miss" : null);
      var refs = (Array.isArray(s.refs) ? s.refs : []).filter(function (r) { return r && typeof r.label === "string" && typeof r.text === "string"; })
        .map(function (r) { return { label: r.label, text: r.text, url: typeof r.url === "string" ? r.url : "" }; });
      if (wrong.length || closed) state[q.id] = { wrong: wrong, closed: closed, refs: refs };
    });
  }
  function hasProgress() { for (var k in state) if (state[k].closed || state[k].wrong.length) return true; return false; }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var status = el("div", "practice-status");
  var scoreEl = el("span", "", "");
  var resetBtn = el("button", "", "Reset"); resetBtn.type = "button"; resetBtn.hidden = true;
  // Pressing Reset with some progress asks first, in the strip itself.
  var confirmEl = el("span", "practice-confirm"); confirmEl.style.cssText = "display:none;flex-wrap:wrap;align-items:baseline;gap:0.2rem 1.1rem;width:100%";
  var confirmYes = el("button", "", "Reset now"); confirmYes.type = "button";
  var confirmNo = el("button", "", "Cancel"); confirmNo.type = "button";
  var confirmText = el("span", "", "Reset clears your progress and reopens every question."); confirmText.style.cssText = "flex:1 1 14rem;color:var(--ink)";
  confirmEl.append(confirmText, confirmYes, confirmNo);
  status.append(scoreEl, resetBtn, confirmEl); status.style.display = "none";   // the top strip (progress, Reset) appears once the student has started
  var log = el("div", "practice-log"); log.setAttribute("role", "log"); log.setAttribute("aria-label", "Practice questions and feedback");
  var bar = el("div", "practice-bar practice-bar-right"); bar.hidden = true;
  root.append(status, log, bar);

  function scrollDown() { log.scrollTop = log.scrollHeight; }
  // Bring the top of a long bubble (a question, the list) to the top of the chat window.
  function showTop(b) { var r = b.parentNode; log.scrollTop += r.getBoundingClientRect().top - log.getBoundingClientRect().top - 8; }
  function bubble(cls) {
    var row = el("div", "practice-msg"); var b = el("div", "practice-bubble" + (cls ? " " + cls : ""));
    row.appendChild(b); log.appendChild(row); scrollDown(); return b;
  }
  function say(t) { bubble().textContent = t; scrollDown(); }
  // After a verdict: show the newest messages, but keep the top of bubble b inside the chat window.
  function settle(b) { scrollDown(); var d = b.parentNode.getBoundingClientRect().top - log.getBoundingClientRect().top - 8; if (d < 0) log.scrollTop += d; }
  function me(t) { var row = el("div", "practice-msg me"); var b = el("div", "practice-bubble", t); row.appendChild(b); log.appendChild(row); scrollDown(); }
  function wait() { var b = bubble("practice-wait"); b.textContent = "Checking..."; return b; }
  function choices(list) {
    var wrap = el("div", "practice-choices");
    list.forEach(function (c) {
      var b = el("button", "practice-btn" + (c[2] ? " primary" : ""), c[0]); b.type = "button";
      b.onclick = function () { wrap.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); c[1](); };
      wrap.appendChild(b);
    });
    log.appendChild(wrap); scrollDown();
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Counts for one problem set ("all" = every set): questions done, right on the first try, and the ones missed on the first try.
  function tally(id) {
    var qs = bank.questions.filter(function (q) { return id === "all" || q.ps === id; }), t = { total: qs.length, done: 0, right: 0, review: [] };
    qs.forEach(function (q) { var s = state[q.id]; if (!s) return; if (s.closed) t.done++; if (s.closed === "ok") t.right++; if (s.wrong.length && s.refs && s.refs.length) t.review.push(q); });
    return t;
  }
  // The top strip: progress in the problem set being practiced (at the menu: over all sets, once something is done).
  function updateScore() {
    if (!bank) { scoreEl.textContent = ""; return; }
    var t = tally(atMenu ? "all" : setId);
    scoreEl.textContent = (atMenu && !t.done) ? "" : t.done + " of " + t.total + " done" + (t.done ? ", " + t.right + " correct on the first try" : "");
  }
  function track(a, qid, where, text) { a.addEventListener("click", function () { T.ev("link", { qid: qid, info: { where: where, text: text } }); }); }
  function review(refs, title, qid, where) {
    var box = el("div", "practice-review");
    if (!refs || !refs.length) return box;
    box.appendChild(el("strong", "", title));
    var ul = el("ul"), seen = {};
    refs.forEach(function (r) {
      var k = r.label + r.text; if (seen[k]) return; seen[k] = 1;
      var li = el("li"); li.appendChild(document.createTextNode(r.label + ": "));
      if (r.url && /^https:\/\//.test(r.url)) { var a = el("a", "", r.text); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; track(a, qid, where, r.text); li.appendChild(a); }
      else li.appendChild(document.createTextNode(r.text));
      ul.appendChild(li);
    });
    box.appendChild(ul); return box;
  }
  function api(path, body) {
    var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
    return fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.error || "error"); e.code = data.error; e.status = res.status; throw e; }
        return data;
      });
    });
  }
  function errText(e) { return "Something went wrong (" + (e.name === "AbortError" ? "the bot did not answer" : (e.code || (e.status ? "http " + e.status : "no connection"))) + "). Try again in a minute."; }

  function st(q) { return state[q.id] || (state[q.id] = { wrong: [], closed: null, refs: [] }); }
  function setOf(id) { for (var i = 0; i < bank.sets.length; i++) if (bank.sets[i].id === id) return bank.sets[i]; return null; }
  function inSet() { return bank.questions.filter(function (q) { return setId === "all" || q.ps === setId; }); }
  function perSet(ps) { return bank.questions.filter(function (q) { return q.ps === ps; }).length; }

  // The button at the bottom: next question (random order) or back to the list (picking).
  function setBar(on, primary) {
    bar.textContent = "";
    if (on) {
      var b = el("button", "practice-btn practice-next" + (primary ? " primary" : ""), pick ? "Question list" : "Next question"); b.type = "button";
      b.onclick = function () { if (busy) return; log.querySelectorAll(".practice-opt").forEach(function (x) { x.disabled = true; }); setBar(false); if (pick) showList(); else next(); };
      bar.appendChild(b);
      if (primary) b.focus({ preventScroll: true });
    }
    bar.hidden = !on;
  }

  // What the page shows first: one button. The disclaimer comes after it, and the questions are only fetched after that.
  function welcome() {
    setBar(false); log.textContent = "";
    var wrap = el("div", "practice-choices practice-welcome");
    var b = el("button", "practice-btn primary", "Start practicing"); b.type = "button";
    b.onclick = function () { T.ev("start"); log.textContent = ""; gate(); };
    var v = el("button", "practice-btn primary", "Watch graph videos"); v.type = "button";
    v.onclick = function () { T.ev("videos"); log.textContent = ""; say(VIDEO_INTRO); videoMenu(); };
    var w = el("button", "practice-btn primary", "Practice Problem Set 11"); w.type = "button";
    w.onclick = function () { T.ev("ps11"); log.textContent = ""; ps11Start(); };
    wrap.append(b, v, w); log.appendChild(wrap);
  }
  // The graph videos: one button per video, then the video in the chat with a way back to the list or on to the questions.
  function startFromVideos() { pauseVideos(); T.ev("start"); log.textContent = ""; gate(); }
  // How far each video was watched, for the usage data: the furthest point reached, sent when the student moves on or leaves the page.
  var watching = [];
  function pauseVideos() { watching.forEach(function (w) { try { w.v.pause(); } catch (e) {} w.report(); }); }
  window.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") watching.forEach(function (w) { w.report(); }); }, true);
  function videoMenu() {
    var list = VIDEOS.map(function (x) { return [x[1], function () { playVideo(x); }]; });
    list.push(["Start practicing", startFromVideos, true]);
    choices(list);
  }
  // A video with its usage data: how far it was watched, and whether it was watched to the end. qid: the question it was opened from, if any.
  function player(x, qid) {
    var v = el("video"); v.controls = true; v.preload = "metadata"; v.playsInline = true; v.setAttribute("playsinline", "");
    v.poster = VID + x[0] + ".jpg"; v.src = VID + x[0] + ".mp4";
    var far = 0, sentAt = 0, q = qid ? { qid: qid } : {};
    var w = { v: v, report: function () {
      if (!v.duration || far <= sentAt + 1) return;
      sentAt = far; T.ev("video_progress", Object.assign({ ms: Math.round(far * 1000), info: { name: x[0], pct: Math.min(100, Math.round(100 * far / v.duration)) } }, q));
    } };
    v.addEventListener("timeupdate", function () { if (v.currentTime > far) far = v.currentTime; });
    v.addEventListener("ended", function () { far = v.duration || far; T.ev("video_end", Object.assign({ info: { name: x[0] } }, q)); w.report(); });
    watching.push(w);
    return w;
  }
  function playNow(v) { try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
  function playVideo(x) {
    pauseVideos();
    me(x[1]); T.ev("video", { info: { name: x[0] } });
    var b = bubble("practice-q practice-videobox");
    var w = player(x);
    b.appendChild(w.v);
    choices([["Another video", function () { pauseVideos(); videoMenu(); }], ["Start practicing", startFromVideos, true]]);
    showTop(b);
    playNow(w.v);
  }
  // After a wrong answer to a question that a video explains: a link that opens the video right there, under the link.
  function videoFor(qid) {
    var m = QVIDEO[qid]; if (!m) return null;
    for (var i = 0; i < VIDEOS.length; i++) if (VIDEOS[i][0] === m[0]) return { x: VIDEOS[i], n: i + 1, steps: m[1] };
    return null;
  }
  function videoLink(qid, where, tag) { return videoRow(videoFor(qid), qid, where, tag); }
  // The same link for a video named directly (Problem Set 11 practice).
  function videoNamed(name) {
    for (var i = 0; i < VIDEOS.length; i++) if (VIDEOS[i][0] === name) return { x: VIDEOS[i], n: i + 1, steps: "" };
    return null;
  }
  function videoRow(f, qid, where, tag) {
    if (!f) return null;
    var row = el(tag, "practice-qvideo"), btn = el("button", "practice-linkbtn", f.x[1].replace(/^\d+\.\s*/, ""));
    btn.type = "button";
    row.appendChild(document.createTextNode("Video: ")); row.appendChild(btn);
    row.appendChild(document.createTextNode(" (video " + f.n + (f.steps ? ", " + f.steps : "") + ")"));
    var w = null;
    btn.onclick = function () {
      if (w) { if (w.v.paused) { pauseVideos(); playNow(w.v); } else w.v.pause(); return; }
      pauseVideos();
      T.ev("video", { qid: qid, info: { name: f.x[0], from: where } });
      var bb = row.closest(".practice-bubble"); if (bb) bb.classList.add("practice-wide");   // a narrow feedback bubble widens so that the video is readable
      w = player(f.x, qid); row.appendChild(w.v); playNow(w.v);
    };
    return row;
  }
  function load(back) {
    say("Loading the questions...");
    var t = Date.now();
    api("/api/bank").then(function (b) {
      bank = b;
      var d = back ? kept() : null;
      if (d) restore(d); else { state = {}; assignVersions(); }
      T.started(); T.ev(d ? "resume" : "loaded", { ms: Date.now() - t, info: d ? { done: tally("all").done } : undefined });
      begin(!!d && hasProgress());
    }).catch(function (e) {
      T.ev("error", { info: { where: "loading the questions", code: e && (e.code || e.name) || "" } });
      log.textContent = "";
      say("Cannot reach the practice bot. Try again in a minute.");
      choices([["Try again", function () { log.textContent = ""; load(back); }, true]]);
    });
  }

  // "Before you start": nothing else is shown until the student has ticked the box and pressed Continue.
  function gate() {
    setBar(false);
    var b = bubble(), shown = Date.now();
    b.appendChild(el("span", "practice-strong", "Before you start"));
    b.appendChild(document.createTextNode(GATE + (NOTICE ? " " + NOTICE : "")));
    var label = el("label", "practice-check"), box = el("input"); box.type = "checkbox";
    label.append(box, document.createTextNode(" I understand and acknowledge this."));
    var go = el("button", "practice-btn primary", "Continue"); go.type = "button"; go.disabled = true;
    box.onchange = function () { go.disabled = !box.checked; };
    go.onclick = function () { if (!box.checked) return; acked = true; T.ev("ack", { ms: Date.now() - shown }); log.textContent = ""; load(); };
    var row = el("div", "practice-gate"); row.append(label, go); b.appendChild(row);
  }
  function begin(back) {
    status.style.display = ""; resetBtn.hidden = false; save();
    log.textContent = "";
    if (back) { var t = tally("all"); say("Your progress on this page was kept" + (t.done ? ": " + t.done + " of " + t.total + " questions done" : "") + ". Use Reset (top right) to start over with new numbers."); }
    else say(INTRO);
    chooseSet(); log.scrollTop = 0;
  }

  function chooseSet() {
    leave(); setBar(false); current = null; pick = false; atMenu = true; updateScore();
    say("Which problem set do you want to practice?");
    var list = [["All problem sets", function () { start("all"); }, true]];
    bank.sets.forEach(function (s) { list.push([s.name + " (" + s.about + ")", function () { start(s.id); }]); });
    if (bank.ps11 && bank.ps11.length) list.push(["Problem Set 11 (written part of the final: new versions)", function () { T.ev("ps11"); me("Problem Set 11"); ps11Start(true); }]);
    choices(list);
  }
  function reset() {
    if (!bank) return;
    leave(); T.ev("reset", { info: { done: tally("all").done } });
    gen++; busy = false; state = {}; queue = []; current = null; pick = false; assignVersions(); save();
    log.textContent = ""; say(INTRO); chooseSet(); log.scrollTop = 0;
  }
  function askReset(on) { confirmEl.style.display = on ? "flex" : "none"; scoreEl.hidden = on; resetBtn.hidden = on; }
  resetBtn.onclick = function () { if (hasProgress()) { T.ev("reset_ask"); askReset(true); } else reset(); };
  confirmYes.onclick = function () { askReset(false); reset(); };
  confirmNo.onclick = function () { T.ev("reset_cancel"); askReset(false); };

  function start(id) {
    setId = id; atMenu = false; updateScore();
    me(id === "all" ? "All problem sets" : setOf(id).name);
    say("Do you want the questions in random order, or do you want to pick a question yourself?");
    choices([
      ["Random order", function () { me("Random order"); T.ev("set", { grp: setId, mode: "random" }); startRandom(); }, true],
      ["Pick a question", function () { me("Pick a question"); T.ev("set", { grp: setId, mode: "pick" }); pick = true; showList(); }]
    ]);
  }
  function startRandom() {
    pick = false;
    queue = shuffle(inSet().filter(function (q) { return !st(q).closed; }));
    if (!queue.length) { finish(); return; }
    next();
  }
  function next() {
    while (queue.length && st(queue[0]).closed) queue.shift();
    if (!queue.length) { finish(); return; }
    current = queue.shift(); ask(current);
  }

  // End of a round, or a problem set with nothing left to do.
  function finish() {
    leave();
    var t = tally(setId), left = t.total - t.done, m = bubble();
    T.ev("finish", { grp: setId, mode: pick ? "pick" : "random", info: { done: t.done, right: t.right, left: left, to_review: t.review.length } });
    m.textContent = (left ? "That was the last question of this round. " + left + (left > 1 ? " questions are" : " question is") + " still open: choose " + (setId === "all" ? "All problem sets" : "this problem set") + " again to get " + (left > 1 ? "them. " : "it. ") : "You have done every question here. ")
      + "You got " + t.right + " right on the first try out of " + t.done + ". Questions you have done stay closed until you use Reset (top right).";
    if (t.review.length) {
      // Only repeats the slide locations the bot already gave for the questions missed on the first try.
      var rb = bubble("practice-q"), box = el("div", "practice-review"), ul = el("ul");
      rb.appendChild(el("span", "practice-strong", "To review before the final"));
      t.review.forEach(function (q) {
        var li = el("li"), seen = {}, n = 0, lastLabel = null;
        li.appendChild(document.createTextNode((setId === "all" ? setOf(q.ps).name + ", question " : "Question ") + q.n + ". "));
        st(q).refs.forEach(function (r) {
          var k = r.label + r.text; if (seen[k]) return; seen[k] = 1;
          li.appendChild(document.createTextNode((n++ ? "; " : "") + (r.label !== lastLabel ? r.label + ": " : ""))); lastLabel = r.label;
          if (r.url && /^https:\/\//.test(r.url)) { var a = el("a", "", r.text); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; track(a, q.id, "end of set", r.text); li.appendChild(a); }
          else li.appendChild(document.createTextNode(r.text));
        });
        var vl = videoLink(q.id, "end of set", "div");
        if (vl) li.appendChild(vl);
        ul.appendChild(li);
      });
      box.appendChild(ul); rb.appendChild(box);
    }
    chooseSet(); settle(m);
  }

  function excerpt(t) { t = String(t).replace(/\s+/g, " ").trim(); return t.length > 120 ? t.slice(0, 117).replace(/\s+\S*$/, "") + "…" : t; }
  function statusOf(q) {
    var s = st(q);
    if (s.closed === "ok") return ["ok", "Correct"];
    if (s.closed === "ok2") return ["later", "Correct on the second try"];
    if (s.closed === "miss") return ["miss", "Not correct, closed"];
    if (s.wrong.length) return ["open", "One try left"];
    return null;
  }
  // The list of questions to pick from. Questions already done are closed until Reset.
  function showList() {
    leave(); setBar(false); current = null;
    if (!inSet().some(function (q) { return !st(q).closed; })) { finish(); return; }
    T.ev("list", { grp: setId });
    var b = bubble("practice-listbox");
    b.appendChild(el("span", "practice-strong", "Pick a question"));
    var box = el("div", "practice-list"), lastPs = null;
    var lock = function () { b.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); };
    inSet().forEach(function (q) {
      if (setId === "all" && q.ps !== lastPs) { box.appendChild(el("div", "practice-list-ch", setOf(q.ps).name + " (" + setOf(q.ps).about + ")")); lastPs = q.ps; }
      var s = statusOf(q);
      var row = el("button", "practice-list-row" + (s ? " " + s[0] : "")); row.type = "button"; row.title = cur(q).stem;
      row.appendChild(el("span", "practice-list-n", String(q.n)));
      row.appendChild(el("span", "practice-list-t", excerpt(cur(q).stem)));
      if (s) row.appendChild(el("span", "practice-list-s", s[1]));
      if (st(q).closed) row.disabled = true;
      row.onclick = function () { lock(); me("Question " + q.n + (setId === "all" ? " of " + setOf(q.ps).name : "")); current = q; ask(q); };
      box.appendChild(row);
    });
    b.appendChild(box);
    var foot = el("div", "practice-list-foot");
    var rnd = el("button", "practice-btn", "Random order instead"); rnd.type = "button";
    rnd.onclick = function () { lock(); me("Random order"); T.ev("set", { grp: setId, mode: "random" }); startRandom(); };
    var chg = el("button", "practice-btn", "Change problem set"); chg.type = "button";
    chg.onclick = function () { lock(); me("Change problem set"); chooseSet(); };
    foot.append(rnd, chg); b.appendChild(foot);
    showTop(b);
  }

  // The four answer choices as buttons. The order changes every time a question is asked; "All of the above" stays last.
  function orderFor(q) {
    var all = cur(q).options, free = all.filter(function (o) { return !o.last; }), last = all.filter(function (o) { return o.last; });
    return shuffle(free.slice()).concat(last);
  }
  function optionsBlock(q, order) {
    var box = el("div", "practice-options"), s = st(q);
    order.forEach(function (o) {
      var b = el("button", "practice-opt", o.t); b.type = "button";
      if (s.wrong.indexOf(o.k) >= 0) { b.disabled = true; b.classList.add("wrong"); }
      b.onclick = function () { choose(q, o, box, b, order); };
      box.appendChild(b);
    });
    return box;
  }
  function tableEl(t) {
    var wrap = el("div", "practice-tablewrap"), tb = el("table", "practice-table"), hr = el("tr");
    t.head.forEach(function (h) { hr.appendChild(el("th", "", h)); }); tb.appendChild(hr);
    t.rows.forEach(function (r) { var tr = el("tr"); r.forEach(function (c) { tr.appendChild(el("td", "", c)); }); tb.appendChild(tr); });
    wrap.appendChild(tb); return wrap;
  }

  function ask(q) {
    leave();
    var s = st(q), order = orderFor(q), c = cur(q);
    seen = { q: q, t: Date.now(), done: false, mode: pick ? "pick" : "random" };
    var b = bubble("practice-q");
    b.appendChild(el("span", "practice-tag", setOf(q.ps).name + ", question " + q.n + " of " + perSet(q.ps) + " | Chapter " + q.ch));
    b.appendChild(el("div", "practice-stem", c.stem));
    if (c.table) b.appendChild(tableEl(c.table));
    if (c.img) { var im = el("img"); im.src = IMG + c.img; im.alt = "Graph for this question"; im.onload = function () { showTop(b); }; b.appendChild(im); }
    if (s.wrong.length) b.appendChild(el("div", "practice-note", "You already used one try on this question. You have one try left."));
    b.appendChild(optionsBlock(q, order));
    setBar(true, false);
    showTop(b);
  }

  function choose(q, o, box, btn, order) {
    var s = st(q);
    if (busy || s.closed || current !== q) return;
    box.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
    btn.classList.add("picked");
    me(o.t); busy = true;
    var w = wait(), g = gen, first = s.wrong.length === 0;
    // With the answer travel: which try it is, where the choice was on screen, the time taken, and the events that were waiting.
    var sent = T.take(), stamp = T.stamp(), mine = seen && seen.q === q ? seen : null;
    var a = { n: stamp.n, ct: stamp.ct, try: s.wrong.length + 1, pos: order.indexOf(o) + 1, ms: mine ? Date.now() - mine.t : null, mode: pick ? "pick" : "random" };
    api("/api/check", { id: q.id, v: ver[q.id] || 0, pick: o.k, a: a, log: T.meta(), ev: sent }).then(function (r) {
      if (mine) { mine.t = Date.now(); mine.done = !!r.correct || !first; }
      if (g !== gen) return;
      w.parentNode.remove();
      s.refs = r.review || [];
      if (r.correct) {
        s.closed = first ? "ok" : "ok2"; btn.classList.add("right"); updateScore(); save();
        var ok = bubble("practice-ok");
        ok.appendChild(el("span", "practice-strong", "Your answer is correct."));
        ok.appendChild(review(r.review, "Covered in:", q.id, "after a correct answer"));
        setBar(true, true); settle(ok); return;
      }
      s.wrong.push(o.k); btn.classList.add("wrong"); if (!first) s.closed = "miss"; updateScore(); save();
      var bad = bubble("practice-bad");
      bad.appendChild(el("span", "practice-strong", "Your answer is not correct."));
      if (first) {
        bad.appendChild(review(r.review, "Where to look:", q.id, "after a first miss"));
        var vl = videoLink(q.id, "after a first miss", "li"), ul = bad.querySelector(".practice-review ul");
        if (vl) { if (ul) ul.appendChild(vl); else { vl = videoLink(q.id, "after a first miss", "div"); vl.className += " practice-review"; bad.appendChild(vl); } }
        // Second try: the same choices, with the wrong one crossed out.
        var again = bubble("practice-q");
        again.appendChild(el("span", "practice-strong", "Have a look at the slides" + (vl ? " or the video" : "") + ", then try again. You have one more try."));
        again.appendChild(optionsBlock(q, order));
        setBar(true, false); settle(bad);
      } else {
        // A question that a video explains: the slides and the video again, as after the first miss.
        var vl2 = videoLink(q.id, "after a second miss", "li");
        if (vl2) {
          bad.appendChild(review(r.review, "Where to look:", q.id, "after a second miss"));
          var ul2 = bad.querySelector(".practice-review ul");
          if (ul2) ul2.appendChild(vl2); else { vl2 = videoLink(q.id, "after a second miss", "div"); vl2.className += " practice-review"; bad.appendChild(vl2); }
        }
        say("That was your second try, so this question is now closed. Here is a prompt you can use with your own AI chatbot (ChatGPT / Claude / Gemini / etc.).");
        showPrompt(q, r.review);
        setBar(true, true); settle(bad);
      }
    }).catch(function (e) {
      T.giveBack(sent); T.ev("error", { qid: q.id, info: { where: "checking an answer", code: e && (e.name === "AbortError" ? "timeout" : e.code || (e.status ? "http " + e.status : "no connection")) } });
      if (g !== gen) return;
      w.parentNode.remove(); say(errText(e));
      btn.classList.remove("picked");
      box.querySelectorAll("button").forEach(function (x) { x.disabled = x.classList.contains("wrong"); });
    }).then(function () { if (g === gen) busy = false; });
  }

  // ---- The prompt for the student's own AI chatbot, after two wrong answers.
  function topicsOf(refs) {
    var seen = {}, out = [];
    (refs || []).forEach(function (r) { if (r.label && !seen[r.label]) { seen[r.label] = 1; out.push(r.label); } });
    return out;
  }
  function tutorPrompt(q, refs) {
    var s = st(q), byKey = {}, c = cur(q);
    c.options.forEach(function (o) { byKey[o.k] = o.t; });
    var t = "I am an undergraduate student taking ECON 102, Introductory Microeconomic Analysis and Policy, at Penn State. The course is based on the textbook " + TEXTBOOK + ", and my instructor's lectures follow it. "
      + "I could not answer the multiple choice question below" + (bank.chapters[q.ch] ? ", which is from Chapter " + q.ch + " of the textbook (“" + bank.chapters[q.ch] + "”)" : "") + ", and I want you to teach me the material so that I can answer it myself.\n\n"
      + "THE QUESTION\n" + c.stem + "\n";
    if (c.table) t += "\n" + c.table.head.join(" | ") + "\n" + c.table.rows.map(function (r) { return r.join(" | "); }).join("\n") + "\n";
    if (c.img) t += "\n(The question comes with a graph. I am attaching a screenshot of it.)\n";
    t += "\nANSWER CHOICES\n- " + c.options.map(function (o) { return o.t; }).join("\n- ") + "\n\n"
      + "THE TWO ANSWERS I PICKED, WHICH WERE NOT CORRECT\n- " + s.wrong.map(function (k) { return byKey[k]; }).join("\n- ") + "\n\n";
    var topics = topicsOf(refs);
    if (topics.length) t += "TOPIC (as named in my lecture notes)\n- " + topics.join("\n- ") + "\n\n";
    t += "HOW I WANT YOU TO HELP\n"
      + "1. Use the models, terms and notation of that textbook, not another one. If you are not sure how the textbook treats something, say so instead of guessing.\n"
      + "2. Start with one or two questions to see what I already understand, then explain the key ideas behind this question in plain language, with a short example.\n"
      + "3. Explain why each of the two answers I picked is not correct.\n"
      + "4. Do not give me the final answer straight away. Let me try first, and correct me kindly if I make a mistake.\n"
      + "5. If I am still stuck after a couple of tries, show me the full solution and explain each step.\n"
      + "6. Tell me which part of the textbook chapter to reread. Do not invent page numbers or quotes.\n"
      + "7. Finish with two similar practice questions for me to try.";
    return t;
  }
  function copyText(text, btn) {
    var done = function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy the prompt"; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var t = el("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
    try { document.execCommand("copy"); } catch (e) {} t.remove();
  }
  function showPrompt(q, refs) {
    var text = tutorPrompt(q, refs);
    var b = bubble("practice-q");
    b.appendChild(el("span", "practice-strong", "A prompt for your own AI chatbot"));
    b.appendChild(el("p", "practice-warn", "Copy this prompt into your own AI chatbot (ChatGPT / Claude / Gemini / etc.) to get a step-by-step explanation. Please keep in mind: that chatbot is not customized to this course. It only knows the textbook named in the prompt, not my lectures or my notation, and it can make mistakes. Check what it tells you against the lecture slides."));
    if (cur(q).img) b.appendChild(el("p", "practice-note", "This question has a graph. Take a screenshot of the graph above and add it to your chat together with the prompt."));
    var pre = el("textarea", "practice-prompt"); pre.readOnly = true; pre.value = text; pre.rows = 9;
    var cp = el("button", "practice-btn primary", "Copy the prompt"); cp.type = "button";
    cp.onclick = function () { T.ev("copy", { qid: q.id, info: { how: "button" } }); copyText(text, cp); };
    pre.addEventListener("copy", function () { T.ev("copy", { qid: q.id, info: { how: "by hand" } }); });
    b.append(pre, cp);
    scrollDown();
  }

  // ---- Problem Set 11 practice. New versions of the two questions of Problem Set 11, with other curves and numbers.
  // The student types the numbers (and picks the directions); the bot says correct or not correct for each one, nothing more.
  // For what it cannot check (drawings, the written conclusion) and after a miss, it gives the slides and the graph videos.
  var ps11List = null, ps11Acked = false, pw = null;
  function ps11Start(fromMenu) {
    leave(); setBar(false); current = null; T.started();
    if (ps11Acked) { ps11Choose(); return; }
    var b = bubble();
    b.appendChild(el("span", "practice-strong", "Before you start Problem Set 11"));
    PS11_BEFORE.forEach(function (t, i) { b.appendChild(el("p", "practice-wpara" + (i ? "" : " first"), t)); });
    var go = el("button", "practice-btn primary", "Continue"); go.type = "button";
    go.onclick = function () { go.disabled = true; ps11Acked = true; T.ev("ack", { info: { what: "ps11" } }); ps11Choose(); };
    var row = el("div", "practice-gate"); row.appendChild(go); b.appendChild(row);
    if (fromMenu) settle(b); else log.scrollTop = 0;
  }
  function ps11Name(P) { return "Question " + P.n + ": " + P.title; }
  function ps11Choose() {
    var go = function () {
      say("Which question of Problem Set 11?");
      choices(ps11List.map(function (P, i) { return [ps11Name(P), function () { me(ps11Name(P)); ps11New(P); }, i === 0]; }));
    };
    if (ps11List) { go(); return; }
    var w = wait(); w.textContent = "Loading...";
    api("/api/bank").then(function (b) { w.parentNode.remove(); ps11List = b.ps11 || []; if (!ps11List.length) { say("The Problem Set 11 practice is not open right now."); return; } go(); })
      .catch(function (e) {
        T.ev("error", { info: { where: "loading Problem Set 11", code: e && (e.code || e.name) || "" } });
        w.parentNode.remove(); say(errText(e)); choices([["Try again", function () { ps11Choose(); }, true]]);
      });
  }
  // A version the student has not seen yet in this browser, at random.
  function ps11Pick(P) {
    var k = "econ102-ps11-seen-" + P.id, seenV = [];
    try { seenV = JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { seenV = []; }
    if (!Array.isArray(seenV)) seenV = [];
    var free = []; for (var i = 0; i < P.count; i++) if (seenV.indexOf(i) < 0) free.push(i);
    if (!free.length) { seenV = []; for (i = 0; i < P.count; i++) free.push(i); }
    var v = free[Math.floor(Math.random() * free.length)];
    seenV.push(v); try { localStorage.setItem(k, JSON.stringify(seenV)); } catch (e) {}
    return v;
  }
  function ps11New(P) {
    leave(); setBar(false);
    var v = ps11Pick(P), g = gen, w = wait(); w.textContent = "Loading a new version...";
    api("/api/ps11?p=" + encodeURIComponent(P.id) + "&v=" + v).then(function (d) {
      if (g !== gen) return;
      w.parentNode.remove();
      // The graph is drawn once and moves down with the student: it always sits right above the item being answered.
      pw = { P: P, d: d, i: 0, done: 0, right: 0, gEl: d.graph ? graphSvg(d.graph) : null };
      T.ev("wnew", { grp: "PS11", mode: "written", qid: "ps11-" + P.id, v: v });
      var b = bubble("practice-q");
      b.appendChild(el("span", "practice-tag", "Problem Set 11, question " + d.n + " | version " + (v + 1) + " of " + d.count));
      b.appendChild(el("span", "practice-strong", "Question " + d.n + ". " + d.title));
      b.appendChild(el("div", "practice-stem", d.intro));
      ps11Part(true);
      showTop(b);
    }).catch(function (e) {
      T.ev("error", { info: { where: "loading a Problem Set 11 version", code: e && (e.code || (e.status ? "http " + e.status : e.name || "no connection")) } });
      if (g !== gen) return;
      w.parentNode.remove(); say(errText(e));
      choices([["Try again", function () { ps11New(P); }, true], ["Back to the start", function () { pw = null; welcome(); }]]);
    });
  }
  // Where to look: the slides, then the graph videos for this part.
  function ps11Pointers(part, title, qid, where) {
    var box = review(part.review, title, qid, where), ul = box.querySelector("ul");
    if (!ul) { ul = el("ul"); box.appendChild(ul); }
    (part.videos || []).forEach(function (name) { var r = videoRow(videoNamed(name), qid, where, "li"); if (r) ul.appendChild(r); });
    return box;
  }
  function ps11Part(first) {
    var W = pw; if (!W) return;
    var part = W.d.parts[W.i];
    if (!part) { ps11End(); return; }
    var pre = null;
    if (part.before) { pre = bubble(); pre.textContent = part.before; }
    var b = bubble("practice-q practice-wpart");
    b.appendChild(el("span", "practice-tag", "Question " + W.d.n + ", " + (part.label.indexOf("and") > 0 ? "items " : "item ") + part.label));
    if (W.gEl) b.appendChild(W.gEl);
    b.appendChild(el("div", "practice-wtext", part.text));
    var qid = "ps11-" + W.P.id + "-" + part.id, nextLabel = W.i + 1 < W.d.parts.length ? "Next item" : "Finish this version";
    var goNext = function () { if (W !== pw) return; W.i++; ps11Part(); };
    if (part.grade === "none") {
      T.ev("wpart", { grp: "PS11", mode: "written", qid: qid, v: W.d.v });
      b.appendChild(el("div", "practice-note", "I cannot check this item: it is a drawing on the graph."));
      b.appendChild(ps11Pointers(part, "Where to look:", qid, "ps11, item not checked"));
      choices([[nextLabel, goNext, true]]);
      if (!first) showTop(pre || b);
      return;
    }
    var form = el("div", "practice-wform"), inputs = {}, pills = {};
    part.fields.forEach(function (f) {
      var row = el("label", "practice-wrow"), lab = el("span", "practice-wlab", f.label), inp;
      if (f.kind === "choice") {
        inp = el("select");
        [["", "Choose"]].concat(f.options).forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; inp.appendChild(op); });
      } else {
        inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.spellcheck = false; inp.placeholder = "number";
        if (!/negative/.test(f.label)) inp.inputMode = "decimal";   // a phone's number pad has no minus sign
      }
      var pill = el("span", "practice-pill");
      row.append(lab, inp, pill); form.appendChild(row);
      inputs[f.id] = inp; pills[f.id] = pill;
    });
    var btns = el("div", "practice-wbtns");
    var check = el("button", "practice-btn primary", "Check"); check.type = "button";
    var nxt = el("button", "practice-btn", nextLabel); nxt.type = "button";
    btns.append(check, nxt); form.appendChild(btns);
    b.appendChild(form);
    var tries = 0, solved = false, shownAt = Date.now(), pointed = false;
    var doCheck = function () {
      if (busy || solved || W !== pw) return;
      var values = {}, any = false;
      part.fields.forEach(function (f) { values[f.id] = inputs[f.id].value.trim(); if (values[f.id]) any = true; });
      if (!any) { inputs[part.fields[0].id].focus(); return; }
      busy = true; check.disabled = true;
      var g = gen, sent = T.take(), stamp = T.stamp();
      var a = { n: stamp.n, ct: stamp.ct, try: tries + 1, ms: Date.now() - shownAt };
      api("/api/ps11check", { p: W.P.id, v: W.d.v, part: part.id, values: values, a: a, log: T.meta(), ev: sent }).then(function (r) {
        if (g !== gen || W !== pw) return;
        tries++; shownAt = Date.now();
        part.fields.forEach(function (f) {
          var stt = r.fields[f.id];
          pills[f.id].className = "practice-pill " + (stt === "correct" ? "correct" : stt === "incorrect" ? "incorrect" : "missing");
          pills[f.id].textContent = stt === "correct" ? "Correct" : stt === "incorrect" ? "Not correct" : stt === "unreadable" ? "Not a number" : "Missing";
        });
        if (tries === 1) { W.done++; if (r.ok) W.right++; }
        var out = bubble(r.ok ? "practice-ok" : "practice-bad");
        if (r.ok) {
          solved = true;
          part.fields.forEach(function (f) { inputs[f.id].disabled = true; });
          out.appendChild(el("span", "practice-strong", part.fields.length > 1 ? "All correct." : "Correct."));
          if (part.grade === "mixed") {
            if (part.note) out.appendChild(el("div", "practice-note", part.note));
            out.appendChild(ps11Pointers(part, "For the rest, look at:", qid, "ps11, item partly checked"));
          }
          nxt.classList.add("primary"); nxt.focus({ preventScroll: true });
        } else {
          var wrong = part.fields.filter(function (f) { return r.fields[f.id] !== "correct"; });
          out.appendChild(el("span", "practice-strong", part.fields.length > 1 ? "Not correct yet: " + wrong.length + " of " + part.fields.length + " answers to redo." : "Not correct."));
          if (!pointed) { pointed = true; out.appendChild(ps11Pointers(part, "Where to look:", qid, "ps11, after a miss")); }
          else out.appendChild(el("div", "practice-note", "Change the answers marked Not correct above and check again."));
          check.disabled = false;
        }
        settle(b);   // the verdict comes into view, but the item and its graph never leave the top of the window
      }).catch(function (e) {
        T.giveBack(sent); T.ev("error", { qid: qid, info: { where: "checking Problem Set 11", code: e && (e.name === "AbortError" ? "timeout" : e.code || (e.status ? "http " + e.status : "no connection")) } });
        if (g !== gen) return;
        say(errText(e)); check.disabled = false;
      }).then(function () { if (g === gen) busy = false; });
    };
    check.onclick = doCheck;
    form.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); doCheck(); } });
    nxt.onclick = function () {
      if (busy || W !== pw) return;
      if (!tries) T.ev("skip", { grp: "PS11", mode: "written", qid: qid, v: W.d.v, try: 1, ms: Date.now() - shownAt });
      check.disabled = true; nxt.disabled = true; part.fields.forEach(function (f) { inputs[f.id].disabled = true; });
      goNext();
    };
    if (!first) showTop(pre || b);
    inputs[part.fields[0].id].focus({ preventScroll: true });
  }
  function ps11End() {
    var W = pw; if (!W) return;
    T.ev("finish", { grp: "PS11", mode: "written", qid: "ps11-" + W.P.id, v: W.d.v, info: { done: W.done, right: W.right } });
    say("That was the last item of this version." + (W.done ? " Items with every answer right on the first check: " + W.right + " of " + W.done + "." : ""));
    var other = ps11List.filter(function (P) { return P.id !== W.P.id; })[0];
    var list = [["New version of this question", function () { me("New version of this question"); ps11New(W.P); }, true]];
    if (other) list.push([ps11Name(other), function () { me(ps11Name(other)); ps11New(other); }]);
    list.push(["Multiple choice questions", function () { me("Multiple choice questions"); pw = null; if (bank && acked) { log.textContent = ""; begin(false); } else gate(); }]);
    choices(list);
  }
  // The graph of a Problem Set 11 version, drawn from its curves, on a grid like the one of Problem Set 11. No axis titles: labeling them is item 1.
  function graphSvg(g) {
    var W = 620, H = 440, L = 40, B = 28, T0 = 14, R = 40, pw2 = W - L - R, ph = H - T0 - B;
    var X = function (x) { return L + x / g.xmax * pw2; }, Y = function (y) { return T0 + ph - y / g.ymax * ph; };
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "practice-graph");
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Graph with the curves " + g.curves.map(function (c) { return c.label; }).join(", "));
    function add(tag, at, txt) { var e = document.createElementNS(ns, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; }
    var x, y;
    for (x = 0; x <= g.xmax; x += g.minorX) add("line", { x1: X(x), y1: Y(0), x2: X(x), y2: Y(g.ymax), stroke: x % g.xstep ? "#E6E8ED" : "#B9BFCA", "stroke-width": x % g.xstep ? 0.6 : 1 });
    for (y = 0; y <= g.ymax; y += g.minorY) add("line", { x1: X(0), y1: Y(y), x2: X(g.xmax), y2: Y(y), stroke: y % g.ystep ? "#E6E8ED" : "#B9BFCA", "stroke-width": y % g.ystep ? 0.6 : 1 });
    add("line", { x1: X(0), y1: Y(0), x2: X(g.xmax), y2: Y(0), stroke: "#1B2233", "stroke-width": 1.6 });
    add("line", { x1: X(0), y1: Y(0), x2: X(0), y2: Y(g.ymax), stroke: "#1B2233", "stroke-width": 1.6 });
    for (x = 0; x <= g.xmax; x += g.xstep) add("text", { x: X(x), y: Y(0) + 18, "text-anchor": "middle", "font-size": 13, fill: "#1B2233" }, x);
    for (y = g.ystep; y <= g.ymax; y += g.ystep) add("text", { x: X(0) - 6, y: Y(y) + 4, "text-anchor": "end", "font-size": 13, fill: "#1B2233" }, y);
    var labels = [];
    g.curves.forEach(function (c) {
      add("polyline", { points: c.pts.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" "), fill: "none", stroke: c.color, "stroke-width": 2.4, "stroke-linejoin": "round" });
      // The name of the curve next to its end, kept inside the picture.
      var e = c.pts[c.pts.length - 1], lx = X(e[0]) + 5, ly = Y(e[1]) - 7, anchor = "start";
      if (lx > W - 34) { lx = X(e[0]) - 3; anchor = "end"; ly = Y(e[1]) - 9; }
      if (e[1] <= 0.01) { lx = X(e[0]) + 5; ly = Y(0) - 7; anchor = "start"; }
      labels.push({ x: lx, y: Math.max(T0 + 12, Math.min(T0 + ph - 4, ly)), a: anchor, c: c });
    });
    // Names that end at the same edge must not overlap: keep them at least 18 pixels apart.
    labels.sort(function (p, q) { return p.y - q.y; });
    labels.forEach(function (l, i) {
      for (var j = 0; j < i; j++) { var o = labels[j]; if (Math.abs(o.x - l.x) < 50 && l.y - o.y < 18) l.y = o.y + 18; }
    });
    labels.forEach(function (l) { add("text", { x: l.x, y: l.y, "text-anchor": l.a, "font-size": 15, "font-weight": 700, fill: l.c.color }, l.c.label); });
    return svg;
  }

  // "open": the visitor arrived on this bot's section (through its link on the page, or a direct link).
  var opened = false;
  function arrived() { if (!opened && location.hash === "#practice-econ-102") { opened = true; T.ev("open"); } }
  arrived(); window.addEventListener("hashchange", arrived);

  if (kept()) { acked = true; load(true); } else welcome();
})();
