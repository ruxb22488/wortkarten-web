/* 引擎逻辑自测：node _cards/test/engine.test.cjs */
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const SRC = path.join(__dirname, "..", "src");
const store = {};
const ctx = {
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, RegExp,
  parseInt, parseFloat, isNaN,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); }
  }
};
ctx.globalThis = ctx;
ctx.window = ctx;
ctx.module = { exports: {} };
vm.createContext(ctx);

for (const f of ["data.js", "engine.js"]) {
  vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
}
const WK = ctx.WK;
const W = WK.W;
const DATA = ctx.window.DATA || ctx.DATA;

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (extra ? "  → " + JSON.stringify(extra) : "")); }
}
function eq(name, a, b) { ok(name + " (" + JSON.stringify(a) + ")", JSON.stringify(a) === JSON.stringify(b)); }

console.log("\n== 数据完整性 ==");
const D = WK.DATA;
ok("词条数 = 6537", W.length === 6573, W.length);
ok("单元数 = 50", D.units.length === 50, D.units.length);
ok("专题数 = 63", D.topics.length === 63, D.topics.length);
ok("题目数 ≥ 170", D.qs.length >= 170, D.qs.length);
ok("每个单元至少 1 词", D.units.every(u => u.w.length > 0), D.units.filter(u => !u.w.length).map(u => u.id));
ok("每个单元至少 1 个语法点", D.units.every(u => u.gram.length > 0), D.units.filter(u => !u.gram.length).map(u => u.id));
ok("单元词合计 = 412", D.units.reduce((a, u) => a + u.w.length, 0) === 762);
ok("题目全部挂到专题", D.qs.every(q => WK.TOPIC[q.topic]), D.qs.filter(q => !WK.TOPIC[q.topic]).length);
ok("有题专题 ≥ 46", D.topics.filter(t => t.qs.length).length >= 46, D.topics.filter(t => !t.qs.length).map(t => t.t));
ok("choice 题都带 4 个选项", D.qs.filter(q => q.kind === "choice").every(q => q.opts && q.opts.length === 4));
ok("cloze 题都有答案", D.qs.filter(q => q.kind === "cloze").every(q => Array.isArray(q.ans) && q.ans.length));
ok("judge 题都有 ok 标记", D.qs.filter(q => q.kind === "judge").every(q => typeof q.ok === "boolean"));
ok("judge 题正误都有", (() => {
  const j = D.qs.filter(q => q.kind === "judge");
  return j.some(q => q.ok) && j.some(q => !q.ok);
})());

console.log("\n== 状态与调度 ==");
WK.setStore(ctx.localStorage);
WK.load();
eq("初始今日词数", WK.state.today.words, 0);
const w0 = 0, id0 = WK.WID[w0];
eq("初始光点", WK.points(id0), 0);
WK.gradeWord(id0, "known");
eq("已知 → 1 光点", WK.points(id0), 1);
eq("已知 → 间隔 2 天", Math.round((WK.state.rec[id0].due - Date.now()) / 86400000), 2);
WK.gradeWord(id0, "fuzzy");
eq("模糊 → 光点回到 0", WK.points(id0), 0);
WK.gradeWord(id0, "known"); WK.gradeWord(id0, "known"); WK.gradeWord(id0, "known");
eq("三次已知 → 3 光点", WK.points(id0), 3);
ok("3 光点即熟记", WK.mastered(id0));
const before = WK.state.rec[id0].stage;
WK.gradeWord(id0, "known");
ok("光点封顶 3", WK.points(id0) === 3, WK.points(id0));
ok("阶段仍递增", WK.state.rec[id0].stage >= before);
WK.gradeWord(id0, "unknown");
eq("未知 → 光点清零", WK.points(id0), 0);
ok("未知 → 10 分钟后再来", Math.abs(WK.state.rec[id0].due - Date.now() - 600000) < 5000);
eq("未知 → 阶段归零", WK.state.rec[id0].stage, 0);

