import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const OUT = process.argv[3] || "_cards/preview";
fs.mkdirSync(OUT, { recursive: true });

const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener("message", e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener("open", r));
const send = (m, p = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, x => x.error ? rej(new Error(x.error.message)) : res(x.result)); ws.send(JSON.stringify({ id, method: m, params: p })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, returnByValue: true }); return r.result && r.result.value; };

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");

async function shot(name, w, h, hash, before) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: w < 800 });
  await send("Page.navigate", { url: URL_ + hash });
  await sleep(1300);
  if (before) { await ev(before); await sleep(800); }
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const file = path.join(OUT, name + ".png");
  fs.writeFileSync(file, Buffer.from(r.data, "base64"));
  console.log("saved", file, Math.round(fs.statSync(file).size / 1024) + "KB");
}

await shot("phone-home", 390, 844, "#/home");
await shot("phone-unit", 390, 844, "#/unit/A1-4");
await shot("cover-home", 277, 288, "#/home");
await shot("cover-study", 277, 288, "#/unit/A1-4", "document.querySelector('#learn').click()");
await shot("cover-rate", 277, 288, "#/unit/A1-4", "document.querySelector('#learn').click(); setTimeout(()=>{const b=document.querySelector('[data-choice]'); if(b) b.click();},400)");
await shot("watch", 220, 220, "#/home");
await shot("desktop-home", 1280, 900, "#/home");
ws.close();
