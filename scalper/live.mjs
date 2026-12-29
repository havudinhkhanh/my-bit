// MyBit – ĐẶT LỆNH THẬT trên Binance USDⓈ-M Futures cho phương pháp 🪝 Bắt râu sập (chỉ chạy trên máy chủ riêng).
//
// An toàn – đọc trước:
//   • Khoá API Binance CHỈ nằm trong scalper/.env trên máy chủ này (quyền 600). Không gửi lên trang MyBit, không ai khác thấy.
//     Dùng khoá RIÊNG cho bot: chỉ bật "Futures", TẮT rút tiền, giới hạn IP = IP máy chủ này. Ở môi trường thật, bot kiểm tra
//     quyền của khoá (apiRestrictions) và TỪ CHỐI chạy nếu khoá được phép rút tiền.
//   • Chỉ đặt lệnh khi trên trang: bật "Tài khoản Binance thật", chọn môi trường (Demo = tiền ảo giá thật / Thật), và với môi trường Thật
//     phải gõ xác nhận. Bot không bao giờ dùng quá "Vốn tối đa" anh đặt; ký quỹ cô lập; đòn bẩy thấp; mỗi coin tối đa 1 lần bắt.
//   • Mỗi lệnh khớp luôn có CẮT LỖ trên sàn (STOP_MARKET, đóng toàn bộ) + cắt lỗ dự phòng trên máy chủ; tự đóng sau "giữ" phút.
//   • Không đụng vào coin anh đang có vị thế (do anh tự mở). Lỗi API liên tiếp hoặc lỗ quá giới hạn ngày → ngừng mở mới (lệnh đang mở vẫn được quản lý).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { sgVA, extSet, extExit, extRemind } from "../worker/scalp_core.js";
import { LXW, lxStale, lxArmed, lxLate, lxLateOk } from "../worker/labx.js";
import { SWSL } from "../worker/swing.js";

const BASE = { live: "https://fapi.binance.com", demo: process.env.MYBIT_DEMO_BASE || "https://demo-fapi.binance.com" };     // MYBIT_DEMO_BASE: chỉ để kiểm thử với sàn giả lập
const SAPI = process.env.MYBIT_SAPI || "https://api.binance.com";      // MYBIT_SAPI: chỉ để kiểm thử
const SPOT = { live: "https://api.binance.com", demo: process.env.MYBIT_DEMO_SPOT || "https://demo-api.binance.com" };     // ví Spot (Demo có cổng spot riêng)
const STABLE = { USDT: 1, USDC: 1, FDUSD: 1, BUSD: 1, TUSD: 1, DAI: 1, USD1: 1 };
const vnDay = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
const iso = (t) => new Date(t).toISOString().slice(0, 19);
// sàn hạn chế RIÊNG 1 coin (chỉ cho giảm vị thế / ngừng giao dịch / sắp huỷ niêm yết / mã không hợp lệ) – không phải lỗi tài khoản hay kết nối
const SYMNO = new Set([-4105, -4108, -4140, -4141, -1121]);
const dec = (s) => { const t = String(s); const i = t.indexOf("."); return i < 0 ? 0 : t.replace(/0+$/, "").length - i - 1; };
const fl = (x, step) => Math.floor(x / step + 1e-9) * step;
const ce = (x, step) => Math.ceil(x / step - 1e-9) * step;
// số tiền nhỏ nhất vào được 1 lệnh ở giá px: khối lượng làm tròn XUỐNG theo bước của sàn phải ≥ minQ và giá trị ≥ minN (vd 5 USDT ở giá 0,3 với bước 1 coin → 16 coin = 4,8 USDT: hụt)
const minUsd = (F, px) => Math.ceil(Math.max(F.minQ, ce(F.minN / px, F.step)) * px * 1.015 * 100) / 100;      // +1,5% đệm giá chạy
// giá khớp THẬT của lệnh thị trường: avgPrice; sàn trả "0" (lệnh vừa khớp, phản hồi chưa có giá TB) → tổng tiền / khối lượng đã khớp; không có nữa mới lấy giá đánh dấu
//   (trước: lấy thẳng giá đánh dấu → tin nhắn ghi giá đóng 13,2272 trong khi sàn khớp 13,2221 → lời/lỗ ước lệch với sổ lệnh – Jason 02/12)
const fillPx = (o, fb) => +o?.avgPrice > 0 ? +o.avgPrice : +o?.cumQuote > 0 && +o?.executedQty > 0 ? +o.cumQuote / +o.executedQty : fb;
const minMsg = (usd, q, px, F, sym) => `${usd} USDT chưa đủ 1 lệnh – sàn làm tròn khối lượng theo bước ${F.step} nên chỉ được ${+q.toFixed(8)} ${coin(sym)} ≈ ${(q * px).toFixed(2)} USDT, dưới mức tối thiểu ${F.minN} USDT. Cần ít nhất ~${minUsd(F, px)} USDT`;

