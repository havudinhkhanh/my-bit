// 🔐 Test phần lõi tài khoản của web (functions/_lib/core.js): mật khẩu, cookie phiên, tạm dừng bot, gói hội viên.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Cloudflare cho `import PLANS from "./plans.json"` – Node cần khai báo kiểu JSON → thêm tự động khi chạy test
registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    return r.url.endsWith(".json") ? { ...r, importAttributes: { type: "json" }, format: "json" } : r;
  },
});
const C = await import("../functions/_lib/core.js");

// D1 giả: đủ cho cookie phiên (config đọc khoá ký từ env.SESSION_SECRET nên không chạm bảng nào)
const env = { SESSION_SECRET: "test-secret-không-dùng-thật" };
const user = { id: 7, role: "user", plan: "pro", plan_until: null, sv: 1 };
const reqWith = (cookie, method = "GET") => new Request("https://example.test/api/x", { method, headers: cookie ? { cookie } : {} });

test("mật khẩu: băm rồi kiểm đúng / sai", async () => {
  const h = await C.hashPassword("mat-khau-dai-123");
  assert.match(h, /^pbkdf2\$\d+\$/);
  assert.equal(await C.verifyPassword("mat-khau-dai-123", h), true);
  assert.equal(await C.verifyPassword("mat-khau-dai-124", h), false);
  assert.equal(await C.verifyPassword("x", null), false);
  assert.equal(await C.verifyPassword("x", "md5$abc"), false);
});
test("mật khẩu: cùng mật khẩu băm 2 lần ra 2 chuỗi khác nhau (có muối)", async () => {
  assert.notEqual(await C.hashPassword("abcdefgh"), await C.hashPassword("abcdefgh"));
});

test("cookie phiên: ký đúng thì đọc được", async () => {
  const ck = (await C.makeCookie(env, user, "https://example.test/")).split(";")[0];
  const s = await C.getSession(reqWith(ck), env);
  assert.ok(s, "phải đọc được phiên");
  assert.equal(s.ses.u, 7); assert.equal(s.ses.p, "pro");
});
test("cookie phiên: có HttpOnly, Secure, SameSite", async () => {
  const ck = await C.makeCookie(env, user, "https://example.test/");
  assert.match(ck, /HttpOnly/); assert.match(ck, /Secure/); assert.match(ck, /SameSite=Lax/);
});
test("cookie phiên: sửa nội dung (tự nâng lên admin) → bị từ chối", async () => {
  const ck = (await C.makeCookie(env, user, "https://example.test/")).split(";")[0];
  const [name, v] = ck.split("="); const [payload, sig] = v.split(".");
  const o = JSON.parse(new TextDecoder().decode(C.unb64u(payload))); o.r = "admin";
  const forged = `${name}=${C.b64u(new TextEncoder().encode(JSON.stringify(o)))}.${sig}`;
  assert.equal(await C.getSession(reqWith(forged), env), null);
});
test("cookie phiên: ký bằng khoá khác → bị từ chối", async () => {
  const ck = (await C.makeCookie({ SESSION_SECRET: "khoá-khác" }, user, "https://example.test/")).split(";")[0];
  assert.equal(await C.getSession(reqWith(ck), env), null);
});
test("cookie phiên: không có / hỏng → không đăng nhập", async () => {
  assert.equal(await C.getSession(reqWith(null), env), null);
  assert.equal(await C.getSession(reqWith("vs=abc"), env), null);
  assert.equal(await C.getSession(reqWith("vs=abc.def"), env), null);
});

test("gói: hết hạn thì về Miễn phí; admin có mọi tính năng", () => {
  assert.equal(C.effPlan({ plan: "pro", plan_until: "2000-01-01" }), "free");
  assert.equal(C.effPlan({ plan: "pro", plan_until: null }), "pro");
  assert.equal(C.effPlan({ plan: "gói-lạ" }), "free");
  assert.equal(C.can({ r: "user", p: "free" }, "bot"), false);
  assert.equal(C.can({ r: "user", p: "pro" }, "bot"), true);
  assert.equal(C.can({ r: "admin", p: "free" }, "bot"), true);
  assert.equal(C.can(null, "market"), false);
});

