// ⚡ Test tải dữ liệu riêng qua /api/<khoá>: gửi thẳng chuỗi đã lưu + ETag → chưa đổi thì 304 (functions/api/[[path]].js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    return r.url.endsWith(".json") ? { ...r, importAttributes: { type: "json" }, format: "json" } : r;
  },
});
const C = await import("../functions/_lib/core.js");
const API = await import("../functions/api/[[path]].js");

// D1 giả: chỉ đủ cho các câu lệnh đường GET dữ liệu riêng dùng tới
function fakeDB() {
  const reads = [], rows = new Map();      // `${uid}|${key}` → { value, updated_at }
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    async first() {
      reads.push(sql.startsWith("SELECT updated_at") ? "at" : args[1]);
      if (/FROM user_data WHERE user_id = \? AND key = \?/.test(sql)) return rows.get(`${args[0]}|${args[1]}`) || null;
      if (/scalpkey/.test(sql)) return { id: 3, role: "user", plan: "pro", plan_until: null, status: "active" };
      return null;
    },
    async run() { if (/^INSERT INTO user_data\(user_id, key, value, updated_at\) VALUES\(\?, \?, \?, \?\)/.test(sql)) rows.set(`${args[0]}|${args[1]}`, { value: args[2], updated_at: args[3] }); return { meta: { changes: 0 } }; },
    async all() { return { results: [] }; },
  });
  return { rows, reads, prepare: (sql) => stmt(sql), async batch() { return []; } };
}
const env = { SESSION_SECRET: "test-secret", DB: fakeDB() };
const user = { id: 3, role: "user", plan: "pro", plan_until: null, sv: 1 };
const cookie = (await C.makeCookie(env, user, "https://example.test/")).split(";")[0];
const get = (key, headers = {}) => API.onRequest({ request: new Request(`https://example.test/api/${key}`, { headers: { cookie, ...headers } }), env, params: { path: [key] } });

test("chưa có dữ liệu → trả mặc định, không ETag", async () => {
  const r = await get("portfolio");
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { holdings: [], cash: 0, capital: null });
  assert.equal(r.headers.get("etag"), null);
});
test("có dữ liệu → trả nguyên chuỗi đã lưu kèm ETag", async () => {
  const value = JSON.stringify({ at: "2026-12-19T07:00:00", big: "x".repeat(1000) });
  env.DB.rows.set("3|scalpstate", { value, updated_at: "2026-12-19T07:00:01.000Z" });
  const r = await get("scalpstate");
  assert.equal(r.status, 200);
  assert.equal(await r.text(), value);
  assert.match(r.headers.get("content-type"), /application\/json/);
  assert.ok(r.headers.get("etag"));
});
test("gửi lại ETag khi chưa đổi → 304 rỗng; Cloudflare đổi sang W/ vẫn nhận", async () => {
  const tag = (await get("scalpstate")).headers.get("etag");
  for (const h of [tag, `W/${tag}`, `"khac", ${tag}`]) {
    const r = await get("scalpstate", { "if-none-match": h });
    assert.equal(r.status, 304, h); assert.equal(await r.text(), "");
  }
});
test("dữ liệu vừa ghi mới → ETag cũ không còn khớp, trả bản mới", async () => {
  const tag = (await get("scalpstate")).headers.get("etag");
  env.DB.rows.set("3|scalpstate", { value: '{"at":"2026-12-19T07:00:11"}', updated_at: "2026-12-19T07:00:11.000Z" });
  const r = await get("scalpstate", { "if-none-match": tag });
  assert.equal(r.status, 200); assert.equal((await r.json()).at, "2026-12-19T07:00:11");
});
test("ETag của người này không dùng được cho người khác", async () => {
  env.DB.rows.set("4|scalpstate", { value: '{"at":"b"}', updated_at: "2026-12-19T07:00:11.000Z" });
  const tag = (await get("scalpstate")).headers.get("etag");
  const u4 = (await C.makeCookie(env, { ...user, id: 4 }, "https://example.test/")).split(";")[0];
  const r = await API.onRequest({ request: new Request("https://example.test/api/scalpstate", { headers: { cookie: u4, "if-none-match": tag } }), env, params: { path: ["scalpstate"] } });
  assert.equal(r.status, 200); assert.equal((await r.json()).at, "b");
});
test("bản gọn scalpbrief: có ETag, chưa đổi thì 304", async () => {
  env.DB.rows.set("3|scalpstate", { value: JSON.stringify({ at: "2026-12-19T07:01:00", eq: 100, trades: [] }), updated_at: "2026-12-19T07:01:00.000Z" });
  const r1 = await get("scalpbrief");
  assert.equal(r1.status, 200); assert.equal((await r1.json()).at, "2026-12-19T07:01:00");
  const tag = r1.headers.get("etag"); assert.ok(tag);
  assert.equal((await get("scalpbrief", { "if-none-match": tag })).status, 304);
});
test("khoá lạ vẫn bị chặn; chưa đăng nhập vẫn 401", async () => {
  assert.equal((await get("khong-co-khoa-nay")).status, 404);
  const r = await API.onRequest({ request: new Request("https://example.test/api/scalpstate"), env, params: { path: ["scalpstate"] } });
  assert.equal(r.status, 401);
});

