/* 拍立得词卡在真实浏览器里的布局检查：cover 277×288 / 300×320 / phone 390×844 / desktop 1280×900
   node _cards/test/cover.check.mjs */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const SIZES = [
  { name: "cover", w: 277, h: 288 },
  { name: "cover2", w: 300, h: 320 },
  { name: "phone", w: 390, h: 844 },
  { name: "desktop", w: 1280, h: 900 }
];
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
if (!page) { console.log("no page target"); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map(); const events = [];
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m); });
await new Promise(r => ws.addEventListener("open", r));
function send(method, params = {}) { const id = ++seq; return new Promise((res, rej) => { pending.set(id, m => (m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function evaluate(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");

const out = [];
for (const s of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: 3, mobile: true });
  await send("Page.navigate", { url: URL_ + "&r=" + Math.random().toString(36).slice(2) + "#/tiles" });
  await sleep(1400);
  const m = await evaluate(`(() => { try {
    const scr = document.querySelector('.tiles-screen');
    if (!scr) return { ok: false };
    const feed = document.querySelector('.tiles-grid');
    const tiles = [...document.querySelectorAll('.tile')];
    const r = scr.getBoundingClientRect();
    const first = tiles[0] ? tiles[0].getBoundingClientRect() : null;
    const last = tiles[tiles.length - 1] ? tiles[tiles.length - 1].getBoundingClientRect() : null;
    const cs = getComputedStyle(feed);
    return { surface: document.documentElement.getAttribute('data-surface'), tiles: tiles.length,
      screen: [Math.round(r.width), Math.round(r.height)],
      docScroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
      feedScroll: [feed.scrollWidth, feed.scrollHeight, feed.clientWidth, feed.clientHeight],
      overflowY: cs.overflowY, snap: cs.scrollSnapType, flexDir: cs.flexDirection,
      cardBox: first ? [Math.round(first.width), Math.round(first.height)] : null,
      cardGap: first && tiles[1] ? Math.round(tiles[1].getBoundingClientRect().top - first.bottom) : null,
      lastBottom: last ? Math.round(last.bottom + feed.scrollTop) : null,
      deFont: tiles[0] && tiles[0].querySelector('.t-de') ? getComputedStyle(tiles[0].querySelector('.t-de')).fontSize : null,
      horizOverflow: tiles.filter(t => { const b = t.getBoundingClientRect(); return b.left < -0.5 || b.right > innerWidth + 0.5; }).length,
      text: scr.innerText.replace(/\\s+/g,' ').slice(0, 80) };
  } catch (e) { return { ok: false, err: String(e && e.stack || e) }; } })()`);
  // 自由滑动：往下滚 1.5 张卡的高度
  const scroll = await evaluate(`(() => { const feed = document.querySelector('.tiles-grid'); const t = document.querySelector('.tile');
    const h = t.getBoundingClientRect().height; feed.scrollTop = h * 1.5; feed.dispatchEvent(new Event('scroll'));
    return { scrollTop: Math.round(feed.scrollTop), pos: document.querySelector('#tilesPos').textContent }; })()`);
  await sleep(120);
  // 点一张翻面
  await evaluate(`document.querySelectorAll('.tile')[0].click()`);
  await sleep(450);
  const f = await evaluate(`(() => { const t = document.querySelector('.tile.on'); if (!t) return { flipped: false };
    const b = t.getBoundingClientRect(); const z = t.querySelector('.t-zh'), r = t.querySelector('.t-rate b');
    return { flipped: true, box: [Math.round(b.width), Math.round(b.height)], zh: z ? z.textContent : '', zhFont: z ? getComputedStyle(z).fontSize : '',
      rateFont: r ? getComputedStyle(r).fontSize : '', backface: z ? getComputedStyle(z.closest('.tile-face')).backfaceVisibility : '' }; })()`);
  // 点「会」评分，看是否计入并自动滚到下一张
  const rate = await evaluate(`(() => { const b = document.querySelector('[data-tr="known"]'); if (!b) return { rated: false };
    b.click(); const top = document.querySelector('.tiles-top').innerText.replace(/\\s+/g, ' ');
    const feed = document.querySelector('.tiles-grid');
    return { rated: true, top, scrollTop: Math.round(feed.scrollTop), knownCards: document.querySelectorAll('.tile.known').length,
      stat: document.querySelector('#tilesStat').textContent }; })()`);
  const exc = events.filter(e => e.method === "Runtime.exceptionThrown").length;
  out.push({ size: s, ...m, scroll, flip: f, rate, exceptions: exc });
  events.length = 0;
}
console.log(JSON.stringify(out, null, 1));
ws.close();
