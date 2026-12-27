/* 真实浏览器交互回归：今日 20 词 → 选错自动记未知 → 学完 → 拼写 10 词 → 情景交际做题
   node _cards/test/flows.check.mjs http://127.0.0.1:8099/deutsch-wortkarten.html */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
if (!page) { console.log("no page target"); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const events = [];
ws.addEventListener("message", ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) events.push(m);
});
await new Promise(r => ws.addEventListener("open", r));
function send(method, params = {}) {
  const id = ++seq;
  return new Promise((res, rej) => { pending.set(id, m => (m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || "") };
  return r.result.value;
}
await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable"); await send("Network.enable");
await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: URL_ });
await sleep(1500);

const FLOW = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const UI = window.__WK_UI;
  const q = s => document.querySelector(s);
  const text = () => (document.querySelector('#view').innerText || '').replace(/\\s+/g, ' ');
  const res = { log: [] };
  try {
    WK.reset();
    UI.go('#/home');
    await sleep(250);
    res.startLabel = q('#startNext') ? q('#startNext').textContent.trim() : null;
    res.homeHasTools = !!q('#toSpell') && !!q('#toScenes');
    res.homeDaily = text().match(/\\d+ \\/ 20 词/);
    q('#startNext').click();
    await sleep(250);
    const s = UI.session;
    res.sessionTitle = s && s.title;
    res.queueLen = s && s.queue.length;
    res.phase0 = s && s.phase;
    const w0 = s.queue[s.pos];
    const bs = [...document.querySelectorAll('[data-choice]')];
    const wrongIdx = bs.map((_, k) => k).filter(k => k !== s.opts.correct)[0];
    bs[wrongIdx].click();
    await sleep(80);
    res.gradedAfterWrong = s.graded === true;
    res.pointsAfterWrong = WK.points(WK.WID[w0]);
    res.wrongMsg = text().includes('选错了');
    res.nextWordBtn = !!q('#nextWord');
    res.rateBtnsAfterWrong = document.querySelectorAll('[data-rate]').length;
    q('#nextWord').click();
    await sleep(80);
    let guard = 0;
    while (UI.session && !UI.session.finished && guard++ < 800) {
      const s2 = UI.session;
      if (s2.phase === 'choice' && s2.sel < 0) {
        const b2 = [...document.querySelectorAll('[data-choice]')];
        (b2[s2.opts.correct] || b2[0]).click();
        await sleep(15);
        continue;
      }
      if (s2.phase === 'choice' && s2.sel >= 0 && s2.graded) { q('#nextWord').click(); await sleep(15); continue; }
      if ((s2.phase === 'recall2' || s2.phase === 'recall3') && !s2.revealed) { const rv = q('#reveal'); if (!rv) break; rv.click(); await sleep(15); continue; }
      const rates = [...document.querySelectorAll('[data-rate]')];
      const known = rates.find(b => b.getAttribute('data-rate') === 'known');
      if (!known) break;
      known.click();
      await sleep(15);
    }
    res.finished = !!(UI.session && UI.session.finished);
    res.finishText = text().slice(0, 50);
    res.spellStartShown = !!q('#spellStart');
    res.todayDone = WK.todayPlan().done;
    res.todayLeft = WK.todayPlan().left;
    res.dailyLen = WK.dailyList().length;
    res.mastered = WK.stats().mastered;
    q('#spellStart').click();
    await sleep(200);
    res.spellQueue = UI.spell && UI.spell.queue.length;
    res.spellTitle = UI.spell && UI.spell.title;
    res.spellHash = location.hash;
    let sg = 0;
    while (UI.spell && !UI.spell.done && sg++ < 600) {
      const sp = UI.spell;
      const inp = q('#spellIn'), form = q('#spellForm');
      if (!inp || !form) break;
      if (!sp.shown) {
        inp.value = WK.W[sp.queue[sp.i]][0];
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await sleep(15);
    }
    res.spellDone = !!(UI.spell && UI.spell.done);
    res.spellRight = UI.spell && UI.spell.right;
    res.spellResultText = text().slice(0, 40);
    res.spellStats = WK.spellStats();
    location.hash = '#/today'; await sleep(250);
    res.todayRows = document.querySelectorAll('#view .wrow').length;
    res.todayPage = text().slice(0, 70);
    location.hash = '#/scenes'; await sleep(250);
    res.scenesPage = text().slice(0, 40);
    res.sceneCards = document.querySelectorAll('[data-scene]').length;
    q('[data-scene]').click();
    await sleep(300);
    res.sceneH1 = q('.h1') ? q('.h1').textContent : null;
    res.sceneLines = document.querySelectorAll('.sline').length;
    res.speakBtns = document.querySelectorAll('[data-speak]').length;
    const sq = [...document.querySelectorAll('[data-sq="0"]')];
    res.quizBtns = sq.length;
    if (sq.length) { sq[0].click(); await sleep(120); }
    const m = text().match(/(✓ 答对了。|✗ 正确答案：[^。]+)/);
    res.quizFeedback = m ? m[0].slice(0, 30) : null;
    res.quizWhy = /答对了|正确答案/.test(text());
    // 再来一组 → 回到入口页再选一个范围
    location.hash = '#/home'; await sleep(200);
    res.backHome = text().slice(0, 30);
  } catch (e) {
    res.error = String(e && e.stack || e);
  }
  return res;
})()`;
const out = await evaluate(FLOW);
const errs = events.filter(e => e.method === "Runtime.exceptionThrown" || (e.method === "Log.entryAdded" && e.params.entry.level === "error")).map(e => (e.params.exceptionDetails && e.params.exceptionDetails.text) || (e.params.entry && e.params.entry.text));
console.log(JSON.stringify(out, null, 1));
console.log("console errors:", errs.length, errs.slice(0, 5));
ws.close();
const okAll = out && !out.error && out.finished && out.gradedAfterWrong && out.pointsAfterWrong === 0 && out.spellDone && out.spellRight === out.spellQueue && out.todayRows === 20 && out.sceneLines >= 6 && out.speaking !== 0 && errs.length === 0;
console.log(okAll ? "FLOW OK" : "FLOW FAIL");
process.exit(okAll ? 0 : 1);
