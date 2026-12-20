// Danh mục (spot + futures, đồng bộ Binance) & Sàn thử – tách khỏi app.js (12/2026), chỉ tải khi mở các trang này (lazyJs).
// Dùng chung mọi hàm / biến của app.js; app.js giữ hàm tạm view* cùng tên → tải tệp này rồi gọi lại bản thật khai báo ở đây.
// Quy tắc: mọi tên khai báo ở đây KHÔNG được dùng từ app.js / tệp khác (tests/split.test.mjs kiểm tra) – cần dùng chung thì để ở app.js.

// lệnh thủ công từ khung đặt lệnh
async function bxManual(f) {
  const r = BYK[f.k], fut = f.mkt === "fut", sym = fut ? r.bf : r.sp, m = fut ? r.bfm || 1 : r.sm || 1, mk = f.mkt;
  const F = await bxFilters(mk, sym), P = (v) => rnd(v * m, F.tick), Q = rnd(f.q / m, F.step);
  const base = { symbol: sym, side: f.side.toUpperCase(), quantity: Q };
  if (fut) { if (!f.reduce) { await bx(mk, "POST", "/fapi/v1/marginType", { symbol: sym, marginType: "ISOLATED" }).catch(() => {}); await bx(mk, "POST", "/fapi/v1/leverage", { symbol: sym, leverage: f.lev }); } if (f.reduce) base.reduceOnly = "true"; }
  const p = f.type === "market" ? { ...base, type: "MARKET" } : f.type === "limit" ? { ...base, type: "LIMIT", timeInForce: "GTC", price: P(f.px) }
    : fut ? { ...base, type: f.type === "stop" ? "STOP_MARKET" : "TAKE_PROFIT_MARKET", stopPrice: P(f.type === "stop" ? f.stop : f.px), workingType: "MARK_PRICE" }
      : { ...base, type: f.type === "stop" ? "STOP_LOSS_LIMIT" : "TAKE_PROFIT_LIMIT", timeInForce: "GTC", stopPrice: P(f.type === "stop" ? f.stop : f.px), price: P((f.type === "stop" ? f.stop : f.px) * (f.side === "sell" ? 0.995 : 1.005)) };
  return bx(mk, "POST", fut ? "/fapi/v1/order" : "/api/v3/order", p);
}