// ---------------------------------------------------------------- 24/12: giảm tải xử lý (web chạm trần 10 ms của Cloudflare → lỗi 503)
const { briefOf, alertOf } = await import("../functions/_lib/brief.js");
const X = { at: "2026-12-24T08:00:00", where: "vps", eq: 1000, start: 1000, sys: { ver: "abc", canUpd: true }, trades: [], live: { on: true, env: "live", ev: [], xl: { FIGHTUSDT: { x: 0.02, t: "2026-12-24T07:00:00", sd: -1 } }, man: { env: "live", pos: [{ sym: "FIGHTUSDT", amt: -10, ep: 0.03, mk: 0.025, liq: 0.06, up: 0.05, lev: 1, mt: "iso", t1: 1 }], ord: {}, lk: {} }, st: { bal: 50 } }, note: "chữ có\nxuống dòng – tiếng Việt" };
const post = (body, ct) => API.onRequest({ request: new Request("https://example.test/api/scalp-runner", { method: "POST", headers: { authorization: `Bearer ${"a".repeat(64)}`, "content-type": ct }, body }), env, params: { path: ["scalp-runner"] }, waitUntil() {} });
const frame = (o) => { const st = JSON.stringify(o); return JSON.stringify({ len: st.length, act: { n: 1, src: "live" }, al: alertOf(o), lite: briefOf(o) }) + "\n" + st; };
test("chưa đổi → chỉ hỏi giờ ghi, không đọc khối lớn", async () => {
  const tag = (await get("scalpstate")).headers.get("etag"); env.DB.reads.length = 0;
  assert.equal((await get("scalpstate", { "if-none-match": tag })).status, 304); assert.ok(!env.DB.reads.includes("scalpstate"), env.DB.reads.join());
});
test("máy chủ bot gửi kèm bản gọn: khối lớn lưu nguyên vẹn, bản gọn đọc thẳng và giống hệt bản web tự dựng", async () => {
  const r = await post(frame(X), "application/x-mybit-state"); assert.equal(r.status, 200, await r.clone().text());
  assert.equal(await (await get("scalpstate")).text(), JSON.stringify(X)); env.DB.reads.length = 0;
  const b = await (await get("scalpbrief")).json(); assert.ok(!env.DB.reads.includes("scalpstate"), "không mở khối lớn");
  assert.deepEqual(b, JSON.parse(JSON.stringify(briefOf(X)))); assert.equal(b.live.man[0].sym, "FIGHTUSDT"); assert.equal(b.live.xl.FIGHTUSDT.x, 0.02); assert.equal(b.srv.ver, "abc");
});
test("gửi đứt giữa chừng → từ chối, bản tốt đang có không bị đè", async () => {
  const f = frame(X); for (const bad of [f.slice(0, -5), "x" + f, f.replace("\n", " ")]) assert.equal((await post(bad, "application/x-mybit-state")).status, 400);
  assert.equal(await (await get("scalpstate")).text(), JSON.stringify(X));
});
test("máy chủ bản cũ (gửi 1 khối JSON) vẫn dùng được, bản gọn cũ không che bản mới", async () => {
  await new Promise((r) => setTimeout(r, 5)); const Y = { ...X, at: "2026-12-24T08:05:00", eq: 1234 };
  assert.equal((await post(JSON.stringify(Y), "application/json")).status, 200);
  const b = await (await get("scalpbrief")).json(); assert.equal(b.at, Y.at); assert.equal(b.paper.eq, 1234);
});
