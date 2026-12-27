/* 用 CDP 在真实浏览器里验证页面：JS 报错、路由渲染、各屏幕形态下的布局溢出、主题色 */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const SIZES = [
  { name: "phone", w: 390, h: 844 },
  { name: "cover", w: 277, h: 288 },
  { name: "watch", w: 220, h: 220 },
  { name: "desktop", w: 1440, h: 900 }
];

const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
if (!page) { console.log("no page target"); process.exit(1); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
const events = [];
ws.addEventListener("message", ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) events.push(m);
});
await new Promise(r => ws.addEventListener("open", r));

function send(method, params = {}) {
  const id = ++seq;
  return new Promise((res, rej) => {
    pending.set(id, m => (m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function evaluate(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || "") };
  return r.result.value;
}

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");

const CHECK = `(() => {
  const de = document.documentElement;
  const q = s => document.querySelector(s);
  const cs = (s) => { const e = q(s); return e ? getComputedStyle(e) : null; };
  const overflow = [...document.querySelectorAll('#scene *')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1.5; })
      .slice(0, 6).map(e => (e.className || e.tagName) + ' @' + Math.round(e.getBoundingClientRect().right));
  const view = q('#view');
  const wv = q('#watchView');
  return {
    surface: de.getAttribute('data-surface'),
    innerW: innerWidth, innerH: innerHeight,
    docScrollW: de.scrollWidth, docClientW: de.clientWidth,
    overflowX: de.scrollWidth - de.clientWidth,
    overflow,
    viewKids: view ? view.children.length : -1,
    viewText: view ? (view.innerText || '').replace(/\\s+/g, ' ').slice(0, 70) : '',
    cards: document.querySelectorAll('.card').length,
    tabbar: cs('.tabbar') ? cs('.tabbar').display : 'none',
    rail: cs('.rail') ? cs('.rail').display : 'none',
    watchView: wv ? getComputedStyle(wv).display : 'none',
    watchKids: wv ? wv.children.length : -1,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    bodyColor: getComputedStyle(document.body).color,
    h1Color: cs('.h1') ? cs('.h1').color : null,
    btnPrimaryBg: cs('.btn-primary') ? cs('.btn-primary').backgroundColor : null,
    tabOnColor: cs('.tabbar a.on') ? cs('.tabbar a.on').color : null,
    grain: getComputedStyle(document.body, '::before').backgroundImage.slice(0, 40)
  };
})()`;

const results = [];
for (const s of SIZES) {
  events.length = 0;
  await send("Emulation.setDeviceMetricsOverride", {
    width: s.w, height: s.h, deviceScaleFactor: 2, mobile: s.w < 800
  });
  await send("Page.navigate", { url: URL_ + (URL_.includes("#") ? "" : "#/home") });
  await sleep(1200);
  const info = await evaluate(CHECK);
  const errs = events
    .filter(e => e.method === "Runtime.exceptionThrown" || (e.method === "Log.entryAdded" && e.params.entry.level === "error") ||
      (e.method === "Runtime.consoleAPICalled" && e.params.type === "error"))
    .map(e => (e.params.exceptionDetails && e.params.exceptionDetails.text) || (e.params.entry && e.params.entry.text) ||
      (e.params.args || []).map(a => a.value || a.description).join(" "))
    .slice(0, 4);
  results.push({ size: s.name + " " + s.w + "x" + s.h, info, errors: errs });
}

// 路由巡检（桌面尺寸下点一遍导航）
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: URL_ });
await sleep(1000);
const routes = ["#/home", "#/course", "#/level/A1", "#/review", "#/grammar", "#/stats", "#/settings", "#/sync", "#/list", "#/unit/A1-4", "#/theme/food", "#/today", "#/spell", "#/scenes", "#/scene/greet", "#/scene/cafe", "#/scene/emergency", "#/tiles", "#/videos", "#/video/0", "#/library"];
const routeOut = [];
for (const r of routes) {
  events.length = 0;
  await evaluate(`location.hash = ${JSON.stringify(r)}`);
  await sleep(450);
  const v = await evaluate(`(() => { const v = document.querySelector('#view'); const t = v ? (v.innerText||'').replace(/\\s+/g,' ').slice(0,50) : ''; return { hash: location.hash, len: v ? v.children.length : -1, text: t, cards: document.querySelectorAll('.card').length, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`);
  const errs = events.filter(e => e.method === "Runtime.exceptionThrown").length;
  routeOut.push({ route: r, ...v, exceptions: errs });
}

console.log(JSON.stringify({ sizes: results, routes: routeOut }, null, 1));
ws.close();
