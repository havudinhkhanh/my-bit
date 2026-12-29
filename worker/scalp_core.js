// BOT LƯỚT GIÂY (scalping) – bản quét TOÀN THỊ TRƯỜNG: mọi cặp USDT spot + mọi hợp đồng vĩnh cửu USDT (futures),
// chạy liên tục trên Cloudflare Durable Object, nghe sổ lệnh + khớp lệnh qua WebSocket, đánh giá lại MỖI GIÂY trên mọi thị trường,
// rồi CHỈ chọn những cơ hội mà lợi thế đo được lớn hơn phí. Sàn thử: tiền giả, giá & khớp lệnh thật, phí theo mức anh nhập (mặc định phí Binance thường).
//
// Ý tưởng:
//   - Mỗi giây, mỗi thị trường: tín hiệu s = 0,4 × dòng lệnh chủ động 5 giây + 0,3 × lệch sổ lệnh + 0,3 × đà giá 5 giây (chuẩn hoá theo biến động).
//   - Bộ học GỘP theo nhóm (futures/spot × 4 hạng thanh khoản): đo giá đi bao nhiêu sau 2/5/15/30/60 giây theo hướng tín hiệu, tính bằng
//     ĐƠN VỊ BIẾN ĐỘNG của chính coin đó (để coin to/nhỏ học chung được). Kỳ vọng của một coin = kỳ vọng nhóm × biến động coin,
//     co dần về số liệu riêng của coin khi coin đó có đủ mẫu.
//   - Chi phí khứ hồi: taker = 2 × phí taker + chênh lệch mua/bán; maker = phí maker + phí taker. Spot phí cao hơn futures và chỉ được Long.
//   - Mỗi giây gom các ứng viên đạt chuẩn trên TOÀN thị trường, chỉ vào TỐI ĐA 1 lệnh tốt nhất (không phải giây nào cũng vào),
//     giới hạn số vị thế mở, số lệnh/giờ, nghỉ sau khi đóng lệnh trên cùng coin.
//   - Cầu dao: lỗ trong ngày, 50 lệnh gần nhất ròng âm → nghỉ 30 phút + nâng ngưỡng, chênh lệch quá rộng, sát giờ funding.
// Nguồn dữ liệu: trên Cloudflare – futures Bybit → OKX, spot Binance → OKX → Bybit (Binance futures chặn máy chủ Cloudflare);
//                trên máy chủ riêng (VPS) – Binance futures + Binance spot trực tiếp, các sàn khác dự phòng.
// File này là LÕI dùng chung: Cloudflare Durable Object (worker/scalp.js) và chương trình chạy trên VPS (scalper/runner.mjs)
// đều tạo ScalpCore với bộ I/O riêng: io = { kv, readCfg(uid), writeState(uid, out), openWS(url), where: "cf" | "vps", ord }.

import { SwingLab } from "./swing.js";
import { QuantLab, QS } from "./quant.js";
import { LabPort } from "./labx.js";

export const SCALP_DEF = { enabled: false, capital: 1000, fut: true, spot: true, min_vol: 2, max_mk: 800, lev: 5, risk: 0.25, max_pos: 6, mode: "taker",
  fee_m: 0.02, fee_t: 0.05, fee_ms: 0.1, fee_ts: 0.1, min_net: 1.0, k: 1.3, min_n: 300, warm: 60, hmax: 60, cool: 20, sh_min: 30, day_target: 2, day_lock: true, daily_stop: 3, max_h: 120, spread_max: 10, max_side: 3, burst: 4, bx_mode: "auto", bx_z: 4, bx_r: 30, bx_min: 30,
  // 🪝 BẮT RÂU SẬP (đã kiểm chứng trên nến 1 phút Binance futures 7–10/2026, xem research/round3.py): cú sốc 1 phút ≥ hk_r bps & ≥ hk_z lần độ lệch chuẩn 60 phút
  // & khối lượng ≥ hk_v lần trung vị → đặt 2 lệnh chờ ngược chiều sâu thêm hk_d1 / hk_d2 lần độ lớn cú sốc, chờ hk_w phút, giữ hk_h phút rồi đóng.
  sec_on: true, lv_hk: true, lq_sec: false, hk_on: true, hk_size: 5, hk_z: 4, hk_r: 300, hk_v: 8, hk_d1: 1.25, hk_d2: 1.5, hk_ad: false, hk_adH: 12, hk_adD1: 0.75, hk_adD2: 1.0, hk_w: 8, hk_h: 60, hk_stop: 35, hk_max: 6, hk_spot: false, hk_f6: 6, hk_knife: 10, hk_r15: 100, hk_r15L: false, hk_fund: 50, hk_rev: 3,
  // VÀO NGAY (vòng 8, research/round8.py + r8_analyze.py, 01/2025–10/2026, ~900 mã): cú SẬP xảy ra khi 15 phút trước giá đã giảm ≥ hk_mk15 bps (xả tháo chạy)
  // → mua ngay bằng lệnh thị trường (hk_mkS % tài sản), song song 2 lệnh chờ sâu như cũ. Long TB +119 bps/lệnh sau phí taker + trượt, thắng 73%, 2025 +111 / 2026 +128.
  hk_mk: true, hk_mk15: 300, hk_mkS: 2,
  // CẮT LỖ ĐUỔI (vòng 6 + r7_port, 01/2025–09/2026, research/hook_monthly.md): lệnh đã lời ≥ hk_tra bps thì đóng khi giá trả lại hk_trg bps từ đỉnh lời
  // (vẫn tối đa hk_h phút). Danh mục thật: lời +34,9% → +60,9%, sụt tối đa 14,1% → 5,0%, thắng 63% → 88%. hk_tra = 0 → tắt (giữ đủ giờ như cũ).
  hk_tra: 150, hk_trg: 100,
  // VÒNG 19 (12/11/2026, research/r19_result.md – 4.959 chân chạy lại theo TỪNG GIAO DỊCH THẬT, Jason duyệt):
  // hk_trm = 1: cắt lỗ đuổi chỉ xét ở giá cuối mỗi phút (nến phút đóng) – xét từng nhịp bị nhịp giật đẩy ra sớm: +48 bps/chân, danh mục +19% → +49% (trượt 10 bps).
  // hk_gmax: tối đa lần bắt "cả nhóm sập" (≥ 10% coin cùng sập ≥ 1% trong phút đó, hoặc ≥ 2 coin khác cùng sốc trong 2 phút) đang mở cùng lúc.
  //   Đêm 10–11/10/2025 cả 9 chỗ vào trong 4 phút rồi cùng lỗ; giới hạn 5 → +42%, sụt tối đa 17,5%, ngày tệ nhất −5,6%. 0 = không giới hạn.
  hk_trm: 1, hk_gmax: 5,
  // VÒNG 60 (29/12/2026, research/r60_note.md – 27.529 cú sốc 01/2023–12/2026 theo từng giao dịch thật; Jason duyệt cho CẢ sàn thử lẫn Binance thật 29/12):
  // lệnh SHORT của Bắt râu (cú vọt) hầu như không có lợi thế khi đuổi lời → hk_sTr = 0: Short không cắt lỗ đuổi, giữ đủ hk_h phút (vẫn còn luật đỉnh nhịp nảy phút 40, cắt lỗ thảm hoạ);
  // hk_sSz: cỡ mỗi lần bắt Short = % so với Long. Danh mục 4 năm +77% → +112%, sụt tối đa 16,0% → 13,7%. Long giữ nguyên. hk_sTr = 1 & hk_sSz = 100 → như trước 29/12.
  hk_sTr: 0, hk_sSz: 50,
  // 🧪 CHỈ SÀN THỬ (11/2026, vòng 15 & 16 – research/r15_result.md, r16_result.md). Tài khoản Binance không dùng 2 mục này cho tới khi Jason quyết định.
  // hk_u40: lệnh còn LỖ từ phút hk_u40 → ra ở đỉnh nhịp nảy kế tiếp (đạo hàm bậc 1 của đường lời/lỗ từng phút vừa đổi từ dương sang ≤ 0, đạo hàm bậc 2 < 0;
  //         khớp parabol trượt hk_uw phút) thay vì chờ hết giờ. Kiểm chứng 22 tháng: +154% so với +146%, sụt 9,2% so với 9,4%. 0 = tắt.
  // hk_ag:  nến sốc có ≥ hk_ag % khối lượng là lệnh CHỦ ĐỘNG cùng chiều cú sốc (bán tháo) → cỡ lệnh Long × hk_agX. Kiểm chứng: nhóm này TB +162 / +336 bps
  //         ở 2 nửa thời gian (các nhóm khác +62…+150), thắng 95–96%; cỡ ×2: +228% so với +141%, sụt như cũ, ngày tệ nhất −5,2% so với −3,3%. 0 = tắt.
  // hk_ub:  luật đỉnh nhịp nảy CHỈ bán khi giá đã bật ≥ hk_ub bps từ đáy lỗ của lệnh (chưa bật đủ → giữ tới hết giờ). Vòng 21 (02/2025–11/2026, ~3.270 lệnh):
  //         3% → +156,8% so với +152,1%, sụt 9,0% so với 9,2%; mọi ngưỡng 2–10% đều nhỉnh hơn. Jason duyệt 25/11/2026 sau lệnh MON bị bán khi mới nảy 0,2%. 0 = như cũ.
  hk_u40: 40, hk_uw: 9, hk_ub: 300, hk_ag: 72.5, hk_agX: 2,
  // 💰 công tắc áp 2 mục trên cho TÀI KHOẢN BINANCE (mặc định TẮT – chỉ Jason bật): lv_u40 = ra ở đỉnh nhịp nảy · lv_ag = tăng cỡ lệnh khi bán tháo chủ động
  lv_u40: false, lv_ag: false,
  // 🛡️ LƯỚI AN TOÀN LỆNH TAY (Jason duyệt 15/12/2026, mặc định TẮT – chỉ Jason bật): lệnh tay SHORT mở SAU khi bật mà sau 60 giây chưa có cắt lỗ nào
  //    → máy chủ riêng đặt 1 lệnh cắt lỗ trên sàn ở giá vào × (1 + lv_mslP %). Chi tiết & các trường hợp không đụng: scalper/live.mjs → mSafe.
  //    Mức lv_mslP CHƯA có kiểm chứng – chọn bằng bảng "Nếu lệnh tay Short có cắt lỗ" ở trang Kết quả (mức lỗ sâu nhất thật của từng lệnh tay).
  lv_msl: false, lv_mslP: 50,
  // 🔬 cắt lỗ thảm hoạ cho lệnh Phòng thử nghiệm trên Binance (% giá đi ngược so với giá vào; 0 = không đặt – lỗ tối đa = ký quỹ cô lập). Mặc định 20 = như trước 19/12/2026
  lx_dsl: 20,
  // 🏅 số coin tối đa mỗi phương pháp danh mục theo ngày (xếp theo |tỉ trọng|) – 0 = mọi coin như trước 19/12/2026
  lx_topk: 0,
  // 🔔 nhắc lệnh tay nguy hiểm (chỉ thông báo): lỗ ≥ L% ký quỹ · cách thanh lý < Q% · giữ quá H giờ · ☀️ bản tin sáng 8 giờ – mặc định bật
  lv_mal: true, lv_malL: 40, lv_malQ: 15, lv_malH: 48, lv_mb: true,
  // 💵 TÀI KHOẢN BINANCE THẬT (chỉ máy chủ riêng, chỉ Bắt râu sập): khoá nằm trong scalper/.env trên máy chủ – xem scalper/live.mjs
  lv_on: false, lv_env: "demo", lv_cap: 100, lv_all: false, lv_lev: 2, lv_daily: 10, lv_daily_on: true, lv_small: "near", sw_lv_pump: false, sw_lv_list: false, sw_lv_sz: 5, sw_lv_max: 2,
  // 📐 ĐỊNH LƯỢNG (worker/quant.js): q_on = cả nhóm trên sàn thử; q_<k> = từng phương pháp trên sàn thử (mặc định bật);
  // lq_<k> = đánh bằng tiền thật / Demo (mặc định TẮT), lq_sz % vốn mỗi lệnh, lq_max lệnh cùng lúc mỗi phương pháp
  q_on: true, q_ou: true, q_rsi2: true, q_fund: true, q_orb: true, q_vwap: true, q_liq: true,
  lq_ou: false, lq_rsi2: false, lq_fund: false, lq_orb: false, lq_vwap: false, lq_liq: false, lq_sz: 5, lq_max: 2 };
