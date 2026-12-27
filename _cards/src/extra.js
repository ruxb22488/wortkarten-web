/* =========================================================
   extra.js — 屏幕形态适配 / 圆表模式 / 同网络同步
   （拼进 views.js 的 IIFE 内部，可直接用 W / WK / go 等）
   ========================================================= */

/* ---------- 一、屏幕形态 ---------- */
// Galaxy Z Flip 5 外屏 720×748（≈1:1.04）；Watch6 圆形 432/480；手机竖屏约 0.45
const SURFACE_LABEL = { auto: "自动", phone: "手机", cover: "外屏", watch: "手表", desktop: "桌面" };

function detectSurface(w0, h0) {
  const w = w0 || window.innerWidth || 360, h = h0 || window.innerHeight || 640;
  const ratio = h / w;
  // 圆表：Watch6 432/480 物理像素 → CSS 约 200~240 见方，几乎正圆
  if (w <= 300 && Math.abs(w - h) <= 6) return "watch";
  // 外屏：Z Flip 5 720×748 @2.6 → CSS 约 277×288，接近正方形且窄
  if (w <= 520 && ratio >= 0.80 && ratio <= 1.28) return "cover";
  if (w <= 780) return "phone";
  return "desktop";
}
function currentSurface() {
  const pref = (WK.state.set && WK.state.set.surface) || "auto";
  return pref === "auto" ? detectSurface() : pref;
}
function applySurface() {
  const s = currentSurface();
  const html = document.documentElement;
  if (html.getAttribute("data-surface") !== s) html.setAttribute("data-surface", s);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", s === "watch" ? "#0f1512" : "#f1e6d0");
  return s;
}
let _surfaceTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(_surfaceTimer);
  _surfaceTimer = setTimeout(() => {
    const before = document.documentElement.getAttribute("data-surface");
    if (applySurface() !== before) render();
  }, 180);
});
window.addEventListener("orientationchange", () => setTimeout(() => { applySurface(); render(); }, 260));

/* ---------- 二、圆表模式（Watch6） ---------- */
let WSESSION = null;
function watchStart() {
  const lvl = WK.state.set.watchLvl || "A1";
  let q = WK.buildQueue("all:" + lvl, 20);
  if (!q.length) q = WK.dueWords(20);
  WSESSION = { q: q, i: 0, revealed: false, done: false, lvl: lvl, k: 0, u: 0 };
  renderWatch();
}
function watchRate(g) {
  const s = WSESSION;
  if (!s || s.done) return;
  const i = s.q[s.i];
  if (i != null) { WK.gradeWord(WID[i], g); if (g === "known") s.k++; else if (g === "unknown") s.u++; }
  s.i++; s.revealed = false;
  if (s.i >= s.q.length) { s.done = true; }
  renderWatch();
}
/** 退出手表模式：把屏幕形态改回手机，并回到正常界面（设置里还能改回去） */
function watchExit() {
  try {
    WK.state.set.surface = "phone";
    WK.save();
  } catch (e) { }
  WSESSION = null;
  const h = parseHash();
  if (h && h.name === "watch") { location.hash = "#/home"; }
  applySurface();
  render();
  if (typeof toast === "function") toast("已退出手表模式，可在设置里改回来");
}
function renderWatch() {
  const el = document.getElementById("watchView");
  if (!el) return;
  if (!WSESSION) { watchStart(); return; }
  const s = WSESSION;
  if (s.done || !s.q.length) {
    el.innerHTML =
      '<div class="wt-round">' +
        '<div class="wt-word">✓</div>' +
        '<div class="wt-zh">这一组走完了</div>' +
        '<div class="wt-hint">认识 ' + s.k + ' · 忘了 ' + s.u + '</div>' +
        '<div class="wt-acts"><button class="k" id="wtAgain">再来</button></div>' +
        '<button class="wt-exit" id="wtExit">✕ 退出</button>' +
      "</div>";
    const b = document.getElementById("wtAgain");
    if (b) b.addEventListener("click", () => { WSESSION = null; watchStart(); });
    const ex0 = document.getElementById("wtExit");
    if (ex0) ex0.addEventListener("click", e => { e.stopPropagation(); watchExit(); });
    return;
  }
  const i = s.q[s.i], w = W[i];
  const a = art(w[0]);
  const p = WK.points(WID[i]);
  el.innerHTML =
    '<div class="wt-top"><span>' + esc(s.lvl) + " · " + (s.i + 1) + "/" + s.q.length + "</span><span>" +
      new Date().toTimeString().slice(0, 5) + "</span></div>" +
    '<div class="wt-round" id="wtTap">' +
      '<div class="wt-word ' + a + '">' + termHTML(w[0]) + "</div>" +
      (s.revealed
        ? '<div class="wt-zh">' + esc(w[2]) + "</div>" +
          '<div class="wt-acts">' +
            '<button class="u" data-wr="unknown">忘了</button>' +
            '<button class="f" data-wr="fuzzy">模糊</button>' +
            '<button class="k" data-wr="known">知道</button>' +
          "</div>"
        : '<div class="wt-dots">' + [0, 1, 2].map(k => "<i" + (k < p ? ' class="on"' : "") + "></i>").join("") + "</div>" +
          '<div class="wt-hint">点一下看词义</div>') +
      '<button class="wt-exit" id="wtExit">✕ 退出</button>' +
    "</div>";
  const tap = document.getElementById("wtTap");
  if (tap) tap.addEventListener("click", e => {
    if (e.target.closest("[data-wr]")) return;
    s.revealed = !s.revealed; renderWatch();
  });
  $$("[data-wr]", el).forEach(b => b.addEventListener("click", e => {
    e.stopPropagation(); watchRate(b.getAttribute("data-wr"));
  }));
  const ex = document.getElementById("wtExit");
  if (ex) ex.addEventListener("click", e => { e.stopPropagation(); watchExit(); });
}

