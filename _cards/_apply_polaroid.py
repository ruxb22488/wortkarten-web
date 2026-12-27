# -*- coding: utf-8 -*-
"""把 #/tiles 从「分页磁贴网格」换成「全屏 · 上下自由滑动的拍立得词卡」。
- style.css: 替换「外屏全屏磁贴词卡」整段
- views.js: 替换 renderTiles 整段（保留 tiles-grid / data-ti / data-tr / data-tpage 测试钩子）
"""
import io

W = r"C:\Users\Administrator\Documents\deepseek-harness\default-workspace\_cards\src"

NEW_CSS = r'''/* ===== 沉浸式拍立得词卡（全屏 · 上下自由滑动） ===== */
.tiles-screen{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;box-sizing:border-box;background:radial-gradient(120% 90% at 50% 0%,#2c2620 0%,#1b1714 55%,#100e0c 100%);color:#f2e8d5}
.tiles-top{display:flex;align-items:center;gap:8px;padding:9px 14px 5px;font-size:11.5px;color:#c6b392;flex:none;letter-spacing:.2px}
.tiles-top b{font-size:13.5px;color:#f6ecd8;letter-spacing:.3px}
.tiles-top .sp{flex:1}
.tiles-btns{display:flex;gap:12px;font-size:15px}
.tiles-btns span{cursor:pointer;padding:2px 3px;line-height:1;opacity:.9}
.tiles-prog{flex:none;height:2px;border-radius:2px;background:rgba(255,255,255,.13);overflow:hidden;margin:0 14px}
.tiles-prog i{display:block;height:100%;border-radius:2px;background:linear-gradient(90deg,#e2b451,#86b896);transition:width .25s ease}
.tiles-grid{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:flex;flex-direction:column;align-items:center;gap:26px;padding:22px 12px 48px;box-sizing:border-box;scrollbar-width:none}
.tiles-grid::-webkit-scrollbar{width:0;height:0}
.tile{position:relative;flex:none;width:min(86vw,430px);height:min(76vh,580px);box-sizing:border-box;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;perspective:1100px;transform:rotate(var(--tilt,0deg));animation:tileIn .32s both;animation-delay:calc(var(--i,0)*22ms)}
@keyframes tileIn{from{opacity:0;transform:translateY(16px) rotate(var(--tilt,0deg)) scale(.97)}to{opacity:1;transform:rotate(var(--tilt,0deg))}}
.tile:active{transform:rotate(var(--tilt,0deg)) scale(.985)}
.tile-in{position:absolute;inset:0;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;transition:transform .45s cubic-bezier(.4,.05,.2,1)}
.tile.on .tile-in{transform:rotateY(180deg)}
.tile-face{position:absolute;inset:0;display:flex;flex-direction:column;padding:11px 11px 0;box-sizing:border-box;border-radius:3px;background:#fbf8f0;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 14px 30px rgba(0,0,0,.5),0 3px 6px rgba(0,0,0,.35);overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.tile-back{transform:rotateY(180deg)}
.tile .po-photo{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px 12px;box-sizing:border-box;border-radius:2px;overflow:hidden;text-align:center}
.tile-front .po-photo{background:linear-gradient(155deg,var(--c1,#d9ccb4),var(--c2,#b8a88c))}
.tile-back .po-photo{background:linear-gradient(155deg,#f6f1e4,#e9dfc9)}
.tile .po-caption{flex:none;display:flex;align-items:center;justify-content:center;min-height:52px;padding:8px 4px 10px;box-sizing:border-box;text-align:center}
.tile .po-hint{font-size:11px;letter-spacing:.6px;color:#a8987a}
.tile .t-lv{position:absolute;top:8px;left:10px;font-size:10px;font-weight:700;letter-spacing:.4px;color:#5c4a2a;background:rgba(255,255,255,.55);border-radius:4px;padding:1px 5px;font-style:normal}
.tile .t-emo{font-size:clamp(40px,13vw,78px);line-height:1}
.tile .t-de{font-family:var(--serif);font-weight:700;font-size:clamp(26px,8vw,44px);line-height:1.12;color:#241c12;word-break:break-word;text-shadow:0 1px 0 rgba(255,255,255,.5)}
.tile .t-de .art{font-size:.7em;opacity:.8;margin-right:.14em}
.tile .t-dots{display:flex;gap:5px}
.tile .t-dots i{width:6px;height:6px;border-radius:50%;background:rgba(60,45,25,.28)}
.tile .t-dots i.on{background:#8a6a2c}
.tile .t-zh{font-size:clamp(24px,7.4vw,40px);font-weight:700;line-height:1.25;color:#5d2130}
.tile .t-ex{font-size:13.5px;line-height:1.5;color:#5a5142;max-width:92%}
.tile .t-rate{display:flex;gap:8px;width:100%}
.tile .t-rate b{flex:1;text-align:center;font-size:13px;padding:9px 0;border-radius:8px;background:#1e332a;color:#f4ecd8;font-weight:600}
.tile .t-rate b[data-tr="unknown"]{background:#7a2a35}
.tile.known .tile-face{background:#eef7ee}
.tile.unknown .tile-face{background:#fbf1ec}
.tile.known::after{content:"✓";position:absolute;top:8px;right:12px;font-size:16px;color:#2f6b4f;font-weight:700;z-index:2}
.tile.unknown::after{content:"✗";position:absolute;top:8px;right:12px;font-size:16px;color:#8a2a35;font-weight:700;z-index:2}
.tiles-foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 14px calc(8px + env(safe-area-inset-bottom));font-size:11px;color:#c6b392}
.tiles-foot button{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#f2e8d5;border-radius:9px;min-width:40px;height:30px;font-size:16px;line-height:1;cursor:pointer}
.tiles-foot button:disabled{opacity:.28}
[data-surface="cover"] .tiles-top{padding:6px 8px 3px;font-size:9.5px}
[data-surface="cover"] .tiles-top b{font-size:11.5px}
[data-surface="cover"] .tiles-prog{margin:0 8px}
[data-surface="cover"] .tiles-grid{gap:16px;padding:12px 6px 26px}
[data-surface="cover"] .tile{width:min(84vw,430px);height:min(74vh,580px)}
[data-surface="cover"] .tile .t-de{font-size:clamp(20px,8vw,30px)}
[data-surface="cover"] .tile .t-zh{font-size:clamp(18px,7vw,28px)}
[data-surface="cover"] .tile .t-emo{font-size:clamp(30px,12vw,46px)}
[data-surface="cover"] .tile .t-ex{font-size:11px}
[data-surface="cover"] .tile .t-rate b{font-size:11px;padding:6px 0}
[data-surface="cover"] .tiles-foot{font-size:9.5px;padding:2px 8px calc(5px + env(safe-area-inset-bottom))}
[data-surface="cover"] .tiles-foot button{height:24px;min-width:30px}'''

