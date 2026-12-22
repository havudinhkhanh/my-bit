// 🧩 Kiểm cách tách app.js thành các tệp tải khi cần (app-pf.js, app-acct.js, app-mkt.js – như app-bot.js):
//   • mọi tên khai báo trong tệp tách KHÔNG được nhắc tới ở app.js / tệp khác (trừ hàm trang view* có hàm tạm trong app.js)
//     → nếu app.js gọi một hàm đã chuyển đi thì lúc tệp chưa tải sẽ lỗi "is not defined"
//   • mỗi hàm trang view* có hàm tạm trong app.js tải đúng tệp, và tệp có khai báo bản thật
//   • không trùng tên giữa các tệp (const / let trùng tên giữa 2 tệp script = lỗi khi tải tệp thứ hai)
//   • app.js có đăng ký phiên bản (JSV) cho tệp, và bước đăng web có thu gọn + gắn phiên bản tệp
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const SPLIT = ["app-pf.js", "app-acct.js", "app-mkt.js"];
const read = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
// tên khai báo ở cấp ngoài cùng (dòng bắt đầu ở cột 0): function / async function / class / const / let / var (kể cả nhiều tên "const A = …, B = …")
function topNames(code) {
  const out = new Set();
  for (const m of code.matchAll(/^(?:async\s+)?(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/gm)) out.add(m[1]);
  for (const m of code.matchAll(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) out.add(m[1]);
  for (const m of code.matchAll(/^(?:const|let|var)\s+[^\n]*?,\s*([A-Z_$][\w$]*)\s*=/gm)) out.add(m[1]);      // "const KLC = new Map(), KLQ = {…}"
  return out;
}
const strip = (code) => code.replace(/\/\*[\s\S]*?\*\//g, " ");
const words = (code) => new Set(strip(code).match(/[A-Za-z_$][\w$]*/g) || []);
const APP = read("app.js");
const others = fs.readdirSync(SITE).filter((f) => /\.(js|html)$/.test(f) && f !== "app.js" && !SPLIT.includes(f)).map(read).join("\n");

const seen = new Map();
for (const f of SPLIT) {
  const code = read(f), names = topNames(code);
  test(`${f}: tên khai báo không bị app.js / tệp khác dùng (trừ hàm trang có hàm tạm)`, () => {
    assert.ok(names.size > 0);
    const appW = words(APP), othW = words(others), bad = [];
    for (const n of names) {
      const stub = new RegExp(`^async function ${n}\\(\\.\\.\\.a\\) \\{ await lazyJs\\("${f.replace(".", "\\.")}"\\); return ${n}\\(\\.\\.\\.a\\); \\}`, "m").test(APP);
      if (stub) continue;
      if (appW.has(n)) bad.push(`${n} (app.js)`);
      if (othW.has(n)) bad.push(`${n} (tệp khác)`);
    }
    assert.deepEqual(bad, [], `Các tên này đang được dùng ngoài ${f} – để chúng ở app.js`);
  });
  test(`${f}: mỗi hàm tạm trong app.js có bản thật trong tệp`, () => {
    const stubs = [...APP.matchAll(new RegExp(`^async function (\\w+)\\(\\.\\.\\.a\\) \\{ await lazyJs\\("${f.replace(".", "\\.")}"\\)`, "gm"))].map((m) => m[1]);
    assert.ok(stubs.length > 0, "không thấy hàm tạm nào");
    for (const s of stubs) assert.ok(names.has(s), `${f} thiếu ${s}`);
  });
  test(`${f}: có trong JSV (app.js) và bước đăng web (optimize_site.py)`, () => {
    assert.match(APP, new RegExp(`"${f.replace(".", "\\.")}": "__JSV_\\w+__"`));
    const opt = fs.readFileSync(path.join(SITE, "../scripts/optimize_site.py"), "utf8");
    assert.ok(opt.includes(`("${f}", "js")`), "chưa thu gọn khi đăng");
    assert.match(opt, new RegExp(`\\("${f.replace(".", "\\.")}", "__JSV_\\w+__"\\)`), "chưa gắn phiên bản khi đăng");
  });
  for (const n of names) { if (seen.has(n)) test(`trùng tên ${n}`, () => assert.fail(`${n} khai báo ở cả ${seen.get(n)} và ${f}`)); seen.set(n, f); }
}
test("app.js không còn khai báo lại tên đã chuyển đi", () => {
  const appNames = topNames(APP);
  for (const [n, f] of seen) {
    const isStub = new RegExp(`^async function ${n}\\(\\.\\.\\.a\\) \\{ await lazyJs\\(`, "m").test(APP);
    assert.ok(!appNames.has(n) || isStub, `${n} có ở cả app.js và ${f}`);
  }
});

// 23/12/2026: window.lvRows = async … đè mất hàm lvRows() vẽ dòng cắt lỗ / chốt lời → thẻ lệnh hiện "[object Promise]"
test("window.X = … không trùng tên hàm / biến đã khai báo ở cấp ngoài cùng (tệp thường: cùng một chỗ chứa → đè nhau)", async () => {
  const { readFileSync, readdirSync } = await import("node:fs"), D = new URL("../site/", import.meta.url), F = readdirSync(D).filter((x) => /^(app.*|mascot)\.js$/.test(x)), decl = {}, bad = [];
  const T = Object.fromEntries(F.map((f) => [f, readFileSync(new URL(f, D), "utf8")]));
  for (const f of F) for (const m of T[f].matchAll(/^(?:async )?(?:function\*? (\w+)|(?:const|let|var) (\w+))/gm)) (decl[m[1] || m[2]] ||= []).push(f);
  for (const f of F) for (const m of T[f].matchAll(/\bwindow\.(\w+) = (?:async\b\s*)?(function\b\s*(\w*)|\(?[\w\s,={}\[\]"'.]*\)?\s*=>)/g)) if (decl[m[1]] && m[3] !== m[1] && !(f === "mascot.js" && m[1] === "toast")) /* mèo cố ý bọc toast() để tự nói */ bad.push(`${f}: window.${m[1]} đè ${decl[m[1]].join(", ")}`);
  assert.deepEqual(bad, []);
});
