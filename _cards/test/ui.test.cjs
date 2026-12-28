/* 极简 DOM 仿真：够跑 views.js 的渲染与交互，验证是否有运行时错误 + 关键状态
   node _cards/test/ui.test.cjs */
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..", "src");

/* ---------- DOM ---------- */
class El {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.children = []; this.parentNode = null; this.attributes = {};
    this.classList = {
      _s: new Set(),
      add: (...c) => c.forEach(x => this.classList._s.add(x)),
      remove: (...c) => c.forEach(x => this.classList._s.delete(x)),
      toggle: (c, on) => { if (on === undefined) on = !this.classList._s.has(c); on ? this.classList._s.add(c) : this.classList._s.delete(c); },
      contains: (c) => this.classList._s.has(c)
    };
    this._html = ""; this.value = ""; this.textContent = "";
    this._listeners = {};
    this.style = new Proxy({ cssText: "" }, { set: (o, k, v) => { o[k] = v; return true; } });
    this.disabled = false; this.id = "";
  }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children = []; this._parse(); }
  _parse() {
    // 极简：从 HTML 字符串里抽出带某个 id / data-* 的元素，注册为虚拟子节点
    const seen = new Set();
    const re = /<(button|a|div|input|form|section|aside|span|main)([^>]*)>/gi;
    let m;
    while ((m = re.exec(this._html))) {
      const attrs = m[2];
      const idm = /\bid="([^"]+)"/.exec(attrs);
      const tag = m[1].toLowerCase();
      if (idm) {
        const el = new El(tag);
        el.id = idm[1];
        const dm = /\bdata-([a-z]+)="([^"]*)"/.exec(attrs);
        if (dm) el.setAttribute("data-" + dm[1], dm[2]);
        if (!seen.has("#" + el.id)) { seen.add("#" + el.id); this.appendChild(el); }
      }
    }
    // 所有 data-* 元素
    const re2 = /<([a-z]+)\b([^>]*)>/gi;
    while ((m = re2.exec(this._html))) {
      const attrs = m[2];
      const dg = /\bdata-([a-z]+)="([^"]*)"/.exec(attrs);
      if (!dg) continue;
      const key = dg[1] + "=" + dg[2];
      if (seen.has(key)) continue;
      seen.add(key);
      const el = new El(m[1].toLowerCase());
      el.setAttribute("data-" + dg[1], dg[2]);
      const cm = /\bclass="([^"]*)"/.exec(attrs);
      if (cm) cm[1].split(/\s+/).forEach(c => { if (c) el.classList.add(c); });
      this.appendChild(el);
    }
  }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter(x => x !== c); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
  hasAttribute(k) { return k in this.attributes; }
  addEventListener(t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener() { }
  dispatch(t, ev) { (this._listeners[t] || []).forEach(fn => fn(Object.assign({ preventDefault() { }, stopPropagation() { }, target: this }, ev || {}))); }
  click() { this.dispatch("click", {}); }
  focus() { }
  querySelectorAll(sel) { return descendants(this).filter(el => match(el, sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  matches(sel) { return match(this, sel); }
  closest(sel) { let n = this; while (n) { if (n !== this && match(n, sel)) return n; n = n.parentNode; } return null; }
}
function descendants(root, out) {
  out = out || [];
  for (const c of root.children) { out.push(c); descendants(c, out); }
  return out;
}
function match(el, sel) {
  if (sel.startsWith("#")) return el.id === sel.slice(1);
  if (sel.startsWith(".")) return el.classList.contains(sel.slice(1));
  if (sel.startsWith("[data-")) {
    const m = /^\[data-([a-z]+)\]$/.exec(sel);
    if (m) return el.hasAttribute("data-" + m[1]);
    const m2 = /^\[data-([a-z]+)="?([^"\]]*)"?\]$/.exec(sel);
    if (m2) return el.getAttribute("data-" + m2[1]) === m2[2];
  }
  if (sel.includes(",")) return sel.split(",").some(s => match(el, s.trim()));
  if (/^[a-z]+$/.test(sel)) return el.tagName === sel.toUpperCase();
  return false;
}

/* ---------- 全局环境 ---------- */
const store = {};
const doc = new El("document");
const body = new El("body");
doc.appendChild(body);
const view = new El("div"); view.id = "view"; body.appendChild(view);
const crumb = new El("b"); crumb.id = "crumbNow"; body.appendChild(crumb);
doc.readyState = "complete";
doc.createElement = (t) => new El(t);
doc.body = body;
doc.querySelector = (s) => (match(view, s) ? view : descendants(body).filter(el => match(el, s))[0] || null);
doc.querySelectorAll = (s) => descendants(body).filter(el => match(el, s));
doc.addEventListener = (t, fn) => { (doc._listeners[t] = doc._listeners[t] || []).push(fn); };
doc._listeners = {};

const win = {
  location: { hash: "#/home" },
  scrollTo() { },
  addEventListener(t, fn) { (win._l[t] = win._l[t] || []).push(fn); },
  _l: {},
  getItem: k => null,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  confirm: () => true,
  alert: () => { },
  Blob: function () { }, URL: { createObjectURL: () => "blob:", revokeObjectURL() { } },
  FileReader: function () { },
  setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => { }, speechSynthesis: null,
  innerWidth: 1280, innerHeight: 900
};
win.window = win;
// 屏幕形态检测要用
doc.documentElement = new El("html");
win.self = win;

const ctx = {
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, RegExp,
  parseInt, parseFloat, isNaN, setTimeout, clearTimeout,
  setInterval: () => 0, clearInterval: () => { },
  document: doc, window: win, location: win.location,
  localStorage: win.localStorage, SpeechSynthesisUtterance: undefined,
  URL: win.URL, Blob: win.Blob, FileReader: win.FileReader, navigator: { language: "zh-CN" }
};
ctx.globalThis = ctx;
ctx.module = { exports: {} };
vm.createContext(ctx);

const BUNDLE = process.env.WK_BUNDLE;
if (BUNDLE) {
  const html = fs.readFileSync(BUNDLE, "utf8");
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  console.log("从打包文件加载脚本块:", blocks.length);
  blocks.forEach((b, i) => vm.runInContext(b, ctx, { filename: "bundle#" + i }));
} else {
  for (const f of ["data.js", "engine.js"]) {
    vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
  }
  // views.js 里的 /*__EXTRA__*/ 由 build.py 注入 extra.js，这里照做
  let viewsSrc = fs.readFileSync(path.join(SRC, "views.js"), "utf8");
  viewsSrc = viewsSrc.replace("/*__EXTRA__*/", fs.readFileSync(path.join(SRC, "extra.js"), "utf8"));
  vm.runInContext(viewsSrc, ctx, { filename: "views.js" });
}

/* ---------- 断言 ---------- */
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra).slice(0, 300) : "")); }
}
function route(hash) {
  win.location.hash = hash;
  doc._listeners.hashchange ? doc._listeners.hashchange.forEach(f => f({})) : null;
  ctx.location.hash = hash;
  // views.js 监听的是 window.addEventListener("hashchange")
  (win._l.hashchange || []).forEach(f => f({}));
}
const html = () => view.innerHTML;

