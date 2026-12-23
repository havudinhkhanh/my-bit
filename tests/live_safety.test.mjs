// 🛡️ Test giới hạn an toàn của bot đặt lệnh THẬT (scalper/live.mjs). Không gọi sàn: mọi lệnh gọi Binance được thay bằng dữ liệu giả.
// Mục đích: sửa code sau này mà vô tình nới / làm hỏng một chốt chặn thì kiểm tra đỏ ngay, trước khi code tới máy chủ riêng.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// khoá giả – chỉ để check() đi qua bước "có khoá chưa"; không có yêu cầu nào thật sự ra mạng (req bị thay bên dưới)
for (const p of ["BINANCE_DEMO", "BINANCE_LIVE"]) { process.env[`${p}_KEY`] = "testkey000000000000000000"; process.env[`${p}_SECRET`] = "testsecret0000000000000000"; }
const { LiveExec } = await import("../scalper/live.mjs");

function mk(cfg = {}, { bal = 1000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mybit-live-"));
  const L = new LiveExec({ core: { cfg: { lv_cap: 1000, ...cfg }, note() {} }, dir, log() {} });
  L.st = { ok: true, bal, avail: bal };
  return L;
}
// sàn giả cho check(): trả lời theo đường dẫn
function fakeExchange(L, { bal = 1000, withdraw = false, futures = true, ip = true, dual = false } = {}) {
  L.req = async (_m, p) => {
    if (p === "/fapi/v1/time") return { serverTime: Date.now() };
    if (p === "/fapi/v1/positionSide/dual") return { dualSidePosition: dual };
    if (/\/balance$/.test(p)) return [{ asset: "USDT", balance: String(bal), availableBalance: String(bal) }];
    if (p === "/sapi/v1/account/apiRestrictions") return { enableWithdrawals: withdraw, enableFutures: futures, ipRestrict: ip };
    throw new Error("không mong đợi gọi " + p);
  };
}

// ---------------------------------------------------------------- công tắc bật / tắt
test("bot không đặt lệnh khi chưa bật tài khoản Binance trên trang", () => {
  assert.equal(mk({ enabled: true, lv_on: false }).enabled(), false);
  assert.equal(mk({ enabled: false, lv_on: true }).enabled(), false);
});
test("Binance Demo: bật là chạy", () => {
  assert.equal(mk({ enabled: true, lv_on: true, lv_env: "demo" }).enabled(), true);
});
test("Binance THẬT: phải có xác nhận trên trang (lv_live_ok) mới chạy", () => {
  assert.equal(mk({ enabled: true, lv_on: true, lv_env: "live" }).enabled(), false);
  assert.equal(mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true }).enabled(), true);
});
test("môi trường lạ / thiếu → coi là Demo, không bao giờ tự thành tiền thật", () => {
  for (const e of [undefined, "", "LIVE", "real", 1]) assert.equal(mk({ lv_env: e }).env(), "demo", `lv_env=${e}`);
});

// ---------------------------------------------------------------- giới hạn an toàn chung (cứng trong mã)
test("chưa biết số dư → từ chối mở lệnh", () => {
  const L = mk({ lv_cap: 0 }, { bal: 0 });
  assert.match(L.riskOk(10, 1, 0.02), /chưa biết số dư/);
});
test("trống lệnh, lệnh vừa phải → cho phép", () => {
  assert.equal(mk().riskOk(300, 1, 1), null);
  assert.equal(mk().riskOk(500, 5, 0.03), null);
});
test("ký quỹ vượt 80% số dư → từ chối", () => {
  assert.match(mk().riskOk(900, 1, 0.01), /ký quỹ/);
  assert.equal(mk().riskOk(790, 1, 0.01), null);
});
test("tổng giá trị lệnh vượt 2× số dư → từ chối", () => {
  assert.match(mk().riskOk(2100, 10, 0.01), /tổng giá trị lệnh/);
  assert.equal(mk().riskOk(1900, 10, 0.01), null);
});
test("mức mất xấu nhất vượt 35% số dư → từ chối", () => {
  assert.match(mk().riskOk(400, 1, 1), /cắt lỗ|thanh lý/);
});
test("lệnh đang mở được cộng vào giới hạn (Bắt râu sập)", () => {
  const L = mk({ lv_lev: 5, lv_env: "demo" });
  L.S.ev = { a: { env: "demo", done: false, stopPct: 2, lv: [{ px: 100, q: 5, st: "fill" }] } };      // 500 USDT giá trị đang mở
  assert.equal(mk().riskOk(1600, 10, 0.01), null);       // không có lệnh mở: được
  assert.match(L.riskOk(1600, 10, 0.01), /tổng giá trị lệnh/);      // 500 + 1600 > 2000
});
test("lệnh Short nhiều ngày đang mở (x1, không cắt lỗ) được tính mất tối đa = cả lệnh", () => {
  const L = mk({ lv_env: "demo" });
  L.S.swp = { s1: { env: "demo", done: false, N: 300 } };
  assert.match(L.riskOk(100, 1, 1), /cắt lỗ|thanh lý/);     // 300 + 100 > 350
});
test("lệnh của môi trường khác (thật ↔ Demo) không lẫn vào giới hạn", () => {
  const L = mk({ lv_env: "demo" });
  L.S.swp = { s1: { env: "live", done: false, N: 300 } };
  assert.equal(L.riskOk(100, 1, 1), null);
});
test("lệnh huỷ không tính vào giá trị đang mở", () => {
  const L = mk({ lv_lev: 5, lv_env: "demo" });
  L.S.ev = { a: { env: "demo", done: false, stopPct: 2, lv: [{ px: 100, q: 5, st: "cxl" }] } };
  assert.equal(L.riskOk(1900, 10, 0.01), null);
});

