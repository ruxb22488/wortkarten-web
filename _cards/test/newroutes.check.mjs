/* 针对本轮新增页面：手机 / 外屏 / 圆表三种形态下检查横向溢出与 JS 报错
   node _cards/test/newroutes.check.mjs http://127.0.0.1:8099/deutsch-wortkarten.html */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const SIZES = [
  { name: "phone", w: 390, h: 844 },
  { name: "cover", w: 277, h: 288 },
  { name: "desktop", w: 1280, h: 900 }
];
const ROUTES = ["#/home", "#/today", "#/spell", "#/scenes", "#/scene/greet", "#/scene/job", "#/scene/emergency", "#/tiles", "#/videos", "#/video/0", "#/library"];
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
await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
let bad = 0;
for (const s of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: 2, mobile: s.w < 800 });
  await send("Page.navigate", { url: URL_ });
  await sleep(1200);
  for (const r of ROUTES) {
    events.length = 0;
    await evaluate(`location.hash = ${JSON.stringify(r)}`);
    await sleep(450);
    const v = await evaluate(`(() => { const de = document.documentElement; const over = [...document.querySelectorAll('#scene *')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > innerWidth + 1.5; }).slice(0, 4).map(e => (e.className || e.tagName) + '@' + Math.round(e.getBoundingClientRect().right)); return { sw: de.scrollWidth, cw: de.clientWidth, over, h1: document.querySelector('.h1') ? document.querySelector('.h1').textContent.slice(0, 30) : '', tabbar: getComputedStyle(document.querySelector('.tabbar')).display }; })()`);
    const exc = events.filter(e => e.method === "Runtime.exceptionThrown").length;
    const ov = v.sw - v.cw;
    if (exc || ov > 1 || (v.over || []).length) bad++;
    console.log(s.name, r, "overflowX=" + ov, "exc=" + exc, "h1=" + (v.h1 || "").slice(0, 24), (v.over || []).join(" "));
  }
}
console.log(bad ? "FAIL " + bad : "OK");
ws.close();
process.exit(bad ? 1 : 0);
