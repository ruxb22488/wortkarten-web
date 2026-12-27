/* 对比度巡检：把页面里关键文字/背景配对的 WCAG 对比度算出来 */
const BASE = "http://127.0.0.1:9333";
const URL_ = (process.argv[2] || "http://127.0.0.1:8099/deutsch-wortkarten.html") + "?v=" + Date.now();
const targets = await (await fetch(BASE + "/json/list")).json();
const page = targets.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise(r => ws.addEventListener("open", r));
const send = (method, params = {}) => { const id = ++seq; return new Promise((res, rej) => { pending.set(id, m => m.error ? rej(new Error(m.error.message)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text + " " + (r.exceptionDetails.exception?.description || "") }; return r.result.value; };

await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable"); await send("Runtime.enable");

const SCRIPT = `(() => {
  const parse = s => {
    if (!s) return null;
    const m = s.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(",").map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = c => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); };
  const bgOf = el => {
    let e = el;
    while (e && e !== document.documentElement) {
      const s = getComputedStyle(e);
      const c = parse(s.backgroundColor);
      if (c && c.a > 0.5) return c;
      const gi = s.backgroundImage;
      if (gi && gi !== "none") { const g = parse(gi); if (g && g.a > 0.5) return g; }
      e = e.parentElement;
    }
    return parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
  };
  const probe = (label, sel) => {
    const el = document.querySelector(sel);
    if (!el) return { label, sel, missing: true };
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    const bg = bgOf(el);
    const size = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    return { label, sel, size, fg: s.color, bg: 'rgb(' + bg.r + ',' + bg.g + ',' + bg.b + ')',
             ratio: +ratio(fg, bg).toFixed(2), need: large ? 3 : 4.5 };
  };
  return [
    probe("正文", "body"),
    probe("标题 h1", ".h1"),
    probe("次要文字", ".muted"),
    probe("主按钮(绿)", ".btn-primary"),
    probe("强调按钮(酒红)", ".btn-brick"),
    probe("词语卡词条", ".wcard .w"),
    probe("标签 tab.on", ".tab.on"),
    probe("底部标签选中", ".tabbar a.on")
  ];
})()`;

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: URL_ + "#/home" });
await sleep(1400);
console.log("== home ==");
console.log(JSON.stringify(await ev(SCRIPT), null, 1));

await ev(`location.hash = "#/unit/A1-4"`); await sleep(600);
console.log("== unit ==");
console.log(JSON.stringify(await ev(SCRIPT), null, 1));

// 手表
await send("Emulation.setDeviceMetricsOverride", { width: 220, height: 220, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: URL_ }); await sleep(1400);
console.log("== watch ==");
console.log(JSON.stringify(await ev(`(() => {
  const parse = s => { const m = s && s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(",").map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
  const ratio = (a,b) => { const l1=lum(a), l2=lum(b), hi=Math.max(l1,l2), lo=Math.min(l1,l2); return +((hi+0.05)/(lo+0.05)).toFixed(2); };
  const out = [];
  const bg = parse(getComputedStyle(document.body).backgroundColor);
  for (const sel of ['.wt-word', '.wt-top', '.wt-dots']) {
    const el = document.querySelector(sel);
    if (!el) { out.push({ sel, missing: true }); continue; }
    out.push({ sel, fg: getComputedStyle(el).color, ratio: ratio(parse(getComputedStyle(el).color), bg) });
  }
  return out;
})()`), null, 1));

ws.close();
