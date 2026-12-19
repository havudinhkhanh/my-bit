// 🧪 Kiểm cú pháp mọi file JavaScript của MyBit (trang web, Cloudflare Functions, worker, bot máy chủ riêng)
// + mọi đoạn <script> viết thẳng trong trang HTML + mọi file JSON. Chạy: node --test tests/
// Lưu ý: KHÔNG dùng `node --check tệp.js` – với .js không khai báo kiểu, Node tự đoán và có thể bỏ qua lỗi cú pháp (thoát 0).
// Ở đây luôn khai báo rõ: module (import/export) hay script thường của trình duyệt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_DIR = new Set([".git", "node_modules", "vendor", "data", "__pycache__", "research_out", "lab_cache"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name) && !e.name.startsWith("rs_cache")) walk(path.join(dir, e.name), out); }
    else out.push(path.join(dir, e.name));
  }
  return out;
}
const FILES = walk(ROOT).map((f) => path.relative(ROOT, f).split(path.sep).join("/"));

// kiểu mã của từng file: site/ = script thường của trình duyệt; functions/, worker/, .mjs = module; .cjs = CommonJS
function kindOf(f) {
  if (f.endsWith(".mjs")) return "module";
  if (f.endsWith(".cjs")) return "commonjs";
  if (f.startsWith("functions/") || f.startsWith("worker/") || f.startsWith("scalper/") || f.startsWith("tests/")) return "module";
  return "script";
}
function check(code, kind) {
  // script trình duyệt: biên dịch như CommonJS (cùng cú pháp với script thường, trừ `return` ở cấp ngoài cùng)
  const r = spawnSync(process.execPath, [`--input-type=${kind === "module" ? "module" : "commonjs"}`, "--check"], { input: code, encoding: "utf8" });
  return r.status === 0 ? null : (r.stderr || "").split("\n").filter((l) => l && !/^\s+at /.test(l) && !/^Node\.js v/.test(l)).slice(0, 4).join("\n");
}

const JS = FILES.filter((f) => /\.(m|c)?js$/.test(f));
test("có tìm thấy file JavaScript để kiểm", () => {
  assert.ok(JS.length >= 20, `chỉ thấy ${JS.length} file`);
  for (const must of ["site/app.js", "functions/_middleware.js", "scalper/live.mjs", "worker/scalp_core.js"]) assert.ok(JS.includes(must), `thiếu ${must}`);
});
for (const f of JS) {
  test(`cú pháp ${f}`, () => {
    const e = check(fs.readFileSync(path.join(ROOT, f), "utf8"), kindOf(f));
    assert.equal(e, null, `${f}\n${e}`);
  });
}

// các đoạn <script> không có src trong trang HTML (index.html, login.html…)
for (const f of FILES.filter((x) => x.startsWith("site/") && x.endsWith(".html"))) {
  test(`cú pháp các đoạn <script> trong ${f}`, () => {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8");
    const rx = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi; let m, i = 0;
    while ((m = rx.exec(html))) {
      const attrs = m[1] || "", code = m[2];
      i++;
      if (/\bsrc\s*=/.test(attrs) || !code.trim()) continue;
      if (/type\s*=\s*["']?(application\/(ld\+)?json|importmap)/i.test(attrs)) { assert.doesNotThrow(() => JSON.parse(code), `${f}: đoạn <script> thứ ${i} (JSON) lỗi`); continue; }
      const e = check(code, /type\s*=\s*["']?module/i.test(attrs) ? "module" : "script");
      assert.equal(e, null, `${f}: đoạn <script> thứ ${i}\n${e}`);
    }
  });
}

// mọi file JSON đọc được (gói hội viên, nhật ký phiên bản, danh mục phòng thử nghiệm, bản dịch…)
for (const f of FILES.filter((x) => x.endsWith(".json"))) {
  test(`JSON hợp lệ ${f}`, () => {
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), f);
  });
}