async function viewPaper(k0) {
  await Promise.all([coins(), loadSettings(), pfLoad().catch(() => null)]);
  await papLoad();
  if (k0 && BYK[k0]) PV.k = k0;
  if (!BYK[PV.k]) PV.k = "BTC";
  const envOn = lsGet("pvenv", "paper");
  app().innerHTML = `<div class="ph"><h1>Sàn thử lệnh tay</h1><span class="meta">Giá thật Binance · phí, funding, thanh lý như sàn thật</span></div>
    <div class="envbar"><span class="seg" id="pvEnv"><button type="button" data-e="bx" class="${envOn === "bx" ? "on" : ""}">🔗 ${BX?.env === "demo" ? "Binance Demo" : bi("Binance thật", "Binance live")}</button><button type="button" data-e="paper" class="${envOn === "paper" ? "on" : ""}">🧪 ${bi("Sàn thử", "Paper")}</button></span>
      <span id="pvEnvInfo" class="faint"></span></div>
    <div id="pvSum"></div>
    <div class="trade">
      <section class="panel tr-ch"><div class="tr-h"><input id="pvK" list="pvList" value="${esc(PV.k)}" class="tr-k"><datalist id="pvList">${COINS.rows.filter((r) => r.sp || r.bf).map((r) => `<option value="${esc(r.k)}">${esc(r.n)}</option>`).join("")}</datalist>
        <b id="pvP" class="tr-p">—</b><small id="pvR"></small><span class="faint" id="pvInfo"></span></div><div id="pvChart"></div></section>
      <section class="panel tr-ob"><div class="ph"><h2>Sổ lệnh</h2><span class="meta" id="pvObS">Binance</span></div><div id="pvBook" class="book">${skRows(6)}</div></section>
      <section class="panel tr-form" id="pvForm"></section>
    </div>
    <section class="panel"><div class="bseg subtabs" id="pvTabs">${[["pos", "Vị thế futures"], ["spot", "Tài sản spot"], ["ord", "Lệnh đang chờ"], ["hist", "Lịch sử lệnh"], ["tr", "Nhật ký lời/lỗ"], ["eq", "Đường tài sản"]].map(([k, n]) => `<button data-t="${k}" class="${PV.tab === k ? "on" : ""}">${n}</button>`).join("")}</div><div id="pvTab"></div></section>
    <section class="panel" id="pvBx"></section>
    <p class="faint disclaimer">Giả lập dùng giá thật nhưng khớp lệnh theo quy tắc đơn giản (lệnh giới hạn khớp khi giá chạm, lệnh dừng khớp giá thị trường + trượt giá 0,03%), không có độ sâu sổ lệnh – kết quả thật có thể kém hơn. Lệnh khi trình duyệt tắt được tính lại theo nến 1 phút lúc anh mở lại.</p>`;
  await papReplay();
  PE.extra.add(PV.k); papEngine();
  const env = () => lsGet("pvenv", "paper");
  const loadCoin = async () => {
    const r = BYK[PV.k]; PE.extra.add(PV.k); papEngine();
    if (PV.mkt === "fut" && !r.bf) PV.mkt = "spot"; if (PV.mkt === "spot" && !r.sp) PV.mkt = "fut";
    $("#pvInfo").textContent = `${r.n || ""} · ${r.sp ? "spot " + r.sp : "không có spot"} · ${r.bf ? "perp " + r.bf : "không có perp"}${r.g ? " · " + r.g : ""}`;
    try { const D = await load(`data/c/${enc(PV.k)}.json`); D._ij = null; $("#pvChart").innerHTML = chartBox(D, 430); bindChart(D); } catch (e) { $("#pvChart").innerHTML = `<p class="muted">Không có dữ liệu biểu đồ.</p>`; }
    book(); form();
  };
  const book = () => {
    if (PV.book) { try { PV.book.onclose = null; PV.book.close(); } catch (e) { /* bỏ qua */ } }
    const r = BYK[PV.k], fut = PV.mkt === "fut", sym = (fut ? r.bf : r.sp || r.bf); if (!sym) return;
    const m = (fut || !r.sp ? r.bfm : r.sm) || 1;
    $("#pvObS").textContent = `${fut || !r.sp ? "Perp" : "Spot"} ${sym} · 10 mức`;
    // 📖 sổ lệnh kiểu sàn thật: dựng khung 1 lần, mỗi nhịp chỉ đổi chữ / bề rộng vệt (không vẽ lại cả khối → không nháy, rê chuột không mất)
    //   vệt nhạt = khối lượng CỘNG DỒN từ giá giữa ra (độ sâu), vệt đậm = khối lượng từng mức · mức đổi khối lượng nháy xanh / đỏ · rê chuột: giá TB & tổng nếu ăn tới mức đó
    const el0 = $("#pvBook"); if (!el0) return; const base = sym.replace(/USDT$|USDC$/, "");
    const rowH = (c, i) => `<div class="ob-r ${c}" data-i="${i}"><i class="ob-cum"></i><i class="ob-sz"></i><span class="p">—</span><span class="q"></span><span class="t"></span></div>`;
    el0.classList.add("ob2"); el0.innerHTML = `<div class="ob-h"><span>Giá (USDT)</span><span>Số lượng (${esc(base)})</span><span>Tổng (USDT)</span></div>
      <div class="ob-side a">${Array.from({ length: 10 }, (_, i) => rowH("a", 9 - i)).join("")}</div>
      <div class="ob-mid"><b class="ob-last">—</b><i class="ob-ar"></i><small class="ob-spr"></small></div>
      <div class="ob-side b">${Array.from({ length: 10 }, (_, i) => rowH("b", i)).join("")}</div>
      <div class="ob-ps" title="Tỷ lệ khối lượng chờ mua / chờ bán trong 10 mức"><span class="up">Mua <b>—</b></span><i><b></b></i><span class="down"><b>—</b> Bán</span></div>`;
    const S = { A: [], B: [], pd: 2, qd: 2, last: 0, prevQ: new Map() };
    const dec = (L) => Math.min(8, Math.max(0, ...L.map((x) => { const t = String(x).replace(/0+$/, ""); const i = t.indexOf("."); return i < 0 ? 0 : t.length - i - 1; })));
    const kf = (v) => (v >= 1e6 ? nf(v / 1e6, 2) + "M" : v >= 1e4 ? nf(v / 1e3, 1) + "K" : v >= 1e3 ? nf(v / 1e3, 2) + "K" : nf(v, v >= 100 ? 0 : 2));
    const rowsOf = (side) => [...el0.querySelectorAll(`.ob-side.${side} .ob-r`)].sort((x, y) => +x.dataset.i - +y.dataset.i);
    const paint = () => {
      const all = [...S.A, ...S.B]; if (!all.length) return;
      const cumA = [], cumB = []; S.A.reduce((a, x, i) => (cumA[i] = a + x[1]), 0); S.B.reduce((a, x, i) => (cumB[i] = a + x[1]), 0);
      const mxC = Math.max(cumA[cumA.length - 1] || 0, cumB[cumB.length - 1] || 0, 1e-12), mxQ = Math.max(...all.map((x) => x[1]), 1e-12);
      for (const [side, L, C] of [["a", S.A, cumA], ["b", S.B, cumB]]) {
        let tv = 0; rowsOf(side).forEach((row, i) => { const x = L[i]; if (!x) { row.hidden = true; return; } row.hidden = false; tv += x[0] * x[1];
          const key = side + x[0], pq = S.prevQ.get(key);
          if (pq != null && Math.abs(pq - x[1]) > 1e-12) { const c = x[1] > pq ? "fl-u" : "fl-d"; row.classList.remove("fl-u", "fl-d"); void row.offsetWidth; row.classList.add(c); }
          S.prevQ.set(key, x[1]); row.dataset.px = x[0];
          setT(row.children[2], nf(x[0], S.pd)); setT(row.children[3], nf(x[1], S.qd)); setT(row.children[4], kf(tv));
          row.children[0].style.width = (C[i] / mxC * 100).toFixed(1) + "%"; row.children[1].style.width = (x[1] / mxQ * 100).toFixed(1) + "%"; }); }
      if (S.prevQ.size > 400) S.prevQ = new Map([...S.prevQ].slice(-120));
      const mid = S.A[0] && S.B[0] ? (S.A[0][0] + S.B[0][0]) / 2 : 0, lp0 = papPx(PV.k, PV.mkt), lp = lp0 && (!mid || Math.abs(lp0 / mid - 1) < 0.003) ? lp0 : mid, dir = S.last && lp !== S.last ? (lp > S.last ? 1 : -1) : +el0.querySelector(".ob-mid").dataset.d || 0;
      if (lp) { S.last = lp; const md = el0.querySelector(".ob-mid"); md.dataset.d = dir; md.className = "ob-mid" + (dir > 0 ? " up" : dir < 0 ? " down" : ""); setT(md.querySelector(".ob-last"), nf(lp, S.pd)); setT(md.querySelector(".ob-ar"), dir > 0 ? "▲" : dir < 0 ? "▼" : ""); }
      if (S.A[0] && S.B[0]) { const sp = S.A[0][0] - S.B[0][0], bp = sp / S.B[0][0] * 1e4; setT(el0.querySelector(".ob-spr"), `chênh ${nf(sp, S.pd)} · ${bp < 0.01 ? "< 0,01 bps" : bp < 1 ? nf(bp, 2) + " bps" : nf(bp / 100, 3) + "%"}`); }
      const vb = S.B.reduce((a, x) => a + x[0] * x[1], 0), va = S.A.reduce((a, x) => a + x[0] * x[1], 0), pb = vb + va > 0 ? vb / (vb + va) * 100 : 50, ps = el0.querySelector(".ob-ps");
      setT(ps.querySelector(".up b"), nf(pb, 0) + "%"); setT(ps.querySelector(".down b"), nf(100 - pb, 0) + "%"); ps.querySelector("i b").style.width = pb.toFixed(1) + "%";
    };
    // rê chuột 1 mức: tô các mức từ giá giữa tới mức đó + ô "giá TB · tổng khối lượng · tổng tiền" (như sàn)
    document.getElementById("obTip")?.remove(); const tip = document.createElement("div"); tip.id = "obTip"; tip.className = "ob-tip"; tip.hidden = true; document.body.append(tip); addEventListener("hashchange", () => tip.remove(), { once: true });      // gắn vào body: nổi trên mọi khung (trước bị khung đặt lệnh che)
    el0.onpointerover = (e) => { if (e.pointerType !== "mouse") return; const row = e.target.closest(".ob-r"); el0.querySelectorAll(".ob-r.on").forEach((x) => x.classList.remove("on")); if (!row || row.hidden) { tip.hidden = true; return; }
      const side = row.classList.contains("a") ? "a" : "b", i = +row.dataset.i, L = (side === "a" ? S.A : S.B).slice(0, i + 1); if (!L.length) return;
      rowsOf(side).slice(0, i + 1).forEach((x) => x.classList.add("on"));
      const q = L.reduce((a, x) => a + x[1], 0), v = L.reduce((a, x) => a + x[0] * x[1], 0);
      tip.innerHTML = `<span>${side === "a" ? "Mua hết tới mức này" : "Bán hết tới mức này"}</span><span>Giá TB <b>${nf(v / q, S.pd)}</b></span><span>Tổng <b>${nf(q, S.qd)} ${esc(base)}</b></span><span>Thành tiền <b>${kf(v)}</b></span>`;
      tip.hidden = false; const br = el0.getBoundingClientRect(), rr = row.getBoundingClientRect(), tw = tip.offsetWidth, vw = document.documentElement.clientWidth;      // ô nổi cố định theo màn hình: bên trái sổ lệnh, thiếu chỗ thì bên phải, cùng lắm thì đè lên cột Tổng
      tip.style.top = Math.max(4, Math.min(innerHeight - tip.offsetHeight - 4, rr.top + rr.height / 2 - tip.offsetHeight / 2)) + "px"; const L0 = Math.max(4, $("#app")?.getBoundingClientRect().left || 0); tip.style.left = (br.left - tw - 10 >= L0 ? br.left - tw - 10 : br.right + tw + 10 <= vw - 4 ? br.right + 10 : br.right - tw - 6) + "px"; };
    el0.onpointerleave = () => { tip.hidden = true; el0.querySelectorAll(".ob-r.on").forEach((x) => x.classList.remove("on")); };
    el0.onclick = (e) => { const row = e.target.closest(".ob-r[data-px]"); const i = $("#fPx"); if (row && i) { i.value = (+row.dataset.px).toFixed(S.pd); i.dispatchEvent(new Event("input")); i.classList.remove("flash"); void i.offsetWidth; i.classList.add("flash"); } };
    try {
      const w = BWS(fut || !r.sp ? `wss://fstream.binance.com/ws/${sym.toLowerCase()}@depth10@500ms` : `wss://stream.binance.com:9443/ws/${sym.toLowerCase()}@depth10@1000ms`);
      w.onmessage = (ev) => { let d; try { d = JSON.parse(ev.data); } catch (e) { return; } const a0 = (d.asks || d.a || []).slice(0, 10), b0 = (d.bids || d.b || []).slice(0, 10);
        if (!document.body.contains(el0)) return;
        S.pd = Math.min(8, dec([...a0, ...b0].map((x) => x[0])) + Math.round(Math.log10(m))); S.qd = Math.min(5, Math.max(0, dec([...a0, ...b0].map((x) => x[1])) - Math.round(Math.log10(m))));      // số lẻ theo bước giá / bước khối lượng của sàn – mọi dòng cùng số chữ số
        S.A = a0.map(([p, q]) => [+p / m, +q * m]); S.B = b0.map(([p, q]) => [+p / m, +q * m]); paint(); };
      PV.book = w;
    } catch (e) { $("#pvBook").innerHTML = `<p class="muted">Không kết nối được sổ lệnh.</p>`; }
  };
  const form = () => {
    const r = BYK[PV.k], fut = PV.mkt === "fut", L = PV.side === "buy";
    const G = levGov(r, L ? "long" : "short", "h4", null);
    const lev = Math.min(+lsGet("pvlev", 2), G.cap);
    $("#pvForm").innerHTML = `<div class="seg wide" id="fMkt"><button data-m="spot" class="${!fut ? "on" : ""}" ${r.sp ? "" : "disabled"}>Spot</button><button data-m="fut" class="${fut ? "on" : ""}" ${r.bf ? "" : "disabled"}>Futures USDⓈ-M</button></div>
      <div class="seg wide sides" id="fSide"><button data-s="buy" class="b ${L ? "on" : ""}">${fut ? "Long / Mua" : "Mua"}</button><button data-s="sell" class="s ${!L ? "on" : ""}">${fut ? "Short / Bán" : "Bán"}</button></div>
      <div class="seg wide" id="fType">${[["limit", "Giới hạn"], ["market", "Thị trường"], ["stop", "Dừng lỗ"], ["tp", "Chốt lời"]].map(([k, n]) => `<button data-t="${k}" class="${PV.type === k ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="ff">${PV.type !== "market" ? `<label>${PV.type === "stop" ? "Giá kích hoạt" : "Giá"}</label><input id="fPx" inputmode="decimal" value="${(papPx(PV.k, PV.mkt) || r.p || 0).toPrecision(6) * 1}">` : ""}
        <label>Số lượng ${esc(PV.k)}</label><input id="fQ" inputmode="decimal" placeholder="0"><label>hoặc giá trị USDT</label><input id="fU" inputmode="decimal" placeholder="0">
        <div class="seg wide" id="fPct">${[10, 25, 50, 100].map((p) => `<button data-p="${p}">${p}%</button>`).join("")}</div>
        ${fut ? `<label>Đòn bẩy (hệ thống cho tối đa x${G.cap})</label><div class="levr"><input type="range" id="fLev" min="1" max="${G.cap}" value="${lev}"><b id="fLevV">x${lev}</b></div><label class="chk"><input type="checkbox" id="fRed"> Chỉ giảm vị thế (reduce-only)</label>` : ""}
        ${PV.type !== "stop" && PV.type !== "tp" ? `<details class="fx"><summary>Gắn cắt lỗ / chốt lời</summary><label>Cắt lỗ</label><input id="fSL" inputmode="decimal"><label>Chốt lời</label><input id="fTP" inputmode="decimal"></details>` : ""}</div>
      <div class="fsum" id="fSum"></div>
      <button class="btn ${L ? "buyb" : "sellb"} big" id="fGo">${env() === "bx" ? "🔗 Gửi lên Binance: " : "🧪 "}${fut ? (L ? "Long" : "Short") : L ? "Mua" : "Bán"} ${esc(PV.k)}</button>
      <small class="faint">Khả dụng giả lập: ${usd2(PAP.usdt)} USDT${!fut && PAP.spot[PV.k] ? ` · ${qty(PAP.spot[PV.k].q - papLocked(PV.k))} ${esc(PV.k)}` : ""}</small><div id="fMsg"></div>`;
    $$("#fMkt button").forEach((b) => b.onclick = () => { PV.mkt = b.dataset.m; lsSet("pvmkt", PV.mkt); book(); form(); });
    $$("#fSide button").forEach((b) => b.onclick = () => { PV.side = b.dataset.s; form(); });
    $$("#fType button").forEach((b) => b.onclick = () => { PV.type = b.dataset.t; form(); });
    const pNow = () => (PV.type === "market" ? papPx(PV.k, PV.mkt) : +($("#fPx")?.value || 0)) || papPx(PV.k, PV.mkt);
    const lv = () => (fut ? +($("#fLev")?.value || 1) : 1);
    const sum = () => { const q = +$("#fQ").value || 0, p = pNow(), N = q * p, mg = N / lv(); $("#fSum").innerHTML = q ? `Giá trị ${usd2(N)}${fut ? ` · ký quỹ ${usd2(mg)} · thanh lý ~${px(liqPrice(L ? "long" : "short", p, lv(), (r.mc || 0) < 1e9 ? 0.01 : 0.005))}` : ""} · phí ~${usd2(N * PFEE[PV.mkt][PV.type === "limit" ? "m" : "t"])}` : ""; };
    $("#fQ").oninput = () => { $("#fU").value = ((+$("#fQ").value || 0) * pNow()).toFixed(2); sum(); };
    $("#fU").oninput = () => { const p = pNow(); $("#fQ").value = p ? +((+$("#fU").value || 0) / p).toPrecision(6) : ""; sum(); };
    if ($("#fPx")) $("#fPx").oninput = () => { $("#fU").dispatchEvent(new Event("input")); };
    if ($("#fLev")) $("#fLev").oninput = (e) => { $("#fLevV").textContent = "x" + e.target.value; lsSet("pvlev", +e.target.value); sum(); };
    $$("#fPct button").forEach((b) => b.onclick = () => { const p = pNow(), f = +b.dataset.p / 100;
      const q = L || fut ? (PAP.usdt * f * lv()) / (p * (1 + 0.002)) : ((PAP.spot[PV.k]?.q || 0) - papLocked(PV.k)) * f;
      $("#fQ").value = +q.toPrecision(6); $("#fQ").dispatchEvent(new Event("input")); });
    $("#fGo").onclick = async () => {
      const q = +$("#fQ").value, p = +($("#fPx")?.value || 0), msg = (t, c = "") => { $("#fMsg").innerHTML = `<p class="${c}">${t}</p>`; };
      const f = { k: PV.k, mkt: PV.mkt, side: PV.side, type: PV.type, q, px: PV.type === "limit" || PV.type === "tp" ? p : undefined, stop: PV.type === "stop" ? p : undefined, lev: lv(), reduce: !!$("#fRed")?.checked || (fut && (PV.type === "stop" || PV.type === "tp")) };
      if (env() === "bx") {
        if (!(await bxGuard(`${f.mkt === "fut" ? "Futures" : "Spot"} ${f.side === "buy" ? "MUA/LONG" : "BÁN/SHORT"} ${qty(q)} ${f.k} ${f.type.toUpperCase()}${f.px ? " @ " + px(f.px) : ""}${f.stop ? " kích hoạt " + px(f.stop) : ""}${fut ? " x" + f.lev : ""}`))) return;
        try { const o = await bxManual(f); msg(`✓ Binance nhận lệnh #${o.orderId || o.orderListId} (${o.status || "NEW"})`, "up"); bxPanel(); } catch (e) { msg(esc(e.message), "down"); }
        return;
      }
      const e1 = papPlace(f); if (e1) { msg(esc(e1), "down"); return; }
      const sl = +($("#fSL")?.value || 0), tp = +($("#fTP")?.value || 0), ex = f.side === "buy" ? "sell" : "buy";
      if (sl || tp) {
        if (fut) { if (sl) PAP.orders.push({ id: papId(), ts: Date.now(), k: f.k, mkt: "fut", side: ex, type: "stop", stop: sl, q, reduce: true, tag: "cắt lỗ" }); if (tp) PAP.orders.push({ id: papId(), ts: Date.now(), k: f.k, mkt: "fut", side: ex, type: "tp", px: tp, q, reduce: true, tag: "chốt lời" }); }
        else if (f.side === "buy") { const g = papId(), add = (o) => PAP.orders.push({ id: papId(), ts: Date.now(), k: f.k, mkt: "spot", side: "sell", q, oco: g, ...o }); const after = []; if (tp) after.push({ type: "tp", px: tp, tag: "chốt lời" }); if (sl) after.push({ type: "stop", stop: sl, tag: "cắt lỗ" });
          if (PV.type === "market") after.forEach(add); else { const eo = PAP.orders[PAP.orders.length - 1]; eo.after2 = after.map((x) => ({ ...x, q, oco: g })); } }
        papSave();
      }
      papEngine(); form(); tab(); $("#fMsg").innerHTML = `<p class="up">✓ Đã ${PV.type === "market" ? "khớp" : "đặt"} lệnh giả lập</p>`;
    };
    sum();
  };
  const tab = () => {
    const el = $("#pvTab"); if (!el) return;
    const T = PV.tab, row = (cells) => `<tr>${cells.map((c, i) => `<td class="${i ? "" : "l"}">${c}</td>`).join("")}</tr>`, tbl = (h, rs, empty) => `<div class="tw"><table class="rs"><thead><tr>${h.map((x, i) => `<th class="${i ? "" : "l"}">${x}</th>`).join("")}</tr></thead><tbody>${rs.join("") || `<tr><td colspan="${h.length}" class="muted l">${empty}</td></tr>`}</tbody></table></div>`;
    if (T === "pos") el.innerHTML = tbl(["Coin", "Chiều", "Số lượng", "Giá vào", "Giá mark", "Đòn bẩy", "Ký quỹ", "Lời/lỗ", "% ký quỹ", "Thanh lý", "Funding","Thao tác"], PAP.pos.map((p) => { const m = papPx(p.k, "fut") || p.e, u = p.q * (m - p.e);
      return row([coinLink(p.k), `<span class="pill ${p.q > 0 ? "buy" : "sell"}">${p.q > 0 ? "LONG" : "SHORT"}</span>`, qty(Math.abs(p.q)), px(p.e), px(m), `x${p.lev}`, usd2(p.margin), `<b class="${cls(u)}">${usd2s(u)}</b>`, `<span class="${cls(u)}">${pct(u / p.margin * 100, 1)}</span>`, `<span class="down">${px(papLiq(p))}</span>`, usd2(p.fund || 0), `<button class="btn sm" data-cl="${esc(p.k)}">Đóng thị trường</button>`]); }), "Chưa có vị thế futures giả lập.");
    if (T === "spot") el.innerHTML = tbl(["Coin", "Số lượng", "Giá vốn TB", "Giá hiện tại", "Giá trị", "Lời/lỗ", "%","Thao tác"], Object.entries(PAP.spot).map(([k, h]) => { const p = papPx(k, "spot") || 0, avg = h.cost / h.q, u = h.q * p - h.cost;
      return row([coinLink(k), qty(h.q), px(avg), px(p), usd2(h.q * p), `<b class="${cls(u)}">${usd2s(u)}</b>`, `<span class="${cls(u)}">${pct(u / h.cost * 100, 1)}</span>`, `<button class="btn sm" data-sl="${esc(k)}">Bán hết</button>`]); }).concat([row(["<b>USDT</b>", usd2(PAP.usdt), "", "", usd2(PAP.usdt), "", "", ""])]), "");
    if (T === "ord") el.innerHTML = tbl(["Coin", "Thị trường", "Lệnh", "Loại", "Giá / kích hoạt", "Số lượng", "Ghi chú", "Đặt lúc","Thao tác"], PAP.orders.map((o) => row([coinLink(o.k), o.mkt === "fut" ? "Futures" : "Spot", `<b class="${o.side === "buy" ? "up" : "down"}">${o.mkt === "fut" ? (o.reduce ? "Đóng" : o.side === "buy" ? "Long" : "Short") : o.side === "buy" ? "Mua" : "Bán"}</b>`, { limit: "Giới hạn", stop: "Dừng", tp: "Chốt lời" }[o.type] || o.type, px(o.px ?? o.stop), qty(o.q), `${esc(o.tag || "")}${o.oco ? ' <small class="faint">OCO</small>' : ""}`, dt(o.ts), `<button class="btn sm" data-cx="${o.id}">Huỷ</button>`])), "Không có lệnh chờ.");
    if (T === "hist") el.innerHTML = tbl(["Thời gian", "Coin", "Lệnh", "Loại", "Giá khớp", "Số lượng", "Phí", "Trạng thái"], PAP.hist.slice(-120).reverse().map((o) => row([dt(o.at), esc(o.k), `<span class="${o.side === "buy" ? "up" : "down"}">${o.mkt === "fut" ? (o.reduce ? "Đóng" : o.side === "buy" ? "Long" : "Short") : o.side === "buy" ? "Mua" : "Bán"}</span>`, `${o.type}${o.tag ? " · " + esc(o.tag) : ""}`, o.fill ? px(o.fill) : "—", qty(o.q), o.fee ? usd2(o.fee) : "—", esc(o.st)])), "Chưa có lịch sử.");
    if (T === "tr") { const tr = PAP.trades, w = tr.filter((x) => x.pnl > 0), sumP = tr.reduce((s, x) => s + x.pnl, 0);
      el.innerHTML = `${kpis([["Số lệnh đã đóng", nf(tr.length, 0)], ["Thắng", tr.length ? nf(w.length / tr.length * 100, 0) + "%" : "—"], ["Tổng lời/lỗ", `${usd2s(sumP)}`, cls(sumP)], ["Lãi TB lệnh thắng", w.length ? usd2(w.reduce((s, x) => s + x.pnl, 0) / w.length) : "—", "up"], ["Lỗ TB lệnh thua", tr.length - w.length ? usd2(tr.filter((x) => x.pnl <= 0).reduce((s, x) => s + x.pnl, 0) / (tr.length - w.length)) : "—", "down"], ["Tổng phí", usd2(tr.reduce((s, x) => s + (x.fee || 0), 0))]])}
        ${tbl(["Đóng lúc", "Coin", "Thị trường", "Chiều", "Giá vào", "Giá ra", "Số lượng", "Lời/lỗ", "Lý do"], tr.slice().reverse().map((x) => row([dt(x.close), esc(x.k), x.mkt === "fut" ? `Futures x${x.lev || 1}` : "Spot", x.side === "long" ? "Long" : "Short", px(x.e), px(x.x), qty(x.q), `<b class="${cls(x.pnl)}">${usd2s(x.pnl)}</b>`, esc(x.why || "")])), "Chưa có lệnh nào đóng.")}`; }
    if (T === "eq") el.innerHTML = PAP.eq.length > 1 ? lineSvg([{ color: css("--brand"), pts: PAP.eq.map(([t, v]) => ({ x: new Date(t).toLocaleDateString(LOC, { day: "2-digit", month: "2-digit" }), y: v })) }], { h: 220, cur: true, fmt: (v) => usd(v), hlines: [{ y: PAP.start, label: "vốn ban đầu" }] }) : `<p class="muted">Đường tài sản được ghi mỗi 5 phút khi trang đang mở.</p>`;
    $$("[data-cx]", el).forEach((b) => b.onclick = () => { papCancel(b.dataset.cx); papSave(); tab(); form(); });
    $$("[data-cl]", el).forEach((b) => b.onclick = () => { const p = papPos(b.dataset.cl); if (!p) return; papPlace({ k: p.k, mkt: "fut", side: p.q > 0 ? "sell" : "buy", type: "market", q: Math.abs(p.q), reduce: true, lev: p.lev, tag: "đóng tay" }); tab(); form(); });
    $$("[data-sl]", el).forEach((b) => b.onclick = () => { const k = b.dataset.sl; PAP.orders.filter((o) => o.k === k && o.mkt === "spot" && o.side === "sell").forEach((o) => papCancel(o.id)); papPlace({ k, mkt: "spot", side: "sell", type: "market", q: PAP.spot[k]?.q || 0, tag: "bán tay" }); tab(); form(); });
  };
  const summary = () => {
    const E = papEquity(), u = PAP.pos.reduce((s, p) => s + p.q * ((papPx(p.k, "fut") || p.e) - p.e), 0) + Object.entries(PAP.spot).reduce((s, [k, h]) => s + h.q * (papPx(k, "spot") || 0) - h.cost, 0);
    const rz = PAP.trades.reduce((s, x) => s + x.pnl, 0), mg = PAP.pos.reduce((s, p) => s + p.margin, 0);
    const el = $("#pvSum"); if (!el) return;
    el.innerHTML = `<div class="pvs">${[["Tài sản giả lập", usd2(E), cls(E - PAP.start), `${pct((E / PAP.start - 1) * 100, 2)} từ ${usd(PAP.start)}`], ["USDT khả dụng", usd2(PAP.usdt)], ["Ký quỹ đang dùng", usd2(mg), "", `${nf(mg / Math.max(1, E) * 100, 0)}% tài sản`], ["Lời/lỗ đang mở", `${usd2s(u)}`, cls(u)], ["Lời/lỗ đã chốt", `${usd2s(rz)}`, cls(rz), `${PAP.trades.length} lệnh`], ["Lệnh chờ / vị thế", `${PAP.orders.length} / ${PAP.pos.length + Object.keys(PAP.spot).length}`]].map(([a, b, c, d]) => `<div><i>${a}</i><b class="${c || ""}">${b}</b>${d ? `<small>${d}</small>` : ""}</div>`).join("")}
      <div class="pvs-a"><button class="btn sm" id="pvReset">Làm lại từ đầu</button></div></div>`;
    $("#pvReset").onclick = () => { el.querySelector(".pvs-a").innerHTML = `<span>Vốn mới (USDT)</span><input id="pvCap" value="${setting("acct", 10000)}" class="sm-in"><button class="btn sm sellb" id="pvRs2">Xoá hết & bắt đầu lại</button>`; $("#pvRs2").onclick = () => { PAP = papNew(+$("#pvCap").value || 10000); papSave(); viewPaper(PV.k); }; };
  };
  // môi trường: giả lập / Binance
  const envInfo = () => { $("#pvEnvInfo").innerHTML = env() === "bx" ? `Đang gửi lệnh tới <b>${esc(BXE[BX.env].n)}</b>${BX.keys[BX.env] ? ' <span class="up">● đã mở khoá</span>' : ' <span class="down">● chưa mở khoá – xem khung bên dưới</span>'}` : "Lệnh chỉ chạy trong MyBit, không đụng tới tài khoản sàn"; };
  $$("#pvEnv button").forEach((b) => b.onclick = () => { lsSet("pvenv", b.dataset.e); $$("#pvEnv button").forEach((x) => x.classList.toggle("on", x === b)); envInfo(); form(); });
  $("#pvK").onchange = () => { const k = $("#pvK").value.trim().toUpperCase(); if (BYK[k] && (BYK[k].sp || BYK[k].bf)) { PV.k = k; lsSet("pvk", k); history.replaceState(history.state, "", "#/paper/" + enc(k)); disposeCharts(); loadCoin(); } };
  $$("#pvTabs button").forEach((b) => b.onclick = () => { PV.tab = b.dataset.t; lsSet("pvtab", PV.tab); $$("#pvTabs button").forEach((x) => x.classList.toggle("on", x === b)); tab(); });
  let n = 0;
  PE.onTick = () => { if (!$("#pvSum")) { PE.onTick = null; return; } n++; const p = papPx(PV.k, PV.mkt), e = $("#pvP"); if (e && p) { const pv = +e.dataset.p || p; e.textContent = px(p); e.className = "tr-p " + (p > pv ? "up" : p < pv ? "down" : ""); e.dataset.p = p; } summary(); if (n % 2 === 0 && ["pos", "spot", "ord"].includes(PV.tab)) tab(); };
  envInfo(); summary(); tab(); bxPanel(); await loadCoin();
}

async function fxVnd() {
  if (PF?.fx > 0) return PF.fx;
  if (FX.vnd) return FX.vnd;
  const c = lsGet("fxvnd", null); if (c && Date.now() - c.t < 6 * 3600e3) { FX.vnd = c.v; FX.src = "CoinGecko"; return c.v; }
  try { const j = await fetchJ("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=vnd"); const v = +j?.tether?.vnd; if (v > 1000) { FX.vnd = v; FX.src = "CoinGecko"; lsSet("fxvnd", { v, t: Date.now() }); return v; } } catch (e) { /* bỏ qua */ }
  FX.vnd = c?.v || 26300; FX.src = c ? "CoinGecko (cũ)" : "ước tính"; return FX.vnd;
}

