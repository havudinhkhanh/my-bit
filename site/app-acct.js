// Tài khoản & cài đặt, Quản trị, Có gì mới, Định nghĩa, Phím tắt, Công cụ – tách khỏi app.js (12/2026), chỉ tải khi mở các trang này (lazyJs).
// Dùng chung mọi hàm / biến của app.js; app.js giữ hàm tạm view* cùng tên → tải tệp này rồi gọi lại bản thật khai báo ở đây.
// Quy tắc: mọi tên khai báo ở đây KHÔNG được dùng từ app.js / tệp khác (tests/split.test.mjs kiểm tra) – cần dùng chung thì để ở app.js.

async function saveSettings(o) { SET = { ...(SET || {}), ...o }; Object.entries(o).forEach(([k, v]) => lsSet(k, v)); let cur = {}; try { cur = (await Store.get("profile")).data || {}; } catch (e) { /* rỗng */ } await Store.put("profile", { ...cur, trade: SET }); }

// 🗂️ DANH MỤC LOẠI LỆNH – 1 NGUỒN DUY NHẤT (Jason 19/12/2026 "phân loại các loại lệnh … cứ lẫn lộn"): mọi chỗ hiện tên / biểu tượng / nhóm của 1 lệnh đọc từ đây
//    · 🧪 CHỈ dùng cho "Sàn thử" (tài khoản giả lập) – trước đây trùng với Short coin vừa bơm và phòng thử nghiệm → Short coin vừa bơm đổi sang 🚀
//    · lệnh 📐 định lượng ghi kèm phương pháp con · lệnh 🗂 danh mục theo ngày ghi THẲNG tên phương pháp (Jason 19/12/2026: đã bật thì không gọi là "phòng thử nghiệm" nữa – 🔬 chỉ còn cho Ứng viên mới) · định nghĩa đầy đủ ở trang #/defs (Định nghĩa)
const TT_GRP = { day: ["🤖", "Bot trong ngày", "Intraday bots"], swing: ["📅", "Bot giữ nhiều ngày", "Multi-day bots"], quant: ["📐", "Định lượng", "Quant"], lab: ["🗂", "Danh mục theo ngày", "Daily portfolios"], man: ["✋", "Lệnh tay", "Manual"] };

// ================================================================ CÔNG CỤ
async function viewTools(sub) {
  await coins();
  const acct = setting("acct", 10000), rk = setting("risk", 1), ml = setting("maxlev", 3), mli = setting("maxlevi", 5);
  app().innerHTML = `<div class="ph"><h1>Công cụ tính</h1></div>
  <div class="g g2">
    ${panel("⚙️ Thông số của anh", `<div class="filters"><div class="field"><label>Vốn giao dịch (USD)</label><input id="tA" type="number" value="${acct}"></div><div class="field"><label>Rủi ro mỗi lệnh (% vốn)</label><input id="tR" type="number" step="0.1" value="${rk}"></div>
      <button class="btn primary" id="tSave">Lưu</button></div>
      <p class="faint" style="font-size:.75rem">Rủi ro tối đa 2%/lệnh. <b>Đòn bẩy do hệ thống kiểm soát</b> – xem chi tiết ở <a href="#/portfolio">Danh mục</a>. Khi đã nhập danh mục, hệ thống dùng tổng tài sản thực thay cho vốn giao dịch.</p>`)}
    ${panel("🧮 Khối lượng lệnh & giá thanh lý", `<div class="filters"><div class="field"><label>Coin (tự điền giá)</label><input id="cS" list="coinlist2" placeholder="SOL"></div><div class="field"><label>Giá vào</label><input id="cE" type="number" step="any"></div><div class="field"><label>Cắt lỗ</label><input id="cSL" type="number" step="any"></div>
      <div class="field"><label>Đòn bẩy</label><input id="cL" type="number" step="any" value="${ml}"></div><div class="field"><label>Tỉ lệ ký quỹ duy trì (%)</label><input id="cM" type="number" step="0.1" value="0.5"></div></div><div id="cOut"></div>`)}
    ${panel("🛡️ Phòng hộ spot bằng perp", `<div class="filters"><div class="field"><label>Coin đang giữ</label><input id="hS2" list="coinlist2" placeholder="SOL"></div><div class="field"><label>Giá trị đang giữ (USD)</label><input id="hV" type="number" step="any" value="10000"></div>
      <div class="field"><label>Tỉ lệ phòng hộ (%)</label><input id="hP" type="number" value="50"></div><div class="field"><label>Phòng hộ bằng</label><select id="hW"><option value="self">Chính coin đó</option><option value="btc">BTC perp (theo beta)</option></select></div></div><div id="hOut"></div>`)}
    ${panel("📐 Chốt lời / R:R", `<div class="filters"><div class="field"><label>Giá vào</label><input id="rE" type="number" step="any"></div><div class="field"><label>Cắt lỗ</label><input id="rS" type="number" step="any"></div><div class="field"><label>Chốt lời</label><input id="rT" type="number" step="any"></div><div class="field"><label>Phí 1 chiều (%)</label><input id="rF" type="number" step="0.01" value="0.05"></div></div><div id="rOut"></div>`)}
  </div><datalist id="coinlist2">${COINS.rows.slice(0, 800).map((r) => `<option value="${esc(r.k)}">`).join("")}</datalist>`;
  $("#tSave").onclick = async () => { const rk = Math.min(2, Math.max(0.1, Number($("#tR").value) || 1)); await saveSettings({ acct: Number($("#tA").value) || 10000, risk: rk }); toast(rk < Number($("#tR").value) ? "Rủi ro tối đa 2%/lệnh – đã giới hạn" : "Đã lưu thông số"); viewTools(); };
  const calc = () => {
    const e = Number($("#cE").value), s = Number($("#cSL").value), l = Number($("#cL").value) || 1, m = (Number($("#cM").value) || 0.5) / 100;
    if (!(e > 0)) { $("#cOut").innerHTML = ""; return; }
    const liqL = liqPrice("long", e, l, m), liqS = liqPrice("short", e, l, m);
    let h = kpis([["Thanh lý nếu Long", px(liqL), "", `cách ${nf((e - liqL) / e * 100, 1)}%`], ["Thanh lý nếu Short", px(liqS), "", `cách ${nf((liqS - e) / e * 100, 1)}%`]]);
    if (s > 0 && s !== e) {
      const z = sizing(Number(setting("acct", 10000)), Number(setting("risk", 1)), e, s, l);
      const liq = liqPrice(z.side, e, l, m), bad = z.side === "long" ? liq >= s : liq <= s;
      h += kpis([["Chiều", z.side === "long" ? '<b class="up">Long</b>' : '<b class="down">Short</b>'], ["Khối lượng", qty(z.q)], ["Giá trị lệnh", usd(z.notional)], ["Ký quỹ", usd(z.margin), z.marginPct > 50 ? "down" : "", `${nf(z.marginPct, 0)}% vốn`], ["Lỗ tối đa", usd(z.riskUsd), "down"], ["Khoảng cắt lỗ", nf(Math.abs(e - s) / e * 100, 2) + "%"]]);
      if (bad) h += `<p class="down">⚠️ Giá thanh lý ${px(liq)} nằm trước cắt lỗ – giảm đòn bẩy xuống ≤ x${nf(Math.floor(1 / (Math.abs(e - s) / e + m + 0.003)), 0)}.</p>`;
      if (z.marginPct > 100) h += `<p class="down">Ký quỹ vượt vốn – cắt lỗ quá gần hoặc rủi ro quá lớn so với vốn.</p>`;
      const rr = BYK[$("#cS").value.trim().toUpperCase()];
      if (rr) { const G = levGov(rr, z.side, "d", Math.abs(e - s) / e * 100); if (l > G.cap) h += `<p class="down">🚫 Hệ thống chỉ cho tối đa <b>x${G.cap}</b> với ${esc(rr.k)} lúc này (${esc(G.why[G.why.length - 1] || "")}). Đòn bẩy x${nf(l, 0)} sẽ bị đánh dấu vi phạm trong Danh mục.</p>`; else h += `<p class="up">✓ Trong mức hệ thống cho phép (tối đa x${G.cap}).</p>`; }
    }
    $("#cOut").innerHTML = h;
  };
  ["#cE", "#cSL", "#cL", "#cM"].forEach((id) => $(id).addEventListener("input", calc));
  $("#cS").addEventListener("change", () => { const r = BYK[$("#cS").value.trim().toUpperCase()]; if (r) { $("#cE").value = r.p; calc(); } });
  const hcalc = () => {
    const r = BYK[$("#hS2").value.trim().toUpperCase()], v = Number($("#hV").value) || 0, p = (Number($("#hP").value) || 0) / 100, w = $("#hW").value;
    if (!r) { $("#hOut").innerHTML = `<p class="muted">Chọn coin.</p>`; return; }
    const b = BYK.BTC;
    const n = w === "btc" ? v * p * (r.beta || 1) : v * p, f8 = w === "btc" ? b?.f8 : r.f8;
    const qn = w === "btc" ? n / (b?.p || 1) : n / r.p;
    $("#hOut").innerHTML = kpis([["Bán perp", `${qty(qn)} ${w === "btc" ? "BTC" : esc(r.k)}`], ["Giá trị Short", usd(n)], ["Beta dùng", w === "btc" ? nf(r.beta, 2) : "1"], ["Funding", isNum(f8) ? (f8 >= 0 ? `<b class="up">nhận ~${usd(n * f8 / 100 * 3)}/ngày</b>` : `<b class="down">trả ~${usd(-n * f8 / 100 * 3)}/ngày</b>`) : "—"],
      ["Còn phơi nhiễm", usd(v - (w === "btc" ? n / (r.beta || 1) : n))]]) + (w === "btc" && r.k !== "BTC" ? `<p class="faint" style="font-size:.75rem">Phòng hộ chéo bằng BTC chỉ khử phần biến động chung (tương quan với BTC); phần riêng của ${esc(r.k)} vẫn còn.</p>` : "") +
      (r.fx ? "" : `<p class="down">${esc(r.k)} không có perp trên các sàn theo dõi – chỉ phòng hộ được bằng BTC.</p>`);
  };
  ["#hS2", "#hV", "#hP", "#hW"].forEach((id) => $(id).addEventListener("input", hcalc));
  const rcalc = () => {
    const e = Number($("#rE").value), s = Number($("#rS").value), t = Number($("#rT").value), f = (Number($("#rF").value) || 0) / 100;
    if (!(e > 0 && s > 0 && t > 0)) { $("#rOut").innerHTML = ""; return; }
    const R = Math.abs(e - s), W = Math.abs(t - e), fee = e * f * 2;
    const rr = (W - fee) / (R + fee), be = 1 / (1 + rr) * 100;
    $("#rOut").innerHTML = kpis([["R:R sau phí", nf(rr, 2)], ["Tỉ lệ thắng hoà vốn", nf(be, 0) + "%", "", "Cần thắng ít nhất bằng tỉ lệ này để không lỗ"], ["Lời", pct(W / e * 100, 2)], ["Lỗ", pct(-R / e * 100, 2)]]);
  };
  ["#rE", "#rS", "#rT", "#rF"].forEach((id) => $(id).addEventListener("input", rcalc));
  if (sub === "hedge") $("#hS2").focus();
}

// ---- trang tài khoản
// cài đặt chung dùng cho cả web: vốn & rủi ro (Lên lệnh, Tính lệnh, Sàn thử…), giao diện, ngôn ngữ
function acTradeHtml() {
  const en = I18N.lang === "en";
  return `<section class="acp-card" id="acTrade"><h2><span class="st-ic" aria-hidden="true">💹</span>Giao dịch & rủi ro</h2><p class="acp-d">Vốn và mức rủi ro mỗi lệnh – dùng cho Lên kế hoạch lệnh, Tính lệnh, Sàn thử, Bảng phụ.</p>
    ${acRow("Vốn giao dịch", "USD", `<input id="acA" type="number" min="10" step="any" inputmode="decimal" value="${esc(setting("acct", 10000))}">`)}
    ${acRow("Rủi ro mỗi lệnh", "% vốn, tối đa 2", `<input id="acR" type="number" min="0.1" max="2" step="0.1" inputmode="decimal" value="${esc(setting("risk", 1))}">`)}
    <div class="acp-foot"><button class="btn primary" id="acTS">Lưu cài đặt</button><small>Lỗ tối đa mỗi lệnh = vốn × % rủi ro. Đòn bẩy do hệ thống kiểm soát theo đèn thị trường & biến động – xem ở <a href="#/portfolio">Danh mục</a>. Đã nhập danh mục thì hệ thống dùng tổng tài sản thực thay cho vốn giao dịch.</small></div></section>`;
}

function acTradeBind() {
  const lg = $("#acLg"); if (lg) lg.onchange = () => { if (lg.value !== I18N.lang) { lsSet("lang", lg.value); toast(lg.value === "en" ? "Switching to English…" : "Đang chuyển sang tiếng Việt…"); setTimeout(() => location.reload(), 500); } };      // ngôn ngữ: đổi là áp dụng ngay (đã chuyển sang nhóm Hiển thị)
  const b = $("#acTS"); if (!b) return;
  b.onclick = async () => {
    const a = Math.max(10, Number($("#acA").value) || 10000), r0 = Number($("#acR").value) || 1, r = Math.min(2, Math.max(0.1, r0));
    try { await saveSettings({ acct: a, risk: r }); } catch (e) { toast("Chưa lưu được: " + e.message); return; }
    toast(r < r0 ? "Rủi ro tối đa 2%/lệnh – đã giới hạn" : "Đã lưu cài đặt");
    $("#pncalc") && ($("#pncalc").innerHTML = "", pcRoute());
  };
}

// ---- trang Tài khoản – CÙNG MỘT GIAO DIỆN ở MyBit & VN-Stock: thẻ hồ sơ, các nhóm cài đặt dạng hàng (nhãn + mô tả bên trái, điều khiển bên phải),
//      cỡ chữ thống nhất, công tắc cho loại thông báo, bảng gói căn giữa. Giữ nguyên id các ô để phần lưu không đổi.
const acRow = (label, help, ctl, cls = "") => `<div class="acp-row ${cls}"><div class="acp-l"><b>${label}</b>${help ? `<small>${help}</small>` : ""}</div><div class="acp-c">${ctl}</div></div>`;

const ST_SEC = [["st-trade", "💹", "Giao dịch"], ["st-bx", "🔑", "Binance"], ["st-srv", "🖥️", "Máy chủ bot"], ["st-nt", "🔔", "Thông báo"], ["st-ui", "🎨", "Hiển thị"], ["st-deco", "✨", "Trang trí"], ["st-wx", "❄️", "Mùa & thời tiết"], ["st-mun", "🐈‍⬛", "Mèo na"]];

