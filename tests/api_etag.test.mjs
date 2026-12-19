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
  const rows = new Map();      // `${uid}|${key}` → { value, updated_at }
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    async first() {
      if (/FROM user_data WHERE user_id = \? AND key = \?/.test(sql)) return rows.get(`${args[0]}|${args[1]}`) || null;
      return null;
    },
    async run() { return { meta: { changes: 0 } }; },
    async all() { return { results: [] }; },
  });
  return { rows, prepare: (sql) => stmt(sql), async batch() { return []; } };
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