async function pxOnDate(k, date) {
  const r = BYK[k]; if (!r || !date) return null;
  const t = Date.parse(date + "T00:00:00Z"); if (!isFinite(t)) return null;
  const tries = [];
  if (r.sp) tries.push([`https://api.binance.com/api/v3/klines?symbol=${r.sp}&interval=1d&startTime=${t}&limit=1`, r.sm || 1], [`https://data-api.binance.vision/api/v3/klines?symbol=${r.sp}&interval=1d&startTime=${t}&limit=1`, r.sm || 1]);
  if (r.bf) tries.push([`https://fapi.binance.com/fapi/v1/klines?symbol=${r.bf}&interval=1d&startTime=${t}&limit=1`, r.bfm || 1]);
  for (const [u, m] of tries) { try { const j = await fetchJ(u); if (Array.isArray(j) && j[0] && Math.abs(j[0][0] - t) < 2 * 864e5) return { p: (+j[0][1] + +j[0][4]) / 2 / m, src: "Binance (TB giá mở & đóng ngày)" }; } catch (e) { /* thử nguồn khác */ } }
  if (r.id) { try { const d = date.split("-").reverse().join("-"), j = await fetchJ(`https://api.coingecko.com/api/v3/coins/${r.id}/history?date=${d}&localization=false`); const p = j?.market_data?.current_price?.usd; if (p > 0) return { p, src: "CoinGecko" }; } catch (e) { /* bỏ qua */ } }
  return null;
}

const HM = [["usdt", "💵 Số USDT đã bỏ ra"], ["vnd", "₫ Số tiền VND đã bỏ ra"], ["date", "📅 Theo ngày mua"], ["price", "Giá mua / coin"], ["now", "Không nhớ – tính từ hôm nay"]];

// ---- 🔄 đồng bộ Danh mục từ tài khoản Binance THẬT (số dư do máy chủ riêng đọc; khoá không có quyền rút)
//   spot = mọi coin ở mọi ví (Spot, Funding, Earn, Futures), stablecoin → tiền mặt, vị thế futures đang mở → bảng Futures.
//   Giữ giá vốn anh đã nhập: số lượng đổi thì giữ giá vốn/coin, vốn bỏ ra đổi theo tỉ lệ; coin mới chưa có giá vốn → tạm lấy giá lúc đồng bộ.
const PF_STABLE = new Set(["USDT", "USDC", "FDUSD", "BUSD", "TUSD", "DAI", "USD1", "USDP", "PYUSD"]);

async function pfWal(fresh) { try { const r = fresh ? await Store.net("scalpstate") : await Store.get("scalpstate"); const W = r.data?.live?.wal?.live; if (W && W.at && Array.isArray(W.assets)) { W.__h = r.data.live.walH?.live || []; return W; } return null; } catch (e) { return null; } }

function pfSyncPlan(W) {
  const fbf = {}; for (const r of Object.values(BYK || {})) if (r.bf) fbf[r.bf] = r;
  const old = new Map(PF.holdings.map((h) => [h.symbol, h])), H = [], skip = [], ch = [];
  let stab = 0;
  for (const [a, q, usd] of W.assets) {
    if (PF_STABLE.has(a)) { stab += usd; continue; }
    if (!(q > 0) || !(usd >= 1)) continue;                                  // bỏ bụi < 1 USD
    const r = BYK?.[a]; if (!r) { skip.push(`${a} ($${nf(usd, 2)})`); continue; }
    const p = isNum(r.p) ? r.p : usd / q, o = old.get(a);
    if (o && o.cost > 0) {
      const k = o.qty > 0 ? q / o.qty : 1, same = Math.abs(k - 1) < 0.005;
      H.push({ ...o, qty: q, usdt: isNum(o.usdt) ? (same ? o.usdt : o.usdt * k) : undefined, vnd: isNum(o.vnd) ? (same ? o.vnd : o.vnd * k) : undefined });
      ch.push([a, same ? "same" : "upd", o.qty, q, usd]);
    } else { H.push({ symbol: a, qty: q, cost: p, usdt: q * p, how: "từ Binance · giá vốn tạm = giá lúc đồng bộ (bấm Sửa nếu nhớ giá mua)" }); ch.push([a, "new", 0, q, usd]); }
  }
  const gone = PF.holdings.filter((h) => !H.some((x) => x.symbol === h.symbol));
  let F = null, fm = 0, fu = 0; const fskip = [];
  if (Array.isArray(W.pos)) {
    const oldF = PF.futures || []; F = [];
    for (const [sym, amt, ep, mk, lev, up] of W.pos) {
      const r = fbf[sym] || BYK?.[sym.replace(/USDT$|USDC$/, "")], m = r?.bfm || 1; if (!r) { fskip.push(sym); continue; }
      const side = amt > 0 ? "long" : "short", qn = Math.abs(amt) * m, e = ep / m, o = oldF.find((x) => x.symbol === r.k && x.side === side);
      F.push({ symbol: r.k, side, qty: qn, entry: e, lev: lev || 1, stop: o?.stop || undefined, tf: o?.tf || "d", src: "binance" });
      fm += qn * e / (lev || 1); fu += up || 0;
    }
  }
  const cash = Math.max(0, stab - fm - fu);
  return { H, gone, ch, skip, F, fskip, cash, stab, at: W.at, total: W.total };
}

function pfSyncApply(P, drop = true) {
  PF.holdings = drop ? P.H : [...P.H, ...P.gone];
  if (P.F) PF.futures = P.F;
  PF.cash = +P.cash.toFixed(2); PF.syncAt = new Date().toISOString(); PF.syncWalAt = P.at;
}

async function pfSyncAsk(P) {
  let drop = true;
  const t = (iso) => new Date(iso + "Z").toLocaleString(LOC, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
  const L = { new: "➕ thêm", upd: "✏️ cập nhật", same: "= giữ nguyên" };
  const rows = P.ch.map(([a, k, q0, q, usd]) => `<tr><td><b>${esc(a)}</b><small>${L[k]}</small></td><td>${k === "upd" ? `${qty(q0)} → ` : ""}<b>${qty(q)}</b><small>$${nf(usd, 2)}</small></td></tr>`).join("");
  const body = `<p style="margin:0 0 6px;text-align:center">Số dư Binance thật đọc lúc <b>${t(P.at)}</b> · tổng ≈ <b>$${nf(P.total, 2)}</b></p>
    <table class="mxe"><tbody>${rows || '<tr><td>Không có coin nào (≥ $1) ngoài stablecoin</td><td></td></tr>'}
    <tr><td>💵 Tiền mặt / stablecoin<small>${P.F?.length ? "đã trừ ký quỹ & lời/lỗ vị thế futures (tính riêng ở bảng Futures)" : "USDT, USDC, FDUSD… ở mọi ví"}</small></td><td><b>$${nf(P.cash, 2)}</b><small>trước: $${nf(+PF.cash || 0, 2)}</small></td></tr>
    <tr><td>📈 Vị thế futures</td><td>${P.F ? `<b>${P.F.length}</b> vị thế<small>${P.F.map((f) => `${f.symbol} ${f.side === "long" ? "Long" : "Short"} x${nf(f.lev, 0)}`).join(", ") || "không có"}</small>` : `<small>máy chủ chưa gửi – giữ như cũ</small>`}</td></tr></tbody></table>
    ${P.gone.length ? `<label class="chk" style="display:flex;gap:8px;margin-top:8px;font-size:.84375rem"><input type="checkbox" id="pfDrop" checked> Xoá ${P.gone.length} coin không còn trên Binance: ${P.gone.map((h) => esc(h.symbol)).join(", ")}</label>` : ""}
    ${P.skip.length || P.fskip.length ? `<p class="mxn">Bỏ qua (không có trong danh sách coin của MyBit): ${esc([...P.skip, ...P.fskip].join(", "))}</p>` : ""}
    <p class="mxn">Giá vốn anh đã nhập được giữ. Coin mới tạm lấy giá vốn = giá bây giờ – bấm "Sửa" ở dòng đó nếu nhớ giá mua. Bụi dưới $1 không đưa vào.</p>`;
  const go = iosSheet({ title: "Cập nhật danh mục từ Binance thật?", body, ok: "Cập nhật danh mục", cancel: "Huỷ" });
  setTimeout(() => { const c = document.getElementById("pfDrop"); if (c) c.onchange = () => { drop = c.checked; }; }, 50);
  return (await go) ? { drop } : null;
}

// 📜 giá vốn từ LỊCH SỬ Binance (file nhập ở Sổ thuế): mua − bán theo bình quân, gồm convert – gợi ý cho coin đang giữ chưa có / lệch giá vốn; bấm để dùng
async function pfHistCost() {
  const el = $("#pfHist"); if (!el || !PF.holdings.length) return;
  let H = null; try { await lazyJs("app-tax.js"); H = await txHistQuick(); } catch (e) { return; }
  if (!$("#pfHist") || !H || H.empty) return;
  const L = PF.holdings.map((h, i) => { const k = String(h.symbol || "").toUpperCase().replace(/USDT$/, ""), c = H.cost?.[k]; if (!c || !(c.q > 0) || !(c.u > 0)) return null; const avg = c.u / c.q;
    if (c.q < h.qty * 0.5 || (h.cost && Math.abs(h.cost / avg - 1) < 0.005)) return null; return { i, k, avg, q: c.q }; }).filter(Boolean);
  if (!L.length) return;
  const lock = typeof can === "function" && !can("acct_history");
  el.innerHTML = `<p class="tx-note pf-hc">📜 ${bi("Giá vốn theo lịch sử Binance (Sổ thuế)", "Cost basis from Binance history (tax ledger)")}: ${L.map((x) => `<b>${esc(x.k)}</b> ${px(x.avg)} <small class="faint">(${qty(x.q)})</small>`).join(" · ")} ${lock ? `<span class="acp-lock">🔒 ${bi("Gói Pro", "Pro")}</span>` : `<button type="button" class="btn sm" id="pfHcGo">${bi("Dùng giá vốn này", "Use this cost")}</button>`}</p>`;
  $("#pfHcGo")?.addEventListener("click", async () => { for (const x of L) { const h = PF.holdings[x.i]; h.cost = x.avg; h.usdt = x.avg * h.qty; h.how = bi("giá vốn theo lịch sử Binance", "cost from Binance history"); } await pfSave(); toast(bi("Đã cập nhật giá vốn từ lịch sử Binance", "Cost basis updated from Binance history")); viewPortfolio(); });
}

const pfBotNm = (h) => [TT[ttKey(h)].ic, ttName(h)];

// 📈 đường giá 24 giờ nhỏ trên thẻ vị thế: nến 1 giờ lấy thẳng từ Binance (futures / spot), nhớ 10 phút
const PFSP = (window.__pfSp ||= new Map());

async function pfSpark() {
  const els = [...document.querySelectorAll("[data-pfsp]")]; if (!els.length) return;
  const want = [...new Set(els.map((e) => e.dataset.pfsp))];
  await Promise.all(want.map(async (key) => { const o = PFSP.get(key); if (o && Date.now() - o.t < 10 * 60e3) return; const [sym, t] = key.split("|");
    const u = t === "F" ? `https://fapi.binance.com/fapi/v1/klines?symbol=${sym}&interval=1h&limit=25` : `https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=1h&limit=25`;
    try { const r = await fetch(u); if (!r.ok) throw 0; const J = await r.json(); if (Array.isArray(J) && J.length > 2) PFSP.set(key, { t: Date.now(), c: J.map((k) => +k[4]) }); } catch (e) { PFSP.set(key, { t: Date.now() - 8 * 60e3, c: null }); } }));
  for (const el of document.querySelectorAll("[data-pfsp]")) { const c = PFSP.get(el.dataset.pfsp)?.c; if (!c) { el.hidden = true; continue; }
    const mn = Math.min(...c), mx = Math.max(...c), W = 64, H = 20, ch = (c[c.length - 1] / c[0] - 1) * 100, col = ch >= 0 ? "var(--up)" : "var(--down)";
    const pts = c.map((v, i) => `${(i / (c.length - 1) * W).toFixed(1)},${(H - 2 - (mx > mn ? (v - mn) / (mx - mn) : 0.5) * (H - 4)).toFixed(1)}`).join(" ");
    el.hidden = false; el.title = bi(`24 giờ: ${pct(ch, 1)}`, `24h: ${pct(ch, 1)}`);
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg><small class="${ch >= 0 ? "up" : "down"}">${pct(ch, 1)}</small>`; }
}

// 📊 giá BTC cho đường "nếu chỉ giữ BTC" trên biểu đồ tài sản (nến 1 giờ ~41 ngày + nến 4 giờ cho khoảng dài hơn), nhớ 30 phút
async function pfBtcK(span) {
  const o = window.__pfBtc; if (o && Date.now() - o.t < 30 * 60e3 && (o.k4 || span <= 40 * 864e5)) return o;
  const get = async (iv, n) => { try { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=${iv}&limit=${n}`); const J = r.ok ? await r.json() : null; return Array.isArray(J) ? J.map((k) => [+k[0], +k[4]]) : null; } catch (e) { return null; } };
  const [k1, k4] = await Promise.all([get("1h", 1000), span > 40 * 864e5 ? get("4h", 1000) : null]);
  return (window.__pfBtc = { t: Date.now(), k1, k4 });
}