// 2 trang con Hồ sơ | Cài đặt. Máy tính ở trang Cài đặt: nằm CHUNG hàng với thanh mục (Jason 22/12 "trống quá") – bản .in; điện thoại vẫn 1 hàng riêng
const acTabs = (T, c = "") => `<nav class="acp-tabs ${c}" role="tablist" aria-label="${bi("Tài khoản & cài đặt", "Account & settings")}"><a role="tab" href="#/account" class="${T === "me" ? "on" : ""}" aria-selected="${T === "me"}">👤 ${bi("Hồ sơ & bảo mật", "Profile & security")}</a><a role="tab" href="#/settings" class="${T === "set" ? "on" : ""}" aria-selected="${T === "set"}">⚙️ ${bi("Cài đặt", "Settings")}</a></nav>`;
function acPage(o) {
  const ini = esc(((ME.name || ME.email || "?").trim()[0] || "?").toUpperCase());
  const lv = (k, v) => `<select id="${k}">${[["all", "Tất cả"], ["normal", "Bình thường (bỏ tin nhỏ)"], ["important", "Chỉ việc quan trọng"], ["off", "Tắt"]].map(([a, b]) => `<option value="${a}" ${v === a ? "selected" : ""}>${b}</option>`).join("")}</select>`;
  const { N, ps, subs } = o;
  const push = !can("notify_push") ? `<span class="acp-lock">🔒 Gói Pro</span>` : !ps.ok ? `<span class="acp-warn">${esc(ps.why)}</span>`
    : `<span class="acp-st ${ps.on ? "on" : ""}">${ps.on ? "● Đang bật" : ps.perm === "denied" ? "Bị chặn trong trình duyệt" : "Chưa bật"}</span>${ps.on ? '<button class="btn" id="puTest">Gửi thử</button><button class="btn" id="puOff">Tắt</button>' : '<button class="btn primary" id="puOn">Bật</button>'}`;
  const T = window.__acT === "set" ? "set" : "me";
  return `<div class="acp" data-t="${T}">
  ${acTabs(T)}
  <header class="acp-hero acx-hero" data-acg="me"><div class="acx-me"><span class="acp-avw"><button type="button" class="acp-av" id="acAv" aria-haspopup="dialog" aria-label="Đổi ảnh đại diện" title="Đổi ảnh đại diện">${ini}</button><i class="acp-cam" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></i></span><div class="acp-id"><span class="acx-hi" id="acxHi"></span><h1 id="acNm">${esc(ME.name || "Tài khoản")}</h1><p>${esc(ME.email)}</p>
    <small>${ME.role === "admin" ? bi("Quản trị viên", "Administrator") : bi("Thành viên", "Member")}${ME.created_at ? ` · ${bi("dùng từ", "since")} ${new Date(ME.created_at).toLocaleDateString(NLOC)}` : ""}</small><div class="acx-ha"><button type="button" class="btn sm" id="acxPk" aria-expanded="false">${bi("Chọn số hiện ở đây", "Choose figures")}</button><button type="button" class="btn sm" id="acxAm"></button></div></div></div><div class="acx-k" id="acxK"></div><div class="acx-pk" id="acxPl" hidden></div></header>
  <section class="acp-card acx-card acx-jr" id="acxJr" data-acg="me" hidden></section>
  <div class="acx-cols" data-acg="me">
  <section class="acp-card acx-card" id="acx-st" hidden></section>
  <section class="acp-card acx-card" id="acx-ms" hidden></section>
  <section class="acp-card acx-card" id="acx-sc"><h2>${bi("Độ an toàn tài khoản", "Account safety")}</h2><div id="acxSc" aria-live="polite"><p class="acp-d">${bi("Đang kiểm tra…", "Checking…")}</p></div></section>
  <section class="acp-card acx-card" id="acx-cn"><h2>${bi("Kết nối", "Connections")}</h2><p class="acp-d">${bi("Những nơi đang nối với tài khoản này.", "What's linked to this account.")}</p><div id="acxCn"></div></section>
  <section class="acp-card acx-card" id="acx-dv"><h2>${bi("Thiết bị đang đăng nhập", "Signed-in devices")}</h2>
    <div class="acp-dev" id="acDev" aria-live="polite"><div class="acp-dv sk"><span class="acp-di"></span><span class="acp-dt"><b>Đang tải…</b></span></div></div>
    <div class="acp-foot acp-devf"><button class="btn" id="acOut">Đăng xuất thiết bị này</button><button class="btn" id="acOutOth" hidden>Đăng xuất mọi thiết bị khác</button><button class="btn danger" id="acOutAll">Đăng xuất tất cả</button>
      <small>${bi("Máy bị đăng xuất không sửa được dữ liệu ngay lập tức, và mất quyền xem trong tối đa 10 phút.", "A logged-out device can't change anything right away and loses viewing within 10 minutes.")}</small></div>
  </section>
  <section class="acp-card acx-card" id="acx-lg"><h2>${bi("Hoạt động gần đây", "Recent activity")}</h2><p class="acp-d">${bi("Thấy lần đăng nhập lạ thì đổi mật khẩu ngay: các máy khác tự bị đăng xuất.", "See a sign-in you don't recognise? Change the password: other devices are logged out.")}</p><div id="acxLg"><p class="acp-d">${bi("Đang tải…", "Loading…")}</p></div></section>
  <section class="acp-card acx-card" id="acx-pf"><h2>${bi("Thông tin cá nhân", "Personal info")}</h2>
    ${acRow("Tên hiển thị", "Hiện trên đầu trang & trong thông báo", `<input id="acName" value="${esc(ME.name || "")}" placeholder="Tên của anh/chị"><button class="btn" id="acSave">Lưu</button>`)}
    ${acRow("Email đăng nhập", ME.has_pw ? "Đổi email cần mật khẩu hiện tại · email cũ sẽ nhận thư báo" : "Đặt mật khẩu ở mục Mật khẩu trước rồi mới đổi được email", `<span class="acp-v" id="acEmV">${esc(ME.email)}</span>${ME.has_pw ? `<button class="btn" id="acEmEdit">Đổi email</button>` : ""}`)}
    <div class="acp-row acp-emf" id="acEmF" hidden><div class="acp-l"><b>Email mới</b><small>Sau khi đổi, các thiết bị khác phải đăng nhập lại bằng email mới</small></div><div class="acp-c acp-emc"><input id="acEm" type="email" autocomplete="email" placeholder="email@vidu.com"><input id="acEmPw" type="password" autocomplete="current-password" placeholder="Mật khẩu hiện tại"><button class="btn primary" id="acEmSave">Lưu email</button><button class="btn" id="acEmX">Huỷ</button></div></div>
  </section>
  <section class="acp-card acx-card" id="acx-2f"><h2>${bi("Đăng nhập 2 lớp", "Two-step sign-in")}</h2><div id="ac2f"><p class="acp-d">${bi("Đang kiểm tra…", "Checking…")}</p></div></section>
  <section class="acp-card acx-card" id="acx-pw"><h2>${bi("Mật khẩu", "Password")}</h2>
    ${ME.has_pw ? acRow("Mật khẩu hiện tại", "", `<input id="pwOld" type="password" autocomplete="current-password" placeholder="••••••••">`) : ""}
    ${acRow(ME.has_pw ? "Mật khẩu mới" : "Đặt mật khẩu", `<span id="pwHint">${bi("Ít nhất 8 ký tự", "At least 8 characters")}</span>`, `<input id="pwNew" type="password" autocomplete="new-password" placeholder="••••••••"><button class="btn" id="pwSave">${ME.has_pw ? "Đổi" : "Đặt"}</button>`)}
  </section>
  <section class="acp-card acx-card" id="acx-dt"><h2>${bi("Dữ liệu của anh", "Your data")}</h2>
    ${acRow(bi("Tải bản sao", "Download a copy"), bi("Danh mục, nhật ký, theo dõi, cài đặt, sổ lệnh bot. Không có mật khẩu hay khoá.", "Portfolio, journal, watchlist, settings, bot ledger. No passwords or keys."), `<button class="btn" id="acxEx">${bi("Tải về", "Download")}</button>`)}
    ${acRow(bi("Làm mới bộ nhớ máy này", "Reset this device's cache"), bi("Dùng khi trang hiện số cũ hoặc giao diện lạ. Không mất dữ liệu.", "For stale numbers or odd layout. Nothing is lost."), `<button class="btn" id="acxCl">${bi("Làm mới", "Reset")}</button>`)}
  </section>
  </div>
  <div class="st-wrap" data-acg="set">
  <div class="st-idx">${acTabs("set", "in")}${ST_SEC.map(([k, ic, t]) => `<a href="#" data-hl="${k}" class="st-ix"><span aria-hidden="true">${ic}</span>${t}</a>`).join("")}</div>
  <div class="st-cols">
  ${(o.extra || "").replace('<section class="acp-card" id="acTrade">', '<section class="acp-card st-card" id="acTrade" data-hl="st-trade">').replace('<section class="panel" id="pvBx">', '<section class="panel st-card" id="pvBx" data-hl="st-bx">')}
  <section class="acp-card st-card" id="st-nt" data-hl="st-nt"><h2><span class="st-ic" aria-hidden="true">🔔</span>Thông báo</h2><p class="acp-d">Chuông trên web luôn bật. Chọn thêm kênh (đẩy, email), mức gửi và loại tin.</p>
    ${acRow("Thông báo đẩy", `Điện thoại / máy tính này${ps.ok && can("notify_push") ? ` · đang bật trên ${nf((subs?.subs || []).length, 0)} thiết bị · ${o.pushWhen}` : ""}`, push)}
    ${acRow("Mức gửi đẩy", "", lv("nPush", N.push))}
    ${acRow("Email", !can("notify_email") ? "🔒 Gói Pro" : "", lv("nEmail", N.email))}
    ${acRow("Gửi email tới", "Để trống = email đăng nhập", `<input id="nTo" type="email" placeholder="${esc(ME.email)}" value="${esc(N.email_to)}">`)}
    <h3 class="acp-sub">Loại thông báo</h3>
    <div class="acp-kinds">${Object.entries(NKIND).map(([k, t]) => `<label class="acp-kind"><span class="acp-ki">${NK[k] || "🔔"}</span><span class="acp-kt">${esc(t)}</span><input type="checkbox" class="acp-sw" data-nk="${k}" ${N.kinds[k] === false ? "" : "checked"}></label>`).join("")}</div>
    <div class="acp-foot"><button class="btn primary" id="nSave">Lưu cài đặt thông báo</button><small>${o.levels}</small></div>
  </section>
  ${(() => { const TR = thPrefRows(); return `<section class="acp-card st-card" id="st-ui" data-hl="st-ui"><h2><span class="st-ic" aria-hidden="true">🎨</span>${bi("Hiển thị", "Display")}</h2><p class="acp-d">Ngôn ngữ, sáng / tối, màu nhấn, cỡ chữ – đồng bộ mọi thiết bị của anh.</p>
    ${acRow("Ngôn ngữ", "Đổi xong trang tải lại", `<select id="acLg"><option value="vi" ${I18N.lang !== "en" ? "selected" : ""}>Tiếng Việt</option><option value="en" ${I18N.lang === "en" ? "selected" : ""}>English</option></select>`)}
    ${acRow("Sáng / Tối", "“Hệ thống” = tự đổi theo Sáng/Tối của máy", thSegHtml())}
    ${TR[0]}${TR[1]}
    ${uiPrefHtml()}
    ${acRow("Ánh sáng ấm", "Phủ ánh vàng lên cả trang – dịu mắt khi xem lúc tối, dùng chung với Sáng / Tối", nlHtml())}
  </section>
  <section class="acp-card st-card" id="st-deco" data-hl="st-deco"><h2><span class="st-ic" aria-hidden="true">✨</span>${bi("Trang trí", "Decor")}</h2><p class="acp-d">Hoạ tiết và nền – chỉ để nhìn cho vui mắt, không ảnh hưởng số liệu.</p>
    ${TR[2]}${TR[3]}
  </section>
  <section class="acp-card st-card" id="st-wx" data-hl="st-wx"><h2><span class="st-ic" aria-hidden="true">❄️</span>${bi("Mùa & thời tiết", "Seasons & weather")}</h2><p class="acp-d">Không khí lễ hội, tuyết và màn hình thời tiết.</p>
    ${TR[4]}${TR[5]}${TR[6]}
    ${wxPlHtml()}
  </section>
  <section class="acp-card st-card" id="st-mun" data-hl="st-mun"><h2><span class="st-ic" aria-hidden="true">🐈‍⬛</span>${bi("Mèo na", "na the cat")}</h2><p class="acp-d">Trợ lý mèo ở góc màn hình. Cài đặt của na chỉ áp dụng cho máy đang dùng – máy khác giữ lựa chọn riêng.</p>
    ${munPrefHtml()}
  </section>`; })()}
  <section class="acp-card st-card st-srv" id="st-srv" data-hl="st-srv"><h2><span class="st-ic" aria-hidden="true">🖥️</span>${bi("Máy chủ bot", "Bot server")}</h2><p class="acp-d">${bi("Nơi bot chạy, khoá kết nối và cập nhật phiên bản.", "Where the bot runs, its key and updates.")}</p><div id="srvOut"><p class="acp-d">${bi("Đang tải…", "Loading…")}</p></div></section>
  </div>
  </div>
  </div>`;
}

function planTable() {
  const P = PLANS || { plans: {}, order: [] }, ks = P.order || Object.keys(P.plans);
  const feats = [...new Set(ks.flatMap((k) => P.plans[k].features))], cur = ME?.eff_plan;
  const col = (k) => (k === cur ? ' class="cur"' : "");
  return `<h2>Gói & quyền lợi</h2><div class="acp-pt-w"><table class="acp-pt"><thead><tr><th class="f">Tính năng</th>${ks.map((k) => `<th${col(k)}><span>${esc(P.plans[k].name)}</span>${k === cur ? "<i>Đang dùng</i>" : ""}</th>`).join("")}</tr></thead><tbody>
    ${feats.map((f) => `<tr><td class="f">${esc(featName(f))}</td>${ks.map((k) => `<td${col(k)}>${P.plans[k].features.includes(f) ? '<span class="ok" aria-label="có">✓</span>' : '<span class="no" aria-label="không">–</span>'}</td>`).join("")}</tr>`).join("")}
    <tr><td class="f">Danh mục / theo dõi / cảnh báo</td>${ks.map((k) => { const L = P.plans[k].limits || {}; return `<td${col(k)}><span class="lim">${L.holdings} / ${L.watch} / ${L.alerts}</span></td>`; }).join("")}</tr>
  </tbody></table></div>`;
}

