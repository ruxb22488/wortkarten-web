/* 背景降噪验证：body / 卡片 的 computed background-image 应全是 none；伪元素只有一层很淡的纸纹 */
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
const ev = async x => (await send("Runtime.evaluate", { expression: x, returnByValue: true })).result.value;
await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (const hash of ["#/home", "#/unit/A1-4", "#/level/A1", "#/grammar", "#/settings", "#/stats", "#/review"]) {
  await send("Page.navigate", { url: URL_ + hash });
  await sleep(900);
  const info = await ev(`JSON.stringify((() => {
    const g = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
    const b = getComputedStyle(document.body);
    const before = getComputedStyle(document.body, '::before');
    const after = getComputedStyle(document.body, '::after');
    const card = document.querySelector('.card');
    return {
      bodyBgImg: b.backgroundImage.slice(0, 30),
      bodyBeforeOpacity: before.opacity, bodyBeforeImg: before.backgroundImage === 'none' ? 'none' : 'grain',
      bodyAfterContent: after.content,
      cardBgImg: card ? getComputedStyle(card).backgroundImage : 'no-card',
      cardBoxShadow: card ? getComputedStyle(card).boxShadow.slice(0, 40) : ''
    };
  })())`);
  console.log(hash, info);
}
ws.close();