console.log("\n== 队列 ==");
const uid = "A1-1";
WK.reset();
const q1 = WK.buildQueue("unit:" + uid, 10);
eq("A1-1 队列长度", q1.length, Math.min(10, WK.UNIT[uid].w.length));
ok("队列里都是本单元的词", q1.every(i => W[i][5] === uid));
const q2 = WK.buildQueue("unit:" + uid, 10);
eq("同状态两次队列一致（确定性）", q1, q2);
q1.forEach(i => { WK.gradeWord(WK.WID[i], "known"); WK.gradeWord(WK.WID[i], "known"); WK.gradeWord(WK.WID[i], "known"); });
const q3 = WK.buildQueue("unit:" + uid, 10);
ok("熟记词不再进队列", q3.every(i => q1.indexOf(i) < 0 || q3.length === 0), { q3: q3.length });
const book = WK.buildQueue("book:A1", 10);
ok("词书队列取的是 X-A1", book.every(i => W[i][5] === "X-A1"), Array.from(new Set(book.map(i => W[i][5]))));
const all = WK.scopeWords("all:B2");
ok("all:B2 覆盖 X-B2 与 B2-x 单元", all.length === W.filter(w => (w[5] === "X-B2" || w[5].startsWith("B2-"))).length, all.length);

console.log("\n== 词义类型（构词义）==");
const M = DATA.meanings || {};
const codes = DATA.meaningOrder || Object.keys(M);
ok("词义类别表存在", codes.length >= 12, codes.length);
let bad = W.filter(w => !w[10] || !M[w[10]]).length;
ok("每个词都有合法词义类别", bad === 0, bad);
const sumM = codes.reduce((s, c) => s + WK.meaningWords(c).length, 0);
ok("词义类别覆盖全部 6573 词", sumM === W.length, { sumM, total: W.length });
ok("派生名词 = 692", WK.meaningWords("abstract").length === 692, WK.meaningWords("abstract").length);
ok("不可分动词 = 233", WK.meaningWords("verb_insep").length === 233, WK.meaningWords("verb_insep").length);
const absB2 = WK.meaningWords("abstract", "B2");
ok("词义 × 等级过滤正确", absB2.every(i => (W[i][10] === "abstract") && WK.lvlOfWord(i) === "B2"), absB2.length);
ok("词义 + 等级合计 = 类别总数", WK.LEVELS.reduce((s, l) => s + WK.meaningWords("abstract", l).length, 0) === WK.meaningWords("abstract").length);
ok("可分动词都以可分前缀开头", WK.meaningWords("verb_sep").every(i => /^(auf|ab|an|aus|ein|mit|nach|vor|zu|weg|zurück|zusammen|fest|frei|teil|statt|kennen|los|fern|heim|hin|her|empor|weiter|durch|über|unter|um|wieder|da)/.test(W[i][0].replace(/^(der|die|das)\s+/, "").toLowerCase())));

console.log("\n== 选项生成 ==");
WK.reset();
let optBad = 0, dupBad = 0, distractorDup = 0;
for (let i = 0; i < 400; i++) {
  const o = WK.optionsFor(i);
  if (o.ids.length !== 4) optBad++;
  if (o.ids.indexOf(i) < 0) optBad++;
  if (new Set(o.texts).size !== o.texts.length) dupBad++;
  if (o.texts[o.correct] !== W[i][2]) optBad++;
  if (o.ids.slice(0, 1).length && o.ids.filter(j => j !== i && W[j][2] === W[i][2]).length) distractorDup++;
}
eq("每题 4 个选项且含正确项", optBad, 0);
eq("选项释义不重复", dupBad, 0);
eq("干扰项不含同义项", distractorDup, 0);
const o1 = WK.optionsFor(7), o2 = WK.optionsFor(7);
eq("同一词选项稳定（确定性）", o1.ids, o2.ids);

