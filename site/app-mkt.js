// Cơ hội, trang Coin, Nhóm ngành, Radar, Cặp coin, Phương pháp – tách khỏi app.js (12/2026), chỉ tải khi mở các trang này (lazyJs).
// Dùng chung mọi hàm / biến của app.js; app.js giữ hàm tạm view* cùng tên → tải tệp này rồi gọi lại bản thật khai báo ở đây.
// Quy tắc: mọi tên khai báo ở đây KHÔNG được dùng từ app.js / tệp khác (tests/split.test.mjs kiểm tra) – cần dùng chung thì để ở app.js.

// ================================================================ CHI TIẾT COIN
const SUBT = [["", "Tổng quan"], ["smc", "SMC & vào lệnh"], ["val", "Nguồn cung & dòng tiền"], ["lv", "Mức giá & thời gian"], ["fut", "Futures"], ["plan", "Kế hoạch giao dịch"], ["tech", "Kỹ thuật"]];

async function viewCoin(key, sub = "") {
  await coins();
  const D = await tryLoad(`data/c/${enc(key)}.json`);
  if (!D?.row) return viewCoinLite(key);      // coin chưa có trong bộ dữ liệu (mới niêm yết, tên chữ Hán…) → trang nhẹ: giá & biểu đồ trực tiếp Binance thay vì lỗi "Unexpected token <"
  D._ij = await tryLoad("data/ideas.json");
  if (D._ij?.names) IDEA_NAMES = { ...IDEA_NAMES, ...D._ij.names };
  if (!PF) await pfLoad().catch(() => null);
  const r = D.row;
  app().innerHTML = `<div class="ph stk"><h1>${esc(key)} <small class="muted">${esc(r.n || "")}</small></h1>
    <span class="meta"><b id="lp" data-k="${esc(key)}" class="lp">${px(r.p)}</b> <b class="${cls(r.r1)}">${pct(r.r1)}</b> · ${r.rk ? `hạng #${r.rk}` : "ngoài top CoinGecko"} · ${r.g ? `<a href="#/sector/${enc(r.g)}">nhóm ${esc(r.g)}</a>` : ""} ${r.spot ? pill("Spot Binance", "brand") : ""} ${r.fx ? pill("Futures: " + esc(r.fx), "") : ""}
    <button type="button" class="star ${WL.has(key) ? "on" : ""}" id="wlb" title="${bi("Theo dõi", "Watch")}">★ ${bi("Theo dõi", "Watch")}</button></span></div>
    <div class="bseg subtabs">${SUBT.map(([k, n]) => `<button data-st="${k}" class="${k === sub ? "on" : ""}">${n}</button>`).join("")}</div><div id="sub"></div>`;
  $("#wlb").onclick = async () => { await WL.toggle(key); $("#wlb").classList.toggle("on", WL.has(key)); };
  const show = (s) => {
    disposeCharts();
    $$(".subtabs button").forEach((b) => b.classList.toggle("on", b.dataset.st === s));
    history.replaceState(history.state, "", `#/c/${enc(key)}${s ? "/" + s : ""}`);
    const f = { "": tabOverview, smc: tabSmc, val: tabVal, lv: tabLevels, fut: tabFut, plan: tabPlan, tech: tabTech }[s] || tabOverview;
    $("#sub").innerHTML = f(D);
    (BIND[s || ""] || (() => {}))(D);
  };
  $$(".subtabs button").forEach((b) => b.onclick = () => show(b.dataset.st));
  show(SUBT.some(([k]) => k === sub) ? sub : "");
}