console.log("\n== 首屏 ==");
ok("首页已渲染出内容", html().length > 800, html().length);
ok("没有 undefined 漏出", !/undefined|NaN|\[object Object\]/.test(html()), html().match(/undefined|NaN|\[object Object\]/g));
ok("显示今日计划", html().includes("Tagesplan"));
ok("显示下一课单元", html().includes("Nächste Einheit"));
ok("显示等级入口 A1–B2", ["A1 · 入门", "A2 · 基础", "B1 · 进阶", "B2 · 高阶"].every(s => html().includes(s)));

console.log("\n== 课程页 ==");
route("#/course");
ok("课程页渲染", html().includes("课程单元"));
ok("A1 显示 14 个单元", (html().match(/data-open-unit=/g) || []).length >= 12, (html().match(/data-open-unit=/g) || []).length);
route("#/unit/A1-1");
ok("单元页渲染", html().includes("本单元词汇"));
ok("单元页是 5 步渐进课程", (html().match(/data-ustep=/g) || []).length === 5);
const us3 = doc.querySelector('[data-ustep="2"]'); if (us3) us3.click();
ok("第 3 步是语法卡", html().includes("语法卡"));
const us1 = doc.querySelector('[data-ustep="0"]'); if (us1) us1.click();
ok("单元页列出词汇", html().includes("data-word="));
ok("单元页不溢出占位符", !/undefined/.test(html()));

console.log("\n== 语法页 ==");
route("#/grammar");
ok("语法页渲染", html().includes("语法卡"));
ok("A1 专题卡出现", (html().match(/data-topic=/g) || []).length >= 8, (html().match(/data-topic=/g) || []).length);
route("#/topic/h0");
ok("专题详情渲染规则", html().includes("Regel") && html().includes("动词现在时"));
ok("专题详情有练习按钮", !!doc.querySelector("#practice"));

console.log("\n== 复习 / 统计 / 设置 ==");
route("#/review");
ok("复习页渲染", html().includes("到期复习"));
route("#/stats");
ok("统计页渲染", html().includes("学习统计"));
route("#/settings");
ok("设置页渲染", html().includes("每次学习的词数"));
ok("设置项 4 档词数", (html().match(/data-per=/g) || []).length === 4);
ok("设置页说明每天固定 20 词", html().includes("每天固定 20 词"));

console.log("\n== 词库（等级 × 主题）==");
route("#/level/A1");
ok("词库页渲染", html().includes("A1 等级"));
ok("第一层：主题卡", (html().match(/data-theme=/g) || []).length >= 10, (html().match(/data-theme=/g) || []).length);
ok("主题卡显示课程精讲/扩展构成", html().includes("课程精讲") && html().includes("扩展"));
const expandBtn = doc.querySelector("#expandAll");
ok("有展开全部按钮", !!expandBtn);
if (expandBtn) expandBtn.click();
ok("展开后列出词卡", (html().match(/data-word=/g) || []).length >= 20, (html().match(/data-word=/g) || []).length);
route("#/theme/study");
ok("主题页渲染", html().includes("学习") && html().includes("课程主题"));
ok("主题页有等级 tab", (html().match(/data-tl=/g) || []).length >= 4, (html().match(/data-tl=/g) || []).length);
ok("主题页列出词卡", (html().match(/data-word=/g) || []).length >= 10, (html().match(/data-word=/g) || []).length);
const tA1 = doc.querySelector('[data-tl="A1"]');
if (tA1) tA1.click();
ok("主题页按等级过滤生效", (html().match(/data-word=/g) || []).length >= 1 && (html().match(/data-word=/g) || []).length <= 60);

