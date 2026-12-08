(function () {
  // ECON 102 final exam practice. The page shows the questions and four answer choices; the bot (API) says
  // "correct" or "not correct" and where to look in the lecture notes. The answer keys are never on this page.
  var API = "https://econ102-final-prep.vpecheu.workers.dev";
  var IMG = "econ102-practice/";

  var root = document.getElementById("practice102");
  if (!root) return;

  var INTRO = "I will ask you multiple choice questions from the MyLab problem sets, like the ones on the final. You get two tries per question. If your first answer is not correct, I tell you where to look in the lecture notes. If your second answer is not correct, I give you a prompt for your own AI chatbot (ChatGPT / Claude / Gemini / etc.) and the question closes until you reset. Questions with numbers come in several versions: after a reset the numbers change, so work out each answer rather than remembering it. I never give the answers.";
  var TEXTBOOK = "Microeconomics by Glenn Hubbard and Anthony Patrick O'Brien, published by Pearson";

  var gen = 0, bank = null, busy = false, pick = false, setId = "all", queue = [], current = null;
  // Per question: wrong = letters already tried and not correct; closed = "ok" (right on the first try), "ok2" (right on the second try), "miss" (two wrong answers).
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
  var score = { done: 0, right: 0 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var status = el("div", "practice-status");
  var scoreEl = el("span", "", "");
  var resetBtn = el("button", "", "Reset"); resetBtn.type = "button"; resetBtn.hidden = true;
  status.append(scoreEl, resetBtn);
  var log = el("div", "practice-log");
  var bar = el("div", "practice-bar practice-bar-right"); bar.hidden = true;
  root.append(status, log, bar);

  function scrollDown() { log.scrollTop = log.scrollHeight; }
  // Bring the top of a long bubble (a question, the list) to the top of the chat window.
  function showTop(b) { var r = b.parentNode; log.scrollTop += r.getBoundingClientRect().top - log.getBoundingClientRect().top - 8; }
  function bubble(cls) {
    var row = el("div", "practice-msg"); var b = el("div", "practice-bubble" + (cls ? " " + cls : ""));
    row.appendChild(b); log.appendChild(row); scrollDown(); return b;
  }
  function say(t) { bubble().textContent = t; }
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
  function updateScore() { scoreEl.textContent = score.done ? score.right + " / " + score.done + " correct on the first try" : ""; }
  function review(refs, title) {
    var box = el("div", "practice-review");
    if (!refs || !refs.length) return box;
    box.appendChild(el("strong", "", title));
    var ul = el("ul"), seen = {};
    refs.forEach(function (r) {
      var k = r.label + r.text; if (seen[k]) return; seen[k] = 1;
      var li = el("li"); li.appendChild(document.createTextNode(r.label + ": "));
      if (r.url && /^https:\/\//.test(r.url)) { var a = el("a", "", r.text); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; li.appendChild(a); }
      else li.appendChild(document.createTextNode(r.text));
      ul.appendChild(li);
    });
    box.appendChild(ul); return box;
  }
  function api(path, body) {
    return fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.error || "error"); e.code = data.error; e.status = res.status; throw e; }
        return data;
      });
    });
  }
  function errText(e) { return "Something went wrong (" + (e.code || (e.status ? "http " + e.status : "no connection")) + "). Try again in a minute."; }

  function st(q) { return state[q.id] || (state[q.id] = { wrong: [], closed: null }); }
  function setOf(id) { for (var i = 0; i < bank.sets.length; i++) if (bank.sets[i].id === id) return bank.sets[i]; return null; }
  function inSet() { return bank.questions.filter(function (q) { return setId === "all" || q.ps === setId; }); }
  function perSet(ps) { return bank.questions.filter(function (q) { return q.ps === ps; }).length; }

  // The button at the bottom: next question (random order) or back to the list (picking).
  function setBar(on, primary) {
    bar.textContent = "";
    if (on) {
      var b = el("button", "practice-btn practice-next" + (primary ? " primary" : ""), pick ? "Question list" : "Next question"); b.type = "button";
      b.onclick = function () { if (busy) return; setBar(false); if (pick) showList(); else next(); };
      bar.appendChild(b);
      if (primary) b.focus({ preventScroll: true });
    }
    bar.hidden = !on;
  }

  function load() {
    say("Loading the questions...");
    api("/api/bank").then(function (b) {
      bank = b; assignVersions(); log.textContent = ""; resetBtn.hidden = false;
      say(INTRO); chooseSet();
    }).catch(function () {
      log.textContent = "";
      say("Cannot reach the practice bot. Try again in a minute.");
      choices([["Try again", function () { log.textContent = ""; load(); }, true]]);
    });
  }

  function chooseSet() {
    setBar(false); current = null; pick = false;
    say("Which problem set do you want to practice?");
    var list = [["All problem sets", function () { start("all"); }, true]];
    bank.sets.forEach(function (s) { list.push([s.name + " (" + s.about + ")", function () { start(s.id); }]); });
    choices(list);
  }
  function reset() {
    if (!bank) return;
    gen++; busy = false; state = {}; queue = []; current = null; pick = false; assignVersions();
    score = { done: 0, right: 0 }; updateScore();
    log.textContent = ""; say(INTRO); chooseSet();
  }
  resetBtn.onclick = reset;

  function start(id) {
    setId = id;
    me(id === "all" ? "All problem sets" : setOf(id).name);
    say("Do you want the questions in random order, or do you want to pick a question yourself?");
    choices([
      ["Random order", function () { me("Random order"); startRandom(); }, true],
      ["Pick a question", function () { me("Pick a question"); pick = true; showList(); }]
    ]);
  }
  function startRandom() {
    pick = false;
    queue = shuffle(inSet().filter(function (q) { return !st(q).closed; }));
    if (!queue.length) { say("You have already done every question here. Use Reset (top right) to start again."); chooseSet(); return; }
    next();
  }
  function next() {
    while (queue.length && st(queue[0]).closed) queue.shift();
    if (!queue.length) {
      say("That was the last question here. You got " + score.right + " right on the first try out of " + score.done + ". Questions you have done stay closed until you use Reset.");
      chooseSet(); return;
    }
    current = queue.shift(); ask(current);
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
    setBar(false); current = null;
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
    rnd.onclick = function () { lock(); me("Random order"); startRandom(); };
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
    var s = st(q), order = orderFor(q), c = cur(q);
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
    api("/api/check", { id: q.id, v: ver[q.id] || 0, pick: o.k }).then(function (r) {
      if (g !== gen) return;
      w.parentNode.remove();
      if (first) { score.done++; if (r.correct) score.right++; updateScore(); }
      if (r.correct) {
        s.closed = first ? "ok" : "ok2"; btn.classList.add("right");
        var ok = bubble("practice-ok");
        ok.appendChild(el("span", "practice-strong", "Your answer is correct."));
        ok.appendChild(review(r.review, "Covered in:"));
        setBar(true, true); return;
      }
      s.wrong.push(o.k); btn.classList.add("wrong");
      var bad = bubble("practice-bad");
      bad.appendChild(el("span", "practice-strong", "Your answer is not correct."));
      if (first) {
        bad.appendChild(review(r.review, "Where to look:"));
        // Second try: the same choices, with the wrong one crossed out.
        var again = bubble("practice-q");
        again.appendChild(el("span", "practice-strong", "Have a look at the slides, then try again. You have one more try."));
        again.appendChild(optionsBlock(q, order));
        setBar(true, false);
      } else {
        s.closed = "miss";
        say("That was your second try, so this question is now closed. Here is a prompt you can use with your own AI chatbot (ChatGPT / Claude / Gemini / etc.).");
        showPrompt(q, r.review);
        setBar(true, true);
      }
    }).catch(function (e) {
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
    cp.onclick = function () { copyText(text, cp); };
    b.append(pre, cp);
    scrollDown();
  }

  load();
})();
