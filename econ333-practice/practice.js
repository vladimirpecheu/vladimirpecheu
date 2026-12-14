(function () {
  var API = "https://econ333-final-prep.vpecheu.workers.dev";
  var IMG = "econ333-practice/";

  var root = document.getElementById("practice");
  if (!root) return;

  var INTRO = "I will ask you questions like the ones on the final. When you miss one, I tell you where to look in the lecture notes. If you are still stuck after trying again, I give you a prompt for your own AI chatbot (ChatGPT / Claude / Gemini / etc.). I never give the answers.";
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
  })("333");
  // The question on screen, for the usage data: since when, and whether it has been answered correctly.
  var seen = null;
  function leave() {
    if (seen && !seen.done) T.ev("skip", { qid: seen.q.id, v: seen.q._v, grp: String(seen.q.ch), mode: seen.mode, try: attempts.length + 1, ms: Date.now() - seen.t });
    seen = null;
  }
  function track(a, qid, where, text) { a.addEventListener("click", function () { T.ev("link", { qid: qid, info: { where: where, text: text } }); }); }

  var acked = false, gen = 0, password = "", bank = null, mode = null, queue = [], current = null, busy = false, attempts = [], missed = [], mainNoted = false, promptShown = false, lastVerdicts = {}, qRefs = [], exRefs = [], exTries = 0;
  // Picking a question: pick = true when the student chooses questions from the list; results = outcome per question; qNum = number of each question inside its chapter.
  var pick = false, pickCh = "all", results = {}, qNum = {}, qTotal = {};
  // Questions with numbers can have several variants (same question, other round numbers): qVar = the variant shown next for each of them.
  var qVar = {};
  function rollVariant(q) { if (!q.variants) return; var n = q.variants.length, v = Math.floor(Math.random() * n); if (n > 1 && v === qVar[q.id]) v = (v + 1 + Math.floor(Math.random() * (n - 1))) % n; qVar[q.id] = v; }
  function stemOf(q) { return q.variants ? q.variants[qVar[q.id] || 0] : q.stem; }
  var score = { done: 0, right: 0, streak: 0 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var status = el("div", "practice-status");
  var scoreEl = el("span", "", "");
  var menuBtn = el("button", "", "Reset"); menuBtn.type = "button"; menuBtn.hidden = true;
  status.append(scoreEl, menuBtn);
  status.style.display = "none";   // the top strip (score, Reset) appears once the student has started
  var log = el("div", "practice-log");
  var bar = el("div", "practice-bar");
  root.append(status, log, bar);

  function scrollDown() { log.scrollTop = log.scrollHeight; }
  // Bring the top of bubble b to the top of the chat window.
  function showTop(b) { var r = b.parentNode; log.scrollTop += r.getBoundingClientRect().top - log.getBoundingClientRect().top - 8; }
  // Show the newest messages, but keep the top of bubble b inside the chat window.
  function settle(b) { scrollDown(); var d = b.parentNode.getBoundingClientRect().top - log.getBoundingClientRect().top - 8; if (d < 0) log.scrollTop += d; }
  function bubble(cls) {
    var row = el("div", "practice-msg"); var b = el("div", "practice-bubble" + (cls ? " " + cls : ""));
    row.appendChild(b); log.appendChild(row); scrollDown(); return b;
  }
  function say(t) { bubble().textContent = t; }
  function me(t) { var row = el("div", "practice-msg me"); var b = el("div", "practice-bubble", t); row.appendChild(b); log.appendChild(row); scrollDown(); }
  function wait(t) { var b = bubble("practice-wait"); b.textContent = t || "Checking..."; return b; }
  function choices(list) {
    var wrap = el("div", "practice-choices");
    list.forEach(function (c) {
      var b = el("button", "practice-btn" + (c[2] ? " primary" : ""), c[0]); b.type = "button";
      if (c[3]) { b.disabled = true; }
      b.onclick = function () { wrap.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); c[1](); };
      wrap.appendChild(b);
    });
    log.appendChild(wrap); scrollDown();
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function updateScore() {
    scoreEl.textContent = score.done ? score.right + " / " + score.done + " correct" + (score.streak >= 2 ? ", streak of " + score.streak : "") : "";
  }
  function review(refs, title, qid, where) {
    var box = el("div", "practice-review");
    if (!refs || !refs.length) return box;
    box.appendChild(el("strong", "", title || "Where to review:"));
    var ul = el("ul"), seen = {};
    refs.forEach(function (r) {
      var k = r.label + r.text; if (seen[k]) return; seen[k] = 1;
      var li = el("li"); li.appendChild(document.createTextNode(r.label + ": "));
      if (r.url && /^https:\/\//.test(r.url)) { var a = el("a", "", r.text); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; if (qid) track(a, qid, where, r.text); li.appendChild(a); }
      else li.appendChild(document.createTextNode(r.text));
      ul.appendChild(li);
    });
    box.appendChild(ul); return box;
  }
  function api(path, body) {
    return fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", "x-class-password": password },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.error || "error"); e.code = data.error; e.status = res.status; throw e; }
        return data;
      });
    });
  }
  function errText(e) {
    if (e.code === "image_too_large") return "That photo is too large. Try a smaller one.";
    if (e.code === "too_many_images") return "Three photos at most, please.";
    if (e.code === "budget_reached") return "Today's practice budget is used up. The practice reopens tomorrow.";
    if (e.code === "rate_limited") return "That was a lot of answers in a short time. Wait a minute and try again.";
    if (e.status === 401) return "The password was not accepted. Reload the page and enter it again.";
    return "Something went wrong (" + (e.code || (e.status ? "http " + e.status : "no connection")) + "). Try sending it again in a minute.";
  }

  function setBar(kind) {
    bar.textContent = "";
    if (kind === "login") {
      var pw = el("input"); pw.type = "password"; pw.placeholder = "Class password (on Canvas)"; pw.autocomplete = "current-password";
      pw.value = store("econ333pw") || "";
      var go = el("button", "practice-btn primary", "Start"); go.type = "button";
      var submit = function () { login(pw.value.trim()); };
      go.onclick = submit; pw.addEventListener("keydown", function (e) { if (e.key === "Enter") submit(); });
      bar.append(pw, go);
    } else if (kind === "answer" || kind === "more" || kind === "hint") {
      var ta = el("textarea"); ta.rows = 1;
      ta.placeholder = kind === "hint" ? "Ask about a part (e.g. \u201chint for part c\u201d), or type a new answer for it" : (kind === "more" ? "Explain more" : attempts.length ? "Try again" : "Type your answer");
      var send = el("button", "practice-btn primary", "Send"); send.type = "button";
      var submitA = function () { if (kind === "hint") sendHint(ta, send); else sendAnswer(ta, send); };
      send.onclick = submitA;
      ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitA(); } });
      ta.addEventListener("input", function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 144) + "px"; });
      bar.append(ta, send);
      if (kind === "answer") bar.appendChild(nextBtn(false));
      if (kind === "more") bar.appendChild(nextBtn(true));
      ta.focus({ preventScroll: true });
    } else if (kind === "done") {
      // Correct answer: the box and Send are greyed out, "Next question" stays in the same place.
      var tad = el("textarea"); tad.rows = 1; tad.disabled = true; tad.placeholder = "Correct. Ready for the next one?";
      var sd = el("button", "practice-btn", "Send"); sd.type = "button"; sd.disabled = true;
      var nd = nextBtn(true);
      bar.append(tad, sd, nd);
      nd.focus({ preventScroll: true });
    }
    bar.hidden = !kind;
  }
  // "Next question" sits in the bar, to the right of Send.
  function nextBtn(primary) {
    var b = el("button", "practice-btn practice-next" + (primary ? " primary" : ""), pick ? "Question list" : "Next question"); b.type = "button";
    b.onclick = function () { if (busy) return; setBar(null); if (pick) showList(); else next(); };
    return b;
  }
  function lockBar(on) { bar.querySelectorAll("textarea, button").forEach(function (x) { x.disabled = on; }); }

  // What the page shows first: one button. The disclaimer comes after it, and the questions are only fetched after that.
  function welcome() {
    setBar(null); log.textContent = "";
    var wrap = el("div", "practice-choices");
    var b = el("button", "practice-btn primary", "Start practicing"); b.type = "button";
    b.onclick = function () { T.ev("start"); log.textContent = ""; gate(); };
    // The written questions straight from the first screen (as the Problem Set 11 practice of ECON 102). Their own "Before you start" comes first;
    // the acknowledgment about the multiple choice questions is asked only if the student goes to the MCQ later.
    var w = el("button", "practice-btn primary", "Practice written questions for the final"); w.type = "button";
    w.onclick = function () { T.ev("start", { info: { what: "written" } }); log.textContent = ""; login(store("econ333pw") || "", writtenFirst); };
    wrap.append(b, w); log.appendChild(wrap);
  }
  function writtenFirst() {
    if (bank && bank.written && bank.written.length) { writtenStart(); return; }
    say("The written questions are not open right now."); menu();
  }
  function login(pw, after) {
    if (busy) return;
    password = pw || ""; busy = true;
    log.textContent = ""; say("Loading the questions...");
    var t = Date.now();
    api("/api/bank").then(function (b) {
      T.started(); T.ev("loaded", { ms: Date.now() - t });
      bank = b; if (password) store("econ333pw", password);
      qNum = {}; qTotal = {};
      (bank.mcq || []).forEach(function (q) { qTotal[q.ch] = (qTotal[q.ch] || 0) + 1; qNum[q.id] = qTotal[q.ch]; rollVariant(q); });
      log.textContent = ""; setBar(null); status.style.display = ""; menuBtn.hidden = false;
      if (after) { after(); return; }
      say(INTRO);
      menu();
    }).catch(function (e) {
      T.ev("error", { info: { where: "loading the questions", code: e && (e.code || (e.status ? "http " + e.status : "no connection")) } });
      log.textContent = "";
      if (e.status === 401) {
        if (password) say("Wrong password.");
        else say("Enter the class password to start.");
        setBar("login");
      } else {
        say("Cannot reach the server. Try again in a minute.");
        choices([["Try again", function () { login(password, after); }, true]]);
      }
    }).then(function () { busy = false; });
  }

  // after: what to do once the box is ticked, when the questions are already loaded (a student who started with the written questions).
  function gate(after) {
    setBar(null);
    var b = bubble(), shown = Date.now();
    b.appendChild(el("span", "practice-strong", "Before you start"));
    b.appendChild(document.createTextNode("Some of the short questions here are adapted from the actual questions you will see on the final exam. They are included to guide your preparation as well as possible." + (NOTICE ? " " + NOTICE : "")));
    var label = el("label", "practice-check"), box = el("input"); box.type = "checkbox";
    label.append(box, document.createTextNode(" I understand and acknowledge this."));
    var go = el("button", "practice-btn primary", "Continue"); go.type = "button"; go.disabled = true;
    box.onchange = function () { go.disabled = !box.checked; };
    go.onclick = function () {
      if (!box.checked) return;
      box.disabled = true; go.disabled = true;
      acked = true; T.ev("ack", { ms: Date.now() - shown });
      if (after && bank) after(); else login(store("econ333pw") || "");
    };
    var row = el("div", "practice-gate"); row.append(label, go); b.appendChild(row);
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
  function topicsOf(refs) {
    var seen = {}, out = [];
    (refs || []).forEach(function (r) { if (r.kind !== "ps" && r.label && !seen[r.label]) { seen[r.label] = 1; out.push(r.label); } });
    return out;
  }
  // The course textbook (the lecture slides carry the Pearson 2022 copyright, i.e. the 12th edition) and its chapter titles.
  var TEXTBOOK = "International Economics: Theory and Policy (12th edition) by Paul Krugman, Maurice Obstfeld and Marc Melitz, published by Pearson";
  var CH_TITLES = {
    1: "Introduction",
    2: "World Trade: An Overview",
    3: "Labor Productivity and Comparative Advantage: The Ricardian Model",
    4: "Specific Factors and Income Distribution",
    7: "External Economies of Scale and the International Location of Production",
    8: "Firms in the Global Economy: Export and Foreign Sourcing Decisions and Multinational Enterprises",
    9: "The Instruments of Trade Policy",
    10: "The Political Economy of Trade Policy"
  };
  function tutorPrompt(task, topics, ch) {
    var t = "I am an undergraduate economics major taking ECON 333, International Economics (an intermediate course), at Penn State. The course is based on the textbook " + TEXTBOOK + ", and my instructor's lectures follow it. "
      + "I could not solve the practice problem below" + (CH_TITLES[ch] ? ", which is from Chapter " + ch + " of the textbook (“" + CH_TITLES[ch] + "”)" : "") + ", and I want you to teach me the material so that I can solve it myself.\n\n"
      + "THE PROBLEM\n" + task + "\n\n";
    if (topics.length) t += "TOPICS THIS COVERS (as named in my lecture notes)\n- " + topics.join("\n- ") + "\n\n";
    t += "HOW I WANT YOU TO HELP\n"
      + "1. Use the models, terms and notation of that textbook, not another one. If you are not sure how the textbook treats something, say so instead of guessing.\n"
      + "2. Start with one or two questions to see what I already understand, then explain the key ideas behind this problem in plain language, with a short example.\n"
      + "3. Walk me through how to approach a problem like this, one step at a time. After each step, ask me to do the next one before you continue.\n"
      + "4. Do not give me the final answer straight away. Let me try first, and correct me kindly if I make a mistake.\n"
      + "5. If I am still stuck after a couple of tries, show me the full solution and explain each step.\n"
      + "6. Tell me which part of the textbook chapter to reread. Do not invent page numbers or quotes.\n"
      + "7. Finish with two similar practice questions for me to try.";
    return t;
  }
  function showPrompt(text, qid) {
    var b = bubble();
    b.appendChild(el("span", "practice-strong", "A prompt for your own AI chatbot"));
    b.appendChild(el("p", "practice-warn", "Copy this prompt into your own AI chatbot (ChatGPT / Claude / Gemini / etc.) to get a step-by-step explanation. Please keep in mind: that chatbot is not customized to this course. It only knows the textbook named in the prompt, not my lectures or my notation, and it can make mistakes. Check what it tells you against the lecture slides."));
    var pre = el("textarea", "practice-prompt"); pre.readOnly = true; pre.value = text; pre.rows = 9;
    var cp = el("button", "practice-btn primary", "Copy the prompt"); cp.type = "button";
    cp.onclick = function () { T.ev("copy", { qid: qid, info: { how: "button" } }); copyText(text, cp); };
    pre.addEventListener("copy", function () { T.ev("copy", { qid: qid, info: { how: "by hand" } }); });
    b.append(pre, cp);
    scrollDown();
  }
  function graphText(g) {
    if (!g) return "";
    return " The graph has quantity on the horizontal axis (0 to " + g.xmax + ") and price on the vertical axis (0 to " + g.ymax + "). "
      + g.lines.map(function (l) { return l.label + " is a straight line from (" + l.pts[0] + ", " + l.pts[1] + ") to (" + l.pts[2] + ", " + l.pts[3] + ")."; }).join(" ");
  }

  function menu() {
    leave(); setBar(null); current = null; pick = false;
    say("What do you want to practice?");
    var hasWritten = !!(bank && bank.written && bank.written.length);
    choices([["MCQ", function () { if (acked) pickChapter("mcq"); else { me("MCQ"); gate(function () { say(INTRO); pickChapter("mcq", true); }); } }, true], ["Written Questions", function () { writtenStart(); }, true, !hasWritten]]);
  }
  // Reset: back to a clean start (empty conversation, score at zero, MCQ / Written Questions menu).
  function reset() {
    if (!bank) return;
    leave(); T.ev("reset", { info: { done: score.done, right: score.right } });
    gen++; busy = false;
    if (!acked) { setBar(null); log.textContent = ""; gate(); return; }
    setBar(null); current = null; queue = []; attempts = []; missed = []; mainNoted = false; qRefs = []; lastVerdicts = {}; exRefs = []; exTries = 0; pick = false; results = {}; wv = null;
    score = { done: 0, right: 0, streak: 0 }; updateScore();
    log.textContent = "";
    say(INTRO);
    menu();
  }
  menuBtn.onclick = function () { reset(); };

  function pickChapter(m, quiet) {
    mode = m;
    if (!quiet) me(m === "mcq" ? "MCQ" : "Written Questions");
    var items = m === "mcq" ? bank.mcq : bank.exercises;
    var chs = items.map(function (x) { return x.ch; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    if (chs.length === 1) { start(String(chs[0]), true); return; }
    say("Which chapter?");
    var list = [["All chapters", function () { start("all"); }, true]];
    chs.forEach(function (c) { list.push(["Ch. " + c + ": " + bank.chapters[c], function () { start(String(c)); }]); });
    if (m === "mcq") (bank.soon || []).forEach(function (c) { list.push(["Ch. " + c.ch + ": " + c.name + "", function () {}, false, true]); });
    choices(list);
  }

  function start(ch, silent) {
    if (!silent) me(ch === "all" ? "All chapters" : "Chapter " + ch);
    if (mode !== "mcq") {
      pick = false;
      queue = bank.exercises.filter(function (x) { return ch === "all" || String(x.ch) === ch; });
      next(); return;
    }
    pickCh = ch;
    say("Do you want the questions in random order, or do you want to pick a question yourself?");
    choices([
      ["Random order", function () { me("Random order"); T.ev("set", { grp: pickCh, mode: "random" }); startRandom(); }, true],
      ["Pick a question", function () { me("Pick a question"); T.ev("set", { grp: pickCh, mode: "pick" }); pick = true; showList(); }]
    ]);
  }
  // The questions of the chosen chapter (or of all chapters), in the order of the bank.
  function inSet() { return bank.mcq.filter(function (x) { return pickCh === "all" || String(x.ch) === pickCh; }); }
  function startRandom() { pick = false; queue = shuffle(inSet()); next(); }
  function excerpt(t) { t = String(t).replace(/\s+/g, " ").trim(); return t.length > 120 ? t.slice(0, 117).replace(/\s+\S*$/, "") + "\u2026" : t; }
  // The list of questions to pick from, with the outcome of the ones already tried.
  function showList() {
    leave(); setBar(null); current = null; T.ev("list", { grp: pickCh });
    var b = bubble("practice-listbox");
    b.appendChild(el("span", "practice-strong", "Pick a question"));
    var box = el("div", "practice-list"), lastCh = null;
    var lock = function () { b.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); };
    inSet().forEach(function (q) {
      if (pickCh === "all" && q.ch !== lastCh) { box.appendChild(el("div", "practice-list-ch", "Chapter " + q.ch + ", " + bank.chapters[q.ch])); lastCh = q.ch; }
      var r = results[q.id];
      var row = el("button", "practice-list-row" + (r ? " " + r : "")); row.type = "button"; row.title = stemOf(q);
      row.appendChild(el("span", "practice-list-n", String(qNum[q.id])));
      row.appendChild(el("span", "practice-list-t", excerpt(stemOf(q))));
      if (r) row.appendChild(el("span", "practice-list-s", r === "ok" ? "Correct" : r === "later" ? "Correct after a retry" : r === "main" ? "Correct on the outcome" : "Not correct yet"));
      row.onclick = function () { lock(); me("Question " + qNum[q.id] + (pickCh === "all" ? " of Chapter " + q.ch : "")); current = q; ask(q); };
      box.appendChild(row);
    });
    b.appendChild(box);
    var foot = el("div", "practice-list-foot");
    var rnd = el("button", "practice-btn", "Random order instead"); rnd.type = "button";
    rnd.onclick = function () { lock(); me("Random order"); T.ev("set", { grp: pickCh, mode: "random" }); startRandom(); };
    var chg = el("button", "practice-btn", "Change chapter"); chg.type = "button";
    chg.onclick = function () { lock(); me("Change chapter"); menu(); };
    foot.append(rnd, chg); b.appendChild(foot);
    // Show the top of the list, not its end.
    var row0 = b.parentNode; log.scrollTop += row0.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
  }

  function next() {
    if (!queue.length) { leave(); if (mode === "mcq") T.ev("finish", { grp: pickCh, mode: "random", info: { done: score.done, right: score.right } }); }
    if (!queue.length) { say(mode === "mcq" ? "That was the last question of this set. You got " + score.right + " right out of " + score.done + "." : "That was the last exercise."); menu(); return; }
    current = queue.shift();
    if (mode === "mcq") ask(current); else exercise(current);
  }

  function ask(q) {
    leave();
    attempts = []; missed = []; mainNoted = false; promptShown = false;
    seen = { q: q, t: Date.now(), done: false, mode: pick ? "pick" : "random" };
    var b = bubble();
    b.appendChild(el("span", "practice-tag", "Chapter " + q.ch + ", " + bank.chapters[q.ch] + (qNum[q.id] ? ", question " + qNum[q.id] + " of " + qTotal[q.ch] : "")));
    // Remember which wording is on screen for this try, then draw other numbers for the next time the question comes up.
    q._stem = stemOf(q); q._v = q.variants ? (qVar[q.id] || 0) : undefined; rollVariant(q);
    b.appendChild(document.createTextNode(q._stem));
    if (q.img) { var im = el("img"); im.src = IMG + q.img; im.alt = "Graph for this question"; im.onload = scrollDown; b.appendChild(im); }
    setBar("answer");
  }

  function sendAnswer(ta, btn) {
    var text = ta.value.trim();
    if (!text || busy || !current) return;
    me(text); ta.value = ""; busy = true; lockBar(true);
    var w = wait();
    var q = current, first = attempts.length === 0, g = gen;
    // With the answer travel: which try it is, the time taken, and the events that were waiting.
    var sent = T.take(), stamp = T.stamp(), mine = seen && seen.q === q ? seen : null;
    var a = { n: stamp.n, ct: stamp.ct, try: attempts.length + 1, ms: mine ? Date.now() - mine.t : null, mode: pick ? "pick" : "random" };
    api("/api/mcq", { id: q.id, answer: text, v: q._v, levels: 4, a: a, log: T.meta(), ev: sent }).then(function (r) {
      // Four verdicts: correct, mostly (right on the outcome, but part of the process or mechanism is missing), partly, incorrect.
      var verdict = ["correct", "mostly", "partly"].indexOf(r.verdict) >= 0 ? r.verdict : "incorrect";
      var good = verdict === "correct" || verdict === "mostly";
      if (mine) { mine.t = Date.now(); mine.done = good; }
      if (g !== gen) return;
      w.parentNode.remove();
      attempts.push(text);
      var b = bubble(good ? "practice-ok" : verdict === "partly" ? "practice-mid" : "practice-bad");
      b.appendChild(el("span", "practice-strong", verdict === "correct" ? "Your answer is correct." : verdict === "mostly" ? "Your answer is correct on the outcome. Make sure you fully understand the process or mechanism behind it."
        : verdict === "partly" ? "Your answer is only partially correct." : "Your answer is not correct."));
      if (first || verdict === "correct" || (verdict === "mostly" && !mainNoted)) b.appendChild(review(r.review,
        verdict === "correct" ? "Covered in:" : verdict === "mostly" ? "To review it, see:" : "Where to review:", q.id,
        verdict === "correct" ? "after a correct answer" : verdict === "mostly" ? "after an answer right on the outcome" : "after a first miss"));
      if (first) qRefs = topicsOf(r.review);
      // The list keeps the best result so far: correct, then correct on the outcome, then not correct yet.
      var was = results[q.id];
      if (verdict === "correct") results[q.id] = first ? "ok" : "later";
      else if (verdict === "mostly") results[q.id] = "main";
      else if (was !== "main") results[q.id] = "miss";
      if (first) { score.done++; if (good) { score.right++; score.streak++; } else score.streak = 0; updateScore(); }
      if (verdict === "correct") { setBar("done"); return; }
      if (verdict === "mostly") {
        if (!mainNoted) { mainNoted = true; say("You can go to the next question, or try again here with the full explanation."); }
        setBar("more"); return;
      }
      missed.push(text);
      if (missed.length === 1) say("Have a look at the slides, then try again here. If you are still stuck after that, I will give you a prompt for your own AI chatbot (ChatGPT / Claude / Gemini / etc.).");
      else if (!promptShown) {
        // Still not right after looking at the slides: offer the prompt for the student's own AI chatbot.
        promptShown = true;
        say("Still not right. Here is a prompt you can use with your own AI chatbot (ChatGPT / Claude / Gemini / etc.).");
        var task = (q._stem || q.stem) + (q.img ? " (The original question comes with a graph that I cannot paste here. Ask me to describe it if you need it.)" : "")
          + "\n\nMy answers so far, which were not correct:\n- " + missed.join("\n- ");
        showPrompt(tutorPrompt(task, qRefs, q.ch), q.id);
      } else b.appendChild(el("div", "practice-note", "The prompt above is still there if you want it."));
      setBar("answer");
    }).catch(function (e) {
      T.giveBack(sent); T.ev("error", { qid: q.id, info: { where: "checking an answer", code: e && (e.code || (e.status ? "http " + e.status : "no connection")) } });
      if (g !== gen) return;
      w.parentNode.remove(); say(errText(e)); lockBar(false);
    }).then(function () { if (g === gen) busy = false; });
  }

  function sendHint(ta, btn) {
    var text = ta.value.trim();
    if (!text || busy || !current) return;
    me(text); ta.value = ""; busy = true; ta.disabled = true; btn.disabled = true;
    var w = wait("Thinking...");
    api("/api/exercise-hint", { id: current.id, message: text, verdicts: lastVerdicts }).then(function (r) {
      w.parentNode.remove();
      bubble().textContent = r.hint || "Look again at the slides listed for that part.";
      ta.disabled = false; btn.disabled = false; ta.focus({ preventScroll: true });
    }).catch(function (e) {
      w.parentNode.remove(); say(errText(e)); ta.disabled = false; btn.disabled = false;
    }).then(function () { busy = false; });
  }

  function graph(g) {
    var W = 420, H = 380, L = 40, B = 30, T = 10, R = 20, pw = W - L - R, ph = H - T - B;
    var X = function (x) { return L + x / g.xmax * pw; }, Y = function (y) { return T + ph - y / g.ymax * ph; };
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Supply and demand graph");
    function add(tag, at, txt) { var e = document.createElementNS(ns, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; svg.appendChild(e); }
    var mx = g.minorX || g.minor, my = g.minorY || g.minor;
    for (var x = 0; x <= g.xmax; x += mx) add("line", { x1: X(x), y1: Y(0), x2: X(x), y2: Y(g.ymax), stroke: x % g.xstep ? "#DCE0E7" : "#AEB5C2" });
    for (var y = 0; y <= g.ymax; y += my) add("line", { x1: X(0), y1: Y(y), x2: X(g.xmax), y2: Y(y), stroke: y % g.ystep ? "#DCE0E7" : "#AEB5C2" });
    add("line", { x1: X(0), y1: Y(0), x2: X(g.xmax), y2: Y(0), stroke: "#1B2233", "stroke-width": 1.5 });
    add("line", { x1: X(0), y1: Y(0), x2: X(0), y2: Y(g.ymax), stroke: "#1B2233", "stroke-width": 1.5 });
    for (x = 0; x <= g.xmax; x += g.xstep) add("text", { x: X(x), y: Y(0) + 18, "text-anchor": "middle", "font-size": 12, fill: "#1B2233" }, x);
    for (y = g.ystep; y <= g.ymax; y += g.ystep) add("text", { x: X(0) - 6, y: Y(y) + 4, "text-anchor": "end", "font-size": 12, fill: "#1B2233" }, y);
    g.lines.forEach(function (l) {
      add("line", { x1: X(l.pts[0]), y1: Y(l.pts[1]), x2: X(l.pts[2]), y2: Y(l.pts[3]), stroke: l.color, "stroke-width": 2.5 });
      // The name of the line next to its end, kept inside the frame.
      var lx = X(l.pts[2]) - 4, ly = Y(l.pts[3]) - 8;
      if (ly < 18) { ly = Y(l.pts[3]) + 16; lx = X(l.pts[2]) + 6; if (lx > W - 14) lx = X(l.pts[2]) - 18; }
      add("text", { x: lx, y: ly, "font-size": 15, "font-weight": 700, fill: l.color }, l.label);
    });
    return svg;
  }

  function exercise(ex) {
    setBar(null); exTries = 0; exRefs = [];
    var b = bubble();
    b.appendChild(el("span", "practice-tag", "Chapter " + ex.ch + ", exercise from last year's final"));
    b.appendChild(el("span", "practice-strong", ex.title));
    b.appendChild(document.createTextNode(ex.text));
    if (ex.graph) b.appendChild(graph(ex.graph));
    var ul = el("ul", "practice-parts");
    ex.parts.forEach(function (p) { var li = el("li"); li.appendChild(el("span", "practice-pid", p.id + ")")); li.appendChild(document.createTextNode(p.q)); ul.appendChild(li); });
    b.appendChild(ul);
    b.appendChild(el("div", "practice-note", "Work it out on paper as on the exam, then upload one to three clear photos of your answers to all parts."));
    uploader(ex);
  }

  function uploader(ex) {
    var b = bubble();
    var input = el("input"); input.type = "file"; input.accept = "image/*"; input.multiple = true; input.hidden = true;
    var pick = el("button", "practice-btn", "Choose photos"); pick.type = "button";
    var send = el("button", "practice-btn primary", "Check my work"); send.type = "button"; send.disabled = true;
    var thumbs = el("div", "practice-thumbs"), files = [];
    pick.onclick = function () { input.click(); };
    input.onchange = function () {
      files = Array.prototype.slice.call(input.files, 0, 3); thumbs.textContent = "";
      files.forEach(function (f) { var im = el("img"); im.src = URL.createObjectURL(f); im.alt = "Your photo"; thumbs.appendChild(im); });
      send.disabled = !files.length;
    };
    send.onclick = function () {
      if (busy || !files.length) return;
      busy = true; pick.disabled = true; send.disabled = true;
      var w = wait("Reading your work. This can take up to 30 seconds.");
      Promise.all(files.map(compress)).then(function (images) {
        return api("/api/exercise", { id: ex.id, images: images });
      }).then(function (r) { w.parentNode.remove(); result(ex, r); })
        .catch(function (e) { w.parentNode.remove(); say(errText(e)); pick.disabled = false; send.disabled = false; })
        .then(function () { busy = false; });
    };
    b.append(input, thumbs, pick, document.createTextNode(" "), send);
  }

  function result(ex, r) {
    var names = { correct: "correct", partly: "partly", incorrect: "not quite", missing: "not found", unreadable: "cannot read" };
    var b = bubble();
    b.appendChild(el("span", "practice-strong", "My check, part by part"));
    r.parts.forEach(function (p) {
      var row = el("div", "practice-part"), head = el("div");
      head.appendChild(el("span", "practice-pid", p.id + ")")); head.appendChild(el("span", "practice-pill " + p.verdict, names[p.verdict] || p.verdict));
      row.appendChild(head);
      if (p.review && p.review.length) row.appendChild(review(p.review));
      b.appendChild(row);
    });
    b.appendChild(el("div", "practice-note", "I can misread handwriting. If something looks wrong, check it against the posted solutions."));
    if (r.parts.some(function (p) { return p.verdict === "unreadable"; })) say("Some parts were hard to read. A photo taken from straight above in good light helps.");
    lastVerdicts = {}; exTries++;
    r.parts.forEach(function (p) { lastVerdicts[p.id] = p.verdict; if (p.verdict !== "correct") exRefs = exRefs.concat(p.review || []); });
    var allRight = r.parts.every(function (p) { return p.verdict === "correct"; });
    if (!allRight) { say("Look at the slides for the parts you missed, then upload a new attempt. If you are stuck on a part, ask me below and I will give you a hint."); setBar("hint"); }
    var opts = [["Upload a new attempt", function () { uploader(ex); }], ["Next exercise", function () { setBar(null); next(); }, true]];
    if (!allRight && exTries >= 2) opts.unshift(["Still stuck? Get a study prompt", function () {
      var task = ex.title + ". " + ex.text + graphText(ex.graph) + "\n\nThe parts:\n" + ex.parts.map(function (p) { return p.id + ") " + p.q; }).join("\n")
        + "\n\nI could not get the parts " + Object.keys(lastVerdicts).filter(function (k) { return lastVerdicts[k] !== "correct"; }).join(", ") + " right.";
      showPrompt(tutorPrompt(task, topicsOf(exRefs), ex.ch));
      choices([["Upload a new attempt", function () { uploader(ex); }], ["Next exercise", function () { setBar(null); next(); }, true]]);
    }]);
    choices(opts);
  }

  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // ---------------------------------------------------------------- Written questions
  // New versions of the two written problems of the final (same questions, other lines and numbers).
  // The bot only checks the numbers: each one is correct or not correct. For the parts that need a written answer
  // (or a drawing on the graph), it says it cannot grade them and gives the slides. It never gives the solutions.
  var wv = null, wAcked = false;
  var W_DISCLAIMER = [
    "These are new versions of the two written problems of the final: the same questions, with other lines and other numbers. Work them out on paper as you will on the final, then type your numbers here.",
    "Some computations here can be more complicated than on the final. On the final, the numbers will be easier, and calculators are not allowed.",
    "The bot only checks numbers: it tells you whether each one is correct or not correct. It cannot grade written answers or what you draw on the graph. For those parts, it tells you where to find the answer in the slides. It never gives the solutions."
  ];
  function writtenStart() {
    leave(); setBar(null); current = null; mode = "written";
    me("Written Questions");
    if (wAcked) { chooseProblem(); return; }
    var b = bubble();
    b.appendChild(el("span", "practice-strong", "Before you start the written questions"));
    W_DISCLAIMER.forEach(function (t, i) { b.appendChild(el("p", i ? "practice-wpara" : "practice-wpara first", t)); });
    var go = el("button", "practice-btn primary", "Continue"); go.type = "button";
    go.onclick = function () { go.disabled = true; wAcked = true; chooseProblem(); };
    var row = el("div", "practice-gate"); row.appendChild(go); b.appendChild(row);
    scrollDown();
  }
  // "P^W" -> P with a superscript W.
  function rich(parent, text) {
    String(text).split(/(P\^[A-Z])/).forEach(function (bit) {
      var m = /^P\^([A-Z])$/.exec(bit);
      if (m) { parent.appendChild(document.createTextNode("P")); parent.appendChild(el("sup", "", m[1])); }
      else if (bit) parent.appendChild(document.createTextNode(bit));
    });
    return parent;
  }
  function problemName(P) { return "Problem " + (P.id === "w1" ? 1 : 2) + ": " + P.title + " (" + P.points + " points)"; }
  function chooseProblem() {
    say("Which problem?");
    choices(bank.written.map(function (P, i) { return [problemName(P), function () { me(problemName(P)); newVersion(P); }, i === 0]; }));
  }
  // A version the student has not seen yet (remembered in this browser), at random.
  function pickVersion(P) {
    var k = "econ333-wseen-" + P.id, seenV = [];
    try { seenV = JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { seenV = []; }
    if (!Array.isArray(seenV)) seenV = [];
    var free = []; for (var i = 0; i < P.count; i++) if (seenV.indexOf(i) < 0) free.push(i);
    if (!free.length) { seenV = []; for (i = 0; i < P.count; i++) free.push(i); }
    var v = free[Math.floor(Math.random() * free.length)];
    seenV.push(v); try { localStorage.setItem(k, JSON.stringify(seenV)); } catch (e) {}
    return v;
  }
  function newVersion(P) {
    leave(); setBar(null);
    var v = pickVersion(P), g = gen, w = wait("Loading a new version...");
    fetch(API + "/api/written?p=" + encodeURIComponent(P.id) + "&v=" + v, { headers: { "x-class-password": password } })
      .then(function (res) { return res.json().then(function (d) { if (!res.ok) { var e = new Error(d.error || "error"); e.code = d.error; e.status = res.status; throw e; } return d; }); })
      .then(function (d) {
        if (g !== gen) return;
        w.parentNode.remove();
        // The graph is drawn once and moves down with the student: it always sits right above the part being answered.
        wv = { P: P, d: d, i: 0, done: 0, right: 0, gEl: d.graph ? graph(d.graph) : null };
        T.ev("wnew", { grp: P.id.toUpperCase(), mode: "written", v: v });
        var b = bubble();
        b.appendChild(el("span", "practice-tag", "Problem " + (P.id === "w1" ? 1 : 2) + ", version " + (v + 1) + " of " + P.count));
        b.appendChild(el("span", "practice-strong", d.title + " (" + d.points + " points)"));
        b.appendChild(document.createTextNode(d.intro));
        showPart();
        showTop(b);
      })
      .catch(function (e) {
        T.ev("error", { info: { where: "loading a written question", code: e && (e.code || (e.status ? "http " + e.status : "no connection")) } });
        if (g !== gen) return;
        w.parentNode.remove(); say(errText(e));
        choices([["Try again", function () { newVersion(P); }, true], ["Back to the menu", function () { menu(); }]]);
      });
  }
  function showPart() {
    var W = wv; if (!W) return;
    var part = W.d.parts[W.i];
    if (!part) { endVersion(); return; }
    var pre = part.before ? rich(bubble(), part.before) : null;
    var b = bubble("practice-wpart");
    b.appendChild(el("span", "practice-tag", "Part " + part.label + ", " + part.pts + (part.pts === 1 ? " point" : " points")));
    if (W.gEl) b.appendChild(W.gEl);
    var first = W.i === 0;
    b.appendChild(rich(el("div", "practice-wtext"), part.text));
    var qid = W.P.id + "-" + part.id, nextLabel = W.i + 1 < W.d.parts.length ? "Next part" : "Finish this version";
    var goNext = function () { if (W !== wv) return; W.i++; showPart(); };
    if (part.grade === "none") {
      T.ev("wpart", { grp: W.P.id.toUpperCase(), mode: "written", qid: qid, v: W.d.v });
      var n = el("div", "practice-review");
      n.appendChild(el("strong", "", "I cannot grade this part."));
      b.appendChild(n);
      b.appendChild(review(part.review, "You will find the answer in:", qid, "written, part not graded"));
      choices([[nextLabel, goNext, true]]);
      if (!first) showTop(pre || b);
      return;
    }
    // Number boxes, one per number asked.
    var form = el("div", "practice-wform"), inputs = {}, pills = {};
    part.fields.forEach(function (f) {
      var row = el("label", "practice-wrow"), lab = rich(el("span", "practice-wlab"), f.label), inp;
      if (f.kind === "dir") {
        inp = el("select");
        [["", "Choose"], ["better", "better off"], ["worse", "worse off"]].forEach(function (o) { var op = el("option", "", o[1]); op.value = o[0]; inp.appendChild(op); });
      } else {
        inp = el("input"); inp.type = "text"; inp.inputMode = "decimal"; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.placeholder = f.kind === "pct" ? "in %" : "number";
      }
      var pill = el("span", "practice-pill");
      row.append(lab, inp, pill); form.appendChild(row);
      inputs[f.id] = inp; pills[f.id] = pill;
    });
    var btns = el("div", "practice-wbtns");
    var check = el("button", "practice-btn primary", "Check"); check.type = "button";
    var nxt = el("button", "practice-btn practice-wnext", nextLabel); nxt.type = "button";
    btns.append(check, nxt); form.appendChild(btns);
    b.appendChild(form);
    var tries = 0, solved = false, shownAt = Date.now(), reviewShown = false;
    var doCheck = function () {
      if (busy || solved || W !== wv) return;
      var values = {}, any = false;
      part.fields.forEach(function (f) { values[f.id] = inputs[f.id].value.trim(); if (values[f.id]) any = true; });
      if (!any) { inputs[part.fields[0].id].focus(); return; }
      busy = true; check.disabled = true;
      var g = gen, sent = T.take(), stamp = T.stamp();
      var a = { n: stamp.n, ct: stamp.ct, try: tries + 1, ms: Date.now() - shownAt };
      api("/api/wcheck", { p: W.P.id, v: W.d.v, part: part.id, values: values, a: a, log: T.meta(), ev: sent }).then(function (r) {
        if (g !== gen || W !== wv) return;
        tries++; shownAt = Date.now();
        part.fields.forEach(function (f) {
          var st = r.fields[f.id];
          pills[f.id].className = "practice-pill " + (st === "correct" ? "correct" : st === "incorrect" ? "incorrect" : "missing");
          pills[f.id].textContent = st === "correct" ? "Correct" : st === "incorrect" ? "Not correct" : st === "unreadable" ? "Not a number" : "Missing";
        });
        if (tries === 1) { W.done++; if (r.ok) W.right++; }
        var out = bubble(r.ok ? "practice-ok" : "practice-bad");
        if (r.ok) {
          solved = true;
          part.fields.forEach(function (f) { inputs[f.id].disabled = true; });
          out.appendChild(el("span", "practice-strong", part.fields.length > 1 ? "All correct." : "Correct."));
          if (part.grade === "mixed") {
            if (part.note) out.appendChild(el("div", "practice-note", part.note));
            out.appendChild(review(part.review, "You will find the rest of the answer in:", qid, "written, part partly graded"));
          }
          nxt.classList.add("primary"); nxt.focus({ preventScroll: true });
        } else {
          var wrong = part.fields.filter(function (f) { return r.fields[f.id] !== "correct"; });
          out.appendChild(el("span", "practice-strong", part.fields.length > 1 ? "Not correct yet: " + wrong.length + " of " + part.fields.length + " numbers to redo." : "Not correct."));
          if (!reviewShown) { reviewShown = true; out.appendChild(review(part.review, "Where to review:", qid, "written, after a miss")); }
          else out.appendChild(el("div", "practice-note", "Change the numbers marked Not correct above and check again."));
          check.disabled = false;
        }
        settle(b);   // the verdict comes into view, but the part and its graph never leave the top of the window
      }).catch(function (e) {
        T.giveBack(sent); T.ev("error", { qid: qid, info: { where: "checking a written question", code: e && (e.code || (e.status ? "http " + e.status : "no connection")) } });
        if (g !== gen) return;
        say(errText(e)); check.disabled = false;
      }).then(function () { if (g === gen) busy = false; });
    };
    check.onclick = doCheck;
    form.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); doCheck(); } });
    nxt.onclick = function () {
      if (busy || W !== wv) return;
      if (!tries) T.ev("skip", { grp: W.P.id.toUpperCase(), mode: "written", qid: qid, v: W.d.v, try: 1, ms: Date.now() - shownAt });
      check.disabled = true; nxt.disabled = true; part.fields.forEach(function (f) { inputs[f.id].disabled = true; });
      goNext();
    };
    if (!first) showTop(pre || b);
    inputs[part.fields[0].id].focus({ preventScroll: true });
  }
  function endVersion() {
    var W = wv; if (!W) return;
    T.ev("finish", { grp: W.P.id.toUpperCase(), mode: "written", v: W.d.v, info: { done: W.done, right: W.right } });
    say("That was the last part of this version." + (W.done ? " Parts with all numbers right on the first check: " + W.right + " of " + W.done + "." : ""));
    var other = bank.written.filter(function (P) { return P.id !== W.P.id; })[0];
    var list = [["New version of this problem", function () { me("New version of this problem"); newVersion(W.P); }, true]];
    if (other) list.push([problemName(other), function () { me(problemName(other)); newVersion(other); }]);
    list.push(["Back to the menu", function () { me("Back to the menu"); wv = null; menu(); }]);
    choices(list);
  }

  // "open": the visitor arrived on this bot's section (through its link on the page, or a direct link).
  var opened = false;
  function arrived() { if (!opened && location.hash === "#practice-econ-333") { opened = true; T.ev("open"); } }
  arrived(); window.addEventListener("hashchange", arrived);

  welcome();
})();
