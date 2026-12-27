const BASE = "http://127.0.0.1:9333";
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener("message", e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener("open", r));
const send = (m, p = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, x => x.error ? rej(new Error(x.error.message)) : res(x.result)); ws.send(JSON.stringify({ id, method: m, params: p })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + (r.exceptionDetails.exception?.description || "") }; return r.result.value; };

await send("Runtime.enable");
console.log("direct Audio probe:", await ev(`new Promise(res => {
  const a = new (window.Audio)( "audio/w/0.opus");
  const evs = [];
  for (const n of ["loadstart","loadedmetadata","canplay","canplaythrough","error","stalled","suspend","abort"]) a.addEventListener(n, () => evs.push(n + (n==="error" ? ":" + (a.error && a.error.code) : "")));
  setTimeout(() => res(JSON.stringify({ evs, dur: a.duration, ready: a.readyState, net: a.networkState, err: a.error && a.error.code, paused: a.paused })), 2000);
})`));

console.log("fetch probe:", await ev(`fetch("audio/w/0.opus").then(r => r.arrayBuffer()).then(b => "bytes=" + b.byteLength).catch(e => "fetch err " + e)`));

// 打开单元页，测 #speakAll 和例句按钮
await ev(`location.hash = "#/unit/A1-4"`); await sleep(900);
console.log("unit has:", await ev(`JSON.stringify({speakAll: !!document.querySelector('#speakAll'), dataSpeak: document.querySelectorAll('[data-speak]').length})`));
await ev(`window.__playLog.length = 0; document.querySelector('#speakAll').click()`);
await sleep(2500);
console.log("speakAll log:", await ev(`JSON.stringify(window.__playLog.map(x => x.src.replace(/^.*\\/audio\\//, 'audio/')))`));
await ev(`window.__playLog.length = 0; const b=document.querySelector('[data-speak]'); b && b.click()`);
await sleep(1200);
console.log("data-speak log:", await ev(`JSON.stringify(window.__playLog.map(x => x.src.replace(/^.*\\/audio\\//, 'audio/')))`));
ws.close();