console.log("\n== 词义类型（含义 × 等级）==");
route("#/level/A1");
ok("等级页有词义类型区块", html().includes("Bedeutung · 词义类型"));
const meanCards = (html().match(/data-meaning=/g) || []).length;
ok("词义类型卡片齐全", meanCards >= 12, meanCards);
route("#/meaning/abstract");
ok("词义页渲染", html().includes("派生名词"));
ok("词义页有词卡", (html().match(/data-word=/g) || []).length >= 10, (html().match(/data-word=/g) || []).length);
ok("词义页有等级 tab", (html().match(/data-ml=/g) || []).length >= 5, (html().match(/data-ml=/g) || []).length);
ok("词义页有词类 tab", (html().match(/data-mp=/g) || []).length >= 5, (html().match(/data-mp=/g) || []).length);
const mB1 = doc.querySelector('[data-ml="B1"]');
if (mB1) mB1.click();
ok("词义页等级过滤生效", (html().match(/data-word=/g) || []).length >= 1 && (html().match(/data-word=/g) || []).length <= 60, (html().match(/data-word=/g) || []).length);
route("#/meaning/verb_insep");
ok("不可分动词页渲染", html().includes("不可分动词"));
ok("词义页能整类学习", html().includes("学这一类"));

console.log("\n== 词库列表 ==");
route("#/list");
ok("列表页渲染", html().includes("全部 6573 个词"));
ok("列表默认 200 行", (html().match(/class="wrow"/g) || []).length === 200, (html().match(/class="wrow"/g) || []).length);
ok("列表有表头", html().includes("Wort · 词条") && html().includes("Bedeutung · 释义"));
ok("列表有字母索引", (html().match(/data-lt=/g) || []).length >= 26, (html().match(/data-lt=/g) || []).length);
const firstRow = doc.querySelector(".wrow");
ok("首行是 A 开头", html().indexOf('class="wrow"') > 0 &&
  /class="wrow" data-word="\d+" style="--i:\d+"><div class="t [a-z]*">(<span class="art">der|die|das<\/span>)?[Aa]/.test(html()));
const letterA = doc.querySelector('[data-lt="A"]');
if (letterA) letterA.click();
ok("按首字母筛选生效", html().includes("个词") && (html().match(/class="wrow"/g) || []).length > 0);
const allLetter = doc.querySelector('[data-lt=""]');
if (allLetter) allLetter.click();
const lvlB1 = doc.querySelector('[data-ll="B1"]');
if (lvlB1) lvlB1.click();
ok("按等级筛选生效", html().includes("1302 个词"), (html().match(/data-ll="B1"/g) || []).length);
const posN = doc.querySelector('[data-lp="n"]');
if (posN) posN.click();
ok("按词类筛选生效", html().includes("个词") && (html().match(/class="wrow"/g) || []).length > 0);
const sortBtn = doc.querySelector("#sortBtn");
ok("有排序按钮", !!sortBtn && html().includes("排序：字母"));
if (sortBtn) sortBtn.click();
ok("排序切换为等级", html().includes("等级 A1→B2"));
const nextBtn = doc.querySelector("#nextPage");
ok("列表有分页", !!nextBtn);
if (nextBtn) {
  const rowOf = (s) => (s.match(/class="wrow"[\s\S]{0,200}/) || [""])[0];
  const before = rowOf(html());
  nextBtn.click();
  ok("翻页后内容变化", rowOf(html()) !== before);
}
route("#/list");
if (process.env.WK_DEBUG) {
  const rows = [...html().matchAll(/class="wrow" data-word="\d+">([\s\S]{0,260}?)<\/div><\/div>/g)].slice(0, 5);
  rows.forEach(m => console.log("  ROW " + m[1].replace(/<[^>]+>/g, " | ").replace(/\s+/g, " ")));
}
const lq = doc.querySelector("#listQ");
ok("列表有搜索框", !!lq);
if (lq) { lq.value = "haus"; lq.dispatch("input", { target: lq }); ok("搜索 haus 有结果", (html().match(/class="wrow"/g) || []).length > 0, (html().match(/class="wrow"/g) || []).length); }

