// /api/auth/*: đăng ký (mã mời / chờ duyệt), đăng nhập mật khẩu + Google, quên / đặt lại mật khẩu, đăng xuất, thông tin tài khoản.
import {
  audit, clearAttempts, clearCookie, devOf, err, failAttempt, getConfig, getSession, getUser, hashPassword, json, LEGACY_KEYS, makeCookie,
  meOf, newSession, notifyAdmins, nowIso, ownerList, PLANS, randHex, sendMail, sha256Hex, tooMany, validEmail, verifyGoogle, verifyPassword, withCookie,
} from "./core.js";
import { mfaCheck, mfaDrop, mfaEnable, mfaOn, mfaStart, mfaState, mfaTicket, newCodes, readTicket, sudoGive, sudoNeed } from "./mfa.js";
import { notifyNow } from "./push.js";

// lúc bật danh sách thiết bị: cookie cấp trước mốc này chưa gắn mã phiên (máy chưa mở lại web thì chưa hiện trong danh sách)
const SES_SINCE = "2026-11-19T12:13:00Z";
async function body(request) { try { return await request.json(); } catch (e) { return {}; } }
const ip = (request) => request.headers.get("cf-connecting-ip") || "local";

async function migrateLegacy(env, uid) {
  if (!env.MYBIT_KV) return 0;
  let n = 0;
  for (const k of LEGACY_KEYS) {
    const v = await env.MYBIT_KV.get(k);
    if (v) {
      await env.DB.prepare("INSERT OR IGNORE INTO user_data(user_id, key, value, updated_at) VALUES(?, ?, ?, ?)").bind(uid, k, v, nowIso()).run();
      n++;
    }
  }
  return n;
}

/** Quyết định vai trò / trạng thái / gói cho người đăng ký mới. */
async function admission(env, email, inviteCode) {
  const count = (await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first()).n;
  const owners = ownerList(env);
  if (owners.includes(email) || (count === 0 && owners.length === 0)) {
    return { role: "admin", plan: "pro", status: "active", plan_until: null, invite: null, owner: true };
  }
  const code = String(inviteCode || "").trim().toUpperCase();
  if (code) {
    const inv = await env.DB.prepare("SELECT * FROM invites WHERE code = ?").bind(code).first();
    if (!inv) return { error: "Mã mời không đúng" };
    if (inv.uses >= inv.max_uses) return { error: "Mã mời đã dùng hết lượt" };
    if (inv.expires_at && inv.expires_at < nowIso().slice(0, 10)) return { error: "Mã mời đã hết hạn" };
    const until = inv.days ? new Date(Date.now() + inv.days * 86400000).toISOString().slice(0, 10) : null;
    return { role: "user", plan: inv.plan, status: "active", plan_until: until, invite: code };
  }
  const c = await getConfig(env);
  if (c.signup_mode === "open") return { role: "user", plan: "free", status: "active", plan_until: null, invite: null };
  return { role: "user", plan: "free", status: "pending", plan_until: null, invite: null };
}