const HS = [2, 5, 15, 30, 60, 120, 180, 240, 300, 450, 600, 900];      // các mốc thời gian giữ (giây) bộ học đo – giữ tối đa tới 15 phút
const NB = 6, BW = 0.15, N0 = 150;
const TIERS = [500, 50, 5];                  // triệu USD khối lượng 24h: ≥500 → hạng 0, ≥50 → 1, ≥5 → 2, còn lại 3
const STABLE = new Set(["USDC", "USDT", "FDUSD", "TUSD", "DAI", "USDE", "USDD", "PYUSD", "BUSD", "EUR", "EURI", "AEUR", "USD1", "USDP", "USTC", "RLUSD", "XUSD", "BFUSD", "USDS", "GUSD"]);
const iso = (t) => new Date(t).toISOString().slice(0, 23);
const vnDay = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r2 = (x, d = 2) => (Number.isFinite(x) ? +x.toFixed(d) : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (url) => fetch(url, { signal: AbortSignal.timeout(15000) });   // REST: không bao giờ chờ quá 15 giây (tránh treo cả vòng lặp)
const tierOf = (qv) => (qv >= TIERS[0] ? 0 : qv >= TIERS[1] ? 1 : qv >= TIERS[2] ? 2 : 3);
const newCell = () => Array.from({ length: NB }, () => HS.map(() => [0, 0, 0]));
// BỐI CẢNH: tín hiệu thuận (T) / ngược (N) xu hướng 15 phút của chính coin, hoặc coin đang đi ngang (0);
// cùng chiều (+) / ngược chiều (−) BTC 5 phút. Bảng học gộp được tách theo nhóm thanh khoản × bối cảnh → "mua thuận trend" và
// "bắt đáy ngược trend" học riêng, không lấy trung bình lẫn nhau.
const CTX = ["T+", "T-", "0+", "0-", "N+", "N-"];
export const CTX_VI = { T: "thuận xu hướng 15 phút", 0: "coin đi ngang 15 phút", N: "ngược xu hướng 15 phút", "+": "BTC cùng chiều / đi ngang", "-": "ngược chiều BTC 5 phút" };
const ZT = 0.5;
// VÙNG GIÁ kiểu SMC trong biên 60 phút (so với hướng tín hiệu): W = vừa quét thanh khoản phía ngược lại rồi quay đầu (sweep),
// A = đúng vùng (mua vùng rẻ / bán vùng đắt), M = giữa biên, B = sai vùng (mua đắt / bán rẻ), X = đang phá biên theo hướng tín hiệu, ? = chưa đủ 30 phút giá
// nhãn dễ đọc cho một loại tình huống, ví dụ "T|F1T+A|15" → "Taker · Futures hạng 1 · thuận xu hướng 15 phút · BTC cùng chiều / đi ngang · vùng giá tốt · giữ 15s"
const keyVI = (k) => { const [m, g, h] = String(k).split("|"); const p = [(m[0] === "M" ? "Maker" : "Taker") + (m[1] === "D" ? " thoát linh hoạt" : ""), g === "*" ? "mọi thị trường" : `${g[0] === "F" ? "Futures" : "Spot"} hạng ${g[1]}`];
  if (g.length >= 4) p.push(CTX_VI[g[2]], CTX_VI[g[3]]); if (g.length >= 5) p.push(ZONE_VI[g[4]]); p.push(`giữ ${h}s`); return p.filter(Boolean).join(" · "); };
export const ZONE_VI = { W: "vừa quét thanh khoản rồi quay đầu", A: "vùng giá tốt (mua rẻ / bán đắt)", M: "giữa biên 60 phút", B: "vùng giá xấu (mua đắt / bán rẻ)", X: "đang phá biên 60 phút", "?": "chưa đủ 30 phút giá" };
// KIỂM NGHIỆM BẰNG LỆNH ẢO: mỗi cơ hội đạt chuẩn ở tầng 1 được đánh thử ảo (cả taker lẫn maker, đúng phí, đúng cắt lỗ/chốt lời/hết giờ).
// Chỉ khi lệnh ảo của đúng loại tình huống đó có lời ròng (đã trừ sai số) thì mới vào lệnh thật. Trung bình trượt ~300 kết quả gần nhất → nhớ lâu nhưng vẫn theo kịp thị trường.
const SHW = 300, SH_MAX = 5000, SH_GAP = 15000, EP = 600e3, SHW_EP = 120;   // EP: lệnh ảo trong cùng 10 phút gộp thành 1 "đợt" (chúng chạy cùng nhau – không phải 30 bằng chứng độc lập)                               // |giá đi 15 phút| ≥ 0,5 lần dao động kỳ vọng → coi là có xu hướng
// BỘ NHỚ HỌC (dùng lại được cho bot khác / máy khác / lúc giao dịch thật): chỉ nạp khi cùng "lược đồ" – cùng mốc giữ, cách chia ô, hạng, bối cảnh, công thức tín hiệu
export const BRAIN_SCH = JSON.stringify({ v: 3, HS: [2, 5, 15, 30, 60, 120, 180, 240, 300, 450, 600, 900], NB: 6, BW: 0.15, TIERS: [500, 50, 5], ctx: "t15z0.5|b5z0.5", sig: "0.4tfi5+0.3obi5lv+0.3mz5", z: "fwd/(vol60*sqrt(h))" });
// bộ nhớ học bản cũ dùng được nếu chỉ khác ở chỗ có ít mốc giữ hơn (mốc mới thêm vào cuối → bảng cũ được thêm cột trống)
const schOK = (sch) => { if (sch === BRAIN_SCH) return true; try { const a = JSON.parse(sch), b = JSON.parse(BRAIN_SCH); const { HS: ha, ...ra } = a, { HS: hb, ...rb } = b; return JSON.stringify(ra) === JSON.stringify(rb) && ha.every((h, i) => hb[i] === h); } catch (e) { return false; } };
const fit = (L, w) => { for (const row of L) while (row.length < HS.length) row.push(Array(w).fill(0)); return L; };   // bảng học cũ ít mốc hơn → thêm cột trống

// Nâng cấp thiết lập đã lưu lên bản kiểm chứng vòng 5 (research/round5.py + r5_analyze.py, 01/2025–10/2026, ~900 mã): chờ khớp ≤ 8 phút, khối lượng ≥ 8×, bỏ "xả sau bơm" 15 phút.
// Chỉ chạy 1 lần cho thiết lập cũ (chưa có hk_rev) – sau đó anh chỉnh gì bot giữ nguyên.
export function hkMigrate(c) {
  c = { ...(c || {}) };
  if (!(+c.hk_rev >= 2)) { c.hk_v = Math.max(+c.hk_v || 8, 8); c.hk_w = Math.min(+c.hk_w || 8, 8); if (c.hk_r15 == null) c.hk_r15 = 100; c.hk_rev = 2; }
  // vòng 8 (research/r8_port.py, mô phỏng danh mục tối đa 8 lần bắt, dừng ngày 3%): chờ nông hơn 1,25× + 1,5× (thay 1,5× + 2×) + mua ngay cú sập sau 15 phút đã giảm ≥ 3%
  // → 3,8 → 7,3 lệnh/ngày, lời 22 tháng +65% → +106%, sụt tối đa 19% → 21%. Chỉ đổi khi anh chưa tự chỉnh 2 mức chờ.
  if (!(+c.hk_rev >= 3)) { if (+c.hk_d1 === 1.5 && +c.hk_d2 === 2) { c.hk_d1 = 1.25; c.hk_d2 = 1.5; } c.hk_rev = 3; }
  return c;
}
function norm(c) {
  c = { ...SCALP_DEF, ...hkMigrate(c) };
  const n = (k, a, b) => (c[k] = clamp(Number.isFinite(+c[k]) ? +c[k] : SCALP_DEF[k], a, b));
  n("capital", 50, 1e7); n("min_vol", 0, 1e4); n("max_mk", 10, 1200); n("lev", 1, 20); n("risk", 0.02, 1); n("max_pos", 1, 30);
  n("fee_m", -0.02, 0.3); n("fee_t", 0, 0.3); n("fee_ms", -0.02, 0.5); n("fee_ts", 0, 0.5); n("min_net", 0, 50); n("k", 1, 5); n("min_n", 50, 20000);
  n("hmax", 2, 1800); n("warm", 0, 1440); n("sh_min", 10, 1000); n("day_target", 0, 50); n("cool", 0, 600); n("daily_stop", 0.5, 20); n("max_h", 1, 2000); n("spread_max", 0.2, 100);
  c.mode = ["maker", "taker", "auto"].includes(c.mode) ? c.mode : "auto"; c.day_lock = c.day_lock !== false; c.fut = c.fut !== false; c.spot = c.spot !== false;
  c.where = c.where === "vps" ? "vps" : "cf";
  n("max_side", 1, 30); n("bx_z", 2, 20); n("bx_r", 5, 500); n("bx_min", 10, 500); c.bx_mode = ["auto", "on", "off"].includes(c.bx_mode) ? c.bx_mode : "auto"; n("burst", 1, 60); n("hk_f6", 0, 48); n("hk_r15", 0, 5000); n("hk_fund", 0, 1000); n("hk_knife", 0, 100); n("hk_size", 0.5, 50); n("hk_z", 2, 30); n("hk_r", 50, 5000); n("hk_v", 1, 50); n("hk_d1", 0, 5); n("hk_d2", 0, 5); n("hk_mk15", 50, 5000); n("hk_mkS", 0, 20); n("hk_w", 1, 120); n("hk_h", 1, 600); n("hk_stop", 0, 95); n("hk_max", 1, 30); n("hk_tra", 0, 5000); n("hk_trg", 10, 5000); n("hk_gmax", 0, 30); n("hk_sSz", 10, 100); c.hk_sTr = c.hk_sTr === 1 || c.hk_sTr === true ? 1 : 0; c.hk_trm = c.hk_trm === 0 || c.hk_trm === false ? 0 : 1; n("hk_u40", 0, 600); n("hk_uw", 5, 15); n("hk_ub", 0, 3000); if (c.hk_ag > 0 && c.hk_ag <= 1) c.hk_ag *= 100; if (c.hk_ag > 0 && c.hk_ag <= 1) c.hk_ag *= 100; n("hk_ag", 0, 100);      /* bản lưu cũ dùng tỷ lệ 0–1 → % */ n("hk_agX", 1, 3);
  c.hk_ad = !!c.hk_ad; n("hk_adH", 0, 23); n("hk_adD1", 0, 4); n("hk_adD2", 0, 4); c.hk_on = c.hk_on !== false; c.sec_on = c.sec_on !== false; c.lv_hk = c.lv_hk !== false; c.lq_sec = !!c.lq_sec; c.hk_spot = !!c.hk_spot; c.hk_r15L = !!c.hk_r15L; c.hk_mk = c.hk_mk !== false;
  n("lv_cap", 10, 1e7); n("lv_lev", 1, 5); n("lv_daily", 1, 50); c.lv_daily_on = c.lv_daily_on !== false; c.lv_on = !!c.lv_on; c.lv_all = !!c.lv_all; c.lv_u40 = !!c.lv_u40; c.lv_ag = !!c.lv_ag; c.lv_msl = !!c.lv_msl; n("lv_mslP", 5, 95); n("lx_dsl", 0, 50); n("lx_topk", 0, 10); n("lv_malL", 10, 95); n("lv_malQ", 3, 50); n("lv_malH", 1, 720); c.lv_mal = c.lv_mal !== false; c.lv_mb = c.lv_mb !== false; c.sw_lv_pump = !!c.sw_lv_pump; c.sw_lv_list = !!c.sw_lv_list; n("sw_lv_sz", 1, 25); n("sw_lv_max", 1, 5); c.lv_env = c.lv_env === "live" ? "live" : "demo"; c.lv_small = c.lv_small === "far" ? "far" : "near";
  c.q_on = c.q_on !== false; for (const k of ["ou", "rsi2", "fund", "orb", "vwap", "liq"]) { c["q_" + k] = c["q_" + k] !== false; c["lq_" + k] = !!c["lq_" + k]; } n("lq_sz", 1, 25); n("lq_max", 1, 5); for (const k of ["qx", "swx", "lx"]) c[k] = c[k] && typeof c[k] === "object" && !Array.isArray(c[k]) ? c[k] : {};      // tham số từng phương pháp thử nghiệm (kiểm tra ở quant.js / swing.js)
  if (!c.fut && !c.spot) c.fut = true;
  return pzApply(c);
}
// ⏸ TẠM DỪNG do anh chọn trên trang (pz_until = mốc ms): không mở lệnh MỚI ở mọi phương pháp, cả sàn thử lẫn Binance thật;
//    lệnh đang mở vẫn được quản lý & đóng theo luật; lệnh tay vẫn đặt được. Hết giờ tự chạy lại (không cần bấm).
//    (trang API /api/scalp-runner cũng áp đúng hàm này trước khi gửi thiết lập cho máy chủ riêng → có hiệu lực cả khi máy chủ chưa cập nhật mã)
export function pzApply(c) {
  if (!c || !(+c.pz_until > Date.now())) return c;
  c.pz_on = true; c.hk_on = false; c.sec_on = false; c.q_on = false; c.lv_hk = false; c.lq_sec = false; c.sw_lv_pump = false; c.sw_lv_list = false;
  for (const k of ["ou", "rsi2", "fund", "orb", "vwap", "liq"]) c["lq_" + k] = false;
  return c;
}
const DEP = 100;      // mỗi lần nạp thêm tiền ảo (USDT)
function newState(c, now) {
  return { v: 2, start: c.capital, cash: c.capital, peak: c.capital, day: { d: vnDay(now), eq0: c.capital }, pos: {}, ord: {}, hk: {}, hkc: {}, byS: {}, trades: [], LP: {}, eq: [], log: [], seq: 1,
    pause: null, kadd: 0, cool: {}, stats: { n: 0, gross: 0, fees: 0, net: 0, win: 0 }, by: { F: { n: 0, net: 0, fees: 0, win: 0 }, S: { n: 0, net: 0, fees: 0, win: 0 } },
    created: iso(now), reset_seen: c.reset_at || null };
}

// ---------------------------------------------------------------- nguồn dữ liệu: danh sách thị trường (REST) + luồng giá (WebSocket)
// mã nội bộ: "BTC:F" = hợp đồng vĩnh cửu BTC/USDT, "BTC:S" = spot BTC/USDT
const SRC = {
  okx: {
    async universe(t) {
      const it = t === "F" ? "SWAP" : "SPOT";
      const [ri, rt] = await Promise.all([get(`https://www.okx.com/api/v5/public/instruments?instType=${it}`), get(`https://www.okx.com/api/v5/market/tickers?instType=${it}`)]);
      if (!ri.ok || !rt.ok) throw new Error(`HTTP ${ri.status}/${rt.status}`);
      const I = (await ri.json()).data || [], T = new Map(((await rt.json()).data || []).map((x) => [x.instId, x]));
      const out = [];
      for (const x of I) {
        if (x.state !== "live") continue;
        if (t === "F" && !(x.settleCcy === "USDT" && x.ctType === "linear")) continue;
        if (t === "S" && x.quoteCcy !== "USDT") continue;
        const base = t === "F" ? x.ctValCcy || x.uly?.split("-")[0] : x.baseCcy, tk = T.get(x.instId); if (!base || !tk) continue;
        const last = +tk.last, qv = t === "F" ? +tk.volCcy24h * last : +tk.volCcy24h;
        out.push({ id: `${base}:${t}`, sym: x.instId, ct: t === "F" ? +x.ctVal || 1 : 1, qv: qv / 1e6 });
      }
      return out;
    },
    url: () => "wss://ws.okx.com:8443/ws/v5/public",
    subs: (t, L) => { const a = L.flatMap((m) => [{ channel: "tickers", instId: m.sym }, { channel: "trades", instId: m.sym }]), out = []; for (let i = 0; i < a.length; i += 150) out.push(JSON.stringify({ op: "subscribe", args: a.slice(i, i + 150) })); return out; },
    ping: "ping",
    parse(m, F, on) {
      const a = m.arg; if (!a || !m.data) return;
      const mk = F.bySym.get(a.instId); if (!mk) return;
      if (a.channel === "trades") { for (const q of m.data) on.trade(mk, +q.px, +q.sz * mk.ct, q.side === "buy" ? 1 : -1); return; }
      for (const b of m.data) {
        on.book(mk, +b.bidPx, +b.bidSz * mk.ct, +b.askPx, +b.askSz * mk.ct);
        if (b.volCcy24h) mk.qv = (F.t === "F" ? +b.volCcy24h * +b.last : +b.volCcy24h) / 1e6;
      }
    },
  },
  bybit: {
    async universe(t) {
      const r = await get(`https://api.bybit.com/v5/market/tickers?category=${t === "F" ? "linear" : "spot"}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const L = (await r.json()).result?.list || [], out = [];
      for (const x of L) {
        if (!/^[A-Z0-9]+USDT$/.test(x.symbol)) continue;
        out.push({ id: `${x.symbol.replace(/USDT$/, "")}:${t}`, sym: x.symbol, ct: 1, qv: +x.turnover24h / 1e6 });
      }
      return out;
    },
    // tỉ lệ funding sắp chốt của mọi hợp đồng: { sym: { r, next } } (r = số thập phân, next = ms)
    async fund() {
      const r = await get("https://api.bybit.com/v5/market/tickers?category=linear"); if (!r.ok) return null;
      const o = {}; for (const x of (await r.json()).result?.list || []) if (x.fundingRate !== "" && +x.nextFundingTime > 0) o[x.symbol] = { r: +x.fundingRate, next: +x.nextFundingTime };
      return o;
    },
    url: (t) => `wss://stream.bybit.com/v5/public/${t === "F" ? "linear" : "spot"}`,
    subs: (t, L) => { const a = L.flatMap((m) => [t === "F" ? `tickers.${m.sym}` : `orderbook.1.${m.sym}`, `publicTrade.${m.sym}`]), n = t === "F" ? 100 : 10, out = []; for (let i = 0; i < a.length; i += n) out.push(JSON.stringify({ op: "subscribe", args: a.slice(i, i + n) })); return out; },
    ping: JSON.stringify({ op: "ping" }),
    parse(m, F, on) {
      if (!m.topic || !m.data) return;
      if (m.topic.startsWith("publicTrade")) { for (const q of m.data) { const mk = F.bySym.get(q.s); if (mk) on.trade(mk, +q.p, +q.v, q.S === "Buy" ? 1 : -1); } return; }
      const d = m.data, mk = F.bySym.get(d.s || d.symbol); if (!mk) return;
      if (m.topic.startsWith("tickers")) on.book(mk, d.bid1Price ? +d.bid1Price : null, d.bid1Size ? +d.bid1Size : null, d.ask1Price ? +d.ask1Price : null, d.ask1Size ? +d.ask1Size : null);
      else { const b = d.b?.[0], a = d.a?.[0]; on.book(mk, b ? +b[0] : null, b ? +b[1] : null, a ? +a[0] : null, a ? +a[1] : null); }
    },
  },
};
SRC.binance = {      // spot: data-stream.binance.vision (kết nối được cả từ Cloudflare); danh sách thị trường lấy từ !miniTicker@arr
  only: "S",
  bars: (sym) => `https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=1m&limit=62`,
  url: () => "wss://data-stream.binance.vision/stream?streams=!miniTicker@arr",
  uniFrom: (arr, t) => arr.filter((x) => /^[A-Z0-9]+USDT$/.test(x.s)).map((x) => ({ id: `${x.s.replace(/USDT$/, "")}:${t}`, sym: x.s, ct: 1, qv: +x.q / 1e6 })),
  // sổ lệnh 5 mức chụp mỗi 100ms (thay cho bookTicker: coin lớn đổ về hàng nghìn tin/giây, máy chủ nhỏ không kham nổi) + khớp lệnh gộp
  subs: (t, L) => { const a = L.slice(0, 500).flatMap((m, i) => [`${m.sym.toLowerCase()}@depth5${i < 60 ? "@100ms" : ""}`, `${m.sym.toLowerCase()}@aggTrade`]), out = [];      // 60 coin lớn nhất 100 ms, còn lại 1 giây (đỡ CPU)
      for (let i = 0; i < a.length; i += 100) out.push(JSON.stringify({ method: "SUBSCRIBE", params: a.slice(i, i + 100), id: i / 100 + 1 })); return out; },
  ping: null,
  parse(m, F, on) {
    const d = m.data; if (!d) return;
    if (Array.isArray(d)) { for (const x of d) { const mk = F.bySym.get(x.s); if (mk) mk.qv = +x.q / 1e6; } return; }
    if (d.bids && d.asks) { const mk = F.bySym.get(String(m.stream || "").split("@")[0].toUpperCase()); if (mk) book5(on, mk, d.bids, d.asks); return; }   // sổ lệnh 5 mức (không có mã coin trong dữ liệu → lấy từ tên luồng)
    const mk = F.bySym.get(d.s); if (!mk) return;
    if (d.e === "aggTrade") on.trade(mk, +d.p, +d.q, d.m ? -1 : 1);
    else if (d.b) on.book(mk, +d.b, +d.B, +d.a, +d.A);
  },
};
SRC.binancef = {     // futures vĩnh cửu USDT của Binance – CHỈ chạy được ở máy chủ riêng (Binance trả 403 cho Cloudflare)
  only: "F",
  bars: (sym) => `https://fapi.binance.com/fapi/v1/klines?symbol=${sym}&interval=1m&limit=62`,
  async fund() {      // 1 lần gọi cho mọi hợp đồng: tỉ lệ funding của kỳ đang chạy + giờ chốt kế tiếp
    const r = await get("https://fapi.binance.com/fapi/v1/premiumIndex"); if (!r.ok) return null;
    const o = {}; for (const x of (await r.json()) || []) if (+x.nextFundingTime > 0) o[x.symbol] = { r: +x.lastFundingRate || 0, next: +x.nextFundingTime };
    return o;
  },
  async universe() {
    const [ri, rt] = await Promise.all([get("https://fapi.binance.com/fapi/v1/exchangeInfo"), get("https://fapi.binance.com/fapi/v1/ticker/24hr")]);
    if (!ri.ok || !rt.ok) throw new Error(`HTTP ${ri.status}/${rt.status}`);
    const I = (await ri.json()).symbols || [], T = new Map(((await rt.json()) || []).map((x) => [x.symbol, x]));
    return I.filter((x) => x.status === "TRADING" && x.contractType === "PERPETUAL" && x.quoteAsset === "USDT" && T.has(x.symbol))
      .map((x) => ({ id: `${x.baseAsset}:F`, sym: x.symbol, ct: 1, qv: +T.get(x.symbol).quoteVolume / 1e6 }));
  },
  // luồng sổ lệnh ở /public, khớp lệnh ở /market (Binance tách đường dẫn từ 2026); mỗi kết nối 100 coin
  conns: (t, L, noBook) => {      // noBook: chỉ Bắt râu sập (lướt giây tắt) → không cần sổ lệnh, chỉ nhận khớp lệnh (bớt ~nửa dữ liệu & CPU)
    const out = [];
    for (let i = 0; i < L.length; i += 100) {
      const g = L.slice(i, i + 100).map((m) => m.sym.toLowerCase());
      if (!noBook) out.push({ url: "wss://fstream.binance.com/public/stream", subs: [JSON.stringify({ method: "SUBSCRIBE", params: g.map((s) => s + "@depth5@500ms"), id: i + 1 })] });
      out.push({ url: "wss://fstream.binance.com/market/stream", subs: [JSON.stringify({ method: "SUBSCRIBE", params: g.map((s) => s + "@aggTrade"), id: i + 2 })] });
    }
    return out;
  },
  ping: null,
  parse(m, F, on) {
    const d = m.data; if (!d || !d.s) return;
    const mk = F.bySym.get(d.s); if (!mk) return;
    if (d.e === "aggTrade") on.trade(mk, +d.p, +d.q, d.m ? -1 : 1);
    else if (d.e === "depthUpdate" && Array.isArray(d.b)) book5(on, mk, d.b, d.a);
    else if (d.e === "bookTicker") on.book(mk, +d.b, +d.B, +d.a, +d.A);
  },
};
// sổ lệnh nhiều mức → giá mua/bán tốt nhất + tổng khối lượng 5 mức mỗi bên (đo lệch sổ lệnh ổn định hơn chỉ nhìn mức đầu)
function book5(on, mk, B, A) {
  if (!B?.length || !A?.length) return;
  let bq = 0, aq = 0; for (const x of B) bq += +x[1]; for (const x of A) aq += +x[1];
  on.book(mk, +B[0][0], bq, +A[0][0], aq, +B[0][1], +A[0][1]);
}
// thứ tự thử nguồn theo loại (mặc định cho Cloudflare: OKX hay trả 429 cho IP chung của Cloudflare nên futures thử Bybit trước)
export const ORD_CF = { F: ["bybit", "okx"], S: ["binance", "okx", "bybit"] };
export const ORD_VPS = { F: ["binancef", "bybit", "okx"], S: ["binance", "okx", "bybit"] };
const BN_PROBE = [["futures", "wss://fstream.binance.com/public/ws/btcusdt@bookTicker"], ["spot", "wss://data-stream.binance.vision/ws/btcusdt@bookTicker"]];

// khớp parabol (bình phương tối thiểu) lên w điểm cách đều; trả đạo hàm bậc 1 (v, đơn vị/điểm) và bậc 2 (a) TẠI ĐIỂM CUỐI – giống research/round15.py
export function sgVA(y) {
  const w = y.length, h = (w - 1) / 2; let s2 = 0, s4 = 0, sy = 0, sty = 0, st2y = 0;
  for (let i = 0; i < w; i++) { const t = i - h, t2 = t * t; s2 += t2; s4 += t2 * t2; sy += y[i]; sty += t * y[i]; st2y += t2 * y[i]; }
  const B = sty / s2, C = (w * st2y - s2 * sy) / (w * s4 - s2 * s2);
  return { v: B + 2 * C * h, a: 2 * C };
}
// ⏱ GIA HẠN / GIỮ LỆNH (anh chọn trên thẻ lệnh): spec "t<phút>" dời giờ đóng · "peak" ra ở đỉnh nhịp nảy kế tiếp (tối đa thêm 60 phút)
//   · "be" ra khi về hoà vốn (lời ≥ 15 bps, đủ phí) · "man" giữ, anh tự đóng (nhắc mỗi 30 phút, hoãn nhắc được) · "0" bỏ hết, áp lại chiến lược gốc (giờ đóng gốc)
// o = lệnh; end = giờ đóng hiện tại (ms); setEnd(ms) ghi giờ đóng mới theo kiểu của từng loại lệnh. Trả câu mô tả để ghi nhật ký.
export function extSet(o, spec, now, end, setEnd) {
  spec = spec === "1" ? "man" : String(spec || "0");
  // hậu tố "n" (vd t60n): anh chọn BỎ luật "ra ở đỉnh nhịp nảy" (giảm lỗ theo đạo hàm / tiếp tuyến đường lời-lỗ) cho lệnh này → giữ đủ giờ gia hạn (Jason 06/12)
  //   hậu tố "p" = anh chọn GIỮ luật đó (bỏ lựa chọn "bỏ" của lần gia hạn trước); không hậu tố = giữ nguyên như đang có
  const sx = /^t\d+[np]$/.test(spec) ? spec.slice(-1) : ""; if (sx) spec = spec.slice(0, -1);
  if (o.x0 == null) o.x0 = end;
  delete o.keep; delete o.xm; delete o.xu; delete o.pm; delete o.pmi; if (sx === "n") o.npk = 1; else if (sx === "p") delete o.npk;
  if (spec === "0") { setEnd(o.x0); delete o.x0; delete o.xs; delete o.npk; return "áp lại chiến lược gốc – đóng theo giờ gốc" + (now >= end ? " (đã quá giờ → đóng ngay)" : ""); }
  if (spec[0] === "t") { const n = Math.max(1, Math.min(10080, +spec.slice(1) || 0)), e = Math.max(end, now) + n * 60e3; setEnd(e); return `gia hạn thêm ${n >= 1440 ? n / 1440 + " ngày" : n >= 60 ? n / 60 + " giờ" : n + " phút"} → đóng lúc ${new Date(e + 7 * 3600e3).toISOString().slice(11, 16)} (giờ VN)${o.npk ? " · đã bỏ luật ra ở đỉnh nhịp nảy" : ""}`; }
  o.keep = 1; o.xm = spec === "peak" || spec === "be" ? spec : "man";
  if (o.xm === "peak") { o.xu = now + 60 * 60e3; return "ra ở đỉnh nhịp nảy kế tiếp (tối đa thêm 60 phút)"; }
  if (o.xm === "be") return "ra khi về hoà vốn (lời ≥ 15 bps, đủ phí)";
  o.xr = now; return "giữ – anh tự đóng (nhắc mỗi 30 phút)";
}
// gọi mỗi lần có giá: pr = lời/lỗ hiện tại (bps). Trả lý do đóng hoặc null
export function extExit(o, pr, now) {
  if (!o?.xm || !Number.isFinite(pr)) return null;
  if (o.xm === "be") return pr >= 15 ? "BE" : null;
  if (o.xm !== "peak") return null;
  if (o.xu && now >= o.xu) return "EXT";
  const mi = Math.floor(now / 60000); if (mi === o.pmi) return null;
  o.pmi = mi; const A = (o.pm ||= []); A.push(Math.round(pr)); if (A.length > 30) A.shift();
  if (A.length < 8) return null;
  const d1 = sgVA(A.slice(-7)), d0 = sgVA(A.slice(-8, -1));
  return d1.v <= 0 && d1.a < 0 && d0.v > 0 ? "PEAK" : null;
}
// lệnh đang "giữ tay" (không giá / giờ ra) → đến lượt nhắc chưa (30 phút / lần, trừ khi anh hoãn nhắc)
export const extRemind = (o, now) => o?.xm === "man" && !(o.xs > now) && now - (o.xr || 0) >= 30 * 60e3 ? ((o.xr = now), true) : false;
export class ScalpCore {
  constructor(io) {
    this.io = io; this.kv = io.kv; this.where = io.where || "cf"; this.ORD = io.ord || ORD_CF;
    this.S = null; this.cfg = null; this.uid = null; this.cfgAt = 0; this.dirty = 0;
    this.F = {};          // luồng dữ liệu theo loại: {F: {t, src, srcI, ws, last, n, n0, rate, bySym, list, at}, S: {...}}
    this.M = {};          // thị trường (không lưu): {id: {id, t, sym, ct, qv, g, bid, ask, bq, aq, tb, sec:{buy,sell}, flow, mids, pend}}
    this.LM = {};         // bộ học riêng từng coin (bps): {id: NB × HS × [n, mean]}
    this.notes = [];      // thông báo chờ gửi (chuông + đẩy điện thoại)
    this.lastSec = 0; this.diag = { err: [], conn: 0 }; this.bn = null; this.live = {}; this.cnt = {};
    this.sw = new SwingLab(this);      // 🧪 thử nghiệm giữ nhiều ngày (short coin mới niêm yết / vừa bơm) – sàn thử, sổ riêng
    this.lx = new LabPort(this);       // 🔬 danh mục của các phương pháp phòng thử nghiệm (tỉ trọng mục tiêu từ lab_targets.json) – sàn thử; tiền thật theo công tắc riêng
    this.q = new QuantLab(this);       // 📐 6 phương pháp định lượng – sàn thử (mặc định bật), tiền thật theo công tắc từng phương pháp
  }
  err(m) { this.diag.err = [...this.diag.err.slice(-11), `${new Date().toISOString().slice(11, 19)} ${String(m).slice(0, 140)}`]; }
  async boot(uid) {
    if (uid) this.uid = uid;
    if (!this.uid) this.uid = await this.kv.get("uid");
    else await this.kv.put("uid", this.uid);
    if (!this.S) {
      const S = (await this.kv.get("S")) || null;
      this.S = S && S.v === 2 ? S : null;
      if (this.S) { const ch = await this.kv.list({ prefix: "LM:" }); for (const v of ch.values()) Object.assign(this.LM, v); }
      else if (S) this.upgraded = true;
    }
    await this.loadCfg(true);
    if (!this.here()) { this.closeAll("bot Phản Xạ đang tắt / chạy ở nơi khác"); if (!this.cfg?.enabled) await this.snapshot(); return false; }
    await this.ensureFeeds();
    return true;
  }
  // bật VÀ được chọn chạy ở đúng nơi này (Cloudflare hay máy chủ riêng) – tránh 2 nơi cùng chạy, cùng ghi đè trạng thái
  here() { return !!this.cfg?.enabled && (this.cfg.where === "vps" ? "vps" : "cf") === this.where; }
  async loadCfg(force) {
    if (!force && Date.now() - this.cfgAt < 30000) return;
    this.cfgAt = Date.now();
    let raw = null;
    try { raw = await this.io.readCfg(this.uid); } catch (e) { this.err("cfg " + e.message); if (this.cfg) return; }
    const c = norm(raw), now = Date.now();
    if (!this.S || (c.reset_at && c.reset_at !== this.S.reset_seen)) {   // làm lại TÀI KHOẢN sàn thử – GIỮ nguyên kiến thức đã học
      const old = this.S; this.S = newState(c, now);
      if (old) { this.S.LP = old.LP || {}; this.S.LPt = old.LPt || {}; this.S.SH = old.SH || {}; this.S.wipe_seen = old.wipe_seen; this.S.brainAt = old.brainAt; }
      this.S.wipe_seen ??= c.wipe_at || null;
      this.say(now, this.upgraded ? `Nâng cấp lên bản quét toàn thị trường – tài khoản sàn thử mới ${c.capital} USDT` : `Khởi tạo tài khoản lướt giây trên sàn thử: ${c.capital} USDT${old ? " (giữ nguyên bộ nhớ học)" : ""}`); this.upgraded = false;
    }
    if (c.wipe_at && c.wipe_at !== this.S.wipe_seen) {             // anh bấm "xoá bộ học" → học lại từ đầu, xoá cả bản lưu dùng chung
      this.S.wipe_seen = c.wipe_at; this.S.LP = {}; this.S.LPt = {}; this.S.SH = {}; this.LM = {};
      await this.kv.delete([...(await this.kv.list({ prefix: "LM:" })).keys()]).catch(() => {});
      try { await this.io.saveBrain?.(this.uid, null); } catch (e) { /* bỏ qua */ }
      this.say(now, "🧹 Đã xoá bộ nhớ học – bot học lại từ đầu", "info");
    }
    this.migrate(now);
    if (!this.brainTried) { this.brainTried = true; await this.loadBrain(now); }
    // ĐÓNG LỆNH TAY: trang ghi close_req = { "<mã lệnh>": giờ bấm } → xử lý 1 lần mỗi yêu cầu (đọc thiết lập ≤ 30 giây/lần)
    //   pp:<thị trường> = lệnh sàn thử (lướt giây / Bắt râu sập) · sw:<pp>:<id> = lệnh thử nghiệm · lv:<id> / swp:<id> = lệnh trên Binance (chuyển cho máy chủ riêng)
    for (const [k, at] of Object.entries(c.close_req || {})) this.manual(k, at, "close");
    for (const [k, at] of Object.entries(c.enter_req || {})) this.manual(k, at, "enter");
    for (const [k, at] of Object.entries(this.S.close_seen || {})) if (Date.now() - Date.parse(at) > 30 * 60e3) delete this.S.close_seen[k];      // nhớ 30 phút để không làm 2 lần (đường nhanh + đường thiết lập)
    // 🔄 trang Danh mục bấm "Cập nhật từ Binance" → đọc lại số dư ví ngay (không chờ lượt 5 phút)
    if (c.wal_req && c.wal_req !== this.S.wal_seen) { this.S.wal_seen = c.wal_req; if (Date.now() - Date.parse(c.wal_req) < 10 * 60e3) try { this.io.onWalReq?.(); } catch (e) { /* bỏ qua */ } }
    if (c.resume_at && c.resume_at !== this.S.resume_seen) {   // anh bấm "bỏ nghỉ, chạy tiếp"
      this.S.resume_seen = c.resume_at;
      if (this.S.pause) {
        const k = this.S.pause.kind; this.S.pause = null;
        if (k === "day") this.S.day.eq0 = this.equity();          // dừng ngày: tính lại hạn mức lỗ trong ngày từ bây giờ
        this.S.brk = now;                                       // cầu dao 50 lệnh không bật lại trong 1 giờ tới
        this.say(now, `▶ Anh bỏ qua lần nghỉ – chạy tiếp${k === "day" ? " (hạn mức lỗ trong ngày tính lại từ bây giờ)" : ""}; ngưỡng vào lệnh vẫn giữ ${(c.k + (this.S.kadd || 0)).toFixed(1)}× chi phí`, "info");
      }
    }
    const old = this.cfg; this.cfg = c;
    if (old && (old.fut !== c.fut || old.spot !== c.spot || old.min_vol !== c.min_vol || old.max_mk !== c.max_mk)) { for (const t of Object.keys(this.F)) this.closeFeed(t, "đổi phạm vi thị trường"); for (const f of Object.values(this.F)) f.at = 0; }
  }
  // bảng học bản trước (chưa tách bối cảnh) không dùng chung được với bản mới → bỏ, học lại theo bối cảnh
  migrate(now) {
    const S = this.S, old = Object.keys(S.LP || {}).filter((g) => g.length === 2);
    if (!old.length) return;
    for (const g of old) delete S.LP[g];
    S.LPt = {};
    this.say(now, "Bộ học chuyển sang học riêng theo bối cảnh (thuận/ngược xu hướng 15 phút × cùng/ngược BTC) – học lại, khởi động lại thời gian học tối thiểu", "info");
  }
  brainOut() {
    const S = this.S, LP = {}, LM = {};
    let n = 0;
    for (const [g, L] of Object.entries(S.LP)) { LP[g] = L.map((row) => row.map((q) => [q[0], +q[1].toFixed(4), +q[2].toFixed(4)])); n += L.reduce((a, row) => a + row[0][0], 0); }
    for (const [k, L] of Object.entries(this.LM)) LM[k] = L.map((row) => row.map((q) => [q[0], +q[1].toFixed(3)]));
    const SH = {}; for (const [k, q] of Object.entries(S.SH || {})) if (q[0] + q[4] > 0) SH[k] = q.map((v, i) => (i === 1 || i === 2 || i === 3 ? +v.toFixed(4) : v));
    return { sch: BRAIN_SCH, at: new Date().toISOString(), where: this.where, host: this.io.host || null, n, coins: Object.keys(LM).length, LP, LPt: S.LPt || {}, LM, SH };
  }
  // nạp kiến thức đã lưu: ô nào bản lưu có nhiều mẫu hơn thì lấy bản lưu (máy mới / sau khi cài lại không phải học lại từ đầu)
  brainIn(b) {
    if (!b || !schOK(b.sch)) return 0;
    const S = this.S; let k = 0;
    S.LP ||= {}; S.LPt ||= {};
    for (const [g, L] of Object.entries(b.LP || {})) { const me = S.LP[g]; if (!me || me.reduce((a, r) => a + r[0][0], 0) < L.reduce((a, r) => a + r[0][0], 0)) { S.LP[g] = L; k++; } }
    for (const [g, t] of Object.entries(b.LPt || {})) S.LPt[g] = Math.min(S.LPt[g] || Infinity, t);
    S.SH ||= {}; for (const [k, q] of Object.entries(b.SH || {})) if (!S.SH[k] || S.SH[k][0] + S.SH[k][4] < q[0] + q[4]) S.SH[k] = q;      // kết quả lệnh ảo / lệnh thật đã kiểm nghiệm
    for (const [id, L] of Object.entries(b.LM || {})) { const me = this.LM[id]; if (!me || me.reduce((a, r) => a + r[0][0], 0) < L.reduce((a, r) => a + r[0][0], 0)) this.LM[id] = L; }
    return k;
  }
  async loadBrain(now) {
    if (!this.io.loadBrain) return;
    try {
      const b = await this.io.loadBrain(this.uid);
      if (!b) return;
      if (!schOK(b.sch)) { this.say(now, "Bộ nhớ học đã lưu thuộc phiên bản khác – không nạp, học mới", "info"); return; }
      const k = this.brainIn(b);
      this.say(now, `🧠 Nạp bộ nhớ học đã lưu (${String(b.at).slice(0, 16).replace("T", " ")} UTC, ${b.n} mẫu, ${b.coins} coin) – ${k} bảng nhóm được bổ sung`, "info");
    } catch (e) { this.err("nạp bộ nhớ học " + e.message); }
  }
  async saveBrain() {
    if (!this.io.saveBrain || !this.S) return;
    try { const b = this.brainOut(); await this.io.saveBrain(this.uid, b); this.S.brainAt = b.at; this.S.brainN = b.n; this.S.brainCoins = b.coins; } catch (e) { this.err("lưu bộ nhớ học " + e.message); }
  }
  // xu hướng: giá đi bao nhiêu trong `mins` phút, chia cho mức dao động kỳ vọng (dao động mỗi giây × √số giây)
  trendZ(x, mins, vol) {
    const L = x.m1; if (!L || L.length < mins + 1) return null;
    const then = L[L.length - 1 - mins][1], now = L[L.length - 1][1];
    return (now / then - 1) * 1e4 / (Math.max(0.05, vol ?? x.vol ?? 1) * Math.sqrt(60 * mins));
  }
  // thông báo lệnh → mở thẳng trang chi tiết lệnh (#/t/<sàn>/<COIN>/<mốc ms>): biểu đồ, giá định vào / ra, giờ vào / ra, lý do
  note(key, sev, title, body, url = null, grp = null, np = false) {      // np: không đẩy điện thoại (anh vừa tự bấm trên trang – trang đã hiện kết quả), vẫn ghi chuông
    if (!url || url === "#/bot/scalp") { const T = String(title || ""), env = /TIỀN THẬT/.test(T) ? "live" : /DEMO/.test(T) ? "demo" : /SÀN THỬ/.test(T) ? "paper" : null, tail = T.includes(":") ? T.slice(T.lastIndexOf(":") + 1) : T;
      const skip = new Set(["USDT", "USD", "DEMO", "SL", "TP", "API", "RSI", "ORB", "NR7", "VWAP", "ADX", "EMA", "SMA", "ATR", "OU"]), pick = (x) => (x.match(/(?<![\p{L}\p{N}])[A-Z0-9]{2,15}(?![\p{L}\p{N}])/gu) || []).find((w) => !skip.has(w) && !/^\d+$/.test(w));
      const sym = env ? pick(tail) || pick(T) : null; url = sym ? `#/t/${env}/${sym}/${Date.now()}` : "#/bot/scalp"; }
    if (this.notes.length < 50) this.notes.push({ key, sev, title, body, url, ...(grp ? { grp } : {}), ...(np ? { np: 1 } : {}) });
    // ⚡ thông báo TỨC THÌ (Jason 20/12 "noti rất chậm"): máy chủ riêng gửi ngay sau 0,25 giây (gom các thông báo cùng lúc), không đợi lượt lưu trạng thái 10 giây
    //    – trước: thông báo chờ tới snapshot (mỗi 10 giây) và còn phải đợi tải xong cả khối trạng thái lớn lên trang mới được gửi.
    if (this.where === "vps" && this.io.notify && !this._nT) this._nT = setTimeout(() => { this._nT = null; this.flushNotes().catch(() => {}); }, 250);
  }
  async flushNotes() { if (!this.notes.length || !this.io.notify) return; const L = this.notes.splice(0); try { await this.io.notify(this.uid, L); } catch (e) { this.notes.unshift(...L.slice(0, 50 - this.notes.length)); this.err("thông báo " + e.message); } }   // grp: mã 1 lệnh – mọi thông báo của lệnh đó đè lên nhau trên điện thoại
  // nhật ký: giữ 300 dòng; cùng 1 thông báo lặp lại (chỉ khác con số – vd. kết nối lại nguồn dữ liệu) trong 30 phút → gộp thành 1 dòng "×n", không đẩy mất sự kiện thật
  say(now, m, k = "info") {
    const L = (this.S.log ||= []), sig = String(m).replace(/[\d.,]+/g, "#");
    for (let i = L.length - 1; i >= Math.max(0, L.length - 6); i--) { const e = L[i]; if (e.k === k && (e.sig || String(e.m).replace(/[\d.,]+/g, "#")) === sig && now - Date.parse((e.t0 || e.t) + "Z") < 30 * 60e3 && !/Khớp|Đóng|đóng|LỜI|LỖ|Long|Short|MUA|BÁN/.test(m)) { e.t0 ||= e.t; e.t = iso(now); e.m = m; e.n = (e.n || 1) + 1; e.sig = sig; L.splice(i, 1); L.push(e); return this.sayDay(now, m, k); } }
    this.S.log = [...L.slice(-299), { t: iso(now), k, m }]; this.sayDay(now, m, k);
  }
  sayDay(now, m, k) { if (k === "stop" && this.S.days) { const D = this.dayRec(now); D.ev = [...(D.ev || []).slice(-9), [iso(now).slice(11, 16), m.slice(0, 160)]]; } }
  // ✋ LỆNH TAY từ trang: đóng lệnh (close) hoặc VÀO NGAY lệnh chờ Bắt râu sập (enter). Đến qua 2 đường: nhanh (máy chủ riêng hỏi /cmd, ~1 giây)
  // và thiết lập (close_req / enter_req, ≤ 30 giây) → close_seen chống làm 2 lần. Trả true nếu đã xử lý.
  manual(k, at, act = "close") {
    if (!this.S || !k || !at) return false;
    const seen = (this.S.close_seen ||= {}), key = act === "enter" ? "E|" + k : k, now = Date.now();
    if (seen[key] === at) return false; seen[key] = at;
    if (now - Date.parse(at) > 15 * 60e3) return false;      // yêu cầu quá cũ (máy chủ tắt lâu) → bỏ, không đóng / vào bất ngờ
    try {
      if (act === "enter") return this.enterNow(k, now);
        if (k.startsWith("pp:")) { const id = k.slice(3), x = this.M[id], P = this.S.pos[id]; if (P) { const px = x?.bid && x?.ask ? (P.side > 0 ? x.bid : x.ask) : P.e; this.close1(x || { id, t: P.t, sym: id }, px, "MANUAL", now); delete this.S.hk?.[id]; this.say(now, `✋ Anh đóng tay lệnh sàn thử ${id.split(":")[0]}`, "info"); } else if (this.S.hk?.[id]) { delete this.S.hk[id]; this.say(now, `✋ Anh huỷ lệnh chờ sàn thử ${id.split(":")[0]}`, "info"); } }
      else if (k.startsWith("sw:")) { const [, kk, id] = k.split(":"), B = this.S.sw?.[kk], P = B?.pos?.[id]; if (P) this.sw.close(kk, B, P, this.sw.px[P.sym]?.m || P.last || P.e, "MANUAL", now); }
      else if (k.startsWith("q:")) { const [, kk, id] = k.split(":"), P = this.S.q?.[kk]?.pos?.[id]; if (P) this.q.close(kk, P, "MANUAL", now); }
      else if (k.startsWith("kp:") || k.startsWith("kz:")) {      // ⏱ gia hạn / giữ lệnh (kp:<mã lệnh>:<spec>) · 🔕 hoãn nhắc (kz:<mã lệnh>:<phút>)
        const spec = k.slice(k.lastIndexOf(":") + 1), ref = k.slice(3, k.lastIndexOf(":"));
        if (/^(lv|swp|lq):/.test(ref)) this.io.onManual?.(k, at);
        else { let P = null, end = 0, set = null; const [t, kk, id] = ref.split(":");
          if (t === "pp") { P = this.S.pos[ref.slice(3)]; if (P) { end = P.t0 + P.h * 1000; set = (ms) => { P.h = Math.max(1, (ms - P.t0) / 1000); }; } }
          else if (t === "sw") { P = this.S.sw?.[kk]?.pos?.[id]; if (P) { end = Date.parse(P.t1 + "Z"); set = (ms) => { P.t1 = new Date(ms).toISOString().slice(0, 19); }; } }
          else if (t === "q") { P = this.S.q?.[kk]?.pos?.[id]; if (P) { end = +P.exp; set = (ms) => { P.exp = ms; }; } }
          if (P && k.startsWith("kz:")) { P.xs = +spec > 0 ? now + +spec * 60e3 : 0; this.say(now, `🔕 Lệnh sàn thử ${ref.split(":").slice(1).join(" ")}: ${+spec > 0 ? `hoãn nhắc ${+spec >= 60 ? +spec / 60 + " giờ" : spec + " phút"}` : "nhắc lại như thường"}`, "info"); }
          else if (P) this.say(now, `⏱ Lệnh sàn thử ${ref.split(":").slice(1).join(" ")}: ${extSet(P, spec, now, end, set)}`, "info"); }
      }
      else if (k.startsWith("ux:pp:")) {      // 🏁 hẹn đóng sàn thử theo giá (ux:pp:<mã>:<giá>:<chiều>)
        const r = k.slice(6).split(":"), ds = r.pop(), pxs = r.pop(), id = r.join(":"), P = this.S.pos?.[id];
        if (P) { if (+pxs > 0) { P.ux = { px: +pxs, dir: +ds >= 0 ? 1 : -1, at: now }; this.say(now, `🏁 Sàn thử ${id.split(":")[0]}: hẹn đóng khi giá ${P.ux.dir > 0 ? "lên tới" : "xuống tới"} ${+pxs}`, "info"); } else if (P.ux) { delete P.ux; this.say(now, `🏁 Sàn thử ${id.split(":")[0]}: bỏ hẹn đóng theo giá`, "info"); } } }
      // ✋ mọi lệnh "m…:" (lệnh tay trên Binance) chuyển hết sang phần tiền thật – trước liệt kê từng loại, thiếu madd / mtq / mco → "Vào thêm", chốt 1 phần, bỏ 1 lệnh
      //   gửi từ trang mà máy chủ lặng lẽ bỏ qua (Jason 03/12 "đặt 2/3 với 1/3 vẫn không lên sàn"). Phần tiền thật tự bỏ qua loại nó không biết.
      else if (/^(lv|swp|swa|lq|qsl|ux|m[a-z]{1,4}):/.test(k)) this.io.onManual?.(k, at);      // mlo/mlc: 📍 lệnh chờ giá đặt / huỷ từ biểu đồ      // mx/mst/mtp/mw: ✋ lệnh tay anh tự mở trên Binance (đóng · cắt lỗ · chốt lời · đọc lại)
    } catch (e) { this.err((act === "enter" ? "vào ngay " : "đóng tay ") + k + ": " + e.message); }
    return true;
  }
  enterNow(k, now = Date.now()) {
    if (k.startsWith("lv:")) { this.io.onEnter?.(k.slice(3)); return true; }
    if (!k.startsWith("pp:")) return false;
    const id = k.slice(3), H = this.S.hk?.[id], x = this.M[id]; if (!H || !x) return false;
    const px = H.side > 0 ? x.ask || x.bid : x.bid || x.ask; if (!(px > 0)) return false;
    const rest = H.lv.filter((l) => !l.f); if (!rest.length) return false;
    for (const l of rest) { l.f = 1; l.mk = 1; l.px = px; this.hookFill(x, H, l, now); }
    delete this.S.hk[id];
    const P = this.S.pos[id]; if (P) P.man = 1;
    this.say(now, `✋ Anh bấm VÀO NGAY ${id.split(":")[0]} trên trang – ${H.side > 0 ? "mua" : "bán"} ${rest.length} mức chờ còn lại ở giá thị trường ${+px.toPrecision(6)}`, "info");
    return true;
  }
  // ---------------------------------------------------------------- KẾT QUẢ THEO NGÀY (giờ Việt Nam) – lưu lâu dài, trang "Kết quả theo ngày" đọc để vẽ biểu đồ & rút bài học
  dayRec(now, d = vnDay(now)) {
    const S = this.S, D = ((S.days ||= {})[d] ||= { n: 0, usd: 0, bps: 0, fees: 0, win: 0, by: {}, coins: {}, why: {}, f6: 0, knife: 0, seen: 0, placed: 0, ev: [] });
    return D;
  }
  daysInit() {      // lần đầu: dựng lại các ngày cũ từ lịch sử lệnh còn giữ (≤ 300 lệnh gần nhất)
    this.S.days = {}; this.S.dtr = {};
    for (const t of this.S.trades || []) this.dayAdd(t, (t.fee || 0) * Math.abs(t.usd || 0) / Math.max(1, Math.abs(t.net || 1)));
    this.say(Date.now(), `📅 Bắt đầu lưu kết quả theo ngày – dựng lại ${Object.keys(this.S.days).length} ngày từ lịch sử lệnh`, "info");
  }
  dayAdd(t, feeUsd) {
    const d = vnDay(Date.parse(t.t1 + "Z")), D = this.dayRec(0, d), st = t.strat || "sec", coin = t.k.split(":")[0];
    D.n++; D.usd += t.usd || 0; D.bps += t.net || 0; D.fees += feeUsd || 0; if (t.usd > 0) D.win++;
    if (t.fu) D.fund = r2((D.fund || 0) + t.fu, 4);      // funding USDT (+ nhận / − trả) đã nằm trong t.usd
    const b = (D.by[st] ||= { n: 0, usd: 0, win: 0 }); b.n++; b.usd += t.usd || 0; if (t.usd > 0) b.win++;
    const k = (D.coins[coin] ||= [0, 0]); k[0]++; k[1] += t.usd || 0;
    const w = (D.why[t.why] ||= [0, 0]); w[0]++; w[1] += t.usd || 0;
    const L = ((this.S.dtr ||= {})[d] ||= []);
    if (L.length < 400) L.push([t.t1.slice(11, 16), t.k, t.side, st, r2(t.usd, 3), r2(t.net, 1), t.why, t.lv || null, r2(t.hold, 0)]);
  }
  daysOut() {
    const S = this.S, keys = Object.keys(S.days || {}).sort(), dk = Object.keys(S.dtr || {}).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete S.days[k];
    for (const k of dk.slice(0, Math.max(0, dk.length - 90))) delete S.dtr[k];
    return { days: S.days || {}, dtr: S.dtr || {}, start: S.start, eq: r2(this.equity(), 2), at: iso(Date.now()) };
  }
  hookOnly() { return this.where === "vps" && this.cfg?.sec_on === false; }      // ⚡ lướt giây tắt → máy chủ riêng chỉ chạy Bắt râu sập (+ thử nghiệm)
  closeFeed(t, why) { const f = this.F[t]; if (!f) return; for (const w of f.wss || []) { try { w.close(1000, why); } catch (e) { /* bỏ qua */ } } f.ws = null; f.wss = []; }
  closeAll(why) { for (const t of Object.keys(this.F)) this.closeFeed(t, why); }

  // ---------------------------------------------------------------- kết nối: danh sách thị trường + WebSocket, tự chuyển nguồn khi lỗi / im lặng
  async ensureFeeds() {
    const c = this.cfg, want = [...(c.fut ? ["F"] : []), ...(c.spot && (!this.hookOnly() || c.hk_spot) ? ["S"] : [])];      // lướt giây tắt & Bắt râu không đánh spot → bỏ luôn luồng spot
    for (const t of Object.keys(this.F)) if (!want.includes(t)) { this.closeFeed(t, "tắt loại thị trường"); delete this.F[t]; for (const id of Object.keys(this.M)) if (this.M[id].t === t && !this.S.pos[id]) delete this.M[id]; }
    for (const t of want) {
      const f = (this.F[t] ||= { t, src: null, srcI: 0, ws: null, wss: [], last: 0, n: 0, n0: 0, rate: 0, bySym: new Map(), list: [], at: 0 });
      const silent = f.ws && Date.now() - f.last >= 15000, old = f.ws && Date.now() - f.at >= 3600e3;
      const modeChg = f.ws && t === "F" && !!f.noBook !== this.hookOnly();      // vừa bật / tắt lướt giây → kết nối lại với đúng loại dữ liệu
      if (f.ws && !silent && !old && !modeChg) continue;
      if (modeChg) this.closeFeed(t, this.hookOnly() ? "lướt giây tắt – chỉ nhận khớp lệnh" : "lướt giây bật – nhận thêm sổ lệnh");
      if (silent) { this.err(`${f.src} ${t === "F" ? "futures" : "spot"}: im lặng > 15 giây – chuyển nguồn`); f.srcI = (f.srcI + 1) % this.ORD[t].length; this.closeFeed(t, "im lặng"); }
      else if (old) this.closeFeed(t, "làm mới danh sách thị trường");
      await this.connect(f);
    }
  }
  async connect(f) {
    const c = this.cfg, t = f.t, name = t === "F" ? "futures" : "spot";
    const O = this.ORD[t];
    for (let n = 0; n < O.length; n++) {
      const id = O[(f.srcI + n) % O.length], S = SRC[id];
      if (S.only && S.only !== t) continue;
      const opened = [];
      try {
        let U0, first = null;
        if (S.uniFrom) {     // danh sách thị trường lấy từ chính luồng WebSocket (tin đầu tiên của !miniTicker@arr)
          first = await this.io.openWS(S.url(t)); opened.push(first);
          const w = first, arr = await new Promise((res, rej) => {
            const tm = setTimeout(() => rej(new Error("không nhận được danh sách thị trường")), 8000);
            const h = (ev) => { try { const m = JSON.parse(ev.data); if (Array.isArray(m.data)) { clearTimeout(tm); w.removeEventListener("message", h); res(m.data); } } catch (e) { /* bỏ qua */ } };
            w.addEventListener("message", h);
          });
          U0 = S.uniFrom(arr, t);
        } else U0 = await S.universe(t);
        // máy chủ riêng: theo dõi MỌI hợp đồng futures USDT của Binance (anh chủ yếu chơi sàn này); ngưỡng khối lượng chỉ dùng để chọn coin được VÀO LỆNH
        let U = U0.filter((m) => !STABLE.has(m.id.split(":")[0]) && (m.qv >= c.min_vol || (t === "F" && this.where === "vps")));
        const seen = new Set(); U = U.sort((a, b) => b.qv - a.qv).filter((m) => (seen.has(m.id) ? false : seen.add(m.id))).slice(0, Math.min(S.uniFrom ? 500 : 1e9, c.max_mk, this.io.cap ? this.io.cap(t) : 1e9));
        if (!U.length) throw new Error("danh sách thị trường rỗng");
        // một nguồn có thể cần nhiều kết nối (Binance futures: sổ lệnh và khớp lệnh ở 2 đường dẫn, 100 coin mỗi kết nối)
        const noBook = t === "F" && this.hookOnly() && !!S.conns; f.noBook = noBook;
        const plan = S.conns ? S.conns(t, U, noBook) : [{ url: S.url(t), subs: S.subs(t, U) }];
        const wss = [];
        for (let i = 0; i < plan.length; i++) { const w = i === 0 && first ? first : await this.io.openWS(plan[i].url); if (w !== first) opened.push(w); wss.push(w); }
        f.bySym = new Map(); f.list = U;
        U.forEach((u, i) => { const m = this.mk(u.id, t); m.sym = u.sym; m.ct = u.ct; m.qv = u.qv; m.rk = i; m.g = t + tierOf(u.qv); f.bySym.set(u.sym, m); });
        const keep = new Set(U.map((u) => u.id)); for (const k of Object.keys(this.M)) if (this.M[k].t === t && !keep.has(k) && !this.S.pos[k]) delete this.M[k];
        for (const w of wss) {
          w.addEventListener("message", (ev) => this.onMsg(f, w, ev.data));
          w.addEventListener("close", () => { if (f.wss.includes(w)) f.ws = null; });
          w.addEventListener("error", () => { if (f.wss.includes(w)) f.ws = null; });
        }
        f.ws = wss[0]; f.wss = wss; f.src = id; f.srcI = (f.srcI + n) % O.length; f.last = Date.now(); f.at = Date.now(); this.diag.conn++;
        for (let i = 0; i < plan.length; i++) for (const msg of plan[i].subs) { wss[i].send(msg); await sleep(id === "binance" ? 300 : id === "binancef" ? 150 : id === "okx" ? 120 : 40); }
        if (SRC[id].bars) this.backfill(f, id).catch((e) => this.err("nạp nến " + e.message));
        this.say(Date.now(), `Kết nối ${name}: ${id} · quét ${U.length} thị trường (khối lượng 24h ≥ ${c.min_vol} triệu USD)${wss.length > 1 ? ` · ${wss.length} kết nối` : ""}`);
        return;
      } catch (e) { this.err(`${id} ${name}: ${e.message}`); for (const w of opened) { if (!f.wss.includes(w)) { try { w.close(1000, "lỗi"); } catch (x) { /* bỏ qua */ } } } }
    }
    this.say(Date.now(), `Không kết nối được nguồn dữ liệu ${name} nào – thử lại sau 10 giây`, "stop");
  }
  // khởi động lại không phải chờ 15–30 phút: tải ngay 62 nến 1 phút gần nhất của từng coin (8 yêu cầu song song, nhẹ nhàng với giới hạn của sàn)
  async backfill(f, id) {
    const L = [...f.list], url = SRC[id].bars; let ok = 0, i = 0, had = 0;
    const work = async () => {
      while (i < L.length) {
        const u = L[i++], x = this.M[u.id]; if (!x) continue; if (x.m1.length >= 32) { had++; continue; }
        try {
          const r = await fetch(url(u.sym), { signal: AbortSignal.timeout(10000) }); if (!r.ok) continue;
          const K = await r.json(); if (!Array.isArray(K) || K.length < 2) continue;
          const bars = K.map((k) => [Math.floor(+k[0] / 60000), +k[4], +k[2], +k[3], +k[7]]), last = x.m1[x.m1.length - 1];
          if (last && bars[bars.length - 1][0] === last[0]) { last[4] = Math.max(last[4] || 0, bars[bars.length - 1][4]); bars[bars.length - 1] = last; }
          x.m1 = bars.slice(-62); ok++;
        } catch (e) { /* bỏ qua coin này */ }
        await sleep(60);
      }
    };
    await Promise.all(Array.from({ length: 8 }, work));
    if (ok || !had) this.say(Date.now(), `Nạp nến 1 phút cho ${ok}/${L.length - had} thị trường ${f.t === "F" ? "futures" : "spot"}${had ? ` (${had} đã có sẵn)` : ""} – biết ngay xu hướng 15 phút & vùng giá 60 phút, không phải chờ`, "info");      // nối lại khi nến đã có đủ → không báo "0/520" gây hiểu lầm
  }
  async probeBinance() {     // Binance chặn máy chủ Cloudflare (HTTP 403) – thử lại mỗi giờ, ghi kết quả để biết khi nào dùng lại được
    if (this.bn && Date.now() - Date.parse(this.bn.at + "Z") < 3600e3) return;
    const res = {};
    for (const [k, url] of BN_PROBE) {
      try { const w = await this.io.openWS(url); res[k] = "OK"; w.close(1000, "probe"); } catch (e) { res[k] = String(e.message).slice(0, 60); }
    }
    this.bn = { at: iso(Date.now()), ...res };
  }
  // gọi mỗi 10 giây (Cloudflare: alarm; máy chủ riêng: setInterval). Trả về true nếu bot còn phải chạy ở nơi này.
  // 🔔 nhắc lệnh sàn thử đang "giữ tay" (không giá / giờ ra) – 30 phút / lần, trừ khi anh hoãn nhắc
  keepRemind(now) {
    const S = this.S; if (!S) return;
    const L = [...Object.entries(S.pos || {}).map(([id, P]) => [`pp:${id}`, P, id.split(":")[0]]), ...Object.entries(S.sw || {}).flatMap(([kk, B]) => Object.values(B?.pos || {}).map((P) => [`sw:${kk}:${P.id}`, P, P.sym])), ...Object.entries(S.q || {}).flatMap(([kk, B]) => Object.values(B?.pos || {}).map((P) => [`q:${kk}:${P.id}`, P, P.legs?.[0]?.sym]))];
    for (const [ref, P, sym] of L) if (extRemind(P, now)) this.note(`kpr:${ref}:${Math.floor(now / 18e5)}`, 2, `🧪 SÀN THỬ · ✋ ${String(sym || "").replace(/USDT$/, "")} đang giữ – chưa có giá / giờ ra`, `Anh đã chọn giữ lệnh này, bot không tự đóng khi hết giờ. Mở thẻ lệnh để gia hạn có giờ, chọn cách ra (đỉnh nhịp nảy / hoà vốn) hoặc hoãn nhắc.`);
  }
  async tick() {
    try { this.keepRemind(Date.now()); } catch (e) { /* bỏ qua */ }
    await this.loadCfg(false);
    if (!this.here()) { this.closeAll("tắt / chạy ở nơi khác"); if (!this.cfg?.enabled) await this.snapshot(); return false; }
    await this.ensureFeeds();
    for (const f of Object.values(this.F)) {        // mất dữ liệu > 2 phút → báo; có lại → báo
      const now2 = Date.now(), nm = f.t === "F" ? "futures" : "spot";
      if (!f.ws || now2 - f.last > 60000) { f.downAt ||= now2; if (now2 - f.downAt > 120000 && !f.downNoted) { f.downNoted = true; this.note(`down:${nm}:${f.downAt}`, 2, `⚠️ Bot Phản Xạ mất dữ liệu ${nm}`, `Không nhận được dữ liệu từ ${f.src || "sàn"} hơn 2 phút – bot đang thử kết nối lại.`); } }
      else { if (f.downNoted) this.note(`up:${nm}:${now2}`, 1, `✅ Bot Phản Xạ có lại dữ liệu ${nm}`, `Đã kết nối lại ${f.src}.`); f.downAt = 0; f.downNoted = false; }
    }
    for (const f of Object.values(this.F)) { f.rate = (f.n - f.n0) / 10; f.n0 = f.n; if (SRC[f.src]?.ping) for (const w of f.wss || []) { try { w.send(SRC[f.src].ping); } catch (e) { /* bỏ qua */ } } }
    if (this.where === "cf") await this.probeBinance().catch(() => {});
    if (this.S) this.sw.tick(Date.now()).catch((e) => this.err("thử nghiệm " + e.message)); if (this.S) this.lx.tick(Date.now()).catch((e) => this.err("phòng thử nghiệm " + e.message));     // không chờ: gọi REST chậm không làm trễ vòng chính
    await this.snapshot();
    return true;
  }
  // ---------------------------------------------------------------- dữ liệu vào
  onMsg(f, ws, raw) {
    if (raw === "pong" || !f.wss.includes(ws)) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const now = Date.now(); f.last = now; f.n++;
    SRC[f.src].parse(m, f, {
      book: (x, b, bq, a, aq, b1, a1) => { if (b) { x.bid = b; if (bq != null) { x.bq = bq; x.b1q = b1 ?? bq; } } if (a) { x.ask = a; if (aq != null) { x.aq = aq; x.a1q = a1 ?? aq; } } x.tb = now; if (x.bid && x.ask) this.onBook(x, now); },
      trade: (x, p, q, side) => { if (!(p > 0 && q > 0)) return; if (side > 0) x.sec.buy += q * p; else x.sec.sell += q * p;
        if (f.noBook) { x.bid = x.ask = p; x.tb = now;      // không có sổ lệnh: dùng giá khớp cuối làm giá mua/bán (nến 1 phút, đóng lệnh sàn thử)
          // 27/11/2026: chế độ này trước đây KHÔNG gọi onBook → lệnh sàn thử đang mở không được xét cắt lỗ / cắt lỗ đuổi / giá hẹn / gia hạn, chỉ đóng khi hết giờ
          // (từ 07/11 sàn thử Bắt râu sập toàn đóng "hết giờ" trong khi tiền thật đóng bằng cắt lỗ đuổi – vd BIGTIME 27/11). Mã đang có lệnh ảo → xét ở từng giá khớp.
          if (this.S?.pos?.[x.id] || x.sh?.length) this.onBook(x, now); }
        const mv = Math.floor(now / 60000); if (!x.vm || x.vm[0] !== mv) { x.vmp = x.vm; x.vm = [mv, 0, 0]; } x.vm[1] += q * p * (x.ct || 1); if (side > 0) x.vm[2] += q * p * (x.ct || 1);      // khối lượng (USDT) từng phút
        this.onTrade(x, p, q, side, now); },
    });
    const sec = Math.floor(now / 1000);
    if (sec > this.lastSec) { this.lastSec = sec; try { this.second(now); } catch (e) { this.err("second: " + e.message); } }
  }
  mk(id, t) { return (this.M[id] ||= { id, t, sym: "", ct: 1, qv: 0, g: t + "3", m1: [], sh: [], shT: {}, vol: 1, bid: 0, ask: 0, bq: 0, aq: 0, tb: 0, sec: { buy: 0, sell: 0 }, flow: [], mids: [], pend: [] }); }

  // ---------------------------------------------------------------- mỗi giây: tín hiệu → bộ học → chọn cơ hội tốt nhất toàn thị trường
  second(now) {
    const c = this.cfg, S = this.S;
    try { this.q.tick(now); } catch (e) { this.err("định lượng " + e.message); }      // 📐 chốt/cắt bằng giá trực tiếp mỗi giây; tải dữ liệu chạy nền
    const day = vnDay(now); let eqNow = this.equity();
    if (S.day.d !== day) {
      const D = S.dstat; if (D && D.d === S.day.d && (D.n || D.sh)) this.note(`day:${D.d}`, 2, `📊 Bot Phản Xạ – tổng kết ${D.d}`, `${D.n} lệnh thật · ${(eqNow / S.day.eq0 - 1) * 100 >= 0 ? "+" : ""}${((eqNow / S.day.eq0 - 1) * 100).toFixed(2)}% · ròng ${D.net >= 0 ? "+" : ""}${D.net.toFixed(2)} USDT · phí ${D.fees.toFixed(2)} · thắng ${D.n ? Math.round(D.win / D.n * 100) : 0}%`);
      S.dstat = { d: day, n: 0, net: 0, fees: 0, win: 0 };
      if (S.days) { const P = this.dayRec(0, S.day.d); P.eq0 ??= r2(S.day.eq0, 2); P.eq1 = r2(eqNow, 2); }
      S.day = { d: day, eq0: eqNow, sw0: this.sw.upnl() + this.q.upnl() + this.lx.upnl() }; if (S.pause?.kind === "day" || S.pause?.kind === "target") { S.pause = null; this.say(now, "Sang ngày mới – chạy lại"); }
    }
    const m1 = Math.floor(now / 60000);
    if (S.eq.length && S.eq[S.eq.length - 1][0] < m1 && this.need(0, now)) eqNow = this.equity();      // mỗi phút: danh mục phương pháp / lệnh lỗ ăn quá tài sản → nạp thêm
    S.peak = Math.max(S.peak, eqNow);
    if (!S.eq.length || S.eq[S.eq.length - 1][0] < m1) {
      S.eq = [...S.eq.slice(-1440), [m1, r2(eqNow, 2)]];
      if (!S.days) this.daysInit();
      const D = this.dayRec(now); D.eq0 ??= r2(S.day.eq0, 2); D.eq1 = r2(eqNow, 2); D.pk = Math.max(D.pk || D.eq0, eqNow); D.mdd = r2(Math.max(D.mdd || 0, (1 - eqNow / D.pk) * 100), 2);
      const bx = this.M["BTC:F"] || this.M["BTC:S"]; if (bx?.bid) { const m = (bx.bid + bx.ask) / 2; D.btc0 ??= r2(m, 2); D.btc1 = r2(m, 2); }
      if (m1 % 60 === 0) D.pos = Object.keys(S.pos).length;
    }
    try { this.fundTick(now); } catch (e) { this.err("funding " + e.message); }
    try { this.hkvTick(now); } catch (e) { this.err("kiểm chứng bộ lọc " + e.message); }
    const swU = this.sw.upnl() + this.q.upnl() + this.lx.upnl();
    const dayPct = ((eqNow - (swU - (S.day.sw0 ?? swU))) / S.day.eq0 - 1) * 100;     // cầu dao ngày: bỏ phần lời/lỗ ĐANG MỞ của 🧪 và 📐 (giữ nhiều giờ / ngày)
    S.day.sw0 ??= swU;
    // 🧪 sàn thử KHÔNG dừng khi lỗ trong ngày nữa (Jason 23/12: sàn thử là thước đo, chạy không can thiệp). Chỉ ghi lại ngày đã chạm mức: ⚡ lướt giây tiền thật (lq_sec) vốn đi theo lệnh ảo nên
    //   vẫn ngừng gửi lệnh MỚI từ lúc đó tới hết ngày – y như trước, bỏ giới hạn sàn thử không được làm tiền thật vào nhiều hơn.
    if (S.pause?.kind === "day") { S.pause = null; S.dayHit = day; }
    if (S.dayHit !== day && dayPct <= -c.daily_stop) { S.dayHit = day; this.say(now, `Sàn thử lỗ ${dayPct.toFixed(2)}% hôm nay – vẫn chạy tiếp (chỉ để đo)${c.lq_sec ? ". Lướt giây tiền thật ngừng vào lệnh mới tới hết ngày" : ""}`, "info"); }
    if (S.pause?.until && now >= S.pause.until) { this.say(now, "Hết giờ nghỉ – đánh giá lại", "info"); S.pause = null; }
    if (!S.pause && c.day_lock && c.day_target > 0 && dayPct >= c.day_target && !Object.keys(S.pos).length) {     // CHỐT NGÀY: đạt mục tiêu → giữ thành quả
      S.pause = { kind: "target", why: `đạt mục tiêu ngày +${dayPct.toFixed(2)}% (mục tiêu ${c.day_target}%) – chốt lời, ngừng mở lệnh thật tới hết ngày; lệnh ảo vẫn chạy để học`, until: null };
      this.say(now, `🎯 ${S.pause.why}`, "info"); this.note(`target:${day}`, 2, `🎯 Bot Phản Xạ đạt mục tiêu ngày +${dayPct.toFixed(2)}%`, "Chốt lời, ngừng mở lệnh thật tới hết ngày – lệnh ảo vẫn chạy để học.");
    }
    S.hk ||= {}; S.hkc ||= {}; S.byS ||= {};
    for (const [id, H] of Object.entries(S.hk)) if (now > H.exp) { delete S.hk[id]; if (!H.lv.some((l) => l.f)) { this.say(now, `🪝 ${id.split(":")[0]}: hết ${c.hk_w} phút giá không xuống tới lệnh chờ – huỷ`, "info");
      // 📋 lệnh HỤT của sàn thử (giống tài khoản Binance) – tab Lệnh › Hụt: mức chờ gần nhất, giá đi tới đâu, còn thiếu bao nhiêu %
      const L0 = H.lv.filter((l) => !l.mk).sort((a, b) => a.d - b.d)[0]; if (L0) { const bx = H.bx || H.c0, gap = Math.max(0, H.side * (bx / L0.px - 1) * 100);
        (S.hkMiss ||= []).push({ k: id, side: H.side, t0: iso(H.t0), t1: iso(H.exp), R: H.R, lvl: L0.px, gap: r2(gap, 2), what: "nofill", env: "paper" }); if (S.hkMiss.length > 60) S.hkMiss.splice(0, S.hkMiss.length - 60); } } }
    const kk = c.k + (S.kadd || 0), hourN = this.tradesLastHour(now), nOpen = Object.values(S.pos).filter((p) => p.strat !== "hook").length + Object.keys(S.ord).length;
    const live = {}, cnt = { all: 0, learn: 0, fee: 0, go: 0, skip: 0, hold: 0, stale: 0 }, cand = [];
    const bx = this.M["BTC:F"] || this.M["BTC:S"], bz = bx ? this.trendZ(bx, 5) : null;      // BTC 5 phút: dẫn dắt cả thị trường
    if (bx) try { this.btcShock(bx, now); } catch (e) { this.err("btc shock " + e.message); }
    for (const id in this.M) {
      const x = this.M[id]; if (!x.bid || !x.ask || x.ask < x.bid) continue;      // = nhau khi chỉ có giá khớp (lướt giây tắt)
      cnt.all++;
      const mid = (x.bid + x.ask) / 2, spread = (x.ask - x.bid) / mid * 1e4;
      x.flow.push([x.sec.buy, x.sec.sell]); x.sec = { buy: 0, sell: 0 }; if (x.flow.length > 10) x.flow.shift();
      x.mids.push(mid); if (x.mids.length > 61) x.mids.shift();
      const mm = Math.floor(now / 60000), lb = x.m1[x.m1.length - 1];
      if (!lb || lb[0] < mm) {
        if (lb) { const vm = x.vm?.[0] === lb[0] ? x.vm : x.vmp?.[0] === lb[0] ? x.vmp : null, v = vm ? vm[1] : null; if (v != null) lb[4] = Math.max(lb[4] || 0, v); if (vm && vm[1] > 0) lb[5] = vm[2] / vm[1];      /* lb[5] = tỷ lệ MUA chủ động của phút đó */ try { this.hookBar(x, lb, now); } catch (e) { this.err("hook " + e.message); } }
        x.m1.push([mm, mid, mid, mid]); if (x.m1.length > 62) x.m1.shift();
      } else { lb[1] = mid; if (!(lb[2] >= mid)) lb[2] = mid; if (!(lb[3] <= mid)) lb[3] = mid; }
      this.manageTime(x, now); this.shTime(x, now);
      if (now - x.tb > 10000) { cnt.stale++; x.pend.length = 0; x.ptr = null; if (!S.pos[id]) continue; }
      // coin dưới ngưỡng khối lượng: chỉ theo dõi giá (Bắt râu vẫn quét), không học / không vào lệnh lướt giây.
      // Máy quá tải CPU (this.lite do máy chủ đặt): 1 = lướt giây chỉ học 150 coin lớn nhất, 2 = tạm dừng phần lướt giây – KHÔNG bớt coin theo dõi.
      if ((x.qv < c.min_vol || this.lite >= 2 || c.sec_on === false || (this.lite === 1 && x.rk >= 150)) && !S.pos[id]) { cnt.thin = (cnt.thin || 0) + 1; continue; }
      if (x.mids.length < 20) continue;
      // đặc trưng
      let b5 = 0, s5 = 0; for (let i = Math.max(0, x.flow.length - 5); i < x.flow.length; i++) { b5 += x.flow[i][0]; s5 += x.flow[i][1]; }
      const tfi = b5 + s5 > 0 ? (b5 - s5) / (b5 + s5) : 0;
      const obi = x.bq + x.aq > 0 ? (x.bq - x.aq) / (x.bq + x.aq) : 0;
      const M = x.mids; let sm = 0, sq = 0, nr = 0;
      for (let i = 1; i < M.length; i++) { const r = (M[i] / M[i - 1] - 1) * 1e4; sm += r; sq += r * r; nr++; }
      const vol = Math.max(0.05, Math.sqrt(Math.max(0, sq / nr - (sm / nr) ** 2)));
      const mom5 = (mid / M[Math.max(0, M.length - 6)] - 1) * 1e4, mz = clamp(mom5 / (vol * Math.sqrt(5)), -3, 3) / 3;
      const s = clamp(0.4 * tfi + 0.3 * obi + 0.3 * mz, -1, 1), side = s >= 0 ? 1 : -1, bin = Math.min(NB - 1, Math.floor(Math.abs(s) / BW));
      x.sNow = s;      // tín hiệu hiện tại – cho thoát linh hoạt
      const g = (x.g = x.t + tierOf(x.qv));
      x.vol = vol;
      const z15 = this.trendZ(x, 15, vol);
      if (z15 == null) {       // chưa đủ 15 phút giá → chưa biết xu hướng → chưa học, chưa vào lệnh
        if (!S.pos[id]) { cnt.learn++; live[id] = { t: x.t, g, mid: r2(mid, 8), spread: r2(spread, 2), s: r2(s, 2), tfi: r2(tfi, 2), obi: r2(obi, 2), mz: r2(mz, 2), vol: r2(vol, 2), qv: r2(x.qv, 1), bin, side, cost: null, best: null, v: "learn", why: `đang gom giá 15 phút để biết xu hướng (${x.m1.length - 1}/15 phút)` }; }
        continue;
      }
      const tc = Math.abs(z15) < ZT ? "0" : Math.sign(z15) === side ? "T" : "N";
      const bc = id.startsWith("BTC:") || bz == null || Math.abs(bz) < ZT || Math.sign(bz) === side ? "+" : "-";
      const gk = g + tc + bc;
      // bộ học: chốt các mẫu đã đủ thời gian (gộp theo nhóm – đơn vị biến động; riêng từng coin – bps)
      const LP = fit((S.LP[gk] ||= newCell()), 3), LM = fit((this.LM[id] ||= Array.from({ length: NB }, () => HS.map(() => [0, 0]))), 2);
      // chỉ học các mốc ≤ thời gian giữ tối đa đang cài (đỡ tốn bộ nhớ/CPU khi quét hàng trăm thị trường); con trỏ theo từng mốc → mỗi mẫu chỉ xử lý 1 lần
      const nh = HS.filter((h) => h <= c.hmax).length, hl = HS[nh - 1];
      x.pend.push([now, side, bin, mid, vol, gk]);
      const ptr = (x.ptr ||= HS.map(() => 0));
      while (x.pend.length && now - x.pend[0][0] > (hl + 1) * 1000) { x.pend.shift(); for (let hi = 0; hi < HS.length; hi++) ptr[hi] = Math.max(0, ptr[hi] - 1); }
      for (let hi = 0; hi < nh; hi++) {
        const hms = HS[hi] * 1000, sq = Math.sqrt(HS[hi]);
        while (ptr[hi] < x.pend.length && now - x.pend[ptr[hi]][0] >= hms) {
          const p = x.pend[ptr[hi]++];
          const fwd = clamp(p[1] * (mid / p[3] - 1) * 1e4, -500, 500), z = clamp(fwd / (p[4] * sq), -10, 10);
          const P = fit((S.LP[p[5]] ||= newCell()), 3)[p[2]][hi], n = P[0] + 1, a = 1 / Math.min(n, 20000), d = z - P[1];
          P[0] = n; P[1] += a * d; P[2] = (1 - a) * (P[2] + a * d * d);
          const Q = LM[p[2]][hi], nq = Q[0] + 1; Q[0] = nq; Q[1] += (fwd - Q[1]) / Math.min(nq, 3000);
        }
      }
      // kỳ vọng & chi phí
      const fm = x.t === "F" ? c.fee_m : c.fee_ms, ft = x.t === "F" ? c.fee_t : c.fee_ts;
      const costT = 2 * ft * 100 + spread, costM = (fm + ft) * 100;
      const cost = c.mode === "maker" ? costM : costT;          // để hiển thị
      const pass = [];          // tầng 1: các (cách khớp, mốc giữ) có kỳ vọng thận trọng vượt chi phí
      let best = null;
      for (let hi = 0; hi < HS.length; hi++) {
        const h = HS[hi]; if (h > c.hmax) continue;
        const P = LP[bin][hi], Q = LM[bin][hi];
        if (P[0] < c.min_n) continue;          // bắt buộc có số liệu nhóm – số liệu riêng 1 coin quá ít để tự đứng
        // KỲ VỌNG THẬN TRỌNG (chống "lời nhờ may"):
        //  - mẫu lấy mỗi giây chồng lên nhau khi giữ h giây, nhiều coin cùng chạy theo BTC → số mẫu độc lập ≈ n / (2h), không phải n;
        //  - số liệu riêng coin chỉ được tin dần theo số mẫu độc lập của nó (ne/(ne+50)), còn lại theo nhóm;
        //  - mỗi giây chọn cái TỐT NHẤT trong hàng trăm coin × 9 mốc giờ → cái được chọn hay là cái được ước lượng lố nhờ may.
        //    Vì vậy trừ 2,33 sai số chuẩn (mức 99%) thay vì 1,65.
        const sq = Math.sqrt(h), sdb = (Math.sqrt(P[2]) || 1) * vol * sq, neP = Math.max(1, P[0] / (2 * h)), neQ = Q[0] / (2 * h);
        const w = neQ / (neQ + 50), raw = w * Q[1] + (1 - w) * P[1] * vol * sq;
        const se = sdb * Math.sqrt(w * w / Math.max(1, neQ) + (1 - w) * (1 - w) / neP);
        const exp = raw - 2.33 * se;
        const net = exp - cost, sc = net / sq;
        if (!best || sc > best.sc) best = { h, exp, raw, se, net, sc, n: P[0], nq: Q[0] };
        for (const [m, cm] of [["T", costT], ["M", costM]]) if (exp - cm >= c.min_net) pass.push({ m, h, exp, raw, se, cost: cm, net: exp - cm, strict: exp >= kk * cm });   // lệnh ảo: chỉ cần vượt phí; lệnh thật: thêm ngưỡng k × chi phí
      }
      const t0g = (S.LPt ||= {})[g] ||= now, warm = now - t0g >= c.warm * 60000;
      let v = "learn", why, rc = null;
      const cx = `${CTX_VI[tc]} · ${CTX_VI[bc]}`;
      if (!best) why = `đang học: nhóm ${g} (${cx}) mới ${LP[bin].reduce((a, q) => Math.max(a, q[0]), 0)}/${c.min_n} mẫu`;
      else if (!warm) { why = `đang khởi động: nhóm ${g} mới học ${Math.floor((now - t0g) / 60000)}/${c.warm} phút – chưa cho vào lệnh`; best = { ...best, warm: false }; }
      else why = `${cx}: lợi thế kỳ vọng ${best.exp.toFixed(2)} bps (giữ ${best.h}s) so với chi phí khứ hồi ${cost.toFixed(2)} bps → ròng sau phí ${best.net >= 0 ? "+" : ""}${best.net.toFixed(2)} bps`;
      const zone = this.zoneOf(x, side, mid);
      const canShadow = best && pass.length && !(x.t === "S" && side < 0) && spread <= c.spread_max && !(x.t === "F" && nearFunding(now, Math.max(...pass.map((q) => q.h))));
      if (canShadow) this.shSpawn(x, side, pass, gk, zone, vol, now);
      // tầng 2: chọn (cách khớp, mốc giữ) đã được lệnh ảo chứng minh – cận dưới lời ròng ≥ ngưỡng
      // cách khớp × cách thoát: "T"/"M" = thoát đúng giờ; "TD"/"MD" = THOÁT LINH HOẠT (ra sớm khi tín hiệu đảo chiều, giữ thêm tới 2× khi tín hiệu còn thuận & đang lãi)
      const modes = c.mode === "auto" ? ["T", "M", "TD", "MD"] : c.mode === "maker" ? ["M", "MD"] : ["T", "TD"];
      let pick = null, seen = null;
      for (const q0 of pass.flatMap((q) => [q, { ...q, m: q.m + "D" }])) {
        const q = q0;
        if (!modes.includes(q.m)) continue;
        const st = this.shStat(this.shKeys(q.m, g, gk, zone, q.h));
        if (st && (!seen || st.lcb > seen.lcb)) seen = { ...st, m: q.m, h: q.h };
        if (st && st.lcb >= c.min_net && !(S.proven ||= {})[st.key]) {
          S.proven[st.key] = day; const nd = Object.values(S.proven).filter((d) => d === day).length;
          if (nd <= 6) this.note(`proven:${st.key}`, 2, "🧪 Lệnh ảo vừa chứng minh một tình huống có lời", `${keyVI(st.key)}: ${st.n} lệnh ảo, ròng TB +${st.mean.toFixed(1)} bps (thận trọng +${st.lcb.toFixed(1)}) – bot sẽ đánh thật tình huống này`);
        }
        if (st && q.strict && st.lcb >= c.min_net && (!pick || st.lcb / Math.sqrt(q.h) > pick.sc)) pick = { ...q, st, sc: st.lcb / Math.sqrt(q.h) };
      }
      const ok = !!pick;
      if (S.pos[id]) v = "hold";
      else if (S.ord[id]) v = "order";
      else if (!best || best.warm === false) v = "learn";
      else if (!pass.length) { v = "fee"; why += best.net < c.min_net ? ` – cần ròng ≥ ${c.min_net} bps` : ` – cần kỳ vọng ≥ ${kk.toFixed(1)}× chi phí = ${(kk * cost).toFixed(2)} bps`; }
      else if (!ok) { v = "verify"; why = `${cx} · ${ZONE_VI[zone]}: đạt tầng 1, ` + (seen ? `lệnh ảo ${seen.m[0] === "M" ? "maker" : "taker"} ${seen.m[1] === "D" ? "thoát linh hoạt quanh" : "giữ"} ${seen.h}s: ${seen.n} lệnh, ròng TB ${seen.mean >= 0 ? "+" : ""}${seen.mean.toFixed(1)} bps (thận trọng ${seen.lcb >= 0 ? "+" : ""}${seen.lcb.toFixed(1)}) → chưa chứng minh có lời, chỉ đánh ảo` : `đang kiểm nghiệm bằng lệnh ảo (cần ≥ ${c.sh_min} lệnh ảo cùng loại tình huống)`); }
      else if (x.t === "S" && side < 0) { v = "skip"; rc = "short"; why = "tín hiệu bán nhưng spot không bán khống được – đứng ngoài"; }
      else if (S.pause) { v = "pause"; rc = "pause"; why = `tạm dừng: ${S.pause.why}`; }
      else if (spread > c.spread_max) { v = "skip"; rc = "spread"; why = `chênh lệch mua/bán ${spread.toFixed(2)} bps > ${c.spread_max} – bỏ qua vì chênh lệch quá rộng`; }
      else if (x.t === "F" && nearFunding(now, best.h)) { v = "skip"; rc = "funding"; why = "lệnh sẽ giữ qua giờ funding – đứng ngoài"; }
      else if (S.cool[id] && now < S.cool[id]) { v = "skip"; rc = "cool"; why = `vừa đóng lệnh coin này – nghỉ thêm ${Math.ceil((S.cool[id] - now) / 1000)} giây`; }
      else { v = "go"; why = `${cx} · ${ZONE_VI[zone]}: lệnh ảo ${pick.m[0] === "M" ? "maker" : "taker"} ${pick.m[1] === "D" ? "thoát linh hoạt quanh" : "giữ"} ${pick.h}s đã chứng minh: ${pick.st.n} lệnh, ròng TB +${pick.st.mean.toFixed(1)} bps (thận trọng +${pick.st.lcb.toFixed(1)})`; cand.push({ x, side, best: { ...pick, sc: pick.sc }, cost: pick.cost, vol, mid, spread, ctx: tc + bc, zone, keys: this.shKeys(pick.m, g, gk, zone, pick.h), mode: pick.m[0] }); }
      cnt[v === "order" || v === "hold" ? "hold" : v === "pause" ? "skip" : v] = (cnt[v === "order" || v === "hold" ? "hold" : v === "pause" ? "skip" : v] || 0) + 1;
      live[id] = { t: x.t, g, tc, bc, zone, rc, cT: r2(costT, 2), cM: r2(costM, 2), z15: r2(z15, 2), mid: r2(mid, 8), spread: r2(spread, 2), s: r2(s, 2), tfi: r2(tfi, 2), obi: r2(obi, 2), mz: r2(mz, 2), vol: r2(vol, 2), qv: r2(x.qv, 1), bin, side, cost: r2(cost, 2),
        best: best ? { h: best.h, exp: r2(best.exp, 2), raw: r2(best.raw, 2), se: r2(best.se, 2), net: r2(best.net, 2), n: best.n, nq: best.nq } : null, v, why };
    }
    // chọn: tối đa 1 lệnh mới mỗi giây – ứng viên có lợi thế ròng / √thời gian giữ cao nhất, trong giới hạn vị thế & số lệnh/giờ
    cand.sort((a, b) => b.best.sc - a.best.sc);
    const top = cand[0];
    S.ent = (S.ent || []).filter((t) => now - t < 300e3);
    const book = this.book();
    if (top) {
      if (nOpen >= c.max_pos) { live[top.x.id].v = "skip"; live[top.x.id].rc = "cap"; live[top.x.id].why = `đạt chuẩn nhưng đã mở ${nOpen}/${c.max_pos} vị thế`; }
      else if (hourN >= c.max_h) { live[top.x.id].v = "skip"; live[top.x.id].rc = "hour"; live[top.x.id].why = `đạt chuẩn nhưng đã ${hourN} lệnh trong 1 giờ (tối đa ${c.max_h})`; }
      // CÙNG CHIỀU = CÙNG 1 VÁN CƯỢC: nhiều coin cùng Long (hoặc cùng Short) lúc thị trường đảo sẽ thua cả loạt → giới hạn số lệnh cùng chiều & số lệnh mới trong 5 phút
      else if (book.ids.length && (this._rq = this.corrRisk([...book.ids, top.x.id], [...book.sides, top.side], now)) > c.max_side + 1e-9) {
        const r0 = this.corrRisk(book.ids, book.sides, now);
        live[top.x.id].v = "skip"; live[top.x.id].rc = "side";
        live[top.x.id].why = `đạt chuẩn nhưng rủi ro tương quan của danh mục sẽ thành ${this._rq.toFixed(1)} lệnh tương đương (đang ${r0.toFixed(1)}, tối đa ${c.max_side}) – lệnh này đi cùng nhịp với các lệnh đang giữ`;
      }
      else if (S.ent.length >= c.burst) { live[top.x.id].v = "skip"; live[top.x.id].rc = "burst"; live[top.x.id].why = `đã vào ${S.ent.length} lệnh trong 5 phút – chờ kết quả rồi mới vào tiếp (tối đa ${c.burst})`; }
      else { top.x.ctx = top.ctx; top.x.zone = top.zone; top.x.shk = top.keys; this.enter(top.x, top.side, top.best, top.cost, top.vol, now, top.mode); }
      for (const q of cand.slice(1)) { live[q.x.id].v = "skip"; live[q.x.id].rc = "better"; live[q.x.id].why = "đạt chuẩn nhưng có cơ hội tốt hơn trong giây này (mỗi giây tối đa 1 lệnh mới)"; }
    }
    this.live = live; this.cnt = cnt;
    // cầu dao kỷ luật: 50 lệnh gần nhất ròng âm → nghỉ 30 phút + nâng ngưỡng
    // chỉ tính lệnh thật đã qua kiểm nghiệm lệnh ảo, trong 24 giờ qua (lệnh cũ trước khi có kiểm nghiệm không làm bot tự trói tay)
    const T = S.trades.filter((t) => t.val && now - Date.parse(t.t1 + "Z") < 864e5).slice(-50);
    if (S.kadd > 1) S.kadd = 1;
    if (S.kadd > 0 && now - (S.brk || 0) > 2 * 3600e3 && now - (S.kdec || 0) > 3600e3) { S.kdec = now; S.kadd = Math.max(0, +(S.kadd - 0.2).toFixed(2)); }   // 2 giờ không phạm → mỗi giờ hạ dần ngưỡng
    // cầu dao NHANH: 6/8 lệnh lướt giây gần nhất (trong 2 giờ) thua → thị trường vừa đổi tính chất, nghỉ 60 phút cho bảng kiểm nghiệm kịp cập nhật
    const R8 = S.trades.filter((t) => t.strat !== "hook" && now - Date.parse(t.t1 + "Z") < 2 * 3600e3).slice(-8), s8 = R8.reduce((a, t) => a + t.net, 0);
    if (!S.pause && R8.length >= 8 && R8.filter((t) => t.net < 0).length >= 6 && s8 < 0 && (!S.brk2 || now - S.brk2 > 3 * 3600e3)) {
      S.brk2 = now;
      S.pause = { kind: "brk", why: `${R8.filter((t) => t.net < 0).length}/8 lệnh lướt giây gần nhất thua (ròng ${s8.toFixed(0)} bps) trong 2 giờ – thị trường vừa đổi tính chất; nghỉ 60 phút (Bắt râu sập vẫn chạy)`, until: now + 3600e3 };
      this.say(now, `⛔ ${S.pause.why}`, "stop"); this.note(`brk2:${now}`, 2, "⛔ Bot Phản Xạ nghỉ 60 phút", S.pause.why);
    }
    if (!S.pause && T.length >= 50 && T.reduce((a, t) => a + t.net, 0) < 0 && (!S.brk || now - S.brk > 3600e3)) {
      S.brk = now; S.kadd = Math.min(1, (S.kadd || 0) + 0.2);
      S.pause = { kind: "brk", why: `50 lệnh gần nhất ròng ${T.reduce((a, t) => a + t.net, 0).toFixed(1)} bps (âm) – phí đang ăn hết biên lời; nghỉ 30 phút, nâng ngưỡng vào lệnh lên ${(c.k + S.kadd).toFixed(1)}× chi phí khứ hồi`, until: now + 1800e3 };
      this.say(now, `⛔ ${S.pause.why}`, "stop"); this.note(`brk:${now}`, 2, "⛔ Bot Phản Xạ nghỉ 30 phút", S.pause.why);
    }
  }
  // ---------------------------------------------------------------- RỦI RO TƯƠNG QUAN CỦA DANH MỤC
  // Mỗi lệnh lướt giây được định cỡ theo rủi ro (cắt lỗ ∝ dao động) → mỗi lệnh ≈ 1 đơn vị rủi ro. Rủi ro danh mục = √(Σᵢⱼ sᵢ sⱼ ρᵢⱼ), sᵢ = ±1 (Long/Short),
  // ρ = tương quan lợi suất 1 phút trong 60 phút gần nhất. 3 lệnh cùng chiều tương quan hoàn toàn = 3; 9 lệnh độc lập = 3; Long A + Short B tương quan cao ≈ phòng hộ.
  // Thận trọng: ρ co về mô hình 1 nhân tố (ρᵢ,BTC × ρⱼ,BTC) vì 60 điểm còn nhiễu; phần "phòng hộ" chỉ được tính một nửa vì lúc sập mạnh tương quan dồn về 1.
  book() {
    const ids = [], sides = [];
    for (const [id, p] of Object.entries(this.S.pos)) if (p.strat !== "hook") { ids.push(id); sides.push(p.side); }
    for (const [id, o] of Object.entries(this.S.ord)) if (!ids.includes(id)) { ids.push(id); sides.push(o.side); }
    return { ids, sides };
  }
  rets(x, mm) {
    if (!x?.m1?.length) return null;
    if (x._rm?.mm === mm) return x._rm.m;
    const L = x.m1, m = new Map();
    for (let i = 1; i < L.length; i++) if (L[i][0] < mm && L[i][0] === L[i - 1][0] + 1 && L[i][1] > 0 && L[i - 1][1] > 0) m.set(L[i][0], Math.log(L[i][1] / L[i - 1][1]));
    x._rm = { mm, m }; return m;
  }
  pcorr(a, b) {
    if (!a || !b) return null;
    let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (const [k, va] of a) { const vb = b.get(k); if (vb == null) continue; n++; sa += va; sb += vb; saa += va * va; sbb += vb * vb; sab += va * vb; }
    if (n < 30) return null;
    const cv = sab - sa * sb / n, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
    return va > 0 && vb > 0 ? clamp(cv / Math.sqrt(va * vb), -1, 1) : null;
  }
  corrRisk(ids, sides, now) {
    const mm = Math.floor(now / 60000), R = ids.map((id) => this.rets(this.M[id], mm)), B = this.rets(this.M["BTC:F"] || this.M["BTC:S"], mm);
    const rb = ids.map((id, i) => (id.startsWith("BTC:") ? 1 : this.pcorr(R[i], B) ?? 0.6));      // chưa đủ dữ liệu → coi như đi cùng BTC khá chặt (thận trọng)
    let tot = 0;
    for (let i = 0; i < ids.length; i++) for (let j = 0; j < ids.length; j++) {
      let rho = 1;
      if (i !== j) { const f = rb[i] * rb[j], pc = ids[i].split(":")[0] === ids[j].split(":")[0] ? 1 : this.pcorr(R[i], R[j]); rho = pc == null ? f : 0.7 * pc + 0.3 * f; }
      let c = sides[i] * sides[j] * rho; if (c < 0) c *= 0.5;
      tot += c;
    }
    return Math.sqrt(Math.max(0, tot));
  }
  tradesLastHour(now) { let n = 0; for (let i = this.S.trades.length - 1; i >= 0 && now - Date.parse(this.S.trades[i].t1 + "Z") < 3600e3; i--) n++; return n; }

  // ---------------------------------------------------------------- vào / ra lệnh (sàn thử, khớp theo sổ lệnh thật)
  used() { let u = (this.sw ? this.sw.margin() : 0) + (this.q ? this.q.margin() : 0) + (this.lx ? this.lx.margin() : 0); for (const P of [...Object.values(this.S.pos), ...Object.values(this.S.ord)]) u += P.q * (P.e || P.px) / (P.t === "F" ? this.cfg.lev : 1); return u; }
  // 💰 SÀN THỬ KHÔNG BAO GIỜ HẾT TIỀN (Jason 23/12: "mỗi lần hết thì giả lập nạp thêm 100, ghi nhận vô chart"): lệnh ảo cần n USDT mà còn trống không đủ → nạp thêm từng 100 USDT ảo.
  //   Vốn ban đầu, đỉnh, mốc đầu ngày cùng cộng lên → tiền nạp KHÔNG bị tính là lời. Cỡ lệnh ảo tính trên tài sản KHÔNG gồm tiền nạp (sizeEq) → nạp thêm không làm lệnh phình ra rồi lại hết tiền.
  //   Chỉ là tiền ảo: tài khoản Binance tự tính cỡ lệnh + kiểm vốn thật ở scalper/live.mjs, không đọc các số này.
  sizeEq() { return Math.max(this.equity() - (this.S.dep || 0), (this.cfg?.capital || 1000) / 2); }
  need(n = 0, now = Date.now()) {
    const S = this.S, short = n - (this.equity() - this.used()); if (!(short > 0) || !Number.isFinite(short)) return 0;
    const a = Math.min(50, Math.ceil(short / DEP)) * DEP;
    S.cash += a; S.dep = (S.dep || 0) + a; S.start += a; S.peak += a; if (S.day) S.day.eq0 += a;
    const D = this.dayRec(now); if (D.eq0 != null) D.eq0 = r2(D.eq0 + a, 2); if (D.pk) D.pk += a; D.dep = (D.dep || 0) + a;
    S.depL = [...(S.depL || []).slice(-199), [Math.floor(now / 60000), a]];
    this.say(now, `💰 Sàn thử hết tiền ảo → nạp thêm ${a} USDT ảo (tổng đã nạp thêm ${S.dep} USDT). Tiền thật không liên quan.`, "info");
    return a;
  }
  enter(x, side, best, cost, vol, now, mode) {
    if (this.cfg?.sec_on === false) return;      // ⚡ lướt giây tắt trên sàn thử (công tắc ở 🎯 Phương pháp)
    const c = this.cfg, S = this.S, eq = this.sizeEq(), lev = x.t === "F" ? c.lev : 1;
    // thoát chủ yếu theo thời gian (bộ học đo kỳ vọng ở đúng h giây); cắt lỗ chặn rủi ro bất thường (4 lần biến động); chốt sớm khi giá chạy gấp đôi kỳ vọng
    const slb = Math.max(2 * cost, 4 * vol * Math.sqrt(best.h)), tpb = cost + 2 * best.exp;
    const notional = Math.min(eq * c.risk / 100 / (slb / 1e4), eq * lev);
    if (notional < 10) return;
    this.need(notional / lev, now);
    (S.ent ||= []).push(now);
    if ((mode || (c.mode === "maker" ? "M" : "T")) === "M") {
      const px = side > 0 ? x.bid : x.ask;
      S.ord[x.id] = { dx: !!best.m?.endsWith?.("D"), t: x.t, side, px, q: notional / px, queue: side > 0 ? x.b1q ?? x.bq : x.a1q ?? x.aq, t0: now, h: best.h, slb, tpb, exp: best.exp, raw: best.raw, g: x.g, ctx: x.ctx, zone: x.zone, shk: x.shk, cost };
      return;
    }
    this.open(x, side, side > 0 ? x.ask : x.bid, notional / (side > 0 ? x.ask : x.bid), "taker", best, slb, tpb, cost, now);
  }
  open(x, side, px, q, how, best, slb, tpb, cost, now) {
    const c = this.cfg, fr = x.t === "F" ? (how === "maker" ? c.fee_m : c.fee_t) : how === "maker" ? c.fee_ms : c.fee_ts, fee = q * px * fr / 100;
    this.S.cash -= fee;
    this.S.pos[x.id] = { id: this.S.seq++, dx: !!best.m?.endsWith?.("D"), t: x.t, side, e: px, q, fee, how, t0: now, h: best.h, sl: px * (1 - side * slb / 1e4), tp: px * (1 + side * tpb / 1e4), exp: best.exp, raw: best.raw, g: x.g, ctx: x.ctx, zone: x.zone, shk: x.shk, cost, slb, tpb };
    { const P = this.S.pos[x.id]; if (x.t === "F" && this.cfg.lq_sec && x.sym && this.S.dayHit !== vnDay(now)) try { this.io.onQuant?.({ act: "open", id: `sec:${P.id}`, k: "sec", name: "Lướt giây", legs: [{ sym: x.sym, side, w: 1, px }], sl: P.sl, exp: now + (P.h || 60) * 1000, why: `lướt giây ${how}` }); } catch (e) { this.err("lướt giây → tiền thật: " + e.message); } }      // ⚡ tiền thật đi theo lệnh sàn thử (bật riêng: lq_sec)
  }
  onTrade(x, p, q, side, now) {
    const o = this.S?.ord?.[x.id];
    if (o) {   // lệnh chờ maker: khớp khi có người khớp xuyên giá / hết hàng chờ phía trước ở đúng giá
      if (o.side > 0 && side < 0) { if (p < o.px) o.queue = 0; else if (p === o.px) o.queue -= q; }
      if (o.side < 0 && side > 0) { if (p > o.px) o.queue = 0; else if (p === o.px) o.queue -= q; }
      if (o.queue <= 0) { delete this.S.ord[x.id]; x.ctx = o.ctx; x.zone = o.zone; x.shk = o.shk; this.open(x, o.side, o.px, o.q, "maker", { h: o.h, exp: o.exp, raw: o.raw, m: o.dx ? "MD" : "M" }, o.slb, o.tpb, o.cost, now); }
    }
    this.shTrade(x, p, q, side, now);
    if (this.S?.hk?.[x.id]) this.hookTrade(x, p, now);
    if (this.S?.hkv?.[x.id]) this.hkvTrade(x, p, now);
  }
  onBook(x, now) {
    if (x.sh?.length) this.shBook(x, now);
    const P = this.S?.pos?.[x.id]; if (!P) return;
    const exitPx = P.side > 0 ? x.bid : x.ask;
    if (P.side > 0 ? exitPx <= P.sl : exitPx >= P.sl) this.close1(x, exitPx, "SL", now);
    else if (P.ux && (P.ux.dir > 0 ? exitPx >= P.ux.px : exitPx <= P.ux.px)) this.close1(x, exitPx, "UX", now);      // 🏁 tới giá anh hẹn
    else if (P.xm && P.e > 0 && (this.xw = extExit(P, P.side * (exitPx / P.e - 1) * 1e4, now))) this.close1(x, exitPx, this.xw, now);      // ⏱ gia hạn kiểu đỉnh nhịp nảy / hoà vốn
    else if (P.strat === "hook" && this.cfg.hk_tra > 0 && P.e > 0 && P.xm !== "man") {      // ✋ "giữ, tôi tự đóng" → không tự đóng (tắt đuổi lời & đỉnh nhịp) · 🪝 cắt lỗ đuổi: đã lời ≥ hk_tra bps → đóng khi trả lại hk_trg bps từ đỉnh lời
      const pr = P.side * (exitPx / P.e - 1) * 1e4; let tr = false;
      if (this.cfg.hk_trm) { const mi = Math.floor(now / 60e3); if (P.tmi != null && mi > P.tmi && !P.mk) { const pc = P.tlp; if (!(pc <= P.pk)) P.pk = pc; tr = P.pk >= this.cfg.hk_tra && pc <= P.pk - this.cfg.hk_trg; } if (P.tmi !== mi || P.tmi == null) P.tmi = mi; P.tlp = pr; }      // vòng 19: chỉ xét lúc nến phút đóng (lời ở giá cuối phút trước)
      else { if (!(pr <= P.pk)) P.pk = pr; tr = P.pk >= this.cfg.hk_tra && pr <= P.pk - this.cfg.hk_trg; }
      if (tr && P.side < 0 && !this.cfg.hk_sTr) { if (P.sxp == null) P.sxp = Math.round(pr); tr = false; }      // vòng 60: Short giữ đủ giờ – chỉ ghi lại đuổi lời lẽ ra đóng ở đâu để so
      if (tr) this.close1(x, exitPx, "TRAIL", now);
      else if (!P.xm && !P.npk && this.hookPeak(P, pr, now)) this.close1(x, exitPx, "PEAK", now);      // npk: anh đã bỏ luật này khi gia hạn
    }
    else if (P.side > 0 ? exitPx >= P.tp : exitPx <= P.tp) this.close1(x, exitPx, "TP", now);
  }
  // 🧪 sàn thử: ghi lời/lỗ (bps) mỗi phút từ lúc khớp; từ phút hk_u40 mà còn lỗ → báo "ra" khi nhịp nảy vừa tạo đỉnh (v đổi từ > 0 sang ≤ 0, a < 0)
  hookPeak(P, pr, now) {
    const c = this.cfg; if (Number.isFinite(pr) && !(pr >= (P.plo ?? 0))) P.plo = pr;      // đáy lời/lỗ của lệnh (mọi nhịp giá) – cho ngưỡng bật hk_ub
    const mi = Math.floor((now - P.t0) / 60000); if (!(mi > (P.pmi || 0))) return false;
    P.pmi = mi; const A = (P.pm ||= []); A.push(Math.round(pr)); if (A.length > 70) A.shift();
    const w = c.hk_uw || 9; if (!(c.hk_u40 > 0) || mi < c.hk_u40 || !(pr < 0) || A.length < w + 1) return false;
    if (c.hk_ub > 0 && pr - (P.plo ?? 0) < c.hk_ub) return false;      // vòng 21: chưa bật đủ hk_ub bps từ đáy → không coi là đỉnh nảy, giữ tiếp
    const d1 = sgVA(A.slice(-w)), d0 = sgVA(A.slice(-w - 1, -1));
    return d1.v <= 0 && d1.a < 0 && d0.v > 0;
  }
  manageTime(x, now) {
    const o = this.S.ord[x.id];
    if (o && now - o.t0 > 3000) delete this.S.ord[x.id];          // maker chờ quá 3 giây → huỷ
    const P = this.S.pos[x.id];
    if (P && P.dx) { const why = now - x.tb > 30000 ? "STALE" : this.dynExit(x, P.side, P.t0, P.h, P.e, now); if (why && !(P.keep && /^TIME/.test(why))) this.close1(x, P.side > 0 ? x.bid : x.ask, why, now); }
    else if (P && !P.keep && now - P.t0 >= P.h * 1000) this.close1(x, P.side > 0 ? x.bid : x.ask, "TIME", now);      // 📌 P.keep: anh bấm "Giữ" → không tự đóng khi hết giờ (cắt lỗ / chốt lời / cắt lỗ đuổi vẫn chạy)
    else if (P && now - x.tb > 30000) this.close1(x, P.side > 0 ? x.bid : x.ask, "STALE", now);   // mất dữ liệu coin này > 30 giây → đóng ở giá cuối
  }
  // PHÍ FUNDING (futures): lệnh còn mở đúng giờ chốt funding thì trả/nhận funding như trên sàn thật – Long trả khi tỉ lệ > 0, Short trả khi < 0.
  // Tỉ lệ lấy từ sàn (premiumIndex Binance / tickers Bybit), làm mới 5 phút/lần, 1 phút/lần khi sắp tới giờ chốt. Không lấy được tỉ lệ → không tính (ghi nhận nguồn).
  fundTick(now) {
    const S = this.S, src = SRC[this.F?.F?.src];
    const open = Object.entries(S.pos).filter(([, P]) => P.t === "F"); if (!open.length || !src?.fund) return;
    const due = open.some(([, P]) => P.fnext && P.fnext - now < 180e3);
    if (!this.frBusy && (!this.frAt || now - this.frAt > (due ? 60e3 : 300e3))) {
      this.frBusy = true;
      src.fund().then((m) => { if (m && Object.keys(m).length) { this.FR = m; this.frAt = Date.now(); } }).catch(() => {}).finally(() => { this.frBusy = false; });
    }
    for (const [id, P] of open) {
      const x = this.M[id], fr = this.FR?.[x?.sym]; if (!fr) continue;
      if (!P.fnext) { if (fr.next > now) { P.fnext = fr.next; P.frate = fr.r; } continue; }
      if (now < P.fnext) { if (fr.next === P.fnext) P.frate = fr.r; continue; }
      const px = x.bid && x.ask ? (x.bid + x.ask) / 2 : P.e, amt = -P.side * (P.frate || 0) * P.q * px;      // + = nhận, − = trả
      S.cash += amt; P.fund = (P.fund || 0) + amt; P.fn = (P.fn || 0) + 1;
      if (P.strat === "hook" && Math.abs(amt) >= 0.01) this.say(now, `💸 Funding ${id.split(":")[0]} ${P.side > 0 ? "Long" : "Short"}: ${amt >= 0 ? "nhận" : "trả"} ${Math.abs(amt).toFixed(3)} USDT (tỉ lệ ${((P.frate || 0) * 100).toFixed(4)}%)`, "info");
      P.fnext = fr.next > now ? fr.next : null; P.frate = fr.next > now ? fr.r : null;
    }
  }
  close1(x, px, why, now) {
    const c = this.cfg, S = this.S, P = S.pos[x.id]; if (!P) return;
    if (P.strat !== "hook" && P.t === "F") try { this.io.onQuant?.({ act: "close", id: `sec:${P.id}`, k: "sec", why }); } catch (e) { /* bỏ qua */ }
    const fee = P.q * px * (P.t === "F" ? c.fee_t : c.fee_ts) / 100, gross = P.side * P.q * (px - P.e);
    S.cash += gross - fee;
    delete S.pos[x.id];
    if (c.cool) S.cool[x.id] = now + c.cool * 1000;
    const n0 = P.q * P.e, fund = P.fund || 0, grossB = gross / n0 * 1e4, feeB = (P.fee + fee) / n0 * 1e4, fundB = fund / n0 * 1e4, net = grossB - feeB + fundB, usd = gross - fee - P.fee + fund;      // funding đã cộng/trừ vào tiền mặt lúc chốt
    const t = { id: P.id, k: x.id, ov: P.ov, t: P.t, side: P.side, how: P.how, e: r2(P.e, 8), x: r2(px, 8), hold: r2((now - P.t0) / 1000, 1), gross: r2(grossB, 2), fee: r2(feeB, 2), net: r2(net, 2), usd: r2(usd, 3), exp: r2(P.exp, 2), raw: r2(P.raw, 2), cost: r2(P.cost, 2), h: P.h, g: P.g || x.g, ctx: P.ctx || null, zone: P.zone || null, why, fund: fund ? r2(fundB, 2) : undefined, fu: fund ? r2(fund, 4) : undefined, c0: P.c0 ? +P.c0.toPrecision(8) : undefined, ts: P.ts ? iso(P.ts) : undefined, lvp: P.lvp || undefined, val: !!P.shk, strat: P.strat || "sec", lv: P.lv || undefined, shock: P.R || undefined, sx: P.sxp ?? undefined, t0: iso(P.t0), t1: iso(now) };
    S.trades = [...S.trades.slice(-299), t];
    try { this.io.onTrade?.({ env: "paper", strat: P.strat || "sec", k: x.id, side: P.side, q: P.q, e: P.e, x: px, t1: iso(P.t0), t2: iso(now), fee: P.fee + fee, fund, pnl: usd, why, lv: P.lv, R: P.R, mk: P.how }); } catch (e) { /* bỏ qua */ }
    if (!S.days) this.daysInit(); else this.dayAdd(t, P.fee + fee);
    const st = S.stats; st.n++; st.gross += gross; st.fees += P.fee + fee; st.net += usd; if (usd > 0) st.win++;
    const b = (S.by[P.t] ||= { n: 0, net: 0, fees: 0, win: 0 }); b.n++; b.net += usd; b.fees += P.fee + fee; if (usd > 0) b.win++;
    const bs = ((S.byS ||= {})[P.strat || "sec"] ||= { n: 0, net: 0, fees: 0, win: 0, bps: 0 }); bs.n++; bs.net += usd; bs.fees += P.fee + fee; bs.bps += net; { const q = (bs.q ||= { n: 0, s: 0, sq: 0 }); q.n++; q.s += net; q.sq += net * net; } if (usd > 0) bs.win++;
    if (P.shk) this.shAdd(P.shk, net, true, now);
    if (P.bx && why !== "BTC") this.bxAdd(P.bx.ep, clamp(P.side * (P.bx.px - px) / P.e * 1e4, -1000, 1000));      // lệnh thật giữ qua cú sốc BTC: thoát lúc đó thì hơn/kém bao nhiêu      // kết quả lệnh thật cũng cộng vào kiểm nghiệm (cùng thước đo)
    const D = (S.dstat ||= { d: vnDay(now), n: 0, net: 0, fees: 0, win: 0 }); D.n++; D.net += usd; D.fees += P.fee + fee; if (usd > 0) D.win++;
    this.note(`t:${P.id}`, P.strat === "hook" ? 2 : 1, `🧪 SÀN THỬ · ${P.strat === "hook" ? "🪝" : "⚡"} ${x.id.split(":")[0]} ${P.side > 0 ? "Long" : "Short"} ${usd >= 0 ? "+" : ""}${usd.toFixed(2)} USDT`, `${{ TP: "chốt lời", SL: "cắt lỗ", UX: "tới giá anh hẹn", TIME: "hết thời gian giữ", "TIME+": "hết giờ (đã giữ thêm vì tín hiệu còn thuận)", REV: "tín hiệu đảo chiều – thoát sớm", BTC: "BTC sốc ngược chiều – thoát ngay", STALE: "mất dữ liệu", TRAIL: "cắt lỗ đuổi (đã lời rồi trả lại)" }[why] || why} · ${net >= 0 ? "+" : ""}${(net / 100).toFixed(2)}% sau phí\nVào ${+P.e.toPrecision(6)} → ra ${+px.toPrecision(6)} · ${(P.q * P.e).toFixed(2)} USDT · giữ ${(now - P.t0) >= 120e3 ? `${Math.round((now - P.t0) / 60000)} phút` : `${((now - P.t0) / 1000).toFixed(0)}s`} · phí ${(P.fee + fee).toFixed(3)}${fund ? ` · funding ${fund >= 0 ? "+" : ""}${fund.toFixed(3)}` : ""}\nHôm nay ${D.n} lệnh · ${D.net >= 0 ? "+" : ""}${D.net.toFixed(2)} USDT · tài sản sàn thử ${this.equity().toFixed(2)} USDT`, "#/bot/scalp", P.strat === "hook" ? `hk:${x.id}:${P.ts}` : null);
  }

  // ---------------------------------------------------------------- 🪝 BẮT RÂU SẬP – đặt lệnh chờ sâu sau cú sốc 1 phút
  // Kiểm chứng (research/round3.py, ~900 mã Binance futures, khối lượng đúng thời điểm, khớp phải xuyên qua giá chờ 5 bps, thoát taker + trượt 10 bps):
  // trong mẫu 7–9/2026 và ngoài mẫu 10/2026 đều ròng dương sau phí; lời dồn vào các cú sập lớn cả thị trường, đuôi lỗ dày → cỡ lệnh nhỏ, có cắt lỗ thảm hoạ.
  hookBar(x, b, now) {
    const c = this.cfg, S = this.S; if (!(c?.hk_on || (c?.lv_on && c?.lv_hk !== false)) || !S || (x.t === "S" && !c.hk_spot) || !(x.qv >= Math.max(2, c.min_vol))) return;      // kiểm chứng chỉ trên coin khối lượng 24h ≥ 2 triệu USD
    const L = x.m1, n = L.length; if (n < 42 || L[n - 1] !== b) return;
    const prev = L[n - 2]; if (!(prev[1] > 0 && b[1] > 0)) return;
    const r = Math.log(b[1] / prev[1]);
    let sm = 0, sq = 0, k = 0; const vs = [];
    for (let i = Math.max(1, n - 61); i < n - 1; i++) { const ri = Math.log(L[i][1] / L[i - 1][1]); if (Number.isFinite(ri)) { sm += ri; sq += ri * ri; k++; } if (L[i][4] > 0) vs.push(L[i][4]); }
    if (k < 40) return;
    const sd = Math.sqrt(Math.max(1e-14, (sq - sm * sm / k) / (k - 1))), R = Math.abs(r) * 1e4, z = Math.abs(r) / sd;
    const H = (this.hkStat ||= { seen: 0, vol: 0, placed: 0, last: null });
    if (R < c.hk_r || z < c.hk_z) return;
    H.seen++; this.dayRec(now).seen++;
    { const side0 = r < 0 ? 1 : -1, Rc = (this.hkRc ||= []).filter((e) => b[0] - e.m <= 2); Rc.push({ id: x.id, side: side0, m: b[0] }); this.hkRc = Rc.slice(-60); }      // cú sốc gần đây (đếm "cả nhóm")
    vs.sort((a, q) => a - q); const med = vs.length >= 20 ? vs[vs.length >> 1] : 0;
    const base = x.id.split(":")[0], side = r < 0 ? 1 : -1;
    H.last = { k: x.id, at: iso(now), R: r2(r * 1e4, 0), z: r2(z, 1), vx: med > 0 ? r2((b[4] || 0) / med, 1) : null };
    const V = (why) => this.hkvAdd(x, side, b, r, R, why, now);      // đi theo ẢO cú sốc bị bộ lọc chặn → kiểm chứng bộ lọc bằng số liệu thật
    if (!(med > 0 && (b[4] || 0) >= c.hk_v * med)) { H.last.why = "khối lượng chưa đủ lớn"; if (med > 0) this.hkvAdd(x, side, b, r, R, "vol", now, (b[4] || 0) < 5 * med ? "vol_lo" : "vol_hi"); return; }
    H.vol++;
    // BỘ LỌC (kiểm chứng 01/2025–10/2026, ~900 mã, 45.800 cú sốc – research/round4.py; sau lỗ 27/10 ở Q, BULLA bắt 2–3 lần liền):
    // coin đã có cú sốc khác trong hk_f6 giờ = đang bơm/xả liên tục → bỏ. (Kết hợp với lọc "dao rơi" bên dưới: TB +26 → +91 bps/lệnh, đuôi lỗ nhỏ hơn)
    // Bộ nhớ trong máy chỉ là phương án dự phòng: sau mỗi lần khởi động lại / cập nhật nó trống → còn tính lại từ nến 1 phút của sàn (hookHist) ngay lúc có cú sốc.
    const SK = ((S.hkShk ||= {})[x.id] ||= []).filter((t) => now - t < 48 * 3600e3), mem = SK.filter((t) => now - t < c.hk_f6 * 3600e3).length;
    SK.push(now); S.hkShk[x.id] = SK.slice(-30);
    // "xả sau bơm": 15 phút trước cú sốc giá đã chạy CÙNG hướng lệnh > hk_r15 bps (vd. vừa bơm +1% rồi sập) → cú sốc là xả hàng, ít bật lại.
    // Vòng 5: nhóm này TB −56 bps/lệnh, thua 3/4 nửa năm; bỏ đi (cùng chờ ≤ 8p, khối lượng ≥ 8×) → lợi nhuận 22 tháng +23% → +51%, sụt tối đa −20% → −9%.
    // Vòng 7 (research/r7_port.py, 01/2025–10/2026, mô phỏng tối đa 6 lệnh cùng lúc): với Long, các lệnh bộ lọc này chặn TB +91 bps (chặn nhầm lệnh lời),
    // với Short TB −109 bps (chặn đúng) → chỉ áp cho Short: lợi nhuận 22 tháng +40% → +49%, sụt tối đa 13,4% → 12,8%. hk_r15L = true để áp lại cho cả Long.
    const r15 = n >= 18 && L[n - 17][1] > 0 ? side * (prev[1] / L[n - 17][1] - 1) * 1e4 : null;
    if (c.hk_r15 && (side < 0 || c.hk_r15L) && r15 != null) {
      if (r15 > c.hk_r15) { H.r15 = (H.r15 || 0) + 1; this.dayRec(now).r15 = (this.dayRec(now).r15 || 0) + 1; H.last.why = `15 phút trước đó giá vừa ${side > 0 ? "tăng" : "giảm"} ${(r15 / 100).toFixed(1)}% – cú sốc là xả sau bơm, ít bật lại, không bắt`; V("r15"); this.say(now, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${R.toFixed(0)} bps – BỎ QUA: ${H.last.why}`, "info"); return; }
    }
    if (x.t === "S" && side < 0) { H.last.why = "spot không bán khống"; return; }
    if (S.hkc[x.id] > now) { H.last.why = "vừa bắt coin này"; return; }      // tín hiệu trùng (đã gửi trong 30 phút) – áp cho cả hai sàn
    // 🔌 TÁCH SÀN THỬ / TIỀN THẬT (21/12, sau ZK): các giới hạn dưới đây đếm trên SÀN THỬ (lệnh ảo đang mở, sàn thử dừng vì lỗ ngày, số lần bắt ảo đang mở)
    //   → chỉ chặn LỆNH ẢO. Tài khoản Binance tự kiểm đủ bộ giới hạn của nó bằng số liệu THẬT (scalper/live.mjs place(): lỗ ngày, tối đa lần bắt, "cả nhóm",
    //   trùng coin, vốn) → tín hiệu vẫn gửi sang dù sàn thử bị chặn.
    const G = this.hkGrp(x, side, b); H.last.grp = G.grp ? 1 : 0; H.last.brd = G.brd;
    // lọc "dao rơi": giá 4 giờ qua đã đi NGƯỢC hướng lệnh > hk_knife % (bắt đáy trong xu hướng sập / bán đỉnh trong xu hướng bơm) → bỏ. Lấy nến 15 phút từ sàn (cú sốc hiếm nên gọi thêm không tốn)
    this.hookHist(x, side, b[1], b[0]).then(async (hh) => {
      const t1 = Date.now(), prior = Math.max(mem, hh.prior || 0);
      if (c.hk_f6 && prior) { H.f6 = (H.f6 || 0) + 1; this.dayRec(t1).f6++; H.last.why = `coin đã có ${prior} cú sốc khác trong ${c.hk_f6} giờ qua – đang bơm/xả liên tục, không bắt`; V("f6"); this.say(t1, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${R.toFixed(0)} bps – BỎ QUA: ${H.last.why}`, "info"); return; }
      // phí funding: lệnh sẽ còn mở lúc chốt funding và phải TRẢ ≥ hk_fund bps → bỏ. Kiểm chứng (research/funding5.py): TB funding chỉ −0,6 bps/lệnh,
      // nhưng 0,6% số lệnh mất 0,5–2% vì funding – hầu hết là Short coin đang bị ép giá (funding âm sâu), giá cũng thường chạy ngược.
      if (c.hk_fund && hh.fr && hh.fr.next > t1 && hh.fr.next < t1 + (c.hk_w + c.hk_h + 1) * 60e3) {
        const pay = side * hh.fr.r * 1e4;      // > 0: lệnh phải trả
        if (pay >= c.hk_fund) { H.fund = (H.fund || 0) + 1; H.last.why = `sắp chốt funding ${(hh.fr.r * 100).toFixed(3)}% – lệnh ${side > 0 ? "Long" : "Short"} sẽ phải trả ${(pay / 100).toFixed(2)}%, không bắt`; V("fund"); this.say(t1, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${R.toFixed(0)} bps – BỎ QUA: ${H.last.why}`, "info"); return; }
      }
      const r4 = hh.r4 != null ? hh.r4 : await this.hookKnife(x, side, b[1]);
      if (r4 != null && c.hk_knife && r4 <= -c.hk_knife * 100) { H.knife = (H.knife || 0) + 1; this.dayRec(t1).knife++; H.last.why = `dao rơi: 4 giờ qua giá đã đi ngược hướng lệnh ${(r4 / 100).toFixed(1)}% – không bắt`; V("knife"); this.say(t1, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${R.toFixed(0)} bps – BỎ QUA: ${H.last.why}`, "info"); return; }
      if (S.hkc[x.id] > t1) return;
      this.hookPlace(x, side, b, r, R, z, med, now, r15, G, this.hkPaperBlock(x, G));      // tính lại lúc đặt (sau khi lấy nến)
    }).catch((e) => this.err("hook " + e.message));
  }
  // 🧩 "cả nhóm sập" lúc bot quyết định: tỷ lệ coin cùng loại (futures/spot) cũng sập ≥ 1% theo chiều cú sốc trong cùng phút (≥ 10%),
  // hoặc ≥ 2 coin khác cùng sốc cùng chiều trong 2 phút. (Nghiên cứu dùng thêm 10 coin tương quan cao nhất – trên máy chủ thay bằng cụm cú sốc.)
  hkGrp(x, side, b) {
    let n = 0, dn = 0;
    for (const y of Object.values(this.M)) {
      if (y === x || y.t !== x.t) continue; const L = y.m1, k = L?.length; if (!(k >= 2)) continue;
      let i = k - 1; while (i > 0 && L[i][0] > b[0]) i--; if (L[i][0] !== b[0] || !(L[i - 1]?.[1] > 0) || !(L[i][1] > 0)) continue;
      n++; if (side * (L[i][1] / L[i - 1][1] - 1) * 1e4 <= -100) dn++;
    }
    const brd = n >= 30 ? +(dn / n).toFixed(3) : null, clu = (this.hkRc || []).filter((e) => e.id !== x.id && e.side === side && Math.abs(b[0] - e.m) <= 2).length;
    return { grp: (brd != null && brd >= 0.1) || clu >= 2, brd, clu };
  }
  // ---- KIỂM CHỨNG BỘ LỌC: cú sốc bị chặn vẫn được "đặt" 2 lệnh chờ ẢO y hệt (không tốn tiền), khớp & thoát theo giá thật, cùng phí như lệnh thật.
  // Bộ lọc đúng khi các lệnh ảo nó chặn TB lỗ (hoặc kém hẳn lệnh thật). Kết quả: S.hkvS[lý do] = {n cú sốc, f lệnh khớp, sum bps, win}, S.hkvL = 40 lần gần nhất.
  hkvAdd(x, side, b, r, R, why, now, sub) {      // sub: nhóm con (bộ lọc khối lượng: "vol_lo" < 5×, "vol_hi" 5× → ngưỡng) – thống kê riêng để biết nên hạ ngưỡng tới đâu
    const c = this.cfg, S = this.S, V = (S.hkv ||= {}); if (V[x.id] || (x.t === "S" && side < 0)) return;
    const mv = Math.abs(Math.expm1(r)), c0 = b[1], lvs = this.hkLv(now).lv; if (!lvs.length) return;
    V[x.id] = { why, sub: sub || undefined, side, t0: now, exp: now + c.hk_w * 60000, R: r2(R, 0), c0, lv: lvs.map((d) => ({ d, px: c0 * (1 - side * d * mv), f: 0, t: 0 })) };
    for (const k of [why, sub].filter(Boolean)) { const st = ((S.hkvS ||= {})[k] ||= { n: 0, f: 0, sum: 0, win: 0 }); st.n++; }
  }
  hkvTrade(x, p, now) {
    const v = this.S.hkv[x.id]; if (!v || now > v.exp) return;
    for (const l of v.lv) { if (l.f) continue; const th = l.px * (1 - v.side * 5 / 1e4); if (v.side > 0 ? p < th : p > th) { l.f = 1; l.t = now; v.tf ||= now; } }
  }
  hkvTick(now) {
    const S = this.S, c = this.cfg; if (!S?.hkv) return;
    for (const [id, v] of Object.entries(S.hkv)) {
      const x = this.M[id];
      if (!v.tf) { if (now > v.exp) { delete S.hkv[id]; this.hkvDone(id, v, null); } continue; }
      if (now < v.tf + c.hk_h * 60e3) continue;
      if (!x?.bid || !x?.ask) { if (now > v.tf + (c.hk_h + 10) * 60e3) delete S.hkv[id]; continue; }
      const xp = v.side > 0 ? x.bid : x.ask, cost = (x.t === "F" ? c.fee_m + c.fee_t : c.fee_ms + c.fee_ts) * 100;
      const L = v.lv.filter((l) => l.f).map((l) => v.side * (xp / l.px - 1) * 1e4 - cost);
      delete S.hkv[id]; this.hkvDone(id, v, L);
    }
  }
  hkvDone(id, v, L) {
    const S = this.S;
    for (const k of [v.why, v.sub].filter(Boolean)) {      // sq: tổng bình phương → độ lệch chuẩn, sai số (trang chỉ kết luận khi chênh vượt 2 lần sai số)
      const st = ((S.hkvS ||= {})[k] ||= { n: 0, f: 0, sum: 0, win: 0 });
      if (L?.length) { const q = (st.q ||= { n: 0, s: 0, sq: 0 }); for (const b of L) { st.f++; st.sum += b; q.n++; q.s += b; q.sq += b * b; if (b > 0) st.win++; } }
    }
    S.hkvL = [...(S.hkvL || []).slice(-39), { k: id, why: v.why, side: v.side, R: v.R, at: iso(v.t0), nf: L?.length || 0, net: L?.length ? r2(L.reduce((a, q) => a + q, 0) / L.length, 1) : null }];
  }
  // Lịch sử 1 phút ~8 giờ ngay trước cú sốc, lấy thẳng từ sàn (1 lần gọi, cú sốc hiếm): số cú sốc khác trong hk_f6 giờ (cùng chuẩn: ≥ hk_r bps, z ≥ hk_z, khối lượng ≥ hk_v×)
  // và giá 4 giờ qua đi theo/ngược hướng lệnh. Không phụ thuộc bộ nhớ trong máy → khởi động lại / cập nhật xong vẫn lọc đúng ngay. Lỗi mạng → {null} (dùng dự phòng).
  async hookHist(x, side, c0, tb) {
    const c = this.cfg, out = { r4: null, prior: null };
    try {
      const f = this.F[x.t], u = SRC[f?.src]?.bars?.(x.sym); if (!u || !u.includes("limit=62")) return out;
      const r = await get(u.replace("limit=62", "limit=500")); if (!r.ok) return out;
      const K = await r.json(); if (!Array.isArray(K)) return out;
      const B = K.map((k) => [Math.floor(+k[0] / 60000), +k[4], +k[7]]).filter((k) => k[0] < tb && k[1] > 0), n = B.length;
      if (n >= 241) out.r4 = side * (c0 / B[n - 240][1] - 1) * 1e4;
      if (n < 120) return out;
      const lr = B.map((k, i) => (i ? Math.log(k[1] / B[i - 1][1]) : 0)), from = tb - c.hk_f6 * 60;
      let cnt = 0;
      for (let i = 61; i < n; i++) {
        if (B[i][0] < from) continue;
        const R = Math.abs(lr[i]) * 1e4; if (R < c.hk_r) continue;
        let sm = 0, sq = 0; const vs = [];
        for (let j = i - 60; j < i; j++) { sm += lr[j]; sq += lr[j] * lr[j]; vs.push(B[j][2]); }
        const sd = Math.sqrt(Math.max(1e-14, (sq - sm * sm / 60) / 59)); vs.sort((a, q) => a - q);
        if (Math.abs(lr[i]) / sd >= c.hk_z && B[i][2] >= c.hk_v * vs[30]) { cnt++; i += 29; }      // gộp các nến sốc liền nhau (30 phút) thành 1 lần
      }
      out.prior = cnt;
      if (u.includes("fapi.binance.com")) {      // funding sắp chốt có rơi vào lúc chờ + giữ lệnh không, tỉ lệ bao nhiêu
        const q = await get(`https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${x.sym}`);
        if (q.ok) { const j = await q.json(); if (+j.nextFundingTime > 0) out.fr = { r: +j.lastFundingRate || 0, next: +j.nextFundingTime }; }
      }
    } catch (e) { /* dùng dự phòng */ }
    return out;
  }
  async hookKnife(x, side, c0) {
    try {      // lỗi mạng → không lọc được thì vẫn bắt (như trước khi có bộ lọc)
      const f = this.F[x.t], u = SRC[f?.src]?.bars?.(x.sym); if (!u) return null;
      const r = await get(u.replace("interval=1m&limit=62", "interval=15m&limit=20")); if (!r.ok) return null;
      const K = await r.json(); if (!Array.isArray(K) || K.length < 18) return null;
      const c4 = +K[K.length - 17][4]; return c4 > 0 ? side * (c0 / c4 - 1) * 1e4 : null;
    } catch (e) { return null; }
  }
  // NGÀY VẮNG (Jason 07/11/2026, vòng 12): từ hk_adH giờ (giờ VN) mà hôm nay chưa có cú sốc nào khớp → các cú sốc còn lại trong ngày chờ gần hơn (hk_adD1 / hk_adD2).
  // Kiểm chứng 674 ngày: từ 12h → 0,75× / 1,0×: +158% so với +144% (sụt 8,9% so với 9,4%); các mốc 16h–22h không hơn. Đếm khớp: sàn thử nếu bật, không thì tài khoản Binance.
  hkLv(now, live = false) {      // live: đếm khớp của TÀI KHOẢN BINANCE (21/12 – mức chờ gửi tiền thật không theo số lần khớp ẢO nữa)
    const c = this.cfg, D = this.dayRec(now), hf = c.hk_on && !live ? D.hf || 0 : D.hfl || 0;
    const ad = !!c.hk_ad && Math.floor((now / 3600e3 + 7) % 24) >= c.hk_adH && hf === 0;
    if (ad && !D.adSaid) { D.adSaid = 1; this.say(now, `🪝 Đã ${c.hk_adH}h mà hôm nay chưa khớp lệnh nào → các cú sốc còn lại trong ngày chờ GẦN hơn ở ${c.hk_adD1}× / ${c.hk_adD2}× (khớp được 1 lần là quay lại ${c.hk_d1}× / ${c.hk_d2}×)`, "info"); }
    return { ad, lv: (ad ? [c.hk_adD1, c.hk_adD2] : [c.hk_d1, c.hk_d2]).filter((d) => d > 0) };
  }
  hkLiveFill(now) { const D = this.dayRec(now); D.hfl = (D.hfl || 0) + 1; }
  // lý do sàn thử KHÔNG được đặt lệnh ảo cho cú sốc này ("" = được) – chỉ dùng số liệu sàn thử
  hkPaperBlock(x, G) {
    const c = this.cfg, S = this.S;
    if (S.hk[x.id] || S.pos[x.id]) return "sàn thử đang có lệnh trên coin này";
    // không dừng khi lỗ trong ngày, không giới hạn số lần bắt cùng lúc (Jason 23/12). hk_max vẫn áp cho Binance thật ở scalper/live.mjs; lệnh ảo mở quá mức đó được đánh dấu `ov` để tách khi so sánh.
    if (G?.grp && c.hk_gmax > 0) { const ga = Object.values(S.hk).filter((h) => h.grp).length + Object.values(S.pos).filter((p) => p.strat === "hook" && p.grp).length;
      if (ga >= c.hk_gmax) return `cả thị trường đang sập cùng lúc – sàn thử đã có ${ga}/${c.hk_gmax} lần bắt "cả nhóm" đang mở`; }
    return "";
  }
  hookPlace(x, side, b, r, R, z, med, now, r15 = null, G = null, pb = "") {
    const c = this.cfg, S = this.S, H = this.hkStat, base = x.id.split(":")[0];
    const ag = b[5] >= 0 && b[5] <= 1 ? (side > 0 ? 1 - b[5] : b[5]) : null, agX = c.hk_ag > 0 && c.hk_agX > 1 && side > 0 && ag != null && ag * 100 >= c.hk_ag ? c.hk_agX : 1;      // 🧪 bán tháo chủ động ≥ hk_ag → cỡ lệnh sàn thử × hk_agX (chỉ Long)
    const eq = this.sizeEq(), lev = x.t === "F" ? c.lev : 1, notional = eq * c.hk_size / 100 * agX * (side < 0 ? (c.hk_sSz > 0 ? c.hk_sSz : 50) / 100 : 1);
    const AD = this.hkLv(now), lvs = AD.lv; if (!lvs.length) { H.last.why = "không có mức chờ"; return; }
    // 🐛 21/12 (ZK 14:01 bị bỏ "không đủ vốn" dù tài khoản Binance còn trống): vốn ẢO của sàn thử hết (các danh mục phòng thử nghiệm 🧪 giữ hết) thì trước đây
    //   hàm dừng luôn → tài khoản Binance không nhận được tín hiệu. Tiền thật tự tính cỡ lệnh + kiểm vốn thật riêng (scalper/live.mjs) → vẫn gửi, chỉ bỏ lệnh ảo.
    if (!pb && notional < 10) pb = "cỡ lệnh sàn thử dưới 10 USDT";
    const paperOk = !pb;
    const mv = Math.abs(Math.expm1(r)), c0 = b[1], each = notional / lvs.length;
    // vào ngay: chỉ cú SẬP (Long) khi 15 phút trước giá đã giảm ≥ hk_mk15 bps – kiểm chứng vòng 8; Short vào ngay chỉ +29 bps nên không dùng
    const mk = c.hk_mk && c.hk_mkS > 0 && side > 0 && x.t === "F" && r15 != null && r15 <= -c.hk_mk15 && x.ask > 0, mkN = mk ? eq * c.hk_mkS / 100 : 0;
    if (c.hk_on && paperOk) this.need((notional + mkN) / lev, now);      // hết tiền ảo → nạp thêm rồi vẫn đặt lệnh ảo
    const LV = lvs.map((d) => { const px = c0 * (1 - side * d * mv); return { d, px, q: each / px, f: 0 }; });
    if (mk && (mkN >= 10 || !paperOk)) LV.unshift({ d: 0, mk: 1, px: x.ask, q: mkN / x.ask, f: 0 });
    // mức chờ gửi TIỀN THẬT: "ngày vắng" tính theo số lần khớp của tài khoản Binance (sàn thử khớp ≠ tiền thật khớp)
    const lvL = this.hkLv(now, true).lv, sigLv = (lvL.join() === lvs.join() ? LV : [...LV.filter((l) => l.mk), ...lvL.map((d) => ({ d, px: c0 * (1 - side * d * mv) }))]).map((l) => ({ d: l.d, px: l.px, mk: l.mk || 0 }));
    if (!c.hk_on || !paperOk) {      // 🧪 sàn thử tắt, 💰 tiền thật bật: chỉ gửi tín hiệu cho tài khoản Binance, không đặt lệnh ảo
      if (!(c.lv_on && c.lv_hk !== false)) { H.last.why = pb || "sàn thử tắt"; if (pb) this.say(now, `🪝 ${base} – BỎ QUA: ${pb}`, "info"); return; }      // tiền thật cũng tắt → không gửi đi đâu
      S.hkc[x.id] = now + 30 * 60000; H.last.why = c.hk_on ? `${pb} – chỉ gửi tiền thật` : "sàn thử tắt – chỉ gửi tiền thật";
      try { this.io.onHook?.({ id: x.id, side, c0, mv, R: r2(R, 0), z: r2(z, 1), t0: now, exp: now + c.hk_w * 60000, hold: c.hk_h, stop: c.hk_stop, mkS: LV[0].mk ? c.hk_mkS : 0, lv: sigLv, ag, grp: G?.grp ? 1 : 0, brd: G?.brd ?? null }); } catch (e) { this.err("live " + e.message); }
      this.say(now, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${Math.abs(r * 1e4).toFixed(0)} bps → chỉ gửi tài khoản Binance (${c.hk_on ? pb : "sàn thử Bắt râu sập đang tắt"})`, "info");
      return;
    }
    const ov = Object.keys(S.hk).length + Object.values(S.pos).filter((p) => p.strat === "hook").length >= c.hk_max ? 1 : undefined;      // mở quá mức tối đa của tiền thật
    S.hk[x.id] = { ov, t: x.t, side, t0: now, exp: now + c.hk_w * 60000, mv, R: r2(R, 0), z: r2(z, 1), c0, grp: G?.grp ? 1 : 0, r15: r15 != null ? r2(r15, 0) : null, lv: LV, ag: ag != null ? r2(ag, 3) : null, agX };
    if (agX > 1) this.say(now, `🧪 ${base}: ${(ag * 100).toFixed(0)}% khối lượng nến sốc là bán tháo chủ động (≥ ${c.hk_ag}%) → cỡ lệnh sàn thử ×${c.hk_agX}`, "info");
    S.hkc[x.id] = now + 30 * 60000; H.placed++; this.dayRec(now).placed++; H.last.why = "đã đặt lệnh chờ"; if (LV[0].mk) H.mk = (H.mk || 0) + 1;
    try { this.io.onHook?.({ id: x.id, side, c0, mv, R: r2(R, 0), z: r2(z, 1), t0: now, exp: now + c.hk_w * 60000, hold: c.hk_h, stop: c.hk_stop, mkS: LV[0].mk ? c.hk_mkS : 0, lv: sigLv, ag, grp: G?.grp ? 1 : 0, brd: G?.brd ?? null }); } catch (e) { this.err("live " + e.message); }
    const pxs = LV.filter((l) => !l.mk).map((l) => +l.px.toPrecision(6)).join(" / ");
    const mkTx = LV[0].mk ? ` + MUA NGAY ${+x.ask.toPrecision(6)} (15 phút trước đã giảm ${(-r15 / 100).toFixed(1)}%)` : "";
    this.say(now, `🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${Math.abs(r * 1e4).toFixed(0)} bps trong 1 phút (z ${z.toFixed(1)}, khối lượng ${(b[4] / med).toFixed(1)}×) → chờ ${side > 0 ? "mua" : "bán"} ở ${pxs}${mkTx}${AD.ad ? " · ngày vắng → chờ gần" : ""}`, "info");
    this.note(`hk:${x.id}:${b[0]}`, 1, `🧪 SÀN THỬ · 🪝 ${base} ${side > 0 ? "sập" : "vọt"} ${Math.abs(r * 100).toFixed(1)}% trong 1 phút`, `${LV[0].mk ? "Mua ngay + đ" : "Đ"}ặt lệnh chờ ${side > 0 ? "mua" : "bán"} ở ${pxs} (sàn thử) – chờ tối đa ${c.hk_w} phút, khớp thì giữ ${c.hk_h} phút.`, "#/bot/scalp", `hk:${x.id}:${now}`);
    if (LV[0].mk) { LV[0].f = 1; this.hookFill(x, S.hk[x.id], LV[0], now); }
  }
  hookTrade(x, p, now) {
    const H = this.S.hk[x.id]; if (!H) return;
    if (!(H.side > 0 ? p >= H.bx : p <= H.bx)) H.bx = p;      // giá xa nhất đã tới trong lúc chờ (đo lệnh hụt thiếu bao nhiêu)
    for (const l of H.lv) { if (l.f) continue; const th = l.px * (1 - H.side * 5 / 1e4); if (H.side > 0 ? p < th : p > th) { l.f = 1; this.hookFill(x, H, l, now); } }
    if (H.lv.every((l) => l.f)) delete this.S.hk[x.id];
  }
  hookFill(x, H, l, now) {
    const c = this.cfg, S = this.S, fr = l.mk ? (x.t === "F" ? c.fee_t : c.fee_ts) : x.t === "F" ? c.fee_m : c.fee_ms, fee = l.q * l.px * fr / 100, P = S.pos[x.id];
    const stop = (e) => (c.hk_stop ? e * (1 - H.side * c.hk_stop / 100) : H.side > 0 ? 0 : 1e18);
    if (P && P.strat !== "hook") return;          // coin đang có lệnh lướt giây → bỏ mức này
    if (!H.ff) { H.ff = 1; const D = this.dayRec(now); D.hf = (D.hf || 0) + 1; }
    S.cash -= fee;
    if (P) { const q = P.q + l.q; P.e = (P.e * P.q + l.px * l.q) / q; P.q = q; P.fee += fee; P.lv = (P.lv || 1) + 1; P.sl = stop(P.e); P.pk = 0; }
    else S.pos[x.id] = { id: S.seq++, t: x.t, side: H.side, e: l.px, q: l.q, fee, how: l.mk ? "taker" : "maker", strat: "hook", mk: l.mk ? 1 : 0, t0: now, h: c.hk_h * 60, sl: stop(l.px), tp: H.side > 0 ? 1e18 : 0,
      exp: null, raw: null, cost: r2((fr + (x.t === "F" ? c.fee_t : c.fee_ts)) * 100, 1), slb: c.hk_stop * 100, tpb: null, R: H.R, z: H.z, lv: 1, c0: H.c0, ts: H.t0, grp: H.grp || 0, ov: H.ov, lvp: H.lv.map((q) => +q.px.toPrecision(8)) };
    const base = x.id.split(":")[0], away = (l.px / H.c0 - 1) * 100;
    this.say(now, `🪝 ${l.mk ? "Mua ngay" : "Khớp " + (H.side > 0 ? "mua" : "bán")} ${base} ở ${+l.px.toPrecision(6)} (${away >= 0 ? "+" : ""}${away.toFixed(1)}% so với giá đóng nến sốc) · giữ ${c.hk_h} phút`, "info");
    this.note(`hkf:${x.id}:${H.t0}:${l.d}`, 2, `🧪 SÀN THỬ · 🪝 Khớp ${H.side > 0 ? "Long" : "Short"} ${base} ở ${+l.px.toPrecision(6)}`, `${away >= 0 ? "+" : ""}${away.toFixed(1)}% so với giá sau cú ${H.side > 0 ? "sập" : "vọt"} · sàn thử · tự đóng sau ${c.hk_h} phút${c.hk_tra && (H.side > 0 || c.hk_sTr) ? ` (lời ≥ ${(c.hk_tra / 100).toFixed(1)}% thì đóng khi trả lại ${(c.hk_trg / 100).toFixed(1)}%)` : ""}${c.hk_stop ? `, cắt lỗ thảm hoạ ${c.hk_stop}%` : ""}.`, "#/bot/scalp", `hk:${x.id}:${H.t0}`);
  }

  // ---------------------------------------------------------------- VÙNG GIÁ (SMC) & LỆNH ẢO
  // bảng giá Binance thật (giữa giá mua/bán) + đỉnh/đáy 4 nến 1 phút gần nhất – chuyển cho các bot phút trên Cloudflare
  pxRelay() {
    const px = {}, now = Date.now();
    const add = (k, x, div) => {
      if (!x.bid || !x.ask || now - x.tb > 30000) return;
      const mid = (x.bid + x.ask) / 2 / div, bars = (x.m1 || []).slice(-4).map((b) => [b[0], +(b[2] / div).toPrecision(8), +(b[3] / div).toPrecision(8)]);
      px[k] = [+mid.toPrecision(8), bars];
    };
    for (const x of Object.values(this.M)) if (x.t === "S") add(x.id.split(":")[0], x, 1);          // ưu tiên giá spot (giống nguồn cũ của bot phút)
    for (const x of Object.values(this.M)) {
      if (x.t !== "F") continue;
      const b = x.id.split(":")[0], m = b.match(/^(1000000|1000)([A-Z0-9]+)$/);
      if (!px[b]) add(b, x, 1);
      if (m && !px[m[2]]) add(m[2], x, +m[1]);      // 1000PEPE → PEPE
    }
    return px;
  }
  // "vì sao chưa vào lệnh" – tổng hợp trực tiếp trên mọi thị trường giây vừa rồi
  whyAgg() {
    const L = Object.values(this.live || {}), rc = {};
    const med = (a) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? r2(a[Math.floor(a.length / 2)], 2) : null; };
    for (const q of L) { const k = q.v === "skip" || q.v === "pause" ? q.rc || q.v : q.v; rc[k] = (rc[k] || 0) + 1; }
    const B = L.filter((q) => q.best && Number.isFinite(q.cT));
    return { n: L.length, rc, cT: med(L.map((q) => q.cT)), cM: med(L.map((q) => q.cM)), exp: med(B.map((q) => q.best.exp)), raw: med(B.map((q) => q.best.raw)), vol: med(L.map((q) => q.vol)), spread: med(L.map((q) => q.spread)),
      nb: B.length, posT: B.length ? r2(B.filter((q) => q.best.exp > q.cT).length / B.length * 100, 0) : null, posM: B.length ? r2(B.filter((q) => q.best.exp > q.cM).length / B.length * 100, 0) : null };
  }
  shSummary() {
    const SH = this.S.SH || {}, rows = [], open = this.shN || 0;
    for (const [k, q] of Object.entries(SH)) {
      if (q[0] + q[4] === 0) continue;
      const [m, ctx, h] = k.split("|"), ep = q[5] || 0, sd = Math.sqrt(q[2]) || 1;
      rows.push([k, m, ctx, +h, ep, ep ? r2(q[1], 2) : null, ep ? r2(q[1] - 2 * sd / Math.sqrt(Math.min(ep, SHW_EP)), 2) : null, ep ? r2(q[3] * 100, 0) : null, r2(q[0] / Math.max(1, q[0] + q[4]) * 100, 0), q[0]]);
    }
    const all = rows.filter((r) => r[2] === "*"), fine = rows.filter((r) => r[2] !== "*" && r[4] >= 5).sort((a, b) => b[6] - a[6]);
    const trusted = rows.filter((r) => r[4] >= this.cfg.sh_min && r[6] >= this.cfg.min_net).length, ready = rows.filter((r) => r[4] >= this.cfg.sh_min).length;
    return { open, all: all.sort((a, b) => a[1].localeCompare(b[1]) || a[3] - b[3]), best: fine.slice(0, 25), worst: fine.slice(-10).reverse(), keys: rows.length, ready, trusted };
  }
  zoneOf(x, side, mid) {
    const L = x.m1; if (!L || L.length < 32) return "?";
    let hi = -Infinity, lo = Infinity, rhi = -Infinity, rlo = Infinity;
    for (let i = Math.max(0, L.length - 62); i < L.length - 2; i++) { if (L[i][2] > hi) hi = L[i][2]; if (L[i][3] < lo) lo = L[i][3]; }
    for (let i = L.length - 2; i < L.length; i++) { if (L[i][2] > rhi) rhi = L[i][2]; if (L[i][3] < rlo) rlo = L[i][3]; }
    if (side > 0 && rlo < lo && mid > lo) return "W";       // quét đáy 60 phút rồi kéo lên lại → thuận Long
    if (side < 0 && rhi > hi && mid < hi) return "W";       // quét đỉnh rồi rơi lại → thuận Short
    const pos = hi > lo ? (mid - lo) / (hi - lo) : 0.5;
    if ((side > 0 && pos > 1) || (side < 0 && pos < 0)) return "X";
    if (pos <= 0.25) return side > 0 ? "A" : "B";
    if (pos >= 0.75) return side > 0 ? "B" : "A";
    return "M";
  }
  shKeys(m, g, gk, zone, h) { return [`${m}|${gk}${zone}|${h}`, `${m}|${gk}|${h}`, `${m}|${g}|${h}`, `${m}|*|${h}`]; }
  // thống kê lệnh ảo: lấy tầng chi tiết nhất có đủ mẫu (chi tiết → nhóm+bối cảnh → nhóm → toàn bộ)
  shStat(keys) {
    const SH = this.S.SH ||= {};
    for (const k of keys) {
      const q = SH[k], ep = q?.[5] || 0; if (!q || ep < this.cfg.sh_min) continue;
      // BẰNG CHỨNG = SỐ ĐỢT 10 PHÚT ĐỘC LẬP, không phải số lệnh ảo: 30 lệnh ảo trong cùng 1 cú chạy của thị trường chỉ là 1 bằng chứng
      // (lỗi ngày 25/10: một chuỗi thắng 15 phút làm bảng kiểm nghiệm "tin" ngay → bot vào ~30 lệnh cùng chiều, thị trường đảo, thua cả loạt)
      const sd = Math.sqrt(q[2]) || 1;
      return { key: k, n: ep, ns: q[0], mean: q[1], sd, lcb: q[1] - 2 * sd / Math.sqrt(Math.min(ep, SHW_EP)), win: q[3] * 100, fill: q[0] / Math.max(1, q[0] + q[4]) * 100 };
    }
    return null;
  }
  shCommit(q, m) {
    const n = (q[5] = (q[5] || 0) + 1), a = 1 / Math.min(n, SHW_EP), d = m - q[1];
    q[1] += a * d; q[2] = (1 - a) * (q[2] + a * d * d); q[3] += a * ((m > 0 ? 1 : 0) - q[3]);
  }
  shAdd(keys, net, filled, now = Date.now()) {
    const SH = this.S.SH ||= {};
    for (const k of keys) {
      const q = (SH[k] ||= [0, 0, 0, 0, 0]);
      if (!filled) { q[4]++; continue; }
      // q = [số lệnh ảo, TB, phương sai, tỉ lệ thắng, số maker không khớp, SỐ ĐỢT, đầu đợt hiện tại, tổng đợt, số mẫu đợt] – TB/phương sai/thắng tính theo TB TỪNG ĐỢT
      q[0]++;
      if (!(q[6] > 0)) { q[6] = now; q[7] = 0; q[8] = 0; }
      if (now - q[6] >= EP) { if (q[8] > 0) this.shCommit(q, q[7] / q[8]); q[6] = now; q[7] = 0; q[8] = 0; }
      q[7] += net; q[8]++;
    }
  }
  // ---------------------------------------------------------------- CÚ SỐC BTC NGƯỢC CHIỀU CÁC LỆNH ĐANG GIỮ
  // BTC chạy ≥ bx_z × dao động 1 phút và ≥ bx_r bps trong 60 giây → mọi lệnh lướt giây (thật & ảo) đi cùng nhịp BTC (ρ ≥ 0,3) mà đang NGƯỢC hướng cú sốc
  // được ghi "giá nếu thoát ngay". Lệnh ảo vẫn giữ tới lúc thoát bình thường → so trực tiếp: thoát ngay − giữ tiếp. Mỗi cú sốc = 1 bằng chứng.
  // Chế độ "auto": chỉ khi đủ bx_min cú sốc và cận dưới của (thoát ngay − giữ) > 0 thì lệnh THẬT mới thoát ngay khi có cú sốc.
  btcShock(bx, now) {
    const c = this.cfg, S = this.S, M = bx.mids;      // kể cả khi tắt vẫn đo (lệnh ảo) để biết có nên bật
    if (!M || M.length < 61 || now - (S.bxLast || 0) < 120e3) return;
    const mm = Math.floor(now / 60000), rb = this.rets(bx, mm); if (!rb || rb.size < 40) return;
    let sm = 0, sq = 0; for (const v of rb.values()) { sm += v; sq += v * v; }
    const sd = Math.sqrt(Math.max(1e-14, sq / rb.size - (sm / rb.size) ** 2)), r = Math.log(M[M.length - 1] / M[M.length - 61]);
    if (!(Math.abs(r) >= c.bx_z * sd && Math.abs(r) * 1e4 >= c.bx_r)) return;
    const d = Math.sign(r), ep = now; S.bxLast = now;
    const act = this.bxActive(), hit = [];
    let nSh = 0;
    for (const x of Object.values(this.M)) {
      const P = S.pos[x.id], hasSh = x.sh?.some((o) => !o.done && o.e && !o.bx);
      if (!(P && P.strat !== "hook") && !hasSh) continue;
      const rho = x.id.startsWith("BTC:") ? 1 : this.pcorr(this.rets(x, mm), rb) ?? 0.6;
      if (rho < 0.3) continue;
      for (const o of x.sh || []) if (!o.done && o.e && !o.bx && o.side * d < 0) { o.bx = { ep, px: o.side > 0 ? x.bid : x.ask }; nSh++; }
      if (P && P.strat !== "hook" && P.side * d < 0) { hit.push(x); if (!P.bx) P.bx = { ep, px: P.side > 0 ? x.bid : x.ask }; }
    }
    S.bxEv = { at: iso(now), r: r2(r * 1e4, 0), z: r2(Math.abs(r) / sd, 1), sh: nSh, real: hit.length, act };
    this.say(now, `⚡ BTC ${d > 0 ? "vọt" : "sập"} ${Math.abs(r * 1e4).toFixed(0)} bps trong 60 giây (z ${(Math.abs(r) / sd).toFixed(1)}) · ${hit.length} lệnh thật & ${nSh} lệnh ảo đang ngược hướng${act && hit.length ? " → thoát ngay lệnh thật (đã được chứng minh tốt hơn giữ)" : hit.length ? " → giữ (chưa đủ bằng chứng thoát ngay tốt hơn)" : ""}`, "info");
    if (act) for (const x of hit) this.close1(x, S.pos[x.id].side > 0 ? x.bid : x.ask, "BTC", now);
  }
  bxAdd(ep, diff) {
    const B = (this.S.BX ||= { n: 0, m: 0, v: 0, win: 0, ep: 0, s: 0, k: 0 });
    if (B.ep !== ep) { if (B.k > 0) { const x = B.s / B.k, n = ++B.n, a = 1 / Math.min(n, 150), dd = x - B.m; B.m += a * dd; B.v = (1 - a) * (B.v + a * dd * dd); B.win += a * ((x > 0 ? 1 : 0) - B.win); } B.ep = ep; B.s = 0; B.k = 0; }
    B.s += diff; B.k++;
  }
  bxStat() { const B = this.S.BX; if (!B || !B.n) return { n: 0 }; const sd = Math.sqrt(B.v) || 1; return { n: B.n, mean: r2(B.m, 2), lcb: r2(B.m - 2 * sd / Math.sqrt(Math.min(B.n, 150)), 2), win: r2(B.win * 100, 0) }; }
  bxActive() { const c = this.cfg; if (c.bx_mode === "on") return true; if (c.bx_mode === "off") return false; const st = this.bxStat(); return st.n >= c.bx_min && st.lcb > 0; }
  // THOÁT LINH HOẠT: ra sớm khi tín hiệu đảo chiều rõ (sau tối thiểu 30% thời gian giữ, ≥ 5 giây); tới giờ mà tín hiệu vẫn thuận & đang lãi → giữ thêm, tối đa 2× (≤ "giữ tối đa").
  // Chỉ được dùng cho lệnh thật khi lệnh ảo thoát linh hoạt của đúng loại tình huống đó tốt hơn ngưỡng – thị trường tự quyết cách thoát nào hợp.
  dynExit(x, side, t0, h, e, now) {
    const el = (now - t0) / 1000, a = side * (x.sNow || 0);
    if (el >= Math.max(5, 0.3 * h) && a <= -0.3) return "REV";
    if (el < h) return null;
    const px = side > 0 ? x.bid : x.ask, up = e ? side * (px / e - 1) * 1e4 : 0;
    if (el < Math.min(2 * h, Math.max(h, this.cfg.hmax)) && a >= 0.3 && up > 0) return null;
    return el > h + 1.5 ? "TIME+" : "TIME";      // TIME+ = đã giữ thêm quá mốc rồi mới thoát
  }
  shSpawn(x, side, pass, gk, zone, vol, now) {
    if ((this.shN || 0) >= SH_MAX) return;
    for (const m of ["T", "M"]) {
      if (now - (x.shT[m] || 0) < SH_GAP) continue;
      const L = pass.filter((q) => q.m === m); if (!L.length) continue;
      x.shT[m] = now;
      const pickH = [...new Set([L[0], L[Math.floor(L.length / 2)], L[L.length - 1]])];      // ngắn nhất / giữa / dài nhất → biết mốc giữ nào thật sự có lời
      for (const q of pickH) {
        const slb = Math.max(2 * q.cost, 4 * vol * Math.sqrt(q.h)), tpb = q.cost + 2 * q.exp;
        for (const dx of [false, true]) {       // cùng 1 cơ hội, 2 cách thoát → so trực tiếp thoát đúng giờ với thoát linh hoạt
          const mk = m + (dx ? "D" : "");
          const o = { m, dx, side, h: q.h, keys: this.shKeys(mk, x.g, gk, zone, q.h), slb, tpb, cost: q.cost, t0: now, fee: m === "M" ? q.cost : null };
          if (m === "T") { o.e = side > 0 ? x.ask : x.bid; o.tf = now; }
          else { o.px = side > 0 ? x.bid : x.ask; o.queue = side > 0 ? x.b1q ?? x.bq : x.a1q ?? x.aq; }
          x.sh.push(o); this.shN = (this.shN || 0) + 1;
        }
      }
    }
  }
  shClose(x, o, px, now) {
    const fees = o.m === "M" ? o.cost : 2 * (x.t === "F" ? this.cfg.fee_t : this.cfg.fee_ts) * 100;
    const net = o.side * (px / o.e - 1) * 1e4 - fees;
    this.shAdd(o.keys, clamp(net, -1000, 1000), true, now);
    if (o.bx) this.bxAdd(o.bx.ep, clamp(o.side * (o.bx.px / o.e - 1) * 1e4 - fees - net, -1000, 1000));     // thoát ngay lúc BTC sốc − giữ tiếp (bps)
    o.done = true; this.shN--;
  }
  shTrade(x, p, q, side, now) {
    if (!x.sh?.length) return;
    for (const o of x.sh) {
      if (o.done || o.e) continue;     // chỉ lệnh ảo maker đang chờ khớp
      if (o.side > 0 && side < 0) { if (p < o.px) o.queue = 0; else if (p === o.px) o.queue -= q; }
      if (o.side < 0 && side > 0) { if (p > o.px) o.queue = 0; else if (p === o.px) o.queue -= q; }
      if (o.queue <= 0) { o.e = o.px; o.tf = now; o.sl = o.e * (1 - o.side * o.slb / 1e4); o.tp = o.e * (1 + o.side * o.tpb / 1e4); }
    }
  }
  shBook(x, now) {
    const ex = (o) => (o.side > 0 ? x.bid : x.ask);
    for (const o of x.sh) {
      if (o.done || !o.e) continue;
      o.sl ??= o.e * (1 - o.side * o.slb / 1e4); o.tp ??= o.e * (1 + o.side * o.tpb / 1e4);
      const px = ex(o);
      if (o.side > 0 ? px <= o.sl || px >= o.tp : px >= o.sl || px <= o.tp) this.shClose(x, o, px, now);
    }
  }
  shTime(x, now) {
    if (!x.sh?.length) return;
    const stale = now - x.tb > 30000;
    for (const o of x.sh) {
      if (o.done) continue;
      if (!o.e) { if (now - o.t0 > 3000 || stale) { this.shAdd(o.keys, 0, false); o.done = true; this.shN--; } continue; }     // maker không khớp trong 3 giây → huỷ (ghi nhận tỉ lệ khớp)
      if (stale || (o.dx ? this.dynExit(x, o.side, o.tf, o.h, o.e, now) : now - o.tf >= o.h * 1000)) this.shClose(x, o, o.side > 0 ? x.bid : x.ask, now);
    }
    if (x.sh.some((o) => o.done)) x.sh = x.sh.filter((o) => !o.done);
  }
  equity() {
    const S = this.S; let e = S.cash + (this.sw ? this.sw.upnl() : 0) + (this.q ? this.q.upnl() : 0) + (this.lx ? this.lx.upnl() : 0);      // gồm lời/lỗ đang mở của 🧪 thử nghiệm (cùng tài sản sàn thử)
    for (const [k, P] of Object.entries(S.pos || {})) { const x = this.M[k]; const m = x?.bid ? (P.side > 0 ? x.bid : x.ask) : P.e; e += P.side * P.q * (m - P.e); }
    return e;
  }
  // ---------------------------------------------------------------- lưu & gửi lên web
  async snapshot() {
    if (!this.S || !this.uid) return;
    const now = Date.now(), S = this.S, eq = this.equity(), T = S.trades, last = T.slice(-50);
    for (const k of Object.keys(S.cool)) if (S.cool[k] < now) delete S.cool[k];
    const rank = { go: 0, hold: 0, order: 0, skip: 1, fee: 2, pause: 2, learn: 3 };
    const L = Object.entries(this.live), radar = L.filter(([, q]) => q.best).sort((a, b) => (rank[a[1].v] - rank[b[1].v]) || b[1].best.net / Math.sqrt(b[1].best.h) - a[1].best.net / Math.sqrt(a[1].best.h)).slice(0, 40);
    for (const id of [...Object.keys(S.pos), ...Object.keys(S.ord)]) if (!radar.some(([k]) => k === id) && this.live[id]) radar.unshift([id, this.live[id]]);
    if (radar.length < 40) radar.push(...L.filter(([, q]) => !q.best).sort((a, b) => b[1].qv - a[1].qv).slice(0, 40 - radar.length));
    const feeds = Object.fromEntries(Object.entries(this.F).map(([t, f]) => [t, { src: f.src, ws: !!f.ws, last: f.last ? iso(f.last) : null, n: f.list.length, rate: r2(f.rate, 0), at: f.at ? iso(f.at) : null }]));
    const out = { v: 2, at: iso(now), enabled: !!this.cfg?.enabled, where: this.where, host: this.io.host || null, sys: this.io.sys ? this.io.sys() : null, feeds, bn: this.bn, diag: { ...this.diag, err: this.diag.err.slice(-8) },
      eq: r2(eq, 2), start: S.start, peak: r2(S.peak, 2), day: S.day, pause: S.pause, kadd: S.kadd, used: r2(this.used(), 2), dep: S.dep || 0, depL: S.depL || [],
      stats: { ...S.stats, gross: r2(S.stats.gross, 2), fees: r2(S.stats.fees, 2), net: r2(S.stats.net, 2) }, by: S.by, cnt: this.cnt,
      last50: last.length ? { n: last.length, net: r2(last.reduce((a, t) => a + t.net, 0) / last.length, 2), gross: r2(last.reduce((a, t) => a + t.gross, 0) / last.length, 2), fee: r2(last.reduce((a, t) => a + t.fee, 0) / last.length, 2), win: r2(last.filter((t) => t.net > 0).length / last.length * 100, 0) } : null,
      radar, pos: S.pos, ord: S.ord, hk: S.hk || {}, miss: (S.hkMiss || []).slice(-40), byS: S.byS || {}, today: S.days ? { d: vnDay(now), ...this.dayRec(now) } : null, bx: { ...this.bxStat(), act: this.bxActive(), mode: this.cfg.bx_mode, last: S.bxEv || null }, guard: { ent5: (S.ent || []).filter((t) => now - t < 300e3).length, rq: (() => { const b = this.book(); return b.ids.length ? r2(this.corrRisk(b.ids, b.sides, now), 2) : 0; })(), nb: Object.keys(S.pos).length, L: Object.values(S.pos).filter((p) => p.strat !== "hook" && p.side > 0).length, S: Object.values(S.pos).filter((p) => p.strat !== "hook" && p.side < 0).length, brk: S.brk ? iso(S.brk) : null, brk2: S.brk2 ? iso(S.brk2) : null }, hkStat: this.hkStat || null, hkv: { S: S.hkvS || {}, L: (S.hkvL || []).slice(-30), open: Object.keys(S.hkv || {}).length }, trades: T.slice(-80),
      LP: Object.fromEntries(Object.entries(S.LP).map(([g, Lg]) => [g, Lg.map((row) => row.map((q) => [q[0], r2(q[1], 3), r2(Math.sqrt(q[2]), 2)]))])),
      sh: this.shSummary(), why: this.whyAgg(), HS, BW, TIERS, CTX, brain: S.brainAt ? { at: S.brainAt, n: S.brainN, coins: S.brainCoins } : null, eqs: S.eq.slice(-720), log: S.log.slice(-200), cfg: this.cfg, sw: this.sw.out(), q: this.q.out(), lx: this.lx.out() };
    try { await this.io.writeState(this.uid, out); } catch (e) { this.err("lưu trạng thái " + e.message); }
    await this.flushNotes();      // gửi hỏng → GIỮ lại gửi lượt sau (trước: vứt luôn – 22/12 mất mạng nên báo "tạm ngừng do lỗi" không bao giờ tới điện thoại)
    this.dirty++;
    if (this.dirty % 3 === 0 || !this.cfg?.enabled) await this.kv.put("S", S);
    if (this.dirty % 60 === 5) await this.saveBrain();
    if (this.io.saveDays && S.days && (this.dirty % 60 === 15 || S.daysSaved !== S.day.d)) { try { await this.io.saveDays(this.uid, this.daysOut()); S.daysSaved = S.day.d; } catch (e) { this.err("lưu kết quả ngày " + e.message); } }      // bộ nhớ học dùng chung: lưu ~10 phút/lần (lần đầu sau ~1 phút)
    if (this.dirty % 30 === 0 || !this.cfg?.enabled) {     // bộ học riêng từng coin: lưu mỗi ~5 phút, chia khối 100 coin
      const ids = Object.keys(this.LM), put = {};
      for (let i = 0; i < ids.length; i += 100) put["LM:" + i / 100] = Object.fromEntries(ids.slice(i, i + 100).map((k) => [k, this.LM[k]]));
      try { await this.kv.put(put); } catch (e) { this.err("lưu bộ học " + e.message); }
    }
  }
}
// futures: không mở lệnh trong 45 giây sau giờ tròn, và không mở lệnh mà thời gian giữ sẽ vắt qua giờ tròn (giờ funding 1h/4h/8h đều rơi vào giờ tròn)
const nearFunding = (now, h = 0) => { const s = Math.floor(now / 1000) % 3600; return s < 45 || 3600 - s < h + 45; };