// chia 8 nhóm vào 1 / 2 / 3 cột theo bề rộng thật (bảng phụ mở / đóng cũng tính) – chuyển nguyên thẻ nên nút, ô đang nhập giữ nguyên
const ST_LAY = { 1: [["acTrade", "pvBx", "st-srv", "st-nt", "st-ui", "st-deco", "st-wx", "st-mun"]], 2: [["acTrade", "pvBx", "st-srv", "st-ui", "st-mun"], ["st-nt", "st-deco", "st-wx"]], 3: [["acTrade", "pvBx", "st-srv", "st-deco"], ["st-nt", "st-ui"], ["st-wx", "st-mun"]] };
const ACX_LAY = { 1: [["acx-st", "acx-ms", "acx-sc", "acx-2f", "acx-dv", "acx-cn", "acx-pf", "acx-pw", "acx-lg", "acx-dt"]], 2: [["acx-st", "acx-sc", "acx-dv", "acx-dt"], ["acx-ms", "acx-2f", "acx-cn", "acx-pf", "acx-pw", "acx-lg"]], 3: [["acx-st", "acx-sc"], ["acx-ms", "acx-2f", "acx-dv", "acx-dt"], ["acx-cn", "acx-pf", "acx-pw", "acx-lg"]] };
function stLay(sel = ".st-cols", LAY = ST_LAY) {
  const g = $(sel); if (!g) return;
  const fit = () => { const w = g.clientWidth; if (!w) return; const n = Math.min(w >= 1180 ? 3 : w >= 760 ? 2 : 1, Object.keys(LAY).length); if (+g.dataset.n === n) return; g.dataset.n = n; g.style.setProperty("--stn", n);
    const E = Object.fromEntries(LAY[1][0].map((id) => [id, document.getElementById(id)])), cols = LAY[n].map((ids) => { const c = document.createElement("div"); c.className = "st-col"; ids.forEach((id) => E[id] && c.append(E[id])); return c; }); g.replaceChildren(...cols); };
  fit(); new ResizeObserver(fit).observe(g);
}
// ---- ✨ PHẦN RIÊNG CỦA ANH (Jason 22/12 "wow hơn nữa, personalized hơn nữa"): tính từ lệnh THẬT đã đóng của chính anh (window.lvClosed – cùng nguồn trang Kết quả)
const ACX = { R: null, D: null };
const acxM = (v, d) => { const k = d ?? 2, z = +(+v).toFixed(k); return `${z > 0 ? "+" : z < 0 ? "−" : ""}$${nf(Math.abs(z), k)}`; };
const acxDM = (d) => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const acxDay = (d, k) => new Date(Date.parse(d + "T00:00:00Z") + k * 864e5).toISOString().slice(0, 10);
const acxPick = () => (Array.isArray(UIP.pk) && UIP.pk.length ? UIP.pk : ["bal", "day", "open", "mon"]);
function acxKpis() {
  const L = LVS.d?.live, d = L?.day, b0 = L && d != null ? L.bal - d : 0, sg = (v) => (v > 0 ? "+" : v < 0 ? "−" : ""), R = ACX.R, D = ACX.D, o = {}, S = "#/bot/stats/live";
  if (L && L.bal != null) { o.bal = { n: bi("Số dư", "Balance"), t: L.env === "live" ? bi("Binance thật", "Binance live") : "Binance Demo", v: `$${nf(L.bal, 2)}`, h: "#/wallet" }; o.day = { n: bi("Hôm nay", "Today"), t: bi("Hôm nay", "Today"), v: d == null ? "—" : acxM(d), c: cls(d), s: b0 > 0 ? `${sg(d)}${nf(Math.abs(d / b0 * 100), 2)}%` : "", h: S }; o.open = { n: bi("Lệnh đang mở", "Open trades"), t: bi("Lệnh đang mở", "Open trades"), v: lvOpenN(L), h: "#/bot/scalp" }; }
  if (R?.length) { const m = vnToday().slice(0, 7), M = R.filter((x) => x.d.startsWith(m)).reduce((a, x) => a + x.pnl, 0), w30 = acxDay(vnToday(), -29), Q = R.filter((x) => x.d >= w30), tot = R.reduce((a, x) => a + x.pnl, 0);
    o.mon = { n: bi("Tháng này", "This month"), t: bi(`Tháng ${+m.slice(5)}`, "This month"), v: acxM(M), c: cls(M), h: S }; o.tot = { n: bi("Tổng từ đầu", "All time"), t: bi("Tổng từ đầu", "All time"), v: acxM(tot), c: cls(tot), h: S };
    if (Q.length >= 10) o.win = { n: bi("Tỉ lệ thắng 30 ngày", "30-day win rate"), t: bi("Thắng, 30 ngày", "Win rate, 30 d"), v: `${nf(Q.filter((x) => x.pnl > 0).length / Q.length * 100, 0)}%`, h: S };
    o.str = { n: bi("Chuỗi ngày lời", "Green streak"), t: bi("Chuỗi ngày lời", "Green streak"), v: bi(`${D.cur} ngày`, `${D.cur} d`), h: S }; o.num = { n: bi("Số lệnh đã đóng", "Closed trades"), t: bi("Lệnh đã đóng", "Closed trades"), v: nf(R.length, 0), h: S }; }
  return o;
}
function acxPickDraw() {
  const o = $("#acxPl"), KP = acxKpis(), P = acxPick(); if (!o || o.hidden) return;
  o.innerHTML = `<small>${bi("Bấm để thêm hoặc bỏ, tối đa 5 số. Áp dụng cho mọi máy của anh.", "Tap to add or remove, up to 5. Applies to all your devices.")}</small><div>${Object.entries(KP).map(([k, x]) => `<button type="button" class="chip sm${P.includes(k) ? " on" : ""}" data-pk="${k}" aria-pressed="${P.includes(k)}">${x.n}</button>`).join("")}</div>`;
  $$("[data-pk]", o).forEach((b) => (b.onclick = async () => { const k = b.dataset.pk, h = P.includes(k); if (!h && P.length >= 5) { toast(bi("Tối đa 5 số – bỏ bớt một số trước", "Up to 5 – remove one first"), { type: "info" }); return; } if (h && P.length <= 1) { toast(bi("Giữ lại ít nhất 1 số", "Keep at least one"), { type: "info" }); return; }
    UIP = { ...UIP, pk: h ? P.filter((x) => x !== k) : [...P, k] }; acxPaint(); acxPickDraw(); try { await uiSave(); } catch (e) { toast(e.message, { type: "err" }); } }));
}
function acxDays(R) {      // gom theo ngày đóng lệnh (giờ VN), đủ mọi ngày từ lệnh đầu tới hôm nay
  const G = {}; for (const x of R) { const g = (G[x.d] ||= { p: 0, n: 0, w: 0 }); g.p += x.pnl; g.n++; g.w += x.pnl > 0; }
  const d0 = Object.keys(G).sort()[0], td = vnToday(), A = []; let c = 0; for (let d = d0; d <= td; d = acxDay(d, 1)) { const g = G[d] || { p: 0, n: 0, w: 0 }; c += g.p; A.push({ d, ...g, c }); }
  let cur = 0, best = 0, bE = null, k = 0; for (const x of A) { if (!x.n) continue; k = x.p > 0 ? k + 1 : 0; if (k > best) { best = k; bE = x.d; } } cur = k;
  return { A, cur, best, bE, top: A.reduce((a, x) => (x.p > a.p ? x : a), A[0]), low: A.reduce((a, x) => (x.p < a.p ? x : a), A[0]) };
}
function acxJourney(o, D) {
  const A = D.A, T = A[A.length - 1].c, W = 640, H = 150, lo = Math.min(0, ...A.map((x) => x.c)), hi = Math.max(0, ...A.map((x) => x.c)), Y = (v) => 8 + (hi - v) / Math.max(1e-9, hi - lo) * (H - 16), X = (i) => A.length < 2 ? W : i / (A.length - 1) * W;
  const V = A.filter((x) => x.n).map((x) => Math.abs(x.p)).sort((a, b) => a - b), q = (f) => V[Math.floor((V.length - 1) * f)] || 0, L = [q(0.35), q(0.7), q(0.9)], lv = (v) => 1 + L.filter((t) => Math.abs(v) > t).length, dow = (d) => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7, pad = dow(A[0].d);
  const gd = A.filter((x) => x.n && x.p > 0).length, td = A.filter((x) => x.n).length, info = (x) => `<b>${acxDM(x.d)}</b> ${x.n ? `<span class="${cls(x.p)}"><s>${acxM(x.p)}</s></span> · ${bi(`${x.n} lệnh, lời ${x.w}`, `${x.n} trades, ${x.w} green`)} · ${bi("cộng dồn", "running")} <s>${acxM(x.c)}</s>` : bi("không đóng lệnh nào", "no trades closed")}`;
  const P = A.map((x, i) => `${X(i).toFixed(1)},${Y(x.c).toFixed(1)}`).join(" ");
  o.innerHTML = `<div class="jr-h"><h2>${bi("Hành trình của anh", "Your journey")}</h2><b class="${cls(T)}"><s>${acxM(T)}</s></b><small>${bi(`lời lỗ mọi lệnh thật đã đóng trong ${A.length} ngày, từ ${acxDM(A[0].d)}. ${gd} trong ${td} ngày có lệnh là ngày lời.`, `all closed live trades over ${A.length} days since ${acxDM(A[0].d)}. ${gd} of ${td} trading days were green.`)}</small></div>
    <div class="jr-c" id="jrC"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${bi("Đường lời lỗ cộng dồn", "Running profit line")}"><line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="z"/><polygon points="0,${Y(0).toFixed(1)} ${P} ${W},${Y(0).toFixed(1)}" class="a ${cls(T)}"/><polyline points="${P}" class="l ${cls(T)}"/></svg><i class="jr-v" hidden></i></div>
    <div class="jr-g" role="group" aria-label="${bi("Lời lỗ từng ngày", "Daily results")}"><div class="jr-w" aria-hidden="true">${(EN ? ["Mon", "", "Wed", "", "Fri", "", "Sun"] : ["T2", "", "T4", "", "T6", "", "CN"]).map((t) => `<span>${t}</span>`).join("")}</div><div class="jr-d">${"<u></u>".repeat(pad)}${A.map((x, i) => `<button type="button" data-jd="${i}" class="${x.n ? (x.p >= 0 ? "g" : "r") + lv(x.p) : "n"}" aria-label="${acxDM(x.d)}: ${x.n ? acxM(x.p) : bi("không có lệnh", "no trades")}"></button>`).join("")}</div></div>
    <p class="jr-i" id="jrI" aria-live="polite">${info(A[A.length - 1])}</p>`;
  const c = $("#jrC"), v = c.querySelector(".jr-v"), sh = (i) => { const x = A[i]; if (!x) return; $("#jrI").innerHTML = info(x); v.hidden = false; v.style.left = X(i) / W * 100 + "%"; v.style.top = Y(x.c) / H * 100 + "%"; $$(".jr-d .on").forEach((b) => b.classList.remove("on")); $(`[data-jd="${i}"]`)?.classList.add("on"); };
  c.onpointermove = c.onpointerdown = (e) => { const b = c.getBoundingClientRect(); sh(Math.max(0, Math.min(A.length - 1, Math.round((e.clientX - b.left) / b.width * (A.length - 1))))); };
  $$("[data-jd]", o).forEach((b) => { b.onpointerenter = b.onfocus = b.onclick = () => sh(+b.dataset.jd); }); const g = o.querySelector(".jr-g"); g.scrollLeft = g.scrollWidth;
}
function acxStyle(o, R) {
  const G = (F) => ({ n: F.length, p: F.reduce((a, x) => a + x.pnl, 0), w: F.filter((x) => x.pnl > 0).length / Math.max(1, F.length) * 100, b: F.reduce((a, x) => a + x.bps, 0) / Math.max(1, F.length) }), me = R.filter((x) => x.strat === "man"), bot = R.filter((x) => x.strat !== "man"), hand = bot.filter((x) => /^(MANUAL|UX|EXCH)$/.test(x.why || "")), auto = bot.filter((x) => !/^(MANUAL|UX|EXCH)$/.test(x.why || ""));
  const row = [[bi("Lệnh anh tự vào", "Your own entries"), G(me)], [bi("Bot vào, anh đóng", "Bot entry, your exit"), G(hand)], [bi("Bot tự vào tự đóng", "Fully automatic"), G(auto)]].filter((x) => x[1].n), mx = Math.max(...row.map((x) => Math.abs(x[1].p)), 1e-9);
  const best = (F, f, min) => { const M = {}; for (const x of F) { const k = f(x); (M[k] ||= []).push(x); } return Object.entries(M).filter(([, v]) => v.length >= min).map(([k, v]) => ({ k, ...G(v) })).sort((a, b) => b.b - a.b); }, L = [], pc = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v) / 100, 2)}%`;
  if (me.length >= 20) {
    const H = best(me, (x) => { const h = (new Date(jTms(x.t1)).getUTCHours() + 7) % 24; return h < 6 ? bi("0 đến 6 giờ", "0–6h") : h < 12 ? bi("6 đến 12 giờ", "6–12h") : h < 18 ? bi("12 đến 18 giờ", "12–18h") : bi("18 đến 24 giờ", "18–24h"); }, 10), S = best(me, (x) => (x.side > 0 ? "Long" : "Short"), 10);
    if (H.length > 1) L.push([bi("Giờ vào lệnh hợp với anh", "Your best hours"), H[0].k, bi(`trung bình ${pc(H[0].b)} mỗi lệnh, ${H[0].n} lệnh. Kém nhất là ${H[H.length - 1].k}, ${pc(H[H.length - 1].b)}`, `${pc(H[0].b)} per trade over ${H[0].n}. Weakest: ${H[H.length - 1].k}, ${pc(H[H.length - 1].b)}`)]);
    if (S.length > 1) L.push([bi("Chiều hợp tay", "Better side"), S[0].k, bi(`thắng ${nf(S[0].w, 0)}% trong ${S[0].n} lệnh. ${S[1].k} thắng ${nf(S[1].w, 0)}% trong ${S[1].n} lệnh`, `${nf(S[0].w, 0)}% of ${S[0].n}. ${S[1].k}: ${nf(S[1].w, 0)}% of ${S[1].n}`)]);
    const C = {}; me.forEach((x) => { const k = x.k.split(":")[0]; (C[k] ||= []).push(x); }); const c = Object.entries(C).sort((a, b) => b[1].length - a[1].length)[0]; if (c && c[1].length >= 3) { const g = G(c[1]); L.push([bi("Coin anh đánh nhiều nhất", "Most traded coin"), esc(c[0]), bi(`${g.n} lệnh, thắng ${nf(g.w, 0)}%, `, `${g.n} trades, ${nf(g.w, 0)}% won, `) + `<s>${acxM(g.p)}</s>`]); }
    const hw = me.filter((x) => x.pnl > 0 && x.hold > 0).map((x) => x.hold).sort((a, b) => a - b), hl = me.filter((x) => x.pnl <= 0 && x.hold > 0).map((x) => x.hold).sort((a, b) => a - b), md = (a) => a[a.length >> 1], ht = (s) => (s < 7200 ? bi(`${nf(s / 60, 0)} phút`, `${nf(s / 60, 0)} min`) : s < 172800 ? bi(`${nf(s / 3600, 1)} giờ`, `${nf(s / 3600, 1)} h`) : bi(`${nf(s / 86400, 1)} ngày`, `${nf(s / 86400, 1)} d`));
    if (hw.length >= 10 && hl.length >= 10) { const x = md(hl) / md(hw); L.push([bi("Giữ lệnh lời thường", "Typical winner held"), ht(md(hw)), x > 1.5 ? bi(`lệnh lỗ thường giữ ${ht(md(hl))}, lâu gấp ${nf(x, 1)} lần. Đáng xem lại cách cắt lỗ`, `losers ${ht(md(hl))}, ${nf(x, 1)}× longer. Worth reviewing how you cut losses`) : bi(`lệnh lỗ thường giữ ${ht(md(hl))}`, `losers ${ht(md(hl))}`)]); }
  }
  o.innerHTML = `<h2>${bi("Phong cách của anh", "Your style")}</h2><ul class="st-cmp">${row.map(([t, g]) => `<li><span>${t}<small>${bi(`${g.n} lệnh, thắng ${nf(g.w, 0)}%`, `${g.n} trades, ${nf(g.w, 0)}% won`)}</small></span><b class="${cls(g.p)}"><s>${acxM(g.p)}</s></b><i><u class="${g.p >= 0 ? "g" : "r"}" style="width:${Math.max(1.5, Math.abs(g.p) / mx * 100)}%"></u></i></li>`).join("")}</ul>${L.length ? `<dl class="st-f">${L.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}</dd><small>${c}.</small></div>`).join("")}</dl><p class="acp-d">${bi("Rút từ quá khứ của chính anh, mẫu còn nhỏ nên chỉ để tham khảo.", "From your own history; small sample, for reference only.")}</p>` : `<p class="acp-d">${bi("Đủ 20 lệnh tự vào thì phần này sẽ chỉ ra giờ, chiều và coin hợp với anh.", "After 20 manual trades this shows your best hours, side and coins.")}</p>`}`;
}
const jTms = (s) => Date.parse(/Z$/.test(s) ? s : s + "Z");
function acxMiles(o, R, D) {
  const A = [...R].sort((a, b) => jTms(a.t2) - jTms(b.t2)), T = [100, 250, 500, 1000, 2000, 5000], nx = T.find((t) => t > A.length), dn = T.filter((t) => t <= A.length).slice(-2), bt = A.reduce((a, x) => (x.pnl > a.pnl ? x : a), A[0]), I = [];
  I.push([1, bi("Lệnh thật đầu tiên", "First live trade"), `${esc(A[0].k.split(":")[0])} ${A[0].side > 0 ? "Long" : "Short"}`, acxDM(A[0].d)]);
  dn.forEach((t) => I.push([1, bi(`Đủ ${nf(t, 0)} lệnh`, `${nf(t, 0)} trades`), bi("đã đóng trên Binance thật", "closed on Binance live"), acxDM(A[t - 1].d)]));
  if (bt.pnl > 0) I.push([1, bi("Lệnh lời nhất", "Best trade"), `${esc(bt.k.split(":")[0])} ${bt.side > 0 ? "Long" : "Short"}, <s>${acxM(bt.pnl)}</s>`, acxDM(bt.d)]);
  if (D.top.p > 0) I.push([1, bi("Ngày lời nhất", "Best day"), `<s>${acxM(D.top.p)}</s>, ${bi(`${D.top.n} lệnh`, `${D.top.n} trades`)}`, acxDM(D.top.d)]);
  if (D.best > 1) I.push([1, bi(`Chuỗi ${D.best} ngày lời liền`, `${D.best} green days in a row`), D.cur === D.best ? bi("đang kéo dài, kỷ lục của anh", "still going, your record") : bi(`kỷ lục của anh. Hiện tại: ${D.cur} ngày`, `your record. Now: ${D.cur}`), D.bE ? acxDM(D.bE) : ""]);
  const pr = nx ? A.length / nx * 100 : 0;
  o.innerHTML = `<h2>${bi("Cột mốc", "Milestones")}</h2><ul class="acx-l ms-l">${I.map(([, t, s, d]) => `<li class="ok"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.500a3.500 3.500 0 0 0 3.800 4M16 6h3.500a3.500 3.500 0 0 1-3.800 4M12 13v4M8.500 20h7"/></svg><span><b>${t}</b><small>${s}</small></span><time>${d}</time></li>`).join("")}</ul>${nx ? `<div class="ms-n"><span>${bi(`Mốc kế: ${nf(nx, 0)} lệnh`, `Next: ${nf(nx, 0)} trades`)}</span><small>${bi(`còn ${nf(nx - A.length, 0)}`, `${nf(nx - A.length, 0)} to go`)}</small><i><u style="width:${pr.toFixed(1)}%"></u></i></div>` : ""}`;
}
async function acxMine() {
  const J = $("#acxJr"); if (!J) return;
  try { await lazyJs("app-bot.js"); const R = await window.lvClosed(); if (!$("#acxJr")) return; if (!R.length) return; ACX.R = R; ACX.D = acxDays(R);
    [["#acxJr", (o) => acxJourney(o, ACX.D)], ["#acx-st", (o) => acxStyle(o, R)], ["#acx-ms", (o) => acxMiles(o, R, ACX.D)]].forEach(([q, f]) => { const o = $(q); if (!o) return; o.hidden = false; f(o); }); acxPaint(); acxPickDraw(); window.acxJump?.();
  } catch (e) { J.hidden = false; J.innerHTML = `<p class="acp-d">${bi("Chưa tải được phần hành trình", "Couldn't load your journey")} – ${esc(e.message)}</p>`; }
}
// ---- 👤 HỒ SƠ 2.0 (Jason 22/12): số thật ở đầu trang · độ an toàn · kết nối · hoạt động · dữ liệu. Vẽ lại mỗi lượt cập nhật nhẹ (updDot gọi window.acxDraw), chỉ thay phần đổi.
const acxSet = (el, h) => { if (!el || el.__h === h) return false; el.__h = h; el.innerHTML = h; return true; };
const BX_KEYS = "https://www.binance.com/en/my/settings/api-management";
function acxPaint() {
  if (!$("#acxK")) return;
  const L = LVS.d?.live, S = srvSt(), KP = acxKpis(), on = acxPick().filter((k) => KP[k]);
  $("#acxK").dataset.n = on.length;
  acxSet($("#acxK"), on.map((k) => { const x = KP[k]; return `<a href="${x.h}"><small>${x.t}</small><b class="${x.c || ""}">${x.v}</b>${x.s ? `<i class="${x.c || ""}">${x.s}</i>` : ""}</a>`; }).join(""));
  { const o = $("#acxHi"), h = (new Date(Date.now() + 7 * 36e5)).getUTCHours(), T = ACX.R?.filter((x) => x.d === vnToday()), n = T?.length, w = T?.filter((x) => x.pnl > 0).length;
    acxSet(o, `${h < 5 ? bi("Khuya rồi, nghỉ sớm nhé", "It's late") : h < 11 ? bi("Chào buổi sáng", "Good morning") : h < 14 ? bi("Chào buổi trưa", "Good day") : h < 18 ? bi("Chào buổi chiều", "Good afternoon") : bi("Chào buổi tối", "Good evening")}${n ? ` · ${n === w ? bi(`hôm nay ${n} lệnh đóng đều lời`, `all ${n} trades closed green today`) : bi(`hôm nay đóng ${n} lệnh, lời ${w}`, `${n} closed today, ${w} green`)}` : ""}`);
    const a = $("#acxAm"); if (a) a.textContent = amtOff() ? bi("Hiện số tiền", "Show amounts") : bi("Che số tiền", "Hide amounts"); }
  const A = acScore(), box = $("#acxSc");
  if (ACD.d && acxSet(box, `<div class="acx-s ${A.cl}"><b>${A.pct}</b><span><strong>${A.w}</strong><small>${bi(`đạt ${A.okN} trong ${A.n} mục kiểm tra`, `${A.okN} of ${A.n} checks passed`)}</small></span></div>
    <div class="acx-bar" aria-hidden="true">${A.list.map((x) => `<i style="flex:${x.p}" class="${x.ok == null ? "na" : x.ok ? "ok" : "no"}"></i>`).join("")}</div>
    <ul class="acx-l">${[...A.list].sort((a, b) => (a.ok === false ? 0 : a.ok == null ? 1 : 2) - (b.ok === false ? 0 : b.ok == null ? 1 : 2) || b.p - a.p).map((x) => `<li data-k="${x.k}" class="${x.ok == null ? "na" : x.ok ? "ok" : "no"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${x.ok == null ? bi("chưa rõ", "unknown") : x.ok ? bi("đạt", "passed") : bi("chưa đạt", "failed")}">${x.ok ? '<path d="m5 12.5 4.5 4.5L19 7.5"/>' : x.ok == null ? '<path d="M6 12h12"/>' : '<path d="M12 6v7M12 17.5v.01"/>'}</svg><span><b>${x.t}</b><small>${x.ok == null ? bi("chưa đọc được, không tính điểm", "couldn't check, not scored") : x.d}</small></span>${x.ok === false && x.f ? `<button type="button" class="btn sm" data-acx="${x.k}">${x.f}</button>` : ""}</li>`).join("")}</ul>`)) $$("[data-acx]", box).forEach((b) => (b.onclick = () => acxFix(b)));
  const cn = (ic, t, sub, st, cl, act = "") => `<div class="acp-dv"><span class="acp-di" aria-hidden="true">${ic}</span><span class="acp-dt"><b>${t}</b><small>${sub ? sub + " · " : ""}<span class="${cl}">${st}</span></small></span>${act}</div>`, sv = (p) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const R = L?.restr, P = ACD.d?.subs?.subs, np = ACD.d?.np, go = (h, t, hl) => `<a class="btn sm" href="${h}"${hl ? ` data-hl="${hl}"` : ""}>${t}</a>`, mo = bi("Mở", "Open");
  acxSet($("#acxCn"), (L ? cn(sv('<path d="M12 3 7.5 7.5 12 12l4.5-4.5zM12 12l-4.5 4.5L12 21l4.5-4.5zM3 12l2.5-2.5L8 12l-2.5 2.5zM16 12l2.5-2.5L21 12l-2.5 2.5z"/>'), L.env === "live" ? bi("Binance thật", "Binance live") : "Binance Demo", R ? [R.w ? bi("rút được tiền", "can withdraw") : bi("không rút được tiền", "no withdrawals"), R.ip ? bi("giới hạn IP", "IP-locked") : bi("chưa giới hạn IP", "no IP limit")].join(" · ") : "", L.on ? bi("bot đang nối", "bot connected") : bi("bot đang tắt", "bot off"), L.on ? "on" : "", go("#/settings", mo, "st-bx")) : "")
    + (S ? cn(sv('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>'), bi("Máy chủ bot", "Bot server"), "", S.t, S.down ? "dn" : S.old || S.up ? "" : "on", go("#/settings", mo, "st-srv")) : "")
    + cn(sv('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 12h-8"/>'), "Google", "", ME.google ? bi("đã gắn, dùng để đăng nhập", "linked for sign-in") : bi("chưa gắn", "not linked"), ME.google ? "on" : "")
    + (np ? cn(sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'), bi("Email nhận tin", "Alert email"), esc(np.email_to || ME.email), np.email === "off" ? bi("đang tắt", "off") : bi("đang bật", "on"), np.email === "off" ? "" : "on", go("#/settings", mo, "st-nt")) : "")
    + (P || []).map((x) => { const u = uaInfo(x.ua); return cn(DEV_IC[u.kind], bi(`Báo về ${u.name}`, `Push to ${u.name}`), x.last_ok ? bi(`tin gần nhất ${agoShort(x.last_ok)}`, `last alert ${agoShort(x.last_ok)}`) : bi("chưa gửi tin nào", "nothing sent yet"), np?.push === "off" ? bi("mức gửi đang tắt", "level is off") : x.fails > 0 ? bi(`lỗi ${x.fails} lần`, `${x.fails} failures`) : bi("đang nhận", "receiving"), np?.push === "off" ? "" : x.fails > 0 ? "dn" : "on"); }).join(""));
}
window.acxDraw = acxPaint;
// từ cột ảnh đại diện bấm "Xem" → cuộn tới đúng dòng và nháy viền cho dễ thấy
window.acxJump = () => { const k = window.__acxJ, b = k && $("#acxSc")?.querySelector(`[data-k="${k}"]`); if (!b || !b.offsetParent) return; window.__acxJ = null; b.scrollIntoView({ block: "center", behavior: "smooth" }); b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 2600); };
async function acxFix(b) {
  const k = b.dataset.acx, to = (id, f) => { $(id)?.scrollIntoView({ block: "center", behavior: "smooth" }); if (f) setTimeout(() => $(f)?.focus({ preventScroll: true }), 350); };
  if (k === "pw") to("#acx-pw", "#pwNew"); else if (k === "mfa") { to("#acx-2f"); setTimeout(() => $("#m2Go")?.focus({ preventScroll: true }), 350); } else if (k === "dev") to("#acx-dv"); else if (k === "srv") srvUp(); else if (k === "wd" || k === "ip") window.open(BX_KEYS, "_blank", "noopener");
  else if (k === "push") { b.disabled = true;
    try { if (!ACD.d?.ps?.on) await pushEnable(); const np = ACD.d?.np; if (np?.push === "off") await api("notify", "PUT", { ...np, push: "normal", updated: new Date().toISOString() }); window.__acC = null; await acData(true); acxPaint(); toast(bi("Đã bật báo động về máy này", "Alerts turned on for this device"), { type: "ok" }); } catch (e) { b.disabled = false; toast(e.message, { type: "err" }); } }
}
// 🔐 thẻ Đăng nhập 2 lớp: bật (quét QR → nhập mã → cất mã dự phòng), tạo lại mã dự phòng, tắt. Mã QR vẽ ngay trên máy, không gửi khoá cho trang nào khác.
async function ac2fDraw() {
  const o = $("#ac2f"); if (!o) return; let S; try { S = await api("auth/mfa"); } catch (e) { o.innerHTML = `<p class="acp-d">${bi("Chưa đọc được trạng thái", "Couldn't load")} – ${esc(e.message)}</p>`; return; }
  const done = () => { acData(true).then(acxPaint); acxLog(); }, code = (id) => `<input id="${id}" class="mfa-in" inputmode="numeric" autocomplete="one-time-code" maxlength="11" placeholder="000000" aria-label="${bi("Mã 6 số", "6-digit code")}">`;
  const show = (L, first) => { const tx = L.join("\n"); o.innerHTML = `<p><b>${first ? bi("Đã bật. Cất 8 mã dự phòng này trước khi đóng.", "On. Save these 8 backup codes first.") : bi("8 mã dự phòng mới. Mã cũ đã hết hiệu lực.", "8 new backup codes. The old ones no longer work.")}</b></p><p class="acp-d">${bi("Mất điện thoại thì dùng mã này để vào, mỗi mã một lần. Chỉ hiện đúng lần này.", "Use one if you lose your phone; each works once. Shown only now.")}</p><div class="m2-codes">${L.map((c) => `<code>${c}</code>`).join("")}</div><div class="acp-foot"><button type="button" class="btn" id="m2Cp">${bi("Sao chép", "Copy")}</button><button type="button" class="btn" id="m2Dl">${bi("Tải về", "Download")}</button><button type="button" class="btn primary" id="m2Ok">${bi("Tôi đã cất", "I saved them")}</button></div>`;
    $("#m2Cp").onclick = async () => { try { await navigator.clipboard.writeText(tx); toast(bi("Đã sao chép 8 mã", "Copied"), { type: "ok" }); } catch (e) { toast(bi("Máy không cho sao chép – bấm Tải về", "Copy blocked – use Download"), { type: "warn" }); } };
    $("#m2Dl").onclick = () => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob(["MyBit – mã dự phòng đăng nhập\n\n" + tx + "\n"], { type: "text/plain" })); a.href = u; a.download = "mybit-ma-du-phong.txt"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9e3); }; $("#m2Ok").onclick = ac2fDraw; done(); };
  if (S.on) {
    o.innerHTML = `<p class="acp-d"><span class="acp-st on">${bi("Đang bật", "On")}</span> ${bi(`từ ${new Date(S.at).toLocaleDateString(NLOC)} · còn ${S.left} mã dự phòng`, `since ${new Date(S.at).toLocaleDateString(NLOC)} · ${S.left} backup codes left`)}</p><p class="acp-d">${bi("Mỗi lần đăng nhập, và trước khi nới tiền thật, trang sẽ hỏi mã. Tắt bot hay đóng lệnh thì không bao giờ hỏi.", "Asked at sign-in and before loosening real-money access. Turning the bot off or closing trades never asks.")}</p>
      ${acRow(bi("Mã đang hiện", "Current code"), bi("cần cho cả hai nút dưới", "needed for both"), code("m2C"))}<div class="acp-foot"><button type="button" class="btn" id="m2New">${bi("Tạo mã dự phòng mới", "New backup codes")}</button><button type="button" class="btn danger" id="m2Off">${bi("Tắt 2 lớp", "Turn off")}</button></div>`;
    $("#m2New").onclick = async (e) => { e.currentTarget.disabled = true; try { show((await api("auth/mfa_codes", "POST", { code: $("#m2C").value })).codes); } catch (x) { toast(x.message, { type: "err" }); $("#m2New").disabled = false; } };
    $("#m2Off").onclick = async (e) => { const b = e.currentTarget; if (!confirmIn(b, bi("Bấm lần nữa để tắt", "Click again to turn off"))) return; try { await api("auth/mfa_off", "POST", { code: $("#m2C").value }); toast(bi("Đã tắt đăng nhập 2 lớp", "Two-step sign-in off"), { type: "warn" }); ac2fDraw(); done(); } catch (x) { toast(x.message, { type: "err" }); } }; return;
  }
  o.innerHTML = `<p class="acp-d">${bi("Ngoài mật khẩu, cần thêm mã 6 số trên điện thoại của anh. Kẻ gian có mật khẩu cũng không vào được, không bật được tiền thật.", "Sign-in also needs a 6-digit code from your phone. A stolen password alone can't get in or enable real money.")}</p>${ME.has_pw ? acRow(bi("Mật khẩu hiện tại", "Current password"), "", `<input id="m2P" type="password" autocomplete="current-password" placeholder="••••••••">`) : ""}<div class="acp-foot"><button type="button" class="btn primary" id="m2Go">${bi("Bật đăng nhập 2 lớp", "Turn on")}</button></div>`;
  $("#m2Go").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { const k = await api("auth/mfa_start", "POST", { password: $("#m2P")?.value || "" }); await lazyJs("vendor/qrcode.js"); const q = window.qrcode(0, "M"); q.addData(k.uri); q.make();
      o.innerHTML = `<ol class="m2-s"><li><b>${bi("Quét mã bằng ứng dụng", "Scan with an app")}</b><small>${bi("Google Authenticator, Microsoft Authenticator, 1Password, hoặc Mật khẩu của iPhone.", "Google or Microsoft Authenticator, 1Password, or iPhone Passwords.")}</small><div class="m2-q">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><small>${bi("Đang dùng chính điện thoại này?", "On this phone?")}</small><div class="m2-k"><a class="btn sm" href="${esc(k.uri)}">${bi("Mở ứng dụng mã", "Open app")}</a><button type="button" class="btn sm" id="m2K">${bi("Sao chép khoá", "Copy key")}</button></div></li><li><b>${bi("Nhập mã đang hiện trong ứng dụng", "Enter the code it shows")}</b><div class="m2-k">${code("m2C")}<button type="button" class="btn primary" id="m2On">${bi("Xác nhận", "Confirm")}</button><button type="button" class="btn" id="m2X">${bi("Huỷ", "Cancel")}</button></div></li></ol>`;
      $("#m2K").onclick = async () => { try { await navigator.clipboard.writeText(k.secret); toast(bi("Đã sao chép khoá, dán vào ứng dụng mã", "Key copied"), { type: "ok" }); } catch (x) { toast(k.secret, { ms: 20000 }); } }; $("#m2X").onclick = ac2fDraw;
      const on = async () => { const z = $("#m2On"); if (z.disabled) return; z.disabled = true; try { show((await api("auth/mfa_on", "POST", { code: $("#m2C").value })).codes, true); } catch (x) { z.disabled = false; toast(x.message, { type: "err" }); } }; $("#m2On").onclick = on; $("#m2C").onkeydown = (x) => { if (x.key === "Enter") on(); };
    } catch (x) { b.disabled = false; toast(x.message, { type: "err" }); } };
}
async function acxLog() {
  const o = $("#acxLg"); if (!o) return; let j; try { j = await api("auth/activity"); } catch (e) { o.innerHTML = `<p class="acp-d">${bi("Chưa tải được nhật ký", "Couldn't load activity")} – ${esc(e.message)}</p>`; return; }
  const N = { login: bi("Đăng nhập", "Signed in"), signup: bi("Tạo tài khoản", "Account created"), password: bi("Đổi mật khẩu", "Password changed"), reset: bi("Đặt lại mật khẩu", "Password reset"), email: bi("Đổi email đăng nhập", "Login email changed"), logout_all: bi("Đăng xuất tất cả thiết bị", "Logged out everywhere"), logout_others: bi("Đăng xuất các thiết bị khác", "Logged out other devices"), revoke: bi("Đăng xuất một thiết bị", "Logged out a device"), mfa_on: bi("Bật đăng nhập 2 lớp", "Two-step on"), mfa_off: bi("Tắt đăng nhập 2 lớp", "Two-step off"), mfa_codes: bi("Tạo mã dự phòng mới", "New backup codes") };
  const how = { password: bi("bằng mật khẩu", "with password"), google: bi("bằng Google", "with Google"), "google-signup": bi("bằng Google", "with Google"), signup: bi("lần đầu", "first time"), reset: bi("bằng link đặt lại", "via reset link") }, I = j?.items || [], row = (x) => `<li><b>${N[x.action] || esc(x.action)}</b>${x.how ? `<span>${[how[x.how], x.dev && esc(x.dev), x.place && esc(x.place)].filter(Boolean).join(" · ")}</span>` : ""}<time>${new Date(x.at).toLocaleString(NLOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time></li>`;
  o.innerHTML = I.length ? `<ul class="acx-log">${I.slice(0, 6).map(row).join("")}</ul>${I.length > 6 ? `<button type="button" class="btn sm" id="acxMore">${bi(`Xem thêm ${I.length - 6} mục`, `Show ${I.length - 6} more`)}</button>` : ""}` : `<p class="acp-d">${bi("Chưa có hoạt động nào được ghi.", "Nothing recorded yet.")}</p>`;
  const m = $("#acxMore"); if (m) m.onclick = () => { $(".acx-log").innerHTML = I.map(row).join(""); m.remove(); };
}
// bản sao dữ liệu: chỉ các mục của chính người dùng; KHÔNG lấy scalpkey (khoá máy chủ) hay phiên đăng nhập
const ACX_KEYS = ["portfolio", "watchlist", "journal", "groups", "assumptions", "profile", "views", "notify", "ui", "risk", "manalert", "botplan", "scalp", "scalpledger"];
async function acxExport(b) {
  const t = b.textContent, bad = [], data = {}; b.disabled = true; b.textContent = bi("Đang gom…", "Collecting…");
  await Promise.all(ACX_KEYS.map((k) => api(k).then((v) => { data[k] = v; }).catch(() => bad.push(k)))); b.disabled = false; b.textContent = t;
  if (bad.length === ACX_KEYS.length) { toast(bi("Không tải được dữ liệu – kiểm tra mạng rồi thử lại", "Couldn't load your data – check the connection"), { type: "err" }); return; }
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify({ app: "MyBit", exported: new Date().toISOString(), missing: bad, data }, null, 1)], { type: "application/json" })); a.href = u; a.download = `mybit-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  toast(bad.length ? bi(`Đã tải, nhưng thiếu ${bad.length} mục: ${bad.join(", ")}`, `Downloaded, ${bad.length} missing: ${bad.join(", ")}`) : bi("Đã tải bản sao dữ liệu", "Copy downloaded"), { type: bad.length ? "warn" : "ok" });
}
function acxBind() {
  stLay(".acx-cols", ACX_LAY); acxPaint(); ac2fDraw(); acxMine();
  $("#acxPk").onclick = (e) => { const o = $("#acxPl"); o.hidden = !o.hidden; e.currentTarget.setAttribute("aria-expanded", String(!o.hidden)); e.currentTarget.textContent = o.hidden ? bi("Chọn số hiện ở đây", "Choose figures") : bi("Xong", "Done"); acxPickDraw(); };
  $("#acxAm").onclick = () => { amtOff(!amtOff()); acxPaint(); }; acData().then(() => { acxPaint(); window.acxJump(); }); acxLog();
  $("#acxEx").onclick = (e) => acxExport(e.currentTarget);
  $("#acxCl").onclick = async () => { clearLocal(); await clearCaches(); location.reload(); };
  const n = $("#pwNew"), h = $("#pwHint"); if (n) n.oninput = () => { const v = n.value, k = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((x) => x.test(v)).length, c = !v ? "" : v.length < 8 ? "dn" : v.length >= 14 || (v.length >= 10 && k >= 3) ? "on" : "wn"; h.className = c; h.textContent = !v ? bi("Ít nhất 8 ký tự", "At least 8 characters") : c === "dn" ? bi(`Còn thiếu ${8 - v.length} ký tự`, `${8 - v.length} more needed`) : c === "on" ? bi("Mạnh", "Strong") : bi("Tạm được, dài hơn sẽ an toàn hơn", "OK, longer is safer"); };
}
// 🖥️ Máy chủ bot: phần này nằm trong tệp bot (tải khi cần) → gọi qua cửa window.srvCard
async function stSrv() { try { await lazyJs("app-bot.js"); await window.srvCard?.($("#srvOut")); } catch (e) { const o = $("#srvOut"); if (o) o.innerHTML = `<p class="acp-d">${bi("Chưa tải được phần máy chủ", "Couldn't load")} – ${esc(e.message)}</p>`; } }

// khung "Kết nối Binance cho lệnh tay" trong trang Tài khoản; đến từ nút "Cài đặt khoá →" thì cuộn thẳng tới khung
async function acBx() { await bxPanel(); if (window.__acJump === "bx") { window.__acJump = null; setTimeout(() => $("#pvBx")?.scrollIntoView({ block: "start", behavior: "smooth" }), 60); } }

async function viewAccount(tab) {
  window.__acT = tab || window.__acT || "me";
  await Promise.all([plansData(), loadSettings()]);
  if (!multiUser()) { await loadSettings(); app().innerHTML = `<div class="ph"><h1>${bi("Cài đặt", "Settings")}</h1></div><div class="acp">${acTradeHtml()}<section class="panel" id="pvBx"></section></div><div class="panel"><p>Trang đang chạy chế độ một chủ sở hữu (đăng nhập qua Cloudflare Access). Khi bật chế độ nhiều người dùng (gắn cơ sở dữ liệu D1), mỗi người có tài khoản, danh mục và thông báo riêng.</p></div><section class="panel sec">${planTable()}</section>`; acTradeBind(); acBx(); return; }
  // đổi qua lại "Hồ sơ & bảo mật" ↔ "Cài đặt": dùng lại số đã tải trong 3 phút (trước mỗi lần đổi tab chờ 2 lượt gọi máy chủ ~2–3 giây – Jason 30/11)
  const AC = (window.__acC && Date.now() - window.__acC.t < 180e3) ? window.__acC : null;
  const [np, ps, subs] = AC ? [AC.np, await pushState(), AC.subs] : await Promise.all([api("notify").catch(() => ({})), pushState(), api("push/list").catch(() => ({ subs: [] }))]);
  if (!AC) window.__acC = { t: Date.now(), np, subs };
  const N = { push: np?.push || "normal", email: np?.email || "important", email_to: np?.email_to || "", kinds: np?.kinds || {} };
  const lv = (k, v) => `<select id="${k}">${[["all", "Tất cả"], ["normal", "Bình thường (bỏ tin nhỏ)"], ["important", "Chỉ việc quan trọng"], ["off", "Tắt"]].map(([a, b]) => `<option value="${a}" ${v === a ? "selected" : ""}>${b}</option>`).join("")}</select>`;
  app().innerHTML = acPage({ N, ps, subs, extra: acTradeHtml() + '<section class="panel" id="pvBx"></section>', pushWhen: "gửi ngay sau mỗi lượt cập nhật", levels: "“Quan trọng” = vị thế gần thanh lý, chạm cắt lỗ, xu hướng coin đang giữ đảo chiều, cảnh báo giá. “Bình thường” thêm đám đông futures cực đoan, mở khoá token lớn, đèn thị trường." });
  thSegBind(app()); uiPrefBind(); thPrefBind(); munPrefBind(); wxPlBind(); stLay(); acBx(); if (window.__acT === "me") acxBind(); if (window.__acT === "set") { stSrv(); window.__stkChk?.(); }
  if ($("#acEmEdit")) { const F = $("#acEmF");
    $("#acEmEdit").onclick = () => { F.hidden = false; $("#acEm").value = ""; $("#acEmPw").value = ""; $("#acEm").focus(); };
    $("#acEmX").onclick = () => { F.hidden = true; };
    $("#acEmSave").onclick = async () => { const em = $("#acEm").value.trim(), pw = $("#acEmPw").value; if (!em || !pw) { toast(bi("Nhập email mới và mật khẩu hiện tại", "Enter the new email and your current password")); return; }
      try { const j = await api("auth/email", "POST", { email: em, password: pw }); ME = { ...ME, ...j.me }; $("#acEmV").textContent = ME.email; const hp = $(".acp-id p"); if (hp) hp.textContent = ME.email; F.hidden = true; toast(bi(`Đã đổi email đăng nhập sang ${ME.email}`, `Login email changed to ${ME.email}`)); } catch (e) { toast(e.message); } }; }
  $("#acSave").onclick = async () => { try { const j = await api("auth/profile", "POST", { name: $("#acName").value }); ME = { ...ME, ...j.me }; $("#acNm").textContent = ME.name || "Tài khoản"; uiAvStyle($("#acAv")); toast("Đã lưu"); } catch (e) { toast(e.message); } };
  $("#pwSave").onclick = async () => { try { await api("auth/password", "POST", { old: $("#pwOld")?.value || "", new: $("#pwNew").value }); ME.has_pw = true; ACD.t = 0; toast("Đã đổi mật khẩu"); viewAccount(); } catch (e) { toast(e.message); } };
  acTradeBind();
  $("#acOut").onclick = logout;
  $("#acOutAll").onclick = async () => { if (!confirmIn($("#acOutAll"), bi("Bấm lần nữa để đăng xuất TẤT CẢ", "Click again to log out EVERYWHERE"))) return; await api("auth/logout_all", "POST").catch(() => {}); clearLocal(); await clearCaches(); location.href = "/login"; };
  acDevLoad();
  if ($("#puOn")) $("#puOn").onclick = async () => { try { await pushEnable(); toast("Đã bật thông báo đẩy"); window.__acC = null; viewAccount(); } catch (e) { toast(e.message); } };
  if ($("#puOff")) $("#puOff").onclick = async () => { await pushDisable(); toast("Đã tắt trên thiết bị này"); window.__acC = null; viewAccount(); };
  if ($("#puTest")) $("#puTest").onclick = async () => { const reg = await navigator.serviceWorker.getRegistration("/"); reg?.showNotification("MyBit", { body: "Thông báo đẩy hoạt động trên thiết bị này.", icon: "/icon.svg" }); };
  $("#nSave").onclick = async () => {
    const kinds = Object.fromEntries($$("[data-nk]").map((x) => [x.dataset.nk, x.checked]));
    __sysP = null; window.__acC = null; try { await api("notify", "PUT", { push: $("#nPush").value, email: $("#nEmail").value, email_to: $("#nTo").value.trim(), kinds, updated: new Date().toISOString() }); toast("Đã lưu cài đặt thông báo"); } catch (e) { toast(e.message); }
  };
}

// ---- thiết bị đang đăng nhập (mỗi lần đăng nhập = 1 phiên): xem, đăng xuất từng thiết bị, hoặc mọi thiết bị khác ngoài thiết bị này
function uaInfo(ua) {
  ua = String(ua || "");
  const os = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS"
    : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /CriOS|Chrome\//.test(ua) ? "Chrome"
    : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  const mob = /iPhone|Android.*Mobile|Mobile Safari/.test(ua), tab = /iPad|Android(?!.*Mobile)/.test(ua);
  return { name: [br || bi("Trình duyệt", "Browser"), os].filter(Boolean).join(" · "), kind: mob ? "phone" : tab ? "tablet" : "desktop" };
}

const DEV_IC = {
  phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  tablet: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8.5 20h7M12 16.5V20"/></svg>',
};

// bấm lần 1 đổi chữ nút thành lời xác nhận (3 giây), bấm lần 2 mới làm – thay hộp thoại confirm() của trình duyệt
function confirmIn(btn, msg) {
  if (btn.dataset.cf === "1") { btn.dataset.cf = ""; btn.textContent = btn.dataset.t0; return true; }
  btn.dataset.t0 = btn.dataset.t0 || btn.textContent; btn.dataset.cf = "1"; btn.textContent = msg;
  clearTimeout(btn._cf); btn._cf = setTimeout(() => { btn.dataset.cf = ""; btn.textContent = btn.dataset.t0; }, 3000);
  return false;
}

async function acDevLoad() {
  const box = $("#acDev"); if (!box) return;
  let j;
  try { j = await api("auth/sessions"); } catch (e) { box.innerHTML = `<p class="acp-d">${bi("Chưa tải được danh sách thiết bị", "Couldn't load the device list")}${e && e.message ? " – " + esc(e.message) : ""}</p>`; return; }
  const L = j?.sessions || [], oth = L.filter((x) => !x.current), now = Date.now();
  const ago = (iso) => { const m = Math.max(0, (now - new Date(iso)) / 60000), h = m / 60, d = h / 24;
    return m < 2 ? bi("vừa xong", "just now") : m < 60 ? bi(`${Math.round(m)} phút trước`, `${Math.round(m)} min ago`) : h < 24 ? bi(`${Math.round(h)} giờ trước`, `${Math.round(h)} h ago`)
      : d < 30 ? bi(`${Math.round(d)} ngày trước`, `${Math.round(d)} day${Math.round(d) > 1 ? "s" : ""} ago`) : new Date(iso).toLocaleDateString(NLOC); };
  const live = (x) => x.current || now - new Date(x.last_seen) < 11 * 60000;
  box.innerHTML = !L.length ? `<p class="acp-d">${bi("Chưa có thiết bị nào được ghi nhận – danh sách bắt đầu từ lần đăng nhập tới.", "No devices recorded yet – the list starts from your next sign-in.")}</p>`
    : L.map((x) => { const u = uaInfo(x.ua), meta = [x.place, x.ip].filter(Boolean).map(esc).join(" · ");
      const st = x.current ? bi("đang dùng", "in use") : live(x) ? bi("đang hoạt động", "active now") : bi("hoạt động ", "active ") + ago(x.last_seen);
      return `<div class="acp-dv ${x.current ? "cur" : ""}"><span class="acp-di" aria-hidden="true">${DEV_IC[u.kind]}</span>
        <span class="acp-dt"><b>${esc(u.name)}${x.current ? `<i class="acp-dme">${bi("Thiết bị này", "This device")}</i>` : ""}</b><small>${meta ? meta + " · " : ""}<span class="${live(x) ? "on" : ""}">${st}</span> · ${bi("đăng nhập ", "signed in ") + ago(x.created_at)}</small></span>
        ${x.current ? "" : `<button class="btn sm" data-rv="${esc(x.id)}">${bi("Đăng xuất", "Log out")}</button>`}</div>`; }).join("")
      + (j?.legacy ? `<div class="acp-dv ghost"><span class="acp-di" aria-hidden="true">?</span><span class="acp-dt"><b>${bi("Thiết bị đăng nhập trước khi có danh sách", "Devices signed in before this list existed")}</b><small>${bi("Máy đã đăng nhập từ trước (vd. máy tính ở công ty) chỉ hiện tên ở đây sau khi mở lại web. Muốn chặn ngay cả những máy chưa hiện: bấm “Đăng xuất mọi thiết bị khác”.", "Devices signed in earlier (e.g. a work laptop) appear here by name only after they open the site again. To cut them off now, even unlisted ones: click “Log out all other devices”.")}</small></span></div>` : "");
  const bo = $("#acOutOth");
  if (bo) { bo.hidden = !oth.length && !j?.legacy; bo.textContent = bo.dataset.t0 = !oth.length ? bi("Đăng xuất mọi thiết bị khác", "Log out all other devices") : bi(`Đăng xuất ${oth.length} thiết bị khác`, `Log out ${oth.length} other device${oth.length > 1 ? "s" : ""}`); bo.dataset.cf = "";
    bo.onclick = async () => { if (!confirmIn(bo, bi("Bấm lần nữa để xác nhận", "Click again to confirm"))) return; bo.disabled = true;
      try { const r = await api("auth/logout_others", "POST"); toast(r.n ? bi(`Đã đăng xuất ${r.n} thiết bị khác`, `Logged out ${r.n} other device${r.n > 1 ? "s" : ""}`) : bi("Không còn thiết bị nào khác", "No other devices")); } catch (e) { toast(e.message); }
      bo.disabled = false; acDevLoad(); acData(true).then(acxPaint); acxLog(); }; }
  $$("[data-rv]", box).forEach((b) => { b.onclick = async () => { if (!confirmIn(b, bi("Chắc chắn?", "Sure?"))) return; b.disabled = true;
    try { await api("auth/revoke", "POST", { id: b.dataset.rv }); b.closest(".acp-dv").classList.add("gone"); toast(bi("Đã đăng xuất thiết bị", "Device logged out")); setTimeout(acDevLoad, 260); acData(true).then(acxPaint); }
    catch (e) { b.disabled = false; toast(e.message); } }; });
}

// ---- trang quản trị
// QUẢN TRỊ 2.0 (Jason 22/12 "revamp tương tự trang quản trị"): cùng khung với trang Hồ sơ – số lớn ở đầu, nhiều cột, hàng gọn; người dùng → mã mời (mã mời là phần con của người dùng). Bỏ cột gói vì app không còn chia gói.
const AD_ACT = { mfa_on: ["Bật 2 lớp", "Two-step on"], mfa_off: ["Tắt 2 lớp", "Two-step off"], mfa_codes: ["Tạo mã dự phòng", "New backup codes"], admin_mfa_off: ["Gỡ 2 lớp cho người khác", "Removed two-step"], login: ["Đăng nhập", "Signed in"], signup: ["Tạo tài khoản", "Signed up"], password: ["Đổi mật khẩu", "Password changed"], reset: ["Đặt lại mật khẩu", "Password reset"], email: ["Đổi email", "Email changed"], logout_all: ["Đăng xuất tất cả", "Logged out everywhere"], logout_others: ["Đăng xuất máy khác", "Logged out others"], revoke: ["Đăng xuất một máy", "Logged out a device"], admin_user: ["Sửa người dùng", "User edited"], admin_config: ["Sửa cấu hình", "Config edited"], reset_link: ["Tạo link đặt mật khẩu", "Reset link created"] };
const adAct = (a) => { const x = AD_ACT[a]; return x ? bi(x[0], x[1]) : esc(a); };
const adWhen = (iso) => (iso ? new Date(iso).toLocaleString(NLOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const adMB = (n) => (n >= 1e6 ? `${nf(n / 1e6, 1)} MB` : `${nf(n / 1e3, 0)} KB`);
function adDet(a) {
  let d = a.detail || "", ex = ""; if (a.action === "login" && d.includes("|")) { const [h, dv, pl] = d.split("|"); d = h; ex = [dv, pl].filter(Boolean).join(" · "); } const m = /^(\S+) (\{.*\})$/.exec(d); if (m) { try { const o = JSON.parse(m[2]), N = { status: bi("trạng thái", "status"), role: bi("vai trò", "role"), note: bi("ghi chú", "note"), name: bi("tên", "name"), plan: bi("gói", "plan"), plan_until: bi("hạn gói", "plan end") }; d = `${m[1]} · ${Object.entries(o).filter(([k]) => N[k]).map(([k, v]) => `${N[k]}: ${{ active: bi("hoạt động", "active"), pending: bi("chờ duyệt", "pending"), disabled: bi("đã khoá", "locked"), user: bi("thành viên", "member"), admin: bi("quản trị", "admin") }[v] || v || "–"}`).join(" · ")}`; } catch (e) { /* giữ nguyên chữ gốc */ } } if (a.action === "admin_config") { const N = { google_client_id: "Google Client ID", signup_mode: bi("ai được đăng ký", "sign-up mode"), site_url: bi("địa chỉ trang", "site address"), mail_from: bi("người gửi", "sender"), resend_key: "Resend API key", smtp_host: bi("máy chủ gửi", "SMTP host"), smtp_port: bi("cổng", "port"), smtp_user: bi("tài khoản gửi", "SMTP user"), smtp_pass: bi("mật khẩu ứng dụng", "app password") }; d = d.split(",").map((k) => N[k] || k).join(", "); }
  return ({ password: bi("bằng mật khẩu", "with password"), google: bi("bằng Google", "with Google"), signup: bi("lần đầu", "first time") }[d] || d) + (ex ? " · " + ex : "");
}
const adLog = (L) => `<ul class="acx-log ad-log">${L.map((a) => { const d = adDet(a); return `<li><b>${adAct(a.action)}</b><span>${esc(a.email || "—")}${d ? ` · ${esc(d)}` : ""}</span><time>${adWhen(a.at)}</time></li>`; }).join("")}</ul>`;
async function viewAdmin(sub) {
  if (!multiUser() || ME.role !== "admin") { app().innerHTML = `<div class="empty">Chỉ quản trị viên (chế độ nhiều người dùng).</div>`; return; }
  const T = [["", bi("Tổng quan", "Overview")], ["users", bi("Người dùng", "Users")], ["invites", bi("Mã mời", "Invites")], ["config", bi("Cấu hình", "Settings")], ["audit", bi("Nhật ký", "Log")]]; if (!T.some(([k]) => k === (sub || ""))) sub = ""; sub = sub || "";
  const H0 = location.hash, st = await api("admin/stats").catch(() => null), n = (v) => (st ? nf(v || 0, 0) : "—");
  const kp = (h, t, v, c = "") => `<a href="#/admin${h}"><small>${t}</small><b class="${c}">${v}</b></a>`;
  const page = (h) => { if (location.hash !== H0) return false; app().innerHTML = `<div class="acp ad" data-t="ad"><nav class="acp-tabs" role="tablist" aria-label="${bi("Quản trị", "Admin")}">${T.map(([k, t]) => `<a role="tab" href="#/admin${k ? "/" + k : ""}" class="${k === sub ? "on" : ""}" aria-selected="${k === sub}">${t}${k === "users" && st?.pending ? ` <i class="ad-n">${st.pending}</i>` : ""}</a>`).join("")}</nav>${h}</div>`; { const b = $(".ad .acp-tabs"), o = b?.querySelector(".on"); if (o) b.scrollLeft = o.offsetLeft - (b.clientWidth - o.offsetWidth) / 2; } return true; };
  const hero = `<header class="acp-hero acx-hero ad-hero"><div class="acx-k">${kp("/users", bi("Tài khoản", "Accounts"), n(st?.users))}${kp("/users", bi("Chờ duyệt", "Pending"), n(st?.pending), st?.pending ? "down" : "")}${kp("/users", bi("Vào web 7 ngày qua", "Active, 7 days"), n(st?.active7))}${kp("", bi("Thiết bị nhận báo", "Push devices"), n(st?.push))}${kp("", bi("Thông báo 7 ngày", "Alerts, 7 days"), n(st?.notif7))}</div></header>`;
  const card = (id, t, d, h) => `<section class="acp-card acx-card" id="${id}"><h2>${t}</h2>${d ? `<p class="acp-d">${d}</p>` : ""}${h}</section>`, fail = (e) => `<p class="acp-d">${bi("Chưa tải được", "Couldn't load")} – ${esc(e?.message || "")}</p>`;
  const act = async (b, f, ok) => { b.disabled = true; try { await f(); toast(ok, { type: "ok" }); viewAdmin(sub); } catch (e) { b.disabled = false; toast(e.message, { type: "err" }); } };
  // 1 người = 1 hàng; bấm "Quản lý" mở phần sửa ngay dưới hàng
  const urow = (u) => { const me = u.id === ME.id, S = { active: ["on", bi("đang hoạt động", "active")], pending: ["dn", bi("chờ duyệt", "pending")], disabled: ["dn", bi("đã khoá", "locked")] }[u.status] || ["", u.status];
    return `<div class="ad-u${u.status === "pending" ? " pend" : ""}" data-u="${u.id}"><div class="acp-dv"><span class="acp-di ad-av" aria-hidden="true">${esc(((u.name || u.email || "?").trim()[0] || "?").toUpperCase())}</span><span class="acp-dt"><b>${esc(u.name || u.email)}${u.role === "admin" ? `<i class="acp-dme ad-r">${bi("Quản trị", "Admin")}</i>` : ""}${me ? `<i class="acp-dme">${bi("Anh", "You")}</i>` : ""}</b><small>${esc(u.email)} · <span class="${S[0]}">${S[1]}</span> · ${bi("vào", "seen")} ${u.last_seen ? agoShort(u.last_seen) : bi("chưa lần nào", "never")} · ${u.push ? bi(`${u.push} máy nhận báo`, `${u.push} push`) : bi("chưa bật báo", "no push")}${u.google ? " · Google" : ""}${u.mfa ? ` · ${bi("2 lớp", "2-step")}` : ""}${u.note ? ` · ${esc(u.note)}` : ""}</small></span>
      ${u.status === "pending" ? `<button type="button" class="btn sm primary" data-ok="${u.id}">${bi("Duyệt", "Approve")}</button>` : ""}<button type="button" class="btn sm" data-mg="${u.id}" aria-expanded="false">${bi("Quản lý", "Manage")}</button></div>
      <div class="ad-e" hidden>${acRow(bi("Vai trò", "Role"), me ? bi("không tự bỏ quyền của mình", "can't remove your own") : bi("đổi xong người đó phải đăng nhập lại", "they must sign in again"), `<select data-k="role" ${me ? "disabled" : ""}><option value="user" ${u.role !== "admin" ? "selected" : ""}>${bi("Thành viên", "Member")}</option><option value="admin" ${u.role === "admin" ? "selected" : ""}>${bi("Quản trị", "Admin")}</option></select>`)}
        ${acRow(bi("Ghi chú", "Note"), bi("chỉ quản trị thấy", "admins only"), `<input data-k="note" value="${esc(u.note || "")}" maxlength="300">`)}
        <div class="acp-foot"><button type="button" class="btn primary" data-sv="${u.id}">${bi("Lưu", "Save")}</button><button type="button" class="btn" data-rs="${u.id}">${bi("Tạo link đặt mật khẩu", "Password link")}</button>${u.mfa && !me ? `<button type="button" class="btn" data-m2="${u.id}">${bi("Gỡ 2 lớp", "Remove 2-step")}</button>` : ""}${me ? "" : `<button type="button" class="btn ${u.status === "disabled" ? "" : "danger"}" data-lk="${u.id}" data-to="${u.status === "disabled" ? "active" : "disabled"}">${u.status === "disabled" ? bi("Mở khoá", "Unlock") : bi("Khoá tài khoản", "Lock account")}</button>`}<small>${bi("Tạo", "Created")} ${esc((u.created_at || "").slice(0, 10))}${u.invite ? ` · ${bi("mã mời", "invite")} ${esc(u.invite)}` : ""}. ${bi("Khoá là đăng xuất người đó khỏi mọi thiết bị.", "Locking logs them out everywhere.")}</small></div><div class="ad-ln"></div></div></div>`; };
  const ubind = () => {
    $$("[data-mg]").forEach((b) => (b.onclick = () => { const e = b.closest(".ad-u").querySelector(".ad-e"); e.hidden = !e.hidden; b.setAttribute("aria-expanded", String(!e.hidden)); b.textContent = e.hidden ? bi("Quản lý", "Manage") : bi("Thu gọn", "Close"); }));
    const up = (id, o) => api("admin/user", "POST", { id: +id, ...o });
    $$("[data-ok]").forEach((b) => (b.onclick = () => act(b, () => up(b.dataset.ok, { status: "active" }), bi("Đã duyệt – người đó nhận được thông báo", "Approved"))));
    $$("[data-sv]").forEach((b) => (b.onclick = () => act(b, () => up(b.dataset.sv, Object.fromEntries([...b.closest(".ad-e").querySelectorAll("[data-k]:not(:disabled)")].map((x) => [x.dataset.k, x.value]))), bi("Đã lưu", "Saved"))));
    $$("[data-lk]").forEach((b) => (b.onclick = () => { const off = b.dataset.to === "disabled"; if (off && !confirmIn(b, bi("Bấm lần nữa để khoá", "Click again to lock"))) return; act(b, () => up(b.dataset.lk, { status: b.dataset.to }), off ? bi("Đã khoá tài khoản", "Account locked") : bi("Đã mở khoá", "Unlocked")); }));
    $$("[data-m2]").forEach((b) => (b.onclick = () => { if (!confirmIn(b, bi("Bấm lần nữa để gỡ", "Click again"))) return; act(b, () => api("admin/mfa_off", "POST", { id: +b.dataset.m2 }), bi("Đã gỡ 2 lớp", "Removed")); }));
    $$("[data-rs]").forEach((b) => (b.onclick = async () => { b.disabled = true; try { const r = await api("admin/reset_link", "POST", { id: +b.dataset.rs }), o = b.closest(".ad-e").querySelector(".ad-ln"); o.innerHTML = `<p class="acp-d">${bi(`Gửi link này cho người đó, hết hạn sau ${r.hours} giờ.`, `Send this link; expires in ${r.hours} h.`)}</p>${adCopy(r.link)}`; adCopyBind(); } catch (e) { toast(e.message, { type: "err" }); } b.disabled = false; })); };
  if (!sub) {
    if (!page(`${hero}<div class="acx-cols">${card("ad-hl", bi("Tình trạng hệ thống", "System health"), "", `<div id="adHl"><p class="acp-d">${bi("Đang kiểm tra…", "Checking…")}</p></div>`)}${card("ad-pd", bi("Người dùng", "Users"), "", `<div id="adUs"><p class="acp-d">${bi("Đang tải…", "Loading…")}</p></div>`)}${card("ad-db", bi("Dung lượng dữ liệu", "Storage"), "", '<div id="adDb"></div>')}${card("ad-fl", bi("Đăng nhập sai trong 24 giờ", "Failed sign-ins, 24 h"), "", '<div id="adFl"></div>')}${card("ad-lg", bi("Việc vừa xảy ra", "Latest events"), "", '<div id="adLg"></div>')}</div>`)) return;
    stLay(".acx-cols", { 1: [["ad-hl", "ad-pd", "ad-fl", "ad-lg", "ad-db"]], 2: [["ad-hl", "ad-fl", "ad-db"], ["ad-pd", "ad-lg"]], 3: [["ad-hl", "ad-db"], ["ad-pd", "ad-fl"], ["ad-lg"]] });
    api("admin/users").then((j) => { const o = $("#adUs"); if (!o) return; o.innerHTML = j.users.slice(0, 6).map(urow).join("") + (j.users.length > 6 ? `<a class="btn sm" href="#/admin/users">${bi(`Xem cả ${j.users.length} người`, `All ${j.users.length} users`)}</a>` : ""); ubind(); }).catch((e) => { const o = $("#adUs"); if (o) o.innerHTML = fail(e); });
    api("admin/audit").then((j) => { const o = $("#adLg"); if (o) o.innerHTML = adLog(j.audit.slice(0, 10)) + `<a class="btn sm" href="#/admin/audit">${bi("Xem nhật ký đầy đủ", "Full log")}</a>`; }).catch((e) => { const o = $("#adLg"); if (o) o.innerHTML = fail(e); });
    api("admin/health").then((h) => { const o = $("#adHl"); if (!o) return; const now = Date.parse(h.now), S = srvSt(), ag = (iso) => (iso ? (now - Date.parse(/Z$/.test(iso) ? iso : iso + "Z")) / 60000 : null), t = (m) => (m == null ? bi("chưa có tin", "no signal") : m < 1.5 ? bi("vừa chạy xong", "just now") : m < 90 ? bi(`${Math.round(m)} phút trước`, `${Math.round(m)} min ago`) : bi(`${nf(m / 60, 0)} giờ trước`, `${nf(m / 60, 0)} h ago`));
        const m1 = ag(h.beat.minute), m15 = ag(h.beat.quarter), ms = ag(h.beat.server), R = [
          [ms != null && ms < 4, bi("Máy chủ bot", "Bot server"), S && !S.down ? `${S.t} · ${bi("gửi số liệu", "reported")} ${t(ms)}` : t(ms), S?.old && S.can ? '<button type="button" class="btn sm" data-adup>' + bi("Cập nhật", "Update") + "</button>" : ""],
          [m1 != null && m1 < 5, bi("Bộ hẹn giờ mỗi phút", "Minute scheduler"), t(m1), ""], [m15 != null && m15 < 40, bi("Lượt cập nhật dữ liệu 15 phút", "15-minute data run"), t(m15), ""],
          [!h.push.bad, bi("Báo đẩy về điện thoại", "Push delivery"), h.push.bad ? bi(`${h.push.bad} trong ${h.push.n} thiết bị gửi lỗi`, `${h.push.bad} of ${h.push.n} failing`) : bi(`${h.push.n} thiết bị, không lỗi`, `${h.push.n} devices, no errors`), ""],
          [true, bi("Phiên đăng nhập còn hiệu lực", "Active sessions"), h.sessions == null ? "—" : bi(`${h.sessions} máy trong 30 ngày`, `${h.sessions} in 30 days`), ""]], ok = R.filter((x) => x[0]).length, cl = ok === R.length ? "up" : ok >= R.length - 1 ? "warn" : "down";
        o.innerHTML = `<div class="acx-s ${cl}"><b>${ok}/${R.length}</b><span><strong>${ok === R.length ? bi("Mọi thứ chạy tốt", "All good") : bi("Có phần cần xem", "Needs a look")}</strong><small>${bi("kiểm lúc", "checked")} ${new Date(now).toLocaleTimeString(NLOC, { hour: "2-digit", minute: "2-digit" })}</small></span></div><div class="acx-bar" aria-hidden="true">${R.map((x) => `<i style="flex:1" class="${x[0] ? "ok" : "no"}"></i>`).join("")}</div><ul class="acx-l">${R.map((x) => `<li class="${x[0] ? "ok" : "no"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${x[0] ? bi("tốt", "ok") : bi("lỗi", "problem")}">${x[0] ? '<path d="m5 12.5 4.5 4.5L19 7.5"/>' : '<path d="M12 6v7M12 17.5v.01"/>'}</svg><span><b>${x[1]}</b><small>${x[2]}</small></span>${x[3]}</li>`).join("")}</ul>`;
        const ub = o.querySelector("[data-adup]"); if (ub) ub.onclick = () => srvUp();
        const KN = { scalpbrain: bi("Bộ nhớ học của bot", "Bot memory"), scalpstate: bi("Trạng thái bot", "Bot state"), taxbook: bi("Sổ thuế", "Tax book"), botstate: bi("Đội bot cũ", "Old bots"), scalpledger: bi("Sổ lệnh", "Ledger"), supstate: bi("Bot giám sát", "Supervisor"), scalpdays: bi("Kết quả ngày", "Daily results"), risk: bi("Rủi ro", "Risk"), portfolio: bi("Danh mục", "Portfolio") }, mx = h.top[0]?.n || 1;
        $("#adDb").innerHTML = `<div class="acx-s"><b class="ad-mb">${adMB(h.bytes)}</b><span><small>${bi("tổng dữ liệu người dùng trong cơ sở dữ liệu", "user data in the database")}</small></span></div><ul class="ad-db">${h.top.map((x) => `<li><span>${KN[x.key] || esc(x.key)}</span><i><u style="width:${Math.max(1, x.n / mx * 100)}%"></u></i><b>${adMB(x.n)}</b></li>`).join("")}</ul>`;
        const KI = { login: bi("sai mật khẩu", "wrong password"), loginip: bi("từ địa chỉ IP", "from IP"), signup: bi("đăng ký", "sign-up"), forgot: bi("quên mật khẩu", "forgot password") };
        $("#adFl").innerHTML = h.attempts.length ? `<ul class="acx-log">${h.attempts.map((x) => `<li><b>${esc(x.who)}</b><span>${KI[x.kind] || esc(x.kind)} · ${bi(`${x.n} lần`, `${x.n}×`)}${x.blocked ? ` · <em class="down">${bi("đang bị chặn", "blocked")}</em>` : ""}</span><time>${adWhen(x.at)}</time></li>`).join("")}</ul>` : `<p class="acp-d">${bi("Không có lần nào. Sai 8 lần trong 15 phút là tự chặn.", "None. 8 failures in 15 minutes trigger a block.")}</p>`; })
      .catch((e) => { const o = $("#adHl"); if (o) o.innerHTML = fail(e); });
    return;
  }
  if (sub === "users") {
    let j; try { j = await api("admin/users"); } catch (e) { page(fail(e)); return; }
    if (!page(`${hero}<section class="acp-card acx-card"><div class="ad-h"><h2>${bi("Người dùng", "Users")}</h2><input type="search" id="adQ" placeholder="${bi("Tìm tên, email, ghi chú", "Search")}" aria-label="${bi("Tìm người dùng", "Search users")}"><a class="btn" href="#/admin/invites">${bi("Mời người mới", "Invite")}</a></div><div class="ad-us">${j.users.map(urow).join("")}</div><p class="acp-d" id="adNo" hidden>${bi("Không có ai khớp.", "No match.")}</p></section>`)) return;
    ubind(); $("#adQ").oninput = (e) => { const q = e.target.value.trim().toLowerCase(); let k = 0; $$(".ad-us .ad-u").forEach((x) => { const on = !q || x.textContent.toLowerCase().includes(q) || x.querySelector('[data-k="note"]').value.toLowerCase().includes(q); x.hidden = !on; k += on; }); $("#adNo").hidden = !!k; };
    return;
  }
  if (sub === "invites") {
    let j; try { j = await api("admin/invites"); } catch (e) { page(fail(e)); return; }
    const base = location.origin + "/login#invite=", td = new Date().toISOString().slice(0, 10);
    if (!page(`<div class="acx-cols ad-iv">${card("ad-in", bi("Tạo mã mời", "New invite"), bi("Gửi link cho người muốn mời, họ đăng ký là vào được ngay.", "Send the link; they can sign up right away."), acRow(bi("Mã", "Code"), bi("để trống = tự tạo", "blank = random"), `<input id="ivCode" placeholder="BANBE">`) + acRow(bi("Dùng được mấy lần", "Max uses"), "", `<input id="ivMax" type="number" min="1" value="1">`) + acRow(bi("Hết hạn", "Expires"), bi("để trống = không hạn", "blank = never"), `<input id="ivExp" type="date" min="${td}">`) + acRow(bi("Ghi chú", "Note"), "", `<input id="ivNote" maxlength="200">`) + `<div class="acp-foot"><button type="button" class="btn primary" id="ivAdd">${bi("Tạo mã", "Create")}</button></div>`)}
      ${card("ad-il", bi("Mã đã tạo", "Invites"), "", j.invites.map((v) => { const end = v.uses >= v.max_uses ? bi("đã dùng hết", "used up") : v.expires_at && v.expires_at < td ? bi("đã hết hạn", "expired") : ""; return `<div class="ad-i"><div class="acp-dv"><span class="acp-dt"><b>${esc(v.code)}</b><small><span class="${end ? "dn" : "on"}">${end || bi("còn dùng được", "active")}</span> · ${bi(`đã dùng ${v.uses} trong ${v.max_uses} lần`, `${v.uses} of ${v.max_uses} used`)} · ${v.expires_at ? bi("hạn", "until") + " " + esc(v.expires_at) : bi("không hạn", "no expiry")}${v.note ? " · " + esc(v.note) : ""}</small></span><button type="button" class="btn sm danger" data-ivdel="${esc(v.code)}">${bi("Xoá", "Delete")}</button></div>${end ? "" : adCopy(base + v.code)}</div>`; }).join("") || `<p class="acp-d">${bi("Chưa có mã nào.", "No invites yet.")}</p>`)}</div>`)) return;
    stLay(".acx-cols", { 1: [["ad-in", "ad-il"]], 2: [["ad-in"], ["ad-il"]] }); adCopyBind();
    $("#ivAdd").onclick = (e) => act(e.currentTarget, () => api("admin/invites", "POST", { code: $("#ivCode").value, plan: "pro", days: "", max_uses: $("#ivMax").value, expires_at: $("#ivExp").value, note: $("#ivNote").value }), bi("Đã tạo mã mời", "Invite created"));
    $$("[data-ivdel]").forEach((b) => (b.onclick = () => { if (!confirmIn(b, bi("Chắc chắn?", "Sure?"))) return; act(b, () => api("admin/invites?code=" + enc(b.dataset.ivdel), "DELETE"), bi("Đã xoá mã", "Invite deleted")); }));
    return;
  }
  if (sub === "config") {
    let j; try { j = await api("admin/config"); } catch (e) { page(fail(e)); return; } const C = j.config;
    const f = (k, label, help = "", ph = "", type = "text") => acRow(label, help, `<input id="cf_${k}" type="${type}" value="${esc(C[k] || "")}" placeholder="${esc(ph)}" autocomplete="off" aria-label="${esc(label)}">`), mail = !!(C.smtp_user && C.smtp_pass) || !!C.resend_key || j.env.RESEND_API_KEY;
    if (!page(`<div class="acx-cols">${card("ad-c1", bi("Đăng ký và đăng nhập", "Sign-up and sign-in"), "", acRow(bi("Ai được đăng ký", "Who can sign up"), "", `<select id="cf_signup_mode"><option value="invite" ${C.signup_mode !== "open" ? "selected" : ""}>${bi("Cần mã mời hoặc duyệt", "Invite or approval")}</option><option value="open" ${C.signup_mode === "open" ? "selected" : ""}>${bi("Ai cũng được", "Anyone")}</option></select>`) + f("site_url", bi("Địa chỉ trang", "Site address"), bi("dùng trong email và thông báo", "used in emails and alerts"), "https://my-bit.pages.dev") + f("google_client_id", "Google Client ID", j.env.GOOGLE_CLIENT_ID ? bi("đang dùng khoá đặt sẵn trên máy chủ", "using the server's key") : bi("Google Cloud Console, mục Credentials, loại Web", "Google Cloud Console, Credentials, type Web"), "xxxx.apps.googleusercontent.com"))}
      ${card("ad-c2", bi("Email gửi thông báo", "Outgoing email"), `<span class="acp-st ${mail ? "on" : ""}">${mail ? bi("Đã cài đủ để gửi", "Ready to send") : bi("Chưa cài, chưa gửi được email", "Not set up yet")}</span>`, f("mail_from", bi("Người gửi", "From"), "", "MyBit <ban@gmail.com>") + f("smtp_host", bi("Máy chủ gửi", "SMTP host"), "", "smtp.gmail.com") + f("smtp_port", bi("Cổng", "Port"), "", "465") + f("smtp_user", bi("Tài khoản gửi", "SMTP user"), "", "ban@gmail.com") + f("smtp_pass", bi("Mật khẩu ứng dụng", "App password"), bi("Gmail: bật xác minh 2 bước rồi tạo ở myaccount.google.com/apppasswords", "Gmail: turn on 2-step, then create at myaccount.google.com/apppasswords"), bi("16 ký tự", "16 characters"), "password") + f("resend_key", "Resend API key", bi("tuỳ chọn, để gửi ngay email đặt lại mật khẩu", "optional, for instant reset emails"), "re_…", "password"))}</div>
      <div class="acp-foot ad-sv"><button type="button" class="btn primary" id="cfSave">${bi("Lưu cấu hình", "Save settings")}</button><small id="cfSt">${bi("Chưa có gì thay đổi.", "No changes.")}</small></div>`)) return;
    stLay(".acx-cols", { 1: [["ad-c1", "ad-c2"]], 2: [["ad-c1"], ["ad-c2"]] });
    const F = $$("[id^=cf_]"), v0 = Object.fromEntries(F.map((x) => [x.id, x.value])), ch = () => F.filter((x) => x.value !== v0[x.id]), dr = () => { const k = ch().length; $("#cfSt").textContent = k ? bi(`${k} mục chưa lưu.`, `${k} unsaved.`) : bi("Chưa có gì thay đổi.", "No changes."); $("#cfSave").disabled = !k; }; dr(); F.forEach((x) => (x.oninput = x.onchange = dr));
    $("#cfSave").onclick = (e) => act(e.currentTarget, () => api("admin/config", "POST", Object.fromEntries(ch().map((x) => [x.id.slice(3), x.value]))), bi("Đã lưu cấu hình", "Settings saved"));
    return;
  }
  let j; try { j = await api("admin/audit"); } catch (e) { page(fail(e)); return; }
  const K = [...new Set(j.audit.map((a) => a.action))]; let pick = "";
  if (!page(`<section class="acp-card acx-card"><div class="ad-h"><h2>${bi("Nhật ký", "Log")}</h2><small class="acp-d">${bi(`${j.audit.length} việc gần nhất`, `latest ${j.audit.length}`)}</small></div><div class="ad-fc" role="group" aria-label="${bi("Lọc theo việc", "Filter")}">${[["", bi("Tất cả", "All")], ...K.map((k) => [k, adAct(k)])].map(([k, t]) => `<button type="button" class="chip sm${k ? "" : " on"}" data-af="${esc(k)}" aria-pressed="${!k}">${t}</button>`).join("")}</div><div id="adAl">${adLog(j.audit)}</div></section>`)) return;
  $$("[data-af]").forEach((b) => (b.onclick = () => { pick = b.dataset.af; $$("[data-af]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); $("#adAl").innerHTML = adLog(j.audit.filter((a) => !pick || a.action === pick)); }));
}
// ô link + nút Sao chép
const adCopy = (v) => `<div class="ad-cp"><input readonly value="${esc(v)}" aria-label="Link"><button type="button" class="btn sm" data-cp>${bi("Sao chép", "Copy")}</button></div>`;
function adCopyBind() { $$("[data-cp]").forEach((b) => (b.onclick = async () => { const i = b.previousElementSibling; try { await navigator.clipboard.writeText(i.value); toast(bi("Đã sao chép link", "Link copied"), { type: "ok" }); } catch (e) { i.select(); toast(bi("Máy không cho tự sao chép – link đã được bôi chọn, bấm Ctrl+C", "Copy blocked – press Ctrl+C"), { type: "warn" }); } })); }

const UI_EMO = ["", "😎", "🦊", "🐯", "🦁", "🐼", "🚀", "💎", "⚡", "🌙"], UI_COL = ["", "#0f766e", "#1d4ed8", "#7c3aed", "#be123c", "#b45309", "#334155"];

const MUN_SK = [["classic", "Cổ điển", 0], ["shades", "Kính râm", 0], ["fedora", "Mũ phớt", 1], ["santa", "Nón Noel", 0]];

const munPro = () => can("mascot_pro") || ME?.eff_plan === "pro";

function munPrefHtml() {
  const u = munCfg(), md = u.on === false ? "off" : u.talk === "q" ? "q" : "n", pro = munPro(), sk = MUN_SK.find(([k, , p]) => k === (u.skin || "classic") && (!p || pro))?.[0] || "classic";
  return acRow("Hiện na trên máy này", "Riêng máy đang dùng – máy khác giữ lựa chọn của nó. Không bao giờ khuyên mua / bán",
    `<div class="bseg" id="munMd">${[["n", "Bật"], ["q", "Ít nói"], ["off", "Tắt"]].map(([k, t]) => `<button type="button" data-munmd="${k}" class="${md === k ? "on" : ""}">${t}</button>`).join("")}</div>`, "mun-row")
    + acRow("Tiếng kêu", "na thỉnh thoảng kêu “meo” khi máy đang bật loa", `<div class="bseg" id="munSnd">${[["1", "Bật"], ["0", "Tắt"]].map(([k, t]) => `<button type="button" data-munsnd="${k}" class="${(u.snd !== false) === (k === "1") ? "on" : ""}">${t}</button>`).join("")}</div>`, "mun-row4")
    + acRow("Cỡ na", "Nhỏ = như bản đầu tiên · Lớn = rõ nhất", `<div class="bseg" id="munSz">${[["s", "Nhỏ"], ["m", "Vừa"], ["l", "Lớn"]].map(([k, t]) => `<button type="button" data-munsz="${k}" class="${(u.size || "l") === k ? "on" : ""}">${t}</button>`).join("")}</div>`, "mun-row3")
    + acRow("Chuyển động", "Riêng máy này · Luôn mượt: vẽ đủ khung cả lúc cuộn · Tiết kiệm pin: vẽ thưa hơn", `<div class="bseg" id="munEco">${[["auto", "Tự động"], ["smooth", "Luôn mượt"], ["light", "Tiết kiệm pin"]].map(([k, t]) => `<button type="button" data-muneco="${k}" class="${(u.eco || "auto") === k ? "on" : ""}">${t}</button>`).join("")}</div>`, "mun-row5")
    + acRow("Bộ đồ của na", "Chọn bộ đồ cho na", `<div class="mun-sk" role="radiogroup" aria-label="Bộ đồ của na">${MUN_SK.map(([k, t, p]) => `<button type="button" role="radio" data-munsk="${k}" aria-checked="${sk === k}" class="${sk === k ? "on" : ""}${p && !pro ? " lock" : ""}"><i class="mun-pv" data-munpv="${k}"></i><span>${t}</span></button>`).join("")}</div>`, "mun-row2");
}

function munPrefBind() {
  const re = () => { const a = $(".mun-row"), b = $(".mun-row2"), c = $(".mun-row3"), d = $(".mun-row4"), e = $(".mun-row5"); if (!a || !b) return; const tmp = document.createElement("div"); tmp.innerHTML = munPrefHtml(); b.remove(); c?.remove(); d?.remove(); e?.remove(); a.replaceWith(...tmp.children); munPrefBind(); };
  $$("[data-munsnd]").forEach((b) => (b.onclick = async () => { const on = b.dataset.munsnd === "1"; munPatch({ snd: on }); re(); if (on) window.MUN?.meow(2); }));
  $$("[data-munsz]").forEach((b) => (b.onclick = async () => { munPatch({ size: b.dataset.munsz }); re(); }));
  $$("[data-muneco]").forEach((b) => (b.onclick = async () => { munPatch({ eco: b.dataset.muneco }); re(); }));
  $$("[data-munmd]").forEach((b) => (b.onclick = async () => { const k = b.dataset.munmd; munSetDev(k !== "off", k !== "off" ? k : null); re(); toast(k === "off" ? "Đã cất na trên máy này" : k === "q" ? "na sẽ ít nói trên máy này – chỉ đáp khi anh chạm" : "na đã bật trên máy này"); }));
  $$("[data-munsk]").forEach((b) => (b.onclick = async () => { const k = b.dataset.munsk; if (b.classList.contains("lock")) { toast("🎩 Mũ phớt dành cho gói Pro – na chỉ đội cho khách VIP", { type: "info" }); return; } munPatch({ skin: k }); re(); }));
  lazyJs("mascot.js").then(() => $$("[data-munpv]").forEach((i) => { if (i.firstChild) return; const A = window.MUN_ART, k = i.dataset.munpv, old = () => (i.innerHTML = A.preview(k, "sit"));      // xem trước bộ đồ = mèo video (cùng mèo chính)
    if (!A.mini) return old(); i.innerHTML = '<canvas class="mun-pvc" aria-hidden="true"></canvas>'; A.mini(i.firstChild, k, { still: 1, fail: old }); })).catch(() => {});
}

// các dòng Giao diện có lớp th-row (vẽ lại bằng VÁ theo THỨ TỰ – giữ đúng thứ tự này trong trang): 0 OLED · 1 Màu nhấn · 2 Hoạ tiết · 3 Nền theo nhịp · 4 Giáng sinh · 5 Tuyết · 6 Thời tiết
function thPrefRows() {
  const pro = uiPro(), cur = UIP.acc || "brass";
  return [acRow("Đen tuyền (OLED)", "Khi đang ở chế độ Tối: nền đen hẳn – sâu hơn, đỡ tốn pin trên màn OLED", `<input type="checkbox" class="acp-sw" id="uiOled" ${UIP.oled ? "checked" : ""} aria-label="Đen tuyền (OLED)">`, "th-row"),
    acRow("Màu nhấn", pro ? "Màu của mục đang chọn, nút nhấn, viền sáng" : "Màu của mục đang chọn, nút nhấn, viền sáng · ★ Gói Pro mở thêm 4 màu", `<div class="acc-sw" role="radiogroup" aria-label="Màu nhấn">${UI_ACC.map(([k, t, c, p]) => `<button type="button" role="radio" aria-checked="${cur === k}" data-uiacc="${k}" class="${p && !pro ? "lock" : ""}" style="--c:${c}" title="${t}${p && !pro ? " · ★ Pro" : ""}" aria-label="${t}"><i></i>${p && !pro ? "<b>★</b>" : ""}</button>`).join("")}</div>`, "th-row"),
    acRow("Hoạ tiết thẻ", "Đường nét mảnh mờ dần ở góc mỗi thẻ – không đè lên chữ", `<div class="pat-sw" role="radiogroup" aria-label="Hoạ tiết thẻ">${UI_PAT.map(([k, t, d]) => { const v = k === "season" ? patSeason() : k; return `<button type="button" role="radio" aria-checked="${uiPat(1) === k}" data-uipat="${k}" title="${t} – ${d}"><i style="${v ? `--pat:var(--pat-${v})` : ""}"></i><span>${t}</span></button>`; }).join("")}</div>`, "th-row"),
    acRow("Nền theo nhịp thị trường", "Phía sau trang ngả xanh khi đèn thị trường xanh, vàng khi lưỡng lự, đỏ khi xấu – rất nhạt, đổi từ từ. Chỉ là màu nền, không phải tín hiệu mua / bán", `<input type="checkbox" class="acp-sw" id="uiMood" ${UIP.mood === false ? "" : "checked"} aria-label="Nền theo nhịp thị trường">`, "th-row"),
    acRow("Không khí Giáng sinh", "Dây kim tuyến treo quả châu dưới thanh trên, cây thông cạnh chuông, chuông Noel, nón ông già Noel trên ảnh đại diện và mèo na, tuyết rơi nhẹ", `<div class="bseg" id="uiXm">${[["auto", "Tự động tháng 12"], ["on", "Bật"], ["off", "Tắt"]].map(([k, t]) => `<button type="button" data-uixm="${k}" class="${(UIP.xmas || "auto") === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="xm-pick" role="group" aria-label="Chọn món trang trí"${xmasOn() ? "" : ' data-off="1"'}><small>${xmasOn() ? "Chọn món muốn hiện:" : "Đang tắt – chọn sẵn món sẽ hiện khi bật:"}</small>${XMD.map(([k, t]) => `<button type="button" class="chip sm${xmd(k) ? " on" : ""}" data-uixd="${k}" aria-pressed="${xmd(k)}">${xmd(k) ? "✓ " : ""}${t}</button>`).join("")}</div>`, "th-row"),
    acRow("Tuyết rơi", "Bông tuyết nhỏ bay chậm trên toàn trang – không che nút, tự dừng khi ẩn tab hoặc máy bật giảm chuyển động", `<div class="bseg" id="uiSn">${[["auto", "Tự động"], ["off", "Tắt"], ["light", "Nhẹ"], ["mid", "Vừa"], ["more", "Nhiều"]].map(([k, t]) => `<button type="button" data-uisn="${k}" class="${(UIP.snow || "auto") === k ? "on" : ""}">${t}</button>`).join("")}</div>${snowRm() ? `<small class="sn-rm">⚠️ Máy đang bật Giảm chuyển động nên tuyết không rơi – tắt trong Cài đặt máy › Trợ năng</small>` : ""}`, "th-row"),
    acRow("Giao diện tuyết", "Tuyết rơi dày, nền ánh băng giá. Hỏi trước / Tự đổi: xem thời tiết (Open-Meteo) ở nơi chọn trong Vị trí thời tiết bên dưới – theo vị trí máy hoặc nơi anh gõ – nơi có tuyết hoặc dưới −2°C (vd Cáp Nhĩ Tân) thì đổi, ấm lên tự trả lại. Luôn bật: bật dù đang ở nơi ấm (vd TP.HCM)", `<div class="bseg" id="uiWx">${[["off", "Tắt"], ["ask", "Hỏi trước"], ["auto", "Tự đổi"], ["on", "Luôn bật"]].map(([k, t]) => `<button type="button" data-uiwx="${k}" class="${(UIP.wx || "off") === k ? "on" : ""}">${t}</button>`).join("")}</div>${wxLine()}`, "th-row")];
}

