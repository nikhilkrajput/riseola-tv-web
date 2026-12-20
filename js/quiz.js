/* Riseola TV quiz night: the TV hosts, phones join with a QR code (or one player uses the remote).
   Questions come from Riseola's course quizzes (kinds one, many and truefalse). */
(function () {
  "use strict";
  var $ = RTV.$, $$ = RTV.$$, esc = RTV.esc, h = RTV.h, t = RTV.t, nav = RTV.nav, S = RTV.screens, K = RTV.K;
  var LETTERS = ["A", "B", "C", "D", "E", "F"], QTIME = 25;

  function sameSet(a, b) { if (a.length !== b.length) return false; var x = a.slice().sort().join(), y = b.slice().sort().join(); return x === y; }
  RTV.quizSets = function () {
    // every course module with at least two playable questions
    var out = [];
    RTV.each(RTV.cat.courses, function (c) { if (c.k !== "soon" && (RTV.settings.drafts || c.k !== "pack")) out.push(c); });
    return out;
  };

  function timerSvg(f) {
    var r = 52, L = 2 * Math.PI * r;
    return '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="10"/><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + (f < 0.25 ? "#ff6b4a" : "#4fd1c5") + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + (L * (1 - f)).toFixed(1) + '"/></svg>';
  }

  // ---------------------------------------------------------------- quiz hub (menu: Quiz night)
  S.quizhub = {
    side: true,
    init: function (el) {
      var list = RTV.quizSets();
      el.innerHTML = '<div class="page"><div class="vs"><div class="vc"><div class="kicker">' + esc(t("quizTitle")) + '</div><h1 class="title">' + esc(t("quizTitle")) + '</h1><div class="lead">' + esc(t(RTV.cat.isStatic ? "remoteD" : "quizLead")) + '</div><div class="grid" data-mem style="margin-top:30px">' +
        list.map(function (c) { return RTV.cardHtml(c); }).join("") + "</div></div></div></div>";
      $$(".card", el).forEach(function (x) { var id = x.getAttribute("data-cid"); x._enter = function () { RTV.router.go("quiz", { id: id, m: -1 }); }; x._onfocus = function () { RTV.ambient(RTV.course(id).hue); }; });
      nav.focus($(".card", el));
    }
  };

  // ---------------------------------------------------------------- the quiz screen
  S.quiz = {
    side: false,
    init: function (el, p) {
      var self = this;
      self.c = RTV.course(p.id); self.p = p;
      el.classList.add("quiz");
      el.innerHTML = '<div class="qbg"></div><div class="wrap"></div>';
      self.wrap = $(".wrap", el);
      RTV.loadCourse(p.id, function (err, d) {
        if (err) { RTV.toast(t("serverDown")); RTV.router.back(); return; }
        var qs = [], title = self.c.t;
        if (p.m >= 0) { qs = (d.modules[p.m].quiz || []).slice(); title = d.modules[p.m].title; }
        else d.modules.forEach(function (m) { (m.quiz || []).forEach(function (q, i) { if (i < 2) qs.push(q); }); });
        qs = qs.filter(function (q) { return q.kind !== "short" && q.options && q.options.length >= 2; }).slice(0, 12);
        if (!qs.length) { RTV.toast(t("noQuiz")); RTV.router.back(); return; }
        self.qs = qs; self.title = title;
        if (RTV.cat.isStatic) self.startRemote(); else self.pickMode();  // a plain web host cannot run phone games
      });
    },
    pickMode: function () {
      var self = this;
      self.wrap.innerHTML = '<div class="k">' + esc(t("quizTitle")) + " · " + self.qs.length + " " + esc(t("questions")) + "</div><h1>" + esc(self.title) + '</h1><div class="lead">' + esc(self.c.t) + '</div><div class="modepick" data-mem>' +
        '<div class="mode fo first" data-mode="phones">' + RTV.icon("phone") + "<h3>" + esc(t("phones")) + "</h3><p>" + esc(t("phonesD")) + '</p></div><div class="mode fo" data-mode="remote">' + RTV.icon("remote") + "<h3>" + esc(t("remote")) + "</h3><p>" + esc(t("remoteD")) + "</p></div></div>";
      $$(".mode", self.wrap).forEach(function (m) { m._enter = function () { if (m.getAttribute("data-mode") === "phones") self.startPhones(); else self.startRemote(); }; });
      nav.focus($(".mode", self.wrap));
    },

    // -------- phones: the server keeps the game; the TV polls it once a second
    startPhones: function () {
      var self = this;
      self.mode = "phones";
      RTV.ajax("POST", "api/quiz", { title: self.title, course: self.c.t, questions: self.qs }, function (err, r) {
        if (err || !r) { RTV.toast(t("serverDown")); return; }
        self.code = r.code; self.host = r.host; self.joinUrl = r.joinUrl;
        self.lobby();
        self.poll = setInterval(function () { self.pull(); }, 1000);
      });
    },
    pull: function () {
      var self = this;
      if (self.busy) return; self.busy = true;
      RTV.get("api/quiz/" + self.code, function (err, s) {
        self.busy = false;
        if (err || !s) return;
        self.state = s;
        if (s.phase === "lobby") self.drawPlayers(s.players);
        if (s.phase === "question") {
          self.drawAnswered(s);
          if (s.left <= 0 || (s.players.length && s.players.every(function (p) { return p.answered; }))) self.hostAct("reveal");
        }
      });
    },
    hostAct: function (action, done) {
      var self = this;
      if (self.acting) return; self.acting = true;
      RTV.ajax("POST", "api/quiz/" + self.code + "/host", { host: self.host, action: action }, function (err, s) {
        self.acting = false;
        if (err || !s) { RTV.toast(t("serverDown")); return; }
        self.state = s;
        if (s.phase === "question") self.question(s.qi, s);
        else if (s.phase === "reveal") self.reveal(s);
        else if (s.phase === "final") self.final(s.players);
        if (done) done(s);
      });
    },
    lobby: function () {
      var self = this;
      self.wrap.innerHTML = '<div class="lobby"><div class="left"><div class="k">' + esc(t("quizTitle")) + "</div><h1>" + esc(t("join")) + '</h1><div class="steps">1. ' + esc(t("step1")) + "<br>2. " + esc(t("step2")) +
        '</div><div class="players"><span class="none">' + esc(t("waiting")) + '</span></div><div class="btns"><div class="btn primary fo first" data-u="start">' + RTV.icon("play") + esc(t("startQ")) + '</div><div class="btn fo" data-u="back">' + esc(t("back")) +
        '</div></div></div><div class="qrbox"><div class="qr">' + RTV.qr(self.joinUrl, 10) + '</div><div class="code">' + esc(self.code) + '</div><div class="url">' + esc(self.joinUrl.replace(/^https?:\/\//, "")) + "</div></div></div>";
      $('[data-u="start"]', self.wrap)._enter = function () { self.hostAct("start"); };
      $('[data-u="back"]', self.wrap)._enter = function () { RTV.router.back(); };
      nav.focus($(".btn", self.wrap));
    },
    drawPlayers: function (pl) {
      var box = $(".players", this.wrap); if (!box) return;
      var key = pl.map(function (p) { return p.name; }).join("|"); if (key === this.plKey) return; this.plKey = key;
      box.innerHTML = pl.length ? pl.map(function (p) { return "<span>" + esc(p.name) + "</span>"; }).join("") : '<span class="none">' + esc(t("waiting")) + "</span>";
    },
    drawAnswered: function (s) {
      var a = $(".qhead .ans", this.wrap); if (a) a.textContent = s.players.filter(function (p) { return p.answered; }).length + " " + t("of") + " " + s.players.length + " " + t("answered");
    },

    // -------- remote: one player, kept on the TV
    startRemote: function () {
      this.mode = "remote";
      this.local = { score: 0, qi: 0 };
      this.question(0, null);
    },

    // -------- shared drawing
    question: function (qi, s) {
      var self = this, q = self.qs[qi], many = q.kind === "many";
      self.qi = qi; self.picked = []; self.revealed = false;
      self.wrap.innerHTML = '<div class="qhead"><span class="n">' + esc(t("question")) + " " + (qi + 1) + " " + esc(t("of")) + " " + self.qs.length + (self.mode === "remote" ? " · " + esc(t("score")) + " " + self.local.score : "") + "</span>" +
        (self.mode === "phones" ? '<span class="ans"></span>' : "") + '<div class="timer"></div></div><div class="qtext">' + esc(q.text) + '</div><div class="opts" data-mem>' +
        q.options.map(function (o, i) { return '<div class="opt c' + (i % 4) + (self.mode === "remote" ? " fo" : "") + '" data-i="' + i + '"><span class="sh">' + LETTERS[i] + "</span>" + esc(o) + "</div>"; }).join("") + "</div>" +
        '<div class="btns" style="margin-top:10px">' + (self.mode === "remote" && many ? '<div class="btn primary fo" data-u="submit">' + esc(t("submit")) + "</div>" : "") +
        (self.mode === "phones" ? '<div class="btn fo" data-u="reveal">' + esc(t("results")) + "</div>" : "") + "</div>";
      if (s) self.drawAnswered(s);
      self.qStart = Date.now();
      clearInterval(self.clock);
      var draw = function () {
        var left = Math.max(0, QTIME - (Date.now() - self.qStart) / 1000);
        if (self.state && self.mode === "phones" && self.state.phase === "question") left = Math.max(0, Math.min(left, self.state.left));
        var tm = $(".timer", self.wrap); if (tm) tm.innerHTML = timerSvg(left / QTIME) + '<div class="t">' + Math.ceil(left) + "</div>";
        if (left <= 0 && self.mode === "remote" && !self.revealed) self.remoteAnswer();
      };
      draw(); self.clock = setInterval(draw, 250);
      $$(".opt", self.wrap).forEach(function (o) {
        o._enter = function () {
          if (self.revealed) return;
          var i = +o.getAttribute("data-i");
          if (many) { var k = self.picked.indexOf(i); if (k < 0) self.picked.push(i); else self.picked.splice(k, 1); o.classList.toggle("picked", k < 0); }
          else { self.picked = [i]; self.remoteAnswer(); }
        };
      });
      var sb = $('[data-u="submit"]', self.wrap); if (sb) sb._enter = function () { self.remoteAnswer(); };
      var rb = $('[data-u="reveal"]', self.wrap); if (rb) rb._enter = function () { self.hostAct("reveal"); };
      nav.focus($(".opt.fo", self.wrap) || $(".btn", self.wrap));
    },
    remoteAnswer: function () {
      var self = this, q = self.qs[self.qi];
      if (self.revealed) return;
      var ok = sameSet(self.picked, q.answer);
      var left = Math.max(0, QTIME - (Date.now() - self.qStart) / 1000);
      if (ok) self.local.score += 500 + Math.round(500 * left / QTIME);
      var counts = q.options.map(function (o, i) { return self.picked.indexOf(i) >= 0 ? 1 : 0; });
      self.reveal({ qi: self.qi, reveal: { answer: q.answer, explain: q.explain, counts: counts }, you: { correct: ok } });
    },
    reveal: function (s) {
      var self = this, q = self.qs[s.qi], r = s.reveal || {};
      self.revealed = true; clearInterval(self.clock);
      if (self.qi !== s.qi) self.question(s.qi, null), self.revealed = true, clearInterval(self.clock);
      $$(".opt", self.wrap).forEach(function (o) {
        var i = +o.getAttribute("data-i"), right = (r.answer || []).indexOf(i) >= 0;
        o.classList.add(right ? "right" : "dim"); o.classList.remove("fo"); o.classList.remove("focused");
        if (self.mode === "phones") o.appendChild(h('<span class="cnt">' + ((r.counts || [])[i] || 0) + "</span>"));
      });
      var tm = $(".timer", self.wrap); if (tm) tm.innerHTML = "";
      var head = self.mode === "remote" ? '<div style="font-size:40px;font-weight:800;margin-bottom:14px;color:' + (s.you && s.you.correct ? "#4fd1c5" : "#ff8a73") + '">' + esc(s.you && s.you.correct ? t("correct") : t("wrong")) + "</div>" : "";
      var last = s.qi + 1 >= self.qs.length;
      var b = $(".btns", self.wrap);
      b.innerHTML = '<div class="btn primary fo" data-u="next">' + RTV.icon(last ? "check" : "next") + esc(last ? t("final") : t("next")) + "</div>";
      if (r.explain) b.parentNode.insertBefore(h('<div class="explain">' + head + esc(r.explain) + "</div>"), b);
      else if (head) b.parentNode.insertBefore(h('<div class="explain">' + head + "</div>"), b);
      $(".btn", b)._enter = function () {
        if (self.mode === "phones") self.hostAct(last ? "end" : "next");
        else if (last) self.final([{ name: t("you"), score: self.local.score }]);
        else self.question(s.qi + 1, null);
      };
      nav.focus($(".btn", b));
    },
    final: function (players) {
      var self = this;
      clearInterval(self.clock); clearInterval(self.poll);
      var sorted = players.slice().sort(function (a, b) { return b.score - a.score; });
      self.wrap.innerHTML = '<div class="k">' + esc(self.title) + "</div><h1>" + esc(t("final")) + '</h1><div class="board">' + (sorted.length ? sorted.slice(0, 8).map(function (p, i) {
        return '<div class="row' + (i === 0 ? " p1" : "") + '" style="animation-delay:' + (i * 0.12) + 's"><span class="pl">' + (i + 1) + "</span>" + esc(p.name) + '<span class="sc">' + p.score + "</span></div>";
      }).join("") : '<div class="empty">' + esc(t("waiting")) + "</div>") + '</div><div class="btns"><div class="btn primary fo" data-u="again">' + esc(t("again")) + '</div><div class="btn fo" data-u="back">' + esc(t("toCourse")) + "</div></div>";
      $('[data-u="again"]', self.wrap)._enter = function () { self.cleanup(); self.pickMode(); };
      $('[data-u="back"]', self.wrap)._enter = function () { RTV.router.back(); };
      nav.focus($(".btn", self.wrap));
      if (self.mode === "remote" || sorted.length) RTV.progress.set(self.c.id, "quiz" + self.p.m, { done: false, score: sorted.length ? sorted[0].score : 0 });
    },
    cleanup: function () { clearInterval(this.poll); clearInterval(this.clock); this.poll = null; this.state = null; this.plKey = null; },
    destroy: function () {
      var self = this;
      if (self.code && self.host) RTV.ajax("POST", "api/quiz/" + self.code + "/host", { host: self.host, action: "close" }, function () {});
      self.cleanup();
    }
  };
})();
