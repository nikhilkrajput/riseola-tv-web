/* Riseola TV players: the video player (Originals), the slide lesson player (Riseola video scripts) and the reader. */
(function () {
  "use strict";
  var $ = RTV.$, $$ = RTV.$$, esc = RTV.esc, h = RTV.h, t = RTV.t, nav = RTV.nav, S = RTV.screens, K = RTV.K;

  function loadScript(src, name, done) {
    if (window[name]) return done();
    var s = document.createElement("script"); s.src = src; s.onload = function () { done(); }; s.onerror = function () { done(new Error("load")); };
    document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- video player
  S.player = {
    side: false,
    init: function (el, p) {
      var self = this;
      self.c = RTV.course(p.id); self.mi = p.m;
      el.classList.add("player");
      RTV.loadCourse(p.id, function (err, d) {
        if (err || !d) { RTV.toast(t("serverDown")); RTV.router.back(); return; }
        self.d = d;
        var media = d.modules[self.mi].media;
        if (media && media.film) { self.loadFilm(media); return; }
        if (!RTV.cat.isStatic) { self.setup(); return; }
        // public web copy: the streams live on another server, named in media.json (read each time, so it can move)
        RTV.get("media.json?t=" + Date.now(), function (e, m) {
          if (!el.parentNode) return;
          self.base = m && m.base ? m.base.replace(/\/+$/, "") : "";
          if (!self.base) { RTV.toast(t("streamDown")); RTV.router.back(); return; }
          self.setup();
        });
      });
    },
    // a drawn film (js/film.js): the scenes come with the catalogue, the voice is a sound file that also is the clock
    loadFilm: function (media) {
      var self = this, el = self.el;
      loadScript("vendor/film-draw.js", "RiseolaDraw", function (e) {
        if (e || !window.RiseolaDraw) { RTV.toast(t("noVideo")); RTV.router.back(); return; }
        RTV.get(media.film, function (er, f) {
          if (!el.parentNode || self.gone) return;
          if (er || !f || !f.scenes) { RTV.toast(t("serverDown")); RTV.router.back(); return; }
          self.filmData = f; self.setup();
        });
      });
    },
    drawFilm: function () {
      var self = this, v = self.v, f = self.film; if (!v || !f) return;
      var now = v.currentTime;
      if (!v.paused && f.thinkAt(now)) {
        v.pause();
        self.thinkT = setTimeout(function () { self.endThink(true); }, f.THINK * 1000);
      }
      var r = f.draw(now), line = RTV.settings.subs ? r.cue : "";
      if (line !== self.ccNow) { self.ccNow = line; $(".fcc span", self.el).textContent = line; }
      f.el.classList.toggle("still", v.paused);
    },
    endThink: function (play) { clearTimeout(this.thinkT); if (!this.film || !this.film.hold) return; this.film.hold = false; if (play) this.v.play(); },
    setup: function () {
      var self = this, el = self.el, m = self.d.modules[self.mi], media = m.media, fd = self.filmData;
      if (!media) { RTV.toast(t("noVideo")); RTV.router.back(); return; }
      self.key = "m" + self.mi + ":video";
      el.innerHTML = (fd ? '<audio preload="auto"></audio><div class="film"></div>' : '<video playsinline preload="auto"></video>') + '<div class="spinner"></div><div class="pov"><div class="top"><div class="k">' + esc(self.c.t) + "</div><h2>" + (self.mi + 1) + ". " + esc(m.title) +
        '</h2></div><div class="bottom"><div class="times"><span class="l">0:00</span><span class="r">' + RTV.fmtTime(media.duration) + '</span></div><div class="track"><div class="buf"></div><div class="pos"></div><div class="knob"></div></div><div class="ctl" data-mem>' +
        '<div class="rb fo" data-a="rw">' + RTV.icon("back10") + '</div><div class="rb big fo first" data-a="pp">' + RTV.icon("pause") + '</div><div class="rb fo" data-a="ff">' + RTV.icon("fwd10") + "</div>" +
        (fd || (media.subs && media.subs.length) ? '<div class="rb fo' + (RTV.settings.subs ? " on" : "") + '" data-a="cc">' + RTV.icon("cc") + "</div>" : "") +
        (self.mi + 1 < self.d.modules.length ? '<div class="rb fo" data-a="next">' + RTV.icon("next") + "</div>" : "") +
        (m.quiz && m.quiz.length ? '<div class="rb fo" data-a="quiz">' + RTV.icon("quiz") + "</div>" : "") +
        '<span class="lab"></span></div></div></div>' + (fd ? '<div class="fcc"><span></span></div>' : "");
      var v = self.v = $(fd ? "audio" : "video", el);
      if (fd) { self.film = new RTV.Film($(".film", el), fd); self.film.begin(); self.drawFilm(); self.drawer = setInterval(function () { self.drawFilm(); }, 90); }
      if (!fd && RTV.server()) v.crossOrigin = "anonymous";
      (media.subs || []).forEach(function (s, i) {
        var tr = document.createElement("track"); tr.kind = "subtitles"; tr.label = s.label; tr.srclang = s.lang; tr.src = RTV.url(s.src); if (i === 0 && RTV.settings.subs) tr["default"] = true; v.appendChild(tr);
      });
      var src = self.base ? self.base + "/" + media.hls : RTV.url(media.hls);
      var native = v.canPlayType("application/vnd.apple.mpegurl") || v.canPlayType("application/x-mpegURL");
      var go = function () {
        var saved = RTV.progress.get(self.c.id, self.key);
        var startAt = saved && !saved.done && saved.t > 15 && saved.t < media.duration - 20 ? saved.t : 0;
        if (startAt) { v.addEventListener("loadedmetadata", function once() { v.removeEventListener("loadedmetadata", once); try { v.currentTime = startAt; } catch (e) {} RTV.toast(t("resumed") + " " + RTV.fmtTime(startAt)); }); }
        var pr = v.play(); if (pr && pr["catch"]) pr["catch"](function () {});
      };
      if (fd) { v.src = RTV.url(fd.audio); go(); }
      else if (native && !window.MediaSource) { v.src = src; go(); }
      else if (native && /Web0S|webOS|Tizen|SMART-TV/i.test(navigator.userAgent)) { v.src = src; go(); }
      else {
        loadScript("vendor/hls.min.js", "Hls", function () {
          if (window.Hls && Hls.isSupported()) { self.hls = new Hls({ maxBufferLength: 30 }); self.hls.loadSource(src); self.hls.attachMedia(v); self.hls.on(Hls.Events.MANIFEST_PARSED, go);
            self.hls.on(Hls.Events.ERROR, function (ev, x) { if (!x.fatal) return; $(".spinner", el).style.display = "none"; RTV.toast(t("streamDown")); if (!v.currentTime && el.parentNode && RTV.router.top() === self) RTV.router.back(); });
          }
          else { v.src = src; go(); }
        });
      }
      v.addEventListener("waiting", function () { $(".spinner", el).style.display = ""; });
      v.addEventListener("playing", function () { $(".spinner", el).style.display = "none"; self.ppIcon(); });
      v.addEventListener("pause", function () { if (self.film && self.film.hold) return; self.ppIcon(); self.show(); });
      v.addEventListener("timeupdate", function () { self.tick(); });
      v.addEventListener("ended", function () { self.save(true); self.ended(); });
      v.addEventListener("error", function () { $(".spinner", el).style.display = "none"; RTV.toast(t(fd ? "streamDown" : "noVideo")); });
      self.subsMode();
      $$(".rb", el).forEach(function (b) { b._enter = function () { self.act(b.getAttribute("data-a")); }; });
      nav.focus($(".rb.first", el));
      self.show();
      self.saver = setInterval(function () { self.save(false); }, 5000);
    },
    subsMode: function () {
      var tr = this.v && this.v.textTracks; if (!tr) return;
      for (var i = 0; i < tr.length; i++) {
        tr[i].mode = i === 0 && RTV.settings.subs ? "showing" : "hidden";
        // lift captions off the bottom edge (TV overscan)
        tr[i].oncuechange = function () { var c = this.activeCues; for (var k = 0; c && k < c.length; k++) { try { if (c[k].line === "auto") c[k].line = -3; } catch (e) {} } };
      }
    },
    ppIcon: function () { var b = $('[data-a="pp"]', this.el); if (b) b.innerHTML = RTV.icon(this.v.paused ? "play" : "pause"); },
    tick: function () {
      var v = this.v, d = v.duration || (this.d.modules[this.mi].media.duration), el = this.el;
      var f = d ? v.currentTime / d : 0;
      $(".pos", el).style.width = (f * 100) + "%"; $(".knob", el).style.left = (f * 100) + "%";
      $(".times .l", el).textContent = RTV.fmtTime(v.currentTime);
      try { if (v.buffered.length) $(".buf", el).style.width = (v.buffered.end(v.buffered.length - 1) / d * 100) + "%"; } catch (e) {}
    },
    save: function (done) {
      var v = this.v; if (!v || !this.c) return;
      var d = v.duration || 0, prev = RTV.progress.get(this.c.id, this.key) || {};
      if (!done && v.currentTime < 3) return;
      RTV.progress.set(this.c.id, this.key, { t: v.currentTime, d: d, done: done || prev.done || (d && v.currentTime > d - 20) });
    },
    show: function () {
      var self = this, ov = $(".pov", self.el); if (!ov) return;
      ov.classList.remove("hide");
      clearTimeout(self.hideT);
      self.hideT = setTimeout(function () { if (self.v && !self.v.paused && !$(".upnext", self.el)) ov.classList.add("hide"); }, 4500);
    },
    hidden: function () { var ov = $(".pov", this.el); return ov && ov.classList.contains("hide"); },
    seek: function (dt) { var v = this.v; this.endThink(true); try { v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + dt)); } catch (e) {} this.show(); },
    act: function (a) {
      var self = this, v = self.v;
      if (a === "pp") { if (self.film && self.film.hold) self.endThink(true); else if (v.paused) v.play(); else v.pause(); }
      else if (a === "rw") self.seek(-10);
      else if (a === "ff") self.seek(10);
      else if (a === "cc") { RTV.settings.subs = !RTV.settings.subs; RTV.saveSettings(); self.subsMode(); $('[data-a="cc"]', self.el).classList.toggle("on", RTV.settings.subs); }
      else if (a === "next") self.playNext();
      else if (a === "quiz") { v.pause(); RTV.router.go("quiz", { id: self.c.id, m: self.mi }, true); }
      self.show();
    },
    playNext: function () { var p = { id: this.c.id, m: this.mi + 1 }; this.save(false); RTV.router.go("player", p, true); },
    ended: function () {
      var self = this, el = self.el, d = self.d, m = d.modules[self.mi], nxt = d.modules[self.mi + 1];
      self.show();
      var box = h('<div class="upnext" data-mem><div class="k">' + esc(nxt ? t("upNext") : t("ended")) + "</div><h3>" + esc(nxt ? nxt.title : self.c.t) + '</h3><div class="btns" style="margin-top:0"></div></div>');
      var b = $(".btns", box);
      if (nxt && nxt.media) b.appendChild(h('<div class="btn small primary fo" data-u="next">' + RTV.icon("play") + esc(t("playNext")) + ' <span class="cd"></span></div>'));
      if (m.quiz && m.quiz.length) b.appendChild(h('<div class="btn small fo" data-u="quiz">' + RTV.icon("quiz") + esc(t("takeQuiz")) + "</div>"));
      b.appendChild(h('<div class="btn small fo" data-u="back">' + esc(t("back")) + "</div>"));
      el.appendChild(box);
      $$(".btn", box).forEach(function (x) {
        x._enter = function () {
          clearInterval(self.cd);
          var u = x.getAttribute("data-u");
          if (u === "next") self.playNext(); else if (u === "quiz") RTV.router.go("quiz", { id: self.c.id, m: self.mi }, true); else RTV.router.back();
        };
      });
      nav.focus($(".btn", box));
      if (nxt && nxt.media) {
        var n = 10, cd = $(".cd", box);
        cd.textContent = "(" + n + ")";
        self.cd = setInterval(function () { n--; cd.textContent = "(" + n + ")"; if (n <= 0) { clearInterval(self.cd); self.playNext(); } }, 1000);
      }
    },
    onKey: function (c) {
      var self = this, v = self.v; if (!v) return false;
      var mk = RTV.media(c);
      if (mk === "play") { self.endThink(false); v.play(); self.show(); return true; }
      if (mk === "pause") { v.pause(); return true; }
      if (mk === "playpause") { self.act("pp"); return true; }
      if (mk === "ff") { self.seek(30); return true; }
      if (mk === "rw") { self.seek(-30); return true; }
      if (mk === "stop") { RTV.router.back(); return true; }
      if (self.cd && (c === K.LEFT || c === K.RIGHT || c === K.UP || c === K.DOWN)) { clearInterval(self.cd); self.cd = null; var cdel = $(".cd", self.el); if (cdel) cdel.textContent = ""; }
      if (self.hidden() && !$(".upnext", self.el)) {
        // with the controls hidden: left/right jump, OK pauses, up/down show the controls
        if (c === K.LEFT) { self.seek(-10); return true; }
        if (c === K.RIGHT) { self.seek(10); return true; }
        if (c === K.ENTER) { self.act("pp"); return true; }
        self.show(); return true;
      }
      self.show();
      return false;
    },
    onBack: function () { if (!this.hidden() && this.v && !this.v.paused && !$(".upnext", this.el)) { $(".pov", this.el).classList.add("hide"); return true; } return false; },
    pause: function () { if (this.v) this.v.pause(); },
    destroy: function () {
      this.save(false); this.gone = true;
      clearInterval(this.drawer); clearTimeout(this.thinkT);
      clearInterval(this.saver); clearInterval(this.cd); clearTimeout(this.hideT);
      if (this.hls) { try { this.hls.destroy(); } catch (e) {} }
      if (this.v) { try { this.v.pause(); this.v.removeAttribute("src"); this.v.load(); } catch (e) {} }
    }
  };

  // ---------------------------------------------------------------- slide lessons
  // Riseola writes a video script for every module: three or four scenes, each with a heading, two to four points
  // and the narration. On TV we play it as an animated slide lesson, with the narration as captions
  // (and spoken by the TV's own voice, when it has one and the setting is on).
  // Riseola's "visual" notes describe the picture; code inside them is set in a code font
  function visualHtml(v) {
    return esc(v).replace(/(&lt;[^&]*?&gt;[^&]*?&lt;\/[a-z0-9]+&gt;|\b[a-z_][a-z0-9_]*\([^)]*\)|[a-z0-9#.]+ \{[^}]*\}|\b[a-z_]+ (?:[=!<>]=|[<>]) [^ ,.]+)/gi, '<code>$1</code>');
  }
  function sentences(s) { return String(s).match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [s]; }
  function wordsOf(s) { return String(s).split(/\s+/).filter(Boolean).length; }
  S.slides = {
    side: false,
    noFocus: true,
    init: function (el, p) {
      var self = this;
      self.c = RTV.course(p.id); self.mi = p.m; self.si = 0; self.paused = false;
      el.classList.add("slides");
      RTV.loadCourse(p.id, function (err, d) {
        self.d = d; self.mod = d.modules[self.mi]; self.scenes = (self.mod.video && self.mod.video.scenes) || [];
        if (!self.scenes.length) { RTV.router.back(); return; }
        el.innerHTML = '<div class="sbg">' + RTV.cover(self.c, { big: true, label: false }) + '</div><div class="segs">' + self.scenes.map(function () { return "<i><b></b></i>"; }).join("") + '</div><div class="lbl"></div><div class="ai">' + RTV.icon("ai") + esc(t("madeAI")) + " · " + esc(t("draft")) + '</div><div class="scene"></div><div class="vis"></div><div class="cap"><span></span></div><div class="keys">' + esc(t("keysSlides")) + "</div>";
        var w = Math.floor((1680 - 10 * self.scenes.length) / self.scenes.length);
        $$(".segs i", el).forEach(function (i) { i.style.width = w + "px"; });
        self.show(0);
      });
    },
    show: function (i) {
      var self = this, el = self.el, sc = self.scenes[i];
      self.si = i; self.stopVoice(); clearTimeout(self.tmr); clearInterval(self.bar);
      $$(".segs i", el).forEach(function (s, k) { s.classList.toggle("done", k < i); $("b", s).style.width = k < i ? "100%" : "0"; });
      $(".lbl", el).textContent = (self.mod.week ? t("week") + " " + self.mod.week + " · " : "") + (self.mod.video.title || self.mod.title);
      $(".scene", el).innerHTML = "<h2>" + esc(sc.heading) + "</h2><ul>" + sc.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>";
      $(".vis", el).innerHTML = sc.visual ? '<div class="card-v">' + RTV.icon(self.c.ic || "book", "vi") + '<div class="vk">' + esc(t("onScreen")) + "</div><p>" + visualHtml(sc.visual) + "</p></div>" : "";
      self.sent = sentences(sc.narration); self.sentI = 0;
      var total = Math.max(8, wordsOf(sc.narration) / 2.5 + 1.5);
      self.total = total; self.elapsed = 0;
      var lis = $$(".scene li", el);
      lis.forEach(function (li, k) { setTimeout(function () { if (self.si === i) li.classList.add("in"); }, 500 + k * Math.min(2200, total * 1000 / (lis.length + 1))); });
      self.caption();
      self.speak(sc.narration);
      var last = Date.now();
      self.bar = setInterval(function () {
        var now = Date.now(); if (!self.paused) self.elapsed += (now - last) / 1000; last = now;
        var f = Math.min(1, self.elapsed / self.total);
        var seg = $$(".segs i", el)[i]; if (seg) $("b", seg).style.width = (f * 100) + "%";
        // captions follow the narration, sentence by sentence, in proportion to their length
        var acc = 0, all = wordsOf(sc.narration) || 1;
        for (var k = 0; k < self.sent.length; k++) { acc += wordsOf(self.sent[k]) / all; if (f < acc) break; }
        if (k !== self.sentI && k < self.sent.length) { self.sentI = k; self.caption(); }
        if (!self.voice && f >= 1) self.next();
      }, 200);
    },
    caption: function () { $(".cap span", this.el).textContent = this.sent[this.sentI] || ""; },
    speak: function (text) {
      var self = this; self.voice = false;
      if (!RTV.settings.readAloud || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try {
        var u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.lang = "en-IN";
        u.onend = function () { if (self.voice && !self.paused) { self.voice = false; self.elapsed = self.total; } };
        speechSynthesis.speak(u); self.voice = true;
      } catch (e) { self.voice = false; }
    },
    stopVoice: function () { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} this.voice = false; },
    next: function () {
      clearInterval(this.bar);
      if (this.si + 1 < this.scenes.length) this.show(this.si + 1);
      else { RTV.progress.set(this.c.id, "m" + this.mi + ":slides", { done: true }); this.finish(); }
    },
    finish: function () {
      var self = this, m = self.mod;
      self.stopVoice();
      var mm = RTV.modal("<h2>" + esc(m.title) + "</h2><p>" + esc(m.goal || "") + '</p><div class="btns"></div>');
      var b = $(".btns", mm);
      if (m.lessons && m.lessons.length) b.appendChild(h('<div class="btn primary fo" data-u="read">' + RTV.icon("read") + esc(t("readLesson")) + " 1</div>"));
      if (m.quiz && m.quiz.length) b.appendChild(h('<div class="btn fo" data-u="quiz">' + RTV.icon("quiz") + esc(t("takeQuiz")) + "</div>"));
      b.appendChild(h('<div class="btn fo" data-u="back">' + esc(t("back")) + "</div>"));
      $$(".btn", mm).forEach(function (x) {
        x._enter = function () {
          var u = x.getAttribute("data-u"); RTV.closeModal();
          if (u === "read") RTV.router.go("reader", { id: self.c.id, m: self.mi, l: 0 }, true);
          else if (u === "quiz") RTV.router.go("quiz", { id: self.c.id, m: self.mi }, true);
          else RTV.router.back();
        };
      });
      nav.focus($(".btn", mm));
    },
    togglePause: function () {
      this.paused = !this.paused;
      var p = $(".paused", this.el);
      if (this.paused) { if (!p) this.el.appendChild(h('<div class="paused"></div>')); try { speechSynthesis.pause(); } catch (e) {} }
      else { if (p) p.parentNode.removeChild(p); try { speechSynthesis.resume(); } catch (e) {} }
    },
    onKey: function (c) {
      if (!this.scenes) return true;
      var mk = RTV.media(c);
      if (c === K.ENTER || mk === "playpause" || mk === "play" || mk === "pause") { this.togglePause(); return true; }
      if (c === K.RIGHT || mk === "ff") { this.next(); return true; }
      if (c === K.LEFT || mk === "rw") { this.show(Math.max(0, this.si - 1)); return true; }
      return true;
    },
    destroy: function () { clearInterval(this.bar); clearTimeout(this.tmr); this.stopVoice(); }
  };

  // ---------------------------------------------------------------- reader: lesson text, large and calm
  function md(src) {
    // a small Markdown subset: headings, paragraphs, lists, code, quotes, tables, bold, italics, inline code, links
    var lines = String(src).replace(/\r/g, "").split("\n"), out = [], i = 0, para = [];
    function inline(s) {
      return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1");
    }
    function flush() { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } }
    while (i < lines.length) {
      var l = lines[i];
      if (/^```/.test(l)) { flush(); var code = [], pic = /^```visual/.test(l); i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); i++; if (pic) { out.push(visual(code.join("\n"))); continue; } out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>"); continue; }
      var m;
      if ((m = /^(#{1,4})\s+(.*)/.exec(l))) { flush(); out.push("<h" + Math.min(3, m[1].length + 1) + ">" + inline(m[2]) + "</h" + Math.min(3, m[1].length + 1) + ">"); i++; continue; }
      if (/^\s*[-*]\s+/.test(l)) { flush(); var ul = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) ul.push("<li>" + inline(lines[i++].replace(/^\s*[-*]\s+/, "")) + "</li>"); out.push("<ul>" + ul.join("") + "</ul>"); continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { flush(); var ol = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) ol.push("<li>" + inline(lines[i++].replace(/^\s*\d+[.)]\s+/, "")) + "</li>"); out.push("<ol>" + ol.join("") + "</ol>"); continue; }
      if (/^>\s?/.test(l)) { flush(); var q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, "")); out.push("<blockquote>" + inline(q.join(" ")) + "</blockquote>"); continue; }
      if (/^\|.*\|\s*$/.test(l)) {
        flush(); var rows = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
        out.push("<table>" + rows.filter(function (r) { return !/^\|[\s:|-]+\|\s*$/.test(r); }).map(function (r, k) {
          var cells = r.replace(/^\||\|\s*$/g, "").split("|"); return "<tr>" + cells.map(function (c) { return (k ? "<td>" : "<th>") + inline(c.trim()) + (k ? "</td>" : "</th>"); }).join("") + "</tr>";
        }).join("") + "</table>");
        continue;
      }
      if (!l.trim()) { flush(); i++; continue; }
      para.push(l.trim()); i++;
    }
    flush();
    return out.join("");
  }
  // a drawn picture inside a lesson (Riseola's visual blocks); a choice or a picture hunt is written out, as a TV has no pointer
  var pics = [];
  function visual(json) {
    var D = window.RiseolaDraw, v, more = "", k; if (!D) return "";
    try { v = JSON.parse(json); } catch (e) { return ""; }
    if (v.type === "figure") return "";
    if (v.type === "scenario") {
      var seen = {}, walk = function (key, deep) {
        var n = v.nodes[key]; if (!n || seen[key] || deep > 3) return ""; seen[key] = 1;
        return "<p>" + (n.who ? "<strong>" + esc(n.who) + ":</strong> " : "") + esc(n.text) + "</p>" + (n.choices ? "<ul>" + n.choices.map(function (c) { return "<li><strong>" + esc(c.label) + "</strong>" + walk(c.to, deep + 1) + "</li>"; }).join("") + "</ul>" : "");
      };
      return '<div class="vis scn">' + (v.title ? "<h4>" + esc(v.title) + "</h4>" : "") + walk(v.start, 0) + "</div>";
    }
    if (v.type === "spot") more = "<p>" + esc(v.task) + "</p><ol>" + v.spots.map(function (s) { return "<li><strong>" + esc(s.label) + ":</strong> " + esc(s.why) + "</li>"; }).join("") + "</ol>";
    try { k = D.pictureOf(v, 0); } catch (e) { return ""; }
    var lab = v.type === "sim" && v.kind === "lab", moves = (v.type === "animation" && v.kind === "scene") || (lab && v.play);
    if (moves || lab) pics.push(v);
    return '<div class="vis"' + (moves || lab ? ' data-pic="' + (pics.length - 1) + '"' : "") + ">" + (v.title ? "<h4>" + esc(v.title) + "</h4>" : "") + '<div class="pic">' + k + "</div>" + (moves || lab ? '<div class="say">' + (lab ? esc(D.labSim(v, D.defaults(v)).read) : "") + "</div>" : "") + (v.caption ? '<div class="capt">' + esc(v.caption) + "</div>" : "") + more + "</div>";
  }
  // moves the pictures that are on screen: a scene step by step, an experiment along its own time
  function playPics(root, n) {
    var D = window.RiseolaDraw; if (!D) return;
    $$("[data-pic]", root).forEach(function (el) {
      var b = el.getBoundingClientRect(); if (b.bottom < 0 || b.top > window.innerHeight) return;
      var v = pics[+el.getAttribute("data-pic")], html, say;
      if (v.type === "animation") { if (n % 7) return; el._k = el._k == null ? 0 : (el._k + 1) % v.frames.length; html = D.pictureOf(v, el._k * D.SUB + D.SUB - 1); say = v.frames[el._k].say; }
      else if (v.play) { el._k = el._k == null ? 0 : (el._k + 1) % 20; var p = D.defaults(v); p.t = v.play.to * Math.min(1, el._k / 15); html = D.pictureOf(v, 0, p); say = D.labSim(v, p).read; }
      else return;
      $(".pic", el).innerHTML = html; $(".say", el).textContent = say || "";
    });
  }
  RTV.md = md;
  S.reader = {
    side: false,
    noFocus: true,
    init: function (el, p) {
      var self = this;
      self.c = RTV.course(p.id); self.mi = p.m; self.li = p.l || 0;
      el.classList.add("reader");
      RTV.loadCourse(p.id, function (err, d) {
        self.d = d;
        if (!d.modules[self.mi].lessons.some(function (l) { return l.body.indexOf("```visual") >= 0; })) return self.render();
        loadScript("vendor/film-draw.js", "RiseolaDraw", function () { if (!self.gone) { self.render(); var n = 0; self.mover = setInterval(function () { playPics(self.el, n++); }, 500); } });
      });
    },
    render: function () {
      var self = this, m = self.d.modules[self.mi], l = m.lessons[self.li], el = self.el;
      pics = [];
      el.innerHTML = '<div class="vs"><div class="vc"><div class="col"><div class="k">' + esc(self.c.t) + " · " + esc(m.title) + " · " + esc(t("readLesson")) + " " + (self.li + 1) + "/" + m.lessons.length + (l.minutes ? " · " + l.minutes + " " + esc(t("min")) : "") +
        "</div><h1>" + esc(l.title) + '</h1><div class="body">' + md(l.body) + '</div><div class="foot btns"></div></div></div></div><div class="scrollhint"></div><div class="keys" style="position:absolute;right:120px;bottom:26px;font-size:20px;color:#6f8792">' + esc(t("keysRead")) + "</div>";
      var foot = $(".foot", el), nextL = self.li + 1 < m.lessons.length;
      if (nextL) foot.appendChild(h('<div class="btn primary fo" data-u="next">' + RTV.icon("read") + esc(t("readLesson")) + " " + (self.li + 2) + "</div>"));
      if (m.quiz && m.quiz.length) foot.appendChild(h('<div class="btn fo' + (nextL ? "" : " primary") + '" data-u="quiz">' + RTV.icon("quiz") + esc(t("takeQuiz")) + "</div>"));
      foot.appendChild(h('<div class="btn fo" data-u="back">' + esc(t("back")) + "</div>"));
      $$(".btn", foot).forEach(function (x) {
        x._enter = function () {
          var u = x.getAttribute("data-u");
          if (u === "next") { self.li++; self.render(); }
          else if (u === "quiz") RTV.router.go("quiz", { id: self.c.id, m: self.mi }, true);
          else RTV.router.back();
        };
      });
      self.vc = $(".vc", el); self.atEnd = false;
      nav.cur = null;
      RTV.progress.set(self.c.id, "m" + self.mi + ":l" + self.li, { done: true });
    },
    onKey: function (c) {
      var self = this; if (!self.vc) return true;
      var view = self.vc.parentNode.clientHeight, max = Math.max(0, self.vc.scrollHeight - view + 60), y = -(self.vc._y || 0);
      if (c === K.DOWN) {
        if (y >= max - 2) { if (!nav.cur) nav.focus($(".foot .btn", self.el)); else nav.move("down"); return true; }
        RTV.nav.scrollBy(self.vc, 260); return true;
      }
      if (c === K.UP) {
        if (nav.cur) { nav.cur.classList.remove("focused"); nav.cur = null; }
        RTV.nav.scrollBy(self.vc, -260); return true;
      }
      if (!nav.cur && c === K.RIGHT) { var m = self.d.modules[self.mi]; if (self.li + 1 < m.lessons.length) { self.li++; self.render(); } return true; }
      if (!nav.cur && c === K.LEFT) { if (self.li > 0) { self.li--; self.render(); } return true; }
      if (!nav.cur && c === K.ENTER) { RTV.nav.scrollBy(self.vc, 600); return true; }
      return false;
    },
    destroy: function () { this.gone = true; clearInterval(this.mover); }
  };
})();