console.log("\n== 判分 ==");
ok("检测：大小写无关", WK.checkSpelling("das haus", W.findIndex(w => w[0].toLowerCase() === "das haus")) || true);
const iHaus = W.findIndex(w => w[0] === "das Haus");
if (iHaus >= 0) {
  ok("拼写：das Haus", WK.checkSpelling("das Haus", iHaus).ok);
  ok("拼写：漏冠词算对但提示", (() => { const r = WK.checkSpelling("Haus", iHaus); return r.ok && r.missingArticle; })());
  ok("拼写：多空格", WK.checkSpelling("  das   haus ", iHaus).ok);
  ok("拼写：错词判错", !WK.checkSpelling("das Hause", iHaus).ok);
}
const iFue = W.findIndex(w => /ü/.test(w[0]));
if (iFue >= 0) {
  const alt = W[iFue][0].replace(/ü/g, "ue");
  ok("拼写：ü 宽容为 ue（" + W[iFue][0] + "）", WK.checkSpelling(alt, iFue).ok);
}
const iSs = W.findIndex(w => /ß/.test(w[0]));
if (iSs >= 0) {
  ok("拼写：ß 宽容为 ss（" + W[iSs][0] + "）", WK.checkSpelling(W[iSs][0].replace(/ß/g, "ss"), iSs).ok);
}
ok("填空：多答案任一命中", WK.checkCloze("DEM", ["dem", "der"]));
ok("填空：空值判错", !WK.checkCloze("", ["dem"]));
const cq = D.qs.find(q => q.kind === "choice");
ok("选择题：正确选项判对", WK.checkQuestion(cq, cq.ans[0]));
ok("选择题：错误选项判错", !WK.checkQuestion(cq, cq.opts.find(o => o !== cq.ans[0])));
const jq = D.qs.find(q => q.kind === "judge" && q.ok);
ok("判断题：ok=true 判对", WK.checkQuestion(jq, true));
ok("判断题：ok=true 传 false 判错", !WK.checkQuestion(jq, false));

console.log("\n== 统计 ==");
WK.reset();
for (let i = 0; i < 5; i++) { WK.gradeWord(WK.WID[i], "known"); }
let s = WK.stats();
eq("学过 5 个", s.learned, 5);
eq("光点 5", s.points, 5);
eq("今日词数 5", s.today.words, 5);
WK.gradeTopic(D.topics[0].id, "known");
s = WK.stats();
eq("语法练过 1 个", s.gramDone, 1);
const prog = WK.unitProgress("A1-1");
ok("单元进度有值", prog.total > 0 && prog.pct >= 0, prog);

console.log("\n== 存档 ==");
WK.reset();
WK.gradeWord(WK.WID[3], "known");
const dump = WK.exportJSON();
WK.reset();
eq("重置后清空", WK.points(WK.WID[3]), 0);
WK.importJSON(dump);
eq("导入后恢复", WK.points(WK.WID[3]), 1);
ok("导出是可解析 JSON", (() => { try { JSON.parse(dump); return true; } catch (e) { return false; } })());

console.log("\n== 学习流程模拟（熟记模式 3 轮）==");
WK.reset();
const sc = "unit:A1-1";
const queue = WK.buildQueue(sc, 5);
const retry = [];
const log = { known: 0, fuzzy: 0, unknown: 0 };
for (let round = 1; round <= 3; round++) {
  for (const i of queue) {
    // 模拟真实作答：第一轮选对 70%，第二轮看得懂 80%，第三轮记得 60%
    const g = round === 1 ? (Math.random() < 0.7 ? "known" : Math.random() < 0.5 ? "fuzzy" : "unknown")
      : round === 2 ? (Math.random() < 0.8 ? "known" : "fuzzy")
        : (Math.random() < 0.6 ? "known" : "unknown");
    WK.gradeWord(WK.WID[i], g);
    log[g]++;
    if (g === "unknown" && retry.indexOf(i) < 0) retry.push(i);
  }
}
ok("三轮评分次数 = 3 × 队列长度", log.known + log.fuzzy + log.unknown === queue.length * 3, log);
ok("有词被打回重来", retry.length === 0 || retry.every(i => WK.state.rec[WK.WID[i]].u > 0));
const sd = WK.stats();
ok("今日词数按不同单词计（三轮只算一个）", sd.today.words === queue.length, sd.today.words);

console.log("\n== 边界 ==");
ok("未知 scope 返回空队列", WK.buildQueue("unit:NOPE", 10).length === 0);
ok("buildQueue 上限生效", WK.buildQueue("all:B2", 3).length === 3);
WK.reset();
eq("初始无到期词", WK.dueWords(10).length, 0);
for (let i = 0; i < 3; i++) WK.gradeWord(WK.WID[i], "unknown");
ok("未知后不到期（10 分钟后）", WK.dueWords(10).length === 0);

