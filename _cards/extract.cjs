// 从 deutsch-a1-b2.html 抽取纯数据块，输出 JSON
const fs = require("fs"), vm = require("vm");
const SRC = "C:/Users/Administrator/Documents/deepseek-harness/default-workspace/deutsch-a1-b2.html";
const OUT = "C:/Users/Administrator/Documents/deepseek-harness/default-workspace/_cards/data/";
fs.mkdirSync(OUT, { recursive: true });

const html = fs.readFileSync(SRC, "utf8");
const blocks = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
console.log("blocks", blocks.length);

const sandbox = { console, window: {}, JSON };
sandbox.window = sandbox;
vm.createContext(sandbox);

let ran = 0;
for (const b of blocks) {
  if (/\bdocument\b|addEventListener|localStorage|speechSynthesis/.test(b)) continue;
  try { vm.runInContext(b, sandbox, { filename: "block" + ran }); ran++; }
  catch (e) { console.log("skip block:", e.message.slice(0, 60)); }
}
console.log("ran", ran);

// 数据在 const 声明里，不在 sandbox 上；用一个尾部脚本把它们导出来
const grab = `
  globalThis.__OUT__ = {
    UNITS: typeof UNITS !== "undefined" ? UNITS : null,
    LEX: typeof LEX !== "undefined" ? LEX : null,
    GRAM: typeof GRAM !== "undefined" ? GRAM : null,
    GRAM_EXTRA: typeof GRAM_EXTRA !== "undefined" ? GRAM_EXTRA : null,
    SENTENCES: typeof SENTENCES !== "undefined" ? SENTENCES : null,
    HANDBOOK: typeof HANDBOOK !== "undefined" ? HANDBOOK : null,
    THEMES: typeof THEMES !== "undefined" ? THEMES : null,
    TDF: typeof TDF !== "undefined" ? TDF : null,
    READINGS: typeof READINGS !== "undefined" ? READINGS : null
  };
`;
vm.runInContext(grab, sandbox);
const o = sandbox.__OUT__;
for (const k of Object.keys(o)) {
  const v = o[k];
  console.log(k, Array.isArray(v) ? v.length : (v && typeof v === "object" ? Object.keys(v).join(",") : v));
  fs.writeFileSync(OUT + k + ".json", JSON.stringify(v), "utf8");
}
