/* 针对性探针：主题词数、按钮配色、手表视图文字颜色 */
const BASE = "http://127.0.0.1:9333";
const URL_ = process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html";
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener("open", r));
const send = (method, params = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text }; return r.result.value; };

await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: URL_ });
await sleep(1500);

console.log("themeWords:", await ev(`JSON.stringify({food: WK.themeWords("food").length, all: WK.themeWords("food").concat([]).length, total: W.length})`));
console.log("btn classes on home:", await ev(`JSON.stringify([...document.querySelectorAll('#view .btn')].slice(0,4).map(b=>b.className))`));
console.log("btn-brick bg:", await ev(`(()=>{const b=document.querySelector('.btn-brick'); if(!b) return 'none'; const s=getComputedStyle(b); return s.backgroundColor+' | '+s.backgroundImage.slice(0,60)+' | color='+s.color})()`));
console.log("btn-primary css:", await ev(`(()=>{const b=document.querySelector('.btn-primary'); if(!b) return 'no .btn-primary in DOM'; const s=getComputedStyle(b); return s.backgroundColor+' | '+s.backgroundImage.slice(0,60)+' | color='+s.color})()`));

// 手表视图
await send("Emulation.setDeviceMetricsOverride", { width: 220, height: 220, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: URL_ });
await sleep(1500);
console.log("watch:", await ev(`(()=>{
  const wv=document.querySelector('#watchView');
  const kids=[...wv.querySelectorAll('*')].slice(0,8);
  return JSON.stringify({
    html: wv.innerHTML.slice(0,120),
    colors: kids.map(k=>k.className+'='+getComputedStyle(k).color),
    bodyColor: getComputedStyle(document.body).color,
    bodyBg: getComputedStyle(document.body).backgroundColor
  });
})()`));
ws.close();