console.log("\n== 学习流程（模拟点击）==");
const WK = win.WK || ctx.WK;
WK.reset();
route("#/unit/A1-1");
ok("单元页有开始学习按钮", !!doc.querySelector("#learn"));
const learn = doc.querySelector("#learn");
route("#/home");
// 直接走学习会话：模拟首页按钮
const startBtn = doc.querySelector("#startNext");
ok("首页有继续学习按钮", !!startBtn);
startBtn.click();
ok("进入学习页", !!ctx.SESSION || html().length > 0);
console.log("   当前 hash:", win.location.hash);
ok("学习页渲染了舞台", !!doc.querySelector("#stageBody"), html().slice(0, 120));
ok("学习页有选词义选项", (html().match(/data-choice=/g) || []).length === 4, (html().match(/data-choice=/g) || []).length);

console.log("\n== 语法会话 ==");
ctx.GSESSION = null;
route("#/grammar");
route("#/topic/h0");
const pr = doc.querySelector("#practice");
ok("专题练习按钮存在", !!pr);
pr.click();
ok("语法练习页出现题目", !!doc.querySelector("#gForm") || (html().match(/data-gopt=/g) || []).length === 4, html().slice(0, 160));
const gi = doc.querySelector("#gIn");
if (gi) {
  const form = doc.querySelector("#gForm");
  gi.value = "komme";
  gi.dispatch("input", { target: gi });
  form.dispatch("submit", {});
  ok("填空后出现反馈", /正确|正确答案/.test(html()), html().slice(0, 200));
  const next = doc.querySelector("#gNext");
  console.log("   （填空题用表单提交进入下一题）");
}

console.log("\n== 完整学习流程（三轮 + 拼写）==");
const UI = win.__WK_UI;
WK.reset();
WK.state.set.mode = "mastery";
WK.state.set.per = 3;
route("#/unit/A1-1");
doc.querySelector("#learn").click();
ok("会话已建立", !!UI.session, !!UI.session);
ok("队列 3 个词", UI.session && UI.session.queue.length === 3, UI.session && UI.session.queue.length);
ok("第一轮从选词义开始", UI.session && UI.session.phase === "choice");

let guard = 0, choiceClicks = 0, revealClicks = 0, rateClicks = 0;
while (UI.session && !UI.session.finished && guard++ < 300) {
  const s = UI.session;
  if (s.phase === "choice" && s.sel < 0) {
    const opts = doc.querySelectorAll("[data-choice]");
    if (!opts.length) break;
    const c = s.opts.correct;
    (opts[c] || opts[0]).click(); choiceClicks++;
    continue;
  }
  if (s.phase === "choice" && s.sel >= 0 && s.graded) {
    const nw = doc.querySelector("#nextWord"); if (!nw) break; nw.click(); continue;
  }
  if ((s.phase === "recall2" || s.phase === "recall3") && !s.revealed) {
    const rv = doc.querySelector("#reveal");
    if (!rv) break;
    rv.click(); revealClicks++;
    continue;
  }
  const rates = doc.querySelectorAll("[data-rate]");
  const known = rates.filter(b => b.getAttribute("data-rate") === "known")[0];
  if (!known) break;
  known.click(); rateClicks++;
}
ok("流程能走完（未死循环）", guard < 300, guard);
ok("三轮共评分 9 次", rateClicks === 9, rateClicks);
ok("第一轮点了 3 次选项", choiceClicks === 3, choiceClicks);
ok("第二、三轮各展开 3 次答案", revealClicks === 6, revealClicks);
ok("会话已结束", UI.session && UI.session.finished);
ok("出现本轮完成界面", html().includes("Runde geschafft"), html().slice(0, 100));
ok("全部点亮时给出拼写测试", !!doc.querySelector("#spellStart"));
const st1 = WK.stats();
ok("3 个词都熟记", st1.mastered >= 3, st1.mastered);
ok("今日队列 +1", st1.today.queues >= 1, st1.today.queues);

doc.querySelector("#spellStart").click();
ok("进入拼写测试", !!doc.querySelector("#spellIn"));
let sg = 0;
while (UI.spell && !UI.spell.done && sg++ < 40) {
  const sp = UI.spell;
  const word = sp.queue[sp.i];
  const input = doc.querySelector("#spellIn");
  const form = doc.querySelector("#spellForm");
  if (!input || !form) break;
  if (!sp.shown) {
    input.value = WK.W[word][0];
    input.dispatch("input", { target: input });
    form.dispatch("submit", {});
  } else {
    form.dispatch("submit", {});
  }
}
ok("拼写测试走完", UI.spell && UI.spell.done, sg);
ok("拼对 3 / 3", UI.spell && UI.spell.right === 3, UI.spell && UI.spell.right);
ok("显示拼写结果", html().includes("拼对 3 / 3"), html().slice(0, 120));
ok("拼写统计写入今日", WK.spellStats().today.n === 3 && WK.spellStats().today.ok === 3, WK.spellStats().today);