function thPrefHtml() { return thPrefRows().join(""); }

function thPrefBind() {
  // vẽ lại các dòng cài đặt bằng VÁ (morph): chỉ đổi phần khác – trước thay hết các dòng → các thanh chọn (Giáng sinh, Tuyết…) dựng lại, viên sáng trượt từ chỗ sai ("nháy qua Tắt rồi về Bật"),
  //   chiều cao trang nhảy 1 nhịp → iPhone đẩy thanh tab dưới lên giữa màn hình
  const re = () => { const R = $$(".th-row"); if (!R.length) return; const tmp = document.createElement("div"); tmp.innerHTML = thPrefHtml(); const N = [...tmp.children];
    const nm = (x) => x.querySelector(".acp-l b")?.textContent.trim(), P = R.map((x) => [x, N.find((n) => nm(n) === nm(x))]);      // ghép theo TÊN dòng (các thẻ nằm ở nhiều cột nên thứ tự trong trang không cố định)
    if (N.length === R.length && P.every((p) => p[1])) P.forEach(([x, n]) => { if (x.className !== n.className) x.className = n.className; morphHtml(x, n.innerHTML); });
    else { R.slice(1).forEach((x) => x.remove()); R[0].replaceWith(...N); }
    thPrefBind(); };
  thPrefBind.re = re;      // hàng Vị trí thời tiết đổi nơi → vẽ lại dòng Giao diện tuyết
  const o = $("#uiOled"); if (o) o.onchange = async () => { UIP = { ...UIP, oled: o.checked }; await uiSave(); if (o.checked && document.documentElement.dataset.theme === "light") toast("Đen tuyền chỉ hiện khi anh chuyển sang Tối"); };
  const m = $("#uiMood"); if (m) m.onchange = async () => { UIP = { ...UIP, mood: m.checked }; await uiSave(); };
  $$("[data-uiacc]").forEach((b) => (b.onclick = async () => { if (b.classList.contains("lock")) { toast("★ Màu này dành cho gói Pro – xem các gói ở Hồ sơ & gói", { type: "info" }); return; } UIP = { ...UIP, acc: b.dataset.uiacc }; await uiSave(); re(); }));
  $$("[data-uipat]").forEach((b) => (b.onclick = async () => { UIP = { ...UIP, pat: b.dataset.uipat }; await uiSave(); re(); }));
  // 👀 XEM THỬ (máy tính): rê chuột lên 1 ô hoạ tiết / màu nhấn → mọi thẻ trên trang đổi ngay (chưa lưu), dòng chú thích báo đang xem thử; rời hàng → trả lại; bấm mới lưu
  if (matchMedia("(hover:hover)").matches) {
    const D = document.documentElement, note = (box, t) => { let n = box.parentElement.querySelector(":scope > .pv-note"); if (!t) { n?.remove(); return; } if (!n) { n = document.createElement("small"); n.className = "pv-note"; box.after(n); } n.textContent = t; };
    const pv = (box, sel, on, off) => { if (!box) return;
      box.onpointerover = (e) => { const b = e.target.closest(sel); if (!b || e.pointerType !== "mouse" || b.getAttribute("aria-checked") === "true") { if (b) { off(); note(box, ""); } return; } on(b); };
      box.onpointerleave = () => { off(); note(box, ""); }; };
    const patBox = $(".pat-sw");
    pv(patBox, "[data-uipat]", (b) => { const k = b.dataset.uipat, v = k === "season" ? patSeason() : k; if (v) D.dataset.pat = v; else delete D.dataset.pat; note(patBox, `Đang xem thử “${b.querySelector("span")?.textContent || ""}” trên mọi thẻ của trang – bấm để chọn`); },
      () => { const pt = uiPat(); if ((D.dataset.pat || "") !== pt) { if (pt) D.dataset.pat = pt; else delete D.dataset.pat; } });
    const accBox = $(".acc-sw");
    pv(accBox, "[data-uiacc]", (b) => { const k = b.dataset.uiacc; if (k && k !== "brass") D.dataset.acc = k; else delete D.dataset.acc; note(accBox, `Đang xem thử màu “${b.getAttribute("aria-label") || b.title || k}”${b.classList.contains("lock") ? " – màu của gói Pro" : " – bấm để chọn"}`); },
      () => { const A = UI_ACC.find(([k]) => k === UIP.acc), acc = A && A[0] !== "brass" && !(A[3] && ME && !uiPro()) ? A[0] : ""; if ((D.dataset.acc || "") !== acc) { if (acc) D.dataset.acc = acc; else delete D.dataset.acc; } });
  }
  $$("[data-uixm]").forEach((b) => (b.onclick = async () => { UIP = { ...UIP, xmas: b.dataset.uixm }; await uiSave(); re(); }));
  $$("[data-uixd]").forEach((b) => (b.onclick = async () => { const k = b.dataset.uixd; UIP = { ...UIP, xmd: { ...(UIP.xmd || {}), [k]: !xmd(k) } }; await uiSave(); re(); }));      // bật / tắt từng món trang trí
  $$("[data-uisn]").forEach((b) => (b.onclick = () => { UIP = { ...UIP, snow: b.dataset.uisn }; uiSave(); re(); if (b.dataset.uisn !== "off" && snowRm()) toast("Máy đang bật Giảm chuyển động nên tuyết không rơi – tắt trong Cài đặt máy › Trợ năng", { type: "info" }); }));
  $$("[data-uiwx]").forEach((b) => (b.onclick = async () => { const k = b.dataset.uiwx; UIP = { ...UIP, wx: k }; if (k === "off") lsSet("wx_on", null); uiSave(); re();
    if (k === "on") toast(snowRm() ? "Đã bật giao diện tuyết – máy đang Giảm chuyển động nên chỉ đổi nền, không có tuyết rơi" : "❄️ Đã bật giao diện tuyết", { type: "info" });
    else if (k !== "off") { await wxCheck(true, true); re(); } }));      // Hỏi trước / Tự đổi: trình duyệt hỏi quyền vị trí ngay lúc anh bấm (trừ khi đã gõ cố định nơi ở)
  $("#wxNow")?.addEventListener("click", async () => { await wxCheck(true, true); re(); });
  $("#wxOff")?.addEventListener("click", () => { wxSet(false, null, true); re(); });
}

