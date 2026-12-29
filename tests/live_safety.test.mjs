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

// ---------------------------------------------------------------- 🪝 Bắt râu: luật riêng cho Short (vòng 60, Jason duyệt 29/12/2026)
const { shortLv } = await import("../scalper/live.mjs");
async function hookEv(side, bal, cfg = {}) {      // đặt 1 lần bắt trên sàn giả → lệnh bot định gửi
  const L = mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true, hk_size: 7.5, hk_max: 9, hk_gmax: 5, hk_tra: 150, hk_trg: 100, hk_trm: 1, hk_u40: 0, hk_h: 60, lv_lev: 2, lv_small: "near", lv_daily: 10, ...cfg }, { bal });
  L.core.M = { "ZK:F": { sym: "ZKUSDT" } }; L.filters = async () => ({ minN: 5, tick: 0.0001, td: 4, step: 1, sd: 0, minQ: 1 }); L.symNo = () => null; L.pos = async () => ({ amt: 0 }); L.req = async () => ({}); L.submitDue = async () => {}; L.save = () => {}; L.mPendSyms = () => new Set(); L.note = () => {};
  const said = []; L.say = (m) => said.push(m);
  await L.place({ id: "ZK:F", side, c0: 0.1, mv: 0.04, R: 400, t0: Date.now(), exp: Date.now() + 480e3, hold: 60, stop: 35, mkS: 0, lv: [1.25, 1.5].map((d) => ({ d, px: 0.1 * (1 - side * d * 0.04) })) });
  return { L, said, ev: Object.values(L.S.ev)[0] };
}
const N = (ev) => ev.lv.reduce((a, l) => a + l.px * l.q, 0);
test("Short bằng nửa Long: vốn nhỏ → bớt 1 mức chờ; vốn đủ → 2 mức nửa cỡ; Long không đổi", async () => {
  const l1 = await hookEv(1, 100), s1 = await hookEv(-1, 100); assert.equal(l1.ev.lv.length, 2); assert.equal(s1.ev.lv.length, 1, s1.said.join()); assert.equal(s1.ev.lv[0].d, 1.25); assert.ok(N(s1.ev) < N(l1.ev) * 0.56);
  assert.equal((await hookEv(-1, 100, { lv_small: "far" })).ev.lv[0].d, 1.5);
  const l2 = await hookEv(1, 1000), s2 = await hookEv(-1, 1000); assert.equal(l2.ev.lv.length, 2); assert.equal(s2.ev.lv.length, 2); assert.ok(Math.abs(N(l2.ev) - 75) < 1); assert.ok(Math.abs(N(s2.ev) - 37.5) < 1);
  assert.ok(Math.abs(N((await hookEv(-1, 1000, { hk_sSz: 100 })).ev) - 75) < 1, "100% → như trước"); assert.ok(Math.abs(N((await hookEv(-1, 1000, { hk_sSz: undefined })).ev) - 37.5) < 1);
});
test("shortLv: không bao giờ lớn hơn cỡ bình thường, mỗi mức ≥ tối thiểu của sàn", () => {
  const lim = [{ d: 1.25 }, { d: 1.5 }];
  for (const c of [1, 5, 11, 20, 23, 40, 500]) for (const z of [0.1, 0.25, 0.5, 0.75, 1]) { const r = shortLv(lim, c, 5.5, z, false), full = 2 * Math.max(c / 2, 5.5); assert.ok(r.per >= 5.5 && r.lim.length >= 1); assert.ok(r.per * r.lim.length <= Math.max(full * z, 5.5) + 1e-9, `${c} ${z}`); }
  assert.deepEqual(shortLv([], 10, 5.5, 0.5, false).lim, []);
});
test("Short không cắt lỗ đuổi (chỉ ghi lại), hết giờ vẫn đóng; Long vẫn đuổi; bật lại công tắc thì Short đuổi như cũ", async () => {
  const run = async (side, cfg, age = 5) => {
    const { L, ev } = await hookEv(side, 1000, cfg); let out = null, px = 0.1; const t = Date.now();
    for (const l of ev.lv) { l.st = "filled"; l.fq = l.q; } ev.pos = { q: 100, ap: 0.1, t1: t - age * 60e3 }; ev.qAt = t + 1e9; ev.pAt = t + 1e9;
    L.ensureStop = async () => {}; L.askNear = () => {}; L.netU = () => 0; L.mark = () => px; L.close = async (_e, w) => { out = w; }; L.trailClose = async () => { out = "TRAIL"; };
    const D = Date.now; try { let m = 0; Date.now = () => t + m * 60e3; for (const g of [0, 300, 300, 150, 150]) { px = 0.1 * (1 + side * g / 1e4); await L.manage(ev); if (out) break; m++; } } finally { Date.now = D; }
    return { out, ev };
  };
  assert.equal((await run(1)).out, "TRAIL"); const s = await run(-1); assert.equal(s.out, null); assert.ok(s.ev.sxp >= 100 && s.ev.sxp <= 200, "ghi lại mức đuổi lời lẽ ra đóng: " + s.ev.sxp);
  assert.equal((await run(-1, { hk_sTr: 1 })).out, "TRAIL"); assert.equal((await run(-1, {}, 61)).out, "TIME");
});

