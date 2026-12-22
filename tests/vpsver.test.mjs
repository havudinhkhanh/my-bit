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
test("máy chủ có bản mới → 1 thông báo kèm nút sau 10 phút, lên bản mới thì tự đánh dấu xong", async (t) => {
  let sq; try { sq = await import("node:sqlite"); } catch (e) { t.skip("node không có sqlite"); return; }
  const { vpsNew } = await import("../worker/vpswatch.js"); const db = new sq.DatabaseSync(":memory:"), T0 = Date.parse("2026-12-22T07:00:00Z"); let ver = "aaaaaaaaaa", last = "aaaaaaaaaa"; const sent = [];
  db.exec("CREATE TABLE user_data(user_id INT, key TEXT, value TEXT, updated_at TEXT, PRIMARY KEY(user_id, key)); CREATE TABLE notifications(id INTEGER PRIMARY KEY, user_id INT, key TEXT, title TEXT, body TEXT, read_at TEXT)");
  const env = { DB: { prepare: (s) => ({ bind: (...a) => ({ first: async () => db.prepare(s).get(...a) || null, run: async () => db.prepare(s).run(...a) }) }) } };
  const say = async (e, u, k, L) => { sent.push(L[0]); db.prepare("INSERT INTO notifications(user_id, key, title, body) VALUES(?, ?, ?, ?)").run(u, L[0].key, L[0].title, L[0].body); };
  const go = (min) => { const now = T0 + min * 60e3; db.prepare("INSERT OR REPLACE INTO user_data VALUES(1, 'scalpstate', ?, ?)").run(JSON.stringify({ sys: { ver, canUpd: true } }), new Date(now).toISOString()); return vpsNew(env, 1, now, say, async () => last); };
  assert.equal(await go(0), "ok"); last = "bbbbbbbbbb"; assert.equal(await go(5), "wait"); last = "cccccccccc"; assert.equal(await go(10), "wait"); assert.equal(await go(15), "wait"); assert.equal(await go(20), "alert"); assert.equal(await go(25), "told");
  assert.equal(sent.length, 1); assert.equal(sent[0].acts[0].u, "#/settings?do=srvup");
  last = "dddddddddd"; await go(30); assert.equal(await go(40), "alert"); assert.equal(db.prepare("SELECT COUNT(*) n FROM notifications").get().n, 1, "bản cũ hơn được thay, không xếp chồng");
  ver = last; assert.equal(await go(45), "done"); const n = db.prepare("SELECT title, read_at FROM notifications").get(); assert.match(n.title, /^✅/); assert.ok(n.read_at); assert.equal(await go(50), "ok");
  last = "<html>"; assert.equal(await go(55), "none");
});