// nhãn đầu mọi thông báo của lệnh trên Binance – phân biệt ngay với 🧪 SÀN THỬ
const LTAG = (env) => (env === "live" ? "💰 TIỀN THẬT" : "🟡 DEMO"), coin = (sym) => String(sym || "").replace(/USDT$/, "");
// 🛡️ GIỚI HẠN AN TOÀN CHUNG – cứng trong mã, KHÔNG chỉnh trên trang: cộng MỌI phương pháp (Bắt râu sập + Short coin vừa bơm…).
// Dù thiết lập đặt nhầm (vốn, đòn bẩy, cỡ lệnh, số lệnh) bot cũng không vượt: vượt → bỏ qua lệnh MỚI, lệnh đang mở vẫn được quản lý bình thường.
//   margin  – tổng ký quỹ đang dùng ≤ 80% số dư ví futures (chừa 20% cho phí, funding, dao động)
//   notional– tổng giá trị lệnh ≤ 2× số dư
//   worst   – nếu MỌI lệnh đang mở cùng chạm cắt lỗ / bị thanh lý cùng lúc, mất tối đa 35% số dư
//   dd      – số dư thấp hơn đỉnh cao nhất 30% → ngừng mở mới tới khi anh bấm "Chạy lại" trên trang
const QNAME = { ou: "Cặp coin O-U", rsi2: "RSI(2) Connors", fund: "Funding âm → Long", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý" };      // tên 📐 định lượng như trên web
const RISK = { margin: 0.8, notional: 2, worst: 0.35, dd: 0.3 };
// 💵 thiếu ký quỹ / số dư: sàn từ chối vì HẾT TIỀN TRỐNG, không phải lỗi kết nối hay lỗi mã (Jason duyệt 29/12/2026: không tính vào 5 lỗi làm ngừng cả tài khoản)
const NOMARG = (e) => e?.code === -2019 || e?.code === -2018 || /margin is insufficient|balance is (not sufficient|insufficient)/i.test(e?.message || "");
// 💵 tiền trống không đủ cho mọi mức của 1 lần bắt râu → vào số mức vừa tiền thay vì bỏ cả lần bắt (Jason duyệt 29/12/2026, PLAY 26/12 thiếu ~1 USDT nên bỏ cả 3 mức).
//   Ưu tiên: mua ngay → mức gần / xa theo lv_small. Chỉ BỚT mức / BỚT cỡ, không bao giờ tăng; mỗi mức ≥ minPer. room = tổng giá trị lệnh tiền trống chịu được. null = không đủ cho 1 mức.
export function fitLv(lv, per, perMk, minPer, room, far) {
  const n = Math.min(lv.length, Math.floor(room / minPer + 1e-9)); if (!(n >= 1)) return null;
  const o = [...lv].sort((a, b) => (b.mk ? 1 : 0) - (a.mk ? 1 : 0) || (far ? b.d - a.d : a.d - b.d)).slice(0, n), cap = room / n;
  return { lv: lv.filter((l) => o.includes(l)), per: Math.min(per, cap), perMk: Math.min(perMk, cap) };
}
// 🪝 cỡ lệnh SHORT của Bắt râu (vòng 60): tổng cả lần bắt = `sz` × cỡ bình thường. Sàn bắt mỗi lệnh ≥ minPer → không chia đủ các mức thì BỚT MỨC (giữ mức gần / xa theo lv_small)
//   thay vì đặt đủ mức ở cỡ tối thiểu (khi đó "nửa cỡ" không có tác dụng gì với vốn nhỏ). → { lim: các mức còn đặt, per: giá trị mỗi mức }
export function shortLv(lim, catchN, minPer, sz, far) {
  const n0 = lim.length; if (!n0) return { lim, per: minPer };
  const want = n0 * Math.max(catchN / n0, minPer) * sz, n = Math.max(1, Math.min(n0, Math.floor(want / minPer + 1e-6)));
  return { lim: n === n0 ? lim : [...lim].sort((a, b) => (far ? b.d - a.d : a.d - b.d)).slice(0, n), per: Math.max(want / n, minPer) };
}
export class LiveExec {
  constructor({ core, dir, log }) {
    this.core = core; this.log = log; this.file = path.join(dir, "live.json");
    this.S = { ev: {}, day: { d: vnDay(Date.now()), pnl: 0 }, tot: { n: 0, pnl: 0, win: 0, fees: 0 }, hist: [], log: [], errs: 0, halt: null, seq: 1 };
    try { Object.assign(this.S, JSON.parse(fs.readFileSync(this.file, "utf8"))); } catch (e) { /* tệp mới */ }
    // tổng kết TÁCH RIÊNG Binance thật / Demo (bản cũ cộng chung) – lần đầu dựng lại từ lịch sử lệnh đã đóng
    if (!this.S.totE) { this.S.totE = {}; for (const h of this.S.hist || []) { const T = (this.S.totE[h.env || "demo"] ||= { n: 0, pnl: 0, win: 0, fees: 0 }); T.n++; T.pnl += h.pnl || 0; T.fees += h.fee || 0; if (h.pnl > 0) T.win++; } }
    this.S.dayE ||= {};
    this.st = { checked: null, ok: false, why: "chưa kiểm tra" }; this.fx = {}; this.lev = {}; this.off = 0; this.busy = false; this.q = [];
  }
  // ---------------------------------------------------------------- cấu hình & khoá
  cfg() { return this.core.cfg || {}; }
  env() { return this.cfg().lv_env === "live" ? "live" : "demo"; }
  keys(env = this.env()) { const p = env === "live" ? "BINANCE_LIVE" : "BINANCE_DEMO"; const k = (process.env[`${p}_KEY`] || "").trim(), s = (process.env[`${p}_SECRET`] || "").trim(); return k && s ? { k, s } : null; }
  enabled() {
    const c = this.cfg();
    if (!c.lv_on || !c.enabled) return false;
    if (this.env() === "live" && !c.lv_live_ok) return false;          // môi trường thật: phải gõ xác nhận trên trang
    return true;
  }
  // vốn để tính cỡ lệnh & giới hạn lỗ ngày. Thật: min(Vốn tối đa, số dư ví futures) – hoặc TOÀN BỘ số dư khi bật "Dùng toàn bộ số dư" (lv_all)
  // → lời thì cỡ lệnh tự tăng theo (lãi kép), lỗ thì tự nhỏ lại. Demo: giữ nguyên như cũ (Vốn tối đa).
  // ⛔ ngừng mở lệnh mới khi lỗ trong ngày ≥ lv_daily% vốn – anh có thể TẮT hẳn công tắc này (lv_daily_on = false) trong Thiết lập
  dayLoss(c = this.cfg()) { return c.lv_daily_on !== false && this.S.day.pnl <= -this.base() * c.lv_daily / 100; }      // (trước tự gọi lại chính nó → "Maximum call stack size exceeded" mỗi lần đóng lệnh, chốt chặn lỗ ngày sau khi đóng không chạy)
  base() { const c = this.cfg(); return this.env() === "live" && this.st.bal > 0 ? (c.lv_all ? this.st.bal : Math.min(c.lv_cap, this.st.bal)) : c.lv_cap; }
  say(m, kind = "info") { this.S.log = [...this.S.log.slice(-299), { t: iso(Date.now()), k: kind, m }]; this.log(`💵 ${m}`); this._cap?.push({ k: kind, m }); this.save(); }
  // 🧾 PHẢN HỒI lệnh anh bấm trên trang: gom mọi thông báo máy chủ nói ra trong lúc xử lý 1 lệnh → S.cres (trang đọc theo "at" của lần bấm, hiện ngay kết quả:
  // ✅ đã làm · ⚠️ không làm được + lý do, vd "5 USDT nhỏ hơn mức tối thiểu của sàn"). k "no" = máy chủ từ chối lệnh, "win" = đã đặt / vào, "stop" = lỗi sàn.
  async runCmd(it) {
    const k = typeof it === "string" ? it : it.k, at = typeof it === "string" ? "" : it.at || ""; this._cap = [];
    try { await this.doManual(k); } catch (e) { this.err("lệnh trên trang", e); }
    const C = this._cap; this._cap = null; this.onCmd?.();      // lệnh từ trang vừa làm xong → gửi trạng thái lên trang NGAY (không chờ nhịp 10 giây)
    if (!at) return;
    // ok: 1 đã đặt / vào · 4 đã vào nhưng bước phụ lỗi (vd đặt cắt lỗ) · -1 sàn báo lỗi, không làm được · 0 máy chủ từ chối (có lý do) · 2 đã làm (thông báo thường) · 3 không còn lệnh / vị thế để làm
    const ks = C.map((x) => x.k), ok = ks.includes("win") ? (ks.includes("stop") ? 4 : 1) : ks.includes("stop") ? -1 : ks.includes("no") ? 0 : C.length ? 2 : 3;
    this.S.cres = [...(this.S.cres || []).filter((x) => Date.now() - Date.parse(x.t + "Z") < 3600e3).slice(-29), { at, k: k.slice(0, 80), t: iso(Date.now()), ok, m: C.slice(-5).map((x) => ({ k: x.k, m: String(x.m).slice(0, 400) })) }]; this.save();
  }
  // mỗi thông báo (khớp, đóng, cắt lỗ…) → gửi trạng thái lên trang ngay sau đó (onCmd gom các lần gọi sát nhau thành 1 lần gửi) – trước đây thông báo tới điện thoại
  //   ngay mà thẻ lệnh trên trang chờ tới nhịp gửi 10 giây kế tiếp mới đổi (vd báo "Đã khớp AKE Short" mà thẻ vẫn ghi "chờ khớp")
  // đang xử lý 1 lệnh anh bấm trên trang (_cap) → trang đã hiện kết quả ngay → KHÔNG đẩy thêm thông báo điện thoại cho cùng việc đó (iPhone: banner hệ thống đè lên banner kết quả trong app – Jason 10/12/2026); chuông vẫn ghi
  note(key, sev, title, body, grp = null, url = undefined) { try { this.core.note(`lv:${key}`, sev, title, body, url, grp, !!this._cap); } catch (e) { /* bỏ qua */ } this.onCmd?.(); }
  save() { try { const tmp = this.file + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(this.S)); fs.renameSync(tmp, this.file); } catch (e) { this.log("lưu live.json lỗi", e.message); } }
  // ---------------------------------------------------------------- gọi API Binance (ký HMAC-SHA256)
  async req(method, p, params = {}, signed = true, base = BASE[this.env()], env = this.env()) {
    const K = this.keys(env); if (signed && !K) throw new Error("chưa có khoá API trên máy chủ");
    // ⚡ đặt / huỷ / hỏi lệnh qua WebSocket API (kết nối luôn mở, không mở yêu cầu HTTP mới) – chỉ tài khoản thật; lỗi kết nối → tự dùng REST như cũ
    if (base === BASE.live + "/") base = BASE.live;      // (hỏi lại sau khi WebSocket API mất trả lời: ép đi REST)
    else if (signed && p === "/fapi/v1/order" && env === "live" && base === BASE.live && this.fx2?.apiOk && process.env.MYBIT_WSAPI !== "0") {
      try { return await this.wsOrder(method, params, K); } catch (e) { if (!e.wsFallback) throw e; }
    }
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));
    if (signed) { q.set("recvWindow", "5000"); q.set("timestamp", String(Math.round(Date.now() + this.off))); q.set("signature", crypto.createHmac("sha256", K.s).update(q.toString()).digest("hex")); }
    const t0 = performance.now();
    const r = await fetch(`${base}${p}${q.toString() ? "?" + q : ""}`, { method, headers: K ? { "X-MBX-APIKEY": K.k } : {}, signal: AbortSignal.timeout(10000) });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { /* không phải JSON */ }
    if (method !== "GET" && /\/order$/.test(p)) this.fastRtt(performance.now() - t0);      // ⚡ đo thời gian gửi lệnh → trả lời của sàn
    if (!r.ok || (j && j.code && j.code < 0)) { const e = new Error(`${j?.code ?? r.status} ${j?.msg || t.slice(0, 160)}`); e.code = j?.code; e.sym = params?.symbol; throw e; }
    return j;
  }
  // ---------------------------------------------------------------- TỔNG TÀI SẢN trên Binance (chỉ ĐỌC): mọi ví quy ra USDT, theo từng coin, lịch sử theo giờ
  // Thật: /sapi/v1/asset/wallet/balance (số dư từng ví – Spot, Funding, Earn, Futures, Margin, Bot…, đã quy USDT) + chi tiết coin ở Spot / Funding / Earn / Futures.
  // Demo: sàn Demo không có cổng ví tổng → cộng Spot + Futures. Giá quy đổi: giá Binance spot (1 lần gọi cho mọi coin).
  async prices() {
    if (this.pxm && Date.now() - this.pxAt < 60e3) return this.pxm;
    const r = await fetch("https://api.binance.com/api/v3/ticker/price", { signal: AbortSignal.timeout(10000) }), L = await r.json(), m = { ...STABLE };
    for (const x of L || []) if (x.symbol.endsWith("USDT") && !(x.symbol.slice(0, -4) in STABLE)) m[x.symbol.slice(0, -4)] = +x.price;
    this.pxm = m; this.pxAt = Date.now(); return m;
  }
  async wallet(env) {
    if (!this.keys(env)) return null;
    const P = await this.prices().catch(() => ({ ...STABLE })), W = { env, at: iso(Date.now()), wallets: [], assets: {}, err: [] };
    const pr = (a) => P[a] ?? (a.startsWith("LD") ? P[a.slice(2)] : undefined);
    const add = (where, a0, q) => { if (!(q > 0)) return; const a = a0.startsWith("LD") && pr(a0) != null && P[a0] == null ? a0.slice(2) : a0, u = (pr(a0) || 0) * q; const A = (W.assets[a] ||= { q: 0, usd: 0, w: {} }); A.q += q; A.usd += u; A.w[where] = (A.w[where] || 0) + u; if (pr(a0) == null) W.nopx = [...new Set([...(W.nopx || []), a])]; };
    let earnOk = false;
    if (env === "live") {
      try { const L = await this.req("GET", "/sapi/v1/asset/wallet/balance", { quoteAsset: "USDT" }, true, SAPI, env); W.wallets = (L || []).filter((x) => +x.balance > 0.005).map((x) => [x.walletName, +(+x.balance).toFixed(2)]).sort((a, b) => b[1] - a[1]); } catch (e) { W.err.push("ví tổng: " + e.message); }
      try { const F = await this.req("POST", "/sapi/v1/asset/get-funding-asset", {}, true, SAPI, env); for (const b of F || []) add("Funding", b.asset, +b.free + +b.locked + +b.freeze); } catch (e) { W.err.push("Funding: " + e.message); }
      try { const E = await this.req("GET", "/sapi/v1/simple-earn/flexible/position", { size: 100 }, true, SAPI, env); for (const r of E?.rows || []) add("Earn", r.asset, +r.totalAmount); earnOk = true; } catch (e) { W.err.push("Earn linh hoạt: " + e.message); }
      try { const E = await this.req("GET", "/sapi/v1/simple-earn/locked/position", { size: 100 }, true, SAPI, env); for (const r of E?.rows || []) add("Earn", r.asset, +r.amount); } catch (e) { W.err.push("Earn cố định: " + e.message); }
    }
    try { const a = await this.req("GET", "/api/v3/account", { omitZeroBalances: "true" }, true, SPOT[env], env); for (const b of a.balances || []) { if (earnOk && b.asset.startsWith("LD")) continue; add("Spot", b.asset, +b.free + +b.locked); } } catch (e) { W.err.push("Spot: " + e.message); }
    try {
      const f = await this.req("GET", "/fapi/v3/account", {}, true, BASE[env], env).catch(() => this.req("GET", "/fapi/v2/account", {}, true, BASE[env], env));
      for (const b of f.assets || []) add("Futures", b.asset, +b.marginBalance);
      W.fut = { wallet: +(+f.totalWalletBalance || 0).toFixed(2), upnl: +(+f.totalUnrealizedProfit || 0).toFixed(2), margin: +(+f.totalMarginBalance || 0).toFixed(2), avail: +(+f.availableBalance || 0).toFixed(2) };
    } catch (e) { W.err.push("Futures: " + e.message); }
    // vị thế futures đang mở (để trang Danh mục đồng bộ): [mã, số lượng (+Long/−Short), giá vào, giá mark, đòn bẩy, lời/lỗ đang mở, giá thanh lý, cross/isolated, ký quỹ]
    try {
      const L = await this.req("GET", "/fapi/v2/positionRisk", {}, true, BASE[env], env);
      W.pos = (L || []).filter((x) => +x.positionAmt !== 0).map((x) => [x.symbol, +x.positionAmt, +x.entryPrice, +x.markPrice, +x.leverage || 1, +(+x.unRealizedProfit || 0).toFixed(4), +x.liquidationPrice || 0, x.marginType === "isolated" ? "iso" : "cross", +(+x.isolatedMargin || 0).toFixed(4)]);
    } catch (e) { W.err.push("Vị thế futures: " + e.message); }
    const sumA = Object.values(W.assets).reduce((s2, a) => s2 + a.usd, 0);
    W.total = +(W.wallets.length ? W.wallets.reduce((s2, w) => s2 + w[1], 0) : sumA).toFixed(2);
    if (!W.wallets.length) { const by = {}; for (const a of Object.values(W.assets)) for (const [k, v] of Object.entries(a.w)) by[k] = (by[k] || 0) + v; W.wallets = Object.entries(by).map(([k, v]) => [k, +v.toFixed(2)]).sort((a, b) => b[1] - a[1]); }
    W.assets = Object.entries(W.assets).map(([a, x]) => [a, +x.q.toPrecision(8), +x.usd.toFixed(2), Object.fromEntries(Object.entries(x.w).map(([k, v]) => [k, +v.toFixed(2)]))]).sort((a, b) => b[2] - a[2]).slice(0, 40);
    if (!(W.total > 0) && W.err.length) return W;
    const H = ((this.S.walH ||= {})[env] ||= []), m = Math.floor(Date.now() / 60000);      // lịch sử theo giờ, 60 ngày
    if (H.length && m - H[H.length - 1][0] < 55) H[H.length - 1] = [H[H.length - 1][0], W.total]; else H.push([m, W.total]);
    if (H.length > 1440) H.splice(0, H.length - 1440);
    return W;
  }
  async wallets() {
    for (const env of ["demo", "live"]) {
      if (!this.keys(env)) continue;
      try {
        const W = await this.wallet(env); if (W) (this.S.wal ||= {})[env] = W;
        if (W?.fut?.margin > 0) {
          const m = Math.floor(Date.now() / 60000), v = W.fut.margin, E = ((this.S.eqH ||= {})[env] ||= []);
          E.push([m, v]); if (E.length > 2100) E.splice(0, E.length - 2100);      // tài sản futures (gồm lãi/lỗ đang mở), 5 phút 1 điểm, 7 ngày
          // lịch sử dài: mỗi giờ 1 điểm (~400 ngày) + mỗi ngày 1 điểm (10 năm) – điểm cuối của giờ/ngày = số mới nhất
          const put = (A, k, cap) => { if (A.length && A[A.length - 1][0] === k) A[A.length - 1][1] = v; else A.push([k, v]); if (A.length > cap) A.splice(0, A.length - cap); };
          const Hr = ((this.S.eqHr ||= {})[env] ||= []), Dy = ((this.S.eqDay ||= {})[env] ||= []);
          if (!Hr.length && E.length > 1) for (const [m0, v0] of E.slice(0, -1)) { const k = Math.floor(m0 / 60) * 60; if (Hr.length && Hr[Hr.length - 1][0] === k) Hr[Hr.length - 1][1] = v0; else Hr.push([k, v0]); }      // lần đầu: lấy từ lịch sử 5 phút có sẵn
          if (!Dy.length && Hr.length) for (const [m0, v0] of Hr) { const k = Math.floor((m0 + 420) / 1440) * 1440 - 420; if (Dy.length && Dy[Dy.length - 1][0] === k) Dy[Dy.length - 1][1] = v0; else Dy.push([k, v0]); }
          put(Hr, Math.floor(m / 60) * 60, 9600); put(Dy, Math.floor((m + 420) / 1440) * 1440 - 420, 3650);      // ngày theo giờ Việt Nam
          await this.flows(env);
        }
      } catch (e) { ((this.S.wal ||= {})[env] ||= {}).err = [e.message]; }
    }
    this.save();
  }
  // ---------------------------------------------------------------- kiểm tra tài khoản (mỗi 5 phút)
  async check() {
    const env = this.env(), st = { env, checked: iso(Date.now()), keys: !!this.keys(), ok: false, why: "" };
    try {
      if (!st.keys) { st.why = `chưa có khoá ${env === "live" ? "Binance thật" : "Binance Demo"} trên máy chủ – chạy: sudo bash /opt/my-bit/scalper/install.sh --binance`; return (this.st = st); }
      const t = await this.req("GET", "/fapi/v1/time", {}, false); this.off = t.serverTime - Date.now();
      const dual = await this.req("GET", "/fapi/v1/positionSide/dual"); st.dual = !!dual.dualSidePosition;
      const bal = await this.req("GET", "/fapi/v2/balance").catch(() => this.req("GET", "/fapi/v3/balance"));
      const u = (bal || []).find((b) => b.asset === "USDT"); st.bal = u ? +(+u.balance).toFixed(2) : 0; st.avail = u ? +(+u.availableBalance).toFixed(2) : 0;
      { const B = ((this.S.bal ||= {})[env] ||= {}), d = vnDay(Date.now()); B[d] = [B[d]?.[0] ?? st.bal, st.bal]; this.save(); }      // số dư đầu / cuối ngày
      { // 🛡️ số dư thấp hơn đỉnh 30% → ngừng mở mới (rút tiền / chuyển ví cũng làm số dư giảm: bấm "Chạy lại" để đặt lại đỉnh)
        const P = (this.S.peak ||= {}); if (st.bal > 0 && !(P[env] >= st.bal)) P[env] = st.bal;
        if (st.bal > 0 && P[env] > 0 && st.bal < P[env] * (1 - RISK.dd) && !this.S.halt) {
          this.S.halt = `số dư ${st.bal} USDT thấp hơn mức cao nhất ${P[env].toFixed(2)} USDT quá ${RISK.dd * 100}% – ngừng mở lệnh mới để anh xem lại (nếu do rút / chuyển tiền: bấm "Chạy lại")`;
          this.say(`⛔ ${this.S.halt}`, "stop"); this.note(`dd:${vnDay(Date.now())}`, 3, `${LTAG(env)} · ⛔ Ngừng mở lệnh mới`, this.S.halt);
        }
      }
      if (env === "live") {
        const R = await this.req("GET", "/sapi/v1/account/apiRestrictions", {}, true, SAPI);
        st.restr = { withdraw: !!R.enableWithdrawals, futures: !!R.enableFutures, ip: !!R.ipRestrict };
        if (st.restr.withdraw) { st.why = "khoá API đang được phép RÚT TIỀN – bot từ chối chạy. Vào Binance → Quản lý API → tắt quyền rút tiền (nên tạo khoá riêng cho bot)."; return (this.st = st); }
        if (!st.restr.futures) { st.why = "khoá API chưa bật quyền Futures"; return (this.st = st); }
      }
      if (st.dual) { st.why = "tài khoản đang bật chế độ Hedge (2 chiều) – bot cần chế độ One-way: Binance Futures → ⚙️ → Chế độ vị thế → One-way"; return (this.st = st); }
      st.ok = true; st.why = env === "live" && !st.restr?.ip ? "khoá chưa giới hạn IP – nên giới hạn IP = IP máy chủ này" : "";
      if (this.S.errs >= 5 && !this.S.halt) { /* giữ nguyên ngừng do lỗi */ }
    } catch (e) { st.why = `không kiểm tra được tài khoản: ${e.message}`; }
    return (this.st = st);
  }
  // ---------------------------------------------------------------- bộ lọc giá / khối lượng của từng hợp đồng
  async filters(sym) {
    if (!this.fxAt || Date.now() - this.fxAt > 6 * 3600e3) {
      const j = await this.req("GET", "/fapi/v1/exchangeInfo", {}, false);
      this.fx = {}; this.fxAt = Date.now();
      for (const s of j.symbols || []) {
        if (s.contractType !== "PERPETUAL" || s.status !== "TRADING") continue;
        const F = Object.fromEntries((s.filters || []).map((f) => [f.filterType, f]));
        this.fx[s.symbol] = { tick: +F.PRICE_FILTER.tickSize, td: dec(F.PRICE_FILTER.tickSize), step: +F.LOT_SIZE.stepSize, sd: dec(F.LOT_SIZE.stepSize), minQ: +F.LOT_SIZE.minQty,
          minN: +(F.MIN_NOTIONAL?.notional ?? 5), up: +(F.PERCENT_PRICE?.multiplierUp ?? 1.05), dn: +(F.PERCENT_PRICE?.multiplierDown ?? 0.95) };
      }
    }
    return this.fx[sym] || null;
  }
  mark(id) {
    const b = this.fx2?.bt?.[id]; if (b && Date.now() - b.t < 3000) return (b.bid + b.ask) / 2;      // ⚡ giá mua/bán tốt nhất cập nhật tức thì (bookTicker) cho coin bot đang giữ
    const x = this.core.M?.[id]; return x?.bid && x?.ask ? (x.bid + x.ask) / 2 : null;
  }
  // ---------------------------------------------------------------- ⚡ ĐƯỜNG NHANH (26/11/2026)
  // 1) Luồng tài khoản (User Data Stream): sàn ĐẨY báo khớp / huỷ / cắt lỗ ngay khi xảy ra → kiểm lệnh & xử lý NGAY (trước: hỏi sàn mỗi ~4 giây)
  // 2) bookTicker riêng cho coin đang có lệnh: giá mua / bán tốt nhất từng nhịp (trước: sổ lệnh chụp 100–500 ms) → cắt lỗ đuổi / đóng chính xác hơn
  // 3) Giữ kết nối HTTPS tới sàn luôn "ấm" khi có lệnh (hỏi giờ sàn mỗi 3 giây) → gửi lệnh không mất 100–300 ms bắt tay TLS; đồng bộ giờ sàn theo độ trễ thật
  // Lỗi / mất luồng → tự quay về cách cũ (hỏi sàn định kỳ) và tự nối lại; không đổi luật vào / ra lệnh nào.
  async wsOrder(method, params, K) {
    const F = this.fx2, M = { POST: "order.place", DELETE: "order.cancel", GET: "order.status" }[method];
    const P = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));
    if (method === "POST" && !P.newClientOrderId) P.newClientOrderId = `mbw${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;      // có mã riêng → nếu mất trả lời vẫn hỏi lại được, không đặt trùng
    P.apiKey = K.k; P.recvWindow = "5000"; P.timestamp = String(Math.round(Date.now() + this.off));
    P.signature = crypto.createHmac("sha256", K.s).update(Object.keys(P).sort().map((k) => `${k}=${P[k]}`).join("&")).digest("hex");
    const id = `w${++F.apiSeq}`, t0 = performance.now();
    const r = await new Promise((res, rej) => {
      const tm = setTimeout(() => { delete F.pend[id]; const e = new Error("WebSocket API không trả lời"); e.timeout = true; rej(e); }, 2500);
      F.pend[id] = { res: (x) => { clearTimeout(tm); res(x); }, rej: (e) => { clearTimeout(tm); rej(e); } };
      try { F.api.send(JSON.stringify({ id, method: M, params: P })); } catch (e) { clearTimeout(tm); delete F.pend[id]; e.wsFallback = true; rej(e); }
    }).catch(async (e) => {
      if (!e.timeout) throw e;
      if (method !== "POST") { e.wsFallback = true; throw e; }
      // đặt lệnh mà mất trả lời: hỏi lại bằng REST theo mã lệnh – có rồi thì dùng, chưa có mới gửi lại bằng REST (cùng mã)
      const o = await this.req("GET", "/fapi/v1/order", { symbol: P.symbol, origClientOrderId: P.newClientOrderId }, true, BASE.live + "/", "live").catch(() => null);
      if (o && o.orderId) return { status: 200, result: o };
      const e2 = new Error("WebSocket API mất trả lời – gửi lại bằng REST"); e2.wsFallback = true; params.newClientOrderId = P.newClientOrderId; throw e2;
    });
    if (method !== "GET") this.fastRtt(performance.now() - t0, "ws");
    if (r.status !== 200 || r.error) {
      const e = new Error(`${r.error?.code ?? r.status} ${r.error?.msg || "lỗi WebSocket API"}`); e.code = r.error?.code; e.sym = P.symbol;
      // lỗi chữ ký / khoá / giờ / phương thức của riêng cổng WebSocket → tắt cổng này, gửi lại lệnh bằng REST (lệnh chưa tới sàn nên không trùng)
      if ([-1021, -1022, -2014, -2015, -1000, -1102, -1101, -1100, -1003].includes(e.code)) { F.apiOk = false; F.apiNext = Date.now() + 3600e3; try { F.api?.close(); } catch (x) { /* bỏ qua */ } this.log(`⚡ WebSocket API lỗi ${e.message} – tạm dùng REST 1 giờ`); e.wsFallback = true; }
      throw e;
    }
    return r.result;
  }
  fastRtt(ms) { const F = (this.fx2 ||= {}); F.rtt = F.rtt == null ? ms : F.rtt * 0.8 + ms * 0.2; F.rttN = (F.rttN || 0) + 1; }
  kick() { if (this.busy) { this.again = true; return; } setTimeout(() => this.tick().catch(() => {}), 0); }
  async fast() {
    const F = (this.fx2 ||= {}), env = this.env(), now = Date.now(), A = this.active(); F.bt ||= {};
    if (!this.keys(env) || process.env.MYBIT_FAST === "0") return;
    // (1) luồng tài khoản
    const want = this.cfg().lv_on || A.length;
    if (want && (!F.uds || F.udsEnv !== env) && !(F.udsNext > now)) {
      F.udsNext = now + 30e3;
      try {
        if (F.uds) { try { F.uds.close(); } catch (e) { /* bỏ qua */ } F.uds = null; }
        const j = await this.req("POST", "/fapi/v1/listenKey", {}, false); F.lk = j.listenKey; F.lkAt = now; F.udsEnv = env;
        const url = (env === "live" ? "wss://fstream.binance.com/ws/" : process.env.MYBIT_DEMO_WS || "wss://fstream.binancefuture.com/ws/") + F.lk;
        const ws = new WebSocket(url); F.uds = ws;
        ws.addEventListener("open", () => { F.udsOk = true; F.udsAt = Date.now(); if (!F.udsSaid) { F.udsSaid = 1; this.log("⚡ luồng tài khoản Binance: đã nối – báo khớp lệnh tức thì"); } });
        ws.addEventListener("message", (m) => { try { this.onUds(JSON.parse(m.data)); } catch (e) { /* bỏ qua */ } });
        ws.addEventListener("close", () => { if (F.uds === ws) { F.uds = null; F.udsOk = false; F.udsNext = Date.now() + 5000; } });
        ws.addEventListener("error", () => { /* close sẽ tới sau */ });
      } catch (e) { F.udsOk = false; if (!F.udsErrAt || now - F.udsErrAt > 1800e3) { F.udsErrAt = now; this.log(`⚡ luồng tài khoản chưa nối được (${e.message}) – dùng cách cũ: hỏi sàn mỗi ~4 giây`); } }
    }
    if (F.uds && F.lk && now - (F.lkAt || 0) > 25 * 60e3) { F.lkAt = now; this.req("PUT", "/fapi/v1/listenKey", {}, false).catch(() => { try { F.uds?.close(); } catch (e) { /* bỏ qua */ } }); }      // gia hạn mỗi 25 phút (sàn huỷ sau 60)
    // (1b) WebSocket API để gửi lệnh (tài khoản thật)
    if (want && env === "live" && process.env.MYBIT_WSAPI !== "0" && !F.api && !(F.apiNext > now)) {
      F.apiNext = now + 30e3; F.pend ||= {}; F.apiSeq ||= 0;
      try {
        const ws = new WebSocket(process.env.MYBIT_WSAPI_URL || "wss://ws-fapi.binance.com/ws-fapi/v1"); F.api = ws;
        ws.addEventListener("open", () => { F.apiOk = true; if (!F.apiSaid) { F.apiSaid = 1; this.log("⚡ WebSocket API Binance: đã nối – đặt / huỷ lệnh qua kết nối luôn mở"); } });
        ws.addEventListener("message", (m) => { try { const d = JSON.parse(m.data); const P = F.pend[d.id]; if (P) { delete F.pend[d.id]; P.res(d); } } catch (e) { /* bỏ qua */ } });
        ws.addEventListener("close", () => { if (F.api !== ws) return; F.api = null; F.apiOk = false; F.apiNext = Date.now() + 5000; for (const [k, P] of Object.entries(F.pend)) { delete F.pend[k]; const e = new Error("WebSocket API đóng"); e.timeout = true; P.rej(e); } });
        ws.addEventListener("error", () => { /* close sẽ tới sau */ });
      } catch (e) { F.apiOk = false; }
    }
    // (2) bookTicker cho coin đang có lệnh
    const syms = [...new Set(A.map((e) => e.sym))].sort(), key = syms.join(",");
    F.k2s = Object.fromEntries(A.map((e) => [e.k || coin(e.sym) + ":F", e.sym]));
    if (key !== F.btKey) {
      F.btKey = key; try { F.btWs?.close(); } catch (e) { /* bỏ qua */ } F.btWs = null;
      if (syms.length) {
        const ws = new WebSocket(`wss://fstream.binance.com/stream?streams=${syms.map((s) => s.toLowerCase() + "@bookTicker").join("/")}`); F.btWs = ws;
        const s2k = Object.fromEntries(Object.entries(F.k2s).map(([k, s]) => [s, k]));
        ws.addEventListener("message", (m) => { try { const d = JSON.parse(m.data).data; const k = s2k[d.s]; if (k) F.bt[k] = { bid: +d.b, ask: +d.a, t: Date.now() }; } catch (e) { /* bỏ qua */ } });
        ws.addEventListener("close", () => { if (F.btWs === ws) { F.btWs = null; F.btKey = null; } });
      }
    }
    // (3) giữ kết nối ấm + đồng bộ giờ sàn khi đang có lệnh
    if (A.length && !(now - (F.pingAt || 0) < 3000)) {
      F.pingAt = now; const t0 = Date.now();
      this.req("GET", "/fapi/v1/time", {}, false).then((t) => { const rt = Date.now() - t0; if (rt < 1500) this.off = Math.round(t.serverTime + rt / 2 - Date.now()); /* làm tròn: timestamp lẻ (.5) → sàn báo -1102 */ F.ping = rt; }).catch(() => {});
    }
  }
  // 🚪 GIÁ VỪA RA (Jason 23/12: hay vào lại sau vài nhịp → cần thấy ngay giá lệnh vừa đóng): sàn báo khớp 1 lệnh ĐÓNG (anh đóng trên app, trên trang, hay bot đóng) → nhớ giá khớp TB theo mã.
  //   Chỉ ghi để hiện trên biểu đồ + đọc lại vị thế / sổ lệnh tay sớm hơn; không đặt, không sửa lệnh nào.
  exitSeen(o, T) {
    if (o.x !== "TRADE" || !(o.R === true || o.cp === true || +o.rp)) return; const x = +o.ap || +o.L; if (!(x > 0)) return;
    const env = this.fx2?.udsEnv || this.env(), M = ((this.S.xl ||= {})[env] ||= {}), b = /^m[bq]/.test(String(o.c || "")) ? 1 : 0;
    M[o.s] = { x: +x.toPrecision(10), t: iso(+o.T || +T || Date.now()), q: +o.z || 0, sd: o.S === "SELL" ? 1 : -1, b };
    const K = Object.keys(M); if (K.length > 80) for (const k of K.sort((p, q) => (M[p].t < M[q].t ? -1 : 1)).slice(0, K.length - 80)) delete M[k];
    if (!b) { const now = Date.now(); this.mAt = Math.min(this.mAt || 0, now - 17e3); this.mhAt = Math.min(this.mhAt || 0, now - 290e3); this.kick(); }      // vị thế đọc lại sau ~3 giây, sổ lệnh tay sau ~10 giây (trước 20 giây / 5 phút)
  }
  onUds(d) {
    const F = this.fx2;
    if (d.e === "ORDER_TRADE_UPDATE" && d.o) {
      const o = d.o; F.lastEv = Date.now(); this.exitSeen(o, d.T);
      for (const ev of this.active()) {
        if (ev.sym !== o.s) continue;
        if (ev.lv?.some((l) => l.cid === o.c) || o.ot === "STOP_MARKET" || o.o === "STOP_MARKET" || o.R === true) { ev.qAt = 0; ev.pAt = 0; this.kick(); }
      }
    } else if (d.e === "ACCOUNT_UPDATE") { for (const ev of this.active()) ev.pAt = 0; this.kick(); }
    else if (d.e === "listenKeyExpired") { try { F.uds?.close(); } catch (e) { /* bỏ qua */ } }
  }
  // ⏰ SẮP TỚI GIỜ TỰ ĐÓNG MÀ LỆNH ĐANG LỖ → thông báo hỏi anh làm gì tiếp (để bot đóng / gia hạn / ra ở đỉnh nhịp nảy / về hoà vốn / đóng ngay).
  //    1 lần cho mỗi mốc giờ đóng (gia hạn → mốc mới → có thể hỏi lại). Lệnh anh đã chọn giữ / gia hạn kiểu khác (xm) thì không hỏi. Không tự đổi gì.
  askNear(o, kind, id, sym, end, hold, upnl, pr) {
    if (!o || o.keep || o.xm || !(end > 0) || !isFinite(pr) || !isFinite(upnl)) return;
    const now = Date.now(), left = end - now, lead = Math.min(kind === "swp" ? 3 * 3600e3 : 15 * 60e3, Math.max(3 * 60e3, hold * 0.17));
    if (left <= 0 || left > lead || pr > -0.1 || o.askAt === end) return;
    { const vh = new Date(now + 7 * 3600e3).getUTCHours(); if (vh >= 23 || vh < 7) return; }      // 😴 23:00–07:00 giờ VN không gọi dậy – lệnh đóng trong đêm đã có bản tin 22:00 (expDigest)
    o.askAt = end; this.save();
    const mm = Math.max(1, Math.round(left / 60e3)), hm = new Date(end + 7 * 3600e3).toISOString().slice(11, 16), lt = mm >= 120 ? `${(mm / 60).toFixed(1)} giờ` : `${mm} phút`;
    const tip = kind === "lv" ? " · Kiểm chứng 22 tháng: lệnh còn lỗ gần hết giờ, ra ở đỉnh nhịp nảy kế tiếp nhỉnh hơn đóng đúng giờ (+154% so với +146% cả giai đoạn)." : "";
    this.note(`ask${kind === "lv" ? "" : kind === "swp" ? "w" : "q"}:${id}:${Math.round(end / 6e4)}`, 2,
      `${LTAG(o.env || this.env())} · ⏰ ${coin(sym)} sắp tự đóng – đang lỗ ${upnl.toFixed(2)} USDT (${pr.toFixed(2)}%)`,
      `Bot sẽ đóng lúc ${hm} (còn ${lt}) theo chiến lược. Anh muốn: để bot đóng đúng giờ · gia hạn thêm giờ · ra ở đỉnh nhịp nảy · chờ về hoà vốn · hay đóng ngay?${tip}`, `lv:${id}`);
  }
  // 💵 LỜI/LỖ RÒNG nếu đóng ngay (cùng công thức với thẻ & số chốt sổ): lời giá + phần đã chốt trước − phí đã trả − phí đóng (taker) + funding
  //   (06/12: trước "đang lỗ" chỉ xét lời giá → lệnh +0,0x theo giá nhưng âm sau phí bị bỏ sót, số tiền báo lệch số chốt sổ)
  netU(o, g, xN) { return g + (+o.prp || 0) - (+(o.feeA ?? o.fees) || 0) - xN * (+this.cfg().fee_t || 0.05) / 100 + (+(o.fundA ?? o.fund) || 0); }
  // ⏰ DANH SÁCH LỆNH SẼ TỰ ĐÓNG MÀ ĐANG LỖ (bot / Short bơm / định lượng trên Binance) – lệnh anh đã chọn giữ / chờ hoà vốn (xm) thì bỏ qua
  expList(now = Date.now()) {
    const L = [], add = (o, kind, id, sym, end, u, pr) => { if (!o || o.done || o.xm || !(end > now) || !(u < 0) || !isFinite(pr)) return; L.push({ kind, id, sym, end, u, pr, env: o.env || this.env() }); };
    for (const ev of this.active()) if (ev.pos?.q > 0 && ev.pos.ap > 0) { const m = this.mark(ev.k); if (m) { const u = this.netU(ev, ev.side * ev.pos.q * (m - ev.pos.ap), ev.pos.q * m); add(ev, "lv", ev.id, ev.sym, ev.pos.t1 + ev.hold * 60e3, u, u / (ev.pos.q * ev.pos.ap) * 100); } }
    for (const p of this.swOpen()) { const m = this.core.sw?.px?.[p.sym]?.m; if (m > 0 && p.ap > 0) { const u = this.netU(p, -p.q * (m - p.ap), p.q * m); add(p, "swp", p.id, p.sym, p.exp, u, u / (p.q * p.ap) * 100); } }
    for (const p of this.qOpen()) { let u = 0, ok = (p.legs || []).length > 0; for (const g of p.legs || []) { const m = this.qmid(g.sym); if (!(m > 0)) { ok = false; break; } u += g.side * g.q * (m - g.ap); } if (ok && p.N > 0) { u = this.netU(p, u, p.legs.reduce((a, g) => a + g.q * (this.qmid(g.sym) || g.ap), 0)); add(p, "lq", p.id, p.legs.map((g) => coin(g.sym)).join("/"), p.exp, u, u / p.N * 100); } }
    return L.sort((a, b) => a.end - b.end);
  }
  // 📰 BẢN TIN 2 LẦN / NGÀY (giờ VN, lúc anh còn thức): 09:00 → lệnh sẽ tự đóng trong 24 giờ tới mà còn lỗ · 22:00 → lệnh sẽ tự đóng trong đêm (tới 09:00 sáng mai)
  //   1 lần / mốc / ngày (ghi S.xd), cửa sổ 30 phút đầu giờ (máy chủ khởi động lại giữa chừng vẫn gửi). Bấm thông báo → trang "Sắp tự đóng" gia hạn từng lệnh.
  // ☀️ BẢN TIN SÁNG (Jason 19/12/2026 "bản tin sau 7g30 gửi về điện thoại"): 08:00–08:59 giờ VN, 1 lần / ngày (S.mb) – sau lượt đổi danh mục 7g30
  //    hôm qua bot / tay lời lỗ bao nhiêu · sáng nay danh mục mở / đóng gì · đang mở bao nhiêu, lệnh nào CHƯA có cắt lỗ, gần thanh lý nhất · CHỈ gửi thông báo
  morningBrief() {
    const c = this.cfg(); if (c.lv_mb === false) return;
    const now = Date.now(), vn = new Date(now + 7 * 3600e3); if (vn.getUTCHours() !== 8) return;
    const d = vnDay(now), env = this.env(); if (this.S.mb === d) return;
    const M = this.S.man; if (!M || M.env !== env || now - Date.parse(M.at + "Z") > 10 * 60e3) return;      // chờ có vị thế mới đọc (≤ 10 phút) rồi mới gửi
    this.S.mb = d; this.save();
    const yd = vnDay(now - 864e5), t7 = Date.parse(d + "T00:00:00Z") - 7 * 3600e3 + 7 * 3600e3;      // 07:00 VN hôm nay (= 00:00 UTC)
    const B = this.S.hist.filter((h) => (h.env || env) === env && h.t2 && vnDay(Date.parse(h.t2 + "Z")) === yd), Hm = Object.values(this.S.mh?.[env]?.L || {}).filter((h) => h.t2 && vnDay(Date.parse(h.t2 + "Z")) === yd);
    const sum = (A) => A.reduce((a, h) => a + (+h.pnl || 0), 0), f2 = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;
    const cl = this.S.hist.filter((h) => (h.env || env) === env && h.strat === "q_lab" && h.t2 && Date.parse(h.t2 + "Z") >= t7), op = this.qOpen().filter((p) => (p.env || env) === env && p.lab && +p.t0 >= t7);
    const pos = M.pos || [], ord = M.ord || {}, bot = this.botSyms();
    const noSl = pos.filter((p) => { if (p.bot || bot.has(p.sym)) { const q = this.qOpen().find((x) => x.legs?.some((L) => L.sym === p.sym)); return !!q && !q.legs.some((L) => L.stop); } return !(ord[p.sym] || []).some((o) => /STOP|TRAILING/.test(String(o.type)) && o.side === (p.amt > 0 ? "SELL" : "BUY")); });
    const dist = (p) => (p.liq > 0 && p.mk > 0 ? (p.amt > 0 ? (p.mk - p.liq) / p.mk : (p.liq - p.mk) / p.mk) * 100 : null), nr = pos.filter((p) => dist(p) != null).sort((a, b) => dist(a) - dist(b))[0];
    const up = pos.reduce((a, p) => a + (+p.up || 0), 0);
    const L = [`Hôm qua: bot ${B.length} lệnh ${f2(sum(B))} USDT · lệnh tay ${Hm.length} lệnh ${f2(sum(Hm))} USDT`,
      cl.length || op.length ? `Sáng nay danh mục: mở ${op.length}${op.length ? ` (${op.slice(0, 6).map((p) => coin(p.legs[0].sym) + (p.legs[0].side > 0 ? "↑" : "↓")).join(" ")})` : ""} · đóng ${cl.length}${cl.length ? ` ${f2(sum(cl))} USDT` : ""}` : "Sáng nay danh mục: không đổi",
      `Đang mở ${pos.length} vị thế · lời/lỗ tạm ${f2(up)} USDT${nr ? ` · gần thanh lý nhất ${coin(nr.sym)} còn ${dist(nr).toFixed(0)}%` : ""}`,
      noSl.length ? `⚠️ Chưa có cắt lỗ: ${noSl.map((p) => `${coin(p.sym)} ${p.amt > 0 ? "Long" : "Short"}`).join(", ")}` : "Mọi vị thế đã có cắt lỗ"];
    this.note(`mb:${d}`, noSl.length ? 2 : 1, `${LTAG(env)} · ☀️ Bản tin sáng: hôm qua ${f2(sum(B) + sum(Hm))} USDT · ${pos.length} vị thế đang mở`, L.join("\n"), null, "#/risk");
    this.say(`☀️ Bản tin sáng đã gửi: ${L.join(" · ")}`, "info");
  }
  // 🔔 NHẮC LỆNH TAY NGUY HIỂM (Jason 19/12/2026): lệnh tay lỗ ≥ X% ký quỹ · cách thanh lý < Y% · giữ quá Z giờ → gửi thông báo.
  //    CHỈ NHẮC – không đặt / sửa / huỷ / đóng lệnh nào (nguyên tắc bot không đụng lệnh tay). Mỗi mốc nhắc 1 lần / vị thế; lỗ sâu thêm mỗi 25% ký quỹ nhắc tiếp.
  mWatch(env, pos) {
    const c = this.cfg(); if (c.lv_mal === false) return;
    const X = Math.max(10, Math.min(95, +c.lv_malL || 40)), Y = Math.max(3, Math.min(50, +c.lv_malQ || 15)), Z = Math.max(1, Math.min(720, +c.lv_malH || 48)), now = Date.now(), bot = this.botSyms();
    const W = ((this.S.mal ||= {})[env] ||= {}), live = new Set();
    for (const p of pos) {
      if (p.bot || bot.has(p.sym) || !+p.amt) continue;
      const key = `${p.sym}:${p.amt > 0 ? "L" : "S"}:${p.t1 || ""}`; live.add(key); const R = (W[key] ||= {});
      const mg = p.im > 0 ? p.im : Math.abs(p.amt) * p.ep / Math.max(1, p.lev), lossP = mg > 0 ? -(+p.up || 0) / mg * 100 : 0;
      const dist = p.liq > 0 && p.mk > 0 ? (p.amt > 0 ? (p.mk - p.liq) / p.mk : (p.liq - p.mk) / p.mk) * 100 : null, held = p.t1 ? (now - Date.parse(p.t1 + "Z")) / 3600e3 : null;
      const nm = `${coin(p.sym)} ${p.amt > 0 ? "Long" : "Short"} x${p.lev}`, url = `#/bot/scalp?man=${encodeURIComponent(p.sym)}`;
      const lv = lossP >= X ? Math.floor((lossP - X) / 25) + 1 : 0;
      if (lv > (R.loss || 0)) { R.loss = lv; this.note(`mal:${key}:loss${lv}`, 2, `${LTAG(env)} · 🔔 Lệnh tay ${nm} đang lỗ ${lossP.toFixed(0)}% ký quỹ`, `Lời/lỗ tạm ${(+p.up).toFixed(2)} USDT trên ký quỹ ${mg.toFixed(2)} USDT. Bot không tự đóng lệnh tay – anh xem có cần cắt lỗ / giảm vị thế không.`, null, url); }
      if (dist != null && dist < Y && !R.liq) { R.liq = 1; this.note(`mal:${key}:liq`, 3, `${LTAG(env)} · 🔔 Lệnh tay ${nm} chỉ còn cách thanh lý ${dist.toFixed(1)}%`, `Giá đánh dấu ${p.mk} · giá thanh lý ${p.liq}. Bot không tự đóng lệnh tay – nạp thêm ký quỹ, giảm vị thế hoặc cắt lỗ.`, null, url); }
      if (dist != null && dist >= Y * 1.5 && R.liq) R.liq = 0;      // đã xa lại → lần sau áp sát thì nhắc tiếp
      if (held != null && held >= Z && !R.hold) { R.hold = 1; this.note(`mal:${key}:hold`, 1, `${LTAG(env)} · 🔔 Lệnh tay ${nm} đã giữ ${held.toFixed(0)} giờ`, `Lời/lỗ tạm ${(+p.up).toFixed(2)} USDT. Nhắc để anh xem lại – bot không tự đóng lệnh tay.`, null, url); }
    }
    for (const k of Object.keys(W)) if (!live.has(k)) delete W[k];
  }
  expDigest() {
    const now = Date.now(), vn = new Date(now + 7 * 3600e3), h = vn.getUTCHours(), d = vn.toISOString().slice(0, 10);
    const slot = h === 9 ? "am" : h === 22 ? "pm" : null; if (!slot || vn.getUTCMinutes() >= 30) return;
    const X = (this.S.xd ||= {}); if (X[slot] === d) return; X[slot] = d; this.save();
    const am9 = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 2), until = slot === "am" ? now + 24 * 3600e3 : am9 + 24 * 3600e3;      // 09:00 VN = 02:00 UTC
    const L = this.expList(now).filter((x) => x.end <= until); if (!L.length) return;
    const hm = (t) => { const z = new Date(t + 7 * 3600e3).toISOString(); return z.slice(11, 16) + (z.slice(0, 10) !== d ? ` ${z.slice(8, 10)}/${z.slice(5, 7)}` : ""); };
    const tot = L.reduce((a, x) => a + x.u, 0), NM = { lv: "🪝", swp: "🚀", lq: "📐" };
    const body = L.slice(0, 8).map((x) => `${NM[x.kind] || ""} ${coin(x.sym)} ${x.u.toFixed(2)} USDT (${x.pr.toFixed(1)}%) · tự đóng ${hm(x.end)}`).join("\n") + (L.length > 8 ? `\n… và ${L.length - 8} lệnh nữa` : "") + "\nCân nhắc gia hạn hoặc chờ về hoà vốn – bấm để xem và gia hạn từng lệnh.";
    this.note(`xd:${d}:${slot}`, 2, `${LTAG(this.env())} · ⏰ ${L.length} lệnh sẽ tự đóng ${slot === "am" ? "trong 24 giờ tới" : "trong đêm nay"} mà còn lỗ ${tot.toFixed(2)} USDT`, body, null, "#/bot/scalp?do=exp");
    this.say(`⏰ Bản tin ${slot === "am" ? "9 giờ sáng" : "22 giờ"}: ${L.length} lệnh sẽ tự đóng mà còn lỗ (${tot.toFixed(2)} USDT) – đã gửi thông báo`, "info");
  }
  active() { return Object.values(this.S.ev).filter((e) => !e.done); }
  // ---------------------------------------------------------------- 1) phương pháp vừa đặt lệnh chờ trên sàn thử → đặt lệnh thật tương ứng
  onHook(h) { this.q.push(h); }
  async place(h) {
    const c = this.cfg(), env = this.env(), now = Date.now(), base = h.id.split(":")[0];
    const skip = (why) => { this.say(`Bỏ qua ${base}: ${why}`); this.missAdd({ k: h.id, side: h.side, R: h.R, t0: iso(now), what: "skip", why }); if (env === "live" && this.enabled() && (this.S.halt || !this.st.ok)) this.note(`mshl:${h.id}:${now}`, 2, `💰 TIỀN THẬT · ⚠️ Bỏ lỡ tín hiệu ${base}`, String(why).slice(0, 200), null, "#/bot/scalp"); };
    if (!this.enabled()) return;
    if (c.lv_hk === false) return;      // 🪝 Bắt râu sập trên Binance tắt riêng (các phương pháp khác trên tài khoản vẫn chạy)
    if (!h.id.endsWith(":F")) return skip("chỉ đánh futures");
    if (!this.st.ok) return skip(`tài khoản chưa sẵn sàng – ${this.st.why}`);
    if (this.S.halt) return skip(`đang ngừng mở mới – ${this.S.halt}`);
    if (this.S.day.d !== vnDay(now)) this.S.day = { d: vnDay(now), pnl: 0 };
    const B = this.base();
    if (c.lv_daily_on !== false && this.S.day.pnl <= -B * c.lv_daily / 100) return skip(`đã lỗ ${this.S.day.pnl.toFixed(2)} USDT hôm nay (giới hạn ${c.lv_daily}% của ${+B.toFixed(2)} USDT)`);
    const A = this.active();
    if (A.length >= c.hk_max) return skip(`đã có ${A.length} lần bắt đang mở (tối đa ${c.hk_max})`);
    // 🧩 vòng 19: cú sập "cả nhóm" (nhiều coin cùng sập 1 lúc) → tối đa hk_gmax lần đang mở – đêm 10–11/10/2025 cả 9 chỗ vào trong 4 phút rồi cùng lỗ
    if (h.grp && c.hk_gmax > 0) { const g = A.filter((e) => e.grp).length; if (g >= c.hk_gmax) return skip(`cả thị trường đang sập cùng lúc – đã có ${g} lần bắt "cả nhóm" đang mở (tối đa ${c.hk_gmax})`); }
    const sym = this.core.M?.[h.id]?.sym; if (!sym) return skip("không rõ mã hợp đồng");
    if (A.some((e) => e.sym === sym)) return skip("đang có lần bắt khác trên coin này");
    const F = await this.filters(sym); if (!F) return skip(`${sym} không giao dịch được trên ${env === "live" ? "Binance" : "Binance Demo"}`);
    // vốn: tổng ký quỹ đang dùng + lần này ≤ vốn tối đa
    const used = A.reduce((a, e) => a + e.lv.reduce((b, l) => b + (l.st === "cxl" ? 0 : l.px * l.q), 0), 0) / c.lv_lev;
    // mức "vào ngay" (mk, lệnh thị trường) dùng hk_mkS % vốn; các mức chờ chia đều hk_size %
    let lim = h.lv.filter((l) => !l.mk); const mkL = h.lv.filter((l) => l.mk);
    // 💰 tuỳ chọn (lv_ag, mặc định tắt): nến sốc có ≥ hk_ag khối lượng là bán tháo chủ động → cỡ lệnh Long × hk_agX (vòng 16). Mọi giới hạn vốn / rủi ro bên dưới vẫn áp như cũ.
    const agX = c.lv_ag && c.hk_ag > 0 && c.hk_agX > 1 && h.side > 0 && h.ag != null && h.ag * 100 >= c.hk_ag ? c.hk_agX : 1;
    let per = Math.max(B * c.hk_size / 100 * agX / Math.max(1, lim.length), F.minN * 1.1), small = false;
    const sS = h.side < 0 ? (c.hk_sSz > 0 ? c.hk_sSz : 50) / 100 : 1; if (sS < 1) { const r = shortLv(lim, B * c.hk_size / 100, F.minN * 1.1, sS, c.lv_small === "far"); lim = r.lim; per = r.per; }      // vòng 60 (Jason duyệt 29/12/2026): Short nhỏ hơn Long
    let lv = [...mkL, ...lim];
    let perMk = Math.max(B * (h.mkS || 0) / 100 * agX, F.minN * 1.1);
    const tot = (L) => L.reduce((a, l) => a + (l.mk ? perMk : per), 0);
    if (env === "live") {
      // VỐN NHỎ (chỉ tiền thật): sàn bắt mỗi lệnh ≥ ~5 USDT nên không chia đủ các mức theo 5% được → giữ các mức có lời kỳ vọng cao nhất
      // (kiểm chứng 664 ngày, đã trừ phí & trượt giá): "mua ngay" khi đủ điều kiện +119 bps/lệnh, thắng 73%; lệnh chờ sâu 1,5× +145 bps; 1,25× +108 bps.
      // Ưu tiên: mua ngay → mức chờ theo lựa chọn của anh (lv_small): "near" = mức GẦN trước (khớp nhiều hơn, lời mỗi lệnh thấp hơn),
      // "far" = mức XA trước (lời mỗi lệnh cao hơn, nhiều lần không khớp); mỗi mức cỡ tối thiểu của sàn; cả lần bắt ≤ 25% vốn (1 mức duy nhất: ≤ 30%).
      if (tot(lv) > B * 0.25) {
        small = true; per = F.minN * 1.1; lv = [];
        for (const l of [...mkL, ...[...lim].sort((a, b) => (c.lv_small === "far" ? b.d - a.d : a.d - b.d))]) if (tot([...lv, l]) <= B * (lv.length ? 0.25 : 0.3)) lv.push(l);
        if (!lv.length) return skip(`vốn ${+B.toFixed(2)} USDT: lệnh nhỏ nhất của ${sym} (${F.minN} USDT) lớn hơn 30% vốn – cần số dư futures ≥ ${Math.ceil(F.minN * 1.1 / 0.3)} USDT`);
      }
      // tổng giá trị các lần bắt đang mở ≤ 1× vốn (cú sập toàn thị trường làm nhiều coin cùng chạm cắt lỗ)
      const openN = A.reduce((a, e) => a + e.lv.reduce((b, l) => b + (l.st === "cxl" ? 0 : l.px * l.q), 0), 0);
      if (openN + tot(lv) > B) return skip(`đang mở ${openN.toFixed(2)} USDT giá trị lệnh – thêm lần này vượt 1× vốn ${+B.toFixed(2)} USDT`);
    } else {
      if (tot(lv) > c.lv_cap * 0.25) { lv = [...mkL, ...lim.slice(0, 1)]; per = Math.max(c.lv_cap * c.hk_size / 100 * sS, F.minN * 1.1); }
      if (tot(lv) > c.lv_cap * 0.25) lv = lim.slice(0, 1);
      if (tot(lv) > c.lv_cap * 0.25) return skip(`lệnh nhỏ nhất của ${sym} (${F.minN} USDT) lớn hơn 25% vốn tối đa – tăng "Vốn tối đa"`);
    }
    const capM = env === "live" ? B : c.lv_cap;
    if (used + tot(lv) / c.lv_lev > capM) return skip(`đã dùng ${used.toFixed(2)} / ${+capM.toFixed(2)} USDT ký quỹ`);
    let fit = "";
    if (this.st.avail != null && tot(lv) / c.lv_lev > this.st.avail * 0.9) {
      const n0 = lv.length, f = fitLv(lv, per, perMk, F.minN * 1.1, this.st.avail * 0.9 * c.lv_lev, c.lv_small === "far");
      if (!f) { this.lowNote(base); return skip(`số dư khả dụng ${this.st.avail} USDT không đủ cho 1 lệnh nhỏ nhất`); }
      ({ lv, per, perMk } = f); fit = `, tiền trống ${this.st.avail} USDT: vào ${lv.length}/${n0} mức vừa số tiền`;
    }
    { const why = this.riskOk(tot(lv), c.lv_lev, +h.stop > 0 ? (+h.stop + 0.5) / 100 : 1); if (why) return skip(`🛡️ giới hạn an toàn chung: ${why}`); }
    { const nb = this.symNo(sym); if (nb) return skip(nb); }
    // không đụng coin anh đang có vị thế
    const pr = await this.pos(sym); if (pr && Math.abs(pr.amt) > 0) return skip(`anh đang có vị thế ${sym} (${pr.amt}) – bot không đụng vào`);
    if (this.mPendSyms().has(sym)) return skip(`anh đang có 📍 lệnh chờ giá ${sym} – bot không đụng vào`);
    if (!this.lev[sym]) {
      await this.req("POST", "/fapi/v1/marginType", { symbol: sym, marginType: "ISOLATED" }).catch((e) => { if (e.code !== -4046) throw e; });
      await this.req("POST", "/fapi/v1/leverage", { symbol: sym, leverage: c.lv_lev }); this.lev[sym] = c.lv_lev;
    }
    const id = `${this.S.seq++}`, side = h.side;
    const ev = { id, k: h.id, sym, side, t0: now, exp: h.exp, hold: h.hold, stopPct: h.stop, R: h.R, c0: h.c0, grp: h.grp ? 1 : 0, brd: h.brd ?? null, env, done: false, pos: { q: 0, ap: 0, t1: null }, stop: null, fees: 0,
      lv: lv.map((l, i) => { const m0 = l.mk ? this.mark(h.id) || l.px : l.px, px = side > 0 ? fl(m0, F.tick) : ce(m0, F.tick), q = Math.max(fl((l.mk ? perMk : per) / px, F.step), ce(F.minN * 1.02 / px, F.step)); return { d: l.d, mk: l.mk ? 1 : 0, px: +px.toFixed(F.td), q: +q.toFixed(F.sd), pxs: px.toFixed(F.td), qs: q.toFixed(F.sd), cid: `mb${id}x${i}${env[0]}`, st: "wait", fq: 0, ap: 0 }; }).filter((l) => l.q >= F.minQ && l.q * l.px >= F.minN) };
    if (!ev.lv.length) return skip("khối lượng sau làm tròn nhỏ hơn mức tối thiểu của sàn");
    this.S.ev[id] = ev; this.save();
    this.say(`🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${Math.abs(h.R / 100).toFixed(1)}% → chuẩn bị ${side > 0 ? "mua" : "bán"} ${ev.lv.map((l) => (l.mk ? `${l.q} NGAY (giá thị trường ~${l.px})` : `${l.q} @ ${l.px}`)).join(" và ")} (${env === "live" ? "TIỀN THẬT" : "Demo"}, ký quỹ cô lập x${c.lv_lev}${small ? `, vốn nhỏ ${+B.toFixed(2)} USDT: chỉ giữ mức ${c.lv_small === "far" ? "xa (lời cao hơn)" : "gần (khớp nhiều hơn)"}, cỡ tối thiểu của sàn` : ""}${fit})`);
    await this.submitDue(ev);
    // điện thoại: 1 thông báo cho lần bắt này, các lần khớp / đóng sau sẽ ĐÈ lên (cùng nhóm lv:<id>)
    const wl = ev.lv.filter((l) => !l.mk && l.st !== "cxl"), mkx = ev.lv.find((l) => l.mk);
    this.note(`open:${ev.id}`, 2, `${LTAG(env)} · ⏳ Chờ ${side > 0 ? "mua" : "bán"} ${coin(sym)}`,
      `${base} ${side > 0 ? "sập" : "vọt"} ${Math.abs(h.R / 100).toFixed(1)}%${mkx ? ` · đã ${side > 0 ? "mua" : "bán"} ngay ${mkx.q}` : ""}${wl.length ? ` · chờ khớp ở ${wl.map((l) => l.px).join(" / ")}` : ""} · chờ tối đa ${Math.max(1, Math.round((ev.exp - now) / 60000))} phút, khớp thì giữ ${ev.hold} phút`, `lv:${ev.id}`);
  }
  // lệnh chờ quá xa giá hiện tại bị sàn từ chối (giới hạn PERCENT_PRICE) → chỉ gửi khi giá tới gần
  async submitDue(ev) {
    const F = await this.filters(ev.sym), m = this.mark(ev.k);
    for (const l of ev.lv) {
      if (l.st !== "wait") continue;
      if (Date.now() > ev.exp) { l.st = "cxl"; continue; }
      if (l.mk) {      // vào ngay: lệnh thị trường, gửi 1 lần
        try {
          const o = await this.req("POST", "/fapi/v1/order", { symbol: ev.sym, side: ev.side > 0 ? "BUY" : "SELL", type: "MARKET", quantity: l.qs, newClientOrderId: l.cid, newOrderRespType: "RESULT" });
          l.st = "open"; l.oAt = Date.now(); this.S.errs = 0; this.availUse(l.q * l.px / (this.lev[ev.sym] || 1)); this.say(`Đã ${ev.side > 0 ? "mua" : "bán"} ngay ${coin(ev.sym)} ${l.q} (lệnh thị trường${+o.avgPrice > 0 ? `, giá TB ${+o.avgPrice}` : ""})`);
        } catch (e) { this.err(`vào ngay ${ev.sym}`, e); l.st = "cxl"; }
        continue;
      }
      if (!m) continue;
      const okBand = ev.side > 0 ? l.px >= m * (F.dn + 0.003) : l.px <= m * (F.up - 0.003);
      if (!okBand) continue;
      try {
        await this.req("POST", "/fapi/v1/order", { symbol: ev.sym, side: ev.side > 0 ? "BUY" : "SELL", type: "LIMIT", timeInForce: "GTC", quantity: l.qs, price: l.pxs, newClientOrderId: l.cid });
        l.st = "open"; l.oAt = Date.now(); this.S.errs = 0; this.availUse(l.q * l.px / (this.lev[ev.sym] || 1)); this.say(`Đã đặt lệnh chờ ${ev.side > 0 ? "mua" : "bán"} ${coin(ev.sym)} ${l.q} @ ${l.px}`);
      } catch (e) {
        this.err(`đặt lệnh ${ev.sym}`, e);
        // 16/12/2026: -4105 (sàn hạn chế coin) từng làm vòng 2 giây gửi lại hàng trăm lần → đủ 5 lỗi → ngừng mở mới cả tài khoản. Lỗi sàn trả rõ ràng: thôi chân này sau 3 lần
        const net = e.code == null || [-1001, -1003, -1007, -1008, -1015].includes(e.code);
        if (SYMNO.has(e.code) || /-2019|-2018|Margin is insufficient|balance/i.test(e.message) || (!net && (l.ne = (l.ne || 0) + 1) >= 3)) l.st = "cxl";
      }
    }
    this.save();
  }
  // ---------------------------------------------------------------- 2) vòng quản lý (mỗi 2 giây)
  // 🔔 nhắc lệnh Binance đang "giữ tay" (không giá / giờ ra) – 30 phút / lần, trừ khi anh hoãn nhắc
  remindKept() {
    const now = Date.now();
    for (const [o, ref] of [...this.active().map((e) => [e, "lv:" + e.id]), ...this.swOpen().map((p) => [p, "swp:" + p.id]), ...this.qOpen().map((p) => [p, "lq:" + p.id])])
      if (extRemind(o, now)) { this.save(); this.note(`kpr:${ref}:${Math.floor(now / 18e5)}`, 2, `${LTAG(this.env())} · ✋ ${coin(o.sym || o.legs?.[0]?.sym || "")} đang giữ – chưa có giá / giờ ra`, `Anh đã chọn giữ lệnh này, bot KHÔNG tự đóng khi hết giờ (cắt lỗ trên sàn vẫn còn). Mở thẻ lệnh để gia hạn có giờ, chọn cách ra (đỉnh nhịp nảy / hoà vốn) hoặc hoãn nhắc.`); }
  }
  // 🏁 kiểm tra hẹn đóng theo giá mỗi nhịp (giá giữa mua/bán bot đang theo dõi)
  async uxCheck() {
    const hit = (o, m) => o.ux && isFinite(m) && m > 0 && (o.ux.dir > 0 ? m >= o.ux.px : m <= o.ux.px);
    for (const ev of this.active()) if (ev.pos?.q > 0 && hit(ev, this.mark(coin(ev.sym) + ":F"))) { this.say(`🏁 ${coin(ev.sym)}: giá chạm mức anh hẹn ${ev.ux.px} → đóng lệnh`, "info"); delete ev.ux; await this.close(ev, "UX"); }
    for (const p of this.swOpen()) if (hit(p, this.core.sw?.px?.[p.sym]?.m)) { this.say(`🏁 ${coin(p.sym)}: giá chạm mức anh hẹn ${p.ux.px} → đóng lệnh`, "info"); delete p.ux; await this.swClose(p, "UX"); }
    for (const p of this.qOpen()) if ((p.legs || []).length === 1 && hit(p, this.qmid(p.legs[0].sym))) { this.say(`🏁 ${p.legs[0].sym}: giá chạm mức anh hẹn ${p.ux.px} → đóng lệnh`, "info"); delete p.ux; await this.qClose(p, "UX"); }
  }
  async tick() {
    try { this.remindKept(); } catch (e) { /* bỏ qua */ }
    try { this.expDigest(); } catch (e) { /* bỏ qua */ }
    try { this.morningBrief(); } catch (e) { /* bỏ qua */ }
    try { this.haltRemind(); } catch (e) { /* bỏ qua */ }
    if (this.busy) { this.again = true; return; } this.busy = true; this.again = false;
    try { await this.fast(); } catch (e) { /* đường nhanh lỗi → cách cũ vẫn chạy */ }
    try {
      while (this.q.length) { const h = this.q.shift(); try { await this.place(h); } catch (e) { this.err(`đặt lệnh ${h.id}`, e); } }
      while (this.qm?.length) await this.runCmd(this.qm.shift());
      while (this.qe?.length) { const id = this.qe.shift(); try { await this.enterNow(id); } catch (e) { this.err(`vào ngay ${id}`, e); } }
      while (this.qs?.length) { const x = this.qs.shift(); try { await this.swPlace(x); } catch (e) { this.err(`${x.k === "list" ? "Short niêm yết" : "Short bơm"} ${x.sym}`, e); } }
      await this.swManage();
      while (this.qq?.length) { const x = this.qq.shift(); try { if (x.act === "open") await this.qPlace(x); else await this.qExit(x.id, x.why); } catch (e) { this.err(`📐 ${x.k || ""} ${x.act}`, e); } }
      await this.qManage();
      try { await this.lxSync(); } catch (e) { this.err("🔬 danh mục phòng thử nghiệm", e); }
      for (const ev of this.active()) { try { await this.manage(ev); } catch (e) { this.err(`quản lý ${ev.sym}`, e); } }
      await this.uxCheck().catch((e) => this.err("hẹn đóng theo giá", e));
      await this.accrue();
      await this.mManage().catch((e) => this.err("hẹn đóng lệnh tay", e));
      await this.mPend().catch((e) => { if (!this.mpErrAt || Date.now() - this.mpErrAt > 600e3) { this.mpErrAt = Date.now(); this.err("📍 lệnh chờ giá", e); } });
      await this.mHist().catch((e) => { if (!this.mhErrAt || Date.now() - this.mhErrAt > 900e3) { this.mhErrAt = Date.now(); this.err("đọc lệnh tay đã đóng", e); } });
      await this.mSync().catch((e) => { if (!this.mErrAt || Date.now() - this.mErrAt > 600e3) { this.mErrAt = Date.now(); this.err("đọc lệnh tay trên Binance", e); } });
      await this.sweepOrphans().catch((e) => { if (!this.swErrAt || Date.now() - this.swErrAt > 1800e3) { this.swErrAt = Date.now(); this.err("dọn lệnh chờ sót", e); } });
      await this.bDay().catch((e) => { if (!this.bdErrAt || Date.now() - this.bdErrAt > 1800e3) { this.bdErrAt = Date.now(); this.err("đọc sổ thu chi trong ngày", e); } });
      await this.mFund().catch((e) => { if (!this.mfErrAt || Date.now() - this.mfErrAt > 900e3) { this.mfErrAt = Date.now(); this.err("đọc funding lệnh tay đang mở", e); } });
      const d = vnDay(Date.now()); if (this.S.day.d !== d) { this.S.day = { d, pnl: 0 }; if (/hôm nay/.test(this.S.halt || "")) this.S.halt = null; }
      if (/hôm nay/.test(this.S.halt || "") && !this.dayLoss()) { this.S.halt = null; this.say("▶️ Bỏ ngừng do lỗ trong ngày (anh đã tắt / nới giới hạn) – bot mở lệnh mới lại", "info"); this.save(); }
    } finally { this.busy = false; if (this.again) { this.again = false; setTimeout(() => this.tick().catch(() => {}), 50); } }
  }
  async manage(ev) {
    const now = Date.now(), c = this.cfg();
    await this.submitDue(ev);
    // cập nhật trạng thái các lệnh chờ đã gửi (mỗi ~4 giây)
    if (!ev.qAt || now - ev.qAt > 4000) {
      ev.qAt = now;
      for (const l of ev.lv) {
        if (l.st !== "open" || now - (l.oAt || 0) < 1500) continue;      // lệnh vừa gửi < 1,5 giây: sàn chưa kịp ghi → hỏi ở vòng sau
        let o; try { o = await this.req("GET", "/fapi/v1/order", { symbol: ev.sym, origClientOrderId: l.cid }); }
        catch (e) {      // -2013 "Order does not exist": lệnh vừa đặt sàn chưa ghi sổ kịp (trước: báo ⚠ "quản lý XPL" + bỏ dở cả vòng quản lý) → im lặng hỏi lại;
          if (e.code !== -2013) throw e;      //   quá 60 giây vẫn không có → coi như sàn không nhận lệnh, thôi theo dõi
          if (now - (l.oAt || 0) > 60e3) { l.st = l.fq > 0 ? "filled" : "cxl"; this.say(`Lệnh chờ ${coin(ev.sym)} @ ${l.px} không thấy trên sàn sau 1 phút – thôi theo dõi`, "warn"); }
          continue; }
        const fq = +o.executedQty, ap = +o.avgPrice;
        if (fq > l.fq) { if (!ev.ft && +o.updateTime > 0) ev.ft = +o.updateTime; this.addFill(ev, fq - l.fq, (ap * fq - l.ap * l.fq) / Math.max(1e-12, fq - l.fq), l.mk); l.fq = fq; l.ap = ap; }
        if (o.status === "FILLED") l.st = "filled"; else if (["CANCELED", "EXPIRED", "REJECTED"].includes(o.status)) l.st = l.fq > 0 ? "filled" : "cxl";
      }
    }
    // hết giờ chờ khớp → huỷ phần chưa khớp
    if (now > ev.exp) for (const l of ev.lv) if (l.st === "open") { await this.cxlLv(ev, l); l.st = l.fq > 0 ? "filled" : "cxl"; }
    if (ev.pos.q > 0) {
      await this.ensureStop(ev);
      const m = this.mark(ev.k), sp = ev.stop?.px;
      if (m && ev.pos.ap > 0) { const pr = ev.side * (m / ev.pos.ap - 1) * 1e4; if (!(pr <= ev.dpk)) ev.dpk = pr; if (!(pr >= ev.dmn)) ev.dmn = pr;
        // 🔬 luật CŨ chạy song song (chỉ ghi, không giao dịch): đuổi lời theo giá giữa từng nhịp → lẽ ra đóng ở bao nhiêu bps, sau bao nhiêu giây
        if (ev.side < 0 && !c.hk_sTr && c.hk_tra > 0) { if (this.trail(ev, m, c) && ev.sxp == null) { ev.sxp = Math.round(pr); ev.sxs = Math.round((Date.now() - ev.pos.t1) / 1000); } }      // vòng 60: Short không đuổi lời – chỉ ghi đuổi lời lẽ ra đóng ở đâu
        else if (ev.sxp == null && c.hk_tra > 0) { if (!(pr <= ev.spk)) ev.spk = pr; if (ev.spk >= c.hk_tra && pr <= ev.spk - c.hk_trg) { ev.sxp = Math.round(pr); ev.sxs = Math.round((Date.now() - ev.pos.t1) / 1000); } } }      // 🔬 nhật ký thoát (vòng 19): đỉnh lời / đáy lỗ theo giá giữa
      const hitSoft = m && sp && (ev.side > 0 ? m <= sp * 0.995 : m >= sp * 1.005);      // sàn lẽ ra đã cắt – kiểm tra & đóng dự phòng
      const xw = ev.xm && m && ev.pos.ap > 0 ? extExit(ev, ev.side * (m / ev.pos.ap - 1) * 1e4, now) : null;      // ⏱ gia hạn kiểu đỉnh nhịp nảy / hoà vốn
      if (m && ev.pos.ap > 0) { const u = this.netU(ev, ev.side * ev.pos.q * (m - ev.pos.ap), ev.pos.q * m); this.askNear(ev, "lv", ev.id, ev.sym, ev.pos.t1 + ev.hold * 60e3, ev.hold * 60e3, u, u / (ev.pos.q * ev.pos.ap) * 100); }
      if (xw) await this.close(ev, xw);
      else if (!ev.keep && now >= ev.pos.t1 + ev.hold * 60e3) await this.close(ev, "TIME");      // ev.keep: anh chọn giữ → không tự đóng khi hết giờ
      else if (hitSoft) await this.close(ev, "SL");
      // cắt lỗ đuổi chỉ cho lệnh CHỜ: với "mua ngay" nó cắt mất cú hồi lớn (vòng 9, 1.863 lệnh: giữ 60 phút +125 bps/lệnh, đuổi 1,5%/1% chỉ +60) – tiền thật giữ đủ giờ
      // ✋ anh chọn "Giữ, tôi tự đóng" (xm = man) → bot KHÔNG tự đóng nữa: tắt cắt lỗ đuổi & ra ở đỉnh nhịp nảy (chỉ còn cắt lỗ thảm hoạ trên sàn)
      //    (trước đây 2 luật này vẫn chạy → BLESS 14/11 bị đóng "ra ở đỉnh nhịp nảy" dù anh đã chọn giữ). Đã chọn kiểu ra riêng (đỉnh nhịp / hoà vốn) → bỏ luật đỉnh nhịp phút 40.
      else if (c.hk_tra > 0 && (ev.side > 0 || c.hk_sTr) && ev.xm !== "man" && m && ev.pos.ap > 0 && !ev.trDone && this.trail(ev, m, c)) await this.trailClose(ev);
      else if (c.lv_u40 && c.hk_u40 > 0 && !ev.xm && !ev.npk && m && ev.pos.ap > 0 && this.peak(ev, m, c, now)) await this.close(ev, "PEAK");      // 💰 tuỳ chọn (mặc định tắt): còn lỗ từ phút hk_u40 → ra ở đỉnh nhịp nảy (vòng 15)
      else if (!ev.pAt || now - ev.pAt > 20000) {      // vị thế còn không? (cắt lỗ trên sàn đã chạy / anh tự đóng)
        ev.pAt = now; const p = await this.pos(ev.sym);
        if (p && Math.abs(p.amt) === 0 && ev.lv.every((l) => l.st !== "open")) {
          // vị thế mất trên sàn: cắt lỗ thảm hoạ của bot đã chạy, HAY anh tự đóng trên app Binance? (trước đây luôn ghi "SL" + giá = giá cắt lỗ → so sánh "bot vs can thiệp" không thấy lần can thiệp này)
          const xo = await this.extExit(ev, sp);
          if (xo.manual) { ev.xb = 1; await this.finish(ev, "MANUAL", xo.px || sp || ev.pos.ap, "anh đã đóng trực tiếp trên Binance"); }
          else await this.finish(ev, "SL", xo.px || sp || ev.pos.ap, "vị thế đã được đóng trên sàn (cắt lỗ chạy)");
        }
      }
    } else if (ev.lv.every((l) => l.st === "cxl" || (l.st === "filled" && l.fq === 0))) { ev.done = true; this.say(`${coin(ev.sym)}: hết ${Math.round((ev.exp - ev.t0) / 60e3)} phút giá không tới lệnh chờ – đã huỷ, không mất phí`); this.missWhy(ev).catch(() => {}); }
    this.save();
  }
  // Lệnh chờ hết giờ không khớp: so đỉnh/đáy trên sàn đang đặt lệnh (Demo / thật) với giá sàn thật mà sàn thử dùng (nến 1 phút của luồng dữ liệu bot)
  // → ghi rõ "Demo không chạm tới mức chờ trong khi sàn thật đã chạm" (sàn Demo có sổ lệnh riêng, râu nến thường ngắn hơn sàn thật).
  async missWhy(ev) {
    const K = await this.req("GET", "/fapi/v1/klines", { symbol: ev.sym, interval: "1m", startTime: ev.t0 - 60e3, endTime: ev.exp }, false);
    if (!Array.isArray(K) || !K.length) return;
    const hi = Math.max(...K.map((k) => +k[2])), lo = Math.min(...K.map((k) => +k[3])), LL = ev.lv.filter((l) => !l.mk), lvl = ev.side > 0 ? Math.max(...LL.map((l) => l.px)) : Math.min(...LL.map((l) => l.px));
    const reach = ev.side > 0 ? lo : hi, gap = ev.side > 0 ? (reach / lvl - 1) * 100 : (lvl / reach - 1) * 100;
    const x = this.core.M?.[ev.k], m0 = Math.floor(ev.t0 / 60000) - 1, m1 = Math.floor(ev.exp / 60000), B = (x?.m1 || []).filter((b) => b[0] >= m0 && b[0] <= m1);
    const rH = B.length ? Math.max(...B.map((b) => b[2])) : null, rL = B.length ? Math.min(...B.map((b) => b[3])) : null, rr = ev.side > 0 ? rL : rH;
    const realHit = rr != null && (ev.side > 0 ? rr <= lvl : rr >= lvl), nm = ev.env === "live" ? "nến 1 phút Binance" : "nến 1 phút sàn Demo";
    ev.miss = { hi, lo, rH, rL, lvl };
    this.missAdd({ k: ev.k, side: ev.side, R: ev.R, t0: iso(ev.t0), t1: iso(ev.exp), what: "nofill", reach: +reach.toPrecision(6), lvl: +lvl.toPrecision(6), gap: +gap.toFixed(2), real: rr != null ? +rr.toPrecision(6) : null, realHit });
    this.say(`🔍 ${coin(ev.sym)}: giá ${ev.side > 0 ? "thấp nhất" : "cao nhất"} ${+reach.toPrecision(6)} (${nm}) – còn cách mức chờ gần nhất ${+lvl.toPrecision(6)} ${gap.toFixed(2)}%${rr != null ? ` · giá bot theo dõi ${ev.env === "live" ? "" : "(Binance thật) "}${ev.side > 0 ? "thấp nhất" : "cao nhất"} ${+rr.toPrecision(6)}${realHit ? " – ĐÃ chạm mức chờ" : " – cũng chưa chạm"}` : ""}${realHit && ev.env !== "live" ? ". Sàn Demo có sổ lệnh riêng, râu nến lúc sốc thường ngắn hơn sàn thật → lệnh chờ sâu khó khớp trên Demo." : ""}`);
  }
  missAdd(m) { const env = this.env(); this.S.miss = [...(this.S.miss || []).slice(-79), { ...m, env }]; }
  addFill(ev, q, px, mk = 0) {
    const c = this.cfg(), P = ev.pos, nq = P.q + q;
    if (!ev.ff && ev.k && !String(ev.k).startsWith("q:")) { ev.ff = 1; try { this.core.hkLiveFill?.(Date.now()); } catch (e) { /* bỏ qua */ } }
    P.ap = (P.ap * P.q + px * q) / nq; P.q = nq; P.t1 ||= Date.now(); ev.pk = 0; ev.fees += q * px * (mk ? c.fee_t : c.fee_m) / 100; ev.needStop = true; ev.ichk = 0;
    this.say(`✅ Khớp ${ev.side > 0 ? "mua" : "bán"} ${coin(ev.sym)} ${+q.toFixed(8)} @ ${+px.toPrecision(8)} · vị thế ${+P.q.toFixed(8)} giá TB ${+P.ap.toPrecision(8)} · tự đóng sau ${ev.hold} phút`, "win");
    this.note(`fill:${ev.id}:${P.q}`, 2, `${LTAG(ev.env)} · ✅ Khớp ${ev.side > 0 ? "Long" : "Short"} ${coin(ev.sym)}`, `${+q.toFixed(8)} @ ${+px.toPrecision(8)} – tự đóng sau ${ev.hold} phút, cắt lỗ trên sàn ${ev.stopPct}%`, `lv:${ev.id}`);
  }
  // 🪝 cắt lỗ đuổi (như sàn thử): lời theo giá giữa ≥ hk_tra bps → đóng khi trả lại hk_trg bps từ đỉnh lời. Đỉnh lời tính lại khi khớp thêm mức (giá TB đổi).
  // ghi lời/lỗ (bps) mỗi phút từ lúc khớp; từ phút hk_u40 mà còn lỗ → true khi nhịp nảy vừa tạo đỉnh (đạo hàm bậc 1 đổi từ > 0 sang ≤ 0, bậc 2 < 0) – giống sàn thử (hookPeak)
  peak(ev, m, c, now) {
    const pr0 = ev.side * (m / ev.pos.ap - 1) * 1e4; if (Number.isFinite(pr0) && !(pr0 >= (ev.plo ?? 0))) ev.plo = pr0;      // đáy lời/lỗ (mọi nhịp giá) – cho ngưỡng bật hk_ub
    const mi = Math.floor((now - ev.pos.t1) / 60000); if (!(mi > (ev.pmi || 0))) return false;
    const pr = pr0; ev.pmi = mi; const A = (ev.pm ||= []); A.push(Math.round(pr)); if (A.length > 70) A.shift();
    const w = c.hk_uw || 9; if (mi < c.hk_u40 || !(pr < 0) || A.length < w + 1) return false;
    if (c.hk_ub > 0 && pr - (ev.plo ?? 0) < c.hk_ub) return false;      // vòng 21: chưa bật đủ hk_ub bps từ đáy (vd MON 24/11 mới nảy 0,2%) → giữ tới hết giờ
    const d1 = sgVA(A.slice(-w)), d0 = sgVA(A.slice(-w - 1, -1));
    return d1.v <= 0 && d1.a < 0 && d0.v > 0;
  }
  // vòng 19 (research/r19_result.md, 4.959 chân theo từng giao dịch thật): xét đuổi lời theo giá từng nhịp bị nhịp giật trong phút đẩy ra sớm (trung vị 6 giây sau khớp ở ngày sập)
  // → hk_trm = 1: chỉ xét ở GIÁ GIỮA CUỐI MỖI PHÚT (lúc nến phút đóng). +48 bps/chân, danh mục +19% → +49% (trượt 10 bps). hk_trm = 0: như cũ, mỗi nhịp.
  trail(ev, m, c) {
    let px = m;
    if (c.hk_trm) { const mi = Math.floor(Date.now() / 60e3); if (ev.tmi == null || mi === ev.tmi) { ev.tmi = mi; ev.tlm = m; return false; } px = ev.tlm; ev.tmi = mi; ev.tlm = m; }      // phút trước vừa đóng: giá giữa cuối phút đó
    const pr = ev.side * (px / ev.pos.ap - 1) * 1e4; if (!(pr <= ev.pk)) ev.pk = pr; return ev.pk >= c.hk_tra && pr <= ev.pk - c.hk_trg;
  }
  // cắt lỗ đuổi chạy: chỉ đóng phần của LỆNH CHỜ; chân "mua ngay" (nếu đã khớp) giữ tới hết giờ – vòng 19 chỉ kiểm chứng chân mua ngay giữ đủ giờ
  async trailClose(ev) {
    const qm = ev.lv.filter((l) => l.mk && l.fq > 0).reduce((a, l) => a + l.fq, 0);
    if (!(qm > 0)) return this.close(ev, "TRAIL");
    for (const l of ev.lv) if (l.st === "open") { await this.cxlLv(ev, l); l.st = l.fq > 0 ? "filled" : "cxl"; }
    const F = await this.filters(ev.sym), p = await this.pos(ev.sym), have = Math.abs(p.amt), q = fl(Math.min(have, ev.pos.q - qm), F.step);
    ev.trDone = 1;
    // chỉ có phần "mua ngay" đã khớp (lệnh chờ chưa khớp) → không có gì để cắt lỗ đuổi: GIỮ phần mua ngay tới hết giờ như sàn thử.
    // (trước 25/11/2026: q = 0 cũng rơi vào nhánh đóng → đóng CẢ vị thế – BLESS 25/11 bị đóng sau 3 phút trong khi sàn thử vẫn giữ)
    if (!(q > 0)) { this.say(`🪝 ${coin(ev.sym)}: chạm mức cắt lỗ đuổi nhưng chỉ có phần mua ngay – giữ tới hết giờ (như sàn thử)`); this.save(); return; }
    if (q >= have) return this.close(ev, "TRAIL");
    const m = this.mark(ev.k) || ev.pos.ap;
    const o = await this.req("POST", "/fapi/v1/order", { symbol: ev.sym, side: ev.side > 0 ? "SELL" : "BUY", type: "MARKET", quantity: q.toFixed(F.sd), reduceOnly: "true", newOrderRespType: "RESULT" });
    const px = (await this.fillOf(ev.sym, o, m)).px, c = this.cfg();
    ev.prp = (ev.prp || 0) + ev.side * q * (px - ev.pos.ap); ev.pqty = (ev.pqty || 0) + q; ev.ppx = px; ev.fees += q * px * c.fee_t / 100; ev.pos.q = Math.max(0, ev.pos.q - q); ev.ichk = 0; delete ev.feeA;      // phí thật đọc lại ngay (không giữ số cũ thiếu phí phần vừa đóng)
    ev.dxm = m; ev.dxp = ev.side * (m / ev.pos.ap - 1) * 1e4; ev.dxt = Date.now();
    this.say(`🪝 ${coin(ev.sym)}: cắt lỗ đuổi – đã đóng phần lệnh chờ ${+q.toFixed(8)} @ ${+px.toPrecision(8)} (${ev.side * (px / ev.pos.ap - 1) >= 0 ? "+" : ""}${(ev.side * (px / ev.pos.ap - 1) * 100).toFixed(2)}%); phần mua ngay ${+ev.pos.q.toFixed(8)} giữ tới hết giờ`, "info");
    this.save();
  }
  async ensureStop(ev) {
    if (!ev.needStop || !ev.stopPct) return;
    const F = await this.filters(ev.sym), raw = ev.pos.ap * (1 - ev.side * ev.stopPct / 100), pxs = (ev.side > 0 ? ce(raw, F.tick) : fl(raw, F.tick)).toFixed(F.td), px = +pxs;
    if (ev.stop?.id) await this.cancelStop(ev);
    const p = { symbol: ev.sym, side: ev.side > 0 ? "SELL" : "BUY", type: "STOP_MARKET", stopPrice: pxs, closePosition: "true", workingType: "MARK_PRICE", newClientOrderId: `mb${ev.id}s${Date.now() % 1e6}` };
    try { const o = await this.req("POST", "/fapi/v1/order", p); ev.stop = { id: o.orderId, px, kind: "order" }; }
    catch (e) {      // một số tài khoản phải dùng cổng lệnh điều kiện (Algo) cho STOP_MARKET
      try { const o = await this.req("POST", "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol: p.symbol, side: p.side, type: "STOP_MARKET", triggerPrice: pxs, closePosition: "true", workingType: "MARK_PRICE" }); ev.stop = { id: o.algoId, px, kind: "algo" }; }
      catch (e2) { ev.stop = { id: null, px, kind: "soft" }; this.err(`đặt cắt lỗ trên sàn ${ev.sym} (dùng cắt lỗ dự phòng trên máy chủ)`, e2); }
    }
    ev.needStop = false;
    this.say(`🛡️ Cắt lỗ ${coin(ev.sym)} tại ${px} (${ev.stop.kind === "soft" ? "dự phòng trên máy chủ" : "đặt trên sàn"})`);
  }
  async cancelStop(ev) {
    const s = ev.stop; if (!s?.id) return;
    if (s.kind === "algo") await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: s.id }).catch(() => {});
    else await this.req("DELETE", "/fapi/v1/order", { symbol: ev.sym, orderId: s.id }).catch(() => {});
    ev.stop = { ...s, id: null };
  }
  async pos(sym) {
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    const p = (L || []).find((x) => x.symbol === sym); return p ? { amt: +p.positionAmt, ep: +p.entryPrice } : { amt: 0, ep: 0 };
  }
  // huỷ 1 lệnh chờ của lần bắt và KIỂM LẠI trên sàn. Trước 20/11/2026 lỗi huỷ bị bỏ qua im lặng (mạng chập chờn / sàn bận) → lệnh chờ nằm lại trên Binance,
  //   khớp nhiều giờ sau thành một "lệnh tay" anh không hề đặt (JCT 20/11). Giờ: thử 3 lần, lỗi "không thấy lệnh" thì hỏi lại trạng thái; vẫn không được thì báo + nhờ dọn lệnh sót.
  async cxlLv(ev, l) {
    for (let k = 0; k < 3; k++) {
      try { await this.req("DELETE", "/fapi/v1/order", { symbol: ev.sym, origClientOrderId: l.cid }); return true; }
      catch (e) {
        const o = await this.req("GET", "/fapi/v1/order", { symbol: ev.sym, origClientOrderId: l.cid }).catch(() => null);
        if (o && !/^(NEW|PARTIALLY_FILLED)$/.test(o.status)) return true;      // đã huỷ / đã khớp hết
        if (!o && (e.code === -2011 || e.code === -2013)) return true;      // sàn không còn lệnh này
      }
      await new Promise((r) => setTimeout(r, 500 * (k + 1)));
    }
    this.say(`⚠ Chưa huỷ được lệnh chờ ${coin(ev.sym)} ${l.qs || l.q || ""} @ ${l.pxs || l.px} – bot tự thử lại trong ≤ 2 phút (dọn lệnh chờ sót)`, "no");
    return false;
  }
  // 🧹 DỌN LỆNH CHỜ SÓT (2 phút/lần): lệnh chờ vào lệnh của Bắt râu sập (mã mb<lần bắt>x<mức><sàn>) mà lần bắt đó đã xong / không còn → huỷ ngay, ghi nhật ký.
  async sweepOrphans() {
    const env = this.env(); if (!this.keys(env) || Date.now() - (this.swpAt || 0) < 120e3) return; this.swpAt = Date.now();
    const O = await this.req("GET", "/fapi/v1/openOrders", {}), rx = /^mb(\d+)x\d+([a-z])$/;
    for (const o of O || []) {
      const m = rx.exec(o.clientOrderId || ""); if (!m || m[2] !== env[0]) continue;
      const ev = this.S.ev[m[1]]; if (ev && !ev.done) continue;
      try { await this.req("DELETE", "/fapi/v1/order", { symbol: o.symbol, orderId: o.orderId }); this.say(`🧹 Huỷ lệnh chờ sót của Bắt râu sập: ${o.symbol} ${o.side === "BUY" ? "mua" : "bán"} ${+o.origQty} @ ${+o.price} (lần bắt #${m[1]} đã đóng – lệnh này lẽ ra phải huỷ cùng lúc)`, "info"); }
      catch (e) { this.err(`huỷ lệnh chờ sót ${o.symbol}`, e); }
    }
  }
  // 27/11/2026 (BLUR: sàn thử khớp 2 mức, tiền thật 1): đóng phần đã khớp bằng cắt lỗ đuổi / đỉnh nhịp / cắt lỗ khi CÒN TRONG GIỜ CHỜ → mức chờ chưa khớp
  // KHÔNG huỷ mà chuyển sang 1 lần bắt mới (cùng cú sốc, cùng hạn chờ) – như sàn thử và kiểm chứng (mỗi mức là 1 lệnh riêng). Trước: huỷ luôn → mất mức 2.
  rearm(ev, why) {
    if (!["TRAIL", "PEAK", "SL"].includes(why) || Date.now() >= ev.exp || ev.ivE || ev.xm === "man") return;
    const rest = ev.lv.filter((l) => !l.mk && (l.st === "open" || l.st === "wait")); if (!rest.length) return;
    const id = `${this.S.seq++}`, ch = { id, k: ev.k, sym: ev.sym, side: ev.side, t0: ev.t0, exp: ev.exp, hold: ev.hold, stopPct: ev.stopPct, R: ev.R, c0: ev.c0, grp: ev.grp, brd: ev.brd ?? null, env: ev.env, done: false,
      pos: { q: 0, ap: 0, t1: null }, stop: null, fees: 0, par: ev.id, lv: rest.map((l) => ({ ...l })) };
    for (const l of rest) { l.st = l.fq > 0 ? "filled" : "cxl"; l.mv = id; }      // lần bắt cũ thôi quản lý mức này (lệnh vẫn nằm trên sàn, lần bắt mới theo dõi bằng cùng mã lệnh)
    this.S.ev[id] = ch; this.save();
    this.say(`🪝 ${coin(ev.sym)}: đã đóng phần khớp – mức chờ còn lại ${rest.map((l) => l.px).join(" / ")} vẫn giữ trên sàn tới hết giờ chờ (${Math.max(0, Math.round((ev.exp - Date.now()) / 60e3))} phút nữa), như sàn thử`, "info");
  }
  async close(ev, why) {
    { const m = this.mark(ev.k); ev.dxm = m || null; ev.dxt = Date.now(); ev.dxp = m && ev.pos.ap > 0 ? ev.side * (m / ev.pos.ap - 1) * 1e4 : null; }      // 🔬 giá giữa lúc quyết định đóng
    this.rearm(ev, why);
    for (const l of ev.lv) if (l.st === "open") { await this.cxlLv(ev, l); l.st = l.fq > 0 ? "filled" : "cxl"; }
    const p = await this.pos(ev.sym), F = await this.filters(ev.sym), mv = ev.lv.some((l) => l.mv);
    const q = mv && ev.pos.q > 0 ? Math.min(Math.abs(p.amt), fl(ev.pos.q, F.step)) : Math.abs(p.amt);      // còn mức chờ chuyển sang lần bắt mới → chỉ đóng đúng phần của lần này (mức kia có thể vừa khớp)
    let px = this.mark(ev.k) || ev.pos.ap;
    if (q > 0) {
      const o = await this.req("POST", "/fapi/v1/order", { symbol: ev.sym, side: ev.side > 0 ? "SELL" : "BUY", type: "MARKET", quantity: q.toFixed(F.sd), reduceOnly: "true", newOrderRespType: "RESULT" });
      px = (await this.fillOf(ev.sym, o, px)).px;
    }
    await this.cancelStop(ev);
    await this.finish(ev, why, px, q > 0 ? "" : "vị thế đã đóng trước đó");
  }
  // ---------------------------------------------------------------- 🚀 SHORT COIN VỪA BƠM bằng tiền thật (bật riêng: sw_lv_pump)
  // Tín hiệu từ phòng thử nghiệm (00:00 UTC, coin +≥100%/24h, khối lượng ≥ 10 triệu USD). Short lệnh thị trường, ký quỹ CÔ LẬP x1,
  // giữ 7 ngày, KHÔNG cắt lỗ (kiểm chứng: cắt lỗ +15/+30% làm mất lợi thế). Giá ×2 → sàn thanh lý = mất đúng phần tiền của lệnh, không hơn.
  // Cỡ: sw_lv_sz % vốn (tối thiểu = lệnh nhỏ nhất của sàn), ≤ 25% vốn/lệnh, tổng ≤ 60% vốn, tối đa sw_lv_max lệnh cùng lúc.
  onSwing(s) { (this.qs ||= []).push(s); }
  // ✋ đóng tay từ trang: lv:<id> = lần Bắt râu sập (huỷ lệnh chờ + đóng vị thế), swp:<id> = lệnh Short bơm
  onManual(k, at) { (this.qm ||= []).push(at ? { k, at } : k); }
  // ✋ VÀO NGAY từ trang: lần Bắt râu sập đang chờ khớp → huỷ các lệnh chờ còn lại, vào phần còn thiếu bằng lệnh thị trường; sau đó quản lý như lệnh khớp thường
  // (cắt lỗ đặt trên sàn, cắt lỗ đuổi, giữ tối đa hk_h phút tính từ lúc vào)
  onEnter(id) { (this.qe ||= []).push(id); }
  async enterNow(id) {
    const ev = this.S.ev[id]; if (!ev || ev.done) return; ev.ivE = 1;      // ✋ anh bấm "vào ngay" → ghi là có can thiệp
    const F = await this.filters(ev.sym); if (!F) return;
    let rem = 0;
    for (const l of ev.lv) {
      if (l.st === "open") {
        await this.cxlLv(ev, l);
        const o = await this.req("GET", "/fapi/v1/order", { symbol: ev.sym, origClientOrderId: l.cid }).catch(() => null);
        if (o) { const fq = +o.executedQty, ap = +o.avgPrice; if (fq > (l.fq || 0)) { this.addFill(ev, fq - (l.fq || 0), (ap * fq - (l.ap || 0) * (l.fq || 0)) / Math.max(1e-12, fq - (l.fq || 0)), l.mk); l.fq = fq; l.ap = ap; } }
      }
      if (l.st === "open" || l.st === "wait") { rem += Math.max(0, l.q - (l.fq || 0)); l.st = (l.fq || 0) > 0 ? "filled" : "cxl"; }
    }
    ev.exp = Math.min(ev.exp, Date.now());
    const m = this.mark(ev.k) || ev.pos.ap || ev.c0; let q = fl(rem, F.step);
    if (m && q * m < F.minN) q = ce(F.minN * 1.02 / m, F.step);
    if (!(rem > 0) || !(q > 0)) { this.say(`✋ ${coin(ev.sym)}: không còn mức chờ nào để vào ngay`, "info"); this.save(); return; }
    const o = await this.req("POST", "/fapi/v1/order", { symbol: ev.sym, side: ev.side > 0 ? "BUY" : "SELL", type: "MARKET", quantity: q.toFixed(F.sd), newClientOrderId: `mb${ev.id}n${Date.now() % 1e6}`, newOrderRespType: "RESULT" });
    const fq = +o.executedQty || q, ap = fillPx(o, m);
    ev.lv.push({ d: 0, mk: 0, man: 1, px: ap, q: fq, st: "filled", fq, ap, cid: o.clientOrderId || "" });
    this.addFill(ev, fq, ap, 1); ev.man = 1;
    this.say(`✋ Anh bấm Vào ngay ${coin(ev.sym)} trên trang – ${ev.side > 0 ? "mua" : "bán"} ${fq} giá thị trường ~${+ap.toPrecision(8)} (đã huỷ lệnh chờ còn lại)`, "info");
    this.save();
  }
  async doManual(k) {
    if (k.startsWith("lv:")) { const ev = this.S.ev[k.slice(3)]; if (ev && !ev.done) {
      const pr = await this.pos(ev.sym);
      if (!(ev.pos?.q > 0) && !Math.abs(pr.amt)) {      // chưa khớp mức nào → chỉ huỷ lệnh chờ, không tính là 1 lệnh
        for (const l of ev.lv) if (l.st === "open") { await this.cxlLv(ev, l); l.st = "cxl"; } else if (l.st === "wait") l.st = "cxl";
        ev.done = true; ev.why = "MANUAL"; ev.t2 = Date.now(); this.say(`✋ Anh huỷ lệnh chờ ${coin(ev.sym)} trên trang`, "info"); this.save(); return;
      }
      this.say(`✋ Anh bấm đóng ${coin(ev.sym)} trên trang – huỷ lệnh chờ & đóng vị thế`, "info"); await this.close(ev, "MANUAL");
    } }
    else if (k.startsWith("swa:")) { const [, id, usd] = k.split(":"); await this.swAdd(id, +usd || 0); }
    // 🏁 HẸN ĐÓNG THEO GIÁ (anh chọn trên biểu đồ): ux:<lv|swp|lq>:<mã>:<giá>:<chiều> – giá chạm mức đó (chiều +1: lên tới, −1: xuống tới) → bot đóng CẢ lệnh bằng lệnh thị trường; giá 0 = bỏ hẹn
    else if (k.startsWith("ux:")) { const [, t, id, pxs, ds] = k.split(":"), o = t === "lv" ? this.S.ev?.[id] : t === "swp" ? this.S.swp?.[id] : t === "lq" ? this.S.qp?.[id] : null;
      if (o && !o.done) { const nm = `${coin(o.sym || o.legs?.[0]?.sym || "")} trên ${LTAG(this.env())}`; if (+pxs > 0) { o.ux = { px: +pxs, dir: +ds >= 0 ? 1 : -1, at: Date.now() }; this.say(`🏁 ${nm}: hẹn đóng khi giá ${o.ux.dir > 0 ? "lên tới" : "xuống tới"} ${+pxs}`, "info"); } else if (o.ux) { delete o.ux; this.say(`🏁 ${nm}: bỏ hẹn đóng theo giá`, "info"); } this.save(); } }
    else if (k.startsWith("swp:")) { const p = this.S.swp?.[k.slice(4)]; if (p && !p.done) { this.say(`✋ Anh bấm đóng Short bơm ${coin(p.sym)} trên trang`, "info"); await this.swClose(p, "MANUAL"); } }
    else if (k.startsWith("qsl:")) { const [, id, pc] = k.split(":"), p = this.S.qp?.[id]; if (p && !p.done) await this.qSetStop(p, Math.max(0, Math.min(50, +pc || 0))); }
    else if (k.startsWith("lq:")) { const p = this.S.qp?.[k.slice(3)]; if (p && !p.done) { this.say(`✋ Anh bấm đóng 📐 ${p.name} ${p.legs.map((L) => coin(L.sym)).join("/")} trên trang`, "info"); await this.qClose(p, "MANUAL"); } }
    else if (k.startsWith("kp:") || k.startsWith("kz:")) {      // ⏱ gia hạn / giữ lệnh bot trên Binance (cắt lỗ trên sàn / cắt lỗ đuổi vẫn chạy) · 🔕 hoãn nhắc
      const spec = k.slice(k.lastIndexOf(":") + 1), ref = k.slice(3, k.lastIndexOf(":")), t = ref.split(":")[0], id = ref.slice(ref.indexOf(":") + 1);
      const o = t === "lv" ? this.S.ev?.[id] : t === "swp" ? this.S.swp?.[id] : t === "lq" ? this.S.qp?.[id] : null;
      if (o && !o.done) {
        const nm = `${coin(o.sym || o.legs?.[0]?.sym || "")} trên ${LTAG(this.env())}`, now = Date.now();
        if (k.startsWith("kz:")) { o.xs = +spec > 0 ? now + +spec * 60e3 : 0; this.say(`🔕 ${nm}: ${+spec > 0 ? `hoãn nhắc ${+spec >= 60 ? +spec / 60 + " giờ" : spec + " phút"}` : "nhắc lại như thường"}`, "info"); }
        else if (t === "lv") { if (o.pos?.q > 0) this.say(`⏱ ${nm}: ${extSet(o, spec, now, o.pos.t1 + o.hold * 60e3, (ms) => { o.hold = Math.max(1, (ms - o.pos.t1) / 60e3); })}`, "info"); }
        else this.say(`⏱ ${nm}: ${extSet(o, spec, now, o.exp, (ms) => { o.exp = ms; })}`, "info");
        this.save();
      }
    }
    else if (k.startsWith("madd:")) { const [, sym, usd] = k.split(":"); await this.mAdd(sym, +usd || 0); }
    else if (k.startsWith("mx:")) { const [, sym, fr] = k.split(":"); await this.mClose(sym, Math.min(1, Math.max(0.01, +fr || 1))); }
    else if (k.startsWith("mst:") || k.startsWith("mtp:")) { const [kd, sym, pxs] = k.split(":"); await this.mCond(sym, kd === "mst" ? "sl" : "tp", +pxs || 0); }
    else if (k.startsWith("mtq:")) { const [, sym, pxs, fr] = k.split(":"); await this.mPart(sym, +pxs || 0, Math.min(0.99, Math.max(0.05, +fr || 0.5))); }      // chốt MỘT PHẦN ở giá đặt sẵn (chuột phải trên biểu đồ)
    else if (k.startsWith("mco:")) { const [, sym, id, al] = k.split(":"); await this.mCancelOne(sym, id, al === "1"); }
    else if (k.startsWith("mrs:")) { if (!this.S.halt) this.say("Tài khoản thật đang chạy bình thường", "info"); this.resume(k.slice(4)); }      // ▶ "Chạy lại" từ trang – làm ngay
    else if (k.startsWith("mup:")) { const r = this.selfUpd?.() || { ok: 0, m: "Máy chủ này chưa hỗ trợ" }; this.say(r.m, r.ok ? "info" : "no"); }      // 🔄 cập nhật bot từ trang
    else if (k.startsWith("mw:")) { this.mAt = 0; await this.mSync(true); }
    else if (k.startsWith("mcp:")) { const [, sym, sd, usd, lev, sl, tp, ex, ...rest] = k.split(":"); const pk = rest.join(":"), add = !pk && !+sl && !+tp && !+ex;      // ➕ "Vào thêm ngay" từ thẻ lệnh tay / biểu đồ: không cắt lỗ / chốt / hẹn mới
      const re = pk === "re";      // 🔁 vào lại từ trang chi tiết lệnh (không gắn lệnh sàn thử)
      await this.mCopy(sym, +sd > 0 ? 1 : -1, +usd || 0, Math.max(1, Math.min(20, Math.round(+lev || 1))), +sl || 0, +tp || 0, +ex || 0, re ? "" : pk, re ? `🔁 Vào lại ${coin(sym)} ${+sd > 0 ? "Long" : "Short"}` : add ? `➕ Vào thêm ${coin(sym)} ${+sd > 0 ? "Long" : "Short"}` : ""); }
    else if (k.startsWith("mlo:")) { const [, sym, sd, pxs, usd, lev, sl, tp, vd, eh, av] = k.split(":"); await this.mLimit(sym, +sd > 0 ? 1 : -1, +pxs || 0, +usd || 0, Math.max(1, Math.min(20, Math.round(+lev || 1))), +sl || 0, +tp || 0, +vd || 0, +eh || 0, av === "1"); }
    else if (k.startsWith("mlc:")) { await this.mPendCancel(k.slice(4), "anh huỷ trên trang"); }
    else if (k.startsWith("mln:")) { await this.mPendNow(k.slice(4)); }
    else if (k.startsWith("mlk:")) { const [, sym, sd, ex, ...rest] = k.split(":"); this.mLink(sym, +sd || 0, +ex || 0, rest.join(":")); this.save(); await this.mSync(true); }
  }
  // ---------------------------------------------------------------- ✋ LỆNH TAY: vị thế anh tự mở trên Binance Futures (bot KHÔNG mở) – bot không tự đụng tới.
  // Ngoại lệ DUY NHẤT (Jason duyệt 15/12/2026, mặc định TẮT): 🛡️ lưới an toàn lv_msl – chỉ ĐẶT THÊM 1 lệnh cắt lỗ cho lệnh tay Short mới mở chưa có cắt lỗ (mSafe bên dưới).
  // Đọc 20 giây/lần (vị thế + lệnh cắt lỗ / chốt lời đang chờ) để trang hiện & cho anh tự quản lý: đóng (cả / một nửa), đặt / sửa / huỷ cắt lỗ, chốt lời.
  // Mọi thao tác chỉ chạy khi anh bấm trên trang. Mã nào bot đang có lệnh → không thao tác ở đây (Binance gộp chung vị thế cùng mã).
  botSyms() { const s = new Set(); for (const e of this.active()) s.add(e.sym); for (const p of this.qOpen()) for (const L of p.legs) s.add(L.sym); for (const p of this.swOpen()) s.add(p.sym); return s; }
  async mSync(force) {
    const env = this.env(); if (!this.keys(env)) { this.S.man = null; return; }
    if (!force && Date.now() - (this.mAt || 0) < 20e3) return; this.mAt = Date.now();
    const L = await this.req("GET", "/fapi/v2/positionRisk", {}).catch(() => this.req("GET", "/fapi/v3/positionRisk", {})), bot = this.botSyms();
    const pos = (L || []).filter((x) => +x.positionAmt !== 0).map((x) => ({ sym: x.symbol, amt: +x.positionAmt, ep: +x.entryPrice, mk: +x.markPrice, lev: +x.leverage || 1, up: +(+x.unRealizedProfit || 0).toFixed(4),
      liq: +x.liquidationPrice || 0, mt: x.marginType === "isolated" ? "iso" : "cross", im: +(+x.isolatedMargin || 0).toFixed(4), ps: x.positionSide || "BOTH", bot: bot.has(x.symbol) }));
    // 💰 số dư futures đọc kèm mỗi lần đọc vị thế (20 giây / lần, ngay sau khi vào / đóng lệnh) – trước đây chỉ đọc 5 phút / lần
    //   → đóng lệnh xong trang vẫn hiện "khả dụng < ví" và tài sản lệch ví thêm tới 5 phút, tưởng còn lệnh mở
    try {
      const B = await this.req("GET", "/fapi/v2/balance", {}), u = (B || []).find((b) => b.asset === "USDT");
      if (u) {
        const wal = +(+u.balance).toFixed(2), av = +(+u.availableBalance).toFixed(2), up = +(L || []).reduce((a, x) => a + (+x.unRealizedProfit || 0), 0).toFixed(2);
        this.st.bal = wal; this.st.avail = av;
        const W = ((this.S.wal ||= {})[env] ||= {}); W.fut = { ...(W.fut || {}), wallet: wal, upnl: up, margin: +(wal + up).toFixed(2), avail: av }; W.futAt = iso(Date.now());
      }
    } catch (e) { /* giữ số cũ – lần đọc 5 phút vẫn chạy */ }
    const MF = this.S.mof?.[env] || {};
    const fx = {}; for (const p of pos) { const F = await this.filters(p.sym).catch(() => null); if (F) fx[p.sym] = { n: F.minN, s: F.step, q: F.minQ }; }      // mức tối thiểu của sàn → trang kiểm tra số tiền vào thêm trước khi gửi
    for (const p of pos) { const f = MF[p.sym]; if (f && f.sd === Math.sign(p.amt) && f.t1) { p.t1 = iso(f.t1); if (Number.isFinite(f.fund)) p.fund = f.fund; if (f.part) p.part = f.part; if (f.oq > 0) p.fee0 = +(f.fin * Math.abs(p.amt) / f.oq).toFixed(6); } }      // 💸 funding đã trả của lệnh tay đang mở (mFund đọc)
    const ord = {}, lim = {};
    // 📍 lệnh chờ anh tự đặt trên app Binance (LIMIT / STOP vào lệnh, không phải cắt lỗ / chốt) ở MỌI mã – kể cả mã bot đang có lệnh, mã chưa có vị thế
    //   → biểu đồ trên trang vẽ đủ (trước: chỉ đọc lệnh của mã có lệnh tay → mở biểu đồ lệnh bot không thấy lệnh chờ của anh). Bỏ lệnh của bot (mb…) & lệnh chờ đặt từ trang (mp…, đã có trong pend)
    const O0 = await this.req("GET", "/fapi/v1/openOrders", {}).catch(() => null);
    for (const o of O0 || []) { const cid = String(o.clientOrderId || ""), ro = o.reduceOnly === true || o.reduceOnly === "true", cp = o.closePosition === true || o.closePosition === "true";
      if (ro || cp || /^m[bp]/.test(cid)) continue; const px0 = +(+o.price || +o.stopPrice || 0); if (!(px0 > 0)) continue;
      (lim[o.symbol] ||= []).push({ id: o.orderId, type: o.type, sd: o.side === "BUY" ? 1 : -1, px: px0, q: +o.origQty || 0 }); }
    if (pos.some((p) => !p.bot)) {
      const want = new Set(pos.filter((p) => !p.bot).map((p) => p.sym)), put = (o) => { if (want.has(o.sym)) (ord[o.sym] ||= []).push(o); };
      const O = O0 || [];
      for (const o of O || []) put({ sym: o.symbol, id: o.orderId, algo: 0, type: o.type, side: o.side, px: +(+o.stopPrice || +o.price || 0), q: +o.origQty || 0, cp: o.closePosition === true || o.closePosition === "true", ro: o.reduceOnly === true || o.reduceOnly === "true" });
      const A = await this.req("GET", "/fapi/v1/openAlgoOrders", {}).catch(() => []);
      for (const o of (Array.isArray(A) ? A : A?.orders || A?.rows || [])) put({ sym: o.symbol, id: o.algoId, algo: 1, type: o.orderType || o.type || "", side: o.side, px: +(+o.triggerPrice || +o.stopPrice || +o.price || 0), q: +o.quantity || +o.origQty || 0, cp: o.closePosition === true || o.closePosition === "true", ro: o.reduceOnly === true || o.reduceOnly === "true" });
    }
    this.lqWatch(env, pos);
    // "mfw": bộ chuyển lệnh (worker/scalp_core.js) đã chuyển MỌI lệnh m…: – trang chỉ cho Vào thêm / chốt 1 phần / bỏ 1 lệnh khi có cờ này
    this.S.man = { env, at: iso(Date.now()), pos, ord, lim, lk: this.S.mlk || {}, fx, cap: ["mlo", "swa", "mln", "cres", "madd", "mtq", "mco", "mfw", "msl", "qsl", "mal"],
      pend: Object.values(this.S.mo || {}).filter((m) => !m.done && m.env === env).map((m) => ({ id: m.id, sym: m.sym, sd: m.sd, px: m.px, q: m.q, usd: m.usd, lev: m.lev, sl: m.sl, tp: m.tp, kind: m.kind, avg: !!m.avg, t0: m.t0, vd: m.vd, eh: m.eh })),
      pdone: Object.values(this.S.mo || {}).filter((m) => m.done && m.env === env && Date.now() - (m.t2 || 0) < 86400e3).slice(-10).map((m) => ({ id: m.id, sym: m.sym, sd: m.sd, px: m.px, st: m.st, t2: m.t2 })) };
    try { this.mWatch(env, pos); } catch (e) { /* bỏ qua – chỉ là nhắc */ }
    try { const g = await this.mSafe(env, pos, ord); if (g && this.S.man) this.S.man.msl = g; }
    catch (e) { if (!this.msErrAt || Date.now() - this.msErrAt > 900e3) { this.msErrAt = Date.now(); this.say(`⚠️ 🛡️ lưới an toàn lệnh tay: ${String(e?.message || e).slice(0, 120)}`, "warn"); } }      // KHÔNG this.err: lỗi ở đây không được tính vào bộ đếm lỗi làm bot ngừng mở lệnh
  }
  // 🛡️ LƯỚI AN TOÀN LỆNH TAY (Jason duyệt 15/12/2026 · tuỳ chọn lv_msl, mặc định TẮT · mức lv_mslP %): ngoại lệ DUY NHẤT của "bot không tự đụng tới lệnh tay".
  //    Lệnh tay SHORT mở SAU lúc bật (giờ mở lấy từ sổ khớp của sàn – mFund), đã mở ≥ 60 giây mà chưa có lệnh cắt lỗ nào → đặt 1 lệnh STOP_MARKET đóng cả vị thế
  //    (kích hoạt theo giá mark) ở giá vào × (1 + lv_mslP %), không quá 90% quãng từ giá vào tới giá thanh lý. Mỗi vị thế chỉ xét đặt 1 lần:
  //    · mã đang có lệnh tay lúc bật (S.skip) / mở trước lúc bật / chưa rõ giờ mở → không đụng   · đã có lệnh dừng chiều mua nào trên mã đó (cắt lỗ của anh) → không đụng
  //    · anh huỷ / sửa lệnh bot đặt → coi như anh tự quản, KHÔNG đặt lại (S.tomb nhớ)             · giá đã ở sát / vượt mức cắt lúc xét → KHÔNG đặt, KHÔNG đóng, chỉ báo
  //    · vào thêm → mức cắt giữ nguyên (không tự nới)   · mã bot đang có lệnh → bỏ qua   · tài khoản chế độ Hedge → không chạy (giờ mở tính theo mã, không tách 2 chiều)
  //    · bot KHÔNG BAO GIỜ tự đóng lệnh tay bằng lệnh thị trường, không sửa / huỷ lệnh của anh; chỉ huỷ đúng lệnh MÌNH đặt (mã riêng "msl…" / số lệnh đã ghi) sau khi vị thế đóng hẳn
  //    · tắt tuỳ chọn → thôi đặt mới; lệnh đã đặt vẫn nằm trên sàn như 1 lệnh cắt lỗ bình thường (anh huỷ ở thẻ lệnh nếu muốn), bot vẫn theo để dọn khi vị thế đóng
  //    Chống sót lệnh mồ côi (lượt soát 15/12): lệnh đặt kèm mã riêng → mất trả lời vẫn nhận lại được; chỉ quên 1 lệnh khi sàn xác nhận đã huỷ / không còn;
  //    5 phút quét 1 lần mọi lệnh "msl…" trên mã KHÔNG còn lệnh tay Short → huỷ. "Không còn vị thế" / "không còn lệnh" phải đúng ≥ 3 lượt đọc VÀ ≥ 45 giây.
  //    Lỗi ở đây chỉ báo (say / note), KHÔNG qua this.err – không được làm bot ngừng mở lệnh.
  async mSafe(env, pos, ord) {
    const c = this.cfg(), now = Date.now(), M = (this.S.msl ||= {}), MF = this.S.mof?.[env] || {}, bot = this.botSyms(), PFX = "msl"; let ch = false, S = M[env];
    const pct = Math.max(5, Math.min(95, +c.lv_mslP || 50)), manual = pos.filter((p) => !p.bot && !bot.has(p.sym));
    if (!c.lv_msl || (env === "live" && !c.lv_live_ok)) {      // tắt (hoặc tài khoản thật chưa có xác nhận gõ tay trên trang): thôi đặt mới; vẫn theo các lệnh ĐÃ đặt tới khi vị thế đóng (để huỷ lệnh mồ côi), hết thì quên hẳn
      if (!S) return null;
      if (!S.off) { S.off = now; ch = true; for (const [k, r] of Object.entries(S.p)) if (r.st !== "set") delete S.p[k]; this.say("🛡️ Lưới an toàn lệnh tay: đã tắt – bot thôi đặt cắt lỗ cho lệnh tay mới (lệnh cắt lỗ đã đặt vẫn nằm trên sàn, anh huỷ ở thẻ lệnh nếu muốn)", "info"); }
    } else if (!S || S.off) {
      S = M[env] = { on: now + (this.off || 0), p: S?.p || {}, tomb: S?.tomb || {}, skip: Object.fromEntries(manual.map((p) => [p.sym, { n: 0, t: 0 }])) }; ch = true;      // giờ bật theo đồng hồ của sàn (giờ mở lệnh cũng theo sàn)
      this.say(`🛡️ Lưới an toàn lệnh tay: đã bật (${LTAG(env)}) – lệnh tay Short mở từ bây giờ, sau 60 giây chưa có cắt lỗ thì bot đặt cắt lỗ trên sàn ở +${pct}% so với giá vào${manual.length ? ` · ${manual.length} lệnh tay đang mở KHÔNG bị đụng tới` : ""}`, "info");
    }
    S.p ||= {}; S.tomb ||= {}; S.skip ||= {};
    const pub = () => ({ on: S.off ? null : iso(S.on), pct, ...(S.hedge ? { hedge: 1 } : {}), p: Object.fromEntries(Object.values(S.p).filter((r) => !r.gone).map((r) => [r.sym, { st: r.st, px: r.px || null, id: r.oid ?? null, pct: r.pct ?? null }])) });
    // chế độ Hedge (2 chiều): sổ giờ mở tính theo mã, không tách Long / Short → không an toàn để xét "mở sau lúc bật" → không chạy
    if (this.st?.dual || pos.some((p) => (p.ps || "BOTH") !== "BOTH")) {
      if (!S.hedge) { S.hedge = now; ch = true; this.say("🛡️ Lưới an toàn lệnh tay: tài khoản đang ở chế độ Hedge (2 chiều) – tính năng này chỉ chạy ở chế độ One-way, bot KHÔNG đặt cắt lỗ cho lệnh tay", "warn"); }
      if (ch) this.save(); return pub();
    }
    if (S.hedge) { delete S.hedge; ch = true; }
    const stopLike = (o) => o.side === "BUY" && (/STOP|TRAILING/.test(String(o.type || "")) || o.sl > 0), isMine = (o) => String(o.cid || "").startsWith(PFX);
    const O2 = (L) => (L || []).map((o) => ({ id: String(o.orderId), algo: 0, sym: o.symbol, cid: o.clientOrderId, side: o.side, type: o.type, px: +o.stopPrice || 0, sl: 0 }));
    const A2 = (A) => (Array.isArray(A) ? A : A?.orders || A?.rows || []).map((o) => ({ id: String(o.algoId), algo: 1, sym: o.symbol, cid: o.clientAlgoId, side: o.side, type: o.orderType || o.type || "", px: +o.triggerPrice || 0, sl: +o.slTriggerPrice || 0 }));
    // lệnh đang treo của riêng 1 mã (lệnh thường + lệnh điều kiện), đọc THẲNG từ sàn – lỗi thì ném ra, không coi là "không có"
    const orders = async (sym) => [...O2(await this.req("GET", "/fapi/v1/openOrders", { symbol: sym })), ...A2(await this.req("GET", "/fapi/v1/openAlgoOrders", { symbol: sym }))].filter((o) => o.sym === sym);
    const gone1 = (e) => e?.code === -2011 || e?.code === -2013 || /unknown order|does not exist|not found/i.test(String(e?.message || ""));      // sàn nói lệnh không còn
    const cancel = async (o) => { if (o.algo) await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: o.id }); else await this.req("DELETE", "/fapi/v1/order", { symbol: o.sym, orderId: o.id }); };
    // huỷ CHẮC 1 lệnh của bot: true = sàn xác nhận đã huỷ / không còn; false = chưa chắc (lượt sau thử lại, KHÔNG quên)
    const cancelSure = async (o) => { try { await cancel(o); return true; } catch (e) { if (gone1(e)) return true; try { return !(await orders(o.sym)).some((x) => x.id === String(o.id)); } catch (e2) { return false; } } };
    const posOf = (sym) => manual.find((p) => p.sym === sym && p.amt < 0);
    const t1Of = (sym) => { const f = MF[sym]; return f && f.sd === -1 && f.t1 > 0 && !f.t1u ? f.t1 : 0; };      // giờ mở theo sổ khớp của sàn (mFund); 0 = chưa rõ (kể cả "quá 30 ngày, không dò ra")
    const tick3 = (r, n, at) => { r[n] = (r[n] || 0) + 1; r[at] ||= now; return r[n] >= 3 && now - r[at] >= 45e3; };      // "≥ 3 lượt đọc VÀ ≥ 45 giây" – lượt đọc ép liên tiếp trong vài trăm ms không tính là 3 lần xác nhận
    // ⓪ mã đang có lệnh tay lúc bật: không đụng cho tới khi THẤY mã đó hết lệnh tay (≥ 3 lượt, ≥ 45 giây)
    //    (anh đóng rồi mở lại ngay giữa 2 lượt đọc: khối lượng đổi → ép đọc lại giờ mở; giờ mở khác lúc bật → là lệnh MỚI → thôi miễn)
    for (const [sym, x] of Object.entries(S.skip)) {
      const p = manual.find((q) => q.sym === sym);
      if (!p) { ch = true; if (tick3(x, "n", "t")) delete S.skip[sym]; continue; }
      if (x.n) { x.n = 0; x.t = 0; ch = true; }
      const f = MF[sym], t1 = f && f.t1 > 0 && !f.t1u && f.sd === Math.sign(p.amt) ? f.t1 : 0;
      if (x.a !== p.amt) { if (x.a != null && f) f.chk = 0; x.a = p.amt; ch = true; }
      if (t1 && !x.t1 && !x.t1x) { if (t1 < S.on) x.t1 = t1; else x.t1x = 1; ch = true; }      // giờ mở lúc bật (chỉ nhận nếu đúng là TRƯỚC lúc bật; không thì giữ miễn tới khi đóng hẳn)
      else if (t1 && x.t1 && t1 !== x.t1 && t1 >= S.on) { delete S.skip[sym]; ch = true; }
    }
    // ① lệnh đã ghi nhớ mà vị thế không còn (đóng hẳn / đã là vị thế khác)
    for (const [k, r] of Object.entries(S.p)) {
      const p = posOf(r.sym), t1 = t1Of(r.sym);
      if (p && (!t1 || `${r.sym}|${t1}` === k)) { if (r.gone) { r.gone = 0; r.goneAt = 0; delete r.trig; ch = true; } continue; }
      ch = true; const done = tick3(r, "gone", "goneAt");
      if (r.st === "set" && r.oid && r.trig == null && !p) {      // vị thế vừa biến mất: hỏi sàn lệnh của bot ĐÃ KÍCH HOẠT chưa (không đoán theo giá) → ghi lý do đóng "cắt lỗ" cho sổ lệnh tay
        try {
          const o = r.algo ? await this.req("GET", "/fapi/v1/algoOrder", { algoId: r.oid }) : await this.req("GET", "/fapi/v1/order", { symbol: r.sym, orderId: r.oid });
          r.trig = (r.algo ? (+o?.actualOrderId > 0 || /TRIGGER|FINISH/i.test(String(o?.algoStatus || ""))) : o?.status === "FILLED") ? 1 : 0;
          const w0 = this.S.mxWhy?.[r.sym];
          if (r.trig && !(w0 && now - w0.at < 180e3)) { (this.S.mxWhy ||= {})[r.sym] = { why: "SL", at: now }; this.mhAt = 0; this.say(`🛡️ ${coin(r.sym)} Short: giá mark đã chạm mức cắt lỗ bảo vệ ${r.px} – vị thế đã đóng trên sàn (số chốt đúng sổ Binance báo sau)`, "loss"); }
        } catch (e) { if (done) r.trig = 0; }      // không hỏi được → không ghi lý do (để nguyên "đóng trên Binance")
      }
      if (!done) continue;
      if (r.st === "set" && (r.oid || r.cid)) {      // huỷ đúng lệnh bot đã đặt nếu còn treo; chưa chắc huỷ được → GIỮ ghi nhớ, lượt sau thử lại
        let L = null; try { L = await orders(r.sym); } catch (e) { /* đọc lỗi → thử lại lượt sau */ }
        const mine = L ? L.filter((o) => (r.oid && o.id === String(r.oid)) || (r.cid && o.cid === r.cid)) : null; let ok = !!mine;
        if (mine) for (const o of mine) if (!(await cancelSure(o))) ok = false;
        if (!ok) { r.cx = (r.cx || 0) + 1; if (r.cx === 5) { this.say(`⚠️ 🛡️ ${coin(r.sym)}: vị thế đã đóng nhưng chưa huỷ được lệnh cắt lỗ bảo vệ ${r.px} của bot (sàn không trả lời) – bot thử lại tiếp; nếu mở lại ${coin(r.sym)} anh kiểm tra lệnh treo trên sàn`, "warn"); this.note(`msl:${k}:cx`, 3, `${LTAG(env)} · 🛡️ ${coin(r.sym)}: chưa huỷ được lệnh cắt lỗ bảo vệ`, `vị thế đã đóng nhưng lệnh ${r.px} còn treo – bot đang thử lại; kiểm tra lệnh treo trên sàn trước khi mở lại mã này`, `msl:${coin(r.sym)}`, "#/bot/scalp"); } continue; }
      }
      if (r.st !== "set" && r.st !== "wait") S.tomb[k] = now;      // anh tự quản / đã bỏ qua lệnh này → nhớ để không bao giờ xét đặt lại cho ĐÚNG vị thế đó
      delete S.p[k];
    }
    for (const k of Object.keys(S.tomb)) if (now - S.tomb[k] > 14 * 864e5) { delete S.tomb[k]; ch = true; }
    // ② lệnh tay Short đang mở
    for (const p of manual) {
      if (!(p.amt < 0) || S.skip[p.sym]) continue; const nm = `${coin(p.sym)} Short`, t1 = t1Of(p.sym);
      if (!t1) {      // chưa rõ giờ mở → không đụng; quá 5 phút vẫn chưa rõ thì báo 1 lần (không im lặng)
        if (!S.off) { const U = (S.unk ||= {}); if (!U[p.sym]) { U[p.sym] = { t: now }; ch = true; } else if (!U[p.sym].w && now - U[p.sym].t > 300e3) { U[p.sym].w = 1; ch = true; this.say(`🛡️ ${nm}: chưa xác định được giờ mở lệnh từ sổ khớp của sàn – bot KHÔNG đặt cắt lỗ bảo vệ cho lệnh này`, "warn"); } }
        continue;
      }
      if (S.unk?.[p.sym]) { delete S.unk[p.sym]; ch = true; }
      const k = `${p.sym}|${t1}`; let r = S.p[k];
      if (r && r.amt !== p.amt) { if (r.amt != null && MF[p.sym]) MF[p.sym].chk = 0; r.amt = p.amt; ch = true; }      // khối lượng đổi (vào thêm / đóng bớt / đóng rồi mở lại ngay) → đọc lại giờ mở từ sổ khớp
      if (!r) { if (S.off || t1 < S.on) continue; r = S.p[k] = S.tomb[k] ? { sym: p.sym, st: "own", t0: now } : { sym: p.sym, st: "wait", t0: now, cid: `${PFX}${t1.toString(36)}${Math.random().toString(36).slice(2, 7)}` }; ch = true; }      // mở trước lúc bật (hoặc đang tắt) → không bao giờ đụng
      if (r.st === "set") {
        if (r.oid && (ord[p.sym] || []).some((x) => String(x.id) === String(r.oid))) { if (r.miss) { r.miss = 0; r.missAt = 0; ch = true; } continue; }
        let L; try { L = await orders(p.sym); } catch (e) { continue; }      // danh sách chung không thấy → hỏi lại riêng mã này cho chắc; đọc lỗi KHÔNG tính là "anh huỷ"
        const o = L.find((x) => (r.oid && x.id === String(r.oid)) || (r.cid && x.cid === r.cid));
        if (o) { if (!r.oid || r.miss) ch = true; r.oid = o.id; r.algo = o.algo; r.miss = 0; r.missAt = 0; continue; }
        ch = true; const f = MF[p.sym]; if (f && !r.miss) f.chk = 0;      // có thể anh vừa đóng rồi mở lại ngay → đọc lại giờ mở trước khi kết luận
        if (tick3(r, "miss", "missAt")) { r.st = "own"; this.say(`🛡️ ${nm}: lệnh cắt lỗ bảo vệ bot đặt (${r.px}) không còn trên sàn (anh đã huỷ / sửa) – từ giờ anh tự quản lệnh này, bot không đặt lại`, "info"); }
        continue;
      }
      if (r.st !== "wait" || S.off || now + (this.off || 0) - t1 < 60e3) continue;
      let L; try { L = await orders(p.sym); r.lf = 0; }
      catch (e) { r.lf = (r.lf || 0) + 1; ch = true; if (r.lf === 6) this.say(`⚠️ 🛡️ ${nm}: chưa đọc được lệnh đang treo trên sàn (${String(e?.message || e).slice(0, 60)}) nên CHƯA đặt cắt lỗ bảo vệ – bot thử lại mỗi lượt`, "warn"); continue; }      // không đọc chắc được → không đặt mù, nhưng cũng không im lặng
      const own = L.find((o) => r.cid && o.cid === r.cid) || (r.err > 0 && r.px > 0 ? L.find((o) => o.cid == null && stopLike(o) && o.px > 0 && Math.abs(o.px / r.px - 1) < 1e-9) : null);      // (danh sách không kèm mã riêng → nhận theo đúng giá vừa gửi, chỉ khi lần gửi trước chưa rõ kết quả)
      if (own) { r.st = "set"; r.oid = own.id; r.algo = own.algo; r.px = own.px || r.px || 0; r.pct = r.px ? +((r.px / p.ep - 1) * 100).toFixed(1) : null; r.at = now; r.miss = 0; ch = true; this.say(`🛡️ ${nm}: đã có lệnh cắt lỗ bảo vệ ${r.px} do bot gửi trước đó (sàn nhận nhưng trả lời bị mất) – nhận lại, không đặt thêm`, "info"); continue; }
      if (L.some(isMine) || Object.values(S.p).some((x) => x !== r && x.sym === p.sym && x.oid && L.some((o) => o.id === String(x.oid)))) continue;      // lệnh bot đặt cho vị thế TRƯỚC của mã này chưa dọn xong → lượt sau
      if (L.some(stopLike)) { r.st = "own"; ch = true; continue; }      // anh đã có cắt lỗ riêng → không đụng
      const F = await this.filters(p.sym).catch(() => null); if (!F) continue;
      let px = p.ep * (1 + pct / 100), cap = false;
      if (p.liq > p.ep) { const mx = p.ep + (p.liq - p.ep) * 0.9; if (px > mx) { px = mx; cap = true; } }      // sát giá thanh lý thì vô nghĩa → lùi về 90% quãng tới thanh lý
      const pxs = fl(px, F.tick).toFixed(F.td), eff = (+pxs / p.ep - 1) * 100, lossU = Math.abs(p.amt) * (+pxs - p.ep);
      if (!(+pxs > p.mk * 1.01)) {      // giá đã ở trong 1% dưới mức cắt / đã vượt → đặt là kích hoạt ngay = tự đóng lệnh của anh → KHÔNG đặt
        r.st = "late"; r.at = now; ch = true;
        this.say(`🛡️ ${nm}: giá ${+p.mk.toPrecision(6)} đã ở sát / vượt mức cắt lỗ bảo vệ ${pxs} (+${eff.toFixed(0)}% so với giá vào ${+p.ep.toPrecision(6)}) – bot KHÔNG đặt và KHÔNG đóng, anh tự quyết định`, "warn");
        this.note(`msl:${k}:late`, 3, `${LTAG(env)} · 🛡️ ${nm}: chưa có cắt lỗ`, `giá ${+p.mk.toPrecision(6)} đã sát / vượt mức bảo vệ +${eff.toFixed(0)}% (${pxs}) – bot không đặt, không đóng; anh tự quyết định`, `msl:${coin(p.sym)}`, "#/bot/scalp");
        continue;
      }
      // gửi lệnh: lệnh ĐIỀU KIỆN (từ 12/2025 sàn chỉ nhận cắt lỗ qua cổng này) kèm mã riêng r.cid; chỉ khi cổng đó KHÔNG TỒN TẠI (sàn Demo bản cũ) mới gửi kiểu lệnh thường.
      // Lỗi khác (hết giờ, mất mạng…) → KHÔNG gửi kiểu thứ 2 (tránh 2 lệnh); lượt sau thấy mã riêng trên sàn thì nhận lại, không thấy thì gửi lại.
      const a = { symbol: p.sym, side: "BUY", type: "STOP_MARKET", closePosition: "true", workingType: "MARK_PRICE" };
      r.px = +pxs; r.pct = +eff.toFixed(1); ch = true; this.save();      // ghi mã riêng & mức TRƯỚC khi gửi
      try {
        let o, algo = 1;
        try { o = await this.req("POST", "/fapi/v1/algoOrder", { ...a, algoType: "CONDITIONAL", triggerPrice: pxs, clientAlgoId: r.cid }); }
        catch (e) { if (e?.code != null || !/^40[45]\b/.test(String(e?.message || ""))) throw e; o = await this.req("POST", "/fapi/v1/order", { ...a, stopPrice: pxs, newClientOrderId: r.cid }); algo = 0; }
        r.st = "set"; r.oid = (algo ? o?.algoId : o?.orderId) ?? null; if (r.oid != null) r.oid = String(r.oid); r.algo = algo; r.at = now; r.miss = 0; r.err = 0;
        const b = `tại ${pxs} (+${eff.toFixed(0)}% so với giá vào ${+p.ep.toPrecision(6)}${cap ? ", đã lùi về trước giá thanh lý" : ""}) · chạm thì mất ≈ ${lossU.toFixed(2)} USDT · lệnh nằm trên sàn, anh sửa / huỷ ở thẻ lệnh`;
        this.say(`🛡️ ${nm}: lệnh tay mở hơn 60 giây chưa có cắt lỗ → bot đặt cắt lỗ bảo vệ ${b}`, "info");
        this.note(`msl:${k}`, 2, `${LTAG(env)} · 🛡️ ${nm}: đã đặt cắt lỗ bảo vệ`, b, `msl:${coin(p.sym)}`, "#/bot/scalp");
        this.mAt = 0;      // lượt đọc kế tiếp thấy ngay lệnh vừa đặt
      } catch (e) {
        r.err = (r.err || 0) + 1;
        if (r.err >= 3) { r.st = "err"; this.say(`⚠️ 🛡️ ${nm}: sàn không nhận lệnh cắt lỗ bảo vệ sau 3 lần thử (${String(e?.message || e).slice(0, 80)}) – thôi, lệnh này đang KHÔNG có cắt lỗ; anh tự đặt nếu cần`, "warn"); this.note(`msl:${k}:err`, 3, `${LTAG(env)} · 🛡️ ${nm}: KHÔNG đặt được cắt lỗ bảo vệ`, `sàn từ chối 3 lần (${String(e?.message || e).slice(0, 80)}) – lệnh này đang không có cắt lỗ`, `msl:${coin(p.sym)}`, "#/bot/scalp"); }
      }
    }
    // ③ 5 phút / lần: quét mọi lệnh mang mã riêng của bot ("msl…") trên mã KHÔNG còn lệnh tay Short và không còn ghi nhớ nào → lệnh mồ côi (mất trả lời, huỷ hụt, mất trạng thái) → huỷ.
    //    Mã còn lệnh tay Short thì KHÔNG huỷ (lệnh đó có thể đang bảo vệ chính vị thế ấy). Phải thấy mồ côi ≥ 90 giây qua ≥ 2 lượt quét.
    if (now - (S.swAt || 0) >= 300e3 || (S.orph && Object.keys(S.orph).length && now - (S.swAt || 0) >= 60e3)) {
      S.swAt = now; ch = true;
      try {
        const all = [...O2(await this.req("GET", "/fapi/v1/openOrders", {})), ...A2(await this.req("GET", "/fapi/v1/openAlgoOrders", {}))].filter(isMine), OR = (S.orph ||= {}), seen = new Set();
        for (const o of all) {
          if (posOf(o.sym) || Object.values(S.p).some((r) => r.sym === o.sym)) continue;
          const id = `${o.algo ? "a" : "o"}${o.id}`; seen.add(id); OR[id] ||= now;
          if (now - OR[id] >= 90e3 && (await cancelSure(o))) { delete OR[id]; this.say(`🧹 🛡️ ${coin(o.sym)}: huỷ 1 lệnh cắt lỗ bảo vệ cũ của bot còn treo (${o.px || ""}) – mã này không còn lệnh tay Short`, "info"); }
        }
        for (const id of Object.keys(OR)) if (!seen.has(id)) delete OR[id];
      } catch (e) { /* lượt quét sau */ }
    }
    if (S.off && !Object.keys(S.p).length && !(S.orph && Object.keys(S.orph).length)) { delete M[env]; this.save(); return null; }      // đã tắt & không còn lệnh nào của bot trên sàn → quên hẳn
    if (ch) this.save();
    return pub();
  }
  // 🚨 SẮP BỊ THANH LÝ: vị thế (bot hay tay) đã đi ≥ 70% / 85% / 93% quãng từ giá vào tới giá thanh lý → báo NGAY lên điện thoại (mỗi mức 1 lần),
  //    bấm thông báo là mở bảng nạp thêm ký quỹ trên trang (anh chọn số tiền & xác nhận – máy chủ KHÔNG tự nạp). Giá lùi về < 50% quãng → mức báo về 0.
  lqWatch(env, pos) {
    const W = (this.S.lqw ||= {}), now = Date.now(), seen = new Set();
    for (const p of pos) {
      if (!(p.liq > 0 && p.ep > 0 && p.mk > 0) || p.liq === p.ep) continue;
      const k = `${env}:${p.sym}`, pr = (p.mk - p.ep) / (p.liq - p.ep), d = Math.abs(p.liq / p.mk - 1) * 100, lv = pr >= 0.93 ? 3 : pr >= 0.85 ? 2 : pr >= 0.7 ? 1 : 0, w = W[k]; seen.add(k);
      if (!lv) { if (w && pr < 0.5) delete W[k]; continue; }
      if (w && w.lv >= lv) continue;
      W[k] = { lv, at: now }; this.save();
      const t = `${LTAG(env)} · 🚨 ${coin(p.sym)} ${p.amt > 0 ? "Long" : "Short"} sắp bị thanh lý`;
      const b = `giá ${+p.mk.toPrecision(6)} · thanh lý ${+p.liq.toPrecision(6)} (còn ${d.toFixed(1)}%) · đã đi ${Math.round(pr * 100)}% quãng tới thanh lý${p.mt === "iso" ? " · bấm để nạp thêm ký quỹ" : " · ký quỹ chéo"}`;
      this.say(`🚨 ${coin(p.sym)}: ${b}`, "warn"); this.note(`lqw:${coin(p.sym)}:${lv}:${Math.floor(now / 36e5)}`, 3, t, b, `lqw:${coin(p.sym)}`, `#/bot/scalp?do=topup&k=${coin(p.sym)}`);
    }
    for (const k of Object.keys(W)) if (k.startsWith(env + ":") && !seen.has(k)) delete W[k];
  }
  // 💉 NẠP THÊM KÝ QUỸ cho vị thế CÔ LẬP (anh bấm trên trang, đã xác nhận): chuyển từ số dư khả dụng futures vào ký quỹ của đúng vị thế đó
  //    → giá thanh lý lùi ra xa; không đổi khối lượng, không mở lệnh mới. Ký quỹ chéo (cross) dùng chung số dư ví → không nạp riêng được.
  async mAdd(sym, usd) {
    const env = this.env(), nm = `💉 ${coin(sym)} (${LTAG(env)})`; this.mAt = 0; await this.mSync(true).catch(() => {});
    const p = (this.S.man?.pos || []).find((x) => x.sym === sym);
    if (!p) { this.say(`⚠️ ${nm}: không còn vị thế này trên sàn – không nạp`, "no"); return; }
    if (p.mt !== "iso") { this.say(`⚠️ ${nm}: vị thế dùng ký quỹ chéo (cross) – dùng chung số dư ví, không nạp riêng được`, "no"); return; }
    usd = Math.floor(usd * 100) / 100;
    if (!(usd >= 1)) { this.say(`⚠️ ${nm}: số tiền nạp phải từ 1 USDT`, "no"); return; }
    if (usd > 2000) { this.say(`⚠️ ${nm}: mỗi lần nạp trên trang tối đa 2000 USDT`, "no"); return; }
    const av = this.st.avail; if (Number.isFinite(av) && usd > av) { this.say(`⚠️ ${nm}: số dư khả dụng chỉ còn ${av} USDT – không đủ ${usd} USDT`, "no"); return; }
    const l0 = p.liq;
    await this.req("POST", "/fapi/v1/positionMargin", { symbol: sym, amount: usd.toFixed(2), type: 1, ...(p.ps && p.ps !== "BOTH" ? { positionSide: p.ps } : {}) });
    if (this.S.lqw) delete this.S.lqw[`${env}:${sym}`];      // tính lại mức báo theo giá thanh lý mới
    this.mAt = 0; await this.mSync(true).catch(() => {});
    const l1 = (this.S.man?.pos || []).find((x) => x.sym === sym)?.liq;
    this.say(`${nm}: đã nạp thêm ${usd} USDT ký quỹ${l0 && l1 ? ` – giá thanh lý ${+l0.toPrecision(6)} → ${+l1.toPrecision(6)}` : ""}`, "win"); this.save();
  }
  // ⏱ hẹn đóng lệnh tay: theo giờ (exp) và/hoặc theo 1 lệnh sàn thử (pk) – sàn thử đóng lệnh đó (chốt / cắt / hết giờ / anh đóng) → máy chủ đóng lệnh thật luôn
  paperOpen(pk) {
    const S = this.core.S; if (!S) return true;      // chưa nạp xong trạng thái sàn thử → coi như còn mở, không đóng bừa
    const [t, a, b] = pk.split(":");
    if (t === "pp") return !!S.pos?.[pk.slice(3)];
    if (t === "sw") return !!S.sw?.[a]?.pos?.[b];
    if (t === "q") return !!S.q?.[a]?.pos?.[b];
    return true;
  }
  pkName(pk) { const [t, a, b] = String(pk).split(":"); return t === "pp" ? `🧪 ${coin(a)} (sàn thử)` : t === "sw" ? `🚀 ${a === "pump" ? "Short coin vừa bơm" : "Short coin mới niêm yết"}` : t === "q" ? `🧪 ${QNAME[a] || a}` : pk; }      // tên kiểu chơi cho người đọc – không in mã nội bộ của lệnh (trước: "định lượng fund #fund694463184")
  mLink(sym, sd, exp, pk) {
    const L = (this.S.mlk ||= {});
    if (!exp && !pk) { if (L[sym]) { delete L[sym]; this.say(`⏱ Huỷ hẹn đóng lệnh tay ${coin(sym)}`, "info"); } return; }
    if (pk && !this.paperOpen(pk)) { this.say(`⏱ Lệnh tay ${coin(sym)}: lệnh ${this.pkName(pk)} không còn mở – không gắn theo`, "info"); pk = ""; if (!exp) return; }
    if (!pk && !(exp > Date.now())) { this.say(`⏱ Lệnh tay ${coin(sym)}: giờ hẹn đã qua – không hẹn`, "no"); return; }
    L[sym] = { sd, exp: exp > Date.now() ? exp : 0, pk, at: Date.now() };
    const t = L[sym].exp ? new Date(L[sym].exp + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "";
    this.say(`⏱ Hẹn đóng lệnh tay ${coin(sym)} ${sd > 0 ? "Long" : "Short"}:${t ? ` lúc ${t} (giờ VN)` : ""}${pk ? `${t ? " hoặc" : ""} khi lệnh ${this.pkName(pk)} đóng` : ""}`, "info");
  }
  async mManage() {
    const L = this.S.mlk; if (!L || !Object.keys(L).length) return;
    const man = this.S.man;
    for (const [sym, x] of Object.entries(L)) {
      const P = man?.pos?.find((p) => p.sym === sym);
      if (man && Date.now() - Date.parse(man.at + "Z") < 120e3 && (!P || Math.sign(P.amt) !== x.sd)) { delete L[sym]; this.save(); continue; }      // vị thế đã đóng / đổi chiều → bỏ hẹn
      const why = x.exp && Date.now() >= x.exp ? "tới giờ hẹn" : x.pk && !this.paperOpen(x.pk) ? `lệnh ${this.pkName(x.pk)} vừa đóng` : "";
      if (!why) continue;
      delete L[sym]; this.save();
      this.say(`⏱ Lệnh tay ${coin(sym)}: ${why} → đóng theo hẹn`, "info");
      this.mWhyNext = x.pk && !(x.exp && Date.now() >= x.exp) ? "FOLLOW" : "TIMER"; await this.mClose(sym, 1);
    }
  }
  // 📒 ĐỐI CHIẾU LỜI NGÀY VỚI BINANCE: cộng sổ thu chi của sàn (lời/lỗ đã chốt, phí, funding, khác – từng khoản theo GIỜ PHÁT SINH) cho 2 cách tính ngày:
  //   • ngày Binance: từ 00:00 UTC (= 07:00 giờ VN) – app Binance dùng mốc này cho "Lời/lỗ hôm nay";  • ngày VN: từ 00:00 giờ VN – MyBit dùng mốc này.
  //   Phí trả bằng BNB quy ra USDT theo giá hiện tại. 3 phút / lần, chỉ đọc. Không gồm lời/lỗ tạm tính của lệnh đang mở.
  async bDay() {
    const env = this.env(); if (!this.keys(env)) return;
    const now = Date.now(), B = ((this.S.bday ||= {})[env] ||= {}); if (now - (B.chk || 0) < 180e3) return; B.chk = now;
    const u0 = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate()), v0 = Date.parse(vnDay(now) + "T00:00:00Z") - 7 * 3600e3, a0 = Math.min(u0, v0);
    const px = await this.prices().catch(() => this.pxm || {}), I = [];
    for (let st = a0, k = 0; k < 10; k++) { const L = (await this.req("GET", "/fapi/v1/income", { startTime: String(st), endTime: String(now), limit: "1000" })) || []; I.push(...L); if (L.length < 1000) break; st = +L[L.length - 1].time + 1; }
    const sum = (t0) => { const o = { rp: 0, fee: 0, fund: 0, oth: 0, n: 0 };
      for (const x of I) { if (+x.time < t0 || /TRANSFER|WELCOME|BONUS|COIN_SWAP|AUTO_EXCHANGE/.test(x.incomeType)) continue; const v = /^(USDT|USDC|FDUSD|BUSD)$/.test(x.asset) ? +x.income : +x.income * (px?.[x.asset] || 0); if (!Number.isFinite(v)) continue;
        if (x.incomeType === "REALIZED_PNL") { o.rp += v; o.n++; } else if (x.incomeType === "COMMISSION") o.fee += v; else if (x.incomeType === "FUNDING_FEE") o.fund += v; else o.oth += v; }
      for (const k of ["rp", "fee", "fund", "oth"]) o[k] = +o[k].toFixed(4); o.tot = +(o.rp + o.fee + o.fund + o.oth).toFixed(4); return o; };
    Object.assign(B, { at: iso(now), du: new Date(u0).toISOString().slice(0, 10), utc: sum(u0), dv: vnDay(now), vn: sum(v0) });
  }
  // 💸 FUNDING CỦA LỆNH TAY ĐANG MỞ: tìm lúc vị thế mở (lần cuối đi từ 0 → khác 0, đọc ngược sổ khớp lệnh), rồi cộng funding thật (income FUNDING_FEE) từ lúc đó.
  // 5 phút/mã/lần (đóng bớt trên MyBit → đọc lại ngay); vị thế đổi chiều / đóng hẳn → tính lại từ đầu. Chỉ đọc, không đặt lệnh.
  async mFund() {
    const env = this.env(); if (!this.keys(env)) return;
    if (this.S.man?.env !== env) return;      // vừa đổi Demo ↔ thật: danh sách vị thế còn của môi trường cũ → chờ lượt đọc mới (trước: xoá nhầm sổ giờ mở của môi trường mới)
    const MF = ((this.S.mof ||= {})[env] ||= {}), now = Date.now(), L = (this.S.man?.pos || []).filter((p) => !p.bot); let lastErr = null;
    for (const sym of Object.keys(MF)) if (!L.some((p) => p.sym === sym && Math.sign(p.amt) === MF[sym].sd)) delete MF[sym];
    for (const p of L) {
      const sd = Math.sign(p.amt); let f = MF[p.sym];
      if (!f || f.sd !== sd) f = MF[p.sym] = { sd, t1: 0, fund: null, chk: 0 };
      if (now - f.chk < 5 * 60e3) continue; f.chk = now;
      try {
      if (!f.t1) {      // lúc mở: đi ngược sổ khớp (tối đa 30 ngày) tới khi vị thế về 0
        let pos = p.amt, end = now;
        for (let k = 0; k < 5 && !f.t1; k++) {
          const a = end - 7 * 864e5, T = ((await this.req("GET", "/fapi/v1/userTrades", { symbol: p.sym, startTime: String(a), endTime: String(end), limit: "1000" })) || []).sort((x, y) => y.time - x.time || y.id - x.id);
          for (const t of T) { pos = +(pos - (t.side === "BUY" ? 1 : -1) * +t.qty).toFixed(10); if (Math.abs(pos) < 1e-9 || Math.sign(pos) !== sd) { f.t1 = t.time; break; } }
          end = a;
        }
        if (!f.t1) { f.t1 = now - 30 * 864e5; f.t1u = 1; }      // mở từ trước 30 ngày → tính funding 30 ngày gần nhất; t1u = giờ mở KHÔNG dò ra (🛡️ lưới an toàn coi là chưa rõ)
      }
      let fund = 0;
      for (let a = f.t1 - 1000; a < now; a += 7 * 864e5) {
        const I = await this.req("GET", "/fapi/v1/income", { symbol: p.sym, incomeType: "FUNDING_FEE", startTime: String(a), endTime: String(Math.min(now, a + 7 * 864e5 - 1)), limit: "1000" });
        for (const x of I || []) if (x.asset === "USDT" && +x.time >= f.t1) fund += +x.income || 0;
      }
      f.fund = +fund.toFixed(4);
      // ✂️ đã chốt một phần (đóng 1/2, 1/3… mà vị thế chưa về 0): cộng lời/lỗ thực hiện + phí của các lần đóng bớt từ lúc mở → trang hiện ngay, không đợi đóng hết
      const T = [];
      for (let a = f.t1 - 1000; a < now; a += 7 * 864e5) T.push(...(((await this.req("GET", "/fapi/v1/userTrades", { symbol: p.sym, startTime: String(a), endTime: String(Math.min(now, a + 7 * 864e5 - 1)), limit: "1000" })) || []).filter((t) => +t.time >= f.t1)));
      // 🔁 anh đóng hẳn rồi mở lại cùng mã, cùng chiều GIỮA 2 lượt đọc (20 giây) → vị thế hiện tại là lệnh MỚI: dời giờ mở tới lần gần nhất đi từ 0 → khác 0 (chỉ khi sổ khớp cộng lại đúng khối lượng đang giữ)
      if (!f.t1u && (p.ps || "BOTH") === "BOTH") { let run = 0, nt = 0;
        for (const t of T.slice().sort((x, y) => x.time - y.time || x.id - y.id)) { const b0 = run; run = +(run + (t.side === "BUY" ? 1 : -1) * +t.qty).toFixed(10); if (Math.abs(run) > 1e-9 && (Math.abs(b0) < 1e-9 || Math.sign(b0) !== Math.sign(run))) nt = +t.time; }
        if (nt > f.t1 && Math.abs(run - p.amt) <= Math.max(1e-9, Math.abs(p.amt) * 1e-6)) { MF[p.sym] = { sd, t1: nt, fund: null, chk: 0 }; continue; } }      // lượt sau tính lại funding / phần đã chốt từ giờ mở mới
      const fee$ = (t) => (/^(USDT|USDC|FDUSD)$/.test(t.commissionAsset) ? +t.commission : +t.commission * (this.pxm?.[t.commissionAsset] || 0));
      const X = T.filter((t) => (t.side === "BUY" ? 1 : -1) !== sd), ids = new Set(X.map((t) => t.orderId));
      const rp = X.reduce((a, t) => a + (+t.realizedPnl || 0), 0), xf = X.reduce((a, t) => a + fee$(t), 0), xq = X.reduce((a, t) => a + +t.qty, 0);
      // 🧾 phí MỞ lệnh đã trả (các lần khớp cùng chiều từ lúc mở) → thẻ trừ đúng phí thật, khớp số "Chốt sổ" (trước thẻ không trừ phí mở → ghi +0,0x mà chốt sổ lỗ – Jason 06/12)
      const OP = T.filter((t) => (t.side === "BUY" ? 1 : -1) === sd); f.fin = +OP.reduce((a, t) => a + fee$(t), 0).toFixed(6); f.oq = +OP.reduce((a, t) => a + +t.qty, 0).toPrecision(10);
      f.part = X.length ? { n: ids.size, q: +xq.toPrecision(10), gross: +rp.toFixed(4), fee: +xf.toFixed(4), pnl: +(rp - xf).toFixed(4), t2: iso(Math.max(...X.map((t) => +t.time))) } : null;
      } catch (e) { lastErr = e; f.chk = now - 270e3; }      // 1 mã đọc lỗi → 30 giây sau thử lại (trước: chờ 5 phút), các mã khác vẫn đọc
    }
    if (lastErr) throw lastErr;
  }
  // 🧾 LỆNH TAY ĐÃ ĐÓNG: dựng lại từ sổ khớp lệnh của Binance (userTrades) – mỗi lần vị thế từ 0 → mở → về 0 = 1 lệnh; lời/lỗ, phí, funding lấy đúng số của sàn.
  // Mã có lời/lỗ thực hiện (income REALIZED_PNL) mới đọc sổ khớp; bỏ các lệnh trùng thời gian với lệnh của bot cùng mã. 5 phút/lần, lần đầu đọc lại 30 ngày.
  async mHist() {
    const env = this.env(); if (!this.keys(env) || Date.now() - (this.mhAt || 0) < 300e3) return; this.mhAt = Date.now();
    const H = ((this.S.mh ||= {})[env] ||= { last: Date.now() - 30 * 864e5, L: {} }), now = Date.now(), syms = new Set();
    if ((H.v || 0) < 2) { H.v = 2; H.last = Math.min(H.last, now - 3 * 864e5); }
    if ((H.v || 0) < 3) { H.v = 3; H.last = Math.min(H.last, now - 7 * 864e5); }      // ✂️ (09/12) đọc lại 7 ngày → lệnh tay đóng nhiều lần gần đây có chi tiết từng lần cắt (xs); lệnh đã có trong sổ không báo lại      // bản sửa cách nhận lệnh bot (11/2026): đọc lại 3 ngày để thêm lệnh tay bị bỏ sót
    for (let a = H.last - 2 * 3600e3; a < now; a += 7 * 864e5) {
      const I = await this.req("GET", "/fapi/v1/income", { incomeType: "REALIZED_PNL", startTime: String(a), endTime: String(Math.min(now, a + 7 * 864e5 - 1)), limit: "1000" });
      for (const x of I || []) syms.add(x.symbol);
    }
    if (!syms.size) { H.last = now; this.mExcBg(H); return; }
    const ms = (t) => (t ? (typeof t === "number" ? t : Date.parse(String(t) + (String(t).endsWith("Z") ? "" : "Z"))) : 0);
    const win = (sym) => [...(this.S.hist || []).filter((h) => h.sym === sym).map((h) => [ms(h.t1 || h.ts), ms(h.t2)]), ...this.active().filter((e) => e.sym === sym).map((e) => [e.t0, now]),
      ...Object.values(this.S.swp || {}).filter((p) => p.sym === sym).map((p) => [p.t0, p.t2 || now]), ...Object.values(this.S.qp || {}).filter((p) => p.legs?.some((L) => L.sym === sym)).map((p) => [p.t0, p.t2 || now])];
    const cur = new Map((this.S.man?.pos || []).map((p) => [p.sym, p.amt]));
    for (const sym of syms) {
      const T = [];
      for (let a = H.last - 7 * 864e5; a < now; a += 7 * 864e5) { const R = await this.req("GET", "/fapi/v1/userTrades", { symbol: sym, startTime: String(a), endTime: String(Math.min(now, a + 7 * 864e5 - 1)), limit: "1000" }); T.push(...(R || [])); }
      T.sort((x, y) => x.time - y.time || x.id - y.id);
      const sq = (t) => (t.side === "BUY" ? 1 : -1) * +t.qty;
      let pos = (cur.get(sym) || 0) - T.reduce((s2, t) => s2 + sq(t), 0); if (Math.abs(pos) < 1e-9) pos = 0;
      let R = null; const W = win(sym);
      for (const t of T) {
        const q = sq(t), before = pos; pos = +(pos + q).toFixed(10);
        if (before === 0 && pos !== 0) R = { sd: Math.sign(pos), t1: t.time, eq: 0, ev: 0, xq: 0, xv: 0, pnl: 0, fee: 0, maxQ: 0, fo: 0, xo: {} };
        if (!R) continue;
        const open = Math.sign(q) === R.sd, f$ = /^(USDT|USDC|FDUSD)$/.test(t.commissionAsset) ? +t.commission : +t.commission * (this.pxm?.[t.commissionAsset] || 0);
        if (open) { R.eq += Math.abs(q); R.ev += Math.abs(q) * +t.price; R.fo += f$; }
        else { R.xq += Math.abs(q); R.xv += Math.abs(q) * +t.price; const o = (R.xo[t.orderId] ||= { t: 0, q: 0, v: 0, rp: 0, fee: 0 }); o.t = Math.max(o.t, +t.time); o.q += Math.abs(q); o.v += Math.abs(q) * +t.price; o.rp += +t.realizedPnl || 0; o.fee += f$; }      // ✂️ từng lần đóng (gom theo lệnh đóng)
        R.pnl += +t.realizedPnl || 0; R.fee += f$; R.maxQ = Math.max(R.maxQ, Math.abs(pos));      // phí trả bằng BNB → quy USDT theo giá spot
        if (pos === 0 || Math.sign(pos) !== R.sd) {
          // lệnh của bot: vòng mở → đóng này BẮT ĐẦU trước khi lệnh bot đóng (chừa 15 giây ghi sổ). Trước: chừa 60 giây → lệnh tay anh mở ngay sau
          // khi bot vừa đóng cùng mã (vd chép lại Short bơm BLESS 40 giây sau) bị coi là của bot → không hiện ở "Lệnh tay đã đóng"
          const t2 = t.time, bot = W.some(([a, b]) => a && t2 >= a - 60e3 && R.t1 <= (b || now) + 15e3);
          if (!bot && R.eq > 0 && R.xq > 0) {
            const key = `${sym}|${R.t1}`, wy = this.S.mxWhy?.[sym], why = wy && Math.abs(wy.at - t2) < 180e3 ? wy.why : "EXCH", e = R.ev / R.eq, x = R.xv / R.xq;
            if (!H.L[key]) (this.mNew ||= new Set()).add(key);
            // ✂️ đóng nhiều lần (chốt 1/2 rồi đóng nốt…) → ghi từng lần: lúc, số coin, giá ra, lời/lỗ sau phí đóng + phần phí mở theo tỉ lệ (cộng lại = lời cả lệnh trước funding) – Jason 09/12
            const XO = Object.values(R.xo).sort((a, b) => a.t - b.t), xs = XO.length > 1 ? XO.slice(-12).map((o) => ({ t: iso(o.t), q: +o.q.toPrecision(10), x: +(o.v / o.q).toPrecision(8), pnl: +(o.rp - o.fee - (R.eq > 0 ? R.fo * o.q / R.eq : 0)).toFixed(4) })) : undefined;
            const old = H.L[key];
            H.L[key] = { id: key, strat: "man", sym, side: R.sd, q: +R.maxQ.toPrecision(10), e: +e.toPrecision(8), x: +x.toPrecision(8), pnl: +(R.pnl - R.fee).toFixed(4), gross: +R.pnl.toFixed(4), fee: +R.fee.toFixed(4), t1: iso(R.t1), t2: iso(t2), why, env,
              N: +(R.eq * e).toFixed(4), net: +((R.pnl - R.fee) / Math.max(1e-9, R.eq * e) * 1e4).toFixed(1), ...(xs ? { xs } : {}) };
            if (old && old.t2 === H.L[key].t2 && old.e === H.L[key].e) { if (old.dx) H.L[key].dx = old.dx; else if (old.dxN) H.L[key].dxN = old.dxN; }      // 📉 đỉnh / đáy đã đọc (mExc) – dựng lại lệnh không phải đọc nến lại
          }
          R = pos !== 0 ? { sd: Math.sign(pos), t1: t.time, eq: Math.abs(pos), ev: Math.abs(pos) * +t.price, xq: 0, xv: 0, pnl: 0, fee: 0, maxQ: Math.abs(pos), fo: 0, xo: {} } : null;      // đảo chiều trong 1 lệnh khớp → mở lệnh mới
        }
      }
    }
    // funding trong thời gian giữ (đọc 1 lần cho các lệnh chưa có)
    const need = Object.values(H.L).filter((h) => h.fund == null);
    if (need.length) {
      const a0 = Math.min(...need.map((h) => Date.parse(h.t1 + "Z"))), F = [];
      for (let a = a0; a < now; a += 7 * 864e5) F.push(...((await this.req("GET", "/fapi/v1/income", { incomeType: "FUNDING_FEE", startTime: String(a), endTime: String(Math.min(now, a + 7 * 864e5 - 1)), limit: "1000" }).catch(() => [])) || []));
      for (const h of need) { const a = Date.parse(h.t1 + "Z"), b = Date.parse(h.t2 + "Z"); h.fund = +F.filter((x) => x.symbol === h.sym && +x.time >= a && +x.time <= b).reduce((s2, x) => s2 + +x.income, 0).toFixed(4); h.pnl = +(h.pnl + h.fund).toFixed(4); h.net = +(h.pnl / Math.max(1e-9, h.N || h.q * h.e) * 1e4).toFixed(1); }
    }
    // lệnh tay mới đóng → sổ lệnh (Sổ lệnh, Sổ thuế, biểu đồ) + tổng kết ngày (trang Kết quả) – 1 lần cho mỗi lệnh
    for (const key of this.mNew || []) { const h = H.L[key]; if (!h) continue; const t1 = Date.parse(h.t1 + "Z"), t2 = Date.parse(h.t2 + "Z");
      try { this.led({ ...h, k: coin(h.sym) + ":F", nl: 1 }); } catch (e) { /* bỏ qua */ }
      try { this.dayAdd({ env, sym: h.sym, side: h.side, pos: { q: h.q, ap: h.e, t1 }, t0: t1, lv: [{ fq: h.q }], fund: h.fund || 0, strat: "man" }, h.pnl, h.fee || 0, h.x, h.why, t2); } catch (e) { /* bỏ qua */ }
      // 🔔 lệnh tay vừa đóng → thông báo như lệnh bot (chỉ lệnh đóng trong 1 giờ qua – lần đầu đọc lại 30 ngày không bắn thông báo cũ)
      if (now - t2 < 3600e3) { const sg = (v) => (v >= 0 ? "+" : "") + (+v || 0).toFixed(2);
        this.say(`🧾 Chốt sổ lệnh tay ${coin(h.sym)} ${h.side > 0 ? "Long" : "Short"} ${+h.e.toPrecision(6)} → ${+h.x.toPrecision(6)}: ${sg(h.pnl)} USDT (giá ${sg(h.gross)} · funding ${sg(h.fund)} · phí ${sg(-(h.fee || 0))})${h.xs?.length > 1 ? ` · đóng ${h.xs.length} lần: ${h.xs.map((o) => `${Math.round(o.q / h.xs.reduce((a2, y) => a2 + y.q, 0) * 100)}% @ ${o.x} ${sg(o.pnl)}`).join(" · ")}` : ""} – đúng số sổ lệnh`, h.pnl >= 0 ? "win" : "loss"); }
      if (now - t2 < 3600e3) { const tot0 = +this.S.wal?.[env]?.total || 0, mv = h.e > 0 ? h.side * (h.x / h.e - 1) * 100 : 0, hm = Math.max(0, (t2 - t1) / 60e3);
        this.note(`mclose:${key}`, 2, `${LTAG(env)} · ${h.pnl >= 0 ? "🟢" : "🔴"} ✋ ${coin(h.sym)} ${h.side > 0 ? "Long" : "Short"} ${h.pnl >= 0 ? "+" : ""}${h.pnl.toFixed(2)} USDT${tot0 > 0 ? ` (${h.pnl >= 0 ? "+" : ""}${(h.pnl / tot0 * 100).toFixed(2)}% tổng tài sản)` : ""}`,
          `Lệnh tay · ${{ MANUAL: "anh đóng trên MyBit", TIMER: "tới giờ hẹn đóng", FOLLOW: "theo lệnh sàn thử", EXCH: "đóng trên Binance (tay / cắt lỗ / chốt lời)", TP: "chốt lời", SL: "cắt lỗ" }[h.why] || h.why} · ${+h.e.toPrecision(6)} → ${+h.x.toPrecision(6)} (${mv >= 0 ? "+" : ""}${mv.toFixed(2)}%) · giá trị ${(h.N || 0).toFixed(2)} USDT · giữ ${hm < 120 ? Math.round(hm) + " phút" : (hm / 60).toFixed(1) + " giờ"} · phí ${(h.fee || 0).toFixed(3)}${h.fund ? ` · funding ${h.fund >= 0 ? "+" : ""}${h.fund.toFixed(3)}` : ""}`); } }
    this.mNew = null;
    const keep = Object.values(H.L).sort((a, b) => (a.t2 < b.t2 ? -1 : 1)).slice(-300); H.L = Object.fromEntries(keep.map((h) => [h.id, h])); H.last = now; this.save();
    this.mExcBg(H);      // 📉 mức lỗ sâu nhất / đỉnh lời trong lúc giữ – chạy tách (không chờ), ghi bổ sung vào sổ lệnh khi đọc xong
  }
  // 📉 MỨC LỖ SÂU NHẤT / ĐỈNH LỜI của lệnh tay đã đóng (bps so với giá vào bình quân, trước phí; cùng nghĩa dx.pk / dx.mn của lệnh bot) – đọc nến GIÁ MARK của sàn
  //    (đúng loại giá kích hoạt cắt lỗ). Chỉ tính các PHÚT TRỌN VẸN nằm giữa lúc vào và lúc ra + chính giá đóng: phút vào lệnh và phút đóng lệnh bị bỏ vì nến của 2 phút đó
  //    lẫn giá TRƯỚC lúc vào / SAU lúc ra (soát 15/12: vào sau 1 cú vọt 40 giây → ghi oan −20%). Hệ quả: cú đi ngược trong chính phút vào lệnh không được tính –
  //    khớp với 🛡️ lưới an toàn (60 giây đầu chưa đặt cắt lỗ). Giữ ≤ 15 giờ → nến 1 phút; lâu hơn → nến lớn hơn cho đoạn giữa + nến 1 phút ở 2 đầu.
  //    Ghi vào lệnh → sổ lệnh → trang Kết quả, bảng "Nếu lệnh tay Short có cắt lỗ". Chạy TÁCH khỏi vòng quản lý lệnh (không chờ), tối đa 12 lệnh / 25 giây mỗi lượt, mới nhất trước.
  //    Chỉ đọc giá công khai, không đặt lệnh. Lỗi mạng → lượt sau đọc lại (không tính là "không có nến").
  mExcBg(H) { if (this.mxBusy) return; this.mxBusy = true; this.mExc(H).catch(() => {}).finally(() => { this.mxBusy = false; }); }
  async mExc(H) {
    const ms = (t) => Date.parse(t + "Z"), todo = Object.values(H.L).filter((h) => !h.dx && h.e > 0 && h.x > 0 && h.t1 && h.t2 && (h.dxN || 0) < 3).sort((a, b) => (a.t2 < b.t2 ? 1 : -1)).slice(0, 12); if (!todo.length) return;
    const T0 = Date.now(), m1 = 60e3;
    const kl = async (sym, iv, a, b) => { if (!(b >= a)) return []; const P = { symbol: sym, interval: iv, startTime: a, endTime: b, limit: 1000 };
      // sàn TRẢ LỜI là không có (mã lỗi của sàn / 400 / 404) → thử nến thường, rồi coi như không có nến; mất mạng, hết giờ, bị giới hạn tần suất → ném ra, lượt sau đọc lại
      const net = (e) => (e?.code == null ? !/^(400|404)\b/.test(String(e?.message || "")) : [-1003, -1008, -1015].includes(e.code));
      let K = await this.req("GET", "/fapi/v1/markPriceKlines", P, false).catch((e) => { if (net(e)) throw e; return null; });
      if (!Array.isArray(K) || !K.length) K = await this.req("GET", "/fapi/v1/klines", P, false).catch((e) => { if (net(e)) throw e; return []; });
      return Array.isArray(K) ? K : []; };
    let n = 0;
    for (const h of todo) {
      if (Date.now() - T0 > 25e3) break;
      try {
        const a = +String(h.id || "").split("|")[1] || ms(h.t1), b = Math.max(ms(h.t2), a), a1 = Math.ceil(a / m1) * m1, E = Math.floor(b / m1) * m1;      // phút trọn vẹn: mở trong [a1, E − 1 phút]
        const ex = Math.round(h.side * (h.x / h.e - 1) * 1e4); let K = [], iv = "x";
        if (E - m1 >= a1) {
          const span = E - a1; iv = "1m";
          if (span > 900 * m1) {
            const [w, v] = [[300e3, "5m"], [900e3, "15m"], [3600e3, "1h"]].find(([x]) => span / x <= 900) || [4 * 3600e3, "4h"], A1 = Math.ceil(a1 / w) * w, B1 = Math.floor(E / w) * w; iv = v;
            K = [...(await kl(h.sym, "1m", a1, Math.min(A1, E) - m1)), ...(await kl(h.sym, v, A1, B1 - w)), ...(await kl(h.sym, "1m", Math.max(B1, a1), E - m1))];
          } else K = await kl(h.sym, "1m", a1, E - m1);
          K = K.filter((k) => +k[0] >= a1 && +k[0] < E && +k[2] > 0 && +k[3] > 0);
          if (!K.length) { h.dxN = (h.dxN || 0) + 1; continue; }      // sàn không có nến cho đoạn này (mã đã gỡ…) → thử lại tối đa 3 lượt
        }
        const hi = K.length ? Math.max(...K.map((k) => +k[2])) : h.e, lo = K.length ? Math.min(...K.map((k) => +k[3])) : h.e;
        const pk = Math.round((h.side > 0 ? hi / h.e - 1 : 1 - lo / h.e) * 1e4), mn = Math.round((h.side > 0 ? lo / h.e - 1 : 1 - hi / h.e) * 1e4);
        h.dx = { pk: Math.max(0, pk, ex), mn: Math.min(0, mn, ex), iv }; n++;      // luôn gồm điểm vào (0) và điểm ra
        try { this.led({ ...h, k: coin(h.sym) + ":F", nl: 1 }); } catch (e2) { /* bỏ qua */ }      // sổ lệnh: dòng đã có thì chỉ bổ sung cột đỉnh / đáy (không ghi trùng)
      } catch (e) { break; }      // lỗi mạng → dừng lượt này, 5 phút sau đọc tiếp
    }
    if (n) this.save();
  }
  // 📋 CHÉP 1 lệnh sàn thử sang Binance (anh bấm trên trang): vào bằng lệnh thị trường, ký quỹ CÔ LẬP, đòn bẩy anh chọn; rồi đặt cắt lỗ / chốt lời trên sàn
  // và hẹn đóng đúng giờ của lệnh sàn thử (+ đóng ngay khi sàn thử đóng lệnh đó). Sau đó là 1 lệnh tay bình thường (thẻ ✋ trên trang).
  async mCopy(sym, sd, usd, lev, sl, tp, exp, pk, tag0 = "") {
    const tag = tag0 || `📋 Chép lệnh sàn thử ${coin(sym)} ${sd > 0 ? "Long" : "Short"}${pk ? ` (${this.pkName(pk)})` : ""}`;
    if (this.env() !== "live" && this.env() !== "demo") return;
    if (this.botSyms().has(sym)) { this.say(`${tag}: bot đang có lệnh trên mã này – không chép (Binance gộp chung vị thế)`, "no"); return; }
    const F = await this.filters(sym); if (!F) { this.say(`${tag}: mã không giao dịch futures được`, "no"); return; }
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    // đã có vị thế lệnh tay trên mã này: CÙNG chiều → vào thêm để bình quân giá (Binance gộp thành 1 vị thế, giá vào = giá bình quân);
    // NGƯỢC chiều ở chế độ 1 chiều → lệnh mới sẽ đóng bớt vị thế cũ chứ không mở lệnh mới → không chép
    const dual0 = await this.req("GET", "/fapi/v1/positionSide/dual").catch(() => ({})), hedge = !!dual0?.dualSidePosition;
    const P = (L || []).find((x) => x.symbol === sym && +x.positionAmt !== 0 && (!hedge || x.positionSide === (sd > 0 ? "LONG" : "SHORT")));
    if (P && !hedge && Math.sign(+P.positionAmt) !== sd) { this.say(`${tag}: anh đang có vị thế ${coin(sym)} NGƯỢC chiều (${P.positionAmt}) – lệnh mới sẽ đóng bớt vị thế đó chứ không mở lệnh mới, không chép`, "no"); return; }
    const avg = !!P, q0 = P ? Math.abs(+P.positionAmt) : 0, e0 = P ? +P.entryPrice : 0;
    const mk = +((L || []).find((x) => x.symbol === sym)?.markPrice) || this.mark(coin(sym) + ":F");
    if (!(mk > 0) || !(usd > 0)) { this.say(`${tag}: thiếu giá / số tiền`, "no"); return; }
    if (sl > 0 && (sd > 0 ? sl >= mk : sl <= mk)) { this.say(`${tag}: cắt lỗ ${sl} đã nằm sai phía giá hiện tại ${mk} – không chép`, "no"); return; }
    const q = fl(usd / mk, F.step); if (!(q >= F.minQ) || q * mk < F.minN) { this.say(`${tag}: ${minMsg(usd, q, mk, F, sym)}`, "no"); return; }
    if (avg) lev = +P.leverage || lev;      // bình quân: giữ kiểu ký quỹ & đòn bẩy của vị thế đang có (sàn không cho đổi kiểu ký quỹ khi đang có vị thế)
    else {
      await this.req("POST", "/fapi/v1/marginType", { symbol: sym, marginType: "ISOLATED" }).catch((e) => { if (e.code !== -4046) throw e; });
      await this.req("POST", "/fapi/v1/leverage", { symbol: sym, leverage: lev }); delete this.lev[sym];      // bot đặt lại đòn bẩy của nó khi cần
    }
    const p = { symbol: sym, side: sd > 0 ? "BUY" : "SELL", type: "MARKET", quantity: q.toFixed(F.sd), newOrderRespType: "RESULT" };
    if (hedge) p.positionSide = sd > 0 ? "LONG" : "SHORT";
    const o = await this.req("POST", "/fapi/v1/order", p), ap = fillPx(o, mk);
    if (avg) { const e1 = (q0 * e0 + q * ap) / (q0 + q); this.say(`${tag}: BÌNH QUÂN – vào thêm ${q.toFixed(F.sd)} @ ${ap} (${LTAG(this.env())}, ~${(q * ap).toFixed(2)} USDT) · vị thế ${+q0.toFixed(F.sd)} → ${+(q0 + q).toFixed(F.sd)}, giá vào ${+e0.toPrecision(6)} → ~${+e1.toPrecision(6)}`, "win"); }
    else this.say(`${tag}: đã vào ${q.toFixed(F.sd)} @ ${ap} (lệnh thị trường, ${LTAG(this.env())}, ký quỹ cô lập x${lev}, ~${(q * ap).toFixed(2)} USDT)`, "win");
    this.mAt = 0; await this.mSync(true);
    if (sl > 0) await this.mCond(sym, "sl", sl).catch((e) => this.err(`${tag}: đặt cắt lỗ`, e));
    if (tp > 0) await this.mCond(sym, "tp", tp).catch((e) => this.err(`${tag}: đặt chốt lời`, e));
    // hẹn đóng: vị thế đã có hẹn (từ lần chép trước / anh đặt) → giữ hẹn cũ cho cả vị thế, không đè
    if ((exp > Date.now() || pk) && !(avg && this.S.mlk?.[sym])) { this.mLink(sym, sd, exp, pk); this.save(); }
    else if (avg && this.S.mlk?.[sym]) this.say(`⏱ ${coin(sym)}: giữ hẹn đóng đang có cho cả vị thế sau khi bình quân`, "info");
    this.mAt = 0; await this.mSync(true);
  }
  async mClose(sym, frac = 1) {
    if (this.botSyms().has(sym)) { this.say(`✋ ${coin(sym)}: bot đang có lệnh trên mã này – vị thế gộp chung, đóng ở thẻ lệnh của bot`, "no"); return; }
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    const P = (L || []).find((x) => x.symbol === sym && +x.positionAmt !== 0), F = await this.filters(sym);
    if (!P || !F) { this.say(`✋ ${coin(sym)}: không còn vị thế để đóng`, "no"); this.mAt = 0; return; }
    const amt = +P.positionAmt, q0 = Math.abs(amt); let q = frac >= 0.999 ? q0 : fl(q0 * frac, F.step);
    if (q < F.minQ) q = q0;
    const p = { symbol: sym, side: amt > 0 ? "SELL" : "BUY", type: "MARKET", quantity: q.toFixed(F.sd), newOrderRespType: "RESULT" };
    if ((P.positionSide || "BOTH") !== "BOTH") p.positionSide = P.positionSide; else p.reduceOnly = "true";
    const o = await this.req("POST", "/fapi/v1/order", p), ax = +fillPx(o, +P.markPrice).toPrecision(8), pnl = (ax - +P.entryPrice) * (amt > 0 ? 1 : -1) * q;
    (this.S.mxWhy ||= {})[sym] = { why: this.mWhyNext || "MANUAL", at: Date.now() }; this.mWhyNext = null; this.mhAt = 0;
    // ước ngay lúc đóng = phần giá + funding đã nhận/trả (đóng hết) – chưa trừ phí; số chốt (đúng sổ Binance, gồm phí) báo thêm 1 dòng "🧾 Chốt sổ" khi sàn ghi sổ xong
    //   (trước chỉ ghi phần giá → "ước −0,05" trong khi sổ lệnh ghi +0,01 vì funding +0,06 – Jason 02/12)
    //   (06/12: trừ luôn phí mở – đọc từ sổ khớp – và phí đóng ước theo taker → số ước sát số chốt sổ, không còn "ước +0,0x" rồi chốt sổ lỗ)
    //   (06/12 b: đóng 1 phần → funding theo tỉ lệ; đóng HẾT sau khi đã chốt bớt trước đó → cộng phần đã chốt (sau phí mở + đóng của phần đó) vì "Chốt sổ" ghi cả lệnh)
    const MF0 = this.S.mof?.[this.env()]?.[sym], fd0 = Number.isFinite(MF0?.fund) ? MF0.fund * Math.min(1, q / q0) : 0, fd = fd0 || 0, ft = +this.cfg().fee_t || 0.05;
    const rpP = q >= q0 && MF0?.part?.n ? (+MF0.part.pnl || 0) - (MF0.oq > 0 && Number.isFinite(MF0.fin) ? MF0.fin * (+MF0.part.q || 0) / MF0.oq : 0) : 0;
    const fe = (MF0?.oq > 0 && Number.isFinite(MF0.fin) ? MF0.fin * q / MF0.oq : q * +P.entryPrice * ft / 100) + q * ax * ft / 100, est = pnl + fd - fe + rpP, sg = (v) => (v >= 0 ? "+" : "") + v.toFixed(2);
    this.say(`✋ Anh đóng ${q >= q0 ? "" : `${Math.round(q / q0 * 100)}% `}lệnh tay ${coin(sym)} ${amt > 0 ? "Long" : "Short"} ${q.toFixed(F.sd)} @ ${ax} · giá ${sg(pnl)}${fd ? ` · funding ${sg(fd)}` : ""} · phí ${sg(-fe)}${rpP ? ` · phần đã chốt trước ${sg(rpP)}` : ""} → ước ${rpP ? "cả lệnh " : ""}${sg(est)} USDT (số chốt đúng sổ Binance báo sau khi sàn ghi sổ)`, est >= 0 ? "win" : "loss");
    if (q >= q0) await this.mCancel(sym, () => true);      // đóng hết → huỷ cắt lỗ / chốt lời còn treo của mã này
    const mf = this.S.mof?.[this.env()]?.[sym]; if (mf) mf.chk = 0;      // đóng bớt → đọc lại phần đã chốt ngay lượt sau
    this.mAt = 0; await this.mSync(true);
  }
  async mCancel(sym, pick) {
    const O = await this.req("GET", "/fapi/v1/openOrders", { symbol: sym }).catch(() => []);
    const keep = new Set(Object.values(this.S.mo || {}).filter((m) => !m.done).map((m) => String(m.oid)));      // 📍 lệnh chờ VÀO lệnh (stop) không phải cắt lỗ / chốt lời → không huỷ nhầm
    for (const o of O || []) if (/STOP|TAKE_PROFIT/.test(o.type) && pick(o.type) && !keep.has(String(o.orderId))) await this.req("DELETE", "/fapi/v1/order", { symbol: sym, orderId: o.orderId }).catch(() => {});
    const A = await this.req("GET", "/fapi/v1/openAlgoOrders", { symbol: sym }).catch(() => []);
    for (const o of (Array.isArray(A) ? A : A?.orders || A?.rows || [])) if (o.symbol === sym && pick(o.orderType || o.type || "") && !keep.has(String(o.algoId))) await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: o.algoId }).catch(() => {});
  }
  // đặt / sửa (px > 0) hoặc huỷ (px = 0) cắt lỗ / chốt lời cho cả vị thế lệnh tay – lệnh điều kiện đóng toàn bộ vị thế, kích hoạt theo giá mark
  // ---------------------------------------------------------------- 📍 LỆNH CHỜ GIÁ (anh chuột phải / giữ lâu trên biểu đồ → "Long/Short khi giá về X")
  // Đặt sẵn trên Binance: giá ở phía CÓ LỢI (Long dưới giá hiện tại / Short trên giá) → LIMIT GTC, khớp đúng giá đó hoặc tốt hơn;
  // phía ngược lại (Long khi vượt lên / Short khi thủng xuống) → STOP_MARKET theo giá khớp gần nhất. Ký quỹ cô lập, đòn bẩy anh chọn.
  // Khớp → đặt cắt lỗ / chốt lời trên sàn cho CẢ vị thế (như lệnh tay) + hẹn đóng nếu có. Hết hiệu lực chưa khớp → huỷ. Bot không mở lệnh trên mã đang có lệnh chờ của anh.
  mPendSyms() { return new Set(Object.values(this.S.mo || {}).filter((m) => !m.done && m.env === this.env()).map((m) => m.sym)); }
  async mLimit(sym, sd, px, usd, lev, sl, tp, vd, eh, avg = false) {
    const env = this.env(), tag = `📍${avg ? " ➕ Bình quân" : ""} ${coin(sym)} ${sd > 0 ? "Long" : "Short"} khi giá về ${px}`;
    if (env !== "live" && env !== "demo") return;
    if (!this.enabled()) { this.say(`${tag}: tài khoản Binance của bot đang tắt${env === "live" ? " hoặc chưa gõ xác nhận tiền thật" : ""} – không đặt`, "no"); return; }
    if (this.botSyms().has(sym)) { this.say(`${tag}: bot đang có lệnh trên mã này – không đặt (Binance gộp chung vị thế)`, "no"); return; }
    const F = await this.filters(sym); if (!F) { this.say(`${tag}: mã không giao dịch futures được`, "no"); return; }
    if (!(px > 0) || !(usd > 0)) { this.say(`${tag}: thiếu giá / số tiền`, "no"); return; }
    if (sl > 0 && (sd > 0 ? sl >= px : sl <= px)) { this.say(`${tag}: cắt lỗ ${sl} nằm sai phía giá vào – không đặt`, "no"); return; }
    if (tp > 0 && (sd > 0 ? tp <= px : tp >= px)) { this.say(`${tag}: chốt lời ${tp} nằm sai phía giá vào – không đặt`, "no"); return; }
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    const dual0 = await this.req("GET", "/fapi/v1/positionSide/dual").catch(() => ({})), hedge = !!dual0?.dualSidePosition;
    const P = (L || []).find((x) => x.symbol === sym && +x.positionAmt !== 0 && (!hedge || x.positionSide === (sd > 0 ? "LONG" : "SHORT")));
    if (avg && !P) { this.say(`${tag}: lệnh tay ${coin(sym)} cần bình quân không còn mở – không đặt`, "no"); return; }
    if (P && !hedge && Math.sign(+P.positionAmt) !== sd) { this.say(`${tag}: anh đang có vị thế ${coin(sym)} NGƯỢC chiều (${P.positionAmt}) – lệnh này sẽ đóng bớt vị thế đó chứ không mở mới, không đặt`, "no"); return; }
    const mk = +((L || []).find((x) => x.symbol === sym)?.markPrice) || this.mark(coin(sym) + ":F");
    if (!(mk > 0)) { this.say(`${tag}: chưa có giá hiện tại`, "no"); return; }
    const lim = sd > 0 ? px <= mk * 1.0005 : px >= mk * 0.9995;
    const pxr = lim ? (sd > 0 ? fl(px, F.tick) : ce(px, F.tick)) : (sd > 0 ? ce(px, F.tick) : fl(px, F.tick)), pxs = pxr.toFixed(F.td);
    const q = fl(usd / pxr, F.step); if (!(q >= F.minQ) || q * pxr < F.minN) { this.say(`${tag}: ${minMsg(usd, q, pxr, F, sym)}`, "no"); return; }
    if (P) lev = +P.leverage || lev;
    else {
      await this.req("POST", "/fapi/v1/marginType", { symbol: sym, marginType: "ISOLATED" }).catch((e) => { if (e.code !== -4046) throw e; });
      await this.req("POST", "/fapi/v1/leverage", { symbol: sym, leverage: lev }); delete this.lev[sym];
    }
    const id = `mo${this.S.seq++}`, cid = `mp${id}${Date.now() % 1e5}`, side = sd > 0 ? "BUY" : "SELL";
    const base = { symbol: sym, side, quantity: q.toFixed(F.sd) }; if (hedge) base.positionSide = sd > 0 ? "LONG" : "SHORT";
    let oid = null, algo = 0;
    if (lim) { const o = await this.req("POST", "/fapi/v1/order", { ...base, type: "LIMIT", timeInForce: "GTC", price: pxs, newClientOrderId: cid }); oid = o.orderId; }
    else {
      try { const o = await this.req("POST", "/fapi/v1/order", { ...base, type: "STOP_MARKET", stopPrice: pxs, workingType: "CONTRACT_PRICE", newClientOrderId: cid }); oid = o.orderId; }
      catch (e) { const o = await this.req("POST", "/fapi/v1/algoOrder", { ...base, algoType: "CONDITIONAL", type: "STOP_MARKET", triggerPrice: pxs, workingType: "CONTRACT_PRICE" }); oid = o.algoId; algo = 1; }
    }
    const now = Date.now(), a0 = P ? +P.positionAmt : 0;
    (this.S.mo ||= {})[id] = { id, env, sym, sd, px: +pxs, q, usd, lev, sl, tp, kind: lim ? "lim" : "stop", oid, algo, hedge, a0, avg: !!avg, t0: now, vd: vd > now ? vd : now + 7 * 864e5, eh: eh > 0 ? eh : 0, done: false };
    this.save();
    const how = lim ? `lệnh giới hạn – khớp khi giá ${sd > 0 ? "xuống" : "lên"} tới ${pxs}` : `lệnh dừng – vào khi giá ${sd > 0 ? "vượt lên" : "thủng xuống"} ${pxs}`;
    this.say(`${tag}: đã đặt ${q.toFixed(F.sd)} ${coin(sym)} (~${(q * pxr).toFixed(2)} USDT, x${lev}, ${LTAG(env)}) · ${how}${avg ? ` · gộp vào vị thế ${a0} đang có, ${sl || tp ? "đặt lại" : "giữ"} cắt lỗ / chốt lời & hẹn đóng của lệnh cũ` : ""}${sl ? ` · cắt lỗ ${sl}` : ""}${tp ? ` · chốt ${tp}` : ""}`, "info");
    this.note(`mo:${id}`, 1, `${LTAG(env)} · 📍 Lệnh chờ ${coin(sym)} ${sd > 0 ? "Long" : "Short"}`, `${how} · ${q.toFixed(F.sd)} ${coin(sym)} ~${(q * pxr).toFixed(2)} USDT`, `mo:${id}`);
    this.mAt = 0; await this.mSync(true);
  }
  async mPendCancel(id, why) {
    const m = this.S.mo?.[id]; if (!m || m.done) return;
    if (m.algo) await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: m.oid }).catch(() => {});
    else await this.req("DELETE", "/fapi/v1/order", { symbol: m.sym, orderId: m.oid }).catch(() => {});
    await this.mPendCheck(m, true);      // lỡ khớp 1 phần trước khi huỷ → vẫn đặt cắt lỗ / chốt lời cho phần đã vào
    if (!m.done) { m.done = true; m.st = "cxl"; m.t2 = Date.now(); this.say(`📍 Huỷ lệnh chờ ${coin(m.sym)} ${m.sd > 0 ? "Long" : "Short"} @ ${m.px} – ${why}`, "info"); }
    this.save(); this.mAt = 0; await this.mSync(true);
  }
  // ⚡ VÀO NGAY thay vì chờ giá: huỷ lệnh chờ TRƯỚC (không khớp đôi) → phần đã lỡ khớp giữ nguyên (đặt cắt lỗ / chốt như cũ) → phần còn lại vào lệnh thị trường,
  //    cùng chiều, cùng đòn bẩy, cùng cắt lỗ / chốt lời / hẹn đóng đã chọn. Cắt lỗ đã nằm sai phía giá hiện tại → không vào (mCopy báo).
  async mPendNow(id) {
    const m = this.S.mo?.[id]; if (!m || m.done) return;
    const tag = `📍⚡ Vào ngay ${coin(m.sym)} ${m.sd > 0 ? "Long" : "Short"} (thay lệnh chờ @ ${m.px})`;
    if (m.env !== this.env()) { this.say(`${tag}: lệnh chờ thuộc tài khoản ${LTAG(m.env)}, bot đang ở ${LTAG(this.env())} – không vào`, "no"); return; }
    if (!this.enabled()) { this.say(`${tag}: tài khoản Binance của bot đang tắt – không vào`, "no"); return; }
    let fq = 0;
    if (m.algo) { const a = await this.req("GET", "/fapi/v1/algoOrder", { algoId: m.oid }).catch(() => null); fq = +a?.executedQty || 0; await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: m.oid }).catch(() => {}); }
    else { await this.req("DELETE", "/fapi/v1/order", { symbol: m.sym, orderId: m.oid }).catch(() => {}); const o = await this.req("GET", "/fapi/v1/order", { symbol: m.sym, orderId: m.oid }).catch(() => null); fq = +o?.executedQty || 0; }
    await this.mPendCheck(m, true);      // lỡ khớp 1 phần trước khi huỷ → phần đó thành lệnh tay, có cắt lỗ / chốt lời
    if (!m.done) { m.done = true; m.st = "now"; m.t2 = Date.now(); }
    this.save();
    const F = await this.filters(m.sym), mk = this.mark(coin(m.sym) + ":F") || m.px, rq = Math.max(0, m.q - fq), usd = (m.usd || m.q * m.px) * rq / m.q;      // giữ đúng số USDT anh định vào (phần chưa khớp)
    if (!F || !(rq * mk >= F.minN)) { this.say(`${tag}: lệnh chờ đã khớp ${fq ? "gần hết" : ""} – không còn phần nào để vào thêm`, "no"); this.mAt = 0; await this.mSync(true); return; }
    await this.mCopy(m.sym, m.sd, usd, m.lev || 1, m.sl || 0, m.tp || 0, m.eh > 0 ? Date.now() + m.eh * 3600e3 : 0, "", tag);
  }
  // kiểm tra 1 lệnh chờ: đã khớp (toàn bộ / 1 phần) → đặt cắt lỗ, chốt lời, hẹn đóng; sàn đã huỷ / hết hạn → bỏ
  async mPendCheck(m, cancelled) {
    let st = "", fq = 0;
    if (m.algo) { const a = await this.req("GET", "/fapi/v1/algoOrder", { algoId: m.oid }).catch(() => null); st = String(a?.algoStatus || a?.status || "").toUpperCase(); fq = +a?.executedQty || 0; }
    else { const o = await this.req("GET", "/fapi/v1/order", { symbol: m.sym, orderId: m.oid }).catch(() => null); st = String(o?.status || "").toUpperCase(); fq = +o?.executedQty || 0; }
    let filled = st === "FILLED" || (m.algo && /TRIGGER|FINISH/.test(st)) || fq > 0;
    if (filled || cancelled || /CANCEL|EXPIRE|REJECT/.test(st)) {      // xác nhận bằng vị thế thật (lệnh dừng kích hoạt nhưng chưa khớp, hay khớp 1 phần)
      const pr = await this.pos(m.sym); const d = m.sd * ((+pr?.amt || 0) - (m.a0 || 0)); if (d > 0) filled = true; else if (!(fq > 0)) filled = false;
    }
    if (filled) {
      if (!cancelled && st && st !== "FILLED" && !/TRIGGER|FINISH/.test(st)) return;      // khớp 1 phần, lệnh còn chờ → đợi khớp hết
      m.done = true; m.st = "fill"; m.t2 = Date.now(); this.save();
      this.say(`📍 ✅ Lệnh chờ ${coin(m.sym)} ${m.sd > 0 ? "Long" : "Short"} @ ${m.px} đã KHỚP${fq ? ` ${fq}` : ""} (${LTAG(m.env)}) – giờ là ✋ lệnh tay`, "win");
      this.note(`mof:${m.id}`, 2, `${LTAG(m.env)} · 📍 Đã khớp ${coin(m.sym)} ${m.sd > 0 ? "Long" : "Short"}`, `giá ${m.px}${m.sl ? ` · cắt lỗ ${m.sl}` : ""}${m.tp ? ` · chốt ${m.tp}` : ""}`, `mo:${m.id}`);
      this.mAt = 0; await this.mSync(true); this.onCmd?.();
      if (m.sl > 0) await this.mCond(m.sym, "sl", m.sl).catch((e) => this.err(`📍 ${m.sym}: đặt cắt lỗ`, e));
      if (m.tp > 0) await this.mCond(m.sym, "tp", m.tp).catch((e) => this.err(`📍 ${m.sym}: đặt chốt lời`, e));
      if (m.eh > 0 && !this.S.mlk?.[m.sym]) { this.mLink(m.sym, m.sd, Date.now() + m.eh * 3600e3, ""); this.save(); }
      return;
    }
    if (!cancelled && /CANCEL|EXPIRE|REJECT/.test(st)) { m.done = true; m.st = "cxl"; m.t2 = Date.now(); this.save(); this.say(`📍 Lệnh chờ ${coin(m.sym)} @ ${m.px} không còn trên sàn (${st.toLowerCase()})`, "info"); }
  }
  async mPend() {
    const O = Object.values(this.S.mo || {}).filter((m) => !m.done && m.env === this.env()); if (!O.length) return;
    if (Date.now() - (this.mpAt || 0) < 8e3) return; this.mpAt = Date.now();
    for (const m of O) {
      if (Date.now() > m.vd) { await this.mPendCancel(m.id, "hết hiệu lực"); continue; }
      if (m.avg) { const pr = await this.pos(m.sym); if (!(m.sd * (+pr?.amt || 0) > 0)) { await this.mPendCancel(m.id, "lệnh gốc cần bình quân đã đóng trước khi khớp – không mở lệnh lẻ"); continue; } }
      await this.mPendCheck(m, false);
    }
    for (const [k, m] of Object.entries(this.S.mo || {})) if (m.done && Date.now() - (m.t2 || 0) > 3 * 864e5) delete this.S.mo[k];      // dọn lệnh chờ cũ
  }
  async mCond(sym, kind, px) {
    if (this.botSyms().has(sym)) { this.say(`✋ ${coin(sym)}: bot đang có lệnh trên mã này – không đặt ${kind === "sl" ? "cắt lỗ" : "chốt lời"} riêng`, "no"); return; }
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    const P = (L || []).find((x) => x.symbol === sym && +x.positionAmt !== 0), F = await this.filters(sym);
    if (!P || !F) { this.say(`✋ ${coin(sym)}: không còn vị thế`, "no"); return; }
    const sd = +P.positionAmt > 0 ? 1 : -1, mk = +P.markPrice, T = kind === "sl" ? "STOP_MARKET" : "TAKE_PROFIT_MARKET", nm = kind === "sl" ? "cắt lỗ" : "chốt lời";
    const re = kind === "sl" ? /^STOP/ : /^TAKE_PROFIT/;
    if (px > 0) {
      const bad = kind === "sl" ? (sd > 0 ? px >= mk : px <= mk) : (sd > 0 ? px <= mk : px >= mk);
      if (bad) { this.say(`✋ ${coin(sym)}: giá ${nm} ${px} nằm sai phía giá hiện tại ${mk} – không đặt`, "no"); return; }
    }
    await this.mCancel(sym, (t) => re.test(t));
    if (px > 0) {
      const pxs = (sd > 0 ? (kind === "sl" ? ce(px, F.tick) : fl(px, F.tick)) : (kind === "sl" ? fl(px, F.tick) : ce(px, F.tick))).toFixed(F.td);
      const p = { symbol: sym, side: sd > 0 ? "SELL" : "BUY", type: T, stopPrice: pxs, closePosition: "true", workingType: "MARK_PRICE" };
      if ((P.positionSide || "BOTH") !== "BOTH") p.positionSide = P.positionSide;
      try { await this.req("POST", "/fapi/v1/order", p); }
      catch (e) { const a = { algoType: "CONDITIONAL", symbol: sym, side: p.side, type: T, triggerPrice: pxs, closePosition: "true", workingType: "MARK_PRICE" }; if (p.positionSide) a.positionSide = p.positionSide; await this.req("POST", "/fapi/v1/algoOrder", a); }
      this.say(`✋ ${nm[0].toUpperCase() + nm.slice(1)} lệnh tay ${coin(sym)} ${sd > 0 ? "Long" : "Short"} tại ${pxs} (đặt trên sàn, đóng cả vị thế)`, "info");
    } else this.say(`✋ Huỷ ${nm} lệnh tay ${coin(sym)}`, "info");
    this.mAt = 0; await this.mSync(true);
  }
  // 🎯 CHỐT MỘT PHẦN (Jason 01/12/2026: chuột phải trên biểu đồ → chốt 1/3, 1/2, 2/3 ở giá này, phần còn lại giữ luật cũ):
  //    lệnh TAKE_PROFIT_MARKET reduceOnly với khối lượng = phần × vị thế hiện tại (làm tròn xuống theo bước), kích hoạt theo giá mark.
  //    KHÔNG huỷ cắt lỗ / chốt lời đang có – nhiều mức chốt một phần chồng được; chốt cả vị thế (mtp) vẫn đóng phần còn lại.
  async mPart(sym, px, fr) {
    if (this.botSyms().has(sym)) { this.say(`✋ ${coin(sym)}: bot đang có lệnh trên mã này – không đặt chốt một phần riêng`, "no"); return; }
    const L = await this.req("GET", "/fapi/v2/positionRisk", { symbol: sym }).catch(() => this.req("GET", "/fapi/v3/positionRisk", { symbol: sym }));
    const P = (L || []).find((x) => x.symbol === sym && +x.positionAmt !== 0), F = await this.filters(sym);
    if (!P || !F || !(px > 0)) { this.say(`✋ ${coin(sym)}: không còn vị thế`, "no"); return; }
    const amt = +P.positionAmt, sd = amt > 0 ? 1 : -1, mk = +P.markPrice, q0 = Math.abs(amt);
    if (sd > 0 ? px <= mk : px >= mk) { this.say(`✋ ${coin(sym)}: giá chốt ${px} nằm sai phía giá hiện tại ${mk} – không đặt`, "no"); return; }
    const q = fl(q0 * fr, F.step), pxs = (sd > 0 ? fl(px, F.tick) : ce(px, F.tick)).toFixed(F.td);
    if (!(q >= F.minQ) || q >= q0) { this.say(`✋ ${coin(sym)}: ${Math.round(fr * 100)}% vị thế (${q.toFixed(F.sd)} coin) ${q >= q0 ? "làm tròn ra bằng cả vị thế – dùng Chốt lời cả lệnh" : `nhỏ hơn khối lượng nhỏ nhất của sàn (${F.minQ})`} – không đặt`, "no"); return; }      // lệnh reduceOnly không bị giới hạn giá trị tối thiểu (5 USDT) – chỉ cần ≥ khối lượng nhỏ nhất
    const p = { symbol: sym, side: sd > 0 ? "SELL" : "BUY", type: "TAKE_PROFIT_MARKET", stopPrice: pxs, quantity: q.toFixed(F.sd), workingType: "MARK_PRICE" };
    if ((P.positionSide || "BOTH") !== "BOTH") p.positionSide = P.positionSide; else p.reduceOnly = "true";
    try { await this.req("POST", "/fapi/v1/order", p); }
    catch (e) { const a = { algoType: "CONDITIONAL", symbol: sym, side: p.side, type: p.type, triggerPrice: pxs, quantity: p.quantity, workingType: "MARK_PRICE" }; if (p.positionSide) a.positionSide = p.positionSide; else a.reduceOnly = "true"; await this.req("POST", "/fapi/v1/algoOrder", a); }
    this.say(`✋ Chốt ${Math.round(fr * 100)}% lệnh tay ${coin(sym)} ${sd > 0 ? "Long" : "Short"} tại ${pxs} (${q.toFixed(F.sd)}/${q0} coin, đặt trên sàn) – phần còn lại giữ nguyên`, "info");
    this.mAt = 0; await this.mSync(true);
  }
  // huỷ ĐÚNG 1 lệnh điều kiện (cắt lỗ / chốt một phần) – chuột phải vào đường lệnh trên biểu đồ → "Bỏ …"
  async mCancelOne(sym, id, algo) {
    try { if (algo) await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: id }); else await this.req("DELETE", "/fapi/v1/order", { symbol: sym, orderId: id }); this.say(`✋ Đã huỷ 1 lệnh điều kiện của ${coin(sym)}`, "info"); }
    catch (e) { this.err(`✋ huỷ lệnh ${coin(sym)}`, e); }
    this.mAt = 0; await this.mSync(true);
  }
  // rủi ro đang mở của tài khoản đang dùng: giá trị lệnh, ký quỹ, mức mất tối đa (cắt lỗ đặt trên sàn / thanh lý ký quỹ cô lập)
  riskNow() {
    const c = this.cfg(), lev = Math.max(1, +c.lv_lev || 1), env = this.env(); let N = 0, M = 0, W = 0;
    for (const e of this.active()) {
      if ((e.env || env) !== env) continue;
      const n = e.lv.reduce((a, l) => a + (l.st === "cxl" ? 0 : l.px * l.q), 0); N += n; M += n / lev;
      W += Math.min(n / lev, n * (+e.stopPct > 0 ? (+e.stopPct + 0.5) / 100 : 1));      // +0,5% trượt giá khi chạm cắt lỗ
    }
    for (const p of this.swOpen()) { N += p.N; M += p.N; W += p.N; }      // x1 không cắt lỗ: mất tối đa = cả phần lệnh
    for (const p of this.qOpen()) { N += p.N; M += p.N / p.lev; W += Math.min(p.N / p.lev, p.N * p.worst); }
    return { B: this.st.bal > 0 ? this.st.bal : this.base(), N, M, W };
  }
  riskOk(n, lev, worstPct) {
    const r = this.riskNow(), m = n / Math.max(1, lev), w = Math.min(m, n * worstPct), f = (x) => x.toFixed(2);
    if (!(r.B > 0)) return "chưa biết số dư tài khoản";
    if (r.M + m > r.B * RISK.margin) return `ký quỹ ${f(r.M)} + ${f(m)} USDT sẽ vượt ${RISK.margin * 100}% số dư ${f(r.B)} USDT`;
    if (r.N + n > r.B * RISK.notional) return `tổng giá trị lệnh ${f(r.N)} + ${f(n)} USDT sẽ vượt ${RISK.notional}× số dư`;
    if (r.W + w > r.B * RISK.worst) return `nếu mọi lệnh cùng chạm cắt lỗ / bị thanh lý sẽ mất ${f(r.W + w)} USDT – quá ${RISK.worst * 100}% số dư ${f(r.B)} USDT`;
    return null;
  }
  swOpen() { return Object.values(this.S.swp || {}).filter((p) => !p.done && p.env === this.env()); }
  async swPlace(s) {
    // 11/2026 (Jason): 🆕 Short coin MỚI NIÊM YẾT cũng đánh được bằng tiền thật (công tắc riêng sw_lv_list) – cùng luật an toàn, cùng cỡ & số lệnh tối đa với Short bơm
    const LST = s.k === "list", NM = LST ? "Short niêm yết" : "Short bơm", HOLD = s.hold || (LST ? 336 : 168);
    const c = this.cfg(), env = this.env(), base = coin(s.sym), skip = (w) => { this.say(`🚀 ${NM} ${base} (${s.why}): bỏ qua – ${w}`, "skip"); };
    if (!(LST ? c.sw_lv_list : c.sw_lv_pump)) return;
    if (!this.enabled()) return skip("tài khoản Binance của bot đang tắt");
    // 📏 / 🔥 tuỳ chọn theo biến động (worker/swing.js SWVOL) – dùng chung công tắc với sàn thử, MẶC ĐỊNH TẮT
    const XO = c.swx?.[LST ? "list" : "pump"] || {}, vm = XO.vs === true && s.vm > 0 && s.vm < 1 ? +s.vm : 1;
    if (!LST && XO.hot === true && s.hot) return skip(`🔥 coin đã nóng sẵn 14 ngày trước khi bơm (biến động ${s.pre}) – tuỳ chọn đang bật`);
    if (!this.st.ok) return skip(`tài khoản chưa sẵn sàng – ${this.st.why}`);
    if (this.S.halt) return skip(`đang ngừng mở mới – ${this.S.halt}`);
    const O = this.swOpen(), max = Math.max(1, Math.min(5, +c.sw_lv_max || 2));
    if (O.length >= max) return skip(`đã có ${O.length}/${max} lệnh Short nhiều ngày đang mở`);
    if (O.some((p) => p.sym === s.sym) || this.active().some((e) => e.sym === s.sym)) return skip("đang có lệnh của bot trên coin này");
    { const nb = this.symNo(s.sym); if (nb) return skip(nb); }
    const F = await this.filters(s.sym); if (!F) return skip(`${s.sym} không giao dịch được trên ${env === "live" ? "Binance" : "Binance Demo"}`);
    const pr = await this.pos(s.sym); if (Math.abs(pr.amt) > 0) return skip(`anh đang có vị thế ${s.sym} – bot không đụng vào`);
    if (this.mPendSyms().has(s.sym)) return skip(`anh đang có 📍 lệnh chờ giá ${s.sym} – bot không đụng vào`);
    const B = this.base(), minN = F.minN * 1.1; let N = Math.max(B * Math.max(1, Math.min(25, +c.sw_lv_sz || 5)) / 100 * vm, minN);
    if (N > B * 0.25) return skip(`lệnh nhỏ nhất của sàn ${minN.toFixed(2)} USDT lớn hơn 25% vốn ${B.toFixed(2)} USDT`);
    const usedSw = O.reduce((a, p) => a + p.N, 0); if (usedSw + N > B * 0.6) return skip(`tổng Short nhiều ngày đang mở ${usedSw.toFixed(2)} USDT – thêm lệnh này vượt 60% vốn`);
    if (this.st.avail != null && N > this.st.avail * 0.9) return skip(`số dư khả dụng ${this.st.avail} USDT không đủ cho ${N.toFixed(2)} USDT ký quỹ x1`);
    { const why = this.riskOk(N, 1, 1); if (why) return skip(`🛡️ giới hạn an toàn chung: ${why}`); }
    await this.req("POST", "/fapi/v1/marginType", { symbol: s.sym, marginType: "ISOLATED" }).catch((e) => { if (e.code !== -4046) throw e; });
    await this.req("POST", "/fapi/v1/leverage", { symbol: s.sym, leverage: 1 }); delete this.lev[s.sym];      // Bắt râu sập sau này trên coin này tự đặt lại đòn bẩy của nó
    const px0 = s.px > 0 ? s.px : (await this.req("GET", "/fapi/v1/premiumIndex", { symbol: s.sym }, false)).markPrice;
    const q = Math.max(fl(N / px0, F.step), ce(F.minN * 1.02 / px0, F.step));
    const o = await this.req("POST", "/fapi/v1/order", { symbol: s.sym, side: "SELL", type: "MARKET", quantity: q.toFixed(F.sd), newOrderRespType: "RESULT" });
    const FO = await this.fillOf(s.sym, o, +px0), ap = FO.px, fq = FO.q > 0 ? FO.q : q, now = Date.now(), id = `sw${this.S.seq++}`;
    (this.S.swp ||= {})[id] = { id, k: LST ? "list" : "pump", sym: s.sym, env, side: -1, q: fq, ap, N: +(fq * ap).toFixed(4), t0: now, exp: now + HOLD * 3600e3, why: s.why + (vm < 1 ? ` · 📏 cỡ ×${vm} (biến động 24 giờ ${s.rng})` : ""), chg: s.chg, vm, done: false, fees: fq * ap * c.fee_t / 100, chk: 0 };
    this.S.errs = 0; this.save();
    const SL = XO.sl === true; if (SL) await this.swStop(this.S.swp[id]);
    this.say(`🚀 ${NM} ${base} (${s.why}) → BÁN ${fq} @ ${+ap.toPrecision(8)} (${(fq * ap).toFixed(2)} USDT, ký quỹ cô lập x1, ${SL ? `🛡️ cắt lỗ bảo vệ ${SWSL}× = ${this.S.swp[id].sl?.px}` : "không cắt lỗ"}) – tự đóng ${iso(now + HOLD * 3600e3).replace("T", " ")} UTC`, "win");
    this.note(`swo:${id}`, 2, `${LTAG(env)} · 🚀 Short ${base} (${LST ? "coin mới niêm yết" : "coin vừa bơm"})`, `${s.why} · bán ${fq} @ ${+ap.toPrecision(8)} = ${(fq * ap).toFixed(2)} USDT, x1 cô lập, giữ ${Math.round(HOLD / 24)} ngày, ${SL ? `🛡️ cắt lỗ bảo vệ khi giá lên ${SWSL}× (mất tối đa ~${((SWSL - 1) * 100).toFixed(0)}% lệnh = ${(fq * ap * (SWSL - 1)).toFixed(2)} USDT)` : `không cắt lỗ (giá ×2 sàn thanh lý – mất tối đa ${(fq * ap).toFixed(2)} USDT)`}.`, `lv:${id}`);
  }
  // 🛡️ cắt lỗ bảo vệ Short bơm (vòng 40): lệnh dừng mua lại đóng cả vị thế khi giá đánh dấu lên SWSL × giá vào – trước mức sàn thanh lý; sàn không nhận → máy chủ tự canh
  async swStop(p) {
    try {
      const F = await this.filters(p.sym), pxs = fl(p.ap * SWSL, F.tick).toFixed(F.td), px = +pxs, a = { symbol: p.sym, side: "BUY", type: "STOP_MARKET", closePosition: "true", workingType: "MARK_PRICE" };
      try { const o = await this.req("POST", "/fapi/v1/order", { ...a, stopPrice: pxs, newClientOrderId: `mb${p.id}p${Date.now() % 1e6}` }); p.sl = { id: o.orderId, px, kind: "order" }; }
      catch (e) { try { const o = await this.req("POST", "/fapi/v1/algoOrder", { ...a, algoType: "CONDITIONAL", triggerPrice: pxs }); p.sl = { id: o.algoId, px, kind: "algo" }; }
        catch (e2) { p.sl = { id: null, px, kind: "soft" }; this.err(`đặt cắt lỗ bảo vệ ${p.sym} (máy chủ tự canh)`, e2); } }
      this.save();
    } catch (e) { this.err(`cắt lỗ bảo vệ ${p.sym}`, e); }
  }
  async swStopCancel(p) {
    const s = p.sl; if (!s?.id) return;
    if (s.kind === "algo") await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: s.id }).catch(() => {});
    else await this.req("DELETE", "/fapi/v1/order", { symbol: p.sym, orderId: s.id }).catch(() => {});
    p.sl = { ...s, id: null };
  }
  async swManage() {
    const now = Date.now();
    for (const p of this.swOpen()) {
      try {
        if (!p.keep && now >= p.exp) { await this.swClose(p, "TIME"); continue; }
        { const m = this.core.sw?.px?.[p.sym]?.m, xw = p.xm && m > 0 && p.ap > 0 ? extExit(p, -(m / p.ap - 1) * 1e4, now) : null; if (xw) { await this.swClose(p, xw); continue; } }      // ⏱ gia hạn kiểu chờ hoà vốn / đỉnh nhịp nảy (trước: Short bơm chọn "hoà vốn" thì không bao giờ tự đóng)
        { const m = this.core.sw?.px?.[p.sym]?.m; if (p.sl?.kind === "soft" && m >= p.sl.px) { await this.swClose(p, "SL"); continue; } }      // 🛡️ sàn không nhận lệnh dừng → máy chủ tự đóng
        { const m = this.core.sw?.px?.[p.sym]?.m; if (m > 0 && p.ap > 0) { const u = this.netU(p, -p.q * (m - p.ap), p.q * m); this.askNear(p, "swp", p.id, p.sym, p.exp, p.exp - p.t0, u, u / (p.q * p.ap) * 100); } }
        if (now - (p.chk || 0) < 5 * 60e3) continue;
        p.chk = now; const pr = await this.pos(p.sym);
        if (!pr.amt) await this.swClose(p, "GONE");      // sàn đã thanh lý (giá ×2) hoặc anh tự đóng trên Binance
      } catch (e) { this.err(`Short bơm ${p.sym}`, e); }
    }
  }
  // ---------------------------------------------------------------- 📐 6 PHƯƠNG PHÁP ĐỊNH LƯỢNG bằng tiền thật / Demo (công tắc riêng: lq_<k>)
  // Đi theo đúng lệnh SÀN THỬ của worker/quant.js: sàn thử mở → mở lệnh thị trường ở đây (nếu phương pháp đó đang bật), sàn thử đóng → đóng ở đây.
  // Ký quỹ CÔ LẬP x lv_lev. Cắt lỗ trên sàn (STOP_MARKET đóng toàn bộ): lệnh có cắt lỗ → đặt xa hơn mức của phương pháp 0,3% (bot đóng trước, sàn là dự phòng);
  // lệnh không cắt lỗ (cặp coin, RSI2, funding) → cắt lỗ thảm hoạ −20% phòng máy chủ mất kết nối. Cỡ: lq_sz % vốn (mỗi chân ≥ lệnh nhỏ nhất của sàn), ≤ 25% vốn/lệnh,
  // tối đa lq_max lệnh mỗi phương pháp, và luôn trong 🛡️ giới hạn an toàn chung.
  qmid(sym) { return this.core.q?.mid?.(sym) || this.core.sw?.px?.[sym]?.m || 0; }      // giá giữa: sổ lệnh của 📐 định lượng, không có thì giá đánh dấu (🔬 phòng thử nghiệm giữ mã ngoài danh sách quét)
  onQuant(x) { (this.qq ||= []).push(x); }
  // ---------------------------------------------------------------- 🔬 PHƯƠNG PHÁP PHÒNG THỬ NGHIỆM bằng tiền thật / Demo (công tắc riêng: cfg.lx[<id>].live)
  // Mỗi ngày phòng thử nghiệm công bố tỉ trọng mục tiêu (lab_targets.json → worker/labx.js → onLab). Ở đây giữ danh mục đó trên Binance bằng CÙNG máy của 📐 định lượng
  // (qPlace / qClose: lệnh thị trường, ký quỹ CÔ LẬP x lv_lev, cắt lỗ thảm hoạ −20% đặt sẵn trên sàn, trong 🛡️ giới hạn an toàn chung):
  //   · chỉ vào mã có |tỉ trọng| ≥ 3% · cỡ = tỉ trọng × (lsz % số dư), nhỏ hơn lệnh nhỏ nhất của sàn thì dùng mức nhỏ nhất · tối đa 40 vị thế / phương pháp
  //   · có mục tiêu của ngày mới: đóng mã rời danh mục / đổi chiều, mở mã mới (mã đang giữ đúng chiều thì để nguyên – không chỉnh cỡ, đỡ phí)
  //   · tắt công tắc → đóng hết vị thế của phương pháp đó · anh tạm dừng bot / tài khoản đang ngừng → không mở mới, chờ
  onLab(T) { this.lxT = T; this.lxAt = 0; }
  async lxSync() {
    const now = Date.now(); if (now - (this.lxAt || 0) < 30e3) return; this.lxAt = now;
    const c = this.cfg(), T = this.lxT, env = this.env(), open = this.qOpen().filter((p) => p.lab);
    for (const k of new Set([...open.map((p) => p.lab), ...Object.keys(c.lx || {}).filter((id) => c.lx[id]?.live)])) {
      const on = !!c.lx?.[k]?.live, mine = open.filter((p) => p.lab === k), tg = T?.m?.[k];
      if (!on) { for (const p of mine) { try { await this.qClose(p, "OFF"); } catch (e) { this.err(`🔬 đóng ${p.legs[0]?.sym}`, e); } } if (this.S.lxA?.[k]) { delete this.S.lxA[k]; this.save(); } continue; }
      const A = (this.S.lxA ||= {}), key = `${T?.day}|${env}`;
      // 🛑 danh mục quá 4 ngày tuổi (phòng thử nghiệm đang hỏng) hoặc phương pháp không còn lời trong kiểm chứng → KHÔNG giữ tiền thật theo số liệu cũ: đóng hết, công tắc vẫn bật, có danh mục tốt lại thì vào lại
      const bad = T && (lxStale(T, now) ? "phòng thử nghiệm chưa công bố danh mục mới quá 4 ngày" : tg && tg.ok === false && !c.lx?.[k]?.any ? "kiểm chứng từ 2023 không còn lời" : "");      // any: Jason đã xác nhận chạy dù kiểm chứng lỗ (01/12/2026)
      if (bad) { if (mine.length) { for (const p of mine) { try { await this.qClose(p, "X"); } catch (e) { this.err(`🔬 đóng ${p.legs[0]?.sym}`, e); } } this.say(`🔬 ${tg?.name || k}: ${bad} – đã đóng ${mine.length} vị thế thật, chờ danh mục mới`, "warn"); } if (A[k]) { delete A[k]; this.save(); } continue; }
      if (!tg?.w || !T.day || A[k] === key) continue;
      if (!lxArmed(c, k) && !mine.length) {      // 🔐 công tắc bật từ trước 15/12 (lúc máy chủ chưa đọc được danh mục → chưa từng vào lệnh): chờ anh bật lại để xác nhận, nhắc 1 lần/ngày
        const Wn = (this.S.lxW ||= {}), dn = vnDay(now); if (Wn[k] !== dn) { Wn[k] = dn; this.save(); this.say(`🔬 ${tg.name || k}: công tắc 💰 bật từ trước 15/12 – khi đó máy chủ chưa đọc được danh mục nên chưa từng vào lệnh. Gạt lại công tắc trên trang để xác nhận thì bot mới vào lệnh thật`, "warn"); }
        continue;
      }
      if (c.pz_on || this.S.halt || !this.enabled() || !this.st.ok) continue;      // chưa sẵn sàng → lượt sau thử lại
      const B = this.base(), cap = B * Math.max(10, Math.min(300, +c.lx[k].lsz || 100)) / 100, want = new Map(Object.entries(tg.w).filter(([, w]) => Math.abs(w) >= LXW));
      // 🏅 CHỈ VÀO K COIN MẠNH NHẤT mỗi phương pháp (Jason 19/12/2026 "tìm phương án ranking, vào vài lệnh thôi" – vòng 58/58b): xếp theo |tỉ trọng|, giữ nguyên cỡ lệnh từng coin
      //    K = 2: Sharpe 1,62 (mọi coin 1,69) · sụt 15,8% (30,7%) · 7,5 vị thế (35) · 2,3 lệnh mới/ngày (5,0). Vùng đệm "giữ nếu còn top 2K" làm KÉM hơn (1,43) → không dùng · lx_topk = 0 → như cũ
      { const K = Math.max(0, Math.min(10, Math.round(+c.lx_topk || 0)));
        if (K > 0 && want.size > K) { const pick = [...want].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, K); want.clear(); for (const [sym, w] of pick) want.set(sym, w); } }
      for (const p of mine) { const L = p.legs[0], w = want.get(L.sym); if (!w || Math.sign(w) !== L.side) { try { await this.qClose(p, "X"); } catch (e) { this.err(`🔬 đóng ${L.sym}`, e); } } }
      // 🕙 danh mục tới trễ (sau 10:00 VN) mà phương pháp giữ ~1 ngày → đã đóng lệnh hết tín hiệu ở trên, KHÔNG mở lệnh mới hôm nay (vào lệch giờ kiểm chứng – vòng 48)
      if (lxLate(T, now) && !lxLateOk(tg, k)) { A[k] = key; this.save(); const n1 = this.qOpen().filter((p) => p.lab === k).length;
        this.say(`🔬 ${tg.name || k}: danh mục ngày ${T.day} tới trễ (sau 10:00) – chỉ đóng lệnh hết tín hiệu, KHÔNG mở lệnh mới hôm nay (phương pháp giữ 1 ngày: vào trễ lệch giờ đã kiểm chứng) · đang giữ ${n1}`, "info"); continue; }
      const held = new Set(this.qOpen().filter((p) => p.lab === k).map((p) => p.legs[0].sym)); let n0 = held.size;
      for (const [sym, w] of [...want].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))) {
        if (held.has(sym)) continue; const px = this.core.sw?.px?.[sym]?.m; if (!(px > 0)) continue;
        try { await this.qPlace({ act: "open", k: "lab", lab: k, name: tg.name || k, id: `lab:${k}:${sym}`, legs: [{ sym, side: Math.sign(w), w: 1, px }], N: Math.abs(w) * cap, exp: now + 400 * 864e5, why: `tỉ trọng mục tiêu ${(w * 100).toFixed(1)}% · danh mục ngày ${T.day}` }); }
        catch (e) { this.err(`🔬 ${tg.name || k} mở ${sym}`, e); }
      }
      A[k] = key; this.save();
      const n1 = this.qOpen().filter((p) => p.lab === k).length;
      this.say(`🔬 ${tg.name || k}: đã theo danh mục ngày ${T.day} – đang giữ ${n1}/${want.size} vị thế (mới mở ${Math.max(0, n1 - n0)})`, "info");
    }
  }
  qOpen() { return Object.values(this.S.qp || {}).filter((p) => !p.done && p.env === this.env()); }
  async qPlace(x) {
    const c = this.cfg(), env = this.env(), nm = `${x.k === "sec" ? "⚡" : "📐"} ${x.name || x.k}`, base = x.legs.map((L) => coin(L.sym)).join("/"), skip = (w) => this.say(`${nm} ${base}: bỏ qua lệnh thật – ${w}`, "skip");
    if (x.lab ? !c.lx?.[x.lab]?.live : !c["lq_" + x.k]) return;      // 🔬 phòng thử nghiệm: công tắc riêng từng phương pháp (cfg.lx[id].live)
    if (!this.enabled()) return skip("tài khoản Binance của bot đang tắt");
    if (!this.st.ok) return skip(`tài khoản chưa sẵn sàng – ${this.st.why}`);
    if (this.S.halt) return skip(`đang ngừng mở mới – ${this.S.halt}`);
    const O = this.qOpen(), max = x.lab ? 40 : Math.max(1, Math.min(5, +c.lq_max || 2));
    if (O.filter((p) => (x.lab ? p.lab === x.lab : p.k === x.k && !p.lab)).length >= max) return skip(`đã có ${max} lệnh thật của phương pháp này`);
    const busy = new Set([...this.active().map((e) => e.sym), ...this.swOpen().map((p) => p.sym), ...O.flatMap((p) => p.legs.map((L) => L.sym))]);
    if (x.legs.some((L) => busy.has(L.sym))) return skip("đang có lệnh khác của bot trên coin này");
    for (const L of x.legs) { const nb = this.symNo(L.sym); if (nb) return skip(nb); }
    const FS = []; for (const L of x.legs) { const F = await this.filters(L.sym); if (!F) return skip(`${L.sym} không giao dịch được trên ${env === "live" ? "Binance" : "Binance Demo"}`); FS.push(F); }
    for (const L of x.legs) { const pr = await this.pos(L.sym); if (Math.abs(pr.amt) > 0) return skip(`anh đang có vị thế ${L.sym} – bot không đụng vào`); if (this.mPendSyms().has(L.sym)) return skip(`anh đang có 📍 lệnh chờ giá ${L.sym} – bot không đụng vào`); }
    const B = this.base(), lev = Math.max(1, Math.min(5, +c.lv_lev || 2));
    let N = x.lab ? Math.max(0, +x.N || 0) : B * Math.max(1, Math.min(25, +c.lq_sz || 5)) / 100;      // 🔬: cỡ = tỉ trọng mục tiêu × vốn (nhỏ hơn lệnh nhỏ nhất của sàn → nâng lên mức nhỏ nhất)
    x.legs.forEach((L, i) => { N = Math.max(N, FS[i].minN * 1.1 / L.w); });      // mỗi chân ≥ lệnh nhỏ nhất của sàn
    if (N > B * 0.25) return skip(`lệnh nhỏ nhất có thể ${N.toFixed(2)} USDT lớn hơn 25% vốn ${B.toFixed(2)} USDT`);
    // 🔬 cắt lỗ thảm hoạ (Jason 19/12/2026 "cho tôi option bỏ cái cắt lỗ đó"): lx_dsl % giá đi ngược (mặc định 20 = như trước) · 0 = không đặt → lỗ tối đa = ký quỹ cô lập (giới hạn an toàn tính cả lệnh)
    const dsl = x.lab ? (Number.isFinite(+c.lx_dsl) ? Math.max(0, Math.min(50, +c.lx_dsl)) : 20) : 20;
    const one = x.legs.length === 1, px0 = x.legs[0].px, worst = one && x.sl ? Math.abs(x.sl / px0 - 1) + 0.008 : dsl > 0 ? dsl / 100 : 1 / lev;
    if (this.st.avail != null && N / lev > this.st.avail * 0.9) return skip(`số dư khả dụng ${this.st.avail} USDT không đủ`);
    { const why = this.riskOk(N, lev, worst); if (why) return skip(`🛡️ giới hạn an toàn chung: ${why}`); }
    const id = `q${this.S.seq++}`, now = Date.now(), legs = [];
    for (let i = 0; i < x.legs.length; i++) {
      const L = x.legs[i], F = FS[i];
      try {
        await this.req("POST", "/fapi/v1/marginType", { symbol: L.sym, marginType: "ISOLATED" }).catch((e) => { if (e.code !== -4046) throw e; });
        await this.req("POST", "/fapi/v1/leverage", { symbol: L.sym, leverage: lev }); this.lev[L.sym] = lev;
        const ref = this.qmid(L.sym) || L.px, q = Math.max(fl(N * L.w / ref, F.step), ce(F.minN * 1.02 / ref, F.step));
        const o = await this.req("POST", "/fapi/v1/order", { symbol: L.sym, side: L.side > 0 ? "BUY" : "SELL", type: "MARKET", quantity: q.toFixed(F.sd), newOrderRespType: "RESULT" });
        const FO = await this.fillOf(L.sym, o, ref); legs.push({ sym: L.sym, side: L.side, q: FO.q > 0 ? FO.q : q, ap: FO.px, stop: null });
      } catch (e) {
        this.err(`${nm} mở ${L.sym}`, e);
        for (const D of legs) { try { const F2 = await this.filters(D.sym); await this.req("POST", "/fapi/v1/order", { symbol: D.sym, side: D.side > 0 ? "SELL" : "BUY", type: "MARKET", quantity: D.q.toFixed(F2.sd), reduceOnly: "true" }); } catch (e2) { this.err(`${nm} huỷ chân đã mở ${D.sym}`, e2); } }
        return;
      }
    }
    const p = { id, pid: x.id, k: x.k, lab: x.lab || undefined, name: x.name || x.k, env, legs, N: +legs.reduce((a, L) => a + L.q * L.ap, 0).toFixed(4), lev, worst, sl: x.sl ?? null, t0: now, exp: (x.exp || now + 72 * 3600e3) + 3600e3, why: x.why, done: false, fees: legs.reduce((a, L) => a + L.q * L.ap * c.fee_t / 100, 0), chk: 0 };
    (this.S.qp ||= {})[id] = p; this.S.errs = 0; this.availUse(p.N / lev); this.save();
    if (!(one && x.sl) && dsl <= 0) p.nosl = 1;      // 🔬 anh chọn không đặt cắt lỗ thảm hoạ
    else for (const L of legs) await this.qPutStop(p, L, one && x.sl ? x.sl * (1 - L.side * 0.003) : L.ap * (1 - L.side * dsl / 100), nm);      // cắt lỗ trên sàn: mức của phương pháp (+0,3% đệm) hoặc thảm hoạ (mặc định −20%)
    this.save();
    const txt = legs.map((L) => `${L.side > 0 ? "MUA" : "BÁN"} ${L.q} ${coin(L.sym)} @ ${+L.ap.toPrecision(8)}`).join(" + ");
    this.say(`${nm} (${x.why}) → ${txt} · ${p.N.toFixed(2)} USDT, ký quỹ cô lập x${lev}`, "win");
    this.note(`qo:${id}`, 2, `${LTAG(env)} · 📐 ${p.name}: ${base}`, `${x.why} · ${txt} = ${p.N.toFixed(2)} USDT, x${lev} cô lập`, `lv:${id}`);
  }
  async qExit(pid, why) { const p = this.qOpen().find((q) => q.pid === pid); if (p) await this.qClose(p, why); }
  async qManage() {
    const now = Date.now();
    for (const p of this.qOpen()) {
      try {
        if (!p.keep && now >= p.exp) { await this.qClose(p, "TIME"); continue; }
        if (p.xm && p.N > 0) { let u = 0, ok = true; for (const L of p.legs) { const m = this.qmid(L.sym); if (!(m > 0)) { ok = false; break; } u += L.side * L.q * (m - L.ap); } const xw = ok ? extExit(p, u / p.N * 1e4, now) : null; if (xw) { await this.qClose(p, xw); continue; } }      // ⏱ chờ hoà vốn / đỉnh nhịp nảy
        { let u = 0, ok = true; for (const L of p.legs) { const m = this.qmid(L.sym); if (!(m > 0)) { ok = false; break; } u += L.side * L.q * (m - L.ap); } if (ok && p.N > 0) { u = this.netU(p, u, p.legs.reduce((a, g) => a + g.q * (this.qmid(g.sym) || g.ap), 0)); this.askNear(p, "lq", p.id, p.legs[0]?.sym, p.exp, p.exp - p.t0, u, u / p.N * 100); } }
        if (now - (p.chk || 0) < 60e3) continue; p.chk = now;      // 1 phút/lần (trước 5 phút → sàn cắt lỗ rồi mà trang vẫn hiện lệnh khá lâu)
        let gone = 0; for (const L of p.legs) { const pr = await this.pos(L.sym); if (!pr.amt) gone++; }
        if (gone) await this.qClose(p, gone === p.legs.length ? "GONE" : "LEG");      // sàn đã cắt lỗ / anh tự đóng trên Binance → đóng nốt phần còn lại
      } catch (e) { this.err(`📐 ${p.k} ${p.id}`, e); }
    }
  }
  // đặt 1 lệnh cắt lỗ trên sàn cho 1 chân (đóng cả vị thế, theo giá mark): lệnh thường → lệnh điều kiện (algo) → không được thì ghi "soft" và báo
  async qPutStop(p, L, raw, nm) {
    const F = await this.filters(L.sym), pxs = (L.side > 0 ? ce(raw, F.tick) : fl(raw, F.tick)).toFixed(F.td);
    const q = { symbol: L.sym, side: L.side > 0 ? "SELL" : "BUY", type: "STOP_MARKET", stopPrice: pxs, closePosition: "true", workingType: "MARK_PRICE", newClientOrderId: `mq${p.id}${L.sym.slice(0, 4)}${Date.now() % 1e5}` };
    try { const o = await this.req("POST", "/fapi/v1/order", q); L.stop = { id: o.orderId, px: +pxs, kind: "order" }; }
    catch (e) { try { const o = await this.req("POST", "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol: q.symbol, side: q.side, type: "STOP_MARKET", triggerPrice: pxs, closePosition: "true", workingType: "MARK_PRICE" }); L.stop = { id: o.algoId, px: +pxs, kind: "algo" }; } catch (e2) { L.stop = { id: null, px: +pxs, kind: "soft" }; this.err(`${nm} cắt lỗ trên sàn ${L.sym}`, e2); return false; } }
    return true;
  }
  async qDropStop(L) { if (L.stop?.id) { if (L.stop.kind === "algo") await this.req("DELETE", "/fapi/v1/algoOrder", { algoId: L.stop.id }).catch(() => {}); else await this.req("DELETE", "/fapi/v1/order", { symbol: L.sym, orderId: L.stop.id }).catch(() => {}); } L.stop = null; }
  // ✂️ BỎ / ĐẶT LẠI CẮT LỖ của 1 lệnh 📐/🔬 đang mở – chỉ chạy khi anh bấm trên trang (qsl:<id>:<% giá đi ngược>, 0 = bỏ)
  async qSetStop(p, pct) {
    const nm = `${p.lab ? "🔬" : "📐"} ${p.name} ${p.legs.map((L) => coin(L.sym)).join("/")}`;
    if (!(pct > 0)) { for (const L of p.legs) await this.qDropStop(L); p.nosl = 1; this.save(); this.say(`✂️ ${nm}: đã bỏ cắt lỗ trên sàn theo yêu cầu của anh – lỗ tối đa giờ là ký quỹ cô lập của lệnh (giá chạm mức thanh lý)`, "win"); return; }
    for (const L of p.legs) { const m = this.qmid(L.sym), raw = L.ap * (1 - L.side * pct / 100);
      if (m > 0 && L.side * (m - raw) <= 0) { this.say(`⚠️ ${nm}: giá ${+m.toPrecision(6)} đã vượt mức −${pct}% (${+raw.toPrecision(6)}) – không đặt được, anh chọn mức xa hơn hoặc đóng lệnh`, "no"); return; } }
    for (const L of p.legs) { await this.qDropStop(L); await this.qPutStop(p, L, L.ap * (1 - L.side * pct / 100), nm); }
    p.nosl = 0; this.save(); this.say(`🛡️ ${nm}: đã đặt cắt lỗ trên sàn ở −${pct}% giá (${p.legs.map((L) => L.stop?.px).join(" / ")})`, "win");
  }
  async qClose(p, why) {
    const c = this.cfg(); let gp = 0, fee = p.fees, fund = 0, src = true;
    for (const L of p.legs) {
      const stopPx = L.stop?.px || 0; await this.qDropStop(L); L.sp = stopPx || undefined;
      const pr = await this.pos(L.sym), q0 = Math.abs(pr.amt), mix = q0 > L.q * 1.02, q = mix ? L.q : q0; let px = null;      // vị thế trên sàn lớn hơn phần của bot (anh vào thêm tay) → chỉ đóng phần của bot, phần của anh để nguyên
      if (mix) this.say(`⚠️ 📐 ${coin(L.sym)}: vị thế trên Binance ${q0} coin > phần của bot ${L.q} – chỉ đóng phần của bot, lời/lỗ tính theo giá vào/ra của bot`, "info");
      if (q > 0 && Math.sign(pr.amt) === L.side) { const F = await this.filters(L.sym), o = await this.req("POST", "/fapi/v1/order", { symbol: L.sym, side: L.side > 0 ? "SELL" : "BUY", type: "MARKET", quantity: q.toFixed(F.sd), reduceOnly: "true", newOrderRespType: "RESULT" }); px = (await this.fillOf(L.sym, o, 0)).px || null; }
      if (!px) px = this.qmid(L.sym) || L.stop?.px || L.ap;
      L.x = px;
      const I = mix ? null : await this.income({ sym: L.sym, t0: p.t0 });      // lẫn phần của anh → sổ Binance không tách được, dùng ước tính
      let g = L.side * L.q * (px - L.ap), f = L.q * px * c.fee_t / 100;
      if (I) { fund += I.fund; if (I.rp) g = I.rp; if (I.com && !I.other) { f = -I.com; fee -= L.q * L.ap * c.fee_t / 100; } } else src = false;
      gp += g; fee += f;
    }
    if (why === "GONE" && p.legs.every((L) => L.sp > 0 && L.side * (L.sp - L.x) >= -Math.abs(L.sp) * 0.03)) why = "SL";      // giá lúc phát hiện đã ở quanh / qua mức cắt lỗ đặt trên sàn → sàn cắt lỗ
    const pnl = gp - fee + fund, pct = pnl / p.N * 100, gE = p.legs.reduce((a, L) => a + L.side * L.q * (L.x - L.ap), 0);
    Object.assign(p, { done: true, pnl: +pnl.toFixed(4), fund: +fund.toFixed(4), gross: +gp.toFixed(4), why, t2: Date.now() });
    this.S.day.pnl += pnl; this.S.tot.n++; this.S.tot.pnl += pnl; this.S.tot.fees += fee; if (pnl > 0) this.S.tot.win++;
    { const T = ((this.S.totE ||= {})[p.env] ||= { n: 0, pnl: 0, win: 0, fees: 0 }); T.n++; T.pnl += pnl; T.fees += fee; if (pnl > 0) T.win++;
      const d = vnDay(Date.now()), DE = ((this.S.dayE ||= {})[p.env] ||= { d, pnl: 0 }); if (DE.d !== d) { DE.d = d; DE.pnl = 0; } DE.pnl += pnl; }
    const L0 = p.legs[0], sym = p.legs.map((L) => L.sym).join("/");
    this.dayAdd({ env: p.env, sym, side: L0.side, pos: { q: L0.q, ap: L0.ap, t1: p.t0 }, t0: p.t0, lv: [{ fq: L0.q }], fund, strat: "q_" + p.k }, pnl, fee, L0.x, why);
    const tot0 = +this.S.wal?.[p.env]?.total || 0;
    this.S.hist = [...this.S.hist.slice(-199), { id: p.id, strat: "q_" + p.k, lab: p.lab || undefined, sym: L0.sym, side: L0.side, q: L0.q, e: L0.ap, x: L0.x, pnl: p.pnl, fee: +fee.toFixed(4), fund: p.fund || undefined, gross: +gp.toFixed(4), gE: +gE.toFixed(4), k: p.legs.map((L) => coin(L.sym)).join("/") + ":F", ts: iso(p.t0), nl: p.legs.length, net: +(pnl / p.N * 1e4).toFixed(1), why, t1: iso(p.t0), t2: iso(p.t2), env: p.env, tot: tot0 > 0 ? tot0 : undefined, note: p.why, legs: p.legs.map((L) => ({ sym: L.sym, side: L.side, q: L.q, e: L.ap, x: L.x })) }];
    this.led(this.S.hist[this.S.hist.length - 1]);
    const wl = { TIME: "hết giờ giữ", SL: "chạm cắt lỗ", TP: "chạm chốt lời", X: "tín hiệu thoát", MANUAL: "anh đóng tay", OFF: "anh tắt phương pháp", GONE: "vị thế đã đóng trên Binance", LEG: "1 chân đã đóng trên Binance", EOD: "hết ngày", EOM: "hết tháng" }[why] || why;
    // 🧾 tách lời/lỗ: giá (theo sổ Binance) · phí · funding – lệch nhiều so với (giá ra − giá vào) × số coin thì ghi rõ để kiểm tra (SAPIEN 10/12: giá ra > giá vào mà vẫn lỗ)
    const sg = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(3)}`, off = Math.abs(gp - gE) > Math.max(0.01, p.N * 0.002);
    this.say(`${pnl >= 0 ? "💰" : "🔻"} 📐 Đóng ${p.name} ${sym.replace(/USDT/g, "")} – ${wl}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%${src ? "" : ", ước tính"}) = giá ${sg(gp)} · phí ${sg(-fee)} · funding ${sg(fund)}${off ? ` ⚠️ sổ Binance khác tính theo giá vào/ra (${sg(gE)}) – có thể vị thế trên sàn khác số coin bot ghi` : ""}`, pnl >= 0 ? "win" : "loss");
    this.note(`qc:${p.id}`, 2, `${LTAG(p.env)} · ${pnl >= 0 ? "🟢" : "🔴"} 📐 ${p.legs.map((L) => coin(L.sym)).join("/")} ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT${tot0 > 0 ? ` (${pnl >= 0 ? "+" : ""}${(pnl / tot0 * 100).toFixed(2)}% tổng tài sản)` : ""}`, `${p.name} · ${wl} · ${pct >= 0 ? "+" : ""}${pct.toFixed(2)}% phần lệnh`, `lv:${p.id}`);
    for (const [k, v] of Object.entries(this.S.qp)) if (v.done && Date.now() - v.t2 > 30 * 864e5) delete this.S.qp[k];
    if (this.dayLoss(c) && !this.S.halt) { this.S.halt = `lỗ ${this.S.day.pnl.toFixed(2)} USDT hôm nay – ngừng mở mới tới hết ngày`; this.say(`⛔ ${this.S.halt}`, "stop"); }
    this.save();
  }
  // funding & phí ĐÃ TRẢ THẬT của lệnh đang mở (sổ thu chi Binance, 10 phút/lần) → trang ước tính lời/lỗ ròng nếu đóng tay ngay
  async accrue() {
    const now = Date.now(), L = [...this.swOpen().map((p) => [p, p.t0]), ...this.active().filter((e) => e.pos?.q > 0).map((e) => [e, e.t0])];
    for (const [x, t0] of L) {
      if (now - (x.ichk || 0) < 10 * 60e3) continue; x.ichk = now;
      try { const I = await this.income({ sym: x.sym, t0 }); if (I) { x.fundA = +I.fund.toFixed(4); if (I.com && !I.other) x.feeA = +(-I.com).toFixed(4); } } catch (e) { /* lần sau thử lại */ }
    }
    // 📐 lệnh định lượng trên Binance: funding + phí thật cộng mọi chân (trước không đọc → thẻ, bảng, cảnh báo sắp tự đóng thiếu funding, lệch số chốt sổ – 06/12)
    for (const p of this.qOpen()) {
      if (now - (p.ichk || 0) < 10 * 60e3) continue; p.ichk = now;
      try { let f = 0, c = 0, ok = true; for (const g of p.legs || []) { const I = await this.income({ sym: g.sym, t0: p.t0 }); if (I) { f += I.fund; if (I.com && !I.other) c -= I.com; else ok = false; } else ok = false; } p.fundA = +f.toFixed(4); if (ok && c > 0) p.feeA = +c.toFixed(4); } catch (e) { /* lần sau thử lại */ }
    }
  }
  led(h) { try { this.core?.io?.onTrade?.({ lab: h.lab || (h.strat === "q_lab" ? this.S.qp?.[h.id]?.lab : undefined), env: h.env, strat: h.strat || "hook", k: h.k || coin(h.sym) + ":F", side: h.side, q: h.q, e: h.e, x: h.x, t1: h.t1 || h.ts, t2: h.t2, fee: h.fee, fund: h.fund || 0, pnl: h.pnl, why: h.why, lv: h.nl, R: h.R, tot: h.tot, note: h.note, dx: h.dx }); } catch (e) { /* sổ lệnh lỗi không ảnh hưởng giao dịch */ } }
  // ➕ VÀO THÊM cho lệnh 🧪 Short coin vừa bơm đang mở (anh bấm trên trang): bán thêm bằng lệnh thị trường (cùng ký quỹ cô lập x1),
  // cộng vào CHÍNH lệnh đó (khối lượng, giá vào bình quân, giá trị, phí) → đóng / lời lỗ / sổ lệnh tính cho cả phần vào thêm. Không mở lệnh mới, không đổi giờ đóng.
  async swAdd(id, usd) {
    const c = this.cfg(), p = this.S.swp?.[id];
    if (!p || p.done || p.env !== this.env()) { this.say(`➕ Vào thêm Short bơm: không còn lệnh ${id}`, "no"); return; }
    const base = coin(p.sym), tag = `➕ Vào thêm 🚀 Short bơm ${base}`;
    if (!this.enabled()) { this.say(`${tag}: tài khoản Binance của bot đang tắt`, "no"); return; }
    if (this.mPendSyms().has(p.sym)) { this.say(`${tag}: đang có 📍 lệnh chờ giá trên mã này – không vào thêm`, "no"); return; }
    const F = await this.filters(p.sym); if (!F) { this.say(`${tag}: mã không giao dịch được`, "no"); return; }
    const pr = await this.pos(p.sym); if (!(Math.abs(pr.amt) > 0)) { this.say(`${tag}: vị thế không còn trên sàn`, "no"); return; }
    const mk = +(await this.req("GET", "/fapi/v1/premiumIndex", { symbol: p.sym }, false)).markPrice;
    if (!(mk > 0) || !(usd > 0)) { this.say(`${tag}: thiếu giá / số tiền`, "no"); return; }
    const q = fl(usd / mk, F.step); if (!(q >= F.minQ) || q * mk < F.minN) { this.say(`${tag}: ${minMsg(usd, q, mk, F, p.sym)}`, "no"); return; }
    if (this.st.avail != null && q * mk > this.st.avail * 0.9) { this.say(`${tag}: số dư khả dụng ${this.st.avail} USDT không đủ cho ${(q * mk).toFixed(2)} USDT ký quỹ x1`, "no"); return; }
    { const why = this.riskOk(q * mk, 1, 1); if (why) { this.say(`${tag}: 🛡️ giới hạn an toàn chung: ${why}`, "no"); return; } }
    const o = await this.req("POST", "/fapi/v1/order", { symbol: p.sym, side: "SELL", type: "MARKET", quantity: q.toFixed(F.sd), newOrderRespType: "RESULT" });
    const FO = await this.fillOf(p.sym, o, mk), ap = FO.px, fq = FO.q > 0 ? FO.q : q, q0 = p.q, e0 = p.ap;
    p.q = +(q0 + fq).toFixed(10); p.ap = (q0 * e0 + fq * ap) / p.q; p.N = +(p.q * p.ap).toFixed(4); p.fees = (p.fees || 0) + fq * ap * c.fee_t / 100; p.ichk = 0; delete p.feeA; p.adds = [...(p.adds || []), { t: Date.now(), q: fq, px: ap }];
    this.save();
    this.say(`${tag}: BÁN thêm ${fq} @ ${+ap.toPrecision(8)} (~${(fq * ap).toFixed(2)} USDT) · khối lượng ${+q0.toFixed(F.sd)} → ${+p.q.toFixed(F.sd)} · giá vào ${+e0.toPrecision(6)} → ${+p.ap.toPrecision(6)} · mất trắng khi giá ≥ ${+(p.ap * 2).toPrecision(6)}`, "win");
    this.note(`swa:${id}:${p.adds.length}`, 2, `${LTAG(p.env)} · ➕ 🚀 ${base} vào thêm ${(fq * ap).toFixed(2)} USDT`, `Short coin vừa bơm · bán thêm ${fq} @ ${+ap.toPrecision(8)} · giá vào bình quân ${+e0.toPrecision(6)} → ${+p.ap.toPrecision(6)} · giá trị ${p.N.toFixed(2)} USDT · giờ đóng giữ nguyên.`, `lv:${id}`);
  }
  async swClose(p, why) {
    const c = this.cfg(), pr = await this.pos(p.sym), q0 = Math.abs(pr.amt), mix = q0 > p.q * 1.02, q = mix ? p.q : q0;      // trên sàn nhiều hơn phần của bot (anh vào thêm tay ngoài app) → chỉ đóng phần của bot
    if (mix) this.say(`⚠️ 🚀 ${coin(p.sym)}: vị thế trên Binance ${q0} coin > phần của bot ${p.q} – chỉ đóng phần của bot, lời/lỗ tính theo giá vào/ra của bot`, "info");
    let px = null;
    if (q > 0 && pr.amt < 0) { const F = await this.filters(p.sym), o = await this.req("POST", "/fapi/v1/order", { symbol: p.sym, side: "BUY", type: "MARKET", quantity: q.toFixed(F.sd), reduceOnly: "true", newOrderRespType: "RESULT" }); px = (await this.fillOf(p.sym, o, 0)).px || null; }
    if (!px) { try { px = +(await this.req("GET", "/fapi/v1/premiumIndex", { symbol: p.sym }, false)).markPrice; } catch (e) { px = p.ap; } }
    const I = mix ? null : await this.income({ sym: p.sym, t0: p.t0 });
    let gp = -p.q * (px - p.ap), fee = p.fees + p.q * px * c.fee_t / 100, fund = 0, liq = false;
    if (I) { fund = I.fund; if (I.rp) gp = I.rp; if (I.com && !I.other) fee = -I.com; }
    if (why !== "GONE") await this.swStopCancel(p);      // bot / anh đóng → huỷ lệnh dừng bảo vệ còn treo trên sàn
    if (why === "GONE" && p.sl?.px > 0 && px >= p.sl.px * 0.97) why = "SL";      // lệnh dừng bảo vệ trên sàn đã khớp
    else if (why === "GONE" && gp <= -0.8 * p.N) { liq = true; why = "LIQ"; }
    const pnl = gp - fee + fund, pct = pnl / p.N * 100, bps = p.ap ? -(px / p.ap - 1) * 1e4 : 0;
    Object.assign(p, { done: true, x: px, pnl: +pnl.toFixed(4), fund: +fund.toFixed(4), why, t2: Date.now() });
    this.S.day.pnl += pnl; this.S.tot.n++; this.S.tot.pnl += pnl; this.S.tot.fees += fee; if (pnl > 0) this.S.tot.win++;
    { const T = ((this.S.totE ||= {})[p.env] ||= { n: 0, pnl: 0, win: 0, fees: 0 }); T.n++; T.pnl += pnl; T.fees += fee; if (pnl > 0) T.win++;
      const d = vnDay(Date.now()), DE = ((this.S.dayE ||= {})[p.env] ||= { d, pnl: 0 }); if (DE.d !== d) { DE.d = d; DE.pnl = 0; } DE.pnl += pnl; }
    this.dayAdd({ env: p.env, sym: p.sym, side: -1, pos: { q: p.q, ap: p.ap, t1: p.t0 }, t0: p.t0, lv: [{ fq: p.q }], fund, strat: "pump" }, pnl, fee, px, why);
    const tot0 = +this.S.wal?.[p.env]?.total || 0;
    this.S.hist = [...this.S.hist.slice(-199), { id: p.id, strat: "pump", kk: p.k === "list" ? "list" : undefined, sym: p.sym, side: -1, q: p.q, e: p.ap, x: px, pnl: p.pnl, fee: +fee.toFixed(4), fund: p.fund || undefined, k: coin(p.sym) + ":F", ts: iso(p.t0), nl: 1, net: +bps.toFixed(1), why, t1: iso(p.t0), t2: iso(p.t2), env: p.env, tot: tot0 > 0 ? tot0 : undefined, note: p.why }];
    this.led(this.S.hist[this.S.hist.length - 1]);      // 📒 sổ giao dịch đầy đủ (máy chủ giữ mãi, trang "Sổ lệnh" đọc)
    const wl = { TIME: `hết ${Math.round((p.exp - p.t0) / 864e5)} ngày giữ`, MANUAL: "anh đóng tay", LIQ: "giá ×2 – sàn thanh lý (mất phần tiền của lệnh)", SL: `🛡️ cắt lỗ bảo vệ ${SWSL}× (trước mức thanh lý)`, GONE: "vị thế đã đóng trên Binance" }[why] || why;
    this.say(`${pnl >= 0 ? "💰" : "🔻"} 🚀 Đóng ${p.k === "list" ? "Short niêm yết" : "Short bơm"} ${coin(p.sym)} – ${wl}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% phần lệnh, funding ${fund >= 0 ? "+" : ""}${fund.toFixed(3)})`, pnl >= 0 ? "win" : "loss");
    this.note(`swc:${p.id}`, 2, `${LTAG(p.env)} · ${pnl >= 0 ? "🟢" : "🔴"} 🚀 ${coin(p.sym)} ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT${tot0 > 0 ? ` (${pnl >= 0 ? "+" : ""}${(pnl / tot0 * 100).toFixed(2)}% tổng tài sản)` : ""}`, `Short coin vừa bơm · ${wl} · ${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% phần lệnh`, `lv:${p.id}`);
    for (const [k, v] of Object.entries(this.S.swp)) if (v.done && Date.now() - v.t2 > 30 * 864e5) delete this.S.swp[k];
    if (this.dayLoss(c) && !this.S.halt) { this.S.halt = `lỗ ${this.S.day.pnl.toFixed(2)} USDT hôm nay – ngừng mở mới tới hết ngày`; this.say(`⛔ ${this.S.halt}`, "stop"); }
    this.save();
  }
  // Lời/lỗ THẬT từ sổ thu chi của sàn (income): lời lỗ giá đã chốt, phí giao dịch, phí FUNDING trong lúc giữ lệnh. Không đọc được → dùng ước tính.
  // nạp / rút vào ví futures (chuyển từ Spot/Funding sang, hoặc ngược lại) – để biểu đồ & % lời/lỗ KHÔNG tính tiền nạp là tiền lời
  async flows(env) {
    // 16/12/2026: trước chỉ gửi startTime (không endTime) → Binance chỉ trả 7 ngày kể từ startTime: lần nạp cuối đã quá 7 ngày thì
    //   mọi lần nạp / rút mới KHÔNG BAO GIỜ được ghi. Nay quét từng đoạn 7 ngày tới hiện tại, nhớ đã quét tới đâu (F.to, gối 1 giờ)
    //   và mã giao dịch đã ghi (F.ids) để không ghi trùng.
    // 16/12/2026 (lần 2): CHỈ tính USDT – tài sản / số dư bot dùng là USDT; chuyển USDC / FDUSD vào ví futures không làm tài sản USDT tăng
    //   (bot cũng không dùng được) mà trước bị cộng vào "tiền đầu tư" → lời/lỗ thật tụt giả đúng bằng số đó. Bản v2 dựng lại sổ từ đầu (3 tháng).
    const F = ((this.S.flow ||= {})[env] ||= { at: 0, last: 0, L: [] });
    if (Date.now() - F.at < 280e3) return;
    F.at = Date.now();
    const re = F.v !== 2;
    if (re) Object.assign(F, { v: 2, L: [], last: 0, to: 0, ids: [], oth: {} });
    const now = Date.now(), lim = now - 89 * 864e5, seen = new Set(F.ids || []);
    let a = Math.max(lim, F.to ? F.to - 3600e3 : lim), add = 0, n = 0, done = false;
    try {
      for (let i = 0; a < now && i < 14; i++, a += 7 * 864e5) {
        const b = Math.min(now, a + 7 * 864e5 - 1);
        const L = await this.req("GET", "/fapi/v1/income", { incomeType: "TRANSFER", startTime: String(a), endTime: String(b), limit: "1000" }, true, BASE[env], env);
        for (const x of L || []) {
          const v = +x.income, t = +x.time; if (!Number.isFinite(v) || !t) continue;
          const id = `${x.tranId ?? ""}|${t}|${x.asset}|${x.income}`; if (seen.has(id)) continue; seen.add(id);
          if (x.asset !== "USDT") {
            if (!re && /^(USDC|FDUSD|BUSD|BNB|BTC|ETH)$/.test(x.asset)) this.say(`💱 Ví futures ${v > 0 ? "nhận" : "chuyển ra"} ${Math.abs(v)} ${x.asset} – bot chỉ dùng USDT nên KHÔNG tính vào vốn / tài sản; muốn bot dùng thì đổi sang USDT`, "warn");
            continue;
          }
          F.L.push([Math.floor(t / 60000), +v.toFixed(4)]); add += v; n++; if (t > F.last) F.last = t;
        }
        F.to = b;
      }
      done = true;
    } catch (e) { /* lần sau thử lại từ chỗ đã quét được */ }
    F.ids = [...seen].slice(-500); F.L.sort((p, q) => p[0] - q[0]);
    if (re) { if (!done) F.v = 0; else this.say(`💵 Dựng lại sổ nạp / rút ví futures (chỉ USDT, 3 tháng gần nhất): ${n} lần, ròng ${add >= 0 ? "+" : ""}${add.toFixed(2)} USDT`, "info"); }
    else if (add) this.say(`💵 Ví futures ${add > 0 ? "nhận thêm" : "chuyển ra"} ${Math.abs(add).toFixed(2)} USDT – đã ghi vào vốn (tiền nạp / rút không tính là lời / lỗ)`, "info");
    if (re || add) this.save();
    if (F.L.length > 1000) F.L.splice(0, F.L.length - 1000);
  }
  // vị thế bị đóng ngoài bot: giá ra thật (bình quân các lệnh khớp chiều đóng) + có phải lệnh cắt lỗ của bot khớp không
  async extExit(ev, sp) {
    const o = { px: null, manual: false };
    try {
      // userTrades chỉ trả tối đa 7 ngày: lệnh giữ lâu hơn (Short coin bơm 7 ngày…) mà chỉ gửi startTime → không thấy lệnh đóng. Lệnh đóng luôn mới → lấy 7 ngày gần nhất
      const nw = Date.now(), T = await this.req("GET", "/fapi/v1/userTrades", { symbol: ev.sym, startTime: String(Math.max((ev.pos.t1 || ev.t0 || nw) - 2000, nw - 7 * 864e5 + 60e3)), endTime: String(nw), limit: "1000" });
      const xs = (T || []).filter((t) => (ev.side > 0 ? t.side === "SELL" : t.side === "BUY")), q = xs.reduce((a, t) => a + +t.qty, 0);
      if (q > 0) o.px = xs.reduce((a, t) => a + +t.qty * +t.price, 0) / q;
    } catch (e) { /* bỏ qua */ }
    let fired = null;
    if (ev.stop?.id && ev.stop.kind === "order") { try { const r = await this.req("GET", "/fapi/v1/order", { symbol: ev.sym, orderId: String(ev.stop.id) }); fired = r?.status === "FILLED"; } catch (e) { /* bỏ qua */ } }
    if (fired == null && o.px && sp) fired = Math.abs(o.px / sp - 1) < 0.006;      // không đọc được lệnh cắt lỗ → giá ra sát giá cắt lỗ thì coi là cắt lỗ chạy
    o.manual = fired === false;
    return o;
  }
  // 🎯 giá & số lượng khớp THẬT của lệnh thị trường. Binance hay trả phản hồi lệnh thị trường khi CHƯA khớp xong (status NEW, avgPrice "0", executedQty 0)
  //   → hỏi lại lệnh theo orderId (tối đa 3 lần). Trước: rơi về giá giữa sổ lệnh – SAPIEN 10/12: bot ghi vào 0,03369 / ra 0,03371 (lời) trong khi sàn khớp
  //   vào ~0,03392 / ra 0,03368 (sổ Binance lỗ −0,0552) → thẻ ghi giá ra > giá vào mà kết quả âm.
  async fillOf(sym, o, fb) {
    let px = fillPx(o, 0), q = +o?.executedQty || 0;
    for (let i = 0; !(px > 0) && o?.orderId && i < 3; i++) {
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
      try { const r = await this.req("GET", "/fapi/v1/order", { symbol: sym, orderId: String(o.orderId) }); px = fillPx(r, 0); q = +r.executedQty || q; } catch (e) { /* hỏi lại */ }
    }
    return { px: px > 0 ? px : fb, q, real: px > 0 };
  }
  async income(ev) {
    try {
      await new Promise((r) => setTimeout(r, 1500));      // sàn ghi sổ chậm vài trăm ms sau lệnh đóng
      const L = await this.req("GET", "/fapi/v1/income", { symbol: ev.sym, startTime: String((ev.t0 || Date.now()) - 5000), endTime: String(Date.now() + 5000), limit: "1000" });
      const o = { rp: 0, com: 0, fund: 0, n: 0, other: false };
      for (const x of L || []) {
        const v = +x.income; if (!Number.isFinite(v)) continue;
        if (x.incomeType === "FUNDING_FEE" && x.asset === "USDT") { o.fund += v; o.n++; }
        else if (x.incomeType === "REALIZED_PNL" && x.asset === "USDT") { o.rp += v; o.n++; }
        else if (x.incomeType === "COMMISSION") { if (x.asset === "USDT") { o.com += v; o.n++; } else o.other = true; }      // phí trả bằng BNB → giữ ước tính phí
      }
      return o.n ? o : null;
    } catch (e) { return null; }
  }
  async finish(ev, why, px, extra = "") {
    const c = this.cfg(), P = ev.pos;
    if (ev.stop?.id) await this.cancelStop(ev);
    let fee = ev.fees + P.q * px * c.fee_t / 100, gp = ev.side * P.q * (px - P.ap) + (ev.prp || 0), fund = 0, src = "ước tính";
    if (ev.pqty > 0) { const Q = P.q + ev.pqty; px = (px * P.q + ev.ppx * ev.pqty) / Math.max(1e-12, Q); P.q = Q; ev.pqty = 0; ev.prp = 0; }      // đã đóng 1 phần trước (cắt lỗ đuổi phần lệnh chờ) → ghi sổ theo cả vị thế, giá ra bình quân
    const I = P.q > 0 ? await this.income(ev) : null;
    if (I) { fund = I.fund; if (I.rp) gp = I.rp; if (I.com && !I.other) fee = -I.com; src = "theo sổ thu chi Binance"; }
    const pnl = gp - fee + fund;
    ev.done = true; ev.exit = px; ev.pnl = +pnl.toFixed(4); ev.fund = +fund.toFixed(4); ev.why = why; ev.t2 = Date.now();
    this.S.day.pnl += pnl; this.S.tot.n++; this.S.tot.pnl += pnl; this.S.tot.fees += fee; if (pnl > 0) this.S.tot.win++;
    { const T = ((this.S.totE ||= {})[ev.env] ||= { n: 0, pnl: 0, win: 0, fees: 0 }); T.n++; T.pnl += pnl; T.fees += fee; if (pnl > 0) T.win++;
      const d = vnDay(Date.now()), DE = ((this.S.dayE ||= {})[ev.env] ||= { d, pnl: 0 }); if (DE.d !== d) { DE.d = d; DE.pnl = 0; } DE.pnl += pnl; }
    this.dayAdd(ev, pnl, fee, px, why);
    const tot0 = +this.S.wal?.[ev.env]?.total || 0;      // tổng tài sản Binance (mọi ví) lúc đóng – để tính lời/lỗ lệnh này bằng bao nhiêu % tổng tài sản
    this.S.hist = [...this.S.hist.slice(-199), { id: ev.id, sym: ev.sym, side: ev.side, q: P.q, e: P.ap, x: px, pnl: ev.pnl, fee: +fee.toFixed(4), fund: ev.fund || undefined, k: ev.k, R: ev.R, c0: ev.c0 || undefined, ts: iso(ev.t0), lvp: ev.lv.map((l) => l.px), nl: ev.lv.filter((l) => l.fq > 0).length, net: P.ap && P.q ? +(ev.pnl / (P.q * P.ap) * 1e4).toFixed(1) : null, why, t1: iso(P.t1 || ev.t0), t2: iso(ev.t2), env: ev.env, tot: tot0 > 0 ? tot0 : undefined,
      // ✋ can thiệp tay (biểu đồ "Bot tự động vs có can thiệp"): close = anh đóng · ext = gia hạn · keep = giữ / chờ hoà vốn / đỉnh nảy · enter = vào ngay; h0 = giờ giữ GỐC (phút)
      iv: [why === "MANUAL" && "close", ev.x0 != null && "ext", ev.xm && "keep", ev.ivE && "enter"].filter(Boolean).join(",") || undefined, h0: ev.x0 != null && P.t1 ? +((ev.x0 - P.t1) / 60e3).toFixed(1) : ev.hold,
      xb: ev.xb || undefined, qm: +(ev.lv.filter((l) => l.mk && l.fq > 0).reduce((a, l) => a + l.fq, 0) || 0) || undefined,      // xb = anh đóng thẳng trên Binance · qm = phần "mua ngay" (bot giữ tới hết giờ, không cắt lỗ đuổi)
      // 🔬 nhật ký thoát (vòng 19): pk/mn = đỉnh lời / đáy lỗ theo giá giữa (bps) · tr = lời lúc quyết định đóng · m = giá giữa lúc đó · sl = giá khớp đóng so với giá giữa (bps, âm = xấu hơn)
      //   hs = giây giữ (từ lúc bot thấy khớp) · lag = giây từ lúc sàn khớp tới lúc bot thấy · dl = giây từ quyết định tới khi đóng xong
      dx: P.ap > 0 ? { pk: isFinite(ev.dpk) ? Math.round(ev.dpk) : null, mn: isFinite(ev.dmn) ? Math.round(ev.dmn) : null, tr: ev.dxp != null ? Math.round(ev.dxp) : null, m: ev.dxm || null,
        sl: ev.dxm ? +(ev.side * (px / ev.dxm - 1) * 1e4).toFixed(1) : null, hs: P.t1 ? Math.round((ev.t2 - P.t1) / 1000) : null, lag: ev.ft && P.t1 ? +((P.t1 - ev.ft) / 1000).toFixed(1) : null, dl: ev.dxt ? +((ev.t2 - ev.dxt) / 1000).toFixed(1) : null,
        rl: ev.side < 0 && !c.hk_sTr ? "hold" : c.hk_trm ? "1m" : "tick", ox: ev.sxp ?? null, os: ev.sxs ?? null, g: ev.grp ? 1 : 0 } : undefined }];
    this.led(this.S.hist[this.S.hist.length - 1]);      // 📒 sổ giao dịch đầy đủ (máy chủ giữ mãi, trang "Sổ lệnh" đọc)
    { const lag = this.S.hist[this.S.hist.length - 1].dx?.lag; if (lag > 6) { this.say(`⚠️ ${coin(ev.sym)}: bot thấy lệnh khớp chậm ${lag} giây (ngưỡng 6 giây) – cắt lỗ đuổi & giờ giữ tính trễ theo`, "warn"); this.note(`lag:${ev.id}`, 1, `${LTAG(ev.env)} · ⚠️ Bot thấy khớp chậm ${lag}s`, `${coin(ev.sym)}: sàn khớp lúc ${iso(ev.ft).slice(11, 19)} UTC, bot thấy sau ${lag} giây. Thường do mạng máy chủ chậm hoặc Binance trả chậm – xem nhật ký nếu lặp lại.`, `lv:${ev.id}`); } }
    const bps = P.ap ? ev.side * (px / P.ap - 1) * 1e4 : 0;
    this.say(`${pnl >= 0 ? "💰" : "🔻"} Đóng ${coin(ev.sym)} ${ev.side > 0 ? "Long" : "Short"} – ${{ TIME: "hết giờ giữ", SL: "cắt lỗ", TRAIL: "cắt lỗ đuổi (đã lời rồi trả lại)", PEAK: "ra ở đỉnh nhịp nảy", BE: "về hoà vốn (gia hạn)", EXT: "hết giờ gia hạn", MANUAL: "anh đóng tay", UX: "tới giá anh hẹn" }[why] || why}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT (${bps >= 0 ? "+" : ""}${(bps / 100).toFixed(2)}% giá; phí ${fee.toFixed(3)}${fund ? `, funding ${fund >= 0 ? "+" : ""}${fund.toFixed(3)}` : ""} USDT – ${src}) ${extra}`, pnl >= 0 ? "win" : "loss");
    this.note(`close:${ev.id}`, 2, `${LTAG(ev.env)} · ${pnl >= 0 ? "🟢" : "🔴"} ${coin(ev.sym)} ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT${tot0 > 0 ? ` (${pnl >= 0 ? "+" : ""}${(pnl / tot0 * 100).toFixed(2)}% tổng tài sản)` : ""}`, `${{ TIME: "Hết giờ giữ", SL: "Cắt lỗ", TRAIL: "Cắt lỗ đuổi", PEAK: "Ra ở đỉnh nhịp nảy", BE: "Về hoà vốn", EXT: "Hết giờ gia hạn", MANUAL: "Anh đóng tay" }[why] || why} · ${bps >= 0 ? "+" : ""}${(bps / 100).toFixed(2)}%\nVào ${+P.ap.toPrecision(8)} → ra ${+px.toPrecision(8)} · ${+P.q.toFixed(8)} ${coin(ev.sym)} (${(P.q * P.ap).toFixed(2)} USDT) · giữ ${Math.max(1, Math.round((Date.now() - (P.t1 || ev.t0)) / 60000))} phút\nLời gộp ${gp >= 0 ? "+" : ""}${gp.toFixed(3)} · phí −${Math.abs(fee).toFixed(3)}${fund ? ` · funding ${fund >= 0 ? "+" : ""}${fund.toFixed(3)}` : ""} · hôm nay ${this.S.day.pnl >= 0 ? "+" : ""}${this.S.day.pnl.toFixed(2)} USDT`, `lv:${ev.id}`);
    if (this.dayLoss(c)) { this.S.halt = `lỗ ${this.S.day.pnl.toFixed(2)} USDT hôm nay – ngừng mở mới tới hết ngày`; this.say(`⛔ ${this.S.halt}`, "stop"); this.dayEvent(`⛔ ${this.S.halt}`); this.note(`halt:${this.S.day.d}`, 3, "⛔ Tài khoản Binance thật: ngừng mở lệnh mới tới hết ngày", this.S.halt); }
    this.save();
  }
  // ---------------------------------------------------------------- kết quả theo ngày, tách riêng Demo / Thật
  dayAdd(ev, pnl, fee, px, why, at = Date.now()) {
    const env = ev.env, d = vnDay(at), E = ((this.S.days ||= {})[env] ||= {}), D = (E[d] ||= { n: 0, usd: 0, bps: 0, fees: 0, win: 0, by: {}, coins: {}, why: {}, ev: [] });
    const n0 = Math.max(1e-9, ev.pos.q * ev.pos.ap), bps = ev.pos.ap ? pnl / n0 * 1e4 : 0, coin = ev.sym.replace(/USDT$/, "");      // bps ròng: giá + phí + funding thật
    D.n++; D.usd += pnl; D.bps += bps; D.fees += fee; if (pnl > 0) D.win++; if (ev.fund) D.fund = +((D.fund || 0) + ev.fund).toFixed(4);
    const b = (D.by[ev.strat || "hook"] ||= { n: 0, usd: 0, win: 0 }); b.n++; b.usd += pnl; if (pnl > 0) b.win++;
    const k = (D.coins[coin] ||= [0, 0]); k[0]++; k[1] += pnl;
    const w = (D.why[why] ||= [0, 0]); w[0]++; w[1] += pnl;
    const T = (((this.S.dtr ||= {})[env] ||= {})[d] ||= []);
    if (T.length < 400) T.push([iso(at).slice(11, 16), coin + ":F", ev.side, ev.strat || "hook", +pnl.toFixed(3), +bps.toFixed(1), why, ev.lv.filter((l) => l.fq > 0).length || null, Math.round((at - (ev.pos.t1 || ev.t0)) / 1000)]);
  }
  dayEvent(m) { const env = this.env(), d = vnDay(Date.now()), E = ((this.S.days ||= {})[env] ||= {}), D = (E[d] ||= { n: 0, usd: 0, bps: 0, fees: 0, win: 0, by: {}, coins: {}, why: {}, ev: [] }); D.ev = [...(D.ev || []).slice(-9), [iso(Date.now()).slice(11, 16), String(m).slice(0, 160)]]; }
  daysOut(env) {
    const E = (this.S.days || {})[env] || {}, T = (this.S.dtr || {})[env] || {}, B = (this.S.bal || {})[env] || {};
    const ks = Object.keys(T).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 90))) delete T[k];
    for (const [d, b] of Object.entries(B)) { const D = (E[d] ||= { n: 0, usd: 0, bps: 0, fees: 0, win: 0, by: {}, coins: {}, why: {}, ev: [] }); D.eq0 = b[0]; D.eq1 = b[1]; }
    return { days: E, dtr: T, start: null, eq: this.st.env === env ? this.st.bal ?? null : null, at: iso(Date.now()) };
  }
  // sàn đang hạn chế 1 coin → bot tạm bỏ qua coin đó (6 giờ, gia hạn nếu sàn vẫn từ chối); "" = không hạn chế
  symNo(sym) {
    const S = this.S.symNo; if (!S) return "";
    const now = Date.now(); for (const k of Object.keys(S)) if (!(S[k]?.until > now)) delete S[k];
    const t = S[sym]; return t ? `sàn đang hạn chế ${coin(sym)} (${t.why}) – bot tạm bỏ qua coin này thêm ${Math.max(1, Math.round((t.until - now) / 60e3))} phút` : "";
  }
  err(what, e) {
    if (SYMNO.has(e?.code) && e.sym) {      // lỗi của riêng 1 coin: KHÔNG tính vào bộ đếm lỗi làm cả tài khoản ngừng mở mới
      const S = (this.S.symNo ||= {}), had = this.symNo(e.sym);
      S[e.sym] = { until: Date.now() + 6 * 3600e3, why: String(e.message).slice(0, 90) };
      if (!had) this.say(`⛔ ${what}: ${String(e.message).slice(0, 110)} – sàn đang hạn chế riêng ${coin(e.sym)}, bot bỏ qua coin này 6 giờ (không tính là lỗi tài khoản)`, "warn");
      this.save(); return;
    }
    // 💵 hết tiền trống khi MỞ lệnh: không tính là lỗi API. Đóng / huỷ / cắt lỗ mà gặp lỗi này thì vẫn xử lý như lỗi thường (đụng tới lệnh đang mở)
    if (NOMARG(e) && !/đóng|huỷ|cắt lỗ/i.test(what)) {
      this.st.avail = 0; this.mAt = 0;      // số nhớ đã cũ → coi như hết, mSync đọc lại ngay nhịp kế tiếp (vài giây) trả lại số thật; các lệnh cùng loạt không gửi lên để bị từ chối nữa
      this.say(`💵 ${what}: thiếu tiền trống (ký quỹ) – sàn không nhận lệnh này, bot bỏ qua và chạy tiếp (không tính là lỗi)`, "warn");
      if (/lệnh trên trang/i.test(what)) this.errNote(what, e); else this.lowNote(what);      // anh tự bấm → báo ngay như trước
      return;
    }
    this.S.errs++; this.say(`⚠️ ${what}: ${e.message}`, "stop");
    this.errNote(what, e);
    if (this.S.errs >= 5 && !this.S.halt) { this.S.halt = `${this.S.errs} lỗi API liên tiếp (gần nhất: ${e.message.slice(0, 80)}) – ngừng mở mới, lệnh đang mở vẫn được quản lý; bấm "Chạy lại" trên trang sau khi xử lý`; this.note(`err:${Date.now()}`, 3, "⚠️ Tài khoản Binance thật: tạm ngừng do lỗi", this.S.halt); }
  }
  // 💵 trừ tạm ký quỹ vừa dùng khỏi số tiền trống đang nhớ (sàn trả số mới sau vài giây) → loạt lệnh mở liền nhau không gửi quá số tiền thật có (26/12: 5 lần bị từ chối liên tiếp)
  availUse(m) { if (this.st.avail != null && m > 0) this.st.avail = +Math.max(0, this.st.avail - m).toFixed(2); }
  // 💵 báo điện thoại khi bot phải bỏ tín hiệu vì hết tiền trống – tối đa 1 lần / 6 giờ
  lowNote(what, now = Date.now()) {
    if (now - (this.S.lowAt || 0) < 6 * 3600e3) return false; this.S.lowAt = now; this.save();
    this.note(`low:${now}`, 2, `${LTAG(this.env())} · 💵 Hết tiền trống`, `Bot đang bỏ qua tín hiệu mới (${String(what).slice(0, 80)}) vì tiền đang nằm trong các lệnh đã mở. Bot vẫn chạy và quản lý lệnh đang mở; có tiền trống là tự vào lại.`, null, "#/bot/scalp"); return true;
  }
  // 🔔 lỗi KHÔNG im lặng (Jason 22/12): lỗi đụng tới lệnh (đặt / đóng / cắt lỗ / vào ngay / hẹn đóng) → báo ngay; lỗi quản lý, đọc dữ liệu → báo khi lặp lại lần 3 trong 10 phút
  //   (hết giờ chờ 1 lần rồi tự qua thì không làm phiền). Mỗi loại tối đa 1 lần / 30 phút. Mất mạng thì tin nằm chờ, có mạng lại là gửi.
  errNote(what, e, now = Date.now()) {
    const act = /đặt lệnh|đóng|mở |huỷ|cắt lỗ|vào ngay|chốt|Short|lệnh trên trang|open|exit/i.test(what) && !/đọc/i.test(what), key = act ? "act" : "io", E = (this._en ||= {}), x = (E[key] ||= { t: [], sent: 0 });
    x.t = [...x.t.filter((t) => now - t < 600e3), now]; if ((!act && x.t.length < 3) || now - x.sent < 1800e3 || this.env() !== "live") return false;
    x.sent = now; this.note(`en:${key}:${now}`, 3, `💰 TIỀN THẬT · ⚠️ ${act ? "Lỗi khi " + what : "Bot đang lỗi liên tục"}`, `${act ? "" : what + ": "}${String(e?.message || e).slice(0, 160)}${act ? " – kiểm tra lệnh trên app Binance" : ""}`, null, "#/bot/scalp"); return true;
  }
  // 🛑 đang ngừng mở lệnh vì lỗi / tụt vốn → nhắc mỗi 2 giờ tới khi anh bấm "Chạy lại" (ngừng do lỗ trong ngày thì tự hết, không nhắc)
  haltRemind(now = Date.now()) {
    if (!this.S.halt || /hôm nay/.test(this.S.halt) || !this.cfg().lv_on) { this.S.haltR = 0; return false; }
    if (!this.S.haltR) { this.S.haltR = now; return false; }
    if (now - this.S.haltR < 7200e3) return false;
    this.S.haltR = now; this.note(`haltr:${now}`, 3, "💰 TIỀN THẬT · 🛑 Vẫn đang ngừng mở lệnh mới", `${String(this.S.halt).slice(0, 160)}. Mở trang Bot rồi bấm "Chạy lại".`, null, "#/bot/scalp"); return true;
  }
  resume(at) { if (at && at !== this.S.resumeSeen) { this.S.resumeSeen = at; this.S.halt = null; this.S.errs = 0; if (this.st.bal > 0) (this.S.peak ||= {})[this.env()] = this.st.bal; this.say("Anh cho chạy lại tài khoản thật"); } }
  summary() {
    const c = this.cfg();
    const B = this.base(), full = B * c.hk_size / 100 / 2 >= 5.5 && B * c.hk_mkS / 100 >= 5.5;
    const FX = this.fx2 || {};
    return { on: !!c.lv_on, ready: this.enabled(), env: this.env(), st: this.st, fast: { uds: !!FX.udsOk, ws: !!FX.apiOk, bt: Object.keys(FX.bt || {}).length, rtt: FX.rtt != null ? Math.round(FX.rtt) : null, ping: FX.ping ?? null }, size: { base: +B.toFixed(2), mode: this.env() !== "live" || full ? "pct" : B * 0.25 >= 16.5 ? "min3" : B * 0.25 >= 11 ? "min2" : "min1", dayLim: +(B * c.lv_daily / 100).toFixed(2) }, halt: this.S.halt, day: { d: this.S.day.d, pnl: +this.S.day.pnl.toFixed(2) },
      risk: (() => { const r = this.riskNow(); return { B: +r.B.toFixed(2), N: +r.N.toFixed(2), M: +r.M.toFixed(2), W: +r.W.toFixed(2), lim: RISK, peak: this.S.peak?.[this.env()] || null }; })(),
      qp: { on: Object.fromEntries(["ou", "rsi2", "fund", "orb", "vwap", "liq", "sec"].map((k) => [k, !!this.cfg()["lq_" + k]])), sz: this.cfg().lq_sz, max: this.cfg().lq_max,
        open: this.qOpen().map((p) => { let u = 0; for (const L of p.legs) { const m = this.qmid(L.sym) || L.ap; u += L.side * L.q * (m - L.ap); } return { id: p.id, ux: p.ux || null, keep: p.keep ? 1 : 0, xm: p.xm || null, xs: p.xs || null, x0: p.x0 || null, pid: p.pid, k: p.k, lab: p.lab || null, name: p.name, legs: p.legs.map((L) => ({ sym: L.sym, side: L.side, q: L.q, ap: L.ap, stop: L.stop?.px || null, m: this.qmid(L.sym) || null })), nosl: p.nosl ? 1 : 0, N: p.N, upnl: +u.toFixed(4), xN: +p.legs.reduce((a, L) => a + L.q * (this.qmid(L.sym) || L.ap), 0).toFixed(4), t0: iso(p.t0), exp: iso(p.exp), why: p.why, fees: +(p.feeA ?? p.fees).toFixed(4), fund: p.fundA ?? null }; }) },
      swp: { on: !!this.cfg().sw_lv_pump, onl: !!this.cfg().sw_lv_list, sz: this.cfg().sw_lv_sz, max: this.cfg().sw_lv_max, open: this.swOpen().map((p) => { const m = this.core.sw?.px?.[p.sym]?.m || p.ap; return { id: p.id, k: p.k || "pump", ux: p.ux || null, keep: p.keep ? 1 : 0, xm: p.xm || null, xs: p.xs || null, x0: p.x0 || null, sym: p.sym, q: p.q, ap: p.ap, N: p.N, m, upnl: +(-p.q * (m - p.ap)).toFixed(4), t0: iso(p.t0), exp: iso(p.exp), why: p.why, fees: +(p.feeA ?? p.fees ?? 0).toFixed(4), fund: p.fundA ?? null }; }) },
      totE: Object.fromEntries(Object.entries(this.S.totE || {}).map(([k, T]) => [k, { ...T, pnl: +T.pnl.toFixed(2), fees: +T.fees.toFixed(2) }])),
      dayE: Object.fromEntries(Object.entries(this.S.dayE || {}).map(([k, D]) => [k, { d: vnDay(Date.now()), pnl: D.d === vnDay(Date.now()) ? +D.pnl.toFixed(2) : 0 }])),      // sang ngày mới chưa có lệnh đóng → 0, không hiện lời ngày cũ tot: { ...this.S.tot, pnl: +this.S.tot.pnl.toFixed(2), fees: +this.S.tot.fees.toFixed(2) },
      ev: this.active().map((e) => ({ id: e.id, m: this.mark(e.k) || null, ux: e.ux || null, keep: e.keep ? 1 : 0, xm: e.xm || null, npk: e.npk ? 1 : 0, xu: e.xu || null, xs: e.xs || null, x0: e.x0 || null, k: e.k, R: e.R, c0: e.c0, fees: +(e.feeA ?? e.fees ?? 0).toFixed(4), fund: e.fundA ?? null, prp: e.prp ? +e.prp.toFixed(4) : 0, sym: e.sym, side: e.side, t0: iso(e.t0), exp: iso(e.exp), lv: e.lv.map((l) => ({ px: l.px, q: l.q, st: l.st, fq: l.fq })), pos: e.pos, stop: e.stop?.px || null, stopKind: e.stop?.kind || null, hold: e.hold })),
      hist: this.S.hist.slice(-80), log: this.S.log.slice(-200), miss: (this.S.miss || []).slice(-40), eqH: Object.fromEntries(Object.entries(this.S.eqH || {}).map(([k, H]) => [k, H.slice(-2016)])), wal: this.S.wal || null, man: this.S.man || null, xl: this.S.xl?.[this.env()] || null, cres: (this.S.cres || []).slice(-15), bday: (({ chk, ...b }) => b)(this.S.bday?.[this.env()] || {}), mh: Object.values(this.S.mh?.[this.env()]?.L || {}).slice(-150), walH: Object.fromEntries(Object.entries(this.S.walH || {}).map(([k, H]) => [k, H.slice(-720)])),
      eqHr: Object.fromEntries(Object.entries(this.S.eqHr || {}).map(([k, H]) => [k, H.slice(-24 * 45)])), eqDay: this.S.eqDay || {}, flow: Object.fromEntries(Object.entries(this.S.flow || {}).map(([k, F]) => [k, F.L.slice(-300)])) };
  }
}
