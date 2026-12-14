// 🧪 PHÒNG THỬ NGHIỆM (sàn thử, tiền ảo – KHÔNG đặt lệnh thật): 2 phương pháp giữ nhiều ngày, chạy song song với Bắt râu sập
// trên CÙNG tài sản sàn thử (vốn lấy từ S.cash, lời/lỗ & phí & funding vào thẳng tài sản; ký quỹ x1 tính vào vốn đang dùng).
// Riêng cầu dao "lỗ trong ngày" của lướt giây / Bắt râu sập KHÔNG tính phần lời/lỗ ĐANG MỞ của 2 phương pháp này (giữ nhiều ngày, dao động lớn).
// Kiểm chứng: research/round10.py + r10_analyze.py + r10_port.py (nến 1 giờ Binance futures 01/2022–10/2026, 918 mã kể cả mã đã huỷ niêm yết).
//   list – SHORT COIN MỚI NIÊM YẾT futures: 24 giờ sau giờ niêm yết (onboardDate) → Short theo giá đánh dấu, giữ 14 ngày, KHÔNG cắt lỗ,
//          ký quỹ cô lập x1 (giá ×2 = mất trắng phần tiền của lệnh). 10% vốn ảo/lệnh, tối đa 5 lệnh cùng lúc.
//          Quá khứ: 718 lệnh, thắng 65%, TB +5,7%/lệnh sau phí & funding; danh mục 5 lệnh ~+41%/năm, sụt tối đa 49%.
//   pump – SHORT COIN VỪA BƠM: 00:00 UTC, coin tăng ≥ 100% trong 24 giờ & khối lượng 24h ≥ 10 triệu USD → Short, giữ 7 ngày, không cắt lỗ, x1.
//          5% vốn ảo/lệnh, tối đa 5 lệnh. Quá khứ: 111 lệnh, thắng 74%, TB +15%/lệnh; ~+38%/năm, sụt tối đa 16% (ít lệnh, dồn vào 2025–26).
// Phí khứ hồi 0,30% (0,15% mỗi chiều) + funding thật mỗi kỳ chốt. Giá & funding: /fapi/v1/premiumIndex (1 lần gọi cho mọi hợp đồng, mỗi phút).
// Chỉ chạy ở máy chủ riêng (Binance chặn Cloudflare).
const FAPI = "https://fapi.binance.com/fapi/v1";
const iso = (t) => new Date(t).toISOString().slice(0, 19);
const r2 = (x, d = 2) => (Number.isFinite(x) ? +x.toFixed(d) : null);
const FEE = 0.15;     // % mỗi chiều
export const SW = {
  list: { name: "Short coin mới niêm yết", sz: 10, max: 5, hold: 14 * 24 },
  pump: { name: "Short coin vừa bơm", sz: 5, max: 5, hold: 7 * 24, chg: 100, vol: 10 },
};
// tham số anh chỉnh trên trang (cfg.swx = { list: { on, sz, max, days }, pump: { on, sz, max, days, chg, vol } }) – thiếu / sai → chuẩn; số ngoài giới hạn → kẹp
export const SWLIM = { sz: [1, 25], max: [1, 10], days: [1, 30], chg: [30, 500], vol: [1, 500] };
// 📏 / 🔥 tuỳ chọn theo biến động (Jason 10/12/2026 – công tắc, MẶC ĐỊNH TẮT, áp dụng cho CẢ sàn thử lẫn tiền thật khi bật) – kiểm chứng research/r33_vol_size.py:
//   vs  – cỡ lệnh theo biến động: cỡ × min(1, mốc / ln(cao/thấp 24 giờ)), tối thiểu ×¼ (chỉ thu nhỏ). Mốc = trung vị các lần trước (chưa đủ 10 lần → số kiểm chứng).
//         Kiểm chứng: lời/lệnh KHÔNG đổi (bơm −2,8 → −3,3%, niêm yết +2,1 → +2,1%), chỉ giảm sụt (44 → 40%, 45 → 38%) vì vào nhỏ hơn – niêm yết: tổng lời +180 → +112%.
//   hot – (chỉ Short bơm) bỏ coin ĐÃ NÓNG SẴN: độ lệch chuẩn lợi nhuận ngày 14 ngày trước bơm > phân vị 70% các lần trước.
//         Kiểm chứng: lời/lệnh không tốt hơn (−3,9%), ít lệnh hơn (85/148) → danh mục −35 → −19%, sụt 44 → 32%.
//   Thị trường quá nóng (nhiều coin bơm / BTC rung mạnh) KHÔNG làm công tắc: kiểm chứng cho thấy lúc đó Short bơm lại LỜI HƠN – lọc bỏ là thiệt.
// ⏳ gb – (chỉ Short bơm) CHỜ GIÁ TRẢ LẠI rồi mới vào (Jason 11/12/2026 – công tắc, MẶC ĐỊNH TẮT, áp dụng CẢ sàn thử lẫn tiền thật khi bật) – research/r35_pump_grid.py, r36_pump_robust.py:
//   ngày bơm: mức = đỉnh − (đỉnh − giá mở ngày bơm) × 1/3. Giá đóng ngày (00:00 UTC) ≤ mức → Short ngay sáng đó; chưa tới → chờ, mỗi 00:00 UTC xét nến ngày vừa đóng, tối đa 7 ngày nữa.
//   Vì sao: vào ngay hôm sau (như cũ) thì 1/4–1/3 số lệnh bị quét do coin bơm tiếp; chờ giá trả lại thì hiếm bị quét hơn.
//   Kiểm chứng 12/2024–11/2026 (thanh lý có trừ funding vào ký quỹ, gồm cả mã bị huỷ niêm yết): bơm ≥ 150% + chờ 1/3, giữ 7–14 ngày → +27–28%/lệnh, mất trắng ~10%, 41 lệnh;
//   cùng ngưỡng mà vào ngay hôm sau: +9%/lệnh, mất trắng 28%; ngưỡng 100–120% + vào ngay (cũ): −9%/lệnh. Ít lệnh (~20/năm) – kỳ vọng thực tế thấp hơn.
export const SWGB = { frac: 1 / 3, days: 7 };
// 🛡️ cắt lỗ bảo vệ (vòng 40, research/r40_pump_stopbuy.py, 12/2024–12/2026, nến 1 phút): mua lại khi giá lên 1,85× giá vào – trước mức sàn thanh lý (~1,975× trừ funding).
//   Bơm ≥150% + chờ trả lại: +26,9% → +28,3%/lệnh, 0 lệnh bị thanh lý, 0 lệnh cắt oan; cắt chặt hơn (1,3–1,5×) làm kém hẳn. Tuỳ chọn swx.pump.sl, MẶC ĐỊNH TẮT.
export const SWSL = 1.85;
export const SWVOL = { ref: { pump: 1.08, list: 0.2 }, hot: 0.164, min: 0.25 };      // mốc ban đầu = trung vị / phân vị 70% kiểm chứng (vòng 33); sau 10 lần tự cập nhật theo các lần thật
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const qtl = (a, q) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
const pickN = (v, [a, b], d) => { if (v == null || v === "") return d; const n = +v; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
export function swR(cfg, k) {
  const x = cfg?.swx?.[k] || {}, D = SW[k], o = { ...D, on: x.on !== false, sz: pickN(x.sz, SWLIM.sz, D.sz), max: Math.round(pickN(x.max, SWLIM.max, D.max)), hold: Math.round(pickN(x.days, SWLIM.days, D.hold / 24)) * 24 };
  if (k === "pump") { o.chg = pickN(x.chg, SWLIM.chg, D.chg); o.vol = pickN(x.vol, SWLIM.vol, D.vol); o.name = `Short coin vừa bơm ≥ ${o.chg}%`; }
  o.vs = x.vs === true; o.hot = k === "pump" && x.hot === true; o.gb = k === "pump" && x.gb === true; o.sl = x.sl === true;      // sl: cả Short bơm (vòng 40) lẫn Short niêm yết (vòng 44: +1,7% → +2,2%/lệnh, hết bị sàn thanh lý)
       // mặc định TẮT
  o.rule = k === "list" ? `24 giờ sau khi niêm yết futures → Short, giữ ${o.hold / 24} ngày, ${o.sl ? `🛡️ cắt lỗ bảo vệ khi giá lên ${SWSL}× giá vào` : "không cắt lỗ"}, x1, ${o.sz}% tài sản sàn thử/lệnh, tối đa ${o.max} lệnh`
    : `7:00 sáng (00:00 UTC) coin tăng ≥ ${o.chg}%/24h, khối lượng ≥ ${o.vol} triệu USD → ${o.gb ? `⏳ chờ ngày đầu tiên giá đóng (7:00 sáng) đã trả lại ≥ 1/3 cú bơm (tối đa ${SWGB.days} ngày) rồi mới Short` : "Short"}, giữ ${o.hold / 24} ngày, ${o.sl ? `🛡️ cắt lỗ bảo vệ khi giá lên ${SWSL}× giá vào` : "không cắt lỗ"}, x1, ${o.sz}% tài sản sàn thử/lệnh, tối đa ${o.max} lệnh`;
  return o;
}

export class SwingLab {
  constructor(core) { this.core = core; this.busy = false; this.pxAt = 0; this.obAt = 0; this.px = {}; this.ob = {}; }
  st() {
    const S = this.core.S; S.sw ||= { v: 2 };
    if (S.sw.v !== 2) { for (const k of Object.keys(SW)) if (S.sw[k]) { delete S.sw[k].cash; S.sw[k].pos = {}; } S.sw.v = 2; }     // bản cũ (sổ riêng) → dùng chung tài sản sàn thử
    for (const k of Object.keys(SW)) S.sw[k] ||= { pos: {}, hist: [], st: { n: 0, win: 0, pnl: 0, fee: 0, fund: 0, skip: 0 }, seen: {} };
    S.sw.pump.wait ||= {};
    return S.sw;
  }
  R(k) { return swR(this.core.cfg, k); }
  // 📏 hệ số cỡ theo biến động 24 giờ (luôn đo & ghi để mốc ấm sẵn; chỉ áp khi bật vs)
  volM(k, B, hi, lo) {
    if (!(hi > 0 && lo > 0 && hi >= lo)) return { vm: 1, rng: null };
    const rng = Math.log(hi / lo), H = (B.rh ||= []), ref = H.length >= 10 ? med(H) : SWVOL.ref[k];
    H.push(+rng.toFixed(4)); if (H.length > 200) H.splice(0, H.length - 200);
    return { vm: +Math.max(SWVOL.min, Math.min(1, ref / Math.max(1e-6, rng))).toFixed(3), rng: +rng.toFixed(3), ref: +ref.toFixed(3) };
  }
  // 🔥 coin đã nóng sẵn: độ lệch chuẩn lợi nhuận ngày của 14 ngày TRƯỚC ngày bơm (nến ngày Binance; nến cuối = hôm nay đang chạy, kế cuối = ngày bơm)
  async preHot(B, sym) {
    try {
      const K = await this.get(`${FAPI}/klines?symbol=${sym}&interval=1d&limit=17`); const c = (K || []).map((x) => +x[4]);
      if (c.length < 8) return { hot: false, pre: null };
      const cs = c.slice(0, -2), r = []; for (let i = Math.max(1, cs.length - 14); i < cs.length; i++) r.push(Math.log(cs[i] / cs[i - 1]));
      const m = r.reduce((a, x) => a + x, 0) / r.length, pre = Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / r.length);
      const H = (B.ph ||= []), thr = H.length >= 10 ? qtl(H, 0.7) : SWVOL.hot;
      H.push(+pre.toFixed(4)); if (H.length > 200) H.splice(0, H.length - 200);
      return { hot: pre > thr, pre: +pre.toFixed(3), thr: +thr.toFixed(3) };
    } catch (e) { return { hot: false, pre: null }; }
  }
  get(u) { return fetch(u, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status} ${u.split("/").pop()}`); return r.json(); }); }
  // lời/lỗ đang mở & ký quỹ (x1 = giá trị lệnh) của mọi lệnh thử nghiệm – ScalpCore.equity() / used() cộng vào
  upnl() { let u = 0; const W = this.core.S?.sw; if (!W) return 0; for (const k of Object.keys(SW)) for (const P of Object.values(W[k]?.pos || {})) u += P.side * P.q * ((this.px[P.sym]?.m || P.last || P.e) - P.e); return u; }
  margin() { let m = 0; const W = this.core.S?.sw; if (!W) return 0; for (const k of Object.keys(SW)) for (const P of Object.values(W[k]?.pos || {})) m += P.N; return m; }
  say(m, kind = "info") { try { this.core.say(Date.now(), `🧪 ${m}`, kind); } catch (e) { /* bỏ qua */ } }
  note(key, title, body) { try { this.core.note(`sw:${key}`, 2, title, body); } catch (e) { /* bỏ qua */ } }
  async tick(now = Date.now()) {
    if (this.busy || this.core.where !== "vps") return; this.busy = true;
    try {
      const W = this.st();
      if (now - this.pxAt >= 60e3) {       // giá đánh dấu + funding mọi hợp đồng
        const L = await this.get(`${FAPI}/premiumIndex`); const P = {};
        for (const x of L || []) P[x.symbol] = { m: +x.markPrice, r: +x.lastFundingRate || 0, next: +x.nextFundingTime || 0 };
        if (Object.keys(P).length) { this.px = P; this.pxAt = now; }
      }
      if (now - this.obAt >= 30 * 60e3) {   // giờ niêm yết của mọi hợp đồng USDT vĩnh cửu
        const I = await this.get(`${FAPI}/exchangeInfo`); const O = {};
        for (const s of I.symbols || []) if (s.contractType === "PERPETUAL" && s.quoteAsset === "USDT" && s.status === "TRADING") O[s.symbol] = +s.onboardDate || 0;
        if (Object.keys(O).length) { this.ob = O; this.obAt = now; }
      }
      if (!Object.keys(this.px).length) return;
      for (const k of Object.keys(SW)) this.manage(k, W[k], now);
      // list: 24–30 giờ sau giờ niêm yết (lần đầu chạy không vào bù coin đã quá 30 giờ)
      for (const [sym, ob] of Object.entries(this.ob)) {
        const age = now - ob;
        if (ob > 0 && age >= 24 * 3600e3 && age < 30 * 3600e3 && !W.list.seen[sym]) { W.list.seen[sym] = iso(now); const why = `niêm yết ${iso(ob).replace("T", " ")} UTC`;
          let V = { vm: 1 }; try { const t = await this.get(`${FAPI}/ticker/24hr?symbol=${sym}`); V = this.volM("list", W.list, +t.highPrice, +t.lowPrice); } catch (e) { /* thiếu biến động → cỡ chuẩn */ }
          if (this.R("list").on) this.open("list", W.list, sym, now, why, V);
          try { this.core.io.onSwing?.({ k: "list", sym, px: this.px[sym]?.m || 0, hold: this.R("list").hold, why, vm: V.vm, rng: V.rng }); } catch (e) { this.core.err("thử nghiệm → tiền thật: " + e.message); } }      // sàn thử tắt → vẫn báo tiền thật (công tắc riêng sw_lv_list)
      }
      // pump: 00:00–00:10 UTC, mỗi ngày 1 lần
      const d = new Date(now), day = d.toISOString().slice(0, 10);
      if (d.getUTCHours() === 0 && d.getUTCMinutes() < 10 && W.pump.day !== day) {
        W.pump.day = day;
        const T = await this.get(`${FAPI}/ticker/24hr`);
        const RP = this.R("pump"), WT = W.pump.wait;
        // ⏳ coin đang chờ trả lại: xét nến ngày vừa đóng (tắt tuỳ chọn → bỏ danh sách chờ)
        if (!RP.gb && Object.keys(WT).length) { this.say(`Short coin vừa bơm: tắt ⏳ chờ trả lại → bỏ ${Object.keys(WT).length} coin đang chờ`); for (const s of Object.keys(WT)) delete WT[s]; }
        for (const [sym, w] of Object.entries(WT)) {
          if (w.d0 === day) continue;
          let c = NaN; try { const K = await this.get(`${FAPI}/klines?symbol=${sym}&interval=1d&limit=3`); const z = (K || []).filter((x) => +x[6] < now); c = z.length ? +z[z.length - 1][4] : NaN; } catch (e) { /* thử lại hôm sau */ }
          w.n = (w.n || 0) + 1;
          if (c > 0 && c <= w.lv) { delete WT[sym]; (W.pump.gbs ||= {})[sym] = iso(now); this.pumpGo(W, RP, sym, now, `${w.why} · ⏳ giá đóng ${+c.toPrecision(6)} đã trả lại ≥ 1/3 cú bơm (mức ${+w.lv.toPrecision(6)}) sau ${w.n} ngày chờ`, w.chg, w.V); }
          else if (!this.px[sym] || w.n >= SWGB.days) { delete WT[sym]; this.say(`Short coin vừa bơm: ${sym.replace(/USDT$/, "")} – ${!this.px[sym] ? "hợp đồng ngừng giao dịch" : `${SWGB.days} ngày giá chưa trả lại 1/3 cú bơm (đóng ${c > 0 ? +c.toPrecision(6) : "?"} > mức ${+w.lv.toPrecision(6)})`} – thôi chờ, không vào`, "skip"); }
          else w.last = c > 0 ? +c.toPrecision(6) : null;
        }
        const C = (T || []).filter((x) => x.symbol.endsWith("USDT") && this.ob[x.symbol] && +x.priceChangePercent >= RP.chg && +x.quoteVolume >= RP.vol * 1e6).sort((a, b) => +b.priceChangePercent - +a.priceChangePercent);
        if (!C.length) this.say(`Short coin vừa bơm: ${day} không có coin nào tăng ≥ ${RP.chg}%/24h – không vào lệnh`);
        for (const x of C) {
          const why = `24h +${(+x.priceChangePercent).toFixed(0)}% · khối lượng ${(+x.quoteVolume / 1e6).toFixed(0)} triệu USD`;
          const V = { ...this.volM("pump", W.pump, +x.highPrice, +x.lowPrice), ...(await this.preHot(W.pump, x.symbol)) };
          if (RP.gb) {      // ⏳ chờ giá trả lại ≥ 1/3 cú bơm (tính cả ngay ngày bơm)
            const SN = (W.pump.gbs ||= {}); if (WT[x.symbol] || (SN[x.symbol] && now - Date.parse(SN[x.symbol] + "Z") < 14 * 864e5)) continue;      // đang chờ / vừa vào trong 14 ngày → không chờ lại
            const hi = +x.highPrice, op = +x.openPrice, c0 = +x.lastPrice, lv = hi - (hi - op) * SWGB.frac;
            if (!(hi > op && op > 0)) continue;
            if (c0 > 0 && c0 <= lv) { SN[x.symbol] = iso(now); this.pumpGo(W, RP, x.symbol, now, `${why} · ⏳ giá đã trả lại ≥ 1/3 cú bơm ngay ngày bơm`, +x.priceChangePercent, V); continue; }
            WT[x.symbol] = { sym: x.symbol, d0: day, t0: iso(now), hi, op, lv, why, chg: +x.priceChangePercent, V, n: 0, last: c0 };
            this.say(`Short coin vừa bơm: ${x.symbol.replace(/USDT$/, "")} (${why}) – ⏳ chờ giá đóng ngày ≤ ${+lv.toPrecision(6)} (trả lại 1/3 cú bơm, đỉnh ${+hi.toPrecision(6)}) rồi mới Short, tối đa ${SWGB.days} ngày`);
            continue;
          }
          this.pumpGo(W, RP, x.symbol, now, why, +x.priceChangePercent, V);
        }
      }
      // seen: chỉ giữ 60 ngày
      for (const [s, t] of Object.entries(W.pump.gbs || {})) if (now - Date.parse(t + "Z") > 30 * 864e5) delete W.pump.gbs[s];
      for (const [s, t] of Object.entries(W.list.seen)) if (now - Date.parse(t + "Z") > 60 * 864e5) delete W.list.seen[s];
    } catch (e) { this.core.err("thử nghiệm: " + e.message); } finally { this.busy = false; }
  }
  // Short bơm: vào sàn thử (nếu bật) + báo tiền thật (công tắc riêng) – dùng chung cho vào ngay & vào sau khi chờ trả lại
  pumpGo(W, RP, sym, now, why, chg, V) {
    if (RP.on) this.open("pump", W.pump, sym, now, why, V);      // sàn thử tắt → vẫn báo tiền thật (công tắc riêng)
    try { this.core.io.onSwing?.({ k: "pump", sym, px: this.px[sym]?.m || 0, hold: RP.hold, why, chg, vm: V?.vm, rng: V?.rng, hot: V?.hot, pre: V?.pre }); } catch (e) { this.core.err("thử nghiệm → tiền thật: " + e.message); }
  }
  open(k, B, sym, now, why, V = {}) {
    const R = this.R(k), p = this.px[sym]?.m, base = sym.replace(/USDT$/, "");
    if (R.hot && V.hot) { this.say(`${R.name}: ${base} (${why}) – 🔥 coin đã nóng sẵn 14 ngày trước (biến động ${V.pre} > mốc ${V.thr}) – bỏ qua (tuỳ chọn đang bật)`); B.st.skip++; return; }
    const vm = R.vs && V.vm > 0 ? V.vm : 1;
    if (vm < 1) why += ` · 📏 cỡ ×${vm} (biến động 24 giờ ${V.rng} > mốc ${V.ref})`;
    if (!(p > 0)) { this.say(`${R.name}: ${base} chưa có giá – bỏ qua`); B.st.skip++; return; }
    if (Object.keys(B.pos).length >= R.max) { this.say(`${R.name}: ${base} (${why}) – đã đủ ${R.max} lệnh, bỏ qua`); B.st.skip++; return; }
    if (Object.values(B.pos).some((P) => P.sym === sym)) { B.st.skip++; return; }
    const S = this.core.S, eq = this.core.equity(), N = eq * R.sz / 100 * vm, q = N / p, fee = N * FEE / 100;
    if (eq - this.core.used() < N) { this.say(`${R.name}: ${base} – tài sản sàn thử còn trống không đủ ${r2(N, 2)} USDT, bỏ qua`); B.st.skip++; return; }
    const id = `${k}${Date.now() % 1e9}`;
    S.cash -= fee; B.st.fee += fee;
    B.pos[id] = { id, sym, side: -1, e: p, q, N: r2(N, 2), t0: iso(now), t1: iso(now + R.hold * 3600e3), why, fee, fund: 0, fnext: this.px[sym]?.next || 0, frate: this.px[sym]?.r || 0, hi: p, lo: p };
    this.say(`${R.name}: SHORT ${base} ${r2(N, 2)} USDT @ ${+p.toPrecision(6)} (${why}) · giữ tới ${iso(now + R.hold * 3600e3).replace("T", " ")} UTC`);
    this.note(`o:${id}`, `🧪 Thử nghiệm: Short ${base}`, `${R.name} · ${why} · ${r2(N, 2)} USDT ảo @ ${+p.toPrecision(6)}, giữ ${R.hold / 24} ngày, không cắt lỗ.`);
  }
  manage(k, B, now) {
    for (const P of Object.values(B.pos)) {
      const x = this.px[P.sym];
      if (!x) {      // hợp đồng bị huỷ niêm yết / ngừng giao dịch → đóng ở giá cuối biết được
        if (now - this.pxAt < 120e3 && Object.keys(this.px).length > 100) this.close(k, B, P, P.last || P.e, "DELIST", now);
        continue;
      }
      const m = x.m; P.last = m; P.hi = Math.max(P.hi, m); P.lo = Math.min(P.lo, m);
      if (P.fnext && now >= P.fnext) {      // kỳ chốt funding: Short nhận khi funding dương, trả khi âm
        const amt = -P.side * (P.frate || 0) * P.q * m; this.core.S.cash += amt; P.fund += amt; B.st.fund += amt; P.fnext = x.next > now ? x.next : 0; P.frate = x.r;
      } else if (!P.fnext && x.next > now) { P.fnext = x.next; P.frate = x.r; }
      else if (x.next === P.fnext) P.frate = x.r;
      if (P.side < 0 && this.R(k).sl && m >= SWSL * P.e) this.close(k, B, P, Math.max(m, SWSL * P.e) * 1.005, "SL", now);      // 🛡️ cắt lỗ bảo vệ (trượt 0,5% như kiểm chứng)
      else if (P.side < 0 && m >= 2 * P.e) this.close(k, B, P, 2 * P.e, "LIQ", now);           // x1: giá ×2 → mất trắng phần ký quỹ
      else if (!P.keep && now >= Date.parse(P.t1 + "Z")) this.close(k, B, P, m, "TIME", now);
    }
  }
  close(k, B, P, px, why, now) {
    const R = this.R(k), gross = P.side * P.q * (px - P.e), fee = P.q * px * FEE / 100;
    this.core.S.cash += gross - fee; B.st.fee += fee;
    const net = gross - P.fee - fee + P.fund, pct = net / P.N * 100;
    B.st.n++; B.st.pnl += net; if (net > 0) B.st.win++;
    B.hist = [...B.hist.slice(-199), { sym: P.sym, side: P.side, e: P.e, x: px, N: P.N, t0: P.t0, t2: iso(now), why, net: r2(net, 3), pct: r2(pct, 2), fund: r2(P.fund, 3), fee: r2(P.fee + fee, 3), hi: P.hi, lo: P.lo, note: P.why }];
    try { this.core.io?.onTrade?.({ env: "paper", strat: k, k: P.sym.replace(/USDT$/, "") + ":F", side: P.side, q: P.q, e: P.e, x: px, t1: P.t0, t2: iso(now), fee: P.fee + fee, fund: P.fund, pnl: net, why, note: P.why }); } catch (e) { /* bỏ qua */ }
    delete B.pos[P.id];
    const base = P.sym.replace(/USDT$/, ""), wl = { TIME: "hết giờ giữ", MANUAL: "anh đóng tay", LIQ: "giá ×2 – mất trắng phần lệnh (x1)", SL: `🛡️ cắt lỗ bảo vệ ${SWSL}× (trước mức thanh lý)`, DELIST: "hợp đồng ngừng giao dịch" }[why] || why;
    this.say(`${R.name}: đóng ${base} – ${wl}: ${net >= 0 ? "+" : ""}${r2(net, 2)} USDT (${pct >= 0 ? "+" : ""}${r2(pct, 1)}%)`, net >= 0 ? "win" : "loss");
    this.note(`c:${P.id}`, `🧪 Thử nghiệm: đóng ${base} ${pct >= 0 ? "+" : ""}${r2(pct, 1)}%`, `${R.name} · ${wl} · ${net >= 0 ? "+" : ""}${r2(net, 2)} USDT ảo (funding ${r2(P.fund, 2)}).`);
  }
  out() {
    const W = this.core.S?.sw; if (!W) return null;
    const o = { at: this.pxAt ? iso(this.pxAt) : null, shared: true, LIM: SWLIM, on: this.core.where === "vps", upnl: r2(this.upnl(), 2), margin: r2(this.margin(), 2) };
    for (const k of Object.keys(SW)) {
      const B = W[k]; if (!B) continue;
      o[k] = { ...this.R(k), def: SW[k], st: { ...B.st, pnl: r2(B.st.pnl, 2), fee: r2(B.st.fee, 2), fund: r2(B.st.fund, 2) },
        pos: Object.values(B.pos).map((P) => { const m = this.px[P.sym]?.m || P.e, u = P.side * P.q * (m - P.e); return { ...P, m, upnl: r2(u + P.fund - P.fee, 3), pct: r2((u + P.fund - P.fee) / P.N * 100, 2) }; }),
        hist: B.hist.slice(-60), day: B.day || null, ...(k === "pump" ? { wait: Object.values(B.wait || {}).map((w) => ({ sym: w.sym, t0: w.t0, hi: w.hi, lv: w.lv, n: w.n || 0, last: w.last ?? null, m: this.px[w.sym]?.m || null, chg: w.chg })), gbd: SWGB.days } : {}) };
    }
    return o;
  }
}