/* ---------- 三、同步：打包 / 传输 ---------- */
function b64bytes(u8) {
  let bin = "", CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) bin += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(bin).replace(/=+$/, "");
}
function unb64bytes(b64) {
  const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
function b64str(str) { return b64bytes(new TextEncoder().encode(str)); }
function strb64(code) { return new TextDecoder().decode(unb64bytes(code)); }

async function packState() {
  const json = JSON.stringify(WK.exportState());
  if (typeof CompressionStream === "function" && typeof Response === "function") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const ab = await new Response(new Blob([json]).stream().pipeThrough(cs)).arrayBuffer();
      return "W1." + b64bytes(new Uint8Array(ab));
    } catch (e) { }
  }
  return "W0." + b64str(json);
}
async function unpackState(code) {
  code = String(code || "").trim().replace(/\s+/g, "");
  if (code.startsWith("W1.")) {
    const u8 = unb64bytes(code.slice(3));
    if (typeof DecompressionStream !== "function") throw new Error("这个浏览器不支持解压，请用另一台设备当发送方");
    const ds = new DecompressionStream("deflate-raw");
    const ab = await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(ab));
  }
  if (code.startsWith("W0.")) return JSON.parse(strb64(code.slice(3)));
  // 兼容：直接贴整段 JSON
  if (code.startsWith("{")) return JSON.parse(code);
  throw new Error("同步码格式不对");
}

async function importCode(code) {
  const p = await unpackState(code);
  const r = WK.mergeState(p);
  toast("已合并：" + r.total + " 条记录（新增 " + r.added + "，更新 " + r.merged + "）");
  return r;
}