// 🪶 TRANG COIN NHẸ: mã chưa nằm trong bộ dữ liệu phân tích (cập nhật 4 giờ/lần, chỉ coin đủ lịch sử) – thường là coin vừa niêm yết hoặc tên Unicode (vd 龙虾).
//    Đọc thẳng Binance từ trình duyệt: giá, 24 giờ, funding, OI + biểu đồ nến trực tiếp (cùng khung biểu đồ của trang coin đầy đủ). Không có định giá / SMC / kế hoạch.
async function viewCoinLite(key) {
  const k = String(key).replace(/USDT$/i, ""), sym = k + "USDT", g = (u) => fetchJ(u, 8000).catch(() => null);
  const [t, pi, oi, ts] = await Promise.all([g(`https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=${encodeURIComponent(sym)}`), g(`https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${encodeURIComponent(sym)}`),
    g(`https://fapi.binance.com/fapi/v1/openInterest?symbol=${encodeURIComponent(sym)}`), g(`https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`)]);
  const fut = !!t?.lastPrice, spot = !!ts?.lastPrice, T = fut ? t : ts;
  if (!T) { app().innerHTML = `<div class="ph"><h1>${esc(k)}</h1></div><div class="empty">${bi(`Không tìm thấy ${esc(k)} trên Binance (futures lẫn spot) và chưa có trong bộ dữ liệu MyBit.`, `${esc(k)} isn't on Binance and isn't in MyBit's dataset.`)} <a href="#/coins">${bi("Về danh sách coin", "Back to coins")}</a></div>`; return; }
  const p = +T.lastPrice, r1 = +T.priceChangePercent, f8 = pi?.lastFundingRate != null ? +pi.lastFundingRate * 100 : null, oiU = oi?.openInterest ? +oi.openInterest * (+pi?.markPrice || p) : null;
  const D = { lite: 1, row: { k, n: "", p, r1, bf: fut ? sym : null, bfm: 1, sp: spot ? sym : null, sm: 1 } };
  const bot = (window.__scCache?.d?.[1]?.data?.live?.ev || []).some((e) => e.sym === sym) || (window.__scCache?.d?.[1]?.data?.live?.man?.pos || []).some((x) => x.sym === sym && x.amt);
  app().innerHTML = `<div class="ph stk"><h1>${esc(k)} <small class="muted">${fut ? "Binance Futures" : "Binance Spot"}</small></h1>
    <span class="meta"><b id="lp" data-k="${esc(k)}" class="lp">${px(p)}</b> <b class="${cls(r1)}">${pct(r1)}</b> · 24h <button type="button" class="star ${WL.has(k) ? "on" : ""}" id="wlb" title="${bi("Theo dõi", "Watch")}">★ ${bi("Theo dõi", "Watch")}</button></span></div>
    <div class="note">ℹ️ ${bi(`<b>${esc(k)}</b> chưa có trong bộ dữ liệu phân tích của MyBit (cập nhật 4 giờ/lần, chỉ gồm coin đủ lịch sử – coin mới niêm yết sẽ vào sau). Trang này đọc trực tiếp từ Binance: giá, 24 giờ, funding và biểu đồ nến; chưa có định giá, SMC hay kế hoạch lệnh.`, `<b>${esc(k)}</b> isn't in MyBit's analysis dataset yet. Live Binance price, 24h stats, funding and candles only.`)}${bot ? ` <a href="#/bot/scalp">${bi("Bot đang có lệnh mã này → Bot Phản Xạ", "The bot holds this coin → Reflex Bot")}</a>` : ""}</div>
    <div class="cv-grid cv-lite">${panel(bi("Biểu đồ", "Chart"), chartBox(D, 440, true))}
      <div class="col cv-side">${panel(bi("24 giờ trên Binance", "24h on Binance"), kpis([[bi("Giá", "Price"), px(p)], ["24h", pct(r1), cls(r1)], [bi("Cao 24h", "24h high"), px(+T.highPrice)], [bi("Thấp 24h", "24h low"), px(+T.lowPrice)],
        [bi("KL 24h", "24h volume"), usd(+T.quoteVolume)], fut ? ["Funding 8h", f8s(f8), f8c(f8)] : null, fut && oiU ? ["OI futures", usd(oiU)] : null, fut && pi?.markPrice ? [bi("Giá đánh dấu", "Mark price"), px(+pi.markPrice)] : null]))}</div></div>`;
  $("#wlb").onclick = async () => { await WL.toggle(k); $("#wlb").classList.toggle("on", WL.has(k)); };
  bindChart(D);
}

function tabOverview(D) {
  const r = D.row, V = D.val || {}, T = D.trend || {}, cg = D.cg || {};
  const why = (V.why || []).slice(0, 4);
  return `${D.about || D.gwhat ? `<div class="about"><b>${esc(r.k)} làm gì?</b> ${esc(D.about || "")} ${r.g ? `<span class="faint">Nhóm <a href="#/sector/${enc(r.g)}">${esc(r.g)}</a>: ${esc(D.gwhat || "")}</span>` : ""}</div>` : ""}<div class="cv-grid" data-sz="${cvSz()}"><div class="cv-chart">
    ${panel("Biểu đồ", `${chartBox(D, 440, true)}<p class="faint" style="font-size:.75rem">EMA20 (xanh) · EMA50 (vàng) · MA200 (xám, khung ngày/tuần). Khung ≤ 4h: đường kẻ = kế hoạch lướt (vào / cắt lỗ / chốt). Đường chấm = vùng hỗ trợ/kháng cự (số trong ngoặc = số mức trùng nhau). Khung 10 phút, 15 ngày, quý, năm được gộp từ nến nhỏ hơn.</p>`)}</div>
    <div class="col cv-side">
      ${panel("⚡ Vào lệnh lúc này? – đánh giá thời gian thực", rtBox(), `theo khung đang xem · <a href="#/c/${enc(r.k)}/smc">SMC chi tiết</a>`)}
      ${planSummary(D)}</div></div>
    <div class="g g2w cv-below"><div class="col">
      ${panel("Tóm tắt", `${kpis([["Xu hướng ngày", tsPill(T.state, T.days)], ["Điểm kỹ thuật", scoreCell(D.tech?.score)],
        ["Vốn hoá", usd(r.mc)], ["FDV", usd(r.fdv), "", "Vốn hoá nếu toàn bộ tổng cung lưu hành"], ["Lưu hành", isNum(V.float_pct) ? nf(V.float_pct, 0) + "%" : "—", V.float_pct < 35 ? "down" : ""],
        ["KL 24h", usd(r.vol)], ["Từ đỉnh", pct(r.ath, 0), "down", cg.ath_date ? `Đỉnh ${px(cg.ath)} ngày ${fmtD(cg.ath_date)}` : ""],
        ["7 / 30 ngày", `<span class="${cls(r.r7)}">${pct(r.r7, 0)}</span> / <span class="${cls(r.r30)}">${pct(r.r30, 0)}</span>`], ["1 năm", pct(r.r365, 0), cls(r.r365)],
        r.oi ? ["OI futures", usd(r.oi)] : null, r.oi ? ["Funding 8h", f8s(r.f8), f8c(r.f8)] : null, D.hedge?.beta ? ["Beta với BTC", nf(D.hedge.beta, 2), "", `Tương quan ${nf(D.hedge.corr, 2)} · biến động năm hoá ${nf(D.hedge.vol90, 0)}%`] : null])}
        ${why.length ? `<ul class="why">${why.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${(D.crowd || []).length ? `<div class="note">${D.crowd.map((c) => `<p><b>${esc(c.t)}</b>: ${esc(c.d)}</p>`).join("")}</div>` : ""}`)}
    </div><div class="col">
      ${(D.news || []).length ? panel("Tin tức", `<div class="ntfs">${D.news.slice(0, 12).map((n) => newsRow(n)).join("")}</div>`) : ""}
    </div></div>`;
}

function planSummary(D) {
  const T = D.trend || {}, I = D.intra || {}, P = I.plan;
  const tl = T.state === 1 ? `<b class="up">Long theo xu hướng</b> – đang trong xu hướng tăng ${T.days} ngày. Cắt lỗ ${px(T.stop)} (−${nf(T.stop_pct, 1)}%); thoát khi ${esc(T.exit_rule || "")} (${px(T.exit_level)}).${T.ext > 15 ? ` <span class="ref">Giá đã cách EMA20 ${nf(T.ext, 0)}% – chờ hồi để vào.</span>` : ""}`
    : T.state === -1 ? (T.side === "short" ? `<b class="down">Short theo xu hướng (perp)</b> – xu hướng giảm ${T.days} ngày, BTC cũng dưới MA200. Cắt lỗ ${px(T.stop)} (+${nf(T.stop_pct, 1)}%).` : `<b class="down">Xu hướng giảm</b> – không mua spot. Chưa Short vì BTC vẫn trên MA200.`)
    : `<b>Đứng ngoài</b> – chưa có xu hướng rõ ở khung ngày.`;
  const il = P ? `${P.side === "long" ? '<b class="up">Long</b>' : '<b class="down">Short</b>'} quanh ${px(P.entry)}, cắt lỗ ${px(P.stop)} (${nf(P.risk_pct, 2)}%), chốt ${px(P.t1)} / ${px(P.t2)}${P.wait ? ` · <span class="ref">${esc(P.wait)}</span>` : ""}${P.warn ? ` · <span class="down">${esc(P.warn)}</span>` : ""}`
    : I.bias4h === 0 ? "Khung 4h đi ngang – không có lợi thế lướt" : "Chưa đủ dữ liệu 4h/1h";
  return panel("Kế hoạch nhanh", `<p>📈 <b>Theo xu hướng:</b> ${tl}</p><p>⚡ <b>Lướt trong ngày:</b> ${il}</p>${D.carry?.ok ? `<p>💱 <b>Carry:</b> mua spot + bán perp ${esc(D.carry.ex)} đang hưởng ~${nf(D.carry.ann7 ?? D.carry.ann_now, 0)}%/năm funding (trung tính giá).</p>` : ""}
    <p><a href="#/c/${enc(D.row.k)}/plan">Chi tiết kế hoạch, khối lượng & giá thanh lý →</a></p>`, "", "qplan");
}

function tabVal(D) {
  const V = D.val || {}, r = D.row, cf = D.cf || {}, U = D.unl || {};
  const hasCF = V.has_cf;
  const cfBox = cf && (cf.fees_total30d || cf.rev_total30d) ? `${kpis([["Phí người dùng trả (năm)", usd(V.fees_ann), "", "Fees: tổng phí người dùng trả cho giao thức – DefiLlama, năm hoá"],
      ["Doanh thu giao thức (năm)", usd(V.rev_ann), "", "Revenue: phần phí giao thức giữ lại"], ["Về tay người giữ token (năm)", usd(V.hrev_ann), "", "Holders revenue: mua lại & đốt, chia cho người stake…"],
      ["Tỉ lệ tích luỹ giá trị", isNum(V.accrual) ? nf(V.accrual, 0) + "%" : "—", "", "Holders revenue / Fees – bao nhiêu phần phí thực sự chảy về token"],
      ["Doanh thu 30n vs nhịp 12 tháng", pct((V.rev_vs1y ?? 0) * 100, 0), cls(V.rev_vs1y), "Doanh thu 30 ngày gần nhất năm hoá so với tổng 12 tháng"]])}
      <p class="faint" style="font-size:.75rem">Nguồn: DefiLlama ${esc(cf.name || V.ll_name || "")} (${esc(cf.category || V.ll_cat || "")}${cf.n_parts > 1 ? `, gộp ${cf.n_parts} phiên bản/sản phẩm` : ""}).</p>` : `<p class="muted">DefiLlama không ghi nhận phí/doanh thu cho dự án này.</p>`;
  const multBox = hasCF ? `${kpis([["P/S (vốn hoá)", nf(V.ps, 1), "", "Vốn hoá / doanh thu năm"], ["P/S (FDV)", nf(V.ps_fdv, 1), "", "Tính trên toàn bộ tổng cung"], ["P/F", nf(V.pf, 1), "", "Vốn hoá / phí năm"],
      ["P/HR", nf(V.phr, 1), "", "Vốn hoá / phần về người giữ token – gần với P/E nhất"], ["P/HR (FDV)", nf(V.phr_fdv, 1)], ["P/S trung vị nhóm", nf(V.ps_grp, 1), "", `Nhóm ${r.g || ""}`],
      ["So với nhóm", isNum(V.vs_grp) ? pct(V.vs_grp, 0) : "—", V.vs_grp < 0 ? "up" : "down"], ["Tăng trưởng ngầm định", isNum(V.implied_g) ? nf(V.implied_g, 0) + "%/năm" : "—", V.implied_g > 50 ? "down" : V.implied_g <= 10 ? "up" : "", "Dòng tiền về token phải tăng bao nhiêu %/năm trong 5 năm để giá hiện tại hợp lý (chiết khấu 30%/năm, bội số cuối kỳ 15)"],
      ["Pha loãng 1 năm", isNum(V.dil_1y) ? nf(V.dil_1y, 1) + "%" : "—", V.dil_1y > 10 ? "down" : ""]])}
      ${kpis([["Giá nếu ngang P/S nhóm", px(V.fair_grp), "", "Giá tương ứng khi P/S bằng trung vị nhóm – thước đo tương đối, không phải mục tiêu giá"],
        ["Giá theo dòng tiền hiện tại", px(V.fair_cf), "", "Nếu dòng tiền KHÔNG tăng: giá trị = dòng tiền về token × 15, đã trừ pha loãng 1 năm. Thấp hơn nhiều so với giá = thị trường đang trả tiền cho tăng trưởng"],
        ["Giá hiện tại", px(r.p)]])}
      <p class="faint" style="font-size:.75rem">${V.cf_basis === "rev50" ? "Giao thức chưa chuyển doanh thu cho người giữ token → giả định tối đa 50% doanh thu sẽ về token (có thể thấp hơn nhiều)." : "Dòng tiền về token = holders revenue (mua lại/đốt/chia thưởng)."}</p>`
    : `<div class="note"><p><b>${esc(V.verdict || "Đầu cơ")}</b>: ${esc((V.why || [])[0] || "")}</p><p>Với coin không có dòng tiền, giá chủ yếu do câu chuyện, thanh khoản và dòng tiền đầu cơ. Hãy dựa nhiều hơn vào <b>xu hướng</b>, <b>đòn bẩy (funding/OI)</b> và <b>áp lực cung</b> (mở khoá) – và giữ tỷ trọng nhỏ.</p></div>`;
  const nxt = (V.unlock_next || []).map((e) => `<tr><td class="l">${fmtT(e.t)}</td><td>${isNum(e.pct) ? nf(e.pct, 2) + "%" : "—"}</td><td>${usd(e.usd)}</td><td class="l"><small>${esc(e.cat || "")} · ${esc(e.desc || "")}</small></td></tr>`).join("");
  const us = (U.series || []);
  const supBox = `${kpis([["Lưu hành / tổng cung", isNum(V.float_pct) ? nf(V.float_pct, 0) + "%" : "—", V.float_pct < 35 ? "down" : ""], ["Mở khoá 30 ngày", isNum(V.u30_pct) ? nf(V.u30_pct, 2) + "%" : "—", "", usd(V.u30_usd)],
      ["Mở khoá 90 ngày", isNum(V.u90_pct) ? nf(V.u90_pct, 2) + "%" : "—", "", usd(V.u90_usd)], ["Mở khoá 1 năm", isNum(V.u365_pct) ? nf(V.u365_pct, 1) + "%" : "—", V.u365_pct >= 15 ? "down" : "", usd(V.u365_usd)],
      ["Lịch mở khoá đã đi được", isNum(V.sched_done_pct) ? nf(V.sched_done_pct, 0) + "%" : "—"], ["Lạm phát cung thực tế (90n / 1 năm)", `${pct(V.infl90, 0)} / ${pct(V.infl365, 0)}`, (V.infl365 ?? V.infl90) > 15 ? "down" : "", "Tốc độ tăng lượng lưu hành đo từ CoinGecko, năm hoá"]])}
    ${us.length > 3 ? lineSvg([{ name: "Lượng đã mở khoá (lịch DefiLlama)", color: css("--ref"), pts: us.map(([t, v]) => ({ x: fmtT(t).slice(3), y: v })) }], { h: 150, fmt: (v) => qty(v), hlines: [] }) : ""}
    ${(D.sup || []).length > 5 ? lineSvg([{ name: "Lượng lưu hành thực tế (CoinGecko)", color: css("--brand"), pts: D.sup.map(([d, v]) => ({ x: fmtD(d), y: v })) }], { h: 130, fmt: (v) => qty(v) }) : ""}
    ${nxt ? `<h3>Đợt mở khoá sắp tới</h3><div class="tw"><table><thead><tr><th class="l">Ngày</th><th>% lưu hành</th><th>Giá trị</th><th class="l">Hạng mục</th></tr></thead><tbody>${nxt}</tbody></table></div>` : `<p class="muted">${U.file ? "Không có đợt mở khoá đáng kể sắp tới." : "DefiLlama chưa có lịch mở khoá cho token này."}</p>`}`;
  // 11/2026 (Jason): bỏ phần ĐỊNH GIÁ (kết luận rẻ/đắt, P/S, giá "hợp lý") – coin không định giá như cổ phiếu. Tab chỉ còn dữ kiện: nguồn cung / mở khoá và phí – doanh thu on-chain.
  void multBox;
  return `<div class="g g2">${panel("Nguồn cung & mở khoá", supBox)}${panel("Phí & doanh thu on-chain", cfBox)}</div>
    <p class="faint disclaimer">Số liệu thật từ DefiLlama (phí, doanh thu, lịch mở khoá) và CoinGecko (lượng lưu hành). Chỉ là dữ kiện về cung và dòng tiền của dự án – không phải nhận định giá rẻ hay đắt.</p>`;
}

function tabFut(D) {
  const r = D.row, V = D.venues || [], fs = D.fst || {}, B = D.bnm || {}, q = D.quad, C = D.carry;
  if (!V.length) return `<div class="empty">Coin này chưa có hợp đồng tương lai trên các sàn đang theo dõi (Bitget, OKX, Gate, Hyperliquid).</div>`;
  const vt = V.map((v) => `<tr><td class="l"><b>${esc(v.ex)}</b> <small class="muted">${esc(v.inst || "")}</small></td><td>${px(v.price)}</td><td>${usd(v.oi_usd)}</td><td>${usd(v.vol_usd)}</td><td class="${f8c(v.f8)}">${f8s(v.f8)}</td><td>${isNum(v.interval_h) ? nf(v.interval_h, 0) + "h" : "—"}</td><td class="${cls(v.basis)}">${isNum(v.basis) ? pct(v.basis, 3) : "—"}</td><td>${isNum(v.max_lev) ? "x" + nf(v.max_lev, 0) : "—"}</td></tr>`).join("");
  const fser = (fs.series || []);
  const bser = (B.series || []);
  return `<div class="g g2">
    ${panel("Tổng hợp", `${kpis([["Tổng OI", usd(r.oi)], ["OI 24h", pct(r.oi24, 1), cls(r.oi24)], ["OI 7 ngày", pct(r.oi7, 1), cls(r.oi7)], ["Funding 8h (TB theo OI)", f8s(r.f8), f8c(r.f8)],
      ["Funding năm hoá", isNum(r.f8) ? pct(r.f8 * 3 * 365, 0) : "—", f8c(r.f8)], ["Funding TB 7 / 30 ngày", `${f8s(fs.avg7d)} / ${f8s(fs.avg30d)}`], ["Phân vị 90 ngày", isNum(fs.pctl90) ? nf(fs.pctl90, 0) + "/100" : "—", "", "Funding hiện tại cao hơn bao nhiêu % thời gian 90 ngày"],
      ["Kỳ funding dương (30n)", isNum(fs.pos30) ? nf(fs.pos30, 0) + "%" : "—"], ["Long/Short (Binance)", nf(B.lsr_acct, 2), "", "Tỉ lệ số tài khoản Long/Short – dữ liệu ngày " + (B.date || "")], ["Top trader L/S (vị thế)", nf(B.lsr_top_pos, 2)], ["Taker mua/bán", nf(B.taker, 2), "", "> 1: lệnh chủ động mua nhiều hơn"]])}
      ${q ? `<div class="note"><p><b>${esc(q.t)}</b> (7 ngày): ${esc(q.d)}</p></div>` : ""}
      ${(D.crowd || []).map((c) => `<div class="note warn"><p><b>${esc(c.t)}</b>: ${esc(c.d)}</p></div>`).join("")}
      ${C ? `<h3>Chênh lệch funding (carry)</h3><p>Mua ${esc(r.k)} spot + bán perp cùng lượng trên <b>${esc(C.ex)}</b>: lãi funding ~<b class="${C.ok ? "up" : ""}">${nf(C.ann7 ?? C.ann_now, 1)}%/năm</b> (TB 7 ngày; hiện tại ${nf(C.ann_now, 1)}%, TB 30 ngày ${nf(C.ann30, 1)}%), chi phí vào/ra ~${nf(C.cost, 1)}%. Lãi ròng ước tính 30 ngày: <b>${pct(C.net_30d, 2)}</b>.
        ${C.ok ? "" : '<span class="muted"> – chưa đủ hấp dẫn/ổn định (cần ≥ 15%/năm và ≥ 70% kỳ dương).</span>'}</p><p class="faint" style="font-size:.75rem">Rủi ro: funding đổi chiều, sàn sập/rút tiền chậm, perp bị thanh lý khi giá tăng mạnh nếu ký quỹ mỏng (giữ đòn bẩy chân perp ≤ 2–3x).</p>` : ""}`)}
    <div>${panel("Theo sàn", `<div class="tw"><table><thead><tr><th class="l">Sàn</th><th>Giá</th><th>OI</th><th>KL 24h</th><th>Funding 8h</th><th>Kỳ</th><th>Basis</th><th>Đòn bẩy</th></tr></thead><tbody>${vt}</tbody></table></div><p class="faint" style="font-size:.75rem">Basis = giá mark perp so với giá chỉ số spot. Funding đã quy về mức 8 giờ để so sánh giữa sàn.</p>`)}
    ${fser.length ? panel("Lịch sử funding (%/8h)", lineSvg([{ bars: true, pts: fser.map(([t, v]) => ({ x: fmtD(t), y: v })) }], { h: 150, dec: 3, zero: true })) : ""}
    ${bser.length ? panel("Binance: OI & Long/Short theo ngày", lineSvg([{ name: "OI (triệu USD)", color: css("--brand"), pts: bser.map(([d, o]) => ({ x: fmtD(d), y: isNum(o) ? o / 1e6 : null })) }], { h: 130, dec: 0 }) + lineSvg([{ name: "Tỉ lệ tài khoản Long/Short", color: css("--ref"), pts: bser.map(([d, , l]) => ({ x: fmtD(d), y: l })) }], { h: 110, dec: 2, hlines: [{ y: 1, label: "cân bằng" }] })) : ""}</div></div>`;
}

function sizeBox(entry, stop, lev, id) {
  const acct = Number(setting("acct", 10000)), rk = Number(setting("risk", 1));
  const s = sizing(acct, rk, entry, stop, lev);
  if (!s) return "";
  return `<div class="sizebox" id="${id}"><small>Vốn $${nf(acct, 0)} · rủi ro ${nf(rk, 1)}%/lệnh (đổi ở <a href="#/tools">Công cụ</a>) · đòn bẩy x${nf(lev, 0)}:</small>
    ${kpis([["Khối lượng", qty(s.q)], ["Giá trị lệnh", usd(s.notional)], ["Ký quỹ", usd(s.margin), s.marginPct > 50 ? "down" : "", `${nf(s.marginPct, 0)}% vốn`], ["Lỗ nếu chạm cắt lỗ", usd(s.riskUsd), "down"],
      ["Giá thanh lý (ước tính)", px(s.liq), s.liqBeforeStop ? "down" : "", "Ký quỹ isolated, tỉ lệ duy trì 0,5% – sàn thực tế có thể khác"]])}
    ${s.liqBeforeStop ? `<p class="down">⚠️ Giá thanh lý nằm trước điểm cắt lỗ – giảm đòn bẩy.</p>` : ""}</div>`;
}

function tabPlan(D) {
  const T = D.trend || {}, I = D.intra || {}, P = I.plan, H = D.hedge || {}, B = D.bt || {}, r = D.row;
  const maxL = levGov({ ...r, atr: r.atr ?? T.atr_pct }, T.side === "short" ? "short" : "long", "d", T.stop_pct).cap, maxI = levGov({ ...r, atr: r.atr ?? T.atr_pct }, P?.side || "long", "h4", P?.risk_pct).cap;
  const btRow = (b, n) => b && b.cagr != null ? `<tr><td class="l">${n}</td><td class="${cls(b.cagr)}">${pct(b.cagr, 0)}</td><td class="down">${pct(b.mdd, 0)}</td><td>${nf(b.trades, 0)}</td><td>${isNum(b.win) ? nf(b.win, 0) + "%" : "—"}</td><td>${nf(b.expo, 0)}%</td><td class="${cls(b.r1y)}">${pct(b.r1y, 0)}</td></tr>` : "";
  const trendBox = T.state == null ? `<p class="muted">Chưa đủ lịch sử giá.</p>` : `
    <p>${T.state === 1 ? `<b class="up">Đang có tín hiệu Long</b> (${T.days} ngày)` : T.state === -1 ? (T.side === "short" ? `<b class="down">Đang có tín hiệu Short</b> (${T.days} ngày)` : `<b class="down">Xu hướng giảm</b> – Short bị chặn vì BTC còn trên MA200`) : "<b>Không có tín hiệu</b> – đứng ngoài"}.
      Quy tắc: Long khi giá > EMA50, EMA20 > EMA50 và giá > MA200; thoát khi đóng cửa ngày dưới EMA50. Cắt lỗ ban đầu 2×ATR.</p>
    ${kpis([["Giá", px(T.close)], ["EMA20 / EMA50", `${px(T.ema20)} / ${px(T.ema50)}`], ["MA200", px(T.ma200)], ["ATR ngày", `${px(T.atr)} (${nf(T.atr_pct, 1)}%)`], T.stop ? ["Cắt lỗ", px(T.stop), "down", `${nf(T.stop_pct, 1)}%`] : null, T.exit_level ? ["Mức thoát", px(T.exit_level), "ref", T.exit_rule] : null])}
    ${T.stop && (T.side === "long" || T.side === "short") ? sizeBox(T.close, T.stop, maxL, "szT") : ""}
    ${B.long?.cagr != null ? `<h3>Kiểm chứng quy tắc này trên ${esc(r.k)} (${nf(B.long.years, 1)} năm, có phí & funding)</h3>
      <div class="tw"><table><thead><tr><th class="l">Cách chơi</th><th>Lãi/năm</th><th>Sụt tối đa</th><th>Số lệnh</th><th>Thắng</th><th>Thời gian có lệnh</th><th>12 tháng qua</th></tr></thead><tbody>
      ${btRow(B.long, "Chỉ Long (x1)")}${btRow(B.ls, "Long + Short khi BTC dưới MA200")}<tr><td class="l">Mua & giữ</td><td class="${cls(B.long.bh_cagr)}">${pct(B.long.bh_cagr, 0)}</td><td class="down">${pct(B.long.bh_mdd, 0)}</td><td>—</td><td>—</td><td>100%</td><td class="${cls(B.long.bh1y)}">${pct(B.long.bh1y, 0)}</td></tr></tbody></table></div>
      <div id="eqc"></div>` : ""}`;
  const intraBox = !I.bias4h && I.bias4h !== 0 ? `<p class="muted">Chưa có dữ liệu nến 4h/1h cho coin này (chỉ tải cho ~150 coin có OI lớn nhất).</p>` : `
    ${kpis([["Xu hướng 4h", I.bias4h === 1 ? '<b class="up">Tăng</b>' : I.bias4h === -1 ? '<b class="down">Giảm</b>' : "Ngang"], ["RSI 1h", nf(I.rsi1h, 0)], ["ATR 1h", `${px(I.atr1h)} (${nf(I.atr1h_pct, 2)}%)`], ["24h", pct(I.chg24, 1), cls(I.chg24)],
      ["Cao / thấp 24h", `${px(I.hi24)} / ${px(I.lo24)}`], ["VWAP 24h", px(I.vwap24)], ["Pivot hôm nay", px(I.piv?.P), "", `R1 ${px(I.piv?.R1)} · S1 ${px(I.piv?.S1)} · đỉnh/đáy hôm qua ${px(I.piv?.pdh)} / ${px(I.piv?.pdl)}`]])}
    ${P ? `<div class="note"><p>${P.side === "long" ? '<b class="up">Kế hoạch Long</b>' : '<b class="down">Kế hoạch Short</b>'}: vào ${px(P.entry)} · cắt lỗ ${px(P.stop)} (${nf(P.risk_pct, 2)}%) · chốt 1: ${px(P.t1)} (1,5R) · chốt 2: ${px(P.t2)} (2,5R)</p><p class="muted">${esc(P.note)}</p>${P.wait ? `<p class="ref">${esc(P.wait)}</p>` : ""}${P.warn ? `<p class="down">${esc(P.warn)}</p>` : ""}</div>${sizeBox(P.entry, P.stop, maxI, "szI")}` : "<p>Khung 4h đi ngang – không có kế hoạch lướt.</p>"}
    ${I.bt?.n >= 10 ? `<p class="faint">Kiểm chứng trên ${nf(I.bt.days, 0)} ngày nến 4h: ${nf(I.bt.n, 0)} lệnh, thắng ${nf(I.bt.win, 0)}%, trung bình ${nf(I.bt.avg_r, 2)}R/lệnh (đã trừ phí). ${I.bt.avg_r > 0.1 ? "→ quy tắc có lợi thế trên coin này." : "→ lợi thế yếu, đánh nhỏ hoặc bỏ qua."}</p>` : ""}`;
  const fh = r.f8;
  const hedgeBox = r.fx ? `<p>Giữ ${esc(r.k)} spot nhưng lo giá giảm ngắn hạn? Bán perp cùng lượng = trung tính giá (khoá giá trị bằng USD).</p>
    ${kpis([["Beta với BTC", nf(H.beta, 2), "", "1% BTC biến động → coin biến động bao nhiêu %"], ["Tương quan", nf(H.corr, 2)], ["Biến động năm hoá", isNum(H.vol90) ? nf(H.vol90, 0) + "%" : "—"],
      ["Funding nếu Short phòng hộ", isNum(fh) ? (fh >= 0 ? `<b class="up">nhận ${nf(fh * 3 * 365, 0)}%/năm</b>` : `<b class="down">trả ${nf(-fh * 3 * 365, 0)}%/năm</b>`) : "—"]])}
    <p class="faint" style="font-size:.75rem">Phòng hộ bằng chính coin: chính xác nhất. Phòng hộ bằng BTC perp (giá trị = vị thế × beta): rẻ & thanh khoản hơn nhưng còn rủi ro riêng của coin (tương quan ${nf(H.corr, 2)}). Dùng <a href="#/tools/hedge">máy tính phòng hộ</a>.</p>` : `<p class="muted">Không có perp để phòng hộ trực tiếp – có thể phòng hộ bằng BTC perp với beta ${nf(H.beta, 2)}.</p>`;
  const tk = (tf) => { const t = makeTicket(D, D._ij, { tf }); if (t.none) t.k = r.k; return ticketCard(t); };
  return `${panel("🧾 Kế hoạch lệnh (tính theo vốn của anh)", `<div class="seg" id="tkSeg"><button data-tk="auto" class="on">Tự chọn</button><button data-tk="h4">⚡ Lướt 4h</button><button data-tk="d">📈 Swing ngày</button><button data-tk="smc">🏛 SMC dài hạn${can("plan_pro") ? "" : " <small>★</small>"}</button><button data-tk="tech">📐 Kỹ thuật${can("plan_pro") ? "" : " <small>★</small>"}</button><button data-tk="dca">🧺 Tích luỹ${can("plan_pro") ? "" : " <small>★</small>"}</button></div><div id="tkOut">${tk("auto")}</div>`, `<a href="#/plan/${enc(r.k)}">mở trang Lên lệnh</a>`)}
  <div class="g g2">${panel("📈 Theo xu hướng – khung ngày, đòn bẩy thấp", trendBox)}<div>${panel("⚡ Lướt trong ngày – 4h định hướng, 1h vào lệnh", intraBox)}${panel("🛡️ Phòng hộ spot / basis", hedgeBox)}</div></div>
    <p class="faint disclaimer">Mức giá là gợi ý theo quy tắc kỹ thuật cố định, không phải khuyến nghị. Luôn đặt lệnh cắt lỗ trên sàn; không để giá thanh lý gần hơn điểm cắt lỗ.</p>`;
}

function zoneRows(L, cur) {
  return (L || []).map((z) => `<tr><td class="l">${px(z.p)}${z.lo !== z.hi ? `<br><small class="faint">${px(z.lo)} – ${px(z.hi)}</small>` : ""}</td><td class="${z.dist > 0 ? "down" : "up"}">${pct(z.dist, 1)}</td><td>${"●".repeat(Math.min(5, z.n))}</td><td class="l"><small>${esc(viDec(z.src.join(" · ")))}</small></td></tr>`).join("");
}

function lvBlock(L, tf) {
  if (!L || !L.price) return `<p class="muted">Chưa đủ dữ liệu khung ${TFV[tf]}.</p>`;
  const f = L.fib || {}, sw = L.swing || {};
  const fibT = Object.entries(f.ret || {}).map(([k, v]) => `<tr class="${Math.abs(v / L.price - 1) < 0.01 ? "hl" : ""}"><td class="l">Thoái lui ${nf(Number(k) * 100, 1)}%</td><td>${px(v)}</td><td class="${cls(v - L.price)}">${pct((v / L.price - 1) * 100, 1)}</td></tr>`).join("")
    + Object.entries(f.ext || {}).map(([k, v]) => `<tr><td class="l">Mở rộng ${nf(Number(k) * 100, 1)}%</td><td>${px(v)}</td><td class="${cls(v - L.price)}">${pct((v / L.price - 1) * 100, 1)}</td></tr>`).join("");
  return `${kpis([["Sóng gần nhất", sw.dir === 1 ? `<b class="up">Tăng</b>` : sw.dir === -1 ? `<b class="down">Giảm</b>` : "—", "", sw.t0 ? `${fmtD(sw.t0)} → ${fmtD(sw.t1)}` : ""], ["Đáy / đỉnh sóng", `${px(sw.lo)} / ${px(sw.hi)}`], ["Đã thoái lui", !isNum(L.retr_now) ? "—" : L.retr_now > 1 ? (sw.dir === 1 ? "thủng đáy sóng" : "vượt đỉnh sóng") : L.retr_now < 0 ? (sw.dir === 1 ? "vượt đỉnh sóng" : "thủng đáy sóng") : nf(L.retr_now * 100, 0) + "%", "", "Giá hiện tại đã hồi lại bao nhiêu % của sóng gần nhất"],
      ["POC khối lượng", px(L.vp?.poc), "", "Mức giá có khối lượng giao dịch lớn nhất (120 nến) – thường là nam châm hút giá"], ["Vùng giá trị", L.vp ? `${px(L.vp.val)} – ${px(L.vp.vah)}` : "—", "", "70% khối lượng giao dịch nằm trong vùng này"],
      ["Gann Sq9 trên", (L.sq9?.up || []).slice(0, 2).map(px).join(" · ")], ["Gann Sq9 dưới", (L.sq9?.dn || []).slice(0, 2).map(px).join(" · ")]])}
    <div><div><h3>Kháng cự phía trên</h3><div class="tw"><table><thead><tr><th class="l">Vùng</th><th>Cách</th><th>Độ mạnh</th><th class="l">Gồm</th></tr></thead><tbody>${zoneRows(L.res) || '<tr><td colspan="4" class="muted">—</td></tr>'}</tbody></table></div></div>
      <div><h3>Hỗ trợ phía dưới</h3><div class="tw"><table><thead><tr><th class="l">Vùng</th><th>Cách</th><th>Độ mạnh</th><th class="l">Gồm</th></tr></thead><tbody>${zoneRows(L.sup) || '<tr><td colspan="4" class="muted">—</td></tr>'}</tbody></table></div></div></div>
    <details><summary>Bảng Fibonacci của sóng gần nhất</summary><div class="tw"><table><tbody>${fibT}</tbody></table></div></details>
    ${(L.time || []).length ? `<h3>Mốc thời gian đáng chú ý (Fibonacci / Gann)</h3><div class="tw"><table><thead><tr><th class="l">Ngày</th><th>Trùng</th><th class="l">Nguồn</th></tr></thead><tbody>${L.time.slice(0, 8).map((t) => `<tr class="${t.n >= 2 ? "hl" : ""}"><td class="l">${fmtD(t.t)}</td><td>${"●".repeat(t.n)}</td><td class="l"><small>${esc(t.src)}</small></td></tr>`).join("")}</tbody></table></div>` : ""}`;
}

function flowBlock(F, tf) {
  if (!F || F.score == null) return "";
  return `<h3>Dòng tiền khung ${TFV[tf]}: <span class="${cls(F.score)}">${F.score > 0 ? "+" : ""}${F.score}/100</span></h3>
    ${kpis([["Mua − bán chủ động (7 nến)", isNum(F.cvd7) ? pct(F.cvd7, 2) : "—", cls(F.cvd7), "CVD: lệnh khớp chủ động phía mua trừ phía bán, chia tổng khối lượng (nến Binance)"], ["30 nến", isNum(F.cvd30) ? pct(F.cvd30, 2) : "—", cls(F.cvd30)],
      ["OBV 20 nến", nf(F.obv20, 2), cls(F.obv20)], ["Chaikin Money Flow", nf(F.cmf, 3), cls(F.cmf)], ["Khối lượng 5/30 nến", "x" + nf(F.vol5_30, 2)]])}
    ${(F.why || []).length ? `<ul class="why">${F.why.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${(F.cvd || []).length > 10 ? lineSvg([{ name: "CVD tích luỹ (USD)", color: css("--brand"), pts: F.cvd.map((v, i) => ({ x: String(i - F.cvd.length + 1), y: v })) }], { h: 110, fmt: (v) => usd(v) }) : ""}`;
}

function tabLevels(D) {
  const LV = D.lv || {}, FL = D.flow || {};
  const ideasHere = (D.ideas || []);
  const ss = D.setup_stats || {};
  const stT = Object.entries(ss).flatMap(([tf, o]) => Object.entries(o).map(([st, x]) => `<tr><td class="l">${TFV[tf]}</td><td class="l">${esc(IDEA_NAMES[st] || st)}</td><td>${nf(x.n, 0)}</td><td>${isNum(x.win1) ? nf(x.win1, 0) + "%" : "—"}</td><td class="${cls(x.avgR)}">${isNum(x.avgR) ? nf(x.avgR, 2) + "R" : "—"}</td><td>${isNum(x.d1) ? durTxt(x.d1, tf === "d" ? 1 : 1 / 6) : "—"}</td></tr>`)).join("");
  return `${ideasHere.length ? panel("🎯 Thiết lập đang xuất hiện", ideaCards(ideasHere)) : ""}
    <div class="g g2">${panel("Khung ngày – Fibonacci, Gann, khối lượng", lvBlock(LV.d, "d") + flowBlock(FL.d, "d"))}${panel("Khung 4 giờ", lvBlock(LV.h4, "h4") + flowBlock(FL.h4, "h4"))}</div>
    ${stT ? panel(`Các thiết lập từng xuất hiện ở ${esc(D.row.k)} (lịch sử)`, `<div class="tw"><table><thead><tr><th class="l">Khung</th><th class="l">Thiết lập</th><th>Số lần</th><th>Chạm MT1</th><th>Lãi TB/lệnh</th><th>Thời gian tới MT1</th></tr></thead><tbody>${stT}</tbody></table></div>`) : ""}
    <p class="faint disclaimer">Fibonacci, Gann (Square of 9, chu kỳ thời gian) là quy ước nhiều người giao dịch cùng dùng nên đôi khi thành vùng phản ứng – không phải quy luật. Hệ thống ghép chúng với đỉnh/đáy cũ, khối lượng, MA để tìm vùng có nhiều mức trùng nhau ("hợp lưu"). Mốc thời gian chỉ để chú ý biến động, không dự báo chiều.</p>`;
}

const etaTxt = (iso) => (iso ? new Date(iso + "Z").toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

function ideaCards(list) {
  return `<div class="ideas">${list.map((x) => `<div class="idea ${x.side} ${x.edge ? "edge" : "noedge"}">
    <div class="ih">${coinLink(x.k)} <span class="pill ${x.side === "long" ? "buy" : "sell"}">${x.side === "long" ? "LONG" : "SHORT"}</span> <span class="pill">${x.tf === "d" ? "Ngày" : "4 giờ"}</span>
      ${x.edge ? `<span class="pill brand" title="Kỳ vọng dương trên ${nf(x.n, 0)} lần lịch sử và vẫn dương trong 2 năm gần nhất">có lợi thế lịch sử</span>` : `<span class="pill" title="Lịch sử không cho thấy lợi thế sau phí">không có lợi thế</span>`}</div>
    <div class="in"><b>${esc(x.name)}</b>${x.mfb ? ` <small class="muted">· thống kê khi dòng tiền ${esc(x.mfb)}</small>` : ""}
      ${x.htf ? ` <span class="pill ${x.htf === "h+" ? "buy" : x.htf === "h-" ? "sell" : ""}" title="Khung ${x.tf === "d" ? "tuần + tháng" : "ngày + tuần"} so với chiều lệnh${isNum(x.htf_avgR) ? ` – lịch sử ở trạng thái này: ${nf(x.htf_n, 0)} lần, chạm MT1 ${nf(x.htf_win1, 0)}%, lãi TB ${nf(x.htf_avgR, 2)}R` : ""}">${x.htf === "h+" ? "khung lớn cùng chiều" : x.htf === "h-" ? "khung lớn ngược chiều" : "khung lớn lẫn lộn"}${isNum(x.htf_avgR) ? ` · ${nf(x.htf_avgR, 2)}R` : ""}</span>` : ""}</div>
    ${kpis([["Vào", px(x.e)], ["Cắt lỗ", px(x.s), "down", `${nf(x.risk_pct, 2)}%`], ["Mục tiêu 1", `${px(x.t1)} <small>(${pct(x.t1_pct, 1)} · ${nf(x.r1, 1)}R)</small>`, "up"], ["Mục tiêu 2", `${px(x.t2)} <small>(${pct(x.t2_pct, 1)} · ${nf(x.r2, 1)}R)</small>`, "up"],
      ["Xác suất MT1", isNum(x.win1) ? nf(x.win1, 0) + "%" : "—", "", `MT2: ${nf(x.win2, 0)}% · trên ${nf(x.n, 0)} lần lịch sử`], ["Thời gian tới MT1", isNum(x.d1) ? `${durTxt(x.d1, x.bd)}` : "—", "", isNum(x.d1_lo) ? `50% số lần chạm MT1 trong ${durTxt(x.d1_lo, x.bd)} – ${durTxt(x.d1_hi, x.bd)}; MT2 ~${durTxt(x.d2, x.bd)}` : ""],
      ["Dự kiến", etaTxt(x.eta1), "", "Theo thời gian trung vị lịch sử"], ["Lãi TB/lệnh", isNum(x.avgR) ? `${nf(x.avgR, 2)}R` : "—", cls(x.avgR), `R = khoảng cắt lỗ. 2 năm gần nhất: ${isNum(x.avgR_2y) ? nf(x.avgR_2y, 2) + "R" : "—"}`]])}
    ${(x.notes || []).length ? `<small class="muted">${x.notes.map((x) => esc(viDec(x))).join(" · ")}</small>` : ""}
    <small class="faint">Độ tin cậy: ${esc(x.conf)} · tín hiệu nến ${etaTxt(x.at)} · cách đánh: chốt 50% ở MT1, dời cắt lỗ về giá vào, phần còn lại chờ MT2</small>
    <a class="btn" href="#/plan/${enc(x.k)}">Lên lệnh: khối lượng & đòn bẩy →</a></div>`).join("")}</div>`;
}

const LANES = [
  { k: "spot", t: "🟢 MUA SPOT", sub: "Long bằng tiền thật trên Binance Spot – không đòn bẩy, không bị thanh lý, không funding. Lời khi giá tăng." },
  { k: "flong", t: "🔵 LONG FUTURES", sub: "Coin không có spot Binance (hoặc muốn khoá ít vốn) – Long hợp đồng perp, đòn bẩy do hệ thống giới hạn. Lời khi giá tăng." },
  { k: "fshort", t: "🔴 SHORT FUTURES", sub: "Bán khống bằng hợp đồng perp – lời khi giá GIẢM. Chỉ làm được trên futures; luôn đặt cắt lỗ vì giá có thể tăng không giới hạn." },
];

function ideaMoney(x, lane) {
  const r = BYK[x.k] || {}, X = pfExposure(), acct = X && X.eq > 0 && (PF?.holdings?.length || PF?.futures?.length || PF?.cash) ? X.eq : setting("acct", 10000);
  const stopPct = Math.abs(x.e - x.s) / x.e * 100, G = levGov(r, x.side, x.tf, stopPct);
  const riskUsd = acct * G.risk / 100, q = riskUsd / Math.abs(x.e - x.s), N = q * x.e;
  const lev = lane === "spot" ? 1 : Math.min(G.cap, Math.max(1, Math.ceil(N / (0.25 * acct))));
  const ev = (x.avgR || 0) * riskUsd;
  return { acct, G, riskUsd, q, N, lev, margin: N / lev, liq: lane === "spot" ? null : liqPrice(x.side, x.e, lev, (r.mc || 0) < 1e9 ? 0.01 : 0.005), ev, win1: q * Math.abs(x.t1 - x.e), win2: q * Math.abs(x.t2 - x.e) };
}

// nến cho thẻ cơ hội: tải lười khi thẻ hiện ra, nhớ đệm theo coin + khung, tối đa 4 yêu cầu cùng lúc
const KLC = new Map(), KLQ = { n: 0, q: [] };

function oppKl(r, tf) {
  const key = r.k + "|" + tf; if (KLC.has(key)) return KLC.get(key);
  const run = async () => { try { const L = await liveKlines(r, tf === "d" ? "1d" : "4h", 1, tf === "d" ? 90 : 120); return L?.o || null; } catch (e) { return null; } };
  const p = new Promise((res) => { const go = () => { KLQ.n++; run().then((v) => { KLQ.n--; res(v); const nx = KLQ.q.shift(); if (nx) nx(); }); }; KLQ.n < 4 ? go() : KLQ.q.push(go); });
  KLC.set(key, p); return p;
}

function oppCard(x, i) {
  const r = BYK[x.k] || {}, lane = laneOf(x), L = x.side === "long", M = ideaMoney(x, lane);
  const verb = lane === "spot" ? "Mua" : L ? "Long" : "Short";
  const htf = x.htf ? `<span class="pill ${x.htf === "h+" ? "buy" : x.htf === "h-" ? "sell" : ""}">${x.htf === "h+" ? "khung lớn cùng chiều" : x.htf === "h-" ? "khung lớn ngược" : "khung lớn lẫn lộn"}</span>` : "";
  return `<div class="opp ocard ${x.side}" data-i="${i}" data-oi="${i}" style="--lc:var(${LCOL[lane]})">
    <div class="oc-h"><span class="pill" data-st>…</span>${coinLink(x.k)}${isNum(x.pm) ? `<span class="pill brand" title="Xác suất chạm MT1 do mô hình học máy ước cho tín hiệu này (thống kê chung: ${nf(x.win1, 0)}%)">🧬 ${nf(x.pm, 0)}%</span>` : ""}${x.play === "avoid" ? `<span class="pill sell" title="Lịch sử riêng của mã cho thấy thiết lập này lỗ">mã tránh</span>` : x.play === "prefer" ? `<span class="pill buy" title="Lịch sử riêng của mã cho thấy thiết lập này hợp">mã hợp</span>` : ""}<span class="oc-tag">${x.tf === "d" ? "Swing ngày" : "Lướt 4h"}${r.g ? ` · <a href="#/sector/${enc(r.g)}">${esc(r.g)}</a>` : ""}</span><span class="oc-p"><b data-p>${px(r.p)}</b><small class="${cls(r.r1)}" data-r>${pct(r.r1, 1)}</small></span></div>
    <div class="oc-ch" data-ch><div class="oc-sk"></div></div>
    <div class="oc-lv"><span class="e"><i>${verb} ở</i><b>${px(x.e)}</b></span><span class="t"><i>MT1 ${pct(x.t1_pct, 1)}</i><b>${px(x.t1)}</b></span><span class="t"><i>MT2 ${pct(x.t2_pct, 0)}</i><b>${px(x.t2)}</b></span><span class="s"><i>Cắt lỗ ${pct(L ? -x.risk_pct : x.risk_pct, 1)}</i><b>${px(x.s)}</b></span></div>
    <div class="oc-k"><span title="Tỉ lệ lịch sử giá chạm MT1 trước cắt lỗ"><i>Xác suất MT1</i><b>${isNum(x.win1) ? nf(x.win1, 0) + "%" : "—"}</b>${bar(x.win1 || 0, 100, "--brand")}</span>
      <span title="Lãi trung bình mỗi lệnh sau phí, tính theo R (1R = khoảng cắt lỗ)"><i>Lãi TB/lệnh</i><b class="${cls(x.avgR)}">${isNum(x.avgR) ? nf(x.avgR, 2) + "R" : "—"}</b>${bar(Math.max(0, x.avgR || 0), 0.6, "--up")}</span>
      <span title="Lãi tới MT1 / MT2 so với rủi ro"><i>R:R</i><b>${nf(x.r1, 1)}<small>/${nf(x.r2, 1)}</small></b>${bar(x.r1 || 0, 5, "--floor")}</span>
      <span title="Thời gian trung vị để chạm MT1"><i>Tới MT1</i><b>${isNum(x.d1) ? durTxt(x.d1, x.bd) : "—"}</b></span></div>
    <div class="oc-money"><span>Rủi ro <b>${usd2(M.riskUsd)}</b></span><span>MT1 <b class="up">+${usd2(M.win1)}</b></span><span>MT2 <b class="up">+${usd2(M.win2)}</b></span><span>Kỳ vọng <b class="${cls(M.ev)}">${usd2s(M.ev)}</b></span></div>
    <details class="oc-why"><summary>Vì sao vào · khối lượng</summary>
      <p><b>${esc(x.name)}</b> · ${nf(x.n, 0)} lần lịch sử ${htf}</p>${(x.notes || []).length ? `<ul>${x.notes.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      <p>Vốn ${usd(M.acct)} · rủi ro ${nf(M.G.risk, 2)}% → ${lane === "spot" ? `mua <b>${qty(M.q)} ${esc(x.k)}</b> (${usd2(M.N)})` : `perp <b>x${M.lev}</b>: ${qty(M.q)} ${esc(x.k)} (${usd2(M.N)}), ký quỹ <b>${usd2(M.margin)}</b>, thanh lý ${px(M.liq)}`}</p></details>
    <div class="oc-b"><a class="btn primary sm" href="#/plan/${enc(x.k)}" data-pl="${x.tf}|${x.side}">Lên lệnh →</a><a class="btn sm" href="#/c/${enc(x.k)}/smc">SMC</a></div></div>`;
}

function oppRow(x, i) {
  const r = BYK[x.k] || {}, lane = laneOf(x), M = ideaMoney(x, lane);
  return `<tr class="oppr" data-oi="${i}" style="--lc:var(${LCOL[lane]})"><td class="l"><i class="ldot"></i>${lane === "spot" ? "Mua spot" : lane === "flong" ? "Long fut" : "Short fut"}</td><td class="l">${coinLink(x.k)}<small class="faint"> · ${x.tf === "d" ? "ngày" : "4h"}</small></td><td class="l"><span class="pill" data-st>…</span></td>
    <td class="chc" data-ch><div class="oc-sk"></div></td><td><b data-p>${px(r.p)}</b><br><small class="${cls(r.r1)}" data-r>${pct(r.r1, 1)}</small></td>
    <td>${px(x.e)}</td><td class="up">${px(x.t1)}<br><small>${pct(x.t1_pct, 1)}</small></td><td class="down">${px(x.s)}<br><small>${pct(x.side === "long" ? -x.risk_pct : x.risk_pct, 1)}</small></td>
    <td>${isNum(x.win1) ? nf(x.win1, 0) + "%" : "—"}${bar(x.win1 || 0, 100, "--brand")}</td><td class="${cls(x.avgR)}">${isNum(x.avgR) ? nf(x.avgR, 2) + "R" : "—"}${bar(Math.max(0, x.avgR || 0), 0.6, "--up")}</td><td>${nf(x.r1, 1)}</td><td>${isNum(x.d1) ? durTxt(x.d1, x.bd) : "—"}</td>
    <td class="${cls(M.ev)}">${usd2s(M.ev)}</td><td><a class="btn primary sm" href="#/plan/${enc(x.k)}" data-pl="${x.tf}|${x.side}">Lên lệnh</a></td></tr>`;
}

// bản đồ cơ hội: X = xác suất chạm MT1, Y = lãi TB/lệnh, cỡ = R:R, màu = làn
function oppMap(xs) {
  if (xs.filter((x) => isNum(x.win1) && isNum(x.avgR)).length < 2) return `<p class="muted">Chưa đủ cơ hội để vẽ.</p>`;
  return svgMount((W, H) => oppMapDraw(xs, W, H), { h: 340, ar: 0.42, legend: `<div class="omap-lg"><span style="--lc:var(--up)"><i class="ldot"></i>Mua spot</span><span style="--lc:var(--floor)"><i class="ldot"></i>Long futures</span><span style="--lc:var(--down)"><i class="ldot"></i>Short futures</span><span class="faint">số trong chấm = số coin cùng thiết lập · bấm chấm để tới thẻ</span></div>` });
}

function oppMapDraw(xs, W, H) {
  const P = xs.map((x, i) => [x, i]).filter(([x]) => isNum(x.win1) && isNum(x.avgR));
  if (P.length < 2) return `<p class="muted">Chưa đủ cơ hội để vẽ.</p>`;
  const x0 = Math.max(0, Math.floor(Math.min(...P.map(([x]) => x.win1)) / 5) * 5 - 5), x1 = Math.min(100, Math.ceil(Math.max(...P.map(([x]) => x.win1)) / 5) * 5 + 5);
  const y0 = Math.min(0, Math.floor(Math.min(...P.map(([x]) => x.avgR)) * 10) / 10), y1 = Math.ceil(Math.max(...P.map(([x]) => x.avgR)) * 10 + 1) / 10;
  const L = 44, R = 12, T = 12, B = 30, X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  let s = `<svg class="svgchart omap" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  s += `<rect x="${X(mx)}" y="${T}" width="${X(x1) - X(mx)}" height="${Y(my) - T}" fill="${css("--up")}" opacity=".07"/><text x="${X(x1) - 6}" y="${T + 14}" text-anchor="end" class="oq">Tốt nhất: chắc + lời</text>`;
  for (let v = Math.ceil(x0 / 10) * 10; v <= x1; v += 10) s += `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - B}" class="gl"/><text x="${X(v)}" y="${H - B + 14}" text-anchor="middle" class="ax">${v}%</text>`;
  const st = (y1 - y0) > 0.8 ? 0.2 : 0.1;
  for (let v = Math.ceil(y0 / st) * st; v <= y1 + 1e-9; v += st) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl ${Math.abs(v) < 1e-9 ? "z" : ""}"/><text x="${L - 6}" y="${Y(v) + 3}" text-anchor="end" class="ax">${nf(v, 1)}R</text>`;
  s += `<text x="${W - R}" y="${H - 4}" text-anchor="end" class="axt">Xác suất chạm MT1 →</text><text x="${L}" y="${T - 2}" class="axt">↑ Lãi TB/lệnh</text>`;
  // gộp các điểm trùng toạ độ (cùng thiết lập → cùng thống kê)
  const G = new Map();
  P.forEach(([x, i]) => { const k = Math.round(X(x.win1) / 6) + "|" + Math.round(Y(x.avgR) / 6) + "|" + laneOf(x); if (!G.has(k)) G.set(k, []); G.get(k).push([x, i]); });
  const placed = [];
  [...G.values()].sort((a, b) => b.length - a.length).forEach((grp) => {
    const [x, i] = grp[0], cx = X(x.win1), cy = Y(x.avgR), rr = Math.min(16, 5 + Math.sqrt(grp.length) * 3), c = css(LCOL[laneOf(x)]);
    const lbl = grp.length > 1 ? `${x.k} +${grp.length - 1}` : x.k;
    let ly = cy + 3; for (let t = 0; t < 6 && placed.some(([px2, py2]) => Math.abs(py2 - ly) < 11 && Math.abs(px2 - cx) < 70); t++) ly += 11;
    placed.push([cx, ly]);
    s += `<g class="ob" data-oi="${i}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rr.toFixed(1)}" fill="${c}" fill-opacity=".5" stroke="${c}"/>${grp.length > 1 ? `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" class="obn">${grp.length}</text>` : ""}<text x="${(cx + rr + 3).toFixed(1)}" y="${ly.toFixed(1)}">${esc(lbl)}</text><title>${grp.map(([y]) => `${y.k} ${y.side === "long" ? "Long" : "Short"} ${y.tf === "d" ? "ngày" : "4h"} · R:R ${nf(y.r1, 1)}`).join("\n")}\n${esc(x.name || "")}: ${nf(x.win1, 0)}% · ${nf(x.avgR, 2)}R</title></g>`;
  });
  return s + `</svg>`;
}

// ================================================================ 🪝 BẮT RÂU SẬP trên trang Cơ hội hôm nay
// Cú sốc 1 phút do Bot Phản Xạ (máy chủ riêng) phát hiện trên ~300 hợp đồng futures: lệnh chờ đang đặt, lệnh đang giữ, kết quả 24 giờ.
// Cơ hội kiểu này chỉ sống vài phút (chờ khớp tối đa 8 phút, giữ 60 phút) nên không nằm trong danh sách thiết lập 4 giờ/ngày bên dưới.
const HKI = { t: 0, t1: 0, X: null, px: {}, ws: null, wsk: "" };

const hkT = (t) => (typeof t === "number" ? t : Date.parse(String(t).endsWith("Z") ? t : t + "Z"));

const hkBase = (id) => String(id).split(":")[0];

const hkCoin = (b) => { const m = b.match(/^(1000000|1000)([A-Z0-9]+)$/); return BYK?.[b] ? b : m && BYK?.[m[2]] ? m[2] : b; };

const hkMMSS = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

async function hookIdeas() {
  clearInterval(HKI.t); clearInterval(HKI.t1);
  const el = $("#oHook"); if (!el) return;
  if (ME && !can("bot")) return;
  const pull = async () => { try { const r = await Store.get("scalpstate"); HKI.X = r.data && r.data.at ? r.data : null; } catch (e) { HKI.X = null; } };
  await pull(); hookRender();
  HKI.t = setInterval(async () => { if (!$("#oHook")) { hookStop(); return; } if (document.hidden) return; await pull(); hookRender(); }, 20000);
  HKI.t1 = setInterval(() => { if (!$("#oHook")) { hookStop(); return; } hookTick(); }, 1000);
}

function hookStop() { clearInterval(HKI.t); clearInterval(HKI.t1); try { HKI.ws?.close(); } catch (e) { /* bỏ qua */ } HKI.ws = null; HKI.wsk = ""; }

function hookRender() {
  const el = $("#oHook"), X = HKI.X; if (!el) return;
  if (!X || X.cfg?.hk_on === false) { el.innerHTML = ""; return; }
  const now = Date.now(), age = (now - hkT(X.at)) / 1000, stale = age > 180;
  const pend = Object.entries(X.hk || {}).map(([id, H]) => ({ ...H, id })).filter((H) => H.exp > now - 60e3);
  const hold = Object.entries(X.pos || {}).filter(([, P]) => P.strat === "hook").map(([id, P]) => ({ ...P, id }));
  const demo = new Set((X.live?.ev || []).map((e) => e.k));
  if (stale || (!pend.length && !hold.length)) { el.innerHTML = `<p class="hk-mini">🪝 <b>Bắt râu sập</b> · ${stale ? `<span class="down">bot chưa gửi số liệu ${Math.round(age / 60)} phút</span>` : "chưa có cú sốc nào đang chờ khớp"} · <a href="#/bot/scalp">mở bot →</a></p>`; return; }
  const day = now - 24 * 3600e3;
  const done = (X.trades || []).filter((t) => t.strat === "hook" && hkT(t.t1 || t.t0) > day).slice(-8).reverse();
  const logs = (X.log || []).filter((l) => l.m.startsWith("🪝") && hkT(l.t) > day && !/Khớp|hết \d+ phút/.test(l.m)).slice(-6).reverse();
  const side = (sd) => (sd > 0 ? `<span class="pill buy">Long</span>` : `<span class="pill sell">Short</span>`);
  const coin = (id) => { const b = hkBase(id), k = hkCoin(b); return BYK?.[k] ? `<a href="#/c/${enc(k)}/fut"><b>${esc(b)}</b></a>` : `<b>${esc(b)}</b>`; };
  const rows = pend.map((H) => {
    const lv = (H.lv || []).filter((l) => !l.f).map((l) => +(+l.px).toPrecision(6));
    return `<div class="hk-r" data-hkid="${esc(H.id)}" data-side="${H.side}" data-lv="${lv.join(",")}" data-exp="${H.exp}">${coin(H.id)}${side(H.side)}
      <span class="hk-m">${H.side > 0 ? "sập" : "vọt"} ${nf(Math.abs(H.R) / 100, 1)}% trong 1 phút → chờ ${H.side > 0 ? "mua" : "bán"} ở <b>${lv.map((v) => px(v)).join(" / ") || "—"}</b>${demo.has(H.id) ? ` <span class="pill">Binance Demo</span>` : ""}</span>
      <span class="hk-p" data-hkp>—</span><span class="hk-c" data-hkc>còn ${hkMMSS(H.exp - now)}</span></div>`;
  }).concat(hold.map((P) => `<div class="hk-r hold" data-hkid="${esc(P.id)}" data-side="${P.side}" data-e="${P.e}" data-end="${P.t0 + P.h * 1000}">${coin(P.id)}${side(P.side)}
      <span class="hk-m">đang giữ · vào ${px(P.e)}${(P.lv || 1) > 1 ? ` (khớp ${P.lv} mức)` : ""}${demo.has(P.id) ? ` <span class="pill">Binance Demo</span>` : ""}</span>
      <span class="hk-p" data-hkp>—</span><span class="hk-c" data-hkc>đóng sau ${hkMMSS(P.t0 + P.h * 1000 - now)}</span></div>`)).join("");
  const last = done.map((t) => `<li>${coin(t.k)} ${t.side > 0 ? "Long" : "Short"} <b class="${cls(t.net)}">${t.net >= 0 ? "+" : ""}${nf(t.net / 100, 1)}%</b> <small>${{ TIME: "hết 60 phút", SL: "cắt lỗ thảm hoạ", TP: "chốt lời" }[t.why] || esc(t.why || "")} · ${agoShort(new Date(hkT(t.t1 || t.t0)).toISOString())} trước</small></li>`)
    .concat(logs.map((l) => `<li class="faint"><small>${esc(viDec(l.m.replace(/^🪝\s*/, "")))} · ${agoShort(new Date(hkT(l.t)).toISOString())} trước</small></li>`)).slice(0, 10).join("");
  const st = X.hkStat || {};
  el.innerHTML = `<section class="panel hk-p"><div class="ph"><h2>🪝 Bắt râu sập – cú sốc 1 phút <small class="faint">${pend.length + hold.length || ""}</small></h2><span class="meta">${stale ? `<span class="down">bot chưa gửi số liệu ${Math.round(age / 60)} phút</span>` : `từ Bot Phản Xạ · ${Math.round(age)}s trước <span class="live-dot"></span>`} · <a href="#/bot/scalp">mở bot →</a></span></div>
    ${rows ? `<div class="hk-rows">${rows}</div>` : `<p class="hk-none">Chưa có cú sốc nào đang chờ khớp. Bot quét liên tục ~300 hợp đồng futures; hôm nay thấy ${st.seen || 0} cú sốc, ${st.placed || 0} lần đặt lệnh chờ, còn lại bị bộ lọc chặn.</p>`}
    ${last ? `<h4 class="hk-h">24 giờ qua</h4><ul class="hk-last">${last}</ul>` : ""}
    <details class="hk-how"><summary>Cách chơi & kết quả kiểm chứng</summary>
      <p>Coin futures vọt/sập ≥ 3% trong 1 phút (gấp ≥ 4 lần dao động thường, khối lượng ≥ 8×) → đặt 2 lệnh chờ <b>ngược chiều</b>, sâu thêm 1,5× và 2× độ lớn cú sốc, chờ tối đa 8 phút. Khớp thì <b>giữ đúng 60 phút</b> rồi đóng, chỉ có cắt lỗ thảm hoạ 35%.</p>
      <p>Bỏ qua: coin vừa có cú sốc khác trong 6 giờ (đang bơm/xả liên tục) · 4 giờ qua giá đã đi ngược hướng lệnh > 10% ("dao rơi") · lệnh Short khi 15 phút trước giá vừa bơm > 1% ("xả sau bơm").</p>
      <p>Kiểm chứng toàn bộ futures Binance 01/2025–10/2026, mô phỏng sát thực tế (tối đa 6 lệnh cùng lúc, mỗi cú sốc 5% tài sản): thắng ~63%, lời TB ~+0,65%/lệnh sau phí, 22 tháng +49%, sụt tối đa ~13%. <b>Long (mua cú sập) mạnh hơn Short rõ rệt.</b> Đã thử chốt lời sớm, dời hoà vốn, cắt lỗ đuổi – đều không hơn giữ 60 phút. Lời dồn vào vài ngày sập mạnh, nhiều ngày gần như không có gì.</p>
    </details></section>`;
  hookWs([...pend, ...hold].map((x) => hkBase(x.id)));
  hookTick();
}

function hookWs(bases) {
  const ks = [...new Set(bases)].slice(0, 30), key = ks.join(",");
  if (key === HKI.wsk) return;
  try { HKI.ws?.close(); } catch (e) { /* bỏ qua */ }
  HKI.ws = null; HKI.wsk = key; if (!ks.length) return;
  try {
    HKI.ws = BWS(`wss://fstream.binance.com/stream?streams=${ks.map((b) => b.toLowerCase() + "usdt@markPrice@1s").join("/")}`);
    HKI.ws.onmessage = (ev) => { const d = JSON.parse(ev.data).data; if (d?.s) HKI.px[d.s.replace(/USDT$/, "")] = +d.p; };
  } catch (e) { /* bỏ qua */ }
}

function hookTick() {
  const now = Date.now();
  $$("#oHook .hk-r").forEach((r) => {
    const b = hkBase(r.dataset.hkid), p = HKI.px[b] ?? BYK?.[hkCoin(b)]?.p, sd = +r.dataset.side, pe = $("[data-hkp]", r), ce = $("[data-hkc]", r);
    if (r.classList.contains("hold")) {
      const e = +r.dataset.e, u = isNum(p) && e ? sd * (p / e - 1) * 100 : null;
      if (pe) { pe.innerHTML = isNum(u) ? `${px(p)} · <b class="${cls(u)}">${u >= 0 ? "+" : ""}${nf(u, 2)}%</b>` : "—"; }
      if (ce) ce.textContent = `đóng sau ${hkMMSS(+r.dataset.end - now)}`;
    } else {
      const lv = (r.dataset.lv || "").split(",").map(Number).filter((x) => x > 0), near = lv.length ? lv[0] : null;
      if (pe) pe.innerHTML = isNum(p) && near ? `giá ${px(p)} · cách mức gần ${nf(Math.abs(near / p - 1) * 100, 2)}%` : "—";
      if (ce) { const left = +r.dataset.exp - now; ce.textContent = left > 0 ? `còn ${hkMMSS(left)}` : "hết hạn"; r.classList.toggle("dim", left <= 0); }
    }
  });
}

// 📒 SỔ KIỂM CHỨNG trang Cơ hội (app/analysis/idtrack.py): kết quả THẬT các cơ hội trang đã đưa ra, chấm bằng nến sau lúc gợi ý – đặt cạnh số lịch sử
const ideaBasis = (x, TK) => { const t = TK?.setup?.[x.setup]; return t && t.n >= 20 ? `thực tế ${nf(t.win1, 0)}% · ${nf(t.avgR, 2)}R · ${t.n} lệnh` : `lịch sử ${nf(x.win1, 0)}% · ${nf(x.avgR, 2)}R`; };

function ideaTrackHtml(TK) {
  const lab = `<p class="faint itk-lab">Các mẫu hình khung ngày cũng đang chạy trong <a href="#/bot/scalp" data-itklab>Phòng thử nghiệm của bot</a> (sàn thử, cả giai đoạn có lời mới mở được tiền thật).</p>`;
  if (!TK) return `<section class="panel itk"><div class="ph"><h2>📒 Sổ kiểm chứng</h2></div><p class="muted">Bắt đầu ghi từ lượt quét tới: mỗi cơ hội trang đưa ra được lưu lại và chấm bằng nến thật sau đó (chạm mục tiêu / cắt lỗ / hết 60 nến).</p>${lab}</section>`;
  const A = TK.all || {}, since = TK.since ? fmtD(String(TK.since).slice(0, 10)) : "";
  const row = (t, x) => (x && x.n ? `<tr><td class="l">${t} <small class="faint">${x.n}</small></td><td>${nf(x.win1, 0)}% <small class="faint">/ ${isNum(x.hW) ? nf(x.hW, 0) + "%" : "—"}</small></td><td class="${cls(x.avgR)}">${nf(x.avgR, 2)}R <small class="faint">/ ${isNum(x.hR) ? nf(x.hR, 2) + "R" : "—"}</small></td><td class="${cls(x.sumR)}">${nf(x.sumR, 1)}R</td></tr>` : "");
  const tb = `<div class="tw"><table class="itk-t"><thead><tr><th class="l">Nhóm <small>· lệnh</small></th><th>Chạm MT1</th><th>Lãi TB</th><th>Cộng</th></tr></thead><tbody>
    ${row("Tất cả", A)}${row("Khung ngày", TK.tf?.d)}${row("Khung 4h", TK.tf?.h4)}${row("Có lợi thế", TK.edge?.y)}${row("Không lợi thế", TK.edge?.n)}</tbody></table></div><p class="faint itk-n">Số lớn = kết quả thật · <small>số nhỏ</small> = lịch sử hứa cho đúng các lệnh đó.</p>`;
  const vd = !A.n ? `Chưa có lệnh nào chấm xong – lệnh 4 giờ có kết quả sau vài giờ tới ~10 ngày, lệnh ngày sau vài ngày tới ~2 tháng. Đang theo dõi <b>${TK.open || 0}</b> lệnh.`
    : A.n < 30 ? `Mới <b>${A.n}</b> lệnh chấm xong – còn quá ít để kết luận (cần ≥ 30). Đang theo dõi thêm <b>${TK.open || 0}</b> lệnh.`
    : `Thực tế lãi TB <b class="${cls(A.avgR)}">${nf(A.avgR, 2)}R</b>/lệnh so với lịch sử hứa <b>${isNum(A.hR) ? nf(A.hR, 2) + "R" : "—"}</b> – ${isNum(A.hR) ? (A.avgR >= A.hR * 0.7 ? "đang <b>khớp</b> với số lịch sử" : A.avgR > 0 ? "<b>kém hơn</b> lịch sử nhưng vẫn dương" : "<b>âm</b> – số lịch sử đang không đúng với thị trường gần đây") : ""}.`;
  const rc = (TK.recent || []).slice(0, 8).map((r) => `<li><b>${esc(r.k)}</b> <span class="${r.side === 1 ? "up" : "down"}">${r.side === 1 ? "Long" : "Short"}</span> <small class="faint">${esc(IDEA_NAMES[r.setup] || r.setup)} · ${r.tf === "d" ? "ngày" : "4h"}</small><b class="${cls(r.R)}">${r.R > 0 ? "+" : ""}${nf(r.R, 2)}R</b></li>`).join("");
  return `<section class="panel itk"><div class="ph"><h2>📒 Sổ kiểm chứng</h2><span class="meta">kết quả thật các cơ hội đã gợi ý · ${since ? `từ ${since} · ` : ""}${A.n || 0} lệnh đã chấm · ${TK.open || 0} đang theo dõi</span></div>
    <p class="itk-v">${vd}</p>${A.n ? tb : ""}${rc ? `<h4 class="itk-h">Vừa chấm xong</h4><ul class="itk-r">${rc}</ul>` : ""}
    <p class="faint itk-n">Mỗi cơ hội lưu đúng giá vào / cắt lỗ / mục tiêu lúc trang hiện, chấm bằng nến thật sau đó theo cùng luật với thống kê lịch sử (chạm mục tiêu 1 → chốt nửa, dời cắt lỗ về giá vào; hết 60 nến → đóng theo giá), đã trừ phí. Dữ kiện, không phải lời khuyên.</p>${lab}</section>`;
}

async function viewIdeas() {
  const [I, M, S, P] = await Promise.all([load("data/ideas.json"), tryLoad("data/market.json"), sectorsData(), tryLoad("data/pairs.json"), coins(), loadSettings(), pfLoad().catch(() => null)]);
  IDEA_NAMES = { ...IDEA_NAMES, ...(I.names || {}) };
  const L0 = await liveData();
  const fromLive = L0 && L0.ideas && new Date(L0.at) > new Date(I.at);
  const all = (fromLive ? L0.ideas : I.items).filter((x) => BYK[x.k]);
  const F = { tf: "", edge: true, g: "", sort: "ev", lane: "", view: "card", ...lsGet("ifilter2", {}) };
  const groups = [...new Set(all.map((x) => BYK[x.k]?.g).filter(Boolean))].sort();
  const st = I.stats || {}, reg = I.btc_up ? "up" : "down";
  const BU = fromLive && L0.btc_up != null ? !!L0.btc_up : !!I.btc_up, TK = (fromLive && L0.track) || I.track || L0?.track || null;      // BTC trên MA200? · 📒 sổ kiểm chứng (kết quả thật)
  const sTab = ["d", "h4"].map((tf) => Object.entries(st[tf] || {}).filter(([k]) => k !== "_all").map(([k, v]) => { const x = v[reg] || v.all || {}; return `<tr><td class="l">${TFV[tf]}</td><td class="l">${esc(IDEA_NAMES[k] || k)}</td><td>${nf(x.n, 0)}</td><td>${isNum(x.win1) ? nf(x.win1, 0) + "%" : "—"}</td><td class="${cls(x.avgR)}">${isNum(x.avgR) ? nf(x.avgR, 2) + "R" : "—"}</td><td class="${cls(x.avgR_2y)}">${isNum(x.avgR_2y) ? nf(x.avgR_2y, 2) + "R" : "—"}</td><td>${isNum(x.d1) ? durTxt(x.d1, tf === "d" ? 1 : 1 / 6) : "—"}</td></tr>`; }).join("")).join("");
  const light = M?.light || {};
  // chiến lược khác
  const carry = (M?.lists?.carry || []).slice(0, 6).map((k) => BYK[k]).filter(Boolean);
  const pok = (P?.pairs || []).filter((x) => x.ok).slice(0, 4);
  const lead = (S?.sectors || []).filter((s) => s.action?.q === "Dẫn dắt" && s.n_liq >= 3).slice(0, 4);
  const cy = M?.cycle || {};
  const more = `<div class="more">
    <div class="mo"><h4>💱 Ăn funding (carry) – gần như không rủi ro giá</h4><p>Mua spot + Short perp cùng số lượng → giá lên hay xuống đều bù trừ, anh nhận tiền funding phe Long trả mỗi 8 giờ.</p>${carry.length ? `<ul>${carry.map((r) => `<li>${coinLink(r.k, "/fut")} <b class="up">~${nf(r.car, 0)}%/năm</b> <small>funding ${f8s(r.f8)}/8h</small></li>`).join("")}</ul>` : `<p class="muted">Hiện không có coin funding đủ cao (≥ 15%/năm).</p>`}</div>
    <div class="mo"><h4>📈 Theo nhóm ngành dẫn dắt</h4><p>Tiền thường chạy theo nhóm: nhóm đang mạnh hơn BTC và còn tăng tốc → ưu tiên Long coin đứng đầu nhóm khi hồi.</p>${lead.length ? `<ul>${lead.map((s) => `<li><a href="#/sector/${enc(s.g)}"><b>${esc(s.g)}</b></a> <small>30 ngày ${pct(s.r30, 1)} · so BTC ${pct(s.rs30, 1)}</small> → ${s.top.slice(0, 3).map((k) => coinLink(k)).join(" ")}</li>`).join("")}</ul>` : `<p class="muted">Chưa có nhóm nào vừa mạnh hơn BTC vừa tăng tốc – thị trường đang thiếu nhóm dẫn dắt.</p>`}<a href="#/sectors">Xem bản đồ nhóm ngành →</a></div>
    <div class="mo"><h4>⚖️ Giao dịch cặp (trung lập thị trường)</h4><p>Long coin rẻ / Short coin đắt trong một cặp hay chạy cùng nhau, chờ chênh lệch quay về.</p>${pok.length ? `<ul>${pok.map((x) => `<li><b>${esc(x.side)}</b> <small>z ${nf(x.z, 2)} · quay về ${nf(x.win, 0)}% · ${x.n} lần</small></li>`).join("")}</ul>` : `<p class="muted">Không có cặp nào đạt chuẩn lúc này.</p>`}<a href="#/pairs">Xem cặp coin →</a></div>
    <div class="mo"><h4>⚡ Lướt khung ngắn (phút – giờ)</h4><p>Radar quét trực tiếp 20–80 coin theo SMC + chỉ báo + khung lớn, báo khi coin chuyển sang VÀO ĐƯỢC.</p><a class="btn" href="#/radar">Mở Radar →</a></div>
    <div class="mo"><h4>🧱 Tích luỹ BTC dài hạn</h4><p>MVRV ${nf(cy.mvrv, 2)} (${esc(cy.mvrv_zone || "")}). ${cy.mvrv < 1.5 ? "Vùng rẻ lịch sử – mua đều (DCA) hằng tuần là chiến lược có xác suất cao nhất." : cy.mvrv > 3 ? "Vùng đắt lịch sử – ngừng mua thêm, chốt lời dần phần dài hạn." : "Vùng trung tính – mua đều phần nhỏ, giữ tiền mặt chờ vùng rẻ."}</p><a href="#/">Xem định giá BTC →</a></div></div>`;
  app().innerHTML = `<div class="ph"><h1>Cơ hội hôm nay</h1><span class="meta">Cập nhật ${etaTxt((fromLive ? L0.at : I.at).slice(0, 16))} · giá trực tiếp <span class="live-dot"></span></span></div>
    <section class="panel hero light-${light.color || ""}"><div class="opp-sum" id="oSum"></div></section>
    <div id="oHook"></div>
    <section class="panel"><div class="ph"><h2>🗺️ Bản đồ cơ hội – chọn nhanh lệnh đáng làm</h2><span class="meta">góc trên-phải = xác suất cao và lời nhiều</span></div><div class="omap-w"><div id="oMap"></div><div id="oTop" class="otop"></div></div></section>
    ${ideaTrackHtml(TK)}
    <div class="filters"><div class="field"><label>Kiểu đánh</label><select id="iT"><option value="">Swing + lướt</option><option value="d" ${F.tf === "d" ? "selected" : ""}>Swing – khung ngày (giữ vài ngày–tuần)</option><option value="h4" ${F.tf === "h4" ? "selected" : ""}>Lướt – khung 4h (giữ vài giờ–ngày)</option></select></div>
      <div class="field"><label>Nhóm ngành</label><select id="iG"><option value="">Tất cả</option>${groups.map((g) => `<option ${F.g === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select></div>
      <div class="field"><label>Xếp theo</label><select id="iO"><option value="ev" ${F.sort === "ev" ? "selected" : ""}>Kỳ vọng lãi</option><option value="win" ${F.sort === "win" ? "selected" : ""}>Xác suất chạm MT1</option><option value="near" ${F.sort === "near" ? "selected" : ""}>Gần điểm vào nhất</option></select></div>
      <div class="field"><label>Làn</label><select id="iL"><option value="">Cả 3 làn</option>${LANES.map((l) => `<option value="${l.k}" ${F.lane === l.k ? "selected" : ""}>${l.t.replace(/^\S+\s/, "")}</option>`).join("")}</select></div>
      <label class="chk"><input type="checkbox" id="iE" ${F.edge ? "checked" : ""}> Chỉ thiết lập có lợi thế lịch sử</label>
      <span class="seg oview"><button data-v="card" class="${F.view !== "table" ? "on" : ""}">▦ Thẻ</button><button data-v="table" class="${F.view === "table" ? "on" : ""}">☰ Bảng</button></span></div>
    <div class="lanes" id="lanes"></div>
    ${panel("🧭 Ngoài vào lệnh theo tín hiệu, anh còn có thể kiếm lời bằng", more)}
    <details class="panel"><summary>Thiết lập nào thực sự có lợi thế? (BTC ${I.btc_up ? "trên" : "dưới"} MA200 – bấm để xem)</summary><div class="tw"><table><thead><tr><th class="l">Khung</th><th class="l">Thiết lập</th><th>Số lần</th><th>Chạm MT1</th><th>Lãi TB/lệnh</th><th>2 năm gần nhất</th><th>Tới MT1</th></tr></thead><tbody>${sTab}</tbody></table></div>
      <p class="faint" style="font-size:.75rem">1R = khoảng từ điểm vào tới cắt lỗ. Lãi TB 0,2R = mỗi lần rủi ro $100 thì trung bình lãi $20 sau phí. "Có lợi thế" = kỳ vọng dương trên ≥ 100 lần, vẫn dương ở 2 năm gần nhất và ở đúng trạng thái khung lớn hiện tại.</p></details>
    <p class="faint disclaimer">Tín hiệu từ quy tắc cố định & thống kê quá khứ – không phải lời khuyên đầu tư, không đảm bảo kết quả. Luôn đặt cắt lỗ trên sàn.</p>`;
  hookIdeas();
  let xs = [];
  const draw = () => {
    oppClose();
    xs = all.filter((x) => (!F.tf || x.tf === F.tf) && (!F.edge || x.edge) && (!F.g || BYK[x.k]?.g === F.g) && (!F.lane || laneOf(x) === F.lane));
    const seen = new Set(); xs = xs.filter((x) => { const k = x.k + x.side + x.tf; if (seen.has(k)) return false; seen.add(k); return true; });
    const lp = (x) => BYK[x.k]?.p ?? x.e;
    xs.sort((a, b) => F.sort === "win" ? (b.win1 || 0) - (a.win1 || 0) : F.sort === "near" ? Math.abs(lp(a) / a.e - 1) - Math.abs(lp(b) / b.e - 1) : (b.avgR || 0) - (a.avgR || 0));
    xs = xs.slice(0, 60);
    const lanes = F.lane ? LANES.filter((l) => l.k === F.lane) : LANES;
    if (F.view === "table") {
      $("#lanes").className = "olist"; $("#lanes").style.gridTemplateColumns = "";
      $("#lanes").innerHTML = xs.length ? `<section class="panel flush"><div class="ph"><h2>☰ Bảng cơ hội <small class="faint">${xs.length}</small></h2><span class="meta">tiêu đề cột luôn hiện khi cuộn · giá & trạng thái trực tiếp</span></div><div class="tw otw"><table class="ot"><thead><tr><th class="l">Làn</th><th class="l">Coin</th><th class="l">Trạng thái</th><th class="l">Biểu đồ</th><th>Giá</th><th>Vào</th><th>MT1</th><th>Cắt lỗ</th><th>Xác suất MT1</th><th>Lãi TB</th><th>R:R</th><th>Tới MT1</th><th>Kỳ vọng $</th><th>${bi("Thao tác", "Actions")}</th></tr></thead><tbody>${xs.map((x, i) => oppRow(x, i)).join("")}</tbody></table></div></section>` : `<p class="muted lane-e">Không có cơ hội phù hợp bộ lọc.</p>`;
    } else {
      const cntL = (k) => xs.filter((x) => laneOf(x) === k).length, empty = lanes.filter((l) => !cntL(l.k)), full = lanes.length > 1 ? lanes.filter((l) => cntL(l.k)) : lanes;
      $("#lanes").className = "lanes" + (full.length === 1 ? " one" : "");
      $("#lanes").style.gridTemplateColumns = full.length > 1 ? `repeat(${full.length}, minmax(0,1fr))` : "";
      $("#lanes").innerHTML = (empty.length && full.length < lanes.length ? `<p class="lane-none">${empty.map((l) => `<b>${l.t}</b>`).join(" · ")}: không có cơ hội ${F.edge ? "có lợi thế " : ""}lúc này – không vào cũng là quyết định đúng.</p>` : "") + (full.length ? full : lanes).map((ln) => { const L = xs.map((x, i) => [x, i]).filter(([x]) => laneOf(x) === ln.k);
        return `<section class="lane lane-${ln.k}"><div class="lane-h"><h2>${ln.t} <small>${L.length}</small></h2><p title="${esc(ln.sub)}">${ln.sub}</p></div><div class="lane-b">${L.length ? L.map(([x, i]) => oppCard(x, i)).join("") : `<p class="muted lane-e">Không có cơ hội ${F.edge ? "có lợi thế " : ""}ở làn này lúc này – không vào cũng là quyết định đúng.</p>`}</div></section>`; }).join("");
    }
    // bản đồ + xếp hạng
    $("#oMap").innerHTML = oppMap(xs);
    const rank = xs.map((x, i) => [x, i]).sort((a, b) => (b[0].avgR || 0) * (b[0].win1 || 0) - (a[0].avgR || 0) * (a[0].win1 || 0)).slice(0, 8);
    const mxr = Math.max(0.01, ...rank.map(([x]) => x.avgR || 0));
    $("#oTop").innerHTML = `<h4>Xếp hạng (xác suất × lãi TB)</h4>${rank.map(([x, i], n) => `<a href="#" class="otr" data-oi="${i}" data-go="${i}" style="--lc:var(${LCOL[laneOf(x)]})"><span class="otn">${n + 1}</span><span class="otk"><b>${esc(x.k)}</b><small>${laneOf(x) === "spot" ? "Mua spot" : x.side === "long" ? "Long" : "Short"} · ${x.tf === "d" ? "ngày" : "4h"}</small></span><span class="pill" data-st>…</span><span class="otv"><b class="${cls(x.avgR)}">${nf(x.avgR, 2)}R</b><small>${nf(x.win1, 0)}%</small><i class="oc-bar"><i style="width:${Math.max(4, (x.avgR || 0) / mxr * 100).toFixed(0)}%;background:var(--lc)"></i></i></span></a>`).join("")}`;
    const goTo = (i) => { if (F.view !== "table" && F.lane && laneOf(xs[i]) !== F.lane) return; const el = $(`#lanes [data-oi="${i}"]`); if (!el) return; el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };
    $("#oMap").onclick = (e) => { const g = e.target.closest?.(".ob"); if (g) goTo(+g.dataset.oi); };
    $$("#oTop [data-go]").forEach((a) => a.onclick = (e) => { e.preventDefault(); goTo(+a.dataset.go); });
    // biểu đồ nhỏ: tải khi hiện ra
    viewIdeas.io?.disconnect();      // vẽ lại (đổi bộ lọc / tự làm mới) → tắt bộ theo dõi của lần vẽ trước (trước: mỗi lần vẽ thêm 1 bộ, giữ cả danh sách cũ)
    const io = viewIdeas.io = obsGC(new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return; io.unobserve(en.target);
      const host = en.target.closest("[data-oi]"), x = xs[+host.dataset.oi], r = BYK[x.k]; if (!r) return;
      oppKl(r, x.tf).then((o) => { if (!en.target.isConnected) return; const mini = host.tagName === "TR"; en.target.innerHTML = oppChart(o, x, r.p, mini ? 110 : 320, mini ? 34 : 104, mini) ; oppPm(host, BYK[x.k]?.p); });
    }), { rootMargin: "300px" }), document.getElementById("lanes"));
    $$("#lanes [data-ch]").forEach((e) => io.observe(e));
    $$("[data-pl]").forEach((a) => a.onclick = () => { const [tf, sd] = a.dataset.pl.split("|"); lsSet("pltf", tf); lsSet("plside", sd); });
    // giá trực tiếp
    const px0 = {};
    const sp = [...new Set(xs.map((x) => BYK[x.k]).filter((r) => r?.sp))], fu = [...new Set(xs.map((x) => BYK[x.k]).filter((r) => r && !r.sp && r.bf))];
    const chunk = (a, n) => a.reduce((o, x, i) => { (o[Math.floor(i / n)] = o[Math.floor(i / n)] || []).push(x); return o; }, []);
    chunk(sp, 60).forEach((g) => { try { const w = BWS(`wss://stream.binance.com:9443/stream?streams=${g.map((r) => r.sp.toLowerCase() + "@miniTicker").join("/")}`); w.onmessage = (ev) => { const d = JSON.parse(ev.data).data, r = g.find((y) => y.sp === d.s); if (r) { px0[r.k] = +d.c / (r.sm || 1); r.r1 = (+d.c / +d.o - 1) * 100; } }; OPP.ws.push(w); } catch (e) { /* bỏ qua */ } });
    chunk(fu, 60).forEach((g) => { try { const w = BWS(`wss://fstream.binance.com/stream?streams=${g.map((r) => r.bf.toLowerCase() + "@markPrice@1s").join("/")}`); w.onmessage = (ev) => { const d = JSON.parse(ev.data).data, r = g.find((y) => y.bf === d.s); if (r) px0[r.k] = +d.p / (r.bfm || 1); }; OPP.ws.push(w); } catch (e) { /* bỏ qua */ } });
    const tick = () => {
      if (!$("#lanes")) { oppClose(); return; }
      if (document.hidden) return;
      const cnt = { go: 0, wait: 0, chase: 0 }, top = [], held = new Set();
      try { if (LVS?.d) { const LI = lvwItems(LVS.d); [...LI.live, ...LI.paper].forEach((y) => held.add(y.sym)); } } catch (e) { /* bỏ qua */ }
      $$("#lanes [data-oi], #oTop [data-oi]").forEach((el) => {
        const x = xs[+el.dataset.oi], r = BYK[x.k] || {}, p = px0[x.k] ?? r.p; if (!x) return;
        const inList = !!el.closest("#lanes");
        const t = { side: x.side, e: x.e, s: x.s, t1: x.t1, t2: x.t2, r1: x.r1, order: "market" }, S = liveSt(t, p);
        const sEl = $("[data-st]", el); if (sEl && sEl._k !== S.k) { sEl.textContent = S.lbl; sEl.className = `pill ${S.c}`; sEl.title = S.txt; sEl._k = S.k; el.classList.toggle("dim", ["dead", "missed"].includes(S.k)); const b = $(`#oMap .ob[data-oi="${el.dataset.oi}"]`); if (b) b.classList.toggle("dim", ["dead", "missed"].includes(S.k)); }
        if (!inList) return;
        const pe = $("[data-p]", el), t2 = px(p); if (pe && pe.textContent !== t2) { pe.classList.toggle("up", p > (pe._v || p)); pe.classList.toggle("down", p < (pe._v || p)); pe.textContent = t2; pe._v = p; oppPm(el, p); }
        const re = $("[data-r]", el), t3 = pct(r.r1, 1); if (re && re.textContent !== t3) { re.textContent = t3; re.className = cls(r.r1); }
        if (S.k in cnt) cnt[S.k]++;
        if (S.k === "go" && x.edge && (x.side === "long") === BU && !held.has(x.k)) top.push([x, S]);      // "Nên làm ngay": có lợi thế + thuận BTC + không trùng mã bot đang giữ
      });
      const nL = xs.filter((x) => laneOf(x) === "spot").length, nF = xs.filter((x) => laneOf(x) === "flong").length, nS = xs.filter((x) => laneOf(x) === "fshort").length;
      top.sort((a, b) => (b[0].avgR || 0) - (a[0].avgR || 0));
      { const sk = new Set(); for (let j = top.length - 1; j >= 0; j--) { } top.splice(0, top.length, ...top.filter(([x]) => (sk.has(x.k) ? false : sk.add(x.k)))); }
      const sumH = `<div class="os-g"><div><i>Đèn thị trường</i><b>${LIGHT_VI[light.color] || "—"}</b><small>${esc(light.text || "")}</small></div><div><i>BTC</i><b>${I.btc_up ? "trên MA200" : "dưới MA200"}</b><small>${I.btc_up ? "ưu tiên Long" : "ưu tiên phòng thủ / Short"}</small></div>
        <div><i>Mua spot</i><b class="up">${nL}</b></div><div><i>Long futures</i><b class="brand">${nF}</b></div><div><i>Short futures</i><b class="down">${nS}</b></div><div><i>Vào được ngay</i><b class="up">${cnt.go}</b><small>${cnt.chase} đã chạy xa · đừng đuổi</small></div></div>
        ${top.length ? `<p class="os-top">👉 <b>Nên làm ngay:</b> ${top.slice(0, 3).map(([x]) => `<a href="#/plan/${enc(x.k)}" data-pl="${x.tf}|${x.side}"><b class="${x.side === "long" ? "up" : "down"}">${laneOf(x) === "spot" ? "Mua spot" : x.side === "long" ? "Long" : "Short"} ${esc(x.k)}</b></a> <small>(${ideaBasis(x, TK)})</small>`).join(" · ")}</p><p class="os-why faint">Chỉ lệnh <b>có lợi thế</b> · <b>thuận BTC</b> (${BU ? "trên" : "dưới"} MA200 → ${BU ? "Long" : "Short"}) · không trùng mã bot đang giữ · giá đang ở điểm vào. Số trong ngoặc: <b>thực tế</b> = kết quả thật các lần trang gợi ý cùng mẫu hình (sổ kiểm chứng, khi đủ ≥ 20 lệnh) · <b>lịch sử</b> = thống kê quá khứ.</p>` : `<p class="os-top">Chưa có lệnh nào đạt đủ: <b>vào được ngay</b> · <b>có lợi thế</b> · <b>thuận BTC</b> (${BU ? "Long" : "Short"}) · không trùng bot – đứng ngoài cũng là một quyết định.</p>`}`;
      const oS = $("#oSum"); if (oS && oS._h !== sumH) { oS._h = sumH; oS.innerHTML = sumH;
      $$("#oSum [data-pl]").forEach((a) => a.onclick = () => { const [tf, sd] = a.dataset.pl.split("|"); lsSet("pltf", tf); lsSet("plside", sd); }); }
    };
    tick(); OPP.timer = setInterval(tick, 1000);
  };
  $$(".oview button").forEach((b) => b.onclick = () => { F.view = b.dataset.v; lsSet("ifilter2", F); $$(".oview button").forEach((y) => y.classList.toggle("on", y === b)); draw(); });
  [["#iT", "tf"], ["#iG", "g"], ["#iO", "sort"], ["#iL", "lane"]].forEach(([id, k]) => $(id).onchange = (e) => { F[k] = e.target.value; lsSet("ifilter2", F); draw(); });
  $("#iE").onchange = (e) => { F.edge = e.target.checked; lsSet("ifilter2", F); draw(); };
  draw();
}