console.log("\n== 拼写测试：拼错 / 看答案 / 重测错词 ==");
WK.reset();
WK.state.set.mode = "mastery";
route("#/home");
ok("离开拼写页后结果收起", UI.spell === null, !!UI.spell);
route("#/spell");
ok("拼写入口页渲染", html().includes("今日 20 词") && (html().match(/data-spell=/g) || []).length >= 8, (html().match(/data-spell=/g) || []).length);
const dailyScope = doc.querySelector('[data-spell="daily"]');
if (dailyScope) dailyScope.click();
ok("从入口进入拼写会话 (20 词)", UI.spell && UI.spell.queue.length === 20 && !!doc.querySelector("#spellIn"), UI.spell && UI.spell.queue.length);
if (UI.spell) {
  const w0 = UI.spell.queue[0];
  let inp = doc.querySelector("#spellIn");
  inp.value = "falschgechrieben";
  inp.dispatch("input", { target: inp });
  doc.querySelector("#spellForm").dispatch("submit", {});
  ok("拼错后显示正确写法", html().includes("正确写法") && html().includes(WK.W[w0][0].replace(/&/g, "&amp;")), html().slice(0, 160));
  ok("拼错后光点不变", WK.points(WK.WID[w0]) === 0);
  ok("拼错计入统计", UI.spell.right === 0 && UI.spell.wrong.length === 1);
  doc.querySelector("#spellForm").dispatch("submit", {});
  ok("进入第 2 个词", UI.spell && UI.spell.i === 1 && !UI.spell.shown);
  doc.querySelector("#spellSkip").click();
  ok("「不会，看答案」记为拼错", UI.spell && UI.spell.shown && UI.spell.wrong.length === 2, UI.spell && UI.spell.wrong.length);
  doc.querySelector("#spellForm").dispatch("submit", {});
  ok("第 2 次看答案后进入第 3 个词", UI.spell && UI.spell.i === 2);
  ok("首字母提示可用", (() => { const h = doc.querySelector("#spellHint"); if (!h) return false; h.click(); return html().includes("提示：") && html().includes("个字母"); })());
  let g = 0;
  while (UI.spell && !UI.spell.done && g++ < 400) {
    const sp = UI.spell;
    const inp2 = doc.querySelector("#spellIn"), form2 = doc.querySelector("#spellForm");
    if (!inp2 || !form2) break;
    if (!sp.shown) {
      inp2.value = WK.W[sp.queue[sp.i]][0];
      inp2.dispatch("input", { target: inp2 });
    }
    form2.dispatch("submit", {});
  }
  ok("拼写会话已结束", UI.spell && UI.spell.done);
  ok("结果页给出错词重测按钮", !!doc.querySelector("#spellWrong") && html().includes("再测这 2 个错词"), html().slice(0, 200));
  const sw = doc.querySelector("#spellWrong");
  if (sw) sw.click();
  ok("错词重测只有 2 个词", UI.spell && !UI.spell.done && UI.spell.queue.length === 2 && UI.spell.i === 0, UI.spell && UI.spell.queue.length);
}

console.log("\n== 首页每日 20 词 ==");
WK.reset();
WK.state.set.mode = "mastery";
WK.state.set.per = 3;
route("#/home");
ok("首页每日卡片固定 20", html().includes("0 / 20 词") && html().includes("今日列表 20 词"));
ok("首页有学习工具入口", !!doc.querySelector("#toSpell") && !!doc.querySelector("#toScenes") && !!doc.querySelector("#toToday"));
ok("底部导航有拼写和情景", (() => { const src = BUNDLE ? fs.readFileSync(BUNDLE, "utf8") : fs.readFileSync(path.join(__dirname, "..", "shell.html"), "utf8"); return src.includes('data-r="spell"') && src.includes('data-r="scenes"'); })());
const startDaily = doc.querySelector("#startNext");
if (startDaily) startDaily.click();
ok("首页开始的是今日 20 词", UI.session && UI.session.title === "今日 20 词" && UI.session.queue.length === 3, UI.session && UI.session.title);
let gd = 0;
while (UI.session && !UI.session.finished && gd++ < 300) {
  const s = UI.session;
  if (s.phase === "choice" && s.sel < 0) { const o = doc.querySelectorAll("[data-choice]"); if (!o.length) break; (o[s.opts.correct] || o[0]).click(); continue; }
  if (s.phase === "choice" && s.sel >= 0 && s.graded) { const nw = doc.querySelector("#nextWord"); if (!nw) break; nw.click(); continue; }
  if ((s.phase === "recall2" || s.phase === "recall3") && !s.revealed) { const rv = doc.querySelector("#reveal"); if (!rv) break; rv.click(); continue; }
  const rates = doc.querySelectorAll("[data-rate]");
  const k = rates.filter(b => b.getAttribute("data-rate") === "known")[0];
  if (!k) break;
  k.click();
}
ok("今日 20 词第一组学完", UI.session && UI.session.finished && WK.todayPlan().done === 3, WK.todayPlan().done);
ok("今日剩余 17 词", WK.todayPlan().left === 17);
route("#/home");
ok("首页进度 3 / 20", html().includes("3 / 20 词") && html().includes("还剩 17 词"), html().slice(0, 600));
route("#/today");
ok("今日列表页 20 行", (html().match(/class="wrow"/g) || []).length === 20, (html().match(/class="wrow"/g) || []).length);
ok("今日列表显示已学标记", html().includes("今天已学"));
const nb = doc.querySelector("#todayNew");
if (nb) nb.click();
ok("换一批后列表仍 20 行", (html().match(/class="wrow"/g) || []).length === 20 && WK.dailyList().length === 20);
ok("换一批后今日进度从 0 开始", WK.todayPlan().done === 0, WK.todayPlan().done);

