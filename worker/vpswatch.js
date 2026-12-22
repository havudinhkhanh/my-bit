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

// 🔄 MÁY CHỦ BOT CÓ BẢN MỚI (Jason 22/12 "trên noti hiện shortcut để chạy cập nhật máy chủ"): so dấu vân tay mã máy chủ đang chạy (sys.ver) với site/vpsver.json trên kho mã.
//   Khác nhau và bản mới đã đứng yên ≥ 10 phút (đẩy liền nhiều bản chỉ báo 1 lần) → 1 thông báo có nút "Cập nhật máy chủ" (mở app tới bước xác nhận, KHÔNG tự cập nhật).
//   Máy chủ lên bản mới → thông báo đó tự chuyển thành "đã cập nhật" và coi như đã đọc.
export const VPS_NEW_MS = 10 * 60e3, VPS_VER_URL = "https://raw.githubusercontent.com/havudinhkhanh/my-bit/main/site/vpsver.json";
const latestVer = async () => { const r = await fetch(VPS_VER_URL, { cf: { cacheTtl: 120 } }); return r.ok ? (await r.json())?.ver || null : null; };
export async function vpsNew(env, uid, now = Date.now(), send = null, latest = latestVer) {
  const say = send || notifyNow, U = Number(uid), q = (s, ...a) => env.DB.prepare(s).bind(...a);
  const r = await q("SELECT updated_at, json_extract(value, '$.sys.ver') AS ver, json_extract(value, '$.sys.canUpd') AS can FROM user_data WHERE user_id = ? AND key = 'scalpstate'", U).first();
  if (!r?.ver || !(now - Date.parse(r.updated_at) < VPS_DOWN_MS)) return "none";      // máy chủ đang im / bản quá cũ chưa báo phiên bản → việc của vpsWatch
  const v = await latest(); if (!/^[0-9a-f]{6,64}$/.test(String(v || ""))) return "none";
  const d = await q("SELECT value FROM user_data WHERE user_id = ? AND key = 'scalpupd'", U).first(); let S = null; try { S = d ? JSON.parse(d.value) : null; } catch (e) { /* bỏ qua */ }
  if (v === r.ver) {
    if (!S) return "ok";
    await q("UPDATE notifications SET title = ?, body = '', read_at = COALESCE(read_at, ?) WHERE user_id = ? AND key LIKE 'upd:vps:%' AND title LIKE '🔄%'", "✅ Máy chủ bot đã lên bản mới nhất", new Date(now).toISOString(), U).run();
    await q("DELETE FROM user_data WHERE user_id = ? AND key = 'scalpupd'", U).run(); return "done";
  }
  const put = (x) => q("INSERT INTO user_data(user_id, key, value, updated_at) VALUES(?, 'scalpupd', ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", U, JSON.stringify(x), new Date(now).toISOString()).run();
  if (S?.v !== v) { await put({ v, t: now, n: 0 }); return "wait"; }
  if (S.n || now - S.t < VPS_NEW_MS) return S.n ? "told" : "wait";
  await q("DELETE FROM notifications WHERE user_id = ? AND key LIKE 'upd:vps:%' AND title LIKE '🔄%'", U).run();      // bản cũ hơn chưa cập nhật → thay bằng dòng này, không xếp chồng
  await say(env, U, "system", [{ key: `upd:vps:${v}`, sev: 2, url: "#/settings?do=srvup", title: "🔄 Máy chủ bot có bản mới",
    body: r.can ? "Cập nhật mất khoảng 1 phút. Lệnh đang mở và lệnh hẹn giữ nguyên." : "Mở Cài đặt → Máy chủ bot để xem cách bật nút cập nhật.",
    acts: [{ a: "srvup", t: "Cập nhật máy chủ", u: "#/settings?do=srvup" }, { a: "chg", t: "Có gì mới", u: "#/changes" }] }]);
  await put({ v, t: S.t, n: 1 }); return "alert";
}
