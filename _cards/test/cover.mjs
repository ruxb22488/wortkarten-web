/* 外屏 288px 高的学习页，究竟哪些块把高度撑开了 */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener("message", e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener("open", r));
const send = (m, p = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, x => x.error ? rej(new Error(x.error.message)) : res(x.result)); ws.send(JSON.stringify({ id, method: m, params: p })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text }; return r.result.value; };

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 277, height: 288, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: URL_ + "#/unit/A1-4" });
await sleep(1200);
await ev(`document.querySelector('#learn').click()`);
await sleep(700);

console.log(await ev(`(() => {
  const rows = [];
  const walk = (el, depth) => {
    const r = el.getBoundingClientRect();
    if (r.height < 8) return;
    rows.push({ d: depth, tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 34),
                h: Math.round(r.height), top: Math.round(r.top + scrollY) });
    if (depth < 4) for (const c of el.children) walk(c, depth + 1);
  };
  walk(document.querySelector('.word-front'), 0);
  return JSON.stringify({ scrollY, docH: document.body.scrollHeight, viewH: innerHeight, rows: rows.slice(0, 20) });
})()`));
ws.close();
