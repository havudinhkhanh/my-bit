// 🛡️ Test header bảo mật (functions/_middleware.js) và chặn dò mật khẩu (functions/_lib/auth.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    return r.url.endsWith(".json") ? { ...r, importAttributes: { type: "json" }, format: "json" } : r;
  },
});
const MW = await import("../functions/_middleware.js");
const { auth } = await import("../functions/_lib/auth.js");

// D1 giả: bảng attempts (đếm lần sai) + users (không có ai → mọi lần đăng nhập đều sai)
function fakeDB() {
  const att = new Map();
  const stmt = (sql, a = []) => ({
    bind: (...x) => stmt(sql, x),
    async first() {
      if (/FROM attempts WHERE k = \?/.test(sql)) return att.get(a[0]) || null;
      return null;
    },
    async run() {
      if (/INSERT INTO attempts/.test(sql)) att.set(a[0], { k: a[0], n: a[1], first_at: a[2], until: a[3] });
      if (/DELETE FROM attempts/.test(sql)) att.delete(a[0]);
      return { meta: { changes: 1 } };
    },
    async all() { return { results: [] }; },
  });
  return { att, prepare: (sql) => stmt(sql), async batch() { return []; } };
}

const H = ["x-content-type-options", "x-frame-options", "content-security-policy", "referrer-policy"];
test("trang công khai (đăng nhập) có đủ header bảo mật", async () => {
  const res = await MW.onRequest({ request: new Request("https://example.test/login"), env: { DB: fakeDB(), SESSION_SECRET: "s" },
    next: async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }) });
  for (const h of H) assert.ok(res.headers.get(h), h);
  assert.match(res.headers.get("content-security-policy"), /frame-ancestors 'self'/);
  assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN");
});
test("chưa đăng nhập: chuyển sang /login và 401 cũng có header bảo mật", async () => {
  const env = { DB: fakeDB(), SESSION_SECRET: "s" }, next = async () => new Response("x");
  const a = await MW.onRequest({ request: new Request("https://example.test/", { headers: { accept: "text/html" } }), env, next });
  assert.equal(a.status, 302); assert.ok(a.headers.get("x-frame-options"));
  const b = await MW.onRequest({ request: new Request("https://example.test/data/market.json"), env, next });
  assert.equal(b.status, 401); assert.ok(b.headers.get("x-content-type-options"));
});
test("không ghi đè header trang đã tự đặt", async () => {
  const res = await MW.onRequest({ request: new Request("https://example.test/login"), env: { DB: fakeDB() },
    next: async () => new Response("x", { headers: { "referrer-policy": "no-referrer" } }) });
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
});

const login = (env, email, ip = "1.2.3.4") => auth({ request: new Request("https://example.test/api/auth/login", { method: "POST",
  headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify({ email, password: "sai-mat-khau" }) }), env }, "login");
test("sai mật khẩu 8 lần cùng 1 email → khoá email đó 15 phút", async () => {
  const env = { DB: fakeDB() };
  for (let i = 0; i < 8; i++) assert.equal((await login(env, "a@x.vn")).status, 401);
  assert.equal((await login(env, "a@x.vn")).status, 429);
  assert.equal((await login(env, "b@x.vn")).status, 401, "email khác chưa bị khoá");
});
test("1 máy dò 30 lần với nhiều email khác nhau → khoá máy đó", async () => {
  const env = { DB: fakeDB() };
  for (let i = 0; i < 30; i++) assert.equal((await login(env, `u${i}@x.vn`, "9.9.9.9")).status, 401);
  assert.equal((await login(env, "moi@x.vn", "9.9.9.9")).status, 429);
  assert.equal((await login(env, "moi@x.vn", "8.8.8.8")).status, 401, "máy khác vẫn thử được");
});