// ---------------------------------------------------------------- kiểm tra tài khoản trước khi chạy
test("tiền thật: khoá API được phép RÚT TIỀN → bot từ chối chạy", async () => {
  const L = mk({ lv_env: "live" }); fakeExchange(L, { withdraw: true });
  const st = await L.check();
  assert.equal(st.ok, false); assert.match(st.why, /RÚT TIỀN/);
});
test("tiền thật: khoá chưa bật quyền Futures → không chạy", async () => {
  const L = mk({ lv_env: "live" }); fakeExchange(L, { futures: false });
  assert.equal((await L.check()).ok, false);
});
test("tài khoản bật chế độ Hedge (2 chiều) → không chạy", async () => {
  const L = mk({ lv_env: "demo" }); fakeExchange(L, { dual: true });
  assert.equal((await L.check()).ok, false);
});
test("tiền thật, khoá đúng chuẩn → sẵn sàng", async () => {
  const L = mk({ lv_env: "live" }); fakeExchange(L, {});
  const st = await L.check();
  assert.equal(st.ok, true, st.why); assert.equal(st.bal, 1000);
});
test("không có khoá trên máy chủ → không chạy", async () => {
  const L = mk({ lv_env: "live" }); L.keys = () => null; fakeExchange(L, {});
  assert.equal((await L.check()).ok, false);
});
test("số dư rơi hơn 30% dưới mức cao nhất → ngừng mở lệnh mới", async () => {
  const L = mk({ lv_env: "demo" });
  fakeExchange(L, { bal: 1000 }); await L.check(); assert.equal(L.S.halt, null);
  fakeExchange(L, { bal: 750 }); await L.check(); assert.equal(L.S.halt, null);          // giảm 25%: vẫn chạy
  fakeExchange(L, { bal: 690 }); await L.check(); assert.match(String(L.S.halt), /ngừng mở lệnh mới/);      // giảm 31%: dừng
});
test("lỗ trong ngày chạm giới hạn → báo dừng; tắt công tắc thì không", () => {
  const L = mk({ lv_env: "demo", lv_daily: 5 });
  L.S.day.pnl = -60;
  assert.equal(L.dayLoss(), true);
  L.S.day.pnl = -40;
  assert.equal(L.dayLoss(), false);
  L.S.day.pnl = -60;
  assert.equal(L.dayLoss({ ...L.cfg(), lv_daily_on: false }), false);
});

// ---------------------------------------------------------------- 🚪 giá vừa ra (23/12)
test("sàn báo khớp lệnh ĐÓNG → nhớ giá vừa ra theo mã; lệnh MỞ không tính; không gửi lệnh nào", () => {
  const L = mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true }); let calls = 0; L.req = async () => { calls++; return []; }; L.kick = () => {}; L.fx2 = { udsEnv: "live" }; L.mhAt = L.mAt = Date.now();
  const ev = (o) => L.onUds({ e: "ORDER_TRADE_UPDATE", T: 1797000000000, o: { x: "TRADE", X: "FILLED", s: "FIGHTUSDT", S: "BUY", ap: "0.0249", L: "0.025", z: "100", rp: "0", R: false, c: "android_x", T: 1797000000000, ...o } });
  ev({}); assert.equal(L.S.xl?.live?.FIGHTUSDT, undefined, "mở lệnh không phải là ra");
  ev({ x: "NEW", R: true }); assert.equal(L.S.xl?.live?.FIGHTUSDT, undefined, "mới đặt, chưa khớp");
  ev({ R: true, rp: "0.4" }); const q = L.S.xl.live.FIGHTUSDT; assert.equal(q.x, 0.0249); assert.equal(q.sd, -1, "mua để đóng = ra khỏi Short"); assert.equal(q.b, 0);
  assert.ok(Date.now() - L.mhAt > 280e3 && Date.now() - L.mAt > 16e3, "đọc lại sổ sớm"); assert.equal(calls, 0);
  ev({ S: "SELL", rp: "-1", ap: "0.03", c: "mb12s1" }); assert.equal(L.S.xl.live.FIGHTUSDT.x, 0.03); assert.equal(L.S.xl.live.FIGHTUSDT.b, 1); assert.equal(L.S.xl.live.FIGHTUSDT.sd, 1);
  for (let i = 0; i < 120; i++) ev({ s: `C${i}USDT`, R: true, T: 1797000000000 + i * 1000 }); assert.ok(Object.keys(L.S.xl.live).length <= 80);
});