NEW_JS = r'''  /* =========================================================
     沉浸式拍立得词卡（全屏 · 上下自由滑动）
     ========================================================= */
  let TILES = null;   // { ids:[...], rated:{}, scroll:0 }
  function tilesInit() {
    let ids = WK.todayPlan().list.slice();
    if (!ids.length) ids = WK.dailyList().slice();
    TILES = { ids, rated: {}, scroll: 0 };
  }
  function renderTiles(root) {
    if (!TILES) tilesInit();
    const ids = TILES.ids, total = ids.length;
    const plan = WK.todayPlan();
    const known = Object.keys(TILES.rated).filter(k => TILES.rated[k] === "known").length;
    const ratedAll = Object.keys(TILES.rated).length;
    const pct = total ? Math.round(ratedAll / total * 100) : 0;
    const card = (i, k) => {
      const w = W[i], p = WK.points(WID[i]);
      const kind = TILES.rated[i];
      const lv = String(w[5] || "").startsWith("X-") ? String(w[5]).slice(2) : String(w[5] || "").split("-")[0];
      const hue = (i * 47) % 360, hue2 = (hue + 26) % 360;
      const tilt = (((i * 37) % 5) - 2) * 0.7;
      return '<div class="tile' + (kind ? " " + kind : "") + '" data-ti="' + i + '" style="--i:' + k + ';--tilt:' + tilt.toFixed(1) + 'deg;--c1:hsl(' + hue + ',40%,82%);--c2:hsl(' + hue2 + ',30%,60%)">' +
        '<div class="tile-in">' +
          '<div class="tile-face tile-front">' +
            '<div class="po-photo">' +
              (lv ? '<i class="t-lv">' + esc(lv) + '</i>' : '') +
              '<span class="t-emo">' + esc(w[7] || "") + '</span>' +
              '<span class="t-de">' + termHTML(w[0]) + '</span>' +
              '<span class="t-dots">' + [0, 1, 2].map(x => "<i" + (x < p ? ' class="on"' : "") + "></i>").join("") + '</span>' +
            '</div>' +
            '<div class="po-caption"><span class="po-hint">轻点翻面</span></div>' +
          '</div>' +
          '<div class="tile-face tile-back">' +
            '<div class="po-photo">' +
              '<span class="t-zh">' + esc(w[2]) + '</span>' +
              (w[4] ? '<span class="t-ex">' + esc(w[4]) + '</span>' : "") +
            '</div>' +
            '<div class="po-caption"><span class="t-rate"><b data-tr="unknown" data-tri="' + i + '">✗ 忘了</b><b data-tr="known" data-tri="' + i + '">✓ 会</b></span></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    };
    root.innerHTML =
      '<div class="tiles-screen">' +
        '<div class="tiles-top"><b>磁贴词卡</b><span class="sp"></span>' +
          '<span id="tilesStat">已会 ' + known + ' · 今日 ' + plan.done + '/' + plan.target + '</span>' +
          '<span class="tiles-btns"><span data-tshuf="1" title="打乱顺序">🔀</span><span data-texit="1" title="退出">✕</span></span></div>' +
        '<div class="tiles-prog"><i id="tilesBar" style="width:' + pct + '%"></i></div>' +
        '<div class="tiles-grid" id="tilesFeed">' + ids.map(card).join("") + '</div>' +
        '<div class="tiles-foot">' +
          '<button data-tpage="-1" disabled>‹</button>' +
          '<span id="tilesPos"></span>' +
          '<button data-tpage="1">›</button>' +
        '</div>' +
      '</div>';

    const feed = $("#tilesFeed", root);
    const cards = $$(".tile", root);
    const step = () => (cards[0] ? cards[0].getBoundingClientRect().height + 26 : 320);
    function setPos() {
      const n = cards.length; if (!n) return;
      const idx = Math.max(0, Math.min(n - 1, Math.round(feed.scrollTop / step())));
      const pos = $("#tilesPos", root);
      if (pos) pos.textContent = (idx + 1) + " / " + n + " 张 · 共 " + total + " 词";
      const prev = $('[data-tpage="-1"]', root), next = $('[data-tpage="1"]', root);
      if (prev) prev.disabled = feed.scrollTop <= 2;
      if (next) next.disabled = feed.scrollTop >= feed.scrollHeight - feed.clientHeight - 2;
    }
    feed.scrollTop = TILES.scroll || 0;
    feed.addEventListener("scroll", () => { TILES.scroll = feed.scrollTop; setPos(); }, { passive: true });
    setPos();

    $$(".tile", root).forEach(t => t.addEventListener("click", () => t.classList.toggle("on")));
    $$("[data-tr]", root).forEach(b => b.addEventListener("click", e => {
      if (e && e.stopPropagation) e.stopPropagation();
      const i = +b.getAttribute("data-tri"), kind = b.getAttribute("data-tr");
      WK.gradeWord(WID[i], kind);
      TILES.rated[i] = kind;
      const el = $('.tile[data-ti="' + i + '"]', root);
      if (el) { el.classList.remove("known", "unknown", "on"); el.classList.add(kind); }
      const plan2 = WK.todayPlan();
      const k2 = Object.keys(TILES.rated).filter(k => TILES.rated[k] === "known").length;
      const st = $("#tilesStat", root);
      if (st) st.textContent = "已会 " + k2 + " · 今日 " + plan2.done + "/" + plan2.target;
      const bar = $("#tilesBar", root);
      if (bar) bar.style.width = (total ? Math.round(Object.keys(TILES.rated).length / total * 100) : 0) + "%";
      const next = ids.find(x => !TILES.rated[x]);
      if (next != null) {
        const nel = $('.tile[data-ti="' + next + '"]', root);
        if (nel && nel.scrollIntoView) nel.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }));
    $$("[data-tpage]", root).forEach(b => b.addEventListener("click", () => {
      feed.scrollBy({ top: (+b.getAttribute("data-tpage")) * step(), behavior: "smooth" });
    }));
    const sh = $("[data-tshuf]", root);
    if (sh) sh.addEventListener("click", () => {
      const a = TILES.ids.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
      TILES.ids = a; TILES.rated = {}; TILES.scroll = 0; renderTiles(root);
    });
    const ex = $("[data-texit]", root);
    if (ex) ex.addEventListener("click", () => go("#/home"));
  }
'''


def main():
    p = W + r"\style.css"
    s = io.open(p, encoding="utf-8").read()
    a = s.index("/* ===== \u5916\u5c4f\u5168\u5c4f\u78c1\u8d34\u8bcd\u5361")
    endm = '[data-surface="cover"] .tiles-foot button{height:22px;min-width:30px}'
    b = s.index(endm) + len(endm)
    s = s[:a] + NEW_CSS + s[b:]
    io.open(p, "w", encoding="utf-8").write(s)
    print("style.css ok", len(s))

    p = W + r"\views.js"
    s = io.open(p, encoding="utf-8").read()
    a = s.index("  /* =========================================================\n     \u5916\u5c4f\u5168\u5c4f\u78c1\u8d34\u8bcd\u5361")
    b = s.index("  /*__EXTRA__*/")
    s = s[:a] + NEW_JS + "\n" + s[b:]
    io.open(p, "w", encoding="utf-8").write(s)
    print("views.js ok", len(s))


if __name__ == "__main__":
    main()