function secMore(s, mem) {
  const tbl = (head, rows) => `<div class="tw"><table><thead><tr>${head.map((h, i) => `<th class="${i ? "" : "l"}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("") || `<tr><td colspan="${head.length}" class="muted">—</td></tr>`}</tbody></table></div>`;
  const D = s.desc || {}, tops = s.top.slice(0, 9).map((k) => BYK[k]).filter(Boolean);
  const cards = `<div class="cdesc">${tops.map((r) => `<a class="cd" href="#/c/${enc(r.k)}"><div class="cd-h"><b>${esc(r.k)}</b><small>${esc(r.n || "")}</small><span class="${cls(r.r1)}">${pct(r.r1, 1)}</span></div>
    <p>${esc(D[r.k] || "Chưa có mô tả – bấm để xem phân tích coin.")}</p><div class="cd-k"><span>${usd(r.mc)}</span><span class="${cls(r.r30)}">30n ${pct(r.r30, 0)}</span>${tsPill(r.ts, r.td)}${vdPill(r.vd)}</div></a>`).join("")}</div>`;
  const vdT = Object.entries(s.vd || {}).sort((a, b) => b[1] - a[1]), vdN = vdT.reduce((x, [, n]) => x + n, 0) || 1;
  const vdBar = vdT.length ? `<div class="vdbar">${vdT.map(([k, n]) => `<i class="${VD_CLS[k] || ""}" style="flex:${n}" title="${esc(k)}: ${n} coin">${n / vdN > 0.12 ? esc(k) + " " + n : ""}</i>`).join("")}</div>` : "";
  const st = (s.setups || []).slice(0, 8).map((q) => `<tr><td class="l">${TFV[q.tf]} · ${esc(IDEA_NAMES[q.setup] || q.setup)}</td><td>${nf(q.n, 0)}</td><td>${nf(q.win1, 0)}%</td><td class="${cls(q.avgR)}"><b>${nf(q.avgR, 2)}R</b></td><td class="${cls(q.avgR_2y)}">${isNum(q.avgR_2y) ? nf(q.avgR_2y, 2) + "R" : "—"}</td><td>${isNum(q.d1) ? durTxt(q.d1, q.tf === "d" ? 1 : 1 / 6) : "—"}</td></tr>`);
  const lst = (arr, f) => `<div class="rows">${(arr || []).map((x) => coinMini(x[0], f(x))).join("") || `<p class="muted">—</p>`}</div>`;
  return `${panel(`Coin tiêu biểu trong nhóm – làm gì?`, cards)}
    <div class="g g2">${panel("🎮 Cách đánh nhóm này", `<p class="play">${esc(s.info?.play || "")}</p><h4 class="sub">Thiết lập kỹ thuật hiệu quả nhất với nhóm (kiểm chứng lịch sử)</h4>${tbl(["Thiết lập", "Số lần", "Chạm MT1", "Lãi TB", "2 năm gần", "Tới MT1"], st)}<p class="faint" style="font-size:.75rem">Gộp mọi coin trong nhóm, đã trừ phí. Chỉ tin thiết lập có lãi TB dương ở cả cột "2 năm gần".</p>`)}
      ${panel("💰 Định giá & dòng tiền thật", `${vdBar}<h4 class="sub">Rẻ nhất theo P/S (vốn hoá / doanh thu năm)</h4>${tbl(["Coin", "P/S", "Doanh thu 30 ngày"], (s.cheap || []).map(([k, ps, rv]) => `<tr><td class="l">${coinLink(k)}</td><td><b>${nf(ps, 1)}</b></td><td>${rv ? usd(rv) : "—"}</td></tr>`))}<h4 class="sub">Doanh thu lớn nhất 30 ngày</h4>${tbl(["Coin", "Doanh thu"], (s.revtop || []).map(([k, rv]) => `<tr><td class="l">${coinLink(k)}</td><td>${usd(rv)}</td></tr>`))}`)}</div>
    <div class="g g4">${panel("🚀 Mạnh nhất 7 ngày", lst(s.best7, ([, v]) => `<small class="${cls(v)}">${pct(v, 1)}</small>`))}${panel("🩸 Yếu nhất 7 ngày", lst(s.worst7, ([, v]) => `<small class="${cls(v)}">${pct(v, 1)}</small>`))}
      ${panel("📊 OI futures lớn nhất", lst(s.oi_top, ([, oi, o7]) => `<small>${usd(oi)} · 7n <b class="${cls(o7)}">${pct(o7, 0)}</b></small>`))}${panel("🔓 Mở khoá 90 ngày tới", lst(s.unl, ([, u]) => `<small class="${u >= 3 ? "down" : ""}">${nf(u, 1)}% lưu hành</small>`))}</div>
    ${(s.trend_up || []).length ? panel("✅ Coin trong nhóm đang xu hướng tăng (khung ngày)", `<div class="chips">${s.trend_up.map((k) => coinLink(k)).join("")}</div>`) : ""}`;
}