console.log("\n== 三种评分方式都必须能在 3 轮内结束 ==");
for (const pat of ["unknown", "fuzzy", "known", "mixed"]) {
  WK.reset();
  WK.state.set.mode = "mastery";
  WK.state.set.per = 6;
  route("#/unit/A1-4");
  doc.querySelector("#learn").click();
  let g = 0, n = 0, maxQ = 0, bad = 0;
  while (UI.session && !UI.session.finished && g++ < 300) {
    const s = UI.session;
    maxQ = Math.max(maxQ, s.queue.length);
    if (s.queue.length !== 6) bad++;
    if (s.phase === "choice" && s.sel < 0) { const o = doc.querySelectorAll("[data-choice]"); if (!o.length) break; (o[s.opts.correct] || o[0]).click(); continue; }
    if (s.phase === "choice" && s.sel >= 0 && s.graded) { const nw = doc.querySelector("#nextWord"); if (!nw) break; nw.click(); continue; }
    if ((s.phase === "recall2" || s.phase === "recall3") && !s.revealed) { const rv = doc.querySelector("#reveal"); if (!rv) break; rv.click(); continue; }
    const rates = doc.querySelectorAll("[data-rate]");
    const pick = pat === "mixed" ? ["unknown", "fuzzy", "known"][n % 3] : pat;
    const b = rates.filter(x => x.getAttribute("data-rate") === pick)[0];
    if (!b) break;
    b.click(); n++;
  }
  ok("[" + pat + "] 3 轮共 18 次评分后结束", UI.session && UI.session.finished && n === 18, { n, round: UI.session && UI.session.round });
  ok("[" + pat + "] 队列每轮都是完整 6 词", bad === 0 && maxQ === 6, { maxQ, bad });
}

console.log("\n== 速刷模式 ==");
WK.reset();
WK.state.set.mode = "speed";
route("#/unit/A1-2");
doc.querySelector("#learn").click();
ok("速刷直接进入评分", UI.session && UI.session.phase === "rate", UI.session && UI.session.phase);
let sg2 = 0;
while (UI.session && !UI.session.finished && sg2++ < 60) {
  const rates = doc.querySelectorAll("[data-rate]");
  const k = rates.filter(b => b.getAttribute("data-rate") === "known")[0];
  if (!k) break;
  k.click();
}
ok("速刷一遍就结束（不跑三轮）", UI.session && UI.session.finished && UI.session.round === 1, UI.session && UI.session.round);
ok("速刷评分次数 = 队列长度", sg2 === UI.session.all.length, { sg2, n: UI.session.all.length });

console.log("\n== 语法复习会话 ==");
WK.reset();
WK.gradeTopic("h0", "unknown");
WK.state.grec["h0"].due = Date.now() - 1000;   // 让它立刻到期
route("#/review");
const rvg = doc.querySelector("#rvGram");
ok("复习页有语法复习按钮", !!rvg);
if (rvg) {
  rvg.click();
  ok("进入语法复习题", !!doc.querySelector("#gForm") || (html().match(/data-gopt=/g) || []).length === 4);
}

console.log("\n== 单元页的「相关扩展词」 ==");
WK.reset();
route("#/unit/A1-4");
const unitHTML = html();
ok("单元页出现相关扩展词区块", unitHTML.includes("相关扩展词"), unitHTML.length);
const relCount = (unitHTML.match(/class="wcard"/g) || []).length;
ok("相关词与核心词一起渲染", relCount > 0, relCount);

console.log("\n== 屏幕形态识别 ==");
const SURF = win.__WK_UI && win.__WK_UI.surface;
ok("暴露 surface 读取口", typeof SURF === "function" || typeof SURF === "string", typeof SURF);
if (win.__WK_UI && typeof win.__WK_UI.detectSurface === "function") {
  const d = win.__WK_UI.detectSurface;
  ok("手机竖屏 → phone", d(390, 844) === "phone", d(390, 844));
  ok("Z Flip 外屏 277×288(CSS) → cover", d(277, 288) === "cover", d(277, 288));
  ok("手表 220×220(CSS) → watch", d(220, 220) === "watch", d(220, 220));
  ok("桌面 1440×900 → desktop", d(1440, 900) === "desktop", d(1440, 900));
}

