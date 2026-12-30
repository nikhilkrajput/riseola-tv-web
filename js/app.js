/* Riseola TV screens: home, subjects, lists, course page, search, settings, server setup. */
(function () {
  "use strict";
  var $ = RTV.$, $$ = RTV.$$, esc = RTV.esc, h = RTV.h, t = RTV.t, nav = RTV.nav, S = RTV.screens;

  // ---------------------------------------------------------------- data
  var courseCache = {};
  RTV.loadCatalog = function (done) {
    RTV.get("data/catalog.json", function (err, data) {
      if (err || !data) return done(err || new Error("no data"));
      RTV.cat = data;
      done(null, data);
    });
  };
  RTV.loadCourse = function (id, done) {
    if (courseCache[id]) return done(null, courseCache[id]);
    RTV.get("data/course/" + encodeURIComponent(id) + ".json", function (err, data) { if (!err && data) courseCache[id] = data; done(err, data); });
  };
  RTV.course = function (id) { return RTV.cat.courses[id]; };
  function shown(id) { var c = RTV.cat.courses[id]; return c && (RTV.settings.drafts || (c.k !== "pack" && !c.dr)); }
  function ids(list) { return list.filter(shown); }
  RTV.portal = function (sub) { for (var i = 0; i < RTV.cat.portals.length; i++) if (RTV.cat.portals[i].sub === sub) return RTV.cat.portals[i]; return null; };
  RTV.collection = function (id) { for (var i = 0; i < RTV.cat.collections.length; i++) if (RTV.cat.collections[i].id === id) return RTV.cat.collections[i]; return null; };

  // how far a course has got: fraction of lessons finished
  RTV.courseProgress = function (c) {
    var p = RTV.progress.course(c.id), done = 0, n = c.n || 1;
    RTV.each(p, function (v, k) { if (v.done && (c.k !== "orig" || /:video$/.test(k))) done++; });
    return Math.min(1, done / n);
  };

  // ---------------------------------------------------------------- building blocks
  function badgeOf(c) {
    if (c.k === "orig") return '<span class="badge watch">' + esc(t("bWatch")) + "</span>" + (c.ai ? '<span class="badge ai">' + esc(t("madeAI")) + "</span>" : "") + (c.dr ? '<span class="badge dr">' + esc(t("draftS")) + "</span>" : "");
    if (c.k === "pack") return '<span class="badge full">' + esc(t("bFull")) + "</span>";
    return '<span class="badge soon">' + esc(t("bSoon")) + "</span>";
  }
  RTV.cardHtml = function (c, extra) {
    var art = c.poster ? '<img loading="lazy" src="' + esc(RTV.url(c.poster)) + '" alt="">' : RTV.cover(c);
    var pr = RTV.courseProgress(c);
    return '<div class="card fo' + (extra || "") + '" data-cid="' + esc(c.id) + '"><div class="cv">' + art + '</div><div class="shade"></div>' + badgeOf(c) +
      (c.k !== "soon" ? '<div class="play"></div>' : "") + '<div class="tt">' + esc(c.t) + "</div>" +
      (pr > 0 ? '<div class="prog" style="width:' + Math.round(pr * 100) + '%"></div>' : "") + "</div>";
  };
  function wireCards(root, onFocus) {
    $$(".card[data-cid]", root).forEach(function (el) {
      var id = el.getAttribute("data-cid");
      el._enter = function () { RTV.router.go("course", { id: id }); };
      if (onFocus) el._onfocus = function () { onFocus(RTV.course(id)); };
    });
  }
  RTV.wireCards = wireCards;
  function metaLine(c) {
    var bits = ['<span class="pill">' + esc(c.lv || "") + "</span>"];
    if (c.k === "orig") { bits.push(c.n + " " + t("lessons")); if (c.mins) bits.push(c.mins + " " + t("min")); }
    else { if (c.wk) bits.push(c.wk + " " + t("weeks")); bits.push(c.n + " " + t("modules")); if (c.hrs) bits.push(c.hrs + " " + t("hours")); }
    var p = RTV.portal(c.p[0]); if (p) bits.push(esc(p.subject));
    return bits.join('<span class="dot"></span>');
  }
  RTV.metaLine = metaLine;
  function kickerOf(c) {
    if (c.k === "orig") return '<div class="kicker">' + esc(t(c.fr ? "kFrom" : "kOrig")) + "</div>";
    if (c.k === "pack") return '<div class="kicker teal">' + esc(t("kPack")) + "</div>";
    return '<div class="kicker gold">' + esc(t("kSoon")) + "</div>";
  }
  RTV.kickerOf = kickerOf;
  function tileHtml(o, cls) {
    return '<div class="tile fo ' + (cls || "") + '" ' + o.attr + '><div class="bg" style="background:' + RTV.hueBg(o.hue) + '"></div>' + RTV.icon(o.icon, "ic") +
      '<div class="nm">' + esc(o.name) + "</div>" + (o.hi ? '<div class="hi">' + esc(o.hi) + "</div>" : "") + '<div class="ct">' + esc(o.count) + "</div></div>";
  }
  function collTile(c) {
    var icons = { university: "book", skills: "flask", science: "leaf", music: "music", heritage: "book", future: "spark", family: "heart", work: "money", languages: "globe", farming: "leaf", society: "people" };
    return tileHtml({ attr: 'data-coll="' + c.id + '"', hue: c.hue, icon: icons[c.id] || "grid", name: RTV.settings.lang === "hi" ? c.t.hi : c.t.en, hi: RTV.settings.lang === "hi" ? c.t.en : c.t.hi, count: ids(c.c).length + " " + t("courses") });
  }
  function portalTile(p, cls) {
    return tileHtml({ attr: 'data-sub="' + p.sub + '"', hue: p.hue, icon: p.icon, name: p.subject, count: ids(p.c).length + " " + t("courses") }, cls);
  }
  function wireTiles(root, onFocus) {
    $$(".tile[data-coll]", root).forEach(function (el) {
      var id = el.getAttribute("data-coll");
      el._enter = function () { RTV.router.go("list", { coll: id }); };
      if (onFocus) el._onfocus = function () { var c = RTV.collection(id); onFocus({ tile: true, title: RTV.settings.lang === "hi" ? c.t.hi : c.t.en, sub: RTV.settings.lang === "hi" ? c.t.en : c.t.hi, hue: c.hue, n: ids(c.c).length, icon: "grid", id: "coll-" + id }); };
    });
    $$(".tile[data-sub]", root).forEach(function (el) {
      var sub = el.getAttribute("data-sub");
      el._enter = function () { RTV.router.go("list", { sub: sub }); };
      if (onFocus) el._onfocus = function () { var p = RTV.portal(sub); onFocus({ tile: true, title: p.subject, sub: p.hero, hue: p.hue, n: ids(p.c).length, icon: p.icon, id: "sub-" + sub, area: p.area }); };
    });
  }
  function ambient(hue) {
    var g1 = $("#ambient .g1"), g2 = $("#ambient .g2");
    if (!g1) return;
    g1.style.background = "radial-gradient(closest-side, hsla(" + hue + ",65%,32%,.6), hsla(" + hue + ",65%,32%,0))";
    g2.style.background = "radial-gradient(closest-side, hsla(" + ((hue + 160) % 360) + ",80%,55%,.16), hsla(" + ((hue + 160) % 360) + ",80%,55%,0))";
  }
  RTV.ambient = ambient;

  // ---------------------------------------------------------------- home
  S.home = {
    side: true,
    init: function (el) {
      var self = this, cat = RTV.cat;
      el.innerHTML = '<div class="hero"><div class="art"></div><div class="info"></div></div><div class="rails"><div class="vc" data-anchor="row"></div></div>';
      self.vc = $(".rails .vc", el);
      self.build();
      var first = $(".card", el) || $(".tile", el);
      if (first) { nav.focus(first); }
    },
    build: function () {
      var self = this, cat = RTV.cat, rails = [], i;
      var hist = RTV.history.list().filter(shown);
      if (hist.length) rails.push(rail(t("continueL"), hist.slice(0, 12)));
      var orig = ids(cat.featured).filter(function (id) { return cat.courses[id].k === "orig"; });
      var packs = ids(cat.featured).filter(function (id) { return cat.courses[id].k === "pack"; });
      rails.push(rail(t("origRail"), orig.slice(0, 20), orig.length + " " + t("courses"), orig.length > 20 ? '<div class="card more fo" data-seeall=""><div class="mo">' + esc(t("seeAll")) + "<small>" + orig.length + " " + t("courses") + "</small></div></div>" : ""));
      if (packs.length) rails.push(rail(t("packsRail"), packs, RTV.settings.drafts ? t("draft") : ""));
      rails.push('<div class="rail tiles" data-mem><h2>' + esc(t("collRail")) + '</h2><div class="view"><div class="hs">' + cat.collections.map(collTile).join("") + "</div></div></div>");
      for (i = 0; i < cat.collections.length; i++) {
        var c = cat.collections[i], list = ids(c.c);
        rails.push(rail(RTV.settings.lang === "hi" ? c.t.hi : c.t.en, list.slice(0, 14), list.length + " " + t("courses"), list.length > 14 ? '<div class="card more fo" data-seeall="' + c.id + '"><div class="mo">' + esc(t("seeAll")) + "<small>" + list.length + " " + t("courses") + "</small></div></div>" : ""));
      }
      rails.push('<div class="rail subjects" data-mem><h2>' + esc(t("subjRail")) + " <small>" + cat.portals.length + '</small></h2><div class="view"><div class="hs">' + cat.portals.map(function (p) { return portalTile(p, "sm"); }).join("") + "</div></div></div>");
      self.vc.innerHTML = rails.join("");
      var setHero = RTV.debounce(function (x) { self.hero(x); }, 160);
      wireCards(self.vc, setHero);
      wireTiles(self.vc, setHero);
      $$("[data-seeall]", self.vc).forEach(function (el) { el._enter = function () { var k = el.getAttribute("data-seeall"); if (k) RTV.router.go("list", { coll: k }); else RTV.router.go("originals"); }; });
      if (orig.length) self.hero(cat.courses[orig[0]]);
    },
    hero: function (c) {
      var el = this.el, art = $(".hero .art", el), info = $(".hero .info", el);
      if (!c || this.heroId === c.id) return;
      this.heroId = c.id;
      var layer = h('<div class="layer">' + (c.poster ? '<img src="' + esc(RTV.url(c.big || c.poster)) + '" alt="">' : c.tile ? '<div style="width:100%;height:100%;background:' + RTV.hueBg(c.hue, 18, 34) + '"></div>' : RTV.cover(c, { big: true, label: false })) + "</div>");
      art.appendChild(layer);
      setTimeout(function () { layer.classList.add("show"); }, 30);
      var olds = $$(".layer", art); for (var i = 0; i < olds.length - 2; i++) art.removeChild(olds[i]);
      setTimeout(function () { var l = $$(".layer", art); for (var j = 0; j < l.length - 1; j++) l[j].classList.remove("show"); }, 700);
      if (c.tile) {
        info.innerHTML = '<div class="kicker teal">' + esc(c.area || t("collections")) + "</div><h1>" + esc(c.title) + '</h1><div class="about">' + esc(c.sub || "") + '</div><div class="meta" style="margin-top:20px">' + c.n + " " + esc(t("courses")) + '</div><div class="hint"><b>OK</b> ' + esc(t("open")) + "</div>";
      } else {
        info.innerHTML = kickerOf(c) + "<h1>" + esc(c.t) + '</h1><div class="meta">' + metaLine(c) + '</div><div class="about">' + esc(c.a || c.st || "") + '</div><div class="hint"><b>OK</b> ' + esc(c.k === "soon" ? t("more") : t("watch")) + "</div>";
      }
      info.classList.remove("swap"); void info.offsetWidth; info.classList.add("swap");
      ambient(c.hue || 200);
    },
    resume: function () {
      // progress or history may have changed while away
      var hist = RTV.history.list().filter(shown);
      if (hist.join() !== this.histKey) {
        this.histKey = hist.join();
        var last = nav.cur && nav.cur.getAttribute && nav.cur.getAttribute("data-cid");
        this.build();
        var f = (last && $('.card[data-cid="' + last + '"]', this.el)) || $(".card", this.el);
        if (f) { this.lastFocus = f; }
      }
    }
  };
  function rail(title, list, small, tail) {
    if (!list.length) return "";
    return '<div class="rail" data-mem><h2>' + esc(title) + (small ? " <small>" + esc(small) + "</small>" : "") + '</h2><div class="view"><div class="hs">' +
      list.map(function (id) { return RTV.cardHtml(RTV.cat.courses[id]); }).join("") + (tail || "") + "</div></div></div>";
  }

  // ---------------------------------------------------------------- subjects
  S.subjects = {
    side: true,
    init: function (el) {
      var cat = RTV.cat, html = '<div class="page"><div class="vs"><div class="vc"><h1 class="title">' + esc(t("subjects")) + '</h1><div class="lead">' + cat.portals.length + " " + esc(t("subjects").toLowerCase()) + " · " + Object.keys(cat.courses).length + " " + esc(t("courses")) + "</div>";
      cat.areas.forEach(function (a) {
        var ps = cat.portals.filter(function (p) { return p.area === a; });
        html += '<div class="area"><h3>' + esc(a) + '</h3><div class="grid">' + ps.map(function (p) { return portalTile(p, "sm"); }).join("") + "</div></div>";
      });
      el.innerHTML = html + "</div></div></div>";
      wireTiles(el, function (x) { ambient(x.hue); });
    }
  };

  // ---------------------------------------------------------------- course lists: a portal, a collection, or the Originals
  S.list = {
    side: true,
    init: function (el, p) {
      var self = this, cat = RTV.cat, title, lead = "", note = "", kick = "", list, hue = 200;
      if (p.sub) { var po = RTV.portal(p.sub); title = po.subject; lead = po.hero; note = po.note; kick = po.area; list = po.c; hue = po.hue; self.menu = "subjects"; }
      else if (p.coll) { var co = RTV.collection(p.coll); title = RTV.settings.lang === "hi" ? co.t.hi : co.t.en; lead = (RTV.settings.lang === "hi" ? co.t.en : co.t.hi); kick = t("collections"); list = co.c; hue = co.hue; self.menu = "home"; }
      else { title = t("origRail"); kick = "Riseola TV"; lead = ""; list = cat.featured; hue = 205; self.menu = "originals"; }
      self.all = ids(list);
      self.filter = "all";
      el.innerHTML = '<div class="page"><div class="vs"><div class="vc"><div class="kicker teal">' + esc(kick) + '</div><h1 class="title">' + esc(title) + '</h1><div class="lead">' + esc(lead) + "</div>" +
        (note ? '<div class="note">' + esc(note) + "</div>" : "") + '<div class="chips" data-mem></div><div class="grid" data-mem></div></div></div></div>';
      ambient(hue);
      self.chips();
      self.grid();
      var f = $(".grid .card", el) || $(".chip", el); if (f) nav.focus(f);
    },
    chips: function () {
      var self = this, counts = { all: self.all.length, orig: 0, pack: 0, soon: 0 };
      self.all.forEach(function (id) { counts[RTV.cat.courses[id].k]++; });
      var defs = [["all", t("all")], ["orig", t("ready")], ["pack", t("bFull")], ["soon", t("soonF")]].filter(function (d) { return d[0] === "all" || counts[d[0]]; });
      var box = $(".chips", self.el);
      box.innerHTML = defs.map(function (d) { return '<div class="chip fo' + (self.filter === d[0] ? " on" : "") + '" data-f="' + d[0] + '">' + esc(d[1]) + " · " + counts[d[0]] + "</div>"; }).join("");
      $$(".chip", box).forEach(function (c) {
        c._enter = function () { self.filter = c.getAttribute("data-f"); $$(".chip", box).forEach(function (x) { x.classList.toggle("on", x === c); }); self.grid(); };
      });
    },
    grid: function () {
      var self = this, f = self.filter, list = self.all.filter(function (id) { return f === "all" || RTV.cat.courses[id].k === f; });
      var g = $(".grid", self.el);
      g.innerHTML = list.length ? list.map(function (id) { return RTV.cardHtml(RTV.cat.courses[id]); }).join("") : '<div class="empty">' + esc(t("noResults")) + "</div>";
      g._last = null;
      wireCards(g, function (c) { ambient(c.hue); });
    }
  };
  S.originals = { side: true, init: function (el, p) { S.list.init.call(this, el, {}); }, chips: S.list.chips, grid: S.list.grid };

  // ---------------------------------------------------------------- course page
  S.course = {
    side: false,
    init: function (el, p) {
      var self = this, c = RTV.course(p.id);
      self.c = c;
      el.innerHTML = '<div class="course"><div class="backdrop">' + (c.poster ? '<img src="' + esc(RTV.url(c.big || c.poster)) + '" alt="">' : RTV.cover(c, { big: true, label: false })) + '</div><div class="vs"><div class="vc"><div class="head">' +
        kickerOf(c) + "<h1>" + esc(c.t) + "</h1>" + (c.st ? '<div class="sub">' + esc(c.st) + "</div>" : "") + '<div class="meta">' + metaLine(c) + '</div><div class="about">' + esc(c.a) + '</div><div class="btns" data-mem><div class="spinner" style="position:relative;left:0;top:0"></div></div></div><div class="more"></div></div></div></div>';
      ambient(c.hue);
      RTV.loadCourse(c.id, function (err, d) {
        if (err || !d) { $(".btns", el).innerHTML = '<div class="btn fo first">' + esc(t("serverDown")) + "</div>"; nav.focus($(".btn", el)); return; }
        self.d = d; self.render(); self.focusFirst();
      });
    },
    focusFirst: function () { var b = $(".btns .btn", this.el); if (b) nav.focus(b); },
    resume: function () { if (this.d) { var keep = nav.cur && nav.cur.getAttribute("data-k"); this.render(); var f = (keep && $('[data-k="' + keep + '"]', this.el)) || $(".btns .btn", this.el); if (f) { this.lastFocus = f; } } },
    nextItem: function () {
      // the first thing not yet finished, in course order
      var d = this.d, c = this.c, i, j;
      for (i = 0; i < d.modules.length; i++) {
        var m = d.modules[i];
        if (d.kind === "orig") { if (m.media) { var pv = RTV.progress.get(c.id, "m" + i + ":video"); if (!pv || !pv.done) return { type: "video", m: i, resume: pv && pv.t }; } }
        else if (d.kind === "pack") {
          var ps = RTV.progress.get(c.id, "m" + i + ":slides"); if (!ps || !ps.done) return { type: "slides", m: i };
          for (j = 0; j < m.lessons.length; j++) { var pl = RTV.progress.get(c.id, "m" + i + ":l" + j); if (!pl || !pl.done) return { type: "read", m: i, l: j }; }
        }
      }
      return d.kind === "orig" ? { type: "video", m: 0, again: true } : d.kind === "pack" ? { type: "slides", m: 0, again: true } : null;
    },
    open: function (it) {
      var c = this.c, d = this.d;
      if (!it) return;
      if (it.type === "video") RTV.router.go("player", { id: c.id, m: it.m });
      else if (it.type === "slides") RTV.router.go("slides", { id: c.id, m: it.m });
      else if (it.type === "read") RTV.router.go("reader", { id: c.id, m: it.m, l: it.l || 0 });
      else if (it.type === "quiz") RTV.router.go("quiz", { id: c.id, m: it.m });
    },
    render: function () {
      var self = this, c = self.c, d = self.d, el = self.el, i, html = "";
      var any = false; RTV.each(RTV.progress.course(c.id), function () { any = true; });
      var nx = self.nextItem();
      var hasQuiz = d.modules.some(function (m) { return m.quiz && m.quiz.length; });
      var b = "";
      if (nx) b += '<div class="btn primary fo first" data-k="main">' + RTV.icon("play") + esc(any && !nx.again ? t("resume") : d.kind === "orig" ? t("watch") : t("start")) + "</div>";
      if (hasQuiz) b += '<div class="btn fo" data-k="quizall">' + RTV.icon("quiz") + esc(t("quizTitle")) + "</div>";
      if (!b) b = '<div class="btn fo first" data-k="outline">' + RTV.icon("list") + esc(t("outline")) + "</div>";
      $(".btns", el).innerHTML = b;
      var flag = "";
      if (d.kind === "pack") flag = '<div class="flag">' + RTV.icon("ai") + esc(t("draft")) + "</div>";
      if (d.note) flag += '<div class="flag">' + RTV.icon("info") + esc(d.note) + "</div>";
      if (d.ai && d.ai.madeWithAI) flag += '<div class="flag" style="color:#7fd8c8">' + RTV.icon("info") + esc(t("madeAI") + (d.ai.disclosure ? ": " + d.ai.disclosure : "")) + "</div>";
      if (d.draft) flag += '<div class="flag">' + RTV.icon("info") + esc(t("draft")) + "</div>";
      if (d.credits) flag += '<div class="flag" style="color:#8fa7b0">' + RTV.icon("info") + esc(d.credits) + "</div>";
      var old = $(".head .flags", el); if (old) old.parentNode.removeChild(old);
      $(".head", el).appendChild(h('<div class="flags">' + flag + "</div>"));

      if (d.outcomes && d.outcomes.length) html += '<div class="sect">' + esc(t("outcomes")) + '</div><div class="outcomes">' + d.outcomes.map(function (o) { return "<div>" + esc(o) + "</div>"; }).join("") + "</div>";
      html += '<div class="sect">' + esc(d.kind === "soon" ? t("outline") : t("lessonsT")) + "</div>";
      for (i = 0; i < d.modules.length; i++) html += self.modHtml(d.modules[i], i);
      if (d.project && d.project.title) html += '<div class="sect">' + esc(t("project")) + '</div><div class="mod fo" data-k="proj"><div class="num">★</div><h4>' + esc(d.project.title) + "</h4><p>" + esc(d.project.brief) + "</p></div>";
      if (d.sources && d.sources.length) {
        html += '<div class="sect">' + esc(t("reading")) + '</div><p style="font-size:24px;color:#8fa7b0;margin:-10px 0 20px">' + esc(t("readingNote")) + "</p>";
        d.sources.forEach(function (s, k) { html += '<div class="src fo" data-src="' + k + '" data-k="src' + k + '"><b>' + esc(s.title) + "</b>, " + esc(s.author) + ", " + s.year + "<small>" + esc(t("week")) + " " + s.week + " · " + esc(d.modules[s.week - 1] ? d.modules[s.week - 1].title : "") + "</small></div>"; });
      }
      $(".more", el).innerHTML = html;
      // actions
      var main = $('[data-k="main"]', el); if (main) main._enter = function () { self.open(self.nextItem()); };
      var qa = $('[data-k="quizall"]', el); if (qa) qa._enter = function () { RTV.router.go("quiz", { id: c.id, m: -1 }); };
      var ol = $('[data-k="outline"]', el); if (ol) ol._enter = function () { var f = $(".more .fo", el); if (f) nav.focus(f); };
      $$("[data-act]", el).forEach(function (x) {
        var a = x.getAttribute("data-act").split(":");
        x._enter = function () { self.open({ type: a[0], m: +a[1], l: +(a[2] || 0) }); };
      });
      $$("[data-src]", el).forEach(function (x) {
        x._enter = function () {
          var s = d.sources[+x.getAttribute("data-src")];
          var m = RTV.modal('<div class="qr">' + RTV.qr(s.url, 6) + "</div><h2>" + esc(t("openPhone")) + "</h2><p><b>" + esc(s.title) + "</b><br>" + esc(s.author) + ", " + s.year + '</p><p style="margin-top:16px">' + esc(t("scanToOpen")) + '</p><p style="font-size:22px;color:#6f8792;margin-top:10px">' + esc(s.url) + '</p><div class="btns"><div class="btn fo first">' + esc(t("back")) + "</div></div>");
          $(".btn", m)._enter = function () { RTV.closeModal(); };
        };
      });
    },
    modHtml: function (m, i) {
      var c = this.c, d = this.d, btns = "", sub = "", thumb = "", pct = 0, done = false, k = "m" + i;
      if (d.kind === "orig") {
        var pv = RTV.progress.get(c.id, k + ":video");
        if (m.media) {
          btns += '<div class="btn small fo" data-k="' + k + 'v" data-act="video:' + i + '">' + RTV.icon("play") + esc(t("watch")) + "</div>";
          sub = RTV.fmtTime(m.media.duration) + (m.media.film || (m.media.subs && m.media.subs.length) ? " · CC" : "");
          if (m.media.poster) thumb = '<div class="thumb"><img src="' + esc(RTV.url(m.media.poster)) + '" alt=""></div>';
          if (pv) { pct = pv.done ? 1 : (pv.t || 0) / (m.media.duration || 1); done = !!pv.done; }
        } else sub = t("noVideo");
        if (m.quiz && m.quiz.length) btns += '<div class="btn small fo" data-k="' + k + 'q" data-act="quiz:' + i + '">' + RTV.icon("quiz") + esc(t("takeQuiz")) + " · " + m.quiz.length + "</div>";
        (m.lessons || []).forEach(function (l, j) {
          var pl = RTV.progress.get(c.id, k + ":l" + j);
          btns += '<div class="btn small fo" data-k="' + k + "l" + j + '" data-act="read:' + i + ":" + j + '">' + RTV.icon(pl && pl.done ? "check" : "read") + esc(t("readLesson")) + " " + (j + 1) + "</div>";
        });
        var head = m.group && (i === 0 || d.modules[i - 1].group !== m.group) ? '<h3 class="grp">' + esc(m.group) + "</h3>" : "";
        if (m.synopsis) sub += (sub ? " · " : "") + m.synopsis;
        return head + '<div class="mod' + (thumb ? " has-thumb" : "") + (btns ? "" : " fo") + '" data-mem><div class="num' + (done ? " done" : "") + '">' + (done ? "✓" : i + 1) + "</div>" + thumb + "<h4>" + esc(m.title) + "</h4><p>" + esc(sub) + "</p>" + (btns ? '<div class="btns">' + btns + "</div>" : "") + (pct > 0 ? '<div class="bar"><i style="width:' + Math.round(pct * 100) + '%"></i></div>' : "") + "</div>";
      }
      if (d.kind === "pack") {
        var ps = RTV.progress.get(c.id, k + ":slides"), nd = ps && ps.done ? 1 : 0;
        btns += '<div class="btn small fo" data-k="' + k + 's" data-act="slides:' + i + '">' + RTV.icon("play") + esc(t("slides")) + "</div>";
        m.lessons.forEach(function (l, j) {
          var pl = RTV.progress.get(c.id, k + ":l" + j); if (pl && pl.done) nd++;
          btns += '<div class="btn small fo" data-k="' + k + "l" + j + '" data-act="read:' + i + ":" + j + '">' + RTV.icon("read") + esc(t("readLesson")) + " " + (j + 1) + "</div>";
        });
        if (m.quiz && m.quiz.length) btns += '<div class="btn small fo" data-k="' + k + 'q" data-act="quiz:' + i + '">' + RTV.icon("quiz") + esc(t("takeQuiz")) + " · " + m.quiz.length + "</div>";
        pct = nd / (1 + m.lessons.length); done = pct >= 1;
        return '<div class="mod" data-mem><div class="num' + (done ? " done" : "") + '">' + (done ? "✓" : (m.week || i + 1)) + "</div><h4>" + esc(m.title) + "</h4><p>" + esc(m.goal || "") + '</p><div class="btns">' + btns + "</div>" + (pct > 0 ? '<div class="bar"><i style="width:' + Math.round(pct * 100) + '%"></i></div>' : "") + "</div>";
      }
      return '<div class="mod fo" data-k="' + k + '"><div class="num">' + (i + 1) + "</div><h4>" + esc(m.title) + "</h4><p>" + esc(t("week")) + " " + (i + 1) + " · " + esc(t("kSoon")) + "</p></div>";
    }
  };

  // ---------------------------------------------------------------- search
  var KEYS = "abcdefghijklmnopqrstuvwxyz1234567890".split("");
  S.search = {
    side: true,
    init: function (el) {
      var self = this;
      self.q = "";
      el.innerHTML = '<div class="search"><div class="field"></div><div class="kb" data-mem>' + KEYS.map(function (k) { return '<div class="key fo" data-key="' + k + '">' + k + "</div>"; }).join("") +
        '<div class="key fo wide" data-key=" ">' + (RTV.settings.lang === "hi" ? "स्पेस" : "Space") + '</div><div class="key fo wide" data-key="del">⌫ ' + esc(t("del")) + '</div></div><div class="res"><div class="vc" data-mem></div></div></div>';
      $$(".key", el).forEach(function (k) {
        k._enter = function () { var v = k.getAttribute("data-key"); self.q = v === "del" ? self.q.slice(0, -1) : (self.q + v).slice(0, 40); self.update(); };
      });
      self.update();
      nav.focus($(".key", el));
    },
    onKey: function (c) {
      // a real keyboard (or the phone's remote app) types straight in
      if (c >= 65 && c <= 90) { this.q += String.fromCharCode(c + 32); this.update(); return true; }
      if (c >= 48 && c <= 57) { this.q += String.fromCharCode(c); this.update(); return true; }
      if (c === 32) { this.q += " "; this.update(); return true; }
      return false;
    },
    onBack: function () { if (this.q && nav.cur && nav.cur.classList.contains("key")) { this.q = this.q.slice(0, -1); this.update(); return true; } return false; },
    update: function () {
      var self = this, q = self.q.trim().toLowerCase(), el = self.el;
      $(".field", el).innerHTML = (self.q ? esc(self.q) : '<span class="ph">' + esc(t("typeToSearch")) + "</span>") + '<span class="caret"></span>';
      var res = $(".res .vc", el);
      if (!q) {
        var sug = ids(RTV.cat.featured).slice(0, 9);
        res.innerHTML = "<h3>" + esc(t("origRail")) + " · " + esc(t("packsRail")) + '</h3><div class="grid">' + sug.map(function (id) { return RTV.cardHtml(RTV.cat.courses[id]); }).join("") + "</div>";
      } else {
        var words = q.split(/\s+/), out = [];
        RTV.each(RTV.cat.courses, function (c) {
          if (!shown(c.id)) return;
          var hay = (c.t + " " + (c.st || "") + " " + (c.a || "") + " " + c.p.join(" ")).toLowerCase(), ok = true, score = 0;
          for (var i = 0; i < words.length; i++) { var at = hay.indexOf(words[i]); if (at < 0) { ok = false; break; } score += at < c.t.length ? 0 : 50; }
          if (c.t.toLowerCase().indexOf(q) === 0) score -= 100;
          score += { orig: 0, pack: 10, soon: 20 }[c.k];
          if (ok) out.push([score, c.id]);
        });
        out.sort(function (a, b) { return a[0] - b[0]; });
        res.innerHTML = out.length ? "<h3>" + out.length + " " + esc(t("courses")) + '</h3><div class="grid">' + out.slice(0, 30).map(function (x) { return RTV.cardHtml(RTV.cat.courses[x[1]]); }).join("") + "</div>" : '<div class="empty">' + esc(t("noResults")) + "</div>";
      }
      res._y = 0; res.style.transform = res.style.webkitTransform = "";
      res._last = null;
      wireCards(res, function (c) { ambient(c.hue); });
    }
  };

  // ---------------------------------------------------------------- settings
  S.settings = {
    side: true,
    init: function (el) { this.render(); },
    render: function () {
      var self = this, s = RTV.settings, el = self.el, cat = RTV.cat;
      function row(k, label, desc, val) { return '<div class="row fo" data-set="' + k + '"><div class="l">' + esc(label) + '</div><div class="d">' + esc(desc || "") + '</div><div class="v">' + esc(val) + "</div></div>"; }
      el.innerHTML = '<div class="page"><div class="vs"><div class="vc"><h1 class="title">' + esc(t("settings")) + '</h1><div class="set" style="margin-top:40px">' +
        row("lang", t("language"), "English / हिन्दी", t("langV")) +
        row("subs", t("subsS"), "", s.subs ? t("on") : t("off")) +
        row("readAloud", t("readAloud"), t("readAloudD"), s.readAloud ? t("on") : t("off")) +
        (cat.source.packs ? row("drafts", t("draftsS"), t("draftsD"), s.drafts ? t("on") : t("off")) : "") +
        (cat.isStatic && !RTV.packaged ? "" : row("server", t("server"), RTV.packaged ? "" : location.host, RTV.server() || location.host)) +
        row("clear", t("clear"), t("clearD"), "") +
        '</div><div class="about-box"><b>' + esc(t("about")) + "</b><br>Riseola TV brings Riseola's courses to the big screen: " + cat.portals.length + " subjects, " + Object.keys(cat.courses).length +
        " courses (" + (cat.source.originals + (cat.source.delivered || 0)) + " ready to watch, " + (cat.source.packs ? cat.source.packs + " AI-drafted full courses, " : "") + "the rest coming soon). Course data from Riseola (riseola.com). Fonts: Inter and Noto Sans Devanagari (SIL Open Font License). Video: hls.js (Apache 2.0). QR codes: qrcode-generator (MIT).<br>Catalogue " + esc(cat.version.slice(0, 16).replace("T", " ")) + "</div></div></div></div>";
      $$(".row", el).forEach(function (r) {
        var k = r.getAttribute("data-set");
        r._enter = function () {
          if (k === "lang") { s.lang = s.lang === "en" ? "hi" : "en"; RTV.saveSettings(); RTV.restart("settings"); return; }
          if (k === "server") { RTV.router.go("setup"); return; }
          if (k === "clear") { RTV.progress.clear(); RTV.toast(t("cleared")); return; }
          s[k] = !s[k]; RTV.saveSettings();
          if (k === "drafts") { RTV.restart("settings"); return; }
          self.render(); nav.focus($('[data-set="' + k + '"]', el));
        };
      });
      if (!nav.cur || !el.contains(nav.cur)) nav.focus($(".row", el));
    }
  };

  // ---------------------------------------------------------------- server setup (packaged TV apps)
  S.setup = {
    side: false,
    init: function (el) {
      var self = this;
      self.v = (RTV.store("server") || "").replace(/^https?:\/\//, "");
      var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", ":"];
      el.innerHTML = '<div class="page setup"><div class="vs"><div class="vc"><div style="width:120px;height:120px;margin-bottom:30px">' + RTV.logo() + '</div><h1 class="title">' + esc(t("setupT")) + '</h1><div class="lead">' + esc(t("setupL")) +
        '</div><div class="ipf"></div><div class="keys" data-mem>' + keys.map(function (k) { return '<div class="key fo" data-key="' + k + '">' + k + "</div>"; }).join("") +
        '<div class="key fo wide" data-key="del">⌫ ' + esc(t("del")) + '</div><div class="key fo wide" data-key="ok" style="background:#ff6b4a">' + esc(t("connect")) + '</div>' + (window.RTV_SERVER ? '<div class="key fo wide" data-key="online">' + esc(t("online")) + "</div>" : "") + '</div><div class="err"></div></div></div></div>';
      $$(".key", el).forEach(function (k) {
        k._enter = function () {
          var v = k.getAttribute("data-key");
          if (v === "del") self.v = self.v.slice(0, -1);
          else if (v === "ok") return self.connect();
          else if (v === "online") { RTV.store("server", ""); location.reload(); return; }
          else self.v = (self.v + v).slice(0, 40);
          self.show();
        };
      });
      self.show();
      nav.focus($(".key", el));
    },
    onKey: function (c) {
      if (c >= 48 && c <= 57) { this.v += String.fromCharCode(c); this.show(); return true; }
      if (c === 190 || c === 110) { this.v += "."; this.show(); return true; }
      return false;
    },
    show: function () { $(".ipf", this.el).innerHTML = esc(this.v || "192.168.1.20:4300") + '<span class="caret" style="display:inline-block;width:3px;height:48px;background:#ff6b4a;vertical-align:-8px;margin-left:4px"></span>'; },
    connect: function () {
      var self = this, v = self.v.trim();
      if (!v) return;
      if (!/:\d+$/.test(v)) v += ":4300";
      var url = "http://" + v;
      $(".err", self.el).textContent = "…";
      var x = new XMLHttpRequest();
      x.open("GET", url + "/api/info", true); x.timeout = 6000;
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if (x.status === 200) { RTV.store("server", url); location.reload(); }
        else $(".err", self.el).textContent = t("serverDown") + " (" + url + ")";
      };
      x.ontimeout = function () { $(".err", self.el).textContent = t("serverDown") + " (" + url + ")"; };
      x.send();
    }
  };

  // ---------------------------------------------------------------- start-up
  RTV.restart = function (screen) {
    RTV.router.stack.forEach(function (s) { if (s.destroy) s.destroy(); });
    RTV.router.stack.length = 0;
    $("#screens").innerHTML = "";
    RTV.buildSide();
    RTV.router.go("home");
    if (screen) RTV.router.go(screen);
  };
  function boot() {
    RTV.start();
    var splash = $("#splash");
    $(".msg", splash).textContent = "";
    if (RTV.packaged && !RTV.server()) { splash.classList.add("out"); RTV.buildSide(); RTV.router.go("setup"); setTimeout(function () { splash.style.display = "none"; }, 700); return; }
    RTV.loadCatalog(function (err) {
      if (err) {
        $(".msg", splash).innerHTML = esc(t("serverDown")) + (RTV.packaged ? "" : "");
        RTV.buildSide();
        splash.classList.add("out"); setTimeout(function () { splash.style.display = "none"; }, 700);
        RTV.router.go("setup");
        return;
      }
      RTV.restart();
      setTimeout(function () { splash.classList.add("out"); setTimeout(function () { splash.style.display = "none"; }, 700); }, 500);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
