/* 学习会话在各屏幕尺寸下的布局检查：进入单元 → 点开始 → 选答案 → 评分 */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const events = [];
ws.addEventListener("message", ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) events.push(m);
});
await new Promise(r => ws.addEventListener("open", r));
const send = (method, params = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text }; return r.result.value; };

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");

const MEASURE = `(() => {
  const de = document.documentElement;
  const over = [...document.querySelectorAll('#scene *')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.right > innerWidth + 1.5; })
    .slice(0, 5).map(e => (e.className || e.tagName));
  const small = [...document.querySelectorAll('#view button, #view .choice, #view .rate')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.height < 32; })
    .length;
  return {
    surface: de.getAttribute('data-surface'),
    overflowX: de.scrollWidth - de.clientWidth,
    over,
    tallEnough: small,
    term: (document.querySelector('#view .term') || {}).innerText || '',
    choices: document.querySelectorAll('#view [data-choice]').length,
    rates: document.querySelectorAll('#view [data-rate]').length,
    reveal: !!document.querySelector('#reveal'),
    vh: innerHeight,
    docH: document.body.scrollHeight
  };
})()`;

for (const [name, w, h] of [["cover", 277, 288], ["phone", 390, 844], ["watch", 220, 220]]) {
  events.length = 0;
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url: URL_ + "#/unit/A1-4" });
  await sleep(1200);
  if (name === "watch") {
    const wv = await ev(`(() => { const v = document.querySelector('#watchView'); return { kids: v.children.length, text: (v.innerText||'').replace(/\\s+/g,' ').slice(0,60) }; })()`);
    console.log(name, "watch view:", JSON.stringify(wv));
    continue;
  }
  const hasLearn = await ev(`!!document.querySelector('#learn')`);
  if (!hasLearn) { console.log(name, "no #learn"); continue; }
  await ev(`document.querySelector('#learn').click()`);
  await sleep(700);
  let m = await ev(MEASURE);
  console.log(name, "第一题:", JSON.stringify(m));
  // 选一个答案
  await ev(`(() => { const b = document.querySelector('[data-choice]'); if (b) b.click(); })()`);
  await sleep(500);
  m = await ev(MEASURE);
  console.log(name, "选择后:", JSON.stringify({ overflowX: m.overflowX, over: m.over, rates: m.rates, term: m.term.slice(0, 20) }));
  const exc = events.filter(e => e.method === "Runtime.exceptionThrown").length;
  console.log(name, "异常数:", exc);
}
ws.close();