async function viewSector(g) {
  const [S, I] = await Promise.all([sectorsData(), tryLoad("data/ideas.json"), coins()]);
  const s = (S?.sectors || []).find((x) => x.g === g);
  if (!s) { app().innerHTML = `<div class="empty">Không có nhóm “${esc(g)}”. <a href="#/sectors">Về danh sách nhóm</a></div>`; return; }
  if (I?.names) IDEA_NAMES = { ...IDEA_NAMES, ...I.names };
  let rng = lsGet("secrng1", 365);
  const In = s.info || {}, A = s.action || {};
  const mem = s.members.map((k) => BYK[k]).filter(Boolean);
  const ideasHere = (I?.items || []).filter((x) => x.edge && BYK[x.k]?.g === g);
  app().innerHTML = `<div class="ph"><h1>${esc(g)} <small>${s.n} coin · ${s.n_liq} coin thanh khoản</small></h1><span class="meta">${pill(esc(A.q || "—"), QCOL[A.q] || "")} · <a href="#/sectors">tất cả nhóm</a></span></div>
    <section class="panel hero"><p class="sec-ah">${esc(A.head || "")}</p><ul class="why">${(A.lines || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
    ${PG("Tổng quan nhóm")}<div class="g g2w">
      ${panel("Chỉ số giá nhóm", `<span class="seg" id="srg1">${[30, 90, 365].map((d) => `<button data-d="${d}" class="${d === rng ? "on" : ""}">${d === 365 ? "1 năm" : d + " ngày"}</button>`).join("")}</span><div id="sch"></div><p class="faint" style="font-size:.75rem">Theo vốn hoá = coin lớn nặng ký hơn · Bình quân = mỗi coin như nhau (phản ánh coin nhỏ trong nhóm) · BTC để so sánh. Chỉ tính coin giao dịch được trên Binance / sàn futures.</p>`)}
      ${panel("Nhóm này là gì?", `<dl class="secinfo"><dt>Là gì</dt><dd>${esc(In.what)}</dd><dt>Sản phẩm / dịch vụ</dt><dd>${esc(In.product)}</dd><dt>Kiếm tiền từ đâu · token được gì</dt><dd>${esc(In.money)}</dd><dt>Điều làm giá chạy</dt><dd>${esc(In.drivers)}</dd><dt>Rủi ro chính</dt><dd>${esc(In.risks)}</dd></dl>`)}</div>
    ${panel("Số liệu nhóm", kpis([["Vốn hoá", usd(s.mc)], ["Tỷ trọng thị trường", isNum(s.share) ? nf(s.share, 2) + "%" : "—"], ["KL 24h", usd(s.vol)],
      ["Beta với BTC (trung vị)", nf(s.beta, 2), "", "BTC tăng/giảm 1% thì coin trong nhóm thường tăng/giảm bấy nhiêu %"], ["Biến động năm hoá", isNum(s.volat) ? nf(s.volat, 0) + "%" : "—"], ["Tương quan với BTC", nf(s.corr, 2)], ["Biến động ngày (ATR)", isNum(s.atr) ? nf(s.atr, 1) + "%" : "—"],
      ["Mở khoá 90 ngày tới", isNum(s.u90) ? nf(s.u90, 2) + "% vốn hoá" : "—", s.u90 >= 2 ? "down" : ""], ["7 ngày", pct(s.r7, 1), cls(s.r7)], ["30 ngày", pct(s.r30, 1), cls(s.r30)], ["90 ngày", pct(s.r90, 0), cls(s.r90)], ["1 năm", pct(s.r365, 0), cls(s.r365)],
      ["So BTC 30 ngày", pct(s.rs30, 1), cls(s.rs30)], ["So BTC 90 ngày", pct(s.rs90, 1), cls(s.rs90)], ["Cách đỉnh 1 năm", pct(s.dd, 0), "down"], ["Coin đang tăng", isNum(s.breadth) ? `${nf(s.breadth, 0)}%` : "—", "", `${s.up} tăng · ${s.dn} giảm`],
      ["Khối lượng 7n vs 30n", pct(s.vflow, 0), cls(s.vflow)], ["Thị phần khối lượng", isNum(s.vshare7) ? nf(s.vshare7, 1) + "%" : "—", "", `30 ngày trước: ${nf(s.vshare30, 1)}%`], ["OI futures", usd(s.oi)], ["OI 7 ngày", pct(s.oi7, 0), cls(s.oi7)], ["Funding TB", f8s(s.f8), f8c(s.f8)],
      ["P/S trung vị", isNum(s.ps_med) ? nf(s.ps_med, 1) : "—", "", "Vốn hoá / doanh thu năm hoá – chỉ coin có doanh thu đo được"], ["Doanh thu 30 ngày", s.rev30 ? usd(s.rev30) : "—", "", `Phí người dùng trả 30 ngày: ${usd(s.fees30)}`]]))}
    ${PG("Cách đánh & dòng tiền")}${secMore(s, mem)}
    ${PG("Coin & cơ hội trong nhóm")}${ideasHere.length ? panel(`🎯 Cơ hội có lợi thế trong nhóm ${esc(g)}`, `<div class="rows">${ideasHere.slice(0, 10).map((x) => coinMini(x.k, `<span class="pill ${x.side === "long" ? "buy" : "sell"}">${x.side === "long" ? (BYK[x.k]?.spot ? "Mua spot" : "Long") : "Short"}</span> <small>${x.tf === "d" ? "ngày" : "4h"} · MT1 ${pct(x.t1_pct, 1)} · ${nf(x.win1, 0)}% · ${nf(x.avgR, 2)}R</small>`)).join("")}</div>`, `<a href="#/ideas">tất cả cơ hội</a>`) : ""}
    ${panel(`Các coin trong nhóm (${mem.length})`, `<div class="tw"><table><thead><tr><th class="l">Coin</th><th>Giá</th><th>24h</th><th>7 ngày</th><th>30 ngày</th><th>90 ngày</th><th>Vốn hoá</th><th>Xu hướng</th><th class="l">Định giá</th><th>Funding</th><th class="l">Giao dịch</th></tr></thead><tbody>${mem.map((r) => `<tr><td class="l">${coinLink(r.k)}</td><td>${px(r.p)}</td><td class="${cls(r.r1)}">${pct(r.r1, 1)}</td><td class="${cls(r.r7)}">${pct(r.r7, 1)}</td><td class="${cls(r.r30)}">${pct(r.r30, 0)}</td><td class="${cls(r.r90)}">${pct(r.r90, 0)}</td><td>${usd(r.mc)}</td><td>${tsPill(r.ts, r.td)}</td><td class="l">${vdPill(r.vd)}</td><td class="${f8c(r.f8)}">${r.oi ? f8s(r.f8) : "—"}</td><td class="l"><small>${r.spot ? "Spot" : ""}${r.spot && r.fx ? " · " : ""}${r.fx ? "Perp" : ""}</small></td></tr>`).join("")}</tbody></table></div>`)}`;
  const drawC = () => { const z = s.series.slice(-rng - 1); if (!z.length) { $("#sch").innerHTML = `<p class="muted">Chưa đủ dữ liệu giá.</p>`; return; } const [a0, e0, c0] = [z[0][1], z[0][2], z[0][3]];
    $("#sch").innerHTML = lineSvg([{ name: `${g} (theo vốn hoá)`, color: css("--brand"), width: 2.2, pts: z.map(([d, a]) => ({ x: fmtD(d), y: (a / a0 - 1) * 100 })) }, { name: "Bình quân các coin", color: css("--floor"), pts: z.map(([d, , e]) => ({ x: fmtD(d), y: (e / e0 - 1) * 100 })) },
      { name: "BTC", color: css("--ink-3"), dash: "5 3", pts: z.map(([d, , , c]) => ({ x: fmtD(d), y: (c / c0 - 1) * 100 })) }], { h: 260, zero: true, fmt: (v) => nf(v, 0) + "%" }); };
  $$("#srg1 button").forEach((b) => b.onclick = () => { rng = +b.dataset.d; lsSet("secrng1", rng); $$("#srg1 button").forEach((x) => x.classList.toggle("on", x === b)); drawC(); });
  drawC();
}

