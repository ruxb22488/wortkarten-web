/* 走一轮学习：第 2/3 轮出现例句 🔊 → 应播 e/<索引>.opus；第 2 轮自动朗读 → w/<索引>.opus */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8098/index.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const exceptions = [];
ws.addEventListener("message", e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.text);
});
await new Promise(r => ws.addEventListener("open", r));
const send = (m, p = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, x => x.error ? rej(new Error(x.error.message)) : res(x.result)); ws.send(JSON.stringify({ id, method: m, params: p })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + (r.exceptionDetails.exception?.description || "") }; return r.result.value; };

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: `
  window.__WK_AUDIO_BASE__ = "audio/";
  window.__playLog = [];
  const _OrigAudio = window.Audio;
  window.Audio = function (src) { const a = new _OrigAudio(src); window.__playLog.push(String(src).replace(/^.*\\/audio\\//, 'audio/')); return a; };
  window.Audio.prototype = _OrigAudio.prototype;
` });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: URL_ + "#/unit/A1-4" });
await sleep(1300);
await ev(`document.querySelector('#learn').click()`);
await sleep(700);

let seen = { round2: false, exBtn: null, autoLog: null, exLog: null, rounds: [] };
for (let step = 0; step < 60; step++) {
  const state = await ev(`JSON.stringify({
    top: (document.querySelector('#view .stage-top')||{}).innerText || '',
    choice: !!document.querySelector('#view [data-choice]'),
    rate: !!document.querySelector('#view [data-rate]'),
    speak: !!document.querySelector('#view [data-speak]'),
    finished: !!document.querySelector('#view .finish, #view #again')
  })`);
  const st = JSON.parse(state);
  if (st.finished) break;
  if (!seen.round2 && st.speak) {
    seen.round2 = true;
    seen.autoLog = await ev(`JSON.stringify(window.__playLog)`);
    seen.top = st.top;
    await ev(`window.__playLog.length = 0; document.querySelector('#view [data-speak]').click()`);
    await sleep(900);
    seen.exLog = await ev(`JSON.stringify(window.__playLog)`);
  }
  if (st.choice && !st.rate) { await ev(`document.querySelector('#view [data-choice]').click()`); await sleep(250); }
  const st2 = JSON.parse(await ev(`JSON.stringify({rate: !!document.querySelector('#view [data-rate]')})`));
  if (st2.rate) { await ev(`document.querySelector('#view [data-rate]').click()`); await sleep(300); }
  if (!st.choice && !st.rate) { await sleep(150); }
}
console.log(JSON.stringify(seen, null, 1));
console.log("exceptions:", exceptions.length, exceptions.slice(0, 2));
ws.close();
