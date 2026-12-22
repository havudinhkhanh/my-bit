// Phiên bản máy chủ, cập nhật từ trang, và lỗi không im lặng (Jason 22/12/2026)
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { vpsVer, vpsFiles } from "../scalper/ver.mjs"; import { LiveExec } from "../scalper/live.mjs"; import { ScalpCore } from "../worker/scalp_core.js";
const mk = (cfg = {}) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vv-")), N = []; const L = new LiveExec({ core: { cfg: { lv_on: true, lv_env: "live", enabled: true, lv_live_ok: true, ...cfg }, note: (...a) => N.push(a) }, dir, log() {} }); return { L, N }; };
test("site/vpsver.json khớp mã máy chủ (sửa scalper/ worker/ xong chạy: node scalper/ver.mjs --write)", () => {
  assert.equal(JSON.parse(fs.readFileSync(new URL("../site/vpsver.json", import.meta.url), "utf8")).ver, vpsVer());
  const f = [...vpsFiles()].map((x) => path.basename(x)); for (const n of ["runner.mjs", "live.mjs", "scalp_core.js", "quant.js", "swing.js", "labx.js"]) assert.ok(f.includes(n), n);
});
test("Chạy lại (mrs:) bỏ ngừng ngay, mỗi lần bấm chỉ tính 1 lần", async () => {
  const { L } = mk(); const at = new Date().toISOString(); L.S.halt = "5 lỗi API liên tiếp"; L.S.errs = 5; await L.runCmd({ k: "mrs:" + at, at });
  assert.equal(L.S.halt, null); assert.equal(L.S.errs, 0); assert.equal(L.S.cres.at(-1).at, at); L.S.halt = "x"; L.resume(at); assert.equal(L.S.halt, "x");
});
test("Cập nhật máy chủ (mup:) trả kết quả rõ ràng", async () => {
  const { L } = mk(); await L.runCmd({ k: "mup:1", at: "1" }); assert.equal(L.S.cres.at(-1).ok, 0);
  L.selfUpd = () => ({ ok: 1, m: "đang tải" }); await L.runCmd({ k: "mup:2", at: "2" }); assert.equal(L.S.cres.at(-1).ok, 2);
});
test("lỗi đặt / đóng lệnh báo ngay; lỗi đọc dữ liệu báo khi lặp 3 lần; không dồn dập", () => {
  const { L, N } = mk(), e = new Error("timeout"), t = Date.now();
  L.errNote("đọc lệnh tay đã đóng", e, t); L.errNote("quản lý X", e, t + 1); assert.equal(N.length, 0); L.errNote("quản lý X", e, t + 2); assert.equal(N.length, 1);
  L.errNote("đặt lệnh BTC", e, t + 3); assert.equal(N.length, 2); L.errNote("đặt lệnh BTC", e, t + 9); assert.equal(N.length, 2); L.errNote("🔬 đóng ETH", e, t + 1900e3); assert.equal(N.length, 3);
  const d = mk({ lv_env: "demo" }); d.L.errNote("đặt lệnh BTC", e); assert.equal(d.N.length, 0);
});
test("đang ngừng vì lỗi → nhắc mỗi 2 giờ; ngừng do lỗ trong ngày thì không", () => {
  const { L, N } = mk(), t = Date.now(); L.S.halt = "5 lỗi API liên tiếp"; L.haltRemind(t); L.haltRemind(t + 3600e3); assert.equal(N.length, 0); L.haltRemind(t + 7300e3); assert.equal(N.length, 1); L.haltRemind(t + 7400e3); assert.equal(N.length, 1);
  L.S.halt = "lỗ 5 USDT hôm nay – ngừng"; L.haltRemind(t + 99999e3); assert.equal(N.length, 1);
});
test("thông báo gửi hỏng được giữ lại gửi lượt sau", async () => {
  let bad = true; const got = [], c = Object.create(ScalpCore.prototype); c.notes = [{ key: "a" }]; c.diag = { err: [] }; c.io = { notify: async (u, L) => { if (bad) throw new Error("mất mạng"); got.push(...L); } };
  await c.flushNotes(); assert.equal(c.notes.length, 1); bad = false; await c.flushNotes(); assert.equal(got.length, 1); assert.equal(c.notes.length, 0);
  assert.ok(!/splice\(0\); try \{ await this\.io\.notify\(this\.uid, L\); \} catch \(e\) \{ this\.err/.test(fs.readFileSync(new URL("../worker/scalp_core.js", import.meta.url), "utf8")));
});