function lanHost() {
  const h = (WK.state.set.lanHost || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return h || (location.hostname && location.hostname !== "localhost" ? location.hostname + ":8787" : "");
}
async function lanPull() {
  const host = lanHost();
  if (!host) throw new Error("先在下面填对方的地址，例如 192.168.1.23:8787");
  const r = await fetch("http://" + host + "/state", { cache: "no-store", mode: "cors" });
  if (!r.ok) throw new Error("对方返回 " + r.status);
  const data = await r.json();
  const m = WK.mergeState(data);
  toast("已从 " + host + " 拉取：新增 " + m.added + "，更新 " + m.merged);
  return m;
}
async function lanPush() {
  const host = lanHost();
  if (!host) throw new Error("先在下面填对方的地址");
  const r = await fetch("http://" + host + "/state", {
    method: "POST", mode: "cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(WK.exportState())
  });
  if (!r.ok) throw new Error("对方返回 " + r.status);
  toast("已推送到 " + host);
}

/* ---------- 四、同步页 ---------- */
function renderSync(root) {
  const st = WK.state.set;
  const recN = Object.keys(WK.state.rec).filter(k => (WK.state.rec[k].n || 0) > 0).length;
  const hasNative = typeof window !== "undefined" && window.AndroidSync;
  root.innerHTML =
    '<div class="view">' +
      '<div class="eyebrow">SYNC · 同步</div>' +
      '<h1 class="h1" style="margin:4px 0 6px">把进度搬到另一台设备</h1>' +
      '<p class="small muted" style="margin:0 0 14px;line-height:1.7">本机学习记录 ' + recN + " 条。两种方式都能用：同一 WiFi 下直连最省事；不同网络就用同步码复制粘贴。</p>" +
      (hasNative
        ? '<div class="card" style="padding:16px;margin-bottom:12px">' +
            '<div class="eyebrow">APK · 本机作为接收端</div>' +
            '<div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">' +
              '<button class="btn btn-primary btn-sm" id="srvStart">开启接收</button>' +
              '<button class="btn btn-sm" id="srvStop">关闭</button>' +
              '<span class="badge gray" id="srvAddr">未开启</span>' +
            "</div>" +
            '<div class="small muted" style="margin-top:10px;line-height:1.7">开启后本机在 8787 端口等对方推送；把上面显示的地址填到另一台设备的「对方地址」，点「推送给对方」即可。</div>' +
          "</div>"
        : "") +
      '<div class="grid" style="grid-template-columns:1fr 1fr;gap:12px">' +
        '<div class="card" style="padding:16px">' +
          '<div class="eyebrow">LAN · 同一网络</div>' +
          '<div style="margin-top:8px"><label class="small muted">对方地址</label>' +
          '<input class="inp" id="lanHost" placeholder="192.168.1.23:8787" value="' + esc(st.lanHost || "") + '" style="margin-top:4px"></div>' +
          '<div class="row" style="margin-top:10px;gap:8px">' +
            '<button class="btn btn-primary btn-sm" id="lanPull">从对方拉取</button>' +
            '<button class="btn btn-sm" id="lanPush">推送给对方</button>' +
          "</div>" +
          '<div class="small muted" style="margin-top:10px;line-height:1.6">在另一台设备上打开本应用 → 设置 → 开启「接收同步」，它就会显示这个地址。</div>' +
        "</div>" +
        '<div class="card" style="padding:16px">' +
          '<div class="eyebrow">CODE · 同步码</div>' +
          '<div class="row" style="margin-top:8px;gap:8px">' +
            '<button class="btn btn-primary btn-sm" id="genCode">生成同步码</button>' +
            '<button class="btn btn-sm" id="copyCode">复制</button>' +
          "</div>" +
          '<div class="sync-code" id="codeOut" style="margin-top:10px">点「生成同步码」，然后整段复制到另一台设备的输入框。</div>' +
          '<label class="small muted" style="display:block;margin-top:12px">粘贴对方的同步码</label>' +
          '<textarea class="inp" id="codeIn" rows="3" placeholder="W1.…" style="margin-top:4px;font-family:var(--mono);font-size:11px"></textarea>' +
          '<button class="btn btn-primary btn-sm" id="importCode" style="margin-top:8px">导入并合并</button>' +
        "</div>" +
      "</div>" +
      '<div class="card" style="padding:16px;margin-top:12px">' +
        '<div class="eyebrow">MERGE · 合并规则</div>' +
        '<div class="small muted" style="line-height:1.75;margin-top:6px">' +
          "同一个词取更熟练的那份（光点多者优先，相同时取最近复习过的那次）；连续天数与今日经验取较大值。合并只往前，不会把已有的进度冲掉。" +
        "</div>" +
      "</div>" +
      '<div class="card" style="padding:16px;margin-top:12px">' +
        '<div class="eyebrow">APK · 局域网服务</div>' +
        '<div class="small muted" style="line-height:1.75;margin-top:6px">' +
          "装在手机上的 APK 会在 8787 端口开一个只读/只收的小服务，供同网段的另一台设备拉取或推送。浏览器直接开 HTML 时没有这个服务，但同步码照样可用。" +
        "</div>" +
      "</div>" +
    "</div>";

  const out = $("#codeOut", root);
  const gen = $("#genCode", root);
  if (gen) gen.addEventListener("click", async () => {
    gen.disabled = true; gen.textContent = "打包中…";
    try {
      const c = await packState();
      out.textContent = c;
      out.dataset.code = c;
      toast("同步码已生成（" + Math.round(c.length / 1024) + " KB）");
    } catch (e) { out.textContent = "生成失败：" + e.message; }
    gen.disabled = false; gen.textContent = "生成同步码";
  });
  const cp = $("#copyCode", root);
  if (cp) cp.addEventListener("click", async () => {
    const c = out.dataset.code || out.textContent;
    try { await navigator.clipboard.writeText(c); toast("已复制"); }
    catch (e) { const r = document.createRange(); r.selectNodeContents(out); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast("请手动复制选中内容"); }
  });
  const imp = $("#importCode", root);
  if (imp) imp.addEventListener("click", async () => {
    const v = $("#codeIn", root).value;
    if (!v.trim()) { toast("先粘贴同步码"); return; }
    try { await importCode(v); render(); } catch (e) { toast("导入失败：" + e.message); }
  });
  const lp = $("#lanPull", root);
  if (lp) lp.addEventListener("click", async () => {
    try { await lanPull(); render(); } catch (e) { toast("拉取失败：" + e.message); }
  });
  const lpush = $("#lanPush", root);
  if (lpush) lpush.addEventListener("click", async () => {
    try { await lanPush(); } catch (e) { toast("推送失败：" + e.message); }
  });
  const host = $("#lanHost", root);
  if (host) host.addEventListener("change", () => { st.lanHost = host.value.trim(); WK.save(); });

  // APK：本机开服务当接收端
  if (hasNative) {
    const addr = $("#srvAddr", root);
    if (window.AndroidSync.running && window.AndroidSync.running()) {
      try { addr.textContent = window.AndroidSync.address() || "已开启"; } catch (e) { }
    }
    const s1 = $("#srvStart", root);
    if (s1) s1.addEventListener("click", () => {
      try {
        const a = window.AndroidSync.start(JSON.stringify(WK.exportState()));
        addr.textContent = a || "启动失败（端口被占用？）";
        toast(a ? "接收已开启：" + a : "启动失败");
      } catch (e) { toast("启动失败：" + e.message); }
    });
    const s2 = $("#srvStop", root);
    if (s2) s2.addEventListener("click", () => {
      try { window.AndroidSync.stop(); } catch (e) { }
      addr.textContent = "未开启";
      toast("接收已关闭");
    });
    // 每 2 秒收一次；离开页面自动停
    if (SYNC_TIMER) clearInterval(SYNC_TIMER);
    SYNC_TIMER = setInterval(() => {
      if (!$("#srvAddr")) { clearInterval(SYNC_TIMER); SYNC_TIMER = null; return; }
      let raw = "";
      try { raw = window.AndroidSync.takePending() || ""; } catch (e) { return; }
      if (!raw) return;
      try {
        const obj = JSON.parse(raw);
        WK.mergeState(obj);
        WK.save();
        toast("已接收对方的进度");
        render();
      } catch (e) { toast("收到的数据无法解析"); }
    }, 2000);
  }
}
let SYNC_TIMER = null;