function uiPrefHtml() {      // ảnh đại diện: bấm thẳng vào ảnh trên đầu trang Tài khoản (avPick) – không còn khu vực riêng
  return `${acRow("Cỡ chữ", "áp dụng cho toàn bộ app, mọi trang cùng một cỡ", `<div class="bseg" id="uiFs">${UI_FS.map(([k, t]) => `<button type="button" data-uifs="${k}" class="${(UIP.fs || "m") === k ? "on" : ""}">${t}</button>`).join("")}</div>`)}`;
}

// 👤 chọn ảnh đại diện: bấm vào ảnh → bảng nhỏ ngay dưới ảnh: chọn ảnh từ máy / chụp (điện thoại) · biểu tượng · màu nền · bỏ ảnh
function avCrop(file) {
  return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const S = 160, c = document.createElement("canvas"); c.width = c.height = S; const k = Math.min(img.width, img.height), x = (img.width - k) / 2, y = (img.height - k) / 2;      // cắt vuông ở giữa, thu về 160 px (~10 KB)
      c.getContext("2d").drawImage(img, x, y, k, k, 0, 0, S, S); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); }; img.src = url; });
}

function avPick(anc) {
  if (document.getElementById("avMenu")) { iosMenuClose(); return; }
  const ini = esc(((ME?.name || ME?.email || "?").trim()[0] || "?").toUpperCase()), R = anc.getBoundingClientRect(), vw = document.documentElement.clientWidth, W = Math.min(300, vw - 16), left = Math.max(8, Math.min(vw - W - 8, R.left));
  const m = document.createElement("div"); m.id = "iosMenu"; m.className = "ios-menu av-menu"; m.dataset.av = "1";
  const draw = () => `<div class="ios-menu-bg" data-x></div><div class="ios-menu-in" id="avMenu" role="dialog" aria-label="Ảnh đại diện" style="left:${left}px;top:${Math.round(R.bottom + 8)}px;width:${W}px;transform-origin:${Math.max(20, R.left + R.width / 2 - left)}px -8px">
    <div class="ios-menu-h">Ảnh đại diện</div>
    <button type="button" data-avf><span class="ios-t">📷 Chọn ảnh từ máy…</span></button>${UIP.av ? `<button type="button" data-avdel><span class="ios-t">🗑️ Bỏ ảnh</span></button>` : ""}
    <div class="av-sec">Biểu tượng</div><div class="uip-row av-row">${UI_EMO.map((e) => `<button type="button" class="uip-e${(UIP.emo || "") === e && !UIP.av ? " on" : ""}" data-uiemo="${e}" aria-label="${e || "Chữ cái đầu"}">${e || ini}</button>`).join("")}</div>
    <div class="av-sec">Màu nền</div><div class="uip-row av-row">${UI_COL.map((c) => `<button type="button" class="uip-c${(UIP.col || "") === c ? " on" : ""}" data-uicol="${c}" style="${c ? `--sw:${c};background:${c}` : ""}" aria-label="${c || "Màu mặc định"}"></button>`).join("")}</div>
    <input type="file" accept="image/*" hidden data-avin></div>`;
  const bind = () => {
    m.querySelector("[data-x]").onclick = iosMenuClose;
    const fin = m.querySelector("[data-avin]");
    m.querySelector("[data-avf]").onclick = () => fin.click();
    fin.onchange = async () => { const f = fin.files?.[0]; if (!f) return; try { UIP.av = await avCrop(f); delete UIP.emo; await uiSave(); iosMenuClose(); toast("Đã đổi ảnh đại diện"); } catch (e) { toast("Không đọc được ảnh này"); } };
    const del = m.querySelector("[data-avdel]"); if (del) del.onclick = async () => { delete UIP.av; await uiSave(); re(); };
    m.querySelectorAll("[data-uiemo]").forEach((b) => (b.onclick = async () => { UIP.emo = b.dataset.uiemo; delete UIP.av; await uiSave(); re(); }));
    m.querySelectorAll("[data-uicol]").forEach((b) => (b.onclick = async () => { UIP.col = b.dataset.uicol; await uiSave(); re(); }));
  };
  const re = () => { m.innerHTML = draw(); m.querySelector(".ios-menu-in").style.animation = "none"; bind(); };      // vẽ lại tại chỗ (không chạy lại hiệu ứng mở)
  m.innerHTML = draw(); document.body.appendChild(m); anc.setAttribute("aria-expanded", "true"); anc.dataset.iosm = "1"; bind();
  const k = (e) => { if (!document.getElementById("avMenu")) { removeEventListener("keydown", k, true); return; } if (e.key === "Escape") { iosMenuClose(); anc.focus?.({ preventScroll: true }); } }; addEventListener("keydown", k, true);
  addEventListener("hashchange", iosMenuClose, { once: true });
}

