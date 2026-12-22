// 🔐 Đăng nhập 2 lớp (mã 6 số đổi mỗi 30 giây – chuẩn TOTP RFC 6238, dùng được với Google Authenticator, Apple Mật khẩu, 1Password…)
//    + "hỏi lại mã" trước thao tác nhạy cảm (sudo). Người dùng TỰ bật; chưa bật thì mọi thứ như cũ.
//    Khoá gốc được mã hoá (AES-GCM) trước khi lưu; mã dự phòng chỉ lưu dạng băm, dùng 1 lần.
import { clearAttempts, err, failAttempt, nowIso, openBox, randHex, readTok, sealBox, sha256Hex, signTok, tooMany } from "./core.js";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", STEP = 30, SUDO_MIN = 15;
export const b32enc = (u8) => { let b = 0, v = 0, o = ""; for (const x of u8) { v = (v << 8) | x; b += 8; while (b >= 5) { o += B32[(v >>> (b - 5)) & 31]; b -= 5; } v &= (1 << b) - 1; } if (b) o += B32[(v << (5 - b)) & 31]; return o; };
export const b32dec = (s) => { let b = 0, v = 0; const o = []; for (const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g, "")) { v = (v << 5) | B32.indexOf(c); b += 5; if (b >= 8) { o.push((v >>> (b - 8)) & 255); b -= 8; } v &= (1 << b) - 1; } return new Uint8Array(o); };
export async function totp(secret, step) {
  const key = await crypto.subtle.importKey("raw", b32dec(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), m = new DataView(new ArrayBuffer(8));
  m.setUint32(0, Math.floor(step / 2 ** 32)); m.setUint32(4, step >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, m.buffer)), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}
const row = (env, uid) => env.DB.prepare("SELECT * FROM mfa WHERE user_id = ?").bind(uid).first();
export async function mfaOn(env, uid) { const r = await row(env, uid); return r && r.on_at ? r : null; }
export async function mfaState(env, uid) { const r = await mfaOn(env, uid); return { on: !!r, at: r ? r.on_at : null, left: r ? JSON.parse(r.codes || "[]").length : 0 }; }