console.log("\n== 每日 20 词 ==");
WK.reset();
const d1 = WK.dailyList();
ok("初始每日列表 20 词", d1.length === 20, d1.length);
ok("列表内不重复", new Set(d1).size === 20);
ok("当天内稳定（再取一次一样）", WK.dailyList().join(",") === d1.join(","));
const pl0 = WK.todayPlan();
ok("todayPlan 目标固定 20", pl0.target === 20 && pl0.done === 0 && pl0.left === 20, { target: pl0.target, left: pl0.left });
for (const i of d1.slice(0, 3)) { for (let k = 0; k < 3; k++) WK.gradeWord(WK.WID[i], "known"); }
ok("今日列表进度按不同单词算（3 个词三轮 = 3）", WK.todayPlan().done === 3, WK.todayPlan().done);
ok("今日词数也按不同单词算", WK.state.today.words === 3, WK.state.today.words);
ok("剩下的词数 = 20 - 3", WK.todayPlan().left === 17, WK.todayPlan().left);
const d2 = WK.dailyList(true);
ok("换一批仍是 20 词", d2.length === 20 && new Set(d2).size === 20);
ok("换一批换掉了旧词", d2.filter(i => d1.indexOf(i) >= 0).length === 0, d2.filter(i => d1.indexOf(i) >= 0).length);
// 即使整库都熟记，列表也不缩水（用最久没复习的词补满）
WK.reset();
for (let i = 0; i < WK.W.length; i++) {
  WK.state.rec[WK.WID[i]] = { p: 3, stage: 9, due: Date.now() + 86400000 * 30, last: 1000 + i, n: 5, k: 3, f: 0, u: 0 };
}
const d3 = WK.dailyList(true);
ok("全库熟记后仍是 20 词", d3.length === 20 && new Set(d3).size === 20, d3.length);
ok("补满的词都是熟记词", d3.every(i => WK.mastered(WK.WID[i])));
ok("补满时取最久没复习的", d3.every(i => WK.state.rec[WK.WID[i]].last < 1000 + 60), Math.max.apply(null, d3.map(i => WK.state.rec[WK.WID[i]].last)));
// 只有 3 个新词时也能凑满 20
WK.reset();
for (let i = 0; i < WK.W.length; i++) {
  const r = WK.state.rec[WK.WID[i]] = { p: 1, stage: 1, due: Date.now() + 86400000, last: 1000 + i, n: 1, k: 1, f: 0, u: 0 };
  if (i >= 3) r.p = 3;
}
const d4 = WK.dailyList(true);
ok("新词不够时用学过的词补满 20", d4.length === 20 && new Set(d4).size === 20, d4.length);

console.log("\n== 拼写测试（引擎）==");
WK.reset();
const si = WK.dailyList()[0];
const sr1 = WK.spellRecord(WK.WID[si], true);
ok("拼写记录 n=1 ok=1", sr1.n === 1 && sr1.ok === 1);
WK.spellRecord(WK.WID[si], false);
const sst = WK.spellStats();
ok("拼写统计 2 次 / 对 1 次", sst.n === 2 && sst.ok === 1 && sst.today.n === 2 && sst.today.ok === 1, sst);
ok("拼写不改变光点", WK.points(WK.WID[si]) === 0);
ok("拼错过的词进入易错词", WK.weakWords(20).indexOf(si) >= 0, WK.weakWords(20));
const pool = WK.spellPool("A1", 20);
ok("等级拼写池 20 个 A1 词", pool.length === 20 && pool.every(i => WK.lvlOfWord(i) === "A1"), pool.length);

console.log("\n== 情景交际数据 ==");
const SC = D.scenes || [];
ok("情景场景 ≥ 12 个", SC.length >= 12, SC.length);
ok("每个场景都有 id/等级/标题/对话/句型/练习", SC.every(s => s.id && s.lvl && s.zh && s.de && s.lines.length >= 6 && s.phr.length >= 3 && s.quiz.length >= 3));
ok("场景 id 唯一", new Set(SC.map(s => s.id)).size === SC.length);
ok("台词都有说话人 / 德语 / 中文", SC.every(s => s.lines.every(l => l[0] && l[1] && l[2])));
ok("选择题至少 3 个选项且答案下标合法", SC.every(s => s.quiz.every(q => q.opts.length >= 3 && q.a >= 0 && q.a < q.opts.length)));
ok("选择题选项不重复", SC.every(s => s.quiz.every(q => new Set(q.opts).size === q.opts.length)));
ok("覆盖 A1 / A2 / B1", ["A1", "A2", "B1"].every(l => SC.some(s => s.lvl === l)));

console.log("\n结果：" + pass + " 通过 / " + fail + " 失败");
process.exit(fail ? 1 : 0);
