// Cổng vào trang web: bắt đăng nhập, giới hạn dữ liệu theo gói hội viên.
// Chưa gắn D1 (DB) → giữ nguyên chế độ cũ (Cloudflare Access bảo vệ cả trang).
import { can, ensureSchema, getSession, PLANS, withCookie } from "./_lib/core.js";

const PUBLIC = [/^\/login(\.html)?$/, /^\/login\.js$/, /^\/auth\.css$/, /^\/app\.css$/, /^\/icon\.svg$/, /^\/(apple-touch-icon|icon-192|icon-512|icon-mask-512)\.png$/, /^\/manifest\.webmanifest$/, /^\/splash\//, /^\/sw\.js$/,
  /^\/vendor\//, /^\/favicon\.ico$/, /^\/ban-tin(\/|$)/, /^\/(robots\.txt|sitemap\.xml|rss\.xml)$/, /^\/api\//];
const RULES = PLANS.paths.map((r) => ({ ...r, rx: new RegExp(r.re) }));
const STRIP = PLANS.strip.map((r) => ({ ...r, rx: new RegExp(r.re) }));

// 🛡️ header bảo mật cho MỌI phản hồi (trang, dữ liệu, API): không cho trang khác nhúng MyBit vào khung (chống lừa bấm nút lệnh
//    qua trang giả), trình duyệt không đoán kiểu tệp, không gửi đường dẫn đầy đủ sang trang khác, không xin camera / micro.
//    (_headers của Cloudflare Pages không áp cho phản hồi đi qua Functions → đặt ở đây.)
const SEC = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  // CSP: chỉ chạy mã của chính trang (+ nút Google); chỉ gửi dữ liệu tới danh sách nơi trang thật sự dùng → mã lạ có lọt vào cũng không tuồn dữ liệu ra ngoài được
  "content-security-policy": ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://accounts.google.com", "style-src 'self' 'unsafe-inline' https://accounts.google.com", "img-src 'self' data: blob: https:", "font-src 'self' data:", "media-src 'self' data: blob:",
    "connect-src 'self' data: blob: https://*.binance.com wss://*.binance.com https://*.binance.vision wss://*.binance.vision https://testnet.binancefuture.com https://www.okx.com https://api.coingecko.com https://*.open-meteo.com https://api.bigdatacloud.net https://cdn.jsdelivr.net https://*.currency-api.pages.dev https://accounts.google.com",
    "frame-src https://accounts.google.com", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'"].join("; "),
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "cross-origin-resource-policy": "same-origin",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)",
  "strict-transport-security": "max-age=31536000",
};
export function secure(res) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SEC)) if (!r.headers.has(k)) r.headers.set(k, v);
  return r;
}
const wantsHtml = (request, p) => p === "/" || p.endsWith(".html") || !/\.[a-z0-9]+$/i.test(p) || (request.headers.get("accept") || "").includes("text/html");

export async function onRequest(ctx) { return secure(await gate(ctx)); }
async function gate(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url), p = url.pathname;
  if (!env.DB) {
    // Chế độ cũ chỉ an toàn khi có Cloudflare Access đứng trước. Không có Access và cũng chưa gắn D1 → khoá lại,
    // tránh lộ dữ liệu nếu một lần triển khai bị thiếu cơ sở dữ liệu đăng nhập.
    if (request.headers.get("cf-access-jwt-assertion") || url.hostname === "localhost" || url.hostname === "127.0.0.1") return next();
    if (PUBLIC.some((rx) => rx.test(p)) && !p.startsWith("/api/")) return next();
    return new Response("Hệ thống đăng nhập đang bảo trì – vui lòng thử lại sau ít phút.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "300" } });
  }
  if (PUBLIC.some((rx) => rx.test(p))) return next();
  await ensureSchema(env);
  const s = await getSession(request, env);
  if (!s) {
    if (wantsHtml(request, p)) return Response.redirect(`${url.origin}/login?next=${encodeURIComponent(p + url.search + url.hash)}`, 302);
    return new Response(JSON.stringify({ error: "Chưa đăng nhập" }), { status: 401, headers: { "content-type": "application/json; charset=utf-8" } });
  }
  const rule = RULES.find((r) => r.rx.test(p));
  if (rule && !can(s.ses, rule.feature)) {
    return withCookie(new Response(JSON.stringify({ error: "Tính năng của gói Pro", feature: rule.feature, locked: true }),
      { status: 402, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }), s.setCookie);
  }
  let res = await next();
  const st = STRIP.find((r) => r.rx.test(p));
  if (st && res.ok && !can(s.ses, st.feature)) {
    try {
      const j = await res.json();
      st.keys.forEach((k) => delete j[k]);
      j._locked = { feature: st.feature, keys: st.keys };
      res = new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" } });
    } catch (e) { /* không phải JSON: trả nguyên */ }
  } else if (p.startsWith("/data/")) {
    res = new Response(res.body, res);
    // ?v=<giờ tạo dữ liệu>.<gói> do app.js gắn: đổi dữ liệu hoặc đổi gói = đổi địa chỉ → giữ đệm 1 ngày an toàn
    res.headers.set("cache-control", url.searchParams.get("v") ? "private, max-age=86400" : "private, no-cache");
  } else if (res.ok && /\.(js|css)$/.test(p) && url.searchParams.has("v")) {
    // app.js có gắn phiên bản (?v=<băm>) → lưu đệm lâu dài trên trình duyệt (đổi mã = đổi băm = tải bản mới)
    res = new Response(res.body, res);
    res.headers.set("cache-control", "private, max-age=31536000, immutable");
  }
  return withCookie(res, s.setCookie);
}
