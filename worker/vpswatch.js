import { notifyNow } from "../functions/_lib/push.js";
// 🔌 CANH MÁY CHỦ RIÊNG (22/12/2026: máy chủ im từ 08:11, Jason bấm hẹn đóng "mãi không được" mà không có báo động nào). Bình thường máy chủ gửi trạng thái
//   ~10 giây / lần. Im > 4 phút → đẩy thông báo 1 lần cho mỗi đợt mất liên lạc, nhắc lại sau 1 giờ; có lại → báo để đặt lại lệnh hẹn. Khoá thông báo gắn với
//   giờ của bản trạng thái cuối nên không báo trùng dù cron chạy mỗi phút.
export const VPS_DOWN_MS = 4 * 60e3;
const vnHM = (t) => new Date(t + 7 * 3600e3).toISOString().slice(11, 16);
export async function vpsWatch(env, uid, now = Date.now(), send = null) {
  const say = send || notifyNow, U = Number(uid);
  const r = await env.DB.prepare("SELECT updated_at FROM user_data WHERE user_id = ? AND key = 'scalpstate'").bind(U).first(); if (!r?.updated_at) return "none";
  const last = Date.parse(r.updated_at), gone = now - last;
  const d = await env.DB.prepare("SELECT value FROM user_data WHERE user_id = ? AND key = 'scalpdown'").bind(U).first();
  if (!(gone > VPS_DOWN_MS)) {
    if (!d) return "ok";
    let v = {}; try { v = JSON.parse(d.value) || {}; } catch (e) { /* bỏ qua */ }
    await env.DB.prepare("DELETE FROM user_data WHERE user_id = ? AND key = 'scalpdown'").bind(U).run();
    await say(env, U, "scalp", [{ key: `sc:vps:up:${v.last || last}`, sev: 2, url: "#/bot/scalp", title: "✅ Máy chủ bot đã chạy lại", body: `Mất liên lạc từ ${v.last ? vnHM(v.last) : "?"}. Lệnh hẹn / đóng bấm trong lúc đó mà quá 15 phút thì đã bị bỏ – kiểm tra và đặt lại nếu cần.` }]);
    return "up";
  }
  const n = gone > 3600e3 ? 2 : 1; let v0 = null; try { v0 = d ? JSON.parse(d.value) : null; } catch (e) { /* bỏ qua */ }
  if (v0?.last === last && v0.n >= n) return "down";      // đợt này đã báo mức này
  await say(env, U, "scalp", [{ key: `sc:vps:down:${last}:${n}`, sev: 3, url: "#/bot/scalp", title: `🔌 Máy chủ bot mất liên lạc từ ${vnHM(last)}`, body: "Bot không theo dõi giá, không đóng / mở lệnh, lệnh hẹn không chạy (cắt lỗ đã đặt sẵn trên Binance vẫn có hiệu lực). Khởi động lại VPS; cần gấp thì thao tác thẳng trên Binance." }]);
  await env.DB.prepare("INSERT INTO user_data(user_id, key, value, updated_at) VALUES(?, 'scalpdown', ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(U, JSON.stringify({ last, n }), new Date(now).toISOString()).run();
  return "alert";
}
