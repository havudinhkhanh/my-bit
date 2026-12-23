// 📊 Trang Báo cáo tối (#/bot/reports → viewNightReports trong site/app-bot.js): vẽ được với dữ liệu giả, chỉ dùng hàm ở cấp ngoài cùng
//    (bài học trang Bot trắng 19/12/2026: hàm cấp ngoài cùng gọi biến chỉ có bên trong hàm khác → "is not defined").
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const BOT = fs.readFileSync(path.join(SITE, "app-bot.js"), "utf8"), APP = fs.readFileSync(path.join(SITE, "app.js"), "utf8");
const i = BOT.indexOf("async function viewNightReports("), j = BOT.indexOf("\n}\n", i);
assert.ok(i > 0 && j > i, "không tìm thấy viewNightReports");
const out = { html: "" };
const env = {
  Store: { get: async () => ({ data: DATA }) }, rStale: () => false, app: () => ({ set innerHTML(v) { out.html = v; } }),
  bi: (vi) => vi, nf: (v, d) => Number(v).toFixed(d), sg$: (v) => (v > 0 ? "+" : "") + Number(v).toFixed(2), cls: (v) => (v > 0 ? "up" : v < 0 ? "down" : ""),
  esc: (s) => String(s).replace(/</g, "&lt;"), ddmm: (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`, LOC: "vi-VN",
  kpis: (a) => a.map((x) => `<k>${x[0]}=${x[1]}</k>`).join(""), panel: (t, b) => `<section><h2>${t}</h2>${b}</section>`, spark: () => "<svg/>", djSeg: (c) => `<nav>${c}</nav>`,
};
let DATA = null;
const browser = { location: { hash: "#/bot/reports" } };      // biến sẵn có của trình duyệt (không cần khai báo)
const all = { ...env, ...browser };
const view = new Function(...Object.keys(all), BOT.slice(i, j + 2) + "\nreturn viewNightReports;")(...Object.values(all));
const esc = (n) => n.replace(/[$]/g, "\\$");

test("chỉ dùng tên khai báo ở cấp ngoài cùng của app.js / app-bot.js", () => {
  const top = APP + "\n" + BOT;
  const miss = Object.keys(env).filter((n) => !new RegExp(`^(?:const|let|var|(?:async )?function)\\s+${esc(n)}(?![\\w$])|^(?:const|let|var)\\s[^\\n]*,\\s*${esc(n)}\\s*=`, "m").test(top));
  assert.deepEqual(miss, []);
});
test("có trong app.js: hàm tạm tải app-bot.js + đường #/bot/reports", () => {
  assert.match(APP, /async function viewNightReports\(\.\.\.a\) \{ await lazyJs\("app-bot\.js"\); return viewNightReports\(\.\.\.a\); \}/);
  assert.match(APP, /arg\[0\] === "reports"\) \{ setTab\("botjournal"\); await viewNightReports\(\); \}/);
});
test("chưa có báo cáo → thông báo chờ 20:45", async () => {
  DATA = null; await view();
  assert.match(out.html, /Chưa có báo cáo/); assert.match(out.html, /20:45/);
});
test("có báo cáo → mới nhất ở trên, gộp bản mới nhất với nhật ký, tổng đúng, chữ được thoát", async () => {
  DATA = { last: { d: "2026-12-23", n: 2, pnl: 1, text: "Tối 23 <b>" },
           reps: [{ d: "2026-12-21", n: 1, pnl: -2, text: "Tối 21", backfill: true }, { d: "2026-12-23", n: 2, pnl: 1, text: "Tối 23 <b>" }, { d: "2026-12-22", n: 3, pnl: 4, text: "Tối 22" }] };
  await view();
  const order = [...out.html.matchAll(/<details[^>]*><summary><b>(\d\d\/\d\d)/g)].map((m) => m[1]);
  assert.deepEqual(order, ["23/12", "22/12", "21/12"]);
  assert.match(out.html, /Số tối=3/); assert.match(out.html, /Tổng lời \/ lỗ=\+3\.00/); assert.match(out.html, /Tối lời=2\/3/);
  assert.match(out.html, /dựng lại từ sổ lệnh/); assert.match(out.html, /Tối 23 &lt;b>/); assert.doesNotMatch(out.html, /Tối 23 <b>/);
  assert.match(out.html, /<details class="nr-d" open>/);
});
