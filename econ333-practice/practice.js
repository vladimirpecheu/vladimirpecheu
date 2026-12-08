(function () {
  var API = "https://econ333-final-prep.vpecheu.workers.dev";
  var IMG = "econ333-practice/";

  var root = document.getElementById("practice");
  if (!root) return;

  var password = "", bank = null, mode = null, queue = [], current = null, busy = false;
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
  var menuBtn = el("button", "", "Back to menu"); menuBtn.type = "button"; menuBtn.hidden = true;
  status.append(scoreEl, menuBtn);
  var log = el("div", "practice-log");
  var bar = el("div", "practice-bar");
  root.append(status, log, bar);

  function scrollDown() { log.scrollTop = log.scrollHeight; }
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
      b.onclick = function () { wrap.querySelectorAll("button").forEach(function (x) { x.disabled = true; }); c[1](); };
      wrap.appendChild(b);
    });
    log.appendChild(wrap); scrollDown();
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function updateScore() {
    scoreEl.textContent = score.done ? score.right + " / " + score.done + " correct" + (score.streak >= 2 ? ", streak of " + score.streak : "") : "";
  }
  function review(refs, title) {
    var box = el("div", "practice-review");
    if (!refs || !refs.length) return box;
    box.appendChild(el("strong", "", title || "Where to review:"));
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
    return "Something went wrong. Try again in a minute.";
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
    } else if (kind === "answer") {
      var ta = el("textarea"); ta.rows = 1; ta.placeholder = "Type your answer";
      var send = el("button", "practice-btn primary", "Send"); send.type = "button";
      var submitA = function () { sendAnswer(ta, send); };
      send.onclick = submitA;
      ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitA(); } });
      ta.addEventListener("input", function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 144) + "px"; });
      bar.append(ta, send);
      ta.focus({ preventScroll: true });
    }
    bar.hidden = !kind;
  }

  function login(pw) {
    if (busy) return;
    password = pw || ""; busy = true;
    api("/api/bank").then(function (b) {
      bank = b; if (password) store("econ333pw", password);
      log.textContent = ""; menuBtn.hidden = false;
      say("I will ask you questions like the ones on the final. I will not give you the answers, but when you miss one I will tell you where to look in the lecture notes.");
      menu();
    }).catch(function (e) {
      if (e.status === 401) {
        if (password) say("Wrong password.");
        else say("Enter the class password to start.");
        setBar("login");
      } else {
        say("Cannot reach the server. Try again in a minute.");
      }
    }).then(function () { busy = false; });
  }

  function menu() {
    setBar(null); current = null;
    say("What do you want to practice?");
    choices([["Short questions", function () { pickChapter("mcq"); }, true], ["Exercises (photo of your work)", function () { pickChapter("ex"); }, true]]);
  }
  menuBtn.onclick = function () { if (!busy && bank) menu(); };

  function pickChapter(m) {
    mode = m;
    me(m === "mcq" ? "Short questions" : "Exercises");
    var items = m === "mcq" ? bank.mcq : bank.exercises;
    var chs = items.map(function (x) { return x.ch; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    if (chs.length === 1) { start(String(chs[0]), true); return; }
    say("Which chapter?");
    var list = [["All chapters", function () { start("all"); }, true]];
    chs.forEach(function (c) { list.push(["Ch. " + c + ": " + bank.chapters[c], function () { start(String(c)); }]); });
    choices(list);
  }

  function start(ch, silent) {
    if (!silent) me(ch === "all" ? "All chapters" : "Chapter " + ch);
    var items = mode === "mcq" ? bank.mcq : bank.exercises;
    queue = items.filter(function (x) { return ch === "all" || String(x.ch) === ch; });
    if (mode === "mcq") shuffle(queue);
    next();
  }

  function next() {
    if (!queue.length) { say(mode === "mcq" ? "That was the last question of this set. You got " + score.right + " right out of " + score.done + "." : "That was the last exercise."); menu(); return; }
    current = queue.shift();
    if (mode === "mcq") ask(current); else exercise(current);
  }

  function ask(q) {
    var b = bubble();
    b.appendChild(el("span", "practice-tag", "Chapter " + q.ch + ", " + bank.chapters[q.ch]));
    b.appendChild(document.createTextNode(q.stem));
    if (q.img) { var im = el("img"); im.src = IMG + q.img; im.alt = "Graph for this question"; im.onload = scrollDown; b.appendChild(im); }
    setBar("answer");
  }

  function sendAnswer(ta, btn) {
    var text = ta.value.trim();
    if (!text || busy || !current) return;
    me(text); ta.value = ""; busy = true; ta.disabled = true; btn.disabled = true;
    var w = wait();
    var q = current;
    api("/api/mcq", { id: q.id, answer: text }).then(function (r) {
      w.parentNode.remove();
      var cls = r.verdict === "correct" ? "practice-ok" : r.verdict === "partly" ? "practice-mid" : "practice-bad";
      var b = bubble(cls);
      b.appendChild(el("span", "practice-strong", r.verdict === "correct" ? "Correct" : r.verdict === "partly" ? "Partly there" : "Not quite"));
      b.appendChild(document.createTextNode(r.feedback));
      b.appendChild(review(r.review, r.verdict === "correct" ? "Covered in:" : "Where to review:"));
      score.done++; if (r.verdict === "correct") { score.right++; score.streak++; } else score.streak = 0;
      updateScore(); setBar(null);
      var list = [["Next question", next, true]];
      if (r.verdict !== "correct") list.push(["Try again", function () { current = q; say("Go ahead."); setBar("answer"); }]);
      choices(list);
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
    for (var x = 0; x <= g.xmax; x += g.minor) add("line", { x1: X(x), y1: Y(0), x2: X(x), y2: Y(g.ymax), stroke: x % g.xstep ? "#ECEEF2" : "#C9CDD6" });
    for (var y = 0; y <= g.ymax; y += g.minor) add("line", { x1: X(0), y1: Y(y), x2: X(g.xmax), y2: Y(y), stroke: y % g.ystep ? "#ECEEF2" : "#C9CDD6" });
    add("line", { x1: X(0), y1: Y(0), x2: X(g.xmax), y2: Y(0), stroke: "#1B2233", "stroke-width": 1.5 });
    add("line", { x1: X(0), y1: Y(0), x2: X(0), y2: Y(g.ymax), stroke: "#1B2233", "stroke-width": 1.5 });
    for (x = 0; x <= g.xmax; x += g.xstep) add("text", { x: X(x), y: Y(0) + 18, "text-anchor": "middle", "font-size": 12, fill: "#1B2233" }, x);
    for (y = g.ystep; y <= g.ymax; y += g.ystep) add("text", { x: X(0) - 6, y: Y(y) + 4, "text-anchor": "end", "font-size": 12, fill: "#1B2233" }, y);
    g.lines.forEach(function (l) {
      add("line", { x1: X(l.pts[0]), y1: Y(l.pts[1]), x2: X(l.pts[2]), y2: Y(l.pts[3]), stroke: l.color, "stroke-width": 2.5 });
      add("text", { x: X(l.pts[2]) - 4, y: Y(l.pts[3]) - 8, "font-size": 15, "font-weight": 700, fill: l.color }, l.label);
    });
    return svg;
  }

  function exercise(ex) {
    setBar(null);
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
      if (p.comment) row.appendChild(el("div", "", p.comment));
      if (p.review && p.review.length) row.appendChild(review(p.review));
      b.appendChild(row);
    });
    if (r.overall) b.appendChild(el("div", "practice-note", r.overall));
    b.appendChild(el("div", "practice-note", "I can misread handwriting. If something looks wrong, check it against the posted solutions."));
    if (r.parts.some(function (p) { return p.verdict === "unreadable"; })) say("Some parts were hard to read. A photo taken from straight above in good light helps.");
    choices([["Upload a new attempt", function () { uploader(ex); }], ["Next exercise", next, true]]);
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

  login(store("econ333pw") || "");
})();