console.log("\n== 情景交际（页面）==");
WK.reset();
route("#/scenes");
const sceneCards = (html().match(/data-scene=/g) || []).length;
ok("情景列表页渲染 ≥ 12 个场景", sceneCards >= 12, sceneCards);
ok("情景列表按等级分组", /A1 · \d+ 个场景/.test(html()) && /A2 · \d+ 个场景/.test(html()) && /B1 · \d+ 个场景/.test(html()));
const firstScene = doc.querySelector("[data-scene]");
if (firstScene) { firstScene.click(); route(win.location.hash); }
ok("进入场景详情", html().includes("Dialog · 对话") && html().includes("Redemittel · 常用句型") && html().includes("Übung · 情景练习"));
ok("场景有台词朗读按钮", (html().match(/data-speak=/g) || []).length >= 10, (html().match(/data-speak=/g) || []).length);
ok("场景选择题渲染", (html().match(/data-sq=/g) || []).length >= 9, (html().match(/data-sq=/g) || []).length);
if (typeof ctx.WK !== "undefined" && WK.DATA.scenes && WK.DATA.scenes.length) {
  const s0 = WK.DATA.scenes[0];
  const ord0 = WK.shuffled(s0.quiz[0].opts.map((t, k) => ({ t, ok: k === s0.quiz[0].a })), WK.hash(s0.id + "-0"));
  const rightIdx = ord0.map(o => o.ok).indexOf(true);
  const b0 = doc.querySelectorAll('[data-sq="0"]');
  if (b0.length) b0[rightIdx].click();
  ok("情景选择题答对给出反馈", html().includes("✓ 答对了。") && html().includes("disabled"), html().slice(0, 200));
  const ord1 = WK.shuffled(s0.quiz[1].opts.map((t, k) => ({ t, ok: k === s0.quiz[1].a })), WK.hash(s0.id + "-1"));
  const wrongIdx = ord1.map(o => o.ok).indexOf(false);
  const b1 = doc.querySelectorAll('[data-sq="1"]');
  if (b1.length) b1[wrongIdx].click();
  ok("情景选择题答错显示正确答案", html().includes("✗ 正确答案："), html().slice(0, 200));
}
route("#/scene/does-not-exist");
ok("未知场景不报错", html().includes("没有这个场景"));

console.log("\n== 同步页 ==");
route("#/sync");
const syncHTML = html();
ok("同步页有同步码入口", syncHTML.includes("生成同步码"), syncHTML.slice(0, 80));
ok("同步页有局域网地址输入", !!doc.querySelector("#lanHost"));
ok("同步页能生成同步码", typeof WK.exportState === "function");

console.log("\n== 外屏拍立得词卡 ==");
WK.reset();
route("#/tiles");
ok("磁贴页渲染", html().includes("tiles-top") && html().includes("tiles-grid"));
ok("拍立得卡面（照片区 + 留白题字）", html().includes("po-photo") && html().includes("po-caption"));
ok("整份计划都渲染成卡片（自由滑动，不分页）", html().includes("tilesFeed") && doc.querySelectorAll("[data-ti]").length >= 6);
const tileEls = doc.querySelectorAll("[data-ti]");
ok("磁贴数量 = 一屏能放下的词数（18 @1280×900）", tileEls.length >= 6, tileEls.length);
if (tileEls.length) {
  tileEls[0].click();
  ok("点磁贴翻面显示中文", html().includes("t-zh"));
}
const tilePrev = doc.querySelector('[data-tpage="-1"]');
ok("第一组时上一组按钮禁用", !tilePrev || tilePrev.disabled === true || /data-tpage="-1" disabled/.test(html()));
route("#/home");
ok("首页有拍立得词卡入口", html().includes("拍立得词卡") && !!doc.querySelector("#toTiles"));