function tabTech(D) {
  const T = D.tech || {};
  if (!T.ok) return `<div class="empty">Chưa đủ dữ liệu kỹ thuật.</div>`;
  const g = Object.entries(T.groups || {}).map(([k, v]) => `<div class="tg"><b>${esc(k)}</b> ${scoreCell(v.score)} <small>${v.buy} mua · ${v.neutral} trung tính · ${v.sell} bán</small></div>`).join("");
  const rows = (T.table || []).map((x) => `<tr><td class="l">${esc(x.group)}</td><td class="l">${esc(x.name)}</td><td>${esc(x.value ?? "")}</td><td><span class="pill ${x.signal === "Mua" ? "buy" : x.signal === "Bán" ? "sell" : ""}">${esc(x.signal)}</span></td><td class="l"><small>${esc(x.note || "")}</small></td></tr>`).join("");
  return `<div class="g g2w">${panel("Đồ thị", chartBox(D, 380))}
    ${panel(`Tổng hợp: ${esc(T.label)} ${scoreCell(T.score)}`, `${kpis([["Xu hướng", esc(T.trend_vi)], ["ATR", `${nf(T.atr_pct, 1)}%/ngày`], ["Đỉnh 1 năm", px(T.hi52)], ["Cách đỉnh 1 năm", pct(T.from_hi52_pct, 0), "down"], ["Phân kỳ RSI", T.divergence?.rsi === "bullish" ? '<b class="up">dương</b>' : T.divergence?.rsi === "bearish" ? '<b class="down">âm</b>' : "—"]])}<div class="tgs">${g}</div>`)}</div>
    ${panel("Chi tiết chỉ báo (khung ngày)", `<div class="tw"><table><thead><tr><th class="l">Nhóm</th><th class="l">Chỉ báo</th><th>Giá trị</th><th>Tín hiệu</th><th class="l">Ghi chú</th></tr></thead><tbody>${rows}</tbody></table></div>`)}`;
}