async function createUser(env, { email, name, pw, google_sub }, adm) {
  const r = await env.DB.prepare(`INSERT INTO users(email, name, pw, google_sub, role, plan, plan_until, status, invite, created_at)
                                  VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(email, name || null, pw || null, google_sub || null, adm.role, adm.plan, adm.plan_until, adm.status, adm.invite, nowIso()).run();
  const id = r.meta.last_row_id;
  if (adm.invite) await env.DB.prepare("UPDATE invites SET uses = uses + 1 WHERE code = ?").bind(adm.invite).run();
  if (adm.owner) await migrateLegacy(env, id);
  if (adm.status === "pending") {
    await notifyAdmins(env, `join:${id}`, `Yêu cầu tham gia: ${email}`, `${name ? name + " " : ""}muốn dùng MyBit – duyệt trong trang Quản trị.`, { url: "#/admin", sev: 2 });
  }
  await audit(env, id, "signup", `${adm.status} ${adm.plan}${adm.invite ? " invite " + adm.invite : ""}`);
  return await getUser(env, id);
}

async function loginOk(env, request, u, how, o = {}) {
  if (!o.mfa && await mfaOn(env, u.id)) return json({ ok: true, mfa: true, ticket: await mfaTicket(env, u, how) });      // đúng lớp 1 → còn phải nhập mã
  const d = devOf(request), dev = uaName(d.ua), at = d.place;
  try { await newDevice(env, u, how, dev, at, o.ctx); } catch (e) { console.log("newDevice", e.message); }
  await env.DB.prepare("UPDATE users SET last_login = ?, last_seen = ? WHERE id = ?").bind(nowIso(), nowIso(), u.id).run();
  await audit(env, u.id, "login", [how, dev, at].join("|"));
  await tidy(env);
  const sid = await newSession(env, request, u.id);
  if (o.mfa) await sudoGive(env, sid, u.id);
  return json({ ok: true, me: meOf(u) }, 200, { "set-cookie": await makeCookie(env, u, request.url, sid) });
}
export function uaName(ua) {
  const os = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Macintosh|Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [br, os].filter(Boolean).join(" · ") || "Thiết bị lạ";
}
const country = (p) => String(p || "").split(",").pop().trim();
/** Máy chưa từng dùng, hoặc quốc gia chưa từng thấy → đẩy báo động về các máy đã bật thông báo. Lần đầu tạo tài khoản thì không báo. */
async function newDevice(env, u, how, dev, at, ctx) {
  if (/signup/.test(how)) return;
  const A = (await env.DB.prepare("SELECT detail FROM audit WHERE user_id = ? AND action = 'login' ORDER BY id DESC LIMIT 200").bind(u.id).all()).results || [], S = (await env.DB.prepare("SELECT ua, place FROM sessions WHERE user_id = ?").bind(u.id).all()).results || [];
  const L = [...A.map((x) => String(x.detail || "").split("|")).filter((x) => x.length === 3).map((x) => [x[1], country(x[2])]), ...S.map((x) => [uaName(x.ua || ""), country(x.place)])]; if (!L.length) return;
  const nd = !L.some((x) => x[0] === dev), nc = !!country(at) && L.some((x) => x[1]) && !L.some((x) => x[1] === country(at)); if (!nd && !nc) return;
  const p = notifyNow(env, u.id, "system", [{ key: `login:${nowIso()}`, sev: 3, title: `🔐 Đăng nhập từ ${nd ? "máy mới" : "nơi mới"}: ${dev}`, body: `${at ? at + " · " : ""}Không phải anh/chị? Mở Hồ sơ, bấm đăng xuất máy đó rồi đổi mật khẩu.`, url: "#/account" }]);
  if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {})); else await p;
}
/** Dọn dữ liệu riêng tư hết hạn: lần đăng nhập sai > 7 ngày (có địa chỉ IP), liên kết đặt lại đã hết hạn, nhật ký > 1 năm. */
async function tidy(env) {
  const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
  try { await env.DB.batch([["DELETE FROM attempts WHERE first_at < ?", d(7)], ["DELETE FROM resets WHERE expires_at < ?", d(1)], ["DELETE FROM audit WHERE at < ?", d(365)], ["DELETE FROM sudo WHERE until < ?", nowIso()]].map(([q, v]) => env.DB.prepare(q).bind(v))); } catch (e) { console.log("tidy", e.message); }
}
/** Đăng xuất các phiên khác của người dùng (giữ phiên keep), trả cookie mới cho phiên hiện tại. */
async function dropOthers(env, request, uid, keep) {
  const sid = keep || await newSession(env, request, uid);
  const r = await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ? AND id != ? AND revoked = 0").bind(uid, sid).run();
  return { sid, n: (r.meta && r.meta.changes) || 0 };
}
const blocked = (u) => (u.status === "pending" ? err("Tài khoản đang chờ duyệt – anh/chị sẽ được báo khi được kích hoạt", 403, { pending: true })
  : err("Tài khoản đã bị khoá", 403));

export async function auth(ctx, action) {
  const { request, env } = ctx;
  const m = request.method;
  if (action === "config" && m === "GET") {
    const c = await getConfig(env);
    return json({ google_client_id: env.GOOGLE_CLIENT_ID || c.google_client_id || null, signup: c.signup_mode === "open" ? "open" : "invite",
                  reset_email: !!((env.RESEND_API_KEY || c.resend_key) && c.mail_from) });
  }
  if (action === "plans" && m === "GET") return json(PLANS);
  if (action === "me" && m === "GET") {
    const s = await getSession(request, env);
    if (!s) return err("Chưa đăng nhập", 401);
    const u = s.user || await getUser(env, s.ses.u);
    if (!u || u.status !== "active") return err("Chưa đăng nhập", 401, {}, );
    return withCookie(json({ me: meOf(u) }), s.setCookie);
  }
  if (action === "sessions" && m === "GET") {      // các thiết bị đang đăng nhập
    const s = await getSession(request, env);
    if (!s) return err("Chưa đăng nhập", 401);
    const cur = s.ses.d || null;
    const rows = (await env.DB.prepare(`SELECT id, created_at, last_seen, ua, ip, place FROM sessions WHERE user_id = ? AND revoked = 0 AND last_seen > ?
                                       ORDER BY last_seen DESC LIMIT 40`).bind(s.ses.u, new Date(Date.now() - 30 * 86400000).toISOString()).all()).results || [];
    // còn thể có máy đăng nhập từ trước mốc mà chưa mở lại web? (chưa đổi mật khẩu / đăng xuất các máy khác kể từ mốc đó)
    let legacy = false;
    const u0 = s.user || await getUser(env, s.ses.u);
    if (u0 && (u0.created_at || "") < SES_SINCE && Date.now() - Date.parse(SES_SINCE) < 30 * 86400000) {
      const cut = await env.DB.prepare("SELECT 1 AS k FROM audit WHERE user_id = ? AND at > ? AND action IN ('logout_others', 'logout_all', 'password', 'email', 'reset') LIMIT 1")
        .bind(u0.id, SES_SINCE).first();
      legacy = !cut;
    }
    return withCookie(json({ current: cur, legacy, sessions: rows.map((r) => ({ ...r, current: r.id === cur })) }), s.setCookie);
  }
  if (action === "activity" && m === "GET") {      // nhật ký tài khoản của CHÍNH người đang đăng nhập (đăng nhập, đổi mật khẩu / email, đăng xuất thiết bị…)
    const s = await getSession(request, env);
    if (!s) return err("Chưa đăng nhập", 401);
    const rows = (await env.DB.prepare(`SELECT action, detail, at FROM audit WHERE user_id = ? AND action IN ('login', 'signup', 'password', 'reset', 'email', 'logout_all', 'logout_others', 'revoke', 'mfa_on', 'mfa_off', 'mfa_codes')
                                       ORDER BY id DESC LIMIT 30`).bind(s.ses.u).all()).results || [];
    return withCookie(json({ items: rows.map((r) => { const [h, dev, place] = String(r.detail || "").split("|"), L = r.action === "login"; return { action: r.action, how: L && /^(password|google|signup|google-signup|reset)$/.test(h) ? h : null, dev: L ? dev || null : null, place: L ? place || null : null, at: r.at }; }) }), s.setCookie);
  }
  if (action === "mfa" && m === "GET") { const s = await getSession(request, env); return s ? withCookie(json(await mfaState(env, s.ses.u)), s.setCookie) : err("Chưa đăng nhập", 401); }
  if (action === "logout" && m === "POST") {
    const s = await getSession(request, env);
    if (s && s.ses.d) await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE id = ? AND user_id = ?").bind(s.ses.d, s.ses.u).run();
    return json({ ok: true }, 200, { "set-cookie": clearCookie() });
  }
  if (m !== "POST") return err("Phương thức không hỗ trợ", 405);
  const b = await body(request);

  if (action === "signup") {
    const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || ""), name = String(b.name || "").trim().slice(0, 80);
    if (!validEmail(email)) return err("Email không hợp lệ");
    if (pw.length < 8) return err("Mật khẩu tối thiểu 8 ký tự");
    if (await tooMany(env, "signup:" + ip(request))) return err("Thử lại sau ít phút", 429);
    if (await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first()) return err("Email này đã có tài khoản – hãy đăng nhập", 409);
    const adm = await admission(env, email, b.invite);
    if (adm.error) { await failAttempt(env, "signup:" + ip(request), 10, 30); return err(adm.error); }
    const u = await createUser(env, { email, name, pw: await hashPassword(pw) }, adm);
    if (u.status !== "active") return json({ ok: true, pending: true });
    return loginOk(env, request, u, "signup");
  }
  if (action === "login") {
    const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || "");
    const k = "login:" + email, kip = "loginip:" + ip(request);
    // chặn theo email (8 lần sai / 15 phút) VÀ theo máy (30 lần sai / 15 phút, kể cả thử nhiều email khác nhau)
    if (await tooMany(env, k) || await tooMany(env, kip)) return err("Sai quá nhiều lần – thử lại sau 15 phút", 429);
    const u = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    if (!u || !u.pw || !(await verifyPassword(pw, u.pw))) {
      const hit = await failAttempt(env, k); await failAttempt(env, kip, 30, 15);
      if (hit && u) try { await notifyNow(env, u.id, "system", [{ key: `bf:${nowIso().slice(0, 13)}`, sev: 3, title: "🔐 Có người thử sai mật khẩu 8 lần", body: `${devOf(request).place || "Không rõ nơi"} · Đã khoá đăng nhập bằng mật khẩu 15 phút. Nếu không phải anh/chị, nên đổi mật khẩu và bật đăng nhập 2 lớp.`, url: "#/account" }]); } catch (e) { console.log("bf", e.message); }
      return err(u && !u.pw ? "Tài khoản này đăng nhập bằng Google" : "Sai email hoặc mật khẩu", 401);
    }
    await clearAttempts(env, k);
    if (u.status !== "active") return blocked(u);
    return loginOk(env, request, u, "password", { ctx });
  }
  if (action === "google") {
    const c = await getConfig(env);
    const cid = env.GOOGLE_CLIENT_ID || c.google_client_id;
    if (!cid) return err("Chưa bật đăng nhập Google");
    let g;
    try { g = await verifyGoogle(b.credential, cid); } catch (e) { return err("Không xác thực được tài khoản Google", 401); }
    let u = await env.DB.prepare("SELECT * FROM users WHERE google_sub = ? OR email = ? ORDER BY google_sub IS NULL LIMIT 1").bind(g.sub, g.email).first();
    if (u) {
      if (!u.google_sub) await env.DB.prepare("UPDATE users SET google_sub = ? WHERE id = ?").bind(g.sub, u.id).run();
      if (u.status !== "active") return blocked(u);
      return loginOk(env, request, u, "google", { ctx });
    }
    const adm = await admission(env, g.email, b.invite);
    if (adm.error) return err(adm.error);
    u = await createUser(env, { email: g.email, name: g.name, google_sub: g.sub }, adm);
    if (u.status !== "active") return json({ ok: true, pending: true });
    return loginOk(env, request, u, "google-signup");
  }
  if (action === "forgot") {
    const email = String(b.email || "").trim().toLowerCase();
    if (await tooMany(env, "forgot:" + ip(request))) return err("Thử lại sau ít phút", 429);
    await failAttempt(env, "forgot:" + ip(request), 5, 30);
    const u = validEmail(email) ? await env.DB.prepare("SELECT * FROM users WHERE email = ? AND status = 'active'").bind(email).first() : null;
    let mailed = false;
    if (u) {
      const tok = randHex(24);
      await env.DB.prepare("INSERT INTO resets(token_hash, user_id, expires_at) VALUES(?, ?, ?)").bind(await sha256Hex(tok), u.id, new Date(Date.now() + 3600000).toISOString()).run();
      const link = `${new URL(request.url).origin}/login#reset=${tok}`;
      mailed = await sendMail(env, u.email, "Đặt lại mật khẩu MyBit",
        `<p>Chào ${u.name || ""},</p><p>Bấm vào liên kết sau để đặt mật khẩu mới (hết hạn sau 1 giờ):</p><p><a href="${link}">${link}</a></p><p>Nếu không phải anh/chị yêu cầu, hãy bỏ qua email này.</p>`);
      if (!mailed) await notifyAdmins(env, `reset:${u.id}:${nowIso().slice(0, 13)}`, `Yêu cầu đặt lại mật khẩu: ${u.email}`, "Tạo liên kết đặt lại trong trang Quản trị rồi gửi cho người dùng.", { url: "#/admin", sev: 2 });
    }
    return json({ ok: true, mailed });
  }
  if (action === "reset") {
    const tok = String(b.token || ""), pw = String(b.password || "");
    if (pw.length < 8) return err("Mật khẩu tối thiểu 8 ký tự");
    const r = await env.DB.prepare("SELECT * FROM resets WHERE token_hash = ?").bind(await sha256Hex(tok)).first();
    if (!r || r.used || r.expires_at < nowIso()) return err("Liên kết đã hết hạn hoặc đã dùng");
    await env.DB.prepare("UPDATE resets SET used = 1 WHERE user_id = ?").bind(r.user_id).run();      // mọi liên kết đặt lại cũ của người này đều hết hiệu lực
    await env.DB.prepare("UPDATE users SET pw = ?, sv = sv + 1 WHERE id = ?").bind(await hashPassword(pw), r.user_id).run();
    await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").bind(r.user_id).run();
    const u = await getUser(env, r.user_id);
    await audit(env, u.id, "reset", "");
    if (u.status !== "active") return blocked(u);
    return loginOk(env, request, u, "reset", { ctx });
  }
  if (action === "mfa_login") {      // lớp 2: phiếu 5 phút + mã 6 số (hoặc mã dự phòng)
    const t = await readTicket(env, b.ticket); if (!t) return err("Đã quá 5 phút – đăng nhập lại từ đầu", 401, { again: true });
    const u = await getUser(env, t.u), r = u && await mfaOn(env, u.id); if (!u || u.status !== "active" || u.sv !== t.s || !r) return err("Phiên đăng nhập này không còn hợp lệ – đăng nhập lại", 401, { again: true });
    const c = await mfaCheck(env, r, b.code); if (!c.ok) return c.res;
    if (c.rec) { const st = await mfaState(env, u.id); try { await notifyNow(env, u.id, "system", [{ key: `rec:${nowIso()}`, sev: 3, title: "🔐 Vừa dùng 1 mã dự phòng để đăng nhập", body: `Còn ${st.left} mã. Nếu không phải anh/chị, đổi mật khẩu ngay.`, url: "#/account" }]); } catch (e) { console.log("rec", e.message); } }
    return loginOk(env, request, u, t.how, { ctx, mfa: true });
  }
  // ---- các thao tác cần đăng nhập
  const s = await getSession(request, env);
  if (!s) return err("Chưa đăng nhập", 401);
  const u = await getUser(env, s.ses.u);
  if (action === "sudo") { const r = await mfaOn(env, u.id); if (!r) return json({ ok: true }); const c = await mfaCheck(env, r, b.code); if (!c.ok) return c.res; await sudoGive(env, s.ses.d, u.id); return json({ ok: true }); }
  if (action === "mfa_start") {
    if (await mfaOn(env, u.id)) return err("Đăng nhập 2 lớp đã bật rồi"); const k = "pwq:" + u.id; if (await tooMany(env, k)) return err("Sai quá nhiều lần – thử lại sau 15 phút", 429);
    if (u.pw && !(await verifyPassword(String(b.password || ""), u.pw))) { await failAttempt(env, k); return err("Mật khẩu hiện tại không đúng", 401); }
    return json(await mfaStart(env, u));
  }
  if (action === "mfa_on") { const x = await mfaEnable(env, u.id, b.code); if (x.res) return x.res; await sudoGive(env, s.ses.d, u.id); await audit(env, u.id, "mfa_on", ""); return json({ ok: true, codes: x.codes }); }
  if (action === "mfa_off" || action === "mfa_codes") {      // tắt / tạo lại mã dự phòng: luôn hỏi mã, kể cả vừa nhập xong
    const r = await mfaOn(env, u.id); if (!r) return err("Đăng nhập 2 lớp chưa bật"); const c = await mfaCheck(env, r, b.code); if (!c.ok) return c.res; await audit(env, u.id, action, "");
    if (action === "mfa_codes") return json({ ok: true, codes: await newCodes(env, u.id) });
    await mfaDrop(env, u.id); try { await notifyNow(env, u.id, "system", [{ key: `mfaoff:${nowIso()}`, sev: 3, title: "🔐 Đăng nhập 2 lớp vừa bị tắt", body: "Nếu không phải anh/chị, đổi mật khẩu và bật lại ngay.", url: "#/account" }]); } catch (e) { console.log("mfaoff", e.message); }
    return json({ ok: true });
  }
  if (action === "password" || action === "email") { const q = await sudoNeed(env, s.ses); if (q) return q; }
  if (action === "password") {
    const np = String(b.new || "");
    if (np.length < 8) return err("Mật khẩu mới tối thiểu 8 ký tự");
    if (await tooMany(env, "pwq:" + u.id)) return err("Sai quá nhiều lần – thử lại sau 15 phút", 429);
    if (u.pw && !(await verifyPassword(String(b.old || ""), u.pw))) { await failAttempt(env, "pwq:" + u.id); return err("Mật khẩu hiện tại không đúng", 401); }
    await env.DB.prepare("UPDATE users SET pw = ?, sv = sv + 1 WHERE id = ?").bind(await hashPassword(np), u.id).run();
    const u2 = await getUser(env, u.id);
    await env.DB.prepare("UPDATE resets SET used = 1 WHERE user_id = ?").bind(u.id).run();
    await audit(env, u.id, "password", "");
    const { sid, n } = await dropOthers(env, request, u.id, s.ses.d);
    return json({ ok: true }, 200, { "set-cookie": await makeCookie(env, u2, request.url, sid) });
  }
  if (action === "profile") {
    await env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(String(b.name || "").trim().slice(0, 80) || null, u.id).run();
    return json({ ok: true, me: meOf(await getUser(env, u.id)) });
  }
  if (action === "email") {      // đổi email đăng nhập: cần mật khẩu hiện tại; email cũ nhận thư báo; các phiên khác bị đăng xuất
    const ne = String(b.email || "").trim().toLowerCase();
    if (!validEmail(ne)) return err("Email không hợp lệ");
    if (ne === u.email) return err("Email mới trùng email hiện tại");
    if (await tooMany(env, "email:" + u.id)) return err("Sai quá nhiều lần – thử lại sau 15 phút", 429);
    if (!u.pw) return err("Tài khoản đang đăng nhập bằng Google – đặt mật khẩu ở mục Bảo mật trước rồi mới đổi email");
    if (!(await verifyPassword(String(b.password || ""), u.pw))) { await failAttempt(env, "email:" + u.id); return err("Mật khẩu hiện tại không đúng", 401); }
    if (await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(ne).first()) return err("Email này đã thuộc tài khoản khác", 409);
    await env.DB.prepare("UPDATE users SET email = ?, sv = sv + 1 WHERE id = ?").bind(ne, u.id).run();
    const u2 = await getUser(env, u.id);
    await audit(env, u.id, "email", `${u.email} → ${ne}`);
    try { await sendMail(env, u.email, "Email đăng nhập MyBit đã đổi", `<p>Email đăng nhập tài khoản MyBit của anh/chị vừa đổi sang <b>${ne}</b>.</p><p>Nếu không phải anh/chị đổi, hãy liên hệ quản trị viên ngay.</p>`); } catch (e) { /* bỏ qua */ }
    const { sid, n } = await dropOthers(env, request, u.id, s.ses.d);
    return json({ ok: true, me: meOf(u2) }, 200, { "set-cookie": await makeCookie(env, u2, request.url, sid) });
  }
  if (action === "logout_all") {
    await env.DB.prepare("UPDATE users SET sv = sv + 1 WHERE id = ?").bind(u.id).run();
    await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").bind(u.id).run();
    await audit(env, u.id, "logout_all", "");
    return json({ ok: true }, 200, { "set-cookie": clearCookie() });
  }
  if (action === "logout_others") {      // đăng xuất mọi thiết bị khác, giữ thiết bị này
    // đổi sv để cả cookie cũ (chưa gắn mã phiên) cũng hết hiệu lực; phiên hiện tại nhận cookie mới
    await env.DB.prepare("UPDATE users SET sv = sv + 1 WHERE id = ?").bind(u.id).run();
    const u2 = await getUser(env, u.id);
    const { sid, n } = await dropOthers(env, request, u.id, s.ses.d);
    await audit(env, u.id, "logout_others", "");
    return json({ ok: true, n }, 200, { "set-cookie": await makeCookie(env, u2, request.url, sid) });
  }
  if (action === "revoke") {      // đăng xuất 1 thiết bị
    const id = String(b.id || "");
    if (!/^[0-9a-f]{32}$/.test(id)) return err("Thiết bị không hợp lệ");
    const r = await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE id = ? AND user_id = ? AND revoked = 0").bind(id, u.id).run();
    if (!r.meta.changes) return err("Thiết bị này đã đăng xuất", 404);
    await audit(env, u.id, "revoke", id.slice(0, 8));
    return json({ ok: true, self: id === s.ses.d }, 200, id === s.ses.d ? { "set-cookie": clearCookie() } : {});
  }
  return err("Không có API này", 404);
}
