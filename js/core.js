/* Riseola TV core: helpers, data, words, icons, covers, the remote-control focus engine and the screen stack.
   Plain ES5 on purpose: it must run on LG webOS 4+ (Chromium 53), Samsung Tizen 4+ and Android TV WebViews. */
var RTV = window.RTV || {};
window.RTV = RTV;

(function () {
  "use strict";

  // ---------------------------------------------------------------- small helpers
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild || d.firstChild; }
  function each(o, fn) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) fn(o[k], k); }
  function fmtTime(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60), x = s % 60, hr = Math.floor(m / 60);
    if (hr) return hr + ":" + (m % 60 < 10 ? "0" : "") + (m % 60) + ":" + (x < 10 ? "0" : "") + x;
    return m + ":" + (x < 10 ? "0" : "") + x;
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, me = this; clearTimeout(t); t = setTimeout(function () { fn.apply(me, a); }, ms); }; }
  RTV.$ = $; RTV.$$ = $$; RTV.esc = esc; RTV.h = h; RTV.each = each; RTV.fmtTime = fmtTime; RTV.debounce = debounce;

  // ---------------------------------------------------------------- server and storage
  function store(k, v) {
    try {
      if (arguments.length === 1) { var s = localStorage.getItem("rtv." + k); return s ? JSON.parse(s) : null; }
      localStorage.setItem("rtv." + k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  RTV.store = store;
  // The app is either served by the Riseola TV server (relative URLs) or packaged on the TV (file://),
  // in which case it talks to the server address saved at setup.
  RTV.packaged = location.protocol === "file:" || location.protocol === "app:";
  RTV.server = function () {
    var s = store("server") || window.RTV_SERVER || "";
    if (!s && !RTV.packaged) return "";
    return s.replace(/\/+$/, "");
  };
  RTV.url = function (p) { if (!p) return p; if (/^https?:/.test(p)) return p; var s = RTV.server(); p = p.replace(/^\//, ""); return s ? s + "/" + p : p; };  // relative when served, so it also works from a sub-folder

  RTV.ajax = function (method, path, body, done, timeout) {
    var x = new XMLHttpRequest();
    x.open(method, RTV.url(path), true);
    x.timeout = timeout || 15000;
    if (body) x.setRequestHeader("Content-Type", "application/json");
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var data = null;
      try { data = JSON.parse(x.responseText); } catch (e) { data = null; }
      if (x.status >= 200 && x.status < 300) done(null, data); else done(new Error((data && data.error) || ("HTTP " + x.status)), data);
    };
    x.ontimeout = function () { done(new Error("timeout")); };
    x.send(body ? JSON.stringify(body) : null);
    return x;
  };
  RTV.get = function (path, done) { return RTV.ajax("GET", path, null, done); };

  // ---------------------------------------------------------------- settings and progress
  var defaults = { lang: "en", subs: true, readAloud: false, drafts: true };
  RTV.settings = (function () { var s = store("settings") || {}; each(defaults, function (v, k) { if (!(k in s)) s[k] = v; }); return s; })();
  RTV.saveSettings = function () { store("settings", RTV.settings); };
  var prog = store("progress") || {};
  // progress key: courseId + "|" + item key (e.g. "m2:video", "m1:slides", "m1:l0")
  RTV.progress = {
    get: function (cid, key) { return prog[cid + "|" + key] || null; },
    set: function (cid, key, val) { val.at = Date.now(); prog[cid + "|" + key] = val; store("progress", prog); RTV.history.touch(cid); },
    course: function (cid) { var out = {}; each(prog, function (v, k) { if (k.indexOf(cid + "|") === 0) out[k.slice(cid.length + 1)] = v; }); return out; },
    clear: function () { prog = {}; store("progress", prog); store("history", []); }
  };
  RTV.history = {
    list: function () { return store("history") || []; },
    touch: function (cid) { var l = (store("history") || []).filter(function (x) { return x !== cid; }); l.unshift(cid); store("history", l.slice(0, 20)); }
  };

  // ---------------------------------------------------------------- words (English and Hindi)
  var W = {
    en: {
      home: "Home", search: "Search", subjects: "Subjects", collections: "Collections", originals: "Originals", quiz: "Quiz night", settings: "Settings",
      watch: "Watch", start: "Start", resume: "Resume", more: "More info", open: "Open", back: "Back", readLesson: "Read", slides: "Watch lesson",
      takeQuiz: "Quiz", continueL: "Continue learning", origRail: "Ready to watch", packsRail: "Full courses", collRail: "Explore by collection",
      subjRail: "All subjects", seeAll: "See all", courses: "courses", lessons: "lessons", weeks: "weeks", hours: "hours", modules: "modules",
      bWatch: "Watch now", bFull: "Full course", bSoon: "Coming soon", kOrig: "Riseola TV Original", kFrom: "From Riseola", kPack: "Full course · AI-drafted", kSoon: "Coming soon",
      draft: "AI-drafted course, awaiting teacher approval", madeAI: "Made with AI", all: "All", ready: "Ready to watch", soonF: "Coming soon",
      outline: "What you will cover", outcomes: "What you will be able to do", reading: "Further reading", readingNote: "Public-domain editions. Select one to open it on your phone.",
      week: "Week", module: "Module", part: "Part", min: "min", noResults: "Nothing found. Try another word.", typeToSearch: "Type with the keyboard to search 900+ courses",
      language: "Language", langV: "English", subsS: "Subtitles", readAloud: "Read lessons aloud", readAloudD: "Uses the TV's voice, if it has one",
      draftsS: "Show AI-drafted courses", draftsD: "Riseola's course packs before teacher approval", on: "On", off: "Off", server: "Server", clear: "Clear my progress",
      clearD: "Forget what you have watched on this TV", cleared: "Progress cleared", about: "About Riseola TV",
      quizTitle: "Quiz night", quizLead: "Play this quiz together. Everyone can join from a phone, or play with the remote.",
      phones: "Play on phones", phonesD: "Everyone scans a QR code and answers on their own phone. Scores and a leaderboard on the TV.",
      remote: "Play with the remote", remoteD: "One player, or a family taking turns, answering with the remote.",
      join: "Join on your phone", step1: "Open the camera and scan the code", step2: "Type your name and press Join", waiting: "Waiting for players…",
      startQ: "Start the quiz", question: "Question", of: "of", answered: "answered", next: "Next question", results: "See results", final: "Final scores",
      again: "Play again", toCourse: "Back to the course", correct: "Correct!", wrong: "Not quite.", you: "You", score: "Score", pick: "Select your answer, then press OK",
      submit: "Submit answer", noQuiz: "This lesson has no quiz yet.", serverDown: "Cannot reach the Riseola TV server.", retry: "Try again",
      openPhone: "Open on your phone", scanToOpen: "Scan this code with your phone camera to open the reading copy.",
      upNext: "Up next", playNext: "Play now", ended: "You finished this course!", resumed: "Resumed from", setupT: "Connect to your Riseola TV server",
      setupL: "Type the address shown in the window where the server runs, for example 192.168.1.20:4300", connect: "Connect", del: "Delete",
      noVideo: "This video is still being prepared.", scene: "Scene", paused: "Paused", lessonsT: "Lessons", practice: "Practice", project: "Final project",
      keysSlides: "◀ ▶ scenes    OK pause    BACK exit", onScreen: "On screen", questions: "questions", streamDown: "Videos are offline at the moment. Please try again later.", online: "Use the online version", think: "Think first", draftS: "Draft", keysRead: "▲ ▼ scroll    ◀ ▶ lessons    BACK exit"
    },
    hi: {
      home: "होम", search: "खोजें", subjects: "विषय", collections: "संग्रह", originals: "ओरिजिनल्स", quiz: "क्विज़ नाइट", settings: "सेटिंग्स",
      watch: "देखें", start: "शुरू करें", resume: "जारी रखें", more: "और जानें", open: "खोलें", back: "वापस", readLesson: "पढ़ें", slides: "पाठ देखें",
      takeQuiz: "क्विज़", continueL: "सीखना जारी रखें", origRail: "देखने के लिए तैयार", packsRail: "पूरे कोर्स", collRail: "संग्रह के अनुसार देखें",
      subjRail: "सभी विषय", seeAll: "सब देखें", courses: "कोर्स", lessons: "पाठ", weeks: "सप्ताह", hours: "घंटे", modules: "मॉड्यूल",
      bWatch: "अभी देखें", bFull: "पूरा कोर्स", bSoon: "जल्द आ रहा है", kOrig: "Riseola TV ओरिजिनल", kFrom: "Riseola से", kPack: "पूरा कोर्स · AI द्वारा तैयार", kSoon: "जल्द आ रहा है",
      draft: "AI द्वारा तैयार कोर्स, शिक्षक की स्वीकृति बाकी", madeAI: "AI से बना", all: "सभी", ready: "देखने के लिए तैयार", soonF: "जल्द आ रहा है",
      outline: "आप क्या सीखेंगे", outcomes: "आप क्या कर पाएँगे", reading: "आगे पढ़ें", readingNote: "सार्वजनिक डोमेन संस्करण। फ़ोन पर खोलने के लिए चुनें।",
      week: "सप्ताह", module: "मॉड्यूल", part: "भाग", min: "मिनट", noResults: "कुछ नहीं मिला। कोई और शब्द आज़माएँ।", typeToSearch: "900+ कोर्स खोजने के लिए कीबोर्ड से टाइप करें",
      language: "भाषा", langV: "हिन्दी", subsS: "उपशीर्षक", readAloud: "पाठ पढ़कर सुनाएँ", readAloudD: "टीवी की आवाज़ से, अगर उपलब्ध हो",
      draftsS: "AI द्वारा तैयार कोर्स दिखाएँ", draftsD: "शिक्षक की स्वीकृति से पहले के कोर्स", on: "चालू", off: "बंद", server: "सर्वर", clear: "मेरी प्रगति मिटाएँ",
      clearD: "इस टीवी पर देखा गया सब भूल जाएँ", cleared: "प्रगति मिटा दी गई", about: "Riseola TV के बारे में",
      quizTitle: "क्विज़ नाइट", quizLead: "यह क्विज़ साथ मिलकर खेलें। हर कोई फ़ोन से जुड़ सकता है, या रिमोट से खेलें।",
      phones: "फ़ोन पर खेलें", phonesD: "सब QR कोड स्कैन करके अपने फ़ोन पर जवाब दें। स्कोर और लीडरबोर्ड टीवी पर।",
      remote: "रिमोट से खेलें", remoteD: "एक खिलाड़ी, या परिवार बारी-बारी से, रिमोट से जवाब दे।",
      join: "अपने फ़ोन से जुड़ें", step1: "कैमरा खोलें और कोड स्कैन करें", step2: "अपना नाम लिखें और Join दबाएँ", waiting: "खिलाड़ियों का इंतज़ार…",
      startQ: "क्विज़ शुरू करें", question: "प्रश्न", of: "में से", answered: "ने जवाब दिया", next: "अगला प्रश्न", results: "नतीजे देखें", final: "अंतिम स्कोर",
      again: "फिर से खेलें", toCourse: "कोर्स पर वापस", correct: "सही!", wrong: "सही नहीं।", you: "आप", score: "स्कोर", pick: "उत्तर चुनें, फिर OK दबाएँ",
      submit: "उत्तर भेजें", noQuiz: "इस पाठ में अभी क्विज़ नहीं है।", serverDown: "Riseola TV सर्वर से संपर्क नहीं हो पा रहा।", retry: "फिर कोशिश करें",
      openPhone: "फ़ोन पर खोलें", scanToOpen: "पढ़ने की प्रति खोलने के लिए फ़ोन के कैमरे से यह कोड स्कैन करें।",
      upNext: "अगला", playNext: "अभी चलाएँ", ended: "आपने यह कोर्स पूरा कर लिया!", resumed: "यहाँ से जारी:", setupT: "अपने Riseola TV सर्वर से जुड़ें",
      setupL: "सर्वर की विंडो में दिखाया गया पता लिखें, जैसे 192.168.1.20:4300", connect: "जुड़ें", del: "मिटाएँ",
      noVideo: "यह वीडियो अभी तैयार हो रहा है।", scene: "दृश्य", paused: "रुका हुआ", lessonsT: "पाठ", practice: "अभ्यास", project: "अंतिम प्रोजेक्ट",
      keysSlides: "◀ ▶ दृश्य    OK रोकें    BACK बाहर", onScreen: "स्क्रीन पर", questions: "प्रश्न", streamDown: "वीडियो अभी उपलब्ध नहीं हैं। कृपया बाद में कोशिश करें।", online: "ऑनलाइन संस्करण चलाएँ", think: "पहले सोचिए", draftS: "ड्राफ़्ट", keysRead: "▲ ▼ स्क्रॉल    ◀ ▶ पाठ    BACK बाहर"
    }
  };
  RTV.t = function (k) { var l = W[RTV.settings.lang] || W.en; return l[k] != null ? l[k] : (W.en[k] != null ? W.en[k] : k); };

  // ---------------------------------------------------------------- icons (Riseola's own icon paths, plus a few for the TV)
  var ICONS = {
    code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16", money: "M3 7h18v10H3zM12 9a3 3 0 100 6 3 3 0 000-6zM6 10v4M18 10v4", chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
    pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", heart: "M12 20S3 14 3 8a5 5 0 019-2 5 5 0 019 2c0 6-9 12-9 12z", book: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5",
    leaf: "M5 21c7-1 13-7 14-16-9 1-15 7-14 16zM5 21l7-7", flask: "M9 3h6M10 3v6l-6 10a2 2 0 002 2h12a2 2 0 002-2L14 9V3M7 15h10", globe: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18",
    brush: "M14 4l6 6-8 8H6v-6zM4 20c2 0 3-1 3-3", music: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z", people: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 20c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 7M18 14c3 1 4 3 4 6",
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10", search: "M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5", grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    film: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v5M15 4v5M9 15v5M15 15v5", spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
    gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z",
    quiz: "M9 9a3 3 0 115 2c-1 .7-2 1.3-2 3M12 18h.01M12 22a10 10 0 100-20 10 10 0 000 20z", phone: "M7 2h10v20H7zM11 18h2", remote: "M8 2h8v20H8zM12 7a1.5 1.5 0 100-.1M10 12h4M10 15h4",
    play: "M7 4l13 8-13 8z", pause: "M7 4h3v16H7zM14 4h3v16h-3z", back10: "M11 5L4 12l7 7M20 12H4", fwd10: "M13 5l7 7-7 7M4 12h16", cc: "M3 5h18v14H3zM10 10a2 2 0 100 4M17 10a2 2 0 100 4",
    next: "M5 4l10 8-10 8zM19 4v16", list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01", read: "M2 5c3-1 6-1 10 1 4-2 7-2 10-1v14c-3-1-6-1-10 1-4-2-7-2-10-1z M12 6v14",
    info: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-5M12 8h.01", ai: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z", check: "M4 12l5 5L20 6"
  };
  RTV.icon = function (name, cls) {
    var solid = name === "play" || name === "pause";
    return '<svg class="' + (cls || "") + (solid ? " solid" : "") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[name] || ICONS.book) + '"/></svg>';
  };
  RTV.logo = function () {
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#0e7c7b"/><path d="M7 23l6-7 4 4 7-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23" cy="8" r="3" fill="#ff6b4a"/></svg>';
  };

  // ---------------------------------------------------------------- covers (after Riseola's server/art.ts: colour field, motif, icon, initials)
  function rnd(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }
  function hashOf(s) { var x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) & 0x7fffffff; return x; }
  function initials(t) {
    return String(t).split(/\s+/).filter(function (w) { return /^[A-Za-zऀ-ॿ]/.test(w) && !/^(and|of|for|the|with|to|in|a|an|from|your)$/i.test(w); })
      .slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
  }
  var coverCache = {};
  RTV.cover = function (c, opts) {
    opts = opts || {};
    var key = c.id + (opts.big ? "B" : "") + (opts.label === false ? "N" : "");
    if (coverCache[key]) return coverCache[key];
    var hue = Number(c.hue == null ? 200 : c.hue) % 360, seed = hashOf(c.id || c.t || "x"), r = rnd(seed), motif = seed % 4;
    var a = "hsl(" + hue + ",62%,30%)", b = "hsl(" + ((hue + 38) % 360) + ",72%,48%)", lite = "hsl(" + ((hue + 18) % 360) + ",90%,88%)";
    var art = "", i, x, y, gid = "g" + seed + (opts.big ? "b" : "");
    if (motif === 0) for (i = 0; i < 6; i++) art += '<rect x="' + (170 + i * 38) + '" y="' + (200 - i * 30) + '" width="400" height="200" fill="#fff" opacity="' + (0.06 + i * 0.025).toFixed(3) + '"/>';
    else if (motif === 1) for (i = 0; i < 7; i++) art += '<circle cx="' + (290 + r() * 120).toFixed(1) + '" cy="' + (40 + r() * 140).toFixed(1) + '" r="' + (20 + r() * 70).toFixed(1) + '" fill="none" stroke="#fff" stroke-width="' + (1 + r() * 3).toFixed(1) + '" opacity="' + (0.12 + r() * 0.2).toFixed(2) + '"/>';
    else if (motif === 2) for (i = 0; i < 6; i++) art += '<path d="M0 ' + (110 + i * 18) + ' C 100 ' + (70 + i * 18) + ', 200 ' + (150 + i * 18) + ', 400 ' + (100 + i * 16) + '" fill="none" stroke="#fff" stroke-width="2" opacity="' + (0.1 + i * 0.04).toFixed(2) + '"/>';
    else for (x = 0; x < 10; x++) for (y = 0; y < 6; y++) if (r() > 0.55) art += '<rect x="' + (200 + x * 20) + '" y="' + (10 + y * 20) + '" width="12" height="12" rx="3" fill="#fff" opacity="' + (0.08 + r() * 0.25).toFixed(2) + '"/>';
    var icon = ICONS[c.ic || c.icon] || ICONS.book;
    var label = opts.label === false ? "" : '<text x="22" y="' + (opts.big ? 150 : 120) + '" fill="#fff" font-family="Georgia, serif" font-size="' + (opts.big ? 64 : 54) + '" font-weight="600" opacity=".16">' + esc(initials(c.t || c.title || "")) + "</text>";
    var svg = '<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs>' +
      '<rect width="400" height="225" fill="url(#' + gid + ')"/>' + art +
      (opts.big ? '<g transform="translate(262 40) scale(5.6)" fill="none" stroke="#fff" stroke-width=".5" stroke-linecap="round" stroke-linejoin="round" opacity=".16"><path d="' + icon + '"/></g>'
        : '<circle cx="350" cy="46" r="26" fill="' + lite + '" opacity=".92"/><g transform="translate(338 34)" fill="none" stroke="' + a + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + icon + '"/></g>') + label + "</svg>";
    coverCache[key] = svg;
    return svg;
  };
  RTV.hueBg = function (hue, l1, l2) {
    return "linear-gradient(135deg, hsl(" + hue + ",60%," + (l1 || 26) + "%) 0%, hsl(" + ((hue + 40) % 360) + ",70%," + (l2 || 40) + "%) 100%)";
  };

  // ---------------------------------------------------------------- stage scaling: a 1920x1080 design on any screen
  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080), st = document.getElementById("stage");
    var x = (window.innerWidth - 1920 * s) / 2, y = (window.innerHeight - 1080 * s) / 2;
    var tr = "translate(" + x + "px," + y + "px) scale(" + s + ")";
    st.style.webkitTransform = tr; st.style.transform = tr;
    RTV.scale = s;
  }
  RTV.fit = fit;

  // ---------------------------------------------------------------- keys
  var K = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13 };
  RTV.K = K;
  RTV.isBack = function (c) { return c === 8 || c === 27 || c === 461 || c === 10009 || c === 166; };
  RTV.media = function (c) {
    if (c === 415 || c === 250) return "play";
    if (c === 19) return "pause";
    if (c === 179 || c === 10252 || c === 85) return "playpause";
    if (c === 413) return "stop";
    if (c === 417 || c === 228) return "ff";
    if (c === 412 || c === 227) return "rw";
    return null;
  };

  // ---------------------------------------------------------------- focus engine
  // Anything with class "fo" can take focus. Containers with data-mem remember their last focused child,
  // so moving down into a rail and back up returns to the same card, the way TV users expect.
  // ".hs" tracks scroll sideways and ".vc" content scrolls up and down to keep the focus on screen.
  var nav = { cur: null };
  RTV.nav = nav;
  function visible(el) { return el.offsetParent !== null && !el.classList.contains("disabled") && !closestHidden(el); }
  function closestHidden(el) { while (el && el !== document.body) { if (el.classList && el.classList.contains("hidden")) return true; el = el.parentNode; } return false; }
  function scope() { var m = $$(".modal"); if (m.length) return m[m.length - 1]; return RTV.router.top() ? RTV.router.top().el : document.body; }
  nav.scope = scope;
  nav.candidates = function () {
    var sc = scope(), list = $$(".fo", sc);
    if (sc !== document.body && !sc.classList.contains("modal") && RTV.router.top() && RTV.router.top().side) list = list.concat($$("#side .fo"));
    return list.filter(visible);
  };
  nav.focus = function (el, quiet) {
    if (!el) return;
    if (nav.cur && nav.cur !== el) nav.cur.classList.remove("focused");
    nav.cur = el;
    el.classList.add("focused");
    var p = el.parentNode;
    while (p && p !== document.body) { if (p.getAttribute && p.hasAttribute("data-mem")) p._last = el; p = p.parentNode; }
    var side = document.getElementById("side");
    if (side) side.classList.toggle("open", !!(side.contains(el)));
    nav.reveal(el);
    if (!quiet && el._onfocus) el._onfocus(el);
    var top = RTV.router.top();
    if (top && !(side && side.contains(el))) top.lastFocus = el;
  };
  nav.reveal = function (el) {
    var p = el.parentNode;
    while (p && p !== document.body) {
      if (p.classList.contains("hs")) scrollH(p, el);
      if (p.classList.contains("vc")) scrollV(p, el);
      p = p.parentNode;
    }
  };
  function offsetWithin(el, anc, prop) { var v = 0, e = el; while (e && e !== anc) { v += e[prop]; e = e.offsetParent; } return v; }
  function setT(el, x, y) { var t = "translate3d(" + x + "px," + y + "px,0)"; el.style.webkitTransform = t; el.style.transform = t; }
  function scrollH(track, el) {
    var child = el; while (child.parentNode !== track) child = child.parentNode;
    var view = track.parentNode.clientWidth - track.offsetLeft - 120;
    var max = Math.max(0, track.scrollWidth - view);
    var x = Math.min(max, Math.max(0, child.offsetLeft - 0));
    if (child.offsetLeft + child.offsetWidth <= view) x = 0;
    track._x = -x; setT(track, -x, 0);
  }
  function scrollV(vc, el) {
    var view = vc.parentNode.clientHeight, cur = -(vc._y || 0);
    var row = el; while (row.parentNode && row.parentNode !== vc && row.parentNode !== document.body) row = row.parentNode;
    var top = offsetWithin(el, vc, "offsetTop"), hgt = el.offsetHeight, y = cur;
    if (vc.getAttribute("data-anchor") === "row" && row.parentNode === vc) {
      y = row.offsetTop;
    } else {
      var margin = 140;
      if (top + hgt > cur + view - margin) y = top + hgt - view + margin;
      if (top < cur + margin) y = top - margin;
      if (el.hasAttribute("data-top")) y = 0;
    }
    var max = Math.max(0, vc.scrollHeight - view + 40);
    y = Math.max(0, Math.min(max, y));
    vc._y = -y; setT(vc, 0, -y);
  }
  nav.scrollBy = function (vc, dy) {
    var view = vc.parentNode.clientHeight, max = Math.max(0, vc.scrollHeight - view + 60);
    var y = Math.max(0, Math.min(max, -(vc._y || 0) + dy)); vc._y = -y; setT(vc, 0, -y);
    return y;
  };
  nav.move = function (dir) {
    var cur = nav.cur;
    var list = nav.candidates();
    if (!cur || list.indexOf(cur) < 0) { if (list.length) nav.focus(list[0]); return true; }
    // the side menu is a closed column: up/down stay in it, right returns to where you were
    var side = document.getElementById("side"), inSide = side && side.contains(cur);
    if (inSide) {
      if (dir === "left") return true;
      if (dir === "right") { var top = RTV.router.top(); var back = top && top.lastFocus && top.el.contains(top.lastFocus) && visible(top.lastFocus) ? top.lastFocus : null; if (!back) back = list.filter(function (e) { return !side.contains(e); })[0]; if (back) nav.focus(back); return true; }
      list = list.filter(function (e) { return side.contains(e); });
    }
    var a = cur.getBoundingClientRect(), best = null, bestS = 1e12;
    var acx = (a.left + a.right) / 2, acy = (a.top + a.bottom) / 2;
    for (var i = 0; i < list.length; i++) {
      var c = list[i]; if (c === cur) continue;
      var b = c.getBoundingClientRect(), bcx = (b.left + b.right) / 2, bcy = (b.top + b.bottom) / 2, prim, ortho;
      if (dir === "right") { prim = b.left - a.right; if (bcx <= acx + 2) continue; ortho = overlap(a.top, a.bottom, b.top, b.bottom) ? 0 : Math.abs(bcy - acy); }
      else if (dir === "left") { prim = a.left - b.right; if (bcx >= acx - 2) continue; ortho = overlap(a.top, a.bottom, b.top, b.bottom) ? 0 : Math.abs(bcy - acy); }
      else if (dir === "down") { prim = b.top - a.bottom; if (bcy <= acy + 2) continue; ortho = Math.abs(bcx - acx); }
      else { prim = a.top - b.bottom; if (bcy >= acy - 2) continue; ortho = Math.abs(bcx - acx); }
      var s = Math.max(prim, -20) + ortho * (dir === "up" || dir === "down" ? 0.35 : 3);
      if (s < bestS) { bestS = s; best = c; }
    }
    if (!best) return false;
    if (!inSide && side && side.contains(best)) { best = $("#side .mi.on") || $("#side .mi"); nav.focus(best); return true; }
    // remembered focus: entering a container that does not hold the current focus
    var p = best.parentNode, mem = null;
    while (p && p !== document.body) { if (p.hasAttribute && p.hasAttribute("data-mem") && !p.contains(cur)) mem = p; p = p.parentNode; }
    if (mem && mem._last && mem.contains(mem._last) && visible(mem._last)) best = mem._last;
    nav.focus(best);
    return true;
  };
  function overlap(a1, a2, b1, b2) { return Math.min(a2, b2) - Math.max(a1, b1) > 10; }

  // ---------------------------------------------------------------- screens
  // A screen: { name, side (show the menu), el, init(el, params), onKey(code) -> handled, onBack() -> handled, destroy(), resume() }
  var stack = [];
  var screens = {};
  RTV.screens = screens;
  RTV.router = {
    top: function () { return stack[stack.length - 1]; },
    stack: stack,
    go: function (name, params, replace) {
      var def = screens[name]; if (!def) return;
      var old = stack[stack.length - 1];
      if (replace && old) { stack.pop(); destroy(old); }
      else if (old) { old.el.classList.add("hidden"); if (old.pause) old.pause(); }
      var s = {}; each(def, function (v, k) { s[k] = v; });
      s.name = name; s.params = params || {};
      s.el = h('<div class="screen fade-in"></div>');
      document.getElementById("screens").appendChild(s.el);
      stack.push(s);
      RTV.sideState(s);
      s.init(s.el, s.params);
      if (!s.noFocus && (!nav.cur || !s.el.contains(nav.cur))) { var f = $(".fo.first", s.el) || nav.candidates().filter(function (e) { return s.el.contains(e); })[0]; if (f) nav.focus(f); }
    },
    back: function () {
      if (stack.length <= 1) return false;
      var s = stack.pop(); destroy(s);
      var t = stack[stack.length - 1];
      t.el.classList.remove("hidden");
      RTV.sideState(t);
      if (t.resume) t.resume();
      if (t.lastFocus && t.el.contains(t.lastFocus)) nav.focus(t.lastFocus, true);
      else { var f = $(".fo", t.el); if (f) nav.focus(f); }
      return true;
    },
    home: function () { while (stack.length > 1) { var s = stack.pop(); destroy(s); } var t = stack[0]; t.el.classList.remove("hidden"); RTV.sideState(t); if (t.resume) t.resume(); if (t.lastFocus) nav.focus(t.lastFocus, true); }
  };
  function destroy(s) { if (s.destroy) s.destroy(); if (s.el.parentNode) s.el.parentNode.removeChild(s.el); }

  // ---------------------------------------------------------------- side menu
  var MENU = [["search", "search", "search"], ["home", "home", "home"], ["subjects", "grid", "subjects"], ["originals", "film", "originals"], ["quiz", "quiz", "quizhub"], ["settings", "gear", "settings"]];
  RTV.buildSide = function () {
    var side = document.getElementById("side");
    side.innerHTML = '<div class="logo">' + RTV.logo() + '<span>Riseola<em>TV</em></span></div>' + MENU.map(function (m) {
      return '<div class="mi fo" data-go="' + m[2] + '">' + RTV.icon(m[1]) + "<span>" + esc(RTV.t(m[0])) + "</span></div>";
    }).join("");
    $$(".mi", side).forEach(function (mi) {
      mi._enter = function () {
        var go = mi.getAttribute("data-go");
        if (go === "home") RTV.router.home();
        else { RTV.router.home(); RTV.router.go(go); }
      };
    });
  };
  RTV.sideState = function (s) {
    var side = document.getElementById("side");
    side.style.display = s.side ? "" : "none";
    $$(".mi", side).forEach(function (mi) { mi.classList.toggle("on", mi.getAttribute("data-go") === (s.menu || s.name)); });
  };

  // ---------------------------------------------------------------- modal and toast
  RTV.modal = function (html, onClose) {
    var m = h('<div class="modal"><div class="box">' + html + "</div></div>");
    document.getElementById("stage").appendChild(m);
    var prev = nav.cur;
    m._close = function () { if (m.parentNode) m.parentNode.removeChild(m); if (onClose) onClose(); if (prev) nav.focus(prev, true); };
    var f = $(".fo", m); if (f) nav.focus(f);
    return m;
  };
  RTV.closeModal = function () { var m = $$(".modal"); if (m.length) { m[m.length - 1]._close(); return true; } return false; };
  RTV.toast = function (msg) {
    var old = $(".toast"); if (old) old.parentNode.removeChild(old);
    var t = h('<div class="toast">' + esc(msg) + "</div>");
    document.getElementById("stage").appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3300);
  };
  RTV.qr = function (text, cell) {
    try { var q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell || 8, margin: 2, scalable: true }); }
    catch (e) { return "<p>" + esc(text) + "</p>"; }
  };

  // ---------------------------------------------------------------- input
  function onKey(e) {
    var c = e.keyCode, top = RTV.router.top();
    document.body.classList.remove("mouse");
    if (RTV.isBack(c)) {
      // Backspace belongs to text fields; nothing here uses one except our own keyboard
      e.preventDefault();
      if (RTV.closeModal()) return;
      if (top && top.onBack && top.onBack()) return;
      if (!RTV.router.back()) RTV.exitApp();
      return;
    }
    if (top && top.onKey && top.onKey(c, e)) { e.preventDefault(); return; }
    if (c === K.LEFT || c === K.RIGHT || c === K.UP || c === K.DOWN) {
      e.preventDefault();
      var dir = c === K.LEFT ? "left" : c === K.RIGHT ? "right" : c === K.UP ? "up" : "down";
      if (nav.cur && nav.cur._move && nav.cur._move(dir)) return;
      nav.move(dir);
      return;
    }
    // while a new screen is still loading, the focus is on the hidden one before it: a second OK must not open it again
    if (c === K.ENTER) { e.preventDefault(); if (nav.cur && nav.cur._enter && !closestHidden(nav.cur)) nav.cur._enter(nav.cur); return; }
  }
  RTV.exitApp = function () {
    var m = RTV.modal('<h2>Riseola TV</h2><p>' + (RTV.settings.lang === "hi" ? "क्या आप ऐप बंद करना चाहते हैं?" : "Leave Riseola TV?") + '</p><div class="btns"><div class="btn primary fo first">' + (RTV.settings.lang === "hi" ? "बंद करें" : "Exit") + '</div><div class="btn fo">' + esc(RTV.t("back")) + "</div></div>");
    var b = $$(".btn", m);
    b[0]._enter = function () {
      if (window.RiseolaAndroid && window.RiseolaAndroid.exit) window.RiseolaAndroid.exit();
      else if (window.tizen) { try { tizen.application.getCurrentApplication().exit(); } catch (e) {} }
      else window.close();
    };
    b[1]._enter = function () { RTV.closeModal(); };
  };
  // Android TV's back button is handed over by the app wrapper
  window.__rtvBack = function () { onKey({ keyCode: 27, preventDefault: function () {} }); };

  RTV.start = function () {
    fit();
    window.addEventListener("resize", fit);
    document.addEventListener("keydown", onKey, true);
    // mouse and LG Magic Remote pointer: hover focuses, click selects
    document.addEventListener("mousemove", function () { document.body.classList.add("mouse"); });
    document.addEventListener("mouseover", function (e) { var t = e.target; while (t && t !== document.body && !(t.classList && t.classList.contains("fo"))) t = t.parentNode; if (t && t.classList && t.classList.contains("fo") && t !== nav.cur) nav.focus(t); });
    document.addEventListener("click", function (e) { var t = e.target; while (t && t !== document.body && !(t.classList && t.classList.contains("fo"))) t = t.parentNode; if (t && t._enter) t._enter(t); });
    document.addEventListener("wheel", function (e) { nav.move(e.deltaY > 0 ? "down" : "up"); });
    if (window.tizen && tizen.tvinputdevice) {
      ["MediaPlay", "MediaPause", "MediaPlayPause", "MediaStop", "MediaFastForward", "MediaRewind"].forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) {} });
    }
  };
})();
