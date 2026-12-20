// 📐 Thẻ "chỉ số quan trọng" trên trang Tổng quan Bot Phản Xạ (site/app-bot.js → kpiCards):
//   hệ số lời, kỳ vọng mỗi lệnh, sụt lớn nhất, chuỗi thua, thời gian giữ lệnh, ngày tốt / tệ nhất – kiểm số với một bộ lệnh tính tay.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/app-bot.js"), "utf8");
const i = SRC.indexOf("function kpiCards("), j = SRC.indexOf("\n}\n", i);
assert.ok(i > 0 && j > i, "không tìm thấy hàm kpiCards trong app-bot.js");
const nf = (v, d) => Number(v).toFixed(d);
const env = {
  isNum: (v) => typeof v === "number" && Number.isFinite(v), nf, bi: (vi) => vi, nz: (v, d) => +Number(v || 0).toFixed(d),
  usd2: (v) => `${v <= -0.005 ? "−" : ""}$${nf(Math.abs(v), 2)}`, sgn: (v) => (v > 0 ? 1 : v < 0 ? -1 : 0),
  spark: () => "<svg/>", esc: (v) => String(v ?? ""), ttName: (h) => String(h?.strat || ""), ddmm: (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`, vnDayOf: (t) => new Date(Date.parse(t + "Z") + 7 * 36e5).toISOString().slice(0, 10), vnToday: () => "2026-12-19",
};
env.sg$ = (v) => (env.nz(v, 2) > 0 ? "+" : "") + env.usd2(v);      // y như app.js

// 🛡️ Trang Bot trắng 19/12/2026: kpiCards gọi sg$ – lúc đó sg$ chỉ có BÊN TRONG viewScalp, hàm ở cấp ngoài cùng không với tới.
//    Mọi tên kpiCards dùng (các hàm giả ở trên) phải là tên khai báo ở cấp ngoài cùng của app.js / app-bot.js.
const TOP = ["app.js", "app-bot.js"].map((f) => fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site", f), "utf8")).join("\n");
const esc = (n) => n.replace(/[$]/g, "\\$");
test("kpiCards chỉ dùng hàm có ở cấp ngoài cùng của app.js / app-bot.js", () => {
  const miss = Object.keys(env).filter((n) => !new RegExp(`^(?:const|let|var|(?:async )?function)\\s+${esc(n)}(?![\\w$])|^(?:const|let|var)\\s[^\\n]*,\\s*${esc(n)}\\s*=`, "m").test(TOP));
  assert.deepEqual(miss, [], `kpiCards dùng tên không có ở cấp ngoài cùng: ${miss.join(", ")}`);
});
const kpiCards = new Function(...Object.keys(env), SRC.slice(i, j + 2) + "\nreturn kpiCards;")(...Object.values(env));

// 8 lệnh: thắng 1, 2, 3 · thua −1, −4, −2, −1 · hoà 0 (tính là thua)
const T = (pnl, t1, t2, strat = "hook", fee = 0.1) => ({ pnl, t1, t2, strat, fee });
const A = [
  T(1, "2026-12-10T01:00:00", "2026-12-10T01:10:00"),
  T(2, "2026-12-10T02:00:00", "2026-12-10T02:20:00", "man"),
  T(-1, "2026-12-11T01:00:00", "2026-12-11T02:00:00"),
  T(-4, "2026-12-11T03:00:00", "2026-12-11T05:00:00", "man"),
  T(0, "2026-12-12T01:00:00", "2026-12-12T01:30:00"),
  T(3, "2026-12-13T01:00:00", "2026-12-13T01:05:00"),
  T(-2, "2026-12-14T01:00:00", "2026-12-14T04:00:00"),
  T(-1, "2026-12-14T05:00:00", "2026-12-14T09:00:00"),
];
const DD = { "2026-12-10": { usd: 3 }, "2026-12-11": { usd: -5 }, "2026-12-13": { usd: 3 }, "2026-12-14": { usd: -3 }, "2026-10-01": { usd: 99 } };
const C = kpiCards(A, DD, "2026-12-19"), by = (k) => C.find((c) => c[0].includes(k));

test("dưới 5 lệnh thì không hiện thẻ nào", () => {
  assert.deepEqual(kpiCards(A.slice(0, 4), DD, "2026-12-19"), []);
  assert.deepEqual(kpiCards(null, null), []);
});
test("hệ số lời = lời gộp ÷ lỗ gộp, tách bot / tay, phí so với lời gộp", () => {
  const c = by("Hệ số lời");
  assert.equal(c[1], "0.75");                  // 6 ÷ 8
  assert.equal(c[3], -1);
  assert.match(c[2], /bot 1\.00/);             // bot: 4 ÷ 4 (1, −1, 0, 3, −2, −1)
  assert.match(c[2], /tay —/);                 // chỉ 2 lệnh tay → chưa đủ 3 lệnh
  assert.match(c[2], /phí 13% lời gộp/);       // 0,8 ÷ 6
});
test("kỳ vọng, lời TB / lỗ TB, R:R, tỉ lệ thắng hoà vốn", () => {
  const c = by("Kỳ vọng");
  assert.equal(c[1], "−$0.25");                // −2 ÷ 8
  assert.match(c[2], /lời TB \+\$2\.00 · lỗ TB −\$1\.60 · R:R 1\.25/);
  assert.match(c[2], /cần thắng ≥44%/);        // 1 ÷ (1 + 1,25)
  assert.match(c[2], /class="down">38%/);      // 3 / 8
});
test("sụt lớn nhất trên đường lời/lỗ cộng dồn", () => {
  const c = by("Sụt lớn nhất");               // cộng dồn 1, 3, 2, −2, −2, 1, −1, −2 → đỉnh 3 → đáy −2
  assert.equal(c[1], "−$5.00");
  assert.match(c[2], /10\/12 → 11\/12/);
  assert.match(c[2], /hiện dưới đỉnh <b class="down">−\$5\.00/);
});
test("chuỗi thua dài nhất (hoà tính là thua) và chuỗi đang thua", () => {
  const c = by("Chuỗi thua");                 // −1, −4, 0 → 3 lệnh, mất 5
  assert.equal(c[1], "3 lệnh");
  assert.match(c[2], /mất −\$5\.00/);
  assert.match(c[2], /đang thua <b class="down">2<\/b>/);
});
test("thời gian giữ lệnh: trung vị, lệnh thua giữ lâu hơn", () => {
  const c = by("Giữ lệnh");
  assert.equal(c[1], "1.0 giờ");               // 5, 10, 20, 30, 60, 120, 180, 240 phút → phần tử giữa 60
  assert.match(c[2], /lệnh thắng 10 phút · lệnh thua 2\.0 giờ/);
  assert.match(c[2], /lệnh thua giữ lâu hơn/);
});
test("ngày tốt / tệ nhất chỉ trong 30 ngày", () => {
  const c = by("Ngày tốt");
  assert.equal(c[1], "+$3.00 / −$5.00");
  assert.match(c[2], /2\/4 ngày lời/);
});
