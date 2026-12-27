/* =========================================================
   Wortkarten 引擎：状态、调度、队列、评分、选项、判分
   纯逻辑，不碰 DOM —— 可在 node 里直接测试
   ========================================================= */
(function (root) {
  "use strict";

  const DATA = root.DATA || (root.window && root.window.DATA);
  if (!DATA) throw new Error("DATA 未加载");

  const KEY = "wortkarten-v1";
  const IV = [1, 2, 4, 7, 15, 30, 60, 120, 240];   // 间隔阶梯（天）
  const MAXP = 3;                                   // 光点上限
  const ROUNDS = 3;                                 // 每个词每轮曝光次数
  const LEVELS = ["A1", "A2", "B1", "B2"];
  const DAILY = 20;                                 // 每日固定 20 词

  /* ---------- 词表 ---------- */
  const W = DATA.words;                             // [term, forms, zh, ex, exZh, unit, theme, emoji, note]
  const wid = (i) => W[i][5] + "|" + W[i][0];
  const WID = W.map((_, i) => wid(i));
  const WINDEX = Object.create(null);
  WID.forEach((id, i) => { WINDEX[id] = i; });
  const UNIT = {};
  DATA.units.forEach(u => { UNIT[u.id] = u; });
  const TOPIC = {};
  DATA.topics.forEach(t => { TOPIC[t.id] = t; });
  const Q = {};
  DATA.qs.forEach(q => { Q[q.id] = q; });

  /* ---------- 工具 ---------- */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, seed) {
    const a = arr.slice(), r = rng(seed);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function norm(s) {
    return String(s == null ? "" : s).normalize("NFKC").trim().toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[.,!?;:„“"']/g, "").replace(/\s+/g, " ");
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function yesterdayKey() {
    const d = new Date(); d.setDate(d.getDate() - 1); return todayKey(d);
  }
  function addDays(ms, n) { return ms + n * 86400000; }

  /* ---------- 状态 ---------- */
  function blankState() {
    return {
      v: 2,
      rec: {}, grec: {}, qrec: {}, units: {},
      today: { key: "", words: 0, reviews: 0, gram: 0, queues: 0, xp: 0, wids: [], spell: { n: 0, ok: 0 } },
      daily: { key: "", ids: [] },
      spell: {},
      streak: { last: "", days: 0 },
      set: { per: 10, queues: 2, mode: "mastery", tts: true, rate: 0.9, scope: "unit:next" },
      seen: {}
    };
  }
  let S = blankState();
  let store = null;

  function setStore(fn) { store = fn; }

  function fixState() {
    S.rec = S.rec || {}; S.grec = S.grec || {}; S.qrec = S.qrec || {};
    S.units = S.units || {}; S.seen = S.seen || {};
    S.today = Object.assign(blankState().today, S.today || {});
    S.today.wids = Array.isArray(S.today.wids) ? S.today.wids : [];
    S.today.spell = Object.assign({ n: 0, ok: 0 }, S.today.spell || {});
    S.daily = Object.assign({ key: "", ids: [] }, S.daily || {});
    if (!Array.isArray(S.daily.ids)) S.daily.ids = [];
    S.spell = S.spell || {};
    S.set = Object.assign(blankState().set, S.set || {});
    S.streak = Object.assign(blankState().streak, S.streak || {});
    return S;
  }

  function load() {
    try {
      const raw = store ? store.get(KEY) : null;
      if (raw) {
        const p = JSON.parse(raw);
        S = Object.assign(blankState(), p);
        fixState();
      }
    } catch (e) { S = blankState(); }
    rollDay();
    return S;
  }
  function save() {
    try { if (store) store.set(KEY, JSON.stringify(S)); } catch (e) { }
  }
  function rollDay() {
    const k = todayKey();
    if (S.today.key === k) return;
    const gap = S.today.key && S.today.key !== k;
    S.today = { key: k, words: 0, reviews: 0, gram: 0, queues: 0, xp: 0, wids: [], spell: { n: 0, ok: 0 } };
    if (gap) S.streak.days = S.streak.last === yesterdayKey() ? (S.streak.days || 0) + 1 : 1;
    else if (!S.streak.days) S.streak.days = 1;
    S.streak.last = k;
    save();
  }
  function touchDay() {
    rollDay();
    if (S.streak.last !== todayKey()) S.streak.days = 1;
    S.streak.last = todayKey();
    if (!S.streak.days) S.streak.days = 1;
  }

  /* ---------- 记录 ---------- */
  function rec(id) {
    let r = S.rec[id];
    if (!r) r = S.rec[id] = { p: 0, stage: 0, due: 0, last: 0, n: 0, k: 0, f: 0, u: 0 };
    return r;
  }
  function peek(id) { return S.rec[id] || null; }
  function grec(id) {
    let r = S.grec[id];
    if (!r) r = S.grec[id] = { p: 0, stage: 0, due: 0, last: 0, n: 0, k: 0, f: 0, u: 0 };
    return r;
  }
  function points(id) { const r = S.rec[id]; return r ? r.p : 0; }
  function mastered(id) { const r = S.rec[id]; return !!r && r.p >= MAXP; }

  /* ---------- 评分 ---------- */
  function applyGrade(r, g, now) {
    now = now || Date.now();
    r.n = (r.n || 0) + 1;
    r.last = now;
    if (g === "known") {
      r.p = Math.min(MAXP, r.p + 1);
      r.stage = Math.min(IV.length - 1, r.stage + 1);
      r.k = (r.k || 0) + 1;
      r.due = addDays(now, IV[r.stage]);
    } else if (g === "fuzzy") {
      r.p = Math.max(0, r.p - 1);
      r.stage = Math.max(0, r.stage - 1);
      r.f = (r.f || 0) + 1;
      r.due = addDays(now, IV[r.stage]);
    } else {
      r.p = 0;
      r.stage = 0;
      r.u = (r.u || 0) + 1;
      r.due = now + 10 * 60 * 1000;          // 未知：10 分钟后再来
    }
    return r;
  }
  function gradeWord(id, g, now) {
    const r = applyGrade(rec(id), g, now);
    rollDay();
    // 今日词数按“不同单词”算：同一个词三轮复习只算一个
    if (!S.today.wids) S.today.wids = [];
    if (S.today.wids.indexOf(id) < 0) S.today.wids.push(id);
    S.today.words = S.today.wids.length;
    S.today.xp += g === "known" ? 4 : g === "fuzzy" ? 2 : 0;
    if (!S.seen[id]) S.seen[id] = now;
    save();
    return r;
  }
  /* ---------- 拼写测试 ---------- */
  function spellRecord(id, ok) {
    rollDay();
    const r = S.spell[id] || (S.spell[id] = { n: 0, ok: 0, last: 0 });
    r.n++; if (ok) r.ok++; r.last = Date.now();
    if (!S.today.spell) S.today.spell = { n: 0, ok: 0 };
    S.today.spell.n++; if (ok) S.today.spell.ok++;
    if (ok) S.today.xp = (S.today.xp || 0) + 2;
    save();
    return r;
  }
  function spellStats() {
    let n = 0, ok = 0;
    for (const id in S.spell) { const r = S.spell[id]; n += r.n || 0; ok += r.ok || 0; }
    return { n, ok, pct: n ? Math.round(ok / n * 100) : 0, today: S.today.spell || { n: 0, ok: 0 } };
  }
  /* 易错词：未知/模糊次数多的优先；没有记录时退回“光点最少的已学词” */
  function weakWords(limit) {
    const lim = limit || DAILY;
    let out = [];
    for (let i = 0; i < W.length; i++) {
      const r = S.rec[WID[i]], sp = S.spell[WID[i]];
      const bad = (r ? (r.u || 0) * 2 + (r.f || 0) : 0) + (sp ? Math.max(0, (sp.n || 0) - (sp.ok || 0)) : 0);
      if (bad > 0) out.push([i, bad, r ? r.p || 0 : 0, r ? r.last || 0 : 0]);
    }
    if (!out.length) {
      for (let i = 0; i < W.length; i++) {
        const r = S.rec[WID[i]];
        if (r && r.n > 0 && r.p < MAXP) out.push([i, 0, r.p || 0, r.last || 0]);
      }
    }
    out.sort((a, b) => b[1] - a[1] || a[2] - b[2] || a[3] - b[3] || a[0] - b[0]);
    return out.slice(0, lim).map(x => x[0]);
  }
  /* 某个等级的拼写词池：没拼过的、光点少的、最久没碰的先 */
  function spellPool(lvl, limit) {
    const lim = limit || DAILY;
    const out = scopeWords("all:" + lvl).map(i => {
      const r = S.rec[WID[i]], sp = S.spell[WID[i]];
      return { i, n: sp ? sp.n : 0, p: r ? r.p : 0, last: r ? r.last : 0 };
    });
    out.sort((a, b) => a.n - b.n || a.p - b.p || a.last - b.last || a.i - b.i);
    return out.slice(0, lim).map(x => x.i);
  }
  function gradeTopic(id, g, now) {
    const r = applyGrade(grec(id), g, now);
    rollDay();
    S.today.gram++;
    S.today.xp += g === "known" ? 5 : g === "fuzzy" ? 3 : 0;
    save();
    return r;
  }

  /* ---------- 范围与队列 ---------- */
  function unitWords(unitId) {
    const u = UNIT[unitId];
    return u ? u.w : [];
  }
  function levelWords(lvl) {
    const out = [];
    for (let i = 0; i < W.length; i++) if (W[i][5].startsWith("X-") && W[i][5] === "X-" + lvl) out.push(i);
    return out;
  }
  function bookWords(lvl) { return levelWords(lvl); }

  function scopeWords(scope) {
    if (!scope) return [];
    if (scope.startsWith("unit:")) return unitWords(scope.slice(5));
    if (scope.startsWith("book:")) return bookWords(scope.slice(5));
    if (scope.startsWith("course:")) {
      const lvl = scope.slice(7);
      const out = [];
      for (let i = 0; i < W.length; i++) {
        const u = W[i][5];
        if (u.startsWith("X-")) continue;
        if (u.split("-")[0] === lvl) out.push(i);
      }
      return out;
    }
    if (scope.startsWith("theme:")) {
      const parts = scope.slice(6).split(":");
      const th = parts[0], lvl = parts[1];
      const out = [];
      for (let i = 0; i < W.length; i++) {
        if (W[i][6] !== th) continue;
        if (lvl) {
          const u = W[i][5];
          const l = u.startsWith("X-") ? u.slice(2) : u.split("-")[0];
          if (l !== lvl) continue;
        }
        out.push(i);
      }
      return out;
    }
    if (scope.startsWith("meaning:")) {
      const parts = scope.slice(8).split(":");
      const code = parts[0], lvl = parts[1];
      const out = [];
      for (let i = 0; i < W.length; i++) {
        if ((W[i][10] || "basic") !== code) continue;
        if (lvl) {
          const u = W[i][5];
          const l = u.startsWith("X-") ? u.slice(2) : u.split("-")[0];
          if (l !== lvl) continue;
        }
        out.push(i);
      }
      return out;
    }
    if (scope.startsWith("all:")) {
      const lvl = scope.slice(4);
      const out = [];
      for (let i = 0; i < W.length; i++) {
        const u = W[i][5];
        const l = u.startsWith("X-") ? u.slice(2) : u.split("-")[0];
        if (l === lvl) out.push(i);
      }
      return out;
    }
    return [];
  }
  function levelAll(lvl) { return scopeWords("all:" + lvl); }
  function levelCourse(lvl) { return scopeWords("course:" + lvl); }
  function themeWords(th, lvl) { return scopeWords("theme:" + th + (lvl ? ":" + lvl : "")); }
  function meaningWords(code, lvl) { return scopeWords("meaning:" + code + (lvl ? ":" + lvl : "")); }
  function lvlOfWord(i) { const u = W[i][5]; return u.startsWith("X-") ? u.slice(2) : u.split("-")[0]; }

  function buildQueue(scope, limit) {
    const now = Date.now();
    const idx = scopeWords(scope);
    const scored = idx.map(i => {
      const r = peek(WID[i]);
      const p = r ? r.p : 0;
      const due = r ? r.due : 0;
      const n = r ? r.n : 0;
      let tier;
      if (!r || n === 0) tier = 0;              // 新词
      else if (due <= now) tier = 1;            // 到期
      else tier = 2;                            // 未到期
      return { i, p, due, tier, n };
    }).filter(x => x.p < MAXP);
    scored.sort((a, b) => a.tier - b.tier || a.p - b.p || a.due - b.due || a.i - b.i);
    const lim = limit || S.set.per || 10;
    return scored.slice(0, lim).map(x => x.i);
  }

  function dueWords(limit) {
    const now = Date.now();
    const out = [];
    for (const id in S.rec) {
      const r = S.rec[id];
      if (r && r.p < MAXP && r.due <= now && r.n > 0) out.push(id);
    }
    out.sort((a, b) => S.rec[a].due - S.rec[b].due);
    const ids = out.slice(0, limit || S.set.per || 10);
    return ids.map(id => WID.indexOf(id)).filter(i => i >= 0);
  }
  function dueTopics(limit) {
    const now = Date.now();
    const out = [];
    for (const id in S.grec) {
      const r = S.grec[id];
      if (r && r.p < MAXP && r.due <= now && r.n > 0) out.push(id);
    }
    out.sort((a, b) => S.grec[a].due - S.grec[b].due);
    return out.slice(0, limit || 4);
  }

  /* ---------- 选项 ----------
     干扰项优先取同一单元、同一主题、同等级的词；
     释义互为子串（如“苹果”/“苹果汁”）的放到最后兜底，避免出现两个都对的选项。 */
  function optionsFor(i) {
    const w = W[i];
    const lvl = lvlOfWord(i);
    const near = [], theme = [], far = [], loose = [];
    for (let j = 0; j < W.length; j++) {
      if (j === i) continue;
      const x = W[j];
      if (x[2] === w[2]) continue;
      if (lvlOfWord(j) !== lvl) continue;
      if (x[2].indexOf(w[2]) >= 0 || w[2].indexOf(x[2]) >= 0) { loose.push(j); continue; }
      if (x[5] === w[5]) near.push(j);
      else if (x[6] === w[6]) theme.push(j);
      else far.push(j);
    }
    const pick = [];
    const seenZh = new Set([w[2]]);
    const tryPush = (arr) => {
      const order = shuffled(arr, hash(WID[i] + "-pick-" + arr.length));
      for (const j of order) {
        if (pick.length >= 3) return;
        if (seenZh.has(W[j][2])) continue;
        seenZh.add(W[j][2]);
        pick.push(j);
      }
    };
    tryPush(near); tryPush(theme); tryPush(far);
    if (pick.length < 3) tryPush(loose);
    const list = shuffled([i].concat(pick), hash(WID[i] + "-shuf"));
    return {
      ids: list,
      correct: list.indexOf(i),
      texts: list.map(j => W[j][2])
    };
  }

  /* ---------- 判分 ---------- */
  function checkCloze(input, answers) {
    const n = norm(input);
    if (!n) return false;
    return (answers || []).some(a => norm(a) === n);
  }
  function checkSpelling(input, i) {
    const w = W[i];
    const term = w[0];
    const m = term.match(/^(der|die|das)\s+(.+)$/);
    const bare = m ? m[2] : term;
    const n = norm(input);
    if (!n) return { ok: false, exact: false, missingArticle: false };
    if (n === norm(term)) return { ok: true, exact: true, missingArticle: false };
    if (m && n === norm(bare)) return { ok: true, exact: false, missingArticle: true };
    if (m && n === norm(m[1] + " " + bare)) return { ok: true, exact: true, missingArticle: false };
    return { ok: false, exact: false, missingArticle: false };
  }
  function checkQuestion(q, value) {
    if (q.kind === "cloze") return checkCloze(value, q.ans);
    if (q.kind === "choice") return norm(value) === norm(q.ans[0]);
    if (q.kind === "judge") return !!value === !!q.ok;
    return false;
  }

  /* ---------- 统计 ---------- */
  function stats() {
    const now = Date.now();
    let learned = 0, masteredN = 0, pts = 0, due = 0;
    const byLevel = { A1: [0, 0], A2: [0, 0], B1: [0, 0], B2: [0, 0] };
    for (let i = 0; i < W.length; i++) {
      const r = S.rec[WID[i]];
      const u = W[i][5];
      const l = u.startsWith("X-") ? u.slice(2) : u.split("-")[0];
      if (!byLevel[l]) byLevel[l] = [0, 0];
      if (r && r.n > 0) {
        learned++; pts += r.p;
        byLevel[l][0]++;
        if (r.p >= MAXP) { masteredN++; byLevel[l][1]++; }
        if (r.p < MAXP && r.due <= now) due++;
      }
    }
    let gDone = 0, gMastered = 0;
    for (const id in S.grec) { const r = S.grec[id]; if (r.n > 0) { gDone++; if (r.p >= MAXP) gMastered++; } }
    return {
      total: W.length, learned, mastered: masteredN, points: pts, due,
      byLevel, gramDone: gDone, gramMastered: gMastered,
      topics: DATA.topics.length, questions: DATA.qs.length,
      today: S.today, streak: S.streak.days || 0
    };
  }
  function unitProgress(unitId) {
    const ids = unitWords(unitId);
    let lit = 0, done = 0, pts = 0;
    ids.forEach(i => {
      const r = peek(WID[i]);
      if (!r) return;
      pts += r.p; lit++;
      if (r.p >= MAXP) done++;
    });
    return { total: ids.length, touched: lit, mastered: done, points: pts,
             pct: ids.length ? Math.round(done / ids.length * 100) : 0 };
  }
  function topicProgress(topicId) {
    const t = TOPIC[topicId];
    if (!t) return { total: 0, ok: 0, pct: 0, p: 0 };
    const r = peekTopic(topicId);
    const ok = t.qs.filter(qid => { const q = S.qrec[qid]; return q && q.ok > 0 && q.ok >= (q.bad || 0); }).length;
    return { total: t.qs.length, ok, pct: t.qs.length ? Math.round(ok / t.qs.length * 100) : 0, p: r ? r.p : 0 };
  }
  function peekTopic(id) { return S.grec[id] || null; }
  function recordAnswer(qid, ok) {
    const r = S.qrec[qid] || (S.qrec[qid] = { ok: 0, bad: 0, last: 0 });
    if (ok) r.ok++; else r.bad++;
    r.last = Date.now();
    save();
  }

  /* ---------- 今日计划 ---------- */
  function nextUnit() {
    for (const lvl of LEVELS) {
      for (const u of DATA.units) {
        if (u.lvl !== lvl) continue;
        const p = unitProgress(u.id);
        if (p.mastered < p.total) return u.id;
      }
    }
    return DATA.units[0].id;
  }
  function unitOrder() {
    const out = [];
    for (const lvl of LEVELS) for (const u of DATA.units) if (u.lvl === lvl) out.push(u.id);
    return out;
  }
  /* ---------- 每日 20 词 ----------
     每天固定 20 个词，当天内不变（换一批才变）。
     组成：到期复习词（最多 8 个）→ 下一课的新词 → 学过没熟记的 → 最久没复习的熟记词。
     无论如何都凑满 20 个，保证“每天的列表都是 20 词”。 */
  function dailyList(force) {
    rollDay();
    const k = todayKey();
    const cur = S.daily && S.daily.key === k && Array.isArray(S.daily.ids) ? S.daily.ids.slice() : null;
    if (!force && cur && cur.length === DAILY) return cur;
    const picked = [], used = new Set();
    const exclude = new Set(force && cur ? cur : []);
    const now = Date.now();
    const push = (i) => {
      if (i == null || i < 0 || i >= W.length) return;
      if (used.has(i) || picked.length >= DAILY) return;
      used.add(i); picked.push(i);
    };
    const pass = (hard) => {
      // 1) 到期复习词，最多 8 个（到期早的优先）
      const due = [];
      for (const id in S.rec) {
        const r = S.rec[id];
        if (r && r.n > 0 && r.p < MAXP && r.due <= now) due.push([id, r.due]);
      }
      due.sort((a, b) => a[1] - b[1]);
      for (const d of due) {
        if (picked.length >= 8) break;
        const i = WID.indexOf(d[0]);
        if (i >= 0 && (hard || !exclude.has(i))) push(i);
      }
      // 2) 新词：从下一课开始，按课程顺序
      const order = unitOrder();
      const start = Math.max(0, order.indexOf(nextUnit()));
      for (let s = 0; s < order.length && picked.length < DAILY; s++) {
        const u = UNIT[order[(start + s) % order.length]];
        for (const i of u.w) {
          if (picked.length >= DAILY) break;
          const r = peek(WID[i]);
          if (!r || !r.n) { if (hard || !exclude.has(i)) push(i); }
        }
      }
      // 3) 学过但没熟记的：光点最少、最久没碰的先
      const rest = [];
      for (let i = 0; i < W.length; i++) {
        const r = S.rec[WID[i]];
        if (r && r.n > 0 && r.p < MAXP) rest.push([i, r.p || 0, r.last || 0]);
      }
      rest.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
      for (const x of rest) { if (picked.length >= DAILY) break; if (hard || !exclude.has(x[0])) push(x[0]); }
      // 4) 兜底：熟记词里最久没复习的
      const old = [];
      for (let i = 0; i < W.length; i++) {
        const r = S.rec[WID[i]];
        if (r && r.n > 0) old.push([i, r.last || 0]);
      }
      old.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      for (const x of old) { if (picked.length >= DAILY) break; if (hard || !exclude.has(x[0])) push(x[0]); }
    };
    pass(false);
    if (picked.length < DAILY) pass(true);
    const ids = shuffled(picked, hash("daily-" + k + (force ? "-" + Date.now() : "")));
    S.daily = { key: k, ids };
    save();
    return ids.slice();
  }
  /* 今天练过的词（下标） */
  function todayWids() {
    const out = [];
    (S.today.wids || []).forEach(id => { const i = WINDEX[id]; if (i != null) out.push(i); });
    return out;
  }
  function todayPlan() {
    const ids = dailyList();
    const seen = todayWids();
    const doneIds = ids.filter(i => seen.indexOf(i) >= 0);
    const per = S.set.per || 10;
    return {
      per, target: DAILY, list: ids, doneIds,
      done: doneIds.length, left: ids.length - doneIds.length,
      words: seen.length, queues: S.today.queues || 0,
      pct: Math.min(100, Math.round(doneIds.length / DAILY * 100))
    };
  }
  function markQueueDone() {
    rollDay();
    S.today.queues = (S.today.queues || 0) + 1;
    save();
  }

  /* ---------- 单元星级 ---------- */
  function finishUnit(unitId, ratio) {
    const stars = ratio >= 0.95 ? 3 : ratio >= 0.8 ? 2 : ratio >= 0.6 ? 1 : 0;
    const prev = S.units[unitId];
    if (!prev || (prev.stars || 0) < stars) S.units[unitId] = { stars, best: Math.round(ratio * 100), date: todayKey() };
    save();
    return stars;
  }

  function reset() {
    S = blankState();
    rollDay();
    save();
  }
  function exportJSON() { return JSON.stringify(S, null, 1); }
  function importJSON(txt) {
    const p = JSON.parse(txt);
    if (!p || typeof p !== "object" || !p.rec) throw new Error("文件格式不对");
    S = Object.assign(blankState(), p);
    fixState();
    save();
    return true;
  }

  /* ---------- 同步：打包 / 合并 ---------- */
  // 只带学习痕迹，不带设置与词库；rec 用数组压缩
  function exportState() {
    const rec = {};
    let n = 0;
    for (const id in S.rec) {
      const r = S.rec[id];
      if (!r || (!r.p && !r.n)) continue;
      rec[id] = [r.p || 0, r.stage || 0, r.due || 0, r.last || 0, r.n || 0, r.k || 0, r.f || 0, r.u || 0];
      n++;
    }
    const grec = {};
    for (const id in S.grec) {
      const r = S.grec[id];
      if (!r) continue;
      grec[id] = [r.c || 0, r.w || 0, r.last || 0];
    }
    return {
      v: 1, at: Date.now(), n: n,
      rec: rec, grec: grec,
      spell: (() => {
        const out = {};
        for (const id in S.spell) { const r = S.spell[id]; if (r) out[id] = [r.n || 0, r.ok || 0, r.last || 0]; }
        return out;
      })(),
      streak: { days: S.streak.days || 0, last: S.streak.last || "" },
      today: { key: S.today.key, words: S.today.words, xp: S.today.xp, queues: S.today.queues, wids: S.today.wids || [] }
    };
  }
  // 合并规则：同一个词取"更熟练"的那份（p 大者，其次 last 晚者），
  // 天数/经验取较大值，避免同步后进度倒退。
  function mergeState(p) {
    if (!p || !p.rec) throw new Error("同步数据不完整");
    let added = 0, merged = 0;
    for (const id in p.rec) {
      const a = p.rec[id];
      if (!a) continue;
      const cur = S.rec[id];
      if (!cur) {
        S.rec[id] = { p: a[0], stage: a[1], due: a[2], last: a[3], n: a[4], k: a[5], f: a[6], u: a[7] };
        added++;
        continue;
      }
      const better = a[0] > (cur.p || 0) || (a[0] === (cur.p || 0) && a[3] > (cur.last || 0));
      if (better) {
        cur.p = a[0]; cur.stage = a[1]; cur.due = a[2]; cur.last = a[3];
        merged++;
      }
      cur.n = Math.max(cur.n || 0, a[4] || 0);
      cur.k = Math.max(cur.k || 0, a[5] || 0);
      cur.f = Math.max(cur.f || 0, a[6] || 0);
      cur.u = Math.max(cur.u || 0, a[7] || 0);
    }
    for (const id in (p.grec || {})) {
      const a = p.grec[id];
      const cur = S.grec[id];
      if (!cur) { S.grec[id] = { c: a[0], w: a[1], last: a[2] }; continue; }
      if (a[0] > (cur.c || 0)) { cur.c = a[0]; cur.w = a[1]; cur.last = a[2]; }
    }
    for (const id in (p.spell || {})) {
      const a = p.spell[id];
      if (!a) continue;
      const cur = S.spell[id];
      if (!cur) { S.spell[id] = { n: a[0] || 0, ok: a[1] || 0, last: a[2] || 0 }; continue; }
      if ((a[0] || 0) > (cur.n || 0)) { cur.n = a[0]; cur.ok = a[1] || 0; cur.last = a[2] || 0; }
    }
    if (p.streak) {
      if ((p.streak.days || 0) > (S.streak.days || 0)) S.streak.days = p.streak.days;
      if (p.streak.last && p.streak.last > (S.streak.last || "")) S.streak.last = p.streak.last;
    }
    if (p.today && p.today.key === S.today.key) {
      S.today.words = Math.max(S.today.words || 0, p.today.words || 0);
      S.today.xp = Math.max(S.today.xp || 0, p.today.xp || 0);
      S.today.queues = Math.max(S.today.queues || 0, p.today.queues || 0);
      if (Array.isArray(p.today.wids)) {
        if (!S.today.wids) S.today.wids = [];
        p.today.wids.forEach(i => { if (S.today.wids.indexOf(i) < 0) S.today.wids.push(i); });
        S.today.words = Math.max(S.today.words || 0, S.today.wids.length);
      }
    }
    save();
    return { added, merged, total: Object.keys(p.rec).length };
  }

  const api = {
    DATA, W, WID, UNIT, TOPIC, Q, IV, MAXP, ROUNDS, LEVELS, DAILY,
    get state() { return S; }, setStore, load, save, rollDay, touchDay,
    rec, peek, grec, points, mastered, applyGrade, gradeWord, gradeTopic,
    spellRecord, spellStats, weakWords, spellPool,
    unitWords, bookWords, scopeWords, buildQueue, dueWords, dueTopics,
    levelAll, levelCourse, themeWords, meaningWords, lvlOfWord,
    optionsFor, checkCloze, checkSpelling, checkQuestion, norm, shuffled, hash, rng,
    stats, unitProgress, topicProgress, peekTopic, recordAnswer,
    nextUnit, todayPlan, dailyList, todayWids, markQueueDone, finishUnit, reset, exportJSON, importJSON,
    exportState, mergeState,
    todayKey
  };

  root.WK = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