// mã 6 số: chấp nhận lệch ±1 nhịp (đồng hồ điện thoại sai vài giây); mỗi mã chỉ dùng được 1 lần (nhớ nhịp cuối)
async function checkTotp(env, r, code) {
  const now = Math.floor(Date.now() / 1000 / STEP), sec = await openBox(env, r.secret);
  for (const s of [now, now - 1, now + 1]) if (s > (r.step || 0) && (await totp(sec, s)) === code) {
    const w = await env.DB.prepare("UPDATE mfa SET step = ? WHERE user_id = ? AND (step IS NULL OR step < ?)").bind(s, r.user_id, s).run(); return w.meta.changes > 0;
  }
  return false;
}
const codeHash = (uid, c) => sha256Hex(`mfa:${uid}:${c}`);
/** Đúng mã 6 số hoặc 1 mã dự phòng còn hạn. Sai 6 lần / 15 phút thì khoá. Trả { ok } hoặc { res: phản hồi lỗi }. */
export async function mfaCheck(env, r, input) {
  const k = "mfa:" + r.user_id; if (await tooMany(env, k)) return { res: err("Sai mã quá nhiều lần – thử lại sau 15 phút", 429) };
  const c = String(input || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); let ok = false, rec = false;
  if (/^\d{6}$/.test(c)) ok = await checkTotp(env, r, c);
  else if (c.length === 10) { const h = await codeHash(r.user_id, c), L = JSON.parse(r.codes || "[]"); if (L.includes(h)) { const w = await env.DB.prepare("UPDATE mfa SET codes = ? WHERE user_id = ? AND codes = ?").bind(JSON.stringify(L.filter((x) => x !== h)), r.user_id, r.codes).run(); ok = rec = w.meta.changes > 0; } }
  if (!ok) { await failAttempt(env, k, 6, 15); return { res: err("Mã không đúng hoặc đã dùng rồi – đợi mã mới rồi nhập lại", 401) }; }
  await clearAttempts(env, k); return { ok: true, rec };
}
export async function newCodes(env, uid) {
  const A = [...Array(8)].map(() => b32enc(crypto.getRandomValues(new Uint8Array(7))).slice(0, 10).replace(/^(.{5})/, "$1-"));
  await env.DB.prepare("UPDATE mfa SET codes = ? WHERE user_id = ?").bind(JSON.stringify(await Promise.all(A.map((c) => codeHash(uid, c.replace("-", ""))))), uid).run(); return A;
}
export async function mfaStart(env, u) {
  const sec = b32enc(crypto.getRandomValues(new Uint8Array(20)));
  await env.DB.prepare("INSERT INTO mfa(user_id, secret, on_at, step, codes) VALUES(?, ?, NULL, NULL, '[]') ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, on_at = NULL, step = NULL, codes = '[]' WHERE mfa.on_at IS NULL").bind(u.id, await sealBox(env, sec)).run();
  return { secret: sec, uri: `otpauth://totp/MyBit:${encodeURIComponent(u.email)}?secret=${sec}&issuer=MyBit&digits=6&period=30` };
}
export async function mfaEnable(env, uid, code) {
  const r = await row(env, uid); if (!r || r.on_at) return { res: err(r ? "Đăng nhập 2 lớp đã bật rồi" : "Bấm Bật để lấy mã QR trước") };
  const c = await mfaCheck(env, r, code); if (!c.ok) return c;
  await env.DB.prepare("UPDATE mfa SET on_at = ? WHERE user_id = ?").bind(nowIso(), uid).run(); return { codes: await newCodes(env, uid) };
}
export const mfaDrop = (env, uid) => env.DB.prepare("DELETE FROM mfa WHERE user_id = ?").bind(uid).run();
// phiếu 5 phút: đã đúng mật khẩu / Google, còn chờ mã
export const mfaTicket = (env, u, how) => signTok(env, { k: "mfa", u: u.id, s: u.sv, how, e: Date.now() + 300e3, n: randHex(6) });
export async function readTicket(env, t) { const o = await readTok(env, t); return o && o.k === "mfa" && o.e > Date.now() ? o : null; }
// ---- hỏi lại mã: hiệu lực 15 phút cho đúng phiên (máy) đó
export async function sudoGive(env, sid, uid) { if (!sid) return; const t = new Date(Date.now() + SUDO_MIN * 60000).toISOString(); await env.DB.prepare("INSERT INTO sudo(sid, user_id, until) VALUES(?, ?, ?) ON CONFLICT(sid) DO UPDATE SET until = excluded.until, user_id = excluded.user_id").bind(sid, uid, t).run(); }
/** null = được làm; ngược lại trả phản hồi 403 { sudo: true } để trang hỏi mã rồi gửi lại. Chưa bật 2 lớp → luôn được. */
export async function sudoNeed(env, ses) {
  if (!(await mfaOn(env, ses.u))) return null;
  const r = ses.d ? await env.DB.prepare("SELECT until FROM sudo WHERE sid = ? AND user_id = ?").bind(ses.d, ses.u).first() : null;
  return r && r.until > nowIso() ? null : err("Việc này cần nhập lại mã 6 số", 403, { sudo: true });
}
/** Thay đổi cài đặt bot có NỚI tiền thật không? (bật, chuyển sang tiền thật, tăng vốn / đòn bẩy, tắt phanh lỗ ngày). Tắt / giảm / đóng: không bao giờ hỏi. */
export function liveLoosen(a, b) {
  a = a || {}; b = b || {}; const n = (v) => (Number.isFinite(+v) ? +v : 0);
  return (!!b.lv_on && !a.lv_on) || (b.lv_env === "live" && a.lv_env !== "live") || n(b.lv_cap) > n(a.lv_cap) || n(b.lv_lev) > n(a.lv_lev) || (b.lv_daily_on === false && a.lv_daily_on !== false);
}