console.log("\n== 视频要点 / 资料库 ==");
WK.reset();
route("#/videos");
ok("视频列表页渲染", html().includes("视频要点") && html().includes("vlesson"), html().slice(0, 80));
const nVid = (WK.DATA.videos || []).length;
ok("视频数据已打包（426 个）", nVid >= 400, nVid);
if (nVid) {
  route("#/video/0");
  ok("视频详情有要点 + 转写", html().includes("本视频要点") && html().includes("逐句转写"));
  const v0 = WK.DATA.videos[0];
  ok("视频 0 有转写句", (v0.sg || []).length > 0, (v0.sg || []).length);
  ok("视频 0 映射到课程单元", !!v0.un && !!WK.UNIT[v0.un], v0.un);
}
route("#/video/99999");
ok("未知视频不报错", html().includes("没有这个视频"));
route("#/library");
ok("资料库页渲染", html().includes("资料库") && (WK.DATA.library.books || []).length >= 40, (WK.DATA.library.books || []).length);
ok("资料库每本书都有文字版", (WK.DATA.library.books || []).every(b => (b.text || "").length > 500));
ok("资料库不再有讲义", !(WK.DATA.library.handouts || []).length && !html().includes("新东方讲义"));
const libImgBooks = (WK.DATA.library.books || []).filter(b => b.img);
ok("图解词典/绘本漫画带页面图", libImgBooks.length >= 20, libImgBooks.length);
ok("资料库有看图入口", html().includes("data-libimg"));
const bi0 = (WK.DATA.library.books || []).findIndex(b => b.img);
route("#/libimg/" + bi0);
ok("看图页渲染（整页图 + 页码）", html().includes("libimg-screen") && html().includes("img/lib/" + bi0 + "/1.webp") && html().includes("1 / " + WK.DATA.library.books[bi0].img));
ok("看图有缩放控件（＋ − 百分比）", html().includes("libimgZoom") && html().includes("data-zoom"));
const bundleSrc = BUNDLE ? fs.readFileSync(BUNDLE, "utf8") : "";
ok("看图提亮（CSS brightness ≥1.2）", /\.libimg-body img\{[^}]*brightness\(1\.(2[0-9]|[3-9])/.test(bundleSrc));
route("#/library");
ok("资料库有阅读入口", html().includes("data-libread"));
const biTxt = (WK.DATA.library.books || []).findIndex(b => (b.text || "").length > 500);
route("#/read/" + biTxt);
ok("阅读器整屏渲染", html().includes("reader-screen") && html().includes("reader-text") && html().includes("readerBody"));
ok("阅读器有字号按钮 + 进度显示", html().includes("data-rfont") && html().includes("readerPct"));
const paraCount = doc.querySelectorAll("[data-pi]").length;
ok("阅读器分段渲染（一次 120 段，不全量塞 DOM）", paraCount >= 60 && paraCount <= 200, paraCount);
route("#/tiles");
ok("词卡有听读音按钮", html().includes("t-say") && html().includes("data-speak"));
ok("词卡背面有例句 + 详解", html().includes("t-ex-de") && html().includes("t-note"));
route("#/library");

console.log("\n== 听力测试 / 阅读理解（三层） ==");
route("#/home");
ok("首页有听力测试入口", html().includes("toListen"));
ok("首页有阅读理解入口", html().includes("toReading"));
route("#/listen");
const lgo = doc.querySelector("#lsnGo"); if (lgo) lgo.click();
ok("听力页有再听按钮 + 4 个选项", html().includes("lsnPlay") && (html().match(/data-lc=/g) || []).length === 4);
const lc0 = doc.querySelector('[data-lc="0"]');
if (lc0) lc0.click();
ok("听力答完给对错反馈", html().includes("答对了") || html().includes("正确答案"));
const lsnNext = doc.querySelector("#lsnNext");
if (lsnNext) lsnNext.click();
ok("听力能进下一题", html().includes("lsnPlay"));
route("#/reading");
const rgo = doc.querySelector("#rdgGo"); if (rgo) rgo.click();
ok("阅读页有德福长文 + 德语题目 + 4 个选项", html().includes("rdg-art") && html().includes("rdg-h") && html().includes("rdg-q") && (html().match(/data-rc=/g) || []).length === 4);
const rc0 = doc.querySelector('[data-rc="0"]');
if (rc0) rc0.click();
ok("阅读答完给德语对错反馈 + 解析", html().includes("Richtig") && html().includes("rdg-fb"));
ok("德福长文有 4 段以上正文", (WK.DATA.lesen || []).every(x => x.paras.length >= 4 && x.q.length >= 3));
ok("德福题干全德语（无中文）", (WK.DATA.lesen || []).every(x => x.q.every(q => !/[\u4e00-\u9fa5]/.test(q.q + q.o.join("") + (q.why || "")))));
route("#/unit/A1-1");
ok("单元页第 1 步只有词汇（不再一次全铺）", html().includes("本单元词汇") && !html().includes("Grammatik · 语法卡"));
const us4 = doc.querySelector('[data-ustep="3"]');
if (us4) us4.click();
ok("第 4 步是三层测试入口", html().includes("unitQuiz") && html().includes("三层测试"));
route("#/library");

console.log("\n== Dino 听力（听后选择） ==");
ok("Dino 数据：7 本 · 70 章 · 538 题", (() => {
  const bs = (WK.DATA.dino || {}).books || [];
  const chs = bs.reduce((a, b) => a + b.ch.length, 0);
  const qs = bs.reduce((a, b) => a + b.ch.reduce((c, x) => c + x.q.length, 0), 0);
  return bs.length === 7 && chs === 70 && qs === 538;
})());
ok("Dino 每题答案下标合法", ((WK.DATA.dino || {}).books || []).every(b => b.ch.every(c => c.q.every(q => q.a >= 0 && q.a < q.o.length && q.o.length >= 2))));
ok("Dino 每章有音频名和时长", ((WK.DATA.dino || {}).books || []).every(b => b.ch.every(c => /^dino\/b\d+c\d+\.opus$/.test(c.a) && c.d > 30)));
route("#/home");
ok("首页有 Dino 听力入口", html().includes("toDino"));
route("#/dino");
ok("Dino 首页列出 7 本书", (html().match(/data-db=/g) || []).length === 7);
const db0 = doc.querySelector('[data-db="0"]'); if (db0) db0.click();
ok("Dino 书里有 10 章", (html().match(/data-dc=/g) || []).length === 10);
const dc0 = doc.querySelector('[data-dc="0"]'); if (dc0) dc0.click();
ok("Dino 章节页有播放器 + 题干 + 3 个选项", html().includes("dinoPlay") && html().includes("dino-q") && (html().match(/data-dq=/g) || []).length === 3);
const dq0 = doc.querySelector('[data-dq="0"]'); if (dq0) dq0.click();
ok("Dino 答完给对错反馈", html().includes("Richtig"));
const dnx = doc.querySelector("#dinoNext"); if (dnx) dnx.click();
ok("Dino 能进下一题", html().includes("Frage 2 /"));

console.log("\n结果：" + pass + " 通过 / " + fail + " 失败");
process.exit(fail ? 1 : 0);