function uiPrefBind() {
  const re = () => { const sec = $("#uiFs")?.closest("section"); if (!sec) return; const row = $("#uiFs").closest(".acp-row"), tmp = document.createElement("div"); tmp.innerHTML = uiPrefHtml(); row.replaceWith(...tmp.children); uiPrefBind(); };
  $$("[data-uifs]").forEach((b) => (b.onclick = async () => { UIP.fs = b.dataset.uifs; await uiSave(); re(); toast("Đã đổi cỡ chữ cho toàn app"); }));
  const av = $("#acAv"); if (av) av.onclick = (e) => { e.stopPropagation(); avPick(av); };
}

const wxDesc = (s) => `${s.city ? esc(s.city) + " · " : ""}${isNum(s.t) ? nf(s.t, 0) + "°C" : ""}${WX_CODE[s.code] ? " · " + WX_CODE[s.code] : ""}`;

function wxLine() { const s = lsGet("wx_st", null), on = wxActive(), md = UIP.wx || "off";
  if (md === "on") return `<div class="wx-ln"><small><b>❄️ giao diện tuyết đang bật</b> <span class="faint">· luôn bật, không cần vị trí</span></small></div>`;
  return `<div class="wx-ln"><small>${s ? `📍 ${wxDesc(s)} <span class="faint">· kiểm lúc ${new Date(s.at).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}</span>` : (UIP.wx || "off") === "off" ? "" : (lsGet("wx_place", null)?.mode === "city" ? `Theo ${esc(lsGet("wx_place", null).nm || "nơi đã chọn")} – bấm Kiểm tra ngay` : "Chưa kiểm – bấm Kiểm tra ngay (trình duyệt sẽ hỏi quyền vị trí, hoặc gõ nơi anh ở trong Vị trí thời tiết bên dưới)")}${on ? ` · <b>❄️ giao diện tuyết đang bật</b>` : ""}</small>${(UIP.wx || "off") !== "off" ? `<button type="button" class="btn sm" id="wxNow">Kiểm tra ngay</button>` : ""}${on ? `<button type="button" class="btn sm" id="wxOff">Tắt giao diện tuyết</button>` : ""}</div>`; }

