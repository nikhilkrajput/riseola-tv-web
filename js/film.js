/* Riseola films on TV. A film is a set of drawn scenes with the time of every sentence, plus one voice recording.
   The recording is the clock; this file draws the picture for a given moment. Riseola's own code (vendor/film-draw.js)
   draws the scenes and plans the look of each film; the layout here is made for a 1920x1080 stage and old TV browsers. */
(function () {
  "use strict";
  var esc = RTV.esc, h = RTV.h, $ = RTV.$;
  var TV = /Web0S|webOS|Tizen|SMART-TV|SmartTV|BRAVIA|Android TV|AFT/i.test(navigator.userAgent);
  var THINK = 3.6;

  // the part of the stage a scene's layout gives to the picture: x, y, width, height
  var BOX = { wide: [130, 140, 1660, 750], side: [96, 160, 1230, 720], flip: [594, 160, 1230, 720], stage: [210, 150, 1500, 640] };

  function words(text) {
    return "<b>" + String(text).split(" ").map(function (w, n) { return '<i style="-webkit-animation-delay:' + n * 70 + "ms;animation-delay:" + n * 70 + 'ms">' + esc(w) + "</i>"; }).join(" ") + "</b>";
  }

  // el: the stage element; d: the film
  RTV.Film = function (el, d) {
    var D = window.RiseolaDraw;
    this.el = el; this.d = d; this.scenes = d.scenes; this.i = -1; this.html = ""; this.line = null; this.cardKey = "";
    this.plan = D.direct(d); this.thought = false; this.hold = false;
    var hue = Math.round(d.hue == null ? 177 : d.hue), k = this.plan.look;
    el.className = "film bd-" + k.backdrop + " fr-" + k.frame + " cut-" + k.cut + " ty-" + k.type + (TV ? " lite" : "");
    var v = { h: hue, h2: (hue + 50) % 360, h3: (hue + 34) % 360, h4: (hue + 68) % 360, hb: Math.round(205 + hue / 12), hn: Math.round(hue / 6 + 220), hp: (hue + 24) % 360 };
    for (var n in v) el.style.setProperty("--" + n, v[n]);
    el.innerHTML = '<div class="fback"></div><div class="fscene"></div><div class="fcards"></div><div class="fai">' + esc(RTV.t("madeAI")) + "</div>";
  };
  RTV.Film.prototype = {
    sceneAt: function (t) { for (var i = this.scenes.length - 1; i > 0; i--) if (t >= this.scenes[i].start0) return i; return 0; },
    begin: function () { // scene starts, worked out once: the end of one scene is the start of the next
      var at = 0; this.scenes.forEach(function (s) { s.start0 = s.start == null ? at : s.start; at = s.end; });
    },
    build: function (i) {
      var s = this.scenes[i], take = this.plan.takes[i], lay = take.layout, b = BOX[lay], ar = 640 / Number((s.vis && s.vis.h) || 330);
      var w = Math.min(b[2], b[3] * ar), hh = w / ar, x = b[0] + (b[2] - w) / 2, y = b[1] + (b[3] - hh) / 2;
      var old = $(".fscene", this.el), box = h('<div class="fscene lay-' + lay + '"><h3>' + esc(s.heading) + "</h3><ul>" +
        (s.points || []).map(function (p) { return "<li><span>" + esc(p) + "</span></li>"; }).join("") + '</ul><div class="fvis" style="left:' + Math.round(x) + "px;top:" + Math.round(y) + "px;width:" + Math.round(w) + "px;height:" + Math.round(hh) + 'px"><div class="cam ' + ["push", "drift", "pull"][i % 3] + '"><div class="cam-in"></div></div></div></div>');
      old.parentNode.replaceChild(box, old);
      this.box = box; this.i = i; this.html = ""; this.lis = RTV.$$("li", box); this.cam = null; this.camNow = "";
      this.starts = window.RiseolaDraw.stepStarts(s.points || [], s.start, s.end, s.cues);
    },
    shots: function (s, take) { // for a scene with a close shot: the times and places the camera goes to
      var D = window.RiseolaDraw, out = [], k, at, n;
      if (!take.close || TV || !s.vis || s.vis.kind !== "scene") return out;
      n = s.vis.frames.length; at = D.stepStarts(s.vis.frames.map(function (f) { return f.say || ""; }), s.start, s.end, s.cues);
      for (k = 1; k < n && out.length < 2; k++) {
        var a = at[k], z = at[k + 1] == null ? s.end : at[k + 1];
        if (z - a < 3 || (out.length && a - out[0][1] < 3)) continue;
        var m = D.closeShot(D.scenePicture(s.vis, a - 0.05, s.start, s.end, s.cues), D.scenePicture(s.vis, z - 0.05, s.start, s.end, s.cues));
        if (m) out.push([a + 0.3, Math.min(z - 0.6, a + 5.5), m]);
      }
      return out;
    },
    draw: function (t) {
      var D = window.RiseolaDraw, i = this.sceneAt(t), s = this.scenes[i], take = this.plan.takes[i], k, self = this;
      if (i !== this.i) this.build(i);
      var since = t - s.start;
      this.box.classList.toggle("open", take.layout === "wide" && since < 2.5);
      // the picture: only touched when it changes, so a slow TV has time to spare
      if (s.vis) {
        var pic = D.scenePicture(s.vis, t, s.start, s.end, s.cues);
        if (pic !== this.html) { this.html = pic; $(".cam-in", this.box).innerHTML = pic; }
      }
      // the points light up as they are spoken; the newest one is marked
      var now = -1;
      for (k = 0; k < this.lis.length; k++) { var from = k ? this.starts[k] : s.start + 2.6; if (t >= from && t < from + 3.4) now = k; }
      this.lis.forEach(function (li, n) { li.classList.toggle("lit", n === 0 || t >= self.starts[n]); li.classList.toggle("now", n === now); });
      if (!this.cam) this.cam = this.shots(s, take);
      var card = this.hold ? null : D.cardAt(take, t), move = "";
      if (!card) this.cam.forEach(function (c) { if (t >= c[0] && t < c[1]) move = c[2]; });
      if (move !== this.camNow) { this.camNow = move; $(".cam-in", this.box).style.transform = move; }
      this.card(card, take);
      return { cue: !this.hold && !card ? this.lineAt(s, t) : "" };
    },
    card: function (c, take) {
      var key = this.hold ? "hold" : c ? c.kind + c.from : "";
      if (key === this.cardKey) return;
      this.cardKey = key;
      var box = $(".fcards", this.el);
      if (this.hold) {
        var th = this.plan.think;
        box.innerHTML = '<div class="fcard hold ' + th.kind + '"><b>' + esc(th.text) + '</b><div class="think"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" style="-webkit-animation-duration:' + THINK + "s;animation-duration:" + THINK + 's"/></svg><span>' + esc(RTV.t("think")) + "</span></div></div>";
      } else box.innerHTML = c ? '<div class="fcard ' + c.kind + " on-" + take.layout + '">' + words(c.text) + "</div>" : "";
    },
    lineAt: function (s, t) {
      if (!s.cues || !s.cues.length) return "";
      var out = s.cues[0]; s.cues.forEach(function (c) { if (c[0] <= t + 0.05) out = c; });
      return String(out[2]);
    },
    // the one pause to think: true at the moment it begins
    thinkAt: function (t) { var th = this.plan.think; if (!th || this.thought || t < th.at - 0.12 || t > th.at + 0.5) return false; this.thought = true; this.hold = true; return true; },
    THINK: THINK
  };
})();