// ---------------------------------------------------------------- 💵 hết tiền trống (Jason duyệt 29/12/2026)
const { fitLv } = await import("../scalper/live.mjs");
const apiErr = (code, m) => Object.assign(new Error(m), { code });
test("thiếu ký quỹ khi mở lệnh: không tính vào 5 lỗi, không ngừng tài khoản, báo tối đa 1 lần / 6 giờ", () => {
  const L = mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true }), N = []; L.note = (...a) => N.push(a); L.save = () => {}; L.say = () => {}; L.errNote = () => N.push(["err"]);
  for (let i = 0; i < 12; i++) L.err("📐 X mở ETHUSDT", apiErr(-2019, "-2019 Margin is insufficient."));
  L.err("đặt lệnh ZKUSDT", apiErr(-2018, "-2018 Balance is insufficient.")); L.err("vào ngay ZKUSDT", apiErr(-2019, "x"));
  assert.equal(L.S.errs, 0); assert.equal(L.S.halt, null); assert.equal(N.length, 1); assert.equal(L.st.avail, 0, "các lệnh cùng loạt không gửi tiếp");
  assert.equal(L.lowNote("x", Date.now() + 7 * 3600e3), true);
});
test("lỗi API thật vẫn ngừng sau 5 lần liên tiếp, dù xen kẽ lỗi thiếu tiền; thiếu tiền khi đóng / cắt lỗ vẫn tính là lỗi", () => {
  const go = (f) => { const L = mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true }); L.note = () => {}; L.save = () => {}; L.say = () => {}; L.errNote = () => {}; f(L); return L; };
  assert.ok(go((L) => { for (let i = 0; i < 5; i++) { L.err("đặt lệnh A", apiErr(-1001, "disconnected")); L.err("đặt lệnh A", apiErr(-2019, "Margin is insufficient.")); } }).S.halt);
  assert.equal(go((L) => { for (let i = 0; i < 4; i++) L.err("đặt lệnh A", apiErr(-1001, "disconnected")); }).S.halt, null);
  for (const w of ["🔬 đóng ETHUSDT", "📐 X cắt lỗ trên sàn ETHUSDT", "📐 X huỷ chân đã mở A"]) assert.ok(go((L) => { for (let i = 0; i < 5; i++) L.err(w, apiErr(-2019, "Margin is insufficient.")); }).S.halt, w);
  let n = 0; go((L) => { L.errNote = () => n++; L.err("lệnh trên trang", apiErr(-2019, "Margin is insufficient.")); assert.equal(L.S.errs, 0); }); assert.equal(n, 1, "anh tự bấm mà thiếu tiền → báo ngay");
});
test("fitLv: vừa tiền trống, không bao giờ tăng cỡ, mua ngay trước rồi tới mức gần / xa", () => {
  const lv = [{ d: 0, mk: 1 }, { d: 1.25 }, { d: 1.5 }];
  for (const room of [5.5, 8, 11, 14.65, 16.4, 16.5, 20, 40, 1e4]) for (const per of [5.5, 7.6, 40]) { const f = fitLv(lv, per, 5.5, 5.5, room, false), t = f.lv.reduce((a, l) => a + (l.mk ? f.perMk : f.per), 0);
    assert.ok(t <= room + 1e-9, `${room} ${per}`); assert.ok(f.per <= per && f.perMk <= 5.5 && f.per >= 5.5 - 1e-9 && f.perMk >= 5.5 - 1e-9); assert.ok(f.lv[0].mk); }
  assert.deepEqual(fitLv(lv, 5.5, 5.5, 5.5, 14.65, false).lv.map((l) => l.d), [0, 1.25]); assert.deepEqual(fitLv(lv, 5.5, 5.5, 5.5, 14.65, true).lv.map((l) => l.d), [0, 1.5]);
  assert.equal(fitLv(lv, 5.5, 5.5, 5.5, 5.4, false), null); assert.equal(fitLv(lv, 5.5, 5.5, 5.5, NaN, false), null); assert.equal(fitLv(lv, 5.5, 5.5, 5.5, 0, false), null);
});
test("Bắt râu thật: tiền trống 8,14 / vốn 94 (như PLAY 26/12) → vào mua ngay + mức gần; không đủ 1 lệnh → bỏ và báo", async () => {
  const go = async (avail) => { const L = mk({ enabled: true, lv_on: true, lv_env: "live", lv_live_ok: true, hk_size: 7.5, hk_max: 9, hk_gmax: 5, lv_lev: 2, lv_small: "near", lv_daily: 10 }, { bal: 94 }); L.st.avail = avail;
    L.core.M = { "P:F": { sym: "PUSDT" } }; L.filters = async () => ({ minN: 5, tick: 1e-6, td: 6, step: 1, sd: 0, minQ: 1, dn: 0.8, up: 1.2 }); L.symNo = () => null; L.pos = async () => ({ amt: 0 }); const sent = []; L.req = async (_m, p, q) => { if (p === "/fapi/v1/order") sent.push(q); return {}; }; L.save = () => {}; L.mPendSyms = () => new Set(); L.mark = () => 0.00745; const N = []; L.note = (...a) => N.push(a[0]); L.say = () => {};
    await L.place({ id: "P:F", side: 1, c0: 0.00743, mv: 0.0367, R: 367, t0: Date.now(), exp: Date.now() + 480e3, hold: 60, stop: 35, mkS: 2, lv: [{ d: 0, mk: 1, px: 0.00745 }, { d: 1.25, px: 0.0071 }, { d: 1.5, px: 0.00703 }] });
    return { L, sent, N, ev: Object.values(L.S.ev)[0] }; };
  const a = await go(8.14); assert.deepEqual(a.ev.lv.map((l) => l.d), [0, 1.25]); assert.equal(a.sent.length, 2); const used = a.ev.lv.reduce((s, l) => s + l.q * l.px, 0) / 2; assert.ok(used <= 8.14 * 0.95, String(used)); assert.ok(Math.abs(a.L.st.avail - (8.14 - used)) < 0.03, "trừ tạm tiền vừa dùng");
  assert.equal((await go(80)).ev.lv.length, 3, "đủ tiền → như cũ"); const z = await go(1.6); assert.equal(z.ev, undefined); assert.equal(z.sent.length, 0); assert.ok(z.N.some((k) => /^low:/.test(k)));
});