// ☁️ NGOÀI TRỜI (wx.js) – cài đặt: tự hiện màn hình thời tiết + VỊ TRÍ (Jason 13/12: "cho option định vị theo vị trí, không thì key input location vào, ở trong settings")
//   wx_place = { mode: "gps" | "city", lat, lon, nm } – chỉ lưu trên máy này (làm tròn 2 số lẻ ≈ 1 km). Chưa chọn → TP.HCM. Tìm địa điểm: Open-Meteo geocoding (không cần khoá)
function wxPlHtml() {
  const p = lsGet("wx_place", null), mode = p?.mode || "city", off = !!lsGet("wx_off", 0);
  const cur = p ? (p.mode === "gps" ? `📍 ${bi("Theo vị trí máy", "Device location")} (${nf(p.lat, 2)}, ${nf(p.lon, 2)})` : `📍 ${esc(p.nm || "")}`) : `📍 ${bi("TP.HCM (mặc định)", "Ho Chi Minh City (default)")}`;
  return acRow("☁️ Màn hình thời tiết ngoài trời", "Hiện 1 màn hình minh hoạ đúng thời tiết ngoài trời (mưa nhỏ / mưa to, dông, mưa đá, gió giật, nắng, sương mù…) khi trời đổi và lần mở app đầu tiên trong ngày – tự đóng sau 12 giây",
      `<div class="wxp-c"><input type="checkbox" class="acp-sw" id="wxAuto" ${off ? "" : "checked"} aria-label="Tự hiện màn hình thời tiết"><button type="button" class="btn sm" id="wxShow">${bi("Xem ngay", "Show now")}</button></div>`, "wxo-row")
    + acRow("Vị trí thời tiết", "Dùng cho màn hình thời tiết và Giao diện tuyết. Theo vị trí của máy (trình duyệt hỏi quyền một lần) hoặc gõ cố định nơi anh ở. Chỉ lưu trên máy này, không gửi lên máy chủ MyBit",
      `<div class="wxp"><div class="bseg" id="wxMode">${[["gps", bi("Theo vị trí máy", "Device location")], ["city", bi("Nhập địa điểm", "Enter a place")]].map(([k, t]) => `<button type="button" data-wxm="${k}" class="${mode === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <div class="wxp-q"${mode === "city" ? "" : " hidden"}><input type="search" id="wxQ" placeholder="${bi("vd Hà Nội, Đà Lạt, Cáp Nhĩ Tân…", "e.g. Hanoi, Da Lat, Harbin…")}" autocomplete="off" aria-label="${bi("Tìm địa điểm", "Search a place")}"><div class="wxp-r" id="wxR" role="listbox"></div></div>
        <small class="wxp-cur" id="wxCur">${bi("Đang dùng", "Using")}: ${cur}</small></div>`, "wxo-row wxp-row");
}

function wxPlBind() {
  const set = (v, msg) => { if (v) lsSet("wx_place", v); else lsSet("wx_place", null); window.WX?.refresh?.(); lsSet("wx_st", null);
    if (["ask", "auto"].includes(UIP.wx)) wxCheck(true, true).then(() => thPrefBind.re?.()).catch(() => {}); else thPrefBind.re?.();      /* Giao diện tuyết kiểm lại theo nơi mới */
    const c = $("#wxCur"); if (c) { const tmp = document.createElement("div"); tmp.innerHTML = wxPlHtml(); c.innerHTML = tmp.querySelector("#wxCur").innerHTML; } if (msg) toast(msg); };
  const au = $("#wxAuto"); if (au) au.onchange = () => { lsSet("wx_off", au.checked ? 0 : 1); toast(au.checked ? "Đã bật tự hiện màn hình thời tiết" : "Đã tắt tự hiện – vẫn mở được bằng nút Xem ngay hoặc lối tắt Thời tiết ngoài trời"); };
  const nw = $("#wxShow"); if (nw) nw.onclick = () => lazyJs("wx.js").then(() => window.WX?.show()).catch(() => toast("Chưa tải được – thử lại sau", { type: "warn" }));
  $$("[data-wxm]").forEach((b) => (b.onclick = () => {
    $$("[data-wxm]").forEach((x) => x.classList.toggle("on", x === b)); const q = $(".wxp-q"); if (q) q.hidden = b.dataset.wxm !== "city";
    if (b.dataset.wxm === "gps") {
      if (!navigator.geolocation) { toast("Máy / trình duyệt này không cho lấy vị trí", { type: "warn" }); return; }
      navigator.geolocation.getCurrentPosition((g) => set({ mode: "gps", lat: +g.coords.latitude.toFixed(2), lon: +g.coords.longitude.toFixed(2) }, "Đã dùng vị trí của máy cho thời tiết"),
        (e) => toast(e?.code === 1 ? "Anh chưa cho phép vị trí – bật lại trong cài đặt trình duyệt / iPhone (Quyền riêng tư › Dịch vụ định vị)" : "Chưa lấy được vị trí – thử lại sau", { type: "warn" }), { maximumAge: 30 * 60e3, timeout: 15000 });
    } else $("#wxQ")?.focus();
  }));
  const q = $("#wxQ"), R = $("#wxR"); if (!q || !R) return; let tm = 0, seq = 0;
  q.oninput = () => { clearTimeout(tm); const v = q.value.trim(); if (v.length < 2) { R.innerHTML = ""; return; }
    tm = setTimeout(async () => { const my = ++seq; let j = null; try { j = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(v)}&count=6&language=${LANG === "en" ? "en" : "vi"}&format=json`).then((r) => (r.ok ? r.json() : null)); } catch (e) { /* mạng lỗi */ }
      if (my !== seq) return; const A = j?.results || [];
      R.innerHTML = A.length ? A.map((r, i) => `<button type="button" role="option" data-wxi="${i}"><b>${esc(r.name)}</b><small>${esc([r.admin1, r.country].filter(Boolean).join(", "))}</small></button>`).join("") : `<small class="faint">${bi("Không thấy địa điểm này", "No match")}</small>`;
      R.querySelectorAll("[data-wxi]").forEach((b) => (b.onclick = () => { const r = A[+b.dataset.wxi]; set({ mode: "city", lat: +(+r.latitude).toFixed(2), lon: +(+r.longitude).toFixed(2), nm: r.name }, `Thời tiết theo ${r.name}`); R.innerHTML = ""; q.value = ""; }));
    }, 320); };
}

// 🎄 TRANG TRÍ GIÁNG SINH (bật cùng "Không khí Giáng sinh"): dây quả châu + đèn nháy dưới thanh trên, cây thông ở thanh bên (máy tính),
//    nón ông già Noel trên ảnh đại diện, mèo na đội nón Noel – tất cả không nhận chuột, không che chữ, tắt hiệu ứng nháy khi máy bật giảm chuyển động
// từng món trang trí bật / tắt riêng (Cài đặt › Không khí Giáng sinh) – mặc định bật hết
const XMD = [["gar", "Dây kim tuyến & đèn"], ["cap", "Tuyết đọng trên thẻ"], ["tree", "Cây thông (bấm để tuyết bung ra)"], ["cd", "Đếm ngược tới Noel"], ["sled", "Xe tuần lộc bay ngang"], ["cane", "Thanh tiến độ sọc kẹo gậy"], ["bell", "Chuông Noel"], ["hat", "Nón Noel (ảnh đại diện, mèo na)"]];

// ================================================================ 📖 ĐỊNH NGHĨA (#/defs) – loại lệnh, tài khoản, lý do đóng, cách đo (Jason 19/12/2026 "có trang định nghĩa thế nào là loại lệnh nào")
// Nguồn: danh mục TT / TT_GRP / TT_Q / TT_WHY ở trên → đổi tên hay biểu tượng 1 chỗ là trang này, thẻ lệnh, bộ lọc, bảng kết quả cùng đổi.
const DEF_ACC = [
  ["💰", ["Binance thật", "Binance live"], ["Tiền thật trên tài khoản Binance của anh. Bật luôn phải xác nhận 2 bước. Mọi số trên trang Kết quả là của tài khoản này khi chọn “Binance thật”.", "Real money on your Binance account. Turning on always takes a 2-step confirmation."]],
  ["🅳", ["Binance Demo", "Binance Demo"], ["Tài khoản tiền ảo của chính Binance: lệnh khớp trên sàn demo của Binance (giá, phí giống thật) nhưng không mất tiền.", "Binance's own demo account: orders fill on Binance's demo exchange, no real money."]],
  ["🧪", ["Sàn thử", "Paper"], ["Sàn giả lập của MyBit: dùng giá Binance thật nhưng không gửi lệnh nào lên sàn. Biểu tượng 🧪 chỉ dùng cho sàn thử.", "MyBit's simulator: real Binance prices, no orders sent. 🧪 always means paper."]],
];

const DEF_M = [
  [["Khoảng đang xem & ngày", "Range & days"], [
    [["Hôm nay", "Today"], ["Từ 0 giờ sáng giờ Việt Nam tới lúc này. Ô “Binance (từ 7h)” là ngày của Binance (0 giờ UTC = 7 giờ sáng VN) – 2 số có thể khác nhau.", "From midnight Vietnam time. “Binance (from 7am)” is Binance's UTC day – the two can differ."]],
    [["Tuần này", "This week"], ["Từ thứ Hai 0 giờ giờ VN tới lúc này, chỉ lệnh đã đóng (bot + tay), tách theo loại lệnh.", "From Monday 00:00 Vietnam time, closed trades only (bot + manual), split by trade type."]],
    [["Lệnh trong khoảng", "Trades in range"], ["Lệnh được tính vào khoảng theo giờ ĐÓNG lệnh, không theo giờ mở.", "A trade belongs to the range by its CLOSE time."]],
  ]],
  [["Vốn & tài sản", "Capital & equity"], [
    [["Vốn gốc", "Initial capital"], ["Số dư futures lúc máy chủ bắt đầu ghi = tiền anh nạp ban đầu. Khoảng xem bắt đầu muộn hơn thì ô này thành “Tài sản đầu kỳ”.", "First recorded futures balance. For a later range it becomes “Opening equity”."]],
    [["Tổng tiền đầu tư", "Total invested"], ["Vốn gốc + tiền nạp thêm − tiền rút trong khoảng đang xem.", "Initial capital + deposits − withdrawals in range."]],
    [["Tài sản hiện tại", "Equity now"], ["Số dư futures cộng lời/lỗ của vị thế đang mở, lúc này. Số % bên dưới = Lời/lỗ thật ÷ Tổng tiền đầu tư.", "Futures balance plus open P/L now. The % under it = Real P/L ÷ Total invested."]],
  ]],
  [["Lời / lỗ", "Profit / loss"], [
    [["Lời/lỗ thật", "Real P/L"], ["Tài sản cuối − tài sản đầu − tiền nạp/rút ròng. Luôn bằng Đã chốt + Chưa chốt + Khác.", "End equity − start equity − net transfers. Always = Realised + Unrealised + Other."]],
    [["Đã chốt", "Realised"], ["Tổng lời/lỗ các lệnh ĐÃ ĐÓNG trong khoảng, sau phí & funding – cả bot lẫn lệnh tay.", "Sum of trades CLOSED in range, after fees & funding – bot and manual."]],
    [["Chưa chốt", "Unrealised"], ["Lời/lỗ theo giá của các vị thế ĐANG MỞ lúc này (số của Binance), chưa trừ phí đóng lệnh. Chỉ có khi khoảng xem kéo tới hiện tại.", "Price P/L of OPEN positions now (Binance's figure), before exit fees. Only for ranges up to now."]],
    [["Khác", "Other"], ["Phần còn lại cho khớp: funding & phí vào lệnh của vị thế đang mở, lời/lỗ đang mở lúc ĐẦU khoảng, tiền USDT vào/ra không qua lệnh, làm tròn.", "The remainder: funding & entry fees of open positions, open P/L at range START, non-trade USDT flows, rounding."]],
    [["% kiểu quỹ", "Time-weighted %"], ["Nối % lời/lỗ của từng đoạn giữa các lần nạp/rút (như quỹ đầu tư) → nạp thêm tiền không làm % đẹp giả. Khác với “% trên tiền đầu tư” khi có nạp/rút.", "Chains the % of each stretch between transfers (fund-style), so deposits don't inflate it. Differs from “% on invested” when you transfer."]],
    [["Sau phí & funding / trước phí", "After / before fees"], ["Mọi số lời/lỗ của lệnh đều đã trừ phí sàn và cộng/trừ funding. Đường nét đứt “trước phí” cho thấy phí ăn bao nhiêu.", "All trade P/L is after exchange fees and funding. The dashed “before fees” line shows what fees cost."]],
  ]],
  [["Rủi ro", "Risk"], [
    [["Sụt từ đỉnh", "Drawdown"], ["Tài sản (tính kiểu quỹ, bỏ nạp/rút) đang thấp hơn đỉnh cao nhất trước đó bao nhiêu %.", "How far fund-style equity is below its previous peak, in %."]],
    [["Sụt sâu nhất", "Max drawdown"], ["Mức sụt từ đỉnh tệ nhất trong khoảng đang xem, kèm thời điểm.", "The worst drawdown in range, with its time."]],
  ]],
  [["Chất lượng lệnh", "Trade quality"], [
    [["Tỉ lệ thắng", "Win rate"], ["Số lệnh lời ÷ tổng số lệnh đã đóng (lệnh hoà tính là thua).", "Winning trades ÷ closed trades (break-even counts as a loss)."]],
    [["TB / lệnh", "Avg / trade"], ["Lời/lỗ trung bình 1 lệnh; số % = lời/lỗ ÷ giá trị lệnh, trung bình các lệnh.", "Average P/L per trade; % = P/L ÷ trade size, averaged."]],
    [["Trung vị / lệnh", "Median / trade"], ["Lệnh ở giữa khi xếp từ lỗ nhất tới lời nhất – không bị 1 lệnh rất lớn kéo lệch như số trung bình.", "The middle trade – not skewed by one huge trade."]],
    [["Lệnh thắng TB / thua TB", "Avg win / loss"], ["Lời trung bình 1 lệnh thắng, lỗ trung bình 1 lệnh thua và tỉ lệ giữa 2 số (×).", "Average win, average loss and their ratio (×)."]],
    [["Hệ số lời", "Profit factor"], ["Tổng lời các lệnh thắng ÷ tổng lỗ các lệnh thua. Trên 1 là có lời; 1,5 trở lên là tốt.", "Gross wins ÷ gross losses. Above 1 is profitable; 1.5+ is good."]],
    [["Nhịp / ngày", "Trades / day"], ["Số lệnh đóng trung bình mỗi ngày trong khoảng.", "Average closed trades per day in range."]],
    [["Giữ TB", "Avg hold"], ["Thời gian giữ trung bình từ lúc khớp tới lúc đóng.", "Average time from fill to close."]],
  ]],
  [["Can thiệp tay", "Your interventions"], [
    [["Đóng sớm lệnh bot", "Closed a bot trade early"], ["Anh đóng 1 lệnh của bot trước khi bot tự đóng (trên trang hoặc trên Binance).", "You closed a bot trade before the bot did."]],
    [["Gia hạn / giữ thêm", "Extended / kept"], ["Anh cho lệnh bot giữ quá giờ đóng gốc.", "You let a bot trade run past its planned exit."]],
    [["Lệnh tay riêng", "Your own trades"], ["Lệnh anh tự mở – bot không có lệnh tương ứng nên không có số “nếu để bot”.", "Trades you opened yourself – no bot counterpart."]],
    [["Nếu để bot", "If left to bot"], ["Kết quả của chính tín hiệu đó nếu không ai can thiệp: lấy kết quả thật trên 🧪 sàn thử, không có thì chạy lại luật bot trên nến 1 phút Binance (ước tính).", "What the same signal made untouched: the real 🧪 paper result, else the bot rules re-run on 1-minute candles (estimate)."]],
    [["Chênh", "Difference"], ["Thực tế − Nếu để bot. Dương là anh can thiệp có lợi.", "Actual − If left to bot. Positive means your call helped."]],
  ]],
];