// ⏸ tạm dừng bot: máy chủ riêng nhận thiết lập đã TẮT mọi đường mở lệnh mới
test("tạm dừng bot: tắt mọi công tắc mở lệnh mới, kể cả tiền thật", () => {
  const on = { pz_until: Date.now() + 3600e3, hk_on: true, sec_on: true, q_on: true, lv_hk: true, lq_sec: true, sw_lv_pump: true, sw_lv_list: true,
    lq_ou: true, lq_rsi2: true, lq_fund: true, lq_orb: true, lq_vwap: true, lq_liq: true, lv_on: true };
  const o = C.scalpPause(on);
  for (const k of ["hk_on", "sec_on", "q_on", "lv_hk", "lq_sec", "sw_lv_pump", "sw_lv_list", "lq_ou", "lq_rsi2", "lq_fund", "lq_orb", "lq_vwap", "lq_liq"]) assert.equal(o[k], false, k);
  assert.equal(o.pz_on, true, "pz_on bật → phòng thử nghiệm tiền thật (live.mjs lxSync, labx.js) cũng ngừng đổi danh mục");
  assert.equal(on.hk_on, true, "không sửa thiết lập gốc");
});
test("tạm dừng bot: bản trên web (scalpPause) và bản trong lõi bot (pzApply) tắt CÙNG các công tắc", async () => {
  const { pzApply } = await import("../worker/scalp_core.js");
  const on = { pz_until: Date.now() + 3600e3 };
  for (const k of ["hk_on", "sec_on", "q_on", "lv_hk", "lq_sec", "sw_lv_pump", "sw_lv_list", "lq_ou", "lq_rsi2", "lq_fund", "lq_orb", "lq_vwap", "lq_liq", "lv_on", "enabled"]) on[k] = true;
  const a = C.scalpPause({ ...on }), b = pzApply({ ...on });
  const off = (o) => Object.keys(o).filter((k) => o[k] === false).sort();
  assert.deepEqual(off(a), off(b));
  assert.equal(a.pz_on, true); assert.equal(b.pz_on, true);
});
test("tạm dừng bot: hết giờ / không đặt thì giữ nguyên thiết lập", () => {
  const c = { pz_until: Date.now() - 1000, hk_on: true };
  assert.equal(C.scalpPause(c), c);
  assert.equal(C.scalpPause({ hk_on: true }).hk_on, true);
  assert.equal(C.scalpPause(null), null);
});
test("tạm dừng bot: mọi công tắc lq_* của định lượng (QNAME) đều bị tắt", async () => {
  // thêm phương pháp định lượng mới mà quên đưa vào scalpPause → test này đỏ
  const src = (await import("node:fs")).readFileSync(new URL("../scalper/live.mjs", import.meta.url), "utf8");
  const keys = Object.keys(eval("(" + src.match(/const QNAME = (\{[^}]*\})/)[1] + ")"));
  const o = C.scalpPause({ pz_until: Date.now() + 1e6, ...Object.fromEntries(keys.map((k) => ["lq_" + k, true])) });
  for (const k of keys) assert.equal(o["lq_" + k], false, "lq_" + k);
});
test("Bắt râu sập: sàn thử HẾT vốn ảo vẫn gửi tín hiệu cho tài khoản Binance (21/12 – ZK bị bỏ 'không đủ vốn')", async () => {
  const { ScalpCore } = await import("../worker/scalp_core.js");
  const sent = [], core = Object.create(ScalpCore.prototype);
  core.io = { onHook: (h) => sent.push(h) }; core.hkStat = { last: {} }; core.S = { hk: {}, hkc: {}, pos: {}, ord: {}, seq: 1, cash: 0 };
  core.cfg = { lv_on: true, lev: 20, hk_size: 7.5, hk_on: true, hk_w: 8, hk_h: 60, hk_stop: 0, hk_mk: 0, hk_mkS: 0, hk_mk15: 300, hk_ag: 0, hk_agX: 1 };
  core.equity = () => 995; core.used = () => 1011;      // danh mục 🧪 giữ hết vốn ảo
  core.hkLv = () => ({ ad: false, lv: [1.25, 1.5] }); core.say = () => {}; core.note = () => {}; core.err = (m) => { throw new Error(m); }; core.dayRec = () => ({});
  const b = [Date.now(), 0.05, 0, 0, 0, -1];
  core.hookPlace({ id: "ZK:F", t: "F", ask: 0.05 }, 1, b, -0.033, 331, 12.6, 1, Date.now());
  assert.equal(sent.length, 1, "phải gửi tín hiệu cho tiền thật");
  assert.equal(Object.keys(core.S.hk).length, 0, "không đặt lệnh ảo khi hết vốn ảo");
  assert.match(core.hkStat.last.why, /hết vốn ảo/);
  core.used = () => 0; core.S.hkc = {}; sent.length = 0;
  core.hookPlace({ id: "ZK2:F", t: "F", ask: 0.05 }, 1, b, -0.033, 331, 12.6, 1, Date.now());
  assert.equal(sent.length, 1); assert.equal(Object.keys(core.S.hk).length, 1, "còn vốn ảo → vẫn đặt lệnh ảo như cũ");
});
test("Bắt râu sập: giới hạn của SÀN THỬ (lệnh ảo trên coin, dừng lỗ ngày ảo, đủ số lần bắt ảo) chỉ chặn lệnh ảo, vẫn gửi tiền thật", async () => {
  const { ScalpCore } = await import("../worker/scalp_core.js");
  const mk = (S, cfg = {}) => { const sent = [], core = Object.create(ScalpCore.prototype);
    core.io = { onHook: (h) => sent.push(h) }; core.hkStat = { last: {} }; core.S = { hk: {}, hkc: {}, pos: {}, ord: {}, seq: 1, cash: 0, ...S };
    core.cfg = { lv_on: true, lev: 20, hk_size: 7.5, hk_on: true, hk_max: 2, hk_gmax: 1, hk_w: 8, hk_h: 60, hk_stop: 0, hk_mk: 0, hk_mkS: 0, hk_mk15: 300, hk_ag: 0, hk_agX: 1, ...cfg };
    core.equity = () => 1000; core.used = () => 0; core.hkLv = () => ({ ad: false, lv: [1.25, 1.5] }); core.say = () => {}; core.note = () => {}; core.err = (m) => { throw new Error(m); }; core.dayRec = () => ({});
    return { core, sent, go() { const G = { grp: 0 }; core.hookPlace({ id: "ZK:F", t: "F", ask: 0.05 }, 1, [Date.now(), 0.05, 0, 0, 0, -1], -0.033, 331, 12.6, 1, Date.now(), null, G, core.hkPaperBlock({ id: "ZK:F" }, G)); } }; };
  for (const S of [{ pos: { "ZK:F": { strat: "sec" } } }, { pause: { kind: "day" } }, { pos: { "A:F": { strat: "hook" }, "B:F": { strat: "hook" } } }]) {
    const t = mk(S); t.go(); assert.equal(t.sent.length, 1, JSON.stringify(S)); assert.equal(Object.keys(t.core.S.hk).length, 0); assert.match(t.core.hkStat.last.why, /sàn thử/);
  }
  const off = mk({ pause: { kind: "day" } }, { lv_on: false }); off.go(); assert.equal(off.sent.length, 0, "tiền thật tắt → không gửi");
  const ok = mk({}); ok.go(); assert.equal(ok.sent.length, 1); assert.equal(Object.keys(ok.core.S.hk).length, 1, "không bị chặn → đặt cả lệnh ảo");
});
test("Định lượng: sàn thử tắt / hết vốn ảo mà tiền thật bật → lệnh 'bóng' gửi tiền thật, không ghi sổ sàn thử; đóng cũng gửi", async () => {
  const { QuantLab } = await import("../worker/quant.js");
  const sent = [], core = { cfg: { lv_on: true, lq_rsi2: true, q_rsi2: false }, S: { cash: 1000, q: { rsi2: { pos: {}, st: { n: 0, win: 0, pnl: 0, fee: 0, fund: 0, skip: 0 }, hist: [] } } },
    io: { onQuant: (x) => sent.push(x) }, say() {}, note() {}, err(m) { throw new Error(m); }, equity: () => 1000, used: () => 5000, M: { "ZK:F": { bid: 0.05, ask: 0.0501 } } };
  const Q = new QuantLab(core), B = core.S.q.rsi2;
  const P = Q.open("rsi2", B, [{ sym: "ZKUSDT", side: 1, w: 1 }], { why: "thử", sl: 0.04 });
  assert.ok(P?.ghost, "mở lệnh bóng"); assert.equal(sent[0]?.act, "open"); assert.equal(core.S.cash, 1000, "không trừ tiền ảo"); assert.equal(Q.margin(), 0, "không tính ký quỹ ảo");
  Q.close("rsi2", P, "SL"); assert.equal(sent[1]?.act, "close"); assert.equal(B.st.n, 0, "không ghi thống kê sàn thử"); assert.equal(Object.keys(B.pos).length, 0);
  core.cfg.lq_rsi2 = false; sent.length = 0;
  assert.equal(Q.open("rsi2", B, [{ sym: "ZKUSDT", side: 1, w: 1 }], { why: "thử" }), null, "cả hai sàn tắt → không mở"); assert.equal(sent.length, 0);
});
test("canh máy chủ riêng: im > 4 phút báo 1 lần, nhắc lại sau 1 giờ, có lại thì báo", async () => {
  const { vpsWatch } = await import("../worker/vpswatch.js");
  const T0 = Date.parse("2026-12-22T01:11:18Z"), D = { scalpstate: { updated_at: new Date(T0).toISOString() } }, sent = [];
  const env = { DB: { prepare: (q) => ({ bind: (...a) => ({ first: async () => (/scalpdown/.test(q) ? D.down || null : D.scalpstate), run: async () => { if (/^DELETE/.test(q)) delete D.down; else D.down = { value: a[1] }; } }) }) } };
  const go = (min) => vpsWatch(env, 1, T0 + min * 60e3, async (e, u, k, items) => { sent.push(items[0]); });
  assert.equal(await go(3), "ok"); assert.equal(sent.length, 0);
  assert.equal(await go(5), "alert"); assert.equal(await go(6), "down"); assert.equal(sent.length, 1); assert.match(sent[0].title, /08:11/); assert.equal(sent[0].sev, 3);
  assert.equal(await go(61), "alert"); assert.equal(await go(62), "down"); assert.equal(sent.length, 2);
  D.scalpstate.updated_at = new Date(T0 + 70 * 60e3).toISOString();
  assert.equal(await go(71), "up"); assert.equal(await go(72), "ok"); assert.equal(sent.length, 3); assert.match(sent[2].body, /08:11/);
});

test("quản trị: không tự khoá mình; người thường không xem được tình trạng hệ thống", async () => {
  const { admin } = await import("../functions/_lib/admin.js"), J = (x) => x.json(), RQ = (a, b) => ({ request: new Request("https://x/api/admin/" + a, b ? { method: "POST", body: JSON.stringify(b) } : {}), env: { DB: { prepare: (q) => ({ bind() { return this; }, first: async () => (/FROM users/.test(q) ? { id: 1, email: "a@b.c", status: "active", role: "admin", plan: "pro" } : null), all: async () => ({ results: [] }), run: async () => ({}) }) } } });
  assert.equal((await admin(RQ("health"), "health", { r: "user", u: 2 })).status, 403);
  const h = await J(await admin(RQ("health"), "health", { r: "admin", u: 1 })); assert.equal(h.bytes, 0); assert.deepEqual(h.attempts, []);
  const k = await admin(RQ("user", { id: 1, status: "disabled" }), "user", { r: "admin", u: 1 }); assert.notEqual(k.status, 200);
});
