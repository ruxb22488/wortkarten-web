/* 验证内置语音接线：__WK_AUDIO_BASE__ 注入后，speak() 应优先播放打包的 opus，而不是调系统 TTS */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8098/index.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const exceptions = [];
ws.addEventListener("message", e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.text + " " + (m.params.exceptionDetails.exception?.description || ""));
});
await new Promise(r => ws.addEventListener("open", r));
const send = (m, p = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, x => x.error ? rej(new Error(x.error.message)) : res(x.result)); ws.send(JSON.stringify({ id, method: m, params: p })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + (r.exceptionDetails.exception?.description || "") }; return r.result.value; };
const log = async () => ev(`JSON.stringify(window.__playLog.map(x => x.src.replace(/^.*\\/audio\\//, 'audio/')))`);

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: `
  window.__WK_AUDIO_BASE__ = "audio/";
  window.__playLog = [];
  const _OrigAudio = window.Audio;
  window.Audio = function (src) {
    const a = new _OrigAudio(src);
    window.__playLog.push({ src: String(src), at: Date.now() });
    return a;
  };
  window.Audio.prototype = _OrigAudio.prototype;
` });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

await send("Page.navigate", { url: URL_ + "#/unit/A1-4" });
await sleep(1500);
console.log("unit has:", await ev(`JSON.stringify({speakAll: !!document.querySelector('#speakAll'), cards: document.querySelectorAll('.wcard').length, phrases: document.querySelectorAll('[data-speak]').length})`));

// 1) 词库页“朗读全部” → 应逐条播放 w/*.opus（12 条）
await ev(`window.__playLog.length = 0; document.querySelector('#speakAll').click()`);
await sleep(8000);
console.log("speakAll log:", await log());

// 2) 词条卡 → 弹窗里的 🔊 → w/<索引>.opus
await ev(`window.__playLog.length = 0; document.querySelector('.wcard').click()`); await sleep(500);
console.log("modal speak:", await ev(`JSON.stringify({has: !!document.querySelector('#wmSpeak'), text: (document.querySelector('#wmSpeak')||{}).textContent})`));
await ev(`document.querySelector('#wmSpeak') && document.querySelector('#wmSpeak').click()`); await sleep(1200);
console.log("word log:", await log());
await ev(`document.querySelector('#wordModal') && document.querySelector('#wordModal').remove()`);

// 3) 常用句按钮 → p/<n>.opus
await ev(`window.__playLog.length = 0; const b=document.querySelector('[data-speak]'); window.__phr = b ? b.getAttribute('data-speak') : ''; b && b.click()`);
await sleep(1200);
console.log("phrase:", await ev(`window.__phr`), "→", await log());

// 4) 学习会话：进入后自动读第一个词；选答案后出现例句 🔊 → e/<n>.opus
await ev(`window.__playLog.length = 0; document.querySelector('#learn').click()`); await sleep(900);
console.log("study enter log:", await log());
await ev(`(() => { const b=document.querySelector('[data-choice]'); if (b) b.click(); })()`); await sleep(600);
const exBtn = await ev(`JSON.stringify({btn: document.querySelectorAll('#view [data-speak]').length, text: (document.querySelector('#view [data-speak]') ? document.querySelector('#view [data-speak]').getAttribute('data-speak') : '')})`);
console.log("study answer has speak:", exBtn);
await ev(`window.__playLog.length = 0; const b=document.querySelector('#view [data-speak]'); b && b.click()`); await sleep(1500);
console.log("example log:", await log());

// 5) 设置页
await ev(`location.hash = '#/settings'`); await sleep(700);
console.log("ttsState:", await ev(`document.querySelector('#ttsState') ? document.querySelector('#ttsState').textContent : 'missing'`));
console.log("exceptions:", exceptions.length, exceptions.slice(0, 3));
ws.close();