async function viewPortfolio() {
  const C = await coins(); await pfLoad(); await WL.load();
  let BW = await pfWal(false);
  if (BW && PF.autoSync && BW.at !== PF.syncWalAt && (PF.holdings.length || BW.total > 0)) { const P = pfSyncPlan(BW); pfSyncApply(P, true); await pfSave(); toast(`🔄 Đã tự cập nhật danh mục từ Binance thật (số dư lúc ${new Date(BW.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })})`); }
  const fx = await fxVnd(), fxSrc = PF.fx > 0 ? "anh tự đặt" : FX.src;
  const P = (k) => BYK[k]?.p;
  let LV = null; try { LV = (await pxLV())?.LV || null; } catch (e) { /* bỏ qua */ }
  const BOTP = pfBotMap(LV), NET = lsGet("pfnet", "bn") === "net", FEE_S = 0.001, proX = can("pf_pro");      // NET: lời/lỗ ròng sau phí (vào + ra ước tính) & funding – cùng cách Sổ lệnh tính
  const sPx = (k) => { const id = k + ":S", L = BYK[k]?.sp === k + "USDT" ? SCL.px[id] : 0; return L && Date.now() - (SCL.at[id] || 0) < 60e3 ? L : BYK[k]?.p; };      // spot: giá trực tiếp Binance spot nếu có
  let spotV = 0, spotC = 0, futN = 0, futPnl = 0, futPnlD = 0, futMargin = 0, fundDay = 0, netDelta = 0;
  const flags = [];
  // ---- từng vị thế → số liệu (thẻ vẽ ở dưới) + cảnh báo
  const EXP = {};      // phơi nhiễm theo coin: spot + Long − Short (USDT)
  const ex = (k) => (EXP[k] ||= { k, spot: 0, lg: 0, sh: 0, net: 0, fut: [] });
  let spPnl = 0, lgN = 0, shN = 0;
  const SPD = PF.holdings.map((h, i) => {
    const r = BYK[h.symbol] || {}, p = sPx(h.symbol), v = isNum(p) ? h.qty * p : null, c = h.qty * (h.cost || 0), pnl = isNum(v) && h.cost ? v - c : null;
    const net = isNum(pnl) ? pnl - c * FEE_S - v * FEE_S : null, pnlD = NET ? net : pnl, toSl = h.stop && isNum(p) ? h.qty * (h.stop - p) - h.qty * h.stop * FEE_S : null, slD = h.stop && isNum(p) ? (p - h.stop) / p * 100 : null;
    if (isNum(v)) { spotV += v; netDelta += v; const e = ex(h.symbol); e.spot += v; e.net += v; } spotC += c; if (isNum(pnlD)) spPnl += pnlD;
    if (h.stop && isNum(p) && p <= h.stop) flags.push([h.symbol, `giá đã chạm mức cắt lỗ ${px(h.stop)}`]);
    if (r.ts === -1) flags.push([h.symbol, `xu hướng ngày đã chuyển GIẢM – cân nhắc giảm tỷ trọng hoặc phòng hộ`]);
    if (isNum(r.u90) && r.u90 >= 3) flags.push([h.symbol, `mở khoá ${nf(r.u90, 1)}% lượng lưu hành trong 90 ngày tới`]);
    if ((r.cr || []).includes("long_crowded")) flags.push([h.symbol, `phe Long quá đông trên futures (funding ${f8s(r.f8)}) – rủi ro điều chỉnh`]);
    const inv = isNum(h.usdt) ? h.usdt : c, invV = isNum(h.vnd) ? h.vnd : inv * fx;
    return { h, i, r, p, v, pnl, pnlD, inv, invV, toSl, slD };
  });
  // giá futures: giá Binance futures trực tiếp (trình duyệt nối luồng, ≤ 1 phút) → giá đánh dấu máy chủ đọc từ tài khoản (5 phút/lần, nếu mới hơn) → giá spot của bảng giá (có thể trễ vài phút)
  //   – trước chỉ dùng giá bảng giá → lời/lỗ ở Danh mục khác hẳn Sổ lệnh (giá trực tiếp), có lúc ngược dấu
  const wAt = BW ? Date.parse(BW.at + "Z") || 0 : 0, MK = {}, LQ = {};
  if (BW && Array.isArray(BW.pos)) { const fbf = {}, fresh = Date.now() - wAt < 15 * 60e3; for (const r of Object.values(BYK || {})) if (r.bf) fbf[r.bf] = r;
    for (const [sym, amt, ep, mk, lev, , lq, mt] of BW.pos) { const r = fbf[sym] || BYK?.[String(sym).replace(/USDT$|USDC$/, "")]; if (!r) continue; const m = r.bfm || 1;
      if (fresh && mk > 0) MK[r.k] = mk / m;
      if (isNum(lq) && mt) LQ[r.k + (amt > 0 ? ":long" : ":short")] = { liq: lq > 0 ? lq / m : 0, mt, ep: ep / m, lev }; } }      // 🏦 giá thanh lý THẬT Binance trả (máy chủ đọc 5 phút/lần) – 0 = ví đủ ký quỹ, không bị thanh lý
  const fPx = (k) => { const id = k + ":F", L = (BYK[k]?.bfm || 1) === 1 ? SCL.px[id] : 0; return L && Date.now() - (SCL.at[id] || 0) < 60e3 ? L : MK[k] || BYK[k]?.p; };
  const FUD = PF.futures.map((f, i) => {
    const r = BYK[f.symbol] || {}, p = fPx(f.symbol), s = f.side === "short" ? -1 : 1, n = isNum(p) ? f.qty * p : null;
    const B = BOTP[r.bf || f.symbol + "USDT"] || null, bm = r.bfm || 1, bQ = B ? B.reduce((a, o) => a + o.q * bm, 0) : 0;
    const feeIn = B ? B.reduce((a, o) => a + o.fees, 0) : f.qty * f.entry * FEE1, fund = B ? B.reduce((a, o) => a + o.fund, 0) : 0;      // lệnh bot: phí & funding thật bot ghi · lệnh khác: phí vào ước tính, chưa biết funding
    const pnl0 = isNum(p) ? s * f.qty * (p - f.entry) : null, pnl = NET && isNum(pnl0) ? pnl0 - feeIn - f.qty * p * FEE1 + fund : pnl0, margin = f.qty * f.entry / (f.lev || 1), roe = pnl != null ? pnl / margin * 100 : null;
    const toSl = f.stop && isNum(p) ? s * f.qty * (f.stop - p) - f.qty * f.stop * FEE1 : null, slD = f.stop && isNum(p) ? s * (p - f.stop) / p * 100 : null;      // lời/lỗ thêm nếu giá đi tới cắt lỗ (từ giá hiện tại)
    const BL = LQ[f.symbol + ":" + (s > 0 ? "long" : "short")], bn = !!BL && Math.abs(BL.ep / f.entry - 1) < 0.02;      // giá vào khớp (±2%) → đúng vị thế đó trên Binance
    const liq = bn ? BL.liq : liqPrice(f.side, f.entry, f.lev || 1), dist = isNum(p) && liq ? (s > 0 ? (p - liq) / p : (liq - p) / p) * 100 : null, lqx = bn ? BL.mt : "";
    const fd = isNum(r.f8) && n ? -s * n * r.f8 / 100 * 3 : null;
    if (isNum(n)) { futN += n; netDelta += s * n; if (s > 0) lgN += n; else shN += n; const e = ex(f.symbol); if (s > 0) e.lg += n; else e.sh += n; e.net += s * n; e.fut.push({ s, n, margin }); }
    if (isNum(pnl0)) futPnl += pnl0; if (isNum(pnl)) futPnlD += pnl; futMargin += margin; if (fd) fundDay += fd;
    if (isNum(dist) && dist < 15) flags.push([f.symbol, `vị thế ${f.side} chỉ cách giá thanh lý ${nf(dist, 1)}% – bổ sung ký quỹ hoặc giảm vị thế`]);
    const stopP = f.stop ? Math.abs(f.entry - f.stop) / f.entry * 100 : null;
    const G = levGov(r, f.side, f.tf || "d", stopP);
    f._cap = G.cap;
    if ((f.lev || 1) > G.cap) {
      const needMargin = f.qty * f.entry / G.cap - margin;
      flags.unshift([f.symbol, `🚫 đòn bẩy x${nf(f.lev, 0)} VƯỢT mức hệ thống cho phép x${G.cap} (${G.why[G.why.length - 1] || ""}). Làm 1 trong 2: nạp thêm ${usd(needMargin)} ký quỹ để về x${G.cap}, hoặc giảm vị thế còn ${qty(f.qty * G.cap / f.lev)} ${f.symbol}.`]);
    }
    if (f.stop && isNum(p) && ((s > 0 && p <= f.stop) || (s < 0 && p >= f.stop))) flags.push([f.symbol, `giá đã chạm mức cắt lỗ ${px(f.stop)}`]);
    if (s > 0 && r.ts === -1) flags.push([f.symbol, `đang Long nhưng xu hướng ngày đã giảm`]);
    if (s < 0 && r.ts === 1) flags.push([f.symbol, `đang Short ngược xu hướng tăng ngày`]);
    if (s > 0 && (r.cr || []).includes("long_crowded")) flags.push([f.symbol, `Long trong lúc Long quá đông – funding ${f8s(r.f8)} ăn mòn lãi`]);
    return { f, i, r, p, s, n, pnl, pnl0, margin, roe, liq, lqx, dist, fd, B, bQ, feeIn, fund, toSl, slD, pp: isNum(p) ? s * (p / f.entry - 1) * 100 : null };
  });
  const cash = Number(PF.cash || 0), eq = spotV + cash + futMargin + futPnl;
  const wl = [...WL.set].filter((k) => BYK[k]);
  // 📈 lịch sử tổng tài sản: Binance thật (máy chủ đọc mỗi giờ, 60 ngày) – không có thì dùng mốc mỗi ngày trang này tự ghi khi anh mở Danh mục
  const vd = vnToday();
  if (eq > 0) {
    const pk = Math.max(PF.peak || 0, eq), eh = PF.eqh || [], last = eh[eh.length - 1];
    const newDay = !last || last[0] !== vd, moved = last && Math.abs(last[1] - eq) / eq > 0.002;
    if (newDay || moved) PF.eqh = [...eh.filter((x) => x[0] !== vd), [vd, +eq.toFixed(2)]].slice(-400);
    if (pk !== PF.peak || Math.abs((PF.eq || 0) - eq) / eq > 0.01 || newDay || moved) { PF.peak = pk; PF.eq = eq; pfSave(); }
  }
  const EH = BW?.__h?.length > 2 ? BW.__h.map(([m, v]) => [m * 60000, v]) : (PF.eqh || []).map(([d, v]) => [Date.parse(d + "T12:00:00+07:00"), v]);
  const chgOf = (ms) => { if (EH.length < 2) return null; const last = EH[EH.length - 1], ref = EH.find((q) => q[0] >= last[0] - ms) || EH[0]; return ref !== last && ref[1] > 0 ? [last[1] - ref[1], (last[1] / ref[1] - 1) * 100] : null; };
  const c24 = chgOf(864e5), c7 = chgOf(7 * 864e5);
  const light = govLight(), pcap = GOV.portLev[light], eff = eq > 0 ? Math.abs(netDelta) / eq : 0, dd = govDD();
  if (eq > 0 && eff > pcap) flags.unshift(["", `🚫 Tổng vị thế ròng x${nf(eff, 2)} tài sản VƯỢT mức hệ thống x${nf(pcap, 1)} (đèn ${LIGHT_VI[light]}). Giảm khoảng ${usd(Math.abs(netDelta) - pcap * eq)} vị thế (bán bớt spot/đóng bớt Long, hoặc mở Short phòng hộ).`]);
  if (eq > 0 && futMargin > GOV.marginMax * eq) flags.unshift(["", `🚫 Tổng ký quỹ ${usd(futMargin)} (${nf(futMargin / eq * 100, 0)}% tài sản) vượt mức 50% – đóng bớt vị thế futures.`]);
  if (PF.futures.length > GOV.maxPos) flags.unshift(["", `🚫 Đang có ${PF.futures.length} vị thế futures, hệ thống chỉ cho tối đa ${GOV.maxPos}.`]);
  const gS = levGov({ k: "BTC", mc: 2e12, atr: BYK.BTC?.atr }, "long", "d", null), gI = levGov({ k: "BTC", mc: 2e12, atr: BYK.BTC?.atr }, "long", "h4", null);
  const sg$ = (x) => `${nz(x, 2) > 0 ? "+" : ""}${usd2(x)}`;
  const upnl = spPnl + futPnlD;
  // ---------------------------------------------------------------- (1) TỔNG QUAN
  const chip = (lab, c) => (c ? `<span class="pf-cg ${cls(c[0])}"><small>${lab}</small><b>${sg$(c[0])}</b><i>${pct(c[1], 2)}</i></span>` : "");
  const dep = PF.depVnd > 0 ? [eq * fx - PF.depVnd, (eq * fx / PF.depVnd - 1) * 100] : null;
  const RG = [["1d", "24 giờ", 864e5], ["7d", "7 ngày", 7 * 864e5], ["30d", "30 ngày", 30 * 864e5], ["all", "Tất cả", 0]];
  let rg = lsGet("pfrg", "7d"); if (!RG.some((x) => x[0] === rg)) rg = "7d";
  // 📈 tổng tài sản + (Pro) đường "nếu chỉ giữ BTC" cùng số vốn đầu khoảng + biểu đồ sụt từ đỉnh
  let btcOn = lsGet("pfbtc", "1") === "1";
  const btcAt = (B, t) => { if (!B?.length || t < B[0][0]) return null; let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m][0] <= t) lo = m; else hi = m - 1; } return B[lo][1]; };
  const eqChart = () => { const R = RG.find((x) => x[0] === rg), last = EH[EH.length - 1]?.[0] || 0, H = R[2] ? EH.filter((q) => q[0] >= last - R[2]) : EH;
    if (H.length <= 2) return `<p class="faint pf-cap">Cần thêm vài mốc để vẽ diễn biến${BW ? " (máy chủ ghi mỗi giờ)" : " – trang tự ghi 1 mốc mỗi ngày anh mở Danh mục"}.</p>`;
    const xl = (t) => new Date(t).toLocaleString(LOC, R[2] && R[2] <= 864e5 ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit" });
    const S = [{ name: "Tổng tài sản", color: css("--brand"), width: 2, pts: H.map(([t, v]) => ({ x: xl(t), y: v })) }];
    let note = "";
    if (proX && btcOn) { const O = window.__pfBtc, B = O ? (H[0][0] >= (O.k1?.[0]?.[0] ?? Infinity) ? O.k1 : O.k4 || O.k1) : null, b0 = btcAt(B, H[0][0]);
      if (b0) { S.push({ name: "Nếu chỉ giữ BTC", color: css("--ink-3"), width: 1.5, dash: "4 3", pts: H.map(([t]) => { const b = btcAt(B, t); return { x: xl(t), y: b ? H[0][1] * b / b0 : null }; }) });
        const bl = btcAt(B, H[H.length - 1][0]), me = (H[H.length - 1][1] / H[0][1] - 1) * 100, bt = bl ? (bl / b0 - 1) * 100 : null;
        if (isNum(bt)) note = `<p class="pf-cap pf-vs">Khoảng này: tài sản <b class="${cls(me)}">${pct(me, 1)}</b> · BTC <b class="${cls(bt)}">${pct(bt, 1)}</b> → ${me >= bt ? `<b class="up">hơn BTC ${nf(me - bt, 1)} điểm %</b>` : `<b class="down">kém BTC ${nf(bt - me, 1)} điểm %</b>`} <small class="faint">(gồm cả tiền nạp / rút nếu có)</small></p>`; }
      else note = `<p class="faint pf-cap">Đang lấy giá BTC…</p>`; }
    let dd = "";
    if (proX) { let pk = -Infinity, mdd = 0; const D = H.map(([t, v]) => { pk = Math.max(pk, v); const d = pk > 0 ? (v / pk - 1) * 100 : 0; mdd = Math.min(mdd, d); return { x: xl(t), y: d }; });
      dd = `<div class="pf-dd"><p class="sbh">Sụt từ đỉnh <small class="faint">· sâu nhất trong khoảng <b class="${mdd < -0.05 ? "down" : ""}">${pct(mdd, 1)}</b> · hiện tại ${pct(D[D.length - 1].y, 1)}</small></p>${lineSvg([{ color: css("--down"), width: 1.5, pts: D }], { h: 64, dec: 1, max: 0 })}</div>`; }
    return lineSvg(S, { h: 150, dec: 2, cur: true, legKey: "pfeq" }) + note + dd; };
  const mix = [["Spot", spotV, "var(--brand)"], ["Tiền mặt", cash, "var(--ink-3)"], ["Futures", futMargin + futPnl, "var(--ref,#d9a400)"]].filter((x) => x[1] > 0);
  const kp = (lab, v, c, sub) => `<div class="pf-k"><dt>${lab}</dt><dd class="${c || ""}">${v}</dd>${sub ? `<small>${sub}</small>` : ""}</div>`;
  // 🔗 ô số liệu bấm được: tới đúng phần giải thích / nguồn của con số (cùng trang: cuộn tới; trang khác: kèm nút quay lại)
  const lk = (html, href, hl, tip) => html.replace(/^<div class="([^"]+)"/, `<a class="$1 kl" href="${href}"${hl ? ` data-hl="${hl}"` : ""}${href !== "#" ? " data-back" : ""}${tip ? ` title="${esc(tip)}"` : ""}`).replace(/<\/div>$/, "</a>");
  const hero = `<section class="panel pf-hero">
    <div class="pf-h1"><div class="pf-tot"><small title="Dữ liệu riêng · lưu trên tài khoản">Tổng tài sản (ước) · dữ liệu riêng</small><b data-pftot data-base="${cash + futMargin}" data-fx="${fx}">${usd2(eq)}</b><span data-pftv>≈ ${vndF(eq * fx)}</span></div>
      <div class="pf-cgs">${chip("24 giờ", c24)}${chip("7 ngày", c7)}${dep ? `<span class="pf-cg ${cls(dep[0])}"><small>so với đã nạp</small><b>${dep[0] >= 0 ? "+" : ""}${vndF(dep[0])}</b><i>${pct(dep[1], 1)}</i></span>` : ""}</div></div>
    ${EH.length > 2 ? `<div class="pf-eq" data-hl="pfeq"><div class="pf-eqh"><div class="bseg pf-rg" role="tablist" aria-label="Khoảng thời gian">${RG.map(([k, t]) => `<button type="button" role="tab" data-pfrg="${k}" class="${k === rg ? "on" : ""}" aria-selected="${k === rg}">${t}</button>`).join("")}</div>
      ${proX ? `<div class="bseg pf-tg"><button type="button" class="${btcOn ? "on" : ""}" id="pfBtc" aria-pressed="${btcOn}" title="Vẽ thêm đường: cùng số vốn đầu khoảng nhưng chỉ giữ BTC">So với BTC</button></div>` : `<span class="acp-lock pf-lk" title="${esc(featName("pf_pro"))}">🔒 So với BTC & mức sụt · Pro</span>`}</div><div id="pfEqC">${eqChart()}</div></div>` : ""}
    ${eq > 0 ? `<div class="pf-mx" aria-label="Cơ cấu tài sản"><div class="mx-b">${mix.map(([t, v, c]) => `<i style="flex:${v};background:${c}"></i>`).join("")}</div><div class="mx-l">${mix.map(([t, v, c]) => `<span><i style="background:${c}"></i>${t} <b>${nf(v / eq * 100, 0)}%</b> <small>${usd2(v)}</small></span>`).join("")}</div></div>` : ""}
    <dl class="pf-kp">
      ${lk(kp(NET ? "Lời/lỗ đang mở · sau phí" : "Lời/lỗ đang mở", PF.holdings.length || PF.futures.length ? sg$(upnl) : "—", cls(upnl), [spotC ? `spot ${sg$(spPnl)}` : "", PF.futures.length ? `futures ${sg$(futPnlD)}` : ""].filter(Boolean).join(" · ") || "chưa có vị thế").replace('<div class="pf-k">', `<div class="pf-k"${PF.holdings.length || PF.futures.length ? ` data-pfsum data-spc="${spotC ? 1 : ""}" data-fu="${PF.futures.length ? 1 : ""}"` : ""}>`), "#", "pfpos", "Xem từng vị thế")}
      ${lk(kp("Tiền mặt", usd2(cash), "", eq > 0 ? `${nf(cash / eq * 100, 0)}% tài sản · sẵn để vào lệnh` : "stablecoin trên sàn"), BW ? "#/bot/binance" : "#", BW ? "" : "pfman", BW ? "Số dư từng ví ở Tài khoản Binance" : "Sửa tiền mặt")}
      ${lk(kp("Phơi nhiễm ròng", `${netDelta < -0.005 ? "-" : ""}${usd2(Math.abs(netDelta))}`, "", `x${nf(eff, 2)} tài sản${lgN || shN ? ` · Long ${usd(lgN + spotV)} · Short ${usd(shN)}` : ""}`), "#", "pfmix", "Phơi nhiễm theo từng coin & kịch bản")}
      ${PF.futures.length ? lk(kp("Funding mỗi ngày", sg$(fundDay), cls(fundDay), "dương = nhận · âm = trả"), "#/futures", "", "Funding toàn thị trường ở Phái sinh & funding") : kp("Spot", usd2(spotV), "", spotC ? `đã bỏ ra ${usd2(spotC)}` : `${PF.holdings.length} coin`)}
    </dl>
    ${BW ? `<div class="pf-sync"><span class="pf-sync-t"><i class="pf-dot${Date.now() - Date.parse(BW.at + "Z") > 20 * 60e3 ? " old" : ""}"></i><b>Binance thật</b> <small>≈ $${nf(BW.total, 2)} · số dư lúc ${new Date(BW.at + "Z").toLocaleString(LOC, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}${PF.syncAt ? ` · đã cập nhật ${new Date(PF.syncAt).toLocaleString(LOC, { hour: "2-digit", minute: "2-digit" })}` : " · chưa đồng bộ"}</small></span>
      <label class="pf-auto" title="Mỗi lần mở Danh mục, tự lấy số dư mới nhất (máy chủ đọc 5 phút/lần) – giữ giá vốn đã nhập, xoá coin không còn trên Binance"><input type="checkbox" id="pfAuto"${PF.autoSync ? " checked" : ""}> Tự cập nhật</label><button class="btn sm" id="pfSync">🔄 Cập nhật</button></div>` : ""}</section>`;
  // ---------------------------------------------------------------- (2) VỊ THẾ – thẻ gọn (điện thoại không phải kéo ngang bảng 10 cột)
  const cell = (lab, v, sub) => `<div><small>${lab}</small><b>${v}</b>${sub ? `<i>${sub}</i>` : ""}</div>`;
  // thuộc tính cho giá trực tiếp (pfLive): giá, giá trị, lời/lỗ – kèm số lúc vẽ (u0 / v0) để tổng vẫn đúng khi 1 mã chưa có giá trực tiếp
  const lvA = (id, o) => Object.entries({ "data-pl": id, ...o }).map(([k, v]) => ` ${k}="${esc(String(v))}"`).join("");
  const fId = (f) => ((BYK[f.symbol]?.bfm || 1) === 1 ? f.symbol + ":F" : ""), sId = (h) => (BYK[h.symbol]?.sp === h.symbol + "USDT" ? h.symbol + ":S" : "");
  const fPl = (x) => lvA(fId(x.f), { "data-k": "f", "data-e": x.f.entry, "data-q": x.f.qty, "data-sd": x.s, "data-mg": x.margin, "data-fx": NET ? x.feeIn - x.fund : 0, "data-fr": NET ? FEE1 : 0, "data-u0": isNum(x.pnl0) ? x.pnl0 : 0, "data-d0": isNum(x.pnl) ? x.pnl : 0 });
  const sPl = (x) => lvA(sId(x.h), { "data-k": "s", "data-e": x.h.cost || 0, "data-q": x.h.qty, "data-sd": 1, "data-fx": NET ? x.h.qty * (x.h.cost || 0) * FEE_S : 0, "data-fr": NET ? FEE_S : 0, "data-v0": isNum(x.v) ? x.v : 0, "data-d0": isNum(x.pnlD) ? x.pnlD : 0, "data-vnd": isNum(x.h.vnd) ? x.h.vnd : "", "data-fxr": fx });
  const pxSp = (id, v) => (id ? `<span data-lx="${esc(id)}">${px(v)}</span>` : px(v));
  const srcTag = (x) => { if (!x.B) return ""; const o = x.B[0], more = x.B.length > 1 ? ` +${x.B.length - 1}` : "", part = x.bQ > 0 && x.bQ < x.f.qty * 0.98;      // vị thế lớn hơn phần bot giữ → có cả lệnh tay cùng mã
    return `<div class="pc-src"><span>${o.ic} <b>${esc(o.t)}</b>${more}${o.man ? "" : ` <small>· Bot Phản Xạ${part ? ` · bot giữ ${qty(x.bQ)} / ${qty(x.f.qty)}, phần còn lại là lệnh tay` : ""}</small>`}</span><a href="#/bot/scalp" class="pc-go">Xem ở Bot Phản Xạ →</a></div>`; };
  const fSub = (x) => (isNum(x.pp) ? `${pct(x.pp, 1)} giá · ${pct(x.roe, 0)} ký quỹ` : "");
  const sSub = (x) => `${x.h.cost && isNum(x.p) ? pct((x.p / x.h.cost - 1) * 100, 1) : ""}${isNum(x.v) && isNum(x.h.vnd) ? ` · ${x.v * fx - x.h.vnd >= 0 ? "+" : ""}${vndF(x.v * fx - x.h.vnd)}` : ""}`;
  const fCard = (x) => { const { f, i, p, s, n, pnl, margin, liq, lqx, dist, fd } = x, over = (f.lev || 1) > (f._cap || 99);
    const lw = isNum(dist) ? Math.max(3, Math.min(100, dist / 50 * 100)) : 0, lc = !isNum(dist) ? "" : dist < 15 ? "b" : dist < 30 ? "w" : "g";
    return `<article class="pf-pc" data-k="fut" data-hl="fut:${esc(f.symbol)}"><header class="pc-h"><span class="pc-c">${coinLink(f.symbol, "/fut")}<span class="pill ${s > 0 ? "buy" : "sell"}">${s > 0 ? "Long" : "Short"} x${nf(f.lev, 0)}</span>${over ? `<span class="pill sell" title="Vượt mức hệ thống cho phép">tối đa x${f._cap}</span>` : ""}</span>
      <span class="pc-sp" data-pfsp="${esc((BYK[f.symbol]?.bf || f.symbol + "USDT"))}|F" hidden></span>
      <span class="pc-pnl ${cls(pnl)}"${fPl(x)}><b>${isNum(pnl) ? sg$(pnl) : "—"}</b><small>${fSub(x)}</small></span></header>
      <div class="pc-g">${cell("Giá hiện tại", pxSp(fId(f), p), `vào ${px(f.entry)}`)}${cell("Khối lượng", `<span data-lv="${esc(fId(f))}" data-q="${f.qty}">${usd2(n)}</span>`, `ký quỹ ${usd2(margin)} · ${qty(f.qty)} ${esc(f.symbol)}`)}${cell("Cắt lỗ", f.stop ? px(f.stop) : `<span class="faint">chưa đặt</span>`, f.stop && isNum(x.slD) ? (x.slD > 0 ? `cách ${nf(x.slD, 1)}% · ${sg$(x.toSl)}` : `<span class="down">đã vượt cắt lỗ</span>`) : "")}${cell("Funding", fd != null ? `<span class="${cls(+fd.toFixed(2))}">${sg$(fd)}</span>` : "—", fd != null ? "mỗi ngày" : "")}</div>
      ${srcTag(x)}
      ${lqx && !liq ? `<div class="pc-lq g" title="Binance báo giá thanh lý = 0: ví đủ ký quỹ cho vị thế này"><span>Thanh lý: không có <small class="lq-src">Binance · ${lqx === "iso" ? "ký quỹ riêng" : "ký quỹ chung"}</small></span><i><b style="width:100%"></b></i><span></span></div>`
        : liq ? `<div class="pc-lq ${lc}" title="${lqx ? `Giá thanh lý Binance báo (máy chủ đọc 5 phút/lần) – ${lqx === "iso" ? "ký quỹ riêng: chỉ tính ký quỹ của lệnh này" : "ký quỹ chung: tính cả số dư ví và lời/lỗ các lệnh khác, nên thay đổi theo các lệnh đó"}` : "Ước tính theo giá vào và đòn bẩy (coi như ký quỹ riêng, mức duy trì 0,5%) – chưa có số Binance cho vị thế này"}"><span>Thanh lý ${lqx ? "" : "≈ "}${px(liq)} <small class="lq-src">${lqx ? `Binance · ${lqx === "iso" ? "ký quỹ riêng" : "ký quỹ chung"}` : "ước tính"}</small></span><i><b style="width:${lw.toFixed(0)}%"></b></i><span>${isNum(dist) ? `cách ${nf(dist, 1)}%` : ""}</span></div>` : ""}
      <footer class="pc-a"><button class="btn sm" data-slf="${i}">${f.stop ? "Sửa cắt lỗ" : "Đặt cắt lỗ"}</button><button class="btn sm" data-cf="${i}">Đóng & ghi sổ</button><button class="btn sm" data-df="${i}" title="Xoá dòng (nhập nhầm)">Xoá</button></footer></article>`; };
  const sCard = (x) => { const { h, i, r, p, v, pnlD, inv, invV } = x;
    return `<article class="pf-pc" data-k="spot" data-hl="spot:${esc(h.symbol)}"><header class="pc-h"><span class="pc-c">${coinLink(h.symbol)}<span class="pill">Spot</span></span>
      ${r.sp ? `<span class="pc-sp" data-pfsp="${esc(r.sp)}|S" hidden></span>` : ""}
      <span class="pc-pnl ${cls(pnlD)}"${sPl(x)}><b>${isNum(pnlD) ? sg$(pnlD) : "—"}</b><small>${sSub(x)}</small></span></header>
      <div class="pc-g">${cell("Giá trị", `<span data-lv="${esc(sId(h))}" data-q="${h.qty}">${usd2(v)}</span>`, isNum(v) ? `≈ ${vndF(v * fx)}` : "")}${cell("Giá hiện tại", pxSp(sId(h), p), h.cost ? `vốn ${px(h.cost)}` : "")}${cell("Đã bỏ ra", usd2(inv), vndF(invV))}${cell("Tỷ trọng", eq > 0 && isNum(v) ? nf(v / eq * 100, 1) + "%" : "—", `${qty(h.qty)} ${esc(h.symbol)}`)}</div>
      <div class="pc-t">${tsPill(r.ts, r.td)} ${vdPill(r.vd)}${h.stop ? `<small>Cắt lỗ <b>${px(h.stop)}</b>${isNum(x.slD) ? (x.slD > 0 ? ` · cách ${nf(x.slD, 1)}% · ${sg$(x.toSl)}` : ` · <span class="down">đã vượt</span>`) : ""}</small>` : ""}${h.how ? `<small class="faint">${esc(h.how)}</small>` : ""}</div>
      <footer class="pc-a"><button class="btn sm" data-eh="${i}" title="Sửa số lượng / vốn">Sửa</button><button class="btn sm" data-sls="${i}"><span class="l">${h.stop ? "Sửa cắt lỗ" : "Đặt cắt lỗ"}</span><span class="s">Cắt lỗ</span></button><button class="btn sm" data-ch="${i}"><span class="l">Bán hết & ghi sổ</span><span class="s">Bán hết</span></button><button class="btn sm" data-dh="${i}" title="Xoá dòng (nhập nhầm)">Xoá</button></footer></article>`; };
  // ⇅ sắp xếp + kiểu xem (thẻ / bảng gọn trên máy tính) – nhớ theo máy
  const SORTS = [["def", "Mặc định"], ["pnl", "Lời/lỗ"], ["val", "Giá trị"], ["risk", "Gần cắt lỗ / thanh lý"]];
  let srt = lsGet("pfsort", "def"); if (!SORTS.some((x) => x[0] === srt)) srt = "def";
  const tblOk = innerWidth >= 900, view = tblOk && lsGet("pfview", "card") === "tbl" ? "tbl" : "card";
  const ITEMS = [...FUD.map((x) => ({ k: "fut", x, pnl: x.pnl, val: x.n, rk: Math.min(isNum(x.dist) ? x.dist : 999, isNum(x.slD) ? Math.max(0, x.slD) : 999) })), ...SPD.map((x) => ({ k: "spot", x, pnl: x.pnlD, val: x.v, rk: isNum(x.slD) ? Math.max(0, x.slD) : 999 }))];
  if (srt === "pnl") ITEMS.sort((a, b) => (b.pnl ?? -1e18) - (a.pnl ?? -1e18)); else if (srt === "val") ITEMS.sort((a, b) => (b.val ?? 0) - (a.val ?? 0)); else if (srt === "risk") ITEMS.sort((a, b) => a.rk - b.rk);
  const tRow = (it) => { const x = it.x;
    if (it.k === "fut") { const { f, i, s, p, n, pnl, liq, lqx, dist } = x;
      return `<tr data-k="fut" data-hl="fut:${esc(f.symbol)}"><td class="l">${coinLink(f.symbol, "/fut")} <span class="pill ${s > 0 ? "buy" : "sell"}">${s > 0 ? "Long" : "Short"} x${nf(f.lev, 0)}</span></td><td class="l pf-tsrc">${x.B ? `${x.B[0].ic} ${esc(x.B[0].t)}` : '<span class="faint">—</span>'}</td>
        <td>${pxSp(fId(f), p)}<small>vào ${px(f.entry)}</small></td><td><span data-lv="${esc(fId(f))}" data-q="${f.qty}">${usd2(n)}</span><small>ký quỹ ${usd2(x.margin)}</small></td>
        <td class="pc-pnl ${cls(pnl)}"${fPl(x)}><b>${isNum(pnl) ? sg$(pnl) : "—"}</b><small>${fSub(x)}</small></td>
        <td>${f.stop ? `${px(f.stop)}<small>${isNum(x.slD) ? (x.slD > 0 ? `cách ${nf(x.slD, 1)}%` : "đã vượt") : ""}</small>` : '<span class="faint">chưa đặt</span>'}</td>
        <td>${lqx && !liq ? '<span class="up">không có</span>' : liq ? `${lqx ? "" : "≈ "}${px(liq)}<small class="${isNum(dist) && dist < 15 ? "down" : ""}">${isNum(dist) ? `cách ${nf(dist, 1)}%` : ""}</small>` : "—"}</td>
        <td><span class="pc-sp" data-pfsp="${esc(BYK[f.symbol]?.bf || f.symbol + "USDT")}|F" hidden></span></td>
        <td class="pf-tact"><button type="button" class="btn sm" data-pfm aria-haspopup="menu">Thao tác ▾</button><span hidden><button data-slf="${i}">${f.stop ? "Sửa cắt lỗ" : "Đặt cắt lỗ"}</button><button data-cf="${i}">Đóng & ghi sổ</button><button data-df="${i}">Xoá</button></span></td></tr>`; }
    const { h, i, r, p, v, pnlD } = x;
    return `<tr data-k="spot" data-hl="spot:${esc(h.symbol)}"><td class="l">${coinLink(h.symbol)} <span class="pill">Spot</span></td><td class="l pf-tsrc"><span class="faint">${h.how && /Binance/.test(h.how) ? "Binance" : "—"}</span></td>
      <td>${pxSp(sId(h), p)}<small>${h.cost ? `vốn ${px(h.cost)}` : ""}</small></td><td><span data-lv="${esc(sId(h))}" data-q="${h.qty}">${usd2(v)}</span><small>${eq > 0 && isNum(v) ? nf(v / eq * 100, 1) + "% tài sản" : ""}</small></td>
      <td class="pc-pnl ${cls(pnlD)}"${sPl(x)}><b>${isNum(pnlD) ? sg$(pnlD) : "—"}</b><small>${sSub(x)}</small></td>
      <td>${h.stop ? `${px(h.stop)}<small>${isNum(x.slD) ? (x.slD > 0 ? `cách ${nf(x.slD, 1)}%` : "đã vượt") : ""}</small>` : '<span class="faint">chưa đặt</span>'}</td><td><span class="faint">—</span></td>
      <td>${r.sp ? `<span class="pc-sp" data-pfsp="${esc(r.sp)}|S" hidden></span>` : ""}</td>
      <td class="pf-tact"><button type="button" class="btn sm" data-pfm aria-haspopup="menu">Thao tác ▾</button><span hidden><button data-eh="${i}">Sửa số lượng / vốn</button><button data-sls="${i}">${h.stop ? "Sửa cắt lỗ" : "Đặt cắt lỗ"}</button><button data-ch="${i}">Bán hết & ghi sổ</button><button data-dh="${i}">Xoá</button></span></td></tr>`; };
  let pf0 = lsGet("pfpos", "all"); if (!["all", "fut", "spot"].includes(pf0)) pf0 = "all";
  const nPos = PF.holdings.length + PF.futures.length, both = PF.holdings.length && PF.futures.length;
  const ctl = nPos ? `<div class="pf-ctl">${both ? `<div class="bseg pf-pf" role="tablist" aria-label="Loại vị thế">${[["all", `Tất cả ${nPos}`], ["fut", `Futures ${PF.futures.length}`], ["spot", `Spot ${PF.holdings.length}`]].map(([k, t]) => `<button type="button" role="tab" data-pfpos="${k}" class="${k === pf0 ? "on" : ""}" aria-selected="${k === pf0}">${t}</button>`).join("")}</div>` : ""}
      <i class="pf-sp1"></i>
      <div class="bseg pf-net" role="tablist" aria-label="Cách tính lời/lỗ" title="Như Binance: chưa trừ phí · Sau phí: trừ phí vào + phí ra ước tính, cộng/trừ funding đã nhận/trả (như Sổ lệnh)">${[["bn", "Như Binance"], ["net", "Sau phí"]].map(([k, t]) => `<button type="button" role="tab" data-pfnet="${k}" class="${(NET ? "net" : "bn") === k ? "on" : ""}" aria-selected="${(NET ? "net" : "bn") === k}">${t}</button>`).join("")}</div>
      <button type="button" class="ddb pf-sortb" id="pfSort" aria-haspopup="menu">⇅ ${esc(SORTS.find((x) => x[0] === srt)[1])} ▾</button>
      ${tblOk ? `<div class="bseg pf-view" role="tablist" aria-label="Kiểu xem">${[["card", "Thẻ"], ["tbl", "Bảng"]].map(([k, t]) => `<button type="button" role="tab" data-pfview="${k}" class="${view === k ? "on" : ""}" aria-selected="${view === k}">${t}</button>`).join("")}</div>` : ""}</div>` : "";
  const posBody = view === "tbl"
    ? `<div class="tw pf-tw pf-pl" data-f="${both ? pf0 : "all"}"><table class="pf-tbl"><thead><tr><th class="l">Coin</th><th class="l">Nguồn</th><th>Giá</th><th>Giá trị</th><th>Lời/lỗ</th><th>Cắt lỗ</th><th>Thanh lý</th><th>24 giờ</th><th>Thao tác</th></tr></thead><tbody>${ITEMS.map(tRow).join("")}</tbody></table></div>`
    : `<div class="pf-pl" data-f="${both ? pf0 : "all"}">${ITEMS.map((it) => (it.k === "fut" ? fCard(it.x) : sCard(it.x))).join("")}</div>`;
  const posPanel = panel("Vị thế đang giữ", nPos ? `${ctl}${posBody}${NET ? `<p class="faint pf-cap">Sau phí: trừ phí vào + phí ra ước tính (futures ${nf(FEE1 * 100, 2)}%, spot ${nf(FEE_S * 100, 1)}%/lượt)${Object.keys(BOTP).length ? ", lệnh bot dùng phí & funding thật bot đã ghi" : ""}; lệnh không qua bot chưa gồm funding.</p>` : ""}<div id="pfHist"></div>`
    : `<div class="pf-empty"><p>Chưa có vị thế nào.</p><p class="faint">${BW ? `Bấm <b>🔄 Cập nhật</b> ở trên để lấy vị thế từ Binance thật, hoặc ` : ""}<a href="#" id="pfManGo">thêm thủ công</a> – hệ thống tính lời/lỗ, rủi ro và nhắc cắt lỗ.</p></div><div id="pfHist"></div>`,
    PF.futures.length ? `${PF.futures.length} futures · ký quỹ ${usd2(futMargin)}` : "").replace("<section ", '<section data-hl="pfpos" ');
  // ---------------------------------------------------------------- (3) PHÂN BỔ THEO COIN + KỊCH BẢN THỊ TRƯỜNG
  const EL = Object.values(EXP).filter((e) => Math.abs(e.net) > 0.005 || e.lg || e.sh).sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  const eMax = Math.max(1e-9, ...EL.map((e) => Math.abs(e.net)));
  const exRows = EL.map((e) => `<div class="pf-xr"><span class="xr-k">${coinLink(e.k)}</span><i class="xr-b"><b class="${e.net >= 0 ? "l" : "s"}" style="width:${Math.max(2, Math.abs(e.net) / eMax * 100).toFixed(1)}%"></b></i><b class="xr-v ${e.net >= 0 ? "" : "down"}">${e.net < 0 ? "-" : ""}${usd2(Math.abs(e.net))}</b><small class="xr-p">${eq > 0 ? nf(Math.abs(e.net) / eq * 100, 1) + "%" : ""}</small>
    <small class="xr-s">${[e.spot ? `spot ${usd2(e.spot)}` : "", e.lg ? `Long ${usd2(e.lg)}` : "", e.sh ? `Short ${usd2(e.sh)}` : ""].filter(Boolean).join(" · ")}</small></div>`).join("");
  // lời/lỗ nếu MỌI coin cùng đi m (crypto thường đi cùng nhau) – futures lỗ tối đa bằng ký quỹ (bị thanh lý)
  const shock = (m, only) => EL.filter((e) => !only || e.k === only).reduce((a, e) => a + e.spot * m + e.fut.reduce((b, q) => b + Math.max(-q.margin, q.s * q.n * m), 0), 0);
  const MV = [-0.2, -0.1, 0.1, 0.2];
  const liqL = FUD.filter((x) => x.s > 0 && isNum(x.dist)).sort((a, b) => a.dist - b.dist)[0], liqS = FUD.filter((x) => x.s < 0 && isNum(x.dist)).sort((a, b) => a.dist - b.dist)[0];
  const pro = can("futures");
  const stress = `<div class="pf-st">${MV.map((m) => { const v = shock(m); return `<div class="${cls(v)}"><small>Thị trường ${m > 0 ? "+" : ""}${nf(m * 100, 0)}%</small><b>${sg$(v)}</b><i>${eq > 0 ? pct(v / eq * 100, 1) : ""} tài sản</i></div>`; }).join("")}</div>
    ${liqL || liqS ? `<p class="pf-cap">${liqL ? `Long gần thanh lý nhất: <b>${esc(liqL.f.symbol)}</b> nếu giá <b class="down">giảm ${nf(liqL.dist, 0)}%</b>` : ""}${liqL && liqS ? " · " : ""}${liqS ? `Short gần thanh lý nhất: <b>${esc(liqS.f.symbol)}</b> nếu giá <b class="down">tăng ${nf(liqS.dist, 0)}%</b>` : ""}</p>` : ""}
    ${EL.length > 1 ? (pro ? `<div class="tw pf-sttw"><table class="pf-stt"><thead><tr><th class="l">Coin</th>${MV.map((m) => `<th>${m > 0 ? "+" : ""}${nf(m * 100, 0)}%</th>`).join("")}</tr></thead><tbody>${EL.map((e) => `<tr><td class="l"><b>${esc(e.k)}</b></td>${MV.map((m) => { const v = shock(m, e.k); return `<td class="${cls(v)}">${nz(v, 2) > 0 ? "+" : ""}${Math.abs(v) >= 10 ? usd(v) : usd2(v)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<p class="pf-cap acp-lock">🔒 Kịch bản theo từng coin – gói Pro</p>`) : ""}`;
  const mixPanel = EL.length ? panel("📊 Phân bổ & kịch bản", `<div class="pf-g2"><div><p class="sbh">Phơi nhiễm theo coin <small class="faint">· spot + Long − Short</small></p><div class="pf-xl">${exRows}</div></div>
      <div><p class="sbh">Nếu thị trường cùng biến động</p>${stress}</div></div>
      <p class="faint pf-cap">Ước tính tuyến tính: mọi coin cùng đi 1 mức (crypto thường đi cùng nhau, altcoin hay biến động mạnh hơn BTC); vị thế futures lỗ tối đa bằng ký quỹ. Dữ kiện để tự đánh giá, không phải lời khuyên.</p>`, `${EL.length} coin`).replace("<section ", '<section data-hl="pfmix" ') : "";
  // ---------------------------------------------------------------- (4) KIỂM SOÁT RỦI RO – 4 thanh đo + 3 giới hạn thay cho 12 ô số
  const meter = (lab, v, now, max, sub) => { const r = max > 0 ? now / max : 0, c = r >= 1 ? "b" : r >= 0.7 ? "w" : "g";
    return `<div class="rk-r"><span class="rk-l">${lab}</span><b class="rk-v ${c === "b" ? "down" : ""}">${v}</b><i class="rk-b ${c}"><b style="width:${Math.max(1.5, Math.min(100, r * 100)).toFixed(1)}%"></b></i><small>${sub}</small></div>`; };
  const st = RISK?.halt ? ["Dừng mở lệnh", "sell"] : (RISK?.half || []).length ? ["Đang giảm rủi ro", "warn"] : ["Bình thường", "buy"];
  const lim = (lab, v, c, rule) => `<div class="rk-s ${c}"><small>${lab}</small><b>${v}</b><i>${rule}</i></div>`;
  // 🎯 nếu MỌI vị thế chạm cắt lỗ đã đặt: mất thêm bao nhiêu từ giá hiện tại (Pro) + vị thế chưa có cắt lỗ
  const WS = [...FUD.filter((x) => x.f.stop).map((x) => x.toSl), ...SPD.filter((x) => x.h.stop).map((x) => x.toSl)].filter(isNum), slSum = WS.reduce((a, v) => a + v, 0);
  const noSl = [...FUD.filter((x) => !x.f.stop).map((x) => ({ k: x.f.symbol, a: `data-slf="${x.i}"`, v: x.n, why: x.B && !x.B[0].man ? x.B[0].t : "" })), ...SPD.filter((x) => !x.h.stop).map((x) => ({ k: x.h.symbol, a: `data-sls="${x.i}"`, v: x.v, why: "" }))];
  const slBox = !nPos ? "" : !proX ? `<p class="pf-cap acp-lock" title="${esc(featName("pf_pro"))}">🔒 Nếu chạm hết cắt lỗ thì mất bao nhiêu – gói Pro</p>`
    : `<div class="rk-sl"><div class="rk-slh"><span>Nếu chạm hết cắt lỗ đã đặt</span><b class="${WS.length ? cls(slSum) : ""}">${WS.length ? sg$(slSum) : "—"}</b><small>${WS.length ? `${eq > 0 ? pct(slSum / eq * 100, 1) + " tài sản · " : ""}${WS.length}/${nPos} vị thế có cắt lỗ · tính từ giá hiện tại, gồm phí ra` : "chưa vị thế nào có cắt lỗ"}</small></div>
      ${noSl.length ? `<div class="rk-nsl"><small>Chưa đặt cắt lỗ <b>${noSl.length}</b> vị thế · ${usd2(noSl.reduce((a, x) => a + (x.v || 0), 0))} – lỗ không có điểm dừng${FUD.some((x) => !x.f.stop) ? " (futures: tới khi thanh lý)" : ""}:</small><div class="rk-nl">${noSl.map((x) => `<button type="button" class="btn sm" ${x.a} title="${x.why ? esc(`${x.why}: phương pháp này không dùng cắt lỗ`) : "Ghi mức cắt lỗ để theo dõi"}">Đặt cắt lỗ ${esc(x.k)}${x.why ? " · bot" : ""}</button>`).join("")}</div></div>` : ""}</div>`;
  const govBox = panel("🛡️ Kiểm soát rủi ro", `<div class="rk-top"><span class="pill ${st[1]}">${st[0]}</span><a href="#/" data-hl="light" data-back class="rk-lt" title="Vì sao đèn ${LIGHT_VI[light] || ""} – trang Tổng quan">Đèn thị trường <b class="${light === "green" ? "up" : light === "red" ? "down" : "ref"}">${LIGHT_VI[light] || "—"}</b> ›</a><span>Rủi ro mỗi lệnh <b>${nf(gS.risk, 2)}% vốn</b></span><span>Đòn bẩy tối đa <b>x${gS.cap}</b> swing · <b>x${gI.cap}</b> lướt</span></div>
      <div class="rk-m">${lk(meter("Đòn bẩy ròng", `x${nf(eff, 2)}`, eff, pcap, `tối đa x${nf(pcap, 1)} khi đèn ${LIGHT_VI[light] || ""}`), "#", "pfmix", "Phơi nhiễm theo từng coin")}${lk(meter("Ký quỹ futures", `${nf(eq > 0 ? futMargin / eq * 100 : 0, 0)}%`, eq > 0 ? futMargin / eq : 0, GOV.marginMax, `tối đa ${nf(GOV.marginMax * 100, 0)}% tài sản`), "#", "pfpos", "Ký quỹ từng vị thế")}
        ${lk(meter("Số vị thế futures", `${PF.futures.length}`, PF.futures.length, GOV.maxPos, `tối đa ${GOV.maxPos}`), "#", "pfpos", "Xem các vị thế")}${lk(meter("Sụt từ đỉnh tài sản", pct(-dd, 1), dd, 20, dd >= 20 ? "≥ 20%: khoá đòn bẩy, rủi ro còn 1/4" : dd >= 10 ? "≥ 10%: tối đa x2, rủi ro giảm 1/2" : "10% → giảm đòn bẩy · 20% → khoá"), "#", "pfeq", "Diễn biến tài sản")}</div>
      <div class="rk-ss">${[lim("Hôm nay", RISK ? pct(RISK.day_pct, 2) : "—", RISK?.day_pct <= -3 ? "down" : cls(RISK?.day_pct), "−3% → ngừng mở lệnh"), lim("Tuần này", RISK ? pct(RISK.week_pct, 2) : "—", RISK?.week_pct <= -6 ? "down" : cls(RISK?.week_pct), "−6% → rủi ro ½"), lim("Chuỗi thua", RISK ? `${RISK.streak}/3` : "—", RISK?.streak >= 3 ? "down" : "", "3 lệnh → rủi ro ½ trong 24h")].map((h) => { const jr = (PF.journal || []).length || (LV?.hist || []).length; return lk(h, "#", jr ? "pfjr" : "pfrules", jr ? "Lệnh đã đóng" : "Luật hệ thống"); }).join("")}</div>
      ${slBox}
      <details class="sc-i" data-hl="pfrules"><summary>Luật hệ thống</summary><div class="sc-ib"><p>Anh không tự nâng được đòn bẩy: mọi phiếu lệnh dùng mức trần này (thêm giới hạn theo biến động, vốn hoá, khoảng cắt lỗ, đám đông). Rủi ro mỗi lệnh anh đặt ${nf(setting("risk", 1), 1)}% (trần 2%), tự giảm khi đèn vàng/đỏ hoặc tài khoản sụt. Vị thế vượt mức bị đánh dấu đỏ và hệ thống nhắc mỗi 15 phút cho tới khi anh giảm.</p><p class="faint">${RISK ? `Máy chủ kiểm tra lúc ${new Date(RISK.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}.` : "Máy chủ chưa kiểm tra – sau lượt 15 phút tới."}</p></div></details>`, "").replace("<section ", '<section data-hl="pfrisk" ');
  // ---------------------------------------------------------------- (5) THÊM / SỬA THỦ CÔNG – gom 3 form vào 1 mục gập (đã đồng bộ Binance thì hiếm khi cần)
  const manOpen = !nPos && !BW;
  const manPanel = `<details class="panel pf-man" id="pfMan" data-hl="pfman"${manOpen ? " open" : ""}><summary><h2>➕ Thêm / sửa thủ công</h2><small class="faint">spot · futures · tiền mặt & tỷ giá</small></summary>
      <div class="pf-add" id="pfAdd"><h4>Spot – nhập theo cách anh nhớ</h4>
        <div class="seg pf-modes" id="hM">${HM.map(([k, t]) => `<button type="button" data-m="${k}" class="${k === lsGet("hmode", "usdt") ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="filters pf-f"><div class="field"><label>Coin</label><input id="hS" list="coinlist" placeholder="BTC" autocomplete="off"></div>
          <div class="field"><label>Số lượng coin đang có <small>(Binance › Ví › Spot)</small></label><input id="hQ" inputmode="decimal" placeholder="vd 0,05"></div>
          <div id="hF" class="pf-mf"></div>
          <label class="chk" title="Bỏ chọn = cộng dồn vào số đã có (mua thêm)"><input type="checkbox" id="hRep"> Ghi đè dòng cũ</label>
          <button class="btn primary" id="hAdd">Lưu</button></div>
        <p id="hPrev" class="pf-prev"></p></div>
      <div class="pf-add"><h4>Futures (perp)</h4><div class="filters"><div class="field"><label>Coin</label><input id="fS" list="coinlist" placeholder="ETH"></div><div class="field"><label>Chiều</label><select id="fSide"><option value="long">Long</option><option value="short">Short</option></select></div>
        <div class="field"><label>Giá vào <small>(Binance › Vị thế › Giá vào)</small></label><input id="fE" inputmode="decimal"></div><div class="field"><label>Đòn bẩy</label><input id="fL" inputmode="decimal" value="3"></div><div class="field"><label>Ký quỹ (USDT)</label><input id="fM" inputmode="decimal" placeholder="vd 100"></div><div class="field"><label>hoặc Số lượng (coin)</label><input id="fQ" inputmode="decimal"></div><div class="field"><label>Cắt lỗ (tuỳ chọn)</label><input id="fSL" type="number" step="any"></div><button class="btn primary" id="fAdd">Thêm vị thế</button></div>
        <p class="faint pf-cap">Giá thanh lý ước tính theo ký quỹ isolated, tỉ lệ duy trì 0,5%; sàn thực tế (cross margin, bậc rủi ro) có thể khác. ${BW ? "Trang này chỉ đọc số dư Binance, không đặt lệnh." : "Hệ thống chỉ theo dõi, không kết nối tài khoản sàn."}</p></div>
      <div class="pf-add"><h4>Tiền mặt & tỷ giá</h4><div class="filters pf-cash"><div class="field"><label>Tiền mặt / stablecoin trên sàn (USDT)</label><input id="pCash" inputmode="decimal" value="${cash || ""}"></div>
        <div class="field"><label>Tổng tiền đã nạp vào sàn (VND) <small>tuỳ chọn</small></label><input id="pDep" inputmode="numeric" placeholder="vd 50.000.000" value="${PF.depVnd ? nf(PF.depVnd, 0) : ""}"></div>
        <div class="field"><label>Tỷ giá USDT/VND <small>${esc(fxSrc)}: ${nf(fx, 0)}</small></label><input id="pFx" inputmode="numeric" placeholder="${nf(fx, 0)}" value="${PF.fx ? nf(PF.fx, 0) : ""}" title="Để trống = tự lấy theo CoinGecko. Nhập giá P2P anh mua thực tế nếu muốn chính xác hơn."></div>
        <button class="btn" id="cSave">Lưu</button></div></div></details>`;
  // ---------------------------------------------------------------- (6) LỆNH ĐÃ ĐÓNG – gộp lệnh anh ghi sổ ở đây + lệnh bot đã đóng trên Binance thật (trước chỉ có lệnh ghi tay → bot đóng cả trăm lệnh mà khung vẫn ghi "chưa có")
  const JB = !LV ? [] : [...(LV.hist || []).filter((h) => (h.env || LV.env || "live") === "live").map((h) => ({ ...h })), ...(Array.isArray(LV.mh) ? LV.mh.filter((h) => (h.env || "live") === "live").map((h) => ({ ...h, strat: "man" })) : [])]
    .filter((h) => isNum(h.pnl) && h.t2).map((h) => { const [ic, nm] = pfBotNm(h); return { k: h.nl > 1 && h.k ? String(h.k).replace(/:F$/, "") : String(h.sym || "").replace(/USDT$/, ""), side: h.side > 0 ? "long" : "short", entry: h.e, exit: h.x, lev: h.lev, pnl: h.pnl, r: null, closed: /Z$|[+-]\d\d:\d\d$/.test(h.t2) ? h.t2 : h.t2 + "Z", src: "bot", ic, nm }; });
  const JA = [...(PF.journal || []).map((j) => ({ ...j, src: "pf" })), ...JB].sort((a, b) => Date.parse(a.closed) - Date.parse(b.closed));
  let jsrc = lsGet("pfjsrc", "all"); if (!["all", "bot", "pf"].includes(jsrc) || !JB.length || !(PF.journal || []).length) jsrc = "all";
  const J = jsrc === "all" ? JA : JA.filter((j) => j.src === jsrc);
  const jPanel = !JA.length ? "" : panel("📒 Lệnh đã đóng", `${JB.length && (PF.journal || []).length ? `<div class="bseg pf-js" role="tablist" aria-label="Nguồn lệnh">${[["all", `Tất cả ${JA.length}`], ["bot", `Bot ${JB.length}`], ["pf", `Ghi tay ${(PF.journal || []).length}`]].map(([k, t]) => `<button type="button" role="tab" data-pfjs="${k}" class="${k === jsrc ? "on" : ""}" aria-selected="${k === jsrc}">${t}</button>`).join("")}</div>` : ""}
    ${(() => { const R = J.slice().reverse(), w = J.filter((j) => j.pnl > 0).length, tot = J.reduce((a, j) => a + (j.pnl || 0), 0), Rr = J.filter((j) => isNum(j.r));
      const best = J.reduce((a, j) => (!a || j.pnl > a.pnl ? j : a), null), worst = J.reduce((a, j) => (!a || j.pnl < a.pnl ? j : a), null);
      const gw = J.filter((j) => j.pnl > 0).reduce((a, j) => a + j.pnl, 0), gl = -J.filter((j) => j.pnl < 0).reduce((a, j) => a + j.pnl, 0);
      let s0 = 0; const cum = J.map((j) => ({ x: new Date(j.closed).toLocaleDateString(LOC, { day: "2-digit", month: "2-digit" }), y: (s0 += j.pnl || 0) }));
      return `${kpis([["Số lệnh", nf(J.length, 0)], ["Thắng", nf(w / J.length * 100, 0) + "%"], ["Tổng lời/lỗ", sg$(tot), cls(tot)], Rr.length ? ["TB mỗi lệnh (R)", nf(Rr.reduce((a, j) => a + j.r, 0) / Rr.length, 2) + "R"] : ["TB mỗi lệnh", sg$(tot / J.length), cls(tot)], ["Hệ số lời/lỗ", gl > 0 ? nf(gw / gl, 2) : gw > 0 ? "∞" : "—", gl > 0 && gw / gl >= 1 ? "up" : gl > 0 ? "down" : ""]])}
      ${J.length > 1 ? lineSvg([{ name: "Lời/lỗ cộng dồn", color: tot >= 0 ? css("--up") : css("--down"), width: 2, pts: cum }], { h: 120, dec: 2, cur: true, hlines: [{ y: 0, tag: 0 }] }) : ""}
      ${best && worst && J.length > 1 ? `<p class="pf-cap">Tốt nhất <b>${esc(best.k)}</b> <span class="up">${sg$(best.pnl)}</span> · tệ nhất <b>${esc(worst.k)}</b> <span class="${cls(worst.pnl)}">${sg$(worst.pnl)}</span></p>` : ""}
      <div class="tw" style="max-height:320px"><table class="rs"><thead><tr><th class="l">Coin</th><th class="l">Nguồn</th><th>Chiều</th><th>Vào</th><th>Ra</th><th>Lời/lỗ</th><th>R</th><th>Đóng lúc</th></tr></thead><tbody>${R.slice(0, 80).map((j) => `<tr><td class="l">${j.k.includes("/") ? `<b>${esc(j.k)}</b>` : coinLink(j.k)}</td><td class="l"><small>${j.src === "bot" ? `${j.ic} ${esc(j.nm)}` : "Ghi tay"}</small></td><td>${j.side === "short" ? '<b class="down">Short</b>' : j.side === "spot" ? "Spot" : '<b class="up">Long</b>'}</td><td>${px(j.entry)}</td><td>${px(j.exit)}</td><td class="${cls(j.pnl)}">${sg$(j.pnl)}</td><td class="${cls(j.r)}">${isNum(j.r) ? nf(j.r, 2) : "—"}</td><td><small>${new Date(j.closed).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small></td></tr>`).join("")}</tbody></table></div>`; })()}
    <p class="faint pf-cap">${JB.length ? "Lệnh bot: lời/lỗ ròng sau phí & funding (tiền thật, ~200 lệnh gần nhất) – chi tiết ở <a href=\"#/bot/days\">Kết quả & sổ lệnh</a>. " : ""}Lệnh ghi tay: bấm "Đóng & ghi sổ" / "Bán hết & ghi sổ" ở vị thế – hệ thống dùng để tính lỗ trong ngày và chuỗi thua.</p>`, `<a href="#/plan/log">✍️ lý do & bài học ở Nhật ký →</a>`).replace("<section ", '<section data-hl="pfjr" ');
  const planA = (PF.plans || []).filter((p) => !p.done), planD = (PF.plans || []).filter((p) => p.done);
  const planPanel = !planA.length ? "" : panel("🧾 Kế hoạch đang chờ", `<div class="rows">${planA.slice(0, 6).map((p) => { const cur = BYK[p.k]?.p, L = p.side !== "short"; return `<div class="kh-mini"><span>${coinLink(p.k, "/plan")} <span class="pill ${L ? "buy" : "sell"}">${p.m === "dca" ? "Spot" : L ? "Long" : "Short"}</span></span><small>vào ${px(p.e)} · cắt lỗ <span class="down">${px(p.s)}</span> · MT1 <span class="up">${px(p.t1)}</span>${isNum(cur) ? ` · giá ${px(cur)}` : ""}</small></div>`; }).join("")}</div><p class="faint">${planA.length > 6 ? `+${planA.length - 6} kế hoạch · ` : ""}<a href="#/plan/saved">Xem trạng thái từng kế hoạch ở Kế hoạch › Đã lưu →</a>${planD.length ? ` · <a href="#/plan/log">${planD.length} kế hoạch đã xong ở Nhật ký</a>` : ""}</p>`, `${planA.length}`);
  // 🧯 BÁO CÁO RỦI RO TỔNG (#/risk – Jason 19/12/2026 "thêm báo cáo rủi ro tổng"): cùng số liệu với Danh mục (vị thế Binance thật + spot + bot), gom thành 1 trang để nhìn rủi ro cả tài khoản
  //    Long / Short · đòn bẩy thực · theo nhóm ngành · theo nguồn (phương pháp bot / lệnh tay) · từng vị thế: cách thanh lý, cách cắt lỗ, mất bao nhiêu nếu chạm · kịch bản thị trường
  if (window.__pfMode === "risk") {
    const srcOf = (x) => (x.B && x.B.length ? `${x.B[0].ic} ${x.B[0].t}` : "✋ Lệnh tay");
    const FU = FUD.filter((x) => isNum(x.n));
    const lossAtSl = (x) => (x.f.stop && isNum(x.toSl) ? x.toSl : null), lossMax = (x) => (x.f.stop ? lossAtSl(x) : -(x.margin || 0) + Math.min(0, x.pnl || 0) * 0);
    const nNo = FU.filter((x) => !x.f.stop).length, nNear = FU.filter((x) => isNum(x.dist) && x.dist < 20).length;
    const worstAll = FU.reduce((a, x) => a + (x.f.stop ? (lossAtSl(x) || 0) : -(x.margin || 0) - Math.max(0, x.pnl || 0)), 0);      // chạm hết cắt lỗ + vị thế không cắt lỗ bị thanh lý (mất ký quỹ + phần lời đang có)
    const kq = (t, v, c, sub, tip) => `<span${tip ? ` title="${esc(tip)}"` : ""}><i>${t}</i><b class="${c || ""}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`;
    const kp1 = `<div class="lv-kp">${[
      kq("Tổng danh nghĩa", usd2(futN + spotV), "", `${eq > 0 ? "x" + nf((futN + spotV) / eq, 2) + " tài sản" : ""}`, "Tổng giá trị các vị thế futures (Long + Short) và spot – đo độ lớn tiền đang chịu biến động"),
      kq("Đòn bẩy ròng", `x${nf(eff, 2)}`, eff > pcap ? "down" : "", `Long ${usd2(lgN + spotV)} · Short ${usd2(shN)}`, `(Long + spot − Short) ÷ tài sản · trần hệ thống x${nf(pcap, 1)} khi đèn ${LIGHT_VI[light] || ""}`),
      kq("Lời/lỗ đang mở", sg$(upnl), cls(upnl), eq > 0 ? pct(upnl / eq * 100, 2) + " tài sản" : ""),
      kq("Lỗ tối đa nếu xấu nhất", FU.length ? sg$(worstAll) : "—", FU.length ? cls(worstAll) : "", nNo ? `<span class="down">${nNo} vị thế không cắt lỗ → tính tới thanh lý</span>` : eq > 0 && FU.length ? pct(worstAll / eq * 100, 1) + " tài sản" : "", "Mỗi vị thế có cắt lỗ: lỗ thêm nếu giá đi tới cắt lỗ (đã trừ phí ra); vị thế chưa có cắt lỗ: tới khi thanh lý – mất ký quỹ và phần đang lời")].join("")}</div>
      <div class="lv-kp k3">${[kq("Vị thế futures", `${FU.length}`, FU.length > GOV.maxPos ? "down" : "", `tối đa ${GOV.maxPos} · ${FU.filter((x) => x.s > 0).length} Long / ${FU.filter((x) => x.s < 0).length} Short`),
        kq("Chưa có cắt lỗ", `${nNo}`, nNo ? "down" : "up", nNo ? usd2(FU.filter((x) => !x.f.stop).reduce((a, x) => a + x.n, 0)) + " danh nghĩa" : "mọi vị thế đã có"),
        kq("Gần thanh lý (< 20%)", `${nNear}`, nNear ? "down" : "up", (() => { const z = FU.filter((x) => isNum(x.dist)).sort((a, b) => a.dist - b.dist)[0]; return z ? `gần nhất ${esc(z.f.symbol)} ${z.s > 0 ? "giảm" : "tăng"} ${nf(z.dist, 0)}%` : ""; })())].join("")}</div>`;
    // theo nhóm ngành & theo nguồn
    const grp = (keyOf) => { const G = {}; for (const x of FU) { const k = keyOf(x), o = (G[k] ||= { k, lg: 0, sh: 0, n: 0, pnl: 0, no: 0, mg: 0 }); if (x.s > 0) o.lg += x.n; else o.sh += x.n; o.n++; o.pnl += x.pnl || 0; o.no += x.f.stop ? 0 : 1; o.mg += x.margin || 0; }
      for (const y of SPD) if (isNum(y.v) && !keyOf.noSpot) { const k = keyOf({ f: { symbol: y.h.symbol }, spot: 1 }), o = (G[k] ||= { k, lg: 0, sh: 0, n: 0, pnl: 0, no: 0, mg: 0 }); o.lg += y.v; o.n++; o.pnl += y.pnlD || 0; o.no += y.h.stop ? 0 : 1; }
      return Object.values(G).sort((a, b) => Math.abs(b.lg - b.sh) - Math.abs(a.lg - a.sh)); };
    const tbl = (title, A, col) => { const mx = Math.max(1e-9, ...A.map((o) => Math.abs(o.lg - o.sh)));
      return `<div class="tw"><table class="rs rk-t"><thead><tr><th class="l">${col}</th><th>Long</th><th>Short</th><th class="l">Ròng</th><th>% tài sản</th><th>Lời/lỗ mở</th><th>Vị thế</th><th>Chưa cắt lỗ</th></tr></thead><tbody>${A.map((o) => { const net = o.lg - o.sh;
        return `<tr><td class="l"><b>${esc(o.k)}</b></td><td>${o.lg ? usd2(o.lg) : "—"}</td><td>${o.sh ? usd2(o.sh) : "—"}</td><td class="l"><span class="rk-bar"><i class="${net >= 0 ? "l" : "s"}" style="width:${Math.max(2, Math.abs(net) / mx * 100).toFixed(0)}%"></i></span> <b class="${net >= 0 ? "up" : "down"}">${net >= 0 ? "+" : "−"}${usd2(Math.abs(net))}</b></td><td>${eq > 0 ? nf(Math.abs(net) / eq * 100, 0) + "%" : "—"}</td><td class="${cls(o.pnl)}">${sg$(o.pnl)}</td><td>${o.n}</td><td class="${o.no ? "down" : "faint"}">${o.no || "—"}</td></tr>`; }).join("")}</tbody></table></div>`; };
    const secK = (x) => BYK[x.f.symbol]?.g || "Khác"; const srcK = (x) => (x.spot ? "💼 Spot" : srcOf(x));
    const bySec = grp(secK), bySrc = grp(srcK), topSec = bySec[0], conc = topSec && eq > 0 ? Math.abs(topSec.lg - topSec.sh) / eq * 100 : 0;
    // từng vị thế – xếp theo rủi ro: chưa cắt lỗ trước, rồi gần thanh lý
    const PR = FU.slice().sort((a, b) => (!!a.f.stop - !!b.f.stop) || ((a.dist ?? 999) - (b.dist ?? 999)));
    const posT = PR.length ? `<div class="tw"><table class="rs rk-t"><thead><tr><th class="l">Coin</th><th class="l">Nguồn</th><th>Danh nghĩa</th><th>Lời/lỗ</th><th>Cách cắt lỗ</th><th>Nếu chạm cắt lỗ</th><th>Cách thanh lý</th><th>Ký quỹ</th><th class="l">Xem lại</th></tr></thead><tbody>${PR.map((x) => {
      const dz = isNum(x.dist) ? x.dist : null;
      return `<tr class="${!x.f.stop ? "rk-ns" : ""}"><td class="l">${coinLink(x.f.symbol)} <span class="pill ${x.s > 0 ? "buy" : "sell"}">${x.s > 0 ? "Long" : "Short"}</span> <small class="faint">x${nf(x.f.lev || 1, 0)}${x.lqx ? " · " + (x.lqx === "iso" ? "cô lập" : "chung") : ""}</small></td><td class="l"><small>${esc(srcOf(x))}</small></td>
        <td>${usd2(x.n)}<small>${eq > 0 ? nf(x.n / eq * 100, 0) + "% tài sản" : ""}</small></td><td class="${cls(x.pnl)}">${isNum(x.pnl) ? sg$(x.pnl) : "—"}<small>${isNum(x.roe) ? pct(x.roe, 0) + " ký quỹ" : ""}</small></td>
        <td>${x.f.stop ? (isNum(x.slD) ? (x.slD > 0 ? nf(x.slD, 1) + "%" : '<span class="down">đã vượt</span>') : "—") : '<b class="down">chưa đặt</b>'}</td><td class="${x.f.stop ? cls(x.toSl) : "down"}">${x.f.stop ? (isNum(x.toSl) ? sg$(x.toSl) : "—") : `tới thanh lý: −${usd2((x.margin || 0) + Math.max(0, x.pnl || 0))}`}</td>
        <td class="${dz != null && dz < 20 ? "down" : ""}">${dz != null ? (x.liq ? nf(dz, 1) + "%" : "—") : "—"}<small>${x.liq ? px(x.liq) : "ví đủ ký quỹ"}</small></td><td>${usd2(x.margin || 0)}</td><td class="l"><a href="#/portfolio" data-hl="pfpos" data-back>${x.f.stop ? "Danh mục" : "Đặt cắt lỗ"} →</a></td></tr>`; }).join("")}</tbody></table></div>` : `<p class="faint">Không có vị thế futures nào.</p>`;
    app().innerHTML = `<div class="ph"><h1>Báo cáo rủi ro</h1><span class="meta">Toàn bộ tài khoản Binance thật · ${BW ? `số dư lúc ${esc(new Date(BW.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}` : "chưa đọc ví Binance"} · <a href="#/portfolio" data-back>Danh mục →</a></span></div>
      ${panel("Tổng quan rủi ro", kp1)}
      ${flags.length ? panel("⚠️ Cần xử lý", `<ul class="alerts">${flags.map(([k, t]) => `<li>${k ? coinLink(k) : ""} ${esc(t)}</li>`).join("")}</ul>`, `${flags.length}`) : ""}
      ${panel("Từng vị thế · rủi ro cao trước", posT, PR.length ? `${PR.length} vị thế · chưa cắt lỗ xếp đầu` : "")}
      <div class="g g2w">${panel("Theo nhóm ngành", bySec.length ? tbl("", bySec, "Nhóm") + (conc >= 30 ? `<p class="pf-cap down">Nhóm <b>${esc(topSec.k)}</b> chiếm ${nf(conc, 0)}% tài sản – các coin cùng nhóm hay cùng lên / xuống.</p>` : "") : `<p class="faint">—</p>`)}
        ${panel("Theo nguồn lệnh", bySrc.length ? tbl("", bySrc, "Nguồn") : `<p class="faint">—</p>`)}</div>
      ${mixPanel}
      ${govBox.replace(/<button([^>]*?)\sdata-sl[fs]="\d+"([^>]*)>([^<]*)<\/button>/g, '<a$1$2 href="#/portfolio" data-hl="pfpos" data-back>$3</a>')}
      <p class="faint pf-cap">Số liệu từ ví Binance thật (máy chủ đọc 5 phút/lần) + giá trực tiếp. Ước tính tuyến tính, chưa tính trượt giá khi thị trường giật mạnh. Dữ kiện để tự đánh giá – trang này không đặt / sửa lệnh nào.${defL("m2")}</p>`;
    return;
  }
  app().innerHTML = `<div class="ph"><h1>Danh mục</h1></div>
    ${hero}${(() => { try { const d = Array.isArray(c24) ? c24[0] : null; return isNum(d) && eq > 0 ? goalBox({ bal: eq, today: d, lbl: "Mục tiêu · tổng tài sản 24 giờ qua", sub: "theo biến động tổng tài sản (nạp / rút trong 24 giờ cũng tính vào)" }) : ""; } catch (e) { return ""; } })()}
    ${flags.length ? panel("⚠️ Cần chú ý", `<ul class="alerts">${flags.map(([k, t]) => `<li>${k ? coinLink(k) : ""} ${esc(t)}</li>`).join("")}</ul>`, `${flags.length}`) : ""}
    ${PG("Vị thế đang giữ")}${posPanel}
    ${PG("Rủi ro")}<p class="pf-cap"><a href="#/risk">🧯 Báo cáo rủi ro tổng – theo nhóm ngành, nguồn lệnh, từng vị thế →</a></p>${mixPanel}
    ${govBox}
    ${manPanel}
    ${PG(planPanel || jPanel ? "Kế hoạch & nhật ký" : "Theo dõi")}${planPanel}
    ${jPanel}
    ${panel("★ Đang theo dõi", wl.length ? `<div class="rows">${wl.map((k) => coinMini(k, `${tsPill(BYK[k].ts)} ${vdPill(BYK[k].vd)}`)).join("")}</div>` : `<p class="muted">Bấm ★ ở trang coin để theo dõi.</p>`, `<a href="#/plan/lists">${(WL.lists || []).length ? `+${WL.lists.length} list khác · ` : ""}quản lý list coin →</a>`)}
    <datalist id="coinlist">${C.rows.slice(0, 800).map((r) => `<option value="${esc(r.k)}">${esc(r.n)}</option>`).join("")}</datalist>`;
  const num = (id) => Number($(id).value);
  // ---- nhập spot theo số tiền đã bỏ ra (USDT / VND), theo ngày mua, theo giá, hoặc tính từ hôm nay
  let hm = lsGet("hmode", "usdt"), dpx = null, editI = -1;
  const fld = (id, lab, ph = "", extra = "") => `<div class="field"><label>${lab}</label><input id="${id}" inputmode="decimal" placeholder="${ph}" ${extra}></div>`;
  const form = () => {
    $("#hF").innerHTML = hm === "usdt" ? fld("hU", "Tổng USDT đã bỏ ra <small>(cả các lần mua)</small>", "vd 500")
      : hm === "vnd" ? fld("hV", "Tổng tiền VND đã bỏ ra", "vd 12.000.000") + fld("hFx", `Tỷ giá lúc mua (₫/USDT)`, nf(fx, 0), `value="${nf(fx, 0)}"`)
      : hm === "date" ? `<div class="field"><label>Ngày mua (gần đúng)</label><input id="hD" type="date" max="${new Date().toISOString().slice(0, 10)}"></div>` + fld("hU", "hoặc tổng USDT đã bỏ ra <small>(nếu không nhớ số lượng)</small>", "tuỳ chọn")
      : hm === "price" ? fld("hC", "Giá mua trung bình / coin (USDT)", "vd 64.000") : `<p class="faint pf-now">Giá vốn = giá hiện tại. Lời/lỗ sẽ tính từ hôm nay.</p>`;
    $$("#hF input, #hS, #hQ").forEach((e) => (e.oninput = calc));
    const getD = async () => { dpx = null; calc(); const k = $("#hS").value.trim().toUpperCase(); if (!BYK[k] || !$("#hD")?.value) return; $("#hPrev").innerHTML = "Đang lấy giá ngày đó…"; const d0 = $("#hD").value, x = await pxOnDate(k, d0); if (k === $("#hS").value.trim().toUpperCase() && d0 === $("#hD")?.value) { dpx = x; calc(); } };
    if ($("#hD")) { $("#hD").onchange = getD; $("#hS").onchange = getD; } else $("#hS").onchange = null;
    $$("#hM button").forEach((b) => b.classList.toggle("on", b.dataset.m === hm));
    calc();
  };
  const val = () => {
    const k = $("#hS").value.trim().toUpperCase(), r = BYK[k], q0 = numIn($("#hQ").value), now = r?.p;
    if (!r) return { err: "Chọn coin có trong danh sách" };
    let q = q0, usdt = null, vnd = null, rate = null, cost = null, how = "";
    if (hm === "usdt") { usdt = numIn($("#hU")?.value); if (!(usdt > 0)) return { err: "Nhập tổng USDT đã bỏ ra" }; if (!(q > 0)) return { err: "Nhập số lượng coin đang có" }; cost = usdt / q; how = "theo USDT đã bỏ ra"; }
    else if (hm === "vnd") { vnd = numIn($("#hV")?.value); rate = numIn($("#hFx")?.value) || fx; if (!(vnd > 0)) return { err: "Nhập tổng tiền VND đã bỏ ra" }; if (!(q > 0)) return { err: "Nhập số lượng coin đang có" }; usdt = vnd / rate; cost = usdt / q; how = `theo VND (${nf(rate, 0)} ₫/USDT)`; }
    else if (hm === "date") { if (!$("#hD")?.value) return { err: "Chọn ngày mua" }; if (!dpx) return { err: "Chưa lấy được giá ngày đó – thử ngày khác hoặc cách khác" }; cost = dpx.p; const u = numIn($("#hU")?.value); if (!(q > 0) && u > 0) q = u / cost; if (!(q > 0)) return { err: "Nhập số lượng coin (hoặc tổng USDT)" }; usdt = q * cost; how = `theo giá ngày ${fmtD($("#hD").value)}`; }
    else if (hm === "price") { cost = numIn($("#hC")?.value); if (!(cost > 0)) return { err: "Nhập giá mua / coin" }; if (!(q > 0)) return { err: "Nhập số lượng coin đang có" }; usdt = q * cost; }
    else { if (!(q > 0)) return { err: "Nhập số lượng coin đang có" }; cost = now; usdt = q * cost; how = `tính từ ${fmtD(new Date().toISOString().slice(0, 10))}`; }
    return { k, r, q, usdt, vnd, rate, cost, how, now };
  };
  const calc = () => {
    const v = val(), el = $("#hPrev");
    if (v.err) { el.innerHTML = `<span class="faint">${esc(v.err)}${hm === "date" && dpx === null && $("#hD")?.value ? "" : ""}</span>`; return; }
    const val2 = v.q * v.now, pnl = val2 - v.usdt;
    const odd = v.now > 0 && (v.cost / v.now > 20 || v.now / v.cost > 20);
    el.innerHTML = `${odd ? `<b class="down">⚠️ Giá vốn lệch quá xa giá hiện tại – kiểm tra lại số lượng / số tiền.</b><br>` : ""}→ <b>${qty(v.q)} ${esc(v.k)}</b> · giá vốn TB <b>${px(v.cost)}</b> · đã bỏ ra <b>${usd2(v.usdt)}</b> (≈ ${vndF(v.vnd ?? v.usdt * fx)}) · giá trị hiện tại ${usd2(val2)} · lời/lỗ <b class="${cls(pnl)}">${usd2s(pnl)} (${pct((v.now / v.cost - 1) * 100, 1)})</b>${dpx && hm === "date" ? ` <small class="faint">· giá ngày đó ${px(dpx.p)} (${esc(dpx.src)})</small>` : ""}`;
  };
  $$("#hM button").forEach((b) => b.onclick = () => { hm = b.dataset.m; lsSet("hmode", hm); dpx = null; form(); });
  $$("[data-pfrg]").forEach((b) => b.onclick = () => { rg = b.dataset.pfrg; lsSet("pfrg", rg); $$("[data-pfrg]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); }); const c = $("#pfEqC"); if (c) c.innerHTML = eqChart(); });
  const segRe = (attr, key) => $$(`[${attr}]`).forEach((b) => (b.onclick = () => { lsSet(key, b.getAttribute(attr)); viewPortfolio(); }));
  segRe("data-pfnet", "pfnet"); segRe("data-pfview", "pfview"); segRe("data-pfjs", "pfjsrc");
  // bảng gọn: 1 nút "Thao tác ▾" mỗi dòng (cột không tràn ngang) – mục trong menu bấm hộ các nút thật đang ẩn của dòng đó
  $$("[data-pfm]").forEach((b) => (b.onclick = (e) => { const B = [...b.nextElementSibling.querySelectorAll("button")]; pickMenu(e.currentTarget, b.closest("tr")?.querySelector(".ck b")?.textContent || "", B.map((x, i) => ({ k: i, label: esc(x.textContent) })), (x) => B[x.k].click()); }));
  if ($("#pfSort")) $("#pfSort").onclick = (e) => pickMenu(e.currentTarget, "Sắp xếp vị thế", SORTS.map(([k, t]) => ({ k, label: esc(t), on: k === srt })), (x) => { lsSet("pfsort", x.k); viewPortfolio(); });
  if ($("#pfBtc")) $("#pfBtc").onclick = (e) => { btcOn = !btcOn; lsSet("pfbtc", btcOn ? "1" : "0"); e.currentTarget.classList.toggle("on", btcOn); e.currentTarget.setAttribute("aria-pressed", btcOn); const c = $("#pfEqC"); if (c) c.innerHTML = eqChart(); if (btcOn) btcLoad(); };
  const btcLoad = async () => { if (!proX || !btcOn || EH.length <= 2) return; const had = !!window.__pfBtc; await pfBtcK(EH[EH.length - 1][0] - EH[0][0]); const c = $("#pfEqC"); if (c && (!had || c.querySelector(".pf-cap")?.textContent.includes("Đang lấy"))) c.innerHTML = eqChart(); };
  btcLoad();
  // 🎯 đặt / sửa cắt lỗ (chỉ ghi để theo dõi – không đặt lệnh lên Binance); để trống = bỏ
  const slAsk = async (o, k, side, p) => { const v = await askText(`Cắt lỗ ${k} ${side === "short" ? "Short" : side === "spot" ? "Spot" : "Long"}\n\nGiá hiện tại ${px(p)}. Mức này chỉ ghi để theo dõi (cảnh báo khi chạm, tính rủi ro) – không đặt lệnh lên Binance. Để trống = bỏ cắt lỗ.`, o.stop ? String(o.stop) : ""); if (v === null) return;
    const x = numIn(v); if (!String(v).trim()) delete o.stop; else if (!(x > 0)) return toast("Giá cắt lỗ không hợp lệ"); else { if (isNum(p) && (side === "short" ? x <= p : x >= p) && !(await askOk(`Mức ${px(x)} đang ở ${side === "short" ? "dưới" : "trên"} giá hiện tại ${px(p)} – giá đã vượt cắt lỗ. Vẫn ghi?`))) return; o.stop = x; }
    await pfSave(); toast(o.stop ? `Đã ghi cắt lỗ ${k}: ${px(o.stop)}` : `Đã bỏ cắt lỗ ${k}`); viewPortfolio(); };
  $$("[data-slf]").forEach((b) => (b.onclick = () => { const x = FUD[+b.dataset.slf] || FUD.find((q) => q.i === +b.dataset.slf); if (x) slAsk(x.f, x.f.symbol, x.f.side, fPx(x.f.symbol) || x.p); }));
  $$("[data-sls]").forEach((b) => (b.onclick = () => { const x = SPD.find((q) => q.i === +b.dataset.sls); if (x) slAsk(x.h, x.h.symbol, "spot", sPx(x.h.symbol) || x.p); }));
  $$("[data-pfpos]").forEach((b) => b.onclick = () => { lsSet("pfpos", b.dataset.pfpos); $$("[data-pfpos]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); }); const L = $(".pf-pl"); if (L) L.dataset.f = b.dataset.pfpos; });
  const manShow = () => { const d = $("#pfMan"); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); } };
  if ($("#pfManGo")) $("#pfManGo").onclick = (e) => { e.preventDefault(); manShow(); };
  form();
  $("#hAdd").onclick = async () => {
    const v = val(); if (v.err) return toast(v.err);
    const i0 = PF.holdings.findIndex((x) => x.symbol === v.k), h = PF.holdings[i0];
    if (h && !$("#hRep").checked) {
      const u0 = isNum(h.usdt) ? h.usdt : h.qty * (h.cost || 0), v0 = isNum(h.vnd) ? h.vnd : null;
      h.qty += v.q; h.usdt = u0 + v.usdt; h.cost = h.usdt / h.qty; h.vnd = v0 != null && v.vnd != null ? v0 + v.vnd : v0 != null ? v0 + v.usdt * fx : v.vnd != null ? u0 * fx + v.vnd : null; h.how = "cộng dồn nhiều lần";
    } else {
      const row = { symbol: v.k, qty: v.q, cost: v.cost, usdt: v.usdt, vnd: v.vnd, how: v.how, at: new Date().toISOString().slice(0, 10) };
      if (h) PF.holdings[i0] = row; else PF.holdings.push(row);
    }
    await pfSave(); toast(`Đã lưu ${v.k}: giá vốn TB ${px(v.cost)}`); viewPortfolio();
  };
  $$("[data-eh]").forEach((b) => b.onclick = () => {
    const h = PF.holdings[Number(b.dataset.eh)]; hm = isNum(h.vnd) ? "vnd" : "usdt"; form();
    $("#hS").value = h.symbol; $("#hQ").value = String(h.qty);
    if (hm === "vnd") $("#hV").value = nf(h.vnd, 0); else $("#hU").value = String(+(isNum(h.usdt) ? h.usdt : h.qty * h.cost).toFixed(2));
    $("#hRep").checked = true; calc(); $("#pfMan").open = true; $("#pfAdd").scrollIntoView({ behavior: "smooth", block: "center" }); $("#pfAdd").classList.add("flash");
  });
  { const ids = [...PF.futures.map(fId), ...PF.holdings.map(sId)].filter(Boolean); if (ids.length) sclSync(ids); }      // giá trực tiếp cho thẻ vị thế (futures + spot) – cùng nguồn với Sổ lệnh / Bot Phản Xạ
  pfSpark();
  if ($("#pfSync")) $("#pfSync").onclick = async () => {
    const b = $("#pfSync"), t0 = Date.now(); b.disabled = true; b.textContent = "⏳ Đang đọc số dư Binance…";
    try { const r = await Store.net("scalp"), Cq = r.data && typeof r.data === "object" ? r.data : null; if (Cq) { Cq.wal_req = new Date().toISOString(); delete Cq.syms; await Store.put("scalp", Cq); } } catch (e) { /* vẫn dùng số dư gần nhất */ }
    let W = null; for (let i = 0; i < 14; i++) { await new Promise((r) => setTimeout(r, i ? 4000 : 1500)); W = await pfWal(true); if (W && Date.parse(W.at + "Z") > t0 - 5000) break; }
    W ||= BW; b.disabled = false; b.textContent = "🔄 Cập nhật";
    if (!W) { toast("Chưa đọc được số dư Binance – máy chủ riêng có đang chạy không?"); return; }
    if (Date.parse(W.at + "Z") < t0 - 5000) toast(`Máy chủ chưa đọc lại kịp – dùng số dư lúc ${new Date(W.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}`);
    const P = pfSyncPlan(W), a = await pfSyncAsk(P); if (!a) return;
    pfSyncApply(P, a.drop); await pfSave(); toast("✅ Đã cập nhật danh mục theo Binance thật"); viewPortfolio();
  };
  if ($("#pfAuto")) $("#pfAuto").onchange = async (e) => { PF.autoSync = e.target.checked; await pfSave(); toast(PF.autoSync ? "Mỗi lần mở Danh mục sẽ tự lấy số dư Binance mới nhất" : "Đã tắt tự cập nhật"); };
  $("#cSave").onclick = async () => { PF.cash = numIn($("#pCash").value) || 0; PF.depVnd = numIn($("#pDep").value) || 0; const f = numIn($("#pFx").value); PF.fx = f > 1000 ? f : 0; await pfSave(); viewPortfolio(); };
  $("#fAdd").onclick = async () => {
    const s = $("#fS").value.trim().toUpperCase(), e = numIn($("#fE").value) || BYK[s]?.p, l = numIn($("#fL").value) || 1, sl = numIn($("#fSL").value) || null, mg = numIn($("#fM").value);
    const q = numIn($("#fQ").value) > 0 ? numIn($("#fQ").value) : mg > 0 && e > 0 ? mg * l / e : NaN;
    if (!BYK[s] || !(q > 0) || !(e > 0)) return toast("Nhập mã coin, giá vào và ký quỹ USDT (hoặc số lượng)");
    const G = levGov(BYK[s], $("#fSide").value, "d", sl ? Math.abs(e - sl) / e * 100 : null);
    if (l > G.cap && !(await askOk(`Đòn bẩy x${l} vượt mức hệ thống cho phép x${G.cap} cho ${s}.\n\n${G.why.join("\n")}\n\nVẫn ghi lại vị thế này (hệ thống sẽ nhắc giảm)?`))) return;
    PF.futures.push({ symbol: s, side: $("#fSide").value, qty: q, entry: e, lev: l, stop: sl, opened: new Date().toISOString().slice(0, 10) });
    await pfSave(); viewPortfolio();
  };
  $$("[data-dh]").forEach((b) => b.onclick = async () => { PF.holdings.splice(Number(b.dataset.dh), 1); await pfSave(); viewPortfolio(); });
  $$("[data-df]").forEach((b) => b.onclick = async () => { PF.futures.splice(Number(b.dataset.df), 1); await pfSave(); viewPortfolio(); });
  // đóng vị thế → ghi sổ lệnh (lời/lỗ thực), tiền về tiền mặt – để hệ thống tính lỗ ngày/tuần & chuỗi thua
  const askExit = async (k, def) => { const v = (await askText(`Giá thoát ${k} (để trống = giá hiện tại ${px(def)}):`, "")); if (v === null) return null; const x = Number(String(v).replace(",", ".")); return x > 0 ? x : def; };
  $$("[data-cf]").forEach((b) => b.onclick = async () => {
    const f = PF.futures[Number(b.dataset.cf)], cur = BYK[f.symbol]?.p, x = await askExit(f.symbol, cur); if (!x) return;
    const sd = f.side === "short" ? -1 : 1, pnl = sd * f.qty * (x - f.entry) - f.qty * (f.entry + x) * FEE1;
    PF.journal.push({ k: f.symbol, side: f.side, qty: f.qty, entry: f.entry, exit: x, lev: f.lev, stop: f.stop, pnl, r: f.stop ? pnl / (f.qty * Math.abs(f.entry - f.stop)) : null, opened: f.opened, closed: new Date().toISOString() });
    PF.cash = Number(PF.cash || 0) + f.qty * f.entry / (f.lev || 1) + pnl;
    PF.futures.splice(Number(b.dataset.cf), 1); await pfSave(); toast(`Đã đóng ${f.symbol}: ${pnl >= 0 ? "lãi" : "lỗ"} ${usd(Math.abs(pnl))}`); viewPortfolio();
  });
  $$("[data-ch]").forEach((b) => b.onclick = async () => {
    const h = PF.holdings[Number(b.dataset.ch)], cur = BYK[h.symbol]?.p, x = await askExit(h.symbol, cur); if (!x) return;
    const pnl = h.qty * (x - (h.cost || x)) - h.qty * x * FEE1 * 2;
    PF.journal.push({ k: h.symbol, side: "spot", qty: h.qty, entry: h.cost, exit: x, lev: 1, pnl, closed: new Date().toISOString() });
    PF.cash = Number(PF.cash || 0) + h.qty * (h.cost || x) + pnl;
    PF.holdings.splice(Number(b.dataset.ch), 1); await pfSave(); toast(`Đã bán ${h.symbol}: ${pnl >= 0 ? "lãi" : "lỗ"} ${usd(Math.abs(pnl))}`); viewPortfolio();
  });
  pfHistCost();
}