async function viewDefs(focus) {
  const row = (ic, t, d, x = "") => `<div class="ks-r df-r" data-kst="${esc(fold(bi(...t) + " " + bi(...d) + " " + x))}"><span class="df-i" aria-hidden="true">${ic || "·"}</span><div class="df-b"><b>${esc(bi(...t))}</b><p>${esc(bi(...d))}</p></div></div>`;
  const grp = (id, t, d, rows, go) => `<section class="ks-g panel df-g" id="df-${id}" data-ksg="${id}"><div class="ks-gh"><h2>${t}</h2>${d ? `<small>${d}</small>` : ""}${go ? `<a class="df-go" href="${go[0]}">${go[1]} →</a>` : ""}</div><div class="ks-rows">${rows}</div></section>`;
  const tt = Object.entries(TT_GRP).map(([g, G]) => {
    const R = Object.entries(TT).filter(([, t]) => t.g === g).map(([k, t]) => row(t.ic, t.n, t.d, bi(...t.s)) + (k === "quant" ? row("", ["Phương pháp con", "Sub-methods"], [Object.values(TT_Q).map((q) => q[0]).join(" · ") + ". Tên phương pháp hiện sau dấu “·”, vd “📐 Định lượng · RSI(2) Connors”.", Object.values(TT_Q).map((q) => q[1]).join(" · ") + ". Shown after “·”, e.g. “📐 Quant · RSI(2) Connors”."]) : "")
      + (k === "lab" ? row("", ["Lệnh cũ chưa ghi phương pháp", "Older trades"], ["Lệnh danh mục mở trước 18/12/2026 chưa ghi tên phương pháp nên hiện chung 1 dòng “🗂 Danh mục theo ngày”.", "Portfolio trades opened before 18 Dec 2026 have no method name and share one line."]) : "")).join("");
    return R ? grp("t-" + g, `${G[0]} ${bi(G[1], G[2])}`, "", R, g === "lab" ? ["#/bot/methods/perf", bi("Lời/lỗ & bật tắt", "P/L & switches")] : g === "day" ? ["#/bot/scalp", bi("Mở bot", "Open bot")] : null) : "";
  }).join("");
  const acc = grp("acc", `🏦 ${bi("Tài khoản", "Accounts")}`, bi("cặp thật / thử luôn xếp: thật bên trái, thử bên phải", "real always left, test right"), DEF_ACC.map(([ic, t, d]) => row(ic, t, d)).join(""));
  const why = grp("why", `🏁 ${bi("Lý do đóng lệnh", "Why a trade closed")}`, bi("hiện trên thẻ lệnh & sổ lệnh", "shown on trade cards & journal"), Object.entries(TT_WHY).map(([k, v]) => row("", [v[0], v[1]].map((t) => t[0].toUpperCase() + t.slice(1)), [v[2] || "", v[3] || ""], k)).join(""));
  const met = DEF_M.map(([t, R], i) => grp("m" + i, `📏 ${bi(...t)}`, "", R.map(([a, b]) => row("", a, b)).join(""), i === 2 ? ["#/bot/stats", bi("Xem trang Kết quả", "Open Results")] : null)).join("");
  app().innerHTML = `<div class="ph"><h1>${bi("Định nghĩa", "Definitions")}</h1><span class="meta">${bi("Loại lệnh, tài khoản, lý do đóng lệnh và cách đo trên trang bot", "Trade types, accounts, exit reasons and metrics used on the bot pages")}</span></div>
    <nav class="nt-cs df-nav" aria-label="${bi("Mục", "Sections")}"><a class="nt-c" href="#df-t-day">${bi("Loại lệnh", "Trade types")}</a><a class="nt-c" href="#df-acc">${bi("Tài khoản", "Accounts")}</a><a class="nt-c" href="#df-why">${bi("Lý do đóng", "Exit reasons")}</a><a class="nt-c" href="#df-m0">${bi("Cách đo", "Metrics")}</a></nav>
    <label class="msearch sbx-s ks-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="dfQ" type="search" autocomplete="off" placeholder="${bi("Tìm thuật ngữ, ví dụ: chưa chốt, hệ số lời", "Search a term, e.g. unrealised, profit factor")}" aria-label="${bi("Tìm thuật ngữ", "Search terms")}"></label>
    <div class="ks-grid df-grid">${tt}${acc}${why}${met}</div><div class="empty df-empty" hidden>${bi("Không có thuật ngữ nào khớp.", "No matching term.")}</div>`;
  $$("#app .df-nav a").forEach((a) => (a.onclick = (e) => { e.preventDefault(); document.querySelector(a.getAttribute("href"))?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  const q = $("#dfQ");
  q.oninput = () => { const t = fold(q.value.trim()); $$("#app .df-r").forEach((r) => (r.hidden = !!t && !r.dataset.kst.includes(t))); $$("#app .df-g").forEach((g) => (g.hidden = !g.querySelector(".df-r:not([hidden])"))); $("#app .df-empty").hidden = !t || !!$("#app .df-r:not([hidden])"); };
  q.onkeydown = (e) => { if (e.key === "Escape") { q.value = ""; q.oninput(); q.blur(); } };
  if (focus) requestAnimationFrame(() => document.getElementById("df-" + focus)?.scrollIntoView({ block: "start" }));
}

// ================================================================ ✨ CÓ GÌ MỚI – nhật ký phiên bản (site/changelog.json, viết tay bằng lời người dùng)
// Mỗi phiên bản (v = năm.tháng.ngày) có tiêu đề, tóm tắt và các mục: c = new tính năng mới · imp cải tiến · fix sửa lỗi · res nghiên cứu;
// a = khu vực; f = tính năng theo gói (★ Pro khi gói Miễn phí không có – người chưa có gói thấy nút nâng cấp); aud "admin" = chỉ quản trị viên thấy; go = mở thẳng tính năng.
// Chưa xem → chấm trên menu "Có gì mới" + nhãn Mới trên phiên bản; vừa tự tải bản app mới → toast mời xem.
const CHG_C = { new: ["✨", "Tính năng mới", "New"], imp: ["⚡", "Cải tiến", "Improved"], fix: ["🔧", "Sửa lỗi", "Fixed"], res: ["🔬", "Nghiên cứu", "Research"] };

const CHG_A = { bot: ["Bot", "Bots"], live: ["Binance thật", "Live Binance"], chart: ["Biểu đồ", "Charts"], ui: ["Giao diện", "Interface"], notif: ["Thông báo", "Notifications"], port: ["Danh mục & thuế", "Portfolio & tax"], acct: ["Tài khoản", "Account"], perf: ["Tốc độ", "Speed"], mascot: ["Mèo na", "Na"], res: ["Nghiên cứu", "Research"] };

const CHG_PRO = new Set(["bot", "futures", "backtest", "plan_pro", "coin_full", "notify_push", "notify_email", "acct_history", "nlq", "brief", "themes", "wrapped", "sharecard", "pf_pro"]);      // tính năng chỉ có ở gói Pro (functions/_lib/plans.json)

const chgDate = (d) => { const t = new Date(d + "T00:00:00"); return isNaN(t) ? d : t.toLocaleDateString(LOC, { day: "numeric", month: "short", year: "numeric" }); };

async function viewChanges(focusV) {
  const R0 = await chgLoad();
  if (!R0.length) { app().innerHTML = `<div class="ph"><h1>${bi("Có gì mới", "What's new")}</h1></div><div class="empty">${bi("Chưa tải được nhật ký phiên bản – thử lại khi có mạng.", "Couldn't load the changelog – try again when online.")}</div>`; return; }
  const R = R0.map((r) => ({ ...r, it: r.it.filter(chgVis) })).filter((r) => r.it.length), seen = chgSeen(R0), EN = I18N.lang !== "vi";
  const st = { c: lsGet("chg_c", "all"), a: lsGet("chg_a", "all"), q: "" };
  const all = R.flatMap((r) => r.it), cnt = (k, v) => all.filter((x) => x[k] === v).length, rd = (r) => Date.parse(r.d || String(r.v || "").replace(/\./g, "-")), days = Math.max(1, Math.round((rd(R[0]) - rd(R[R.length - 1])) / 864e5) + 1) || 1;      // thiếu ngày "d" → lấy từ số phiên bản 2026.11.23
  const unseen = chgUnseen(R, seen), CS = Object.keys(CHG_C).filter((k) => cnt("c", k)), AS = Object.keys(CHG_A).filter((k) => cnt("a", k));
  if (!CS.includes(st.c)) st.c = "all"; if (st.a !== "all" && !AS.includes(st.a)) st.a = "all";
  const tx = (x, k) => (EN && x[k + "e"]) || x[k] || "";
  const tier = (x) => (false && x.f && CHG_PRO.has(x.f) ? (can(x.f) ? `<span class="chg-pro">★ Pro</span>` : `<a class="chg-pro lock" href="#/account" title="${bi("Tính năng của gói Pro – xem các gói", "A Pro feature – see plans")}">★ Pro · ${bi("nâng cấp", "upgrade")}</a>`) : "") + (x.aud === "admin" ? `<span class="chg-adm">${bi("Quản trị", "Admin")}</span>` : "");
  const item = (x) => { const c = CHG_C[x.c] || CHG_C.imp, d = tx(x, "d");
    return `<li class="chg-i c-${x.c}${x.hi ? " hi" : ""}" data-c="${x.c}" data-a="${x.a}" data-q="${esc(fold([x.t, x.te, x.d, x.de].join(" ")))}"><span class="chg-tag">${c[0]} ${EN ? c[2] : c[1]}</span>
      <div class="chg-ib"><p class="chg-it"><b>${esc(tx(x, "t"))}</b>${tier(x)}</p>${d ? `<p class="chg-id">${esc(d)}</p>` : ""}<p class="chg-im"><span>${esc(EN ? CHG_A[x.a]?.[1] : CHG_A[x.a]?.[0] || x.a)}</span>${x.go ? `<a href="${esc(x.go)}">${bi("Mở", "Open")} →</a>` : ""}</p></div></li>`; };
  const rel = (r, i) => { const nw = chgCmp(r.v, seen) > 0, ord = ["new", "imp", "fix", "res"], its = r.it.slice().sort((a, b) => (b.hi || 0) - (a.hi || 0) || ord.indexOf(a.c) - ord.indexOf(b.c));
    const sm = ord.filter((k) => r.it.some((x) => x.c === k)).map((k) => `<span class="c-${k}">${CHG_C[k][0]} ${r.it.filter((x) => x.c === k).length}</span>`).join("");
    return `<article class="chg-r${nw ? " nw" : ""}" id="v${r.v.replace(/\./g, "-")}"><div class="chg-when"><b>${esc(chgDate(r.d))}</b><span class="chg-v">v${esc(r.v)}</span>${i === 0 ? `<span class="chg-cur">${bi("Bản đang dùng", "Current")}</span>` : ""}${nw ? `<span class="chg-nw">${bi("Mới", "New")}</span>` : ""}</div>
      <div class="chg-rb panel"><header><h2>${esc(tx(r, "t"))}</h2><p>${esc(tx(r, "s"))}</p><div class="chg-sm">${sm}</div></header><ul>${its.map(item).join("")}</ul><p class="chg-none faint" hidden>${bi("Không có mục nào khớp bộ lọc trong bản này.", "Nothing in this release matches.")}</p></div></article>`; };
  app().innerHTML = `<div class="ph"><h1>${bi("Có gì mới", "What's new")}</h1><span class="meta">${bi("Nhật ký phiên bản – tính năng mới, cải tiến và các lần sửa lỗi", "Release notes – new features, improvements and fixes")}</span></div>
    <section class="chg-hero panel"><div class="chg-hv"><small>${bi("Phiên bản đang dùng", "Current version")}</small><b>v${esc(R[0].v)}</b><span>${esc(chgDate(R[0].d))} · ${esc(tx(R[0], "t"))}</span></div>
      <div class="chg-hs"><div><b>${cnt("c", "new")}</b><small>${bi("tính năng mới", "new features")}</small></div><div><b>${cnt("c", "imp")}</b><small>${bi("cải tiến", "improvements")}</small></div><div><b>${cnt("c", "fix")}</b><small>${bi("lần sửa lỗi", "fixes")}</small></div><div><b>${R.length}</b><small>${bi(`phiên bản / ${days} ngày`, `releases / ${days} days`)}</small></div></div>
      ${unseen ? `<p class="chg-un">✨ ${bi(`${unseen} thay đổi mới từ lần trước anh xem`, `${unseen} new changes since your last visit`)}</p>` : ""}</section>
    <div class="chg-bar"><span class="seg" id="chgC"><button type="button" data-chc="all" class="${st.c === "all" ? "on" : ""}">${bi("Tất cả", "All")}</button>${CS.map((k) => `<button type="button" data-chc="${k}" class="${st.c === k ? "on" : ""}">${CHG_C[k][0]} ${k === "new" && !EN ? `<span class="chg-lg">Tính năng mới</span><span class="chg-sh">Mới</span>` : EN ? CHG_C[k][2] : CHG_C[k][1]}</button>`).join("")}</span>
      <label class="msearch sbx-s chg-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="chgQ" type="search" autocomplete="off" placeholder="${bi("Tìm thay đổi, ví dụ: biểu đồ", "Search changes, e.g. chart")}"></label></div>
    <div class="nt-cs chg-as"><button type="button" class="nt-c${st.a === "all" ? " on" : ""}" data-cha="all">${bi("Mọi khu vực", "All areas")}</button>${AS.map((k) => `<button type="button" class="nt-c${st.a === k ? " on" : ""}" data-cha="${k}">${esc(EN ? CHG_A[k][1] : CHG_A[k][0])} <i>${cnt("a", k)}</i></button>`).join("")}</div>
    <div class="chg-tl">${R.map(rel).join("")}</div><div class="empty chg-empty" hidden>${bi("Không có thay đổi nào khớp.", "No matching changes.")}</div>
    <p class="faint chg-foot">${bi("MyBit cập nhật liên tục, thường nhiều lần mỗi ngày – app tự nhận bản mới khi anh quay lại.", "MyBit ships continuously, often several times a day – the app picks up new versions when you come back.")}</p>`;
  const apply = () => { const q = fold(st.q.trim()); let any = 0;
    $$("#app .chg-r").forEach((r) => { let n = 0; r.querySelectorAll(".chg-i").forEach((li) => { const ok = (st.c === "all" || li.dataset.c === st.c) && (st.a === "all" || li.dataset.a === st.a) && (!q || li.dataset.q.includes(q)); li.hidden = !ok; n += ok; });
      r.hidden = !n && (st.c !== "all" || st.a !== "all" || !!q); any += n; });
    $("#app .chg-empty").hidden = !!any; };
  $$("#chgC [data-chc]").forEach((b) => (b.onclick = () => { st.c = b.dataset.chc; lsSet("chg_c", st.c); $$("#chgC [data-chc]").forEach((x) => x.classList.toggle("on", x === b)); apply(); }));
  $$("#app [data-cha]").forEach((b) => (b.onclick = () => { st.a = b.dataset.cha; lsSet("chg_a", st.a); $$("#app [data-cha]").forEach((x) => x.classList.toggle("on", x === b)); apply(); }));
  const q = $("#chgQ"); q.oninput = () => { st.q = q.value; apply(); }; q.onkeydown = (e) => { if (e.key === "Escape") { q.value = ""; st.q = ""; apply(); q.blur(); } };
  apply();
  if (focusV) document.getElementById("v" + focusV.replace(/\./g, "-"))?.scrollIntoView({ block: "start" });
  setTimeout(() => { if (/^#\/changes/.test(location.hash)) { lsSet("chg_seen", R0[0].v); $$("[data-chgn]").forEach((b) => (b.hidden = true)); chgMore(false); } }, 1500);      // xem trang ≥ 1,5 giây = đã xem hết
}

async function viewKeys() {
  const touch = matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches;
  app().innerHTML = `<div class="ph"><h1>${bi("Phím tắt", "Keyboard shortcuts")}</h1><span class="meta">${bi("Làm gần như mọi việc trên MyBit mà không cần chuột", "Do almost everything in MyBit without the mouse")}</span></div>
    ${touch ? `<p class="ks-note">${bi("Phím tắt dùng trên máy tính hoặc iPad có bàn phím rời.", "Shortcuts work on a computer or an iPad with a keyboard.")}</p>` : ""}
    <div class="ks-top"><div class="ks-tip"><span>${ksKey("?")}</span><p>${bi("Bấm <b>?</b> ở bất kỳ trang nào để xem nhanh danh sách này", "Press <b>?</b> on any page to see this list")}</p></div>
      <div class="ks-tip"><span>${ksKey("g")}<i class="ks-th">${bi("rồi", "then")}</i>${ksKey("m")}</span><p>${bi("Gõ <b>g</b> sẽ hiện bảng chữ cái để nhảy trang", "Press <b>g</b> to show the page letters")}</p></div>
      <div class="ks-tip"><span>${ksKey(KS_MAC ? "⌘+K" : "Ctrl+K")}</span><p>${bi("Bảng tìm nhanh – mỗi trang có ghi kèm phím tắt", "Quick palette – every page shows its shortcut")}</p></div></div>
    <label class="msearch sbx-s ks-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="ksQ" type="search" autocomplete="off" placeholder="${bi("Tìm phím tắt, ví dụ: biểu đồ, giao diện, Binance…", "Find a shortcut, e.g. chart, theme, Binance…")}" aria-label="${bi("Tìm phím tắt", "Find a shortcut")}"></label>
    ${ksHTML(false)}<p class="faint ks-foot">${bi("Phím tắt không chạy khi anh đang gõ trong ô nhập – bấm Esc hoặc bấm ra ngoài ô trước.", "Shortcuts pause while you type in a box – press Esc or click outside first.")}</p>`;
  const q = $("#ksQ");
  q.oninput = () => { const t = fold(q.value.trim()); $$("#app .ks-r").forEach((r) => (r.hidden = !!t && !r.dataset.kst.includes(t))); $$("#app .ks-g").forEach((g) => (g.hidden = !g.querySelector(".ks-r:not([hidden])"))); };
  q.onkeydown = (e) => { if (e.key === "Escape") { q.value = ""; q.oninput(); q.blur(); } };
}
