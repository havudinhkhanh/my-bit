// Cloudflare Pages Function: API của MyBit.
// Nhiều người dùng (khi đã gắn D1 "DB"): tài khoản, dữ liệu riêng từng người, thông báo, đẩy, quản trị.
// Chế độ cũ (chưa gắn D1): một chủ sở hữu, đăng nhập qua Cloudflare Access, dữ liệu trong Workers KV.
import { admin } from "../_lib/admin.js";
import { auth } from "../_lib/auth.js";
import { liveLoosen, sudoNeed } from "../_lib/mfa.js";
import { notifyNow } from "../_lib/push.js";
import {
  can, ensureSchema, err, getSession, json, limits, nowIso, sameOrigin, scalpPause, sha256Hex, USER_KEYS, vapidPublic, withCookie,
} from "../_lib/core.js";

// ---------------------------------------------------------------- chế độ cũ (một chủ sở hữu)
const KEYS = new Set(["portfolio", "assumptions", "groups", "profile", "journal", "watchlist", "views", "ui", "peermap"]);
function legacyAuthorized(request, env) {
  const email = (request.headers.get("cf-access-authenticated-user-email") || "").toLowerCase();
  if (!email) return false;
  const owners = String(env.OWNER_EMAIL || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  return owners.length === 0 || owners.includes(email);
}
async function ghRun(env) {
  if (!env.GH_TOKEN || !env.GH_REPO) return err("Chưa cài GH_TOKEN / GH_REPO");
  const r = await fetch(`https://api.github.com/repos/${env.GH_REPO}/actions/workflows/update.yml/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "my-bit" },
    body: JSON.stringify({ ref: "main" }),
  });
  return json({ ok: r.status === 204, status: r.status }, r.status === 204 ? 200 : 502);
}
async function legacy({ request, env }, key) {
  if (key === "auth") {
    // trang web hỏi "tôi là ai": chế độ cũ = chủ sở hữu, đủ mọi tính năng
    const email = (request.headers.get("cf-access-authenticated-user-email") || "").toLowerCase();
    return json({ legacy: true, me: { id: 0, email, name: "", role: "admin", plan: "pro", eff_plan: "pro", features: ["*"], limits: {} } });
  }
  if (!legacyAuthorized(request, env)) return err("Chưa đăng nhập qua Cloudflare Access", 401);
  if (!env.MYBIT_KV) return err("Chưa gắn Workers KV (MYBIT_KV)", 500);
  if (key === "run" && request.method === "POST") return ghRun(env);
  if (key === "intraday") {
    if (request.method !== "GET") return err("Chỉ đọc", 405);
    const v = await env.MYBIT_KV.get("intraday");
    return json(v ? JSON.parse(v) : { ok: false });
  }
  if (key === "notifications") return json({ items: [], unread: 0, legacy: true });
  if (!KEYS.has(key)) return err("Không có API này", 404);
  if (request.method === "GET") {
    const v = await env.MYBIT_KV.get(key);
    return json(v ? JSON.parse(v) : (key === "portfolio" ? { holdings: [], cash: 0, capital: null } : {}));
  }
  if (request.method === "PUT") {
    let body;
    try { body = await request.json(); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    const text = JSON.stringify(body);
    if (text.length > 200000) return err("Dữ liệu quá lớn", 413);
    await env.MYBIT_KV.put(key, text);
    return json({ ok: true });
  }
  return err("Phương thức không hỗ trợ", 405);
}

// ---------------------------------------------------------------- nhiều người dùng
async function getData(env, uid, key) {
  const r = await env.DB.prepare("SELECT value FROM user_data WHERE user_id = ? AND key = ?").bind(uid, key).first();
  return r ? JSON.parse(r.value) : null;
}
// ⚡ dữ liệu riêng gửi thẳng chuỗi đã lưu (không JSON.parse rồi JSON.stringify lại – scalpstate / sổ lệnh tới ~1,5–1,9 MB tốn CPU Worker mỗi lần)
//    + ETag theo lúc ghi: trang gửi lại If-None-Match → chưa đổi thì trả 304 rỗng. Trang Bot Phản Xạ hỏi scalpstate 3–5 giây/lần
//    trong khi máy chủ riêng ~10 giây mới ghi 1 lần → phần lớn lần hỏi không còn phải tải lại cả khối.
async function getRow(env, uid, key) {
  return await env.DB.prepare("SELECT value, updated_at FROM user_data WHERE user_id = ? AND key = ?").bind(uid, key).first();
}
const etagOf = (uid, key, at) => `"${uid}.${key}.${String(at).replace(/[^0-9A-Za-z:.-]/g, "")}"`;
// Cloudflare nén JSON có thể đổi ETag thành dạng yếu W/"…" → so sánh bỏ tiền tố W/
const notModified = (request, tag) => (request.headers.get("if-none-match") || "").split(",").some((t) => t.trim().replace(/^W\//, "") === tag);
const notMod = (tag) => new Response(null, { status: 304, headers: { etag: tag, "cache-control": "no-store" } });
async function putData(env, uid, key, text) {
  await env.DB.prepare("INSERT INTO user_data(user_id, key, value, updated_at) VALUES(?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(uid, key, text, nowIso()).run();
}
function checkLimits(key, body, lim) {
  if (key === "portfolio") {
    const n = (body.holdings || []).filter((h) => h && h.symbol).length;
    if (lim.holdings && n > lim.holdings) return `Gói hiện tại cho tối đa ${lim.holdings} mã trong danh mục`;
  }
  if (key === "watchlist") {
    const it = (body.items || []).filter((x) => x && x.symbol);
    if (lim.watch && it.length > lim.watch) return `Gói hiện tại cho tối đa ${lim.watch} mã theo dõi`;
    const na = it.reduce((s, x) => s + (x.alerts || []).filter((a) => a.active !== false).length, 0);
    if (lim.alerts && na > lim.alerts) return `Gói hiện tại cho tối đa ${lim.alerts} cảnh báo giá đang bật`;
  }
  return null;
}

// ---------------------------------------------------------------- cổng cho bot Phản Xạ chạy ở MÁY CHỦ RIÊNG (VPS)
// Xác thực bằng khoá riêng anh tạo trên trang (chỉ lưu mã băm SHA-256 trong D1 – khoá thật chỉ nằm trên VPS).
// GET  → thiết lập bot Phản Xạ của chủ khoá;  POST → ghi trạng thái bot (scalpstate). Không đọc / ghi được gì khác.
const RUNNER_AUTH = new Map();
// 🔔 BÁO ĐỘNG LỆNH TAY: mỗi lần máy chủ bot gửi trạng thái lên (~10 giây), xem các lệnh tay đang mở trên Binance:
//   • giá còn cách thanh lý dưới X% (cài, mặc định 20%) – báo, và báo lần nữa khi dưới X/2
//   • lỗ tạm tính vượt mỗi mốc Y% tài khoản futures (mặc định 5% → 5%, 10%, 15%…)
//   Mỗi mốc chỉ báo 1 lần cho mỗi lệnh (khoá thông báo gắn lúc mở lệnh). Cài đặt ở khoá manalert (trang đọc / ghi), đọc lại tối đa mỗi phút.
const MA_CFG = new Map(), MA_SENT = new Map();
const vnN = (v, d) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace(".", ",");
async function manAlerts(env, u, plan, st) {
  const L = st && st.live, man = L && L.man;
  if (!man || !Array.isArray(man.pos) || !man.pos.length || (L.env && man.env && L.env !== man.env)) return;
  let c = MA_CFG.get(u.id);
  if (!c || Date.now() - c.at > 60e3) { c = { at: Date.now(), v: (await getData(env, u.id, "manalert")) || {} }; MA_CFG.set(u.id, c); }
  const v = c.v || {}, A = { on: v.on !== false, liq: Math.min(50, Math.max(2, +v.liq || 20)), loss: Math.min(50, Math.max(1, +v.loss || 5)), off: v.off || {} };
  if (!A.on) return;
  const ev = man.env || L.env || "live", eq = +((L.wal && L.wal[ev] && L.wal[ev].fut && L.wal[ev].fut.margin) ?? (L.st && L.st.bal)) || 0, items = [];
  const sent = MA_SENT.get(u.id) || new Set(); MA_SENT.set(u.id, sent);
  for (const p of man.pos) {
    if (!p || p.bot || A.off[p.sym] || !(Math.abs(p.amt) > 0)) continue;
    const id = String(p.t1 || p.ep), coin = String(p.sym).replace(/USDT$/, ""), side = p.amt > 0 ? "Long" : "Short", tag = ev === "live" ? "" : " (Demo)";
    if (p.liq > 0 && p.mk > 0) {
      const d = Math.abs(p.liq / p.mk - 1) * 100;
      const b = d < A.liq / 2 ? A.liq / 2 : d < A.liq ? A.liq : 0;      // chỉ báo mốc nặng nhất vừa chạm (nhảy qua cả 2 mốc thì 1 thông báo)
      if (b && b < A.liq) sent.add(`sc:mal:${p.sym}:${id}:liq${A.liq}`);
      if (b) items.push({ key: `sc:mal:${p.sym}:${id}:liq${b}`, sev: b < A.liq ? 3 : 2, sym: coin, url: "#/bot/scalp",
        title: `⚠ ${coin} ${side} còn cách thanh lý ${vnN(d, 1)}%${tag}`,
        body: `Giá ${p.mk} · thanh lý ${p.liq} · ${p.mt === "iso" ? `ký quỹ cô lập x${p.lev || 1}: chạm là mất ký quỹ của lệnh (~$${vnN(Math.abs(p.amt) * p.ep / Math.max(1, p.lev || 1), 2)})` : "ký quỹ chéo: chạm là mất gần hết số dư futures"}.` });
    }
    if (eq > 0 && p.up < 0) {
      const lp = -p.up / eq * 100, k = Math.floor(lp / A.loss);
      for (let j = 1; j < k; j++) sent.add(`sc:mal:${p.sym}:${id}:loss${A.loss}x${j}`);      // lỗ giảm bớt rồi tăng lại không báo lại mốc thấp hơn mốc đã báo
      if (k >= 1) items.push({ key: `sc:mal:${p.sym}:${id}:loss${A.loss}x${k}`, sev: 2, sym: coin, url: "#/bot/scalp",
        title: `📉 ${coin} ${side} đang lỗ ${vnN(lp, 1)}% tài khoản${tag}`, body: `Lỗ tạm tính $${vnN(-p.up, 2)} trên tài sản futures $${vnN(eq, 2)} · báo ở mỗi mốc ${A.loss}%.` });
    }
  }
  const fresh = items.filter((x) => !sent.has(x.key)); if (!fresh.length) return;
  fresh.forEach((x) => sent.add(x.key)); if (sent.size > 500) sent.clear();
  const out = can({ r: u.role, p: plan }, "notify_push") ? fresh : fresh.map((x) => ({ ...x, sev: Math.min(x.sev, 0) }));      // gói không có báo đẩy: chỉ ghi chuông
  await notifyNow(env, u.id, "scalp", out);
}
async function scalpRunner({ request, env }, sub) {
  const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!/^[0-9a-f]{64}$/.test(key)) return err("Thiếu hoặc sai khoá máy chủ riêng", 401);
  const h = await sha256Hex(key);
  // nhớ kết quả xác thực 5 phút trong bộ nhớ (máy chủ bot gọi lên vài lần mỗi 10 giây – không cần hỏi D1 mỗi lần)
  const hit = RUNNER_AUTH.get(h); let u = hit && Date.now() - hit.at < 300e3 ? hit.u : null;
  if (!u) { u = await env.DB.prepare("SELECT d.user_id AS id, u.role, u.plan, u.plan_until, u.status FROM user_data d JOIN users u ON u.id = d.user_id WHERE d.key = 'scalpkey' AND json_extract(d.value, '$.h') = ?").bind(h).first(); if (u) { RUNNER_AUTH.set(h, { u, at: Date.now() }); if (RUNNER_AUTH.size > 50) RUNNER_AUTH.delete(RUNNER_AUTH.keys().next().value); } }
  if (!u || u.status !== "active") return err("Khoá không hợp lệ hoặc đã bị thay", 401);
  const p = u.plan_until && u.plan_until < nowIso().slice(0, 10) ? "free" : u.plan;
  if (!can({ r: u.role, p }, "bot")) return err("Bot Phản Xạ dành cho gói Pro", 402);
  if (sub === "lab") {     // 🔬 danh mục mục tiêu của phòng thử nghiệm cho máy chủ riêng. Tệp tĩnh /lab_targets.json nằm SAU cổng đăng nhập nên máy chủ đọc thẳng bị 401
    // → từ 27/11 tới 15/12/2026 các công tắc 🔬 (sàn thử lẫn tiền thật) chưa từng chạy. Ở đây đọc tệp tĩnh qua ASSETS, xác thực bằng khoá máy chủ riêng như các cổng khác.
    if (request.method !== "GET") return err("Phương thức không hỗ trợ", 405);
    if (!env.ASSETS) return err("Không đọc được tệp tĩnh", 500);
    const r = await env.ASSETS.fetch(new Request(new URL("/lab_targets.json", request.url).toString()));
    if (!r.ok) return err("Chưa có danh mục phòng thử nghiệm", 404);
    return new Response(await r.text(), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
  if (sub === "notify") {    // thông báo từ bot Phản Xạ: ghi chuông + đẩy ngay tới điện thoại
    if (request.method !== "POST") return err("Phương thức không hỗ trợ", 405);
    let j; try { j = await request.json(); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    const items = (j.items || []).filter((x) => x && x.key && x.title).slice(0, 20).map((x) => ({ key: "sc:" + String(x.key).slice(0, 180), sev: Math.max(0, Math.min(3, +x.sev || 0)), title: x.title, body: x.body, url: x.url || "#/bot/scalp", sym: x.sym || null, ...(x.np ? { np: 1 } : {}), ...(x.grp ? { grp: String(x.grp).slice(0, 80) } : {}) }));
    const items2 = can({ r: u.role, p }, "notify_push") ? items : items.map((x) => ({ ...x, sev: Math.min(x.sev, 0) }));
    const n = Number(j.act?.n);      // số lệnh đang chờ + đang mở → số trên biểu tượng app
    return json({ ok: true, n: await notifyNow(env, u.id, "scalp", items2, Number.isFinite(n) && n >= 0 ? { badge: Math.min(99, Math.round(n)) } : {}) });
  }
  if (sub === "px") {        // bảng giá Binance thật cho các bot phút (Binance chặn Cloudflare) – chỉ máy chủ của quản trị viên được ghi
    if (u.role !== "admin") return err("Chỉ máy chủ của quản trị viên được chuyển tiếp giá", 403);
    if (request.method !== "POST") return err("Phương thức không hỗ trợ", 405);
    const t = await request.text(); if (t.length > 400000) return err("Quá lớn", 413);
    let j; try { j = JSON.parse(t); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    if (!j || typeof j.px !== "object") return err("Thiếu bảng giá");
    await env.DB.prepare("INSERT INTO config(key, value) VALUES('px_relay', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify({ at: nowIso(), n: Object.keys(j.px).length, px: j.px })).run();
    return json({ ok: true });
  }
  if (sub === "days") {       // kết quả theo ngày (sàn thử / Demo / thật) – trang "Kết quả theo ngày" đọc
    if (request.method !== "POST") return err("Phương thức không hỗ trợ", 405);
    const t = await request.text(); if (t.length > 1900000) return err("Quá lớn", 413);
    try { JSON.parse(t); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    await putData(env, u.id, "scalpdays", t); return json({ ok: true });
  }
  if (sub === "ledger") {     // 📒 sổ giao dịch đầy đủ mọi lệnh đã đóng – trang "Sổ lệnh & bài học" đọc (khoá scalpledger)
    if (request.method !== "POST") return err("Phương thức không hỗ trợ", 405);
    const t = await request.text(); if (t.length > 1900000) return err("Quá lớn", 413);
    let j; try { j = JSON.parse(t); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    if (!Array.isArray(j?.rows)) return err("Thiếu danh sách lệnh");
    await putData(env, u.id, "scalpledger", t); return json({ ok: true, n: j.rows.length });
  }
  if (sub === "cmd") {        // ✋ lệnh tay từ trang (đóng lệnh / vào ngay) – máy chủ riêng hỏi kiểu "chờ dài": trả ngay khi có lệnh mới, tối đa chờ 20 giây → nhanh ~1 giây, rất ít yêu cầu
    if (request.method !== "GET") return err("Phương thức không hỗ trợ", 405);
    const after = new URL(request.url).searchParams.get("after") || "";
    for (let i = 0; i < 20; i++) {
      const r = await env.DB.prepare("SELECT value, updated_at FROM user_data WHERE user_id = ? AND key = 'scalpcmd'").bind(u.id).first();
      if (r && r.updated_at > after) { let v = null; try { v = JSON.parse(r.value); } catch (e) { /* bỏ qua */ } return json({ at: r.updated_at, cmd: v }); }
      await new Promise((res) => setTimeout(res, 1000));
    }
    return json({ at: null });
  }
  if (sub === "brain") {      // bộ nhớ học dùng chung (bot khác / máy khác / lúc giao dịch thật nạp lại được)
    if (request.method === "GET") return json(await getData(env, u.id, "scalpbrain"));
    if (request.method === "POST") { const t = await request.text(); if (t.length > 1900000) return err("Bộ nhớ học quá lớn", 413); try { JSON.parse(t); } catch (e) { return err("Dữ liệu không hợp lệ"); } await putData(env, u.id, "scalpbrain", t); return json({ ok: true }); }
    return err("Phương thức không hỗ trợ", 405);
  }
  if (request.method === "GET") return json({ uid: u.id, cfg: scalpPause(await getData(env, u.id, "scalp")) });
  if (request.method === "POST") {
    const text = await request.text();
    if (text.length > 1500000) return err("Dữ liệu quá lớn", 413);
    let st; try { st = JSON.parse(text); } catch (e) { return err("Dữ liệu không hợp lệ"); }
    await putData(env, u.id, "scalpstate", text);
    try { await manAlerts(env, u, p, st); } catch (e) { console.log("manAlerts", e.message); }
    // bản tóm tắt nhỏ số lệnh đang chờ / đang mở – chuông đọc mỗi phút để cập nhật số trên biểu tượng app (chỉ ghi khi số đổi)
    if (st && st.act && typeof st.act === "object") {
      const a = JSON.stringify({ n: +st.act.n || 0, paper: +st.act.paper || 0, lw: +st.act.lw || 0, lo: +st.act.lo || 0, src: String(st.act.src || "").slice(0, 8) });
      await env.DB.prepare("INSERT INTO user_data(user_id, key, value, updated_at) VALUES(?, 'scalpact', ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at WHERE user_data.value IS NOT excluded.value OR user_data.updated_at < ?")
        .bind(u.id, a, nowIso(), new Date(Date.now() - 300e3).toISOString()).run();
    }
    return json({ ok: true });
  }
  return err("Phương thức không hỗ trợ", 405);
}

// 📊 báo cáo tối (app/nightreport.py dựng lúc 20:45 giờ VN) cho lịch "Báo cáo tối" của Claude – không cần đăng nhập, chỉ cần khoá riêng:
//    NIGHT_REPORT_TOKEN = biến bí mật trên Cloudflare Pages (≥ 32 ký tự). Chưa đặt khoá = cổng này tắt hẳn (404). Chỉ đọc báo cáo của tài khoản quản trị.
//    GET /api/nightreport?k=<khoá>            → JSON (báo cáo gần nhất + lời/lỗ 30 ngày gần đây)
//    GET /api/nightreport?k=<khoá>&fmt=text   → chữ thường (đúng bản đã gửi lên chuông)
//    GET /api/nightreport?k=<khoá>&d=YYYY-MM-DD → báo cáo một tối cũ trong nhật ký
async function nightReport({ request, env }) {
  if (request.method !== "GET") return err("Chỉ đọc", 405);
  const want = String(env.NIGHT_REPORT_TOKEN || "");
  if (want.length < 32) return err("Không có", 404);
  const url = new URL(request.url), got = url.searchParams.get("k") || (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const [a, b] = await Promise.all([sha256Hex(got), sha256Hex(want)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);      // so sánh thời gian hằng
  if (!got || d) return err("Sai khoá", 401);
  const r = await env.DB.prepare("SELECT d.value FROM user_data d JOIN users u ON u.id = d.user_id WHERE u.role = 'admin' AND d.key = 'nightrep' ORDER BY d.updated_at DESC LIMIT 1").first();
  let v = null; try { v = r?.value ? JSON.parse(r.value) : null; } catch (e) { v = null; }
  if (!v?.last) return err("Chưa có báo cáo", 404);
  const day = url.searchParams.get("d");      // ?d=YYYY-MM-DD: báo cáo một tối cũ trong nhật ký
  const rep = !day ? v.last : v.last.d === day ? v.last : (v.reps || []).find((x) => x.d === day);
  if (!rep) return err("Không có báo cáo ngày này", 404);
  const h = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  if (url.searchParams.get("fmt") === "text") return new Response(rep.text || "", { headers: { ...h, "content-type": "text/plain; charset=utf-8" } });
  return json({ ...rep, hist: v.hist || [] }, 200, h);
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const [key, sub] = parts;
  if (!env.DB) return legacy(ctx, key);
  await ensureSchema(env);
  if (key === "scalp-runner") return scalpRunner(ctx, sub);
  if (key === "nightreport") return nightReport(ctx);
  if (request.method !== "GET" && !sameOrigin(request)) return err("Sai nguồn gửi", 403);
  if (key === "auth") return auth(ctx, sub);

  const s = await getSession(request, env);
  if (!s) return err("Chưa đăng nhập", 401);
  const ses = s.ses, uid = ses.u, m = request.method;
  const out = async () => {
    if (key === "admin") return admin(ctx, sub, ses);
    if (key === "run" && m === "POST") return ses.r === "admin" ? ghRun(env) : err("Chỉ quản trị viên", 403);

    if (key === "personal" && m === "GET") {
      const [p, l, w] = await Promise.all([getData(env, uid, "_personal"), getData(env, uid, "_live"), getData(env, uid, "_weekly")]);
      return json({ personal: p, live: l, weekly: can(ses, "weekly") ? w : null });
    }
    if (key === "intraday" && m === "GET") {
      if (!can(ses, "live")) return err("Tính năng của gói Pro", 402, { feature: "live" });
      const [v, l] = await Promise.all([env.MYBIT_KV ? env.MYBIT_KV.get("intraday") : null, getData(env, uid, "_live")]);
      const o = v ? JSON.parse(v) : { ok: false };
      o.personal = l && o.date && l.date === o.date ? l.items || [] : [];
      return json(o);
    }
    if (key === "notifications") {
      if (m === "GET") {
        const url = new URL(request.url);
        const before = Number(url.searchParams.get("before") || 0) || 1e15, limit = Math.min(100, Number(url.searchParams.get("limit") || 40));
        const unread = (await env.DB.prepare("SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL").bind(uid).first()).n;
        if (sub === "count") {
          // kèm số lệnh bot đang chờ + đang mở (cho số trên biểu tượng app); máy chủ bot im > 15 phút → coi như không có
          const a = await env.DB.prepare("SELECT value, updated_at FROM user_data WHERE user_id = ? AND key = 'scalpact'").bind(uid).first();
          let act = null; try { if (a && Date.now() - Date.parse(a.updated_at) < 900e3) act = JSON.parse(a.value); } catch (e) { /* bỏ qua */ }
          // ⚡ ?after=<id>: kèm thông báo MỚI sau mốc trang đã thấy (tối đa 6) → banner hiện ngay, không cần gọi thêm danh sách
          const af = Number(new URL(request.url).searchParams.get("after") || 0);
          const items = af > 0 ? (await env.DB.prepare("SELECT id, key, kind, sev, title, body, url, sym, created_at, read_at FROM notifications WHERE user_id = ? AND id > ? ORDER BY id DESC LIMIT 6").bind(uid, af).all()).results || [] : undefined;
          return json({ unread, act, ...(items ? { items } : {}) });
        }
        const { results } = await env.DB.prepare("SELECT id, key, kind, sev, title, body, url, sym, created_at, read_at FROM notifications WHERE user_id = ? AND id < ? ORDER BY id DESC LIMIT ?")
          .bind(uid, before, limit).all();
        return json({ items: results, unread });
      }
      if (m === "POST" && sub === "read") {
        let b = {};
        try { b = await request.json(); } catch (e) { /* rỗng */ }
        if (b.all) await env.DB.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").bind(nowIso(), uid).run();
        else for (const id of (b.ids || []).slice(0, 200)) await env.DB.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND id = ? AND read_at IS NULL").bind(nowIso(), uid, Number(id)).run();
        // bấm vào thông báo trên điện thoại (máy dịch vụ gửi khoá, không có id) → đánh dấu đã đọc theo khoá
        for (const k of (b.keys || []).slice(0, 20)) await env.DB.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND key = ? AND read_at IS NULL").bind(nowIso(), uid, String(k).slice(0, 200)).run();
        return json({ ok: true });
      }
      if (m === "POST" && sub === "unread") {      // đánh dấu CHƯA đọc lại
        let b = {};
        try { b = await request.json(); } catch (e) { /* rỗng */ }
        for (const id of (b.ids || []).slice(0, 200)) await env.DB.prepare("UPDATE notifications SET read_at = NULL WHERE user_id = ? AND id = ?").bind(uid, Number(id)).run();
        return json({ ok: true });
      }
      if (m === "DELETE") {
        await env.DB.prepare("DELETE FROM notifications WHERE user_id = ? AND read_at IS NOT NULL").bind(uid).run();
        return json({ ok: true });
      }
    }
    if (key === "push") {
      if (sub === "key" && m === "GET") return json({ key: await vapidPublic(env) });
      let b = {};
      try { b = await request.json(); } catch (e) { /* rỗng */ }
      if (sub === "subscribe" && m === "POST") {
        if (!can(ses, "notify_push")) return err("Thông báo đẩy là tính năng của gói Pro", 402, { feature: "notify_push" });
        const ep = String(b.endpoint || ""), k = b.keys || {};
        if (!/^https:\/\//.test(ep) || !k.p256dh || !k.auth) return err("Đăng ký đẩy không hợp lệ");
        await env.DB.prepare(`INSERT INTO push_subs(user_id, endpoint, p256dh, auth, ua, created_at) VALUES(?, ?, ?, ?, ?, ?)
                              ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, fails = 0`)
          .bind(uid, ep, k.p256dh, k.auth, (request.headers.get("user-agent") || "").slice(0, 200), nowIso()).run();
        return json({ ok: true });
      }
      if (sub === "unsubscribe" && m === "POST") {
        await env.DB.prepare("DELETE FROM push_subs WHERE user_id = ? AND endpoint = ?").bind(uid, String(b.endpoint || "")).run();
        return json({ ok: true });
      }
      if (sub === "list" && m === "GET") {
        const { results } = await env.DB.prepare("SELECT id, ua, created_at, last_ok, fails FROM push_subs WHERE user_id = ?").bind(uid).all();
        return json({ subs: results });
      }
    }
    // cầu nối tới Binance khi trình duyệt không gọi thẳng được: chỉ chuyển tiếp yêu cầu ĐÃ KÝ sẵn từ trình duyệt,
    // không nhận / không lưu Secret Key; chỉ cho các đường dẫn giao dịch & tài khoản cần thiết, chỉ quản trị viên
    if (key === "bx" && m === "POST") {
      if (ses.r !== "admin") return err("Chỉ quản trị viên được dùng cầu nối Binance", 403);
      let b;
      try { b = await request.json(); } catch (e) { return err("Dữ liệu không hợp lệ"); }
      const HOST = { demo: { spot: "https://demo-api.binance.com", fut: "https://demo-fapi.binance.com" }, test: { spot: "https://testnet.binance.vision", fut: "https://testnet.binancefuture.com" },
        live: { spot: "https://api.binance.com", fut: "https://fapi.binance.com" } };
      const base = (HOST[b.env] || {})[b.mkt];
      const okPath = /^\/(api\/v3\/(account|order|openOrders|allOrders|myTrades|orderList\/oco|openOrderList|exchangeInfo|time)|fapi\/v[123]\/(account|balance|positionRisk|order|openOrders|allOrders|leverage|marginType|userTrades|exchangeInfo|time|income))$/;
      if (!base || !okPath.test(String(b.path || "")) || !["GET", "POST", "DELETE"].includes(b.method) || /[\s#]/.test(String(b.qs || ""))) return err("Yêu cầu không được phép", 400);
      const r = await fetch(base + b.path + (b.qs ? "?" + b.qs : ""), { method: b.method, headers: b.key ? { "X-MBX-APIKEY": String(b.key) } : {} });
      return new Response(await r.text(), { status: r.status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    if (key === "scalpbrief" && m === "GET") {      // trạng thái gọn của Bot Phản Xạ cho dải trạng thái ở mọi trang (không tải cả scalpstate ~600 KB)
      const row = await getRow(env, uid, "scalpstate");
      // bản gọn còn phụ thuộc ngày (lời/lỗ "hôm nay" giờ VN) → ETag gồm cả ngày
      const tag = row && row.updated_at ? etagOf(uid, "brief-" + new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), row.updated_at) : null;
      if (tag && notModified(request, tag)) return notMod(tag);
      let X = null; try { X = row ? JSON.parse(row.value) : null; } catch (e) { /* hỏng: coi như chưa có */ }
      if (!X || !X.at) return json({ at: null });
      const L = X.live || null, E = L?.env || "demo";
      const sw = ["pump", "list"].flatMap((k) => (X.sw?.[k]?.pos || []).map((p) => ({ k, sym: p.sym, e: p.e, m: p.m, q: p.q, N: p.N, upnl: p.upnl, t0: p.t0, t1: p.t1, fee: p.fee || 0, fund: p.fund || 0, fr: 0.15 })));      // fr = phí đóng % đúng như lúc sàn thử chốt sổ
      const qo = Object.entries(X.q || {}).flatMap(([k, B]) => (B?.pos || []).map((p) => ({ k, legs: (p.legs || []).map((l) => ({ sym: l.sym, side: l.side, e: l.e, m: l.m, q: l.q })), N: p.N, xN: p.xN, upnl: p.upnl, pct: p.pct, t0: p.t0, exp: p.exp, fee: p.fee || 0, fund: p.fund || 0, fr: 0.07 })));
      return json({ at: X.at, srv: X.where === "vps" ? { ver: X.sys?.ver || null, can: !!X.sys?.canUpd } : null,      // phiên bản máy chủ bot (nút Cập nhật máy chủ trong menu ảnh đại diện)
        paper: { hk: Object.keys(X.hk || {}).length, pos: Object.keys(X.pos || {}).length + sw.length + qo.length, eq: X.eq ?? null, start: X.start ?? null, day: X.today?.usd ?? null,      // lệnh từng cái cho ô trạng thái nổi (góc màn hình)
          hkL: Object.entries(X.hk || {}).map(([k, h]) => ({ k, side: h.side, R: h.R, c0: h.c0, t0: h.t0, exp: h.exp, lv: (h.lv || []).map((l) => ({ px: l.px, f: l.f ? 1 : 0 })) })),
          posL: Object.entries(X.pos || {}).map(([k, p]) => ({ k, side: p.side, e: p.e, q: p.q, t0: p.t0, h: p.h, sl: p.sl, strat: p.strat || "sec", fee: p.fee || 0, fund: p.fund || 0, fr: p.t === "S" ? X.cfg?.fee_ts ?? 0.1 : X.cfg?.fee_t ?? 0.05 })), swL: sw, qL: qo,
          last: (X.trades || []).slice(-5).reverse().map((t) => ({ k: t.k, side: t.side, usd: t.usd, net: t.net, t1: t.t1, why: t.why, strat: t.strat || "sec" })) },
        live: L ? { on: !!L.on, ready: !!L.ready, env: E, halt: L.halt || null, restr: L.st?.restr ? { w: !!L.st.restr.withdraw, ip: !!L.st.restr.ip } : null, bal: L.st?.bal ?? null, av: L.st?.avail ?? null, cap: L.man?.cap || [], xl: L.xl || null,      // 🚪 giá lệnh vừa đóng theo mã (đường "vừa ra" trên biểu đồ)
          // 🚨 vị thế có giá thanh lý (cả lệnh bot lẫn lệnh tay) – trang tính độ gần thanh lý & hỏi nạp thêm ký quỹ ngay
          lq: L.man && L.man.env === E ? (L.man.pos || []).filter((p) => p.liq > 0).map((p) => ({ sym: p.sym, amt: p.amt, ep: p.ep, mk: p.mk, liq: p.liq, mt: p.mt, im: p.im, lev: p.lev, up: p.up, bot: !!p.bot }))
            : (L.wal?.[E]?.pos || []).filter((x) => x[6] > 0).map(([sym, amt, ep, mk, lev, up, liq, mt, im]) => ({ sym, amt, ep, mk, liq, mt: /iso/i.test(String(mt)) ? "iso" : "cross", im: +im || 0, lev, up })),
          day: (() => {      // hôm nay (giờ VN) = lệnh bot + ✋ lệnh tay đã đóng hôm nay
            const td = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), vd = (t) => new Date(Date.parse(String(t).slice(0, 19) + "Z") + 7 * 3600e3).toISOString().slice(0, 10);
            const b = L.dayE?.[E] ? (L.dayE[E].d === td ? L.dayE[E].pnl : 0) : null, m = (L.mh || []).filter((h) => (h.env || "live") === E && h.t2 && vd(h.t2) === td).reduce((a, h) => a + (+h.pnl || 0), 0);
            return b == null && !m ? null : +((b || 0) + m).toFixed(4); })(),      // chỉ lời/lỗ HÔM NAY (giờ VN) – ngày cũ chưa có lệnh đóng thì = 0
          ev: (L.ev || []).map((e) => ({ id: e.id, k: e.k, sym: e.sym, side: e.side, R: e.R, c0: e.c0, t0: e.t0, exp: e.exp, hold: e.hold, stop: e.stop, pos: e.pos, fees: e.fees || 0, fund: e.fund || 0, prp: e.prp || 0, lv: (e.lv || []).map((l) => ({ px: l.px, q: l.q, st: l.st, fq: l.fq })) })),
          swp: (L.swp?.open || []).map((p) => ({ id: p.id, sym: p.sym, q: p.q, ap: p.ap, m: p.m, N: p.N, upnl: p.upnl, exp: p.exp, t0: p.t0, fee: +(p.fees ?? p.fee) || 0, fund: p.fund || 0 })),      // máy chủ gửi "fees" (trước đọc nhầm "fee" → 0)
          qp: (L.qp?.open || []).map((p) => ({ id: p.id, k: p.k, name: p.name, legs: (p.legs || []).map((l) => ({ sym: l.sym, side: l.side, e: l.ap ?? l.e, q: l.q, stop: l.stop, m: l.m })), N: p.N, xN: p.xN, upnl: p.upnl, t0: p.t0, fee: +(p.fees ?? p.fee) || 0, fund: p.fund || 0 })),
          mp: (L.man && L.man.env === E ? L.man.pend || [] : []).map((p) => ({ id: p.id, sym: p.sym, sd: p.sd, px: p.px, q: p.q, usd: p.usd, kind: p.kind, t0: p.t0, vd: p.vd })),      // 📍 lệnh anh HẸN giá (chờ khớp) – hiện ở ô lệnh nổi cùng lệnh bot
          man: (() => {      // ✋ lệnh tay anh tự mở trên Binance (bỏ mã bot đang có lệnh) – từ máy chủ riêng (20 giây/lần) hoặc ví (5 phút/lần)
            const bot = new Set([...(L.ev || []).map((e) => e.sym), ...(L.qp?.open || []).flatMap((p) => (p.legs || []).map((l) => l.sym)), ...(L.swp?.open || []).map((p) => p.sym)]);
            if (L.man && L.man.env === E) return (L.man.pos || []).filter((p) => !p.bot && !bot.has(p.sym)).map((p) => { const O = L.man.ord?.[p.sym] || [], sd = p.amt > 0 ? 1 : -1, sl = O.filter((o) => /^STOP/.test(o.type || "")).sort((a, b) => (sd > 0 ? b.px - a.px : a.px - b.px))[0]?.px || null;
              return { sym: p.sym, amt: p.amt, ep: p.ep, mk: p.mk, up: p.up, lev: p.lev, sl, lk: L.man.lk?.[p.sym] || null, fund: Number.isFinite(+p.fund) ? +p.fund : 0, fee0: Number.isFinite(+p.fee0) ? +p.fee0 : null }; });      // fee0 = phí mở thật → ô lệnh nổi trừ đúng như thẻ      // funding đã nhận / trả → ô lệnh nổi tính lời/lỗ ròng khớp thẻ lệnh
            return (L.wal?.[E]?.pos || []).filter((x) => !bot.has(x[0])).map(([sym, amt, ep, mk, lev, up]) => ({ sym, amt, ep, mk, up, lev, sl: null, lk: null }));
          })(),
          last: [...(L.hist || []).filter((h) => (h.env || "demo") === E), ...(L.mh || []).filter((h) => (h.env || "live") === E)].sort((a, b) => (String(a.t2) < String(b.t2) ? -1 : 1)).slice(-5).reverse().map((h) => ({ sym: h.sym, side: h.side, pnl: h.pnl, net: h.net, t2: h.t2, why: h.why, strat: h.strat || "hook" })) } : null }, 200, tag ? { etag: tag } : {});
    }
    const tbx = /^taxbook([1-9]|[1-5]\d|6[0-3])$/.exec(key);      // sổ thuế lớn: thêm khoá taxbook6…63 (~24 MB) cho gói có "acct_history" (lịch sử tài khoản đầy đủ); 0…5 cho mọi gói
    if (!USER_KEYS.has(key) && !tbx) return err("Không có API này", 404);
    if (tbx && +tbx[1] >= 6 && m === "PUT" && !can(ses, "acct_history")) return err("Gói hiện tại lưu sổ tối đa ~2 MB – lịch sử đầy đủ có ở gói Pro", 402, { limit: true, feature: "acct_history" });
    if (m === "GET") {
      const r = await getRow(env, uid, key);
      if (!r || r.value == null || r.value === "null") return json(key === "portfolio" ? { holdings: [], cash: 0, capital: null } : {});
      const tag = r.updated_at ? etagOf(uid, key, r.updated_at) : null;
      if (tag && notModified(request, tag)) return notMod(tag);
      return new Response(r.value, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(tag ? { etag: tag } : {}) } });
    }
    if (m === "PUT") {
      let body;
      try { body = await request.json(); } catch (e) { return err("Dữ liệu không hợp lệ"); }
      const text = JSON.stringify(body);
      if (text.length > 400000) return err("Dữ liệu quá lớn", 413);
      // 🔐 đã bật 2 lớp: nới tiền thật (bật, sang tiền thật, tăng vốn / đòn bẩy, tắt phanh lỗ ngày) hoặc thay khoá máy chủ bot → hỏi lại mã. Tắt / giảm / đóng lệnh không bao giờ hỏi.
      if (key === "scalpkey" || (key === "scalp" && liveLoosen(await getData(env, uid, "scalp"), body))) { const q = await sudoNeed(env, ses); if (q) return q; }
      const why = checkLimits(key, body, limits(ses.r, ses.p));
      if (why) return err(why, 402, { limit: true });
      await putData(env, uid, key, text);
      return json({ ok: true });
    }
    return err("Phương thức không hỗ trợ", 405);
  };
  return withCookie(await out(), s.setCookie);
}
