// 📊 /api/nightreport: cổng đọc báo cáo tối cho lịch của Claude (functions/api/[[path]].js → nightReport).
//    Chưa đặt khoá NIGHT_REPORT_TOKEN → tắt hẳn (404); sai / thiếu khoá → 401; đúng khoá → báo cáo của tài khoản quản trị, không lưu đệm.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    return r.url.endsWith(".json") ? { ...r, importAttributes: { type: "json" }, format: "json" } : r;
  },
});
const API = await import("../functions/api/[[path]].js");

const REP = { last: { d: "2026-12-23", n: 3, pnl: 1.5, text: "Báo cáo tối 23/12: 24 giờ qua có 3 lệnh" }, hist: [{ d: "2026-12-23", n: 3, pnl: 1.5 }] };
function fakeDB(stored) {
  const stmt = (sql) => ({
    bind: () => stmt(sql),
    async first() { return /key = 'nightrep'/.test(sql) && stored ? { value: JSON.stringify(stored) } : null; },
    async run() { return { meta: { changes: 0 } }; },
    async all() { return { results: [] }; },
  });
  return { prepare: (sql) => stmt(sql), async batch() { return []; } };
}
const TOK = "a".repeat(40);
const call = (env, q = "", init = {}) => API.onRequest({ request: new Request(`https://example.test/api/nightreport${q}`, init), env, params: { path: ["nightreport"] } });

test("chưa đặt khoá (hoặc khoá ngắn) → cổng tắt, 404", async () => {
  assert.equal((await call({ SESSION_SECRET: "s", DB: fakeDB(REP) }, `?k=${TOK}`)).status, 404);
  assert.equal((await call({ SESSION_SECRET: "s", DB: fakeDB(REP), NIGHT_REPORT_TOKEN: "ngan" }, "?k=ngan")).status, 404);
});
test("thiếu hoặc sai khoá → 401, không lộ báo cáo", async () => {
  const env = { SESSION_SECRET: "s", DB: fakeDB(REP), NIGHT_REPORT_TOKEN: TOK };
  for (const q of ["", "?k=", `?k=${"b".repeat(40)}`, `?k=${TOK}x`]) {
    const r = await call(env, q);
    assert.equal(r.status, 401, q); assert.doesNotMatch(await r.text(), /Báo cáo tối/);
  }
});
test("đúng khoá → JSON báo cáo gần nhất + lịch sử, không lưu đệm", async () => {
  const env = { SESSION_SECRET: "s", DB: fakeDB(REP), NIGHT_REPORT_TOKEN: TOK };
  const r = await call(env, `?k=${TOK}`);
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store");
  const j = await r.json(); assert.equal(j.d, "2026-12-23"); assert.equal(j.pnl, 1.5); assert.equal(j.hist.length, 1);
  const b = await call(env, "", { headers: { authorization: `Bearer ${TOK}` } });
  assert.equal(b.status, 200);
});
test("fmt=text → đúng chữ báo cáo", async () => {
  const r = await call({ SESSION_SECRET: "s", DB: fakeDB(REP), NIGHT_REPORT_TOKEN: TOK }, `?k=${TOK}&fmt=text`);
  assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /text\/plain/); assert.equal(await r.text(), REP.last.text);
});
test("chưa có báo cáo → 404; chỉ nhận GET", async () => {
  assert.equal((await call({ SESSION_SECRET: "s", DB: fakeDB(null), NIGHT_REPORT_TOKEN: TOK }, `?k=${TOK}`)).status, 404);
  assert.equal((await call({ SESSION_SECRET: "s", DB: fakeDB(REP), NIGHT_REPORT_TOKEN: TOK }, `?k=${TOK}`, { method: "POST" })).status, 405);
});