const rtBox = () => `<div id="rt"><div class="rt-body">${skLines(4)}${sk("100%", 64, "sk-gap")}</div>
  <div class="rt-act"><button class="btn primary" id="rtTk">Lên lệnh theo đánh giá này →</button><label class="chk"><input type="checkbox" id="rtN" ${lsGet("rtNtf", false) ? "checked" : ""}> Báo trên trình duyệt khi trạng thái đổi</label></div><div class="rt-tk"></div></div>`;

// ================================================================ TAB SMC & VÀO LỆNH
function smcSrv(s, nm) {
  if (!s || s.bias === undefined) return "";
  const pd = s.pd || {}, P = (a) => (a ? `${px(a[0])} – ${px(a[1])}` : "—");
  const obs = (s.obs || []).slice(-4).reverse().map((o) => `<li><span class="pill ${o.dir === 1 ? "buy" : "sell"}">OB ${o.dir === 1 ? "mua" : "bán"}</span> ${px(o.lo)} – ${px(o.hi)} ${o.mit ? '<small class="faint">đã chạm</small>' : '<small class="up">chưa chạm</small>'}</li>`).join("");
  const fv = (s.fvg || []).slice(-3).reverse().map((g) => `<li><span class="pill brand">FVG ${g.dir === 1 ? "↑" : "↓"}</span> ${px(g.lo)} – ${px(g.hi)}</li>`).join("");
  const lq = (s.liq || []).map((q) => `<li><span class="pill warn">${q.kind}</span> ${px(q.p)} <small class="faint">${q.n} đỉnh/đáy bằng nhau – thanh khoản chờ bị quét</small></li>`).join("");
  return `<div class="smcb"><h3>${nm} ${tsPill(s.bias)}</h3>
    ${kpis([["Vị trí trong biên", pd.zone ? `${esc(pd.zone.split(" (")[0])}` : "—", pd.pos < 45 ? "up" : pd.pos > 55 ? "down" : "", isNum(pd.pos) ? `${nf(pd.pos, 0)}% từ đáy swing ${px(pd.lo)} tới đỉnh ${px(pd.hi)}` : ""], ["Đỉnh swing", px(s.sh)], ["Đáy swing", px(s.sl)], ["OTE Long (62–79%)", P(pd.ote_long), "up"], ["OTE Short", P(pd.ote_short), "down"]])}
    ${(s.notes || []).length ? `<ul class="why">${s.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <ul class="smcl">${obs}${fv}${lq}</ul></div>`;
}

function tabSmc(D) {
  const X = D.smc || {}, IJ = D._ij || {}, up = COINS?.btc_up ?? IJ.btc_up;
  const st = ["d", "h4"].flatMap((tf) => SMC_SET.map((s) => { const x = IJ.stats?.[tf]?.[s]; const a = x && (x[up ? "up" : "down"] || x.all); if (!a) return ""; return `<tr><td class="l">${TFV[tf]}</td><td class="l">${esc(IDEA_NAMES[s] || s)}</td><td>${nf(a.n, 0)}</td><td>${nf(a.win1, 0)}%</td><td class="${cls(a.avgR)}">${nf(a.avgR, 2)}R</td><td class="${cls(a.avgR_2y)}">${isNum(a.avgR_2y) ? nf(a.avgR_2y, 2) + "R" : "—"}</td><td>${durTxt(a.d1, tf === "d" ? 1 : 1 / 6)}</td></tr>`; })).join("");
  return `${panel(`🧭 Đa khung thời gian – khung nhỏ có bị tuần / tháng / quý chặn không? ${mLink("mtf")}`, `<div id="mtf">${skRows(5)}<p class="muted" hidden>Đang tải 9 khung (1 phút → quý)…</p></div>`, "giây/phút/ngày so với tuần/tháng/quý")}
  <div class="g g2w">
    ${panel(`Biểu đồ Smart Money – vẽ lại theo từng nến ${mLink("bos", "BOS?")} ${mLink("choch", "CHoCH?")} ${mLink("ob", "OB?")} ${mLink("fvg", "FVG?")}`, `${chartBox(D, 520)}<p class="faint" style="font-size:.75rem">Hộp xanh/đỏ = Order Block (nến ngược chiều cuối cùng trước cú phá cấu trúc) · hộp tím = FVG (khoảng trống giá chưa lấp) · đường liền = BOS (phá cấu trúc cùng xu hướng), đứt = CHoCH (đổi tính chất – đảo chiều) · đường chấm vàng $$$ = đỉnh/đáy bằng nhau (thanh khoản chờ bị quét) · chấm vàng = vừa quét thanh khoản · nền đỏ nhạt trên EQ = Premium (đắt), xanh nhạt = Discount (rẻ).</p>`)}
    <div>${panel(`⚡ Vào lệnh lúc này? – đánh giá thời gian thực ${mLink("rt")}`, rtBox(), "theo khung đang xem · tính lại mỗi 1,5 giây")}
      ${panel("Cấu trúc SMC theo khung (máy chủ, cập nhật 15 phút – 4 giờ)", smcSrv(X.d, "Ngày") + smcSrv(X.h4, "4 giờ") + smcSrv(X.h1, "1 giờ") || `<p class="muted">Chưa có dữ liệu.</p>`)}</div></div>
    ${panel(`🧲 Vùng giá sẽ về – SMC + học máy ${mLink("magnet")}`, `<div id="mag">${skLines(3)}</div>`, "theo khung đang xem trên biểu đồ · xác suất chạm & chạm rồi thì sao")}
    ${st ? panel(`Thiết lập SMC có thật sự hiệu quả? (kiểm chứng trên toàn bộ coin, BTC ${up ? "trên" : "dưới"} MA200)`, `<div class="tw"><table><thead><tr><th class="l">Khung</th><th class="l">Thiết lập</th><th>Số lần</th><th>Chạm MT1</th><th>Lãi TB/lệnh</th><th>2 năm gần nhất</th><th>Tới MT1</th></tr></thead><tbody>${st}</tbody></table></div>
      <p class="faint" style="font-size:.75rem">Cách đo: vào ở giá đóng cửa nến xác nhận (hoặc khi chạm lại OB), cắt lỗ dưới râu quét/OB, MT1 = đỉnh/đáy swing đối diện, đã trừ phí; nến chạm cả điểm vào lẫn cắt lỗ tính là thua −1R. Quét thanh khoản + phá cấu trúc là thiết lập tốt nhất anh có trong hệ thống; hồi về OB có lợi thế nhỏ hơn. Khung dưới 4h chưa kiểm chứng – đánh nhỏ.</p>`) : ""}`;
}

async function viewRadar() {
  await coins(); if (!PF) await pfLoad().catch(() => null);
  const IJ = await tryLoad("data/ideas.json");
  const O = { tf: lsGet("rdtf", "15m"), n: lsGet("rdn", 30), side: lsGet("rdside", ""), st: lsGet("rdst", "") };
  const TFR = ["1m", "5m", "15m", "30m", "1h", "4h", "1d"];
  app().innerHTML = `<div class="ph"><h1>Radar tín hiệu</h1><span class="meta">Quét trực tiếp Binance · SMC + chỉ báo đa khung · <span id="rdS">…</span></span></div>
    <div class="note"><p>Mỗi coin được chấm điểm 0–100 cho cả Long và Short theo cùng bảng kiểm tra ở tab <b>SMC & vào lệnh</b>: cấu trúc khung lớn, BOS/CHoCH, quét thanh khoản, vị trí Premium/Discount, giá đang ở Order Block/FVG, RSI, MACD, dòng tiền chủ động (CVD), VWAP, khối lượng, đám đông futures. <b>VÀO ĐƯỢC</b> ≥ 75 điểm và đã phá cấu trúc · <b>CHUẨN BỊ</b> ≥ 58 (đặt cảnh báo/lệnh chờ) · còn lại <b>CHỜ</b>.</p></div>
    <div class="filters"><div class="field"><label>Khung vào lệnh</label><select id="rdT">${TFR.map((t) => `<option value="${t}" ${t === O.tf ? "selected" : ""}>${TFN[t]}</option>`).join("")}</select></div>
      <div class="field"><label>Số coin</label><select id="rdN">${[20, 30, 50, 80].map((n) => `<option ${n === O.n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="field"><label>Chiều</label><select id="rdD"><option value="">Cả hai</option><option value="long" ${O.side === "long" ? "selected" : ""}>Long</option><option value="short" ${O.side === "short" ? "selected" : ""}>Short</option></select></div>
      <div class="field"><label>Trạng thái</label><select id="rdF"><option value="">Tất cả</option><option value="ready" ${O.st === "ready" ? "selected" : ""}>Chuẩn bị trở lên</option><option value="go" ${O.st === "go" ? "selected" : ""}>Chỉ VÀO ĐƯỢC</option></select></div>
      <label class="chk"><input type="checkbox" id="rdNt" ${lsGet("rtNtf", false) ? "checked" : ""}> Báo trên trình duyệt khi có coin chuyển trạng thái</label>
      <button class="btn" id="rdGo">Quét lại ngay</button></div>
    <div class="tw"><table class="rdt rs"><thead><tr><th class="l">Coin</th><th>Giá</th><th>24h</th><th class="l">Trạng thái</th><th>Điểm</th><th>Vào</th><th>Cắt lỗ</th><th>MT1</th><th>R:R</th><th class="l">Lý do chính</th></tr></thead><tbody id="rdB"><tr><td colspan="10" class="muted">Đang quét…</td></tr></tbody></table></div>
    <p class="faint disclaimer">Radar chấm điểm theo quy tắc cố định, không phải lời khuyên đầu tư. Điểm cao = nhiều yếu tố kỹ thuật cùng chiều, không đảm bảo giá chạy. Bấm vào coin để xem biểu đồ SMC và tạo phiếu lệnh (đòn bẩy do hệ thống kiểm soát).</p>`;
  await WL.load().catch(() => {});
  const mine = new Set([...WL.set, ...(PF?.holdings || []).map((h) => h.symbol), ...(PF?.futures || []).map((f) => f.symbol)]);
  const pick = () => { const liq = COINS.rows.filter((r) => (r.sp || r.bf)).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, O.n); const ks = new Set(liq.map((r) => r.k)); mine.forEach((k) => { if (BYK[k] && (BYK[k].sp || BYK[k].bf)) ks.add(k); }); return [...ks]; };
  const draw = () => {
    let xs = [...RD.res.values()].filter((x) => x.tf === O.tf);
    xs = xs.map((x) => { const sd = O.side || x.E.best, B = x.E[sd]; return { ...x, sd, B, stt: sd === x.E.best ? B.status : (B.score >= 75 && !B.trig ? "go" : B.score >= 58 ? "ready" : "wait") }; })
      .filter((x) => !O.st || RANK[x.stt] >= RANK[O.st]).sort((a, b) => RANK[b.stt] - RANK[a.stt] || b.B.score - a.B.score);
    $("#rdB").innerHTML = xs.map((x) => { const B = x.B, [st, sc] = RTS[x.stt], R = BYK[x.k] || {};
      return `<tr class="${x.flip ? "flash" : ""}" data-k="${esc(x.k)}"><td class="l">${coinLink(x.k, "/smc")}${mine.has(x.k) ? ' <small class="faint">★</small>' : ""}</td><td>${px(x.E.p)}</td><td class="${cls(R.r1)}">${pct(R.r1, 1)}</td>
        <td class="l"><span class="pill ${sc}">${st}</span> <b class="${x.sd === "long" ? "up" : "down"}">${x.sd === "long" ? "LONG" : "SHORT"}</b></td><td><span class="rt-score sm"><i style="width:${B.score}%"></i></span> ${B.score}</td>
        <td>${px(B.e)}</td><td class="down">${px(B.s)} <small>${pct(-Math.abs(B.e - B.s) / B.e * 100, 1)}</small></td><td class="up">${px(B.t1)}</td><td>${nf(B.rr1, 1)}</td>
        <td class="l"><small>${esc(B.trig ? "⏳ " + B.trig : B.chk.filter((k) => k.ok === 1).sort((a, b) => b.w - a.w).slice(0, 3).map((k) => k.t).join(" · "))}</small></td></tr>`; }).join("") || `<tr><td colspan="10" class="muted">Không có coin nào khớp bộ lọc lúc này.</td></tr>`;
  };
  const scan = async () => {
    if (RD.busy) return; RD.busy = true; const g = RD.gen, tf = O.tf, [a1, a2] = HTF[tf], ks = pick(); let done = 0, fail = 0;
    const st = $("#rdS"); if (st) st.textContent = `đang quét ${ks.length} coin khung ${TFN[tf]}…`;
    const one = async (k) => {
      const r = BYK[k]; if (!r) return;
      try {
        const [L, h1, h2] = await Promise.all([liveKlines(r, TFB[tf][0], 1, 400), htfO(r, {}, a1, 300), a2 ? htfO(r, {}, a2, 200) : null]);
        if (g !== RD.gen) return;
        if (!L) { fail++; return; }
        const E = rtEval(L.o, h1, h2, { tf1: TFN[a1], tf2: TFN[a2], cr: r.cr || [] }); if (!E) return;
        const flip = rtFlip(k, tf, E);
        RD.res.set(k + tf, { k, tf, E, flip });
      } catch (e) { fail++; }
      done++; if (st && g === RD.gen) st.textContent = `quét ${done}/${ks.length} coin khung ${TFN[tf]}${fail ? ` · ${fail} lỗi` : ""}`;
    };
    for (let i = 0; i < ks.length; i += 6) { if (g !== RD.gen) break; await Promise.all(ks.slice(i, i + 6).map(one)); if ($("#rdB")) draw(); }
    if (g === RD.gen) RD.busy = false;
    if (st && g === RD.gen) st.textContent = `${done} coin · khung ${TFN[tf]} · quét lúc ${new Date().toLocaleTimeString(LOC)} · tự quét lại mỗi ${TF_SEC[tf] >= 3600 ? 3 : 1} phút`;
  };
  const restart = () => { rdClose(); RD.busy = false; const g = RD.gen; scan(); RD.timer = setInterval(() => { if (g === RD.gen && $("#rdB")) scan(); }, (TF_SEC[O.tf] >= 3600 ? 180 : 60) * 1000); };
  $("#rdT").onchange = (e) => { O.tf = e.target.value; lsSet("rdtf", O.tf); draw(); restart(); };
  $("#rdN").onchange = (e) => { O.n = +e.target.value; lsSet("rdn", O.n); restart(); };
  $("#rdD").onchange = (e) => { O.side = e.target.value; lsSet("rdside", O.side); draw(); };
  $("#rdF").onchange = (e) => { O.st = e.target.value; lsSet("rdst", O.st); draw(); };
  $("#rdGo").onclick = restart;
  $("#rdNt").onchange = async (ev) => { lsSet("rtNtf", ev.target.checked); if (ev.target.checked && "Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) { /* bỏ qua */ } } };
  if (RD.res.size) draw();
  restart();
}

// ================================================================ CẶP COIN – chạy cùng nhau, chạy trễ, giao dịch cặp, sức mạnh so với BTC
const corrCol = (v) => (!isNum(v) ? "transparent" : v >= 0 ? `color-mix(in srgb, var(--up) ${Math.round(Math.max(0, (v - 0.2) / 0.8) * 90)}%, var(--surface))` : `color-mix(in srgb, var(--down) ${Math.round(Math.min(1, -v) * 85)}%, var(--surface))`);

async function viewPairs() {
  const [P] = await Promise.all([load("data/pairs.json"), coins()]);
  const C = P.corr || {}, ks = C.keys || [];
  const heat = ks.length ? `<div class="hmx"><table class="corr"><thead><tr><th></th>${ks.map((k) => `<th><span>${esc(k)}</span></th>`).join("")}</tr></thead><tbody>${ks.map((a, i) => `<tr><th>${esc(a)}</th>${C.m[i].map((v, j) => `<td style="background:${corrCol(v)}" title="${esc(a)} – ${esc(ks[j])}: ${nf(v, 2)}">${i === j ? "" : Math.round((v ?? 0) * 100)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="muted">Chưa có dữ liệu.</p>`;
  const sl = (k) => `<a href="#/c/${enc(k)}"><b>${esc(k)}</b></a>`;
  const pl = (arr) => `<div class="tw"><table><tbody>${(arr || []).map(([a, b, v]) => `<tr><td class="l">${sl(a)} ↔ ${sl(b)}</td><td><span class="rt-score sm"><i style="width:${Math.max(0, v) * 100}%"></i></span></td><td><b class="${v >= 0.8 ? "up" : v < 0.3 ? "down" : ""}">${nf(v, 2)}</b></td></tr>`).join("")}</tbody></table></div>`;
  const lb = {}; (P.lead || []).filter((x) => x.c0 >= 0.5 && BYK[x.k]).forEach((x) => { if (!lb[x.k] || x.c0 > lb[x.k].c0) lb[x.k] = x; });
  const lead = Object.values(lb).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 30);
  const llTxt = (x) => { const big = Math.abs(x.mv_lead3h) >= 0.5, L = x.lead;
    if (x.gap > 1) return `<b class="down">yếu hơn dự kiến ${pct(x.gap, 1)}</b> – ${big && x.mv_lead3h > 0 ? `chưa bắt kịp đà tăng của ${L}` : `giảm mạnh/riêng so với ${L} (tin hoặc dòng tiền riêng)`}`;
    if (x.gap < -1) return `<b class="up">mạnh hơn dự kiến ${pct(-x.gap, 1)}</b> – ${big && x.mv_lead3h < 0 ? `chưa giảm theo ${L} (giữ giá tốt)` : `chạy riêng so với ${L} (tin hoặc dòng tiền riêng)`}`;
    return "đi đúng nhịp"; };
  const maxLag = Math.max(0, ...(P.lead || []).map((x) => x.clag || 0));
  const pairs = P.pairs || [];
  const rs = (P.rs || []).filter((x) => BYK[x.k]);
  const rsT = (arr) => `<div class="tw"><table><thead><tr><th class="l">Coin</th><th>7 ngày</th><th>30 ngày</th><th>90 ngày</th><th>Giá / BTC 90 ngày</th></tr></thead><tbody>${arr.map((x) => `<tr><td class="l">${coinLink(x.k)}</td><td class="${cls(x.rs7)}">${pct(x.rs7, 1)}</td><td class="${cls(x.rs30)}"><b>${pct(x.rs30, 1)}</b></td><td class="${cls(x.rs90)}">${pct(x.rs90, 0)}</td><td>${spark(x.sp, { w: 110, h: 22 })}</td></tr>`).join("")}</tbody></table></div>`;
  const rsS = rs.slice().sort((a, b) => (b.rs30 ?? -999) - (a.rs30 ?? -999));
  app().innerHTML = `<div class="ph"><h1>Coin cùng nhịp</h1><span class="meta">${ks.length} coin thanh khoản lớn · tương quan lợi suất ngày, ${C.days || 90} ngày · cập nhật ${esc(new Date(P.at).toLocaleString(LOC))}</span></div>
    ${PG("Tương quan")}<div class="g g2w">
      ${panel("🧩 Bản đồ tương quan (số = tương quan × 100)", heat + `<p class="faint" style="font-size:.75rem">Xếp theo mức tương quan với BTC. Xanh đậm = chạy gần như cùng nhau (đa dạng hoá kém, hedge tốt); đỏ = ngược chiều; nhạt = ít liên quan. Altcoin lớn thường tương quan 0,7–0,9 với BTC – khi thị trường sập, gần như mọi thứ giảm cùng lúc.</p>`)}
      <div>${panel("Chạy cùng nhau nhiều nhất", pl(C.top))}${panel("Ít liên quan nhất (đa dạng hoá)", pl(C.low))}</div></div>
    ${PG("Giao dịch theo cặp")}${panel("⏱️ Coin chạy theo BTC/ETH – đã bắt kịp chưa? (nến 1 giờ, 20 ngày)", `<div class="tw"><table><thead><tr><th class="l">Coin</th><th>Theo</th><th>Tương quan cùng giờ</th><th>Beta</th><th>Trễ tốt nhất</th><th>BTC/ETH 3 giờ qua</th><th>Coin 3 giờ qua</th><th>Lẽ ra (theo beta)</th><th class="l">Nhận xét</th></tr></thead><tbody>${lead.map((x) => `<tr><td class="l">${sl(x.k)}</td><td>${esc(x.lead)}</td><td>${nf(x.c0, 2)}</td><td>${nf(x.beta, 2)}</td><td>${x.lag}h <small class="faint">(${nf(x.clag, 2)})</small></td><td class="${cls(x.mv_lead3h)}">${pct(x.mv_lead3h, 2)}</td><td class="${cls(x.mv3h)}">${pct(x.mv3h, 2)}</td><td class="${cls(x.beta * x.mv_lead3h)}">${pct(x.beta * x.mv_lead3h, 2)}</td><td class="l"><small>${llTxt(x)}</small></td></tr>`).join("")}</tbody></table></div>
      <p class="faint" style="font-size:.75rem">Kết quả nghiên cứu thật: tương quan trễ 1–6 giờ cao nhất chỉ ${nf(maxLag, 2)} (gần 0) – altcoin phản ứng với BTC <b>trong cùng giờ</b>, gần như không có độ trễ khai thác được ở khung 1h. Cột nhận xét so sánh biến động 3 giờ của coin với mức "lẽ ra" theo beta – chỉ cho thấy coin đang lệch nhịp (thường do tin riêng hoặc dòng tiền riêng) – không phải tín hiệu đã kiểm chứng.</p>`)}
    ${panel(`⚖️ Giao dịch cặp – chênh lệch giá quay về trung bình ${mLink("pairs")}`, `<div class="tw"><table class="prt"><thead><tr><th class="l">Cặp</th><th>Tương quan</th><th>Beta</th><th>Z-score hiện tại</th><th class="l">Nếu vào</th><th>Số lần (2 năm)</th><th>Quay về</th><th>Lãi TB/lần</th><th>Giữ</th><th>Bán rã</th><th>${bi("Thao tác", "Actions")}</th></tr></thead><tbody>${pairs.map((x, i) => `<tr data-i="${i}" class="${i === 0 ? "on" : ""}"><td class="l">${sl(x.a)} / ${sl(x.b)}</td><td>${nf(x.corr, 2)}</td><td>${nf(x.beta, 2)}</td><td class="${Math.abs(x.z) >= 2 ? "ref" : ""}"><b>${nf(x.z, 2)}</b></td><td class="l"><small>${Math.abs(x.z) >= 2 ? esc(x.side) : "chưa lệch đủ (|z| < 2)"}</small></td><td>${x.n}</td><td>${nf(x.win, 0)}%</td><td class="${cls(x.avg)}">${pct(x.avg, 2)}</td><td>${nf(x.days, 0)} ngày</td><td>${isNum(x.hl) ? nf(x.hl, 0) + " ngày" : "—"}</td><td>${x.ok ? '<span class="pill brand">đạt</span>' : ""}</td></tr>`).join("")}</tbody></table></div><div id="pz"></div>
      <p class="faint" style="font-size:.75rem">Chênh lệch = log(giá A) − beta × log(giá B). Z-score = chênh lệch hiện tại so với trung bình 60 ngày, đo bằng độ lệch chuẩn. |z| ≥ 2 → Short coin đắt / Long coin rẻ cùng giá trị × beta, thoát khi |z| ≤ 0,5, cắt khi |z| ≥ 3,5 hoặc sau 30 ngày; đã trừ phí 4 chân. "Đạt" = đang lệch ≥ 2, quay về ≥ 60% số lần, lãi TB dương, bán rã ≤ 30 ngày. <b>Kết quả nghiên cứu: phần lớn cặp crypto có lãi trung bình gần 0 hoặc âm</b> – các cặp tương quan cao vẫn có thể "lệch luôn" khi một coin có câu chuyện riêng. Số lần ít (thường < 20) nên chỉ dùng tham khảo, khối lượng nhỏ.</p>`)}
    ${PG("Mạnh / yếu so BTC")}<div class="g g2">${panel("💪 Mạnh hơn BTC (30 ngày)", rsT(rsS.slice(0, 20)))}${panel("🐢 Yếu hơn BTC (30 ngày)", rsT(rsS.slice(-20).reverse()))}</div>
    <p class="faint disclaimer">Tương quan và quan hệ dẫn – theo thay đổi theo thời gian; không phải lời khuyên đầu tư.</p>`;
  const zc = (i) => { const x = pairs[i]; if (!x) { $("#pz").innerHTML = ""; return; }
    $("#pz").innerHTML = `<h3 style="margin:10px 0 4px">${esc(x.a)} / ${esc(x.b)} – z-score 180 ngày</h3>` + lineSvg([{ color: css("--brand"), pts: (x.series || []).map(([d, v]) => ({ x: fmtD(d), y: v })) }], { h: 170, dec: 1, hlines: [{ y: 2, color: css("--down"), label: "+2: Short " + x.a }, { y: -2, color: css("--up"), label: "−2: Long " + x.a }, { y: 0, color: css("--ink-3") }], bands: [{ lo: 2, hi: 9, color: css("--down") }, { lo: -9, hi: -2, color: css("--up") }] });
    $$(".prt tbody tr").forEach((tr) => tr.classList.toggle("on", +tr.dataset.i === i)); };
  $$(".prt tbody tr").forEach((tr) => tr.onclick = (ev) => { if (ev.target.closest("a")) return; zc(+tr.dataset.i); });
  zc(0);
}

async function viewMethods(id) {
  const en = I18N.lang === "en", L = (v) => (en ? v[1] : v[0]);
  const H = { what: en ? "What it is" : "Là gì", how: en ? "How to use it" : "Cách vận dụng", web: en ? "Where & how on MyBit" : "Trên MyBit dùng ở đâu, thế nào" };
  const ICO = { smc: "🧱", ta: "📐", flow: "💧", val: "⚖️", risk: "🛡️", rel: "🔗" };
  const SH = { smc: ["SMC", "SMC"], ta: ["Chỉ báo", "Indicators"], flow: ["Dòng tiền", "Flows"], val: ["Định giá", "Valuation"], risk: ["Rủi ro", "Risk"], rel: ["Liên quan", "Relations"] };
  const groups = Object.keys(MG);
  const nm = (m) => (en ? m[3] : m[2]), tx = (m) => (en ? m[5] : m[4]);
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const IDX = METHODS.map((m) => ({ m, n: fold(m[2] + " " + m[3] + " " + m[0]), b: fold(Object.values(m[4]).join(" ") + " " + Object.values(m[5]).join(" ")) }));
  let cur = METHODS.find((m) => m[0] === id) || METHODS[0], q = "", grp = "", PH = [];
  app().innerHTML = `<div data-noi18n><div class="ph"><h1>${en ? "Indicator guide" : "Cẩm nang chỉ báo"}</h1><span class="meta">${METHODS.length} ${en ? "concepts" : "khái niệm"}</span></div>
    ${en ? `<section class="panel mguide"><details id="mHelp"><summary>🧭 What MyBit does – overview & how to use it</summary><ul class="why">
      <li><b>Market</b>: market light, sentiment, on-chain, derivatives, sectors – data every 4 hours, live prices every second from Binance.</li>
      <li><b>Find opportunities</b>: <a href="#/ideas">Today's opportunities</a> – historically tested SMC/trend setups on 4h & daily, plus 🪝 wick catcher (1-minute shocks found by Reflex Bot); live <a href="#/radar">Radar</a>; <a href="#/pairs">Coins moving together</a>.</li>
      <li><b>Place trades</b>: <a href="#/plan">Trade plan</a> computes entry, stop and size; <b>leverage is capped by the system</b> from the market light & volatility. <a href="#/paper">Paper trading</a> works like a real exchange with virtual money; <a href="#/portfolio">Portfolio</a> tracks real holdings.</li>
      <li><b>Bots</b>: minute bots on paper; <a href="#/bot/scalp">Reflex Bot</a> on your own server (scalping + wick catcher) – only the wick catcher connects to Binance Demo/live, API keys stay on the server with no withdrawal rights; <a href="#/bot/sup">Supervisor</a> manages overall risk.</li>
      <li><b>Learn & test</b>: this page explains each concept; <a href="#/backtest">Backtests</a> replay rules on history (fees, slippage, funding included).</li>
      <li><b>Side panel</b> (right column / ☰ on phones): Summary · Jump to (key <kbd>/</kbd>) · Mine (watchlist, positions, bots) · Size calc. Set capital & risk in <a href="#/settings">Settings</a>.</li>
      <li>All signals come from fixed rules & past statistics – not investment advice, no guaranteed results. Always place a stop on the exchange.</li></ul></details></section>` : `<section class="panel mguide"><details id="mHelp"><summary>🧭 MyBit làm gì – tổng quan & cách dùng</summary><ul class="why">
      <li><b>Thị trường</b> (đang ra sao?): đèn thị trường, tâm lý, on-chain, phái sinh, nhóm ngành – số liệu cập nhật mỗi 4 giờ, giá trực tiếp từng giây từ Binance.</li>
      <li><b>Tìm cơ hội</b> (lệnh nào?): <a href="#/ideas">Cơ hội hôm nay</a> – thiết lập SMC/xu hướng khung 4 giờ & ngày đã kiểm chứng lịch sử, kèm 🪝 Bắt râu sập (cú sốc 1 phút do Bot Phản Xạ phát hiện); <a href="#/radar">Radar</a> quét trực tiếp; <a href="#/pairs">Coin cùng nhịp</a>.</li>
      <li><b>Vào lệnh</b> (vào thế nào?): <a href="#/plan">Lên kế hoạch lệnh</a> tính giá vào, cắt lỗ, khối lượng; <b>đòn bẩy do hệ thống kiểm soát</b> theo đèn thị trường & biến động. <a href="#/paper">Sàn thử</a> đặt lệnh y như sàn thật bằng tiền ảo; <a href="#/portfolio">Danh mục</a> theo dõi tài sản thật.</li>
      <li><b>Bot tự động</b>: bot phút chạy trên sàn thử; <a href="#/bot/scalp">Bot Phản Xạ</a> chạy trên máy chủ riêng (lướt giây + Bắt râu sập) – chỉ Bắt râu sập được nối Binance Demo/thật, khoá API chỉ nằm trên máy chủ và không có quyền rút tiền; <a href="#/bot/sup">Bot giám sát</a> quản rủi ro chung.</li>
      <li><b>Học & kiểm chứng</b>: trang này giải thích từng khái niệm; <a href="#/backtest">Kiểm chứng</a> chạy lại quy tắc trên dữ liệu lịch sử (đã trừ phí, trượt giá, funding).</li>
      <li><b>Bảng phụ</b> (cột phải / nút ☰ trên điện thoại): Tóm tắt trang · Đi tới mục (phím <kbd>/</kbd>) · Của tôi (theo dõi, vị thế, bot) · Tính lệnh. Cài vốn & rủi ro ở <a href="#/settings">Cài đặt</a>.</li>
      <li>Mọi tín hiệu đến từ quy tắc cố định & thống kê quá khứ – không phải lời khuyên đầu tư, không đảm bảo kết quả. Luôn đặt cắt lỗ trên sàn.</li></ul></details></section>`}
    <div class="mlay">
      <aside class="mside panel">
        <label class="msearch sbx-s"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="mq" type="search" autocomplete="off" placeholder="${en ? "Search: BOS, funding, MVRV…" : "Tìm: BOS, funding, định giá…"}"><kbd>/</kbd></label><small id="mcnt" class="mcnt"></small>
        <div class="mchips"><button type="button" class="mchip on" data-mg="">${en ? "All" : "Tất cả"}</button>${groups.map((g) => `<button type="button" class="mchip" data-mg="${g}" title="${esc(L(MG[g]))}">${ICO[g]} ${L(SH[g])}</button>`).join("")}</div>
        <nav id="mlist" class="mlist"></nav>
      </aside>
      <article id="mdet" class="mdet"></article>
    </div></div>`;
  if (window.__openHelp) { window.__openHelp = false; const d = $("#mHelp"); if (d) d.open = true; }
  const list = () => {
    const f = fold(q).trim().replace(/\s+/g, " "), words = f.split(" ").filter(Boolean);
    const wb = (t, w) => new RegExp("(^|[^a-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(t);
    const sc = (x) => !f ? 1 : x.n.includes(f) ? 4 : wb(x.b, f) ? 3 : words.every((w) => wb(x.n, w)) ? 2 : words.every((w) => wb(x.n, w) || wb(x.b, w)) ? 1 : 0;
    let hit = IDX.filter((x) => !grp || x.m[1] === grp).map((x) => ((x.s = sc(x)), x)).filter((x) => x.s > 0);
    const top = Math.max(0, ...hit.map((x) => x.s)); if (top >= 3) hit = hit.filter((x) => x.s >= 2);
    hit.sort((x, y) => y.s - x.s); PH = top >= 3 ? [f] : words;
    $("#mcnt").textContent = f ? `${hit.length} ${en ? "results" : "kết quả"}` : "";
    const by = groups.map((g) => [g, hit.filter((x) => x.m[1] === g)]).filter(([, a]) => a.length);
    $("#mlist").innerHTML = by.length ? by.map(([g, a]) => `<div class="mlg"><h4>${ICO[g]} ${esc(L(MG[g]))} <i>${a.length}</i></h4>${a.map((x) => {
      let sn = "";
      if (PH.length && x.s !== 4 && x.s !== 2) { const raw = Object.values(tx(x.m)).join(" "), p = fold(raw).indexOf(PH[0]); if (p >= 0) sn = `<small>…${esc(raw.slice(Math.max(0, p - 30), p + 60))}…</small>`; }
      return `<a href="#/methods/${x.m[0]}" data-m="${x.m[0]}" class="${x.m === cur ? "on" : ""}">${esc(nm(x.m))}${sn}</a>`; }).join("")}</div>`).join("") : `<p class="muted" style="padding:8px">${en ? "No match." : "Không tìm thấy."}</p>`;
    $$("#mlist a").forEach((a) => a.onclick = (ev) => { ev.preventDefault(); show(METHODS.find((m) => m[0] === a.dataset.m)); });
    return hit;
  };
  const mark = (t) => { const h = esc(t), ws = PH.filter((w) => w.length > 1); if (!ws.length) return h;
    const ch = Array.from(h), f = ch.map((x) => fold(x)[0] || x).join(""), re = new RegExp("(?<![a-z0-9])(" + ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "g");
    let out = "", i = 0, m; while ((m = re.exec(f))) { out += ch.slice(i, m.index).join("") + "<mark>" + ch.slice(m.index, m.index + m[0].length).join("") + "</mark>"; i = m.index + m[0].length; }
    return out + ch.slice(i).join(""); };
  const show = (m, keep) => {
    cur = m; const c = tx(m), sib = METHODS.filter((x) => x[1] === m[1]), k = METHODS.indexOf(m), pv = METHODS[k - 1], nx = METHODS[k + 1];
    $("#mdet").innerHTML = `<div class="panel mmain">
      <div class="mcrumb"><span class="pill">${ICO[m[1]]} ${esc(L(MG[m[1]]))}</span><span class="faint">${sib.indexOf(m) + 1}/${sib.length}</span></div>
      <h2>${esc(nm(m))}</h2>${en ? "" : `<p class="faint msub">${esc(m[3])}</p>`}
      ${["what", "how", "web"].map((key, i) => `<section class="mk mk-${key}"><b><span class="mnum">${i + 1}</span>${H[key]}</b><p>${mark(c[key])}</p></section>`).join("")}
      <div class="mnav">${pv ? `<a href="#/methods/${pv[0]}" data-m="${pv[0]}">← ${esc(nm(pv))}</a>` : "<span></span>"}${nx ? `<a href="#/methods/${nx[0]}" data-m="${nx[0]}">${esc(nm(nx))} →</a>` : ""}</div></div>
      <div class="panel msib"><h4>${en ? "Same group" : "Cùng nhóm"}</h4>${sib.map((x) => `<a href="#/methods/${x[0]}" data-m="${x[0]}" class="${x === m ? "on" : ""}">${esc(nm(x))}</a>`).join("")}</div>
      <p class="faint disclaimer">${en ? "All methods are tools for structuring decisions with real numbers, not guarantees. Always place a stop on the exchange." : "Mọi phương pháp chỉ là công cụ để ra quyết định có số liệu, không đảm bảo kết quả. Luôn đặt cắt lỗ trên sàn."}</p>`;
    $$("#mdet a[data-m]").forEach((a) => a.onclick = (ev) => { ev.preventDefault(); show(METHODS.find((x) => x[0] === a.dataset.m)); });
    $$("#mlist a").forEach((a) => a.classList.toggle("on", a.dataset.m === m[0]));
    history.replaceState(history.state, "", "#/methods/" + m[0]);
    if (!keep && innerWidth < 900) $("#mdet").scrollIntoView({ block: "start" });
  };
  $("#mq").oninput = (e) => { q = e.target.value; const h = list(); if (h.length && q.trim()) show(h[0].m, true); };
  $("#mq").onkeydown = (e) => { if (e.key === "Enter") { const h = list(); if (h.length) show(h[0].m); } };
  $$(".mchip").forEach((b) => b.onclick = () => { grp = b.dataset.mg; $$(".mchip").forEach((x) => x.classList.toggle("on", x === b)); const h = list(); if (h.length && grp && cur[1] !== grp) show(h[0].m, true); });
  list(); show(cur, true);
}
