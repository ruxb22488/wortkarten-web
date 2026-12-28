/* =========================================================
   Wortkarten 界面层
   ========================================================= */
(function () {
  "use strict";
  const WK = window.WK, DATA = WK.DATA, W = WK.W, WID = WK.WID;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const UI = { courseLvl: "A1", levelLvl: "A1", themeLvl: "", themePos: "", meanLvl: "", meanPos: "", gramLvl: "A1", q: "",
    levelPage: 0, themePage: 0, meanPage: 0, expandAll: false, pageSize: 60,
    listLvl: "", listPos: "", listLetter: "", listSort: "alpha", listPage: 0 };
  let SESSION = null;      // 词汇学习会话
  let GSESSION = null;     // 语法练习会话

  /* ---------- 小工具 ---------- */
  const art = (t) => { const m = /^(der|die|das)\s/.exec(t); return m ? m[1] : ""; };
  function termHTML(t, big) {
    const m = /^(der|die|das)\s+(.+)$/.exec(t);
    if (!m) return esc(t);
    return '<span class="art">' + m[1] + "</span>" + esc(m[2]);
  }
  function dotsHTML(n, gold) {
    let h = '<span class="dots">';
    for (let i = 0; i < 3; i++) h += "<i" + (i < n ? ' class="on' + (gold ? " gold" : "") + '"' : "") + "></i>";
    return h + "</span>";
  }
  function toast(msg) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 2200);
  }
  /* ---------- 语音 ---------- */
  let VOICES = [], VOICES_AT = 0, SPEAK_SEQ = 0, TTS_LAST = "";
  let voiceReady = false;

  /* ---------- 内置语音 ----------
     APK 里打包了离线德语发音（assets/audio/），启动时由原生层注入
     window.__WK_AUDIO_BASE__ = "audio/"。网页版没有这个变量，自动退回系统 TTS。 */
  const AUDIO_BASE = (typeof window.__WK_AUDIO_BASE__ === "string") ? window.__WK_AUDIO_BASE__ : "";
  const AUDIO_EXTRA = { "Guten Tag! Wie geht es dir?": "x/0.opus", "Guten Tag": "x/1.opus", "Wie geht es dir?": "x/2.opus" };
  let AUDIO_MAP = null, CUR_AUDIO = null, AUDIO_SEQ = 0;
  function audioMap() {
    if (AUDIO_MAP) return AUDIO_MAP;
    const m = AUDIO_MAP = Object.create(null);
    for (let i = 0; i < W.length; i++) {
      const k = String(W[i][0] || "").replace(/\s+/g, " ").trim();
      if (k && !(k in m)) m[k] = "w/" + i + ".opus";
    }
    for (let i = 0; i < W.length; i++) {
      const ex = String(W[i][3] || "").replace(/\s+/g, " ").trim();
      if (ex && !(ex in m)) m[ex] = "e/" + i + ".opus";
    }
    let n = 0;
    for (let u = 0; u < DATA.units.length; u++) {
      const phr = DATA.units[u].phr || [];
      for (let j = 0; j < phr.length; j++) {
        const k = String(phr[j][0] || "").replace(/\s+/g, " ").trim();
        if (k && !(k in m)) m[k] = "p/" + n + ".opus";
        n++;
      }
    }
    for (const k in AUDIO_EXTRA) if (!(k in m)) m[k] = AUDIO_EXTRA[k];
    // 情景交际：台词 + 常用句型（顺序必须和 _build/tts/scenes.tsv 一致）
    let sn = 0;
    const scenes = DATA.scenes || [];
    for (let s = 0; s < scenes.length; s++) {
      const sc = scenes[s];
      for (const ln of (sc.lines || [])) {
        const k = String(ln[1] || "").replace(/\s+/g, " ").trim();
        if (k && !(k in m)) m[k] = "s/" + sn + ".opus";
        sn++;
      }
      for (const ph of (sc.phr || [])) {
        const k = String(ph[0] || "").replace(/\s+/g, " ").trim();
        if (k && !(k in m)) m[k] = "s/" + sn + ".opus";
        sn++;
      }
    }
    return m;
  }
  function stopBuiltin() {
    AUDIO_SEQ++;
    if (CUR_AUDIO) { try { CUR_AUDIO.onended = null; CUR_AUDIO.pause(); } catch (e) { } CUR_AUDIO = null; }
  }
  function playBuiltin(clean, rate) {
    if (!AUDIO_BASE) return false;
    const map = audioMap();
    const parts = clean.split(/\s*[,，;]\s*/).filter(Boolean);
    const files = [];
    for (let i = 0; i < parts.length; i++) {
      const f = map[parts[i]];
      if (!f) return false;                 // 有一句没打包 → 整段交给系统 TTS
      files.push(f);
    }
    if (!files.length) return false;
    stopBuiltin();
    const my = AUDIO_SEQ;
    let k = 0;
    const next = () => {
      if (my !== AUDIO_SEQ || k >= files.length) return;
      const a = new Audio(AUDIO_BASE + files[k++]);
      a.playbackRate = Math.max(0.5, Math.min(1.5, rate || 1));
      CUR_AUDIO = a;
      a.onended = next;
      const p = a.play();
      if (p && p.catch) p.catch(() => { if (CUR_AUDIO === a) CUR_AUDIO = null; });
    };
    next();
    return true;
  }
  function loadVoices() {
    try {
      const list = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
      if (list.length) { VOICES = list; voiceReady = true; VOICES_AT = Date.now(); }
    } catch (e) { }
    return VOICES;
  }
  function deVoice() {
    let list = VOICES.length ? VOICES : loadVoices();
    if (!list.length) return null;
    const de = list.filter(v => /^de/i.test(v.lang || ""));
    if (!de.length) return null;
    // 本地合成优先（离线可用），否则用第一个
    return de.find(v => v.localService) || de[0];
  }
  function ttsStatus() {
    if (AUDIO_BASE) return { engine: "内置离线语音", state: "ok", voice: "词条 " + W.length + " 条 · 离线可用" };
    if (window.AndroidTTS && typeof window.AndroidTTS.status === "function") {
      try { return { engine: "系统 TTS", state: window.AndroidTTS.status() }; } catch (e) { }
    }
    if (!("speechSynthesis" in window)) return { engine: "无", state: "missing" };
    const v = deVoice();
    if (!v) return { engine: "浏览器 TTS", state: VOICES.length ? "missing" : "loading" };
    return { engine: "浏览器 TTS", state: "ok", voice: v.name };
  }
  if ("speechSynthesis" in window) {
    loadVoices();
    try { speechSynthesis.addEventListener("voiceschanged", loadVoices); } catch (e) { }
    // 某些 Android WebView 只在第一次 getVoices 之后才异步填充
    setTimeout(loadVoices, 300); setTimeout(loadVoices, 1500);
  }
  // 移动端要求一次用户手势才能出声：先"空读"一次解锁
  let unlocked = false;
  function unlockTTS() {
    if (unlocked) return;
    unlocked = true;
    try {
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0; u.lang = "de-DE";
        speechSynthesis.speak(u);
        speechSynthesis.cancel();
      }
    } catch (e) { }
  }
  document.addEventListener("touchend", unlockTTS, { once: true, passive: true });
  document.addEventListener("click", unlockTTS, { once: true });

  function speak(text, force) {
    if (!text) return;
    const st = WK.state.set;
    // force = 用户主动点了 🔊：关掉“自动朗读”也要能读
    if (!force && !st.tts) return;
    const clean = String(text).replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return;
    TTS_LAST = clean;
    // 0) 内置离线语音（APK 自带，不依赖系统 TTS；网页版 AUDIO_BASE 为空，直接跳过）
    stopBuiltin();
    if (playBuiltin(clean, st.rate || 0.9)) return;
    // 1) APK 里的系统 TTS 桥（德语包通常已装，最稳）
    if (window.AndroidTTS && typeof window.AndroidTTS.speak === "function") {
      try { if (window.AndroidTTS.speak(clean, (st.rate || 0.9)) !== false) return; } catch (e) { }
    }
    // 2) 浏览器 Web Speech
    if (!("speechSynthesis" in window)) {
      toast("这台设备没有语音合成引擎");
      return;
    }
    const synth = window.speechSynthesis;
    const seq = ++SPEAK_SEQ;
    const fire = () => {
      if (seq !== SPEAK_SEQ) return;          // 已经被后一次点击取代
      try { synth.cancel(); } catch (e) { }
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = "de-DE"; u.rate = st.rate || 0.9; u.pitch = 1;
      const v = deVoice();
      if (v) u.voice = v;
      u.onerror = (e) => {
        const err = (e && e.error) || "";
        if (err === "not-allowed") toast("先点一下页面再播放");
        else if (err === "language-unavailable" || err === "voice-unavailable") toast("没有德语语音，去系统设置里装一个");
      };
      try { if (synth.paused) synth.resume(); } catch (e) { }
      synth.speak(u);
    };
    // Chrome 里 cancel 紧跟 speak 会把新的一句吞掉，隔一帧
    if (!voiceReady) {
      loadVoices();
      setTimeout(fire, VOICES.length ? 0 : 260);
    } else {
      setTimeout(fire, 60);
    }
  }
  // 常用句型等页面上的 🔊 按钮统一在文档级代理（以前只有学习页的 bindStage 绑了，
  // 单元页「常用句型」里的 🔊 是坏的）。学习页自己的监听会 stopPropagation，不会重复触发。
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-speak]") : null;
    if (!b) return;
    e.stopPropagation();
    speak(b.getAttribute("data-speak"), true);
  });
  const lvlOf = (unitId) => unitId.startsWith("X-") ? unitId.slice(2) : unitId.split("-")[0];
  const wordLvl = (i) => lvlOf(W[i][5]);

  /* ---------- 路由 ---------- */
  const ROUTES = {
    home: "今日学习", course: "课程", level: "词库", list: "词库列表", review: "复习", grammar: "语法",
    stats: "统计", settings: "设置", sync: "同步", watch: "手表",
    today: "今日 20 词", spell: "拼写测试", scenes: "情景交际", scene: "情景交际",
    listen: "听力测试", reading: "阅读理解", dino: "Dino 听力"
  };
  function parseHash() {
    const raw = (location.hash || "#/home").replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    return { name: parts[0] || "home", arg: parts[1] ? decodeURIComponent(parts[1]) : null };
  }
  function go(hash) { location.hash = hash; }
  function setNav(key) {
    const nav = key === "list" ? "level" : key === "today" ? "home" : key;
    $("#crumbNow").textContent = ROUTES[key] || "";
    $$("#railNav a, #tabbar a").forEach(a => a.classList.toggle("on", a.getAttribute("data-r") === nav));
    window.scrollTo(0, 0);
  }
  function render() {
    const { name, arg } = parseHash();
    // 词卡 / 看图 是整屏接管：把 .shell 抬到底部导航（z-index 50）之上，否则导航会压在整屏层上
    if (document.body) {
      document.body.classList.toggle("tiles-on", name === "tiles");
      document.body.classList.toggle("libimg-on", name === "libimg");
      document.body.classList.toggle("reader-on", name === "read");
    }
    if (name !== "spell" && SPELL && SPELL.done) SPELL = null;   // 离开拼写页后结果页就收起
    const view = $("#view");
    const surf = applySurface();
    // 圆表整屏接管
    if (surf === "watch" || name === "watch") { updateHud(); renderWatch(); return; }
    if (name === "study") { renderStudy(view); return; }
    if (name === "sync") { setNav("sync"); renderSync(view); updateHud(); return; }
    if (name === "today") { setNav("today"); renderToday(view); updateHud(); return; }
    if (name === "spell") { setNav("spell"); renderSpell(view); updateHud(); return; }
    if (name === "scenes") { setNav("scenes"); renderScenes(view); updateHud(); return; }
    if (name === "listen") { setNav("listen"); renderListen(view); updateHud(); return; }
    if (name === "dino") { setNav("home"); renderDino(view); updateHud(); return; }
    if (name === "reading") { setNav("reading"); renderReading(view); updateHud(); return; }
    if (name === "scene" && arg) { setNav("scenes"); renderScene(view, arg); updateHud(); return; }
    if (name === "tiles") { setNav("home"); renderTiles(view); updateHud(); return; }
    if (name === "videos") { setNav("home"); renderVideos(view); updateHud(); return; }
    if (name === "video" && arg) { setNav("home"); renderVideo(view, arg); updateHud(); return; }
    if (name === "library") { setNav("home"); renderLibrary(view); updateHud(); return; }
    if (name === "libimg" && arg) { setNav("home"); renderLibImg(view, arg); updateHud(); return; }
    if (name === "read" && arg) { setNav("home"); renderReader(view, arg); updateHud(); return; }
    if (name === "unit" && arg) { setNav("course"); renderUnit(view, arg); updateHud(); return; }
    if (name === "level" && arg) { setNav("level"); UI.q = ""; UI.expandAll = false; renderLevel(view, arg); updateHud(); return; }
    if (name === "theme" && arg) { setNav("level"); UI.q = ""; UI.themePage = 0; UI.themePos = ""; renderTheme(view, arg); updateHud(); return; }
    if (name === "meaning" && arg) { setNav("level"); UI.q = ""; UI.meanPage = 0; UI.meanPos = ""; renderMeaning(view, arg); updateHud(); return; }
    if (name === "book" && arg) { setNav("level"); renderLevel(view, arg); updateHud(); return; }
    if (name === "list") { setNav("list"); UI.q = ""; UI.listPage = 0; renderList(view); updateHud(); return; }
    if (name === "topic" && arg) { setNav("grammar"); renderTopic(view, arg); updateHud(); return; }
    const key = ROUTES[name] ? name : "home";
    setNav(key);
    if (key === "home") renderHome(view);
    else if (key === "course") renderCourse(view);
    else if (key === "level") renderLevel(view, UI.levelLvl);
    else if (key === "review") renderReview(view);
    else if (key === "grammar") renderGrammar(view);
    else if (key === "stats") renderStats(view);
    else if (key === "settings") renderSettings(view);
    updateHud();
  }
  function updateHud() {
    const s = WK.stats();
    const xp = $("#hudXp"), st = $("#hudStreak");
    if (xp) xp.textContent = s.today.xp || 0;
    if (st) st.textContent = s.streak || 0;
  }

  /* =========================================================
     首页
     ========================================================= */
  function renderHome(root) {
    const st = WK.state, s = WK.stats(), plan = WK.todayPlan();
    const nextId = WK.nextUnit();
    const u = WK.UNIT[nextId];
    const prog = WK.unitProgress(nextId);
    const due = s.due;
    const dueT = WK.dueTopics(9).length;
    root.innerHTML =
      '<div class="view">' +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:16px">' +
        '<div><div class="eyebrow">' + greeting() + " · " + esc(st.today.key || WK.todayKey()) + "</div>" +
        '<h1 class="h1">今天学一点德语</h1>' +
        '<p class="lead">每天固定 20 个词：先选词义，再看语境，最后裸回忆。点满三颗光点就算“熟记”，之后按间隔复习。</p></div>' +
        '<div class="row"><button class="btn btn-primary" id="startNext">' + (plan.left ? "继续学习 →" : "再学 20 词 →") + "</button>" +
        '<button class="btn" id="startReview"' + (due ? "" : " disabled") + '>复习 ' + due + ' 词</button>' +
        '<button class="btn" id="toTilesHero">📸 拍立得词卡</button></div>' +
      "</div>" +

      '<div class="grid g2" style="margin-top:22px">' +
        '<div class="card">' +
          '<div class="spread"><div><div class="eyebrow">Tagesplan · 今日 20 词</div>' +
          '<h2 class="h2" style="margin-top:4px">' + plan.done + " / " + plan.target + " 词</h2></div>" +
          '<div class="ring" style="--p:' + plan.pct + '"><span>' + plan.pct + "%</span></div></div>" +
          '<div class="bar-track" style="margin-top:14px"><i style="width:' + plan.pct + '%"></i></div>' +
          '<div class="row small muted" style="margin-top:10px;justify-content:space-between">' +
            "<span>今日列表 " + plan.target + " 词 · 还剩 " + plan.left + " 词</span>" +
            "<span>今日已练 " + plan.words + " 词 · 连续 " + s.streak + " 天 · " + s.today.xp + " XP</span></div>" +
          '<div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px"><button class="btn btn-sm" id="toToday">查看今日 20 词</button>' +
            '<button class="btn btn-sm" id="spellToday">✍️ 拼写今日词</button>' +
            (plan.left ? "" : '<button class="btn btn-sm btn-brick" id="newDaily">换一批 20 词</button>') + "</div>" +
        "</div>" +
        '<div class="card">' +
          '<div class="eyebrow">Fortschritt · 总进度</div>' +
          '<div class="row" style="gap:22px;margin-top:10px;align-items:flex-end">' +
            '<div><b class="de" style="font-size:30px">' + s.mastered + "</b><div class=\"small muted\">熟记词</div></div>" +
            '<div><b class="de" style="font-size:30px">' + s.learned + "</b><div class=\"small muted\">学过</div></div>" +
            '<div><b class="de" style="font-size:30px">' + s.points + "</b><div class=\"small muted\">光点</div></div>" +
          "</div>" +
          '<div class="row small muted" style="margin-top:14px;gap:14px">' +
            "<span>词库 " + s.total + "</span><span>语法题 " + s.questions + "</span><span>专题 " + s.topics + "</span></div>" +
        "</div>" +
      "</div>" +

      '<div class="grid g2" style="margin-top:12px">' +
        '<div class="card">' +
          '<div class="spread"><div class="eyebrow">Nächste Einheit · 下一课</div>' +
          '<span class="badge ' + u.lvl + '">' + u.lvl + "</span></div>" +
          '<div class="de" style="font-size:21px;font-weight:700;margin-top:8px">' + esc(u.de) + "</div>" +
          '<div class="small muted">' + esc(u.zh) + " · 第 " + u.n + " 单元 · " + u.w.length + " 词 · " + u.gram.length + " 个语法点</div>" +
          '<div class="bar-track" style="margin-top:12px"><i style="width:' + prog.pct + '%"></i></div>' +
          '<div class="row" style="margin-top:12px"><button class="btn btn-sm btn-brick" data-unit-start="' + u.id + '">学这一课</button>' +
          '<button class="btn btn-sm" data-open-unit="' + u.id + '">看看内容</button></div>' +
        "</div>" +
        '<div class="card">' +
          '<div class="eyebrow">Wiederholung · 待复习</div>' +
          '<div class="row" style="gap:26px;margin-top:10px;align-items:flex-end">' +
            '<div><b class="de" style="font-size:30px">' + due + "</b><div class=\"small muted\">到期单词</div></div>" +
            '<div><b class="de" style="font-size:30px">' + dueT + "</b><div class=\"small muted\">到期语法卡</div></div>" +
          "</div>" +
          '<div class="row" style="margin-top:14px"><button class="btn btn-sm" id="reviewWords"' + (due ? "" : " disabled") + ">复习单词</button>" +
          '<button class="btn btn-sm" id="reviewGram"' + (dueT ? "" : " disabled") + ">复习语法</button></div>" +
        "</div>" +
      "</div>" +

      '<div class="card" style="margin-top:12px">' +
        '<div class="eyebrow">Werkzeuge · 学习工具</div>' +
        '<div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px">' +
          '<button class="btn btn-sm btn-brick" id="toSpell">✍️ 拼写测试</button>' +
          '<button class="btn btn-sm btn-brick" id="toListen">🎧 听力测试</button>' +
          '<button class="btn btn-sm btn-brick" id="toDino">🎬 Dino 听力</button>' +
          '<button class="btn btn-sm btn-brick" id="toReading">📖 阅读理解</button>' +
          '<button class="btn btn-sm" id="toScenes">💬 情景交际</button>' +
          '<button class="btn btn-sm" id="toToday2">📋 今日 20 词</button>' +
          '<button class="btn btn-sm" id="toTiles">📸 拍立得词卡</button>' +
          '<button class="btn btn-sm" id="toVideos">🎬 视频要点</button>' +
          '<button class="btn btn-sm" id="toLibrary">📚 资料库</button>' +
        "</div>" +
        '<div class="small muted" style="margin-top:8px">拼写测试：看中文写德语，名词可省冠词；情景交际：' + (DATA.scenes || []).length + " 个生活场景，边听对话边练句型。" +
        ((DATA.videos || []).length ? " 视频要点：" + DATA.videos.length + " 个课程视频的要点和转写。资料库：" + ((DATA.library || {}).books || []).length + " 本书。" : "") + "</div>" +
      "</div>" +

      '<div class="spread" style="margin:26px 0 10px"><h2 class="h2">按等级看词库</h2>' +
      '<div class="row"><span class="small muted">4 个等级 · ' + W.length + ' 个词 · 25 个课程主题</span>' +
      '<button class="btn btn-sm" id="toListHome">全部列表 →</button></div></div>' +
      '<div class="grid g4">' + WK.LEVELS.map(l => {
        const us = DATA.units.filter(x => x.lvl === l);
        const allW = WK.levelAll(l);
        const done = allW.reduce((a, i) => a + (WK.mastered(WID[i]) ? 1 : 0), 0);
        return '<button class="card click" data-course-lvl="' + l + '">' +
          '<div class="card-top"><span class="badge ' + l + '">' + l + "</span><span class=\"small muted\">" + allW.length + " 词</span></div>" +
          '<div class="de" style="font-size:18px;font-weight:700">' + levelName(l) + "</div>" +
          '<div class="small muted" style="margin-top:4px">' + us.length + " 个课程单元 · 熟记 " + done + "</div>" +
          '<div class="bar-track" style="margin-top:10px"><i style="width:' + (allW.length ? done / allW.length * 100 : 0) + '%"></i></div>' +
          "</button>";
      }).join("") + "</div>" +
      "</div>";

    $("#startNext").addEventListener("click", () => startDailySession());
    const rv = $("#startReview"); if (rv) rv.addEventListener("click", () => startReviewSession("word"));
    const rg = $("#reviewGram"); if (rg) rg.addEventListener("click", () => startReviewSession("gram"));
    $$("[data-unit-start]", root).forEach(b => b.addEventListener("click", () => startUnitSession(b.getAttribute("data-unit-start"))));
    $$("[data-open-unit]", root).forEach(b => b.addEventListener("click", () => go("#/unit/" + b.getAttribute("data-open-unit"))));
    $$("[data-course-lvl]", root).forEach(b => b.addEventListener("click", () => go("#/level/" + b.getAttribute("data-course-lvl"))));
    const tlh = $("#toListHome"); if (tlh) tlh.addEventListener("click", () => go("#/list"));
    const tt = $("#toToday"); if (tt) tt.addEventListener("click", () => go("#/today"));
    const t2 = $("#toToday2"); if (t2) t2.addEventListener("click", () => go("#/today"));
    const sp = $("#toSpell"); if (sp) sp.addEventListener("click", () => go("#/spell"));
  const lsnBtn = $("#toListen"); if (lsnBtn) lsnBtn.addEventListener("click", startListen);
  const dnBtn = $("#toDino"); if (dnBtn) dnBtn.addEventListener("click", () => { DINO = null; go("#/dino"); });
  const rdgBtn = $("#toReading"); if (rdgBtn) rdgBtn.addEventListener("click", startReading);
    const scn = $("#toScenes"); if (scn) scn.addEventListener("click", () => go("#/scenes"));
    const spt = $("#spellToday"); if (spt) spt.addEventListener("click", () => startSpellSession("daily"));
    const nd = $("#newDaily"); if (nd) nd.addEventListener("click", () => { WK.dailyList(true); toast("已换一批 20 词"); render(); });
    const tl = $("#toTiles"); if (tl) tl.addEventListener("click", () => go("#/tiles"));
    const tlh2 = $("#toTilesHero"); if (tlh2) tlh2.addEventListener("click", () => go("#/tiles"));
    const tv = $("#toVideos"); if (tv) tv.addEventListener("click", () => go("#/videos"));
    const tlb = $("#toLibrary"); if (tlb) tlb.addEventListener("click", () => go("#/library"));
  }
  function greeting() {
    const h = new Date().getHours();
    return h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend";
  }
  const LEVEL_NAMES = { A1: "A1 · 入门", A2: "A2 · 基础", B1: "B1 · 进阶", B2: "B2 · 高阶" };
  const levelName = (l) => LEVEL_NAMES[l] || l;

  /* =========================================================
     课程
     ========================================================= */
  function renderCourse(root) {
    const lvl = UI.courseLvl;
    const units = DATA.units.filter(u => u.lvl === lvl);
    root.innerHTML =
      '<div class="view">' +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:14px">' +
        '<div><div class="eyebrow">Kurse · 课程</div><h1 class="h1">课程单元</h1>' +
        '<p class="lead">每个单元是一个主题场景：词、语法点、常用句型都在这里。学完一轮再点“开始学习”，系统会按你的光点安排顺序。</p></div>' +
        '<div class="tabs">' + WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-lvl="' + l + '">' + l + "</button>").join("") + "</div>" +
      "</div>" +
      '<div class="grid g3" style="margin-top:20px">' +
      units.map(u => {
        const p = WK.unitProgress(u.id);
        const stars = (WK.state.units[u.id] || {}).stars || 0;
        return '<button class="card click unit-card" data-open-unit="' + u.id + '">' +
          '<div class="card-top"><span class="small muted">' + u.lvl + " · 第 " + u.n + " 单元</span>" +
          (stars ? '<span class="badge">' + "★".repeat(stars) + "</span>" : '<span class="badge gray">' + (p.touched ? "进行中" : "未开始") + "</span>") + "</div>" +
          '<div class="de">' + esc(u.de) + "</div>" +
          '<div class="zh">' + esc(u.zh) + "</div>" +
          '<div class="meta"><span>' + u.w.length + " 词</span><span>" + u.gram.length + " 语法点</span><span>熟记 " + p.mastered + "/" + p.total + "</span></div>" +
          '<div class="bar-track" style="margin-top:10px"><i style="width:' + p.pct + '%"></i></div>' +
          "</button>";
      }).join("") + "</div></div>";
    $$("[data-lvl]", root).forEach(b => b.addEventListener("click", () => { UI.courseLvl = b.getAttribute("data-lvl"); renderCourse(root); }));
    $$("[data-open-unit]", root).forEach(b => b.addEventListener("click", () => go("#/unit/" + b.getAttribute("data-open-unit"))));
  }

  /* =========================================================
     单元详情
     ========================================================= */
  const REL_CACHE = {};
  function relatedWords(u) {
    if (REL_CACHE[u.id]) return REL_CACHE[u.id];
    const lvl = u.lvl, out = [];
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      if (!String(w[5]).startsWith("X-")) continue;
      if (w[6] !== u.theme) continue;
      if (String(w[5]).slice(2) !== lvl) continue;
      out.push(i);
    }
    REL_CACHE[u.id] = out;
    return out;
  }
  function relatedSection(u) {
    const ids = relatedWords(u);
    if (!ids.length) return "";
    const theme = DATA.themes[u.theme] || { zh: "主题", emoji: "📘" };
    const head = ids.slice(0, 18);
    return '<div style="margin-top:24px"><div class="spread">' +
      '<div class="eyebrow">' + theme.emoji + " 相关扩展词 · 同主题自动归类</div>" +
      '<span class="small muted">' + ids.length + " 词 · " + esc(theme.zh) + "</span></div>" +
      '<div class="small muted" style="margin-top:4px">这些是同等级、同主题的扩展词，按释义关键词归入本单元，用来加练。</div>' +
      '<div class="wlist" style="margin-top:10px">' + head.map(wordCardHTML).join("") + "</div>" +
      (ids.length > head.length
        ? '<div class="row" style="margin-top:10px"><button class="btn btn-sm" id="relAll">查看全部 ' + ids.length + " 词</button></div>"
        : "") +
      "</div>";
  }
  /* ---------- 单元页：渐进式课程（词汇 → 句型 → 语法 → 练习 → 任务） ---------- */
  const UNIT_STEPS = ["词汇", "句型", "语法", "练习", "任务"];
  function unitStepHTML(u, step) {
    if (step === 0) {
      return '<div class="spread"><div class="eyebrow">Wortschatz · 本单元词汇</div>' +
        '<span class="small muted">' + u.w.length + ' 个词 · 点 🔊 听</span></div>' +
        '<div class="small muted" style="margin-top:4px">先看 der / die / das 的颜色，再听一遍、跟读一遍。</div>' +
        '<div class="wlist" style="margin-top:10px">' + u.w.map(wordCardHTML).join("") + '</div>' +
        relatedSection(u);
    }
    if (step === 1) {
      if (!u.phr || !u.phr.length) return '<div class="small muted">本单元没有常用句型卡。</div>';
      return '<div class="spread"><div class="eyebrow">Redemittel · 常用句型</div>' +
        '<span class="small muted">' + u.phr.length + ' 句</span></div>' +
        '<div class="row" style="margin-top:8px"><button class="btn btn-sm" id="speakPhr">🔊 听整段</button></div>' +
        '<div class="grid g2" style="margin-top:10px">' + u.phr.map(x =>
          '<div class="card" style="padding:12px 14px"><div class="row" style="justify-content:space-between">' +
          '<b class="de" style="font-size:14.5px">' + esc(x[0]) + '</b>' +
          '<button class="btn btn-ghost btn-sm" data-speak="' + esc(x[0]) + '">🔊</button></div>' +
          '<div class="small muted" style="margin-top:2px">' + esc(x[1]) + '</div></div>').join("") + '</div>';
    }
    if (step === 2) {
      const gn = (u.gn && u.gn.length) ? '<div class="small muted" style="margin-top:6px">本单元语法点：' + esc(u.gn.join(" · ")) + '</div>' : '';
      return '<div class="spread"><div class="eyebrow">Grammatik · 语法卡</div>' +
        '<span class="small muted">' + u.gram.length + ' 张</span></div>' + gn +
        '<div class="grid g3" style="margin-top:10px">' + (u.gram.length ? u.gram.map(topicCardHTML).join("") :
          '<div class="card small muted">这个单元没有关联的语法专题，重点放在词汇上。</div>') + '</div>';
    }
    if (step === 3) {
      return '<div class="eyebrow">Übungen · 练习</div>' +
        '<h2 class="h2" style="margin-top:6px">三层测试 · ' + u.w.length + ' 个词</h2>' +
        '<div class="small muted" style="margin-top:8px;line-height:1.9">' +
          '第一次 · 选词义（看德语选中文）<br>第二次 · 看语境（读例句回忆）<br>第三次 · 裸回忆（只看词，直接回忆）<br>' +
          '三轮都过了才算熟记。</div>' +
        '<div class="row" style="margin-top:14px"><button class="btn btn-primary" id="unitQuiz">开始三层测试 →</button>' +
        '<button class="btn" id="unitQuick">先听一遍本单元词</button></div>';
    }
    const w0 = u.w.slice(0, 3).map(i => W[i][0]).join(" / ");
    const phr = (u.phr && u.phr[0]) ? u.phr[0][0] : "";
    return '<div class="eyebrow">Aufgabe · 生活任务</div>' +
      '<h2 class="h2" style="margin-top:6px">今天就把这一课用出去</h2>' +
      '<div class="card" style="margin-top:10px;line-height:1.9">' +
        '<div>① 用这几个词各说一句：<b class="de">' + esc(w0) + '</b></div>' +
        (phr ? '<div>② 用句型 <b class="de">' + esc(phr) + '</b> 跟人打个招呼 / 提个问题</div>' : '') +
        '<div>③ 读出声；读不顺就点 🔊 再听一遍</div>' +
      '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn btn-primary" id="unitDone">✓ 我完成了</button>' +
      '<button class="btn" id="unitAgain">再练一遍</button></div>';
  }
  function renderUnit(root, unitId) {
    const u = WK.UNIT[unitId];
    if (!u) { go("#/course"); return; }
    if (UI.unitStepFor !== unitId) { UI.unitStepFor = unitId; UI.unitStep = 0; }
    const step = Math.max(0, Math.min(4, UI.unitStep | 0));
    $("#crumbNow").textContent = u.id + " · " + u.de;
    const p = WK.unitProgress(unitId);
    const theme = DATA.themes[u.theme] || { zh: "主题", emoji: "📘" };
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 课程列表</button>' +
      '<span class="badge ' + u.lvl + '">' + u.lvl + "</span>" +
      '<span class="badge gray">' + theme.emoji + " " + esc(theme.zh) + "</span></div>" +

      '<div class="card" style="padding:18px 22px">' +
        '<div class="spread" style="flex-wrap:wrap;gap:12px">' +
          '<div><div class="eyebrow">Einheit ' + u.n + " · " + esc(u.id) + "</div>" +
          '<h1 class="h1 de" style="margin-top:4px">' + esc(u.de) + "</h1>" +
          '<div class="muted" style="margin-top:2px">' + esc(u.zh) + "</div></div>" +
          '<div class="row small muted" style="gap:14px"><span>熟记 ' + p.mastered + " / " + p.total + "</span><span>光点 " + p.points + "</span>" +
          '<button class="btn btn-sm btn-brick" id="learn">开始学习（' + u.w.length + " 词）</button></div>" +
        "</div>" +
        '<div class="bar-track" style="margin-top:10px"><i style="width:' + p.pct + '%"></i></div>' +
      "</div>" +

      '<div class="ustep" style="margin-top:14px">' + UNIT_STEPS.map((n, k) =>
        '<button class="ubtn' + (k === step ? " on" : "") + '" data-ustep="' + k + '"><i>' + (k + 1) + "</i>" + n + "</button>").join("") +
      "</div>" +

      '<div class="card" style="margin-top:12px">' + unitStepHTML(u, step) + "</div>" +

      '<div class="row" style="margin-top:12px;justify-content:space-between">' +
        '<button class="btn" id="uPrev"' + (step === 0 ? " disabled" : "") + ">← 上一步</button>" +
        '<span class="small muted">第 ' + (step + 1) + " / 5 步</span>" +
        '<button class="btn btn-primary" id="uNext"' + (step === 4 ? " disabled" : "") + ">下一步 →</button>" +
      "</div>" +
      "</div>";

    const setStep = (k) => { UI.unitStep = Math.max(0, Math.min(4, k)); renderUnit(root, unitId); };
    $$("[data-ustep]", root).forEach(b => b.addEventListener("click", () => setStep(+b.getAttribute("data-ustep"))));
    const up = $("#uPrev", root); if (up) up.addEventListener("click", () => setStep(step - 1));
    const un = $("#uNext", root); if (un) un.addEventListener("click", () => setStep(step + 1));
    $("#back").addEventListener("click", () => go("#/course"));
    bindWordCards(root);
    bindTopicCards(root);
    const relAll = $("#relAll");
    if (relAll) relAll.addEventListener("click", () => go("#/theme/" + u.theme));
    const sq = $("#unitQuiz"); if (sq) sq.addEventListener("click", () => startUnitSession(unitId));
    const lrn = $("#learn"); if (lrn) lrn.addEventListener("click", () => startUnitSession(unitId));
    const sall = $("#speakPhr"); if (sall) sall.addEventListener("click", () => speak(u.phr.map(x => x[0]).join(" "), true));
    const s2 = $("#unitQuick"); if (s2) s2.addEventListener("click", () => speak(u.w.slice(0, 12).map(i => W[i][0]).join(", "), true));
    const s3 = $("#unitDone"); if (s3) s3.addEventListener("click", () => toast("不错！明天再来练一次"));
    const s4 = $("#unitAgain"); if (s4) s4.addEventListener("click", () => startUnitSession(unitId));
    $$("[data-speak]", root).forEach(b => b.addEventListener("click", e => { e.stopPropagation(); speak(b.getAttribute("data-speak"), true); }));
  }
  function wordCardHTML(i, showUnit) {
    const w = W[i], a = art(w[0]);
    const p = WK.points(WID[i]);
    const u = WK.UNIT[w[5]];
    const tag = (showUnit && u
      ? '<span class="badge gray" style="height:17px;font-size:9.5px;padding:0 5px;margin-left:6px">' + u.lvl + "·" + u.n + "</span>"
      : "") + (((DATA.senses || {})[w[0]]) ? '<span class="badge sense" style="height:17px;font-size:9.5px;padding:0 5px;margin-left:6px">多义</span>' : "");
    return '<div class="wcard" data-word="' + i + '">' +
      '<div class="top"><div class="em">' + esc(w[7] || "📘") + "</div>" +
      '<div style="min-width:0"><div class="w ' + a + '">' + termHTML(w[0]) + tag + "</div>" +
      '<div class="f">' + esc(w[1] || "—") + "</div></div>" + dotsHTML(p) + "</div>" +
      '<div class="z">' + esc(w[2]) + "</div>" +
      (w[3] ? '<div class="ex">' + esc(w[3]) + "</div>" : "") +
      "</div>";
  }
  function topicCardHTML(tid) {
    const t = WK.TOPIC[tid];
    if (!t) return "";
    const pr = WK.topicProgress(tid);
    return '<button class="card click topic-card" data-topic="' + tid + '">' +
      '<div class="card-top"><span class="badge ' + t.lvl + '">' + t.lvl + "</span>" +
      '<span class="small muted">' + t.qs.length + " 题</span></div>" +
      '<div class="tt">' + esc(t.t) + "</div>" +
      '<div class="sub">' + (t.qs.length ? "已做对 " + pr.ok + " / " + t.qs.length : "只有规则，没有题目") + "</div>" +
      (pr.p ? '<div class="bar-track" style="margin-top:10px"><i style="width:' + (pr.p / 3 * 100) + '%"></i></div>' : "") +
      "</button>";
  }
  function bindWordCards(root) {
    $$("[data-word]", root).forEach(c => c.addEventListener("click", () => openWord(+c.getAttribute("data-word"))));
  }
  function bindTopicCards(root) {
    $$("[data-topic]", root).forEach(c => c.addEventListener("click", () => go("#/topic/" + c.getAttribute("data-topic"))));
  }

  /* ---------- 单词详情 ---------- */
  function openWord(i) {
    const w = W[i], a = art(w[0]), p = WK.points(WID[i]);
    const u = WK.UNIT[w[5]];
    const old = $("#wordModal"); if (old) old.remove();
    const sdw = (DATA.senses || {})[w[0]] || null;
    const wmExtra = sdw ? (
      (sdw.s && sdw.s.length ? '<div class="wm-sec"><b>一词多义</b>' + sdw.s.map(x =>
        '<div class="wm-sense"><span class="ws-zh">' + esc(x[0]) + '</span><span class="ws-de">' + esc(x[1]) + '</span><span class="ws-zh2">' + esc(x[2] || "") + '</span></div>').join("") + '</div>' : "") +
      (sdw.e && sdw.e.length ? '<div class="wm-sec"><b>更多例句</b>' + sdw.e.map(x =>
        '<div class="wm-ex"><span class="we-de">' + esc(x[0]) + '</span><span class="we-zh">' + esc(x[1] || "") + '</span></div>').join("") + '</div>' : "")
    ) : "";
    const m = document.createElement("div");
    m.id = "wordModal";
    m.className = "wm";
    m.style.cssText = "position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(30,24,14,.5);backdrop-filter:blur(4px)";
    m.innerHTML = '<div style="background:var(--card);border:1px solid var(--line);border-radius:18px;max-width:520px;width:100%;padding:22px;box-shadow:0 30px 70px -30px rgba(0,0,0,.6)">' +
      '<div class="spread"><span class="small muted">' + (u ? u.lvl + " · 第 " + u.n + " 单元" : "") + "</span>" +
      '<button class="btn btn-ghost btn-sm" id="wmClose">✕</button></div>' +
      '<div class="de ' + a + '" style="font-size:30px;font-weight:700;margin-top:6px">' + termHTML(w[0]) + "</div>" +
      '<div class="forms" style="margin-top:2px">' + esc(w[1] || "—") + "</div>" +
      '<div style="font-size:16px;margin-top:12px">' + esc(w[2]) + "</div>" +
      (w[3] ? '<div class="ex" style="font-family:var(--serif);font-style:italic;margin-top:12px;line-height:1.5">' + esc(w[3]) + "</div>" : "") +
      (w[4] ? '<div class="small muted" style="margin-top:2px">' + esc(w[4]) + "</div>" : "") +
      wmExtra +
      (w[8] ? '<div class="small" style="margin-top:12px;color:var(--ink-2);line-height:1.7;border-top:1px dashed var(--line-2);padding-top:10px">' + esc(w[8]) + "</div>" : "") +
      '<div class="row" style="margin-top:16px;justify-content:space-between"><div class="row" style="gap:8px">' +
      '<button class="btn btn-sm" id="wmSpeak">🔊 朗读</button>' + dotsHTML(p) + "</div>" +
      '<button class="btn btn-sm btn-primary" id="wmStudy">单独练这个词</button></div></div>';
    document.body.appendChild(m);
    const close = () => m.remove();
    m.addEventListener("click", e => { if (e.target === m) close(); });
    $("#wmClose").addEventListener("click", close);
    $("#wmSpeak").addEventListener("click", () => speak(w[0], true));
    $("#wmStudy").addEventListener("click", () => { close(); startSingleWord(i); });
  }

  /* =========================================================
     词库（按等级）
     ========================================================= */
  const LVL_NOTE = {
    A1: "入门：名词性别、一格四格、现在时、日常场景词。",
    A2: "基础：完成时、第三格、从句入门、生活与出行词。",
    B1: "进阶：被动、虚拟式、关系从句、社会话题词。",
    B2: "高阶：学术表达、分词定语、图表论证、抽象与专业词。"
  };

  function themeCounts(ids) {
    const c = {}, core = {};
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k], t = W[i][6] || "general";
      c[t] = (c[t] || 0) + 1;
      if (!W[i][5].startsWith("X-")) core[t] = (core[t] || 0) + 1;
    }
    return { c: c, core: core };
  }
  function themeGridHTML(ids, showLevel, skipGeneral) {
    const tc = themeCounts(ids);
    const order = Object.keys(DATA.themes).filter(t => tc.c[t] && !(skipGeneral && t === "general"));
    order.sort((a, b) => (a === "general" ? 1 : b === "general" ? -1 : tc.c[b] - tc.c[a]));
    return '<div class="grid g4" style="margin-top:12px">' + order.map(t => {
      const m = DATA.themes[t] || { zh: t, emoji: "📎" };
      const n = tc.c[t], c = tc.core[t] || 0;
      return '<button class="card click topic-card" data-theme="' + t + '">' +
        '<div class="card-top"><span style="font-size:19px;line-height:1">' + (m.emoji || "📎") + "</span>" +
        '<span class="small muted">' + n + " 词</span></div>" +
        '<div class="tt">' + esc(m.zh) + "</div>" +
        '<div class="sub">' + (c ? "课程精讲 " + c + " · 扩展 " + (n - c) : "扩展词库 " + n) + "</div>" +
        "</button>";
    }).join("") + "</div>";
  }

  function meaningCounts(ids) {
    const c = {}, byLvl = {};
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k], code = W[i][10] || "basic";
      c[code] = (c[code] || 0) + 1;
      (byLvl[code] = byLvl[code] || {})[WK.lvlOfWord(i)] = ((byLvl[code] || {})[WK.lvlOfWord(i)] || 0) + 1;
    }
    return { c: c, byLvl: byLvl };
  }
  function meaningGridHTML(ids) {
    const mc = meaningCounts(ids);
    const order = (DATA.meaningOrder || Object.keys(DATA.meanings)).filter(k => mc.c[k]);
    return '<div class="grid g4" style="margin-top:12px">' + order.map(k => {
      const m = DATA.meanings[k] || { zh: k, emoji: "📌" };
      const lv = mc.byLvl[k] || {};
      const dist = WK.LEVELS.filter(l => lv[l]).map(l => l + " " + lv[l]).join(" · ");
      return '<button class="card click topic-card" data-meaning="' + k + '">' +
        '<div class="card-top"><span style="font-size:19px;line-height:1">' + (m.emoji || "📌") + "</span>" +
        '<span class="small muted">' + mc.c[k] + " 词</span></div>" +
        '<div class="tt">' + esc(m.zh) + "</div>" +
        '<div class="sub">' + esc(dist) + "</div></button>";
    }).join("") + "</div>";
  }

  function renderLevel(root, lvl) {
    UI.levelLvl = lvl;
    const all = WK.scopeWords("all:" + lvl);
    const course = WK.scopeWords("course:" + lvl);
    const book = WK.bookWords(lvl);
    const learned = all.filter(i => (WK.peek(WID[i]) || {}).n > 0).length;
    const mastered = all.filter(i => WK.mastered(WID[i])).length;
    const q = UI.q.trim().toLowerCase();
    const showAll = UI.expandAll || !!q;
    let list = showAll ? all : [];
    if (q) list = list.filter(i => (W[i][0] + " " + W[i][2]).toLowerCase().includes(q));

    const per = UI.pageSize;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const page = Math.min(UI.levelPage, pages - 1);
    const slice = list.slice(page * per, page * per + per);

    let body;
    if (showAll) {
      body = '<div class="wlist">' + slice.map(i => wordCardHTML(i, true)).join("") + "</div>" +
        (list.length > per ? '<div class="row" style="justify-content:center;margin-top:18px">' +
          '<button class="btn btn-sm" id="prevPage"' + (page ? "" : " disabled") + ">上一页</button>" +
          '<span class="small muted">' + (page + 1) + " / " + pages + "</span>" +
          '<button class="btn btn-sm" id="nextPage"' + (page + 1 < pages ? "" : " disabled") + ">下一页</button></div>" : "");
    } else {
      body = '<div class="spread" style="margin-top:26px"><div><div class="eyebrow">Themen · 课程主题</div>' +
        '<div class="small muted" style="margin-top:2px">按单元课程描述归类 · 只包含课程精讲的 ' + course.length + " 个词</div></div>" +
        '<button class="btn btn-sm" id="expandAll">展开全部 ' + all.length + " 词</button></div>" +
        themeGridHTML(all, true, true) +
        '<div class="spread" style="margin-top:26px"><div><div class="eyebrow">Bedeutung · 词义类型</div>' +
        '<div class="small muted" style="margin-top:2px">按构词义归类 · 覆盖本等级全部 ' + all.length + " 个词（含扩展词库）</div></div></div>" +
        meaningGridHTML(all) +
        '<div class="card" style="margin-top:18px;padding:14px 16px"><div class="small muted" style="line-height:1.85">' +
        "<b>两层分类怎么来的：</b>第一层是等级（A1–B2，直接来自原始数据，覆盖全部 " + W.length + " 词）。" +
        "第二层有两条路线——" +
        "<br>① <b>课程主题</b>：课程精讲的 " + course.length + " 个词各自属于一个单元，按单元的课程描述精确归类（如 A1-1 咖啡馆 → 饮食）；" +
        "<br>② <b>词义类型</b>：德语词缀本身带含义，-bar 是「可…的」、-los 是「无…的」、-ung 是「动作/结果」、-er 是「做事的人」，" +
        "所以按构词义分类就是按词义类型分类，规则确定、不靠猜，" + W.length + " 词全部有归属。" +
        "<br>扩展词库的 " + book.length + " 条原始数据没有主题字段，所以不进第 ① 条路线。" +
        "</div></div>";
    }

    $("#crumbNow").textContent = lvl + " 词库";
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 首页</button>' +
      '<div class="seg"><button class="on">按等级</button><button id="toList">全部列表</button></div>' +
      '<span class="badge ' + lvl + '">' + lvl + "</span>" +
      '<span class="small muted">共 ' + all.length + " 词 · 学过 " + learned + " · 熟记 " + mastered + "</span></div>" +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:12px">' +
        '<div><div class="eyebrow">Wortschatz · 词库</div><h1 class="h1">' + lvl + " 等级</h1>" +
        '<p class="lead">' + (LVL_NOTE[lvl] || "") + "本等级共 <b>" + all.length + "</b> 个词：课程精讲 " + course.length +
        " 个，扩展词库 " + book.length + " 个。</p></div>" +
        '<div class="row"><button class="btn btn-brick" id="learnLevel">学这一级（' + all.length + " 词）</button>" +
        '<button class="btn" id="learnCourse"' + (course.length ? "" : " disabled") + ">只学课程词（" + course.length + "）</button></div>" +
      "</div>" +
      '<div class="spread" style="margin:18px 0 4px;flex-wrap:wrap;gap:10px">' +
        '<div class="tabs">' + WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-lv="' + l + '">' + l + "</button>").join("") + "</div>" +
        '<div class="row">' +
          '<div class="search" style="max-width:300px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<input id="levelQ" placeholder="搜德语或中文" value="' + esc(UI.q) + '"></div>' +
          (showAll ? '<button class="btn btn-sm" id="collapse">收起</button>' : "") +
        "</div>" +
      "</div>" +
      (q ? '<div class="row" style="margin:6px 0 10px"><span class="small muted">' + list.length + " 个结果</span></div>" : "") +
      body +
      "</div>";

    $("#back").addEventListener("click", () => go("#/home"));
    $("#toList").addEventListener("click", () => { UI.listLvl = lvl; go("#/list"); });
    $("#learnLevel").addEventListener("click", () => startLevelSession(lvl, false));
    const lc = $("#learnCourse"); if (lc) lc.addEventListener("click", () => startLevelSession(lvl, true));
    $$("[data-lv]", root).forEach(b => b.addEventListener("click", () => {
      UI.levelPage = 0; go("#/level/" + b.getAttribute("data-lv"));
    }));
    $$("[data-theme]", root).forEach(b => b.addEventListener("click", () => {
      UI.themeLvl = lvl;
      go("#/theme/" + b.getAttribute("data-theme"));
    }));
    $$("[data-meaning]", root).forEach(b => b.addEventListener("click", () => {
      UI.meanLvl = lvl;
      go("#/meaning/" + b.getAttribute("data-meaning"));
    }));
    const ea = $("#expandAll"); if (ea) ea.addEventListener("click", () => { UI.expandAll = true; UI.levelPage = 0; renderLevel(root, lvl); });
    const co = $("#collapse"); if (co) co.addEventListener("click", () => { UI.expandAll = false; UI.q = ""; renderLevel(root, lvl); });
    $("#levelQ").addEventListener("input", e => {
      UI.q = e.target.value; UI.levelPage = 0; renderLevel(root, lvl);
      const inp = $("#levelQ"); if (inp) inp.focus();
    });
    const pp = $("#prevPage"); if (pp) pp.addEventListener("click", () => { UI.levelPage--; renderLevel(root, lvl); });
    const np = $("#nextPage"); if (np) np.addEventListener("click", () => { UI.levelPage++; renderLevel(root, lvl); });
    bindWordCards(root);
  }

  /* =========================================================
     主题页（第二层：课程描述）
     ========================================================= */
  const POS_ZH = { n: "名词", v: "动词", adj: "形容词", adv: "副词", phrase: "短语", other: "其他" };
  const POS_LIST = ["n", "v", "adj", "adv", "phrase", "other"];

  function renderTheme(root, th) {
    const m = DATA.themes[th] || { zh: th, emoji: "📎" };
    const isGeneral = th === "general";
    const ids = WK.themeWords(th);
    const units = DATA.units.filter(u => u.theme === th);
    const byLvl = {};
    WK.LEVELS.forEach(l => { byLvl[l] = ids.filter(i => WK.lvlOfWord(i) === l).length; });
    const lvl = UI.themeLvl;
    let list = lvl ? ids.filter(i => WK.lvlOfWord(i) === lvl) : ids;
    const posC = {};
    if (isGeneral) POS_LIST.forEach(p => { posC[p] = list.filter(i => W[i][9] === p).length; });
    if (isGeneral && UI.themePos) list = list.filter(i => W[i][9] === UI.themePos);
    const q = UI.q.trim().toLowerCase();
    if (q) list = list.filter(i => (W[i][0] + " " + W[i][2]).toLowerCase().includes(q));
    const per = UI.pageSize;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const page = Math.min(UI.themePage, pages - 1);
    const slice = list.slice(page * per, page * per + per);
    const core = ids.filter(i => !W[i][5].startsWith("X-")).length;

    $("#crumbNow").textContent = m.zh;
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 词库</button>' +
      '<span class="small muted">' + esc(m.zh) + "</span></div>" +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:12px">' +
        '<div><div class="eyebrow">Thema · 课程主题</div>' +
        '<h1 class="h1">' + (m.emoji || "📎") + " " + esc(m.zh) + "</h1>" +
        '<p class="lead">' + (isGeneral
          ? "剩下 <b>" + ids.length + "</b> 个词没能可靠归入课程主题（抽象词居多），这里按<b>词类</b>做第二层分类，并可按等级筛选。"
          : "共 <b>" + ids.length + "</b> 个词：课程精讲 " + core + " 个，按主题归类的扩展词 " + (ids.length - core) + " 个。" +
            (units.length ? " 对应 " + units.length + " 个课程单元。" : "")) + "</p></div>" +
        '<div class="row"><button class="btn btn-brick" id="learnTheme">学这个主题（' + ids.length + " 词）</button>" +
        '<button class="btn" id="learnThemeLvl"' + (lvl ? "" : " disabled") + ">只学 " + (lvl || "—") + "（" + (lvl ? byLvl[lvl] : 0) + "）</button></div>" +
      "</div>" +

      (units.length ? '<div style="margin-top:20px"><div class="eyebrow">Kurse · 相关课程单元</div>' +
        '<div class="grid g3" style="margin-top:10px">' + units.map(u =>
          '<button class="card click topic-card" data-unit="' + u.id + '">' +
          '<div class="card-top"><span class="badge ' + u.lvl + '">' + u.lvl + "·" + u.n + "</span>" +
          '<span class="small muted">' + u.w.length + " 词</span></div>" +
          '<div class="tt de">' + esc(u.de) + "</div>" +
          '<div class="sub">' + esc(u.zh) + "</div></button>").join("") + "</div></div>" : "") +

      '<div class="spread" style="margin:22px 0 6px;flex-wrap:wrap;gap:10px">' +
        '<div class="tabs"><button class="tab' + (lvl ? "" : " on") + '" data-tl="">全部 ' + ids.length + "</button>" +
        WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-tl="' + l + '">' + l + " " + byLvl[l] + "</button>").join("") +
        "</div>" +
        '<div class="search" style="max-width:300px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input id="themeQ" placeholder="搜德语或中文" value="' + esc(UI.q) + '"></div>' +
      "</div>" +
      (isGeneral ? '<div class="tabs" style="margin-bottom:8px">' +
        '<button class="tab' + (UI.themePos ? "" : " on") + '" data-tp="">全部词类</button>' +
        POS_LIST.map(p => '<button class="tab' + (UI.themePos === p ? " on" : "") + '" data-tp="' + p + '">' +
          POS_ZH[p] + " " + (posC[p] || 0) + "</button>").join("") + "</div>" : "") +
      '<div class="wlist" style="margin-top:10px">' + slice.map(i => wordCardHTML(i, true)).join("") + "</div>" +
      (list.length > per ? '<div class="row" style="justify-content:center;margin-top:18px">' +
        '<button class="btn btn-sm" id="prevPage"' + (page ? "" : " disabled") + ">上一页</button>" +
        '<span class="small muted">' + (page + 1) + " / " + pages + "</span>" +
        '<button class="btn btn-sm" id="nextPage"' + (page + 1 < pages ? "" : " disabled") + ">下一页</button></div>" : "") +
      "</div>";

    $("#back").addEventListener("click", () => go("#/level/" + (lvl || UI.levelLvl)));
    $("#learnTheme").addEventListener("click", () => startThemeSession(th, null));
    const lt = $("#learnThemeLvl"); if (lt) lt.addEventListener("click", () => startThemeSession(th, lvl));
    $$("[data-tl]", root).forEach(b => b.addEventListener("click", () => {
      UI.themeLvl = b.getAttribute("data-tl"); UI.themePage = 0; renderTheme(root, th);
    }));
    $$("[data-tp]", root).forEach(b => b.addEventListener("click", () => {
      UI.themePos = b.getAttribute("data-tp"); UI.themePage = 0; renderTheme(root, th);
    }));
    $$("[data-unit]", root).forEach(b => b.addEventListener("click", () => go("#/unit/" + b.getAttribute("data-unit"))));
    $("#themeQ").addEventListener("input", e => {
      UI.q = e.target.value; UI.themePage = 0; renderTheme(root, th);
      const inp = $("#themeQ"); if (inp) inp.focus();
    });
    const pp = $("#prevPage"); if (pp) pp.addEventListener("click", () => { UI.themePage--; renderTheme(root, th); });
    const np = $("#nextPage"); if (np) np.addEventListener("click", () => { UI.themePage++; renderTheme(root, th); });
    bindWordCards(root);
  }

  /* =========================================================
     词义类型页
     ========================================================= */
  function renderMeaning(root, code) {
    const m = (DATA.meanings && DATA.meanings[code]) || { zh: code, emoji: "📌", desc: "" };
    const ids = WK.meaningWords(code);
    const byLvl = {};
    WK.LEVELS.forEach(l => { byLvl[l] = ids.filter(i => WK.lvlOfWord(i) === l).length; });
    const lvl = UI.meanLvl;
    let list = lvl ? ids.filter(i => WK.lvlOfWord(i) === lvl) : ids;
    const posC = {};
    POS_LIST.forEach(p => { posC[p] = list.filter(i => W[i][9] === p).length; });
    if (UI.meanPos) list = list.filter(i => W[i][9] === UI.meanPos);
    const q = UI.q.trim().toLowerCase();
    if (q) list = list.filter(i => (W[i][0] + " " + W[i][2]).toLowerCase().includes(q));
    const per = UI.pageSize;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const page = Math.min(UI.meanPage, pages - 1);
    const slice = list.slice(page * per, page * per + per);

    $("#crumbNow").textContent = m.zh;
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 词库</button>' +
      '<span class="small muted">' + esc(m.zh) + "</span></div>" +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:12px">' +
        '<div><div class="eyebrow">Bedeutung · 词义类型</div>' +
        '<h1 class="h1">' + (m.emoji || "📌") + " " + esc(m.zh) + "</h1>" +
        '<p class="lead">' + esc(m.desc || "") + "　共 <b>" + ids.length + "</b> 个词。</p></div>" +
        '<div class="row"><button class="btn btn-brick" id="learnMeaning">学这一类（' + ids.length + " 词）</button>" +
        '<button class="btn" id="learnMeaningLvl"' + (lvl ? "" : " disabled") + ">只学 " + (lvl || "—") + "（" + (lvl ? byLvl[lvl] : 0) + "）</button></div>" +
      "</div>" +
      '<div class="spread" style="margin:22px 0 6px;flex-wrap:wrap;gap:10px">' +
        '<div class="tabs"><button class="tab' + (lvl ? "" : " on") + '" data-ml="">全部 ' + ids.length + "</button>" +
        WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-ml="' + l + '">' + l + " " + byLvl[l] + "</button>").join("") + "</div>" +
        '<div class="search" style="max-width:300px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input id="meanQ" placeholder="搜德语或中文" value="' + esc(UI.q) + '"></div>' +
      "</div>" +
      '<div class="tabs" style="margin-bottom:8px">' +
        '<button class="tab' + (UI.meanPos ? "" : " on") + '" data-mp="">全部词类</button>' +
        POS_LIST.map(p => '<button class="tab' + (UI.meanPos === p ? " on" : "") + '" data-mp="' + p + '">' + POS_ZH[p] + " " + (posC[p] || 0) + "</button>").join("") + "</div>" +
      '<div class="wlist" style="margin-top:10px">' + slice.map(i => wordCardHTML(i, true)).join("") + "</div>" +
      (list.length > per ? '<div class="row" style="justify-content:center;margin-top:18px">' +
        '<button class="btn btn-sm" id="prevPage"' + (page ? "" : " disabled") + ">上一页</button>" +
        '<span class="small muted">' + (page + 1) + " / " + pages + "</span>" +
        '<button class="btn btn-sm" id="nextPage"' + (page + 1 < pages ? "" : " disabled") + ">下一页</button></div>" : "") +
      "</div>";

    $("#back").addEventListener("click", () => go("#/level/" + (lvl || UI.levelLvl)));
    $("#learnMeaning").addEventListener("click", () => startMeaningSession(code, null));
    const lt = $("#learnMeaningLvl"); if (lt) lt.addEventListener("click", () => startMeaningSession(code, lvl));
    $$("[data-ml]", root).forEach(b => b.addEventListener("click", () => {
      UI.meanLvl = b.getAttribute("data-ml"); UI.meanPage = 0; renderMeaning(root, code);
    }));
    $$("[data-mp]", root).forEach(b => b.addEventListener("click", () => {
      UI.meanPos = b.getAttribute("data-mp"); UI.meanPage = 0; renderMeaning(root, code);
    }));
    $("#meanQ").addEventListener("input", e => {
      UI.q = e.target.value; UI.meanPage = 0; renderMeaning(root, code);
      const inp = $("#meanQ"); if (inp) inp.focus();
    });
    const pp = $("#prevPage"); if (pp) pp.addEventListener("click", () => { UI.meanPage--; renderMeaning(root, code); });
    const np = $("#nextPage"); if (np) np.addEventListener("click", () => { UI.meanPage++; renderMeaning(root, code); });
    bindWordCards(root);
  }

  /* =========================================================
     词库列表（整库表格）
     ========================================================= */
  let ALPHA = null;
  function alphaKey(t) { return String(t).replace(/^(der|die|das)\s+/i, "").toLowerCase(); }
  function bucketOf(t) {
    const c = alphaKey(t).charAt(0).toUpperCase();
    const m = { "Ä": "A", "Ö": "O", "Ü": "U", "ß": "S" };
    return m[c] || c;
  }
  function alphaIndex() {
    if (ALPHA) return ALPHA;
    ALPHA = W.map((_, i) => i).sort((a, b) => alphaKey(W[a][0]).localeCompare(alphaKey(W[b][0]), "de"));
    return ALPHA;
  }

  function renderList(root) {
    const idx = alphaIndex();
    const q = UI.q.trim().toLowerCase();
    const lvl = UI.listLvl, pos = UI.listPos, letter = UI.listLetter;
    let list = idx;
    if (lvl) list = list.filter(i => WK.lvlOfWord(i) === lvl);
    if (pos) list = list.filter(i => W[i][9] === pos);
    if (letter) list = list.filter(i => bucketOf(W[i][0]) === letter);
    if (q) list = list.filter(i => (W[i][0] + " " + W[i][2]).toLowerCase().includes(q));
    if (UI.listSort === "level") {
      const ord = { A1: 0, A2: 1, B1: 2, B2: 3 };
      list = list.slice().sort((a, b) => (ord[WK.lvlOfWord(a)] - ord[WK.lvlOfWord(b)]) ||
        alphaKey(W[a][0]).localeCompare(alphaKey(W[b][0]), "de"));
    }
    const per = 200;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const page = Math.min(UI.listPage, pages - 1);
    const slice = list.slice(page * per, page * per + per);

    const buckets = {};
    for (let k = 0; k < idx.length; k++) { const b = bucketOf(W[idx[k]][0]); buckets[b] = (buckets[b] || 0) + 1; }
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

    const rowsHTML = slice.map((i, n) => {
      const w = W[i], a = art(w[0]), l = WK.lvlOfWord(i);
      return '<div class="wrow" data-word="' + i + '" style="--i:' + n + '">' +
        '<div class="t ' + a + '">' + termHTML(w[0]) +
        (w[1] ? '<span class="f">' + esc(w[1]) + "</span>" : "") + "</div>" +
        '<div class="m">' + esc(w[2]) + "</div>" +
        '<div class="r"><span class="badge ' + l + '">' + l + "</span>" +
        '<span class="badge gray">' + (POS_ZH[w[9]] || "其他") + "</span>" + dotsHTML(WK.points(WID[i])) + "</div>" +
        "</div>";
    }).join("");

    $("#crumbNow").textContent = "词库列表";
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 首页</button>' +
      '<div class="seg"><button id="toLevel">按等级</button><button class="on">全部列表</button></div></div>' +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:12px">' +
        '<div><div class="eyebrow">Wortliste · 词库列表</div><h1 class="h1">全部 ' + W.length + " 个词</h1>" +
        '<p class="lead">整库平铺，按字母排序。可按等级、词类、首字母筛选，点任意一行看词条详情。</p></div>' +
        '<div class="row"><button class="btn" id="sortBtn">' +
        (UI.listSort === "alpha" ? "排序：字母 A→Z" : "排序：等级 A1→B2") + "</button>" +
        '<button class="btn btn-brick" id="learnList">学这批（' + Math.min(list.length, WK.state.set.per || 10) + " 词）</button></div>" +
      "</div>" +

      '<div class="spread" style="margin:18px 0 6px;flex-wrap:wrap;gap:10px">' +
        '<div class="tabs"><button class="tab' + (lvl ? "" : " on") + '" data-ll="">全部等级</button>' +
        WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-ll="' + l + '">' + l + "</button>").join("") + "</div>" +
        '<div class="tabs"><button class="tab' + (pos ? "" : " on") + '" data-lp="">全部词类</button>' +
        POS_LIST.map(p => '<button class="tab' + (pos === p ? " on" : "") + '" data-lp="' + p + '">' + POS_ZH[p] + "</button>").join("") + "</div>" +
      "</div>" +

      '<div class="alpha">' +
        '<button class="' + (letter ? "" : "on") + '" data-lt="">ALL</button>' +
        LETTERS.map(c => '<button class="' + (letter === c ? "on" : "") + (buckets[c] ? "" : " empty") +
          '" data-lt="' + c + '">' + c + "</button>").join("") +
      "</div>" +

      '<div class="row" style="margin:8px 0 12px">' +
        '<div class="search" style="max-width:360px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input id="listQ" placeholder="搜德语或中文" value="' + esc(UI.q) + '"></div>' +
        '<span class="small muted">' + list.length + " 个词" +
        (list.length > per ? " · 第 " + (page + 1) + "/" + pages + " 页" : "") + "</span></div>" +

      '<div class="rows"><div class="rowhead"><span>Wort · 词条</span><span>Bedeutung · 释义</span><span>等级 / 词类</span></div>' +
      (rowsHTML || '<div style="padding:24px;text-align:center" class="small muted">没有匹配的词</div>') + "</div>" +

      (list.length > per ? '<div class="row" style="justify-content:center;margin-top:18px">' +
        '<button class="btn btn-sm" id="prevPage"' + (page ? "" : " disabled") + ">上一页</button>" +
        '<span class="small muted">' + (page + 1) + " / " + pages + "</span>" +
        '<button class="btn btn-sm" id="nextPage"' + (page + 1 < pages ? "" : " disabled") + ">下一页</button></div>" : "") +
      "</div>";

    $("#back").addEventListener("click", () => go("#/home"));
    $("#toLevel").addEventListener("click", () => go("#/level/" + (UI.listLvl || UI.levelLvl)));
    $("#sortBtn").addEventListener("click", () => {
      UI.listSort = UI.listSort === "alpha" ? "level" : "alpha";
      UI.listPage = 0; renderList(root);
    });
    $("#learnList").addEventListener("click", () => {
      if (!list.length) { toast("没有可学的词"); return; }
      startWordSessionFrom(WK.shuffled(list.slice(0, 400)).slice(0, WK.state.set.per || 10), "词库列表");
    });
    $$("[data-ll]", root).forEach(b => b.addEventListener("click", () => {
      UI.listLvl = b.getAttribute("data-ll"); UI.listPage = 0; renderList(root);
    }));
    $$("[data-lp]", root).forEach(b => b.addEventListener("click", () => {
      UI.listPos = b.getAttribute("data-lp"); UI.listPage = 0; renderList(root);
    }));
    $$("[data-lt]", root).forEach(b => b.addEventListener("click", () => {
      UI.listLetter = b.getAttribute("data-lt"); UI.listPage = 0; renderList(root);
    }));
    $("#listQ").addEventListener("input", e => {
      UI.q = e.target.value; UI.listPage = 0; renderList(root);
      const inp = $("#listQ"); if (inp) inp.focus();
    });
    const pp = $("#prevPage"); if (pp) pp.addEventListener("click", () => { UI.listPage--; renderList(root); });
    const np = $("#nextPage"); if (np) np.addEventListener("click", () => { UI.listPage++; renderList(root); });
    bindWordCards(root);
  }

  /* =========================================================
     复习
     ========================================================= */
  function renderReview(root) {
    const s = WK.stats();
    const dueIds = WK.dueWords(30);
    const dueT = WK.dueTopics(9);
    root.innerHTML =
      '<div class="view">' +
      '<div class="eyebrow">Wiederholung · 复习</div><h1 class="h1">到期复习</h1>' +
      '<p class="lead">按“未知 10 分钟 / 模糊明天 / 已知进下一阶”的间隔排的。到期才会出现在这里。</p>' +
      '<div class="grid g2" style="margin-top:20px">' +
        '<div class="card"><div class="spread"><div><div class="eyebrow">Wörter</div>' +
        '<h2 class="h2" style="margin-top:4px">' + s.due + " 个词到期</h2></div>" +
        '<button class="btn btn-primary" id="rvWords"' + (s.due ? "" : " disabled") + ">开始复习</button></div>" +
        '<div class="wlist" style="margin-top:12px">' + dueIds.slice(0, 8).map(i =>
          '<div class="wcard" data-word="' + i + '"><div class="w ' + art(W[i][0]) + '">' + termHTML(W[i][0]) + "</div>" +
          '<div class="z">' + esc(W[i][2]) + "</div></div>").join("") +
        (dueIds.length ? "" : '<div class="small muted">暂时没有到期的单词。</div>') + "</div></div>" +
        '<div class="card"><div class="spread"><div><div class="eyebrow">Grammatik</div>' +
        '<h2 class="h2" style="margin-top:4px">' + dueT.length + " 张语法卡到期</h2></div>" +
        '<button class="btn" id="rvGram"' + (dueT.length ? "" : " disabled") + ">复习语法</button></div>" +
        '<div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">' +
        (dueT.length ? dueT.map(t => '<div class="row" style="justify-content:space-between;border-bottom:1px dashed var(--line);padding-bottom:6px">' +
          '<span class="de" style="font-size:13.5px">' + esc(WK.TOPIC[t].t) + "</span>" +
          '<span class="badge ' + WK.TOPIC[t].lvl + '">' + WK.TOPIC[t].lvl + "</span></div>").join("")
          : '<div class="small muted">暂时没有到期的语法卡。</div>') + "</div></div>" +
      "</div>" +
      '<div style="margin-top:26px"><div class="eyebrow">Zustand · 记忆分布</div>' +
      '<div class="grid g4" style="margin-top:10px">' + WK.LEVELS.map(l => {
        const b = s.byLevel[l] || [0, 0];
        return '<div class="card"><div class="card-top"><span class="badge ' + l + '">' + l + "</span>" +
          '<span class="small muted">' + b[0] + " 学过</span></div>" +
          '<div class="de" style="font-size:22px;font-weight:700">' + b[1] + " 熟记</div>" +
          '<div class="bar-track" style="margin-top:8px"><i style="width:' + (b[0] ? Math.round(b[1] / b[0] * 100) : 0) + '%"></i></div></div>';
      }).join("") + "</div></div></div>";
    $("#rvWords").addEventListener("click", () => startReviewSession("word"));
    $("#rvGram").addEventListener("click", () => startReviewSession("gram"));
    bindWordCards(root);
  }

  /* =========================================================
     语法
     ========================================================= */
  function renderGrammar(root) {
    const lvl = UI.gramLvl;
    const list = DATA.topics.filter(t => t.lvl === lvl);
    root.innerHTML =
      '<div class="view">' +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:14px">' +
        '<div><div class="eyebrow">Grammatik · 语法</div><h1 class="h1">语法卡</h1>' +
        '<p class="lead">每个专题是一张“规则卡 + 练习卡”：先读规则，再做 3–5 道题，答完自动给出记忆程度。' +
        '专题与课程单元一一对应，学完课文就能在这里补语法。</p></div>' +
        '<div class="tabs">' + WK.LEVELS.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-glvl="' + l + '">' + l + "</button>").join("") + "</div>" +
      "</div>" +
      '<div class="grid g3" style="margin-top:20px">' + list.map(t => topicCardHTML(t.id)).join("") + "</div></div>";
    $$("[data-glvl]", root).forEach(b => b.addEventListener("click", () => { UI.gramLvl = b.getAttribute("data-glvl"); renderGrammar(root); }));
    bindTopicCards(root);
  }

  function renderTopic(root, tid) {
    const t = WK.TOPIC[tid];
    if (!t) { go("#/grammar"); return; }
    const pr = WK.topicProgress(tid);
    const r = WK.peekTopic(tid);
    $("#crumbNow").textContent = t.t;
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:12px"><button class="btn btn-sm" id="back">← 语法列表</button>' +
      '<span class="badge ' + t.lvl + '">' + t.lvl + "</span>" +
      (r && r.p ? '<span class="badge gray">' + "●".repeat(r.p) + " 熟练度</span>" : "") + "</div>" +
      '<div class="card" style="padding:24px">' +
        '<div class="eyebrow">Regel · 规则</div>' +
        '<h1 class="h1" style="margin:4px 0 14px">' + esc(t.t) + "</h1>" +
        '<div class="rule">' + t.body + "</div>" +
        '<div class="row" style="margin-top:20px">' +
          (t.qs.length ? '<button class="btn btn-brick" id="practice">练这一专题（' + t.qs.length + " 题）</button>" : "") +
          (t.units.length ? '<button class="btn" id="toUnits">在课程里看（' + t.units.length + " 个单元）</button>" : "") +
          '<span class="small muted">已做对 ' + pr.ok + " / " + t.qs.length + "</span>" +
        "</div>" +
      "</div></div>";
    $("#back").addEventListener("click", () => go("#/grammar"));
    const p = $("#practice"); if (p) p.addEventListener("click", () => startTopicSession(tid));
    const tu = $("#toUnits"); if (tu) tu.addEventListener("click", () => go("#/unit/" + t.units[0]));
  }

  /* =========================================================
     统计 / 设置
     ========================================================= */
  function renderStats(root) {
    const s = WK.stats();
    const unitsDone = DATA.units.filter(u => WK.unitProgress(u.id).pct === 100).length;
    root.innerHTML =
      '<div class="view"><div class="eyebrow">Statistik · 统计</div><h1 class="h1">学习统计</h1>' +
      '<div class="kpis" style="margin-top:18px">' +
        '<div class="kpi"><b>' + s.learned + "</b><span>学过单词</span></div>" +
        '<div class="kpi"><b>' + s.mastered + "</b><span>熟记（3 光点）</span></div>" +
        '<div class="kpi"><b>' + s.points + "</b><span>光点总数</span></div>" +
        '<div class="kpi"><b>' + s.due + "</b><span>待复习</span></div>" +
        '<div class="kpi"><b>' + s.streak + "</b><span>连续天数</span></div>" +
        '<div class="kpi"><b>' + unitsDone + "</b><span>完成单元</span></div>" +
      "</div>" +
      '<div class="grid g2" style="margin-top:18px">' +
        '<div class="card"><div class="eyebrow">Nach Niveau · 分级掌握</div>' +
        '<div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">' + WK.LEVELS.map(l => {
          const b = s.byLevel[l] || [0, 0];
          const total = W.filter((w) => lvlOf(w[5]) === l).length;
          return '<div><div class="spread small"><b>' + l + "</b><span class=\"muted\">" + b[1] + " / " + total + " 熟记</span></div>" +
            '<div class="bar-track" style="margin-top:5px"><i style="width:' + (total ? Math.round(b[1] / total * 100) : 0) + '%"></i></div></div>';
        }).join("") + "</div></div>" +
        '<div class="card"><div class="eyebrow">Grammatik · 语法</div>' +
        '<div class="row" style="gap:26px;margin-top:12px;align-items:flex-end">' +
          '<div><b class="de" style="font-size:26px">' + s.gramDone + "</b><div class=\"small muted\">练过的专题</div></div>" +
          '<div><b class="de" style="font-size:26px">' + s.gramMastered + "</b><div class=\"small muted\">已熟练</div></div>" +
          '<div><b class="de" style="font-size:26px">' + s.questions + "</b><div class=\"small muted\">题目总数</div></div>" +
        "</div></div>" +
      "</div></div>";
  }

  function renderSettings(root) {
    const st = WK.state.set;
    root.innerHTML =
      '<div class="view"><div class="eyebrow">Einstellungen · 设置</div><h1 class="h1">设置</h1>' +
      '<div class="card" style="margin-top:18px;max-width:640px">' +
        '<div class="spread"><div><b>每次学习的词数</b><div class="small muted">每次从今日列表里取多少个词来学（每天固定 20 词）</div></div>' +
        '<div class="tabs">' + [5, 10, 15, 20].map(n => '<button class="tab' + (st.per === n ? " on" : "") + '" data-per="' + n + '">' + n + "</button>").join("") + "</div></div>" +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="spread"><div><b>每日 20 词</b><div class="small muted">每天固定 20 个词：到期复习词 + 下一课新词；不够时用学过的词补满</div></div>' +
        '<div class="tabs"><button class="tab on" id="dailyInfo">固定 20</button></div></div>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="spread"><div><b>刷词模式</b><div class="small muted">熟记：选词义 → 例句 → 裸回忆；速刷：直接评分</div></div>' +
        '<div class="tabs"><button class="tab' + (st.mode === "mastery" ? " on" : "") + '" data-mode="mastery">熟记</button>' +
        '<button class="tab' + (st.mode === "speed" ? " on" : "") + '" data-mode="speed">速刷</button></div></div>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="spread"><div><b>自动朗读</b><div class="small muted">出现单词时自动读一遍</div></div>' +
        '<div class="tabs"><button class="tab' + (st.tts ? " on" : "") + '" data-tts="1">开</button>' +
        '<button class="tab' + (!st.tts ? " on" : "") + '" data-tts="0">关</button></div></div>' +
        '<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">' +
        '<button class="btn btn-sm" id="ttsTest">试听 “Guten Tag”</button>' +
        '<button class="btn btn-sm" id="ttsOpen">系统语音设置</button>' +
        '<span class="small muted" id="ttsState">引擎检测中…</span></div>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="spread"><div><b>显示形态</b><div class="small muted">自动识别外屏 / 圆表；也可以强制指定</div></div>' +
        '<div class="tabs">' + Object.keys(SURFACE_LABEL).map(k =>
          '<button class="tab' + ((st.surface || "auto") === k ? " on" : "") + '" data-surface="' + k + '">' + SURFACE_LABEL[k] + "</button>").join("") + "</div></div>" +
        '<div class="small muted" style="margin-top:8px">当前：<b id="surfNow">' + SURFACE_LABEL[currentSurface()] + "</b> · 外屏 720×748、圆表 432/480 都有单独排版</div>" +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="row"><button class="btn btn-sm btn-primary" id="toSync">同网络同步</button>' +
        '<button class="btn btn-sm" id="exportBtn">导出进度</button>' +
        '<button class="btn btn-sm" id="importBtn">导入进度</button>' +
        '<button class="btn btn-sm" id="resetBtn" style="color:var(--red);border-color:#e0c3bd">清空进度</button></div>' +
        '<input type="file" id="fileIn" accept=".json" style="display:none">' +
      "</div></div>";
    $$("[data-per]", root).forEach(b => b.addEventListener("click", () => { st.per = +b.getAttribute("data-per"); WK.save(); renderSettings(root); }));
    $$("[data-queues]", root).forEach(b => b.addEventListener("click", () => { st.queues = +b.getAttribute("data-queues"); WK.save(); renderSettings(root); }));
    $$("[data-mode]", root).forEach(b => b.addEventListener("click", () => { st.mode = b.getAttribute("data-mode"); WK.save(); renderSettings(root); }));
    $$("[data-tts]", root).forEach(b => b.addEventListener("click", () => { st.tts = b.getAttribute("data-tts") === "1"; WK.save(); renderSettings(root); }));
    $$("[data-surface]", root).forEach(b => b.addEventListener("click", () => {
      st.surface = b.getAttribute("data-surface"); WK.save(); applySurface(); render();
    }));
    const ts = $("#ttsState", root);
    if (ts) {
      const info = ttsStatus();
      ts.textContent = "引擎：" + info.engine + " · " +
        (info.state === "ok" ? "德语语音就绪" + (info.voice ? "（" + info.voice + "）" : "") :
          info.state === "loading" ? "正在加载语音表…" :
            info.state === "missing" ? "没找到德语语音" : "不可用");
    }
    const tt = $("#ttsTest", root);
    if (tt) tt.addEventListener("click", () => { unlockTTS(); speak("Guten Tag! Wie geht es dir?", true); });
    const to = $("#ttsOpen", root);
    if (to) to.addEventListener("click", () => {
      if (window.AndroidTTS && typeof window.AndroidTTS.openSettings === "function") {
        try { window.AndroidTTS.openSettings(); return; } catch (e) { }
      }
      toast("浏览器里请到系统设置 → 语言与输入 → 文字转语音，安装德语语音包");
    });
    const sy = $("#toSync", root);
    if (sy) sy.addEventListener("click", () => go("#/sync"));
    $("#exportBtn").addEventListener("click", () => {
      const blob = new Blob([WK.exportJSON()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "wortkarten-progress.json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    $("#importBtn").addEventListener("click", () => $("#fileIn").click());
    $("#fileIn").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { WK.importJSON(rd.result); toast("进度已导入"); render(); } catch (err) { toast("导入失败：" + err.message); } };
      rd.readAsText(f);
    });
    $("#resetBtn").addEventListener("click", () => {
      if (!confirm("清空全部学习进度？此操作不可撤销。")) return;
      WK.reset(); toast("已清空"); render();
    });
  }

  /* =========================================================
     学习会话
     ========================================================= */
  /* 今日 20 词：从今日列表里取还没学过的词，每次最多 set.per 个 */
  function startDailySession() {
    const plan = WK.todayPlan();
    let left = plan.list.filter(i => plan.doneIds.indexOf(i) < 0);
    if (!left.length) {
      // 今天的 20 词都学完了 → 换一批新的，马上继续
      WK.dailyList(true);
      toast("今天的 20 词学完了，已换一批");
      left = WK.todayPlan().list.slice();
    }
    const per = Math.max(1, WK.state.set.per || 10);
    const queue = left.slice(0, per);
    startWordSessionFrom(queue, "今日 20 词", null);
  }
  function startUnitSession(unitId) {
    const u = WK.UNIT[unitId];
    if (!u) return;
    startWordSession("unit:" + unitId, u.de + " · 第 " + u.n + " 单元");
  }
  function startLevelSession(lvl, onlyCourse) {
    startWordSession((onlyCourse ? "course:" : "all:") + lvl,
      lvl + (onlyCourse ? " · 课程词" : " · 等级词库"));
  }
  function startThemeSession(th, lvl) {
    const meta = DATA.themes[th] || { zh: th };
    startWordSession("theme:" + th + (lvl ? ":" + lvl : ""),
      meta.zh + (lvl ? " · " + lvl : ""));
  }
  function startMeaningSession(code, lvl) {
    const meta = (DATA.meanings && DATA.meanings[code]) || { zh: code };
    startWordSession("meaning:" + code + (lvl ? ":" + lvl : ""),
      meta.zh + (lvl ? " · " + lvl : ""));
  }
  function startReviewSession(kind) {
    if (kind === "gram") {
      const due = WK.dueTopics(4);
      if (!due.length) { toast("没有到期的语法卡"); return; }
      startGrammarSession(null, "语法复习", due);
      return;
    }
    const ids = WK.dueWords(WK.state.set.per || 10);
    if (!ids.length) { toast("没有到期的单词"); return; }
    startWordSessionFrom(ids, "复习 · 到期词");
  }
  function startSingleWord(i) {
    startWordSessionFrom([i], W[i][0]);
  }
  function startWordSession(scope, title) {
    const queue = WK.buildQueue(scope, WK.state.set.per || 10);
    if (!queue.length) { toast("这个范围里的词都熟记了，去复习或换一本词书吧"); return; }
    startWordSessionFrom(queue, title, scope);
  }
  function startWordSessionFrom(queue, title, scope) {
    const mode = WK.state.set.mode || "mastery";
    GSESSION = null;
    SESSION = {
      queue: queue.slice(), all: queue.slice(), scope: scope || null, title: title,
      round: 1, pos: 0, mode,
      phase: mode === "speed" ? "rate" : "choice",
      opts: null, sel: -1, typed: "", verdict: null,
      log: { k: 0, f: 0, u: 0 },
      finished: false, started: Date.now(), startedAt: Date.now()
    };
    prepareWord();
    go("#/study");
    if (parseHash().name === "study") renderStudy($("#view"));
  }
  function prepareWord() {
    const s = SESSION;
    const i = s.queue[s.pos];
    s.sel = -1; s.typed = ""; s.verdict = null; s.revealed = false; s.graded = false;
    if (s.phase === "choice") s.opts = WK.optionsFor(i);
    else s.opts = null;
    if (s.phase !== "rate" && s.phase !== "choice" && WK.state.set.tts) {
      speak(W[s.queue[s.pos]][0]);
    }
  }
  function phaseForRound() {
    const s = SESSION;
    if (s.mode === "speed") return "rate";
    return s.round === 1 ? "choice" : s.round === 2 ? "recall2" : "recall3";
  }

  function rateWord(g) {
    const s = SESSION;
    if (!s || s.finished) return;
    if (s.graded) return;                                // 同一个词只评一次，防连点跳词
    s.graded = true;
    const i = s.queue[s.pos];
    if (i == null) { endRound(); return; }
    WK.gradeWord(WID[i], g);
    s.log[g === "known" ? "k" : g === "fuzzy" ? "f" : "u"]++;
    advanceWord();
  }
  /* 进度：等价于「本轮已评分次数 / 本轮总词数」 */
  function advanceWord() {
    const s = SESSION;
    s.pos++;
    if (s.pos < s.queue.length) {
      s.phase = phaseForRound(); prepareWord(); renderStudy($("#view")); return;
    }
    endRound();
  }
  function endRound() {
    const s = SESSION;
    if (s.mode === "speed") { finishSession(); return; }
    if (s.round >= WK.ROUNDS) { finishSession(); return; }
    s.round++;
    s.pos = 0;
    s.queue = s.all.slice();          // 每轮都回到完整词表，绝不缩水
    s.phase = phaseForRound();
    prepareWord();
    toast("第 " + s.round + " 轮 / " + WK.ROUNDS + " 开始");
    renderStudy($("#view"));
  }
  function finishSession() {
    const s = SESSION;
    s.finished = true;
    WK.markQueueDone();
    const lit = s.all.filter(i => WK.mastered(WID[i])).length;
    s.lit = lit;
    if (s.scope && s.scope.startsWith("unit:")) {
      const total = s.log.k + s.log.f + s.log.u || 1;
      WK.finishUnit(s.scope.slice(5), s.log.k / total);
    }
    renderStudy($("#view"));
  }

  /* ---------- 学习页渲染 ---------- */
  function renderStudy(root) {
    const s = SESSION;
    const g = GSESSION;
    if (!s && !g) { go("#/home"); return; }
    if (g && (!s || g.startedAt >= s.startedAt)) { renderGrammarSession(root); return; }
    const i = s.queue[s.pos];
    const w = i != null ? W[i] : null;
    const st = WK.state.set;
    $("#crumbNow").textContent = "学习 · " + s.title;
    $$("#railNav a, #tabbar a").forEach(a => a.classList.toggle("on", false));

    if (s.finished) { renderFinish(root); return; }

    const total = s.queue.length;
    const roundLabel = s.mode === "speed" ? "速刷" : "第 " + s.round + " 轮 / " + WK.ROUNDS;
    const pct = total ? Math.round(s.pos / total * 100) : 100;
    root.innerHTML =
      '<div class="study">' +
        '<aside class="panel">' +
          '<div class="panel-head"><span class="folio">01</span><div><div class="eyebrow">Sitzung · 队列</div>' +
          "<h3>" + esc(s.title) + "</h3></div></div>" +
          '<div class="queue">' + s.queue.map((idx, n) => {
            const p = WK.points(WID[idx]);
            const cls = n === s.pos ? " cur" : (n < s.pos ? " done" : "");
            return '<div class="q-item' + cls + '"><span class="qn">' + (n < s.pos ? "✓" : n + 1) + "</span>" +
              '<span class="qw de">' + esc(W[idx][0].replace(/^(der|die|das)\s/, "")) + "</span>" + dotsHTML(p) + "</div>";
          }).join("") + "</div>" +
          '<div style="padding:10px 14px 14px;border-top:1px solid var(--line)">' +
            '<div class="small muted">' + (s.mode === "speed" ? "速刷" : "第 " + s.round + " / " + WK.ROUNDS + " 轮") +
              " · 本轮 " + Math.min(s.pos, total) + " / " + total + "</div>" +
            '<div class="small muted" style="margin-top:4px">已熟记 ' + s.queue.filter(x => WK.mastered(WID[x])).length + " / " + total + "</div>" +
            '<div class="small muted" style="margin-top:8px;line-height:1.9">' +
              '<span class="kbd">F</span> 朗读 · <span class="kbd">1–4</span> 选项<br>' +
              '<span class="kbd">空格</span> 看答案 · <span class="kbd">Q</span>/<span class="kbd">W</span>/<span class="kbd">E</span> 评分' +
            "</div>" +
            '<button class="btn btn-sm" style="width:100%;margin-top:10px" id="quit">结束本次</button></div>' +
        "</aside>" +
        '<section class="stage">' +
          '<div class="stage-top"><span>' + roundLabel + " · " + (Math.min(s.pos + 1, total)) + " / " + total + "</span>" +
          '<span>' + (s.mode === "speed" ? "直接评分" : phaseTitle(s.phase)) + "</span></div>" +
          '<div class="stage-pbar"><i style="width:' + pct + '%"></i></div>' +
          '<div class="stage-body" id="stageBody">' + stageHTML(w, s) + "</div>" +
        "</section>" +
      "</div>";
    bindStage(root);
  }
  function phaseTitle(p) {
    return p === "choice" ? "第一次 · 选词义" : p === "recall2" ? "第二次 · 看语境" : p === "recall3" ? "第三次 · 裸回忆" : "评分";
  }
  function stageHTML(w, s) {
    const i = s.queue[s.pos], id = WID[i], p = WK.points(id);
    const a = art(w[0]);
    const front =
      '<div class="word-front">' +
        '<p class="word-type">' + esc(posName(w)) + "</p>" +
        '<div class="term ' + a + '">' + termHTML(w[0]) + "</div>" +
        '<div class="forms">' + esc(w[1] || "—") + "</div>" +
        '<div class="lights">' + [0, 1, 2].map(k => "<i" + (k < p ? ' class="on"' : "") + "></i>").join("") + "</div>" +
      "</div>";

    if (s.mode === "speed") {
      return front +
        '<div class="answer-box"><div class="zh">' + esc(w[2]) + "</div>" +
        (w[3] ? '<div class="ex">' + esc(w[3]) + "</div><div class=\"small muted\">" + esc(w[4] || "") + "</div>" : "") + "</div>" +
        ratingHTML("速刷 · 直接判断记忆程度");
    }
    if (s.phase === "choice") {
      const o = s.opts;
      const wrongPick = s.sel >= 0 && s.sel !== o.correct;
      return front +
        '<div class="choices">' + o.texts.map((t, k) =>
          '<button class="choice' + (s.sel === k ? (k === o.correct ? " right" : " wrong") : "") +
          (s.sel >= 0 && k !== s.sel && k === o.correct ? " right" : "") +
          (s.sel >= 0 && k !== o.correct && k !== s.sel ? " dim" : "") +
          '" data-choice="' + k + '"' + (s.sel >= 0 ? " disabled" : "") + ">" +
          '<span class="num">' + (k + 1) + "</span><span>" + esc(t) + "</span></button>").join("") + "</div>" +
        (s.sel < 0 ? ""
          : wrongPick
            ? '<div class="reveal"><div class="small" style="text-align:center;color:var(--red);margin-top:10px">选错了 → 已记为「未知」，10 分钟后再来</div>' +
              '<div class="small muted" style="text-align:center;margin-top:4px">正确释义：' + esc(o.texts[o.correct]) + (w[3] ? " · " + esc(w[3]) : "") + "</div>" +
              '<div class="row" style="justify-content:center;margin-top:10px"><button class="btn btn-primary" id="nextWord">继续 →</button></div></div>'
            : '<div class="reveal">' + ratingHTML("选对了！刚才是一眼认出，还是有点犹豫？") + "</div>");
    }
    if (s.phase === "recall2") {
      const ex = w[3];
      return '<div class="prompt"><div class="kick">第二次 · 只看语境</div>' +
        (ex ? '<div class="example">' + esc(ex) + "</div>" +
          '<div class="example-zh">' + esc(w[4] || "") + "</div>" +
          '<button class="btn btn-sm" style="margin-top:10px" data-speak="' + esc(ex) + '">🔊 再听一遍</button>'
          : '<div class="small muted">这个词没有例句，直接回忆词义。</div>') +
        "</div>" +
        (s.revealed
          ? '<div class="answer-box"><div class="zh">' + esc(w[2]) + "</div>" +
            '<div class="note">' + esc(w[8] || "") + "</div>" +
            '<div class="small muted" style="margin-top:6px">' + esc(w[0]) + " · " + esc(w[1] || "—") + "</div></div>" +
            ratingHTML("还记得吗？")
          : '<div class="reveal"><button class="btn btn-primary" id="reveal">看答案 <span class="kbd">Space</span></button></div>');
    }
    // recall3
    return front +
      (s.revealed
        ? '<div class="answer-box"><div class="zh">' + esc(w[2]) + "</div>" +
          (w[3] ? '<div class="ex">' + esc(w[3]) + "</div><div class=\"small muted\">" + esc(w[4] || "") + "</div>" : "") +
          "</div>" + ratingHTML("最后确认一次")
        : '<div class="reveal"><button class="btn btn-primary" id="reveal">看答案 <span class="kbd">Space</span></button></div>');
  }
  function ratingHTML(label) {
    return '<div class="small muted" style="text-align:center;margin-top:10px">' + label + "</div>" +
      '<div class="rating">' +
      '<button class="rate unknown" data-rate="unknown"><span>未知</span><small>清零 · 10 分钟后</small><span class="key">E</span></button>' +
      '<button class="rate fuzzy" data-rate="fuzzy"><span>模糊</span><small>扣 1 点 · 明天</small><span class="key">W</span></button>' +
      '<button class="rate known" data-rate="known"><span>已知</span><small>加 1 点</small><span class="key">Q</span></button>' +
      "</div>";
  }
  function posName(w) {
    if (/^(der|die|das)\s/.test(w[0])) return "名词 · " + art(w[0]);
    if (/,\s*(hat|ist)\s/.test(w[1] || "")) return "动词";
    if (/,\s*am\s/.test(w[1] || "")) return "形容词";
    return "词条";
  }
  /* 第一轮选词义：选错直接记「未知」（不允许看完答案再自评「已知」）；选对才让自评 */
  function chooseOption(k) {
    const s = SESSION;
    if (!s || s.sel >= 0 || s.graded) return;
    s.sel = k;
    const o = s.opts;
    if (o && k !== o.correct) {
      s.graded = true;
      const i = s.queue[s.pos];
      WK.gradeWord(WID[i], "unknown");
      s.log.u++;
    }
    renderStudy($("#view"));
  }
  function bindStage(root) {
    $$("[data-choice]", root).forEach(b => b.addEventListener("click", () => chooseOption(+b.getAttribute("data-choice"))));
    const nw = $("#nextWord", root);
    if (nw) nw.addEventListener("click", () => { SESSION.graded = false; advanceWord(); });
    const rv = $("#reveal", root);
    if (rv) rv.addEventListener("click", () => { SESSION.revealed = true; renderStudy(root); });
    $$("[data-rate]", root).forEach(b => b.addEventListener("click", () => rateWord(b.getAttribute("data-rate"))));
    $$("[data-speak]", root).forEach(b => b.addEventListener("click", e => { e.stopPropagation(); speak(b.getAttribute("data-speak"), true); }));
    const q = $("#quit", root);
    if (q) q.addEventListener("click", () => { if (confirm("结束本次学习？已完成的进度会保留。")) { SESSION = null; go("#/home"); } });
  }

  /* =========================================================
     听力测试（三层）：听词选义 → 听句选义 → 听音选拼写
     ========================================================= */
  let LSN = null, RDG = null;
  let DINO = null, DINO_A = null, DINO_TICK = null, DINO_ERR = false;
  function pickOptions(correct, pool) {
    const seen = {}; seen[correct] = 1;
    const out = [correct];
    let guard = 0;
    while (out.length < 4 && guard++ < 800) {
      const t = pool[Math.floor(Math.random() * pool.length)];
      if (!t || seen[t]) continue;
      seen[t] = 1; out.push(t);
    }
    for (let k = out.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      const tmp = out[k]; out[k] = out[j]; out[j] = tmp;
    }
    return { texts: out, correct: out.indexOf(correct) };
  }
  function startListen() {
    const ids = WK.dailyList().slice();
    if (!ids.length) { toast("今天还没有词，先去「今日」看看"); return; }
    LSN = { ids: ids, round: 1, pos: 0, score: 0, asked: 0, sel: -1, opts: null };
    go("#/listen");
    if (parseHash().name === "listen") renderListen($("#view"));
  }
  function listenTitle(r) { return r === 1 ? "听单词 · 选意思" : r === 2 ? "听例句 · 选意思" : "听单词 · 选拼写"; }
  function renderListen(root) {
    const s = LSN;
    if (!s) { root.innerHTML = '<div class="view"><div class="eyebrow">Hören · 听力测试</div><h1 class="h1">听力测试</h1>' +
      '<p class="lead">听德语，选意思。三轮：听单词 → 听例句 → 听音选拼写。</p>' +
      '<button class="btn btn-primary" id="lsnGo">开始听力测试 →</button></div>';
      $("#lsnGo", root).addEventListener("click", startListen); return; }
    if (s.pos >= s.ids.length) {
      if (s.round < 3) { s.round++; s.pos = 0; s.sel = -1; s.opts = null; }
      else {
        const pct = s.asked ? Math.round(s.score / s.asked * 100) : 0;
        root.innerHTML = '<div class="view"><div class="eyebrow">Hören · 听力测试</div><h1 class="h1">听力测试完成</h1>' +
          '<div class="card" style="margin-top:12px;text-align:center"><div style="font-size:34px;font-weight:700" class="de">' + s.score + " / " + s.asked + '</div>' +
          '<div class="small muted">正确率 ' + pct + '%</div>' +
          '<div class="row" style="justify-content:center;margin-top:14px"><button class="btn btn-primary" id="lsnAgain">再来一次</button>' +
          '<button class="btn" id="lsnHome">回首页</button></div></div></div>';
        $("#lsnAgain", root).addEventListener("click", startListen);
        $("#lsnHome", root).addEventListener("click", () => go("#/home"));
        return;
      }
    }
    const i = s.ids[s.pos], w = W[i];
    if (!s.opts) {
      if (s.round === 1) s.opts = pickOptions(w[2], W.map(x => x[2]));
      else if (s.round === 2) s.opts = pickOptions(w[4] || w[2], W.map(x => x[4] || x[2]));
      else s.opts = pickOptions(w[0], W.map(x => x[0]));
      s.sel = -1;
      if (s.round === 2) speak(w[3] || w[0], true); else speak(w[0], true);
    }
    const o = s.opts, ok = s.sel === o.correct;
    root.innerHTML = '<div class="view lsn-view">' +
      '<div class="spread"><div class="eyebrow">Hören · 听力测试</div>' +
      '<span class="small muted">第 ' + s.round + ' 轮 / 3 · ' + (s.pos + 1) + ' / ' + s.ids.length + '</span></div>' +
      '<div class="lsn-head">' + listenTitle(s.round) + '</div>' +
      '<div class="lsn-play"><button class="btn btn-primary" id="lsnPlay">🔊 再听一遍</button></div>' +
      '<div class="choices">' + o.texts.map((t2, k) =>
        '<button class="choice' + (s.sel === k ? (k === o.correct ? " right" : " wrong") : "") +
        (s.sel >= 0 && k !== s.sel && k === o.correct ? " right" : "") +
        (s.sel >= 0 && k !== o.correct && k !== s.sel ? " dim" : "") +
        '" data-lc="' + k + '"' + (s.sel >= 0 ? " disabled" : "") + '>' +
        '<span class="num">' + (k + 1) + '</span><span>' + esc(t2) + '</span></button>').join("") + '</div>' +
      '<div class="lsn-fb">' + (s.sel < 0 ? "" :
        ok ? ('<div class="reveal">' + ratingHTML("答对了！这个词你有多熟悉？").replace(/data-rate="(\w+)"/g, 'data-lrate="$1"') + '</div>')
           : ('<div class="reveal"><div class="small" style="text-align:center;color:var(--red)">' +
              "✗ 正确答案：" + esc(o.texts[o.correct]) + '</div>' +
              '<div class="row" style="justify-content:center;margin-top:6px"><button class="btn btn-primary" id="lsnNext">下一题 →</button></div></div>')) +
      '</div>' +
      '</div>';
    $("#lsnPlay", root).addEventListener("click", () => { if (s.round === 2) speak(w[3] || w[0], true); else speak(w[0], true); });
    $$("[data-lc]", root).forEach(b => b.addEventListener("click", () => {
      if (s.sel >= 0) return;
      s.sel = +b.getAttribute("data-lc"); s.asked++; if (s.sel === o.correct) s.score++;
      renderListen(root);
    }));
    $$("[data-lrate]", root).forEach(b => b.addEventListener("click", () => {
      WK.gradeWord(WID[i], b.getAttribute("data-lrate"));
      s.pos++; s.opts = null; s.sel = -1; renderListen(root);
    }));
    const nx = $("#lsnNext", root);
    if (nx) nx.addEventListener("click", () => { s.pos++; s.opts = null; s.sel = -1; renderListen(root); });
  }

  /* =========================================================
     Dino 听力（听后选择）：7 本短篇故事 · 70 章 · 538 题
     音频：audio/dino/b<书>c<章>.opus（APK 内置 / 网页版放在 HTML 旁边）
     ========================================================= */
  function dinoBooks() { return (DATA.dino && DATA.dino.books) || []; }
  function dinoBase() { return AUDIO_BASE || "audio/"; }
  function mmss(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    return Math.floor(sec / 60) + ":" + ("0" + (sec % 60)).slice(-2);
  }
  function dinoStop() {
    if (DINO_TICK && typeof clearInterval === "function") { clearInterval(DINO_TICK); }
    DINO_TICK = null;
    if (DINO_A) { try { DINO_A.pause(); } catch (e) { } }
  }
  function dinoLoad(bi, ci) {
    dinoStop();
    DINO_ERR = false;
    const b = dinoBooks()[bi], c = b && b.ch[ci];
    if (!c) return;
    try {
      DINO_A = new Audio(dinoBase() + c.a);
      DINO_A.preload = "auto";
      DINO_A.addEventListener("error", () => { DINO_ERR = true; const e = document.getElementById("dinoErr"); if (e) e.style.display = ""; });
    } catch (e) { DINO_ERR = true; DINO_A = null; }
  }
  function renderDino(root) {
    const books = dinoBooks();
    const head = (right) => '<div class="spread"><div class="eyebrow">Hören · Dino</div>' +
      '<span class="small muted">' + right + "</span></div>";
    if (!books.length) {
      root.innerHTML = '<div class="view">' + head("") + '<h1 class="h1">Dino 听力</h1>' +
        '<p class="lead">没有听力数据。</p></div>';
      return;
    }
    const s = DINO;
    if (!s) {
      root.innerHTML = '<div class="view">' + head(books.length + " 本书 · 70 章") +
        '<h1 class="h1">Dino 听力</h1>' +
        '<p class="lead">听原书配套朗读，然后做理解题（三选一）。题目取自每章 Übung，答案按书末 Answer Key。</p>' +
        '<div class="dino-list">' + books.map((b, i) => {
          let nq = 0; (b.ch || []).forEach(c => { nq += (c.q || []).length; });
          return '<button class="card click dino-book" data-db="' + i + '">' +
            '<div class="card-top"><span class="badge">Buch ' + b.id + "</span>" +
            '<span class="small muted">' + b.ch.length + " 章 · " + nq + " 题</span></div>" +
            '<div class="de" style="font-size:18px;font-weight:700">' + esc(b.t) + "</div></button>";
        }).join("") + "</div></div>";
      $$("[data-db]", root).forEach(b2 => b2.addEventListener("click", () => {
        DINO = { b: +b2.getAttribute("data-db"), c: -1, qi: 0, sel: -1, score: 0, asked: 0 };
        renderDino(root);
      }));
      return;
    }
    const bk = books[s.b];
    if (s.c < 0) {
      root.innerHTML = '<div class="view">' + head("Buch " + bk.id) +
        '<div class="row" style="margin-top:6px"><button class="btn btn-sm" id="dinoBooks">‹ 书目</button></div>' +
        '<h1 class="h1">' + esc(bk.t) + "</h1>" +
        '<div class="dino-list">' + bk.ch.map((c, i) =>
          '<button class="card click dino-book" data-dc="' + i + '">' +
          '<div class="card-top"><span class="badge">Kapitel ' + c.n + "</span>" +
          '<span class="small muted">' + mmss(c.d) + " · " + c.q.length + " 题</span></div>" +
          '<div class="de" style="font-size:17px;font-weight:700">' + esc(c.t) + "</div></button>").join("") +
        "</div></div>";
      $("#dinoBooks", root).addEventListener("click", () => { DINO = null; renderDino(root); });
      $$("[data-dc]", root).forEach(b2 => b2.addEventListener("click", () => {
        s.c = +b2.getAttribute("data-dc"); s.qi = 0; s.sel = -1; s.score = 0; s.asked = 0;
        dinoLoad(s.b, s.c);
        renderDino(root);
      }));
      return;
    }
    const ch = bk.ch[s.c];
    const qs = ch.q || [];
    const q = qs[s.qi];
    const playLabel = DINO_A && !DINO_A.paused ? "⏸ 暂停" : "▶ 播放";
    const cur = DINO_A ? DINO_A.currentTime || 0 : 0;
    const dur = (DINO_A && DINO_A.duration) || ch.d || 0;
    root.innerHTML = '<div class="view dino-view">' + head("Buch " + bk.id + " · " + (s.c + 1) + " / " + bk.ch.length) +
      '<div class="row" style="margin-top:6px"><button class="btn btn-sm" id="dinoBack">‹ 章节</button>' +
      '<span class="small muted" style="margin-left:8px">' + esc(bk.t) + "</span></div>" +
      '<h1 class="h1">' + ch.n + ". " + esc(ch.t) + "</h1>" +
      '<div class="card dino-player">' +
        '<div class="row" style="gap:8px;align-items:center">' +
          '<button class="btn btn-primary" id="dinoPlay">' + playLabel + "</button>" +
          '<input type="range" id="dinoSeek" min="0" max="' + Math.round(dur) + '" value="' + Math.round(cur) + '" style="flex:1;min-width:0">' +
          '<span class="small muted" id="dinoTime">' + mmss(cur) + " / " + mmss(dur) + "</span>" +
        "</div>" +
        '<div class="small muted" id="dinoErr"' + (DINO_ERR ? "" : ' style="display:none"') + ">⚠ 找不到音频文件。网页版请把 audio/dino 文件夹放在 HTML 旁边；APK 已内置。</div>" +
      "</div>" +
      (q ? (
        '<div class="small muted" style="margin-top:12px">Frage ' + (s.qi + 1) + " / " + qs.length +
          "   ·   richtig " + s.score + " / " + s.asked + "</div>" +
        '<div class="dino-q de">' + esc(q.q) + "</div>" +
        '<div class="choices">' + q.o.map((t2, k) => {
          const cls = "choice" + (s.sel === k ? (k === q.a ? " right" : " wrong") : "") +
            (s.sel >= 0 && k !== s.sel && k === q.a ? " right" : "") +
            (s.sel >= 0 && k !== q.a && k !== s.sel ? " dim" : "");
          return '<button class="' + cls + '" data-dq="' + k + '"' + (s.sel >= 0 ? " disabled" : "") + ">" +
            '<span class="num">' + "abc"[k] + "</span><span>" + esc(t2) + "</span></button>";
        }).join("") + "</div>" +
        (s.sel < 0 ? "" :
          '<div class="reveal" style="margin-top:10px">' +
          (s.sel === q.a
            ? '<div class="small" style="text-align:center;color:var(--green,#5E8C4A)">✓ Richtig!</div>'
            : '<div class="small" style="text-align:center;color:var(--red)">✗ Richtig ist: ' + "abc"[q.a] + ") " + esc(q.o[q.a]) + "</div>") +
          '<div class="row" style="justify-content:center;margin-top:8px">' +
          '<button class="btn btn-primary" id="dinoNext">' + (s.qi + 1 >= qs.length ? "看结果 →" : "下一题 →") + "</button></div></div>")
      ) : (
        '<div class="card" style="margin-top:12px;text-align:center">' +
          '<div style="font-size:34px;font-weight:700" class="de">' + s.score + " / " + s.asked + "</div>" +
          '<div class="small muted">正确率 ' + (s.asked ? Math.round(s.score / s.asked * 100) : 0) + "%</div>" +
          '<div class="row" style="justify-content:center;margin-top:12px;flex-wrap:wrap">' +
          '<button class="btn btn-primary" id="dinoAgain">🔁 再听一遍并重做</button>' +
          (s.c + 1 < bk.ch.length ? '<button class="btn" id="dinoNextCh">下一章 →</button>' : "") +
          '<button class="btn" id="dinoToList">回章节列表</button></div></div>'
      )) +
      "</div>";

    // 事件
    $("#dinoBack", root).addEventListener("click", () => {
      dinoStop(); s.c = -1; s.qi = 0; s.sel = -1; s.score = 0; s.asked = 0; renderDino(root);
    });
    const pb = $("#dinoPlay", root);
    pb.addEventListener("click", () => {
      if (!DINO_A) return;
      if (DINO_A.paused) { DINO_A.play().catch(() => { DINO_ERR = true; const e = $("#dinoErr", root); if (e) e.style.display = ""; }); pb.textContent = "⏸ 暂停"; }
      else { DINO_A.pause(); pb.textContent = "▶ 播放"; }
    });
    const sk = $("#dinoSeek", root);
    if (sk) {
      sk.addEventListener("input", () => { if (DINO_A) { try { DINO_A.currentTime = +sk.value; } catch (e) { } } });
      sk.addEventListener("change", () => { if (DINO_A) { try { DINO_A.currentTime = +sk.value; } catch (e) { } } });
    }
    $$("[data-dq]", root).forEach(b2 => b2.addEventListener("click", () => {
      if (s.sel >= 0) return;
      s.sel = +b2.getAttribute("data-dq");
      s.asked++;
      if (s.sel === q.a) s.score++;
      renderDino(root);
    }));
    const nx = $("#dinoNext", root);
    if (nx) nx.addEventListener("click", () => { s.qi++; s.sel = -1; renderDino(root); });
    const ag = $("#dinoAgain", root);
    if (ag) ag.addEventListener("click", () => {
      s.qi = 0; s.sel = -1; s.score = 0; s.asked = 0;
      if (DINO_A) { try { DINO_A.currentTime = 0; DINO_A.play().catch(() => { }); } catch (e) { } }
      renderDino(root);
    });
    const nch = $("#dinoNextCh", root);
    if (nch) nch.addEventListener("click", () => {
      s.c++; s.qi = 0; s.sel = -1; s.score = 0; s.asked = 0;
      dinoLoad(s.b, s.c); renderDino(root);
    });
    const tl = $("#dinoToList", root);
    if (tl) tl.addEventListener("click", () => { dinoStop(); s.c = -1; s.qi = 0; s.sel = -1; s.score = 0; s.asked = 0; renderDino(root); });

    // 进度刷新
    if (typeof setInterval !== "function") return;
    if (DINO_TICK) clearInterval(DINO_TICK);
    DINO_TICK = setInterval(() => {
      const a = DINO_A; if (!a) return;
      const sk2 = $("#dinoSeek", root), tm = $("#dinoTime", root);
      if (sk2 && a.duration) { sk2.max = Math.round(a.duration); if (document.activeElement !== sk2) sk2.value = Math.round(a.currentTime); }
      if (tm) tm.textContent = mmss(a.currentTime) + " / " + mmss(a.duration || 0);
    }, 400);
  }

  /* =========================================================
     阅读理解（三层）：三轮，每轮一段对话 + 理解题
     ========================================================= */
  function startReading() {
    const all = (DATA.lesen || []).slice();
    if (!all.length) { toast("没有阅读材料"); return; }
    for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const tmp = all[k]; all[k] = all[j]; all[j] = tmp; }
    RDG = { texts: all.slice(0, 3), ti: 0, qi: 0, sel: -1, score: 0, asked: 0 };
    go("#/reading");
    if (parseHash().name === "reading") renderReading($("#view"));
  }
  const RDG_LETTER = "ABCD";
  function renderReading(root) {
    const s = RDG;
    if (!s) {
      root.innerHTML = '<div class="view"><div class="eyebrow">Lesen · TestDaF</div><h1 class="h1">阅读理解</h1>' +
        '<p class="lead">德福风格长文：3 篇，每篇 4 道四选一。题干、选项、解析全部德语。</p>' +
        '<button class="btn btn-primary" id="rdgGo">开始阅读理解 →</button></div>';
      $("#rdgGo", root).addEventListener("click", startReading);
      return;
    }
    if (s.ti >= s.texts.length) {
      const pct = s.asked ? Math.round(s.score / s.asked * 100) : 0;
      root.innerHTML = '<div class="view"><div class="eyebrow">Lesen · TestDaF</div><h1 class="h1">Lesen beendet</h1>' +
        '<div class="card" style="margin-top:12px;text-align:center"><div style="font-size:34px;font-weight:700" class="de">' + s.score + " / " + s.asked + '</div>' +
        '<div class="small muted">Richtig ' + pct + '%</div>' +
        '<div class="row" style="justify-content:center;margin-top:14px"><button class="btn btn-primary" id="rdgAgain">Noch einmal</button>' +
        '<button class="btn" id="rdgHome">Zur Startseite</button></div></div></div>';
      $("#rdgAgain", root).addEventListener("click", startReading);
      $("#rdgHome", root).addEventListener("click", () => go("#/home"));
      return;
    }
    const t = s.texts[s.ti];
    if (s.qi >= t.q.length) { s.ti++; s.qi = 0; s.sel = -1; renderReading(root); return; }
    const q = t.q[s.qi];
    const ok = s.sel === q.a;
    root.innerHTML = '<div class="view rdg-view">' +
      '<div class="spread"><div class="eyebrow">Lesen · TestDaF</div>' +
      '<span class="small muted">Text ' + (s.ti + 1) + ' / ' + s.texts.length + ' · Aufgabe ' + (s.qi + 1) + ' / ' + t.q.length + '</span></div>' +
      '<div class="rdg-wrap">' +
        '<div class="rdg-art">' +
          '<h2 class="rdg-h">' + esc(t.t) + '</h2>' +
          '<div class="rdg-meta">' + esc(t.lvl) + ' · ' + esc(t.topic || "") + ' · ' + (t.w || 0) + ' Wörter</div>' +
          t.paras.map(p => '<p>' + esc(p) + '</p>').join("") +
        '</div>' +
        '<div class="rdg-qa">' +
          '<div class="rdg-q">' + esc(q.q) + '</div>' +
          '<div class="rdg-opts">' + q.o.map((x, k) =>
            '<button class="rdg-opt' + (s.sel === k ? (k === q.a ? " right" : " wrong") : "") +
            (s.sel >= 0 && k !== s.sel && k === q.a ? " right" : "") +
            (s.sel >= 0 && k !== q.a && k !== s.sel ? " dim" : "") +
            '" data-rc="' + k + '"' + (s.sel >= 0 ? " disabled" : "") + '>' +
            '<b>' + RDG_LETTER[k] + '</b><span>' + esc(x) + '</span></button>').join("") + '</div>' +
          '<div class="rdg-fb">' + (s.sel < 0 ? "" :
            '<span class="' + (ok ? "ok" : "no") + '">' + (ok ? "✓ Richtig" : "✗ Richtig ist " + RDG_LETTER[q.a]) + '</span>' +
            (q.why ? '<span class="why">' + esc(q.why) + '</span>' : "") +
            '<button class="btn btn-primary btn-sm" id="rdgNext">Weiter →</button>') + '</div>' +
        '</div>' +
      '</div>' +
      '</div>';
    $$("[data-rc]", root).forEach(b => b.addEventListener("click", () => {
      if (s.sel >= 0) return;
      s.sel = +b.getAttribute("data-rc"); s.asked++; if (s.sel === q.a) s.score++;
      renderReading(root);
    }));
    const nx = $("#rdgNext", root);
    if (nx) nx.addEventListener("click", () => { s.qi++; s.sel = -1; renderReading(root); });
  }

  /* ---------- 本轮完成 / 拼写测试 ---------- */
  function renderFinish(root) {
    const s = SESSION;
    const list = s.all || s.queue;
    const lit = list.filter(i => WK.mastered(WID[i])).length;
    const all = lit === list.length;
    root.innerHTML =
      '<div class="study" style="grid-template-columns:1fr"><section class="stage" style="min-height:auto">' +
      '<div class="stage-body"><div class="center-card" style="margin:10px auto">' +
        '<div class="big-emoji">' + (all ? "✓" : "◐") + "</div>" +
        '<div class="eyebrow" style="margin-top:10px">Runde geschafft · 本轮完成</div>' +
        "<h2 class=\"h1\" style=\"font-size:26px;margin-top:6px\">" + (all ? "所有单词都点亮了三次" : "这一轮走完了") + "</h2>" +
        '<p class="small muted" style="margin-top:8px">' +
          (all ? "三颗光点都亮了！再拼一遍这轮词，把写法也记牢（拼写不影响光点）。"
            : lit === 0
              ? "这次一个词都没点亮。「已知」加一点、「模糊」扣一点、「未知」清零——要满三颗光点，得靠「已知」连点三次。"
              : "还有 " + (list.length - lit) + " 个词没满三颗光点。「已知」加一点、「模糊」扣一点，光点只有靠「已知」才点得满。") + "</p>" +
        '<div class="kpis"><div class="kpi"><b>' + lit + " / " + list.length + "</b><span>三光点词</span></div>" +
        '<div class="kpi"><b>' + (s.log.k + s.log.f + s.log.u) + "</b><span>评分次数</span></div>" +
        '<div class="kpi"><b>' + s.log.k + "</b><span>已知</span></div></div>" +
        '<div class="row" style="justify-content:center;margin-top:16px">' +
          '<button class="btn btn-primary" id="spellStart">✍️ 拼写测试这 ' + list.length + " 个词 →</button>" +
          '<button class="btn" id="again">' + (s.title === "今日 20 词" ? "继续下一组 →" : "再来一轮") + "</button>" +
          '<button class="btn btn-ghost" id="backHome">回到首页</button>' +
        "</div></div></div></section></div>";
    const sp = $("#spellStart"); if (sp) sp.addEventListener("click", () => startSpellSession("ids", list, "本轮词"));
    $("#again").addEventListener("click", () => {
      const sc = s.scope, t = s.title; SESSION = null;
      if (t === "今日 20 词") { startDailySession(); return; }
      if (sc) startWordSession(sc, t); else startWordSessionFrom(list, t);
    });
    $("#backHome").addEventListener("click", () => { SESSION = null; go("#/home"); });
  }
  /* =========================================================
     拼写测试（独立会话 · 路由 #/spell）
     ========================================================= */
  let SPELL = null;

  function spellHintText(term) {
    const m = /^(der|die|das)\s+(.+)$/.exec(term);
    const bare = m ? m[2] : term;
    return (m ? m[1] + " " : "") + bare.charAt(0) + "…（共 " + bare.length + " 个字母）";
  }
  function spellQueue(kind, arg) {
    const limit = 20;
    if (kind === "ids") return (arg || []).slice();
    if (kind === "daily") return WK.dailyList().slice(0, limit);
    if (kind === "today") {
      const seen = WK.todayWids().slice();
      seen.sort((a, b) => ((WK.peek(WID[b]) || {}).last || 0) - ((WK.peek(WID[a]) || {}).last || 0));
      return seen.slice(0, limit);
    }
    if (kind === "due") return WK.dueWords(limit);
    if (kind === "weak") return WK.weakWords(limit);
    if (kind === "level") return WK.spellPool(arg, limit);
    return [];
  }
  function startSpellSession(kind, arg, title) {
    const ids = spellQueue(kind, arg);
    if (!ids.length) { toast("这个范围里还没有可以拼写的词"); return; }
    SPELL = { queue: ids, i: 0, typed: "", shown: false, right: 0, wrong: [], hint: 0,
      title: title || "拼写测试", startedAt: Date.now(), done: false, lastOk: true, lastMissing: false };
    go("#/spell");
    if (parseHash().name === "spell") renderSpell($("#view"));
  }

  function renderSpell(root) {
    const sp = SPELL;
    if (sp && !sp.done) { renderSpellRun(root); return; }
    if (sp && sp.done) { renderSpellDone(root); return; }
    /* ---- 入口页 ---- */
    const st = WK.spellStats();
    const plan = WK.todayPlan();
    const nToday = Math.min(20, WK.todayWids().length);
    const scopes = [
      { kind: "daily", label: "今日 20 词", n: plan.target },
      { kind: "today", label: "今天练过的词", n: nToday },
      { kind: "due", label: "待复习词", n: Math.min(20, WK.dueWords(20).length) },
      { kind: "weak", label: "易错词", n: WK.weakWords(20).length }
    ];
    root.innerHTML =
      '<div class="view"><div class="eyebrow">Buchstabieren · 拼写测试</div><h1 class="h1">拼写测试</h1>' +
      '<p class="lead">看中文写德语。拼写只记录对错，不改变光点；拼错的词可以马上再测一遍。</p>' +
      '<div class="card" style="margin-top:16px;max-width:820px">' +
        '<div class="row" style="gap:26px;align-items:flex-end;flex-wrap:wrap">' +
          '<div><b class="de" style="font-size:26px">' + st.today.n + '</b><div class="small muted">今天拼写</div></div>' +
          '<div><b class="de" style="font-size:26px">' + st.today.ok + '</b><div class="small muted">今天拼对</div></div>' +
          '<div><b class="de" style="font-size:26px">' + st.n + '</b><div class="small muted">累计拼写</div></div>' +
          '<div><b class="de" style="font-size:26px">' + st.pct + '%</b><div class="small muted">累计正确率</div></div></div>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:16px 0">' +
        '<div class="small muted" style="margin-bottom:10px">选一组词开始（每次最多 20 个）：</div>' +
        '<div class="row" style="flex-wrap:wrap;gap:8px">' +
          scopes.map(x => '<button class="btn btn-sm" data-spell="' + x.kind + '" data-label="' + x.label + '">' + x.label + ' · ' + x.n + "</button>").join("") +
        "</div>" +
        '<div class="small muted" style="margin:16px 0 8px">按等级抽词（没拼过的、光点少的优先）：</div>' +
        '<div class="row" style="flex-wrap:wrap;gap:8px">' +
          WK.LEVELS.map(l => '<button class="btn btn-sm" data-spell="level" data-arg="' + l + '" data-label="' + l + ' 词库">' + l + " · 20 词</button>").join("") +
        "</div>" +
      "</div></div>";
    $$("[data-spell]", root).forEach(b => b.addEventListener("click", () =>
      startSpellSession(b.getAttribute("data-spell"), b.getAttribute("data-arg") || null, b.getAttribute("data-label") || "拼写测试")));
  }

  function spellFeedback(w, sp) {
    const ok = sp.lastOk;
    return '<div class="spell-result ' + (ok ? "ok" : "bad") + '" style="margin:6px 0 10px;font-size:13px;color:' + (ok ? "var(--green)" : "var(--red)") + '">' +
      (ok ? (sp.lastMissing ? "对了，不过名词最好带上冠词：" : "拼写正确：") : "正确写法是：") +
      '<b class="de" style="margin-left:6px;font-size:16px">' + esc(w[0]) + "</b>" +
      (ok ? "" : '<div class="small muted" style="margin-top:4px">你写的是：' + esc(sp.typed || "（空）") + " · 词形：" + esc(w[1] || "—") + "</div>") +
      "</div>";
  }

  function renderSpellRun(root) {
    const sp = SPELL, total = sp.queue.length;
    const i = sp.queue[sp.i], w = W[i];
    root.innerHTML =
      '<div class="study" style="grid-template-columns:1fr"><section class="stage" style="min-height:auto">' +
      '<div class="stage-top"><span>Buchstabieren · ' + esc(sp.title) + '</span><span>' + (sp.i + 1) + " / " + total + " · 已拼对 " + sp.right + "</span></div>" +
      '<div class="stage-body">' +
        '<div class="prompt"><div class="kick">' + esc(posName(w)) + "</div>" +
        '<div class="example" style="font-size:24px">' + esc(w[2]) + "</div>" +
        (w[4] ? '<div class="example-zh">' + esc(w[4]) + "</div>" : "") +
        '<div class="row" style="justify-content:center;margin-top:10px;gap:8px">' +
          '<button class="btn btn-sm" type="button" id="spellListen">🔊 听发音（提示）</button>' +
          '<button class="btn btn-sm" type="button" id="spellHint">首字母提示</button></div>' +
        (sp.hint ? '<div class="small muted" style="margin-top:8px">提示：<b class="de">' + esc(spellHintText(w[0])) + "</b></div>" : "") +
        "</div>" +
        '<form class="spell" id="spellForm"><input id="spellIn" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="写出完整德语单词，名词请带冠词" value="' + esc(sp.typed) + '"' + (sp.shown ? " disabled" : "") + ">" +
        '<div class="hint">大小写、ä/ae、ß/ss 都算对；名词漏冠词也算对。</div>' +
        '<div id="spellFeed">' + (sp.shown ? spellFeedback(w, sp) : "") + "</div>" +
        '<div class="row" style="justify-content:center;gap:8px">' +
        (sp.shown
          ? '<button class="btn btn-primary" id="spellBtn" type="submit">' + (sp.i + 1 >= total ? "看结果 →" : "下一个 →") + "</button>"
          : '<button class="btn btn-primary" id="spellBtn" type="submit">检查拼写</button><button class="btn" id="spellSkip" type="button">不会，看答案</button>') +
        "</div></form>" +
      "</div></section></div>";
    const input = $("#spellIn");
    if (input && !sp.shown) { input.focus(); input.addEventListener("input", e => { sp.typed = e.target.value; }); }
    $("#spellForm").addEventListener("submit", e => {
      e.preventDefault();
      if (!sp.shown) {
        const r = WK.checkSpelling(sp.typed, i);
        sp.shown = true; sp.lastOk = r.ok; sp.lastMissing = r.missingArticle;
        sp.right += r.ok ? 1 : 0;
        if (!r.ok) sp.wrong.push(i);
        WK.spellRecord(WID[i], r.ok);
        renderSpell($("#view"));
        return;
      }
      sp.i++; sp.typed = ""; sp.shown = false; sp.hint = 0;
      if (sp.i >= sp.queue.length) sp.done = true;
      renderSpell($("#view"));
    });
    const skip = $("#spellSkip");
    if (skip) skip.addEventListener("click", () => {
      sp.shown = true; sp.lastOk = false; sp.lastMissing = false; sp.wrong.push(i);
      WK.spellRecord(WID[i], false);
      renderSpell($("#view"));
    });
    const hint = $("#spellHint");
    if (hint) hint.addEventListener("click", () => { sp.hint = 1; renderSpell($("#view")); });
    const li = $("#spellListen");
    if (li) li.addEventListener("click", () => speak(w[0], true));
  }

  function renderSpellDone(root) {
    const sp = SPELL, total = sp.queue.length, wrong = sp.wrong.slice();
    root.innerHTML =
      '<div class="study" style="grid-template-columns:1fr"><section class="stage" style="min-height:auto"><div class="stage-body">' +
      '<div class="center-card" style="margin:10px auto">' +
      '<div class="big-emoji">✍️</div><div class="eyebrow" style="margin-top:10px">Buchstabieren · 拼写测试</div>' +
      '<h2 class="h1" style="font-size:26px;margin-top:6px">拼对 ' + sp.right + " / " + total + "</h2>" +
      (wrong.length
        ? '<div class="small muted" style="margin-top:8px">要再看一眼的词：</div>' +
          '<div class="rows" style="margin-top:8px;text-align:left">' + wrong.map(i =>
            '<div class="wrow" data-word="' + i + '"><div class="t ' + art(W[i][0]) + '">' + termHTML(W[i][0]) + '</div><div class="m">' + esc(W[i][2]) + "</div></div>").join("") + "</div>"
        : '<p class="small muted" style="margin-top:8px">全对，很稳！</p>') +
      '<div class="row" style="justify-content:center;margin-top:16px;flex-wrap:wrap;gap:8px">' +
        (wrong.length ? '<button class="btn btn-primary" id="spellWrong">再测这 ' + wrong.length + " 个错词</button>" : "") +
        '<button class="btn" id="spellAgain">再来一组</button>' +
        '<button class="btn btn-ghost" id="backHome">回到首页</button>' +
      "</div></div></div></section></div>";
    const sw = $("#spellWrong"); if (sw) sw.addEventListener("click", () => startSpellSession("ids", wrong, "错词重测"));
    const sa = $("#spellAgain"); if (sa) sa.addEventListener("click", () => { SPELL = null; renderSpell($("#view")); });
    $("#backHome").addEventListener("click", () => { SPELL = null; go("#/home"); });
  }

  /* =========================================================
     今日 20 词列表
     ========================================================= */
  function renderToday(root) {
    const plan = WK.todayPlan();
    const seen = WK.todayWids();
    root.innerHTML =
      '<div class="view"><div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:14px"><div>' +
      '<div class="eyebrow">Tagesliste · ' + esc(WK.todayKey()) + '</div><h1 class="h1">今日 20 词</h1>' +
      '<p class="lead">每天固定 20 个词，当天内不变：到期复习词 + 下一课新词；新词不够时用学过的词补满，保证每天都是 20 词。</p></div>' +
      '<div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn btn-primary" id="todayStart">' + (plan.left ? "继续学剩下的 " + plan.left + " 词 →" : "再学 20 词 →") + "</button>" +
      '<button class="btn" id="todaySpell">✍️ 拼写这 20 词</button>' +
      '<button class="btn" id="todayNew">换一批</button></div></div>' +
      '<div class="card" style="margin-top:16px">' +
        '<div class="spread"><div class="small muted">今日进度</div><div class="small muted">' + plan.done + " / " + plan.target + "</div></div>" +
        '<div class="bar-track" style="margin-top:8px"><i style="width:' + plan.pct + '%"></i></div></div>' +
      '<div class="rows" style="margin-top:14px">' + plan.list.map((i, n) => {
        const w = W[i], done = seen.indexOf(i) >= 0, p = WK.points(WID[i]);
        return '<div class="wrow" data-word="' + i + '" style="--i:' + n + '">' +
          '<div class="t ' + art(w[0]) + '">' + termHTML(w[0]) + (w[1] ? '<span class="f">' + esc(w[1]) + "</span>" : "") + "</div>" +
          '<div class="m">' + esc(w[2]) + "</div>" +
          '<div class="r"><span class="badge ' + (done ? "gray" : "") + '">' + (done ? "今天已学 ✓" : "今天未学") + "</span>" + dotsHTML(p) + "</div></div>";
      }).join("") + "</div></div>";
    const st = $("#todayStart");
    if (st) st.addEventListener("click", () => startDailySession());
    const sp = $("#todaySpell"); if (sp) sp.addEventListener("click", () => startSpellSession("daily"));
    const nw = $("#todayNew"); if (nw) nw.addEventListener("click", () => { WK.dailyList(true); toast("已换一批 20 词"); render(); });
    bindWordCards(root);
  }

  /* =========================================================
     情景交际
     ========================================================= */
  const SCENE_ANS = {};    // sceneId -> { 题目序号: 选项序号 }
  function renderScenes(root) {
    const scenes = DATA.scenes || [];
    root.innerHTML =
      '<div class="view"><div class="eyebrow">Alltagssituationen · 情景交际</div><h1 class="h1">情景交际</h1>' +
      '<p class="lead">' + scenes.length + ' 个真实生活场景：先听整段对话，再记常用句型，最后做三道情景选择题。点 🔊 可以逐句听。</p>' +
      WK.LEVELS.map(l => {
        const list = scenes.filter(s => s.lvl === l);
        if (!list.length) return "";
        return '<div class="spread" style="margin:24px 0 10px"><h2 class="h2">' + l + " · " + list.length + " 个场景</h2></div>" +
          '<div class="grid g3">' + list.map(s =>
            '<button class="card click" data-scene="' + s.id + '"><div class="card-top"><span style="font-size:26px">' + s.emoji + "</span>" +
            '<span class="badge ' + s.lvl + '">' + s.lvl + "</span></div>" +
            '<div class="de" style="font-size:18px;font-weight:700;margin-top:6px">' + esc(s.zh) + "</div>" +
            '<div class="small muted">' + esc(s.de) + "</div>" +
            '<div class="small muted" style="margin-top:6px">' + s.lines.length + " 句对话 · " + s.phr.length + " 个句型 · " + s.quiz.length + " 道题</div></button>").join("") + "</div>";
      }).join("") +
      "</div>";
    $$("[data-scene]", root).forEach(b => b.addEventListener("click", () => go("#/scene/" + b.getAttribute("data-scene"))));
  }

  function renderScene(root, id) {
    const s = (DATA.scenes || []).filter(x => x.id === id)[0];
    if (!s) { root.innerHTML = '<div class="view"><p class="muted">没有这个场景。</p></div>'; return; }
    const ans = SCENE_ANS[s.id] || (SCENE_ANS[s.id] = {});
    const linesHTML = s.lines.map((ln, n) =>
      '<div class="sline" data-side="' + (n % 2 ? "b" : "a") + '">' +
        '<div class="swho">' + esc(ln[0]) + "</div>" +
        '<div class="sde de">' + esc(ln[1]) + ' <button class="mini-say" data-speak="' + esc(ln[1]) + '" title="朗读">🔊</button></div>' +
        '<div class="szh small muted">' + esc(ln[2]) + "</div></div>").join("");
    const phrHTML = s.phr.map(p =>
      '<div class="phr-row"><div><div class="de">' + esc(p[0]) + '</div><div class="small muted">' + esc(p[1]) + "</div></div>" +
      '<button class="mini-say" data-speak="' + esc(p[0]) + '" title="朗读">🔊</button></div>').join("");
    const quizHTML = s.quiz.map((q, qi) => {
      const chosen = ans[qi];
      const opts = WK.shuffled(q.opts.map((t, k) => ({ t: t, ok: k === q.a })), WK.hash(s.id + "-" + qi));
      const rightIdx = opts.map(o => o.ok).indexOf(true);
      return '<div class="quiz-q"><div class="q">' + (qi + 1) + ". " + esc(q.q) + "</div>" +
        '<div class="choices">' + opts.map((o, k) =>
          '<button class="choice' + (chosen === undefined ? "" : (k === rightIdx ? " right" : (chosen === k ? " wrong" : " dim"))) + '" data-sq="' + qi + '" data-oi="' + k + '"' + (chosen === undefined ? "" : " disabled") + ">" +
          "<span>" + esc(o.t) + "</span></button>").join("") + "</div>" +
        (chosen === undefined ? "" : '<div class="small muted" style="margin-top:6px">' + (chosen === rightIdx ? "✓ 答对了。" : "✗ 正确答案：" + esc(opts[rightIdx].t) + "。") + " " + esc(q.why || "") + "</div>") +
        "</div>";
    }).join("");
    root.innerHTML =
      '<div class="view"><div class="row" style="margin-bottom:10px"><button class="btn btn-sm" id="sceneBack">← 全部场景</button></div>' +
      '<div class="spread" style="align-items:flex-end;flex-wrap:wrap;gap:12px"><div>' +
      '<div class="eyebrow">' + s.emoji + " · " + s.lvl + " · " + esc(s.de) + "</div>" +
      '<h1 class="h1">' + esc(s.zh) + "</h1>" +
      '<p class="lead">' + esc(s.goal || "") + "</p></div>" +
      '<div class="row"><button class="btn btn-sm" id="sceneRead">🔊 整段朗读</button>' +
      '<button class="btn btn-sm" id="sceneQuizTop">🎯 直接做题</button></div></div>' +
      '<div class="card" style="margin-top:18px"><div class="eyebrow">Dialog · 对话</div>' +
      '<div class="slines" style="margin-top:10px">' + linesHTML + "</div></div>" +
      '<div class="card" style="margin-top:12px"><div class="eyebrow">Redemittel · 常用句型</div>' +
      '<div style="margin-top:10px">' + phrHTML + "</div></div>" +
      '<div class="card" style="margin-top:12px" id="sceneQuiz"><div class="eyebrow">Übung · 情景练习</div>' +
      '<div style="margin-top:10px">' + quizHTML + "</div></div></div>";
    $("#sceneBack").addEventListener("click", () => go("#/scenes"));
    $("#sceneRead").addEventListener("click", () => speak(s.lines.map(l => l[1]).join(", "), true));
    $("#sceneQuizTop").addEventListener("click", () => { const el = $("#sceneQuiz"); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" }); });
    $$("[data-sq]", root).forEach(b => b.addEventListener("click", () => {
      ans[+b.getAttribute("data-sq")] = +b.getAttribute("data-oi");
      renderScene(root, id);
    }));
  }

  /* =========================================================
     语法练习会话
     ========================================================= */
  function startTopicSession(tid) {
    startGrammarSession(tid, WK.TOPIC[tid].t, [tid]);
  }
  function startGrammarSession(tid, title, topicIds) {
    const qs = [];
    topicIds.forEach(id => {
      const t = WK.TOPIC[id];
      const list = t.qs.slice();
      // 优先没做对的
      list.sort((a, b) => {
        const ra = WK.state.qrec[a] || { ok: 0, bad: 0 }, rb = WK.state.qrec[b] || { ok: 0, bad: 0 };
        return (ra.ok - ra.bad) - (rb.ok - rb.bad);
      });
      list.slice(0, tid ? 6 : 4).forEach(q => qs.push(q));
    });
    if (!qs.length) { toast("这个专题还没有题目"); return; }
    SESSION = null;
    GSESSION = { topics: topicIds, title, qs, i: 0, phase: "ask", sel: -1, typed: "", ok: null, right: 0, done: false, startedAt: Date.now() };
    go("#/study");
    if (parseHash().name === "study") renderStudy($("#view"));
  }
  function renderGrammarSession(root) {
    const g = GSESSION;
    $("#crumbNow").textContent = "语法 · " + g.title;
    if (g.done) {
      const ratio = g.right / g.qs.length;
      const sug = ratio >= 0.9 ? "known" : ratio >= 0.5 ? "fuzzy" : "unknown";
      root.innerHTML =
        '<div class="study" style="grid-template-columns:1fr"><section class="stage" style="min-height:auto">' +
        '<div class="stage-body"><div class="center-card" style="margin:10px auto">' +
        '<div class="big-emoji">' + (ratio >= 0.9 ? "✓" : ratio >= 0.5 ? "◐" : "×") + "</div>" +
        '<div class="eyebrow" style="margin-top:10px">Grammatik · 练习完成</div>' +
        '<h2 class="h1" style="font-size:26px;margin-top:6px">答对 ' + g.right + " / " + g.qs.length + "</h2>" +
        '<p class="small muted" style="margin-top:6px">给这次练习定个记忆程度，决定下次什么时候出现。</p>' +
        ratingHTML("这次掌握得怎么样？").replace(/data-rate="(\w+)"/g, 'data-grate="$1"') +
        "</div></div></section></div>";
      $$("[data-grate]", root).forEach(b => b.addEventListener("click", () => {
        g.topics.forEach(t => WK.gradeTopic(t, b.getAttribute("data-grate")));
        GSESSION = null; toast("已记录"); go("#/grammar");
      }));
      return;
    }
    const q = WK.Q[g.qs[g.i]];
    const t = WK.TOPIC[q.topic];
    let body = "";
    if (q.kind === "cloze") {
      body = '<div class="prompt"><div class="kick">' + esc(t.t) + " · 填空</div>" +
        '<div class="example" style="font-size:20px">' + esc(q.s).replace(/___+/g, '<span class="blank">?</span>') + "</div></div>" +
        '<form class="spell" id="gForm"><input id="gIn" autocomplete="off" spellcheck="false" placeholder="填入空缺的词" value="' + esc(g.typed) + '">' +
        (g.phase === "reveal" ? '<div class="answer-box"><div class="zh">' + (g.ok ? "✓ 正确" : "✗ 正确答案：" + esc(q.ans[0])) + "</div>" +
          '<div class="note">' + esc(q.why) + "</div></div>" : "") +
        '<button class="btn btn-primary" type="submit">' + (g.phase === "reveal" ? "下一题 →" : "检查") + "</button></form>";
    } else if (q.kind === "choice") {
      const opts = WK.shuffled(q.opts, WK.hash(q.id));
      body = '<div class="prompt"><div class="kick">' + esc(t.t) + " · 选择</div>" +
        '<div class="example" style="font-size:20px">' + esc(q.s).replace(/___+/g, '<span class="blank">?</span>') + "</div></div>" +
        '<div class="choices">' + opts.map((o, k) => {
          const isRight = WK.norm(o) === WK.norm(q.ans[0]);
          let cls = "choice";
          if (g.phase === "reveal") {
            if (isRight) cls += " right";
            else if (k === g.sel) cls += " wrong";
            else cls += " dim";
          }
          return '<button class="' + cls + '" data-gopt="' + k + '"' + (g.phase === "reveal" ? " disabled" : "") + ">" +
            '<span class="num">' + (k + 1) + "</span><span>" + esc(o) + "</span></button>";
        }).join("") + "</div>" +
        (g.phase === "reveal" ? '<div class="answer-box"><div class="zh">' + (g.ok ? "✓ 正确" : "✗ 正确答案：" + esc(q.ans[0])) + "</div>" +
          '<div class="note">' + esc(q.why) + "</div></div>" +
          '<div class="row" style="margin-top:12px"><button class="btn btn-primary" id="gNext">下一题 →</button></div>' : "");
    } else {
      body = '<div class="prompt"><div class="kick">' + esc(t.t) + " · 判断正误</div>" +
        '<div class="example" style="font-size:20px">' + esc(q.s) + "</div></div>" +
        '<div class="choices" style="grid-template-columns:1fr 1fr">' +
        '<button class="choice' + (g.phase === "reveal" ? (q.ok ? " right" : " dim") : "") + '" data-gjudge="1"' + (g.phase === "reveal" ? " disabled" : "") + '><span class="num">✓</span><span>这句是对的</span></button>' +
        '<button class="choice' + (g.phase === "reveal" ? (!q.ok ? " right" : " dim") : "") + '" data-gjudge="0"' + (g.phase === "reveal" ? " disabled" : "") + '><span class="num">✗</span><span>这句有错</span></button></div>' +
        (g.phase === "reveal" ? '<div class="answer-box"><div class="zh">' + (g.ok ? "✓ 判断正确" : "✗ 判断错了") + "</div>" +
          (q.fix ? '<div class="note">正确说法：<b class="de">' + esc(q.fix) + "</b></div>" : "") +
          '<div class="note">' + esc(q.why) + "</div></div>" +
          '<div class="row" style="margin-top:12px"><button class="btn btn-primary" id="gNext">下一题 →</button></div>' : "");
    }
    root.innerHTML =
      '<div class="study" style="grid-template-columns:1fr"><section class="stage" style="min-height:auto">' +
      '<div class="stage-top"><span>' + esc(g.title) + "</span><span>" + (g.i + 1) + " / " + g.qs.length + " · 答对 " + g.right + "</span></div>" +
      '<div class="stage-body">' + body + "</div></section></div>";
    const input = $("#gIn");
    if (input) {
      input.focus();
      input.addEventListener("input", e => { g.typed = e.target.value; });
      $("#gForm").addEventListener("submit", e => {
        e.preventDefault();
        if (g.phase === "ask") {
          g.ok = WK.checkQuestion(q, g.typed);
          if (g.ok) g.right++;
          WK.recordAnswer(q.id, g.ok);
          g.phase = "reveal";
          renderStudy($("#view"));
        } else { nextGrammarQuestion(); }
      });
    }
    $$("[data-gopt]", root).forEach(b => b.addEventListener("click", () => {
      const opts = WK.shuffled(q.opts, WK.hash(q.id));
      g.sel = +b.getAttribute("data-gopt");
      g.ok = WK.norm(opts[g.sel]) === WK.norm(q.ans[0]);
      if (g.ok) g.right++;
      WK.recordAnswer(q.id, g.ok);
      g.phase = "reveal";
      renderStudy($("#view"));
    }));
    $$("[data-gjudge]", root).forEach(b => b.addEventListener("click", () => {
      g.ok = (b.getAttribute("data-gjudge") === "1") === !!q.ok;
      if (g.ok) g.right++;
      WK.recordAnswer(q.id, g.ok);
      g.phase = "reveal";
      renderStudy($("#view"));
    }));
    const nx = $("#gNext"); if (nx) nx.addEventListener("click", nextGrammarQuestion);
  }
  function nextGrammarQuestion() {
    const g = GSESSION;
    g.i++; g.phase = "ask"; g.sel = -1; g.typed = ""; g.ok = null;
    if (g.i >= g.qs.length) g.done = true;
    renderStudy($("#view"));
  }

  /* =========================================================
     键盘
     ========================================================= */
  document.addEventListener("keydown", e => {
    if (e.repeat) return;                      // 长按不重复触发，防止一次按键跳过整轮
    if (e.target && /input|textarea/i.test(e.target.tagName)) {
      if (e.key === "Enter" && e.target.form) return; // 交给表单
      return;
    }
    if (GSESSION) {
      if (GSESSION.phase === "reveal" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); nextGrammarQuestion(); }
      return;
    }
    if (!SESSION || SESSION.finished) return;
    const s = SESSION;
    if (e.key === "f" || e.key === "F") { speak(W[s.queue[s.pos]][0], true); return; }
    if (s.phase === "choice" && s.sel < 0 && /^[1-4]$/.test(e.key)) {
      const k = +e.key - 1;
      if (k < s.opts.texts.length) chooseOption(k);
      return;
    }
    if (s.phase === "choice" && s.sel >= 0 && s.graded && (e.key === " " || e.key === "Enter")) {
      e.preventDefault(); s.graded = false; advanceWord(); return;
    }
    if ((s.phase === "recall2" || s.phase === "recall3") && !s.revealed && (e.key === " " || e.key === "Enter")) {
      e.preventDefault(); s.revealed = true; renderStudy($("#view")); return;
    }
    const rated = s.phase === "choice" ? s.sel >= 0 : (s.mode === "speed" || s.revealed);
    if (rated) {
      if (e.key === "q" || e.key === "Q") rateWord("known");
      else if (e.key === "w" || e.key === "W") rateWord("fuzzy");
      else if (e.key === "e" || e.key === "E") rateWord("unknown");
    }
  });

  /* =========================================================
     视频要点（E:\德语 的 426 个课程视频，离线转写 + 要点）
     ========================================================= */
  const VIDS = () => (DATA.videos || []);
  function mmss(sec) { const m = Math.floor((sec || 0) / 60), s = Math.floor((sec || 0) % 60); return m + ":" + (s < 10 ? "0" : "") + s; }
  function vText(v) {
    if (v._t == null) v._t = ((v.ti || "") + " " + (v.kp || []).join(" ") + " " + (v.sg || []).map(s => s[2]).join(" ")).toLowerCase();
    return v._t;
  }
  function vLessonLabel(list) {
    const ls = list[0].ls || "";
    const ut = (list.find(x => x.ut) || {}).ut || "";
    let head = ls.replace(/&.*$/, "").replace(/：.*$/, "").trim();
    if (/^Ei[hn]+heit/i.test(head)) head = "Einheit " + (head.match(/\d+/) || [""])[0];
    return ut ? head + " · " + ut : ls.replace(/&/g, " · ");
  }
  function renderVideos(root) {
    const vids = VIDS();
    const q = (UI.vq || "").trim().toLowerCase();
    const lvl = UI.vlv || "";
    let list = vids;
    if (lvl) list = list.filter(v => v.lv === lvl);
    let hits = null;
    if (q) {
      hits = [];
      for (const v of list) {
        if (vText(v).indexOf(q) < 0) continue;
        const seg = (v.sg || []).find(s => s[2].toLowerCase().indexOf(q) >= 0);
        hits.push({ v, seg });
      }
    }
    const levels = [];
    vids.forEach(v => { if (levels.indexOf(v.lv) < 0) levels.push(v.lv); });

    let body = "";
    if (hits) {
      body = '<div class="small muted" style="margin:6px 0 10px">找到 ' + hits.length + " 个视频提到「" + esc(q) + "」</div>" +
        (hits.length ? '<div class="rows">' + hits.slice(0, 120).map((h, n) => {
          const v = h.v;
          return '<a class="wrow vrow" href="#/video/' + v.i + '" style="--i:' + n + '">' +
            '<div class="t"><span class="badge ' + esc(v.lv.split(".")[0]) + '">' + esc(v.lv) + "</span> " + esc(v.ti) + "</div>" +
            '<div class="m">' + (h.seg ? '<span class="vt">' + mmss(h.seg[0]) + "</span> " + esc(h.seg[2].slice(0, 90)) : esc((v.kp || [])[0] || "")) + "</div>" +
            '<div class="r small muted">' + esc(v.ls.replace(/&/g, " · ")) + " · " + esc(v.sc || "") + "</div></a>";
        }).join("") + "</div>" : '<div class="card" style="padding:24px;text-align:center" class="small muted">没找到，换个词试试</div>');
    } else {
      // 按 课程 → 课 → 小节 分组
      const groups = {};
      list.forEach(v => { const k = v.lv + "||" + v.ls; (groups[k] = groups[k] || []).push(v); });
      let curLv = null, html = "";
      Object.keys(groups).forEach(k => {
        const g = groups[k];
        if (g[0].lv !== curLv) {
          curLv = g[0].lv;
          const n = Object.keys(groups).filter(x => x.indexOf(curLv + "||") === 0).length;
          html += '<div class="spread" style="margin:22px 0 8px"><h2 class="h2">' + esc(curLv) + " 基础课</h2><span class=\"small muted\">" + n + " 课</span></div>";
        }
        const mins = Math.round(g.reduce((a, v) => a + (v.du || 0), 0));
        html += '<details class="vlesson"><summary><b>' + esc(vLessonLabel(g)) + "</b><span class=\"small muted\">" + g.length + " 个视频 · " + mins + " 分钟</span></summary>" +
          '<div class="rows">' + g.map((v, n) =>
            '<a class="wrow vrow" href="#/video/' + v.i + '" style="--i:' + n + '">' +
              '<div class="t">' + (v.sc ? '<span class="badge gray">' + esc(v.sc) + "</span> " : "") + esc(v.ti) + "</div>" +
              '<div class="m">' + esc((v.kp || [])[0] || "（没有转写）") + "</div>" +
              '<div class="r small muted">' + (v.du ? Math.round(v.du) + " 分钟" : "") + "</div></a>").join("") + "</div></details>";
      });
      body = html || '<div class="small muted">没有视频</div>';
    }

    root.innerHTML =
      '<div class="view">' +
      '<div class="eyebrow">Video · 课程要点</div><h1 class="h1">视频要点</h1>' +
      '<p class="lead">E:\\德语 里的 ' + vids.length + " 个课程视频（" + Math.round(vids.reduce((a, v) => a + (v.du || 0), 0) / 60) + " 小时）：每个视频一段要点 + 完整逐句转写，还能直接搜「哪个视频讲过」。转写是离线语音识别，专有名词可能有错字。</p>" +
      '<div class="row" style="margin:10px 0 8px;flex-wrap:wrap;gap:8px">' +
        '<div class="search" style="flex:1 1 160px;min-width:0;max-width:420px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input id="vq" placeholder="搜视频：虚拟式、点餐、可分动词…" value="' + esc(UI.vq || "") + '"></div>' +
        '<div class="tabs"><button class="tab' + (lvl ? "" : " on") + '" data-vlv="">全部</button>' +
        levels.map(l => '<button class="tab' + (l === lvl ? " on" : "") + '" data-vlv="' + esc(l) + '">' + esc(l) + "</button>").join("") + "</div>" +
      "</div>" + body + "</div>";

    const inp = $("#vq", root);
    if (inp) {
      inp.addEventListener("input", e => { UI.vq = e.target.value; renderVideos(root); const x = $("#vq"); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } });
    }
    $$("[data-vlv]", root).forEach(b => b.addEventListener("click", () => { UI.vlv = b.getAttribute("data-vlv"); renderVideos(root); }));
  }

  function renderVideo(root, arg) {
    const vids = VIDS();
    const i = +arg, v = vids[i];
    if (!v) { root.innerHTML = '<div class="view"><p class="lead">没有这个视频</p></div>'; return; }
    const u = v.un && WK.UNIT[v.un] ? WK.UNIT[v.un] : null;
    const words = u ? (u.w || []).slice(0, 8).map(k => W[k]).filter(Boolean) : [];
    const segs = v.sg || [];
    root.innerHTML =
      '<div class="view">' +
      '<div class="row" style="margin-bottom:10px"><button class="btn btn-sm" id="vBack">← 视频要点</button>' +
      '<button class="btn btn-sm" id="vPrev"' + (i > 0 ? "" : " disabled") + ">上一个</button>" +
      '<button class="btn btn-sm" id="vNext"' + (i < vids.length - 1 ? "" : " disabled") + ">下一个</button></div>" +
      '<div class="eyebrow">' + esc(v.lv) + " · " + esc(v.ls.replace(/&/g, " · ")) + (v.sc ? " · " + esc(v.sc) : "") + "</div>" +
      '<h1 class="h1">' + esc(v.ti) + "</h1>" +
      '<p class="lead">⏱ 约 ' + Math.round(v.du) + " 分钟 · " + esc(v.rel) + "</p>" +
      '<div class="card" style="margin-top:12px"><div class="eyebrow">Kernpunkte · 本视频要点</div>' +
        (v.kp && v.kp.length
          ? '<ol class="vpoints">' + v.kp.map((k, n) => "<li>" + esc(k) + "</li>").join("") + "</ol>"
          : '<div class="small muted">这个视频没有转写，暂无要点。</div>') +
        '<div class="small muted" style="margin-top:8px">要点由语音转写自动整理（离线识别，可能有错字），详细内容看下面的逐句转写。</div></div>' +
      (v.gw && v.gw.length ? '<div class="card" style="margin-top:12px"><div class="eyebrow">Schlüsselwörter · 本视频德语词</div>' +
        '<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">' + v.gw.map(g => '<span class="badge gray">' + esc(g) + "</span>").join("") + "</div></div>" : "") +
      (u ? '<div class="card" style="margin-top:12px"><div class="spread"><div class="eyebrow">Passende Lektion · 对应课程单元</div><span class="badge ' + esc(u.lvl) + '">' + esc(u.id) + "</span></div>" +
        '<div class="de" style="font-size:20px;font-weight:700;margin-top:6px">' + esc(u.de) + "</div>" +
        '<div class="small muted">' + esc(u.zh) + " · 单元 " + u.n + " · " + u.w.length + " 词</div>" +
        (words.length ? '<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">' + words.map(w => '<span class="badge gray">' + esc(w[0]) + " " + esc(w[2]) + "</span>").join("") + "</div>" : "") +
        '<div class="row" style="margin-top:10px"><button class="btn btn-sm btn-brick" id="vUnitStart">学这一课（' + (WK.state.set.per || 10) + " 词）</button>" +
        '<button class="btn btn-sm" id="vUnit">看单元详情 →</button></div></div>' : "") +
      '<div class="card" style="margin-top:12px"><div class="spread"><div class="eyebrow">Transkript · 逐句转写</div>' +
        '<span class="small muted">' + segs.length + " 句</span></div>" +
        (segs.length ? '<div class="vsegs">' + segs.map(s => '<div class="vseg"><span class="vt">' + mmss(s[0]) + '</span><span class="vx">' + esc(s[2]) + "</span></div>").join("") + "</div>"
          : '<div class="small muted">（没有转写）</div>') + "</div>" +
      "</div>";

    $("#vBack").addEventListener("click", () => go("#/videos"));
    const pv = $("#vPrev"); if (pv) pv.addEventListener("click", () => go("#/video/" + (i - 1)));
    const nx = $("#vNext"); if (nx) nx.addEventListener("click", () => go("#/video/" + (i + 1)));
    if (u) {
      const a = $("#vUnitStart"); if (a) a.addEventListener("click", () => startUnitSession(u.id));
      const b = $("#vUnit"); if (b) b.addEventListener("click", () => go("#/unit/" + u.id));
    }
  }

  /* =========================================================
     资料库（E:\BaiduNetdiskDownload 与 E:\德语 的电子书）
     ========================================================= */
  function renderLibrary(root) {
    const lib = DATA.library || { books: [] };
    const books = lib.books || [];
    const cats = [];
    books.forEach(b => { if (cats.indexOf(b.cat) < 0) cats.push(b.cat); });
    const cat = UI.libcat || "";
    const shown = cat ? books.filter(b => b.cat === cat) : books;
    root.innerHTML =
      '<div class="view">' +
      '<div class="eyebrow">Bibliothek · 资料库</div><h1 class="h1">资料库</h1>' +
      '<p class="lead">E:\\BaiduNetdiskDownload 与 E:\\德语 里的电子书：' + books.length + " 本书。书本身是 PDF（原文件在电脑上），这里列出书目、页数和简介；有文字层的、以及扫描件经 OCR 识别的，都可以点开直接看原文。</p>" +
      '<div class="tabs" style="margin:10px 0 4px"><button class="tab' + (cat ? "" : " on") + '" data-libcat="">全部 ' + books.length + "</button>" +
        cats.map(c => '<button class="tab' + (c === cat ? " on" : "") + '" data-libcat="' + esc(c) + '">' + esc(c) + "</button>").join("") + "</div>" +
      '<div class="rows" style="margin-top:10px">' + shown.map((b, n) => {
        const bi = books.indexOf(b);
        return '<div class="wrow librow" style="--i:' + n + '"><div class="t"><span class="badge gray">' + esc(b.cat) + "</span> " + esc(b.t) + "</div>" +
        '<div class="m">' + esc(b.note || "") + "</div>" +
        '<div class="r small muted">' + b.p + " 页 · " + b.mb + " MB" + (b.ocr ? ' · <span class="badge">OCR 文字</span>' : (b.text ? ' · <span class="badge">有文字版</span>' : "")) + "</div>" +
        ((b.img || b.text) ? '<div class="libimgrow">' +
          (b.img ? '<img class="libthumb" loading="lazy" alt="" src="img/lib/' + bi + '/1.webp"><button class="btn btn-sm" data-libimg="' + bi + '">🖼 看图 · ' + b.img + " 页</button>" : "") +
          (b.text ? '<button class="btn btn-sm" data-libread="' + bi + '">📖 阅读' + (readStore(bi).pct ? " · 已读 " + readStore(bi).pct + "%" : "") + "</button>" : "") +
        "</div>" : "") +
        (b.text ? '<div class="libtext"><div class="small muted" style="white-space:pre-wrap;max-height:260px;overflow:auto;margin-top:6px">' + esc(b.text.slice(0, 4000)) + (b.text.length > 4000 ? "\n……" : "") + "</div></div>" : "") +
        "</div>";
      }).join("") + "</div>" +
      "</div>";

    $$("[data-libcat]", root).forEach(b => b.addEventListener("click", () => { UI.libcat = b.getAttribute("data-libcat"); renderLibrary(root); }));
    $$("[data-libimg]", root).forEach(b => b.addEventListener("click", () => { UI.libimgPage = 0; go("#/libimg/" + b.getAttribute("data-libimg")); }));
    $$("[data-libread]", root).forEach(b => b.addEventListener("click", () => go("#/read/" + b.getAttribute("data-libread"))));
  }

  /* =========================================================
     资料库 · 看图（图解词典 / 绘本漫画的页面图，img/lib/<书序号>/<页>.webp）
     ========================================================= */
  function renderLibImg(root, arg) {
    const lib = DATA.library || { books: [] };
    const bi = parseInt(arg, 10), b = (lib.books || [])[bi];
    if (!b || !b.img) {
      root.innerHTML = '<div class="view"><div class="eyebrow">Bibliothek · 资料库</div><h1 class="h1">没有页面图</h1><p class="lead">这本书没有内置页面图片。</p></div>';
      return;
    }
    const n = b.img;
    let savedP = 1;
    try { savedP = parseInt(localStorage.getItem("wk.img." + bi), 10) || 1; } catch (e) { savedP = 1; }
    let p = Math.max(1, Math.min(n, UI.libimgPage || savedP));
    const srcOf = q => "img/lib/" + bi + "/" + q + ".webp";
    root.innerHTML =
      '<div class="libimg-screen">' +
        '<div class="libimg-top"><b>' + esc(b.t) + '</b><span class="libimg-pos" id="libimgPos">' + p + " / " + n + '</span>' +
          '<span class="libimg-zoombox"><span data-zoom="-1" title="缩小">−</span><span id="libimgZoom">100%</span><span data-zoom="1" title="放大">＋</span></span>' +
          '<span class="tiles-btns"><span data-libimgclose="1" title="关闭">✕</span></span></div>' +
        '<div class="libimg-body" id="libimgBody"><img id="libimgPic" src="' + srcOf(p) + '" alt=""></div>' +
        '<div class="libimg-foot"><button data-libimgpage="-1">‹</button><span class="small muted" id="libimgFoot">第 ' + p + " / " + n + ' 页 · 点图翻页 · 双击放大</span><button data-libimgpage="1">›</button></div>' +
      '</div>';
    const pic = $("#libimgPic", root), pos = $("#libimgPos", root), foot = $("#libimgFoot", root);
    const prev = $('[data-libimgpage="-1"]', root), next = $('[data-libimgpage="1"]', root);
    const bodyEl = $("#libimgBody", root), zoomEl = $("#libimgZoom", root);
    const wrap = pic;
    const preload = q => { if (q >= 1 && q <= n && typeof Image === "function") { const im = new Image(); im.src = srcOf(q); } };
    let z = 1, tx = 0, ty = 0, lastTouch = 0;
    function applyZoom() {
      if (wrap) wrap.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + z + ")";
      if (zoomEl) zoomEl.textContent = Math.round(z * 100) + "%";
    }
    function clampPan() {
      if (!wrap || !bodyEl) return;
      const mx = Math.max(0, (wrap.offsetWidth * z - bodyEl.clientWidth) / 2);
      const my = Math.max(0, (wrap.offsetHeight * z - bodyEl.clientHeight) / 2);
      tx = Math.max(-mx, Math.min(mx, tx));
      ty = Math.max(-my, Math.min(my, ty));
    }
    function setZoom(nz) {
      nz = Math.max(1, Math.min(5, nz));
      z = nz;
      if (z === 1) { tx = 0; ty = 0; }
      clampPan(); applyZoom();
    }
    function show(q) {
      p = Math.max(1, Math.min(n, q)); UI.libimgPage = p;
      try { localStorage.setItem("wk.img." + bi, String(p)); } catch (e) { }
      if (pic) pic.src = srcOf(p);
      if (pos) pos.textContent = p + " / " + n;
      if (foot) foot.textContent = "第 " + p + " / " + n + " 页 · 点图翻页 · 双击放大";
      if (prev) prev.disabled = p <= 1;
      if (next) next.disabled = p >= n;
      setZoom(1);
      preload(p + 1); preload(p - 1);
    }
    show(p);
    if (prev) prev.addEventListener("click", () => show(p - 1));
    if (next) next.addEventListener("click", () => show(p + 1));
    $$("[data-zoom]", root).forEach(btn => btn.addEventListener("click", () => {
      setZoom(z * (btn.getAttribute("data-zoom") === "1" ? 1.3 : 1 / 1.3));
    }));
    if (pic) pic.addEventListener("click", () => { if (z === 1 && Date.now() - lastTouch > 500) show(p + 1); });
    const close = $("[data-libimgclose]", root);
    if (close) close.addEventListener("click", () => go("#/library"));
    if (bodyEl) {
      let sx = 0, sy = 0, moved = false, pinchD = 0, pinchZ = 1, lastTap = 0, dragging = false, mx = 0, my = 0;
      const dist = t => { const a = t[0], c = t[1]; return Math.sqrt(Math.pow(a.clientX - c.clientX, 2) + Math.pow(a.clientY - c.clientY, 2)); };
      bodyEl.addEventListener("touchstart", e => {
        lastTouch = Date.now();
        if (e.touches.length === 2) { pinchD = dist(e.touches); pinchZ = z; }
        else if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; }
      }, { passive: true });
      bodyEl.addEventListener("touchmove", e => {
        if (e.touches.length === 2) {
          if (pinchD > 0) { setZoom(pinchZ * dist(e.touches) / pinchD); if (e.preventDefault) e.preventDefault(); }
        } else if (e.touches.length === 1 && z > 1) {
          const t = e.touches[0];
          tx += t.clientX - sx; ty += t.clientY - sy; sx = t.clientX; sy = t.clientY;
          moved = true; clampPan(); applyZoom();
          if (e.preventDefault) e.preventDefault();
        }
      }, { passive: false });
      bodyEl.addEventListener("touchend", e => {
        if (e.touches.length) return;
        const now = Date.now();
        if (now - lastTap < 320 && !moved) { lastTap = 0; setZoom(z > 1 ? 1 : 2.2); return; }
        lastTap = now;
        if (moved || z > 1) return;
        const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(p + (dx < 0 ? 1 : -1));
      }, { passive: true });
      // 桌面：双击放大 / 放大后拖动
      bodyEl.addEventListener("dblclick", e => { if (e.preventDefault) e.preventDefault(); setZoom(z > 1 ? 1 : 2.2); });
      bodyEl.addEventListener("mousedown", e => { if (z > 1) { dragging = true; mx = e.clientX; my = e.clientY; } });
      bodyEl.addEventListener("mousemove", e => {
        if (!dragging) return;
        tx += e.clientX - mx; ty += e.clientY - my; mx = e.clientX; my = e.clientY;
        clampPan(); applyZoom();
      });
      bodyEl.addEventListener("mouseleave", () => { dragging = false; });
      bodyEl.addEventListener("mouseup", () => { dragging = false; });
    }
    if (!window.__libimgKey) {
      window.__libimgKey = e => {
        if (location.hash.indexOf("#/libimg") !== 0) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const r = $("#view");
          if (!r) return;
          const b1 = $('[data-libimgpage="' + (e.key === "ArrowRight" ? 1 : -1) + '"]', r);
          if (b1 && !b1.disabled) b1.click();
        }
      };
      document.addEventListener("keydown", window.__libimgKey);
    }
  }

  /* =========================================================
     阅读器（全屏阅读 · 进度保存 · 字号可调）
     ========================================================= */
  function readStore(bi) {
    try { return JSON.parse(localStorage.getItem("wk.read." + bi) || "null") || {}; } catch (e) { return {}; }
  }
  function readSave(bi, obj) {
    try { localStorage.setItem("wk.read." + bi, JSON.stringify(obj)); } catch (e) { }
  }
  function renderReader(root, arg) {
    const lib = DATA.library || { books: [] };
    const bi = parseInt(arg, 10), b = (lib.books || [])[bi];
    if (!b || !b.text) {
      root.innerHTML = '<div class="view"><div class="eyebrow">Bibliothek · 资料库</div><h1 class="h1">没有文字版</h1><p class="lead">这本书没有可读的文字内容。</p></div>';
      return;
    }
    const paras = String(b.text).split(/\n+/).map(t => t.trim()).filter(Boolean);
    if (!paras.length) paras.push("");
    const total = paras.length;
    const st = readStore(bi);
    let fontPx = Math.max(14, Math.min(30, +st.font || 17));
    let idx = Math.max(0, Math.min(total - 1, +st.idx || 0));
    root.innerHTML =
      '<div class="reader-screen">' +
        '<div class="reader-top"><b>' + esc(b.t) + '</b><span class="reader-pct" id="readerPct"></span>' +
          '<span class="tiles-btns">' +
            '<span data-rfont="-1" title="字号小一点">A−</span>' +
            '<span data-rfont="1" title="字号大一点">A＋</span>' +
            '<span data-rexit="1" title="退出阅读">✕</span>' +
          '</span></div>' +
        '<div class="reader-body" id="readerBody"><div class="reader-text" id="readerText"></div></div>' +
        '<div class="reader-foot"><span id="readerInfo"></span></div>' +
      '</div>';
    const bodyEl = $("#readerBody", root), textEl = $("#readerText", root);
    const pctEl = $("#readerPct", root), infoEl = $("#readerInfo", root);
    let shown = 0;
    const CHUNK = 120;
    function append() {
      const end = Math.min(total, shown + CHUNK);
      let h = "";
      for (let i = shown; i < end; i++) h += '<p data-pi="' + i + '">' + esc(paras[i]) + "</p>";
      if (typeof textEl.insertAdjacentHTML === "function") textEl.insertAdjacentHTML("beforeend", h); else textEl.innerHTML = textEl.innerHTML + h;
      shown = end;
    }
    while (shown <= idx && shown < total) append();
    if (!shown) append();
    textEl.style.fontSize = fontPx + "px";
    function curIdx() {
      const ch = textEl.children; if (!ch.length) return 0;
      const top = bodyEl.scrollTop + 6;
      let lo = 0, hi = ch.length - 1, ans = 0;
      while (lo <= hi) {
        const m = (lo + hi) >> 1;
        if (ch[m].offsetTop <= top) { ans = m; lo = m + 1; } else hi = m - 1;
      }
      return ans;
    }
    let saveT = 0;
    function save(force) {
      clearTimeout(saveT);
      const put = () => { const ci = curIdx(); readSave(bi, { idx: ci, font: fontPx, pct: Math.round((ci + 1) / total * 100) }); };
      if (force) put(); else saveT = setTimeout(put, 450);
    }
    function refresh() {
      const ci = curIdx();
      if (pctEl) pctEl.textContent = "已读 " + Math.round((ci + 1) / total * 100) + "%";
      if (infoEl) infoEl.textContent = "第 " + (ci + 1) + " / " + total + " 段 · 字号 " + fontPx;
    }
    const at = textEl.children[idx];
    if (at) bodyEl.scrollTop = Math.max(0, at.offsetTop - 12);
    refresh();
    bodyEl.addEventListener("scroll", () => {
      if (shown < total && bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 900) append();
      refresh(); save();
    }, { passive: true });
    $$("[data-rfont]", root).forEach(btn => btn.addEventListener("click", () => {
      const ci = curIdx();
      fontPx = Math.max(14, Math.min(30, fontPx + (+btn.getAttribute("data-rfont")) * 2));
      textEl.style.fontSize = fontPx + "px";
      const t2 = textEl.children[ci];
      if (t2) bodyEl.scrollTop = Math.max(0, t2.offsetTop - 12);
      refresh(); save(true);
    }));
    const ex = $("[data-rexit]", root);
    if (ex) ex.addEventListener("click", () => { save(true); go("#/library"); });
  }

  /* =========================================================
     沉浸式拍立得词卡（全屏 · 上下自由滑动）
     ========================================================= */
  let TILES = null;   // { ids:[...], rated:{}, scroll:0 }
  function tilesInit() {
    let ids = WK.todayPlan().list.slice();
    if (!ids.length) ids = WK.dailyList().slice();
    TILES = { ids, rated: {}, scroll: 0 };
  }
  function renderTiles(root) {
    if (!TILES) tilesInit();
    const ids = TILES.ids, total = ids.length;
    const plan = WK.todayPlan();
    const known = Object.keys(TILES.rated).filter(k => TILES.rated[k] === "known").length;
    const ratedAll = Object.keys(TILES.rated).length;
    const pct = total ? Math.round(ratedAll / total * 100) : 0;
    const card = (i, k) => {
      const w = W[i], p = WK.points(WID[i]);
      const kind = TILES.rated[i];
      const lv = String(w[5] || "").startsWith("X-") ? String(w[5]).slice(2) : String(w[5] || "").split("-")[0];
      const hue = (i * 47) % 360, hue2 = (hue + 26) % 360;
      const tilt = (((i * 37) % 7) - 3) * 0.85;
      const dx = (((i * 53) % 5) - 2) * 5;
      const dy = (((i * 29) % 5) - 2) * 6;
      const forms = (w[1] && w[1] !== "—") ? w[1] : "";
      const note0 = w[8] || "";
      const POSZ = { n: "名词", v: "动词", adj: "形容词", adv: "副词", phrase: "短语", other: "其他" };
      const KINDZ = { verb_sep: "可分动词", verb_insep: "不可分动词", adj_suffix: "带后缀形容词", adj_un: "un- 否定形容词", person: "人称名词", phrase: "固定短语", abstract: "抽象名词" };
      const th = (DATA.themes || {})[w[6]];
      const un = (WK.UNIT || {})[w[5]];
      const pz = POSZ[w[9]] || "", kz = KINDZ[w[10]] || "";
      let note = note0;
      if (!note) {
        const nb = [];
        if (kz || pz) nb.push(kz ? kz + (pz ? "（" + pz + "）" : "") : pz);
        if (forms) nb.push(forms);
        if (th && th.zh) nb.push("主题：" + th.zh);
        if (un && un.zh) nb.push("出自 " + w[5] + " " + un.zh);
        note = nb.join(" · ");
      }
      const chips = [];
      if (pz) chips.push('<i class="chip">' + esc(pz) + '</i>');
      if (kz) chips.push('<i class="chip">' + esc(kz) + '</i>');
      if (th && th.zh) chips.push('<i class="chip">' + esc((th.emoji ? th.emoji + " " : "") + th.zh) + '</i>');
      const sd = (DATA.senses || {})[w[0]] || null;
      const senseHTML = (sd && sd.s && sd.s.length)
        ? '<div class="t-senses"><b>一词多义</b>' + sd.s.map(x =>
            '<div class="t-sense"><span class="s-zh">' + esc(x[0]) + '</span><span class="s-de">' + esc(x[1]) + '</span>' +
            (x[2] ? '<span class="s-zh2">' + esc(x[2]) + '</span>' : "") + '</div>').join("") + '</div>'
        : "";
      const moreHTML = (sd && sd.e && sd.e.length)
        ? '<div class="t-moreex"><b>更多例句</b>' + sd.e.map(x =>
            '<div class="t-exbox"><span class="t-ex-de">' + esc(x[0]) + '</span><span class="t-ex-zh">' + esc(x[1] || "") + '</span></div>').join("") + '</div>'
        : "";
      const cn = (DATA.conj || {})[i];
      let conjHTML = "";
      if (cn && cn.p && cn.p.length === 6) {
        const PR = ["ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"];
        conjHTML = '<div class="t-conj">' +
          '<div class="t-conj-h"><b>现在时变位</b><span>' + esc(cn.r || "") + '</span></div>' +
          '<div class="t-conj-grid">' + cn.p.map((f, x) => '<span class="pr">' + PR[x] + '</span><span class="fm">' + esc(f) + '</span>').join("") + '</div>' +
          ((cn.pr || cn.pp) ? '<div class="t-conj-pp">' + (cn.pr ? '过去式 <b>' + esc(cn.pr) + '</b>' : '') + (cn.pp ? (cn.pr ? " · " : "") + '第二分词 <b>' + esc(cn.pp) + '</b>' : '') + '</div>' : '') +
        '</div>';
      }
      return '<div class="tile' + (kind ? " " + kind : "") + '" data-ti="' + i + '" style="--i:' + k + ';--tilt:' + tilt.toFixed(1) + 'deg;--dx:' + dx + 'px;--dy:' + dy + 'px;--c1:hsl(' + hue + ',40%,82%);--c2:hsl(' + hue2 + ',30%,60%)">' +
        '<i class="tile-str"></i>' +
        '<div class="tile-in"><div class="tile-flip">' +
          '<div class="tile-face tile-front">' +
            '<div class="po-photo">' +
              (lv ? '<i class="t-lv">' + esc(lv) + '</i>' : '') +
              (sd ? '<i class="t-sense-badge">多义</i>' : '') +
              '<span class="t-emo">' + esc(w[7] || "") + '</span>' +
              '<span class="t-de">' + termHTML(w[0]) + '</span>' +
              (forms ? '<span class="t-forms">' + esc(forms) + '</span>' : "") +
              '<span class="t-dots">' + [0, 1, 2].map(x => "<i" + (x < p ? ' class="on"' : "") + "></i>").join("") + '</span>' +
              '<button class="t-say" data-speak="' + esc(w[0]) + '">🔊 听读音</button>' +
            '</div>' +
            '<div class="po-caption"><span class="po-hint">轻点翻面 · 看释义 / 变位 / 例句</span></div>' +
          '</div>' +
          '<div class="tile-face tile-back">' +
            '<button class="t-backbtn" data-tflip="1">↩ 正面</button>' +
            '<div class="po-photo">' +
              '<span class="t-zh">' + esc(w[2]) + '</span>' +
              (chips.length ? '<div class="t-chips">' + chips.join("") + '</div>' : "") +
              conjHTML +
              (w[3] ? '<div class="t-exbox"><span class="t-ex-de">' + esc(w[3]) + '</span>' + (w[4] ? '<span class="t-ex-zh">' + esc(w[4]) + '</span>' : "") + '</div>' : (w[4] ? '<span class="t-ex">' + esc(w[4]) + '</span>' : "")) +
              senseHTML + moreHTML +
              (note ? '<div class="t-note"><b>详解</b>' + esc(note) + '</div>' : "") +
              (un && un.zh ? '<div class="t-src">出自 ' + esc(w[5]) + ' · ' + esc(un.zh) + '</div>' : "") +
              '<button class="t-say" data-speak="' + esc(w[3] || w[0]) + '">🔊 听例句</button>' +
            '</div>' +
            '<div class="po-caption"></div>' +
          '</div>' +
        '</div><i class="tile-clip"></i></div>' +
      '</div>';
    };
    root.innerHTML =
      '<div class="tiles-screen">' +
        '<div class="tiles-top"><span class="sp"></span>' +
          '<span id="tilesStat">已会 ' + known + ' · 今日 ' + plan.done + '/' + plan.target + '</span>' +
          '<span class="tiles-btns"><span data-tshuf="1" title="打乱顺序">🔀</span><span data-texit="1" title="退出">✕</span></span></div>' +
        '<div class="tiles-prog"><i id="tilesBar" style="width:' + pct + '%"></i></div>' +
        '<div class="tiles-grid" id="tilesFeed">' + ids.map(card).join("") + '</div>' +
        '<div class="tiles-foot">' +
          '<button data-tpage="-1" disabled>‹</button>' +
          '<span id="tilesPos"></span>' +
          '<button data-tpage="1">›</button>' +
        '</div>' +
      '</div>';

    const feed = $("#tilesFeed", root);
    const cards = $$(".tile", root);
    const step = () => {
      const c = cards[0];
      const h = (c && c.getBoundingClientRect) ? c.getBoundingClientRect().height : 0;
      return h || 320;   // 全屏卡：一张占一屏，卡间无间距
    };
    function setPos() {
      const n = cards.length; if (!n) return;
      const idx = Math.max(0, Math.min(n - 1, Math.round(feed.scrollTop / step())));
      const pos = $("#tilesPos", root);
      if (pos) pos.textContent = (idx + 1) + " / " + n + " 张 · 共 " + total + " 词";
      const prev = $('[data-tpage="-1"]', root), next = $('[data-tpage="1"]', root);
      if (prev) prev.disabled = feed.scrollTop <= 2;
      if (next) next.disabled = feed.scrollTop >= feed.scrollHeight - feed.clientHeight - 2;
    }
    feed.scrollTop = TILES.scroll || 0;
    feed.addEventListener("scroll", () => { TILES.scroll = feed.scrollTop; setPos(); }, { passive: true });
    setPos();

    $$(".tile", root).forEach(t => t.addEventListener("click", e => {
      const tg = e.target;
      if (tg && tg.closest && tg.closest("[data-tflip]")) { t.classList.remove("on"); return; }
      if (t.classList.contains("on") && tg && tg.closest && tg.closest(".tile-back .po-photo")) return;
      t.classList.toggle("on");
    }));
    $$(".tile [data-speak]", root).forEach(b => b.addEventListener("click", e => {
      if (e && e.stopPropagation) e.stopPropagation();
      speak(b.getAttribute("data-speak"), true);
    }));
    $$("[data-tr]", root).forEach(b => b.addEventListener("click", e => {
      if (e && e.stopPropagation) e.stopPropagation();
      const i = +b.getAttribute("data-tri"), kind = b.getAttribute("data-tr");
      WK.gradeWord(WID[i], kind);
      TILES.rated[i] = kind;
      const el = $('.tile[data-ti="' + i + '"]', root);
      if (el) { el.classList.remove("known", "unknown", "on"); el.classList.add(kind); }
      const plan2 = WK.todayPlan();
      const k2 = Object.keys(TILES.rated).filter(k => TILES.rated[k] === "known").length;
      const st = $("#tilesStat", root);
      if (st) st.textContent = "已会 " + k2 + " · 今日 " + plan2.done + "/" + plan2.target;
      const bar = $("#tilesBar", root);
      if (bar) bar.style.width = (total ? Math.round(Object.keys(TILES.rated).length / total * 100) : 0) + "%";
      const next = ids.find(x => !TILES.rated[x]);
      if (next != null) {
        const nel = $('.tile[data-ti="' + next + '"]', root);
        if (nel && nel.scrollIntoView) nel.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }));
    $$("[data-tpage]", root).forEach(b => b.addEventListener("click", () => {
      if (feed.scrollBy) feed.scrollBy({ top: (+b.getAttribute("data-tpage")) * step(), behavior: "smooth" });
    }));
    const sh = $("[data-tshuf]", root);
    if (sh) sh.addEventListener("click", () => {
      const a = TILES.ids.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
      TILES.ids = a; TILES.rated = {}; TILES.scroll = 0; renderTiles(root);
    });
    const ex = $("[data-texit]", root);
    if (ex) ex.addEventListener("click", () => go("#/home"));
  }

  /*__EXTRA__*/

  /* =========================================================
     启动
     ========================================================= */
  WK.setStore({
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }
  });
  WK.load();

  // 滚动时自动隐藏底部导航栏（往下滑收起来，往上滑 / 回到顶部再出来）
  let _lastY = 0;
  window.addEventListener("scroll", () => {
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (!document.body.classList.contains("tiles-on")) {
      if (y > _lastY + 6) document.body.classList.add("navhide");
      else if (y < _lastY - 6 || y <= 8) document.body.classList.remove("navhide");
    }
    _lastY = y;
  }, { passive: true });
  window.addEventListener("hashchange", render);
  document.addEventListener("DOMContentLoaded", render);
  if (document.readyState !== "loading") render();

  // 调试/测试钩子（只读）
  window.__WK_UI = {
    get session() { return SESSION; },
    get gsession() { return GSESSION; },
    get spell() { return SPELL; },
    get surface() { return currentSurface(); },
    detectSurface: detectSurface,
    go: go
  };
})();
