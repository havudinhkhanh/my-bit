/* MyBit – các trang bot, tải khi cần (xem lazyJs trong app.js). Dùng chung hàm & biến toàn cục của app.js. */
// đổi tab con của Bot Phản Xạ MƯỢT: sáng tab ngay khi chạm, vẽ lại bằng dữ liệu đã có, giữ thanh tab đứng yên đúng chỗ trên màn hình,
// giữ chiều cao trang trong lúc vẽ (không bị kéo cuộn), gắn lại thanh vị trí ngay trong cùng khung hình
// tab cũ (mỗi phương pháp 1 tab) → tab mới gộp: hook/sec/lab/q → 🎯 Phương pháp, ev/learn → 📜 Nhật ký (nút con nhớ lựa chọn)
function scNormTab(k) {
  if (["hook", "sec"].includes(k)) { window.__scPm = k; lsSet("scpm", k); return "pm"; }
  if (k === "lab" || k === "q" || k === "sw") { window.__scPm = "lab"; lsSet("scpm", "lab"); return "pm"; }      // 🧪 Thử nghiệm: 1 bảng kéo-thả cho mọi phương pháp thử nghiệm
  if (k === "cand") { window.__scPm = "cand"; lsSet("scpm", "cand"); return "pm"; }
  if (k === "perf") { window.__scPm = "perf"; lsSet("scpm", "perf"); return "pm"; }      // 📊 Lời/lỗ từng phương pháp (#/bot/scalp/perf)      // 🔬 Ứng viên mới (phòng thử nghiệm phương pháp)
  if (k === "ev" || k === "learn") { window.__scLog = k; lsSet("sclog", k); return "log"; }
  if (k === "live") { window.__scEnv = "live"; lsSet("scenv", "live"); return "ov"; }      // tab "Binance thật" cũ → Tổng quan, lọc Binance
  return k;
}
async function scTabGo(k) {
  k = scNormTab(k);
  if (k === "pm" && window.__scMode !== "meth") { location.hash = "#/bot/methods"; return; }      // 🎯 Phương pháp là trang riêng ở thanh bên
  if (k !== "pm" && window.__scMode === "meth") { window.__scTab = k; lsSet("sctab", k); location.hash = "#/bot/scalp"; return; }
  if (k === window.__scTab) { await viewScalp(); try { cusDraw(); } catch (e) { /* bỏ qua */ } return; }
  const ORD = ["ov", "ord", "pm", "log", "set"], dir = Math.sign(ORD.indexOf(k) - ORD.indexOf(window.__scTab)) || 1;
  $$("[data-sctab]").forEach((x) => { const on = x.dataset.sctab === k; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
  try { $(".sc-tabs")?.querySelector(`[data-sctab="${k}"]`)?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" }); } catch (e) { /* bỏ qua */ }
  window.__scTab = k; lsSet("sctab", k); try { navFreqHit?.("#/bot/scalp|" + k); } catch (e) { /* bỏ qua */ }
  if (!window.__scSwIn && matchMedia("(pointer:coarse)").matches) navigator.vibrate?.(6);      // chạm đổi tab trên điện thoại: rung rất nhẹ (vuốt đã có rung riêng)
  window.__scTabX = $(".sc-tabs")?.scrollLeft ?? null;      // giữ vị trí cuộn ngang của thanh tab qua lần vẽ lại → trượt mượt tới giữa
  const root = $("#app"), bar0 = $(".sc-tabs")?.getBoundingClientRect().top;
  root.style.minHeight = root.offsetHeight + "px"; window.__scUseCache = true;
  window.__scKeep = bar0 != null && bar0 >= 0 && bar0 < innerHeight * 0.6 ? bar0 : 64;
  await viewScalp();
  try { cusDraw(); } catch (e) { /* bỏ qua */ }      // lối tắt ★ / ↻ sáng đúng tab vừa mở
  try { if (!window.__scSwIn && matchMedia("(max-width:979px) and (pointer:coarse)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) $(".sc-body")?.animate([{ opacity: 0.55, transform: `translateX(${dir * 10}px)` }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" }); } catch (e) { /* bỏ qua */ }      // đổi tab: trượt theo chiều tab – chỉ điện thoại (cảm giác lật trang của app); máy tính đổi nội dung tại chỗ, không chuyển động
  setTimeout(() => { root.style.minHeight = ""; }, 400);
}
// ✋ lệnh tay qua ĐƯỜNG NHANH: ghi khoá nhỏ "scalpcmd" – máy chủ riêng đang chờ sẵn (hỏi kiểu chờ dài) nên nhận trong ~1 giây
// ================================================================ thẻ lệnh tay – báo động, menu nhỏ, funding
// 🔔 cài đặt báo động lệnh tay (khoá manalert): on · liq = báo khi cách thanh lý dưới X% (và lần 2 ở X/2) · loss = báo mỗi khi lỗ thêm X% tài khoản · off = tắt riêng từng mã
function maCfg() { const v = window.__MA || {}; return { on: v.on !== false, liq: +v.liq || 20, loss: +v.loss || 5, off: v.off || {} }; }
function maChip(sym) {
  const A = maCfg(), on = A.on && !A.off?.[sym];
  return `<button type="button" class="sc-al${on ? " on" : ""}" data-mal="${esc(sym)}" aria-haspopup="menu" title="${esc(on ? bi(`Báo về điện thoại khi giá còn cách thanh lý dưới ${A.liq}% và mỗi khi lỗ thêm ${A.loss}% tài khoản – bấm để chỉnh`, `Alerts when under ${A.liq}% from liquidation and for every ${A.loss}% of account lost – tap to adjust`) : bi("Báo động đang tắt cho lệnh này – bấm để bật", "Alerts are off for this trade – tap to turn on"))}">${on ? `🔔 <span class="al-f">${bi(`Báo: thanh lý <${A.liq}% · lỗ mỗi ${A.loss}%`, `Alert: <${A.liq}% to liq. · every ${A.loss}% loss`)}</span><span class="al-s">${bi("Báo động", "Alerts")} <b>${A.liq}% · ${A.loss}%</b></span>` : `🔕 ${bi("Báo động tắt", "Alerts off")}`}</button>`;      // thẻ hẹp: chữ gọn 1 dòng, chi tiết ở menu
}
function maLoad() {
  if (window.__MA || window.__MAp) return; window.__MAp = 1;
  api("manalert").then((v) => { window.__MA = v && typeof v === "object" ? v : {}; $$("[data-mal]").forEach((b) => { b.outerHTML = maChip(b.dataset.mal); }); }).catch(() => { window.__MAp = 0; });
}
// menu nhỏ kiểu iOS bám theo nút (dùng lại giao diện menu giá trên biểu đồ)
function miniMenu(anchor, title, items) {
  if (typeof iosMenuClose === "function") iosMenuClose(); document.getElementById("iosMenu")?.remove();
  const r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth, W = Math.min(300, vw - 16), left = Math.max(8, Math.min(vw - W - 8, r.right - W));
  const up = r.top > innerHeight / 2, pos = up ? `bottom:${Math.round(innerHeight - r.top + 6)}px` : `top:${Math.round(r.bottom + 6)}px`;
  const m = document.createElement("div"); m.id = "iosMenu"; m.className = "ios-menu px-menu";
  m.innerHTML = `<div class="ios-menu-bg" data-x></div><div class="ios-menu-in" role="menu" style="left:${left}px;width:${W}px;${pos}">${title ? `<div class="ios-menu-h">${title}</div>` : ""}${items.map((x, i) => x.sep ? `<div class="px-sep" role="separator"></div>` : `<button type="button" role="${x.on != null ? "menuitemradio" : "menuitem"}"${x.on != null ? ` aria-checked="${!!x.on}"` : ""} data-mi="${i}"><span class="ios-ck"></span><span class="ios-t ${x.c || ""}">${x.t}${x.sub ? `<small>${x.sub}</small>` : ""}</span>${x.ic ? `<span class="ios-ic">${x.ic}</span>` : ""}</button>`).join("")}</div>`;
  document.body.appendChild(m);
  const close = () => { m.remove(); anchor.setAttribute("aria-expanded", "false"); };
  anchor.setAttribute("aria-expanded", "true");
  m.querySelector("[data-x]").onclick = close;
  m.querySelectorAll("[data-mi]").forEach((b) => (b.onclick = () => { close(); items[+b.dataset.mi].run?.(); }));
  addEventListener("hashchange", close, { once: true });
  m.querySelector("[data-mi]")?.focus({ preventScroll: true });
}
// bấm 2 lần mới làm (lần 1 đổi chữ nút thành lời xác nhận 3 giây) – giữ nguyên nội dung nút khi trả lại
function tap2(b, msg) {
  if (b.dataset.cf === "1") { b.dataset.cf = ""; clearTimeout(b._cf); b.innerHTML = b._h0; return true; }
  b._h0 = b.innerHTML; b.dataset.cf = "1"; b.textContent = msg; clearTimeout(b._cf); b._cf = setTimeout(() => { b.dataset.cf = ""; b.innerHTML = b._h0; }, 3000);
  return false;
}
// 💸 funding kế tiếp của lệnh tay: đọc thẳng Binance (premiumIndex, 1 phút/mã) → mức funding, còn bao lâu, nhận / trả ~bao nhiêu
async function manFund() {
  const els = $$("[data-fnx]"); if (!els.length) return; const F = (window.__fnx ||= {});
  const sg$ = (v) => (nz(v, 2) > 0 ? "+" : "") + usd2(v);      // hàm này nằm ngoài phần vẽ trang (sg$ ở đó không với tới) – trước lỗi "sg$ is not defined" khi chưa lấy được funding kế tiếp
  await Promise.all([...new Set(els.map((e) => e.dataset.fnx))].map(async (s) => {
    if (F[s] && Date.now() - F[s].at < 60e3) return;
    try { const j = await fetchJ(`https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${encodeURIComponent(s)}`, 8000); if (j && isNum(+j.lastFundingRate)) F[s] = { at: Date.now(), r: +j.lastFundingRate, t: +j.nextFundingTime, mk: +j.markPrice }; } catch (e) { /* bỏ qua */ }
  }));
  $$("[data-fnx]").forEach((el) => {
    const fs = el.dataset.fs !== undefined && el.dataset.fs !== "" ? +el.dataset.fs : null, fsT = isNum(fs) && nz(fs, 3) ? `${bi(fs >= 0 ? "đã nhận" : "đã trả", fs >= 0 ? "received" : "paid")} <b class="${cls(fs)}">${sg$(fs)}</b>` : "";      // funding đã tính vào lệnh (máy chủ đọc)
    const f = F[el.dataset.fnx]; if (!f) { el.className = "sc-fnd faint"; el.innerHTML = fsT ? `💸 funding ${fsT}` : ""; return; }
    const pay = -(+el.dataset.sd) * (+el.dataset.q) * f.mk * f.r;      // dương = nhận (funding dương: Long trả, Short nhận)
    el.className = "sc-fnd " + (pay >= 0 ? "faint" : "warn");
    el.title = bi("Funding tính theo giá trị lệnh mỗi kỳ (thường 8 giờ); mức có thể đổi tới lúc chốt kỳ", "Funding is charged on position value each period (usually 8h); the rate can change until the period settles");
    el.innerHTML = `💸 funding ${fsT ? `${fsT} · ${bi("kỳ tới", "next")} ` : ""}${pay >= 0 ? bi("nhận", "receive") : bi("trả", "pay")} ${Math.abs(pay) < 0.01 ? "<$0,01".replace(",", EN ? "." : ",") : "~" + usd2(Math.abs(pay))} ${bi("sau", "in")} <span data-fnt="${f.t}">${durMs(f.t - Date.now())}</span> <span class="faint">(${f.r >= 0 ? "+" : ""}${nf(f.r * 100, 4)}%)</span>`;
  });
}
// 🔌 máy chủ riêng còn sống không? (22/12: máy chủ im 30 phút mà trang vẫn báo "Đã hẹn – máy chủ đóng khi giá chạm")
//   trả về giờ (ms) của lần liên lạc cuối nếu im > 3 phút, 0 = đang chạy / không rõ. Bản trạng thái trong tay cũ thì tải lại từ mạng trước khi kết luận (tối đa 15 giây / lần).
async function scDown() {
  const D = (window.__scDn ||= { last: 0, chk: 0 }), old = () => Date.now() - D.last > 180e3;
  if (D.last && !old()) return 0;
  if (Date.now() - D.chk > 15e3) { D.chk = Date.now();
    try { const d = (await Store.net("scalpstate"))?.data; if (d?.where !== "vps" || !d.at) { D.vps = 0; return 0; } D.vps = 1; D.last = Date.parse(d.at + "Z"); D.ok = 1; } catch (e) { return 0; } }
  return D.vps && D.ok && old() ? D.last : 0;
}
// ▶ chạy lại tài khoản thật sau khi bot tự ngừng: ghi thiết lập + gửi đường nhanh (máy chủ làm trong ~1 giây; trước: chờ tới 5 phút)
async function lvResume(C) {
  const at = new Date().toISOString(); C.lv_resume_at = at; delete C.syms; if (!(await Store.put("scalp", C))) return;
  if (window.__scCache?.d?.[1]?.data?.sys?.ver) { toast(bi("Đã gửi – máy chủ chạy lại trong vài giây", "Sent – resuming in a few seconds")); await scCmd("close", "mrs:" + at, at); }
  else toast(bi("Đã gửi – máy chủ chạy lại trong ≤ 5 phút (cập nhật máy chủ để nhận ngay)", "Sent – resumes within 5 minutes (update the server for instant resume)"));      // máy chủ bản cũ chưa hiểu đường nhanh
  viewScalp();
}
// 🔄 PHIÊN BẢN MÁY CHỦ BOT (Jason 22/12 "bấm 1 nút trên web thay vì lệnh sh"): máy chủ tự báo dấu vân tay mã đang chạy (sys.ver), so với site/vpsver.json
//   old = đang chạy bản cũ · can = máy chủ đã cài phần tự cập nhật (cần chạy install.sh 1 lần cuối)
async function scVer(X = (/^#\/settings/.test(location.hash) && window.__srvX) || window.__scCache?.d?.[1]?.data) {
  const nw = await vpsLatest();
  const s = X?.sys || {}; return { run: s.ver || null, new: nw || null, old: !!nw && X?.where === "vps" && s.ver !== nw, can: !!s.canUpd, last: s.upd || null };
}
// 🖥️ thẻ "Máy chủ bot" trong Cài đặt chung (Jason 22/12 "sao không để vào settings luôn"): nơi chạy, khoá, phiên bản + nút cập nhật. app-acct.js gọi qua window.srvCard
window.srvCard = async function srvCard(o) {
  if (!o) return; const [rq, rk, rs] = await Promise.all([Store.get("scalp"), Store.get("scalpkey"), Store.get("scalpstate")]); if (!o.isConnected) return;
  const C = { ...SCALP_DEF, ...scMig(rq.data) }, K = rk.data?.h ? rk.data : null, vps = C.where === "vps"; window.__srvX = rs.data || {};
  const R = (t, d, c) => `<div class="acp-row"><div class="acp-l"><b>${t}</b><small>${d}</small></div><div class="acp-c">${c}</div></div>`;
  const at = window.__srvX.at ? Date.parse(window.__srvX.at + "Z") : 0, ok = Date.now() - at < 180e3;
  o.innerHTML = `${vps ? R(bi("Trạng thái", "Status"), at ? bi(`tin gần nhất ${scDownHM(at)}`, `last seen ${scDownHM(at)}`) : bi("chưa có tin", "no data"), `<b class="${ok ? "up" : "down"}">${ok ? bi("Đang chạy", "Running") : bi("Mất liên lạc", "Unreachable")}</b>`) : ""}
    ${R(bi("Nơi chạy bot", "Runs on"), vps ? bi("Binance trực tiếp, không giới hạn", "direct to Binance") : bi("miễn phí, ~2 triệu tin nhắn/ngày (hết sau ~nửa giờ quét toàn thị trường)", "free, ~2M messages/day"), `<div class="bseg">${[["vps", bi("Máy chủ riêng", "Private server")], ["cf", "Cloudflare"]].map(([k, t]) => `<button type="button" data-srvw="${k}" class="${C.where === k ? "on" : ""}">${t}</button>`).join("")}</div>`)}
    ${vps ? R(bi("Khoá máy chủ riêng", "Server key"), K ? bi(`có từ ${dt(K.at)} – tạo mới thì khoá cũ hết hiệu lực`, `since ${dt(K.at)} – a new key disables the old one`) : bi("chưa có – khoá chỉ hiện 1 lần, dán vào tệp .env trên máy chủ", "none yet – shown once"), `<button type="button" class="btn" id="srvKey">🔑 ${K ? bi("Tạo khoá mới", "New key") : bi("Tạo khoá", "Create key")}</button>`) + '<div id="scKeyOut"></div><div id="scVerOut"></div>' : ""}
    ${vps ? `<p class="acp-d">${bi("Hướng dẫn cài máy chủ", "Setup guide")}: <a href="https://github.com/havudinhkhanh/bot-status/blob/main/my-bit/SETUP.md" target="_blank" rel="noopener">${bi("tài liệu nội bộ (riêng tư)", "private doc")}</a></p>` : ""}`;
  $$("[data-srvw]", o).forEach((b) => (b.onclick = async () => { const w = b.dataset.srvw; if (w === C.where) return;
    if (w === "cf" && !(await askOk(bi("Chuyển sang Cloudflare? Bot trên máy chủ riêng sẽ dừng: không mở, không đóng, không canh lệnh trên Binance thật.", "Switch to Cloudflare? The server bot stops: no opening, closing or watching live trades.")))) return;
    C.where = w; delete C.syms; if (await Store.put("scalp", C)) toast(w === "vps" ? bi("Đã chọn chạy ở máy chủ riêng – bot trên Cloudflare dừng trong ≤ 1 phút", "Now on the private server") : bi("Đã chọn chạy ở Cloudflare", "Now on Cloudflare")); window.__scCache = null; srvCard(o); }));
  const kb = $("#srvKey"); if (kb) kb.onclick = async () => {
    if (K && !(await askOk(bi("Tạo khoá mới? Máy chủ riêng đang dùng khoá cũ sẽ bị ngắt cho tới khi anh dán khoá mới.", "Create a new key? The server disconnects until you paste the new one.")))) return;
    const hex = (u) => [...u].map((x) => x.toString(16).padStart(2, "0")).join(""), k = hex(crypto.getRandomValues(new Uint8Array(32))), h = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k))));
    if (!(await Store.put("scalpkey", { h, at: new Date().toISOString() }))) return;      // chưa lưu được → không hiện khoá (dán vào cũng không dùng được)
    $("#scKeyOut").innerHTML = `<div class="sc-kv"><p><b>${bi("Khoá (chỉ hiện lần này):", "Key (shown once):")}</b></p><code id="scKv" data-noi18n>MYBIT_SCALP_KEY=${k}</code><button type="button" class="btn" id="scCopy">📋 ${bi("Chép", "Copy")}</button><p class="faint">${bi("Dán nguyên dòng trên vào tệp .env trên máy chủ riêng.", "Paste the whole line into .env on the server.")}</p></div>`;
    $("#scCopy").onclick = () => navigator.clipboard?.writeText($("#scKv").textContent).then(() => toast(bi("Đã chép khoá", "Copied"))); };
  scVerDraw(); clearInterval(window.__srvT);
  window.__srvT = setInterval(async () => { if (!o.isConnected) { clearInterval(window.__srvT); return; } if (document.hidden) return; try { const d = (await Store.net("scalpstate"))?.data; if (d) window.__srvX = d; } catch (e) { return; } scVerDraw(); }, 8000);
};
// bấm "Cập nhật máy chủ" ở bất kỳ đâu (Cài đặt, thanh nhắc, chuông, thông báo điện thoại): xem lại phiên bản thật → hỏi xác nhận → gửi → theo dõi tới khi xong rồi báo kết quả
//   force = bấm từ nút trong Cài đặt: cho chạy lại cả khi đã là bản mới nhất
// 4 con số cần nhìn trước khi dùng tiền thật (số dư lấy từ bản trạng thái nhẹ đang hiện khắp trang)
const lvFacts = (C, X = []) => { const L = LVS.d?.live, B = L?.env === "live" && L.bal > 0 ? +L.bal : null, cap = C.lv_all ? B : B != null ? Math.min(+C.lv_cap || 0, B) : +C.lv_cap || 0; return [[bi("Số dư Binance", "Binance balance"), B == null ? "—" : `$${nf(B, 2)}`, B == null ? bi("chưa đọc được", "not read yet") : ""], [bi("Bot được dùng", "Bot may use"), cap == null ? bi("toàn bộ", "all") : `$${nf(cap, 2)}`, C.lv_all ? bi("toàn bộ số dư", "whole balance") : ""], [bi("Đòn bẩy", "Leverage"), `x${C.lv_lev || 2}`], C.lv_daily_on === false ? [bi("Phanh lỗ ngày", "Daily brake"), bi("đang tắt", "off"), bi("bot không tự ngừng", "bot won't stop itself")] : [bi("Tự ngừng khi lỗ", "Stops at a loss of"), `${nf(C.lv_daily, 0)}%`, bi("trong một ngày", "in one day")], ...X]; };
// lệnh thật đã đóng cho trang Hồ sơ – cùng một hàm gộp sổ với trang Kết quả & sổ lệnh nên số luôn khớp
window.lvClosed = async () => { const [rl, rs] = await Promise.all([Store.get("scalpledger"), Store.get("scalpstate")]); return jRows(rl.data || null, rs.data || {}).filter((x) => x.env === "live"); };
window.srvUpdate = async function srvUpdate(force = false) {
  if (window.__scUpAt && Date.now() - window.__scUpAt < 300e3) { toast(bi("Máy chủ đang cập nhật, chờ khoảng 1 phút", "Update in progress")); return; }
  await vpsLatest(true); let X = null; try { X = (await Store.net("scalpstate"))?.data; } catch (e) { /* báo bên dưới */ }
  if (!X) { toast(bi("Chưa đọc được trạng thái máy chủ (mất mạng?)", "Couldn't read the server status"), { type: "err" }); return; }
  window.__srvX = X; const v = await scVer(X);
  if (!v.can) { toast(bi("Máy chủ chưa bật nút cập nhật. Xem lệnh cần chạy trong Cài đặt → Máy chủ bot.", "The updater isn't enabled yet – see Settings → Bot server."), { type: "warn", ms: 10000, href: "#/settings" }); return; }
  if (!v.old && !force) { toast(bi("Máy chủ đang chạy bản mới nhất", "Server is on the latest version"), { type: "ok" }); return; }
  if (!(await askOk(bi("Cập nhật bot trên máy chủ? Bot tải bản mới rồi khởi động lại, ngừng khoảng 1 phút. Lệnh đang mở và lệnh hẹn vẫn giữ nguyên; bản mới lỗi thì máy chủ tự quay về bản cũ.", "Update the server bot? It restarts (about 1 minute). Open trades and schedules are kept; it rolls back if the new version fails.")))) return;
  const t0 = Date.now(), at = new Date(t0).toISOString(), was = v.old; window.__scUpAt = t0; scVerDraw(); updDot(); await scCmd("close", "mup:" + at, at);
  const end = (m, o) => { clearInterval(tm); window.__scUpAt = 0; toast(m, o); scVerDraw(); lvsPull().then(updDot); };
  const tm = setInterval(async () => {
    let d = null; try { d = (await Store.net("scalpstate"))?.data; } catch (e) { /* đang khởi động lại – thử lượt sau */ } if (window.__scUpAt !== t0) { clearInterval(tm); return; }
    if (d) { window.__srvX = d; const w = await scVer(d), L = w.last && Date.parse(w.last.at) > t0 - 5000 ? w.last : null;
      if (L && !L.ok) return end(L.m, { type: "err", title: bi("Chưa cập nhật được máy chủ", "Server update failed"), ms: 15000 });
      if (L?.ok || (was && w.run && !w.old)) return end(bi("Máy chủ đang chạy bản mới nhất", "Server is on the latest version"), { type: "ok", title: bi("Đã cập nhật máy chủ", "Server updated"), ms: 8000 }); }
    if (Date.now() - t0 > 300e3) end(bi("Đã quá 5 phút mà máy chủ chưa báo xong. Xem Cài đặt → Máy chủ bot.", "No confirmation after 5 minutes. See Settings → Bot server."), { type: "err", title: bi("Chưa cập nhật được máy chủ", "Server update failed"), ms: 15000 });
  }, 5000);
};
const scVerCmd = "sudo bash /opt/my-bit/scalper/install.sh";
async function scVerDraw() {
  const o = document.getElementById("scVerOut"), bar = document.getElementById("scVerBar"), on = /^#\/bot\/scalp/.test(location.hash), v = await scVer(), up = window.__scUpAt && Date.now() - window.__scUpAt < 300e3;
  const btn = (c) => `<button type="button" class="btn sm ${c}" data-scup ${up ? "disabled" : ""}>${up ? bi("Đang cập nhật…", "Updating…") : bi("Cập nhật máy chủ", "Update server")}</button>`;
  const cmd = `<span class="sc-vcmd"><code>${scVerCmd}</code><button type="button" class="btn sm" data-scvcp>${bi("Chép lệnh", "Copy")}</button></span>`;
  const st = !v.new ? bi("chưa đọc được phiên bản mới nhất", "latest version unknown") : !v.old ? bi("đang chạy bản mới nhất", "up to date") : bi("đang chạy bản cũ", "running an old version");
  const lastT = v.last ? ` · ${bi("lần gần nhất", "last")}: ${esc(v.last.m)} (${dt(v.last.at)})` : "";
  if (o) { const h = `<div class="sc-ver"><p>${bi("Bot trên máy chủ", "Server bot")}: <b class="${v.old ? "warn" : "up"}">${st}</b>${lastT}</p>${v.can ? btn(v.old ? "primary" : "") : `<p class="faint">${bi("Chạy lệnh này trên VPS một lần cuối để có nút cập nhật; từ lần sau chỉ cần bấm nút ở đây.", "Run this once on the VPS to enable the update button.")}</p>${cmd}`}</div>`; if (o.__h !== h) { o.__h = h; o.innerHTML = h; } }
  if (!on || !v.run && !v.old || !v.old && v.can || (window.__scVerX === v.new && !up)) bar?.remove();      // bản mới nhất nhưng máy chủ chưa bật phần tự cập nhật → vẫn nhắc, không thì không thấy nút ở đâu
  else { const h = `<span>${v.can ? bi("Máy chủ bot có bản mới", "Bot server update available") : bi("Chạy lệnh này trên VPS để bật nút Cập nhật máy chủ", "Run this on the VPS to enable the Update server button")}</span>${v.can ? btn("primary") : cmd}<button type="button" class="btn sm" data-scvx>${bi("Để sau", "Later")}</button>`;
    const e = bar || document.createElement("div"); if (!bar) { e.id = "scVerBar"; e.className = "sc-verb"; e.setAttribute("role", "status"); document.querySelector("#app")?.prepend(e); } if (e.__h !== h) { e.__h = h; e.innerHTML = h; } }
}
document.addEventListener("click", async (ev) => {
  const t = ev.target.closest?.("[data-scup],[data-scvx],[data-scvcp]"); if (!t) return;
  if (t.matches("[data-scvx]")) { window.__scVerX = (await scVer()).new; document.getElementById("scVerBar")?.remove(); return; }
  if (t.matches("[data-scvcp]")) { try { await navigator.clipboard.writeText(scVerCmd); toast(bi("Đã chép lệnh – dán vào cửa sổ VPS", "Copied")); } catch (e) { toast(scVerCmd, { ms: 12000 }); } return; }
  window.srvUpdate(true);
});
const scDownHM = (t) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
async function scDownBar() {      // dải báo đỏ đầu trang bot, tự hiện / tự mất (trang chỉ vẽ lại khi có trạng thái mới nên không trông vào lượt vẽ)
  const t = await scDown(), app = document.querySelector("#app"), b = document.getElementById("scDownBar");
  if (!t || !/^#\/bot\/scalp/.test(location.hash)) { b?.remove(); return; }
  if (b || !app) return;
  const e = document.createElement("div"); e.id = "scDownBar"; e.className = "sc-down"; e.setAttribute("role", "alert");
  e.innerHTML = `<b>${bi(`Máy chủ bot mất liên lạc từ ${scDownHM(t)}`, `Bot server unreachable since ${scDownHM(t)}`)}</b><span>${bi("Bot không theo dõi giá, không đóng / mở lệnh, lệnh hẹn không chạy. Khởi động lại VPS; cần gấp thì thao tác thẳng trên app Binance.", "No price tracking, closing, opening or scheduled closes. Restart the VPS; if urgent, act in the Binance app.")}</span>`;
  app.prepend(e);
}
async function scCmd(act, k, at) {
  const L = (window.__scCmdL || []).filter((x) => Date.now() - Date.parse(x.at) < 10 * 60e3); L.push({ act, k, at }); window.__scCmdL = L;
  let sent = false; try { sent = await Store.put("scalpcmd", { list: L.slice(-20) }); } catch (e) { /* báo bên dưới */ }
  if (!sent && act === "close" && SC_RCPT.test(k)) { toast(bi("Lệnh CHƯA gửi được tới máy chủ bot (mất mạng?). Bấm lại, cần gấp thì thao tác trên app Binance.", "NOT sent to the bot server. Try again, or act in the Binance app."), { type: "err", title: scCmdName(k), ms: 15000 }); window.__scMuteOk = Date.now() + 2500; return; }
  window.__scFast = Date.now() + 30e3;      // vừa bấm lệnh → 30 giây đọc trạng thái mỗi 1 giây, có thay đổi là vẽ ngay (không chờ nhịp thường 3–5 giây)
  if (act === "close" && mCondMark(k)) mCondRedraw(k);
  if (act === "enter" || SC_RCPT.test(k)) { const dn = await scDown();
    if (dn) { toast(bi(`Máy chủ bot mất liên lạc từ ${scDownHM(dn)} nên lệnh này CHƯA chạy. Cần gấp thì thao tác thẳng trên app Binance; máy chủ chạy lại thì đặt lại.`, `The bot server has been unreachable since ${scDownHM(dn)} – NOT done. If urgent, act in the Binance app.`), { type: "err", title: scCmdName(k), ms: 15000 }); window.__scMuteOk = Date.now() + 2500; return; } }
  if (act === "close") scCmdWatch(k, at);
}
function mCondRedraw(k) {
  const sym = k.split(":")[1];
  if (/^#\/bot\/(scalp|methods)/.test(location.hash) && window.__scCache) { window.__scUseCache = true; window.__scCache.t = Math.max(window.__scCache.t, Date.now() - 170e3); softRender(() => viewScalp(), /^#\/bot\/scalp/).then(() => ocRefresh(sym)).catch(() => {}); }
  else ocRefresh(sym);
}
function ocRefresh(sym) {      // biểu đồ lệnh đang mở đúng mã này → lấy lại mốc từ thẻ vừa vẽ, giữ nguyên khung đang xem
  try { if (typeof OCC === "undefined" || !OCC.info || OCC.info.base + "USDT" !== sym || !document.getElementById("ocChart")) return;
    const MN = window.__scCache?.d?.[1]?.data?.live?.man, sd = OCC.info.side, O = MN?.ord?.[sym] || [], pk = (re) => O.filter((o) => re.test(o.type || "")).sort((a, b) => (sd > 0 ? b.px - a.px : a.px - b.px))[0]?.px || 0;
    const TS = tpSplit(O, OCC.info.q); OCC.info.sl = pk(/^STOP/); OCC.info.tp = TS.full.sort((a, b) => sd * (a - b))[0] || 0; OCC.info.tps = TS.parts; OCC.info.slP = mCondPend(sym, "sl"); OCC.info.tpP = mCondPend(sym, "tp"); ocDraw(true); } catch (e) { /* bỏ qua */ }
}
// 🧾 PHẢN HỒI LỆNH: sau khi gửi 1 lệnh tiền thật / Demo (vào thêm, chép, lệnh chờ, đóng, cắt lỗ / chốt, hẹn đóng…), trang đọc lại trạng thái máy chủ riêng
// tới khi thấy phản hồi đúng lần bấm này (cres[].at) → báo NGAY: ✅ đã làm · ⚠️ máy chủ không làm + lý do (vd chưa đủ 1 lệnh của sàn) · ⛔ sàn báo lỗi.
// Trước đây máy chủ chỉ ghi lý do vào Sự kiện → anh tưởng đã vào lệnh. Máy chủ cũ (chưa có cres) → không chờ. Quá 2 phút chưa có phản hồi → báo để anh kiểm tra.
const SC_RCPT = /^((lv|swp|swa|lq|qsl|mx|mst|mtp|mlk|mcp|mlo|mlc|mln|madd|mrs|mup):|(kp|kz|ux):(lv|swp|lq):)/;
const BN_ERR = [[/-2019|insufficient/i, "số dư ký quỹ khả dụng không đủ"], [/-4164|notional/i, "giá trị lệnh dưới mức tối thiểu của sàn"], [/-1111|precision/i, "số lẻ khối lượng / giá không hợp lệ"], [/-2021|immediately trigger/i, "giá kích hoạt đã bị giá hiện tại vượt qua"],
  [/-4131|PERCENT_PRICE|counterparty/i, "giá lệch quá xa giá thị trường"], [/-2022|ReduceOnly/i, "lệnh giảm vị thế bị từ chối (vị thế đã đổi)"], [/-4061|position side/i, "sai chế độ vị thế (1 chiều / 2 chiều)"], [/-1021|timestamp/i, "đồng hồ máy chủ lệch giờ sàn"]];
function scCmdName(k) {
  const [t, a] = k.split(":"), c = (x) => String(x || "").replace(/USDT$/, "");
  return { mrs: bi("Chạy lại tài khoản thật", "Resume live account"), mup: bi("Cập nhật máy chủ", "Update server"), mcp: /:0:0:0:$/.test(k) ? bi(`Vào thêm ${c(a)}`, `Add to ${c(a)}`) : bi(`Vào lệnh ${c(a)}`, `Order ${c(a)}`), swa: bi("Vào thêm Short bơm", "Add to pump Short"), madd: bi(`Nạp ký quỹ ${c(a)}`, `Add margin ${c(a)}`), mx: bi(`Đóng ${c(a)}`, `Close ${c(a)}`), mst: bi(`Cắt lỗ ${c(a)}`, `Stop ${c(a)}`), mtp: bi(`Chốt lời ${c(a)}`, `Target ${c(a)}`),
    mlo: bi(`Lệnh chờ ${c(a)}`, `Price order ${c(a)}`), mlc: bi("Huỷ lệnh chờ", "Cancel order"), mln: bi("Vào ngay lệnh chờ", "Enter now"), mlk: bi(`Hẹn đóng ${c(a)}`, `Auto-close ${c(a)}`), ux: bi("Hẹn đóng theo giá", "Close at price"),
    kp: bi("Gia hạn lệnh", "Extend trade"), kz: bi("Hoãn nhắc", "Snooze"), lv: bi("Đóng lệnh bot", "Close bot trade"), swp: bi("Đóng Short bơm", "Close pump Short"), lq: bi("Đóng lệnh định lượng", "Close quant trade"), qsl: bi("Cắt lỗ lệnh 📐 / 🔬", "Stop for 📐 / 🔬 trade") }[t] || bi("Lệnh", "Order");
}
function scCmdShow(R, k) {
  if (R.seen) return; R.seen = 1; window.__cmdT = Date.now();      // mốc: banner chuông của bot trong 90 giây tới là trùng kết quả này → không hiện
  if (R.ok !== 1 && /^(mst|mtp):/.test(k)) { mCondDrop(k); mCondRedraw(k); }      // máy chủ không đặt được → mốc trên trang trả về đúng như trên sàn
  const M = (R.m || []).filter((x) => x?.m), by = (kd) => M.filter((x) => x.k === kd).map((x) => x.m).pop() || "", last = M[M.length - 1]?.m || "";
  const cut = (x) => { const i = x.indexOf(": "); return i > 0 && i < 70 ? [x.slice(0, i).replace(/^⚠️\s*/u, ""), x.slice(i + 2)] : ["", x]; };
  const bnWhy = (x) => BN_ERR.find(([re]) => re.test(x))?.[1] || "", nm0 = scCmdName(k);
  if (R.ok === 1) { const [tg, tx] = cut(by("win")); toast(tx, { type: "ok", title: tg || nm0, ms: 7000 }); }
  else if (R.ok === 4) { const [tg, tx] = cut(by("win")), [, ex] = cut(by("stop")), w = bnWhy(ex); toast(`${tx} · ${bi("Lỗi", "Error")}: ${w ? w + " – " : ""}${ex}`, { type: "warn", title: `${tg || nm0} – ${bi("đã vào, nhưng 1 bước sau bị lỗi", "done, but a follow-up step failed")}`, ms: 15000 }); }
  else if (R.ok === 0) { const [tg, tx] = cut(by("no")); toast(tx, { type: "warn", title: `${tg || nm0} – ${bi("chưa làm được", "not done")}`, ms: 14000 }); }
  else if (R.ok === -1) { const [, tx] = cut(by("stop")), w = bnWhy(tx); toast(w ? `${w} · ${tx}` : tx, { type: "err", title: `${nm0} – ${bi("sàn báo lỗi, chưa làm được", "exchange error, nothing done")}`, ms: 15000 }); }
  else if (R.ok === 3) toast(bi("Máy chủ đã nhận nhưng không còn lệnh / vị thế này (có thể vừa đóng).", "The server got it, but that trade no longer exists."), { type: "warn", title: nm0, ms: 9000 });
  else if (last) { const [tg, tx] = cut(last); toast(tx, { type: "info", title: tg || nm0, ms: 6000 }); }
}
function scCmdWatch(k, at) {
  if (!SC_RCPT.test(k) || !at) return;
  const t0 = Date.now(); let n = 0;
  const step = async () => {
    n++; let LV = null;
    try { LV = (await Store.net("scalpstate"))?.data?.live || null; } catch (e) { /* thử lại */ }
    const R = (LV?.cres || []).find((x) => x.at === at);
    if (R) { scCmdShow(R, k); return; }
    if (LV && !Array.isArray(LV.cres)) return;      // máy chủ riêng chưa cập nhật bản có phản hồi → giữ cách cũ (xem ở Sự kiện)
    if (Date.now() - t0 > 120e3) { toast(bi("Máy chủ riêng chưa phản hồi sau 2 phút – lệnh có thể chưa chạy. Xem Bot Phản Xạ → Hoạt động → Sự kiện, hoặc máy chủ có đang chạy không.", "No reply from the private server after 2 minutes – check Bot → Activity → Events."), { type: "warn", title: scCmdName(k), ms: 12000 }); return; }
    setTimeout(step, n < 6 ? 3000 : 6000);
  };
  setTimeout(step, 2500);
}
const HK_ENTER_NOTE = "Kiểm chứng 01/2025–11/2026 (731 coin futures, vòng 11): vào ngay bằng giá thị trường lúc vừa có cú sốc TB −3 bps/lệnh sau phí (cả danh mục −44%); chờ ở 1,25× / 1,5× như bot: +50 bps/lệnh (+144%). Bot chỉ tự vào ngay khi Long và 15 phút trước giá đã giảm ≥ 3%. Đây là lựa chọn của anh, bot không khuyên.";
// ĐIỆN THOẠI: vuốt ngang trên nội dung để chuyển tab Bot Phản Xạ (Tổng quan ↔ Lệnh ↔ Phương pháp ↔ Hoạt động ↔ Thiết lập) – như lật trang trong app.
// Mép trái/phải màn hình để dành cho vuốt lùi/tới trang; vuốt trên bảng cuộn ngang, biểu đồ, ô nhập, thanh nút thì không đổi tab.
// giọt kính của thanh tab Bot đi theo ngón tay khi vuốt đổi tab: p = 0 (tab hiện tại) → 1 (tab kế bên); end = thả tay (trượt có hiệu ứng) – ghi luôn vị trí vào bộ nhớ
// vị trí kính (GPOS) để thanh tab vẽ lại sau đó bắt đầu từ đúng chỗ đang đứng, không nhảy
function scThumbFollow(bar, k0, k1, p, end) {
  const th = bar?.querySelector(":scope > .gthumb"), b0 = bar?.querySelector(`[data-sctab="${k0}"]`); if (!th || !b0) return;
  const b1 = (k1 && bar.querySelector(`[data-sctab="${k1}"]`)) || b0, X = (b) => Math.max(b.offsetLeft, 3), W = (b) => Math.min(b.offsetWidth - Math.max(0, 3 - b.offsetLeft), bar.scrollWidth - 3 - X(b));
  const x = X(b0) + (X(b1) - X(b0)) * p, w = W(b0) + (W(b1) - W(b0)) * p;
  th.style.transition = end ? "" : "none"; th.style.transform = `translateX(${x}px)`; th.style.width = w + "px";
  if (!end) { const r = bar.getBoundingClientRect(), tx = x - bar.scrollLeft; if (tx < 8) bar.scrollLeft += tx - 8; else if (tx + w > r.width - 8) bar.scrollLeft += tx + w - r.width + 8; }      // tab đích khuất → thanh tab cuộn theo
  try { const cs = getComputedStyle(bar); GPOS.set(gKey(bar), { x, y: 0, w, h: 0, one: 1, bw: bar.clientWidth, pt: parseFloat(cs.paddingTop) || 0, pb: parseFloat(cs.paddingBottom) || 0 }); } catch (e) { /* bỏ qua */ }
}
(function scSwipe() {
  if (window.__scSwipe) return; window.__scSwipe = 1;
  const MOBq = matchMedia("(max-width:979px)");
  const noGo = (t) => { for (let el = t; el && el.id !== "app"; el = el.parentElement) {
    if (el.matches?.("input, textarea, select, canvas, svg, .tw, .sc-tabs, .sc-tbar, .bseg, .sc-sub2, .sc-evf, .lb-seg, [data-noswipe], .chartbox, .lw-chart")) return true;
    const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 2) return true; } return false; };
  let st = null;
  addEventListener("touchstart", (e) => {
    st = null; if (!MOBq.matches || !location.hash.startsWith("#/bot/scalp") || e.touches.length !== 1) return;
    if (document.documentElement.classList.contains("lb-lock") || document.getElementById("iosSheet") || document.getElementById("iosMenu")) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY, body = document.querySelector("#app .sc-body");
    if (!body || x < 30 || x > innerWidth - 30 || !body.contains(e.target) || noGo(e.target)) return;
    const keys = [...document.querySelectorAll(".sc-tabs [data-sctab]")].map((b) => b.dataset.sctab), i = keys.indexOf(window.__scTab);
    if (i < 0) return; st = { x, y, t: Date.now(), dx: 0, lock: false, body, keys, i };
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!st) return; const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
    if (!st.lock) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.6) return; st.lock = true; }
    e.preventDefault();
    const edge = (dx > 0 && st.i === 0) || (dx < 0 && st.i === st.keys.length - 1), d = edge ? dx * 0.25 : dx; st.dx = d;
    st.body.style.transition = "none"; st.body.style.transform = `translateX(${d}px)`; st.body.style.opacity = String(1 - 0.45 * Math.min(1, Math.abs(d) / innerWidth));      // mờ dần LIÊN TỤC theo ngón tay (trước đây chạm trần ở ~58% màn hình → nội dung đứng hình 1 nhịp)
    const bar = document.querySelector(".sc-tabs"), nx = st.keys[st.i + (dx < 0 ? 1 : -1)];
    bar?.querySelectorAll("[data-sctab]").forEach((b) => b.classList.toggle("pv", !edge && Math.abs(d) > innerWidth * 0.22 && b.dataset.sctab === nx));
    scThumbFollow(bar, st.keys[st.i], edge ? null : nx, Math.min(1, Math.abs(d) / (innerWidth * 0.8)));      // 🫧 giọt kính đi theo ngón tay suốt cả đường vuốt (trước: tới đích ở nửa màn hình rồi đứng yên trong khi ngón tay còn đi → cảm giác khựng)
  }, { passive: false });
  const end = async () => {
    if (!st) return; const s = st; st = null; if (!s.lock) return;
    document.querySelectorAll(".sc-tabs .pv").forEach((b) => b.classList.remove("pv"));
    const W = innerWidth, v = Math.abs(s.dx) / Math.max(1, Date.now() - s.t), j = s.i + (s.dx < 0 ? 1 : -1);
    const go = j >= 0 && j < s.keys.length && (Math.abs(s.dx) > W * 0.22 || (v > 0.5 && Math.abs(s.dx) > 40));
    s.body.style.transition = "transform .18s cubic-bezier(.2,.8,.2,1), opacity .18s";
    const bar = document.querySelector(".sc-tabs");
    if (!go) { s.body.style.transform = ""; s.body.style.opacity = ""; scThumbFollow(bar, s.keys[s.i], null, 0, true); return; }
    // thả tay → NGAY LẬP TỨC: kính trượt nốt tới tab mới + tab mới sáng (không chờ vẽ lại trang); nội dung cũ đi TIẾP theo chiều ngón tay (không giật lùi) rồi mới vẽ tab mới
    const dir = s.dx < 0 ? 1 : -1, rest = Math.max(0, 1 - Math.abs(s.dx) / W), dur = Math.round(90 + 110 * rest);
    bar?.querySelectorAll("[data-sctab]").forEach((x) => { const on = x.dataset.sctab === s.keys[j]; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });
    scThumbFollow(bar, s.keys[s.i], s.keys[j], 1, true);
    s.body.style.transition = `transform ${dur}ms cubic-bezier(.3,.7,.4,1), opacity ${dur}ms`;
    s.body.style.transform = `translateX(${-dir * Math.max(W * 0.75, Math.abs(s.dx) + 40)}px)`; s.body.style.opacity = "0";
    navigator.vibrate?.(5);
    setTimeout(async () => {
      window.__scSwIn = 1; try { await scTabGo(s.keys[j]); } finally { window.__scSwIn = 0; }      // vuốt tự lo hiệu ứng vào trang → tắt hiệu ứng nhỏ của scTabGo (không thì trang mới loé lên 1 khung hình rồi mới trượt)
      const nb = document.querySelector("#app .sc-body"); if (!nb) return;
      // vẽ trang mới xong còn 1–2 khung hình nặng (gắn biểu đồ, đặt kính…) → giữ ẩn, đợi 2 khung hình rồi mới trượt vào: hiệu ứng chạy đủ, không bị nuốt mất nửa đầu
      nb.style.opacity = "0";
      requestAnimationFrame(() => requestAnimationFrame(() => { nb.style.opacity = "";
        try { nb.animate([{ transform: `translateX(${dir * W * 0.28}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" }); } catch (er) { /* bỏ qua */ } }));
    }, dur);
  };
  addEventListener("touchend", end); addEventListener("touchcancel", end);
})();
// khung sự kiện: Gọn (ít dòng, mỗi sự kiện 1 dòng) · Vừa (mặc định) · Đầy đủ (hiện hết, không cuộn trong khung) – áp dụng cho mọi khung sự kiện, nhớ lựa chọn
const fdSz = () => { const v = lsGet("feedsz", "m"); return ["s", "m", "l"].includes(v) ? v : "m"; };
document.documentElement.dataset.fdsz = fdSz();
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-fdsz]");
  if (b) { const v = b.dataset.fdsz; lsSet("feedsz", v); document.documentElement.dataset.fdsz = v; $$("[data-fdsz]").forEach((x) => { x.setAttribute("aria-checked", String(x.dataset.fdsz === v)); x.classList.toggle("on", x.dataset.fdsz === v); }); try { gPlaceAll($$(".fd-sz")); } catch (x) { /* bỏ qua */ } return; }
  const li = e.target.closest?.(".sc-feed li");      // chế độ Gọn / Vừa: chạm 1 sự kiện để xem đủ chữ
  if (li && document.documentElement.dataset.fdsz !== "l" && !e.target.closest("a, button")) li.classList.toggle("open");
});
// 🖱️ rê chuột lên sự kiện bị cắt chữ (Gọn / Vừa) → hộp nổi hiện đủ nội dung; dòng giữ nguyên chiều cao (trước: dòng giãn ra 1–2 hàng, cả danh sách nhảy)
(() => {
  let tip = null, cur = null;
  const hide = () => { cur = null; if (tip) tip.hidden = true; };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const li = e.target.closest?.(".sc-feed li"), m = li?.querySelector(".sc-fm");
    if (li === cur) return; hide(); if (!m || li.classList.contains("open")) return;
    if (m.scrollWidth <= m.clientWidth + 1 && m.scrollHeight <= m.clientHeight + 1) return;      // chữ đã hiện đủ → khỏi hộp nổi
    if (!tip) { tip = document.createElement("div"); tip.className = "fd-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
    cur = li; tip.innerHTML = m.innerHTML; tip.hidden = false; put();      // giữ nhãn nguồn (Bắt râu sập · Binance thật) như trong dòng
  }, { passive: true });
  const put = () => { const m = cur?.querySelector(".sc-fm"); if (!m || !m.isConnected) return hide(); const r = m.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return hide();
    const w = tip.offsetWidth, h = tip.offsetHeight, below = r.bottom + 6 + h < innerHeight - 8;
    tip.style.left = Math.max(12, Math.min(r.left - 11, innerWidth - w - 12)) + "px"; tip.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + "px"; };
  document.addEventListener("pointerout", (e) => { if (cur && !cur.contains(e.relatedTarget)) hide(); }, { passive: true });
  addEventListener("scroll", (e) => { if (cur && (e.target === document || e.target.contains?.(cur))) put(); }, { passive: true, capture: true });      // trang / khung chứa dòng cuộn → hộp đi theo dòng (ra khỏi màn hình thì ẩn) document.addEventListener("click", hide, true);
})();
const durVi = (sec) => (sec < 90 ? `${nf(sec, 0)} giây` : sec < 5400 ? `${nf(sec / 60, 0)} phút` : sec < 172800 ? `${nf(sec / 3600, 0)} giờ` : `${nf(sec / 86400, 0)} ngày`);
const cmpMark = () => { const f = window.__cmpF || "all"; $$("[data-cmpf]").forEach((b) => { const v = String(b.dataset.cmpf === f); if (b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v); }); $$(".cmp-l").forEach((l) => { if (l.dataset.f !== f) l.dataset.f = f; }); };      // chỉ ghi khi đổi (ghi lại y hệt vẫn đánh thức các bộ theo dõi DOM)
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-cmpf]"); if (!b) return; const f = b.dataset.cmpf; window.__cmpF = f === "all" || window.__cmpF === f ? "all" : f; cmpMark(); });
// nút Gọn / Vừa / Đầy đủ: đặt lên hàng tiêu đề của khung sự kiện (cùng dòng với tên khung) cho đỡ tốn chỗ
function fdPlace() { $$("#app .fd-sz").forEach((c) => { const h = c.closest(".panel")?.querySelector(":scope > .ph"); if (h && c.parentElement !== h) { h.appendChild(c); h.classList.add("ph-fd"); } }); }
// ⬆ dải trạng thái bot (đèn · dữ liệu · sàn · Binance · công tắc · ⓘ · ⋯) lên THANH TRÊN CÙNG khi màn rộng – trang đỡ 1 hàng; màn hẹp giữ trong trang
function hzTop() {
  const slot = document.getElementById("topSt"); if (!slot) return; const R = document.documentElement;
  const hero = /^#\/bot\/scalp/.test(location.hash) ? document.querySelector("#app .sc-hero.hz2") : null, cur = slot.firstElementChild;
  if (!hero) { if (cur) slot.replaceChildren(); R.classList.remove("has-topst"); try { topFit(); } catch (e) { /* bỏ qua */ } return; }
  const row = hero.querySelector(":scope > .hz2-r");
  if (matchMedia("(min-width:980px)").matches) { const was = R.classList.contains("has-topst"); if (row) slot.replaceChildren(row); hero.classList.add("hz-up"); R.classList.add("has-topst");
    if (!was && slot.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) slot.animate([{ opacity: 0, transform: "translateX(10px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" }); }      // vào trang bot: dải trạng thái trượt vào
  else { if (!row && cur) hero.prepend(cur); slot.replaceChildren(); hero.classList.remove("hz-up"); R.classList.remove("has-topst"); }
  try { topFit(); } catch (e) { /* bỏ qua */ }
}
addEventListener("resize", () => { clearTimeout(window.__hzT); window.__hzT = setTimeout(hzTop, 150); });
addEventListener("hashchange", () => setTimeout(hzTop, 0));
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-hzinfo]"); if (!b) return; const d = document.querySelector("#app .sc-hero.hz2 > .sc-i"); if (d) { d.open = !d.open; window.__hzInfo = d.open; b.setAttribute("aria-expanded", String(d.open)); } });
function lvEqBind() {
  $$("#lvEqBox [data-lvr]").forEach((b) => (b.onclick = () => { window.__lvRng = b.dataset.lvr; lsSet("lvrng", b.dataset.lvr); window.__lvEqRedraw?.(); }));
  $$("#lvEqBox [data-lvm]").forEach((b) => (b.onclick = () => { window.__lvMd = b.dataset.lvm; lsSet("lvmd", b.dataset.lvm); window.__lvEqRedraw?.(); }));
  $$("#lvEqBox [data-lvc]").forEach((b) => (b.onclick = () => { window.__lvCm = b.dataset.lvc; lsSet("lvcm", b.dataset.lvc); window.__lvEqRedraw?.(); }));
  $$("#lvEqBox [data-lvs]").forEach((b) => (b.onclick = () => { window.__lvSm = b.dataset.lvs; lsSet("lvsm", b.dataset.lvs); window.__lvEqRedraw?.(); }));
  $$("#lvEqBox [data-lvg]").forEach((b) => (b.onclick = () => { window.__lvSg = b.dataset.lvg; lsSet("lvsg", b.dataset.lvg); window.__lvEqRedraw?.(); }));
  // ô ngày: chỉ áp dụng khi bấm Xem / Enter / rời khỏi cả 2 ô – gõ từng phần (ngày, tháng, 4 số năm) không làm vẽ lại & mất con trỏ
  const ok = (v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "2020-01-01" && v <= "2099-12-31");
  const apply = () => { const A = $("#lvA"), B = $("#lvB"); if (!A || !B) return; if (!ok(A.value) || !ok(B.value)) { toast(bi("Ngày chưa đúng – năm cần đủ 4 số", "Invalid date – the year needs 4 digits")); return; } const c = lsGet("lvcus", {}) || {}; if (c.a === (A.value || null) && c.b === (B.value || null)) return; lsSet("lvcus", { a: A.value || null, b: B.value || null }); window.__lvDraft = null; window.__lvEqRedraw?.(); };
  $("#lvGo") && ($("#lvGo").onclick = apply);
  ["#lvA", "#lvB"].forEach((id) => { const el = $(id); if (!el) return; el.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }; el.oninput = () => { (window.__lvDraft ||= {})[id === "#lvA" ? "a" : "b"] = el.value; }; });      // trang tự làm mới giữa chừng vẫn giữ chữ đang gõ
  const cu = $("#lvEqBox .lv-cus"); if (cu) cu.addEventListener("focusout", (e) => { if (!cu.contains(e.relatedTarget)) setTimeout(() => { if (!cu.contains(document.activeElement)) apply(); }, 120); });
}
// ✋ Đóng tay: trước khi gửi, hiện bảng ƯỚC TÍNH lời/lỗ ròng nếu đóng NGAY (giá sống − phí đã trả − phí lúc đóng − trượt giá ± funding),
// giá hoà vốn sau phí, % tổng tài sản. Nút xác nhận mở sau 1,2 giây để không lỡ tay bấm liền. Số tự cập nhật mỗi giây theo giá.
// ✋ LỆNH TAY: vị thế anh tự mở trên Binance Futures (bot không mở). Máy chủ riêng đọc 20 giây/lần (man) – bản máy chủ cũ: lấy từ ví (5 phút/lần, chỉ xem).
// Bỏ các mã bot đang có lệnh (Binance gộp chung vị thế cùng mã → đã hiện ở thẻ của bot).
// ---------------------------------------------------------------- 🤖 vs ✋ BOT TỰ ĐỘNG so với CÓ CAN THIỆP TAY (tài khoản Binance)
// Thực tế = mọi lệnh đã đóng (bot + lệnh tay) = Bot tự chạy + Can thiệp vào lệnh bot + Lệnh tay riêng. Lệnh bot anh đã đóng tay / gia hạn / giữ thì TÍNH LẠI theo đúng luật bot
// (giữ giờ gốc, cắt lỗ đuổi hk_tra/hk_trg, cắt lỗ thảm hoạ hk_stop) trên nến 1 phút Binance. Lệnh "vào ngay": không biết lệnh chờ có khớp không → giữ như thực tế.
const IVS = (window.__ivSim ||= {});
const ivIc = (e, c = "") => `<i class="iv-ic ${c}" aria-hidden="true">${e}</i>`;      // ô biểu tượng rộng cố định → chữ sau biểu tượng luôn thẳng cột
const ivEmpty = (t) => `<p class="sc-empty">${t}</p>`, iv$ = (v) => (isNum(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}$${nf(Math.abs(v), 2)}` : "—");
async function ivSim(r, C, env, from = 0) {
  const key = `v5|${env}|${r.id}|${r.t2}|${+C.hk_trm || 0}|${from}`; if (key in IVS) return IVS[key];
  // trang vẽ lại mỗi lần làm mới (10–15 giây) → mỗi lần gọi lại ivFill: dùng chung lời gọi đang chạy, không tải nến lại từ đầu (trước: tải chưa xong đã bị lần vẽ sau bỏ → "đang tính…" mãi – Jason 20/12)
  const IVP = (window.__ivP ||= {}); if (IVP[key]) return IVP[key];
  return (IVP[key] = ivSim0(r, C, env, from, key).finally(() => { delete IVP[key]; }));
}
async function ivSim0(r, C, env, from, key) {
  const t1 = Date.parse(String(r.t1 || r.ts) + "Z"), h0 = Math.max(1, +r.h0 || +C.hk_h || 60), sym = String(r.sym || "").replace(/USDT$/, "");
  if (!(t1 > 0) || !(r.e > 0) || !(r.q > 0) || !sym) return (IVS[key] = null);
  let K = null; for (const b of env === "demo" ? ["https://demo-fapi.binance.com", "https://fapi.binance.com"] : ["https://fapi.binance.com"]) {
    try { const q = await fetch(`${b}/fapi/v1/klines?symbol=${sym}USDT&interval=1m&startTime=${Math.floor(t1 / 6e4) * 6e4}&endTime=${t1 + (h0 + 1) * 6e4}&limit=${Math.ceil(h0) + 3}`, { signal: AbortSignal.timeout?.(9000) }); if (!q.ok) continue; const J = await q.json(); if (Array.isArray(J) && J.length) { K = J; break; } } catch (e) { /* thử nguồn khác */ } }
  if (!K) return (IVS[key] = null);
  const sd = r.side > 0 ? 1 : -1, e = r.e, tra = r.dx?.rl === "hold" ? 0 : +C.hk_tra || 0, trg = +C.hk_trg || 100, stop = (+C.hk_stop || 0) * 100, bp = (px) => sd * (px / e - 1) * 1e4, trm = !!+C.hk_trm;
  // đúng luật bot thật (live.mjs): • cắt lỗ thảm hoạ = lệnh dừng trên sàn → xét râu nến (đáy / đỉnh)
  //  • cắt lỗ đuổi: hk_trm = 1 → CHỈ xét giá cuối mỗi phút (giá đóng nến 1 phút), ra ở phút kế tiếp; hk_trm = 0 → mỗi nhịp (xấp xỉ bằng râu nến)
  //  • cắt lỗ đuổi chỉ đóng phần LỆNH CHỜ; phần "mua ngay" (qm) bot giữ tới hết giờ  • còn lại: hết giờ giữ → đóng
  // (bản trước xét cắt lỗ đuổi bằng râu nến cho mọi lệnh → "bot tự thoát có lời" quá lạc quan, lệnh lẽ ra lỗ to vẫn ra lời)
  const qT = +r.q, qM = Math.min(qT, Math.max(0, +r.qm || 0)), qL = qT - qM, T0 = Math.floor(t1 / 6e4) * 6e4;
  let peak = -Infinity, xL = null, why = "TIME", at = h0, slAt = null;
  // from = phút anh can thiệp: TRƯỚC phút đó bot thật đã KHÔNG tự thoát (lệnh vẫn còn tới lúc anh đóng / gia hạn) → chỉ cập nhật đỉnh lời, không cho thoát
  for (let k = 0; k < K.length && k < h0; k++) {
    const hi = +K[k][2], lo = +K[k][3], cl = +K[k][4], adv = bp(sd > 0 ? lo : hi), live = k + 1 > from;
    if (!live) { peak = Math.max(peak, trm ? bp(cl) : k ? bp(sd > 0 ? hi : lo) : Math.max(0, bp(cl))); continue; }
    if (stop > 0 && adv <= -stop) { slAt = k + 1; break; }      // lệnh dừng trên sàn khớp → đóng cả vị thế
    if (tra > 0 && xL == null && qL > 0) {
      if (trm) { const pr = bp(cl); peak = Math.max(peak, pr); if (peak >= tra && pr <= peak - trg) { const nx = K[k + 1]; xL = nx ? bp(+nx[1]) : pr; at = k + 2; why = "TRAIL"; if (!qM) break; } }
      else { const fav = k ? bp(sd > 0 ? hi : lo) : Math.max(0, bp(cl)); if (peak >= tra && adv <= peak - trg) { xL = Math.max(adv, peak - trg); at = k + 1; why = "TRAIL"; if (!qM) break; } peak = Math.max(peak, fav); }
    }
  }
  const last = K[Math.min(K.length - 1, Math.ceil(h0))], tEnd = bp(+(last?.[1] || K[K.length - 1][4]));
  let out;
  if (slAt != null) { out = -stop; why = "SL"; at = slAt; if (xL != null && qL > 0) out = (xL * qL + -stop * qM) / qT; }
  else if (xL != null) out = (xL * qL + tEnd * qM) / qT;
  else { out = tEnd; why = "TIME"; at = h0; }
  if (xL != null && qM > 0 && slAt == null) { why = "MIX"; at = h0; }
  void T0;
  if (!(out > -5000 && out < 20000)) return (IVS[key] = null);      // nến lệch giá vào (sai mã / dữ liệu lỗi) → không tính
  const pnl = out / 1e4 * r.q * e - (+r.fee || 0) + (+r.fund || 0);
  return (IVS[key] = { bps: out, pnl, why, at: Math.round(at), h0: Math.round(h0) });
}
// khoá nội dung của khung 🤖 vs ✋ (đổi khi có lệnh mới đóng / đổi sàn / đổi cắt lỗ): trang được VÁ thì khung đã tính xong giữ nguyên (data-sig trùng),
//   không trả về "đang tính…" rồi tính lại – trước đây mỗi lần tự làm mới đều vẽ lại khung này (~700 phần tử + biểu đồ)
const ivKey = (LH, C, env, PT = []) => `${env}|${LH.length}|${LH[LH.length - 1]?.t2 || ""}|${PT.length}|${C?.hk_stop || ""}|${EN ? 1 : 0}`;
// 🧠 khung đã tính xong → nhớ HTML theo khoá; trang vẽ lại TOÀN BỘ (đổi tab / đổi sàn / quay lại trang) thì in lại đúng HTML đó.
//   Trước: vẽ lại toàn bộ in khung "đang tính…" mà vẫn gắn data-done = khoá → ivFill thấy "đã xong" nên bỏ qua → kẹt "đang tính…" mãi (Jason 20/12 "lỗi mà mãi chưa sửa")
function ivPanel(k = "") { const H = k && (window.__ivH || {})[k]; if (H) return `<div id="ivBox" data-sig="iv:${esc(k)}" data-done="${esc(k)}">${H}</div>`;
  return `<div id="ivBox">${panel(bi("🤖 Bot tự động so với ✋ có can thiệp tay", "🤖 Bot on its own vs ✋ with your interventions"), skChart(200), bi("đang tính…", "computing…"))}</div>`; }
// So sánh ĐÚNG TỪNG LỆNH: lệnh bot anh đã đóng tay / gia hạn → "thực tế" (anh làm) đặt cạnh "nếu để bot" (cùng lệnh đó, chạy tiếp theo luật bot tới khi bot tự thoát).
// Lệnh tay riêng KHÔNG phải can thiệp vào bot → tách riêng 1 phần. Tổng: Thực tế = Bot tự chạy + Can thiệp vào lệnh bot + Lệnh tay riêng.
// tính lỗi → báo rõ trong khung + nút Thử lại (trước: lỗi bị nuốt → khung "đang tính…" mãi không lên)
function ivFail(e) { console.error("ivFill", e); const b = $("#ivBox"); if (!b || b.dataset.done) return;
  b.innerHTML = panel(bi("🤖 Bot tự động so với ✋ có can thiệp tay", "🤖 Bot on its own vs ✋ with your interventions"), `<div class="empty"><p>${bi("Chưa tính được so sánh", "Couldn't compute the comparison")} <small class="faint">(${esc(String(e?.message || e).slice(0, 120))})</small></p><button type="button" class="btn sm" onclick="window.__ivRetry?.()">${bi("Thử lại", "Retry")}</button></div>`); }
async function ivFill(LH, C, env, PT = []) {
  window.__ivRetry = () => { const b = $("#ivBox"); if (b) { delete b.dataset.done; b.innerHTML = ivPanel().replace(/^<div id="ivBox"[^>]*>|<\/div>$/g, ""); } ivFill(LH, C, env, PT).catch(ivFail); };
  let box = $("#ivBox"); if (!box) return; const key = ivKey(LH, C, env, PT); if (box.dataset.done === key) return;
  const stopB = (+C.hk_stop || 0) * 100, rows = LH.filter((h) => h.t2);
  // lệnh bot anh đóng THẲNG trên app Binance: bản máy chủ mới ghi xb; bản cũ ghi nhầm "SL" → nhận ra vì lỗ còn xa mức cắt lỗ thảm hoạ (cắt lỗ thật thì lỗ ≈ hk_stop%)
  const exB = (h) => h.xb || (h.why === "SL" && (!(h.ivE ? h.bs : h.strat) || (h.ivE ? h.bs : h.strat) === "hook") && stopB > 0 && isNum(h.net) && h.net > -0.6 * stopB);
  const IV = (h) => (h.ivE ? String(h.iv).split(",") : h.strat === "man" ? ["man"] : h.iv ? String(h.iv).split(",") : h.why === "MANUAL" || exB(h) ? ["close"] : []);
  const need = rows.filter((h) => { const st = h.ivE ? h.bs : h.strat; return (!st || st === "hook") && IV(h).some((x) => x === "close" || x === "ext" || x === "keep"); });      // chỉ 🪝 tính lại được theo luật bot (lệnh 7 ngày / định lượng: chưa so được)
  // phút can thiệp: đóng tay → lúc anh đóng · gia hạn / giữ → giờ giữ gốc (bot thật không tự thoát trước đó, lẽ ra đóng đúng giờ gốc)
  const fromOf = (h) => { const m = (Date.parse(h.t2 + "Z") - Date.parse(String(h.t1 || h.ts) + "Z")) / 6e4; return IV(h).includes("close") ? Math.max(0, Math.floor(m)) : Math.max(0, Math.floor(+h.h0 || +C.hk_h || 60)); };
  const sims = await Promise.all(need.map((h) => ivSim(h, C, env, fromOf(h))));
  if (!$("#ivBox")) return;
  const ms = (t) => Date.parse(String(t) + "Z");
  // 🧪 SÀN THỬ chạy CÙNG tín hiệu mà không ai can thiệp → kết quả thật của "nếu để bot" (đủ mọi luật: cắt lỗ đuổi, hết giờ, đảo chiều…), ưu tiên hơn mô phỏng nến.
  //    Ghép: cùng coin + cùng chiều + vào lệnh cách nhau ≤ 5 phút; quy ra tiền theo bps ròng (sau phí) × giá trị lệnh thật.
  const pBase = (k) => String(k || "").split(":")[0].replace(/USDT$/, ""), used = new Set();
  const paperOf = (h) => { const b = pBase(h.sym), t = ms(h.ts || h.t1); if (!(t > 0)) return null; let best = null, bd = 5 * 60e3;
    for (const p of PT || []) { if (used.has(p) || pBase(p.k) !== b || (p.side > 0 ? 1 : -1) !== (h.side > 0 ? 1 : -1) || !isNum(p.net) || !p.t1) continue; const d = Math.abs(ms(p.t0 || p.ts) - t); if (d <= bd) { bd = d; best = p; } }
    if (best) used.add(best); return best; };
  sims.forEach((sm, i) => { const h = need[i], p = paperOf(h); if (!p) return; const N = +h.N || +h.q * +h.e, hm = (ms(p.t1) - ms(p.t0 || p.ts)) / 6e4;
    if (N > 0) sims[i] = { pnl: p.net / 1e4 * N, bps: p.net, why: p.why, at: Math.max(1, Math.round(hm)), h0: sm?.h0 ?? Math.round(+h.h0 || +C.hk_h || 60), src: "paper" }; });
  const S = new Map(need.map((h, i) => [h, sims[i]]));
  const G = { close: { n: 0, a: 0, s: 0, w: 0 }, ext: { n: 0, a: 0, s: 0, w: 0 }, man: { n: 0, a: 0 }, enter: { n: 0, a: 0 }, na: { n: 0, a: 0 } };
  let cA = 0, cB = 0, cS = 0, nBot = 0; const pS = [], pB = [], pA = [], L = [];
  for (const h of rows) {
    const iv = IV(h), act = +h.pnl || 0, sim = S.get(h);
    let kind = null, auto = act;
    if (iv.includes("man")) { kind = "man"; auto = null; G.man.n++; G.man.a += act; }
    else {
      nBot++; cB += act;
      if (sim) { kind = iv.includes("close") ? "close" : "ext"; auto = sim.pnl; const g = G[kind]; g.n++; g.a += act; g.s += auto; if (act > auto) g.w++; }
      else if (S.has(h)) { kind = "na"; G.na.n++; G.na.a += act; }      // chưa lấy được nến → tạm tính như thực tế, ghi rõ
      else if (iv.length) { kind = "enter"; G.enter.n++; G.enter.a += act; }
      cS += auto;
    }
    cA += act;
    const x = new Date(ms(h.t2)).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    pS.push({ x, y: +cS.toFixed(2) }); pB.push({ x, y: +cB.toFixed(2) }); pA.push({ x, y: +cA.toFixed(2) });
    if (kind && kind !== "man") L.push({ h, kind, act, auto, sim, held: (ms(h.t2) - ms(h.t1 || h.ts)) / 1e3 });
  }
  const dIv = G.close.a - G.close.s + G.ext.a - G.ext.s, nIv = G.close.n + G.ext.n, wIv = G.close.w + G.ext.w, own = G.man.a;
  const card = (t, v, sub) => `<div class="iv-k"><small>${t}</small><b class="${cls(v)}">${iv$(v)}</b>${sub ? `<em>${sub}</em>` : ""}</div>`;
  const kp = `<div class="iv-ks iv-ks4">${card(bi("🤖 Bot tự chạy", "🤖 Bot alone"), cS, `${nBot} ${bi("lệnh bot · nếu anh không đụng vào", "bot trades · if untouched")}`)}${card(bi("+ ✋ Can thiệp vào lệnh bot", "+ ✋ Your interventions"), dIv, nIv ? `${nIv} ${bi("lần", "times")} · ${bi("đúng", "right")} ${wIv}/${nIv}` : bi("chưa can thiệp lệnh nào", "none yet"))}${card(bi("+ ✋ Lệnh tay riêng", "+ ✋ Your own trades"), own, G.man.n ? `${G.man.n} ${bi("lệnh · bot không có", "trades · not the bot's")}` : bi("chưa có", "none"))}${card(bi("= Thực tế", "= Actual"), cA, `${rows.length} ${bi("lệnh đã đóng", "closed trades")}`)}</div>`;
  const ser = [{ name: bi("🤖 Bot tự chạy", "🤖 Bot alone"), color: css("--ink-3"), width: 2, dash: "5 4", pts: pS }];
  if (G.man.n && nBot) ser.push({ name: bi("🤖 Lệnh bot thực tế", "🤖 Bot trades, actual"), color: css("--floor") || "#137FB0", width: 2, pts: pB });      // xanh dương – tách hẳn khỏi đường Thực tế (màu thương hiệu, tối = vàng) và đường nét đứt xám
  ser.push({ name: bi(G.man.n ? "✋ Thực tế (gồm lệnh tay)" : "✋ Thực tế (có can thiệp)", G.man.n ? "✋ Actual (incl. own trades)" : "✋ Actual (with interventions)"), color: css("--brand"), width: 2.4, pts: pA });
  const chart = rows.length > 1 ? lineSvg(ser, { h: 230, dec: 2, legVal: { label: bi("Tổng tới nay", "Total to date"), fmt: iv$ } }) : ivEmpty(bi("Cần ít nhất 2 lệnh đã đóng.", "Needs at least 2 closed trades."));
  const na = `<span class="faint">—</span>`, td = (v) => `<td class="${cls(v)}">${iv$(v)}</td>`;
  const tr = (t, sub, n, a, s, d) => `<tr><td class="l"><div class="iv-lb">${t}${sub ? `<small class="faint iv-sub">${sub}</small>` : ""}</div></td><td>${n}</td>${td(a)}${s}${d}</tr>`;
  const brk = [
    G.close.n && tr(`${ivIc("✋")}${bi("Anh đóng sớm lệnh bot", "You closed a bot trade early")}`, `${bi("đúng", "right")} ${G.close.w}/${G.close.n} ${bi("lần", "times")}`, G.close.n, G.close.a, td(G.close.s), `<td class="${cls(G.close.a - G.close.s)}"><b>${iv$(G.close.a - G.close.s)}</b></td>`),
    G.ext.n && tr(`${ivIc("⏱️")}${bi("Gia hạn / giữ thêm", "Extended / kept")}`, `${bi("đúng", "right")} ${G.ext.w}/${G.ext.n} ${bi("lần", "times")}`, G.ext.n, G.ext.a, td(G.ext.s), `<td class="${cls(G.ext.a - G.ext.s)}"><b>${iv$(G.ext.a - G.ext.s)}</b></td>`),
    G.man.n && tr(`${ivIc("✋")}${bi("Lệnh tay riêng", "Your own trades")}`, bi("bot không vào các lệnh này", "the bot had none of these"), G.man.n, G.man.a, `<td>${iv$(0)}</td>`, `<td class="${cls(own)}"><b>${iv$(own)}</b></td>`),
    G.enter.n && tr(`${ivIc("⚡")}${bi("Vào ngay / lệnh nhiều ngày", "Entered now / multi-day")}`, bi("chưa tính lại được → coi như nhau", "can't re-run → counted equal"), G.enter.n, G.enter.a, td(G.enter.a), `<td>${na}</td>`),
    G.na.n && tr(`${ivIc("⚠️")}${bi("Chưa lấy được nến", "Candles unavailable")}`, bi("tạm coi như nhau", "counted equal for now"), G.na.n, G.na.a, td(G.na.a), `<td>${na}</td>`),
  ].filter(Boolean).join("");
  const tbl = brk ? `<table class="rs iv-t"><thead><tr><th class="l">${bi("Loại", "Type")}</th><th>${bi("Lần", "Count")}</th><th>${bi("Thực tế", "Actual")}</th><th>${bi("Nếu để bot", "If left to bot")}</th><th>${bi("Chênh", "Diff")}</th></tr></thead><tbody>${brk}</tbody>
    <tfoot><tr><td class="l"><b>${bi("Tổng", "Total")}</b></td><td>${rows.length}</td>${td(cA)}${td(cS)}<td class="${cls(cA - cS)}"><b>${iv$(cA - cS)}</b></td></tr></tfoot></table>` : `<p class="faint sc-cap">${bi("Chưa có lần can thiệp tay nào – hai đường trùng nhau.", "No interventions yet – the two lines overlap.")}</p>`;
  const KN = { close: bi("✋ Đóng tay", "✋ Closed"), ext: bi("⏱ Gia hạn", "⏱ Extended"), enter: bi("⚡ Vào ngay", "⚡ Entered now"), na: bi("✋ Can thiệp", "✋ Intervened") };
  const WHY = { TIME: bi("hết giờ giữ", "time stop"), TRAIL: bi("cắt lỗ đuổi", "trailing stop"), SL: bi("cắt lỗ", "stop loss") };
  const mins = (s) => jHold(s);
  const WHYS = { TIME: bi("hết giờ", "time"), "TIME+": bi("hết giờ (giữ thêm)", "time (ext.)"), TRAIL: bi("cắt lỗ đuổi", "trailing"), SL: bi("cắt lỗ", "stop"), MIX: bi("đuổi phần chờ + giữ phần mua ngay", "trail limit part + hold market part"), REV: bi("đảo chiều", "reversal"), BTC: bi("BTC sốc", "BTC shock"), STALE: bi("mất dữ liệu", "stale"), LIQ: bi("thanh lý", "liquidated") }, mn = (sec) => Math.max(1, Math.round(sec / 60));
  const tm = (t) => new Date(ms(t)).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  // 1 hàng / lệnh: Lệnh · Anh làm (lúc nào) · Thực tế · Bot sẽ thoát (lý do · phút) · Nếu để bot · Chênh
  const SRC_P = `<span class="iv-src" title="${bi("Kết quả THẬT của cùng tín hiệu trên sàn thử (không ai can thiệp)", "REAL result of the same signal on paper (untouched)")}">🧪 ${bi("sàn thử", "paper")}</span>`, SRC_S = `<span class="iv-src sim" title="${bi("Ước tính: chạy lại luật bot trên nến 1 phút Binance", "Estimate: bot rules re-run on Binance 1-minute candles")}">🤖 ${bi("mô phỏng", "simulated")}</span>`;
  const lst = L.slice(-40).reverse().map(({ h, kind, act, auto, sim, held }) => {
    const h0 = sim?.h0 ?? Math.round(+h.h0 || +C.hk_h || 60);
    const did = kind === "close" ? `${ivIc("✋")}${exB(h) && h.why !== "MANUAL" ? bi("Đóng trên Binance", "Closed on Binance") : bi("Đóng", "Closed")} <span class="faint">· ${bi("phút", "min")} ${mn(held)}</span>` : kind === "ext" ? `${ivIc("⏱️")}${bi("Giữ", "Held")} ${mins(held)} <span class="faint">· ${bi("gốc", "plan")} ${h0}′</span>` : kind === "enter" ? `${ivIc("⚡")}${bi("Vào ngay", "Entered now")}` : `${ivIc("✋")}<span class="faint">${bi("thiếu nến", "no candles")}</span>`;
    const d = sim ? act - auto : null;
    return `<tr><td class="l"><small class="faint">${tm(h.t2)}</small> <b>${esc(String(h.sym || "").replace(/USDT$/, ""))}</b> <span class="${h.side > 0 ? "up" : "down"}">${h.side > 0 ? "L" : "S"}</span></td><td class="l"><i class="iv-who">${bi("Anh · thật", "You · real")}</i>${did}</td><td class="${cls(act)}">${iv$(act)}</td><td class="l"><i class="iv-who">${bi("Nếu để bot", "If left to bot")}</i><small class="faint">${sim ? `${sim.src === "paper" ? SRC_P : SRC_S} ${WHYS[sim.why] || esc(sim.why || "")} · ${bi("phút", "min")} ${sim.at}` : kind === "enter" ? bi("bot không vào", "bot wouldn't enter") : "—"}</small></td><td class="${sim ? cls(auto) : ""}">${sim ? iv$(auto) : na}</td><td class="${cls(d)}">${d == null ? na : `<i class="iv-who">${d > 0 ? bi("anh hơn bot", "you beat bot") : d < 0 ? bi("anh kém bot", "bot was better") : bi("bằng bot", "same")}</i><b>${iv$(d)}</b>`}</td></tr>`; }).join("");
  const cap = `<p class="faint sc-cap">${bi(`So từng lệnh: lệnh bot anh đóng tay / gia hạn được chạy tiếp (hoặc cắt về) theo đúng luật bot – giữ ${nf(C.hk_h || 60, 0)} phút từ lúc khớp, cắt lỗ đuổi khi lời ≥ ${nf((C.hk_tra || 0) / 100, 1)}%${+C.hk_trm ? " (chỉ xét giá đóng mỗi nến 1 phút, như bot thật)" : ""} và chỉ cho phần lệnh chờ – phần "mua ngay" giữ tới hết giờ, cắt lỗ thảm hoạ ${nf(C.hk_stop || 0, 0)}% – trên nến 1 phút Binance, cùng phí, rồi đặt cạnh kết quả anh thật sự nhận. Lệnh nào sàn thử cũng vào (cùng coin, cùng chiều, cách ≤ 5 phút) thì "nếu để bot" lấy luôn kết quả thật trên sàn thử 🧪 (quy theo bps ròng × giá trị lệnh thật). Lệnh anh đóng thẳng trên app Binance cũng được tính là can thiệp. Lệnh tay riêng không phải can thiệp vào bot nên tách riêng.`, `Trade by trade: each bot trade you closed / extended is re-run with the bot's own rules on Binance 1-minute candles (same fees) and set beside what you actually got. Your own trades aren't interventions, so they're shown separately.`)}${defL("m5")}</p>`;
  if (!box.isConnected) { box = $("#ivBox"); if (!box || box.dataset.done === key) return; } box.dataset.done = key;      // khung đã được vẽ lại trong lúc tính → ghi vào khung MỚI (trước: bỏ kết quả → "đang tính…" mãi)
  box.setAttribute("data-sig", "iv:" + key);      // lần vá sau thấy khoá trùng → giữ nguyên khung đã tính
  box.innerHTML = panel(bi("🤖 Bot tự động so với ✋ có can thiệp tay", "🤖 Bot on its own vs ✋ with your interventions"), `${kp}<div class="iv-g"><div class="iv-gc">${chart}</div><div class="iv-gt">${tbl}${cap}</div></div>
    ${lst ? `<details class="iv-d" open><summary><b>${bi("Từng lệnh bot có can thiệp", "Each intervened bot trade")}</b> <span class="faint">· ${L.length} ${bi("lệnh · anh làm thật so với nếu để bot", "trades · what you did vs leaving it to the bot")}</span></summary>
      <p class="iv-key"><span><b>${bi("Kết quả thật", "Actual")}</b> ${bi("= tiền anh thật sự nhận khi can thiệp", "= what you actually got after stepping in")}</span><span><b>${bi("Nếu để bot", "If left to bot")}</b> ${bi("lấy từ", "comes from")} ${SRC_P} ${bi("kết quả thật trên sàn thử", "real paper result")}, ${bi("không có thì", "else")} ${SRC_S} ${bi("ước tính trên nến", "candle estimate")}</span><span><b>${bi("Chênh", "Diff")}</b> ${bi("= anh − bot · dương là anh làm tốt hơn", "= you − bot · positive means you did better")}</span></p>
      <div class="tw iv-lt"><table class="rs iv-lt-t"><thead><tr><th class="l">${bi("Lệnh", "Trade")}</th><th class="l iv-gs">✋ ${bi("Anh đã làm", "What you did")}</th><th>${bi("Kết quả thật", "Actual result")}</th><th class="l iv-gs">🤖 ${bi("Nếu để bot · thoát khi", "If left to bot · exit")}</th><th>${bi("Kết quả nếu để bot", "Bot result")}</th><th class="iv-gs">${bi("Chênh (anh − bot)", "Diff (you − bot)")}</th></tr></thead><tbody>${lst}</tbody></table></div></details>` : ""}`, bi("lệnh đã đóng", "closed trades"));
  (window.__ivH ||= {})[key] = box.innerHTML;      // nhớ để lần vẽ lại toàn bộ in lại ngay
}
// ⚡ CẬP NHẬT TỨC THỜI cắt lỗ / chốt lời lệnh tay: gửi lệnh xong → gỡ NGAY mốc cũ, vẽ mốc mới (⏳ đang đặt) trên thẻ, biểu đồ lệnh, biểu đồ trang coin, menu chuột phải –
//   không chờ máy chủ báo về (vài giây – vài chục giây). Máy chủ báo trạng thái khớp → thôi ghi đè; máy chủ báo không làm được / quá 90 giây → trả về đúng như trên sàn.
//   (máy chủ luôn THAY mốc cũ cùng loại: huỷ hết chốt lời cũ rồi mới đặt cái mới – 1 vị thế chỉ có 1 chốt lời "đóng cả vị thế")
function mCondMark(k) {
  const m = /^(mst|mtp):([A-Z0-9]+):([\d.eE+-]+)/.exec(k); if (!m) return false;
  (window.__mCondPend ||= {})[m[2] + ":" + (m[1] === "mst" ? "sl" : "tp")] = { px: +m[3] || 0, at: Date.now() };
  mCondApply(window.__scCache?.d?.[1]?.data); return true;
}
function mCondDrop(k) { const m = /^(mst|mtp):([A-Z0-9]+):/.exec(k); if (m && window.__mCondPend) { delete window.__mCondPend[m[2] + ":" + (m[1] === "mst" ? "sl" : "tp")]; window.__scCache && (window.__scCache.t = 0); } }
function mCondApply(X) {
  const P = window.__mCondPend, MN = X?.live?.man; if (!P || !MN) return;
  for (const [key, v] of Object.entries(P)) {
    const [sym, kd] = key.split(":"), re = kd === "sl" ? /^STOP/ : /^TAKE_PROFIT/, real = (MN.ord?.[sym] || []).filter((o) => re.test(o.type || "") && !o.pend);
    const done = Date.parse(String(MN.at || "").slice(0, 19) + "Z") > v.at + 1500 && (v.px > 0 ? real.length === 1 && Math.abs(real[0].px / v.px - 1) < 0.003 : real.length === 0);
    if (done || Date.now() - v.at > 90e3) { delete P[key]; continue; }
    const L = ((MN.ord ||= {})[sym] = (MN.ord[sym] || []).filter((o) => !re.test(o.type || "")));
    if (v.px > 0) L.push({ sym, type: kd === "sl" ? "STOP_MARKET" : "TAKE_PROFIT_MARKET", px: v.px, cp: true, pend: 1 });
  }
}
const mCondPend = (sym, kd) => !!window.__mCondPend?.[sym + ":" + kd];
// ✋ "bot tìm ra – anh bấm vào ngay": bot bắt được cú sốc, đặt lệnh chờ nhưng giá chưa tới → anh bấm "Vào ngay" (máy chủ ghi iv "enter").
//    Lệnh vào được là nhờ quyết định của anh, không phải lệnh chờ của bot khớp → tính là LỆNH TAY, không tính vào hiệu quả bot (bảng phân tích can thiệp vẫn giữ là "anh vào ngay")
const ivMan = (h) => !!h && h.strat !== "man" && String(h.iv || "").split(",").includes("enter");
const asMan = (h) => (ivMan(h) ? { ...h, strat: "man", bs: h.strat || "hook", ivE: 1 } : h);
const ivKeyOf = (h, env0) => `${h.env || env0}|${h.k || String(h.sym).replace(/USDT$/, "") + ":F"}|${String(h.t2).slice(0, 19)}`;
function scManual(LV) {
  if (!LV) return { L: [], at: null, ctl: false };
  const env = LV.env || "live", bot = new Set([...(LV.ev || []).map((e) => e.sym), ...(LV.qp?.open || []).flatMap((p) => p.legs.map((L) => L.sym)), ...(LV.swp?.open || []).map((p) => p.sym)]);
  if (LV.man && LV.man.env === env) return { L: (LV.man.pos || []).filter((p) => !p.bot && !bot.has(p.sym)).map((p) => ({ ...p, ord: LV.man.ord?.[p.sym] || [] })), at: LV.man.at, ctl: true, lk: LV.man.lk || {} };
  const W = LV.wal?.[env];
  return { L: (W?.pos || []).filter((x) => !bot.has(x[0])).map(([sym, amt, ep, mk, lev, up, liq, mt, im]) => ({ sym, amt, ep, mk, lev, up, liq, mt, im, ord: [] })), at: W?.at || null, ctl: false };
}
function mxCalc(x) {
  if (!x || x.nofill) return null;
  const m = (x.pk && SCL.px[x.pk]) || x.m || x.e, q = +x.q, e = +x.e, sd = +x.sd; if (!(q > 0 && e > 0 && m > 0)) return null;
  const gross = sd * q * (m - e), f0 = +x.f0 || 0, fx = q * m * (+x.fr || 0) / 100, sl = q * m * (+x.sl || 0) / 100, fund = isNum(x.fund) ? +x.fund : 0, rp = +x.rp || 0;
  const net = gross + rp - f0 - fx - sl + fund, N = q * e, k = ((+x.fr || 0) + (+x.sl || 0)) / 100;      // rp = lời/lỗ của phần ĐÃ chốt trước (bot cắt lỗ đuổi 1 phần) – số chốt sổ có tính, thẻ trước bỏ sót
  const be = (sd * q * e + f0 - fund - rp) / (q * (sd - k));      // giá mà lời/lỗ ròng = 0
  return { e, m, gross, f0, fx, sl, fund, rp, net, N, be, live: !!(x.pk && SCL.px[x.pk]) };
}
function mxAsk(key, name, real, pend) {
  // ĐÓNG LỆNH – hộp xác nhận: kết quả ròng nổi bật trên cùng → giá vào / bây giờ → bóc tách từ lời giá tới ròng (phí, funding) → 1 dòng kết luận → nút chính đúng màu kết quả
  const $v = (v, d) => `${nz(v, d ?? 3) > 0 ? "+" : nz(v, d ?? 3) < 0 ? "−" : ""}$${nf(Math.abs(v), d ?? (Math.abs(v) < 1 ? 3 : 2))}`, cl = (v) => (nz(v, 3) > 0 ? "up" : nz(v, 3) < 0 ? "down" : "");
  const sgP = (v, d) => `${nz(v, d) > 0 ? "+" : nz(v, d) < 0 ? "−" : ""}${nf(Math.abs(v), d)}`;
  const x0 = window.__MXE?.[key], tot = () => (x0?.paper ? window.__MXT?.paper : window.__MXT?.real), nothing = !x0 || x0.nofill || pend;
  const venue = /^(pp|sw|q):/.test(key) || x0?.paper ? ["paper", EIC.paper + bi("Sàn thử", "Paper")] : real ? ["real", EIC.live + bi("Binance thật", "Binance live")] : ["demo", EIC.live + "Binance Demo"];
  const head = `<div class="cx-id"><span class="cx-nm">${esc(name)}</span><span class="cx-v ${venue[0]}">${venue[1]}</span></div>`;
  const body = () => {
    const x = window.__MXE?.[key] || x0, r = mxCalc(x);
    if (nothing || !r) return `${head}<div class="cx-hero inf"><small>${pend || x?.nofill ? bi("Chưa khớp mức nào", "Nothing filled") : bi("Không đủ số liệu để ước tính", "Not enough data to estimate")}</small><b>${pend || x?.nofill ? bi("Chỉ huỷ lệnh chờ", "Cancel pending only") : bi("Đóng giá thị trường", "Close at market")}</b><span>${pend || x?.nofill ? bi("không tốn phí · không lời / lỗ", "no fees · no P/L") : bi("máy chủ đóng ngay khi nhận lệnh", "the server closes as soon as it receives it")}</span></div>`;
    const T = tot(), pT = T > 0 ? r.net / T * 100 : null, bp = r.net / r.N * 1e4, mv = (r.m / r.e - 1) * 100, sd = +x.sd, dBe = (r.be / r.m - 1) * 100;
    const row = (lab, cap, v, k = "") => `<div class="cx-r ${k}"><span>${lab}${cap ? `<small>${cap}</small>` : ""}</span><b class="${v == null ? "faint" : cl(v)}">${v == null ? "?" : $v(v)}</b></div>`;
    const fund = isNum(x.fund) ? row(nz(r.fund, 3) === 0 ? "Funding" : `Funding ${r.fund > 0 ? bi("đã nhận", "received") : bi("đã trả", "paid")}`, nz(r.fund, 3) === 0 ? bi("chưa qua kỳ chốt", "no settlement yet") : "", r.fund)
      : row("Funding", x.long ? bi("chưa đọc được từ sàn – lệnh giữ nhiều ngày, có thể lệch", "not read yet – multi-day hold, may differ") : bi("lệnh ngắn, thường ≈ 0", "short hold, usually ≈ 0"), null);
    const verdict = r.gross >= 0 && r.net < 0 ? ["warn", `${bi("Giá đang lời / hoà nhưng đóng bây giờ LỖ vì phí", "Price looks green but closing now LOSES because of fees")}${r.fund < 0 ? " + funding" : ""}. ${bi("Hoà vốn sau phí khi giá", "Break-even after costs at")} ${sd > 0 ? "≥" : "≤"} ${px(r.be)} (${bi("cách", "away")} ${nf(Math.abs(dBe), 2)}%).`]
      : r.net < 0 ? ["bad", `${bi("Đóng bây giờ chịu lỗ. Hoà vốn sau phí khi giá", "Closing now realises a loss. Break-even after costs at")} ${sd > 0 ? "≥" : "≤"} ${px(r.be)} (${bi("cách", "away")} ${nf(Math.abs(dBe), 2)}%).`]
      : ["ok", `${bi("Đã trừ hết phí vẫn lời", "Still in profit after all costs")}${r.gross > 0 && r.net < r.gross * 0.5 ? ` – ${bi("phí ăn", "costs eat")} ${nf((1 - r.net / r.gross) * 100, 0)}% ${bi("tiền lời giá", "of the price gain")}` : ""}.`];
    return `${head}
      <div class="cx-hero ${cl(r.net) || "flat"}"><small>${bi("Ròng nếu đóng ngay", "Net if closed now")}</small><b>${$v(r.net, 2)}</b><span>${sgP(bp / 100, 2)}%${pT != null ? ` · ${sgP(pT, Math.abs(pT) < 0.01 ? 3 : 2)}% ${bi("tổng tài sản", "of total assets")}` : ""}</span></div>
      <div class="cx-px"><div><small>${bi("Giá vào", "Entry")}</small><b>${px(r.e)}</b><span class="faint">${sd > 0 ? "Long" : "Short"}</span></div><div class="cx-ar" aria-hidden="true"><small>&nbsp;</small><b>→</b><span>&nbsp;</span></div><div><small>${bi("Giá bây giờ", "Now")}${r.live ? ` <em class="cx-live" title="${bi("giá khớp trực tiếp từ Binance", "live Binance trade price")}"></em>` : ""}</small><b>${px(r.m)}</b><span class="${cl(mv * sd)}">${sgP(mv, 2)}%</span></div><div><small>${bi("Khối lượng", "Size")}</small><b>${qty(+x.q)}</b><span class="faint">$${nf(r.N, 2)}</span></div></div>
      <div class="cx-wf">${row(bi("Lời / lỗ theo giá", "Price P/L"), "", r.gross)}${nz(r.rp, 3) ? row(bi("Phần đã chốt trước", "Already-closed part"), bi("đã ghi", "realised"), r.rp) : ""}${row(bi("Phí lúc vào", "Entry fee"), bi("đã trả", "paid"), -r.f0)}${row(bi("Phí lúc đóng", "Exit fee"), `${bi("lệnh thị trường", "market")} ${nf(+x.fr, 3)}%`, -r.fx)}${x.sl ? row(bi("Trượt giá ước tính", "Est. slippage"), `~${nf(+x.sl, 2)}%`, -r.sl) : ""}${fund}
        <div class="cx-r tot"><span>${bi("Ròng", "Net")}</span><b class="${cl(r.net)}">${$v(r.net)}</b></div></div>
      <div class="cx-ver ${verdict[0]}">${verdict[1]}</div>
      <p class="cx-fine">${real ? bi("Lệnh TIỀN THẬT – số khớp thật có thể lệch chút. ", "REAL money – the actual fill may differ slightly. ") : ""}${x.pend ? bi("Lệnh chờ chưa khớp cũng được huỷ. ", "Unfilled pending orders are cancelled too. ") : ""}${bi("Ước tính theo giá lúc này – máy chủ đóng trong vài giây.", "Estimate at the current price – the server closes within seconds.")}</p>`;
  };
  const lab = () => { const r = nothing ? null : mxCalc(window.__MXE?.[key] || x0);
    return nothing ? [bi("Huỷ lệnh chờ", "Cancel pending orders"), false, "ink"] : r ? [`${r.net < 0 ? bi("Đóng · chịu lỗ", "Close · take loss") : bi("Đóng · chốt lời", "Close · take profit")} ${$v(r.net, 2)}`, false, r.net < 0 ? "down" : "up"] : [bi("Đóng giá thị trường", "Close at market"), real, "ink"]; };
  return iosSheet({ title: nothing ? bi("Huỷ lệnh chờ", "Cancel pending order") : bi("Đóng lệnh", "Close trade"), body, ok: lab, cancel: bi("Giữ lệnh", "Keep it"), wait: nothing ? 600 : 1200 });
}
// chữ ký CẤU TRÚC của trạng thái bot: đổi khi có lệnh mở / đóng / khớp thêm, lệnh chờ, cắt lỗ – chốt, hẹn đóng, nhật ký (tab Tổng quan), bật / tắt / dừng.
// Không gồm giá, lời/lỗ tạm tính, tài sản (đổi mỗi lượt gửi) – các số đó cập nhật trực tiếp hoặc theo nhịp chậm.
function scSig(X, tab) {
  if (!X) return ""; const L = X.live || {}, m = L.man || {}, sw = X.sw || {}, last = (a) => (a && a.length ? a[a.length - 1] : null);
  try {
    return JSON.stringify([Object.entries(X.pos || {}).map(([k, p]) => [k, p.q, p.sl, p.tp, p.h]), Object.keys(X.hk || {}), (L.ev || []).map((e) => [e.id, e.pos?.q, e.stop, (e.lv || []).map((l) => l.st + (l.fq || 0)).join()]),
      (m.pos || []).map((p) => [p.sym, p.amt, p.liq]), (m.pend || []).map((x) => x.id), m.lk, Object.entries(m.ord || {}).map(([k, v]) => [k, v.map((o) => o.type + o.px)]), m.cap,
      (L.hist || []).length, last(L.hist)?.t2, (L.mh || []).length, last(L.mh)?.t2, (X.trades || []).length, (X.trades || [])[0]?.t1, (L.swp?.open || []).map((p) => p.id), (L.qp?.open || []).map((p) => p.id),
      ["pump", "list"].map((k) => (sw[k]?.pos || []).map((p) => p.id + ":" + (sw[k]?.hist || []).length)), L.halt, L.on, L.env, X.pause, X.cfg?.enabled, tab === "ov" ? last(L.log)?.t : 0, tab === "ov" ? (X.log || [])[0]?.t : 0]);
  } catch (e) { return String(Math.random()); }
}
// 📅 1 ô kiểm chứng tuần: kết quả · khung dữ liệu · cấu hình lúc chạy · các mã đã có lệnh
function vfSheet(m, r) {
  if (!m || !r) return; const c = r.m?.[m.k] || {}, d = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString(LOC, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const u = c.u === "%" ? "%" : " bps", v = (x, dp = 1) => (!isNum(x) ? "—" : `${x > 0 ? "+" : ""}${nf(x, dp)}${u}`), cl = (x) => (x > 0 ? "up" : x < 0 ? "down" : "");
  const body = c.na ? `<p>${esc(c.na)}</p>` : `
    <dl class="vf-k"><div><dt>Số lệnh</dt><dd>${c.n ?? 0}</dd></div><div><dt>TB mỗi lệnh</dt><dd class="${cl(c.mean)}">${v(c.mean)}</dd></div><div><dt>Thắng</dt><dd>${isNum(c.win) ? c.win + "%" : "—"}</dd></div><div><dt>Cộng cả tuần</dt><dd class="${cl(c.sum)}">${v(c.sum, 0)}</dd></div></dl>
    <p class="vf-l">${c.n ? `Lệnh tốt nhất <b class="up">${v(c.best, 0)}</b> · tệ nhất <b class="${cl(c.worst)}">${v(c.worst, 0)}</b>${isNum(c.acct) ? ` · cả tuần ≈ <b class="${cl(c.acct)}">${c.acct > 0 ? "+" : ""}${nf(c.acct, 2)}%</b> tài khoản nếu vào đủ mọi lệnh` : ""} · ` : ""}dữ liệu: <b>${esc(c.tf || "")}</b> · lệnh tính vào tuần nó đóng · đã trừ phí + trượt giá</p>
    ${c.note ? `<p class="vf-n">ⓘ ${esc(c.note)}</p>` : ""}${r.bf ? `<p class="vf-n">ⓘ Tuần này được <b>chạy bù</b> ngày ${new Date(r.at).toLocaleDateString(LOC)} bằng luật & tham số của hôm đó (không phải cấu hình tại đúng tuần ấy).</p>` : ""}
    <h4 class="vf-h">Cấu hình lúc chạy</h4><dl class="vf-cfg">${Object.entries(c.cfg || {}).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(String(b))}</dd></div>`).join("")}</dl>
    ${(c.syms || []).length ? `<h4 class="vf-h">Các mã có lệnh <small>${c.nsym} mã${c.nsym > c.syms.length ? ` · hiện ${c.syms.length} mã ảnh hưởng lớn nhất` : ""}</small></h4><div class="vf-s">${c.syms.map(([sy, n, x]) => `<span><b>${esc(sy)}</b> ${n > 1 ? `×${n} ` : ""}<i class="${cl(x)}">${v(x, 0)}</i></span>`).join("")}</div>` : ""}
    <p class="vf-n">Kết quả dài hạn trước đây: ${esc(m.vs?.[2] || "—")}</p>
    <p class="vf-n">Luật chạy: mọi quyết định vào lệnh chỉ dùng số liệu có trước thời điểm đó (nến đã đóng, vào ở giá mở nến kế tiếp). Ô đã ghi không tính lại. Đây là kiểm chứng trên dữ liệu, không phải lệnh thật.</p>`;
  iosSheet({ title: `${m.ico || ""} ${esc(m.name)} · tuần ${d(r.wk)} – ${d(r.to)}`, body, ok: "Đóng" });
}
// ================================================================ 🔬 ỨNG VIÊN MỚI – phòng thử nghiệm phương pháp (research/lab.py chấm mỗi ngày → lab.json + lab_targets.json; tìm phương pháp MỚI: 4 ngày/lần)
//    Phương pháp mới do lượt tìm định kỳ thêm vào; ở đây CHỈ hiện kết quả kiểm chứng (không bật / tắt gì trong bot, không khuyên mua bán).
const LAB_ST = { pass: ["ok", "Đạt – chờ anh quyết", "Passed – your call"], watch: ["warn", "Đang theo dõi trên giấy", "Paper-tracking"], low: ["low", "Có lời – còn thấp, theo dõi tiếp", "Profitable but thin – tracking"], drop: ["bad", "Đã loại khi theo dõi", "Dropped in tracking"], fail: ["off", "Không đạt – đã loại", "Rejected"] };
const labKey = (n) => `${n.at}|${n.id}|${n.kind}`;
const labUnseen = (L) => { const seen = new Set(lsGet("labseen", []) || []); return (L?.news || []).filter((n) => !seen.has(labKey(n))); };
// 🔁 NHÌN LẠI TỪNG TUẦN: tuần đó cách nào lời (xếp hạng sau khi tuần đã xong) + phép thử "cách thắng tuần trước, tuần sau còn thắng không"
function scWeekHtml(L, V, N) {
  const M = (L?.methods || []).filter((m) => (m.wk || []).length), rows = M.map((m) => ({ name: bi(m.name, m.name_en), st: m.status, w: Object.fromEntries(m.wk) }));
  const hk = Object.fromEntries((V?.runs || []).filter((r) => isNum(r.m?.hook?.acct) && !r.m.hook.pend).map((r) => [r.wk, r.m.hook.acct]));
  if (Object.keys(hk).length) rows.push({ name: bi("🪝 Bắt râu sập (mô hình nến 1 phút, 7,5% vốn/lệnh)", "🪝 Wick catcher (1-min model, 7.5% per trade)"), st: "bot", w: hk });
  const all = [...new Set(M.flatMap((m) => m.wk.map((x) => x[0])))].sort(), W = all.slice(-6); if (!rows.length || !W.length) return "";
  const d2 = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const best = (w) => rows.filter((r) => isNum(r.w[w])).sort((a, b) => b.w[w] - a.w[w])[0];
  let ok = 0, n = 0, sum = 0; for (let i = 1; i < all.length; i++) { const b = best(all[i - 1]), v = b?.w[all[i]]; if (b && b.w[all[i - 1]] > 0 && isNum(v)) { n++; sum += v; if (v > 0) ok++; } }
  const last = W[W.length - 1]; rows.sort((a, b) => (b.w[last] ?? -1e9) - (a.w[last] ?? -1e9));
  const cell = (r, w) => { const v = r.w[w]; return !isNum(v) ? '<td><span class="vf-c na">·</span></td>' : `<td><span class="vf-c ${v > 0 ? "up" : v < 0 ? "down" : ""}">${best(w) === r && v > 0 ? "★ " : ""}${v > 0 ? "+" : ""}${nf(v, 1)}%</span></td>`; };
  const notes = (N?.notes || []).slice(-3).reverse(), d3 = (iso) => { const a = new Date(iso + "T00:00:00Z"), b = new Date(a.getTime() + 6 * 864e5), f = (d) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; return `${f(a)} – ${f(b)}`; };
  return panel(bi("🔁 Nhìn lại từng tuần – tuần đó đánh cách nào thì lời", "🔁 Week in review – what would have made money"), `
    <p class="lb2-lead">${bi("Sau khi tuần đã xong, xếp hạng mọi cách đánh theo lời/lỗ của chính tuần đó (% vốn, 1× vốn, đã trừ phí). ★ = cách lời nhất tuần. Đây là nhìn lại – biết kết quả rồi mới xếp – nên dùng để tìm ý tưởng, chưa phải bằng chứng.", "After each week ends, every method is ranked by that week's own P/L (% of capital at 1×, after costs). ★ = the week's best. This is hindsight – useful for ideas, not proof.")}</p>
    <div class="tw"><table class="rs keep lb2-wt"><thead><tr><th class="l">${bi("Cách đánh", "Method")}</th>${W.map((w) => `<th>${d2(w)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><td class="l">${esc(r.name)}${r.st === "watch" || r.st === "low" ? ' <small class="faint">· đang theo dõi</small>' : ""}</td>${W.map((w) => cell(r, w)).join("")}</tr>`).join("")}</tbody></table></div>
    ${n >= 6 ? `<p class="lb2-tg">${bi(`Phép thử qua ${n} tuần: lấy cách <b>lời nhất tuần trước</b> đem đánh <b>tuần sau</b> → có lời <b>${ok}/${n}</b> tuần, trung bình <b class="${sum / n > 0 ? "up" : "down"}">${sum / n > 0 ? "+" : ""}${nf(sum / n, 2)}%/tuần</b>. ${ok / n < 0.55 ? "Tức là cách thắng tuần này không báo trước được tuần sau – phải qua theo dõi trên giấy mới tin được." : "Có dấu hiệu lặp lại, cần theo dõi thêm."}`,
      `Test over ${n} weeks: trade <b>last week's winner</b> the <b>following week</b> → profitable <b>${ok}/${n}</b> weeks, average <b>${nf(sum / n, 2)}%/week</b>.`)}</p>` : ""}
    ${notes.map((note, i) => `<details class="lb2-wn"${i === 0 ? " open" : ""}><summary><b>📝 ${bi("Nhìn lại tuần", "Review of week")} ${d3(note.wk)}</b></summary>${note.sum ? `<p>${esc(note.sum)}</p>` : ""}${(note.ideas || []).length ? `<ul>${note.ideas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</details>`).join("")}`);
}
function scCandHtml(L, info, V, N, sw) {
  if (!L?.methods) return panel(bi("🔬 Ứng viên mới", "🔬 New candidates"), `<p class="sc-empty">${bi("Phòng thử nghiệm chưa có kết quả – lượt chấm đầu tiên đang chạy.", "No lab results yet – the first run is in progress.")}</p>`);
  const sp = (v, d = 2) => (!isNum(v) ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v), d)}%`), cl = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
  const dm = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString(LOC, { day: "2-digit", month: "2-digit", year: "numeric" }); };
  const M = L.methods, n = (k) => M.filter((m) => m.status === k).length, G = L.gates || {};
  const card = (m) => { const S = LAB_ST[m.status] || LAB_ST.fail, b = m.bt || {}, fw = m.fw || {}, why = EN ? m.why_en : m.why, lv = m.lev05;
    const PN = [["all", bi(`Từ ${dm(L.start)}`, `Since ${dm(L.start)}`)], ["y1", bi("1 năm qua", "Last year")], ["q1", bi("1 quý qua", "Last quarter")], ["m1", bi("1 tháng qua", "Last month")], ["w1", bi("1 tuần qua", "Last week")]];
    const perT = m.per ? `<div class="tw"><table class="rs keep lb2-pt"><thead><tr><th class="l">${bi("Giai đoạn", "Period")}</th><th>${bi("Lời / lỗ", "Return")}</th><th>${bi("TB / ngày", "Avg / day")}</th><th>Sharpe</th><th>${bi("Sụt", "DD")}</th></tr></thead><tbody>${PN.map(([k, t]) => { const x = m.per[k]; return x ? `<tr><td class="l">${t}</td><td><b class="${cl(x.ret)}">${sp(x.ret, Math.abs(x.ret) >= 100 ? 0 : 1)}</b></td><td class="${cl(x.day)}">${sp(x.day, 3)}</td><td>${nf(x.sharpe, 2)}</td><td>${nf(x.dd, 0)}%</td></tr>` : ""; }).join("")}</tbody></table></div>` : "";
    const H = m.hist || [], histT = H.length ? `<details class="lb2-hist"><summary>${bi(`Lịch sử ${H.length} lần chấm`, `${H.length} scoring runs`)}</summary><div class="tw"><table class="rs keep lb2-pt"><thead><tr><th class="l">${bi("Ngày chấm", "Scored")}</th><th class="l">${bi("Kết quả", "Status")}</th><th>${bi("Quy năm", "Per yr")}</th><th>${bi("1 năm", "1y")}</th><th>${bi("1 quý", "1q")}</th><th>${bi("1 tháng", "1m")}</th><th>${bi("1 tuần", "1w")}</th></tr></thead><tbody>${H.slice().reverse().map((h) => `<tr><td class="l">${dm(h.at)}</td><td class="l">${bi((LAB_ST[h.st] || LAB_ST.fail)[1], (LAB_ST[h.st] || LAB_ST.fail)[2])}</td>${["yr", "y1", "q1", "m1", "w1"].map((k) => `<td class="${cl(h[k])}">${sp(h[k], 1)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>` : "";
    return `<article class="lb2-c s-${m.status}" id="lb2-${esc(m.id)}">
      <header><span class="lb2-st ${S[0]}"><i></i>${bi(S[1], S[2])}</span><small>${esc(bi(m.hold, m.hold_en) || "")}</small></header>
      <h3>${esc(bi(m.name, m.name_en))}</h3><p class="lb2-d">${esc(bi(m.desc, m.desc_en))}</p>
      ${((x) => (x ? x + (m.per?.all && !(m.per.all.ret > 0) ? `<p class="lb2-nosw">${bi("Kiểm chứng cả giai đoạn đang lỗ → chỉ bật được sàn thử (tiền ảo) để theo dõi thực tế; tiền thật tự mở khi kiểm chứng có lời lại.", "Full-period test is negative → paper only (virtual money) for live tracking; real money unlocks once the test turns positive.")}</p>` : "")
        : m.per?.all && !m.trade ? `<p class="lb2-nosw">${bi("Chưa có công tắc: phương pháp chưa công bố được danh mục hằng ngày (thiếu số liệu tới hôm qua).", "No switch yet: the method can't publish a daily portfolio (data not up to yesterday).")}</p>` : ""))(sw && sw(m.id))}
      <dl class="lb2-k"><div><dt>${bi("TB / ngày", "Avg / day")}</dt><dd class="${cl(b.day)}">${sp(b.day, 3)}</dd></div><div><dt>${bi("Quy ra năm", "Per year")}</dt><dd class="${cl(b.yr)}">${sp(b.yr, 0)}</dd></div>
        <div><dt>${bi("Sụt tối đa", "Max drawdown")}</dt><dd>${isNum(b.dd) ? nf(b.dd, 0) + "%" : "—"}</dd></div><div><dt>${bi("12 tháng", "12 months")}</dt><dd class="${cl(b.d365)}">${sp(b.d365, 0)}</dd></div></dl>
      <div class="lb2-sp">${spark(m.eq, { w: 320, h: 46 })}</div>
      <p class="lb2-y">${Object.entries(b.by || {}).map(([y, v]) => `<span>${y} <b class="${cl(v)}">${sp(v, 0)}</b></span>`).join("")}<span title="${bi("Độ đều của lợi nhuận: > 1 là tốt", "Consistency of returns: > 1 is good")}">Sharpe <b>${isNum(b.sharpe) ? nf(b.sharpe, 2) : "—"}</b></span></p>
      ${perT}
      ${bi(m.warn, m.warn_en) ? `<p class="lb2-warn">🔎 ${esc(bi(m.warn, m.warn_en))}</p>` : ""}
      ${why?.length ? `<ul class="lb2-why">${why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
      ${m.status === "watch" || m.status === "low" || m.status === "pass" ? `<p class="lb2-fw">📍 ${bi(`Theo dõi trên giấy từ ${dm(m.added)}`, `Paper-tracked since ${dm(m.added)}`)}: ${fw.days ? `<b>${fw.days}</b> ${bi("ngày", "days")} · <b class="${cl(fw.sum)}">${sp(fw.sum, 2)}</b> · ${bi("sụt", "drawdown")} ${nf(fw.dd || 0, 1)}%` : bi("chưa có ngày mới nào – số sẽ có ở lượt chấm kế", "no new days yet – numbers arrive with the next run")}
        <small>${m.status === "low" || (m.status === "pass" && why?.length) ? bi(`Đạt khi đủ ${G.fw_days || 45} ngày mới mà vẫn có lời.`, `Passes after ${G.fw_days || 45} new days if still profitable.`) : bi(`Đạt khi đủ ${G.fw_days || 45} ngày mới mà vẫn lời đều (Sharpe ≥ ${G.fw_sharpe || 1}).`, `Passes after ${G.fw_days || 45} new days if still consistently profitable (Sharpe ≥ ${G.fw_sharpe || 1}).`)}</small></p>` : ""}
      <p class="lb2-lv">${lv ? bi(`Muốn trung bình 0,5%/ngày thì phải đánh gấp <b>${nf(lv.lev, 1)}×</b> vốn → ${lv.dd == null ? "<b class=\"down\">từng có ngày cháy tài khoản</b>" : `sụt tối đa lịch sử <b class="${lv.dd >= 50 ? "down" : ""}">${nf(lv.dd, 0)}%</b>`}.`, `To average 0.5%/day you would need <b>${nf(lv.lev, 1)}×</b> size → ${lv.dd == null ? "<b class=\"down\">a wipe-out day in history</b>" : `historical max drawdown <b class="${lv.dd >= 50 ? "down" : ""}">${nf(lv.dd, 0)}%</b>`}.`) : bi("Sau phí đang lỗ → không có mức đòn bẩy nào đưa lên 0,5%/ngày.", "Negative after costs → no leverage gets it to 0.5%/day.")}</p>
      <p class="lb2-f">${bi("Vị thế TB", "Avg exposure")} ${nf(m.expo, 0)}% · ${bi("phí + trượt", "costs")} ${nf(m.cost, 3)}%/${bi("ngày", "day")}${m.fund ? ` · funding ${sp(m.fund, 3)}/${bi("ngày", "day")}` : ""} · ${bi("tới", "to")} ${dm(m.to)}${bi(m.note, m.note_en) ? `<br>${esc(bi(m.note, m.note_en))}` : ""}
        ${(m.src || []).map((x) => `<br><a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(x.t)}</a>`).join("")}</p>${histT}</article>`; };
  // 📋 BẢNG TỔNG: mọi phương pháp đã tìm & thử (kể cả đã loại – vẫn được chấm lại mỗi lượt), lời/lỗ theo từng giai đoạn; bấm tên → tới thẻ chi tiết
  const GRP = [[["pass"], bi("✅ Đạt – chờ anh quyết", "✅ Passed")], [["watch"], bi("👀 Đang theo dõi trên giấy", "👀 Paper-tracking")], [["low"], bi("📈 Có lời – còn thấp, theo dõi tiếp", "📈 Profitable but thin – tracking")], [["fail", "drop"], bi("🗂 Đã loại – cả giai đoạn lỗ (vẫn chấm lại mỗi lượt)", "🗂 Rejected – loss over the period (still re-scored every run)")]];
  const pc = (x, dp = 1) => (!x ? "<td>—</td>" : `<td><b class="${cl(x.ret)}">${sp(x.ret, Math.abs(x.ret) >= 100 ? 0 : dp)}</b><small>${+x.day.toFixed(2) > 0 ? "+" : +x.day.toFixed(2) < 0 ? "−" : ""}${nf(Math.abs(x.day), 2)}%/${bi("ngày", "d")}</small></td>`);
  const allT = M.some((m) => m.per) ? panel(bi("📋 Tất cả phương pháp – từng giai đoạn", "📋 All methods – by period"), `
    <p class="lb2-lead">${bi(`Mọi phương pháp đã tìm và thử đều nằm ở đây, kể cả cái đã loại. Mỗi ngày đều chấm lại <b>tất cả</b>; phương pháp đã loại mà qua lại được cổng kiểm thì tự quay về diện theo dõi. <b>Phương pháp nào cả giai đoạn có lời là tự có công tắc 🧪 sàn thử và 💰 tiền thật</b> ngay trên thẻ và ở bảng Tất cả. Số to = lời/lỗ cả giai đoạn (lãi kép, 1× vốn, sau phí), số nhỏ = trung bình mỗi ngày.`,
      `Every method found and tested is listed, including rejected ones. Every day <b>all</b> of them are re-scored; a rejected method that passes the gate again returns to tracking. <b>Any method that is profitable over the full period automatically gets 🧪 paper and 💰 real-money switches.</b> Big number = return over the period (compounded, 1× capital, after costs), small = average per day.`)}</p>
    <div class="tw"><table class="rs keep lb2-at"><thead><tr><th class="l">${bi("Phương pháp", "Method")}</th><th>${bi(`Từ ${dm(L.start)}`, `Since ${dm(L.start)}`)}</th><th>${bi("1 năm qua", "1 year")}</th><th>${bi("1 quý qua", "1 quarter")}</th><th>${bi("1 tháng qua", "1 month")}</th><th>${bi("1 tuần qua", "1 week")}</th><th>Sharpe</th><th>${bi("Sụt tối đa", "Max DD")}</th><th>${bi("Lần chấm", "Runs")}</th></tr></thead><tbody>
      ${GRP.map(([ks, t]) => { const X = M.filter((m) => ks.includes(m.status)); return X.length ? `<tr class="lb2-gr"><td class="l" colspan="9">${t} <small>${X.length}</small></td></tr>${X.map((m) => `<tr><td class="l"><button type="button" class="lb2-go" data-lb2go="${esc(m.id)}">${esc(bi(m.name, m.name_en))}</button><small>${esc(bi(m.hold, m.hold_en) || "")}</small></td>${pc(m.per?.all, 0)}${pc(m.per?.y1)}${pc(m.per?.q1)}${pc(m.per?.m1)}${pc(m.per?.w1)}<td>${isNum(m.bt?.sharpe) ? nf(m.bt.sharpe, 2) : "—"}</td><td>${isNum(m.bt?.dd) ? nf(m.bt.dd, 0) + "%" : "—"}</td><td>${(m.hist || []).length || "—"}</td></tr>`).join("")}` : ""; }).join("")}
    </tbody></table></div><p class="lb2-f" style="border:0;padding:6px 0 0">${bi(`Số liệu tới ${dm(L.to)} · chấm lần cuối ${dm(L.at)} · bấm tên phương pháp để xem thẻ chi tiết (luật, lý do loại, lịch sử từng lần chấm).`, `Data to ${dm(L.to)} · last scored ${dm(L.at)} · tap a name for its card.`)}</p>`) : "";
  const news = (L.news || []).slice(-4).reverse();
  const sec = (k, t) => { const X = M.filter((m) => k.includes(m.status)); return X.length ? `<h3 class="lb2-h">${t} <small>${X.length}</small></h3><div class="lb2-g">${X.map(card).join("")}</div>` : ""; };
  const best = M.filter((m) => isNum(m.bt?.day)).sort((a, b) => b.bt.day - a.bt.day)[0];
  return `${panel(bi("🔬 Phòng thử nghiệm phương pháp", "🔬 Method lab"), `
    <p class="lb2-lead">${bi(`Cứ 4 ngày: tìm phương pháp mới trên mạng (có nguồn, có số liệu) → viết thành luật → chấm trên dữ liệu Binance thật từ ${dm(L.start)} tới ${dm(L.to)}, đã trừ phí, trượt giá và funding → cái nào qua thì theo dõi tiếp trên giấy với số liệu nó chưa từng thấy.`,
      `Every 4 days: find new methods online (sourced, with numbers) → turn them into rules → score on real Binance data from ${dm(L.start)} to ${dm(L.to)} after fees, slippage and funding → survivors are paper-tracked on data they have never seen.`)}</p>
    <p class="lb2-sum"><span class="lb2-st ok"><i></i>${n("pass")} ${bi("đạt", "passed")}</span><span class="lb2-st warn"><i></i>${n("watch")} ${bi("đang theo dõi", "tracking")}</span>${n("low") ? `<span class="lb2-st low"><i></i>${n("low")} ${bi("có lời – còn thấp", "profitable, thin")}</span>` : ""}<span class="lb2-st off"><i></i>${n("fail") + n("drop")} ${bi("đã loại", "rejected")}</span><small>${bi("Chấm lần cuối", "Last scored")} ${dm(L.at)}</small></p>
    ${best ? `<p class="lb2-tg">${bi(`Mốc anh đặt là 0,5–1%/ngày. Phương pháp tốt nhất ở đây đang đạt <b class="${cl(best.bt.day)}">${sp(best.bt.day, 3)}/ngày</b> ở mức 1× vốn (${esc(best.name)}). Mỗi thẻ ghi rõ muốn lên 0,5%/ngày thì phải nhân vị thế lên bao nhiêu lần và khi đó sụt bao nhiêu.`,
      `Your target is 0.5–1%/day. The best method here makes <b class="${cl(best.bt.day)}">${sp(best.bt.day, 3)}/day</b> at 1× capital (${esc(best.name_en)}). Each card shows the leverage needed for 0.5%/day and the drawdown that comes with it.`)}</p>` : ""}
    ${news.length ? `<ul class="lb2-nw">${news.map((x) => `<li><small>${dm(x.at)}</small>${esc(bi(x.t, x.te))}</li>`).join("")}</ul>` : ""}
    ${info(bi(`<p><b>Cổng kiểm lịch sử</b> (giống nhau cho mọi phương pháp): lời đều (Sharpe ≥ ${G.sharpe}); 12 tháng gần nhất vẫn lời; ít nhất ${G.halves}/4 nửa năm gần nhất có lời; bỏ 5 ngày tốt nhất vẫn lời; phí + trượt tăng 50% vẫn lời.</p>
      <p><b>Trượt cổng nhưng cả giai đoạn vẫn có lời</b> (sau phí) → <b>Có lời – còn thấp</b>: không loại, vẫn theo dõi trên giấy; đủ ${G.fw_days} ngày mới mà vẫn có lời → <b>Đạt</b>. Chỉ <b>loại</b> khi cả giai đoạn lỗ.</p>
      <p><b>Theo dõi trên giấy</b>: từ ngày được thêm trở đi là số liệu phương pháp chưa từng thấy. Đủ ${G.fw_days} ngày mà vẫn lời đều → <b>Đạt</b>. Xấu hơn lịch sử → <b>Loại</b>.</p>
      <p>Mọi con số là lời/lỗ trên giấy ở mức tổng vị thế ≤ 1× vốn, lệnh thị trường, khớp ở giá mở cửa kỳ kế tiếp. Máy này chỉ đo – <b>không tự bật gì trong bot</b>; phương pháp nào Đạt thì anh quyết có đưa vào đánh thử hay không. Kết quả quá khứ không bảo đảm tương lai.</p>`,
      `<p><b>History gate</b> (same for every method): consistent (Sharpe ≥ ${G.sharpe}); last 12 months positive; at least ${G.halves}/4 recent half-years positive; still positive without the 5 best days; still positive if costs rise 50%.</p>
      <p><b>Fails the gate but profitable over the full period</b> (after costs) → <b>Profitable but thin</b>: kept and paper-tracked; still profitable after ${G.fw_days} new days → <b>Passed</b>. Only a loss over the full period means <b>rejected</b>.</p>
      <p><b>Paper-tracking</b>: data after the add date has never been seen by the method. After ${G.fw_days} such days, still consistently profitable → <b>Passed</b>. Worse than history → <b>Dropped</b>.</p>
      <p>All numbers are paper P/L at ≤ 1× gross exposure, market orders, filled at the next period's open. The lab only measures – <b>it never switches anything on in the bot</b>. Past results do not guarantee the future.</p>`), bi("ⓘ Cách chấm", "ⓘ How scoring works"))}`)}
    ${allT}${scWeekHtml(L, V, N)}
    ${sec(["pass"], bi("✅ Đạt – chờ anh quyết", "✅ Passed"))}${sec(["watch"], bi("👀 Đang theo dõi trên giấy", "👀 Paper-tracking"))}${sec(["low"], bi("📈 Có lời – còn thấp, theo dõi tiếp", "📈 Profitable but thin – tracking"))}${sec(["fail", "drop"], bi("🗂 Đã thử và loại – cả giai đoạn lỗ", "🗂 Tested and rejected – loss over the period"))}
    ${(L.queue || []).length ? panel(bi("⏳ Ý tưởng chờ dữ liệu", "⏳ Ideas waiting for data"), `<ul class="lb2-q">${L.queue.map((q) => `<li><b>${esc(bi(q.name, q.name_en))}</b> – ${esc(bi(q.why, q.why_en))}${(q.src || []).map((x) => ` <a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">↗</a>`).join("")}</li>`).join("")}</ul>`) : ""}`;
}
// 📱 chữ trên nút menu Buồng lái (màn hẹp) = mục đang mở · mục con đang chọn (bỏ mục mặc định "Tất cả" / "Mọi loại lệnh")
function sxMbSync() { const b = document.querySelector("#app .sx-mb .sx-mbt"), n = document.querySelector("#app > .sx-nav") || document.querySelector("#tabs .sx-nav"); if (!b || !n) return;
  const T = (x) => x?.querySelector(".sx-t")?.textContent.replace(/\s+/g, " ").trim() || "";
  const subs = [...n.querySelectorAll(".sx-grp .sx-sub")].map((g) => { const o = g.querySelector(".sx-i.on"); return o && o !== g.querySelector(".sx-i") ? T(o) : ""; }).filter(Boolean);
  b.textContent = [T(n.querySelector(".sx-grp > .sx-i.on")), ...subs].filter(Boolean).join(" · "); }
async function viewScalp() { const H0 = location.hash;
  window.__scDirty = false;
  // 🔔 tới từ thông báo (#/bot/scalp?do=…&k=<ref>): mở tab Lệnh, đúng sàn, bỏ bộ lọc – rồi cuối hàm làm việc được yêu cầu (ntDoRun)
  const ND = window.__ntDo && Date.now() - window.__ntDo.at < 60e3 ? window.__ntDo : null;
  if (ND) { window.__scTab = "ord"; window.__scEnv = ND.do === "exp" || /^(lv|swp|lq):/.test(ND.k) ? "live" : "paper"; window.__scOl = ND.do === "exp" ? "open" : "all"; window.__scOm = "all"; if (ND.do === "exp") window.__xpW = "24"; }
  if (ME && !can("bot")) { { if (rStale(H0)) return; } app().innerHTML = `<div class="ph"><h1>⚡ Bot Phản Xạ</h1></div>${proLock("⚡ Bot Phản Xạ", bi("Bot tự bắt cú sốc giá (râu sập, lướt giây) trên sàn thử và tài khoản Binance của anh – có cắt lỗ, giới hạn rủi ro, thông báo từng lệnh.", "Automatically trades price shocks (wick catches, scalps) on paper and your Binance account – with stops, risk limits and per-trade alerts."))}`; return; }
  // đổi tab con: dùng lại dữ liệu vừa tải (< 20 giây) → vẽ ngay, không chờ mạng (trang không "giật")
  const cc = window.__scCache, useC = window.__scUseCache && cc && Date.now() - cc.t < 180000; window.__scUseCache = false;      // đổi sàn / đổi thẻ: vẽ ngay từ dữ liệu vừa có (≤ 3 phút), vòng tự cập nhật 3 giây sẽ thay bằng số mới
  if (useC && Date.now() - cc.t > 4000) window.__scLast = 0;
  const [rq, rv, rk] = useC ? cc.d : await Promise.all([Store.get("scalp"), Store.get("scalpstate"), Store.get("scalpkey")]);
  if (!useC) window.__scCache = { t: Date.now(), d: [rq, rv, rk] };
  // tệp kết quả phòng thử nghiệm / kiểm chứng: giữ trong bộ nhớ ≤ 1 giờ; tải hỏng (null) thì lần sau tải lại (trước: tải 1 lần cho cả phiên – app mở lâu không thấy kết quả mới)
  const memo = (k, f) => { const M = (window.__dlM ||= {}), m = M[k]; if (!m || Date.now() - m.t > 600e3) M[k] = { t: Date.now(), p: tryLoad(`${f}?t=${Math.floor(Date.now() / 600e3)}`).then((v) => { if (v == null) M[k].t = 0; return v; }) }; return M[k].p; };      // làm mới 10 phút/lần (trước 1 giờ, lần đầu còn dính bản đệm theo phiên bản dữ liệu)
  const LABD = await memo("lab", "lab.json");
  try { window.__LABN = Object.fromEntries((LABD?.methods || []).map((m) => [m.id, EN ? m.name_en || m.name : m.name])); } catch { /* bỏ qua */ }      // 🗂️ tên phương pháp 🔬 cho danh mục loại lệnh (ttName)
  const VFY = await memo("vfy", "verify.json");
  const WKN = await memo("wkn", "week.json");      // 📝 nhận xét "nhìn lại tuần" (lượt nhìn lại hằng tuần ghi)      // 📅 kiểm chứng hằng tuần từng kiểu chơi (research/verify.py)      // 🔬 phòng thử nghiệm phương pháp (tệp tĩnh nhỏ, tải 1 lần)
  mCondApply(rv?.data);      // mốc cắt lỗ / chốt vừa gửi mà máy chủ chưa báo về → vẫn hiện mốc mới (⏳), không hiện lại mốc cũ
  if (!window.__scDays || Date.now() - window.__scDays.t > 300e3) { window.__scDays = { t: Date.now(), data: window.__scDays?.data || null }; Store.get("scalpdays").then((r) => { window.__scDays = { t: Date.now(), data: r.data }; }).catch(() => {}); }      // kết quả theo ngày (thẻ "7 ngày") – 5 phút tải lại 1 lần
  const KEYH = rk.data?.h ? rk.data : null;
  const C = { ...SCALP_DEF, ...scMig(rq.data) }, X0 = rv.data || {}, X = X0.v === 2 ? X0 : { at: X0.at };
  // 🧹 Jason 18/12/2026 "cái nào nên tắt bạn giúp tôi tắt đi": tắt TIỀN THẬT 1 lần cho 5 phương pháp không có lợi thế trong kiểm chứng + 📐 Funding âm → Long
  //    chỉ tài khoản quản trị · đi qua đúng đường lưu thiết lập như khi anh gạt tay · sàn thử giữ nguyên · không bật lại gì (bật lại = gạt tay như cũ)
  if (ME && isAdmin() && rq.data && !C.mig1218) {
    const NM = { seas20: "Mùa vụ theo thứ", pump20: "Mua theo coin vừa tăng ≥ 20%", fneg: "Short theo funding âm", idsetdk: "Mẫu hình Cơ hội cỡ lệnh theo rủi ro", xrev1: "Đảo chiều 1 ngày" };
    const OFF = Object.keys(NM).filter((k) => C.lx?.[k]?.live), qf = !!C.lq_fund;
    OFF.forEach((k) => (C.lx[k] = { ...C.lx[k], live: false })); if (qf) C.lq_fund = false; C.mig1218 = 1;
    const sv = { ...C }; delete sv.syms;
    Store.put("scalp", sv).then((ok) => { if (ok && (OFF.length || qf)) toast(`🧹 Đã tắt tiền thật theo yêu cầu 18/12: ${[...OFF.map((k) => NM[k]), ...(qf ? ["📐 Funding âm → Long"] : [])].join(" · ")} – sàn thử vẫn chạy`); });
  }
  // 🧪 Jason 19/12/2026 "chạy thử bám xu hướng khung ngày trên sàn thử": bật SÀN THỬ (không phải tiền thật) 1 lần cho phương pháp trend1d – cùng đường lưu như gạt tay
  if (ME && isAdmin() && rq.data && !C.mig1219) {
    C.lx = C.lx || {}; const was = !!C.lx.trend1d?.paper; C.lx.trend1d = { ...(C.lx.trend1d || {}), paper: true }; C.mig1219 = 1;
    const sv = { ...C }; delete sv.syms;
    Store.put("scalp", sv).then((ok) => { if (ok && !was) toast("🧪 Đã bật sàn thử cho “Bám xu hướng khung ngày” – bắt đầu từ lần đổi danh mục sáng kế tiếp, tiền thật vẫn tắt"); });
  }
  const VW = C.where === "vps", age = X.at ? (Date.now() - Date.parse(X.at + "Z")) / 1000 : null, FD = X.feeds || {}, fl = Object.values(FD);
  const nMk = fl.reduce((a, f) => a + (f.n || 0), 0), rate = fl.reduce((a, f) => a + (f.rate || 0), 0), anyLive0 = fl.some((f) => f.ws && f.last && (Date.parse((X.at || f.last) + "Z") - Date.parse(f.last + "Z")) / 1000 < 30);
  // 📶 Jason 19/12/2026 "nhấp nháy liên tục": trước đo tuổi luồng giá so với GIỜ MÁY ANH – bản lưu đọc qua bộ nhớ đệm có thể trễ 10–60 giây nên cứ vài lượt làm mới lại nhảy "Mất kết nối dữ liệu" ↔ "Đang chạy".
  //    Giờ: so với lúc máy chủ chụp bản lưu (X.at; bản lưu cũ thì đã có nhánh "Đang khởi động / chờ máy chủ" lo) + phải mất 2 lượt liền mới báo mất kết nối.
  const anyLive = anyLive0 || (window.__scFeedOk = window.__scFeedOk && (window.__scFeedMiss = (window.__scFeedMiss || 0) + 1) < 2); if (anyLive0) { window.__scFeedOk = true; window.__scFeedMiss = 0; }
  const st = !C.enabled ? ["Đang tắt", "", "Bật để bot quét mọi cặp spot & futures USDT, nghe sổ lệnh & khớp lệnh liên tục và tự đánh giá mỗi giây – chạy trên máy chủ kể cả khi anh tắt máy."]
    : VW && X.where === "vps" && age > 180 ? ["Máy chủ mất liên lạc", "sell", `máy chủ riêng im từ ${scDownHM(Date.parse(X.at + "Z"))} – bot không theo dõi giá, không đóng / mở lệnh. Khởi động lại VPS`]
    : VW && (X.where !== "vps" || age > 90) ? ["Đang chờ máy chủ riêng", "warn", "chưa nhận được tin từ máy chủ riêng trong 90 giây qua – kiểm tra chương trình trên VPS đang chạy và đã dán đúng khoá (xem Thiết lập → 🖥️ Máy chủ)"]
    : !X.at || age > 90 || !X.feeds || (X.where || "cf") !== (VW ? "vps" : "cf") ? ["Đang khởi động", "warn", "máy chủ đánh thức bot trong vòng 1 phút sau khi bật"]
    : !anyLive ? ["Mất kết nối dữ liệu", "sell", `đang thử nguồn khác${X.diag?.err?.length ? " · " + X.diag.err.slice(-2).join(" · ") : ""}`]
    : X.pause ? ["⏸ Tạm dừng", "warn", X.pause.why] : ["● Đang chạy", "buy", `đang quét ${nf(nMk, 0)} thị trường · ${nf(rate, 0)} tin nhắn/giây · cập nhật trang mỗi 3 giây`];
  const S = X.stats || {}, L50 = X.last50, ret = X.start ? (X.eq / X.start - 1) * 100 : null, dayP = X.day?.eq0 ? (X.eq / X.day.eq0 - 1) * 100 : null, N = X.cnt || {};
  const feeShare = S.gross > 0 ? S.fees / S.gross * 100 : null, nOpen = Object.keys(X.pos || {}).length;
  const feedTxt = (X.where === "vps" ? `<span>Chạy ở: <b>máy chủ riêng</b>${X.host ? ` (${esc(X.host)})` : ""}</span>` : "") + Object.entries(FD).map(([t, f]) => `<span>${t === "F" ? "Futures" : "Spot"}: <b>${esc(f.src || "—")}</b> · ${nf(f.n || 0, 0)} thị trường · ${nf(f.rate || 0, 0)} tin/giây ${f.ws ? `<i class="up">●</i>` : `<i class="down">●</i>`}</span>`).join("");
  const bn = X.bn ? `<span class="faint">Binance (thử lại mỗi giờ): futures ${esc(X.bn.futures || "—")} · spot ${esc(X.bn.spot || "—")}${X.bn.futures === "OK" ? "" : " – Binance futures đang chặn máy chủ Cloudflare nên futures dùng dữ liệu sàn khác (Bybit/OKX) cho cùng các coin; phí vẫn tính theo mức phí Binance anh nhập"}</span>` : "";
  const F0 = (window.__scF ||= "all");
  const rows = (X.radar || []).filter(([id, q]) => F0 === "all" || q.t === F0);
  const radar = rows.map(([id, x]) => { const v = SCV[x.v] || [x.v, ""], b = x.best;
    return `<tr><td class="l">${scK(id)} ${scCx(x)}<div class="sc-w faint">${esc(x.why || "")}</div></td><td class="lpx" data-lpx="${esc(id)}">${px(x.mid)}</td><td>${nf(x.spread, 2)}</td><td>${nf(x.vol, 2)}</td>
      <td><span class="scl-m" title="${esc(`dòng lệnh ${bps(x.tfi * 100, 0)}% · sổ lệnh ${bps(x.obi * 100, 0)}% · đà giá ${bps(x.mz * 100, 0)}%`)}"><i style="left:${((x.s + 1) / 2 * 100).toFixed(0)}%"></i></span> <small class="${x.side > 0 ? "up" : "down"}">${x.side > 0 ? "L" : "S"} ${nf(Math.abs(x.s), 2)}</small></td>
      <td title="${b && isNum(b.raw) ? esc(`ước lượng thô ${nf(b.raw, 2)} − 2,33 × sai số ${nf(b.se, 2)} = thận trọng ${nf(b.exp, 2)} bps`) : ""}">${b ? `${nf(b.exp, 2)} <small class="faint">${b.h}s</small>` : "—"}</td><td>${nf(x.cost, 2)}</td><td class="${b ? cls(b.net) : ""}"><b>${b ? bps(b.net, 2) : "—"}</b></td>
      <td><span class="pill ${v[1]}" title="${esc(x.why || "")}">${v[0]}</span></td></tr>`; }).join("");
  const frOf = (p) => (p.t === "F" ? C.fee_t : C.fee_ts);     // phí taker lúc thoát (%), để tính lời/lỗ đang mở sau phí
  const pxL = (v) => (isNum(v) && v > 0 && v < 1e15 ? px(v) : "—");
  const pos = Object.entries(X.pos || {}).map(([k, p]) => `<tr><td class="l">${p.strat === "hook" ? "🪝 " : ""}${scK(k)} <span class="${p.side > 0 ? "up" : "down"}">${p.side > 0 ? "Long" : "Short"}</span> <small>${p.how}</small></td><td>${px(p.e)}</td>
    <td class="lpx" data-lpx="${esc(k)}">${isNum(p.m) ? px(p.m) : "—"}</td><td data-lpnl="${esc(k)}" data-e="${p.e}" data-q="${p.q}" data-sd="${p.side}" data-f0="${p.fee || 0}" data-fr="${frOf(p)}" data-sl="${p.sl}" data-tp="${p.tp}" data-fund="${+p.fund || 0}"><b>—</b></td>
    <td class="down">${pxL(p.sl)}</td><td class="up">${pxL(p.tp)}</td><td data-lt0="${p.t0}" data-lh="${p.h}"><span class="sc-cd"><i></i></span><small>${nf(p.h, 0)}s</small></td><td>${usd2(p.q * p.e)}</td></tr>`).join("");
  // điện thoại: mỗi lệnh là 1 thẻ (không phải kéo ngang bảng)
  const posC = Object.entries(X.pos || {}).map(([k, p]) => `<div class="sc-pcard"><div class="r1"><span>${p.strat === "hook" ? "🪝 " : ""}${scK(k)} <span class="${p.side > 0 ? "up" : "down"}">${p.side > 0 ? "Long" : "Short"}</span> <small class="faint">${p.how} · ${usd2(p.q * p.e)}</small></span><b class="lpx" data-lpx="${esc(k)}">${isNum(p.m) ? px(p.m) : px(p.e)}</b></div>
    <div class="r2" data-lpnl="${esc(k)}" data-e="${p.e}" data-q="${p.q}" data-sd="${p.side}" data-f0="${p.fee || 0}" data-fr="${frOf(p)}" data-sl="${p.sl}" data-tp="${p.tp}" data-fund="${+p.fund || 0}"><b>—</b></div>
    <div class="r3"><small>vào <b>${px(p.e)}</b></small><small class="down">cắt lỗ ${pxL(p.sl)}</small><small class="up">chốt ${pxL(p.tp)}</small></div>
    <div class="r4" data-lt0="${p.t0}" data-lh="${p.h}"><span class="sc-cd"><i></i></span><small>${nf(p.h, 0)}s</small><small class="faint">giữ tối đa ${p.h >= 600 ? nf(p.h / 60, 0) + " phút" : nf(p.h, 0) + "s"}</small></div></div>`).join("");
  // 🪝 BẮT RÂU SẬP: lệnh chờ đang treo + kết quả + bằng chứng kiểm chứng
  const HK = X.hk || {}, HKS = X.hkStat, BS = X.byS || {}, bh = BS.hook, bsec = BS.sec;
  const hkRows = Object.entries(HK).map(([k, h]) => `<tr><td class="l">🪝 ${scK(k)} <span class="${h.side > 0 ? "up" : "down"}">${h.side > 0 ? "chờ Long" : "chờ Short"}</span></td><td class="${h.side > 0 ? "down" : "up"}">${h.side > 0 ? "−" : "+"}${nf(h.R / 100, 1)}% <small class="faint">z ${nf(h.z, 1)}</small></td>
    <td class="lpx" data-lpx="${esc(k)}">${px(h.c0)}</td><td>${h.lv.map((l) => `${l.f ? "✅" : "⏳"} ${px(l.px)} <small class="faint">(${l.d}×)</small>`).join("<br>")}</td><td data-lt0="${h.t0}" data-lh="${(h.exp - h.t0) / 1000}"><span class="sc-cd"><i></i></span><small></small></td></tr>`).join("");
  const sRow = (lab, b) => `<tr><td class="l">${lab}</td><td>${nf(b?.n || 0, 0)}</td><td>${b?.n ? nf(b.win / b.n * 100, 0) + "%" : "—"}</td><td class="${cls(b?.net)}">${b ? (b.net >= 0 ? "+" : "") + usd2(b.net) : "—"}</td><td class="${cls(b?.bps)}">${b?.n ? pctB(b.bps / b.n) : "—"}</td></tr>`;
  const hkLast = HKS?.last ? `<p class="faint" style="font-size:.75rem">${bi(`Cú sốc gần nhất: <b>${esc(HKS.last.k.split(":")[0])}</b> ${HKS.last.R > 0 ? "+" : ""}${nf(HKS.last.R / 100, 1)}% lúc ${hms(HKS.last.at)} (z ${nf(HKS.last.z, 1)}${HKS.last.vx ? `, khối lượng ${nf(HKS.last.vx, 1)}×` : ""}) – ${esc(HKS.last.why || "")}. Từ lúc máy chủ khởi động: ${nf(HKS.seen, 0)} cú sốc đủ lớn · ${nf(HKS.vol, 0)} đủ khối lượng · bỏ ${nf(HKS.f6 || 0, 0)} coin đang bơm/xả liên tục · bỏ ${nf(HKS.knife || 0, 0)} "dao rơi" · bỏ ${nf(HKS.r15 || 0, 0)} "xả sau bơm" · ${nf(HKS.placed, 0)} lần đặt lệnh chờ.`, `Latest shock: <b>${esc(HKS.last.k.split(":")[0])}</b> ${HKS.last.R > 0 ? "+" : ""}${nf(HKS.last.R / 100, 1)}% at ${hms(HKS.last.at)} (z ${nf(HKS.last.z, 1)}${HKS.last.vx ? `, volume ${nf(HKS.last.vx, 1)}×` : ""}) – ${esc(HKS.last.why || "")}. Since the server started: ${nf(HKS.seen, 0)} big-enough shocks · ${nf(HKS.vol, 0)} with enough volume · skipped ${nf(HKS.f6 || 0, 0)} pumping/dumping coins · ${nf(HKS.knife || 0, 0)} "falling knives" · ${nf(HKS.r15 || 0, 0)} "dumps after pumps" · ${nf(HKS.placed, 0)} times limit orders placed.`)}</p>` : `<p class="faint" style="font-size:.75rem">${bi(`Chưa có cú sốc nào đủ lớn từ lúc máy chủ khởi động – cú sốc ≥ ${nf(C.hk_r / 100, 1)}%/phút chỉ xảy ra vài lần mỗi ngày trên toàn thị trường, có ngày không có.`, `No big-enough shock since the server started – shocks ≥ ${nf(C.hk_r / 100, 1)}%/minute happen only a few times a day across the whole market, some days none.`)}</p>`;
  // 🧠 kinh nghiệm đang áp dụng: các quy tắc tự học / tự sửa và tình trạng ngay lúc này
  const GD = X.guard || {}, SHs = X.sh || {}, brain = X.brain;
  const lgFix = (X.log || []).filter((l) => /⛔|🔁|Hết giờ nghỉ|Sang ngày mới/.test(l.m)).slice(-4).reverse();
  const learnPanel = panel("🧠 Kinh nghiệm đang áp dụng – tự học & tự sửa", `<ul class="bot-rl">
      <li><b>Bộ nhớ học:</b> <span>${brain ? `${nf(brain.n || 0, 0)} mẫu trên ${nf(brain.coins || 0, 0)} coin, lưu lần cuối ${hms(brain.at)} – máy chủ khởi động lại vẫn nhớ.` : "chưa lưu lần nào."}</span></li>
      <li><b>Bằng chứng theo đợt 10 phút</b> <span>(sửa lỗi 25/10: 30 lệnh ảo thắng trong cùng một cú chạy từng được tính là 30 bằng chứng → bot vào ồ ạt rồi thua cả loạt khi thị trường đảo). Giờ</span> <b>${nf(SHs.ready || 0, 0)}</b> <span>loại tình huống đã đủ ${nf(C.sh_min, 0)} đợt, trong đó</span> <b class="${SHs.trusted ? "up" : ""}">${nf(SHs.trusted || 0, 0)}</b> <span>chứng minh có lời → chỉ các loại này được đánh thật.</span></li>
      <li><b>Rủi ro tương quan của danh mục:</b> <span>đang giữ ${nf(GD.L || 0, 0)} Long / ${nf(GD.S || 0, 0)} Short ≈</span> <b>${nf(GD.rq || 0, 1)}</b> <span>lệnh tương đương (tối đa ${nf(C.max_side, 0)}). Tính bằng √(Σ chiềuᵢ × chiềuⱼ × tương quanᵢⱼ) theo lợi suất 1 phút của 60 phút gần nhất: 3 coin cùng nhịp cùng Long = 3; 9 coin độc lập = 3; Long A + Short B cùng nhịp ≈ phòng hộ (chỉ tính một nửa vì lúc sập mạnh mọi thứ cùng rơi). ${nf(GD.ent5 || 0, 0)} lệnh mới trong 5 phút (tối đa ${nf(C.burst, 0)}).</span></li>
      <li><b>Cú sốc BTC ngược chiều lệnh đang giữ</b> <span>(BTC chạy ≥ ${nf(C.bx_z, 0)}× dao động & ≥ ${nf(C.bx_r, 0)} bps trong 60 giây): mỗi lần như vậy bot so "thoát ngay" với "giữ tiếp" trên lệnh ảo & lệnh thật. Kiểm chứng 01/2023–10/2026 (44 coin, hơn 6.600 cú sốc): sau cú sốc, coin chỉ chạy tiếp TB 0–3 bps và đa số lần bật lại → thoát ngay thường thiệt hơn giữ (mất thêm trượt giá) → mặc định GIỮ, chỉ tự chuyển sang thoát ngay nếu dữ liệu trực tiếp chứng minh ngược lại.</span> ${X.bx?.n ? `<span>${nf(X.bx.n, 0)} cú sốc · thoát ngay ${X.bx.mean >= 0 ? "hơn" : "kém"} giữ TB ${bps(X.bx.mean, 1)} bps (thận trọng ${bps(X.bx.lcb, 1)}) →</span> ` : `<span>chưa có cú sốc nào để đo →</span> `}${X.bx?.act ? `<span class="pill buy">đang áp dụng: thoát ngay</span>` : `<span class="pill">${C.bx_mode === "off" ? "đã tắt" : "chưa áp dụng – giữ như bình thường"}</span>`}${X.bx?.last ? ` <small class="faint">lần gần nhất ${hms(X.bx.last.at)}: BTC ${X.bx.last.r > 0 ? "+" : ""}${nf(X.bx.last.r, 0)} bps, ${nf(X.bx.last.real, 0)} lệnh thật / ${nf(X.bx.last.sh, 0)} lệnh ảo ngược hướng</small>` : ""}</li>
      <li><b>Cầu dao:</b> <span>6/8 lệnh gần nhất thua trong 2 giờ → nghỉ 60 phút; 50 lệnh gần nhất ròng âm → nghỉ 30 phút và nâng ngưỡng (hiện ×${nf(C.k + (X.kadd || 0), 1)} chi phí). Bắt râu sập trên sàn thử không dừng vì lỗ trong ngày hay hết tiền ảo.</span> ${X.pause ? `<span class="pill warn">Đang nghỉ: ${esc(X.pause.why)}</span>` : `<span class="pill buy">Đang chạy bình thường</span>`}</li>
      <li><b>Bắt râu sập</b> <span>có sổ riêng (khung 🪝) để so với lướt giây – phương pháp nào thua kéo dài sẽ hiện rõ ở đây thay vì lẫn vào tổng.</span></li></ul>
    ${lgFix.length ? `<p class="sbh">Lần tự sửa gần nhất</p><ul class="bot-rl">${lgFix.map((l) => `<li><small class="faint">${hms(l.t)}</small> ${esc(l.m)}</li>`).join("")}</ul>` : ""}`);  const learnPanelEN = panel("🧠 Lessons in use – self-learning & self-correcting", `<ul class="bot-rl">
      <li><b>Learning memory:</b> ${brain ? `${nf(brain.n || 0, 0)} samples on ${nf(brain.coins || 0, 0)} coins, last saved ${hms(brain.at)} – kept across server restarts.` : "not saved yet."}</li>
      <li><b>Evidence by 10-minute episodes</b> (fix of 25/10: 30 winning virtual trades in one single run used to count as 30 pieces of evidence → the bot piled in and lost the whole batch when the market turned). Now <b>${nf(SHs.ready || 0, 0)}</b> situation types have ${nf(C.sh_min, 0)} episodes, of which <b class="${SHs.trusted ? "up" : ""}">${nf(SHs.trusted || 0, 0)}</b> proved profitable → only these are traded for real.</li>
      <li><b>Portfolio correlation risk:</b> holding ${nf(GD.L || 0, 0)} Long / ${nf(GD.S || 0, 0)} Short ≈ <b>${nf(GD.rq || 0, 1)}</b> equivalent trades (max ${nf(C.max_side, 0)}). Computed as √(Σ sideᵢ × sideⱼ × correlationᵢⱼ) on 1-minute returns over the last 60 minutes: 3 coins moving together, all Long = 3; 9 independent coins = 3; Long A + Short B moving together ≈ a hedge (counted at half, because in a crash everything falls together). ${nf(GD.ent5 || 0, 0)} new trades in 5 minutes (max ${nf(C.burst, 0)}).</li>
      <li><b>BTC shock against an open trade</b> (BTC moves ≥ ${nf(C.bx_z, 0)}× its volatility & ≥ ${nf(C.bx_r, 0)} bps within 60 seconds): each time, the bot compares "exit now" with "keep holding" on virtual & live trades. Tested 01/2023–10/2026 (44 coins, 6,600+ shocks): after the shock coins continue only 0–3 bps on average and mostly bounce → exiting at once usually costs more than holding (extra slippage) → default HOLD, switching to exit-now only if live data proves otherwise. ${X.bx?.n ? `${nf(X.bx.n, 0)} shocks · exit-now ${X.bx.mean >= 0 ? "beats" : "trails"} holding by ${bps(X.bx.mean, 1)} bps on average (conservative ${bps(X.bx.lcb, 1)}) → ` : "no shock to measure yet → "}${X.bx?.act ? `<span class="pill buy">in use: exit now</span>` : `<span class="pill">${C.bx_mode === "off" ? "turned off" : "not applied – holding as usual"}</span>`}${X.bx?.last ? ` <small class="faint">last at ${hms(X.bx.last.at)}: BTC ${X.bx.last.r > 0 ? "+" : ""}${nf(X.bx.last.r, 0)} bps, ${nf(X.bx.last.real, 0)} live / ${nf(X.bx.last.sh, 0)} virtual trades against it</small>` : ""}</li>
      <li><b>Circuit breakers:</b> 6 of the last 8 trades lost within 2 hours → pause 60 minutes; last 50 trades net negative → pause 30 minutes and raise the bar (now ×${nf(C.k + (X.kadd || 0), 1)} cost). Paper Wick Catcher never stops for a daily loss or for running out of paper money. ${X.pause ? `<span class="pill warn">Paused: ${esc(X.pause.why)}</span>` : `<span class="pill buy">Running normally</span>`}</li>
      <li><b>Wick Catcher</b> keeps its own book (🪝 tab) so it can be compared with scalping – a method that keeps losing shows up clearly instead of hiding in the total.</li></ul>
    ${lgFix.length ? `<p class="sbh">Latest self-corrections</p><ul class="bot-rl">${lgFix.map((l) => `<li><small class="faint">${hms(l.t)}</small> ${esc(l.m)}</li>`).join("")}</ul>` : ""}`);

  // 💵 tài khoản Binance thật (máy chủ riêng gửi kèm trạng thái)
  const LV = X.live, lvSt = LV?.st || {};
  // ✋ lệnh tay (anh tự mở trên Binance, máy chủ dựng lại từ sổ khớp lệnh) = lệnh của tài khoản → cộng vào mọi thống kê hiển thị (không đụng giới hạn lỗ/ngày của bot trên máy chủ)
  const LVE0 = LV?.env || C.lv_env || "demo", LVM0 = (LV?.mh || []).filter((h) => (h.env || "live") === LVE0), LVH0 = [...(LV?.hist || []).filter((h) => (h.env || "demo") === LVE0), ...LVM0];
  const mSum = (A) => A.reduce((T, h) => { T.n++; T.pnl += h.pnl || 0; T.fees += h.fee || 0; if (h.pnl > 0) T.win++; return T; }, { n: 0, pnl: 0, win: 0, fees: 0 }), mAdd = (T, M) => (T ? { ...T, n: T.n + M.n, pnl: T.pnl + M.pnl, win: T.win + M.win, fees: T.fees + M.fees } : null);
  const LVT0 = mAdd(LV?.totE?.[LVE0], mSum(LVM0)) || LVH0.reduce((T, h) => { T.n++; T.pnl += h.pnl || 0; T.fees += h.fee || 0; if (h.pnl > 0) T.win++; return T; }, { n: 0, pnl: 0, win: 0, fees: 0 });
  // hôm nay = cộng lời/lỗ các lệnh ĐÃ ĐÓNG hôm nay (giờ VN) của đúng tài khoản này – lấy thẳng từ danh sách lệnh nên luôn khớp bảng bên dưới
  const LVD0 = LVH0.filter((h) => vnDayOf(h.t2) === vnToday()).reduce((a, h) => a + (h.pnl || 0), 0);
  const lvPanel = !C.lv_on && !LV?.ev?.length && !LV?.hist?.length ? "" : panel(bi(`Trạng thái tài khoản ${LV?.env === "live" ? "thật" : "Demo"}`, `Account status – ${LV?.env === "live" ? "live" : "Demo"}`), !LV ? `<p class="muted">Máy chủ riêng chưa gửi trạng thái tài khoản – chạy ${SRV("")} để cập nhật, rồi ${SRV(" --binance")} để cài khoá.</p>` : `
    <p style="margin-top:0">${LV.ready && lvSt.ok && !LV.halt ? `<span class="pill buy">Sẵn sàng</span>` : `<span class="pill warn">Chưa chạy</span>`} ${LV.env === "live" ? `<span class="pill sell">TIỀN THẬT</span>` : `<span class="pill">Demo</span>`}
      ${lvSt.bal != null ? `<span>Số dư futures</span> <b>${usd2(lvSt.bal)}</b> <span>(khả dụng ${usd2(lvSt.avail)})</span> · ` : ""}<span>vốn tối đa bot dùng</span> <b>${C.lv_all && LV.env === "live" ? "toàn bộ số dư" : usd(C.lv_cap)}</b>${LV.size && LV.env === "live" ? ` <span>(tính cỡ lệnh theo ${usd2(LV.size.base)})</span>` : ""} · <span>hôm nay</span> <b class="${cls(LVD0)}">${usd2s(LVD0)}</b> · <span>tổng ${LVE0 === "live" ? "tiền thật" : "Demo"}</span> <b class="${cls(LVT0.pnl)}">${usd2s(LVT0.pnl)}</b> <span>(${nf(LVT0.n, 0)} lệnh, thắng ${LVT0.n ? nf(LVT0.win / LVT0.n * 100, 0) : 0}%)</span></p>
    ${LV.size && LV.env === "live" ? `<p class="faint">📏 ${{ pct: `Cỡ lệnh chuẩn: ${C.hk_size}% vốn mỗi lần bắt (chia các mức chờ) + ${C.hk_mkS}% mua ngay.`, min3: "Vốn vừa: đủ mua ngay + 2 mức chờ, mỗi mức cỡ tối thiểu của sàn (~5,5 USDT). Từ ~275 USDT tự chạy lại theo %.", min2: "Vốn nhỏ: mỗi lần bắt giữ 2 mức tốt nhất (mua ngay nếu đủ điều kiện, rồi mức chờ sâu), cỡ tối thiểu ~5,5 USDT. Từ ~66 USDT đủ cả 3 mức.", min1: "Vốn nhỏ: mỗi lần bắt chỉ giữ 1 mức tốt nhất – mua ngay nếu đủ điều kiện, không thì lệnh chờ sâu nhất – cỡ tối thiểu ~5,5 USDT. Từ ~44 USDT giữ 2 mức, ~66 USDT đủ 3 mức, ~275 USDT chạy lại theo %." }[LV.size.mode] || ""} Cỡ lệnh tính theo số dư futures (không vượt Vốn tối đa) – lời thì tự tăng, lỗ thì tự nhỏ lại.</p>` : ""}
    ${!LV.ready ? `<p class="faint">${!C.lv_on ? "Đang tắt." : LV.env === "live" && !C.lv_live_ok ? "Chưa xác nhận chuyển sang tiền thật." : "Bot đang tắt."}</p>` : ""}${lvSt.why ? `<p class="${lvSt.ok ? "faint" : "warn"}">⚠️ ${esc(lvSt.why)}</p>` : ""}${lvSt.restr ? `<p class="faint">Quyền khoá API: rút tiền ${lvSt.restr.withdraw ? "<b class='down'>BẬT</b>" : "tắt ✓"} · futures ${lvSt.restr.futures ? "bật ✓" : "tắt"} · giới hạn IP ${lvSt.restr.ip ? "có ✓" : "chưa"}</p>` : ""}
    ${LV.halt ? `<p class="warn">⛔ ${esc(LV.halt)} <button class="btn" id="lvRes">▶ Chạy lại</button></p>` : ""}
    ${(() => { const nO = (LV.ev || []).length + (LV.qp?.open?.length || 0) + (LV.swp?.open?.length || 0) + (LV.man && (LV.man.env || LV.env) === LV.env ? (LV.man.pos || []).filter((p) => !p.bot && +p.amt).length + (LV.man.pend?.length || 0) : 0);      // cùng cách đếm với số trên tab Lệnh (bot + định lượng + Short bơm + lệnh tay)
      return `<p class="sc-goord"><span>${bi(`${nO} lệnh đang mở · ${LVH0.length} đã đóng – xem ở Bot Phản Xạ › Lệnh`, `${nO} open · ${LVH0.length} closed – see Reflex Bot › Trades`)}</span>`; })()}<a class="btn sm" href="#/bot/scalp" data-sctab-go="ord">${bi("Lệnh →", "Trades →")}</a></p>
    <details class="sc-dt"><summary>Sự kiện tài khoản</summary><ul class="bot-rl">${(LV.log || []).slice().reverse().map((l) => `<li><small class="faint">${hms(l.t)}</small> ${esc(l.m)}</li>`).join("")}</ul></details>`, LV?.env === "live" ? "tiền thật" : "tiền ảo");
  const hkPanel = panel("🪝 Bắt râu sập – phương pháp mới đã kiểm chứng", `<p style="margin-top:0">${C.hk_on !== false ? `<span class="pill buy">${bi("Đang bật", "On")}</span>` : `<span class="pill">${bi("Đang tắt", "Off")}</span>`} ${bi(`<span>Khi một coin futures</span> <b>sập (hoặc vọt) ≥ ${nf(C.hk_r / 100, 1)}% trong 1 phút</b> <span>với khối lượng ≥ ${nf(C.hk_v, 0)}× bình thường (thường là quét thanh lý), bot đặt 2 lệnh chờ ngược chiều</span> <b>sâu thêm ${nf(C.hk_d1, 1)}× và ${nf(C.hk_d2, 1)}× cú sốc</b><span>, chờ tối đa ${nf(C.hk_w, 0)} phút; khớp thì giữ ${nf(C.hk_h, 0)} phút rồi đóng${+C.hk_tra > 0 ? ` (đã lời ≥ ${nf(C.hk_tra / 100, 1)}% thì đóng sớm khi giá trả lại ${nf((C.hk_trg ?? 100) / 100, 1)}% từ đỉnh lời${C.hk_trm !== 0 ? ", xét lúc nến phút đóng" : ""}${C.hk_sTr ? "" : "; riêng Short giữ đủ giờ"})` : ""}. Mỗi lần bắt dùng ${nf(C.hk_size, 1)}% tài sản${+C.hk_sSz < 100 ? ` (Short bằng ${nf(C.hk_sSz ?? 50, 0)}% cỡ này)` : ""}, cắt lỗ thảm hoạ ${C.hk_stop ? nf(C.hk_stop, 0) + "%" : "tắt"}.</span>${C.hk_mkS > 0 && C.hk_mk !== false ? ` <span>Riêng cú</span> <b>sập đến khi 15 phút trước giá đã giảm ≥ ${nf((C.hk_mk15 ?? 300) / 100, 1)}%</b> <span>(tháo chạy): bot</span> <b>mua ngay ${nf(C.hk_mkS ?? 2, 1)}% tài sản</b> <span>bằng lệnh thị trường, không chờ giá xuống sâu.</span>` : ""}`, `When a futures coin <b>crashes (or spikes) ≥ ${nf(C.hk_r / 100, 1)}% within 1 minute</b> on volume ≥ ${nf(C.hk_v, 0)}× normal (usually a liquidation sweep), the bot places 2 opposite limit orders <b>a further ${nf(C.hk_d1, 1)}× and ${nf(C.hk_d2, 1)}× the shock away</b>, waits up to ${nf(C.hk_w, 0)} minutes; if filled it holds ${nf(C.hk_h, 0)} minutes then closes${+C.hk_tra > 0 ? ` (once up ≥ ${nf(C.hk_tra / 100, 1)}% it closes early on a ${nf((C.hk_trg ?? 100) / 100, 1)}% giveback from the peak${C.hk_sTr ? "" : "; shorts hold the full time"})` : ""}. Each catch uses ${nf(C.hk_size, 1)}% of equity${+C.hk_sSz < 100 ? ` (shorts at ${nf(C.hk_sSz ?? 50, 0)}% of that)` : ""}, disaster stop ${C.hk_stop ? nf(C.hk_stop, 0) + "%" : "off"}.${C.hk_mkS > 0 && C.hk_mk !== false ? ` For crashes that come after a ≥ ${nf((C.hk_mk15 ?? 300) / 100, 1)}% drop over the prior 15 minutes (capitulation), the bot <b>buys ${nf(C.hk_mkS ?? 2, 1)}% of equity immediately</b> at market instead of waiting.` : ""}`)}</p>
    ${hkLast}
    <div class="tw"><table><thead><tr><th class="l">Phương pháp</th><th>Lệnh</th><th>Thắng</th><th>Ròng (USDT)</th><th>TB / lệnh (%)</th></tr></thead><tbody>${sRow("🪝 Bắt râu sập", bh)}${sRow("⚡ Lướt giây (tín hiệu sổ lệnh)", bsec)}</tbody></table></div>
    <details class="sc-dt"><summary>Bằng chứng: kiểm chứng trên dữ liệu Binance trước khi đưa vào bot</summary><ul class="bot-rl">
      <li><b>Dữ liệu:</b> <span>nến 1 phút của toàn bộ ~900 hợp đồng futures USDT trên Binance, 01/07 – 24/10/2026. Chỉ tính coin đủ khối lượng ở đúng thời điểm (không chọn coin "sống sót" như hôm nay); lệnh chờ chỉ được tính là khớp khi giá xuyên qua thêm 0,05%; thoát lệnh trừ phí taker + trượt giá 0,1%.</span></li>
      <li><b>Cấu hình mặc định</b> <span>(sốc ≥ 3%, z ≥ 4, chờ sâu thêm 1,5× và 2×, giữ 60 phút): trung bình mỗi lệnh</span> <b>+170 / +208 bps</b> <span>(tháng 7–9, dùng để chọn tham số) và</span> <b>+253 / +342 bps</b> <span>(tháng 10, ngoài mẫu), thắng 63–68%.</span></li>
      <li><b>Kiểm chứng dài hơn (01/2025 – 10/2026, ~900 mã, 45.800 cú sốc) – kém hơn nhiều:</b> <span>không lọc, TB chỉ +26 / +57 bps mỗi lệnh và</span> <b>lỗ cả nửa cuối 2025</b> <span>(−126 bps/lệnh); tháng 7–10/2026 là giai đoạn đẹp nhất. Sau lỗ 27/10 (Q, BULLA bắt 2–3 lần liền khi coin đang sập tiếp), bot thêm 2 bộ lọc:</span> <b>bỏ coin đã có cú sốc khác trong 6 giờ</b> <span>và</span> <b>bỏ "dao rơi" (4 giờ qua đã đi ngược lệnh > 10%)</b><span>. Có lọc: TB +91 / +148 bps, thắng 64–67%, lệnh tệ nhất nhỏ hơn; theo nửa năm −72 / +68 / +76 / +237 bps – vẫn có giai đoạn lỗ.</span></li>
      <li><b>Vòng 5 (27/10, cùng dữ liệu 01/2025 – 10/2026, có tính giới hạn tối đa ${nf(C.hk_max, 0)} lần bắt mở cùng lúc):</b> <span>3 điều chỉnh, chọn trên 2025 rồi kiểm lại trên 2026, vùng tham số lân cận đều cho kết quả tương tự (không phải "trúng số" 1 con số):</span>
        <span>(1) <b>chờ khớp tối đa 8 phút thay vì 15</b> – lệnh khớp muộn ở phút 8–15 lỗ TB −105 bps, âm cả 4 nửa năm (giá trôi mãi = dao rơi); khớp ngay trong phút đầu TB +346 bps, thắng 80%;</span>
        <span>(2) <b>khối lượng ≥ 8× bình thường</b> (cũ 3×) – cú sốc khối lượng thấp TB chỉ +23 bps;</span>
        <span>(3) <b>bỏ "xả sau bơm"</b> – 15 phút trước cú sốc giá vừa chạy cùng hướng lệnh > 1% (vd. vừa bơm rồi sập): TB −56 bps, thua 3/4 nửa năm.</span>
        <span>Kết quả 22 tháng, 5% tài sản mỗi lần: lợi nhuận</span> <b>+23% → +51%</b><span>, sụt tối đa</span> <b>−20% → −9%</b><span>, ngày tệ nhất −7,1% → −4,3%; mỗi lệnh TB +113 → +235 bps, thắng 65% → 72% (riêng 2026, ngoài mẫu: 75%); nửa đầu 2025 (giai đoạn xấu nhất) từ −16% về gần hoà.</span>
        <span><b>Phí funding</b> (kiểm 2.835 lệnh với funding thật từng kỳ của Binance): 26% số lệnh giữ vắt qua giờ chốt funding, nhưng trung bình chỉ −0,6 bps/lệnh – không đổi kết luận (+226 → +225 bps, thắng 72%). Đuôi xấu: 0,6% số lệnh mất 0,5–2% vì funding, gần như toàn Short coin đang bị ép giá → bot bỏ lệnh sẽ phải trả funding ≥ ${nf((C.hk_fund ?? 50) / 100, 2)}%. Sàn thử trừ/cộng funding đúng giờ chốt; tài khoản Binance lấy lời lỗ, phí và funding thật từ sổ thu chi của sàn.</span>
        <span>Đã thử và KHÔNG dùng: chốt lời sớm bằng lệnh chờ (thắng tới 85% nhưng lời mỗi lệnh giảm mạnh, tổng kém hơn), thoát sớm khi đang lỗ, cắt lỗ chặt 5–25% (đều làm giảm lợi nhuận), giữ lâu hơn 60 phút, đặt sâu hơn 2×.</span>
        <span>Điều đáng biết: lời lớn nhất đến khi <b>cả thị trường cùng sập</b> (BTC giảm ≥ 0,5%/giờ hoặc nhiều coin cùng sốc): TB +410–490 bps/lệnh, thắng 84–89%; cú sốc riêng lẻ của 1 coin chỉ +44 bps, thắng 61%. Lệnh Short (bán cú vọt) yếu hơn Long nhiều (sau lọc: +106 vs +330 bps/lệnh) nhưng vẫn dương.</span></li>
      <li><b>Rủi ro thật:</b> <span>lệnh tệ nhất −94% (coin sập luôn không hồi) → mỗi lần chỉ dùng 5% tài sản và có cắt lỗ thảm hoạ. Lời dồn vào vài ngày cả thị trường sập mạnh; nhiều ngày không có lệnh nào; có tháng lỗ (tháng 7), tháng 8 lời rất lớn, tháng 9 gần hoà. Đây là kết quả quá khứ trên sàn thử – không bảo đảm tương lai.</span></li>
      <li><b>Đã thử và loại</b> <span>(không thắng nổi phí ngoài mẫu): đánh theo cú sốc, phá đỉnh/đáy 2 giờ kèm khối lượng, BTC dẫn – coin chạy theo, đảo chiều / đà chéo mỗi giờ, ăn funding quanh giờ chốt (giá luôn chạy ngược bù lại funding).</span></li></ul></details>`, bh?.n ? bi(`${bh.n} lệnh`, `${bh.n} trades`) : bi("chờ cú sốc", "waiting for a shock"));
  const ords = Object.entries(X.ord || {}).map(([k, o]) => `<li>${scK(k)} ${o.side > 0 ? "mua" : "bán"} maker ở ${px(o.px)} – còn ${nf(Math.max(0, o.queue), 4)} hàng chờ phía trước</li>`).join("");
  const HS = X.HS || [2, 5, 15, 30, 60, 120, 180, 240, 300, 450, 600, 900], BW = X.BW || 0.15, LK = Object.keys(X.LP || {}).filter((k) => k.length === 4);
  const GS = [...new Set(LK.map((k) => k.slice(0, 2)))].sort(), Gb = GS.includes(window.__scG) ? window.__scG : GS[0];
  const CX = (X.CTX || ["T+", "T-", "0+", "0-", "N+", "N-"]).filter((c) => LK.includes(Gb + c)), Cx = CX.includes(window.__scC) ? window.__scC : CX[0], G0 = Gb && Cx ? Gb + Cx : null;
  const learn = G0 && X.LP[G0] ? `<div class="bseg sc-gs">${GS.map((g) => `<button type="button" data-scg="${g}" class="${g === Gb ? "on" : ""}">${g[0] === "F" ? "Futures" : "Spot"} ${g[1]}</button>`).join("")}</div>
    <div class="bseg sc-gs">${CX.map((c) => `<button type="button" data-scc="${c}" class="${c === Cx ? "on" : ""}">${scC(c)}</button>`).join("")}</div><p class="sbh">${scG(Gb, X.TIERS)} · ${scC(Cx)}</p>
    <div class="tw"><table class="scl-t"><thead><tr><th class="l">Độ mạnh tín hiệu</th>${HS.map((h) => `<th>+${h}s</th>`).join("")}</tr></thead><tbody>${X.LP[G0].map((row, b) => `<tr><td class="l">${nf(b * BW, 2)}–${b === row.length ? "1" : b === 5 ? "1" : nf((b + 1) * BW, 2)}</td>${row.map(([n, m, sd]) => `<td class="${n >= C.min_n && m > 0.15 ? "up" : n < C.min_n ? "faint" : m < 0 ? "down" : ""}" title="${nf(n, 0)} mẫu · độ lệch ${nf(sd, 2)}">${n ? `${bps(m, 3)} <small class="faint">${n >= 1e6 ? nf(n / 1e6, 1) + "M" : n >= 1000 ? nf(n / 1000, 0) + "k" : n}</small>` : "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="muted">Chưa có mẫu.</p>`;
  const BY = X.by || {}, byRow = (t, nm) => { const b = BY[t] || {}; return `<tr><td class="l"><b>${nm}</b></td><td>${nf(b.n || 0, 0)}</td><td>${b.n ? nf(b.win / b.n * 100, 0) + "%" : "—"}</td><td class="${cls(b.net)}">${isNum(b.net) ? (b.net >= 0 ? "+" : "") + usd2(b.net) : "—"}</td><td class="down">${isNum(b.fees) ? usd2(b.fees) : "—"}</td></tr>`; };
  const trs = (X.trades || []).slice().reverse().map((t) => `<tr><td class="l"><small>${hms(t.t1)}</small></td><td class="l">${t.strat === "hook" ? "🪝 " : ""}${scK(t.k)} <span class="${t.side > 0 ? "up" : "down"}">${t.side > 0 ? "L" : "S"}</span> <small>${t.how}</small></td><td>${px(t.e)} → ${px(t.x)}</td><td>${nf(t.hold, 1)}s</td><td class="${cls(t.gross)}">${bps(t.gross, 2)}</td><td class="down">−${nf(t.fee, 2)}</td><td class="${cls(t.net)}"><b>${bps(t.net, 2)}</b></td><td class="${cls(t.usd)}">${t.usd >= 0 ? "+" : ""}${nf(t.usd, 3)}</td><td><small>${{ TP: "chốt lời", SL: "cắt lỗ", TIME: "hết thời gian giữ", "TIME+": "hết giờ (đã giữ thêm)", REV: "tín hiệu đảo chiều – thoát sớm", BTC: "BTC sốc ngược chiều – thoát ngay", STALE: "mất dữ liệu" }[t.why] || t.why}</small></td></tr>`).join("");
  const AT = X.trades || [], agg = (xs) => { const n = xs.length, f = (k) => xs.reduce((a, t) => a + (t[k] || 0), 0) / n; return { n, exp: f("exp"), gross: f("gross"), fee: f("fee"), net: f("net"), win: xs.filter((t) => t.net > 0).length / n * 100, hold: f("hold") }; };
  const aRow = (lbl, xs) => { const a = agg(xs); return `<tr><td class="l">${lbl}</td><td>${a.n}</td><td>${bps(a.exp, 2)}</td><td class="${cls(a.gross)}">${bps(a.gross, 2)}</td><td class="${a.gross < a.exp - 1 ? "down" : ""}">${bps(a.gross - a.exp, 2)}</td><td class="down">−${nf(a.fee, 2)}</td><td class="${cls(a.net)}"><b>${bps(a.net, 2)}</b></td><td>${nf(a.win, 0)}%</td><td>${nf(a.hold, 0)}s</td></tr>`; };
  const grp = (key, lab) => { const G = {}; AT.forEach((t) => (G[t[key] ?? "?"] ||= []).push(t)); return Object.entries(G).sort((a, b) => b[1].length - a[1].length).map(([k, xs]) => aRow(lab(k), xs)).join(""); };
  const audit = AT.length ? `<div class="tw"><table><thead><tr><th class="l">Nhóm</th><th>Lệnh</th><th title="bps, đã trừ sai số – lúc vào lệnh">Kỳ vọng</th><th title="bps, trước phí">Gộp thực</th><th title="Gộp thực − kỳ vọng">Lệch</th><th>Phí</th><th>Ròng (bps)</th><th>Thắng</th><th>Giữ TB</th></tr></thead><tbody>
      ${aRow("<b>Tất cả</b>", AT)}<tr><td class="l sbh" colspan="9">Theo lý do thoát</td></tr>${grp("why", (k) => ({ TP: "chốt lời", SL: "cắt lỗ", TIME: "hết thời gian giữ", "TIME+": "hết giờ (đã giữ thêm)", REV: "tín hiệu đảo chiều – thoát sớm", STALE: "mất dữ liệu" }[k] || k))}
      <tr><td class="l sbh" colspan="9">Theo thời gian giữ dự kiến</td></tr>${grp("h", (k) => (k === "?" ? "(lệnh cũ)" : `${k}s`))}<tr><td class="l sbh" colspan="9">Theo vùng giá (SMC)</td></tr>${grp("zone", (k) => (k === "?" ? "(lệnh cũ / chưa rõ)" : ZONE_TXT[k] || k))}<tr><td class="l sbh" colspan="9">Theo bối cảnh</td></tr>${grp("ctx", (k) => (k === "?" ? "(lệnh cũ)" : scC(k)))}<tr><td class="l sbh" colspan="9">Theo loại</td></tr>${grp("t", (k) => (k === "F" ? "Futures" : "Spot"))}</tbody></table></div>
      <p class="faint" style="font-size:.75rem">Nếu "gộp thực" thấp hơn "kỳ vọng" một cách đều đặn, bộ học đang tự tin quá mức – bot cần thận trọng hơn. Nếu gộp thực ≈ kỳ vọng mà ròng vẫn âm, thì phí + chênh lệch quá lớn so với biên lời.</p>` : `<p class="muted">Chưa có lệnh để kiểm tra.</p>`;
  // ================================================================ GIAO DIỆN THEO TAB (A) – mỗi tab gọn, phần giải thích dài nằm trong nút ⓘ
  // Thứ tự tab theo cách dùng: tổng quan → TIỀN THẬT (quan trọng nhất) → các phương pháp (sàn thử) → theo dõi & học → thiết lập.
  // 🧪 Thử nghiệm gộp 2 nhóm phương pháp chạy song song trên sàn thử (giữ nhiều ngày + 📐 6 phương pháp định lượng), chọn bằng nút con.
  // 5 tab: Tổng quan · Binance (tiền thật) · 🎯 Phương pháp (nút con: Bắt râu sập / Lướt giây / Giữ nhiều ngày / Định lượng) · 📜 Nhật ký (Sự kiện / Học & kiểm chứng) · Thiết lập
  // 11/2026: tab = CHỨC NĂNG; sàn thử / Binance là BỘ LỌC (công tắc trên đầu Tổng quan & Lệnh), không còn tab "Binance thật" riêng.
  const METH = window.__scMode === "meth";      // 🎯 trang Phương pháp riêng (#/bot/methods, Jason 19/12/2026 "bỏ hẳn cái phương pháp ra đây") – Bot Phản Xạ không còn tab Phương pháp
  const TABS = [["ov", bi("Tổng quan", "Overview")], ["ord", bi("Lệnh", "Trades")], ...(METH ? [["pm", bi("Phương pháp", "Methods")]] : []), ["log", bi("Hoạt động", "Activity")], ["set", bi("Thiết lập", "Settings")]];      // 11/2026: Lệnh lên thứ 2 (dùng nhiều nhất); "Nhật ký" → "Hoạt động" (sự kiện bot) cho khỏi lẫn với Sổ lệnh
  const ENV = (window.__scEnv ?? (C.lv_on ? "live" : "paper")) === "live" ? "live" : "paper"; window.__scEnv = ENV;      // mở app: có tài khoản Binance thì luôn xem Binance trước; chọn tay giữ trong phiên
  let TOP = METH ? "pm" : scNormTab(window.__scTab ?? lsGet("sctab", "ov")); if (!TABS.some(([k]) => k === TOP)) TOP = "ov"; window.__scTab = TOP; if (window.__scNavT !== TOP) { window.__scNavT = TOP; setTimeout(() => { try { cusDraw(); } catch (e) { /* bỏ qua */ } }, 0); }      // thanh dưới: nút lối tắt trỏ đúng tab con này sáng lên ngay lần vào đầu
  const PMS0 = window.__scPm ?? lsGet("scpm", "lab"), PMS = PMS0 === "hook" ? "hook" : PMS0 === "sec" ? "sec" : PMS0 === "cand" ? "cand" : PMS0 === "perf" ? "perf" : "lab", LOGS = (window.__scLog ?? lsGet("sclog", "ev")) === "learn" ? "learn" : "ev";
  const TB = TOP === "pm" ? PMS : TOP === "log" ? LOGS : TOP;
  let LB = null;      // 🧪 bảng thử nghiệm: danh sách phương pháp (để các nút / kéo-thả bên dưới dùng)
  const POS = Object.entries(X.pos || {}), posH = POS.filter(([, p]) => p.strat === "hook"), posS = POS.filter(([, p]) => p.strat !== "hook");
  const SWX = X.sw || null, swPos = SWX ? ["list", "pump"].reduce((a, k) => a + (SWX[k]?.pos?.length || 0), 0) : 0;
  const QX = X.q || null, QK = ["ou", "rsi2", "fund", "orb", "vwap", "liq"], qPos = QX ? QK.reduce((a, k) => a + (QX[k]?.pos?.length || 0), 0) : 0;
  const nHook = Object.keys(HK).length + posH.length;
  // 🛡️ nhãn "lưới an toàn" cạnh mức Cắt lỗ của lệnh tay: đúng lệnh cắt lỗ máy chủ tự đặt (tuỳ chọn lv_msl) và anh chưa sửa
  const mslTag = (sym, sl) => { const r = LV?.man?.msl?.p?.[sym]; return r?.st === "set" && r.px > 0 && sl > 0 && Math.abs(sl / r.px - 1) < 1e-6 ? ` <small class="faint" title="${bi("Máy chủ tự đặt vì lệnh mở hơn 60 giây chưa có cắt lỗ (Thiết lập → 🛡️ Lưới an toàn lệnh tay). Anh sửa / huỷ như cắt lỗ thường – bot không đặt lại.", "Placed by your server because the trade had no stop after 60 s (Settings → 🛡️ Safety net). Edit / cancel it like any stop – it won't be re-placed.")}">🛡️ ${bi("lưới an toàn", "safety net")}</small>` : ""; };
  const MAN = scManual(LV), nLive = (LV?.ev || []).length + (LV?.qp?.open?.length || 0) + (LV?.swp?.open?.length || 0) + MAN.L.length + (LV?.man?.pend?.length || 0), nPaper = nHook + posS.length + swPos + qPos;
  const badge = { ord: nLive + nPaper };      // số lệnh đang mở của CẢ 2 sàn – không đổi khi bấm công tắc sàn (từng sàn: số trên nút Binance / Sàn thử)
  const tabBar = `<nav class="sc-tabs" role="tablist" aria-label="${bi("Các phần của bot", "Bot sections")}">${TABS.map(([k, t, sep]) => `<button type="button" role="tab" aria-selected="${k === TOP}" data-sctab="${k}" class="${k === TOP ? "on" : ""}">${t}${badge[k] ? `<i class="sc-bdg">${badge[k]}</i>` : ""}</button>${sep ? '<i class="sc-tsep" aria-hidden="true"></i>' : ""}`).join("")}</nav>`;
  const cnt = (n) => (n ? ` <i class="sc-bdg">${n}</i>` : "");
  const subSeg = TOP === "pm" ? `<div class="sc-sub2" role="tablist" aria-label="Phương pháp">${[["lab", `Tất cả · bật/tắt${cnt(nHook + posS.length + swPos + qPos)}`, bi("mọi kiểu chơi · Binance & sàn thử", "every method · Binance & paper")], ["perf", bi("Lời/lỗ từng phương pháp", "P/L per method"), bi("tiền thật & sàn thử · bật/tắt tại chỗ", "real & paper · switch here")], ["hook", `Bắt râu sập${cnt(nHook)}`, "chi tiết · lệnh chờ · kiểm chứng"], ["sec", `Lướt giây${cnt(posS.length)}`, "chi tiết · lệnh đang mở"], ["cand", `${bi("Ứng viên mới", "New candidates")}${cnt(labUnseen(LABD).length)}`, bi("tự tìm mỗi 4 ngày · đã kiểm chứng", "found every 4 days · back-tested")]].map(([k, t, s]) => `<button type="button" role="tab" data-scpm="${k}" class="${PMS === k ? "on" : ""}" aria-selected="${PMS === k}"><span>${t}</span><small>${s}</small></button>`).join("")}</div>`
    : TOP === "log" ? `<div class="sc-sub2" role="tablist" aria-label="Hoạt động">${[["ev", "Sự kiện", "mọi việc bot làm"], ["learn", "Học & kiểm chứng", "bot học được gì"]].map(([k, t, s]) => `<button type="button" role="tab" data-sclog="${k}" class="${LOGS === k ? "on" : ""}" aria-selected="${LOGS === k}"><span>${t}</span><small>${s}</small></button>`).join("")}</div>` : "";
  const info = (html, lab = "ⓘ Giải thích") => `<details class="sc-i"><summary>${lab}</summary><div class="sc-ib">${html}</div></details>`;
  const empty = (t) => `<p class="sc-empty">${t}</p>`;
  // ---------------------------------------------------------------- 🧪 PHƯƠNG PHÁP THỬ NGHIỆM (Giữ nhiều ngày + Định lượng): MỘT khuôn thẻ chung
  // thẻ = Làm gì → Bật/tắt (sàn thử | tiền thật) → Kết quả → ⚙️ Thông số (có mức chuẩn & lời khuyên) → Luật chi tiết
  const lmV = (p, d) => (p.top ? C[p.f] : (C[p.sc]?.[p.k]?.[p.f])) ?? d;      // giá trị đang lưu (chưa chỉnh = chuẩn)
  const lmShow = (p, v) => (p.mul ? +(v * p.mul).toFixed(4) : v);
  const lmRow = (m, p) => {
    const def = p.def, cur = p.top ? (C[p.f] ?? def) : (p.cur ?? lmV(p, def)), chg = String(cur) !== String(def), id = `${m.sc}|${m.k}|${p.f}`;
    const dshow = p.type === "n" ? `${nf(lmShow(p, def), Number.isInteger(lmShow(p, def)) ? 0 : p.dp ?? 2)}${p.unit ? " " + p.unit : ""}` : p.type === "b" ? (def ? "bật" : "tắt") : (p.opts.find(([v]) => String(v) === String(def))?.[1] || def);
    const ctl = p.type === "n" ? `<span class="sc-nin field"><input inputmode="decimal" data-lmf="${id}" data-mul="${p.mul || 1}" data-top="${p.top ? 1 : ""}" value="${lmShow(p, cur)}" aria-label="${esc(p.label)}"><small>${p.unit || ""}</small></span>`
      : p.type === "b" ? `<button type="button" class="sc-sw${cur ? " on" : ""}" data-lmb="${id}" role="switch" aria-checked="${!!cur}"><i></i><span>${cur ? "Bật" : "Tắt"}</span></button>`
      : `<div class="bseg sc-seg" data-lmg="${id}">${p.opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${t}</button>`).join("")}</div>`;
    return `<div class="sc-row lm-pr${chg ? " chg" : ""}" data-lmrow="${id}" data-def="${esc(String(def))}" data-type="${p.type}"><div class="sc-rl"><b>${p.label}</b><small>${p.desc || ""}</small><small class="lm-std">Chuẩn: <b>${dshow}</b>${p.tip ? ` · ${p.tip}` : ""}</small></div><div class="sc-rc">${ctl}</div></div>`;
  };
  const lmCard = (m) => {
    const nchg = m.params.filter((p) => { const cur = p.top ? (C[p.f] ?? p.def) : (p.cur ?? lmV(p, p.def)); return String(cur) !== String(p.def); }).length;
    const live = m.live.none ? `<div class="sc-row lm-off"><div class="sc-rl"><b>💰 Binance</b><small>${m.live.none}</small></div><div class="sc-rc"><span class="pill">không hỗ trợ</span></div></div>`
      : `<div class="sc-row"><div class="sc-rl"><b>${C.lv_env === "live" ? "💰 Binance thật" : "🟡 Binance Demo"}</b><small>${m.live.note}</small></div><div class="sc-rc"><button type="button" class="sc-sw lm-real${m.live.on ? " on" : ""}" ${m.live.attr} role="switch" aria-checked="${m.live.on}"><i></i><span>${m.live.on ? "Bật" : "Tắt"}</span></button></div></div>`;
    const paper = `<div class="sc-row"><div class="sc-rl"><b>🧪 Sàn thử</b><small>${m.paper.note}</small></div><div class="sc-rc"><button type="button" class="sc-sw${m.paper.on ? " on" : ""}" ${m.paper.attr} role="switch" aria-checked="${m.paper.on}"><i></i><span>${m.paper.on ? "Bật" : "Tắt"}</span></button></div></div>`;      // 💰 thật trên, 🧪 thử dưới – quy ước toàn trang
    const grpP = (g) => m.params.filter((p) => (p.g || "") === g).map((p) => lmRow(m, p)).join("");
    const groups = [...new Set(m.params.map((p) => p.g || ""))];
    return `<section class="panel lm${m.paper.on || m.live.on ? "" : " lm-sleep"}" id="lm-${m.k}">
      <header class="lm-h"><div class="lm-t"><h2>${m.ico} ${esc(m.name)}</h2><span class="lm-kind">${m.kind}</span></div><div class="lm-pills">${m.verdict}</div></header>
      <p class="lm-what">${m.what}</p>
      <div class="lm-g">
        <div class="lm-stats">${m.stats.map(([t, v, s]) => `<div class="lm-st"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`).join("")}</div>
        <div class="lm-sw"><h4 class="sc-gt">Bật / tắt</h4><div class="sc-rows">
          ${live}
          ${paper}</div>${m.mech ? `<p class="lm-mech">${m.mech}</p>` : ""}</div>
      </div>${m.extra || ""}
      <details class="lm-par" data-lmo="p-${m.k}" ${window.__lmO?.["p-" + m.k] ? "open" : ""}><summary>⚙️ Thông số <small class="${nchg ? "warn" : "faint"}">${nchg ? `${nchg} mục đang khác chuẩn` : "đang dùng mức chuẩn"}</small></summary>
        ${groups.map((g) => `<div class="sc-grp">${g ? `<h4 class="sc-gt">${g}</h4>` : ""}<div class="sc-rows">${grpP(g)}</div></div>`).join("")}
        <div class="lm-bar"><span class="faint lm-dm">Áp dụng cho lệnh MỚI · lệnh đang mở giữ nguyên.</span><button type="button" class="btn" data-lmstd="${m.sc}|${m.k}">↺ Về chuẩn</button><button type="button" class="btn primary" data-lmsave="${m.sc}|${m.k}" disabled>💾 Lưu</button></div>
      </details>
      <details class="lm-rule" data-lmo="r-${m.k}" ${window.__lmO?.["r-" + m.k] ? "open" : ""}><summary>📖 Luật chi tiết & cách kiểm chứng</summary><div class="lm-rb">${m.rule}</div></details>
    </section>`;
  };
  const lmOver = (L) => `<div class="tw"><table class="rs lm-ov keep"><thead><tr><th class="l">Phương pháp</th><th>Binance</th><th>Sàn thử</th><th>Kết quả sàn thử</th><th class="l">Kiểm chứng</th></tr></thead><tbody>${L.map((m) => `<tr><td class="l"><a href="#lm-${m.k}" data-lmgo="${m.k}"><b>${m.ico} ${esc(m.name)}</b></a></td>
      <td>${m.live.none ? `<span class="faint">—</span>` : `<span class="lm-dot${m.live.on ? " on real" : ""}">${m.live.on ? "bật" : "tắt"}</span>`}</td><td><span class="lm-dot${m.paper.on ? " on" : ""}">${m.paper.on ? "bật" : "tắt"}</span></td>
      <td>${m.res}</td><td class="l">${m.verdict}</td></tr>`).join("")}</tbody></table></div>`;
  // ---------------------------------------------------------------- (B) thanh trạng thái 1 dòng – đèn xanh / vàng / đỏ
  const dataOk = anyLive && age != null && age < 90;      // cùng ngưỡng với nhánh "Đang khởi động" (bản lưu đọc qua bộ nhớ đệm có thể trễ tới ~60 giây) – trước 30 giây làm đèn Dữ liệu nhấp nháy xanh ↔ vàng
  const lt = (c, lab, val, tip) => `<span class="sc-li ${c}"${tip ? ` title="${esc(tip)}"` : ""}><i></i><b>${lab}</b><span>${val}</span></span>`;
  const lights = [
    lt(st[1] === "buy" ? "ok" : st[1] === "sell" ? "bad" : st[1] === "warn" ? "warn" : "off", "Bot", esc(String(st[0]).replace(/^[●⏸]\s*/, "")), st[2]),
    lt(dataOk ? "ok" : X.at ? "warn" : "off", "Dữ liệu", dataOk ? bi(`${nf(nMk, 0)} thị trường · ${nf(rate, 0)} tin/giây`, `${nf(nMk, 0)} markets · ${nf(rate, 0)} msg/s`) : X.at ? bi(`cũ ${durVi(age)}`, `${nf(age, 0)}s old`) : bi("chưa có", "none yet"), ""),
    lt(fl.length && fl.every((f) => f.ws) ? "ok" : fl.length ? "warn" : "off", "Sàn", Object.entries(FD).map(([t, f]) => `${t === "F" ? "Futures" : "Spot"} ${esc(f.src || "—")}`).join(" · ") || "—", ""),
    lt(!C.lv_on ? "off" : LV?.halt ? "bad" : LV?.ready && lvSt.ok ? "ok" : "warn", LV?.env === "live" || C.lv_env === "live" ? "Binance THẬT" : "Binance Demo", !C.lv_on ? bi("đang tắt", "off") : LV?.halt ? bi("đang ngừng", "halted") : lvSt.bal != null ? usd2(lvSt.bal) : lvSt.why ? bi("cần xem", "check") : "—", lvSt.why || LV?.halt || ""),
  ].join("");
  // ---- khung trạng thái (kiểu thẻ iOS): đèn + trạng thái lớn · công tắc bật/tắt · ⋯ ; dưới là 3 ô Dữ liệu / Sàn / Binance ; cuối là dòng "Chi tiết kỹ thuật ›"
  const bS = st[1] === "buy" ? "ok" : st[1] === "sell" ? "bad" : st[1] === "warn" ? "warn" : "off";
  const tile = (c, lab, val, tip) => `<div class="hz-tl ${c}"${tip ? ` title="${esc(tip)}"` : ""}><small><i></i>${lab}</small><b>${val}</b></div>`;
  const hzSub = dataOk ? bi(`${nf(nMk, 0)} thị trường · ${nf(rate, 0)} tin/giây`, `${nf(nMk, 0)} markets · ${nf(rate, 0)} msg/s`) : X.at ? bi(`dữ liệu cũ ${durVi(age)}`, `data ${nf(age, 0)}s old`) : bi("chưa có dữ liệu", "no data yet");
  // ---- dải trạng thái gọn (chữ nhỏ): đèn + trạng thái · Dữ liệu · Sàn · Binance · giá trực tiếp | công tắc nhỏ · ⓘ · ⋯
  const chip = (c, txt, tip) => `<span class="hz2-c ${c}"${tip ? ` title="${esc(tip)}"` : ""}><i></i>${txt}</span>`;
  const hero = `<section class="panel sc-hero hz2">
    <div class="hz2-r"><div class="hz2-l"><span class="hz2-s ${bS}"><i></i><b>${esc(String(st[0]).replace(/^[●⏸]\s*/, ""))}</b></span>
      ${chip(dataOk ? "ok" : X.at ? "warn" : "off", dataOk ? bi(`${nf(nMk, 0)} thị trường · ${nf(rate, 0)}/s`, `${nf(nMk, 0)} mkts · ${nf(rate, 0)}/s`) : X.at ? bi(`dữ liệu cũ ${durVi(age)}`, `data ${nf(age, 0)}s old`) : bi("chưa có dữ liệu", "no data"), bi("Dữ liệu thị trường bot đang nghe", "Market data feed"))}
      ${chip(fl.length && fl.every((f) => f.ws) ? "ok" : fl.length ? "warn" : "off", Object.entries(FD).map(([t, f]) => `${t === "F" ? "F" : "S"}·${esc(String(f.src || "—").replace(/f$/, ""))}`).join(" ") || bi("sàn —", "feeds —"), Object.entries(FD).map(([t, f]) => `${t === "F" ? "Futures" : "Spot"} ${f.src || "—"}`).join(" · "))}
      ${chip(!C.lv_on ? "off" : LV?.halt ? "bad" : LV?.ready && lvSt.ok ? "ok" : "warn", `${LV?.env === "live" || C.lv_env === "live" ? bi("Thật", "Live") : "Demo"} ${!C.lv_on ? bi("tắt", "off") : LV?.halt ? bi("ngừng", "halted") : lvSt.bal != null ? usd2(lvSt.bal) : "—"}`, lvSt.why || LV?.halt || bi("Tài khoản Binance của bot", "Bot's Binance account"))}
      ${C.lv_on && LV?.fast ? chip(LV.fast.uds ? "ok hz2-fx" : "warn hz2-fx", `⚡ ${LV.fast.uds ? (LV.fast.rtt != null ? `${LV.fast.rtt} ms` : bi("tức thì", "instant")) : bi("chậm", "slow")}`, LV.fast.uds ? bi(`Đường nhanh: sàn đẩy báo khớp lệnh tức thì · ${LV.fast.ws ? "đặt / huỷ lệnh qua WebSocket API (kết nối luôn mở)" : "đặt lệnh qua REST"} · gửi lệnh tới khi sàn trả lời trung bình ${LV.fast.rtt ?? "—"} ms · ping sàn ${LV.fast.ping ?? "—"} ms · giá từng nhịp cho ${LV.fast.bt} coin đang có lệnh`, `Fast path: instant fills · order round-trip ${LV.fast.rtt ?? "—"} ms · ping ${LV.fast.ping ?? "—"} ms`) : bi("Luồng tài khoản Binance chưa nối – đang hỏi sàn mỗi ~4 giây (cách cũ)", "Account stream not connected – polling every ~4 s")) : ""}
      ${scLiveTag()}</div>
      <div class="hz2-a">${C.enabled ? `<button type="button" class="hz2-ic${+C.pz_until > Date.now() ? " on" : ""}" id="scPz" aria-label="${bi("Tạm dừng bot vài giờ", "Pause the bot")}" title="${bi("Tạm dừng mở lệnh mới vài giờ / tới hết ngày", "Pause new trades for a while")}"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button>` : ""}<button type="button" class="ios-sw sm" id="scOn" role="switch" aria-checked="${!!C.enabled}" aria-label="${C.enabled ? "Tắt bot" : "Bật bot"}" title="${C.enabled ? "Tắt bot" : "Bật bot"}"><i></i></button>
        <button type="button" class="hz2-ic" data-hzinfo aria-label="Chi tiết kỹ thuật" title="Chi tiết kỹ thuật"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.01"/></svg></button>
        <div class="sc-act"><details class="sc-more"><summary class="hz-ic hz2-ic" aria-label="Thêm thao tác"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary><div class="sc-menu"><button class="btn" id="scAuto" title="Trang tự cập nhật số liệu – tạm dừng để xem kỹ">${autoOff("scalp") ? "▶ Tự cập nhật trang" : "⏸ Dừng tự cập nhật trang"}</button><button class="btn" id="scReset" title="Tài khoản sàn thử về vốn ban đầu, xoá lịch sử lệnh – GIỮ nguyên bộ nhớ học">↺ Làm lại tài khoản sàn thử</button></div></details></div></div></div>
    ${+C.pz_until > Date.now() ? `<div class="hz-pause pz"><span>⏸️ ${bi(`<b>Anh đang tạm dừng bot</b> tới ${esc(new Date(+C.pz_until).toLocaleString(LOC, { weekday: "short", hour: "2-digit", minute: "2-digit" }))} (còn ${durVi((+C.pz_until - Date.now()) / 1000)})${C.pz_why ? ` · ${esc(C.pz_why)}` : ""} – không mở lệnh mới ở mọi phương pháp, cả sàn thử lẫn Binance; lệnh đang mở vẫn được quản lý & đóng theo luật`, `<b>Paused</b> until ${esc(new Date(+C.pz_until).toLocaleString(LOC))} – no new trades; open trades are still managed`)}</span><button class="btn sm primary" id="scPzOff">▶ ${bi("Chạy lại ngay", "Resume now")}</button></div>` : ""}
    ${X.pause ? `<div class="hz-pause"><span>⏸ ${esc(X.pause.why)}</span>${C.enabled ? `<button class="btn sm primary" id="scRes" title="Bỏ qua lần nghỉ này, chạy tiếp ngay (≤ 30 giây)">▶ Chạy tiếp</button>` : ""}</div>` : ""}
    ${info(`<div class="sc-fd">${X.at ? `<small id="scAge" data-at="${X.at}" data-noi18n class="faint"></small>` : ""}${feedTxt}${bn}<small class="faint">${esc(st[2])}</small></div>`, "Chi tiết kỹ thuật")}</section>`;
  // ---------------------------------------------------------------- 💰 TỔNG TÀI SẢN BINANCE (máy chủ riêng đọc mỗi 5 phút, chỉ quyền ĐỌC)
  const WAL = LV?.wal || {}, WALH = LV?.walH || {}, wEnvs = ["live", "demo"].filter((e) => WAL[e]?.at);
  const wEnv = wEnvs.includes(window.__scWal) ? window.__scWal : wEnvs.includes(LV?.env) ? LV.env : wEnvs[0];
  const chg = (H, mins) => { if (!H?.length) return null; const last = H[H.length - 1], ref = H.find((q) => q[0] >= last[0] - mins) || H[0]; return ref && ref !== last && ref[1] > 0 ? [last[1] - ref[1], (last[1] / ref[1] - 1) * 100] : null; };
  const WN = { Spot: bi("Spot", "Spot"), Funding: bi("Funding (nạp/rút, P2P)", "Funding"), Earn: bi("Earn (tiết kiệm)", "Earn"), Futures: "USDⓈ-M Futures" };
  const walPanel = (() => {
    if (!wEnv) return ""; const u$ = (v) => (v < 0 ? "−$" : "$") + nf(Math.abs(v), 2);
    const W = WAL[wEnv], H = WALH[wEnv] || [], d1 = chg(H, 1440), d7 = chg(H, 7 * 1440), tot = W.total || 0;
    const seg = wEnvs.length > 1 ? `<div class="bseg">${wEnvs.map((e) => `<button type="button" data-scwal="${e}" class="${e === wEnv ? "on" : ""}">${e === "live" ? `💰 ${bi("Binance thật", "Binance live")}` : "🟡 Binance Demo"}</button>`).join("")}</div>` : "";
    const kp = `<dl class="stats sc-kp">${[
      [bi("Tổng tài sản", "Total assets"), u$(tot), `${(W.wallets || []).length} ${bi("ví", "wallets")} · ${hms(W.at)}`, 0, "", spark(H.map((q) => q[1]), { w: 150, h: 30 })],
      [bi("24 giờ", "24 hours"), d1 ? `${d1[0] >= 0 ? "+" : ""}${u$(d1[0])}` : "—", d1 ? pct(d1[1], 2) : bi("cần thêm số liệu", "needs more data"), d1 ? sgn(d1[0]) : 0],
      [bi("7 ngày", "7 days"), d7 ? `${d7[0] >= 0 ? "+" : ""}${u$(d7[0])}` : "—", d7 ? pct(d7[1], 2) : bi("cần thêm số liệu", "needs more data"), d7 ? sgn(d7[0]) : 0],
      W.fut ? [bi("Futures", "Futures"), usd2(W.fut.margin), `${bi("lời/lỗ đang mở", "unrealized")} ${usd2s(W.fut.upnl)} · ${bi("khả dụng", "available")} ${usd2(W.fut.avail)}`, sgn(W.fut.upnl)] : null,
    ].filter(Boolean).map((x) => stc(x)).join("")}</dl>`;
    const wb = (W.wallets || []).map(([n, v]) => `<div class="sc-wb"><span>${esc(WN[n] || n)}</span><i><b style="width:${tot > 0 ? Math.max(1, v / tot * 100).toFixed(1) : 0}%"></b></i><span class="num">${u$(v)}</span><small class="faint">${tot > 0 ? nf(v / tot * 100, 1) + "%" : ""}</small></div>`).join("");
    // theo coin: mỗi coin 1 hàng gọn – tên + số lượng · giá trị + tỉ trọng; dưới là vạch tỉ trọng + nằm ở ví nào
    const ar = (W.assets || []).map(([a, q, u, w]) => { const sh = tot > 0 ? u / tot * 100 : 0, wl = Object.entries(w).sort((x, y) => y[1] - x[1]);
      const wl2 = wl.filter(([, v]) => v >= 0.005);
      return `<div class="sc-ca"><b class="ca-n">${esc(a)}</b><b class="ca-v">${u$(u)}</b><small class="ca-q">${qty(q)}</small><small class="ca-p">${tot > 0 ? nf(sh, 1) + "%" : "—"}</small>
        <i class="ca-b"><b style="width:${Math.max(0.6, sh).toFixed(1)}%"></b></i><small class="ca-w" title="${esc(wl.map(([k, v]) => `${WN[k] || k} ${usd2(v)}`).join(" · "))}">${(wl2.length ? wl2 : wl).map(([k, v]) => `${esc(String(WN[k] || k).replace(/ \(.*\)$/, ""))}${wl2.length > 1 ? " " + usd2(v) : ""}`).join(" · ")}</small></div>`; }).join("");
    const ch = H.length > 2 ? lineSvg([{ name: bi("Tổng tài sản (USDT)", "Total assets (USDT)"), color: css("--brand"), width: 2, pts: H.map(([m, v]) => ({ x: new Date(m * 60000).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit" }), y: v })) }], { h: 170, dec: 2 }) : `<p class="faint sc-cap">${bi("Đường tổng tài sản hiện sau vài giờ (mỗi giờ 1 điểm).", "The total-assets line appears after a few hours (one point per hour).")}</p>`;
    return panel(bi(`💰 Tổng tài sản Binance ${wEnv === "live" ? "– tài khoản thật" : "– Demo"}`, `💰 Total Binance assets ${wEnv === "live" ? "– live account" : "– Demo"}`), `${seg}${kp}
      <div class="sc-g2"><div><p class="sbh">${bi("Theo ví", "By wallet")}</p>${wb || empty("—")}</div><div><p class="sbh">${bi("Diễn biến", "History")}</p>${ch}</div></div>
      ${ar ? `<p class="sbh">${bi("Theo coin", "By coin")} <small class="faint">· ${(W.assets || []).length} coin</small></p><div class="sc-cal">${ar}</div>` : ""}
      ${W.err?.length ? `<p class="faint sc-cap">⚠️ ${bi("Chưa đọc được", "Couldn't read")}: ${esc(W.err.join(" · "))}</p>` : ""}${W.nopx?.length ? `<p class="faint sc-cap">${bi("Chưa có giá quy đổi (tính 0)", "No USDT price (counted as 0)")}: ${esc(W.nopx.join(", "))}</p>` : ""}
      ${info(bi(`<p>Máy chủ riêng đọc tài khoản bằng khoá API của bot mỗi 5 phút – <b>chỉ đọc</b>, không đặt lệnh, không rút tiền. ${wEnv === "live" ? "Tài khoản thật: lấy số dư từng ví do Binance tự quy ra USDT (Spot, Funding, Earn, Futures, Margin, Bot…) – khớp với số \"Tổng tài sản\" trong ứng dụng Binance; chi tiết từng coin lấy ở Spot, Funding, Earn, Futures." : "Sàn Demo không có cổng ví tổng nên tổng = Spot + Futures."} Giá quy đổi theo giá Binance spot. Số liệu chỉ lưu trong tài khoản MyBit của anh.</p>`, `<p>Your own server reads the account with the bot's API key every 5 minutes – <b>read only</b>, no orders, no withdrawals. ${wEnv === "live" ? "Live account: each wallet's balance as valued in USDT by Binance itself (Spot, Funding, Earn, Futures, Margin, Bots…) – matches \"Total assets\" in the Binance app; per-coin detail from Spot, Funding, Earn and Futures." : "Binance Demo has no all-wallet endpoint, so total = Spot + Futures."} Prices from Binance spot. The data is stored only in your MyBit account.</p>`))}`, bi("chỉ đọc · cập nhật 5 phút/lần", "read only · every 5 minutes"));
  })();
  // ---------------------------------------------------------------- (B) 4 thẻ số + biểu đồ mini
  const cum = (a) => { let s = 0; return a.map((v) => (s += v || 0)); };
  const EQN = (X.eqs || []).map(([m, v]) => [m, v + (X.depL || []).reduce((q, [d, n]) => q + (d > m ? +n || 0 : 0), 0)]);      // bỏ bậc nhảy do nạp thêm tiền ảo → đường nhỏ chỉ còn lời / lỗ
  const eqv = EQN.map((q) => q[1]), m0d = Date.parse(vnToday() + "T00:00:00+07:00") / 60000, eqT = EQN.filter((q) => q[0] >= m0d).map((q) => q[1]);
  const DD = { ...(window.__scDays?.data?.paper?.days || {}) }; if (X.today?.d) DD[X.today.d] = { ...DD[X.today.d], ...X.today };
  const k7 = Object.keys(DD).sort().slice(-7), d7 = k7.map((k) => DD[k].usd || 0), s7 = d7.reduce((a, v) => a + v, 0);
  const TDY = X.today;
  // 🧪 SÀN THỬ: cùng bố cục với Binance thật – Tài sản · Hôm nay tổng · 🪝 Bắt râu · ⚡ Lướt giây (thay cho bot / lệnh tay) | 7 ngày · Tỉ lệ thắng · 💸 Funding · 💰 Binance
  //    "Hôm nay" = lệnh ĐÃ ĐÓNG trong ngày (như Binance thật); % tài sản (gồm lệnh đang mở) nằm ở dòng phụ
  const pg$ = (v) => (nz(v, 2) > 0 ? "+" : "") + usd2(v), pTg = (v) => { const b = (X.eq || 0) - v; return isNum(v) && b > 0 ? ` <em class="sc-ptot ${cls(v)}">${nz(v / b * 100, 2) > 0 ? "+" : ""}${nf(v / b * 100, 2)}%</em>` : ""; };
  const PT = AT.filter((t) => t.t1 && vnDayOf(String(t.t1).slice(0, 19)) === vnToday()), pSum = (A) => A.reduce((a, t) => a + (t.usd || 0), 0), pWin = (A) => A.filter((t) => (t.usd || 0) > 0).length;
  const pHk = PT.filter((t) => !t.strat || t.strat === "hook"), pSc = PT.filter((t) => t.strat && t.strat !== "hook"), pTodT = TDY && isNum(TDY.usd) ? TDY.usd : pSum(PT), nTod = TDY ? TDY.n || 0 : PT.length;
  const pF7 = AT.filter((t) => t.t1 && vnDayOf(String(t.t1).slice(0, 19)) >= new Date(Date.parse(vnToday() + "T00:00:00Z") - 6 * 864e5).toISOString().slice(0, 10) && isNum(t.fu) && t.fu), pf7 = pF7.reduce((a, t) => a + t.fu, 0);
  const cards = `<dl class="stats sc-kp">${[
    [bi("Tài sản sàn thử", "Paper equity"), isNum(X.eq) ? usd2(X.eq) : "—", `${bi("vốn", "capital")} ${usd(X.start ?? C.capital)}${X.dep > 0 ? ` (${bi("gồm nạp thêm", "incl. top-ups")} ${usd(X.dep)})` : ""} · ${pct(ret, 2)}${isNum(X.used) ? `<br>${bi("đang trong lệnh", "in trades")} ${usd2(X.used)}` : ""}`, sgn(ret), "", spark(eqv, { w: 150, h: 30 })],
    [bi("Hôm nay · tổng", "Today · total"), nTod || TDY ? pg$(pTodT) + pTg(pTodT) : "—", `${nf(nTod, 0)} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${pWin(PT)}`, sgn(pTodT), bi(`lệnh đã đóng hôm nay${isNum(dayP) ? ` · tài sản hôm nay ${pct(dayP, 2)} (gồm lệnh đang mở & phương pháp thử)` : ""}`, `trades closed today${isNum(dayP) ? ` · equity today ${pct(dayP, 2)} (incl. open & experimental)` : ""}`), eqT.length > 2 ? spark(eqT, { w: 150, h: 30 }) : ""],
    [`🪝 ${bi("Hôm nay · Bắt râu sập", "Today · Wick Catcher")}`, pHk.length ? pg$(pSum(pHk)) + pTg(pSum(pHk)) : "$0", `${pHk.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${pWin(pHk)}`, sgn(pSum(pHk))],
    [`⚡ ${bi("Hôm nay · Lướt giây", "Today · Scalp")}`, pSc.length ? pg$(pSum(pSc)) + pTg(pSum(pSc)) : "$0", `${pSc.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${pWin(pSc)}`, sgn(pSum(pSc))],
    [bi("7 ngày", "7 days"), d7.length ? pg$(s7) + pTg(s7) : "—", d7.length ? bi(`${d7.filter((v) => v > 0).length}/${d7.length} ngày lời`, `${d7.filter((v) => v > 0).length}/${d7.length} winning days`) : bi("chưa có số liệu", "no data yet"), sgn(s7), "", spark(cum(d7), { w: 150, h: 30 })],
    [bi("Tỉ lệ thắng", "Win rate"), S.n ? nf(S.win / S.n * 100, 0) + "%" : "—", S.n ? bi(`${nf(S.n, 0)} lệnh · ròng ${pg$(S.net || 0)} · phí ${usd2(S.fees || 0)}${L50 ? ` · 50 gần nhất ${pctB(L50.net)}/lệnh` : ""}`, `${nf(S.n, 0)} trades · net ${pg$(S.net || 0)} · fees ${usd2(S.fees || 0)}${L50 ? ` · last 50 ${pctB(L50.net)}/trade` : ""}`) : bi("chưa có lệnh", "no trades yet"), 0, "", spark(cum(AT.map((t) => t.usd)), { w: 150, h: 30 })],
    pF7.length ? [`💸 ${bi("Funding · 7 ngày", "Funding · 7 days")}`, pg$(pf7), `${pF7.length} ${bi("lệnh có funding", "trades with funding")} · ${bi("đã trừ trong lời/lỗ", "already in P/L")}`, sgn(pf7)] : null,
    wEnv ? [bi(`Binance ${wEnv === "live" ? "thật" : "Demo"}`, `Binance ${wEnv === "live" ? "live" : "Demo"}`), "$" + nf(WAL[wEnv].total || 0, 2), (() => { const c = chg(WALH[wEnv], 1440); const T = (LV?.hist || []).filter((h) => (h.env || "demo") === wEnv && vnDayOf(h.t2) === vnToday()), u = T.reduce((x, h) => x + (h.pnl || 0), 0);
      return `${bi("hôm nay", "today")} ${T.length ? `${nz(u, 2) > 0 ? "+" : ""}${usd2(u)} · ${T.length} ${bi("lệnh thật", "real trades")}` : bi("chưa có lệnh", "no trades")}${c ? ` · 24h ${pct(c[1], 2)}` : ""}`; })(), (() => { const c = chg(WALH[wEnv], 1440); return c ? sgn(c[0]) : 0; })(), "", spark((WALH[wEnv] || []).map((q) => q[1]), { w: 150, h: 30 })] : null,
  ].filter(Boolean).map((x) => stc(x)).join("")}</dl>`;
  // ---------------------------------------------------------------- (B) thẻ lệnh đang mở + lệnh chờ (giá Binance trực tiếp, thanh thời gian, khoảng cách tới cắt lỗ)
  const okPx = (v) => isNum(v) && v > 0 && v < 1e15;
  // ✋ nút ĐÓNG TAY trên mỗi lệnh đang mở / đang chờ (gửi yêu cầu qua thiết lập, máy chủ xử lý ≤ 30 giây)
  // MXE[key] = số liệu để ƯỚC TÍNH lời/lỗ ròng nếu đóng ngay: e giá vào, q khối lượng, sd 1/−1, f0 phí đã trả, fr % phí taker lúc đóng, fund funding đã nhận(+)/trả(−) (null = chưa biết), pk mã giá sống, m giá dự phòng, sl % trượt giá ước tính
  const MXE = (window.__MXE = {});
  const mxRow = (key, name, real, est) => { const b = window.__mClosing?.[key]; if (est) MXE[key] = est; return `<div class="sc-mxr"><button type="button" class="sc-mx${real ? " real" : ""}${b ? " busy" : ""}" data-mclose="${esc(key)}" data-s="${est?.nofill ? bi("Huỷ chờ", "Cancel") : bi("Đóng lệnh", "Close")}" data-mname="${esc(name)}" data-mreal="${real ? 1 : 0}" ${b ? "disabled" : ""}>${b ? (est?.nofill ? bi("⏳ Đang huỷ…", "⏳ Cancelling…") : bi("⏳ Đang gửi lệnh đóng…", "⏳ Closing…")) : est?.nofill ? bi("❌ Huỷ lệnh chờ", "❌ Cancel") : bi("❌ Đóng lệnh", "❌ Close")}</button></div>`; };
  // ✋ "Vào ngay" cho lệnh Bắt râu sập đang chờ khớp (sàn thử / Binance): huỷ lệnh chờ còn lại, vào phần còn thiếu bằng giá thị trường
  const enterBtn = (key, name, real) => { const b = window.__mEntering?.[key]; return `<button type="button" class="sc-mx sc-me${real ? " real" : ""}${b ? " busy" : ""}" data-menter="${esc(key)}" data-s="${bi("Vào ngay", "Enter")}" data-mname="${esc(name)}" data-mreal="${real ? 1 : 0}" ${b ? "disabled" : ""}>${b ? bi("⏳ Đang gửi…", "⏳ Sending…") : `⚡ ${bi("Vào ngay", "Enter now")}`}</button>`; };
  // ⏱ GIA HẠN / GIỮ LỆNH đã khớp (sàn thử & Binance): thêm 5/10/30 phút (giờ / ngày với lệnh nhiều ngày), ra ở đỉnh nhịp nảy, ra khi về hoà vốn, giữ tay; áp lại chiến lược gốc
  const extOf = (key) => { const [t, a, b2] = key.split(":"), id = key.slice(key.indexOf(":") + 1), f = (L) => (Array.isArray(L) ? L : Object.values(L || {})).find((p) => String(p.id) === String(t === "sw" || t === "q" ? b2 : id));
    const o = t === "pp" ? X.pos?.[id] : t === "sw" ? f(X.sw?.[a]?.pos) : t === "q" ? f(X.q?.[a]?.pos) : t === "lv" ? f(LV?.ev) : t === "swp" ? f(LV?.swp?.open) : t === "lq" ? f(LV?.qp?.open) : null;
    if (!o || (t === "lv" && !(o.pos?.q > 0))) return null;
    const w = window.__extUI?.[key]; return w && Date.now() - w.at < 60e3 ? { ...o, ...w.o } : o; };
  const EXT_LB = { man: bi("✋ Đang giữ tay", "✋ Held manually"), be: bi("⚖️ Chờ hoà vốn", "⚖️ Waiting break-even"), peak: bi("🎯 Chờ đỉnh nảy", "🎯 Waiting bounce peak") };
  const keepOf = (key) => { const o = extOf(key); return o ? !!(o.xm || o.x0) : null; };
  const keepBtn = (key, real) => { const o = extOf(key); if (!o) return ""; const on = !!(o.xm || o.x0);
    return `<button type="button" class="sc-mx sc-keep${on ? " on" : ""}" data-mkeep="${esc(key)}" data-s="${o.xm ? bi("Đang giữ", "Kept") : bi("Gia hạn", "Extend")}" data-mreal="${real ? 1 : 0}" title="${bi("Gia hạn / giữ lệnh – không đóng ngay khi hết giờ", "Extend / keep – don't close right at the time limit")}">${o.xm ? EXT_LB[o.xm] || EXT_LB.man : o.x0 ? bi("⏱ Đã gia hạn", "⏱ Extended") : bi("⏱ Gia hạn", "⏱ Extend")}${o.xm === "man" && o.xs > Date.now() ? " 🔕" : ""}</button>`; };
  const keepTxt = (html, key) => { const o = extOf(key); if (!o?.xm) return html; return html.replace(/(tự đóng sau|auto-closes (?:after|in)) [^<·]*/, o.xm === "man" ? bi("✋ đang giữ – hết giờ không tự đóng ", "✋ kept – no auto-close ") : o.xm === "be" ? bi("⚖️ đóng khi về hoà vốn ", "⚖️ closes at break-even ") : bi("🎯 đóng ở đỉnh nhịp nảy kế tiếp ", "🎯 closes at the next bounce peak ")); };
  // ⏰ SẮP TỰ ĐÓNG MÀ ĐANG LỖ (Jason 05/12): gom mọi lệnh có giờ tự đóng của sàn đang xem, đang lỗ, chưa chọn giữ / chờ hoà vốn
  //   → 1 bảng gia hạn nhanh (+1 giờ · +1 ngày · tuỳ chọn · hoà vốn · thêm cách khác). Thông báo 9h sáng / 22h tối dẫn thẳng tới đây (#/bot/scalp?do=exp)
  const XPN = { lv: bi("🪝 Bắt râu sập", "🪝 Wick Catcher"), pp: bi("🪝 Bắt râu sập", "🪝 Wick Catcher"), swp: bi("🚀 Short coin vừa bơm", "🚀 Pumped-coin short"), sw: bi("🚀 Short coin vừa bơm", "🚀 Pumped-coin short"), lq: bi("📐 Định lượng", "📐 Quant"), q: bi("📐 Định lượng", "📐 Quant") };
  const xpz = (v) => (typeof v === "number" ? v : Date.parse(String(v) + (/Z$/.test(String(v)) ? "" : "Z")));
  const xFr = (o, acc) => xFr0(o, acc, C.fee_t), xNet = (o, acc) => xNet0(o, acc, C.fee_t);      // lời/lỗ ròng lệnh phương pháp (xem xNet0)
  const expRows = (paper) => { const now = Date.now(), R = [];
    // c = chi phí để tính RÒNG (cùng công thức thẻ & số chốt sổ): f0 phí đã trả · fr % phí đóng · fund funding · rp phần đã chốt trước. Trước chỉ xét lời giá → lệnh +0,0x giá mà âm sau phí bị bỏ sót (06/12)
    const add = (key, t0, end, sym, e, m, sd, q, u0, N, c = {}) => { const o = extOf(key); if (!o || o.xm || !isNum(end) || end <= now) return;
      const okP = e > 0 && m > 0 && q > 0, f0 = +c.f0 || 0, fr = +c.fr || 0, fd = +c.fund || 0, rp = +c.rp || 0;
      const u = isNum(u0) ? u0 : okP ? sd * q * (m - e) + rp - f0 - q * m * fr / 100 + fd : null, pr = isNum(u) && (isNum(u0) ? N > 0 : okP) ? u / (isNum(u0) ? N : q * e) * 100 : null;
      if (!(isNum(pr) && pr < 0)) return;
      const be = okP ? (sd * q * e + f0 - fd - rp) / (q * (sd - fr / 100)) : null;      // giá hoà vốn SAU phí
      R.push({ key, t0: isNum(t0) ? t0 : null, end, sym: String(sym || "").replace(/USDT$/, ""), u, pr, e: okP ? e : null, m: okP ? m : null, sd, need: okP && be > 0 ? (be / m - 1) * 100 : null, x0: !!o.x0, nm: XPN[key.split(":")[0]] || "" }); };
    if (paper) {
      for (const [k, p] of POS) if (p.strat === "hook") add("pp:" + k, xpz(p.t0), xpz(p.t0) + (+p.h || 0) * 1000, k.split(":")[0], +p.e, SCL.px?.[k] || +p.m, p.side, +p.q, null, 0, { f0: p.fee, fr: frOf(p), fund: p.fund });
      for (const kk of ["pump", "list"]) for (const p of SWX?.[kk]?.pos || []) add(`sw:${kk}:${p.id}`, xpz(p.t0), xpz(p.t1), p.sym, +p.e, SCL.px?.[String(p.sym).replace(/USDT$/, "") + ":F"] || +p.m, -1, +p.q, null, 0, { f0: p.fee, fr: 0.15, fund: p.fund });
      for (const kk of QK) for (const p of QX?.[kk]?.pos || []) { const L = p.legs || [], g = L[0], one = L.length === 1; add(`q:${kk}:${p.id}`, xpz(p.t0), xpz(p.exp), L.map((x) => String(x.sym).replace(/USDT$/, "")).join("/"), one ? g?.e ?? g?.ap : 0, one ? g?.m : 0, one ? g?.side || 1 : 1, one ? +g?.q || (p.N && (g?.e ?? g?.ap) > 0 ? p.N / (g.e ?? g.ap) : 0) : 0, one ? null : xNet(p, "paper"), p.N, { f0: p.fee, fr: 0.07, fund: p.fund }); }
    } else {
      for (const e of LV?.ev || []) if (e.pos?.q > 0 && e.pos.ap > 0) { const k = String(e.sym).replace(/USDT$/, "") + ":F"; add("lv:" + e.id, e.pos.t1, e.pos.t1 + (e.hold || 60) * 60e3, e.sym, e.pos.ap, SCL.px?.[k] || e.m || e.pos.m, e.side, e.pos.q, null, 0, { f0: e.fees, fr: C.fee_t ?? 0.05, fund: e.fund, rp: e.prp }); }
      for (const p of LV?.swp?.open || []) add("swp:" + p.id, xpz(p.t0), xpz(p.exp), p.sym, p.ap, SCL.px?.[String(p.sym).replace(/USDT$/, "") + ":F"] || p.m, -1, p.q, null, 0, { f0: p.fees, fr: C.fee_t ?? 0.05, fund: p.fund });
      for (const p of LV?.qp?.open || []) { if (p.lab) continue;      // 🔬 không có giờ tự đóng (đóng khi rời danh mục 7g30) – hạn giữ ghi trên máy chủ chỉ là mốc xa, không đưa vào "sắp tự đóng"
        const L = p.legs || [], g = L[0], one = L.length === 1; add("lq:" + p.id, xpz(p.t0), xpz(p.exp), L.map((x) => String(x.sym).replace(/USDT$/, "")).join("/"), one ? g.ap : 0, one ? SCL.px?.[String(g.sym).replace(/USDT$/, "") + ":F"] || g.m : 0, one ? g.side : 1, one ? g.q : 0, one ? null : xNet(p, "live"), p.N, { f0: p.fees, fr: C.fee_t ?? 0.05, fund: p.fund }); }
    }
    return R.sort((a, b) => a.end - b.end); };
  const xpLeft = (ms) => { const m2 = Math.max(0, Math.round((ms - Date.now()) / 6e4)); return m2 >= 1440 ? `${Math.floor(m2 / 1440)} ${bi("ngày", "d")}${m2 % 1440 >= 60 ? ` ${Math.floor(m2 % 1440 / 60)} ${bi("giờ", "h")}` : ""}` : m2 >= 60 ? `${Math.floor(m2 / 60)} ${bi("giờ", "h")}${m2 % 60 ? ` ${m2 % 60} ${bi("phút", "m")}` : ""}` : `${m2} ${bi("phút", "min")}`; };
  const xpAt = (t) => { const z = new Date(t + 7 * 3600e3).toISOString(), td = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), tm = new Date(Date.now() + 864e5 + 7 * 3600e3).toISOString().slice(0, 10), d = z.slice(0, 10);
    return z.slice(11, 16) + (d === td ? ` ${bi("hôm nay", "today")}` : d === tm ? ` ${bi("mai", "tomorrow")}` : ` ${z.slice(8, 10)}/${z.slice(5, 7)}`); };
  const xpPx = (v) => px(v);
  const expPanel = (paper) => { const A = expRows(paper), now = Date.now(), A24 = A.filter((r) => r.end - now <= 864e5), W = window.__xpW || (A24.length ? "24" : "all"), R = W === "24" ? A24 : A;
    if (!A.length) return "";
    const tot = R.reduce((a, r) => a + (isNum(r.u) ? r.u : 0), 0);
    const row = (r) => { const left = r.end - now, lvl = left <= 3 * 36e5 ? "hi" : left <= 12 * 36e5 ? "md" : "lo", fr = r.t0 && r.end > r.t0 ? Math.min(1, Math.max(0, (now - r.t0) / (r.end - r.t0))) : null;
      const need = isNum(r.need) ? `${bi("cần", "needs")} <b>${r.need < 0 ? "↓" : "↑"}${nf(Math.abs(r.need), 2)}%</b> ${bi("để hoà vốn", "to break even")}` : bi("% lỗ tính trên vốn lệnh", "loss % of notional");
      return `<div class="xp-r xp-${lvl}" data-xpk="${esc(r.key)}">
        <div class="xp-i"><div class="xp-n"><b>${esc(r.sym)}</b><span class="jtag">${r.nm}</span>${r.x0 ? `<span class="jtag xp-x0">${bi("đã gia hạn", "extended")}</span>` : ""}</div>
          <small class="faint">${isNum(r.e) ? `${bi("vào", "entry")} ${xpPx(r.e)} → ${xpPx(r.m)} · ` : ""}${need}</small></div>
        <div class="xp-v"><b class="down">${isNum(r.u) ? sg$(r.u) : "—"}</b><small class="down">${nf(r.pr, 2)}%</small></div>
        <div class="xp-t"><div class="xp-th"><span class="xp-left">${bi("còn", "in")} ${xpLeft(r.end)}</span><small class="faint">${bi("tự đóng", "closes")} ${xpAt(r.end)}</small></div>${fr != null ? `<i class="xp-bar" aria-hidden="true"><i style="width:${(fr * 100).toFixed(1)}%"></i></i>` : ""}</div>
        <div class="xp-a"><button type="button" class="btn primary sm" data-xpx="${esc(r.key)}|t1440">${bi("+1 ngày", "+1 day")}</button><button type="button" class="ddb xp-dd" data-xpm="${esc(r.key)}" aria-haspopup="menu">${bi("Gia hạn khác", "More")} ▾</button><button type="button" class="btn sm" data-xpch="${esc(r.key)}">${bi("📈 Biểu đồ", "📈 Chart")}</button></div></div>`; };
    const seg = `<div class="bseg xp-w" role="tablist">${[["24", bi("24 giờ tới", "Next 24 h"), A24.length], ["all", bi("Tất cả", "All"), A.length]].map(([k, t, n]) => `<button type="button" data-xpw="${k}" class="${W === k ? "on" : ""}">${t} <small>${n}</small></button>`).join("")}</div>`;
    const nx = R[0];
    return `<div id="expBox">${panel(bi("⏰ Sắp tự đóng mà đang lỗ", "⏰ Closing soon at a loss"), `
      <div class="xp-top">${seg}${R.length > 1 ? `<button type="button" class="ddb" data-xpall="t1440">${bi(`Gia hạn cả ${R.length} lệnh +1 ngày`, `Extend all ${R.length} +1 day`)}</button>` : ""}</div>
      ${R.length ? `<div class="xp-sum"><span>${bi("Gần nhất", "Next")}: <b>${esc(nx.sym)}</b> ${bi("tự đóng sau", "closes in")} <b class="${nx.end - now <= 3 * 36e5 ? "down" : ""}">${xpLeft(nx.end)}</b></span><span>${bi("Nếu để tự đóng hết", "If all close now")}: <b class="down">${sg$(tot)}</b></span></div>
        <div class="xp-l">${R.map(row).join("")}</div>` : `<p class="faint xp-none">${bi("Không có lệnh nào tự đóng trong 24 giờ tới mà đang lỗ.", "Nothing closes at a loss in the next 24 h.")}</p>`}
      <p class="faint sc-cap">${bi(`Gia hạn là làm khác chiến lược đã kiểm chứng – cắt lỗ trên sàn vẫn chạy. Thông báo nhắc lúc 9:00 sáng và 22:00 tối${paper ? " (lệnh Binance)" : ""}.`, `Extending deviates from the tested strategy – exchange stops still apply. Reminders at 9:00 and 22:00.`)}</p>`, R.length ? `${R.length} ${bi("lệnh", "trades")} · <b class="down">${sg$(tot)}</b>` : "", "xp")}</div>`; };
  // 🏁 hẹn đóng theo giá (chọn trên biểu đồ – chuột phải / giữ lâu): hiện ngay trên thẻ, biểu đồ đọc lại để vẽ đường "hẹn đóng"
  const uxPx = (key) => { const o = key && /^(pp|lv|swp|lq):/.test(key) ? extOf(key) : null; return o?.ux?.px > 0 ? +o.ux.px : 0; };      // giá hẹn đóng → thang giá cắm cờ 🏁
  const uxRow = (key) => { const o = /^(pp|lv|swp|lq):/.test(key) ? extOf(key) : null, u = o?.ux; return u?.px > 0 ? `<div class="r4 r4n sc-uxr" data-uxp="${u.px}" data-uxd="${u.dir}"><small>🏁 ${bi("đóng khi giá", "close when price")} ${u.dir > 0 ? bi("lên tới", "rises to") : bi("xuống tới", "falls to")} <b>${px(u.px)}</b></small></div>` : ""; };
  const withMx = (html, key, name, real, est, enter) => keepTxt(html, key).replace(/<\/div>\s*$/, uxRow(key) + mxRow(key, name, real, est).replace('<div class="sc-mxr">', `<div class="sc-mxr">${enter ? enterBtn(key, name, real) : ""}${est?.nofill || /^mx:/.test(key) ? "" : keepBtn(key, real)}`) + "</div>");
  // tài sản để tính lời/lỗ theo % TÀI KHOẢN: sàn thử = tài sản sàn thử; Binance = tài sản futures (đọc trực tiếp ở đây vì thẻ được dựng trước khung số liệu)
  const EQP = isNum(X.eq) && X.eq > 0 ? X.eq : null, EQB = (() => { const v = +(LV?.wal?.[LV?.env]?.fut?.margin ?? lvSt.bal); return v > 0 ? v : null; })();
  // 📏 thang giá: cắt lỗ · giá vào · giá hiện tại (chấm chạy theo giá) · chốt lời · thanh lý – thấy ngay giá đang gần mốc nào
  const ladder = (k, p, sd, SL, TP, UX = 0) => {
    const e = p.ep, m = p.mk || e, L = p.liq > 0 ? p.liq : 0; if (!(e > 0)) return "";
    let span = Math.max(0.02, ...[m, SL, TP, UX].filter((v) => v > 0).map((v) => Math.abs(v / e - 1))) * 1.3;
    if (L && Math.abs(L / e - 1) < span * 1.8) span = Math.max(span, Math.abs(L / e - 1) * 1.08);      // thanh lý không quá xa → đưa vào thang
    const lo = e * (1 - span), hi = e * (1 + span), P = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)), f = (v) => P(v).toFixed(1) + "%";
    const mk = (v, c, t) => `<i class="lm ${c}" style="left:${f(v)}" title="${esc(t)} ${px(v)}"></i>`;
    // nhãn chữ nhỏ dưới vạch (vào · chốt · cắt · thanh lý) – nhãn sát nhau thì bỏ bớt (ưu tiên: thanh lý > cắt lỗ > chốt > vào)
    const LB = [[L > lo && L < hi ? L : L ? (L >= hi ? hi : lo) : 0, "lq", L && !(L > lo && L < hi) ? (L >= hi ? bi("thanh lý ›", "liq. ›") : bi("‹ thanh lý", "‹ liq.")) : bi("thanh lý", "liq.")], [SL, "sl", bi("cắt lỗ", "stop")], [UX, "ux", bi("hẹn đóng", "close at")], [TP, "tp", bi("chốt", "target")], [e, "en", bi("vào", "entry")]].filter(([v]) => v > 0), kept = [];
    for (const [v, c, t] of LB) { const x = P(v); if (kept.every((q) => Math.abs(q.x - x) > 13)) kept.push({ x, c, t }); }
    const lbl = kept.map((q) => `<b class="ll ${q.c}" style="left:${q.x.toFixed(1)}%${q.x < 8 ? ";transform:none" : q.x > 92 ? ";transform:translateX(-100%)" : ""}">${q.t}</b>`).join("");      // sát mép → canh trong thanh, không tràn ra ngoài thẻ
    const lq = !L ? "" : L > lo && L < hi ? mk(L, "lq", bi("thanh lý", "liquidation")) : `<i class="lm lq far ${L >= hi ? "r" : "l"}" title="${esc(bi("thanh lý (ngoài thang)", "liquidation (off scale)"))} ${px(L)}"></i>`;
    const a = P(m), b = P(e), t0 = typeof p.t0 === "number" ? p.t0 : p.t0 ? Date.parse(/Z$|[+-]\d\d:\d\d$/.test(p.t0) ? p.t0 : p.t0 + "Z") : 0;      // giờ vào lệnh → đường mờ "giá đã quét qua"
    return `<div class="sc-lad${sd * (m - e) >= 0 ? " win" : ""}" data-lad="${esc(k)}" data-e="${e}" data-lo="${lo}" data-hi="${hi}" data-sd="${sd}" data-mk="${SL || 0}|${TP || 0}|${L || 0}|${UX || 0}"${t0 > 0 ? ` data-t0="${t0 < 1e11 ? t0 * 1000 : t0}"` : ""} role="img" aria-label="${esc(bi("Thang giá: vạch = giá vào, biển dừng = cắt lỗ, cờ xanh = chốt lời, cờ vàng = hẹn đóng theo giá, tam giác = thanh lý, chấm tròn = giá hiện tại, mũi nhọn dưới thanh = giá cao/thấp nhất đã tới", "Price ladder: bar = entry, stop sign = stop, green flag = target, gold flag = price close, triangle = liquidation, dot = now, carets below = best/worst reached"))}">
      <span class="tr"></span><span class="sw" hidden></span><span class="fill" style="--fl:${Math.min(a, b).toFixed(1)};--fs:${(Math.abs(a - b) / 100).toFixed(4)}"></span>${SL ? mk(SL, "sl", bi("cắt lỗ", "stop")) : ""}${TP ? mk(TP, "tp", bi("chốt lời", "target")) : ""}${UX ? mk(UX, "ux", bi("hẹn đóng", "close at")) : ""}${lq}${mk(e, "en", bi("giá vào", "entry"))}<i class="cur" style="--x:${a.toFixed(1)}"></i>${lbl}</div>`;
  };
  const pcard0 = (k, p) => `<div class="sc-oc ${p.side > 0 ? "L" : "S"}"><div class="r1"><span>${p.strat === "hook" ? "🪝" : "⚡"} <b>${scK(k)}</b> <span class="${p.side > 0 ? "up" : "down"}">${p.side > 0 ? "Long" : "Short"}</span></span><b class="lpx" data-lpx="${esc(k)}">${px(isNum(p.m) ? p.m : p.e)}</b></div>
      <div class="r1s">${accT("paper")} ${p.strat === "hook" ? `${bi("Bắt râu sập · sốc", "Wick Catcher · shock")} ${p.side > 0 ? "−" : "+"}${nf(Math.abs(p.R || 0) / 100, 1)}%` : esc(p.how || "")}${gC(k)}</div>
      <div class="r2" data-lpnl="${esc(k)}" data-e="${p.e}" data-q="${p.q}" data-sd="${p.side}" data-f0="${p.fee || 0}" data-fr="${frOf(p)}" data-sl="${p.sl}" data-tp="${p.tp}" data-fund="${+p.fund || 0}" data-bal="${EQP || ""}" data-norg="1"><b>—</b></div>
      ${ladder(k, { ep: p.e, mk: isNum(p.m) ? p.m : p.e, t0: p.t0 }, p.side, okPx(p.sl) ? p.sl : 0, okPx(p.tp) ? p.tp : 0, uxPx("pp:" + k))}
      <div class="r3"><small>${bi("vào", "entry")} <b>${px(p.e)}</b> · ${qty(p.q)} · ${bi("giá trị", "size")} <b>${usd2(p.q * p.e)}</b></small></div>
      ${lvRows({ k, sd: p.side, q: p.q, e: p.e, m: p.m, fr: frOf(p), f0: p.fee || 0, fund: +p.fund || 0, sl: okPx(p.sl) ? p.sl : 0, tp: okPx(p.tp) ? p.tp : 0, noSl: `<small class="faint">${bi("không đặt", "none")}</small>` })}
      <div class="r4" data-lt0="${p.t0}" data-lh="${p.h}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("tự đóng sau", "auto-closes after")} ${p.h >= 600 ? nf(p.h / 60, 0) + bi(" phút", " min") : nf(p.h, 0) + bi(" giây", " s")}</small></div></div>`;
  // 📋 chép 1 lệnh sàn thử đang mở sang Binance (thật / Demo): vào giá thị trường, giữ đúng cắt lỗ, chốt lời, giờ đóng của lệnh sàn thử
  const cpOK = !!LV && !!C.lv_on && (LV.env === "live" || LV.env === "demo");
  const cpBtn = (o) => !cpOK || !o.sym ? "" : `<button type="button" class="sc-mx sc-me" data-s="${bi("Sang Binance", "To Binance")}" data-mcopy="${esc(o.pk)}" data-sym="${esc(o.sym)}" data-sd="${o.sd}" data-n="${+(o.N || 0).toFixed(2)}" data-sl="${+o.sl || 0}" data-tp="${+o.tp || 0}" data-exp="${+o.exp || 0}" data-nm="${esc(o.nm)}" data-lev="${o.lev || 1}">${bi("📋 Chép sang Binance", "📋 Copy to Binance")}</button>`;
  const withCp = (html, o) => (cpOK ? html.replace('<div class="sc-mxr">', `<div class="sc-mxr">${cpBtn(o)}`) : html);
  const pcard = (k, p) => withCp(withMx(pcard0(k, p), "pp:" + k, `${k.split(":")[0]} ${p.side > 0 ? "Long" : "Short"} (sàn thử)`, false, { pk: k, e: p.e, q: p.q, sd: p.side, f0: p.fee || 0, fr: frOf(p), fund: p.fund || 0, m: p.m, sl: 0, paper: 1 }), { pk: "pp:" + k, sym: k.split(":")[0] + "USDT", sd: p.side, N: p.q * p.e, sl: p.sl, tp: p.tp, exp: +p.t0 + (+p.h || 0) * 1000, nm: `${k.split(":")[0]} ${p.strat === "hook" ? bi("Bắt râu sập", "Wick Catcher") : bi("Lướt giây", "Scalp")}` });
  const hcard0 = (k, h) => `<div class="sc-oc pend ${h.side > 0 ? "L" : "S"}"><div class="r1"><span>🪝 <b>${scK(k)}</b> <span class="${h.side > 0 ? "up" : "down"}"><i class="pw">${bi("chờ", "pending")} </i>${h.side > 0 ? "Long" : "Short"}</span></span><b class="lpx" data-lpx="${esc(k)}">${px(h.c0)}</b></div>
      <div class="r1s">${accT("paper")} ${bi("Bắt râu sập · sốc", "Wick Catcher · shock")} ${h.side > 0 ? "−" : "+"}${nf(Math.abs(h.R || 0) / 100, 1)}% · z ${nf(h.z, 1)}${gC(k)}</div>
      ${h.lv.map((l) => `<div class="sc-lvl"><span>${l.f ? "✅" : "⏳"} <i class="lw">${bi("mức", "level")} </i>${nf(l.d, 1)}× <i class="lw">${bi("ở", "at")} </i><b>${px(l.px)}</b></span><small class="faint" data-lgap="${esc(k)}" data-px="${l.px}" data-sd="${h.side}" data-f="${l.f ? 1 : 0}">${l.f ? bi("đã khớp", "filled") : ""}</small></div>`).join("")}
      <div class="r4" data-lt0="${h.t0}" data-lh="${(h.exp - h.t0) / 1000}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("còn chờ khớp", "waiting to fill")}</small></div></div>`;
  const hcard = (k, h) => withMx(hcard0(k, h), "pp:" + k, `lệnh chờ ${k.split(":")[0]} (sàn thử)`, false, { nofill: 1, paper: 1 }, h.lv.some((l) => !l.f));
  const lvEst = (e) => (e.pos?.q > 0 ? { pk: e.k || e.sym.replace(/USDT$/, "") + ":F", e: e.pos.ap, q: e.pos.q, sd: e.side, f0: e.fees || 0, rp: +e.prp || 0, fr: C.fee_t, fund: e.fund ?? null, sl: 0.05, pend: e.lv.filter((l) => l.st === "open" || l.st === "wait").length } : { nofill: 1 });
  // đòn bẩy & loại ký quỹ – ở dòng thứ 2 (luôn hiện, tự xuống dòng) thay vì dòng đầu (bị ẩn khi thẻ hẹp)
  const mgT = (lev, iso) => `<span class="sc-acc mg ${iso ? "iso" : "cross"}" title="${iso ? bi("Ký quỹ cô lập: thanh lý chỉ mất ký quỹ của lệnh này", "Isolated margin: liquidation only loses this trade's margin") : bi("Ký quỹ chéo: cả số dư futures dùng chung cho lệnh này", "Cross margin: the whole futures balance backs this trade")}">x${nf(lev || 1, 0)} · ${iso ? bi("cô lập", "isolated") : bi("chéo", "cross")}</span>`;
  const accT = (a) => `<span class="sc-acc ${a}">${EIC[a === "paper" ? "paper" : "live"]}${a === "paper" ? bi("Sàn thử", "Paper") : a === "live" ? bi("Binance thật", "Binance live") : "Binance Demo"}</span>`;      // biểu tượng đơn sắc thay emoji màu
  const lvAcc = () => accT(LV?.env === "live" ? "live" : "demo");
  // 1 mẫu thẻ duy nhất cho lệnh Binance (trang Tổng quan và thẻ Binance dùng chung) – cùng bố cục với thẻ sàn thử
  const sg$ = (v) => (nz(v, 2) > 0 ? "+" : "") + usd2(v);      // khai báo TRƯỚC lvCard (thẻ lệnh Binance có funding dùng ngay khi vẽ – khai sau = lỗi "Cannot access before initialization")
  const lvCard = (e) => { const k = e.k || e.sym.replace(/USDT$/, "") + ":F", P = e.pos || {}, pend = e.lv.filter((l) => l.st === "open" || l.st === "wait"), t0 = Date.parse(e.t0 + "Z"), ex = Date.parse(e.exp + "Z"), sh = e.side > 0 ? "−" : "+";
    return withMx(`<div class="sc-oc lv ${P.q > 0 ? "" : "pend "}${e.side > 0 ? "L" : "S"}" data-hl="bot:${esc(e.sym)}"><div class="r1"><span>🪝 <b>${scK(k)}</b> <span class="${e.side > 0 ? "up" : "down"}">${P.q > 0 ? "" : `<i class="pw">${bi("chờ ", "pending ")}</i>`}${e.side > 0 ? "Long" : "Short"}</span></span><b class="lpx" data-lpx="${esc(k)}">—</b></div>
      <div class="r1s">${lvAcc()} ${bi("Bắt râu sập", "Wick Catcher")}${e.R ? ` · ${bi("sốc", "shock")} ${sh}${nf(Math.abs(e.R) / 100, 1)}%` : ""}${gC(k)}</div>
      ${P.q > 0 ? `<div class="r2" data-lpnl="${esc(k)}" data-e="${P.ap}" data-q="${P.q}" data-sd="${e.side}" data-f0="${e.fees || 0}" data-fr="${C.fee_t}" data-sl="${e.stop || 0}" data-tp="0" data-fund="${isNum(e.fund) ? e.fund : 0}" data-rp="${+e.prp || 0}" data-bal="${EQB || ""}" data-norg="1"><b>—</b></div>
      ${ladder(k, { ep: P.ap, mk: SCL.px[k] || P.ap, t0: P.t1 }, e.side, e.stop || 0, 0, uxPx("lv:" + e.id))}
      <div class="r3"><small>${bi("vào TB", "avg entry")} <b>${px(P.ap)}</b> · ${qty(P.q)} · ${bi("giá trị", "size")} <b>${usd2(P.q * P.ap)}</b>${isNum(e.fund) && nz(e.fund, 3) ? ` · <span class="${cls(e.fund)}">funding ${sg$(e.fund)}</span>` : ""}</small>${e.stop ? `<small class="down" data-lsd="${esc(k)}" data-sl="${e.stop}" data-sd="${e.side}">${bi("cắt lỗ trên sàn", "exchange stop")} ${px(e.stop)}</small>` : ""}</div>` : ""}
      ${e.lv.map((l, i) => `<div class="sc-lvl"><span>${{ open: "⏳", wait: "🕒", filled: "✅", cxl: "✖" }[l.st] || ""} <i class="lw">${bi("mức", "level")} </i>${i + 1}<i class="lw"> ${bi("ở", "at")}</i> <b>${px(l.px)}</b> <small class="faint">· ${qty(l.q)}${l.fq > 0 && l.st !== "filled" ? ` (${bi("khớp", "filled")} ${qty(l.fq)})` : ""}</small></span><small class="faint" data-lgap="${esc(k)}" data-px="${l.px}" data-sd="${e.side}" data-f="${l.st === "open" || l.st === "wait" ? 0 : 1}"${l.st === "cxl" ? " data-cx" : ""}>${l.st === "filled" ? bi("đã khớp", "filled") : l.st === "cxl" ? bi("đã huỷ", "cancelled") : l.st === "wait" ? bi("chờ giá tới gần mới gửi", "sent when price is near") : ""}</small></div>`).join("")}
      ${P.q > 0 ? `<div class="r4" data-lt0="${P.t1}" data-lh="${(e.hold || 60) * 60}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("tự đóng sau", "auto-closes after")} ${nf(e.hold || 60, 0)}${bi(" phút", " min")}</small></div>` : pend.length && Date.now() < ex ? `<div class="r4" data-lt0="${t0}" data-lh="${(ex - t0) / 1000}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("còn chờ khớp", "waiting to fill")}</small></div>` : ""}</div>`, "lv:" + e.id, `${e.sym.replace(/USDT$/, "")} ${e.side > 0 ? "Long" : "Short"} trên Binance ${LV?.env === "live" ? "THẬT" : "Demo"}`, LV?.env === "live", lvEst(e), pend.length > 0 && Date.now() < ex);
  };
  const lcard = lvCard;
  const openCards = [...POS.map(([k, p]) => pcard(k, p)), ...Object.entries(HK).map(([k, h]) => hcard(k, h)), ...(LV?.ev || []).map(lcard)].join("");
  const openPanel = panel("📌 Đang mở & đang chờ", openCards ? `<div class="sc-ocs">${openCards}</div>` : empty(bi(`Chưa có lệnh nào đang mở. 🪝 Bắt râu sập chờ cú sốc ≥ ${nf(C.hk_r / 100, 1)}%/phút – vài lần mỗi ngày, có ngày không có.`, `No open trades. 🪝 Wick Catcher waits for a ≥ ${nf(C.hk_r / 100, 1)}%/minute shock – a few times a day, some days none.`)), bi(`${POS.length} lệnh · ${Object.keys(HK).length} chờ khớp${LV?.ev?.length ? ` · ${LV.ev.length} trên Binance` : ""}`, `${POS.length} open · ${Object.keys(HK).length} pending${LV?.ev?.length ? ` · ${LV.ev.length} on Binance` : ""}`));
  // ---------------------------------------------------------------- (B) biểu đồ: tài sản + điểm đóng lệnh, lời/lỗ cộng dồn theo phương pháp
  const EQ = X.eqs || [], m0 = EQ.length ? EQ[0][0] : 0, tm = (m) => new Date(m * 60000).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  const mk = EQ.map(() => null), mkc = EQ.map(() => null);
  AT.forEach((t) => { const m = Math.floor(Date.parse(t.t1 + "Z") / 60000) - m0; if (m >= 0 && m < EQ.length) { mk[m] = EQ[m][1]; mkc[m] = t.usd >= 0 ? css("--up") : css("--down"); } });
  // 💰 mốc nạp thêm tiền ảo (máy chủ ghi [phút, số tiền])
  const dpA = EQ.map(() => null), DPL = (X.depL || []).filter(([m]) => m >= m0 && EQ.length); let DPN = 0;
  for (const [m, a] of DPL) { const i = EQ.findIndex((q) => q[0] >= m); if (i >= 0) { dpA[i] = EQ[i][1]; DPN += +a || 0; } }
  const eqChart = EQ.length > 2 ? lineSvg([{ name: "Tài sản (USDT)", color: css("--brand"), width: 2, pts: EQ.map(([m, v]) => ({ x: tm(m), y: v })) }, { name: "Đóng lệnh", dots: true, color: css("--ink-2"), pts: mk.map((y, i) => ({ x: tm(EQ[i][0]), y, c: mkc[i] })) }, ...(DPN ? [{ name: bi("Nạp thêm tiền ảo", "Virtual top-up"), dots: true, color: "#E0A23A", pts: dpA.map((y, i) => ({ x: tm(EQ[i][0]), y })) }] : [])], { h: 200, dec: 2 }) : empty("Đường tài sản hiện sau vài phút chạy.");
  const ATs = AT.slice().sort((a, b) => (a.t1 < b.t1 ? -1 : 1));
  let ch = 0, cs = 0; const stp = ATs.map((t) => { if (t.strat === "hook") ch += t.usd || 0; else cs += t.usd || 0; return { x: hms(t.t1), h: +ch.toFixed(3), s: +cs.toFixed(3) }; });
  const stChart = stp.length > 1 ? lineSvg([{ name: "🪝 Bắt râu sập", color: css("--brass") || css("--brand"), width: 2, pts: stp.map((p) => ({ x: p.x, y: p.h })) }, { name: "⚡ Lướt giây", color: css("--ink-2"), width: 1.5, pts: stp.map((p) => ({ x: p.x, y: p.s })) }], { h: 160, dec: 2, zero: true }) : empty("Chưa đủ lệnh để vẽ.");
  // 🧪 Thử nghiệm (SwingLab – Short niêm yết / Short bơm): giữ nhiều ngày nên tính riêng, kèm lệnh đang mở & lời/lỗ tạm tính
  const swRows = () => {
    if (!SWX) return `<tr><td class="l">🚀 ${bi("Short bơm / niêm yết", "Pump / listing shorts")}<br><small class="faint">${bi("chưa chạy – máy chủ riêng cần cập nhật bản mới", "not running – update your server")}</small></td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;      // đủ 5 ô như các dòng khác (trước: 1 ô gộp 4 cột → bảng hẹp ẩn cột thì dòng này trống trơn)
    return ["list", "pump"].filter((k) => SWX[k]).map((k) => { const B = SWX[k], H = B.hist || [], st = B.st || {}, op = (B.pos || []).length, up = (B.pos || []).reduce((a, x) => a + (xNet({ ...x, k }, "paper") || 0), 0);
      return `${sRow(`${TT[k === "list" ? "list" : "pump"].ic} ${k === "list" ? bi("Short niêm yết", "Short listings") : bi("Short bơm", "Short pumps")}`, { n: st.n || 0, win: st.win || 0, net: st.pnl || 0, bps: H.reduce((a, x) => a + (x.pct || 0) * 100, 0) * ((st.n || 0) / Math.max(1, H.length)) })}${op ? `<tr><td class="l faint" colspan="5"><small>↳ ${op} ${bi("lệnh đang mở", "open")} · ${bi("tạm tính", "unrealized")} <b class="${cls(up)}">${nz(up, 2) > 0 ? "+" : ""}${usd2(up)}</b></small></td></tr>` : ""}`; }).join("");
  };
  // 🧪 phương pháp phòng thử nghiệm anh đã bật sàn thử (worker/labx.js giữ danh mục bằng tiền ảo) – trước không có dòng nào nên bật lên mà bảng không thấy (Jason 12/12)
  const lxRows = () => {
    // TỪNG bật là hiện (Jason 12/12: "không từng bật là phải lên rồi"): đang bật · đã có cấu hình lx (bật rồi tắt) · máy chủ đã từng giữ danh mục (có vốn / lệnh / lịch sử)
    const LM = X.lx?.m || {}, ever = (k) => { const B = LM[k]; return !!(B && (B.st?.n || B.n || B.cap || B.id || B.hist?.length)); };
    const on = Object.keys(C.lx || {}).filter((k) => C.lx[k]?.paper), ks = [...new Set([...on, ...Object.keys(C.lx || {}).filter((k) => k !== "DEF"), ...Object.keys(LM).filter(ever)])];
    if (!ks.length) return "";
    if (!X.lx) return `<tr><td class="l">🗂 ${bi("Danh mục theo ngày", "Daily portfolios")} · ${on.length} ${bi("phương pháp đã bật", "enabled")}<br><small class="faint">${bi("chưa chạy – máy chủ riêng cần cập nhật bản mới", "not running – update your server")}</small></td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;
    return ks.map((k) => { const B = LM[k] || {}, st = B.st || {}, H = B.hist || [], op = B.n || 0, up = B.upnl || 0, nm = B.name || (LABD?.methods || []).find((L) => L.id === k)?.name || k;
      const wait = !op && !st.n ? `<tr><td class="l faint" colspan="5"><small>↳ ${!C.lx?.[k]?.paper ? bi("đã tắt sàn thử · chưa có lệnh nào đóng", "paper off · no closed trades") : C.lx?.[k]?.paper ? (B.tg && !B.tg.nl ? bi("đã bật · hôm nay danh mục mục tiêu trống – chờ tín hiệu", "on · today's target is empty – waiting for a signal") : bi("đã bật · chờ lượt đồng bộ 10 phút tới", "on · waiting for the next 10-minute sync")) : ""}</small></td></tr>` : "";
      return `${sRow(`🗂 ${esc(nm)}`, { n: st.n || 0, win: st.win || 0, net: st.pnl || 0, bps: H.reduce((a, x) => a + (x.pct || 0) * 100, 0) * ((st.n || 0) / Math.max(1, H.length)) })}${op ? `<tr><td class="l faint" colspan="5"><small>↳ ${op} ${bi("lệnh đang mở", "open")} · ${bi("tạm tính", "unrealized")} <b class="${cls(up)}">${nz(up, 2) > 0 ? "+" : ""}${usd2(up)}</b></small></td></tr>` : wait}`; }).join("");
  };
  const stTable = `<div class="tw"><table class="rs"><thead><tr><th class="l">Phương pháp</th><th>Lệnh</th><th>Thắng</th><th>Ròng (USDT)</th><th>TB / lệnh (%)</th></tr></thead><tbody>${sRow("🪝 Bắt râu sập", bh)}${sRow("⚡ Lướt giây", bsec)}${swRows()}${lxRows()}</tbody></table></div>`;
  // ---------------------------------------------------------------- (C) dòng sự kiện trực tiếp, phân loại & lọc
  // 3 chiều lọc độc lập: NGUỒN (phương pháp) · LOẠI (lệnh / bộ lọc / funding / lỗi…) · TÀI KHOẢN (sàn thử / Binance) – trước "Binance" nằm lẫn trong LOẠI
  //   → lệnh đặt / khớp trên Binance không vào "Lệnh", còn "Hệ thống" trùng tên ở 2 hàng (Jason 02/12 "còn gì không consistent")
  const EVC = [["all", "Mọi loại"], ["trade", "Lệnh"], ["skip", "Bộ lọc chặn"], ["fix", "Tự sửa & dừng"], ["fund", "Funding"], ["err", "Lỗi"], ["sys", "Hệ thống"]];
  const evCat = (e) => (/BỎ QUA/.test(e.m) ? "skip" : /⚠️|lỗi|thất bại|từ chối/i.test(e.m) || e.k === "err" ? "err" : /💸|funding/i.test(e.m) && !/🧾/.test(e.m) ? "fund" : /⛔|🔁|nghỉ|Dừng|chạy lại|chạy tiếp|Sang ngày|mục tiêu/i.test(e.m) ? "fix"
    : /Khớp|Đóng|đóng|chờ (mua|bán)|đặt lệnh|đã huỷ|huỷ lệnh|💰|🔻|🪝|⚡|⚓|🔍|🛡️|🏁|🧾|✋|📋|⏱|cắt lỗ|chốt lời|vào ngay|Long|Short/i.test(e.m) ? "trade" : "sys");
  const EVA = [["all", "Mọi tài khoản"], ["bot", "Sàn thử"], ["lv", "Binance"]];
  const evAcc = (e) => (e.s === "lv" || /TIỀN THẬT|Binance (thật|Demo)/.test(e.m || "") ? "lv" : "bot");
  // nguồn của mỗi dòng nhật ký (thuộc phương pháp nào) – nhãn màu trên từng dòng + lọc theo nguồn
  // tên + biểu tượng nguồn khớp bộ lọc "Mọi phương pháp" ở Kết quả & sổ lệnh (🪝 ⚡ ✋); lệnh tay có nguồn riêng (trước rơi vào "Hệ thống")
  const EVSRC = [["all", "Mọi nguồn"], ["hook", "🪝 Bắt râu sập"], ["sec", "⚡ Lướt giây"], ["sw", "🚀 Short bơm / niêm yết"], ["lab", "🗂 Danh mục theo ngày"], ["q", "📐 Định lượng"], ["man", "✋ Lệnh tay"], ["sys", "Chung"]];
  const evSrc = (e) => { const m = String(e.m || "");
    if (/lệnh tay|^🧾|^📋|^📍|chép lệnh/i.test(m)) return "man";      // trước nhóm thử nghiệm: "📋 Chép 🧪 Short bơm → Binance" là lệnh tay của anh
    if (/^[🔬🗂]/u.test(m)) return "lab";
    if (/^[🧪🚀]|Short (coin )?(vừa )?bơm|niêm yết|thử nghiệm/iu.test(m)) return "sw";
    if (/^📐|^🔗|^📉|^💸 Funding cực|^📦|^〰️|^🌊|định lượng/i.test(m)) return "q";
    if (/🪝|⚓|râu|lệnh chờ|chờ (mua|bán)|giá không tới|^🔍|cú sốc|bắt/i.test(m)) return "hook";
    if (/⚡|lướt|Mở (Long|Short)|taker|maker|sổ lệnh|chốt ngày|mục tiêu/i.test(m)) return "sec";
    return "sys"; };
  const EVS = [...(X.log || []).map((l) => ({ t: l.t, m: l.m, k: l.k, n: l.n || 0, t0: l.t0, s: "bot" })), ...(LV?.log || []).map((l) => ({ t: l.t, m: l.m, k: l.k, n: l.n || 0, t0: l.t0, s: "lv" }))].map((e) => ({ ...e, c: evCat(e), src: evSrc(e), a: evAcc(e) })).sort((a, b) => (a.t < b.t ? 1 : -1))
    .reduce((A, e) => {      // thông báo hệ thống lặp lại (chỉ khác con số) → gộp 1 dòng "×n" (bản máy chủ mới tự gộp; đây là cho số liệu cũ)
      const sig = String(e.m).replace(/[\d.,]+/g, "#"), g = e.src === "sys" ? A.slice(-4).find((x) => x.src === "sys" && x.s === e.s && x.sig === sig) : null;
      if (g) { g.n = (g.n || 1) + (e.n || 1); g.t0 = e.t0 || e.t; return A; }
      A.push({ ...e, sig }); return A; }, []);
  if (window.__scEvA === undefined && C.lv_on && (LV?.log || []).length) window.__scEvA = "lv";      // Nhật ký: mặc định lọc tài khoản Binance (tiền thật) trước
  const EVF = EVC.some(([k]) => k === window.__scEvF) ? window.__scEvF : "all", EVS_F = EVSRC.some(([k]) => k === window.__scEvS) ? window.__scEvS : "all", EVA_F = EVA.some(([k]) => k === window.__scEvA) ? window.__scEvA : "all";
  const SRCT = Object.fromEntries(EVSRC), ACC = LV?.env === "live" || C.lv_env === "live" ? "Binance thật" : "Binance Demo";
  const evIco = { trade: "🔔", skip: "🚫", fix: "🔁", lv: "💵", fund: "💸", err: "⚠️", sys: "⚙️" };
  // chữ hiện: số kiểu VN + tên coin không đuôi USDT (ICNTUSDT → ICNT, giống thẻ lệnh / sổ lệnh) + MUA/BÁN viết thường như các dòng khác
  const evTxt = (m) => viDec(m).replace(/\b([A-Z0-9]{2,15})USDT\b/g, "$1").replace(/\b(MUA|BÁN)\b/g, (w) => w.toLowerCase());
  // mỗi sự kiện thuộc ngày nào (giờ VN): dải ngày chen giữa danh sách + lọc theo ngày
  const evD = (t) => { try { return vnDayOf(String(t).slice(0, 19)); } catch (e) { return ""; } }, EVTD = vnToday(), EVYD = new Date(Date.parse(EVTD + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  const dLab = (d) => (d === EVTD ? bi("Hôm nay", "Today") : d === EVYD ? bi("Hôm qua", "Yesterday") : new Date(d + "T00:00:00Z").toLocaleDateString(LOC, { weekday: "long", timeZone: "UTC" })) + ` · ${ddmm(d)}`;
  const EVDAYS = [...new Set(EVS.map((e) => evD(e.t)).filter(Boolean))].sort().reverse(), EVDF = EVDAYS.includes(window.__scEvD) ? window.__scEvD : "all";
  const feedLis = (L, chips) => { let last = ""; return L.map((e) => { const d = evD(e.t), hide = chips && ((EVF !== "all" && e.c !== EVF) || (EVS_F !== "all" && (e.src || evSrc(e)) !== EVS_F) || (EVA_F !== "all" && (e.a || evAcc(e)) !== EVA_F) || (EVDF !== "all" && d !== EVDF)), h = d && d !== last ? `<li class="sc-fday" data-d="${d}">${esc(dLab(d))}</li>` : ""; last = d || last;
    const src = e.src || evSrc(e), lv = (e.a || evAcc(e)) === "lv";
    // nhãn tài khoản: mọi dòng của Binance đều có (trước dòng "Chung"/lệnh tay thiếu); dòng chung của sàn thử thì thôi cho gọn
    const tags = `<span class="sc-ftg s-${src}">${SRCT[src] || "Chung"}</span>${src !== "sys" || lv ? `<span class="sc-ftg a-${lv ? "lv" : "bot"}">${lv ? ACC : "Sàn thử"}</span>` : ""}${e.n > 1 ? `<span class="sc-ftg rep" title="Lặp lại ${e.n} lần${e.t0 ? ` từ ${hms(e.t0)}` : ""}">×${e.n}</span>` : ""}`;
    return `${h}<li data-c="${e.c}" data-src="${src}" data-a="${lv ? "lv" : "bot"}" data-d="${d}" class="${e.k || ""}" ${hide ? "hidden" : ""} title="${esc(evTxt(e.m))}"><span class="sc-fi">${evIco[e.c]}</span><span class="sc-ft">${hms(e.t)}</span><span class="sc-fm"><span class="sc-ftgs">${tags}</span>${esc(evTxt(e.m))}</span></li>`; }).join(""); };
  const feed = (L, chips) => `${chips ? `<div class="bseg sc-evf sc-evs" aria-label="Lọc theo nguồn">${EVSRC.map(([k, t]) => { const n = k === "all" ? L.length : L.filter((e) => e.src === k).length; return n || k === "all" ? `<button type="button" data-scevs="${k}" class="${k === EVS_F ? "on" : ""}">${t} <small class="faint" data-noi18n>${n}</small></button>` : ""; }).join("")}</div>` : ""}${chips ? `<div class="bseg sc-evf">${EVC.map(([k, t]) => { const n = k === "all" ? L.length : L.filter((e) => e.c === k).length; return n || k === "all" ? `<button type="button" data-scev="${k}" class="${k === EVF ? "on" : ""}">${t} <small class="faint" data-noi18n>${n}</small></button>` : ""; }).join("")}</div>` : ""}
    <div class="fd-sz bseg" role="radiogroup" aria-label="${bi("Độ dài khung sự kiện", "Event list size")}">${[["s", "S", bi("Gọn – mỗi sự kiện 1 dòng", "Short – one line per event")], ["m", "M", bi("Vừa", "Medium")], ["l", "L", bi("Lớn – hiện đủ chữ", "Large – full text")]].map(([k, t, tt]) => `<button type="button" role="radio" data-fdsz="${k}" title="${tt}" aria-label="${tt}" class="${k === fdSz() ? "on" : ""}" aria-checked="${k === fdSz()}">${t}</button>`).join("")}</div>
    ${chips ? `<div class="sc-evrow"><div class="bseg sc-eva" aria-label="${bi("Lọc theo tài khoản", "Filter by account")}">${EVA.map(([k, t]) => { const n = k === "all" ? L.length : L.filter((e) => e.a === k).length; return n || k === "all" ? `<button type="button" data-sceva="${k}" class="${k === EVA_F ? "on" : ""}">${k === "lv" ? ACC : t} <small class="faint" data-noi18n>${n}</small></button>` : ""; }).join("")}</div>` : ""}${chips && EVDAYS.length > 1 ? `<div class="bseg sc-evd" aria-label="Lọc theo ngày"><button type="button" data-scevd="all" class="${EVDF === "all" ? "on" : ""}">${bi("Mọi ngày", "All days")}</button>${EVDAYS.map((d) => `<button type="button" data-scevd="${d}" class="${EVDF === d ? "on" : ""}">${esc(d === EVTD ? bi("Hôm nay", "Today") : d === EVYD ? bi("Hôm qua", "Yesterday") : ddmm(d))} <small class="faint" data-noi18n>${L.filter((e) => evD(e.t) === d).length}</small></button>`).join("")}</div>` : ""}${chips ? "</div>" : ""}
    <ul class="sc-feed" data-f="${chips ? EVF : "all"}">${feedLis(L, chips) || `<li class="faint">Chưa có sự kiện.</li>`}</ul>`;
  // ---------------------------------------------------------------- (D) Bắt râu sập: lệnh đã đóng + biểu đồ cú sốc, kiểm chứng bộ lọc bằng lệnh ảo
  const HT = AT.filter((t) => t.strat === "hook").slice().reverse();
  const HV = X.hkv || {}, HVS = HV.S || {}, realB = bh?.n ? bh.bps / bh.n : null;
  const FNM = { vol: bi(`Khối lượng < ${nf(C.hk_v, 0)}× bình thường`, `Volume < ${nf(C.hk_v, 0)}× normal`), r15: bi(`"Xả sau bơm" – Short (15 phút > ${nf(C.hk_r15 / 100, 1)}%)`, `"Dump after pump" – Short (15 min > ${nf(C.hk_r15 / 100, 1)}%)`), f6: bi(`Đã có cú sốc khác trong ${nf(C.hk_f6, 0)} giờ`, `Another shock within ${nf(C.hk_f6, 0)} h`), knife: bi(`"Dao rơi" (4 giờ > ${nf(C.hk_knife, 0)}%)`, `"Falling knife" (4 h > ${nf(C.hk_knife, 0)}%)`), fund: bi(`Phải trả funding ≥ ${nf(C.hk_fund / 100, 2)}%`, `Would pay funding ≥ ${nf(C.hk_fund / 100, 2)}%`) };
  // KẾT LUẬN có kiểm định: chỉ nói "đúng" / "xem lại" khi chênh lệch vượt 2 lần sai số chuẩn; không thì "chưa rõ – cần thêm mẫu".
  // Độ lệch chuẩn lấy từ tổng bình phương máy chủ ghi (q); số cũ chưa có thì ước bằng độ lệch của các lệnh Bắt râu sập gần nhất.
  const sdQ = (q) => (q?.n > 2 ? Math.sqrt(Math.max(0, (q.sq - (q.s * q.s) / q.n) / (q.n - 1))) : null);
  const HTn = HT.map((t) => t.net).filter(isNum), sdHT = HTn.length > 4 ? Math.sqrt(HTn.reduce((a, v) => a + (v - HTn.reduce((p, q) => p + q, 0) / HTn.length) ** 2, 0) / (HTn.length - 1)) : null;
  const sdR = sdQ(bh?.q) ?? sdHT ?? 1000;
  const vStat = (s) => { if (!s || (s.f || 0) < 5) return null; const m = s.sum / s.f, sdB = sdQ(s.q?.n >= 5 ? s.q : null) ?? sdR, seB = sdB / Math.sqrt(s.f), se = realB != null && bh?.n ? Math.sqrt(seB * seB + (sdR * sdR) / bh.n) : null; return { m, seB, se, d: realB != null ? m - realB : null }; };
  const verdict = (s) => { if (!s || (s.f || 0) < 5) return `<span class="pill" title="${esc(bi("Cần ít nhất 5 lệnh ảo khớp mới đánh giá", "Needs at least 5 virtual fills"))}">${bi(`thiếu mẫu ${s?.f || 0}/5`, `need data ${s?.f || 0}/5`)}</span>`;
    const V = vStat(s), tip = (t) => ` title="${esc(t)}"`;
    if (V.m + 2 * V.seB < 0) return `<span class="pill buy"${tip(bi(`Lệnh bị chặn TB ${nf(V.m, 0)} ± ${nf(2 * V.seB, 0)} bps – lỗ rõ ràng`, ""))}>${bi("✅ đúng · tránh lỗ", "✅ right · avoided losses")}</span>`;
    if (V.se != null && -V.d > 2 * V.se) return `<span class="pill buy"${tip(bi(`Kém lệnh thật ${nf(-V.d, 0)} bps, sai số ±${nf(2 * V.se, 0)} bps`, ""))}>${bi("✅ đúng · kém lệnh thật", "✅ right · worse than live")}</span>`;
    if (V.se != null && V.d > 2 * V.se) return `<span class="pill warn"${tip(bi(`Hơn lệnh thật ${nf(V.d, 0)} bps, vượt sai số ±${nf(2 * V.se, 0)} bps`, ""))}>${bi("⚠️ xem lại · bị chặn tốt hơn", "⚠️ review · blocked did better")}</span>`;
    const need = V.se != null && V.d ? Math.ceil(s.f * ((2 * V.se) / Math.max(30, Math.abs(V.d))) ** 2) : null;
    return `<span class="pill"${tip(bi(`Chênh với lệnh thật ${V.d != null ? (V.d >= 0 ? "+" : "") + nf(V.d, 0) : "—"} bps, sai số ±${V.se != null ? nf(2 * V.se, 0) : "—"} bps – chưa phân biệt được với may rủi`, ""))}>${bi("chưa rõ", "unclear")}${need && need > s.f && need < 5000 ? ` <small>· cần ~${nf(need, 0)}</small>` : ""}</span>`; };
  const FSUB = { vol: [["vol_hi", bi(`↳ khối lượng 5× – ${nf(C.hk_v, 0)}×`, `↳ volume 5× – ${nf(C.hk_v, 0)}×`)], ["vol_lo", bi("↳ khối lượng < 5×", "↳ volume < 5×")]] };
  const fRow = (k, t, sub) => { const s = HVS[k], V = vStat(s);
    if (sub && !s) return `<tr class="sc-fsub"><td class="l">${t}</td><td colspan="5" class="faint sc-fwait">${bi("chưa có số – đếm từ khi VPS chạy bản mới", "no data yet – counts once the VPS runs the new version")}</td></tr>`;
    return `<tr class="${sub ? "sc-fsub" : ""}"><td class="l">${t}</td><td>${nf(s?.n || 0, 0)}</td><td>${nf(s?.f || 0, 0)}</td><td class="${s?.f ? cls(s.sum) : ""}">${s?.f ? `<b>${bps(s.sum / s.f, 0)}</b>` : "—"}${V ? `<small class="faint sc-pm">±${nf(2 * V.seB, 0)}</small>` : ""}</td><td>${s?.f ? nf(s.win / s.f * 100, 0) + "%" : "—"}</td><td class="sc-fv">${verdict(s)}</td></tr>`; };
  const fRows = Object.entries(FNM).map(([k, t]) => fRow(k, t) + (FSUB[k] || []).map(([k2, t2]) => fRow(k2, t2, true)).join("")).join("");
  const fRecent = (HV.L || []).slice().reverse().slice(0, 12).map((v) => `<li><small class="faint">${hms(v.at)}</small> ${scK(v.k)} <span class="${v.side > 0 ? "up" : "down"}">${v.side > 0 ? "L" : "S"}</span> <small>${bi("sốc", "shock")} ${nf(v.R / 100, 1)}% · ${esc(FNM[v.why] || v.why)}</small> → ${v.nf ? `<b class="${cls(v.net)}">${bps(v.net, 0)} bps</b> ${bi("nếu đã vào", "if taken")}` : `<span class="faint">${bi("giá không tới mức chờ", "price never reached the levels")}</span>`}</li>`).join("");
  const filterPanel = panel("🧪 Bộ lọc có đúng không? – đi theo ảo các cú sốc bị chặn", `<div class="tw"><table class="rs sc-flt keep"><thead><tr><th class="l">Bộ lọc</th><th title="${esc(bi("Số cú sốc bộ lọc này đã chặn", "Shocks this filter blocked"))}">Bị chặn</th><th title="${esc(bi("Số lệnh ảo đã khớp giá thật", "Virtual orders that filled on real prices"))}">Ảo khớp</th><th title="${esc(bi("Lời/lỗ trung bình nếu đã vào, sau phí; ± = 2 sai số chuẩn", "Average P/L if taken, after fees; ± = 2 standard errors"))}">TB lẽ ra (bps)</th><th>Thắng</th><th class="l">Kết luận</th></tr></thead><tbody>${fRows}</tbody>
      <tfoot><tr><td class="l"><b>${bi("Lệnh thật đã vào (để so)", "Live trades taken (baseline)")}</b></td><td>—</td><td>${nf(bh?.n || 0, 0)}</td><td class="${cls(realB)}"><b>${realB != null ? bps(realB, 0) : "—"}</b>${realB != null && bh?.n ? `<small class="faint sc-pm">±${nf((2 * sdR) / Math.sqrt(bh.n), 0)}</small>` : ""}</td><td>${bh?.n ? nf(bh.win / bh.n * 100, 0) + "%" : "—"}</td><td></td></tr></tfoot></table></div>
    ${fRecent ? `<p class="sbh">Gần đây</p><ul class="bot-rl sc-fr">${fRecent}</ul>` : ""}
    ${info(bi(`<p>Mỗi cú sốc bị bộ lọc chặn, bot vẫn "đặt" 2 lệnh chờ <b>ảo</b> y hệt lệnh thật (không tốn tiền): khớp theo giá Binance thật (phải xuyên qua giá chờ 0,05%), giữ ${nf(C.hk_h, 0)} phút rồi thoát theo giá mua/bán thật, trừ phí maker + taker như lệnh thật. Bộ lọc <b>đúng</b> khi các lệnh nó chặn trung bình lỗ, hoặc kém hẳn lệnh thật bot đã vào. Cần ít nhất 5 lệnh ảo khớp; chỉ kết luận "đúng" / "xem lại" khi chênh lệch với lệnh thật vượt 2 lần sai số chuẩn (số ± dưới mỗi ô) – lời/lỗ từng lệnh dao động khoảng ±1.000 bps nên mẫu nhỏ rất dễ đánh lừa. Bộ lọc khối lượng chia thêm 2 nhóm (5× tới ngưỡng, dưới 5×) để biết nên hạ ngưỡng tới đâu. Số liệu đếm từ lúc máy chủ cập nhật bản này.</p>`, `<p>For every shock a filter blocks, the bot still "places" the same 2 limit orders <b>virtually</b> (no money involved): they fill on real Binance prices (price must trade 0.05% through the level), are held ${nf(C.hk_h, 0)} minutes and exit at the real bid/ask, minus the same maker + taker fees as live trades. A filter is <b>right</b> when the trades it blocks lose on average, or do clearly worse than the trades the bot actually took. At least 5 virtual fills are needed before a verdict; more is better. Counting started when the server got this version.</p>`), bi("ⓘ Giải thích", "ⓘ Explain"))}`, HV.open ? bi(`${HV.open} cú sốc đang theo dõi ảo`, `${HV.open} shocks tracked virtually`) : bi("kiểm chứng trực tiếp", "live check"));
  // ---------------------------------------------------------------- 💵 BINANCE (Demo / thật) – theo dõi y như sàn thử: tài sản, giá trực tiếp, lệnh mở/chờ, lệnh đã đóng, so với sàn thử
  const LVE = LV?.env || C.lv_env || "demo", LVN = LVE === "live" ? bi("Binance thật", "Binance live") : "Binance Demo", u$ = (v) => (v < 0 ? "−$" : "$") + nf(Math.abs(v), 2);
  const LH = [...(LV?.hist || []).filter((h) => (h.env || LVE) === LVE).map(asMan), ...(LV?.mh || []).filter((h) => (h.env || "live") === LVE)].sort((a, b) => (String(a.t2) < String(b.t2) ? -1 : 1)), LHs = LH.slice().sort((a, b) => (a.t2 < b.t2 ? -1 : 1)), EQL = LV?.eqH?.[LVE] || [], WL = WAL[LVE];
  const lvEq = WL?.fut?.margin ?? lvSt.bal, tdLV = vnToday(), nTd = LH.filter((h) => vnDayOf(h.t2) === tdLV).length;
  // 7 ngày = 7 NGÀY LỊCH gần nhất (giờ VN, tính cả hôm nay), mỗi ngày = tổng lời/lỗ lệnh đã đóng trong ngày đó.
  // Lấy từ danh sách lệnh (đủ & khớp bảng); ngày cũ hơn lệnh xa nhất còn trong danh sách thì dùng số máy chủ lưu theo ngày.
  const LDD = {}, dSrv = window.__scDays?.data?.[LVE]?.days || {}, hMin = LH.length ? LH.map((h) => vnDayOf(h.t2)).sort()[0] : "9999";
  for (const h of LH) { const d = vnDayOf(h.t2); LDD[d] = { usd: (LDD[d]?.usd || 0) + (h.pnl || 0) }; }
  for (const [d, v] of Object.entries(dSrv)) if (d < hMin && !(d in LDD) && isNum(v?.usd) && (v.n || v.usd)) LDD[d] = { usd: v.usd };
  const lvD7 = new Date(Date.parse(vnToday() + "T00:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  const lk7 = Object.keys(LDD).filter((k) => k >= lvD7).sort(), l7 = lk7.map((k) => LDD[k].usd || 0), ls7 = l7.reduce((a, v) => a + v, 0), LT = mAdd(LV?.totE?.[LVE], mSum(LH.filter((h) => h.strat === "man" && !h.ivE))) || LH.reduce((T, h) => { T.n++; T.pnl += h.pnl || 0; T.fees += h.fee || 0; if (h.pnl > 0) T.win++; return T; }, { n: 0, pnl: 0, win: 0, fees: 0 });      // chỉ tài khoản đang xem (thật / Demo)
  // lời/lỗ theo % TỔNG TÀI SẢN Binance (mọi ví) lúc đầu kỳ = tổng hiện tại − lời/lỗ của kỳ
  const TOTL = WL?.total, pTot = (v) => (isNum(v) && TOTL > 0 && TOTL - v > 0 ? v / (TOTL - v) * 100 : null);
  window.__MXT = { real: TOTL, paper: X.eq };
  const pTag = (v) => { const q = pTot(v); return q == null ? "" : ` <em class="sc-ptot ${cls(q)}">${nz(q, 2) > 0 ? "+" : ""}${nf(q, 2)}%</em>`; };
  // 🛡️ giới hạn an toàn chung (cứng trên máy chủ riêng, cộng mọi phương pháp) – thanh đầy = bot không mở thêm lệnh
  const RK = LV?.risk, lvRisk = !RK?.B ? "" : (() => { const L = RK.lim || {}, bar = (lab, v, lim, tip) => { const pc = lim > 0 ? Math.min(100, v / lim * 100) : 0; return `<div class="rk-b ${pc >= 100 ? "full" : pc >= 75 ? "hi" : ""}" title="${esc(tip)}"><span>${lab}</span><i><b style="width:${pc.toFixed(1)}%"></b></i><small>${usd2(v)} / ${usd2(lim)}</small></div>`; };
    const dd = RK.peak > 0 ? (1 - RK.B / RK.peak) * 100 : 0;
    return `<div class="rk"><div class="rk-h">🛡️ ${bi("Giới hạn an toàn chung", "Account-wide safety limits")} <small class="faint">${bi("cứng trong máy chủ – thiết lập đặt nhầm cũng không vượt được; đầy = không mở lệnh mới", "hard-coded on your server – wrong settings can't exceed them")}</small></div>
      ${bar(bi("Ký quỹ", "Margin"), RK.M, RK.B * L.margin, `tối đa ${L.margin * 100}% số dư`)}${bar(bi("Giá trị lệnh", "Notional"), RK.N, RK.B * L.notional, `tối đa ${L.notional}× số dư`)}${bar(bi("Mất tối đa", "Worst case"), RK.W, RK.B * L.worst, `nếu mọi lệnh cùng chạm cắt lỗ / bị thanh lý – tối đa ${L.worst * 100}% số dư`)}
      <div class="rk-b ${dd >= L.dd * 100 ? "full" : dd >= L.dd * 75 ? "hi" : ""}" title="${bi(`số dư thấp hơn mức cao nhất ${L.dd * 100}% thì ngừng mở lệnh mới`, "")}"><span>${bi("Sụt từ đỉnh", "Drawdown")}</span><i><b style="width:${Math.min(100, dd / (L.dd * 100) * 100).toFixed(1)}%"></b></i><small>${nf(Math.max(0, dd), 1)}% / ${L.dd * 100}%</small></div></div>`; })();
  const lvCards = `<dl class="stats sc-kp">${[
    [bi("Tài sản futures", "Futures equity"), isNum(lvEq) ? u$(lvEq) : "—", (() => { const wal = WL?.fut?.wallet ?? lvSt.bal, av = lvSt.avail, mg = isNum(wal) && isNum(av) ? wal - av : null, up = isNum(lvEq) && isNum(wal) ? lvEq - wal : null;
      // 💼 VỐN (giống Sàn thử: vốn · +x%): tài sản lúc máy chủ bắt đầu theo dõi + tiền nạp − tiền rút về sau → lời/lỗ thật so với tiền anh đã bỏ vào
      const Hr = (LV?.eqHr?.[LVE] || []).filter((x) => x[1] > 0), Dy = (LV?.eqDay?.[LVE] || []).filter((x) => x[1] > 0);
      const p0 = Dy.length && (!Hr.length || Dy[0][0] < Hr[0][0] - 1440) ? [Dy[0][0] + 1439, Dy[0][1]] : Hr.length ? [Hr[0][0] + 59, Hr[0][1]] : null;
      const cap = p0 ? p0[1] + (LV?.flow?.[LVE] || []).filter((q) => q[0] > p0[0]).reduce((x, q) => x + (+q[1] || 0), 0) : null, rC = cap > 0 && isNum(lvEq) ? (lvEq / cap - 1) * 100 : null;
      const capTxt = cap > 0 ? `<span title="${esc(bi(`Vốn = tài sản futures lúc bắt đầu theo dõi (${new Date(p0[0] * 60000).toLocaleDateString(LOC)}) + tiền nạp − tiền rút về sau`, `Capital = futures equity when tracking began (${new Date(p0[0] * 60000).toLocaleDateString(LOC)}) + deposits − withdrawals since`))}">${bi("vốn", "capital")} ${usd2(cap)}</span>${rC != null ? ` · <b class="${cls(rC)}">${rC >= 0 ? "+" : ""}${nf(rC, 2)}%</b>` : ""}<br>` : "";
      // khả dụng < ví là do KÝ QUỸ đang giữ cho lệnh đang mở + lệnh chờ trên sàn; tài sản ≠ ví là do lời/lỗ tạm tính – ghi rõ để khỏi phải đoán
      return `${capTxt}${bi("ví", "wallet")} ${isNum(wal) ? usd2(wal) : "—"} · ${bi("khả dụng", "available")} ${isNum(av) ? usd2(av) : "—"}${mg != null && Math.abs(mg) >= 0.01 ? ` · <span title="${esc(bi("Khả dụng = ví − ký quỹ đang giữ cho các lệnh đang mở và lệnh chờ trên Binance", "Available = wallet − margin held for open positions and open orders on Binance"))}">${bi("ký quỹ đang giữ", "margin held")} ${usd2(mg)}</span>` : ""}${up != null && Math.abs(up) >= 0.01 ? ` · ${bi("tạm tính", "unrealized")} <span class="${cls(up)}">${sg$(up)}</span>` : ""}`; })(), 0, "", spark(EQL.map((q) => q[1]), { w: 150, h: 30 })],
    ...(() => {      // hôm nay: tổng · bot · lệnh tay (lệnh tay đang mở: lời/lỗ tạm tính để riêng)
      const td = vnToday(), T = LH.filter((h) => vnDayOf(h.t2) === td), Tb = T.filter((h) => h.strat !== "man"), Tm = T.filter((h) => h.strat === "man"), sum = (A) => A.reduce((a, h) => a + (h.pnl || 0), 0), win = (A) => A.filter((h) => h.pnl > 0).length;
      const sb = sum(Tb), sm = sum(Tm), st = sb + sm, upM = MAN.L.reduce((a, p) => a + manNet(p, C.fee_t ?? 0.05).up, 0), ptM = MAN.L.filter((p) => p.part?.n && vnDayOf(String(p.part.t2).slice(0, 19)) === td).reduce((a, p) => a + (p.part.pnl || 0), 0);
      // 📒 đối chiếu với Binance: app Binance tính ngày từ 07:00 VN (00:00 UTC) và cộng TỪNG khoản lúc phát sinh (chốt lời/lỗ, phí, funding – kể cả lệnh đang mở / đóng bớt);
      //    MyBit tính ngày từ 00:00 VN và cộng CẢ lệnh vào ngày đóng → 2 số lệch nhẹ. Máy chủ đọc sổ thu chi của sàn để hiện số theo cách Binance + bóc tách chênh lệch.
      const BD = LV?.bday?.utc ? LV.bday : null, f$ = (v) => sg$(v || 0);
      const bdTip = BD ? bi(`Theo cách Binance (từ 07:00 sáng giờ VN = 00:00 UTC, cộng từng khoản lúc phát sinh): ${f$(BD.utc.tot)} = chốt lời/lỗ ${f$(BD.utc.rp)} · phí ${f$(BD.utc.fee)} · funding ${f$(BD.utc.fund)}${nz(BD.utc.oth, 2) ? ` · khác ${f$(BD.utc.oth)}` : ""}.\nCùng sổ đó nhưng từ 00:00 giờ VN: ${f$(BD.vn.tot)}.\nMyBit (từ 00:00 VN, cả lệnh tính vào ngày ĐÓNG – phí lúc mở & funding các ngày trước đi theo lệnh): ${f$(st)}.\nChênh với Binance = khác mốc giờ ${f$(BD.vn.tot - BD.utc.tot)} + khác cách ghi nhận ${f$(st - BD.vn.tot)} (phí / funding của lệnh mở hôm trước, funding & đóng bớt của lệnh đang mở). Không gồm lời/lỗ tạm tính của lệnh đang mở.`, `Binance-style (from 00:00 UTC, each item when it happens): ${f$(BD.utc.tot)}; MyBit (from 00:00 VN, whole trade on its close day): ${f$(st)}.`) : "";
      window.__bdInfo = BD ? { BD, st } : null;
      return [[bi("Hôm nay · tổng", "Today · total"), T.length || LV?.day ? sg$(st) + pTag(st) : "—", `${T.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${win(T)}${BD ? ` · <span class="sc-bd" role="button" tabindex="0" title="${esc(bdTip)}">${bi("Binance (từ 7h)", "Binance (UTC day)")} <b class="${cls(BD.utc.tot)}">${f$(BD.utc.tot)}</b> ⓘ</span>` : ""}`, sgn(st), bdTip],
        [`🤖 ${bi("Hôm nay · bot", "Today · bot")}`, Tb.length || LV?.day ? sg$(sb) + pTag(sb) : "—", `${Tb.length} ${bi("lệnh", "trades")} · ${C.lv_daily_on === false ? bi("không tự dừng khi lỗ", "no daily stop") : `${bi("dừng ở −", "stop at −")}${usd2(LV?.size?.dayLim ?? C.lv_cap * C.lv_daily / 100)}`}`, sgn(sb)],
        [`✋ ${bi("Hôm nay · lệnh tay", "Today · manual")}`, Tm.length ? sg$(sm) + pTag(sm) : "$0", `${Tm.length} ${bi("lệnh đóng", "closed")}${MAN.L.length ? ` · ${MAN.L.length} ${bi("đang mở", "open")} ${sg$(upM)}` : ""}${nz(ptM, 2) ? ` · ✂️ ${bi("đã chốt bớt", "partly closed")} ${sg$(ptM)}` : ""}`, sgn(sm)]];
    })(),
    [bi("7 ngày", "7 days"), l7.length ? sg$(ls7) + pTag(ls7) : "—", l7.length ? bi(`${l7.filter((v) => v > 0).length}/${l7.length} ngày lời`, `${l7.filter((v) => v > 0).length}/${l7.length} winning days`) : bi("chưa có số liệu", "no data yet"), sgn(ls7), "", spark(cum(l7), { w: 150, h: 30 })],
    // 📅 TUẦN NÀY (Jason 18/12/2026 "mỗi tuần tôi sẽ lời"): từ thứ Hai 00:00 giờ VN – lệnh đã đóng (bot + tay) · số ngày lời · tách theo nguồn · nguồn kéo lỗ nhiều nhất khi tuần đang lỗ
    (() => { try {
      const td = vnToday(), dw = (new Date(td + "T00:00:00Z").getUTCDay() + 6) % 7, w0 = new Date(Date.parse(td + "T00:00:00Z") - dw * 864e5).toISOString().slice(0, 10);
      const W = LH.filter((h) => vnDayOf(h.t2) >= w0); if (!W.length) return null;
      const SN = Object.fromEntries(Object.entries(TT).map(([k, t]) => [k, `${t.ic} ${bi(...t.s)}`]));      // 🗂️ danh mục loại lệnh TT
      const G = {}; for (const h of W) { const k = ttKey(h); G[k] = (G[k] || 0) + (h.pnl || 0); }
      const nm = (k) => SN[k] || k, s0 = W.reduce((a, h) => a + (h.pnl || 0), 0), E = Object.entries(G).sort((a, b) => b[1] - a[1]), wst = E[E.length - 1];
      const D = [...Array(dw + 1)].map((_, i) => { const d = new Date(Date.parse(w0 + "T00:00:00Z") + i * 864e5).toISOString().slice(0, 10); return W.filter((h) => vnDayOf(h.t2) === d).reduce((a, h) => a + (h.pnl || 0), 0); });
      return [`📅 ${bi("Tuần này", "This week")}`, sg$(s0) + pTag(s0), `${bi("từ thứ Hai", "since Monday")} · ${D.filter((v) => v > 0).length}/${D.length} ${bi("ngày lời", "green days")} · ${E.map(([k, v]) => `${nm(k)} ${sg$(v)}`).join(" · ")}${s0 < 0 && wst && wst[1] < 0 ? ` · <b class="down">⚠️ ${bi("kéo lỗ nhiều nhất", "biggest drag")}: ${nm(wst[0])}</b>` : ""}`, sgn(s0), "", spark(cum(D), { w: 150, h: 30 })];
    } catch { return null; } })(),
    [bi("Tỉ lệ thắng", "Win rate"), LT.n ? nf(LT.win / LT.n * 100, 0) + "%" : "—", LT.n ? bi(`${LT.n} lệnh · ròng ${sg$(LT.pnl)} · phí ${usd2(LT.fees)}${(() => { const f = LH.reduce((a, h) => a + (isNum(h.fund) ? h.fund : 0), 0); return nz(f, 2) ? ` · funding ${sg$(f)}` : ""; })()}`, `${LT.n} trades · net ${sg$(LT.pnl)} · fees ${usd2(LT.fees)}`) : bi("chưa có lệnh", "no trades yet"), sgn(LT.pnl), "", spark(cum(LHs.map((h) => h.pnl)), { w: 150, h: 30 })],
    // 💸 Funding: trước đây chỉ trừ ngầm trong lời/lỗ → tách riêng: 7 ngày (lệnh đã đóng) + đang mở (đã trả thật, chưa đóng) + lệnh trả nặng nhất
    (() => { try { const lc = (sym) => String(sym || "").replace(/USDT$/, ""), F7 = LH.filter((h) => vnDayOf(h.t2) >= lvD7 && isNum(h.fund) && h.fund), f7 = F7.reduce((a, h) => a + h.fund, 0), fT = F7.filter((h) => vnDayOf(h.t2) === vnToday()).reduce((a, h) => a + h.fund, 0);
      const O = [...(LV?.swp?.open || []).map((p) => [p.sym, p.fund]), ...(LV?.ev || []).map((e) => [e.sym, e.fund]), ...MAN.L.map((p) => [p.sym, p.fund])].filter(([, f]) => isNum(f) && f), fo = O.reduce((a, [, f]) => a + f, 0);
      if (!F7.length && !O.length) return null;
      const all = [...F7.map((h) => [lc(h.sym || String(h.k).split(":")[0]), h.fund, 0]), ...O.map(([sym, f]) => [lc(sym), f, 1])].sort((a, b) => a[1] - b[1]), w = all[0], tot = f7 + fo;
      return [`💸 ${bi("Funding · 7 ngày", "Funding · 7 days")}`, sg$(tot), `${bi("đã đóng", "closed")} ${sg$(f7)}${O.length ? ` · ${bi("đang mở", "open")} ${sg$(fo)}` : ""} · ${bi("hôm nay", "today")} ${sg$(fT)}${w && w[1] < 0 ? ` · ${bi("nặng nhất", "worst")} <b>${esc(w[0])}</b> ${sg$(w[1])}${w[2] ? ` (${bi("đang mở", "open")})` : ""}` : ""} · <span class="faint">${bi("đã trừ trong lời/lỗ", "included in P/L")}</span>`, sgn(tot)]; } catch (e) { return null; } })(),
    // Tổng tài sản các ví chỉ ở trang Tài khoản Binance (trang tiền) – thẻ ở đây là hiệu quả của bot
    // ✋ lệnh tay (anh tự mở trên Binance): tách riêng khỏi hiệu quả bot – đã đóng (30 ngày máy chủ đọc lại), hôm nay, đang mở
    (() => { const M = [...(LV?.mh || []).filter((h) => (h.env || LVE) === LVE), ...LH.filter((h) => h.ivE)], td = vnToday(), mt = M.filter((h) => vnDayOf(String(h.t2).slice(0, 19)) === td), s0 = M.reduce((a, h) => a + (h.pnl || 0), 0), st = mt.reduce((a, h) => a + (h.pnl || 0), 0), up = MAN.L.reduce((a, p) => a + manNet(p, C.fee_t ?? 0.05).up, 0), pt = MAN.L.reduce((a, p) => a + (p.part?.n ? p.part.pnl || 0 : 0), 0);
      if (!M.length && !MAN.L.length) return null;
      return ["✋ " + bi("Lệnh tay", "Manual trades"), M.length ? sg$(s0) : sg$(up), `${M.length ? `${M.length} ${bi("đã đóng", "closed")} · ${bi("thắng", "won")} ${M.filter((h) => h.pnl > 0).length}` : bi("chưa có lệnh đóng", "none closed yet")} · ${bi("hôm nay", "today")} ${sg$(st)}${MAN.L.length ? ` · ${MAN.L.length} ${bi("đang mở", "open")} ${sg$(up)}` : ""}${nz(pt, 2) ? ` · ✂️ ${bi("đã chốt bớt", "partly closed")} ${sg$(pt)}` : ""}`, sgn(M.length ? s0 : up), "", M.length > 1 ? spark(cum(M.map((h) => h.pnl || 0)), { w: 150, h: 30 }) : ""]; })(),
    // 📐 CHỈ SỐ QUAN TRỌNG (Jason 19/12/2026 "thêm các chỉ số quan trọng nữa"): tính từ các lệnh đã đóng có trong danh sách (bot + tay, lời/lỗ ròng sau phí & funding)
    //    hệ số lời · kỳ vọng mỗi lệnh (lời TB / lỗ TB / R:R / tỉ lệ thắng hoà vốn) · sụt lớn nhất · chuỗi thua · thời gian giữ lệnh · ngày tốt / tệ nhất
    ...kpiCards(LHs, LDD),
  ].filter(Boolean).map((x) => stc(x)).join("")}</dl>`;
  const lvk = (e) => e.k || e.sym.replace(/USDT$/, "") + ":F";
  const lvOpen = (LV?.ev || []).map(lvCard).join("");
  const evHeld = (e) => (e.pos?.q || 0) > 0, EVO = (LV?.ev || []).filter(evHeld), EVW = (LV?.ev || []).filter((e) => !evHeld(e));      // 🪝 đã khớp (đang giữ) / còn chờ khớp
  // 🧪 Short coin vừa bơm bằng tiền thật – lệnh đang giữ (7 ngày, x1, không cắt lỗ)
  // ➕ vào thêm tiền cho lệnh Short bơm đang mở (máy chủ cộng vào chính lệnh đó: khối lượng, giá vào bình quân, giá trị)
  const swAddBtn = (p) => `<!--swa:${esc(p.id)}-->`;
  // 🧩 THÂN THẺ LỆNH DÙNG CHUNG (lệnh tay · phương pháp 🧪 · Short bơm): cùng thứ tự, cùng kiểu chữ – trước mỗi loại 1 kiểu
  //   (Jason 03/12 "sao các card có layout khác nhau"): lời/lỗ "% lệnh · % tài khoản" → vào · khối lượng · giá trị → thang giá → cắt lỗ / chốt / thanh lý
  //   → đã giữ · funding → tự đóng (vạch đếm ngược). o: k sd e q m f0 fr fund up sl tp liq mt lev t0 exp(ms) real noSl lqTxt
  const sgB = (v) => (nz(v, 2) > 0 ? "+" : "") + usd2(v);
  const ocBody = (o) => { const { k, sd, e, q } = o, eq = o.real && isNum(lvEq) && lvEq > 0 ? lvEq : 0, okE = e > 0 && q > 0, t0 = +o.t0 || 0, ex = +o.exp || 0, fd = +o.fund || 0;
    const up = isNum(o.up) ? o.up : okE && o.m > 0 ? sd * q * (o.m - e) - (+o.f0 || 0) - q * o.m * (+o.fr || 0) / 100 + fd : 0, pc = okE ? up / (q * e) * 100 : null;
    return `<div class="r2 ${cls(up)}"${okE ? ` data-lpnl="${esc(k)}" data-e="${e}" data-q="${q}" data-sd="${sd}" data-f0="${+o.f0 || 0}" data-fr="${+o.fr || 0}" data-sl="${o.sl || 0}" data-tp="${o.tp || 0}" data-fund="${fd}"${o.liq > 0 ? ` data-liq="${o.liq}"` : ""}${eq ? ` data-bal="${eq}"` : ""} data-norg="1"` : ""}><b>${sgB(up)}</b>${isNum(pc) ? ` <small>${pctB(pc * 100)}${eq ? ` ${bi("lệnh", "trade")} · ${up >= 0 ? "+" : "-"}${nf(Math.abs(up / eq * 100), 2)}% ${bi("tài khoản", "account")}` : ""}</small>` : ""}</div>
      <div class="r3 sc-ent"><small>${bi("vào", "entry")} <b>${px(e)}</b></small>${q > 0 ? `<small>${bi("khối lượng", "size")} <b>${qty(q)}</b></small>` : ""}${okE ? `<small>${bi("giá trị", "value")} <b>${usd2(q * e)}</b></small>` : ""}</div>
      ${e > 0 && o.m > 0 ? ladder(k, { ep: e, mk: o.m, t0: t0 ? new Date(t0).toISOString() : undefined, liq: o.liq || 0 }, sd, o.sl || 0, o.tp || 0, o.ux || 0) : ""}
      ${lvRows({ k, sd, q, e, m: o.m, fr: +o.fr || 0, f0: +o.f0 || 0, fund: fd, sl: o.sl || 0, tp: o.tp || 0, liq: o.liq || 0, mt: o.mt, lev: o.lev, top: o.top || "", noSl: o.noSl || `<small class="faint">${bi("không đặt", "none")}</small>` })}${o.slAct || ""}${o.lqTxt || ""}
      <div class="r3 sc-meta">${t0 ? `<small class="faint">⏳ ${bi("đã giữ", "held")} <span data-held="${t0}">${durMs(Date.now() - t0)}</span></small>` : ""}${fd && nz(fd, 3) ? `<small class="faint">💸 funding ${bi(fd >= 0 ? "đã nhận" : "đã trả", fd >= 0 ? "received" : "paid")} <b class="${cls(fd)}">${sgB(fd)}</b></small>` : ""}</div>
      ${ex > Date.now() && t0 ? `<div class="r4" data-lt0="${t0}" data-lh="${(ex - t0) / 1000}"><span class="sc-cd"><i></i></span><small></small><small class="faint">⏱ ${bi("tự đóng", "auto-close")}</small></div>` : ""}`; };
  // lý do vào lệnh của phương pháp: 1 dòng nhỏ, quá dài thì "…" (rê / giữ để xem đủ) – trước chen vào dòng nhãn, xuống 2–3 dòng làm thẻ cao thấp lệch nhau
  const whyRow = (w) => (w ? `<div class="r1w" title="${esc(viDec(w))}">${esc(viDec(w))}</div>` : "");
  // vị thế trên sàn của mã bot / phương pháp đang giữ (máy chủ đọc 20 giây/lần, cờ bot) → giá thanh lý, đòn bẩy, kiểu ký quỹ thật
  const botPos = (sym) => (LV?.man?.env === (LV?.env || "live") ? (LV.man.pos || []).find((x) => x.sym === sym) : null) || null;
  const swOpenL0 = (LV?.swp?.open || []).map((p) => { if (!(p.m > 0)) p = { ...p, m: SCL.px?.[String(p.sym).replace(/USDT$/, "") + ":F"] || +botPos(p.sym)?.mk || p.m };      // thiếu giá từ máy chủ → giá trực tiếp / mark (giữ thang giá)
    const t0 = Date.parse(p.t0 + "Z"), ex = Date.parse(p.exp + "Z"), pc = p.N ? xNet(p, "live") / p.N * 100 : 0;
    const k1 = String(p.sym).replace(/USDT$/, "") + ":F", wipe = p.ap * 2, wd = p.m > 0 ? (wipe / p.m - 1) * 100 : null;
    // cùng kiểu thẻ với lệnh phương pháp khác (Jason 30/11): tên phương pháp đậm, thang giá có vệt mờ "giá đã quét qua" từ lúc vào, khoảng cách tới mức mất trắng
    const BP = botPos(p.sym);
    return swAddBtn(p) + withMx(`<div class="sc-oc lv S" data-hl="bot:${esc(p.sym)}"><div class="r1"><span>🚀 <b>${scK(k1)}</b> <span class="down">Short</span></span><b class="lpx" data-lpx="${esc(k1)}">${px(p.m)}</b></div>
      <div class="r1s">${lvAcc()}${mgT(BP?.lev || 1, BP ? BP.mt === "iso" : true)} <b class="oc-mth">🚀 ${bi("Short coin vừa bơm", "Pumped-coin short")}</b>${gC(k1)}</div>${whyRow(p.why)}
      ${ocBody({ ux: uxPx("swp:" + p.id), k: k1, sd: -1, e: p.ap, q: p.q, m: p.m, f0: +(p.fees ?? p.N * (C.fee_t ?? 0.05) / 100) || 0, fr: C.fee_t ?? 0.05, fund: +p.fund || 0, sl: 0, tp: 0, liq: BP?.liq > 0 ? BP.liq : wipe, mt: BP ? BP.mt : "iso", lev: BP?.lev || 1, top: BP?.liq > 0 ? p.sym : "", t0, exp: ex, real: LVE === "live",
        noSl: `<small class="faint">${bi("x1 · không cắt lỗ", "x1 · no stop")}</small>` })}</div>`, "swp:" + p.id, `Short ${String(p.sym).replace(/USDT$/, "")} (coin vừa bơm) trên ${LVN}`, LVE === "live", { pk: String(p.sym).replace(/USDT$/, "") + ":F", e: p.ap, q: p.q, sd: -1, f0: p.fees ?? p.N * C.fee_t / 100, fr: C.fee_t, fund: p.fund ?? null, m: p.m, sl: 0.1, long: 1 });
  }).join("");
  const swOpenL = swOpenL0.replace(/<!--swa:([^>]*?)-->([\s\S]*?)<div class="sc-mxr">/g, (m0, id, mid) => `${mid}<div class="sc-mxr"><button type="button" class="sc-mx sc-me" data-swa="${id}" data-s="${bi("Vào thêm", "Add")}" title="${bi("Vào thêm tiền vào lệnh này – máy chủ cộng vào chính lệnh (giá vào bình quân), giữ giờ đóng", "Add money to this trade – merged into it (average entry), same close time")}">➕ ${bi("Vào thêm", "Add")}</button>`);
  // 🧪 lệnh của các phương pháp thử nghiệm đang mở (sàn thử: Short coin vừa bơm / mới niêm yết, 6 kiểu định lượng; Binance: định lượng) – trước đây chỉ có trong bảng Phương pháp
  const XICO = { ou: "🔗", rsi2: "📉", fund: "💸", orb: "📦", vwap: "〰️", liq: "🌊", pump: "🚀", list: "🆕" };
  const XNM = { ou: "Cặp coin O-U", rsi2: "RSI(2) Connors", fund: "Funding âm → Long", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý", pump: "Short coin vừa bơm", list: "Short coin mới niêm yết" };
  const xLeft = (t) => { const s = (Date.parse(String(t) + "Z") - Date.now()) / 1000; return !isNum(s) ? "" : s <= 0 ? bi("sắp đóng", "closing") : s > 86400 ? `${Math.floor(s / 86400)} ${bi("ngày", "d")} ${Math.floor((s % 86400) / 3600)} ${bi("giờ", "h")}` : `${Math.floor(s / 3600)} ${bi("giờ", "h")} ${Math.floor((s % 3600) / 60)} ${bi("phút", "m")}`; };
  // giá hiện tại của chân lệnh: máy chủ có lúc chưa gửi (vd lệnh 🧪 trên Binance thật vừa mở, mã chưa vào luồng giá của máy chủ) → lấy giá trực tiếp trên trang / giá mark của vị thế Binance
  //   (thiếu giá thì thẻ mất thang giá & giá góc phải – SAPIEN 09/12)
  const xLegM = (x) => (isNum(x.m) && x.m > 0 ? x : { ...x, m: SCL.px?.[String(x.sym).replace(/USDT$/, "") + ":F"] || +botPos(x.sym)?.mk || x.m });
  const xCard = (o, acc, real, key, est) => { const L = (o.legs || []).map(xLegM), one = L.length === 1, upN = xNet(o, acc), pc = o.N && isNum(upN) ? upN / o.N * 100 : null, FR = xFr(o, acc), sd = one ? L[0].side : 0, BP = real && one ? botPos(L[0].sym) : null;
    return withMx(`<div class="sc-oc ${real ? "lv " : ""}${sd > 0 ? "L" : sd < 0 ? "S" : ""}" data-omk="${o.lab ? "lab" : "quant"}"><div class="r1"><span>${o.lab ? TT.lab.ic : TT.quant.ic} ${L.map((x) => `<b>${scK(String(x.sym).replace(/USDT$/, "") + ":F")}</b> <span class="${x.side > 0 ? "up" : "down"}">${x.side > 0 ? "Long" : "Short"}</span>`).join(" · ")}</span>${one && isNum(L[0].m) ? `<b class="lpx" data-lpx="${esc(String(L[0].sym).replace(/USDT$/, "") + ":F")}">${px(L[0].m)}</b>` : ""}</div>
      <div class="r1s">${accT(acc)}${acc !== "paper" ? mgT(BP?.lev || o.lev || L[0]?.lev || C.lv_lev || 2, BP ? BP.mt === "iso" : true) : ""} <b class="oc-mth">${o.lab ? TT.lab.ic : XICO[o.k] || TT.quant.ic} ${esc(o.lab ? window.__LABN?.[o.lab] || o.name || o.lab : XNM[o.k] || o.name || o.k)}</b>${gC((one ? L[0].sym : ""))}</div>${whyRow(o.why)}
      ${real && key.startsWith("lq:") && LV?.man?.at && !BP && one && Date.parse(LV.man.at + "Z") - Date.parse(String(o.t0) + "Z") > 90e3 ? `<div class="r1w warn">${bi("Vị thế đã đóng trên Binance (có thể do cắt lỗ trên sàn) – máy chủ sẽ ghi sổ trong ~1 phút", "Position already closed on Binance (maybe its exchange stop) – the server books it within ~1 min")}</div>` : ""}
      ${one ? (() => { const g = L[0], e1 = g.e ?? g.ap, q1 = +g.q || (e1 > 0 && o.N ? o.N / e1 : 0), wipe = o.k === "pump" || o.k === "list";
        const qid = key.startsWith("lq:") ? key.slice(3) : "", can = real && qid && (LV?.man?.cap || []).includes("qsl"), mg = e1 > 0 && q1 > 0 ? q1 * e1 / Math.max(1, BP?.lev || o.lev || C.lv_lev || 2) : 0;
        const slAct = !can ? "" : okPx(g.stop) ? `<div class="r4 r4n sc-qsl"><button type="button" class="btn sm" data-qsl="${esc(qid)}:0" data-mg="${mg}" data-nm="${esc(String(g.sym).replace(/USDT$/, ""))}">${bi("Bỏ cắt lỗ", "Remove stop")}</button><small class="faint">${bi("bỏ thì lỗ tối đa = ký quỹ của lệnh", "without it the max loss = this trade's margin")}${mg ? ` (~${usd2(mg)})` : ""}</small></div>`
          : `<div class="r4 r4n sc-qsl"><button type="button" class="btn sm" data-qsl="${esc(qid)}:${+C.lx_dsl > 0 ? +C.lx_dsl : 20}" data-nm="${esc(String(g.sym).replace(/USDT$/, ""))}">${bi(`Đặt lại cắt lỗ −${+C.lx_dsl > 0 ? +C.lx_dsl : 20}%`, `Restore stop −${+C.lx_dsl > 0 ? +C.lx_dsl : 20}%`)}</button></div>`;
        return ocBody({ slAct, ux: uxPx(key), k: String(g.sym).replace(/USDT$/, "") + ":F", sd, e: e1, q: q1, m: g.m, f0: +o.fee || +o.fees || 0, fr: FR, fund: +o.fund || 0, sl: okPx(o.sl) ? o.sl : okPx(g.stop) ? g.stop : 0, tp: okPx(o.tp) ? o.tp : 0,
          liq: BP?.liq > 0 ? BP.liq : wipe ? e1 * 2 : 0, mt: BP ? BP.mt : wipe ? "iso" : "", lev: BP?.lev || (wipe ? 1 : 0), t0: Date.parse(String(o.t0) + "Z"), exp: o.exp && !o.lab ? Date.parse(String(o.exp) + "Z") : 0, real,      /* 🔬 đóng khi rời danh mục – không có giờ tự đóng thật */
          noSl: wipe ? `<small class="faint">${bi("x1 · không đặt", "x1 · none")}</small>` : o.nosl ? `<small class="warn">${bi("anh đã bỏ – giữ tới thanh lý", "removed by you – held to liquidation")}</small>` : "" }); })() : `${(() => { const g = L[0], e1 = g?.e ?? g?.ap, q1 = +g?.q || (e1 > 0 && o.N ? o.N / e1 : 0), k1 = one && g ? String(g.sym).replace(/USDT$/, "") + ":F" : "";
        // 1 chân: lời/lỗ chạy theo giá trực tiếp (như thẻ khác) – đã gồm phí vào + funding đã nhận/trả (trước: số của máy chủ, đứng yên tới lượt làm mới → giá đã xuống mà vẫn ghi lời)
        const live = one && e1 > 0 && q1 > 0 ? ` data-lpnl="${esc(k1)}" data-e="${e1}" data-q="${q1}" data-sd="${g.side}" data-f0="${+o.fee || +o.fees || 0}" data-fr="${FR}" data-sl="${okPx(o.sl) ? o.sl : 0}" data-tp="${okPx(o.tp) ? o.tp : 0}" data-fund="${+o.fund || 0}" data-norg="1"` : "";
        return `<div class="r2"><span${live || (isNum(upN) ? ` data-lpst="${upN}" data-lpk="${esc(key)}"` : "")}><b class="${cls(upN)}">${nz(upN, 2) > 0 ? "+" : ""}${usd2(upN || 0)}</b>${isNum(pc) ? ` <small class="${cls(pc)}">${nz(pc, 1) > 0 ? "+" : ""}${nf(pc, 1)}%</small>` : ""}</span> <small class="faint">${bi("tạm tính", "unrealized")}${+o.fund ? `<span class="r2-nw">${bi("funding", "funding")} <b class="${cls(o.fund)}">${o.fund > 0 ? "+" : ""}${usd2(o.fund)}</b> ${o.fund > 0 ? bi("đã nhận", "received") : bi("đã trả", "paid")}</span>` : ""}</small></div>`; })()}
      ${one && isNum(L[0].m) && (L[0].e ?? L[0].ap) > 0 ? ladder(String(L[0].sym).replace(/USDT$/, "") + ":F", { ep: L[0].e ?? L[0].ap, mk: L[0].m, t0: o.t0, liq: o.k === "pump" || o.k === "list" ? (L[0].e ?? L[0].ap) * 2 : 0 }, L[0].side, okPx(o.sl) ? o.sl : 0, okPx(o.tp) ? o.tp : 0, uxPx(key)) : ""}
      <div class="r3"><small>${L.map((x) => `${bi("vào", "entry")} <b>${px(x.e ?? x.ap)}</b>${isNum(x.m) && !one ? ` → ${px(x.m)}` : ""}`).join(" · ")}${o.N ? ` · ${bi("giá trị", "size")} <b>${usd2(o.N)}</b>` : ""}</small></div>
      ${(() => { const e1 = one ? L[0].e ?? L[0].ap : 0; return lvRows({ k: one ? String(L[0].sym).replace(/USDT$/, "") + ":F" : "", sd, q: one && e1 > 0 && o.N ? o.N / e1 : 0, e: e1, m: one ? L[0].m : 0, fr: FR, f0: one ? +o.fee || +o.fees || 0 : 0, fund: one ? +o.fund || 0 : 0, sl: okPx(o.sl) ? o.sl : 0, tp: okPx(o.tp) ? o.tp : 0, noSl: o.k === "pump" || o.k === "list" ? `<small class="faint">${bi("x1 · không đặt", "x1 · none")}</small>` : "" }); })()}
      <div class="r4 r4n"><small class="faint">${bi("vào", "opened")} ${dt(o.t0 + "Z")}${o.exp ? ` · ${bi("tự đóng sau", "auto-closes in")} ${xLeft(o.exp)}` : ""}</small></div>`}</div>`, key, `${XNM[o.k] || o.k} ${L.map((x) => String(x.sym).replace(/USDT$/, "")).join("/")} (${real ? (LV?.env === "live" ? bi("Binance thật", "Binance live") : "Binance Demo") : bi("Sàn thử", "Paper")})`, real, est); };
  const xOpenP = [...(SWX ? ["pump", "list"].flatMap((k) => (SWX[k]?.pos || []).map((p) => withCp(xCard({ ...p, k, legs: [{ sym: p.sym, side: -1, e: p.e, m: p.m }], exp: p.t1 }, "paper", false, `sw:${k}:${p.id}`, { e: p.e, q: p.q, sd: -1, f0: p.fee || 0, fr: 0.15, fund: p.fund || 0, m: p.m, sl: 0, paper: 1, long: 1 }), { pk: `sw:${k}:${p.id}`, sym: p.sym, sd: -1, N: p.N || p.q * p.e, sl: 0, tp: 0, exp: Date.parse(p.t1 + "Z"), nm: `${String(p.sym).replace(/USDT$/, "")} ${XNM[k]}`, lev: 1 }))) : []),
    ...(QX ? QK.flatMap((k) => (QX[k]?.pos || []).map((p) => { const h = xCard({ ...p, k }, "paper", false, `q:${k}:${p.id}`, null), g = (p.legs || [])[0]; return (p.legs || []).length === 1 && g ? withCp(h, { pk: `q:${k}:${p.id}`, sym: g.sym, sd: g.side, N: p.N || (g.q || 0) * (g.e || g.ap || 0), sl: p.sl, tp: p.tp, exp: Date.parse(p.exp + "Z"), nm: `${String(g.sym).replace(/USDT$/, "")} ${XNM[k] || k}` }) : h; })) : [])].join("");
  const XWHY = JWHY;      // 🗂️ lý do đóng: 1 danh mục chung (TT_WHY)
  const xHist = [...(QX ? QK.flatMap((k) => (QX[k]?.hist || []).map((h) => ({ ...h, k }))) : []), ...(SWX ? ["pump", "list"].flatMap((k) => (SWX[k]?.hist || []).map((h) => ({ ...h, k, legs: [{ sym: h.sym, side: -1, e: h.e, x: h.x }] }))) : [])].sort((a, b) => (a.t2 < b.t2 ? 1 : -1)).slice(0, 40);
  const xOpenL = (LV?.qp?.open || []).map((p) => xCard(p, LV?.env === "live" ? "live" : "demo", true, `lq:${p.id}`, null)).join("");
  // ✋ thẻ lệnh tay: giá & lời/lỗ trực tiếp, cắt lỗ / chốt lời đang đặt trên sàn, giá thanh lý; nút đóng (cả / ½) và đặt / sửa / huỷ cắt lỗ – chốt lời
  // các lệnh sàn thử đang mở – để lệnh tay "theo" 1 lệnh: chép giờ đóng, cắt lỗ, chốt lời; sàn thử đóng lệnh đó → máy chủ đóng lệnh thật
  const SWN = { pump: bi("Short coin vừa bơm", "Pumped-coin short"), list: bi("Short coin mới niêm yết", "New-listing short") };
  const PAPO = [...POS.map(([k, p]) => ({ pk: "pp:" + k, c: k.split(":")[0], sd: p.side, nm: p.strat === "hook" ? bi("Bắt râu sập", "Wick Catcher") : bi("Lướt giây", "Scalp"), exp: +p.t0 + (+p.h || 0) * 1000, sl: +p.sl || 0, tp: +p.tp || 0 })),
    ...(SWX ? ["pump", "list"].flatMap((kk) => (SWX[kk]?.pos || []).map((p) => ({ pk: `sw:${kk}:${p.id}`, c: String(p.sym).replace(/USDT$/, ""), sd: -1, nm: SWN[kk], exp: Date.parse(p.t1 + "Z"), sl: 0, tp: 0 }))) : []),
    ...(QX ? QK.flatMap((kk) => (QX[kk]?.pos || []).filter((p) => (p.legs || []).length === 1).map((p) => ({ pk: `q:${kk}:${p.id}`, c: String(p.legs[0].sym).replace(/USDT$/, ""), sd: p.legs[0].side, nm: bi("Định lượng", "Quant") + " " + kk, exp: Date.parse(p.exp + "Z"), sl: +p.sl || 0, tp: +p.tp || 0 }))) : [])]
    .filter((x) => isNum(x.exp) && x.exp > Date.now());
  const leftT = (ms) => { const s2 = Math.max(0, (ms - Date.now()) / 1000); return s2 >= 86400 ? `${Math.floor(s2 / 86400)} ${bi("ngày", "d")} ${Math.floor((s2 % 86400) / 3600)} ${bi("giờ", "h")}` : `${Math.floor(s2 / 3600)} ${bi("giờ", "h")} ${Math.floor((s2 % 3600) / 60)} ${bi("phút", "m")}`; };
  // ✂️ đã đóng bớt (máy chủ cộng các lần khớp chiều đóng từ lúc mở): tiền này ĐÃ VỀ VÍ – lệnh chỉ vào "Lệnh đã đóng" khi đóng hết
  // cả lệnh = phần đã chốt (sau phí đóng) − phí MỞ của phần đó + phần còn mở RÒNG (đã trừ phí) → khớp số "Chốt sổ" khi đóng hết (06/12: trước cộng lời giá thô)
  const partRow = (p) => { const P = p.part; if (!P || !(P.n > 0)) return ""; const N = manNet(p, C.fee_t ?? 0.05), q = Math.abs(+p.amt || 0), tot = (P.pnl || 0) - (q > 0 ? N.F0 * (+P.q || 0) / q : 0) + N.up;
    return `<div class="r4 r4n sc-part"><small>✂️ ${bi("Đã chốt", "Closed so far")} ${P.n} ${bi("lần", "×")} · ${qty(P.q)} ${esc(String(p.sym).replace(/USDT$/, ""))} · <b class="${cls(P.pnl)}">${sg$(P.pnl)}</b> <span class="faint">${bi("sau phí, đã về ví", "after fees, in wallet")}${P.t2 ? ` · ${bi("lần cuối", "last")} ${hms(P.t2)}` : ""}</span></small><small>${bi("Cả lệnh tới giờ", "Whole trade so far")} <b class="${cls(tot)}">${sg$(tot)}</b> <span class="faint">= ${bi("đã chốt", "closed")} + ${bi("phần còn mở", "still open")}</span></small></div>`; };
  // ================= thẻ lệnh tay: các mảnh dùng chung (thang giá, đặt cắt lỗ nhanh, thời gian giữ, báo động)
  const EQ0 = isNum(lvEq) && lvEq > 0 ? lvEq : null;      // tài sản futures – tính lời/lỗ & rủi ro theo % tài khoản
  const slOf = (p) => { const sd = p.amt > 0 ? 1 : -1; return (p.ord || []).filter((o) => /^STOP/.test(o.type || "")).sort((a, b) => (sd > 0 ? b.px - a.px : a.px - b.px))[0]?.px || 0; };
  // ⚠ chưa có cắt lỗ → chọn nhanh mức cách giá HIỆN TẠI 2 / 5 / 10%, thấy trước số tiền mất nếu chạm (so với giá vào, đã trừ phí)
  const slQuick = (p, q, sd, fr, f0 = 0) => { const m = p.mk || p.ep;
    return `<div class="sc-slqr" data-slqr="${esc(p.sym)}" hidden><small class="faint">${bi("Cắt lỗ cách giá hiện tại – chạm thì mất (so với giá vào, đã trừ phí):", "Stop distance from now – loss if hit (vs entry, after fees):")}</small><div class="sc-slqc">${[2, 5, 10].map((d) => {
      const sl = +(m * (1 - sd * d / 100)).toPrecision(6), loss = sd * q * (sl - p.ep) - f0 - q * sl * fr / 100;
      return `<button type="button" class="mchip" data-slgo="${esc(p.sym)}" data-sl="${sl}" data-sd="${sd}" data-loss="${loss}"><b>${d}%</b> · ${px(sl)}<small class="${cls(loss)}">${sg$(loss)}${EQ0 ? ` · ${nf(loss / EQ0 * 100, 1)}% ${bi("TK", "acct")}` : ""}</small></button>`; }).join("")}<button type="button" class="mchip" data-mft="${esc(p.sym)}">${bi("Tự nhập…", "Custom…")}</button></div></div>`; };
  // ⏳ đã giữ bao lâu (máy chủ tìm lúc vị thế mở)
  const heldT = (p) => { const t = p.t1 ? Date.parse(String(p.t1) + (/Z$|[+-]\d\d:?\d\d$/.test(String(p.t1)) ? "" : "Z")) : NaN; return isNum(t) ? `<small class="faint">⏳ ${bi("đã giữ", "held")} <span data-held="${t}">${durMs(Date.now() - t)}</span></small>` : ""; };
  // 🔔 báo động theo từng lệnh tay (máy chủ gửi khi giá gần thanh lý / lỗ quá X% tài khoản) – cài chung, tắt riêng từng mã
  const alChip = (sym) => (MAN.ctl ? maChip(sym) : "");
  const manOpenL = MAN.L.map((p) => {
    const k = p.sym.replace(/USDT$/, "") + ":F", sd = p.amt > 0 ? 1 : -1, q = Math.abs(p.amt), real = (LV?.env || "live") === "live", nm = `${k.split(":")[0]} ${sd > 0 ? "Long" : "Short"} (${bi("lệnh tay", "manual")}${real ? bi(", TIỀN THẬT", ", REAL") : ", Demo"})`;
    const cond = (re) => (p.ord || []).filter((o) => re.test(o.type || "")).sort((a, b) => (sd > 0 ? b.px - a.px : a.px - b.px))[0]?.px || 0, SL = cond(/^STOP/), TS = tpSplit(p.ord, q), TPq = (window.__mtqP?.[p.sym] || []).filter((x) => Date.now() - x.at < 180e3 && !TS.parts.some((t) => Math.abs(t.px / x.px - 1) < 2e-4));
    TS.parts.push(...TPq.map((x) => ({ px: x.px, q: q * x.fr, lb: tpFrac(x.fr), pend: 1 })));      // vừa gửi, sàn chưa báo về → hiện kèm ⏳ (trước: bấm xong không thấy gì tới lượt làm mới)
    const TP = TS.full.sort((a, b) => sd * (a - b))[0] || 0, TPn = TP || TS.parts.map((t) => t.px).sort((a, b) => sd * (a - b))[0] || 0;      // TP = chốt CẢ lệnh; chốt từng phần hiện riêng
    // phí MỞ lệnh đã trả: máy chủ đọc sổ khớp (fee0); chưa có → ước theo phí taker. Trước để 0 → thẻ ghi +0,0x nhưng chốt sổ lỗ (Jason 06/12)
    const fr = C.fee_t ?? 0.05, { F0, up: upN } = manNet(p, fr),      // số ban đầu (trước khi có giá trực tiếp) cũng đã trừ phí + funding – cùng công thức với số chạy theo giá
          rpM = p.part?.n && q > 0 ? (+p.part.pnl || 0) - F0 * (+p.part.q || 0) / q : 0,      // đóng HẾT sau khi đã chốt bớt: "Chốt sổ" ghi cả lệnh → ước tính cộng phần đã chốt (sau phí mở của phần đó)
          est = (f) => ({ pk: k, e: p.ep, q: q * f, sd, f0: F0 * f, rp: f >= 1 ? rpM : 0, fr, m: p.mk, sl: 0, long: 1, fund: isNum(p.fund) ? p.fund * f : null });      // funding đã trả (máy chủ đọc) → ước tính đóng ngay có tính funding
    MXE["mx:" + p.sym + ":0.5"] = est(0.5);
    // lệnh sàn thử đang theo đã đóng / chưa tải → ghi tên dễ hiểu theo loại, không lộ mã nội bộ (trước: "sw:pump:pump873602521")
    const pkName = (pk, sym) => { const [a, b] = String(pk).split(":"), c = String(sym || "").replace(/USDT$/, ""); return `${c} ${a === "sw" ? (b === "list" ? bi("Short coin mới niêm yết", "New-listing short") : bi("Short coin vừa bơm", "Pumped-coin short")) : a === "q" ? bi("Thử nghiệm", "Experimental") : a === "pp" ? bi("sàn thử", "paper") : bi("lệnh sàn thử", "paper trade")}`.trim(); };
    const busyF = window.__mCondBusy?.[p.sym], LK = LV?.man?.lk?.[p.sym] || null, lkP = LK?.pk ? PAPO.find((x) => x.pk === LK.pk) : null;
    const opts = PAPO.slice().sort((a, b) => (b.c === k.split(":")[0]) - (a.c === k.split(":")[0]) || (b.sd === sd) - (a.sd === sd));
    const lkRow = LK ? `<div class="r4${LK.exp ? "" : " r4n"}"${LK.exp ? ` data-lt0="${LK.at}" data-lh="${(LK.exp - LK.at) / 1000}"` : ""}>${LK.exp ? `<span class="sc-cd"><i></i></span><small></small>` : ""}<small class="faint">⏱ ${LK.exp ? bi("tự đóng", "auto-close") : ""}${LK.pk ? `${LK.exp ? bi(" · ", " · ") : ""}${bi("theo", "follows")} 🧪 ${esc(lkP ? `${lkP.c} ${lkP.nm}` : pkName(LK.pk, p.sym))}` : ""}</small></div>` : "";
    const extRow = LK && MAN.ctl ? `<div class="sc-ext"><small class="faint">${bi("Giữ tiếp:", "Keep longer:")}</small>${[[6, bi("+6 giờ", "+6h")], [24, bi("+1 ngày", "+1 day")], [72, bi("+3 ngày", "+3 days")]].map(([h, t]) => `<button type="button" class="mchip" data-mext="${esc(p.sym)}" data-h="${h}" data-sd="${sd}" data-ex0="${LK.exp || 0}" title="${LK.pk ? bi("Gia hạn từ giờ hẹn hiện tại và BỎ đóng theo lệnh sàn thử", "Extends from the current close time and STOPS following the paper trade") : bi("Gia hạn từ giờ hẹn hiện tại", "Extends from the current close time")}">${t}</button>`).join("")}<button type="button" class="mchip" data-mext="${esc(p.sym)}" data-h="0" data-sd="${sd}" title="${bi("Bỏ mọi hẹn đóng – lệnh giữ tới khi anh tự đóng (cắt lỗ / chốt trên sàn vẫn giữ)", "Remove every scheduled close – the trade stays until you close it (exchange stop / target stay)")}">${bi("Bỏ hẹn", "No timer")}</button></div>` : "";
    // 🧪 chép thiết lập từ 1 lệnh sàn thử (nút có chữ, ngay trên thẻ – trước chỉ có ô chọn nằm sâu trong khung "Cắt lỗ · chốt") – cùng mã & chiều: chép cả cắt lỗ / chốt lời; khác: chỉ chép giờ đóng
    const c0 = k.split(":")[0], same0 = opts.find((x) => x.c === c0 && x.sd === sd) || opts.find((x) => x.c === c0);
    (window.__mpkO ||= {})[p.sym] = opts;
    const cpRow = MAN.ctl && opts.length ? `<div class="sc-ext sc-cpk"><small class="faint">${bi("Sàn thử:", "Paper:")}</small><button type="button" class="mchip" data-mpk="${esc(p.sym)}" data-sd="${sd}" data-c="${esc(c0)}" aria-haspopup="menu" title="${bi("Chép giờ đóng, cắt lỗ, chốt lời từ một lệnh sàn thử – và tự đóng cùng lúc với lệnh đó", "Copy close time, stop and target from a paper trade – and close together with it")}">🧪 ${same0 ? bi(`Chép thiết lập ${same0.c} ${same0.sd > 0 ? "Long" : "Short"}`, `Copy ${same0.c} ${same0.sd > 0 ? "Long" : "Short"} setup`) : bi("Chép từ lệnh sàn thử", "Copy from a paper trade")} ▾</button></div>` : "";
    // 🎯 khung Cắt lỗ · Chốt lời · Hẹn đóng (bấm "Cắt lỗ · chốt" để mở): mỗi mức 1 khối – ô giá + ước tính lời/lỗ ngay khi gõ + nút % nhanh TÍNH TỪ GIÁ HIỆN TẠI
    //    (trước tính từ giá vào → lệnh đang lỗ nặng bấm "Cắt −10%" ra mức đã bị vượt, sàn từ chối); hẹn đóng & theo lệnh sàn thử chung 1 khối; cách hoạt động thu gọn
    const mNow = SCL.px[k] || p.mk || p.ep, inWin = sd * (mNow - p.ep) > 0;
    const ctl = MAN.ctl ? `<div class="sc-mform mf2" data-mf="${esc(p.sym)}" data-q="${q}" data-ep="${p.ep}" data-sd="${sd}" data-lev="${p.lev || 1}" data-fr="${fr}" data-f0="${F0}" data-k="${esc(k)}" hidden>
        <div class="mf-r sl"><b class="mf-l">${bi("Cắt lỗ", "Stop")}</b><div class="mf-c"><div class="mf-in"><input type="number" step="any" inputmode="decimal" data-mfsl value="${SL || ""}" placeholder="${bi("không đặt", "none")}" aria-label="${bi("Giá cắt lỗ", "Stop price")}"><small class="mf-est" data-mfe="sl"></small></div>
          <div class="mf-q">${[1, 2, 3, 5, 10].map((d) => `<button type="button" class="mchip" data-mfq="sl" data-d="${d}" title="${bi(`cách giá hiện tại ${d}% về phía lỗ`, `${d}% from the current price, against you`)}">−${d}%</button>`).join("")}${inWin ? `<button type="button" class="mchip" data-mfq="be" title="${bi("Dời cắt lỗ về giá vào – lệnh không còn lỗ", "Move the stop to entry – the trade can no longer lose")}">${bi("Hoà vốn", "Breakeven")}</button>` : ""}</div></div></div>
        <div class="mf-r tp"><b class="mf-l">${bi("Chốt lời", "Target")}</b><div class="mf-c"><div class="mf-in"><input type="number" step="any" inputmode="decimal" data-mftp value="${TP || ""}" placeholder="${bi("không đặt", "none")}" aria-label="${bi("Giá chốt lời", "Target price")}"><small class="mf-est" data-mfe="tp"></small></div>
          <div class="mf-q">${[1, 2, 3, 5, 10, 20].map((d) => `<button type="button" class="mchip" data-mfq="tp" data-d="${d}" title="${bi(`lời ${d}% so với giá vào (hoặc giá hiện tại nếu đang lời)`, `${d}% beyond entry (or the current price if already in profit)`)}">+${d}%</button>`).join("")}</div></div></div>
        <div class="mf-r tm"><b class="mf-l">${bi("Hẹn đóng", "Auto-close")}</b><div class="mf-c">
          <div class="sc-mfd"><input type="number" min="0" step="1" inputmode="numeric" data-mfdd value="${LK?.exp ? Math.floor((LK.exp - Date.now()) / 864e5) : ""}" placeholder="0" aria-label="${bi("số ngày", "days")}"><span>${bi("ngày", "days")}</span><input type="number" min="0" step="any" inputmode="decimal" data-mfhh value="${LK?.exp ? +(((LK.exp - Date.now()) % 864e5) / 36e5).toFixed(1) : ""}" placeholder="0" aria-label="${bi("số giờ", "hours")}"><span>${bi("giờ", "hours")}</span></div>
          <div class="mf-q">${[[1, bi("1 giờ", "1 h")], [4, bi("4 giờ", "4 h")], [24, bi("1 ngày", "1 day")], [72, bi("3 ngày", "3 days")], [168, bi("7 ngày", "7 days")], [0, bi("Bỏ hẹn", "No timer")]].map(([h, t]) => `<button type="button" class="mchip" data-mfh="${h}">${t}</button>`).join("")}</div>
          <label class="mf-pk" title="${bi("Hoặc đóng theo một lệnh sàn thử: sàn thử đóng lệnh đó thì máy chủ đóng lệnh thật luôn", "Or close together with a paper trade")}"><select data-mfpk aria-label="${bi("Đóng theo lệnh sàn thử", "Close with a paper trade")}"><option value="" data-mt="${bi("Không theo lệnh nào", "Don't follow")}" data-sub="${bi("chỉ đóng theo số ngày / giờ đã hẹn", "close by the timer only")}">🔗 ${bi("theo lệnh sàn thử…", "follow a paper trade…")}</option>${opts.map((x) => `<option value="${esc(x.pk)}" data-exp="${x.exp}" data-sl="${x.sl}" data-tp="${x.tp}" data-sd="${x.sd}" data-c="${esc(x.c)}" data-mt="🔗 ${esc(x.c)} ${x.sd > 0 ? "Long" : "Short"}${x.c === k.split(":")[0] && x.sd === sd ? ` · ${bi("cùng lệnh", "same trade")}` : ""}" data-sub="${esc(x.nm)} · ${bi("đóng sau", "closes in")} ${leftT(x.exp)}"${LK?.pk === x.pk ? " selected" : ""}>${esc(x.c)} ${x.sd > 0 ? "Long" : "Short"} · ${esc(x.nm)} · ${bi("đóng sau", "closes in")} ${leftT(x.exp)}${x.c === k.split(":")[0] && x.sd === sd ? " ✓" : ""}</option>`).join("")}</select></label></div></div>
        <div class="mf-f"><details class="mf-help"><summary>ⓘ ${bi("Cách hoạt động", "How it works")}</summary><small>${bi("Cắt lỗ / chốt lời là lệnh điều kiện trên sàn, đóng CẢ vị thế theo giá mark; xoá trống ô = huỷ. Theo lệnh sàn thử: chép giờ đóng (và cắt lỗ / chốt lời nếu cùng mã, cùng chiều); khi sàn thử đóng lệnh đó, máy chủ đóng lệnh thật luôn. Xoá trống giờ & bỏ theo = huỷ hẹn.", "Stop / target are exchange conditional orders closing the WHOLE position at mark price; clear = cancel. Follow a paper trade: copies its close time (and stop / target if same coin and side); when paper closes it, the server closes the real one too. Clear time & none = cancel.")}</small></details>
          <button type="button" class="btn sm" data-mfx="${esc(p.sym)}">${bi("Huỷ", "Cancel")}</button><button type="button" class="btn sm primary" data-mfgo="${esc(p.sym)}" data-c="${esc(k.split(":")[0])}" data-sd="${sd}" data-ep="${p.ep}" data-sl0="${SL}" data-tp0="${TP}" data-pk0="${esc(LK?.pk || "")}" data-ex0="${LK?.exp || 0}">${bi("Đặt trên sàn", "Place on exchange")}</button></div></div>` : "";
    const btns = MAN.ctl ? `<button type="button" class="sc-mx sc-me" data-madd="${esc(p.sym)}" data-s="${bi("Vào thêm", "Add")}" title="${bi("Vào thêm tiền vào lệnh này (bình quân giá) – giữ cắt lỗ / chốt / hẹn đóng", "Add money to this trade (averaging) – keeps stop / target / timer")}">➕ ${bi("Vào thêm", "Add")}</button><button type="button" class="sc-mx sc-me" data-mft="${esc(p.sym)}" data-s="${bi("Cắt lỗ", "Stop")}"${busyF ? " disabled" : ""}>${busyF ? bi("Đang gửi…", "Sending…") : bi("🎯 Cắt lỗ · chốt<i class=\"lw2\"> · hẹn đóng</i>", "🎯 Stop · target<i class=\"lw2\"> · timer</i>")}</button><button type="button" class="sc-mx${real ? " real" : ""}" data-mclose="mx:${esc(p.sym)}:0.5" data-mname="${esc(nm)} · ${bi("đóng một nửa", "close half")}" data-mreal="${real ? 1 : 0}" hidden>${bi("Đóng ½", "Close ½")}</button>${window.__mClosing?.["mx:" + p.sym + ":1"] ? "" : `<button type="button" class="sc-mx sc-mcm${real ? " real" : ""}" data-mcm="${esc(p.sym)}" data-s="${bi("Đóng ▾", "Close ▾")}" aria-haspopup="menu">❌ ${bi("Đóng", "Close")} ▾</button>`}` : "";
    const html = `<div class="sc-oc lv man ${sd > 0 ? "L" : "S"}" data-omk="man" data-hl="bot:${esc(p.sym)}"><div class="r1"><span>✋ <b>${scK(k)}</b> <span class="${sd > 0 ? "up" : "down"}">${sd > 0 ? "Long" : "Short"}</span></span><b class="lpx" data-lpx="${esc(k)}">${px(p.mk)}</b></div>
      <div class="r1s">${accT(real ? "live" : "demo")}${mgT(p.lev, p.mt === "iso")} <b class="oc-mth">✋ ${bi("Lệnh tay · anh tự mở", "Manual · opened by you")}</b>${gC(k)}</div>
      <div class="r2 ${cls(upN)}" data-lpnl="${esc(k)}" data-e="${p.ep}" data-q="${q}" data-sd="${sd}" data-f0="${F0}" data-fr="${fr}" data-sl="${SL}" data-tp="${TP}" data-fund="${isNum(p.fund) ? p.fund : 0}" data-liq="${p.liq > 0 ? p.liq : ""}" data-bal="${EQ0 || ""}" data-norg="1"><b>${sg$(upN)}</b></div>
      <div class="r3 sc-ent"><small>${bi("vào", "entry")} <b>${px(p.ep)}</b></small><small>${bi("khối lượng", "size")} <b>${qty(q)}</b></small><small>${bi("giá trị", "value")} <b>${usd2(q * p.ep)}</b></small></div>
      ${ladder(k, { ...p, t0: p.t1 }, sd, SL, TPn)}
      ${lvRows({ k, sd, q, e: p.ep, m: p.mk, fr, f0: F0, fund: isNum(p.fund) ? +p.fund : 0, sl: SL, tp: TP, tps: TS.parts, liq: p.liq, mt: p.mt, lev: p.lev, iw: p.im > 0 && isNum(p.up) ? p.im - p.up : 0, pSl: mCondPend(p.sym, "sl"), pTp: mCondPend(p.sym, "tp"), slTag: mslTag(p.sym, SL), top: MAN.ctl ? p.sym : "", noSl: MAN.ctl ? `<button type="button" class="sc-slq" data-slq="${esc(p.sym)}" aria-expanded="false">⚠ ${bi("chưa đặt · đặt nhanh", "none · set one")}</button>` : `<small class="warn">${bi("chưa đặt", "not set")}</small>` })}
      ${!SL && MAN.ctl ? slQuick(p, q, sd, fr, F0) : ""}
      <div class="r3 sc-meta">${heldT(p)}<small class="faint" data-fnx="${esc(p.sym)}" data-sd="${sd}" data-q="${q}" data-fs="${isNum(p.fund) ? p.fund : ""}">${isNum(p.fund) && nz(p.fund, 3) ? `💸 funding ${bi(p.fund >= 0 ? "đã nhận" : "đã trả", p.fund >= 0 ? "received" : "paid")} <b class="${cls(p.fund)}">${sg$(p.fund)}</b>` : ""}</small>${alChip(p.sym)}</div>
      ${partRow(p)}${lkRow}${extRow}${cpRow}${MAN.ctl ? "" : `<div class="r4 r4n"><small class="faint">${bi("Chỉ xem – cần cập nhật máy chủ riêng để đóng / đặt cắt lỗ ngay trên trang", "View only – update the private server to close / set stops here")}${MAN.at ? ` · ${bi("đọc lúc", "read at")} ${hms(MAN.at)}` : ""}</small></div>`}${ctl}</div>`;
    const out = MAN.ctl ? withMx(html, "mx:" + p.sym + ":1", nm, real, est(1)).replace('<div class="sc-mxr">', `<div class="sc-mxr">${btns}`) : html;
    return window.__mClosing?.["mx:" + p.sym + ":1"] ? out : out.replace(`data-mclose="mx:${esc(p.sym)}:1"`, `data-mclose="mx:${esc(p.sym)}:1" hidden`);      // nút đóng gốc ẩn – mở từ menu "Đóng ▾" (đang gửi lệnh đóng thì hiện lại để thấy trạng thái)
  }).join("");
  // 📍 lệnh chờ giá anh đặt từ biểu đồ (chuột phải / giữ lâu) – đang nằm trên Binance chờ giá về; huỷ được ngay ở đây
  const gapTxt = (k, p0, sd) => { const m = SCL.px[k]; if (!m) return bi("đang lấy giá…", "loading price…"); const g = (sd > 0 ? m - p0 : p0 - m) / m * 100; return g > 0 ? bi(`còn ${nf(g, 2)}%`, `${nf(g, 2)}% away`) : bi("đang chạm", "touching"); };
  const manPendL = (LV?.man?.env === (LV?.env || "live") ? LV.man.pend || [] : []).map((m) => {
    const k = m.sym.replace(/USDT$/, "") + ":F", real = (LV?.env || "live") === "live", lim = m.kind === "lim", gsd = lim ? m.sd : -m.sd;
    const how = lim ? (m.sd > 0 ? bi("chờ giảm về", "buy the dip") : bi("chờ hồi lên", "sell the bounce")) : (m.sd > 0 ? bi("vượt lên thì vào", "breakout") : bi("thủng xuống thì vào", "breakdown"));
    const t0 = +m.t0 || 0, vd = +m.vd || 0, eh = m.eh ? ` · ${bi("khớp xong tự đóng sau", "auto-close after fill in")} ${m.eh} ${bi("giờ", "h")}` : "";
    const nowB = (LV.man.cap || []).includes("mln") ? `<button type="button" class="sc-mx sc-me${real ? " real" : ""}" data-mln="${esc(m.id)}" data-sym="${esc(m.sym)}" data-sd="${m.sd}" data-px="${m.px}" data-usd="${m.usd}" data-lev="${m.lev || 1}" data-sl="${m.sl || 0}" data-tp="${m.tp || 0}" data-eh="${m.eh || 0}" data-avg="${m.avg ? 1 : 0}" data-real="${real ? 1 : 0}" title="${bi("Không chờ nữa – huỷ lệnh chờ và vào lệnh thị trường ngay", "Stop waiting – cancel and enter at market now")}">⚡ ${bi("Vào ngay", "Enter now")}</button>` : "";
    return `<div class="sc-oc lv man mpend pend ${m.sd > 0 ? "L" : "S"}" data-omk="man"><div class="r1"><span>📍 <b>${scK(k)}</b> <span class="${m.sd > 0 ? "up" : "down"}"><i class="pw">${bi("chờ", "pending")} </i>${m.sd > 0 ? "Long" : "Short"}</span> </span><b class="lpx" data-lpx="${esc(k)}">${px(SCL.px[k] || m.px)}</b></div>
      <div class="r1s">${accT(real ? "live" : "demo")}${mgT(m.lev, true)} ${m.avg ? bi("➕ Lệnh chờ BÌNH QUÂN (gộp vào lệnh tay đang có)", "➕ Averaging price order") : bi("Lệnh chờ giá (anh đặt từ biểu đồ)", "Price order (set from the chart)")} · ${how}${gC(k)}</div>
      <div class="sc-lvl"><span>⏳ <i class="lw">${bi("vào", "enter")} </i>${bi("ở", "at")} <b>${px(m.px)}</b> <small class="faint">· ~${usd2(m.usd)}</small></span><small class="faint" data-lgap="${esc(k)}" data-px="${m.px}" data-sd="${gsd}" data-f="0">${gapTxt(k, m.px, gsd)}</small></div>
      ${lvRows({ k, sd: m.sd, q: 0, e: m.px, m: SCL.px[k] || m.px, fr: 0, sl: +m.sl || 0, tp: +m.tp || 0, noSl: m.avg ? `<small class="faint">${bi("giữ của lệnh cũ", "keeps the open trade's")}</small>` : `<small class="warn">${bi("không đặt", "none")}</small>` })}
      ${vd > Date.now() && t0 > 0 ? `<div class="r4" data-lt0="${t0}" data-lh="${(vd - t0) / 1000}" title="${bi("hiệu lực tới", "valid until")} ${new Date(vd).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("còn chờ khớp", "waiting to fill")}${eh}</small></div>` : `<div class="r4 r4n sc-noexp"><small class="faint">♾ ${bi("không hết hạn – chờ tới khi khớp hoặc anh huỷ", "no expiry – waits until filled or cancelled")}${eh}</small></div>`}
      <div class="sc-mxr">${nowB}<button type="button" class="sc-mx${real ? " real" : ""}" data-mlc="${esc(m.id)}">✕ ${bi("Huỷ lệnh chờ", "Cancel")}</button></div></div>`;
  }).join("");
  const LVEV = (LV?.log || []).map((l) => ({ t: l.t, m: l.m, k: l.k, s: "lv" })).map((e) => ({ ...e, c: /🔍/.test(e.m) ? "skip" : evCat(e) })).sort((a, b) => (a.t < b.t ? 1 : -1));
  // ---- 📈 tài sản futures: chọn khoảng (24 giờ / 7 ngày / 30 ngày / từ đầu) & cách xem (Tài sản · Lời/lỗ thật = bỏ tiền nạp/rút)
  const EQ5 = EQL, EQHR = LV?.eqHr?.[LVE] || [], EQDY = LV?.eqDay?.[LVE] || [], FLW = (LV?.flow?.[LVE] || []).slice().sort((a, b) => a[0] - b[0]);
  // khoảng thời gian dùng chung cho 2 biểu đồ: có sẵn (24 giờ → từ đầu) hoặc tự chọn từ ngày A tới ngày B (giờ VN)
  const LVR = [["1d", bi("24 giờ", "24h"), 1], ["7d", bi("7 ngày", "7D"), 7], ["14d", bi("14 ngày", "14D"), 14], ["30d", bi("30 ngày", "30D"), 30], ["90d", bi("90 ngày", "90D"), 90], ["ytd", bi("Từ đầu năm", "YTD"), 0], ["all", bi("Từ đầu", "All"), 0], ["cus", bi("Từ ngày…", "Custom…"), 0]];
  const vnMs = (d) => Date.parse(d + "T00:00:00Z") - 7 * 3600e3, vnD = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
  const lvRange = (rk) => {
    const now = Date.now();
    if (rk === "cus") { const c = lsGet("lvcus", {}) || {}; const a = c.a ? vnMs(c.a) : 0, b = c.b ? vnMs(c.b) + 864e5 - 1 : now; return a <= b ? [a, b] : [b, a]; }
    if (rk === "all") return [0, now]; if (rk === "ytd") return [vnMs(vnD(now).slice(0, 4) + "-01-01"), now];
    return [now - ((LVR.find((r) => r[0] === rk) || LVR[1])[2]) * 864e5, now];
  };
  const lvSeries = (a, b) => {      // ghép: ngày (cũ) → giờ → 5 phút (mới nhất), mỗi phần chỉ dùng trước điểm đầu của phần chi tiết hơn
    const f0 = EQ5[0]?.[0] ?? Infinity, h0 = EQHR[0]?.[0] ?? f0, ma = a / 60000, mb = b / 60000;
    // máy chủ ghi điểm GIỜ / NGÀY = số MỚI NHẤT của giờ / ngày đó nhưng gắn mốc ĐẦU giờ / ngày → đổi về mốc CUỐI (lúc số được đo).
    // Không đổi thì tiền nạp trong ngày bị trừ 2 lần: điểm ngày đã gồm tiền nạp, rồi lần nạp (giờ sau mốc đầu ngày) lại bị trừ tiếp → "sụt" giả bằng đúng số tiền nạp.
    const lim = Math.min(h0, f0);
    let A = [...EQDY.filter((q) => q[0] < lim).map((q) => [Math.min(q[0] + 1439, lim - 1), q[1]]), ...EQHR.filter((q) => q[0] < f0).map((q) => [Math.min(q[0] + 59, f0 - 1), q[1]]), ...EQ5].filter((q) => q[0] >= ma && q[0] <= mb);
    if (A.length > 800) { const k = Math.ceil(A.length / 800); A = A.filter((_, i) => i % k === 0 || i === A.length - 1); }
    return A;
  };
  // mọi lệnh đã đóng của tài khoản này: sổ lưu mãi trên máy chủ (tải nền) + lệnh vừa đóng trong trạng thái trực tiếp
  if (!window.__scLed || Date.now() - window.__scLed.t > 300e3) { window.__scLed = { t: Date.now(), data: window.__scLed?.data || null }; Store.get("scalpledger").then((r) => { window.__scLed = { t: Date.now(), data: r.data }; window.__lvEqRedraw?.(); if (window.__scTab === "pm" && window.__scPm === "perf" && /^#\/bot\/methods/.test(location.hash)) { window.__scUseCache = true; viewScalp(); } }).catch(() => {}); }
  const lvTrAll = () => (typeof jRows === "function" ? jRows(window.__scLed?.data || null, X).filter((r) => r.env === LVE) : []).map((r) => ({ ...r, tm: jT(r.t2) })).filter((r) => isNum(r.tm)).sort((p, q) => p.tm - q.tm);
  // 📊 PHƯƠNG PHÁP của 1 lệnh đã đóng (Jason 17/12/2026 "ghi lời lỗ từng phương pháp"): lệnh tay · bắt râu · lướt giây · short bơm · 📐 định lượng · 🔬 từng phương pháp phòng thử nghiệm
  //    lệnh 🔬 cũ (trước bản máy chủ ghi kèm mã phương pháp) → gom chung 1 dòng "chưa ghi phương pháp"
  const LABN = Object.fromEntries((LABD?.methods || []).map((m) => [m.id, bi(m.name, m.name_en)]));
  const LVQN = { ou: "Cặp coin O-U", rsi2: "RSI(2) Connors", fund: "Funding âm → Long", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý" };
  const lvMeth = (r) => { const k = ttKey(r); return [k === "lab" ? (r.lab ? "lab:" + r.lab : "lab") : k === "quant" ? r.strat : k, k === "lab" && !r.lab ? "🗂 " + bi("Danh mục – lệnh cũ chưa ghi phương pháp", "Portfolio – older trades, method not recorded") : ttName(r, { ic: 1 })]; };      // 🗂️ danh mục loại lệnh TT
  const LVPAL = ["#137FB0", "#D9A23A", "#8B5CF6", "#E0457B", "#10A37F", "#E8772E", "#4F7CFF"];      // màu từng phương pháp (đủ tương phản cả nền sáng lẫn tối); "khác" = xám
  const lvFmtX = (span) => (ms) => new Date(ms).toLocaleString(LOC, span <= 2 * 864e5 ? { hour: "2-digit", minute: "2-digit" } : span <= 15 * 864e5 ? { day: "2-digit", month: "2-digit", hour: "2-digit" } : { day: "2-digit", month: "2-digit", year: "2-digit" });
  // 📈 NHỊP LỜI/LỖ trong khoảng đang xem: số ngày, % TB / ngày (lãi kép & lãi đơn), $ / ngày, và NGOẠI SUY nếu giữ đúng nhịp này tới hết tuần / tháng / năm (giờ VN).
  //    Chỉ là phép tính trên số đã có – không phải dự báo, không phải lời khuyên.
  const vnEnd = (u) => { const n = new Date(Date.now() + 7 * 3600e3), y = n.getUTCFullYear(), m = n.getUTCMonth(), d = n.getUTCDate(), wd = (n.getUTCDay() + 6) % 7;      // 0 = thứ Hai
    const end = u === "w" ? Date.UTC(y, m, d + 7 - wd) : u === "m" ? Date.UTC(y, m + 1, 1) : Date.UTC(y + 1, 0, 1); return { left: Math.max(0, (end - 7 * 3600e3 - Date.now()) / 864e5), end: new Date(end - 864e5) }; };
  const paceHtml = (o) => {      // o: { N ngày, R tổng % (thập phân), pd $/ngày, E tài sản hiện tại }
    if (!(o.N > 0)) return "";
    const dC = isNum(o.R) && o.R > -1 ? Math.pow(1 + o.R, 1 / o.N) - 1 : null, dS = isNum(o.R) ? o.R / o.N : null, pc = (v) => `${v >= 0 ? "+" : ""}${nf(v * 100, 2)}%`;
    const H = ["w", "m", "y"].map((k) => { const { left, end } = vnEnd(k), aS = o.pd * left, aC = dC != null && o.E > 0 ? o.E * (Math.pow(1 + dC, left) - 1) : null; return { k, left, end, aS, aC }; });
    const th = { w: bi("Hết tuần", "End of week"), m: bi("Hết tháng", "End of month"), y: bi("Hết năm", "End of year") }, dl = (d) => d.toISOString().slice(5, 10).split("-").reverse().join("/");
    const td = (v) => `<td class="${cls(v)}">${v == null ? "—" : sg$(v)}</td>`;
    return `<div class="lv-pace">
      <div class="lv-pace-h"><span class="lv-pace-k">${bi("Nhịp", "Pace")} · <b>${nf(o.N, o.N < 10 ? 1 : 0)} ${bi("ngày", "days")}</b></span>
        <span><b class="${cls(o.pd)}">${sg$(o.pd)}</b><small>/${bi("ngày", "day")}</small></span>
        ${dC != null ? `<span><b class="${cls(dC)}">${pc(dC)}</b><small>/${bi("ngày · kép", "day · compound")}</small></span><span><b class="${cls(dS)}">${pc(dS)}</b><small>/${bi("ngày · đơn", "day · simple")}</small></span>` : ""}</div>
      <table class="lv-pace-t"><thead><tr><th>${bi("Giữ nhịp tới", "Pace until")}</th>${H.map((x) => `<th>${th[x.k]}<small>${dl(x.end)} · ${nf(x.left, x.left < 10 ? 1 : 0)} ${bi("ngày", "d")}</small></th>`).join("")}</tr></thead>
        <tbody><tr><td>${bi("Lãi đơn", "Simple")}</td>${H.map((x) => td(x.aS)).join("")}</tr>
        ${dC != null ? `<tr><td>${bi("Lãi kép", "Compound")}</td>${H.map((x) => td(x.aC)).join("")}</tr><tr class="lv-pace-e"><td>${bi("Tài sản (kép)", "Equity (comp.)")}</td>${H.map((x) => `<td>${x.aC == null ? "—" : u$(o.E + x.aC)}</td>`).join("")}</tr>` : ""}</tbody></table>
      <p class="faint lv-pace-n">${bi("Số tiền LỜI THÊM từ nay tới mốc đó. Lãi đơn = $/ngày × số ngày còn lại · lãi kép = %/ngày cộng dồn trên tài sản hiện tại. Chỉ là phép tính trên số đã có, không phải dự báo.", "Simple = $/day × days left · compound = daily % on current equity. Arithmetic only, not a forecast.")}</p></div>`;
  };
  const lvEqHtml = () => {
    const rk = LVR.some((r) => r[0] === window.__lvRng) ? window.__lvRng : LVR.some((r) => r[0] === lsGet("lvrng", "7d")) ? lsGet("lvrng", "7d") : "7d", md = window.__lvMd || lsGet("lvmd", "eq"), cm = window.__lvCm || lsGet("lvcm", "t");
    const [a, b] = lvRange(rk), A = lvSeries(a, b), TR = lvTrAll().filter((r) => r.tm >= a && r.tm <= b), cus = lsGet("lvcus", {}) || {};
    // bảng phụ bên trái: 2 biểu đồ thu nhỏ luôn nhìn thấy khi 2 biểu đồ chính đã cuộn khỏi màn hình (xem lvDock)
    const DK = { env: LVE === "live" ? "💰 " + bi("Binance thật", "Binance live") : "🟡 Binance Demo", rl: (LVR.find((r) => r[0] === rk) || LVR[1])[1], eq: null, cum: null };
    const bar = `<div class="lv-rng"><div class="bseg" role="tablist" aria-label="${bi("Khoảng thời gian", "Time range")}">${LVR.map(([k, t]) => `<button type="button" data-lvr="${k}" class="${k === rk ? "on" : ""}">${t}</button>`).join("")}</div>
      ${rk === "cus" ? `<span class="lv-cus"><label>${bi("Từ", "From")} <input type="date" id="lvA" value="${esc(window.__lvDraft?.a ?? cus.a ?? "")}" min="2020-01-01" max="${vnD(Date.now())}"></label><label>${bi("đến", "to")} <input type="date" id="lvB" value="${esc(window.__lvDraft?.b ?? cus.b ?? "")}" min="2020-01-01" max="${vnD(Date.now())}"></label><button type="button" class="btn sm" id="lvGo">${bi("Xem", "Apply")}</button></span>` : ""}
      <span class="lv-rng-t faint">${a ? vnD(a).split("-").reverse().join("/") : bi("ngày đầu", "first day")} → ${vnD(b).split("-").reverse().join("/")}</span></div>`;
    // ---- 1) tài sản / lời lỗ thật / sụt từ đỉnh
    let eqP;
    const segM = `<div class="bseg">${[["eq", bi("Tài sản", "Equity")], ["pl", bi("Lời/lỗ thật", "Real P/L")], ["dd", bi("Sụt từ đỉnh", "Drawdown")]].map(([k, t]) => `<button type="button" data-lvm="${k}" class="${k === md ? "on" : ""}">${t}</button>`).join("")}</div>`;
    if (A.length < 3) eqP = segM + empty(bi("Chưa có điểm tài sản trong khoảng này (máy chủ riêng lưu 5 phút 1 điểm).", "No equity points in this range (the server stores one every 5 minutes)."));
    else {
      // nạp/rút trong từng đoạn → lời/lỗ thật (tài sản − tiền nạp ròng), % theo thời gian (TWR) và mức sụt từ đỉnh của chỉ số TWR (nạp/rút không làm sai)
      // ⚠️ mốc giờ của lần nạp/rút (sổ thu chi Binance) và mốc của điểm tài sản không luôn khớp: điểm đầu kỳ có thể ĐÃ gồm tiền nạp ghi sau nó, hoặc số dư cập nhật trễ 1 nhịp.
      // Trừ thẳng thì lời/lỗ "sụt" giả đúng bằng số tiền nạp. → Mỗi nhịp có nạp/rút: chọn cách ghép (đã vào số dư / chưa vào) cho biến động còn lại hợp lý nhất;
      // tiền chưa thấy trong số dư thì treo lại, ≤ 24 giờ sau vẫn không thấy → coi như đã nằm sẵn trong số dư đầu kỳ (không trừ).
      let fi = 0; while (fi < FLW.length && FLW[fi][0] <= A[0][0]) fi++;
      let net = 0, tw = 1, pk = 1, mdd = 0, ddAt = 0, U = [], drop = 0; const PL = [0], DD = [0], FLAT = A.map(() => null), FLC = A.map(() => null);
      for (let i = 1; i < A.length; i++) {
        const nw = []; while (fi < FLW.length && FLW[fi][0] <= A[i][0]) nw.push(FLW[fi++]);
        const fN = nw.reduce((x, q) => x + q[1], 0), fU = U.reduce((x, q) => x + q[1], 0), d = A[i][1] - A[i - 1][1], E = Math.max(A[i - 1][1], 1);
        if (fN) { FLAT[i] = A[i][1]; FLC[i] = fN > 0 ? "#3B82F6" : "#F59E0B"; }
        let ap = fN + fU;
        if (fN || fU) {      // 4 cách ghép: cả 2 đã vào / chỉ phần treo / chỉ phần mới / chưa phần nào – lấy cách để lời/lỗ nhịp này nhỏ nhất, nếu cách "trừ hết" vô lý (> 20% tài sản 1 nhịp)
          if (Math.abs(d - ap) > 0.2 * E) ap = [fN + fU, fU, fN, 0].reduce((b, c) => (Math.abs(d - c) < Math.abs(d - b) ? c : b), fN + fU);
          U = ap === fN + fU ? [] : ap === fU ? nw.slice() : ap === fN ? U : [...U, ...nw];
          const old = U.filter((q) => A[i][0] - q[0] > 1440); if (old.length) { drop += old.reduce((x, q) => x + q[1], 0); U = U.filter((q) => A[i][0] - q[0] <= 1440); }
        }
        net += ap; PL.push(A[i][1] - A[0][1] - net);
        if (A[i - 1][1] > 0) { const g = (A[i][1] - ap) / A[i - 1][1]; if (g > 0.05 && g < 20) tw *= g; }      // tỉ số vô lý (điểm đo lỗi) → bỏ, không để 1 điểm làm % thành −100%
        pk = Math.max(pk, tw); const dd = (tw / pk - 1) * 100; DD.push(dd); if (dd < mdd) { mdd = dd; ddAt = i; }
      }
      drop += U.reduce((x, q) => x + q[1], 0);      // cuối kỳ còn treo (chưa thấy trong số dư) → không tính vào lời/lỗ
      const E0 = A[0][1], E1 = A[A.length - 1][1], pl = E1 - E0 - net, twr = (tw - 1) * 100, fx = lvFmtX((A[A.length - 1][0] - A[0][0]) * 60000);
      const mk = A.map(() => null), mc = A.map(() => null), tip = A.map(() => null);
      const yv = (i) => (md === "pl" ? PL[i] : md === "dd" ? DD[i] : A[i][1]);
      TR.forEach((h) => { const m = h.tm / 60000; let i = -1; for (let j = 0; j < A.length; j++) if (A[j][0] <= m) i = j; if (i >= 0) { mk[i] = yv(i); mc[i] = h.pnl >= 0 ? css("--up") : css("--down"); tip[i] = `${String(h.k).split(":")[0]} ${h.side > 0 ? "L" : "S"} ${sg$(h.pnl)}`; } });
      const main = md === "pl" ? { name: bi("Lời/lỗ thật (USDT, bỏ nạp/rút)", "Real P/L (USDT, excl. transfers)"), color: css("--brass") || css("--brand"), width: 2, pts: A.map(([m], i) => ({ x: fx(m * 60000), y: +PL[i].toFixed(3) })) }
        : md === "dd" ? { name: bi("Sụt từ đỉnh (%)", "Drawdown from peak (%)"), color: css("--down"), width: 2, pts: A.map(([m], i) => ({ x: fx(m * 60000), y: +DD[i].toFixed(2) })) }
        : { name: bi("Tài sản futures (USDT)", "Futures equity (USDT)"), color: css("--brand"), width: 2, pts: A.map(([m, v]) => ({ x: fx(m * 60000), y: v })) };
      const S = [main, { name: bi("Đóng lệnh", "Trade close"), dots: true, color: css("--ink-2"), pts: mk.map((y, i) => ({ x: "", y, c: mc[i], tip: tip[i], tc: mc[i] === css("--up") ? "up" : "down" })) }];
      if (FLAT.some((v) => v != null)) S.push({ name: bi("Nạp (xanh) / rút (cam)", "Deposit (blue) / withdraw (orange)"), dots: true, color: "#3B82F6", pts: FLAT.map((y, i) => ({ x: "", y: y == null ? null : yv(i), c: FLC[i] })) });
      const hl = md === "eq" ? [{ y: Math.max(...A.map((q) => q[1])), color: "var(--ink-3)", label: bi("đỉnh", "peak") }] : md === "dd" && mdd < 0 ? [{ y: mdd, color: css("--down"), tv: nf(mdd, 2) + "%", label: bi("sụt sâu nhất", "max DD") }] : [];
      const nW = TR.filter((h) => h.pnl > 0).length;
      // vốn: điểm tài sản ĐẦU TIÊN có trong máy chủ = tiền nạp ban đầu (vốn gốc); khoảng xem bắt đầu muộn hơn → "tài sản đầu kỳ"
      const first = Math.min(EQDY[0]?.[0] ?? Infinity, EQHR[0]?.[0] ?? Infinity, EQ5[0]?.[0] ?? Infinity), atStart = A[0][0] - first <= 1440, cap = E0 + net, roc = cap > 0 ? pl / cap * 100 : null;
      const dropT = Math.abs(drop) >= 0.01 ? bi(` · Sổ Binance ghi thêm ${sg$(drop)} nạp/rút không thấy làm đổi số dư trong kỳ – không trừ vào lời/lỗ`, "") : "";
      const kq = (t, v, c, sub, tip) => `<span${tip ? ` title="${esc(tip)}"` : ""}><i>${t}</i><b class="${c || ""}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`;
      let fDep = 0, fWd = 0; for (const [m, v] of FLW) if (m > A[0][0] && m <= A[A.length - 1][0]) { if (v > 0) fDep += v; else fWd -= v; }      // nạp / rút trong khoảng (sổ thu chi Binance)
      if (Math.abs(fDep - fWd - net) > Math.max(1, Math.abs(net) * 0.5)) { fDep = Math.max(0, net); fWd = Math.max(0, -net); }      // sổ lệch nhiều với phần đã ghép vào số dư → hiện số ròng
      // 💵 ĐÃ CHỐT / CHƯA CHỐT (Jason 17/12/2026): đã chốt = tổng lệnh ĐÃ ĐÓNG trong khoảng (sau phí & funding, sổ lệnh) · chưa chốt = lời/lỗ giá của vị thế đang mở (Binance, lúc này)
      //    phần còn lại (funding / phí vào lệnh của vị thế đang mở, lời/lỗ đang mở lúc đầu khoảng, làm tròn) ghi rõ "khác" → 3 phần cộng lại đúng bằng Lời/lỗ thật
      const rlz = TR.reduce((a2, r) => a2 + (+r.pnl || 0), 0), WF = LV?.wal?.[LVE], nowR = Date.now() - b < 2 * 3600e3, upl = nowR && WF?.fut && isNum(+WF.fut.upnl) ? +WF.fut.upnl : null;
      const nOp = (WF?.pos || []).filter((q) => +q[1]).length, oth = isNum(upl) ? pl - rlz - upl : null;
      const sum = `<div class="lv-kp k5 k7">${[
        kq(atStart ? bi("Vốn gốc", "Initial capital") : bi("Tài sản đầu kỳ", "Opening equity"), u$(E0), "", atStart ? bi("nạp ban đầu", "first deposit") : bi("lúc đầu khoảng đang xem", "at range start"), `${atStart ? bi("Số dư futures lúc máy chủ bắt đầu ghi – tiền anh nạp ban đầu", "First recorded balance") : bi("Tài sản lúc đầu khoảng đang xem", "Equity at range start")}${dropT}`),
        // 💵 TỔNG TIỀN ĐẦU TƯ = vốn gốc + tiền nạp thêm − tiền rút (tiền anh thật sự bỏ vào) → mẫu số của "% trên tiền đầu tư"
        kq(atStart ? bi("Tổng tiền đầu tư", "Total invested") : bi("Đầu kỳ + nạp ròng", "Opening + net deposits"), u$(cap), "", net ? `${u$(E0)}${fDep >= 0.01 ? ` + ${bi("nạp", "in")} ${u$(fDep)}` : ""}${fWd >= 0.01 ? ` − ${bi("rút", "out")} ${u$(fWd)}` : ""}${Math.abs(fDep - fWd - net) >= 0.01 ? ` (${bi("ròng", "net")} ${sg$(net)})` : ""}` : bi("chưa nạp / rút thêm", "no further transfers"), bi("Vốn gốc + tiền nạp thêm − tiền rút trong khoảng đang xem", "Initial capital + deposits − withdrawals in range")),
        kq(bi("Tài sản hiện tại", "Equity now"), u$(E1), "", isNum(roc) ? `${bi("trên tiền đầu tư", "on invested")} <span class="${cls(roc)}">${roc >= 0 ? "+" : ""}${nf(roc, 1)}%</span>` : "", bi("Lời/lỗ thật ÷ tổng tiền đầu tư (vốn gốc + nạp thêm − rút)", "P/L ÷ total invested")),
        kq(bi("Lời/lỗ thật", "Real P/L"), sg$(pl), cls(pl), `<span class="${cls(twr)}">${twr >= 0 ? "+" : ""}${nf(twr, 2)}%</span> ${bi("kiểu quỹ", "TWR")}${isNum(oth) && Math.abs(oth) >= 0.01 ? ` · ${bi("khác", "other")} ${sg$(oth)}` : ""}`, bi("= đã chốt + chưa chốt + khác. % kiểu quỹ đầu tư: nối % từng đoạn giữa các lần nạp/rút → nạp thêm không làm % đẹp giả. Khác = funding & phí vào lệnh của vị thế đang mở, lời/lỗ đang mở lúc đầu khoảng, làm tròn", "= realised + unrealised + other. Time-weighted %. Other = funding & entry fees of open positions, open P/L at range start, rounding")),
        kq(bi("Đã chốt", "Realised"), sg$(rlz), cls(rlz), `${nf(TR.length, 0)} ${bi("lệnh đã đóng", "closed trades")}`, bi("Tổng lời/lỗ các lệnh đã đóng trong khoảng đang xem (sau phí & funding) – bot lẫn lệnh tay", "Sum of trades closed in range (after fees & funding) – bot and manual")),
        kq(bi("Chưa chốt", "Unrealised"), isNum(upl) ? sg$(upl) : "—", isNum(upl) ? cls(upl) : "", isNum(upl) ? (nOp ? `${nOp} ${bi("vị thế đang mở", "open positions")}` : bi("không có vị thế mở", "no open positions")) : nowR ? bi("chưa có số dư mới", "no fresh balance") : bi("chỉ có khi khoảng tới hiện tại", "only for ranges up to now"), bi("Lời/lỗ theo giá của các vị thế đang mở lúc này (Binance), chưa trừ phí đóng lệnh", "Price P/L of open positions now (Binance), before exit fees")),
        kq(bi("Sụt sâu nhất", "Max drawdown"), `${nf(mdd, 2)}%`, mdd < 0 ? "down" : "", mdd < 0 ? fx(A[ddAt][0] * 60000) : "—")].join("")}</div>`;
      const Nd = Math.max(1 / 24, (A[A.length - 1][0] - A[0][0]) / 1440);
      const pace = paceHtml({ N: Nd, R: tw - 1, pd: pl / Nd, E: E1 });
      eqP = segM + sum + pace + lineSvg(S, { h: 210, dec: 2, zero: md !== "eq", hlines: hl, cur: true, fmt: md === "dd" ? (v) => nf(v, 1) + "%" : null });
      DK.eq = { t: md === "pl" ? bi("Lời/lỗ thật", "Real P/L") : md === "dd" ? bi("Sụt từ đỉnh", "Drawdown") : bi("Tài sản futures", "Futures equity"), v: md === "dd" ? `${nf(DD[DD.length - 1], 2)}%` : md === "pl" ? sg$(pl) : u$(E1), vc: md === "eq" ? "" : cls(md === "dd" ? DD[DD.length - 1] : pl),
        s: md === "eq" ? `<b class="${cls(pl)}">${sg$(pl)}</b> · <span class="${cls(twr)}">${twr >= 0 ? "+" : ""}${nf(twr, 2)}%</span>` : `${bi("sụt sâu nhất", "max DD")} <b class="${mdd < 0 ? "down" : ""}">${nf(mdd, 2)}%</b>`,
        S: [{ ...main, name: "" }, { ...S[1], name: "" }], o: { h: 92, dec: md === "eq" ? 0 : 1, zero: md !== "eq", fmt: md === "dd" ? (v) => nf(v, 0) + "%" : null } };
    }
    // ---- 2) lời/lỗ cộng dồn theo từng lệnh hoặc từng ngày (sau phí & funding) + đường trước phí để thấy phí ăn bao nhiêu
    let cumP;
    // 📊 LỜI/LỖ THEO LỆNH: xem theo Từng lệnh · Ngày · Tuần · Tháng – chỉ số đổi theo cách xem (theo lệnh: TB / trung vị / thắng–thua / giữ / cỡ lệnh; theo kỳ: số kỳ, kỳ lời, lệnh / kỳ, TB / kỳ, kỳ tốt / tệ, chuỗi)
    const CMV = [["t", bi("Từng lệnh", "Per trade")], ["d", bi("Ngày", "Day")], ["w", bi("Tuần", "Week")], ["m", bi("Tháng", "Month")]], cmk = CMV.some((x) => x[0] === cm) ? cm : "t";
    const segC = `<div class="bseg">${CMV.map(([k, t]) => `<button type="button" data-lvc="${k}" class="${k === cmk ? "on" : ""}">${t}</button>`).join("")}</div>`;
    if (TR.length < 1) cumP = segC + empty(bi("Không có lệnh nào đóng trong khoảng này.", "No trades closed in this range."));
    else {
      const kp = (t, v, c, sub, tip) => `<span${tip ? ` title="${esc(tip)}"` : ""}><i>${t}</i><b class="${c || ""}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`;
      const med = (A2) => { const s2 = A2.slice().sort((x, y) => x - y), n = s2.length; return n ? (n % 2 ? s2[(n - 1) / 2] : (s2[n / 2 - 1] + s2[n / 2]) / 2) : null; };
      const W = TR.filter((h) => h.pnl > 0), Lz = TR.filter((h) => h.pnl <= 0), gw = W.reduce((s2, h) => s2 + h.pnl, 0), gl = -Lz.reduce((s2, h) => s2 + h.pnl, 0);
      const fees = TR.reduce((s2, h) => s2 + (h.fee || 0) - (h.fund || 0), 0), cn = TR.reduce((s2, h) => s2 + h.pnl, 0), cg = TR.reduce((s2, h) => s2 + h.g, 0), n = TR.length;
      const best = TR.reduce((m, h) => (h.pnl > m.pnl ? h : m), TR[0]), worst = TR.reduce((m, h) => (h.pnl < m.pnl ? h : m), TR[0]), cN = (h) => esc(String(h.k).split(":")[0]);
      const Nt = Math.max(1 / 24, (b - (a || TR[0].tm)) / 864e5);
      let sum, S, S2 = null, S2o = null, S3 = null, S3o = null;
      if (cmk === "t") {
        const fx = lvFmtX(Math.max(1, TR[TR.length - 1].tm - TR[0].tm)), avgW = W.length ? gw / W.length : 0, avgL = Lz.length ? gl / Lz.length : 0, hs = TR.map((h) => h.hold).filter((v) => isNum(v) && v >= 0);
        let c1 = 0, c2 = 0;
        S = [{ name: bi("Cộng dồn sau phí & funding", "Cumulative after fees & funding"), color: css("--brass") || css("--brand"), width: 2.2, pts: TR.map((h) => ({ x: fx(h.tm), y: +(c1 += h.pnl).toFixed(3) })) },
          { name: bi("Cộng dồn trước phí", "Cumulative before fees"), color: css("--ink-3"), width: 1.2, dash: "4 3", pts: TR.map((h) => ({ x: fx(h.tm), y: +(c2 += h.g).toFixed(3) })) },
          { name: bi("Lời/lỗ từng lệnh", "P/L per trade"), bars: true, pts: TR.map((h) => ({ x: fx(h.tm), y: +h.pnl.toFixed(3), tip: `${cN(h)} ${h.side > 0 ? "Long" : "Short"} ${sg$(h.pnl)} (${pctB(h.bps)}) · ${JWHY[h.why] || h.why || ""}`, tc: h.pnl >= 0 ? "up" : "down" })) }];
        sum = `<div class="lv-kp lv-kp8">${[
          kp(bi("Số lệnh", "Trades"), nf(n, 0), "", `${bi("thắng", "won")} ${nf(W.length / n * 100, 0)}% · ${nf(n / Nt, 1)}/${bi("ngày", "day")}`),
          kp(bi("TB / lệnh", "Avg / trade"), sg$(cn / n), cls(cn), `${pctB(TR.reduce((s2, h) => s2 + h.bps, 0) / n)} ${bi("cỡ lệnh", "of size")}`, bi("% = lời/lỗ ÷ giá trị lệnh, trung bình các lệnh", "Average P/L as % of trade size")),
          kp(bi("Trung vị / lệnh", "Median / trade"), sg$(med(TR.map((h) => h.pnl))), cls(med(TR.map((h) => h.pnl))), pctB(med(TR.map((h) => h.bps))), bi("Lệnh ở giữa khi xếp từ lỗ nhất tới lời nhất – ít bị 1 lệnh lớn kéo lệch", "Middle trade – not skewed by one big trade")),
          kp(bi("Lệnh thắng TB", "Avg win"), sg$(avgW), "up", avgL > 0 ? `${bi("thua TB", "avg loss")} <span class="down">${sg$(-avgL)}</span> · ${nf(avgW / avgL, 1)}×` : bi("chưa có lệnh lỗ", "no losses"), bi("Lời TB 1 lệnh thắng, lỗ TB 1 lệnh thua và tỉ lệ giữa 2 số", "Average win, average loss and their ratio")),
          kp(bi("Hệ số lời", "Profit factor"), gl > 0 ? nf(gw / gl, 2) : "∞", gw >= gl ? "up" : "down", `${sg$(gw)} / ${sg$(-gl)}`, bi("Tổng lời các lệnh thắng ÷ tổng lỗ các lệnh thua; > 1 là có lời", "Gross wins ÷ gross losses")),
          kp(bi("Giữ TB", "Avg hold"), hs.length ? jHold(hs.reduce((s2, v) => s2 + v, 0) / hs.length) : "—", "", hs.length ? `${bi("trung vị", "median")} ${jHold(med(hs))}` : ""),
          kp(bi("Cỡ lệnh TB", "Avg size"), u$(TR.reduce((s2, h) => s2 + (h.N || 0), 0) / n), "", `${bi("tổng", "total")} ${u$(TR.reduce((s2, h) => s2 + (h.N || 0), 0))}`),
          kp(bi("Lệnh tốt nhất", "Best trade"), sg$(best.pnl), cls(best.pnl), `${cN(best)} · ${bi("tệ nhất", "worst")} <span class="${cls(worst.pnl)}">${sg$(worst.pnl)}</span> ${cN(worst)}`, `${bi("Phí & funding cả khoảng", "Fees & funding")}: ${fees ? "−" + usd2(Math.abs(fees)) : "$0"}`)].join("")}</div>`;
      } else {
        // gom theo kỳ (giờ VN): ngày / tuần (thứ Hai) / tháng – kỳ không có lệnh vẫn hiện (cột trống) để thấy nhịp thật
        const key = (ms) => { const d = new Date(ms + 7 * 3600e3); if (cmk === "m") return d.toISOString().slice(0, 7); if (cmk === "w") { const wd = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - wd)).toISOString().slice(0, 10); } return d.toISOString().slice(0, 10); };
        const lab = (k) => (cmk === "m" ? k.slice(5, 7) + "/" + k.slice(2, 4) : k.slice(8, 10) + "/" + k.slice(5, 7)), G = new Map();
        const t0 = a || TR[0].tm; for (let t = t0; t <= b + 1; t += cmk === "d" ? 864e5 : cmk === "w" ? 7 * 864e5 : 28 * 864e5) { const k = key(t); if (!G.has(k)) G.set(k, { k, v: 0, g: 0, n: 0, w: 0, bp: 0 }); }
        for (const h of TR) { const k = key(h.tm), g = G.get(k) || { k, v: 0, g: 0, n: 0, w: 0, bp: 0 }; g.v += h.pnl; g.g += h.g; g.n++; g.bp += h.bps; if (h.pnl > 0) g.w++; G.set(k, g); }
        const P = [...G.values()].sort((x, y) => (x.k < y.k ? -1 : 1)), Pa = P.filter((g) => g.n), up = Pa.filter((g) => g.v > 0), U = { d: bi("ngày", "day"), w: bi("tuần", "week"), m: bi("tháng", "month") }[cmk];
        const bP = Pa.reduce((m, g) => (g.v > m.v ? g : m), Pa[0]), wP = Pa.reduce((m, g) => (g.v < m.v ? g : m), Pa[0]);
        let run = 0, runMax = 0; for (const g of Pa) { run = g.v > 0 ? run + 1 : 0; runMax = Math.max(runMax, run); }
        let c1 = 0, c2 = 0;
        S = [{ name: bi("Cộng dồn sau phí & funding", "Cumulative after fees & funding"), color: css("--brass") || css("--brand"), width: 2.2, pts: P.map((g) => ({ x: lab(g.k), y: +(c1 += g.v).toFixed(3) })) },
          { name: bi("Cộng dồn trước phí", "Cumulative before fees"), color: css("--ink-3"), width: 1.2, dash: "4 3", pts: P.map((g) => ({ x: lab(g.k), y: +(c2 += g.g).toFixed(3) })) },
          { name: `${bi("Lời/lỗ mỗi", "P/L per")} ${U}`, bars: true, pts: P.map((g) => ({ x: lab(g.k), y: +g.v.toFixed(3), tip: `${lab(g.k)} · ${g.n} ${bi("lệnh", "trades")}${g.n ? ` · ${bi("thắng", "won")} ${g.w}/${g.n}` : ""}`, tc: g.v >= 0 ? "up" : "down" })) }];
        // biểu đồ 2: TB mỗi lệnh từng kỳ (cột) – kỳ nào lệnh "ngon" hơn; số lệnh trong chú thích cột
        S2 = [{ name: `${bi("TB / lệnh mỗi", "Avg / trade per")} ${U}`, bars: true, pts: P.map((g) => ({ x: lab(g.k), y: g.n ? +(g.v / g.n).toFixed(3) : 0, tip: g.n ? `${lab(g.k)} · TB ${sg$(g.v / g.n)} (${pctB(g.bp / g.n)}) · ${g.n} ${bi("lệnh", "trades")}` : `${lab(g.k)} · ${bi("không có lệnh", "no trades")}`, tc: g.v >= 0 ? "up" : "down" })) },
          { name: `${bi("TB / lệnh cả khoảng", "Avg / trade, whole range")} ${sg$(cn / n)} · ${pctB(TR.reduce((s2, h) => s2 + h.bps, 0) / n)}`, color: css("--ink-3"), width: 1, dash: "3 3", pts: P.map((g) => ({ x: lab(g.k), y: +(cn / n).toFixed(3) })) }];
        // biểu đồ 3: SỐ LỆNH mỗi kỳ (cột) + đường TB lệnh / kỳ cả khoảng → thấy bot bắt nhiều / ít lệnh theo ngày, ngày nào bất thường
        const nAvg = n / P.length;
        S3 = [{ name: `${bi("Số lệnh mỗi", "Trades per")} ${U}`, bars: true, color: css("--ink-3"), pts: P.map((g) => ({ x: lab(g.k), y: g.n, tip: g.n ? `${lab(g.k)} · ${g.n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${g.w}/${g.n} · ${sg$(g.v)}` : `${lab(g.k)} · ${bi("không có lệnh", "no trades")}`, tc: g.v >= 0 ? "up" : "down" })) },
          { name: `${bi("TB lệnh /", "Avg trades /")} ${U} ${bi("cả khoảng", "whole range")} ${nf(nAvg, 1)}`, color: css("--brass") || css("--brand"), width: 1.2, dash: "3 3", pts: P.map((g) => ({ x: lab(g.k), y: +nAvg.toFixed(2) })) }];
        S3o = { hl: [{ y: +nAvg.toFixed(2), color: css("--brass") || css("--brand"), nol: 1 }] };      // chỉ thẻ số trên trục trái (đường nét đứt + chú thích đã nói là TB) – Jason 29/11: bỏ chữ "TB …" đè trong biểu đồ
        S2o = { hl: [{ y: +(cn / n).toFixed(3), color: css("--ink-2"), nol: 1 }] };      // nhãn số ngay trên đường nét đứt (đường đã vẽ bằng chuỗi số → hline chỉ ghi chữ)
        sum = `<div class="lv-kp lv-kp8">${[
          kp(`${bi("Số", "No. of")} ${U}`, nf(P.length, 0), "", `${bi("có lệnh", "with trades")} ${Pa.length} · ${bi("lời", "up")} ${up.length}${Pa.length ? ` (${nf(up.length / Pa.length * 100, 0)}%)` : ""}`),
          kp(`${bi("TB / ", "Avg / ")}${U}`, sg$(cn / P.length), cls(cn), `${bi("kỳ có lệnh", "active")} ${Pa.length ? sg$(cn / Pa.length) : "—"}`, bi("Chia cho mọi kỳ trong khoảng (kể cả kỳ không có lệnh); dòng dưới chỉ tính kỳ có lệnh", "Over every period; below: active periods only")),
          kp(`${bi("Lệnh / ", "Trades / ")}${U}`, nf(n / P.length, 1), "", `${bi("nhiều nhất", "max")} ${Math.max(...P.map((g) => g.n))}`),
          kp(bi("TB / lệnh", "Avg / trade"), sg$(cn / n), cls(cn), `${pctB(TR.reduce((s2, h) => s2 + h.bps, 0) / n)} · ${bi("thắng", "won")} ${nf(W.length / n * 100, 0)}%`),
          kp(`${U[0].toUpperCase() + U.slice(1)} ${bi("tốt nhất", "best")}`, sg$(bP.v), cls(bP.v), `${lab(bP.k)} · ${bP.n} ${bi("lệnh", "trades")}`),
          kp(`${U[0].toUpperCase() + U.slice(1)} ${bi("tệ nhất", "worst")}`, sg$(wP.v), cls(wP.v), `${lab(wP.k)} · ${wP.n} ${bi("lệnh", "trades")}`),
          kp(bi("Chuỗi lời dài nhất", "Longest win streak"), `${runMax} ${U}`, runMax ? "up" : "", `${bi("trung vị / ", "median / ")}${U} ${sg$(med(Pa.map((g) => g.v)) || 0)}`),
          kp(bi("Phí & funding", "Fees & funding"), fees ? "−" + usd2(Math.abs(fees)) : "$0", "down", cg > 0 ? `${nf(fees / cg * 100, 0)}% ${bi("lời trước phí", "of gross")}` : "—")].join("")}</div>`;
      }
      DK.cum = { t: bi("Lời/lỗ cộng dồn", "Cumulative P/L"), v: sg$(cn), vc: cls(cn), s: `${n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${nf(W.length / n * 100, 0)}% · ${bi("phí", "fees")} <b class="down">${fees ? "−" + usd2(Math.abs(fees)) : "$0"}</b>`,
        S: [{ ...S[0], name: "" }, { ...S[2], name: "" }], o: { h: 92, dec: 1, zero: true } };
      cumP = segC + sum + lineSvg(S, { h: 210, dec: 2, zero: true, cur: 0 }) + (S2 ? `<p class="lv-sub-h">${bi("TB mỗi lệnh theo", "Average per trade by")} ${cmk === "d" ? bi("ngày", "day") : cmk === "w" ? bi("tuần", "week") : bi("tháng", "month")} <small class="faint">${bi("– rê / chạm cột xem số lệnh", "– hover a bar for the count")}</small></p>${lineSvg(S2, { h: 130, dec: 2, zero: true, hlines: S2o?.hl })}` : "")
        + (S3 ? `<p class="lv-sub-h">${bi("Số lệnh mỗi", "Trades per")} ${cmk === "d" ? bi("ngày", "day") : cmk === "w" ? bi("tuần", "week") : bi("tháng", "month")} <small class="faint">${bi("– rê / chạm cột xem thắng / thua", "– hover a bar for wins")}</small></p>${lineSvg(S3, { h: 120, dec: 0, zero: true, hlines: S3o?.hl })}` : "")
        + `<p class="sc-more-l"><a class="btn sm" href="#/bot/journal/${LVE}">${bi("Sổ lệnh đầy đủ →", "Full trade book →")}</a></p>`;
    }
    window.__lvDk = DK.eq || DK.cum ? DK : null; setTimeout(() => window.lvDock?.(), 0);
    // ---- 3) 🧩 LỜI/LỖ ĐẾN TỪ ĐÂU: 🤖 bot tự chạy hay ✋ lệnh tay (Jason 29/11/2026) – cột chồng theo kỳ / vùng chồng cộng dồn, cùng khoảng thời gian đang xem
    //    phần dương chồng lên trên 0, phần âm chồng xuống dưới 0 → kỳ nào bot gánh, kỳ nào lệnh tay kéo lùi nhìn là thấy; chấm = tổng của kỳ
    const smd = (window.__lvSm || lsGet("lvsm", "p")) === "c" ? "c" : "p", sgm = (window.__lvSg || lsGet("lvsg", "s")) === "m" ? "m" : "s";
    const segG = `<div class="bseg">${[["s", bi("Bot / lệnh tay", "Bot / manual")], ["m", bi("Từng phương pháp", "Per method")]].map(([k, t]) => `<button type="button" data-lvg="${k}" class="${k === sgm ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const segS = `<div class="bseg">${[["p", bi("Theo kỳ", "Per period")], ["c", bi("Cộng dồn", "Cumulative")]].map(([k, t]) => `<button type="button" data-lvs="${k}" class="${k === smd ? "on" : ""}">${t}</button>`).join("")}</div>`;
    let srcP, capS = "";
    if (!TR.length) srcP = segG + segS + empty(bi("Không có lệnh nào đóng trong khoảng này.", "No trades closed in this range."));
    else {
      const t0 = Math.max(a || 0, TR[0].tm - 0), span = b - t0, U = span <= 45 * 864e5 ? "d" : span <= 220 * 864e5 ? "w" : "m";
      const key = (tm) => { const d = vnD(tm); if (U === "d") return d; if (U === "m") return d.slice(0, 7); const x = Date.parse(d + "T00:00:00Z"); return new Date(x - ((new Date(x).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); };
      const K = []; for (let x = t0; x <= b + 864e5 - 1; x += 864e5) { const k = key(Math.min(x, b)); if (K[K.length - 1] !== k) K.push(k); }
      const G = Object.fromEntries(K.map((k) => [k, { b: 0, m: 0, nb: 0, nm: 0 }]));
      for (const r of TR) { const o = G[key(r.tm)]; if (!o) continue; if (r.strat === "man") { o.m += r.pnl || 0; o.nm++; } else { o.b += r.pnl || 0; o.nb++; } }
      const lab = (k) => (U === "m" ? `${k.slice(5, 7)}/${k.slice(2, 4)}` : `${k.slice(8, 10)}/${k.slice(5, 7)}`);
      if (sgm === "m") {
        // 📊 TỪNG PHƯƠNG PHÁP: cột chồng theo kỳ / đường cộng dồn mỗi phương pháp + bảng xếp hạng (lời nhất → lỗ nhất) – cùng khoảng thời gian đang xem
        const MG = new Map();
        for (const r of TR) { const [mk, nm] = lvMeth(r), o = MG.get(mk) || MG.set(mk, { k: mk, nm, n: 0, w: 0, v: 0, P: {}, lo: null }).get(mk), v = r.pnl || 0, pk = key(r.tm);
          o.n++; if (v > 0) o.w++; o.v += v; o.P[pk] = (o.P[pk] || 0) + v; if (!o.lo || v < o.lo.pnl) o.lo = r; }
        const ML = [...MG.values()].sort((x, y) => y.v - x.v), big = ML.slice().sort((x, y) => Math.abs(y.v) - Math.abs(x.v)), many = ML.length > LVPAL.length;
        const top = new Set(big.slice(0, many ? LVPAL.length - 1 : LVPAL.length)); let ci = 0; for (const m of ML) m.c = top.has(m) ? LVPAL[ci++] : css("--ink-3");
        const SR = ML.filter((m) => top.has(m)), RS = ML.filter((m) => !top.has(m));
        if (RS.length) SR.push({ k: "_", nm: `${bi("Khác", "Other")} (${RS.length})`, c: css("--ink-3"), P: RS.reduce((P, m) => { for (const [k2, v] of Object.entries(m.P)) P[k2] = (P[k2] || 0) + v; return P; }, {}) });
        const sh = smd === "c" ? { width: 1.8 } : { bars: 1, op: 0.92, stk: 1 }, PT = [];
        const S4 = SR.map((m) => { let c0 = 0; return { name: m.nm, color: m.c, ...sh, pts: K.map((k2) => { const v = m.P[k2] || 0; c0 += v; return { x: lab(k2), y: +(smd === "c" ? c0 : v).toFixed(2) }; }) }; });
        if (smd === "p") { for (const k2 of K) { const t = ML.reduce((a2, m) => a2 + (m.P[k2] || 0), 0), has = TR.some((r) => key(r.tm) === k2); PT.push({ x: lab(k2), y: has ? +t.toFixed(2) : null, c: css("--ink") }); } S4.push({ name: bi("Tổng kỳ", "Period total"), dots: true, color: css("--ink"), pts: PT }); }
        const mx = Math.max(1e-9, ...ML.map((m) => Math.abs(m.v))), cN2 = (r) => esc(String(r.k).split(":")[0]);
        const kq = (t, v, c, sub) => `<span><i>${t}</i><b class="${c}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`, best = ML[0], wst = ML[ML.length - 1], wT = TR.reduce((m, r) => ((r.pnl || 0) < (m.pnl || 0) ? r : m), TR[0]);
        const sum4 = `<div class="lv-kp k3">${kq(bi("Lời nhiều nhất", "Top earner"), sg$(best.v), cls(best.v), esc(best.nm))}${kq(bi("Lỗ nhiều nhất", "Biggest drag"), sg$(wst.v), cls(wst.v), esc(wst.nm))}${kq(bi("Lệnh lỗ nặng nhất", "Worst trade"), sg$(wT.pnl || 0), cls(wT.pnl), `${cN2(wT)} ${wT.side > 0 ? "Long" : "Short"} · ${esc(lvMeth(wT)[1])}`)}</div>`;
        const mmK = (mk) => (mk.startsWith("lab:") ? mk.slice(4) : mk.startsWith("q_") ? mk.slice(2) : mk);      // khoá của phương pháp trong bảng bật / tắt (LB.MM)
        const rows = ML.map((m) => `<div${m.k === "lab" ? "" : ` data-lvmm="${esc(mmK(m.k))}" data-lvmn="${esc(m.nm)}" role="button" tabindex="0" aria-haspopup="menu" title="${esc(bi("Bấm (hoặc chuột phải / giữ lâu): bật / tắt, chỉnh thông số", "Click (or right-click / long-press): toggle, settings"))}"`}><span><i class="lv-sw" style="background:${m.c}"></i><b>${esc(m.nm)}</b> <small class="faint">${m.n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${nf(m.w / m.n * 100, 0)}% · TB ${sg$(m.v / m.n)}${m.lo && m.lo.pnl < 0 ? ` · ${bi("lỗ nhất", "worst")} ${sg$(m.lo.pnl)} ${cN2(m.lo)}` : ""}</small></span><i><i class="${m.v >= 0 ? "up" : "down"}" style="width:${Math.max(2, Math.abs(m.v) / mx * 100).toFixed(0)}%"></i></i><b class="${cls(m.v)}">${sg$(m.v)}</b></div>`).join("");
        srcP = segG + segS + sum4 + lineSvg(S4, { h: 220, dec: 2, zero: true, stack: smd === "p" ? 1 : 0, label: bi("Lời/lỗ theo phương pháp", "P/L by method") })
          + `<p class="lv-sub-h">${bi("Xếp hạng phương pháp", "Methods ranked")} <small class="faint">${bi("– lời nhất trên · bấm 1 dòng để bật / tắt hoặc chỉnh thông số", "– best on top · click a row to toggle or edit settings")}</small></p><div class="dbars lv-mb">${rows}</div>`;
        capS = bi("Lời/lỗ đã đóng (sau phí & funding) của từng phương pháp trong khoảng đang xem. Theo kỳ: phần lời chồng trên 0, phần lỗ chồng dưới 0, chấm = tổng kỳ; Cộng dồn: mỗi đường là 1 phương pháp. Lệnh 🗂 danh mục trước bản máy chủ ghi mã phương pháp gom chung 1 dòng. Bấm chú thích để ẩn / hiện.", "Closed P/L (after fees & funding) per method in the selected range. Per period: gains stack above 0, losses below, dot = period total; Cumulative: one line per method. Older 🗂 portfolio trades without a recorded method are grouped. Click the legend to hide / show.");
      } else {
      let cb = 0, cmn = 0; const PB = [], PM = [], PT = [];
      for (const k of K) { const o = G[k]; cb += o.b; cmn += o.m; const vb = smd === "c" ? cb : o.b, vm = smd === "c" ? cmn : o.m, x = lab(k);
        PB.push({ x, y: +vb.toFixed(2), tip: smd === "p" && o.nb ? `${o.nb} ${bi("lệnh", "trades")}` : "" }); PM.push({ x, y: +vm.toFixed(2), tip: smd === "p" && o.nm ? `${o.nm} ${bi("lệnh", "trades")}` : "" }); PT.push({ x, y: smd === "p" && !(o.nb + o.nm) ? null : +(vb + vm).toFixed(2) }); }      // kỳ không có lệnh: không chấm tổng (đỡ rối)
      const cB = css("--floor") || "#137FB0", cM = css("--brass") || css("--brand"), sh = smd === "c" ? { area: 1, op: 0.22, width: 2 } : { bars: 1, op: 0.92 };
      // cộng dồn: khi cả 2 nguồn luôn ≥ 0 thì mép trên của vùng chồng CHÍNH LÀ tổng → bỏ đường tổng (trước: đường đen dày đè lên mép vàng = rối mắt, Jason 29/11 "stack xấu quá");
      //   chỉ vẽ đường tổng (mảnh, nét đứt) khi có nguồn âm – lúc đó tổng nằm giữa phần chồng trên và dưới 0, không tự thấy được
      const mix = smd === "c" && (PB.some((p) => p.y < 0) || PM.some((p) => p.y < 0));
      const S3 = [{ name: bi("Bot tự chạy", "Bot"), ic: EIC.bot, color: cB, stk: 1, ...sh, pts: PB }, { name: bi("Lệnh tay", "Manual"), ic: EIC.hand, color: cM, stk: 1, ...sh, pts: PM },
        smd === "c" ? (mix ? { name: bi("Tổng", "Total"), color: css("--ink-2"), width: 1.4, dash: "4 3", pts: PT } : null) : { name: bi("Tổng kỳ", "Period total"), dots: true, color: css("--ink"), pts: PT.map((p) => ({ ...p, c: css("--ink") })) }].filter(Boolean);
      const tot = cb + cmn, nB = TR.filter((r) => r.strat !== "man").length, nM = TR.length - nB;
      const shr = (v) => (tot > 0 && v > 0 && cb >= 0 && cmn >= 0 ? ` <small>${nf(v / tot * 100, 0)}%</small>` : "");
      const kq = (t, v, c, sub) => `<span><i>${t}</i><b class="${c}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`;
      const who = tot > 0 && cb > 0 && cmn < 0 ? bi("Bot gánh – lệnh tay đang kéo lùi", "Bot carries – manual trades drag") : tot > 0 && cmn > 0 && cb < 0 ? bi("Lệnh tay gánh – bot đang kéo lùi", "Manual carries – bot drags") : tot > 0 && cb > 0 && cmn > 0 ? bi("Cả hai cùng có lời", "Both profitable") : tot < 0 && cb < 0 && cmn < 0 ? bi("Cả hai cùng lỗ", "Both losing") : "";
      const sum3 = `<div class="lv-kp k3">${kq(EIC.bot + bi("Bot tự chạy", "Bot"), sg$(cb) + shr(cb), cls(cb), `${nB} ${bi("lệnh", "trades")}`)}${kq(EIC.hand + bi("Lệnh tay", "Manual"), sg$(cmn) + shr(cmn), cls(cmn), `${nM} ${bi("lệnh", "trades")}`)}${kq(bi("Tổng", "Total"), sg$(tot), cls(tot), who)}</div>`;
      srcP = segG + segS + sum3 + lineSvg(S3, { h: 210, dec: 2, zero: true, stack: 1, label: bi("Lời/lỗ theo nguồn", "P/L by source") });
      }
    }
    return `${bar}<div class="sc-g2">${panel(bi("Tài sản futures", "Futures equity"), `${eqP}<p class="faint sc-cap">${bi("Gồm lời/lỗ đang mở · chấm = lúc đóng lệnh (rê chuột để xem coin & lời/lỗ). <b>Lời/lỗ thật</b> = tài sản thay đổi trừ tiền nạp/rút ví futures; <b>%</b> và <b>Sụt từ đỉnh</b> tính kiểu quỹ đầu tư (nối % từng đoạn giữa các lần nạp/rút) nên nạp thêm tiền không làm số đẹp giả.", "Includes unrealized P/L · dots = trade closes (hover for coin & P/L). <b>Real P/L</b> = equity change minus futures-wallet transfers; <b>%</b> and <b>Drawdown</b> are time-weighted, so deposits don't flatter the numbers.")}${defL("m2")}</p>`)}${panel(bi("⚖️ Lời/lỗ cộng dồn", "⚖️ Cumulative P/L"), cumP, `${TR.length} ${bi("lệnh trong khoảng", "trades in range")}`)}
      ${panel(sgm === "m" ? bi("🧩 Lời/lỗ từng phương pháp", "🧩 P/L per method") : bi("🧩 Lời/lỗ đến từ đâu", "🧩 Where the P/L comes from"), `${srcP}<p class="faint sc-cap">${capS || bi("Lời/lỗ đã đóng (sau phí & funding) tách theo nguồn: " + EIC.bot + "lệnh bot tự mở · " + EIC.hand + "lệnh anh tự mở hoặc can thiệp (đóng tay / giữ thêm). Phần lời chồng lên trên 0, phần lỗ chồng xuống dưới 0; chấm = tổng của kỳ (cộng dồn: mép trên = tổng). Bấm chú thích để ẩn / hiện từng nguồn.", "Closed P/L (after fees & funding) by source: " + EIC.bot + "bot-opened trades · " + EIC.hand + "trades you opened or intervened in. Gains stack above 0, losses below; dot = period total. Click the legend to hide / show a source.")}${defL("t-day", bi("Các loại lệnh", "Trade types"))} <a class="sc-defl" href="#/bot/methods/perf">${bi("Trang lời/lỗ từng phương pháp", "P/L per method page")} →</a></p>`, `${bi("theo", "by")} ${(() => { const s0 = b - Math.max(a || 0, TR[0]?.tm || b); return s0 <= 45 * 864e5 ? bi("ngày", "day") : s0 <= 220 * 864e5 ? bi("tuần", "week") : bi("tháng", "month"); })()}`, "sc-span")}</div>`;
  };
  const lvEqChart = `<div id="lvEqBox">${lvEqHtml()}</div>`;
  window.__lvEqRedraw = () => { const b2 = $("#lvEqBox"); if (b2) { b2.style.minHeight = b2.offsetHeight + "px"; b2.innerHTML = lvEqHtml(); lvEqBind(); setTimeout(() => { b2.style.minHeight = ""; }, 600); } };      // giữ chiều cao trong lúc vẽ lại biểu đồ → trang không co rồi giãn (giật)
  // so với sàn thử: cùng cú sốc (cùng coin, cách nhau ≤ 20 phút)
  const PH = AT.filter((t) => t.strat === "hook"), tms = (x) => Date.parse((x || "") + "Z");
  const pFind = (k, tm) => PH.find((t) => t.k === k && Math.abs(tms(t.ts || t.t0) - tm) < 20 * 60e3);
  const CMP = [...LH.filter((h) => h.strat !== "pump" && h.strat !== "man").map((h) => ({ tm: tms(h.ts || h.t1), k: lvk(h), side: h.side, R: h.R, d: { ok: true, usd: h.pnl, bps: h.net, nl: h.nl, why: h.why } })), ...(LV?.miss || []).filter((m) => (m.env || LVE) === LVE).map((m) => ({ tm: tms(m.t0), k: m.k, side: m.side, R: m.R, d: { ok: false, m } }))];
  const t1st = CMP.length ? Math.min(...CMP.map((r) => r.tm)) : null;
  PH.filter((t) => t1st && tms(t.ts || t.t0) >= t1st && !CMP.some((r) => r.k === t.k && Math.abs(r.tm - tms(t.ts || t.t0)) < 20 * 60e3)).forEach((t) => CMP.push({ tm: tms(t.ts || t.t0), k: t.k, side: t.side, R: t.shock, d: null }));
  CMP.sort((a, b) => b.tm - a.tm);
  // mỗi cú sốc = 1 hàng gọn: dòng 1 lúc · coin · chiều · độ sốc · ghi chú; dòng 2 hai ô cạnh nhau Sàn thử | Binance (viền màu = khớp lời / lỗ, viền đứt = không khớp)
  const cmpCell = (lab, ok, usd, b, miss) => `<span class="cmp-c ${ok ? (usd >= 0 ? "w" : "l") : "n"}"><i>${lab}</i>${ok ? `<b class="${cls(usd)}">${sg$(usd)}</b>${isNum(b) ? `<small class="${cls(b)}">${pctB(b)}</small>` : ""}` : `<small class="faint">${miss}</small>`}</span>`;
  const LVI = LVE === "live" ? "💰" : "🟡";
  // BẢNG GỌN: 1 cú sốc = 1 dòng (lúc · coin · sốc · sàn thử · Binance · chênh · ghi chú); điện thoại: mỗi dòng thành thẻ nhỏ (bảng .rs)
  const cmpRes = (ok, usd, b, miss) => (ok ? `<b class="${cls(usd)}">${sg$(usd)}</b> <small class="${cls(b)}">${isNum(b) ? pctB(b) : ""}</small>` : `<small class="faint">${miss}</small>`);
  const cmpN = window.__cmpN || 50, cmpList = CMP.slice(0, Math.min(300, cmpN)).map((r) => { const p = pFind(r.k, r.tm), d = r.d, m = d?.m, dt = new Date(r.tm + 7 * 3600e3).toISOString();
    const dMiss = !d ? bi("chưa đặt lệnh", "no order") : m?.what === "nofill" ? `✕ ${bi("thiếu", "short")} ${nf(m.gap, 2)}%` : `✕ ${esc(m?.why || bi("bỏ qua", "skipped"))}`;
    const gap = d?.ok && p ? (d.bps ?? 0) - p.net : null;
    const note = [d?.ok && d.why ? esc(JWHY[d.why] || d.why) : "", d?.ok && d.nl > 1 ? `${d.nl} ${bi("mức", "lvls")}` : "", m?.realHit ? `<span class="warn">${bi("sàn thật đã chạm", "real touched")}</span>` : "", !d?.ok && p?.why ? `🧪 ${esc(JWHY[p.why] || p.why)}` : ""].filter(Boolean).join(" · ");
    return `<tr class="cmp-r ${d?.ok ? (d.usd >= 0 ? "w" : "l") : "n"}"${p ? " data-p" : ""}${d?.ok ? " data-d" : ""}${p && d?.ok ? " data-b" : ""}${d && !d.ok && m?.what === "nofill" ? " data-m" : ""}${!p && !d?.ok ? " data-x" : ""}${p && !d?.ok ? " data-po" : ""}${!p && d?.ok ? " data-do" : ""}>
      <td class="l"><small class="faint">${dt.slice(8, 10)}/${dt.slice(5, 7)}</small> ${dt.slice(11, 16)}</td><td class="l">🪝 <b>${esc(String(r.k).split(":")[0])}</b> <b class="${r.side > 0 ? "up" : "down"}">${r.side > 0 ? "L" : "S"}</b></td>
      <td>${r.R ? `${nf(Math.abs(r.R) / 100, 1)}%` : "—"}</td><td>${cmpRes(!!d?.ok, d?.usd, d?.bps, dMiss)}</td><td>${cmpRes(!!p, p?.usd, p?.net, bi("không khớp", "no fill"))}</td>
      <td class="${cls(gap)}">${gap == null ? "" : pctB(gap)}</td><td class="l cmp-nt"><small class="faint">${note}</small></td></tr>`; }).join("");
  const nD = CMP.filter((r) => r.d?.ok).length, nMiss = CMP.filter((r) => r.d && !r.d.ok && r.d.m.what === "nofill").length, nMissReal = CMP.filter((r) => r.d && !r.d.ok && r.d.m.realHit).length, nP = CMP.filter((r) => pFind(r.k, r.tm)).length;
  // so sánh trên các cú sốc mà CẢ HAI cùng khớp: chênh TB (bps/lệnh) và tổng lời/lỗ mỗi bên
  const both = CMP.map((r) => [pFind(r.k, r.tm), r.d]).filter(([p, d]) => p && d?.ok), gapAvg = both.length ? both.reduce((a, [p, d]) => a + ((d.bps ?? 0) - p.net), 0) / both.length : null;
  const sumP = CMP.reduce((a, r) => a + (pFind(r.k, r.tm)?.usd || 0), 0), sumD = CMP.reduce((a, r) => a + (r.d?.ok ? r.d.usd || 0 : 0), 0);
  const cmpSum = `<div class="cmp-sum" role="group" aria-label="Lọc danh sách cú sốc"><button type="button" data-cmpf="all"><i>${bi("Cú sốc", "Shocks")}</i><b>${CMP.length}</b></button><button type="button" data-cmpf="d"><i>${LVE === "live" ? "💰" : "🟡"} ${bi("khớp", "filled")}</i><b>${nD}</b><small>${sg$(sumD)}</small></button><button type="button" data-cmpf="p"><i>🧪 ${bi("khớp", "filled")}</i><b>${nP}</b><small>${sg$(sumP)}</small></button><button type="button" data-cmpf="b"><i>${bi("Chênh TB", "Avg gap")}</i><b class="${cls(gapAvg)}">${gapAvg == null ? "—" : pctB(gapAvg)}</b><small>${bi("TB", "avg")}/${both.length} ${bi("cặp", "pairs")}</small></button><button type="button" data-cmpf="m"><i>${LVI} ${bi("lỡ", "missed")}</i><b>${nMiss}</b><small>${nMissReal} ${bi("đã chạm", "touched")}</small></button></div>`;
  const cmpPanel = panel(bi("Binance so với sàn thử · từng cú sốc", "Binance vs paper · per shock"), cmpList ? `${cmpSum}${(() => { const c = (f) => CMP.filter((r) => { const p = !!pFind(r.k, r.tm), d = !!r.d?.ok; return f === "b" ? p && d : f === "x" ? !p && !d : f === "po" ? p && !d : d && !p; }).length;
        return `<div class="cmp-fl" role="group" aria-label="${bi("Lọc theo khớp", "Filter by fill")}">${[["all", bi("Tất cả", "All"), CMP.length], ["b", bi("✓ Cả 2 khớp", "✓ Both filled"), c("b")], ["x", bi("✕ Cả 2 hụt", "✕ Both missed"), c("x")], ["do", `${bi("Chỉ", "Only")} ${LVI} ${bi("khớp", "filled")}`, c("do")], ["po", bi("Chỉ 🧪 khớp", "Paper only"), c("po")]].map(([k, t, n]) => `<button type="button" class="chip" data-cmpf="${k}">${t} <i>${n}</i></button>`).join("")}</div>`; })()}
      <p class="cmp-lg"><span>${LVI} ${LVN}</span><span>🧪 ${bi("Sàn thử", "Paper")}</span><small>${bi("% = lời/lỗ ÷ giá trị lệnh · vạch trái xanh/đỏ = Binance khớp lời/lỗ · vạch đứt = Binance không khớp · bấm ô số phía trên để lọc", "% of trade size · left bar = real fill win/loss · dashed = no real fill · tap a box above to filter")}</small></p><div class="cmp-l" data-f="${window.__cmpF || "all"}"><table class="cmp-t rs keep"><thead><tr><th class="l">${bi("Lúc", "Time")}</th><th class="l">Coin</th><th>${bi("Sốc", "Shock")}</th><th>${LVI} ${LVN}</th><th>🧪 ${bi("Sàn thử", "Paper")}</th><th title="${esc(bi("Lời/lỗ thật trừ sàn thử, % giá trị lệnh", "Real minus paper, % of size"))}">${bi("Chênh", "Gap")}</th><th class="l">${bi("Ghi chú", "Note")}</th></tr></thead><tbody>${cmpList}</tbody></table>${CMP.length > cmpN && cmpN < 300 ? `<p class="cl-more"><button type="button" class="btn sm" data-cmpmore>${bi(`Xem thêm (đang hiện ${cmpN}/${Math.min(300, CMP.length)} cú sốc gần nhất)`, `Show more (${cmpN}/${Math.min(300, CMP.length)} latest shocks shown)`)}</button></p>` : ""}<p class="cmp-none faint">${bi("Không có cú sốc nào trong mục này.", "No shocks in this group.")}</p></div>
      ${info(bi(`<p>Sàn thử khớp theo giá Binance thật (sàn chính). ${LVE === "demo" ? "Binance Demo có sổ lệnh riêng – giá bám theo sàn thật nhưng râu nến lúc quét thanh lý thường ngắn hơn, nên lệnh chờ sâu của Bắt râu sập khớp ít hơn sàn thử. Demo dùng tốt để kiểm tra cơ chế (đặt lệnh, cắt lỗ, tự đóng, phí, funding), KHÔNG đo đúng được tỉ lệ khớp." : "Chênh lệch giữa sàn thử và tài khoản thật = trượt giá, khớp thiếu ở râu nến, độ trễ đặt lệnh."} Cột "chênh" = lời/lỗ thật trừ sàn thử, tính bằng % giá trị lệnh nên không phụ thuộc cỡ lệnh.</p>`, `<p>The paper account fills on real (main) Binance prices. ${LVE === "demo" ? "Binance Demo has its own order book – prices track the real market but liquidation wicks are usually shorter, so the Wick Catcher's deep limit orders fill less often than on paper. Demo is good for checking the mechanics (orders, stops, auto-close, fees, funding), NOT for measuring fill rates." : "The gap between paper and live = slippage, missed fills on wicks, order latency."} The "gap" column = live P/L minus paper, in bps per trade, so it doesn't depend on size.</p>`))}` : empty(bi("Chưa có cú sốc nào trên tài khoản Binance để so.", "No shocks on the Binance account to compare yet.")), bi("cùng coin, cách nhau ≤ 20 phút", "same coin, ≤ 20 minutes apart"));
  // lời/lỗ mỗi lệnh = bao nhiêu % TỔNG TÀI SẢN Binance (mọi ví) lúc đó: lệnh mới có sẵn số lúc đóng (h.tot); lệnh cũ → điểm lịch sử tổng tài sản gần nhất trước lúc đóng
  const WH0 = WALH[LVE] || [], totAt = (h) => { if (h.tot > 0) return h.tot; const m = Date.parse(h.t2) / 60000; let v = null; for (const q of WH0) { if (q[0] <= m) v = q[1]; else break; } return v ?? WH0[0]?.[1] ?? WL?.total ?? null; };
  const tPct = (h) => { const T = totAt(h); return T > 0 && isNum(h.pnl) ? h.pnl / T * 100 : null; };
  // + ✋ lệnh tay đã đóng (máy chủ dựng lại từ sổ khớp lệnh Binance) – chỉ hiện trong bảng, không tính vào thống kê của bot
  const MH = (LV?.mh || []).filter((h) => (h.env || LVE) === LVE);
  // 🔬 THEO DÕI LUẬT THOÁT VÒNG 19 (Jason duyệt 12/11/2026): đọc nhật ký thoát của từng lệnh Bắt râu sập trên tài khoản đang xem
  //   trượt giá đóng vs giá giữa (trung vị ≤ 10 bps) · cắt lỗ đuổi gần như không ra trước 60 giây · bot thấy khớp chậm > 6 giây · luật mới vs luật cũ (cùng lệnh)
  //   sau ~200 lệnh: lời TB thật thấp hơn mô phỏng (≈ +90 bps/lệnh, trượt 10) quá 15 bps → cần xem lại
  const exMon = () => {
    const IVK = new Set((LV?.hist || []).filter(ivMan).map((h) => ivKeyOf(h, LVE))), LR = (window.__scLed?.data?.rows || []).filter((r) => r[0] === LVE && r[1] === "hook" && Array.isArray(r[17]) && !IVK.has(`${r[0]}|${r[2]}|${String(r[8]).slice(0, 19)}`)).map((r) => { const d = r[17]; return { why: r[12], net: +r[4] > 0 && +r[5] > 0 ? +r[11] / (+r[4] * +r[5]) * 1e4 : null, gb: +r[5] > 0 ? r[3] * (+r[6] / +r[5] - 1) * 1e4 : null, dx: { pk: d[0], mn: d[1], tr: d[2], sl: d[3], hs: d[4], lag: d[5], dl: d[6], ox: d[7], os: d[8], rl: d[9] } }; });
    const D = LR.length ? LR : LH.filter((h) => h.dx && (!h.strat || h.strat === "hook")).map((h) => ({ why: h.why, net: h.net, gb: h.e > 0 ? h.side * (h.x / h.e - 1) * 1e4 : null, dx: h.dx }));
    const N = D.filter((h) => h.dx?.rl === "1m");
    if (!D.length) return panel(bi("🔬 Theo dõi luật thoát mới", "🔬 New exit rule monitor"), `<p class="faint">${bi("Chưa có lệnh nào có nhật ký thoát. Sau khi anh chạy cập nhật máy chủ (" + SRV("", 1) + "), mỗi lệnh Bắt râu sập đóng sẽ ghi: trượt giá, giây giữ, đỉnh lời, độ trễ – và luật cũ lẽ ra ra ở đâu.", "No trades with an exit log yet. After the server update each closed hook trade records slippage, hold time, peak, lag – and where the old rule would have exited.")}</p>`, bi("vòng 19", "round 19"));
    const md = (a) => { const v = a.filter(isNum).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; };
    const sl = md(D.map((h) => h.dx.sl)), lag = D.map((h) => h.dx.lag).filter(isNum), lagB = lag.filter((v) => v > 6).length;
    const tr = N.filter((h) => h.why === "TRAIL"), fast = tr.filter((h) => isNum(h.dx.hs) && h.dx.hs < 60).length;
    const pr = N.filter((h) => isNum(h.dx.ox) && isNum(h.gb)), dNO = pr.length ? pr.reduce((a, h) => a + h.gb - h.dx.ox, 0) / pr.length : null;
    const SH = D.filter((h) => h.dx?.rl === "hold"), shD = SH.filter((h) => isNum(h.gb)).map((h) => h.gb - (h.dx.ox ?? h.gb)), dSH = shD.length ? shD.reduce((a, v) => a + v, 0) / shD.length : null;      // vòng 60: Short giữ đủ giờ hơn / kém đuổi lời bao nhiêu (đuổi lời không kích hoạt → bằng nhau)
    const nets = N.map((h) => h.net).filter(isNum), avg = nets.length ? nets.reduce((a, v) => a + v, 0) / nets.length : null, TGT = 90;
    const ck = (ok, warn) => (ok == null ? `<span class="pill">${bi("chưa đủ", "n/a")}</span>` : ok ? `<span class="pill buy">✓ ${bi("đạt", "ok")}</span>` : `<span class="pill ${warn ? "warn" : "sell"}">⚠️ ${bi("cần xem", "check")}</span>`);
    const rows = [
      [bi("Trượt giá khi đóng (trung vị)", "Exit slippage (median)"), isNum(sl) ? `${nf(Math.abs(sl), 0)} bps${sl > 0 ? bi(" (tốt hơn)", " (better)") : ""}` : "—", bi("giá khớp đóng so với giá giữa lúc quyết định · mục tiêu ≤ 10", "fill vs mid at decision · target ≤ 10"), ck(isNum(sl) ? -sl <= 10 : null)],
      [bi("Cắt lỗ đuổi ra trước 60 giây", "Trailing exits under 60 s"), tr.length ? `${fast}/${tr.length}` : "—", bi("luật mới xét lúc nến phút đóng → gần như không có", "minute-close rule → should be ~none"), ck(tr.length ? fast <= Math.max(1, tr.length * 0.05) : null)],
      [bi("Bot thấy khớp chậm > 6 giây", "Fill seen late > 6 s"), lag.length ? `${lagB}/${lag.length}` : "—", `${bi("trung vị", "median")} ${isNum(md(lag)) ? nf(md(lag), 1) + "s" : "—"}`, ck(lag.length ? lagB === 0 : null, true)],
      [bi("Luật mới hơn luật cũ (cùng lệnh)", "New vs old rule (same trades)"), isNum(dNO) ? `${dNO >= 0 ? "+" : ""}${nf(dNO, 0)} bps` : "—", `${pr.length} ${bi("lệnh có cả 2 · vòng 19 kỳ vọng ≈ +48", "trades with both · round 19 expects ≈ +48")}`, ck(pr.length >= 20 ? dNO >= 0 : null, true)],
      [bi("Short giữ đủ giờ so với cắt lỗ đuổi", "Shorts: full hold vs trailing"), isNum(dSH) ? `${dSH >= 0 ? "+" : ""}${nf(dSH, 0)} bps` : "—", `${SH.length} ${bi("lệnh Short · vòng 60 kỳ vọng ≈ +29", "short trades · round 60 expects ≈ +29")}`, ck(shD.length >= 30 ? dSH >= 0 : null, true)],
      [bi("Lời TB / lệnh (luật mới)", "Avg net / trade (new rule)"), isNum(avg) ? pctB(avg) : "—", `${nets.length}/200 ${bi("lệnh · mô phỏng ≈", "trades · sim ≈")} +${TGT}`, ck(nets.length >= 200 ? avg >= TGT - 15 : null)]];
    return panel(bi("🔬 Theo dõi luật thoát mới", "🔬 New exit rule monitor"), `<div class="exm">${rows.map(([t, v, h, k]) => `<div class="exm-r"><span class="exm-t">${t}<small>${h}</small></span><b>${v}</b>${k}</div>`).join("")}</div><p class="faint sc-cap">${bi(`Luật thoát vòng 19: cắt lỗ đuổi xét lúc nến phút đóng · khi cả thị trường sập tối đa ${nf(C.hk_gmax ?? 5, 0)} lần bắt · chân "mua ngay" giữ đủ giờ. Sau 200 lệnh, lời thật kém mô phỏng hơn 15 bps/lệnh → em xem lại.`, `Round-19 exit rules: trailing checked at the minute close · at most ${nf(C.hk_gmax ?? 5, 0)} catches when the whole market dumps · market leg holds to time. After 200 trades, if real results trail the sim by > 15 bps/trade → review.`)}</p>`, `${D.length} ${bi("lệnh có nhật ký", "logged trades")}`);
  };
  const LHr = LH.slice().reverse(), lvBase = LVE === "demo" ? "https://demo-fapi.binance.com" : null;
  const lvWhy = (w) => ({ TIME: bi("hết giờ", "time exit"), SL: bi("cắt lỗ", "stop"), TRAIL: bi("cắt lỗ đuổi", "trailing stop"), PEAK: bi("ra ở đỉnh nhịp nảy", "bounce-peak exit"), BE: bi("về hoà vốn", "break-even"), EXT: bi("hết giờ gia hạn", "extension ended"), LIQ: bi("giá ×2 – sàn thanh lý", "liquidated (×2)"), GONE: bi("đã đóng trên Binance", "closed on Binance"), MANUAL: bi("anh đóng tay", "closed manually"), TP: bi("chốt lời", "take profit"), EXCH: bi("đóng trên Binance (tay / cắt lỗ / chốt)", "closed on Binance (manual / stop / target)"), TIMER: bi("tới giờ hẹn đóng", "auto-close timer"), FOLLOW: bi("theo lệnh sàn thử đã đóng", "followed paper trade close") }[w] || esc(w));
  // 🧾 lệnh đã đóng: gom theo NGÀY (giờ VN) – đầu mỗi ngày: tổng lời/lỗ, số lệnh, thắng; máy tính = bảng cột thẳng hàng, điện thoại = thẻ
  // 🧾 LỆNH ĐÃ ĐÓNG – 1 bảng chung cho Binance & Sàn thử: gom theo NGÀY (giờ VN), đầu ngày = tổng lời/lỗ · số lệnh · thắng; máy tính = bảng cột thẳng hàng, điện thoại = thẻ
  // hàng chuẩn hoá: { t1 mở, t2 đóng, k, side, e, x, N giá trị, pnl USDT, net bps, why, whyL (nhãn sẵn), strat, nl, fund, legs, ch (nút 📈: [thuộc tính, chỉ số]) }
  const lvTD = vnToday(), lvYD = new Date(Date.parse(lvTD + "T00:00:00Z") - 864e5).toISOString().slice(0, 10), lvWD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const lvDLab = (d) => `${d === lvTD ? bi("Hôm nay", "Today") + " · " : d === lvYD ? bi("Hôm qua", "Yesterday") + " · " : ""}${lvWD[new Date(d + "T00:00:00Z").getUTCDay()]} ${ddmm(d)}`;
  // % cả ngày = lời/lỗ cả ngày ÷ tài sản ĐẦU ngày (suy từ lệnh sớm nhất có %) – dùng chung cho bảng rộng (dRow) lẫn danh sách điện thoại (lvDSum) – Jason 20/12 "hiện thêm % ngày"
  const dPct = (H, pctF) => { const u = H.reduce((a, h) => a + (h.pnl || 0), 0), TB = H.map((h) => { const q = pctF(h); return isNum(q) && q !== 0 && isNum(h.pnl) && h.pnl !== 0 ? h.pnl / (q / 100) : null; }).filter((x) => x > 0);
    return TB.length ? u / TB[TB.length - 1] * 100 : null; };
  const dPctT = (q) => (isNum(q) ? ` <small class="${cls(q)} dq" title="${bi("so với tài sản đầu ngày", "vs assets at the start of the day")}">${Math.abs(q) < 0.005 ? "" : q > 0 ? "+" : "−"}${nf(Math.abs(q), 2)}%</small>` : "");      // dấu trừ "−" giống số tiền, 0 không dấu
  const lvDSum = (r, pctF) => { const u = r.reduce((a, [h]) => a + (h.pnl || 0), 0), w = r.filter(([h]) => h.pnl > 0).length; return `<span>${r.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${w}/${r.length}</span><b class="${cls(u)}">${sg$(u)}${pctF ? dPctT(dPct(r.map(([h]) => h), pctF)) : ""}</b>`; };
  const lvHold = (h) => { const s0 = (Date.parse(String(h.t2).slice(0, 19) + "Z") - Date.parse(String(h.t1 || h.ts).slice(0, 19) + "Z")) / 1000; return isNum(s0) && s0 > 0 ? jHold(s0) : "—"; };
  const lvWide = ((document.querySelector("#app")?.clientWidth || innerWidth) >= 700) && matchMedia("(min-width:761px)").matches;      // theo bề rộng VÙNG NỘI DUNG (mở Bảng phụ / thanh bên thì hẹp lại) chứ không theo màn hình; bảng tự gọn cột qua @container
  const omkOf = (h) => { const k = ttKey(h); return k === "pump" || k === "list" ? "swing" : k; };      // 🗂️ loại của 1 lệnh đã đóng (danh mục TT) → bộ lọc tab Lệnh: hook · sec · swing · quant · lab · man
  const clIco = (h) => TT[ttKey(h)].ic;      // 🗂️ biểu tượng theo danh mục loại lệnh (TT) – 🧪 chỉ còn nghĩa "Sàn thử"
  const clSym = (h) => esc(String(h.k || h.sym || "").split(":")[0].replace(/USDT$/, ""));
  const clSz = (h) => { const N = isNum(h.N) ? h.N : h.q > 0 && h.e > 0 ? h.q * h.e : null; return N ? usd2(N) : "—"; };
  const clLv = (h) => (h.ivE ? bi("bot tìm · anh vào", "bot found · you entered") : h.strat === "man" ? bi("lệnh tay", "manual") : h.legs > 1 ? `${h.legs} ${bi("chân", "legs")}` : h.strat === "hook" || !h.strat ? `${h.nl || 1} ${bi("mức", "lvl")}` : h.how ? esc(h.how) : "");
  const clBar = {}, clAllL = (all) => `<svg class="clg-ai" viewBox="0 0 24 24" aria-hidden="true"><path d="${all ? "m7 15 5 5 5-5M7 9l5-5 5 5" : "m7 20 5-5 5 5M7 4l5 5 5-5"}"/></svg><span class="vh">${all ? bi("Mở tất cả", "Expand all") : bi("Thu gọn tất cả", "Collapse all")}</span>`;      // chỉ biểu tượng (Jason 02/12 – ngoại lệ của quy ước "nút có chữ"); chữ vẫn có cho trình đọc màn hình + gợi ý khi rê chuột
  const clT = (R, env, pctF, pctTip, none) => {      // R = hàng chuẩn hoá, mới nhất trước
    if (!R.length) return empty(none);
    // 📂 thu gọn / mở từng ngày (nhớ trên máy, riêng Binance & Sàn thử) · nút thu gọn / mở tất cả
    const COL = lsGet("clCol", {}) || {}, CK = (d) => `${env}:${d}`, isC = (d) => !!COL[CK(d)], cc = (d) => (isC(d) ? " clg-c" : "");
    // 📄 PHÂN TRANG (Jason 27/11): mỗi trang N lệnh (25 / 50 / 100, nhớ trên máy) + nút sang trang – thay cho cuộn dài trong khung; "Tất cả" = kiểu cũ (7 ngày, Xem thêm)
    // chia trang chỉ trên máy tính (bảng); điện thoại giữ kiểu thẻ cuộn như cũ
    const PS = lvWide ? +lsGet("clPs", 50) || 0 : 0, NP = PS ? Math.max(1, Math.ceil(R.length / PS)) : 1, PG = Math.min(NP, Math.max(1, ((window.__clPg ||= {})[env]) || 1));
    const dayOf = (h) => vnDayOf(String(h.t2).slice(0, 19)), DFULL = {}; R.forEach((h, i) => (DFULL[dayOf(h)] ||= []).push([h, i]));      // tóm tắt đầu ngày luôn tính ĐỦ cả ngày (ngày bị cắt giữa 2 trang vẫn đúng tổng)
    const RP = PS ? R.slice((PG - 1) * PS, PG * PS) : R, off = PS ? (PG - 1) * PS : 0;
    const days0 = []; RP.forEach((h, j) => { const i = off + j, d = dayOf(h), D = days0[days0.length - 1]; if (D && D.d === d) D.r.push([h, i]); else days0.push({ d, r: [[h, i]] }); });
    // chỉ dựng 7 ngày gần nhất (mỗi ngày cũ thêm hàng chục ô – trước đây dựng hết hàng trăm lệnh mỗi lần trang tự làm mới → nặng, giật); bấm "Xem thêm" để mở rộng; đang lọc 1 mã thì hiện hết
    const dLim = CLF[env] || PS ? 1e9 : ((window.__clDays ||= {})[env] || 7), days = days0.slice(0, dLim), dMore = days0.slice(dLim), nMore = dMore.reduce((a, D) => a + D.r.length, 0);
    const pgN = (n, lab, on, dis) => `<button type="button" class="clp-b${on ? " on" : ""}" data-clpg="${env}|${n}"${dis ? " disabled" : ""}${on ? ' aria-current="page"' : ""}>${lab}</button>`;
    const pgNums = () => { const S = new Set([1, NP, PG - 1, PG, PG + 1].filter((n) => n >= 1 && n <= NP)); const L = [...S].sort((a, b) => a - b), o = []; L.forEach((n, i) => { if (i && n - L[i - 1] > 1) o.push(`<span class="clp-gap">…</span>`); o.push(pgN(n, n, n === PG)); }); return o.join(""); };
    const pager = lvWide && R.length > 20 ? `<div class="clp" role="navigation" aria-label="${bi("Trang lệnh đã đóng", "Closed trades pages")}">${PS && NP > 1 ? `<div class="clp-n">${pgN(PG - 1, "‹", false, PG <= 1)}${pgNums()}${pgN(PG + 1, "›", false, PG >= NP)}</div>` : ""}
      <span class="clp-i faint">${PS ? `${off + 1}–${Math.min(R.length, off + PS)} / ${R.length} ${bi("lệnh", "trades")}` : `${R.length} ${bi("lệnh", "trades")}`}</span>
      <span class="clp-s"><small class="faint">${bi("Mỗi trang", "Per page")}</small><span class="seg">${[25, 50, 100, 0].map((n) => `<button type="button" data-clps="${env}|${n}" class="${n === PS ? "on" : ""}">${n || bi("Tất cả", "All")}</button>`).join("")}</span></span></div>` : "";
    const moreB = pager + (dMore.length ? `<p class="cl-more"><button type="button" class="btn sm" data-clmore="${env}">${bi(`Xem thêm ${Math.min(7, dMore.length)} ngày cũ hơn`, `Show ${Math.min(7, dMore.length)} older days`)}</button> <small class="faint">${bi(`còn ${dMore.length} ngày · ${nMore} lệnh`, `${dMore.length} more days · ${nMore} trades`)}</small></p>` : "");
    const dxT = (h) => { const x = h.dx; if (!x) return ""; const a = [];      // 🔬 nhật ký thoát của bot thật (vòng 19)
      if (isNum(x.hs) && x.hs < 120) a.push(`${bi("giữ", "held")} ${nf(x.hs, 0)}s`);
      if (isNum(x.pk)) a.push(`${bi("đỉnh", "peak")} ${pctB(x.pk)}`); if (isNum(x.sl) && Math.abs(x.sl) >= 1) a.push(`${bi("trượt", "slip")} <span class="${cls(x.sl)}">${pctB(x.sl, Math.abs(x.sl) < 10 ? 3 : 2)}</span>`);
      return a.length ? ` <span class="faint" title="${bi("Theo giá giữa mua–bán: đỉnh lời / đáy lỗ, giá khớp đóng so với giá giữa lúc bot quyết định đóng", "By mid price: peak gain / worst loss, exit fill vs mid at decision")}${isNum(x.mn) ? ` · ${bi("đáy", "low")} ${bps(x.mn, 0)} bps` : ""}${isNum(x.lag) ? ` · ${bi("bot thấy khớp sau", "fill seen after")} ${nf(x.lag, 1)}s` : ""}">· ${a.join(" · ")}</span>` : ""; };
    // ✂️ lệnh đóng nhiều lần (chốt 1/2 rồi đóng nốt…): vẫn 1 dòng = cả lệnh, thêm 1 dòng nhỏ liệt kê từng lần cắt – % vị thế, giá ra, lời/lỗ, lúc (ngày khác ngày đóng thì ghi ngày) – Jason 09/12
    const clXs = (h) => { const X = Array.isArray(h.xs) ? h.xs.filter((o) => o && o.q > 0) : []; if (X.length < 2) return ""; const Q = X.reduce((a, o) => a + o.q, 0), d2 = vnDayOf(String(h.t2).slice(0, 19));
      return `<span class="lvt-xs" title="${bi("Cộng các lần = lời/lỗ cả lệnh (chưa tính funding)", "Sum of the cuts = whole-trade P/L (before funding)")}">${X.map((o, i) => { const d = vnDayOf(String(o.t).slice(0, 19));
        return `<span class="lvt-x1">✂️ ${bi(`Lần ${i + 1}`, `Cut ${i + 1}`)}: ${nf(o.q / Q * 100, 0)}% @ ${px(o.x)} <b class="${cls(o.pnl)}">${sg$(o.pnl)}</b> <span class="faint">· ${hms(o.t).slice(0, 5)}${d !== d2 ? " " + ddmm(d) : ""}</span></span>`; }).join("")}</span>`; };
    const why = (h) => (h.whyL || lvWhy(h.why)) + dxT(h), go = (h) => `#/t/${env}/${enc(clSym(h))}/${Date.parse(String(h.t2).slice(0, 19) + "Z")}`;
    const clB = (h) => `<button type="button" class="lvt-c lvt-p" data-clipat="${env}|${esc(clSym(h))}|${Date.parse(String(h.t2).slice(0, 19) + "Z")}" title="${bi("Clip xem lại: giá chạy từ lúc chờ khớp tới 5 giây sau khi đóng", "Replay clip")}" aria-label="${bi("Clip xem lại", "Replay clip")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg> ${bi("Clip", "Clip")}</button>`;
    const cb = (h) => (h.ch ? `<button type="button" class="lvt-c" data-${h.ch[0]}="${h.ch[1]}" aria-label="${bi("Xem biểu đồ", "Show chart")}">📈 ${bi("Biểu đồ", "Chart")}</button>` : ""), cbox = (h) => (h.ch ? `<div class="sc-hc" id="${h.ch[0].replace(/^data-/, "")}${h.ch[1]}" hidden></div>` : "");
    // dòng TỔNG NGÀY thẳng cột với bảng: tỉ lệ thắng (thanh) · tổng giá trị · giữ TB · lý do đóng hay gặp · bps TB · lời/lỗ ngày + % · mũi tên thu/mở
    const dRow = (d, r) => { r = DFULL[d] || r; const H = r.map(([h]) => h), n = H.length, w = H.filter((h) => h.pnl > 0).length, u = H.reduce((a, h) => a + (h.pnl || 0), 0);
      const N = H.reduce((a, h) => a + (isNum(h.N) ? h.N : h.q > 0 && h.e > 0 ? h.q * h.e : 0), 0), Q = H.map(pctF).filter(isNum);
      // % cả ngày = lời/lỗ cả ngày ÷ tài sản ĐẦU ngày (lấy từ lệnh sớm nhất có %) – trước CỘNG % từng lệnh, mỗi lệnh chia cho tài sản lúc đó khác nhau
      //   → lệnh lỗ lúc tài sản lớn ra % nhỏ, lệnh lời lúc tài sản nhỏ ra % to: −$0,79 mà hiện +0,68% (Jason 04/12)
      const qs = dPct(H, pctF);
      const hs = H.map((h) => (Date.parse(String(h.t2).slice(0, 19) + "Z") - Date.parse(String(h.t1 || h.ts).slice(0, 19) + "Z")) / 1000).filter((x) => isNum(x) && x > 0), hm = hs.length ? hs.reduce((a, x) => a + x, 0) / hs.length : null;
      const B = H.map((h) => h.net).filter(isNum), bm = B.length ? B.reduce((a, x) => a + x, 0) / B.length : null;
      const W = {}; H.forEach((h) => { const t = String(h.whyL || lvWhy(h.why) || "").replace(/<[^>]+>/g, "").split(" · ")[0].trim(); if (t) W[t] = (W[t] || 0) + 1; });
      const why = Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t, c]) => `${c} ${esc(t)}`).join(" · ");
      return `<td class="l clg-d"><span class="clg-sp">0</span><div class="clg-lb"><b>${lvDLab(d)}</b><small>${n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${w}/${n}</small></div></td><td></td>
        <td><span class="clg-wr" title="${bi("tỉ lệ thắng", "win rate")}"><i style="--w:${n ? w / n * 100 : 0}%"></i></span><small class="${w / Math.max(1, n) >= 0.5 ? "up" : "down"}">${n ? nf(w / n * 100, 0) : 0}%</small></td>
        <td><small class="faint">${bi("tổng", "total")}</small> ${N ? usd2(N) : "—"}</td><td><small>${hm ? `${bi("TB", "avg")} ${jHold(hm)}` : "—"}</small></td>
        <td class="l lvt-why"><small class="faint">${why || ""}</small></td><td class="${cls(bm)}"><small>${isNum(bm) ? `${bi("TB", "avg")} ${pctB(bm)}` : "—"}</small></td>
        <td class="lvt-pl"><b class="${cls(u)}">${sg$(u)}</b>${Q.length && isNum(qs) ? ` <small class="${cls(qs)}" title="${bi("so với tài sản đầu ngày", "vs assets at the start of the day")}">${Math.abs(qs) < 0.005 ? "" : qs > 0 ? "+" : "−"}${nf(Math.abs(qs), 2)}%</small>` : ""}</td><td><i class="clg-ch" aria-hidden="true"></i></td>`; };
    const allC = days.length && days.every(({ d }) => isC(d));
    clBar[env] = days.length > 1 ? `<button type="button" class="clg-all" data-cdall="${env}" data-on="${allC ? 1 : 0}" title="${allC ? bi("Mở tất cả", "Expand all") : bi("Thu gọn tất cả", "Collapse all")} · ${bi(`${days.length} ngày – bấm tiêu đề từng ngày để thu / mở riêng`, `${days.length} days – tap a day header to toggle it`)}">${clAllL(allC)}</button>` : "";
    // chữ ký nội dung: không đổi (không lệnh mới đóng, không đổi thu gọn / ngôn ngữ / khổ) → trang tự làm mới GIỮ NGUYÊN bảng cũ (không vẽ lại = không nháy, giữ cuộn & độ rộng cột)
    const sig = (() => { let h = 0; const str = `${env}|${dLim}|${PS}|${PG}|${lvWide ? 1 : 0}|${EN ? 1 : 0}|${Object.keys(COL).filter((k) => k.startsWith(env + ":")).sort().join(";")}|` + R.map((h0) => `${h0.id || ""}:${h0.t2}:${h0.pnl}:${h0.ch ? 1 : 0}:${h0.xs?.length || 0}`).join(","); for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + R.length; })();
    return (lvWide
      ? `<div class="tw lvt-tw${PS ? " clp-on" : ""}" data-sig="cl:${sig}"><table class="lvt-t keep"><thead><tr><th class="l">${bi("Đóng lúc", "Closed")}</th><th class="l">Coin</th><th>${bi("Vào → ra", "Entry → exit")}</th><th>${bi("Giá trị", "Size")}</th><th>${bi("Giữ", "Held")}</th><th class="l">${bi("Lý do đóng", "Exit")}</th><th>%</th><th>${bi("Lời/lỗ", "P/L")}</th><th>${bi("Xem lại", "Replay")}</th></tr></thead><tbody>${days.map(({ d, r }, di) => `<tr class="lvt-dh lvt-dh2 clg-h${isC(d) ? " clg-x" : ""}" data-cd="${CK(d)}" role="button" tabindex="0" aria-expanded="${!isC(d)}" style="--z:${10 + di * 2}">${dRow(d, r)}</tr>${r.map(([h]) => { const q = pctF(h), mv = h.e > 0 && isNum(h.x) ? h.side * (h.x / h.e - 1) * 100 : null;
        return `<tr data-omk="${omkOf(h)}" data-cdd="${CK(d)}" class="${cc(d).trim()}"><td class="l"><small>${hms(h.t2)}</small></td><td class="l">${clIco(h)} <a class="tr-go" href="${go(h)}" title="${bi("Chi tiết lệnh: biểu đồ, giá vào/ra, lý do", "Trade detail")}"><b>${clSym(h)}</b></a> <span class="${h.side > 0 ? "up" : "down"}">${h.side > 0 ? "Long" : "Short"}</span> ${grpTag(h.k || h.sym)}</td>
          <td>${px(h.e)} → ${px(h.x)}${isNum(mv) ? ` <small class="${cls(mv)}">${mv >= 0 ? "+" : ""}${nf(mv, 2)}%</small>` : ""}</td><td>${clSz(h)}${clLv(h) ? `<small class="faint"> · ${clLv(h)}</small>` : ""}</td><td><small>${lvHold(h)}</small></td>
          <td class="l lvt-why"><small>${why(h)}${isNum(h.gross) && h.fee != null ? ` · ${bi("giá", "price")} ${sg$(h.gross)} · ${bi("phí", "fees")} ${sg$(-h.fee)}` : ""}${h.fund ? ` · funding ${sg$(h.fund)}` : ""}${clXs(h)}<span class="lvt-xc"><span class="lvt-xd"> · </span>${bi("giữ", "held")} ${lvHold(h)}${isNum(h.net) ? ` · <span class="${cls(h.net)}">${pctB(h.net)}</span>` : ""}</span></small></td><td class="${cls(h.net)}"><small>${isNum(h.net) ? pctB(h.net) : "—"}</small></td>
          <td class="lvt-pl"><b class="${cls(h.pnl)}">${sg$(h.pnl || 0)}</b>${q != null ? ` <small class="${cls(q)}" title="${pctTip}">${q >= 0 ? "+" : ""}${nf(q, 2)}%</small>` : ""}</td><td><span class="lvt-cs">${cb(h)}${clB(h)}</span></td></tr>
          ${h.ch ? `<tr class="lvt-cr${cc(d)}" data-cdd="${CK(d)}"><td colspan="99" class="hk-td">${cbox(h)}</td></tr>` : ""}`; }).join("")}`).join("")}</tbody></table></div>`
      : `<div class="sc-hl lvt${PS ? " clp-on" : ""}" data-sig="cl:${sig}">${days.map(({ d, r }) => `<div class="lvt-dhm clg-h${isC(d) ? " clg-x" : ""}" data-cd="${CK(d)}" role="button" tabindex="0" aria-expanded="${!isC(d)}"><b>${lvDLab(d)}</b>${lvDSum(DFULL[d] || r, pctF)}<i class="clg-ch" aria-hidden="true"></i></div>${r.map(([h]) => { const q = pctF(h);
        return `<div class="sc-ht${cc(d)}" data-omk="${omkOf(h)}" data-cdd="${CK(d)}"><div class="lvt-r"><span class="lvt-a"><small class="faint">${hms(h.t2).slice(0, 5)}</small> ${clIco(h)} <a class="tr-go" href="${go(h)}"><b>${clSym(h)}</b></a> <span class="${h.side > 0 ? "up" : "down"}">${h.side > 0 ? "Long" : "Short"}</span> ${grpTag(h.k || h.sym)}</span><span class="lvt-v"><b class="${cls(h.pnl)}">${sg$(h.pnl || 0)}</b>${q != null ? `<em class="${cls(q)}" title="${pctTip}">${q >= 0 ? "+" : ""}${nf(q, 2)}%</em>` : ""}</span>
          <small class="lvt-b faint">${px(h.e)} → ${px(h.x)}${clSz(h) !== "—" ? ` · ${bi("giá trị", "size")} ${clSz(h)}` : ""} · ${bi("giữ", "held")} ${lvHold(h)} · ${why(h)}${isNum(h.net) ? ` · <span class="${cls(h.net)}">${pctB(h.net)}</span>` : ""}${isNum(h.gross) && h.fee != null ? ` · ${bi("giá", "price")} ${sg$(h.gross)} · ${bi("phí", "fees")} ${sg$(-h.fee)}` : ""}${h.fund ? ` · funding ${sg$(h.fund)}` : ""}${clXs(h)}</small><span class="lvt-cs">${cb(h)}${clB(h)}</span></div>${cbox(h)}</div>`; }).join("")}`).join("")}</div>`) + moreB;
  };
  if (!window.__cdBound) { window.__cdBound = 1;
    const lockW = (el) => { const t = el.closest?.("table") || el.closest?.(".panel")?.querySelector("table.lvt-t"); if (!t || t.dataset.wl) return; t.dataset.wl = 1;   // giữ nguyên độ rộng cột khi thu / mở (không thì cột nhảy theo hàng còn hiện)
      t.querySelectorAll("thead th").forEach((th) => { th.style.width = th.getBoundingClientRect().width + "px"; }); };
    const tog = (h) => { lockW(h); const k = h.dataset.cd, C2 = lsGet("clCol", {}) || {}, on = !C2[k]; if (on) C2[k] = 1; else delete C2[k]; lsSet("clCol", C2);
      h.classList.toggle("clg-x", on); h.setAttribute("aria-expanded", String(!on)); document.querySelectorAll(`[data-cdd="${CSS.escape(k)}"]`).forEach((x) => x.classList.toggle("clg-c", on)); cdBar(); };
    const cdBar = () => document.querySelectorAll("[data-cdall]").forEach((b) => { const box = b.closest(".panel") || document, H = [...box.querySelectorAll(`.clg-h[data-cd^="${b.dataset.cdall}:"]`)], all = H.length && H.every((h) => h.classList.contains("clg-x"));
      b.dataset.on = all ? 1 : 0; b.innerHTML = clAllL(all); b.title = (all ? bi("Mở tất cả", "Expand all") : bi("Thu gọn tất cả", "Collapse all")) + " · " + bi(`${H.length} ngày – bấm tiêu đề từng ngày để thu / mở riêng`, `${H.length} days – tap a day header to toggle it`); });
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("[data-cdall]");
      if (a) { lockW(a); const env = a.dataset.cdall, box = a.closest(".panel") || document, H = [...box.querySelectorAll(`.clg-h[data-cd^="${env}:"]`)], col = a.dataset.on !== "1", C2 = lsGet("clCol", {}) || {};
        H.forEach((h) => { const k = h.dataset.cd; if (col) C2[k] = 1; else delete C2[k]; h.classList.toggle("clg-x", col); h.setAttribute("aria-expanded", String(!col)); box.querySelectorAll(`[data-cdd="${CSS.escape(k)}"]`).forEach((x) => x.classList.toggle("clg-c", col)); });
        lsSet("clCol", C2); cdBar(); return; }
      const h = e.target.closest?.(".clg-h"); if (h && !e.target.closest("a,button")) tog(h); });
    document.addEventListener("keydown", (e) => { const h = e.target.closest?.(".clg-h"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tog(h); } });
  }
  // 🔎 LỌC 1 MÃ trong "Lệnh đã đóng" (riêng Binance / Sàn thử): bảng chỉ còn lệnh của mã đó + thẻ tổng kết XƯA GIỜ
  //    nguồn tổng kết: sổ lệnh lưu mãi của máy chủ (mọi lệnh đã đóng từ khi MyBit ghi sổ) + lệnh vừa đóng chưa kịp vào sổ; sổ chưa tải xong thì tạm dùng các lệnh đang có trong bảng
  const CLF = (window.__clCoin ||= lsGet("clcoin", {}) || {});
  const clFilt = (R, env, lab) => {
    const cur = String(CLF[env] || "").toUpperCase(), led = !!window.__scLed?.data, coinOf = (k) => String(k || "").split(":")[0].replace(/USDT$/, "").toUpperCase();
    const all = typeof jRows === "function" ? jRows(window.__scLed?.data || null, X).filter((r) => r.env === env) : [];
    const cnt = {}; all.forEach((r) => { const c = coinOf(r.k); cnt[c] = (cnt[c] || 0) + 1; }); R.forEach((h) => { const c = clSym(h).toUpperCase(); if (!cnt[c]) cnt[c] = R.filter((x) => clSym(x).toUpperCase() === c).length; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
    const pl = {}; all.forEach((r) => { const c = coinOf(r.k); pl[c] = (pl[c] || 0) + (+r.pnl || 0); });      // lời/lỗ xưa giờ từng mã → hiện trong danh sách chọn
    const SV = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    // hàng 1: ô tìm TRÀN HẾT hàng + nút ▾ mở danh sách mã (danh sách tự vẽ, gọn đẹp – thay gợi ý mặc định của trình duyệt) · hàng 2: mã đang lọc + mã hay giao dịch (cuộn ngang 1 dòng)
    const bar = `<div class="cl-flt" role="search"><div class="cl-in">${SV} stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" data-clf="${env}" value="" placeholder="${cur ? bi(`Đổi mã – đang lọc ${cur}`, `Change – filtering ${cur}`) : bi("Lọc 1 mã – xem lời / lỗ xưa giờ", "Filter one coin – all-time P/L")}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" role="combobox" aria-expanded="false" aria-controls="cldd-${env}" aria-label="${bi("Lọc theo mã", "Filter by coin")}"><button type="button" class="cl-go" data-clgo="${env}" aria-label="${bi("Lọc", "Filter")}" title="${bi("Lọc", "Filter")}">${SV} stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><button type="button" class="cl-ddb" data-cldd="${env}" aria-label="${bi("Chọn mã", "Pick a coin")}" title="${bi("Chọn mã", "Pick a coin")}">${SV} stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="cl-dd" id="cldd-${env}" role="listbox" hidden>${top.map(([c, n]) => `<button type="button" role="option" class="cl-o${c === cur ? " on" : ""}" data-clpick="${env}" data-c="${esc(c)}"><b>${esc(c)}</b><small>${n} ${bi("lệnh", "trades")}</small>${isNum(pl[c]) ? `<em class="${cls(pl[c])}">${sg$(pl[c])}</em>` : "<em></em>"}</button>`).join("")}<p class="cl-dd0" hidden>${bi("Không có mã nào khớp", "No matching coin")}</p></div></div>
      <div class="cl-chips">${cur ? `<button type="button" class="mchip on" data-clfx="${env}">${esc(cur)} ✕</button>` : ""}${top.filter(([c]) => c !== cur).slice(0, 8).map(([c, n]) => `<button type="button" class="mchip" data-clpick="${env}" data-c="${esc(c)}">${esc(c)} <small class="faint">${n}</small></button>`).join("")}</div></div>`;
    if (!cur) return { R, head: bar };
    const R2 = R.filter((h) => clSym(h).toUpperCase() === cur), A = all.filter((r) => coinOf(r.k) === cur);
    const fromLed = A.length >= R2.length && A.length > 0;
    const S2 = (fromLed ? A.map((r) => ({ pnl: r.pnl, fee: r.fee, fund: r.fund, N: r.N, t1: r.t1, t2: r.t2, strat: r.strat, side: r.side }))
      : R2.map((h) => ({ pnl: +h.pnl || 0, fee: +h.fee || 0, fund: +h.fund || 0, N: isNum(h.N) ? h.N : h.q > 0 && h.e > 0 ? h.q * h.e : 0, t1: h.t1 || h.ts, t2: h.t2, strat: h.strat, side: h.side })))
      .sort((a, b) => (String(a.t2) < String(b.t2) ? -1 : 1));
    if (!S2.length) return { R: R2, head: bar + `<div class="cl-sum"><p class="faint">${bi(`Chưa có lệnh ${esc(cur)} nào đã đóng trên ${lab}.`, `No closed ${esc(cur)} trades on ${lab}.`)}</p></div>` };
    const n = S2.length, w = S2.filter((x) => x.pnl > 0).length, sum = (f, L = S2) => L.reduce((a, x) => a + (+f(x) || 0), 0);
    const net = sum((x) => x.pnl), fee = sum((x) => Math.abs(x.fee)), fund = sum((x) => x.fund), vol = sum((x) => x.N);
    const best = S2.reduce((a, x) => (x.pnl > a.pnl ? x : a)), worst = S2.reduce((a, x) => (x.pnl < a.pnl ? x : a));
    const grp = (L, t) => (L.length ? `${t} <b class="${cls(sum((x) => x.pnl, L))}">${sg$(sum((x) => x.pnl, L))}</b> <span class="faint">(${L.length})</span>` : "");
    const man = S2.filter((x) => x.strat === "man"), bot = S2.filter((x) => x.strat !== "man"), lg = S2.filter((x) => x.side > 0), sh = S2.filter((x) => x.side < 0);
    let c0 = 0; const cum = [0, ...S2.map((x) => (c0 += x.pnl))];
    const d0 = vnDayOf(String(S2[0].t1 || S2[0].t2).slice(0, 19));
    const head = bar + `<div class="cl-sum"><div class="cl-sh"><b>${esc(cur)}</b> <span class="faint">· ${lab} · ${bi("xưa giờ", "all time")}: ${n} ${bi("lệnh từ", "trades since")} ${ddmm(d0)}/${d0.slice(2, 4)}${fromLed ? "" : ` · ${led ? bi("chỉ các lệnh đang có trong bảng", "only trades in the table") : bi("đang tải sổ lệnh đầy đủ…", "loading the full ledger…")}`}</span></div>
      <div class="cl-kp"><div><i>${bi("Lời/lỗ ròng", "Net P/L")}</i><b class="${cls(net)}">${sg$(net)}</b><small>${bi("sau phí & funding", "after fees & funding")}</small></div>
        <div><i>${bi("Thắng", "Won")}</i><b>${w}/${n}</b><small>${nf(w / n * 100, 0)}% · ${bi("TB", "avg")} ${sg$(net / n)}/${bi("lệnh", "trade")}</small></div>
        <div><i>${bi("Phí · funding", "Fees · funding")}</i><b>${usd2(fee)}</b><small>funding <span class="${cls(fund)}">${sg$(fund)}</span> · ${bi("đã giao dịch", "traded")} ${usd2(vol)}</small></div>
        <div><i>${bi("Tốt nhất · tệ nhất", "Best · worst")}</i><b class="${cls(best.pnl)}">${sg$(best.pnl)}</b><small class="${cls(worst.pnl)}">${sg$(worst.pnl)} · ${ddmm(vnDayOf(String(worst.t2).slice(0, 19)))}</small></div>
        <div class="cl-cum"><i>${bi("Cộng dồn", "Cumulative")}</i>${spark(cum, { w: 180, h: 34 }) || `<small class="faint">${bi("cần ≥ 2 lệnh", "needs ≥ 2 trades")}</small>`}</div></div>
      <div class="cl-sp"><small>${[grp(man, "✋ " + bi("tay", "manual")), grp(bot, "🤖 bot")].filter(Boolean).join(" · ")}</small><small>${[grp(lg, "Long"), grp(sh, "Short")].filter(Boolean).join(" · ")}</small></div></div>`;
    return { R: R2, head };
  };
  // bảng Lệnh đã đóng chỉ dựng khi đang ở tab Lệnh (trước: dựng cả 2 bảng Binance + sàn thử ở MỌI lần vẽ trang Bot, kể cả tab Tổng quan → nặng, giật)
  const lvTrades = () => { const lvF = clFilt(LHr.map((h, i) => ({ ...h, ch: ["lvc", i] })), LVE, LVN);
  return `<div class="cl-wrap" data-clw="${LVE}">` + lvF.head + clT(lvF.R, LVE, tPct, bi("so với tổng tài sản Binance lúc đó", "vs total Binance assets at the time"), bi(`Chưa có lệnh nào đã đóng trên ${LVN}.`, `No closed trades on ${LVN} yet.`)) + "</div>"; };
  // sàn thử: Bắt râu sập + Lướt giây (X.trades) + Thử nghiệm (định lượng / short bơm) → cùng dạng hàng với Binance
  const PWHY = { "TIME+": bi("hết giờ (giữ thêm)", "time (extended)"), REV: bi("đảo chiều – thoát sớm", "reversal – early exit"), BTC: bi("BTC sốc – thoát ngay", "BTC shock – exit"), STALE: bi("mất dữ liệu", "stale data") };
  const PCL = [...AT.map((t) => ({ t1: t.t0 || t.ts, t2: t.t1, k: t.k, side: t.side, e: t.e, x: t.x, N: isNum(t.usd) && isNum(t.net) && Math.abs(t.net) >= 1 ? Math.abs(t.usd / (t.net / 1e4)) : null, pnl: t.usd, net: t.net, why: t.why, whyL: PWHY[t.why], strat: t.strat === "hook" ? "hook" : "sec", nl: t.lv, how: t.strat === "hook" ? null : t.how, _h: t })),
    ...xHist.map((h) => { const L0 = (h.legs || [])[0] || {}; return { t1: h.t0, t2: h.t2, sym: L0.sym, side: L0.side, e: L0.e, x: L0.x, legs: (h.legs || []).length, N: h.N, pnl: h.net, net: isNum(h.pct) ? h.pct * 100 : null, why: h.why, whyL: `${esc(XNM[h.k] || h.k)} · ${XWHY[h.why] || esc(h.why || "")}`, strat: "lab:" + h.k }; })]
    .filter((h) => h.t2).sort((a, b) => (String(a.t2) < String(b.t2) ? 1 : -1));
  PCL.forEach((h) => { if (h.strat === "hook") { const i = HT.indexOf(h._h); if (i >= 0) h.ch = ["hkc", i]; } });
  const pCap = X.start || C.capital, paperTrades = () => { const pcF = clFilt(PCL, "paper", bi("sàn thử", "paper"));
  return `<div class="cl-wrap" data-clw="paper">` + pcF.head + clT(pcF.R, "paper", (h) => (pCap > 0 && isNum(h.pnl) ? h.pnl / pCap * 100 : null), bi("so với vốn sàn thử", "vs paper capital"), bi("Chưa có lệnh nào đã đóng trên sàn thử.", "No closed paper trades yet.")) + "</div>"; };
  window.__clRe = { [LVE]: lvTrades, paper: paperTrades };      // lọc mã: chỉ dựng lại khung Lệnh đã đóng, không vẽ lại cả trang Bot
  // ---------------------------------------------------------------- nội dung từng tab
  let body = "";
  const envSeg = TOP === "ov" || TOP === "ord" ? `<div class="sc-env" data-ev="${ENV}" role="tablist" aria-label="${bi("Xem sàn", "Venue")}">${[["live", `<span class="ei">${EIC.live}</span> <span class="et">${LVN}</span><span class="es">${LVE === "live" ? bi("Thật", "Live") : "Demo"}</span>`, nLive], ["paper", `<span class="ei">${EIC.paper}</span> <span class="et">${bi("Sàn thử", "Paper")}</span><span class="es">${bi("Thử", "Paper")}</span>`, nPaper]].map(([k, t, n]) => `<button type="button" role="tab" data-scenv="${k}" class="${ENV === k ? "on" : ""}" aria-selected="${ENV === k}" data-s="${esc(k === "live" ? LVN : bi("Sàn thử", "Paper"))}${n ? ` · ${n} ${bi("lệnh đang mở", "open")}` : ""}" aria-label="${esc(k === "live" ? LVN : bi("Sàn thử", "Paper"))}${n ? ` · ${n} ${bi("lệnh đang mở", "open")}` : ""}">${t}${n ? ` <i class="sc-bdg">${n}</i>` : ""}</button>`).join("")}</div>` : "";
  // 🪝 / ⚡ chỉ chạy trên sàn thử → nút mở thẳng tab Lệnh của Sàn thử. what = [VI, EN]
  const goOrd = (n, [wv, we]) => !n ? `<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ord" data-scenv0="paper">${bi(`Lệnh ${wv} đã đóng → tab Lệnh`, `Closed ${we} trades → Trades tab`)}</button></p>` : `<p class="sc-goord"><span>${bi(`${n} lệnh ${wv} đang mở / chờ khớp`, `${n} ${we} trades open / pending`)}</span><button type="button" class="btn sm" data-sctab="ord" data-scenv0="paper">${bi("Xem lệnh →", "View trades →")}</button></p>`;
  const lvOff = !C.lv_on && !LV?.hist?.length && !LV?.ev?.length && !wEnv;
  const lvOffP = panel("💵 Binance", empty(bi(`Tài khoản Binance đang tắt. Bật trong tab <button type="button" class="btn sm" data-sctab="set">⚙️ Thiết lập</button> → mục 💵 Binance (nên chạy Binance Demo trước).`, `The Binance account is off. Turn it on in <button type="button" class="btn sm" data-sctab="set">⚙️ Settings</button> → 💵 Binance (try Binance Demo first).`)));
  const omk = (html, k) => html.replace(/^<div class="sc-oc/, `<div data-omk="${k}" class="sc-oc`);
  // ♻️ THÙNG "VỪA HẾT CHỜ": lệnh chờ của bot hết ${C.hk_w} phút mà giá không về → giữ lại 1 GIỜ (như thùng rác) để anh xem giá giờ ra sao và VÀO LẠI
  //    bằng tay nếu muốn (mở bảng đặt lệnh điền sẵn – anh tự xác nhận, không tự đặt). Quá 1 giờ hoặc bấm ✕ là tự biến mất; danh sách đầy đủ vẫn ở tab Lệnh › Hụt.
  const BIN_MS = 3600e3, hwMs = (+C.hk_w || 8) * 60e3, binX = lsGet("binX", {}), now0 = Date.now();
  const binL = (L, env) => (L || []).filter((m) => m && m.what === "nofill" && m.k && m.lvl > 0 && (m.env || env) === env)
    .map((m) => ({ ...m, t1: m.t1 ? jT(m.t1) : jT(m.t0) + hwMs, id: `${env}|${m.k}|${m.t0}` })).filter((m) => isNum(m.t1) && m.t1 > now0 - BIN_MS && m.t1 <= now0 + 60e3 && !binX[m.id]).sort((a, b) => b.t1 - a.t1);
  const binCard = (m, env) => { const k = String(m.k).includes(":") ? m.k : m.k + ":F", c = k.split(":")[0], sd = m.side > 0 ? 1 : -1, w = Math.max(1, Math.round((m.t1 - jT(m.t0)) / 60e3));
    return `<div data-omk="hook" class="sc-oc bin ${sd > 0 ? "L" : "S"}"><div class="r1"><span>♻️ <b>${scK(k)}</b> <span class="${sd > 0 ? "up" : "down"}">${sd > 0 ? "Long" : "Short"}</span></span><b class="lpx" data-lpx="${esc(k)}">${SCL.px[k] ? px(SCL.px[k]) : ""}</b></div>
      <div class="r1s">${accT(env)} ${bi(`Hết ${w} phút chờ lúc ${new Date(m.t1).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}`, `${w}-min wait ended at ${new Date(m.t1).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" })}`)}${m.R ? ` · ${bi("sốc", "shock")} ${sd > 0 ? "−" : "+"}${nf(Math.abs(m.R) / 100, 1)}%` : ""}${gC(k)}</div>
      <div class="sc-lvl"><span>⏳ <i class="lw">${bi("mức chờ cũ", "old level")} </i><b>${px(m.lvl)}</b></span><small class="faint" data-lgap="${esc(k)}" data-px="${m.lvl}" data-sd="${sd}" data-f="0"></small></div>
      ${isNum(m.gap) ? `<div class="r3"><small class="faint">${bi(`Lúc hết giờ giá chỉ còn cách mức chờ ${nf(m.gap, 2)}%`, `At expiry the price was ${nf(m.gap, 2)}% from the level`)}</small></div>` : ""}
      <div class="r4" data-lt0="${m.t1}" data-lh="${BIN_MS / 1000}"><span class="sc-cd"><i></i></span><small></small><small class="faint">${bi("tự xoá khỏi thùng sau", "leaves the bin in")}</small></div>
      <div class="sc-mxr"><button type="button" class="sc-mx sc-me" data-s="${bi("Đặt lại", "Re-place")}" data-binre="${esc(c)}" data-sd="${sd}" data-px="${m.lvl}" title="${bi("Mở bảng đặt lệnh chờ ở đúng mức cũ – anh chỉnh tiền, đòn bẩy, cắt lỗ rồi xác nhận", "Open the order sheet at the old level – adjust and confirm")}">↩ ${bi("Đặt lại lệnh chờ", "Re-place")}</button><button type="button" class="sc-mx" data-s="${bi("Vào ngay", "Enter now")}" data-binnow="${esc(c)}" data-sd="${sd}" title="${bi("Mở bảng đặt lệnh ở giá hiện tại – anh xác nhận mới gửi", "Open the order sheet at the current price – sent only after you confirm")}">⚡ ${bi("Vào giá hiện tại", "At current price")}</button><button type="button" class="sc-mx sc-binx" data-s="${bi("Bỏ qua", "Dismiss")}" data-binx="${esc(m.id)}" title="${bi("Bỏ lệnh này khỏi thùng – không vào lại (vẫn xem được ở Lệnh › Hụt)", "Remove from the bin – you won't re-enter (still listed under Orders › Missed)")}">🗑 ${bi("Bỏ qua", "Dismiss")}</button></div></div>`; };
  const binPH = binL(X.miss, "paper").map((m) => binCard(m, "paper")).join(""), binLH = binL(LV?.miss, LVE).map((m) => binCard(m, LVE)).join("");
  const openCardsPO = POS.map(([k, p]) => omk(pcard(k, p), p.strat === "hook" ? "hook" : "sec")).join("") + xOpenP, openCardsPW = Object.entries(HK).map(([k, h]) => omk(hcard(k, h), "hook")).join(""), openCardsP = openCardsPO + openCardsPW + binPH;
  // 📌 khung "Đang mở & chờ khớp" tách 2 nhóm: lệnh ĐÃ KHỚP (đang giữ, có lời/lỗ) và lệnh CHỜ GIÁ chưa khớp – mỗi nhóm 1 lưới thẻ riêng
  const nOC = (h) => (h.match(/<div (?:data-omk="[^"]*" )?class="sc-oc[ "]/g) || []).length;
  // 🔎 thanh công cụ của nhóm "Đang mở" (≥ 2 lệnh): tìm coin · lọc nhanh có đếm (đang lỗ, chưa cắt lỗ, gần thanh lý, Long / Short) · sắp xếp – lọc / xếp ngay trên thẻ, không tải lại
  const SOO = [["def", bi("Mặc định", "Default")], ["loss", bi("Lỗ nhiều nhất", "Biggest loss")], ["win", bi("Lời nhiều nhất", "Biggest gain")], ["sl", bi("Gần cắt lỗ nhất", "Closest to stop")], ["liq", bi("Gần thanh lý nhất", "Closest to liquidation")], ["big", bi("Giá trị lớn nhất", "Largest size")], ["new", bi("Mới mở nhất", "Newest")], ["old", bi("Giữ lâu nhất", "Held longest")]];
  const soCur = () => { const v = window.__scSo || lsGet("scso", "def"); return SOO.some((o) => o[0] === v) ? v : "def"; };
  const qBar = (n) => (n < 2 ? "" : `<div class="sc-qbar" data-qbar><label class="sc-q"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" data-scq value="${esc(window.__scQ || "")}" placeholder="${bi("Tìm coin", "Find coin")}" aria-label="${bi("Tìm lệnh đang mở theo mã coin", "Find open trades by coin")}" autocomplete="off" spellcheck="false" enterkeyhint="search"></label>`
    + `<div class="sc-qfc" data-qfc role="group" aria-label="${bi("Lọc nhanh", "Quick filters")}"></div>`
    + `<button type="button" class="ddb sc-sodd${soCur() !== "def" ? " on" : ""}" data-scso aria-haspopup="menu" title="${bi("Sắp xếp lệnh đang mở", "Sort open trades")}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg><span>${bi("Xếp", "Sort")}: ${(SOO.find((o) => o[0] === soCur()) || SOO[0])[1]}</span><svg class="cr-dn" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div>`);
  const ocSplit = (o, w, r) => `<div class="sc-lanes${o && (w || r) ? " two" : ""}">${[[o, bi("Đang mở", "Open"), "o"], [w, bi("Chờ khớp", "Pending"), "w"], [r, bi("♻️ Vừa hết chờ", "♻️ Just expired"), "r", bi("giữ 1 giờ để anh vào lại nếu muốn", "kept 1 hour in case you want back in")]].filter(([h]) => h).map(([h, t, k, sub]) => `<section class="sc-ocg ${k}${k === "o" && nOC(h) + (w ? nOC(w) : 0) >= 2 ? " qb" : ""}"><h4 class="sc-osh">${t}<i>${nOC(h)}</i>${sub ? `<small class="faint">${sub}</small>` : ""}${k === "o" && /data-lp(nl|st)=/.test(h) ? `<span class="sc-osum" title="${bi("Tổng lời/lỗ tạm tính của các lệnh đang mở – theo giá trực tiếp, đã trừ phí và gồm funding", "Total unrealized P/L of open trades – live prices, net of fees, incl. funding")}">${bi("Tạm tính", "Unrealized")} <b data-ocsum${ENV !== "paper" && EQ0 ? ` data-bal="${EQ0}"` : ""}>…</b></span>` : ""}</h4>${k === "o" ? qBar(nOC(h) + (w ? nOC(w) : 0)) : ""}<div class="sc-ocs">${h}</div></section>`).join("")}</div>`;      // 🛣 làn: Đang mở bên trái · Chờ khớp / Vừa hết chờ bên phải (màn rộng)
  // lệnh chờ giá chưa khớp không tính là "đang mở" – ghi tách 2 số
  const allOrd = (n, pd = 0) => { const o = n - pd, t = [o ? bi(`${o} đang mở`, `${o} open`) : "", pd ? bi(`${pd} chờ khớp`, `${pd} pending`) : ""].filter(Boolean).join(" · ");
    return `<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ord">${bi("Xem tất cả lệnh", "All trades")}${t ? ` (${t})` : ""} →</button></p>`; };
  // sàn đang xem trống nhưng sàn kia có lệnh (số trên tab "Lệnh" là của CẢ 2 sàn) → chỉ đường sang, khỏi tưởng lệnh biến mất
  const xEnv = (k, n) => (n ? `<p class="sc-more-l"><button type="button" class="btn sm" data-scenv="${k}">${k === "paper" ? bi(`🧪 Sàn thử đang có ${n} lệnh mở / chờ khớp → xem`, `🧪 Paper has ${n} open / pending → view`) : bi(`${LVI} ${LVN} đang có ${n} lệnh mở / chờ khớp → xem`, `${LVI} ${LVN} has ${n} open / pending → view`)}</button></p>` : "");
  // 🛡 tóm tắt rủi ro sàn thử: tiền đang nằm trong lệnh · lỗ tối đa nếu mọi lệnh cùng chạm cắt lỗ (Short bơm/niêm yết x1 không cắt lỗ → tính tới giá ×2 = mất cả lệnh) · số lệnh không cắt lỗ
  const riskP = (() => {
    const R = [...POS.map(([, p]) => ({ q: p.q, e: p.e, sd: p.side, sl: okPx(p.sl) ? p.sl : 0, N: p.q * p.e, eq: EQP, f0: +p.fee || 0, fr: frOf(p), fund: +p.fund || 0 })),
      ...(SWX ? ["pump", "list"].flatMap((k) => (SWX[k]?.pos || []).map((p) => ({ q: p.q, e: p.e, sd: -1, sl: 0, N: p.N || p.q * p.e, x1: 1 }))) : []),
      ...(QX ? QK.flatMap((k) => (QX[k]?.pos || []).filter((p) => (p.legs || []).length === 1).map((p) => { const g = p.legs[0]; return { q: g.q || 0, e: g.e || g.ap || 0, sd: g.side, sl: okPx(p.sl) ? p.sl : 0, N: p.N || (g.q || 0) * (g.e || g.ap || 0), f0: +p.fee || 0, fr: 0.07, fund: +p.fund || 0 }; })) : [])];
    if (!R.length) return "";
    let used = 0, worst = 0, noSL = 0;
    for (const r of R) { used += r.N || 0; if (r.sl > 0 && r.q > 0) worst += Math.max(0, -(r.sd * r.q * (r.sl - r.e)) + (r.f0 || 0) + r.q * r.sl * (r.fr || 0) / 100 - (r.fund || 0)); /* gồm phí mở + phí đóng, ± funding (như số chốt sổ) */ else { noSL++; worst += r.N || 0; } }
    const pc = (v) => (EQP ? ` <span class="faint">(${nf(v / EQP * 100, 0)}% ${bi("tài sản sàn thử", "of paper equity")})</span>` : "");
    return `<div class="sc-risk${noSL ? " warn" : ""}" title="${esc(bi("Lỗ tối đa = nếu mọi lệnh cùng chạm cắt lỗ; lệnh không cắt lỗ (Short coin bơm / mới niêm yết, ký quỹ x1) tính tới lúc giá ×2 = mất cả lệnh.", "Max loss = if every trade hits its stop; trades without a stop (pumped / new-listing shorts, x1) count to price ×2 = the whole trade."))}"><span>🧪 ${bi("Giá trị lệnh đang mở", "Open position value")} <b>${usd2(used)}</b>${pc(used)}</span><span>${bi("Lỗ tối đa", "Max loss")} <b class="down">${usd2(worst)}</b>${pc(worst)}</span><span>${noSL ? `⚠ <b>${noSL}/${R.length}</b> ${bi("lệnh không cắt lỗ", "trades without a stop")}` : `✓ ${bi("mọi lệnh đã có cắt lỗ", "every trade has a stop")}`}</span></div>`;
  })();
  // 🧪 sàn thử không bao giờ hết tiền: hết thì máy chủ tự nạp thêm từng $100 ảo (X.dep – Jason 23/12); máy chủ bản cũ chưa có X.dep mà đã hết vốn ảo → chỉ đường cập nhật
  const LXO = Object.values(X.lx?.m || {}).filter((m) => +m.n > 0), nLab = LXO.reduce((q, m) => q + +m.n, 0), pFull = !isNum(X.dep) && EQP > 0 && isNum(X.used) && EQP - X.used < 10;
  const labNote = nLab || pFull ? `<p class="sc-goord sc-pfull${pFull ? " warn" : ""}"><span>${pFull ? `<b>${bi("Sàn thử hết vốn ảo", "Paper account is out of virtual money")}</b> · ${bi("Bắt râu sập đang không đặt được lệnh ảo. Bấm Cập nhật máy chủ để sàn thử tự nạp thêm $100 ảo mỗi khi hết. Tiền thật không bị ảnh hưởng.", "Wick Catcher cannot place paper orders. Update the server so the paper account adds $100 of virtual money whenever it runs out. Real money is not affected.")} ` : ""}${nLab ? bi(`${LXO.length} phương pháp đang giữ ${nLab} vị thế ảo, xem ở trang Phương pháp.`, `${LXO.length} methods hold ${nLab} paper positions, listed on the Methods page.`) : ""}</span><a class="btn sm" href="#/bot/methods">${bi("Mở trang Phương pháp", "Open Methods")}</a></p>` : "";
  const openP = panel(bi("Đang mở & chờ khớp", "Open & pending"), `${labNote}${openCardsP ? `${riskP}${ocSplit(openCardsPO, openCardsPW, binPH)}` : empty(pFull ? bi("Bắt râu sập và Lướt giây chưa có lệnh ảo nào đang mở.", "Wick Catcher and Scalping have no open paper trades.") : bi(`Chưa có lệnh nào đang mở. 🪝 Bắt râu sập chờ cú sốc ≥ ${nf(C.hk_r / 100, 1)}%/phút – vài lần mỗi ngày, có ngày không có.`, `No open trades. 🪝 Wick Catcher waits for a ≥ ${nf(C.hk_r / 100, 1)}%/minute shock – a few times a day, some days none.`)) + xEnv("live", nLive)}${ords ? `<ul class="bot-rl">${ords}</ul>` : ""}`, bi(`${POS.length + swPos + qPos} lệnh · ${Object.keys(HK).length} chờ khớp`, `${POS.length + swPos + qPos} open · ${Object.keys(HK).length} pending`));
  const lvOpenTO = EVO.map((e) => omk(lvCard(e), "hook")).join(""), lvOpenTW = EVW.map((e) => omk(lvCard(e), "hook")).join(""), swOpenT = swOpenL.replace(/<div class="sc-oc lv S"/g, '<div data-omk="swing" class="sc-oc lv S"');
  const openL = panel(bi("Đang mở & chờ khớp", "Open & pending"), lvOpen || swOpenL || xOpenL || manOpenL || manPendL || binLH ? `${ocSplit(lvOpenTO + swOpenT + xOpenL + manOpenL, lvOpenTW + manPendL, binLH)}` : empty(bi("Không có lệnh nào đang mở trên sàn.", "No open orders on the exchange.")) + xEnv("paper", nPaper), `${(LV?.ev || []).length} ${bi("lần bắt", "catches")}`);
  window.__ocCards = { paper: openP, live: openL };      // 🔀 biểu đồ lệnh: công tắc Sàn thử | Tiền thật đọc thẻ lệnh của sàn kia từ đây (tab Lệnh chỉ dựng 1 sàn vào trang)
  const halt = LV?.halt ? `<p class="sc-pause">⛔ ${esc(LV.halt)} <button type="button" class="btn sm" id="lvRes">${bi("▶ Chạy lại", "▶ Resume")}</button></p>` : "";
  const LMS = (LV?.miss || []).filter((m) => (m.env || LVE) === LVE).slice().reverse(), LMSp = (X.miss || []).slice().reverse(), OL = window.__scOl || "all", OM = window.__scOm || "all";
  // 🧾 TAB LỆNH – CÙNG MỘT BỐ CỤC cho Sàn thử và Binance: hàng 1 = trạng thái (Tất cả · Đang mở · Đã đóng · Hụt · So sánh), hàng 2 = phương pháp
  //    (Mọi phương pháp · 🪝 Bắt râu sập · ⚡ Lướt giây · 🧪 Thử nghiệm · ✋ Lệnh tay); thứ tự mục giống nhau: Đang mở → Đã đóng → Hụt → So sánh → Sổ lệnh
  const PAP = ENV === "paper", MSX = PAP ? LMSp : LMS;
  const nOpenE = PAP ? nPaper : nLive, nClosedE = PAP ? PCL.length : LHr.length;
  const qO = LV?.qp?.open || [], mCnt = PAP ? { hook: nHook, sec: posS.length, swing: swPos, quant: qPos, lab: Object.values(X.lx?.m || {}).reduce((a, m) => a + (+m.n || 0), 0), man: 0 } : { hook: (LV?.ev || []).length, sec: 0, swing: LV?.swp?.open?.length || 0, quant: qO.filter((o) => !o.lab).length, lab: qO.filter((o) => o.lab).length, man: MAN.L.length };
  const nB = (n) => (n ? ` <small>${n}</small>` : "");
  const envO = TB === "ord" && !!envSeg && matchMedia("(min-width:1100px)").matches && !document.body.classList.contains("rail-auto");      // 🧭 menu gộp vào thanh bên → Binance thật | Sàn thử vẽ THẲNG vào hàng lọc (không dời phần tử sau khi vẽ – trước làm hàng lọc nhảy mỗi lần làm mới)
  const olChips = `<div class="sc-ofl"><div class="bseg sc-om" role="tablist" aria-label="${bi("Trạng thái lệnh", "Trade status")}">${[["all", bi("Tất cả", "All")], ["open", `${bi("Đang mở", "Open")}${nOpenE ? ` <i class="sc-bdg">${nOpenE}</i>` : " <small>0</small>"}`], ["closed", `${bi("Đã đóng", "Closed")} <small>${nClosedE}</small>`], ["miss", `${bi("Hụt", "Missed")} <small>${MSX.length}</small>`], ["cmp", bi("So sánh", "Compare")]].map(([k, t]) => `<button type="button" data-scol="${k}" class="${OL === k ? "on" : ""}">${t}</button>`).join("")}</div>
    ${(() => { const M = [["all", "", bi("Mọi loại lệnh", "All trade types")], ["hook", TT.hook.ic, bi(...TT.hook.n)], ["sec", TT.sec.ic, bi(...TT.sec.n)], ["swing", TT.pump.ic, bi("Short bơm / niêm yết", "Pump / listing shorts")], ["quant", TT.quant.ic, bi(...TT.quant.n)], ["lab", TT.lab.ic, bi(...TT.lab.n)], ["man", TT.man.ic, bi(...TT.man.n)]].filter(([k]) => k === "all" || k === OM || mCnt[k] || (k !== "sec" && k !== "quant")), cur = M.find((x) => x[0] === OM) || M[0];
      return `<button type="button" class="ddb sc-omdd${OM !== "all" ? " on" : ""}" data-omdd aria-haspopup="menu" data-m='${esc(JSON.stringify(M.map(([k, ic, t]) => [k, ic, t, mCnt[k] || 0])))}'><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>${cur[1] ? cur[1] + " " : ""}${cur[2]}</span><svg class="cr-dn" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`; })()}${envO ? envSeg.replace('class="sc-env"', 'class="sc-env sc-env-t"') : ""}</div>`;
  const missOf = (L, env) => panel(bi("Lệnh hụt", "Missed orders"), L.length ? `<div class="jt-m jt-all">${L.slice(0, 12).map((m) => `<div class="jc m" data-omk="hook"><div class="jc1"><span>🪝 <b>${esc(String(m.k).split(":")[0])}</b> <span class="${m.side > 0 ? "up" : "down"}">${m.side > 0 ? "Long" : "Short"}</span> ${grpTag(m.k)}</span><small class="faint">${jTm(m.t0)}</small></div><div class="jc2"><span>${jMissWhy(m)}${m.realHit ? ` · <span class="warn">${bi("sàn chính đã chạm", "main touched")}</span>` : ""}</span>${m.R ? `<span>${bi("sốc", "shock")} ${nf(m.R / 100, 1)}%</span>` : ""}</div></div>`).join("")}</div>${env !== "paper" ? `<p class="sc-more-l"><a class="btn sm" href="#/bot/miss/${env}">${bi("Tất cả lệnh hụt · thống kê →", "All missed orders →")}</a></p>` : ""}` : empty(env === "paper" ? bi("Chưa có lần nào sàn thử đặt lệnh chờ mà giá không tới (bắt đầu ghi từ bản cập nhật này).", "No missed paper orders yet (recorded from this update on).") : bi("Chưa có lần nào đặt lệnh chờ mà giá không tới.", "No missed orders yet.")), bi(`${L.length} lần gần nhất`, `${L.length} recent`));
  const missP = missOf(LMS, LVE);
  // 🛡 tóm tắt rủi ro đầu khung "Đang mở & chờ khớp" (Binance): ký quỹ đang dùng · lỗ tối đa của lệnh tay nếu cùng chạm cắt lỗ / thanh lý · lệnh nào chưa có cắt lỗ
  const riskSum = (() => {
    if (!MAN.L.length) return "";
    const used = isNum(lvSt.bal) && isNum(lvSt.avail) ? Math.max(0, lvSt.bal - lvSt.avail) : MAN.L.reduce((a, p) => a + Math.abs(p.amt) * p.ep / Math.max(1, p.lev || 1), 0);
    let worst = 0, noSL = 0, crossNo = 0;
    for (const p of MAN.L) { const q = Math.abs(p.amt), sd = p.amt > 0 ? 1 : -1, SL = slOf(p);
      if (SL > 0) { const N0 = manNet(p, C.fee_t ?? 0.05); worst += Math.max(0, -(sd * q * (SL - p.ep)) + N0.F0 + q * SL * (C.fee_t ?? 0.05) / 100 - (isNum(p.fund) ? +p.fund : 0)); }      // + phí mở đã trả, ± funding
      else { noSL++; if (p.mt === "iso") worst += p.im > 0 && isNum(p.up) ? p.im - p.up : q * p.ep / Math.max(1, p.lev || 1); else crossNo++; } }
    const pc = (v) => (EQ0 ? ` <span class="faint">(${nf(v / EQ0 * 100, 0)}% ${bi("số dư", "of balance")})</span>` : "");
    const tip = bi("Lỗ tối đa = nếu mọi lệnh tay cùng chạm cắt lỗ. Lệnh chưa có cắt lỗ tính tới mức thanh lý: ký quỹ cô lập → mất ký quỹ của lệnh; ký quỹ chéo → có thể mất cả số dư futures. Ký quỹ đang dùng lấy từ sàn (gồm cả lệnh bot và lệnh chờ).", "Max loss = if every manual trade hits its stop. Trades without a stop count to liquidation: isolated → that trade's margin; cross → possibly the whole futures balance. Margin in use comes from the exchange (bot trades and pending orders included).");
    return `<div class="sc-risk${crossNo ? " bad" : noSL ? " warn" : ""}" title="${esc(tip)}"><span>🛡 ${bi("Ký quỹ đang dùng", "Margin in use")} <b>${usd2(used)}</b>${pc(used)}</span><span>${bi("Lỗ tối đa lệnh tay", "Max loss, manual")} <b class="down">${crossNo ? bi("cả số dư futures", "whole futures balance") : usd2(worst)}</b>${crossNo ? "" : pc(worst)}</span><span>${noSL ? `⚠ <b>${noSL}/${MAN.L.length}</b> ${bi("lệnh chưa có cắt lỗ", "trades without a stop")}` : `✓ ${bi("mọi lệnh tay đã có cắt lỗ", "every manual trade has a stop")}`}</span></div>`;
  })();
  if (TB === "ov") body = ENV === "paper" ? `${pFull ? labNote : ""}${cards}${openCardsP ? `<div class="sc-g2 sc-g2o">${panel(bi("Đang mở & chờ khớp", "Open & pending"), `${openCardsP ? `${riskP}${ocSplit(openCardsPO, openCardsPW, binPH)}` : empty(bi("Chưa có lệnh nào đang mở trên sàn thử.", "No open paper trades."))}${allOrd(nPaper)}`)}${panel(bi("📜 Sự kiện", "📜 Events"), `${feed((EVS.filter((e) => e.c !== "sys" && e.s !== "lv").length ? EVS.filter((e) => e.c !== "sys" && e.s !== "lv") : EVS).slice(0, 8), false)}<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ev">Xem tất cả sự kiện →</button></p>`)}</div>
      <div class="sc-g2">${panel(bi("Tài sản · 12 giờ", "Equity · 12h"), `${eqChart}<p class="faint sc-cap">${bi("Chấm = lúc đóng lệnh (xanh lời, đỏ lỗ).", "Dots = trade closes (green win, red loss).")}${DPN ? ` ${bi(`Chấm vàng = nạp thêm tiền ảo, 12 giờ qua ${usd(DPN)}, không tính là lời.`, `Yellow = virtual top-up, ${usd(DPN)} in 12h, not counted as profit.`)}` : ""}</p>`)}${panel("⚖️ Lời/lỗ theo phương pháp", `${stChart}${stTable}`, "80 lệnh gần nhất")}</div>` : `<div class="sc-g2">${panel(bi("Tài sản · 12 giờ", "Equity · 12h"), `${eqChart}<p class="faint sc-cap">${bi("Chấm = lúc đóng lệnh (xanh lời, đỏ lỗ).", "Dots = trade closes (green win, red loss).")}${DPN ? ` ${bi(`Chấm vàng = nạp thêm tiền ảo, 12 giờ qua ${usd(DPN)}, không tính là lời.`, `Yellow = virtual top-up, ${usd(DPN)} in 12h, not counted as profit.`)}` : ""}</p>`)}${panel("⚖️ Lời/lỗ theo phương pháp", `${stChart}${stTable}`, "80 lệnh gần nhất")}</div>
      <div class="sc-g2 sc-g2o">${panel(bi("Đang mở & chờ khớp", "Open & pending"), `${openCardsP ? `${riskP}${ocSplit(openCardsPO, openCardsPW, binPH)}` : empty(bi("Chưa có lệnh nào đang mở trên sàn thử.", "No open paper trades."))}${allOrd(nPaper)}`)}${panel(bi("📜 Sự kiện", "📜 Events"), `${feed((EVS.filter((e) => e.c !== "sys" && e.s !== "lv").length ? EVS.filter((e) => e.c !== "sys" && e.s !== "lv") : EVS).slice(0, 8), false)}<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ev">Xem tất cả sự kiện →</button></p>`)}</div>`}
      <!--LB-->`
    : lvOff ? `${lvOffP}<!--LB-->` : `${halt}${(() => { try { const td = vnToday(), m1 = td.slice(0, 8) + "01", D = (h) => vnDayOf(String(h.t2).slice(0, 19)), sm = (A) => A.reduce((x, h) => x + (+h.pnl || 0), 0);      // 🏁 mục tiêu lời hôm nay (tiền thật)
      return goalBox({ bal: lvEq, today: sm(LH.filter((h) => h.t2 && D(h) === td)), mtd: sm(LH.filter((h) => h.t2 && D(h) >= m1)), lbl: bi("Mục tiêu hôm nay · Binance", "Today's goal · Binance") }); } catch (e) { return ""; } })()}${lvCards}${/rk-b (full|hi)/.test(lvRisk) ? `<p class="sc-goord sc-rkw"><span>⚠️ ${bi("Giới hạn an toàn của tài khoản sắp đầy – bot có thể ngừng mở lệnh mới", "Account safety limits nearly full – the bot may stop opening trades")}</span><a class="btn sm" href="#/bot/binance">${bi("Xem →", "View →")}</a></p>` : ""}
      ${lvOpen || swOpenL || xOpenL || manOpenL || manPendL || binLH ? `<div class="sc-g2 sc-g2o">${panel(bi("Đang mở & chờ khớp", "Open & pending"), `${lvOpen || swOpenL || xOpenL || manOpenL || manPendL || binLH ? `${riskSum}${ocSplit(EVO.map(lvCard).join("") + swOpenL + xOpenL + manOpenL, EVW.map(lvCard).join("") + manPendL, binLH)}` : empty(bi("Không có lệnh nào đang mở trên sàn.", "No open orders on the exchange."))}${allOrd(nLive, LV?.man?.pend?.length || 0)}`)}${panel(bi("📜 Sự kiện", "📜 Events"), `${feed(LVEV.slice(0, 12), false)}<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ev">Xem tất cả sự kiện →</button></p>`)}</div>
      ${lvEqChart}` : `${lvEqChart}
      <div class="sc-g2 sc-g2o">${panel(bi("Đang mở & chờ khớp", "Open & pending"), `${lvOpen || swOpenL || xOpenL || manOpenL || manPendL || binLH ? `${riskSum}${ocSplit(EVO.map(lvCard).join("") + swOpenL + xOpenL + manOpenL, EVW.map(lvCard).join("") + manPendL, binLH)}` : empty(bi("Không có lệnh nào đang mở trên sàn.", "No open orders on the exchange."))}${allOrd(nLive, LV?.man?.pend?.length || 0)}`)}${panel(bi("📜 Sự kiện", "📜 Events"), `${feed(LVEV.slice(0, 12), false)}<p class="sc-more-l"><button type="button" class="btn sm" data-sctab="ev">Xem tất cả sự kiện →</button></p>`)}</div>`}
      <!--LB--><p class="sc-goord"><span>${bi("Tổng tài sản các ví, giới hạn an toàn, trạng thái khoá của tài khoản", "Total assets across wallets, safety limits, key status")}</span><a class="btn sm" href="#/bot/binance">${bi("Tài khoản Binance →", "Binance account →")}</a></p>`;
  else if (TB === "ord") body = ENV === "paper" ? `${olChips}<div data-ol="open">${expPanel(true)}${openP}</div>
      <div data-ol="closed">${panel(bi("Lệnh đã đóng", "Closed trades"), `${paperTrades()}<p class="faint sc-cap">${bi("Sàn thử khớp mô phỏng trên giá Binance thật, đã trừ phí. Bấm 📈 để xem nến 1 phút quanh cú sốc (Bắt râu sập). Lệnh anh tự vào bằng tiền ảo nằm ở trang Sàn thử lệnh tay.", "Paper fills are simulated on real Binance prices, after fees. Press 📈 for the 1-minute candles around the shock (Wick Catcher). Your own paper trades are on the Paper trading page.")}</p>`, `${clBar.paper || ""}${PCL.length} ${bi("lệnh", "trades")}`)}</div>
      <div data-ol="miss">${missOf(LMSp, "paper")}</div><div data-ol="cmp">${cmpPanel}</div>
      <p class="sc-goord"><span>${bi("Sổ lệnh mọi ngày của mọi bot · lọc theo coin, nhóm, lời/lỗ", "Every bot's full trade book")}</span><a class="btn sm" href="#/bot/journal/paper">${bi("Sổ lệnh →", "Trade book →")}</a></p>`
    : lvOff ? lvOffP : `${halt}${olChips}<div data-ol="open">${expPanel(false)}${openL}</div><div data-ol="closed">${panel(bi("Lệnh đã đóng", "Closed trades"), `${lvTrades()}<p class="faint sc-cap">${bi(`Lời/lỗ, phí và funding lấy từ sổ thu chi của sàn. Bấm 📈 để xem nến 1 phút${LVE === "demo" ? " của sàn Demo" : ""} quanh lệnh.`, `P/L, fees and funding come from the exchange's income history. Press 📈 for the 1-minute candles${LVE === "demo" ? " on Demo" : ""} around the trade.`)}</p>`, `${LHr.length} ${bi("lệnh", "trades")}${MH.length ? ` · ✋ ${MH.length} ${bi("lệnh tay", "manual")}` : ""}${clBar[LVE] || ""}`)}${exMon()}</div>
      <div data-ol="miss">${missP}</div><div data-ol="cmp">${ivPanel(ivKey(LH, C, LVE, HT))}${cmpPanel}</div>
      <p class="sc-goord"><span>${bi("Sổ lệnh đầy đủ mọi ngày · lọc theo coin, nhóm, lời/lỗ · lệnh hụt", "Full trade book · filter by coin, group, win/loss · missed orders")}</span><a class="btn sm" href="#/bot/journal/${LVE}">${bi("Sổ lệnh →", "Trade book →")}</a></p>`;
  else if (TB === "hook") body = `${goOrd(nHook, ["Bắt râu sập", "Wick Catcher"])}${hkPanel}${filterPanel}`;
  else if (TB === "sec") body = `${goOrd(posS.length, ["Lướt giây", "Scalp"])}
      ${panel("🧮 Vì sao bot chưa vào lệnh – trực tiếp", `${N.all ? `<div class="sc-cnt"><span>Mỗi giây trên <b>${nf(N.all, 0)}</b> thị trường:</span><span class="pill buy">${nf(N.go || 0, 0)} đạt chuẩn</span><span class="pill brand">${nf(N.hold || 0, 0)} đang giữ</span><span class="pill warn">${nf(N.fee || 0, 0)} chưa đủ biên lời</span><span class="pill brand">${nf(N.verify || 0, 0)} đang đánh ảo</span><span class="pill">${nf(N.learn || 0, 0)} đang học</span><span class="pill">${nf(N.skip || 0, 0)} bỏ qua</span></div>` : ""}${whyLive(X, C)}`, `ngưỡng ${nf(C.k + (X.kadd || 0), 1)}× chi phí`)}
      ${panel("🎯 Radar – cơ hội tốt nhất toàn thị trường lúc này", `<div class="bseg sc-fl">${[["all", "Tất cả"], ["F", "Futures"], ["S", "Spot"]].map(([v, t]) => `<button type="button" data-scf="${v}" class="${F0 === v ? "on" : ""}">${t}</button>`).join("")}</div>
        ${radar ? `<div class="tw" style="max-height:560px"><table class="sc-r rs"><thead><tr><th class="l">Thị trường · lý do</th><th>Giá</th><th title="Chênh lệch mua/bán (bps)">Chênh lệch</th><th title="Dao động mỗi giây (bps)">Dao động</th><th>Tín hiệu</th><th title="Lợi thế kỳ vọng (bps) · thời gian giữ">Kỳ vọng</th><th title="Chi phí khứ hồi (bps)">Chi phí</th><th title="Ròng sau phí (bps)">Ròng (bps)</th><th>Trạng thái</th></tr></thead><tbody>${radar}</tbody></table></div>` : empty("Chưa có dữ liệu trực tiếp.")}
        ${info(`<p>Xếp theo lợi thế ròng sau phí / √thời gian giữ. Mỗi giây bot chấm điểm mọi thị trường, nhưng chỉ vào tối đa 1 lệnh – cơ hội tốt nhất – và chỉ khi lợi thế kỳ vọng ≥ <b>${nf(C.k + (X.kadd || 0), 1)}×</b> chi phí và ròng sau phí ≥ <b>${nf(C.min_net, 1)} bps</b>. Spot chỉ được Long.</p>`)}`, "đánh giá lại mỗi giây")}
      ${panel("🔍 Kiểm tra: kỳ vọng lúc vào lệnh vs kết quả thực", audit, "80 lệnh gần nhất")}
      ${panel("⚖️ Futures vs Spot", `<div class="tw"><table><thead><tr><th class="l">Loại</th><th>Số lệnh</th><th>Thắng</th><th>Ròng sau phí</th><th>Phí</th></tr></thead><tbody>${byRow("F", "Futures")}${byRow("S", "Spot")}</tbody></table></div>`)}`;
  let lxSeg = null;      // 🔬 2 công tắc (sàn thử | tiền thật) của 1 phương pháp phòng thử nghiệm – dùng lại ở thẻ Ứng viên mới
  if (TB === "lab" || TB === "ov" || TB === "cand" || TB === "perf") {      // bảng bật/tắt mọi phương pháp: tab Phương pháp › Tất cả VÀ ngay trên Tổng quan (1 chạm từ nút Bot)
    // 🧪 THỬ NGHIỆM – 1 bảng 3 cột kéo-thả: 📚 tất cả kiểu chơi | 🧪 đang đánh sàn thử | 💰 đang đánh tiền thật (Demo / thật)
    // 8 phương pháp: 6 📐 định lượng (worker/quant.js) + 2 🗓️ giữ nhiều ngày (worker/swing.js). Bấm thẻ → ngăn kéo: làm gì, kết quả, bật/tắt, ⚙️ thông số, luật.
    const sg = (v, d = 2) => `${v >= 0 ? "+" : ""}${nf(v, d)}`;
    const LVN = C.lv_env === "live" ? "Binance thật" : "Binance Demo";
    // ---------- 🗓️ giữ nhiều ngày
    const BTS = { list: { n: 751, win: 65, mean: "+1,7%", yr: "danh mục 5 lệnh × 5%: ≈ 0%/năm (vào sớm hơn 1 ngày: +21%/năm)", dd: "31%", bad: "8,5% lệnh mất trắng", per: "01/2023–11/2026",
      how: "tính lại ở vòng 44 (12/2026) như Short coin bơm: nến ngày, kể cả mã đã huỷ niêm yết, thanh lý có trừ funding vào ký quỹ, vào 24–48 giờ sau niêm yết, giữ 14 ngày. Số cũ +5,7%/lệnh (vòng 10) quá lạc quan; khoảng tin cậy 90% của TB/lệnh chạm 0 và năm 2024 lỗ → lợi thế mỏng, chưa chắc có lời" }, pump: { n: 148, win: 61, mean: "−2,8%", yr: "danh mục 5 lệnh × 5% −35%", dd: "44%", bad: "25% lệnh mất trắng", mx: "+89%", per: "01/2024–11/2026", how: "nến ngày Binance futures, kể cả mã đã huỷ niêm yết, funding thật (vòng 30–36, 12/2026 – thay số cũ +15%/lệnh của vòng 10)" },
      pgb: { n: 42, win: 79, mean: "+27%", yr: "danh mục 5 lệnh × 5% ≈ +72% trong 2 năm", dd: "10%", bad: "~10% lệnh mất trắng", mx: "+90%", per: "12/2024–11/2026", how: "⏳ chờ trả lại 1/3 + bơm ≥ 150%, giữ 7 ngày – nến ngày, thanh lý có trừ funding vào ký quỹ, kể cả mã đã huỷ niêm yết (vòng 36); ít lệnh nên kỳ vọng thực tế thấp hơn" },
      pgb1: { n: 67, win: 73, mean: "+14%", yr: "≈ 30 lệnh/năm", dd: "13%", bad: "~15% lệnh mất trắng", mx: "+90%", per: "12/2024–11/2026", how: "⏳ chờ trả lại 1/3 + bơm ≥ 120%, giữ 7 ngày (vòng 36) – ngưỡng 150% tốt hơn rõ" } };      // vòng 34: luật cũ (≥ 100%, vào ngay) lỗ – xem tuỳ chọn ⏳ gb
    const SD = { list: { sz: 10, max: 5, days: 14 }, pump: { sz: 5, max: 5, days: 7, chg: 100, vol: 10 } };
    const WS = { list: ["Coin mới lên sàn futures thường được đẩy giá lúc đầu rồi <b>giảm dần trong 1–2 tuần</b>. Bot Short coin đó 24 giờ sau khi niêm yết và giữ cố định, không cắt lỗ.", "Short coin mới niêm yết, giữ 14 ngày"],
      pump: ["Coin vừa <b>tăng gấp đôi trong 24 giờ</b> thường xì hơi trong tuần sau. Mỗi sáng 7:00 bot lọc các coin như vậy, Short và giữ cố định, không cắt lỗ.", "Short coin vừa tăng gấp đôi, giữ 7 ngày"] };
    const swLv = LV?.swp?.open || [];
    const swM = (k) => {
      const B = SWX?.[k] || {}, st = B.st || { n: 0, pnl: 0 }, pos = B.pos || [], open = pos.reduce((a, p) => a + (xNet({ ...p, k }, "paper") || 0), 0), D = SD[k],
        T = k === "pump" && C.swx?.pump?.gb === true ? BTS[+(C.swx.pump.chg ?? D.chg) >= 150 ? "pgb" : "pgb1"] : BTS[k];      // ⏳ bật chờ trả lại → số kiểm chứng của chính luật đó
      const paperOn = C.swx?.[k]?.on !== false, lvOn = !!C[k === "pump" ? "sw_lv_pump" : "sw_lv_list"], nlv = swLv.filter((p) => (p.k || "pump") === k).length;
      const srvOld = k === "list" && LV?.swp && LV.swp.onl === undefined;      // máy chủ riêng chưa cập nhật bản có Short niêm yết bằng tiền thật
      const P = [{ g: "Cỡ lệnh (sàn thử)", f: "sz", type: "n", label: "Mỗi lệnh dùng", unit: "% tài sản", dp: 1, def: D.sz, desc: "phần tài sản sàn thử cho 1 lệnh", tip: k === "list" ? "lệnh có thể mất trắng (x1, không cắt lỗ) – đừng quá 10%" : "kiểm chứng dùng 5%/lệnh" },
        { g: "Cỡ lệnh (sàn thử)", f: "max", type: "n", label: "Tối đa lệnh cùng lúc", dp: 0, def: D.max, desc: "đủ thì bỏ qua tín hiệu mới", tip: "kiểm chứng tính danh mục 5 lệnh" },
        { g: "Vào & thoát lệnh", f: "days", type: "n", label: "Giữ lệnh", unit: "ngày", dp: 0, def: D.days, desc: "hết giờ thì đóng ở giá thị trường", tip: `kiểm chứng giữ ${D.days} ngày` }];
      const PLV = [{ g: "💰 Binance", top: true, f: "sw_lv_sz", type: "n", label: "Mỗi lệnh thật dùng", unit: "% vốn", dp: 0, def: SCALP_DEF.sw_lv_sz, desc: "tối thiểu ~5,5 USDT mỗi lệnh · dùng chung cho 2 kiểu Short nhiều ngày", tip: "không nên quá 5% – lệnh có thể mất trắng" },
        { g: "💰 Binance", top: true, f: "sw_lv_max", type: "n", label: "Tối đa lệnh thật cùng lúc", dp: 0, def: SCALP_DEF.sw_lv_max, desc: "tính chung 2 kiểu Short nhiều ngày", tip: "2 lệnh × 5% = tối đa 10% vốn đang rủi ro" }];
      if (k === "list") P.push(...PLV);
      if (k === "pump") P.push({ g: "Vào & thoát lệnh", f: "chg", type: "n", label: "Tăng tối thiểu trong 24 giờ", unit: "%", dp: 0, def: D.chg, desc: "áp dụng cho cả sàn thử và tiền thật", tip: "kiểm chứng 12/2024–11/2026: 150% tốt hơn rõ 100–120% (vào ngay: −9% → +9%/lệnh; có ⏳ chờ trả lại: +14% → +27%/lệnh)" },
        { g: "Vào & thoát lệnh", f: "vol", type: "n", label: "Khối lượng 24 giờ tối thiểu", unit: "triệu USD", dp: 0, def: D.vol, desc: "bỏ coin quá ít thanh khoản", tip: "dưới 10 triệu USD dễ bị trượt giá" },
        { g: "💰 Binance", top: true, f: "sw_lv_sz", type: "n", label: "Mỗi lệnh thật dùng", unit: "% vốn", dp: 0, def: SCALP_DEF.sw_lv_sz, desc: "tối thiểu ~5,5 USDT mỗi lệnh", tip: "không nên quá 5% – lệnh có thể mất trắng" },
        { g: "💰 Binance", top: true, f: "sw_lv_max", type: "n", label: "Tối đa lệnh thật cùng lúc", dp: 0, def: SCALP_DEF.sw_lv_max, desc: "", tip: "2 lệnh × 5% = tối đa 10% vốn đang rủi ro" });
      // 📏 / 🔥 tuỳ chọn theo biến động (vòng 33, Jason 10/12/2026): MẶC ĐỊNH TẮT, áp dụng cả sàn thử & tiền thật khi bật – cần máy chủ riêng bản mới
      P.push({ g: "📏 Theo biến động · thử nghiệm", f: "vs", type: "b", label: "Cỡ lệnh theo biến động", def: false, desc: "coin rung mạnh trong 24 giờ qua → vào nhỏ hơn (tối thiểu ¼ cỡ), áp dụng cả sàn thử & tiền thật",
        tip: k === "pump" ? "kiểm chứng: lời/lệnh không đổi (−2,8 → −3,3%), sụt sâu nhất 44 → 40%" : "kiểm chứng: lời/lệnh không đổi (+2,1%), sụt 45 → 38% nhưng tổng lời +180 → +112%" });
      if (k === "pump") P.push({ g: "📏 Theo biến động · thử nghiệm", f: "hot", type: "b", label: "Bỏ coin đã nóng sẵn", def: false, desc: "14 ngày trước khi bơm coin đã rung mạnh (hơn 70% các lần trước) → không Short",
        tip: "kiểm chứng: lời/lệnh không tốt hơn (−3,9%), ít lệnh hơn → danh mục −35 → −19%, sụt 44 → 32%" });
      // ⏳ chờ giá trả lại 1/3 rồi mới vào (vòng 35–36, Jason 11/12/2026): MẶC ĐỊNH TẮT, áp dụng cả sàn thử & tiền thật khi bật – cần máy chủ riêng bản mới
      if (k === "pump") P.splice(P.findIndex((p) => p.f === "vol") + 1, 0, { g: "Vào & thoát lệnh", f: "gb", type: "b", label: "⏳ Chờ giá trả lại 1/3 rồi mới Short", def: false,
        desc: `không vào ngay sáng hôm sau: chờ ngày đầu tiên giá đóng đã rơi ≥ 1/3 từ đỉnh về giá mở ngày bơm (tối đa ${SWX?.pump?.gbd || 7} ngày), áp dụng cả sàn thử & tiền thật · cần cập nhật máy chủ riêng`,
        tip: "kiểm chứng 12/2024–11/2026: bơm ≥ 150% + chờ → +27%/lệnh, mất trắng ~10% (vào ngay: +9%, mất trắng 28%) · nên đặt Tăng tối thiểu = 150%" });
      if (k === "pump") P.splice(P.findIndex((p) => p.f === "gb") + 1, 0, { g: "Vào & thoát lệnh", f: "sl", type: "b", label: "🛡️ Cắt lỗ bảo vệ 1,85×", def: false,
        desc: "đặt sẵn lệnh dừng mua lại trên sàn khi giá lên 1,85× giá vào – đóng trước mức sàn thanh lý (~1,975×): lệnh xấu mất ~85% thay vì 100%, không mất phí thanh lý · áp dụng cả sàn thử & tiền thật · cần cập nhật máy chủ riêng",
        tip: "kiểm chứng vòng 40 (12/2024–12/2026, nến 1 phút): bơm ≥ 150% + chờ trả lại → +26,9% → +28,3%/lệnh, 0 lệnh bị thanh lý, 0 lệnh cắt oan · cắt chặt 1,3–1,5× làm kém hẳn (cắt oan nhiều)" });
      if (k === "list") P.push({ g: "Vào & thoát lệnh", f: "sl", type: "b", label: "🛡️ Cắt lỗ bảo vệ 1,85×", def: false,
        desc: "đặt sẵn lệnh dừng mua lại trên sàn khi giá lên 1,85× giá vào – đóng trước mức sàn thanh lý: lệnh xấu mất ~85% thay vì 100% · áp dụng cả sàn thử & tiền thật · cần cập nhật máy chủ riêng",
        tip: "kiểm chứng vòng 44 (01/2023–11/2026): +1,7% → +2,2%/lệnh, lệnh bị sàn thanh lý 8,5% → 0,1% (9% lệnh chạm cắt lỗ bảo vệ)" });
      P.forEach((p) => (p.sc = "swx", p.k = k));
      const tot = st.pnl + open;
      return { sc: "swx", k, ico: k === "list" ? "🆕" : "🚀", name: B.name || (k === "list" ? "Short coin mới niêm yết" : "Short coin vừa bơm ≥ 100%"), kind: "🗓️ Giữ nhiều ngày", grp: "sw",
        verdict: k === "list" ? `<span class="pill warn">lợi thế mỏng · chưa chắc lời</span>` : C.swx?.pump?.gb === true ? `<span class="pill buy">⏳ chờ trả lại · ít lệnh</span>` : `<span class="pill warn">vào ngay: lỗ · xem ⏳ chờ trả lại</span>`, what: k === "pump" && C.swx?.pump?.gb === true ? "Coin vừa <b>bơm mạnh trong 24 giờ</b> thường xì hơi sau đó. Mỗi sáng 7:00 bot lọc các coin như vậy nhưng <b>chưa Short ngay</b>: ⏳ chờ tới ngày giá đóng đã trả lại ít nhất 1/3 cú bơm rồi mới Short, giữ cố định, không cắt lỗ." : WS[k][0], short: k === "pump" && C.swx?.pump?.gb === true ? "Short coin vừa bơm sau khi giá trả lại 1/3" : WS[k][1],
        paper: { on: paperOn, attr: `data-lbt="paper|${k}"`, note: "tiền ảo · chung tài sản sàn thử · mặc định bật" },
        live: { on: lvOn, attr: `data-lbt="live|${k}"`, risk: k === "list" ? `${T.bad}, sụt tối đa ${T.dd} trong kiểm chứng` : "", srvOld,
          note: srvOld && lvOn ? "chờ máy chủ riêng cập nhật bản mới" : lvOn ? `${C.sw_lv_sz}% vốn/lệnh · tối đa ${C.sw_lv_max} lệnh · chạy riêng, không cần sàn thử` : "Short lệnh thị trường, x1, không cắt lỗ" },
        mech: `Tiền thật chạy <b>riêng</b> với sàn thử: cùng tín hiệu, không cần bật sàn thử. Cần bật tài khoản Binance ở tab 💵 trước.${k === "list" ? " Lệnh có thể <b>mất trắng phần tiền của lệnh</b> (giá ×2) – bật tiền thật luôn phải xác nhận 2 bước." : ""}`,
        ver: `<b class="${/^[−-]/.test(T.mean) ? "down" : "up"}">${T.mean}</b>/lệnh <small class="faint">· ${T.n} lệnh</small>`, vs: [k === "list" || /^[−-]/.test(T.mean) ? "warn" : "ok", `${T.mean}`, `Kiểm chứng ${T.per || "2022–26"}: ${T.n} lệnh · thắng ${T.win}% · TB ${T.mean}/lệnh · sụt tối đa ${T.dd}`], tot, nOpen: pos.length, nlv,
        stats: [[`Kiểm chứng ${T.per || "2022–26"}`, `${T.mean}/lệnh`, `${T.n} lệnh · thắng ${T.win}% · ${T.yr} · sụt tối đa ${T.dd}`],
          ...(k === "pump" && (C.swx?.pump?.gb === true || B.wait?.length) ? [["⏳ Đang chờ trả lại", B.wait?.length ? `${B.wait.length} coin` : "chưa có", (B.wait || []).map((w) => `${esc(w.sym.replace(/USDT$/, ""))} chờ ≤ ${px(w.lv)}${w.m ? ` · giờ ${px(w.m)}` : ""} · ngày ${w.n + 1}/${(B.gbd || 7) + 1}`).join(" · ")]] : []),
          [LVN, k === "list" ? "—" : lvOn ? `${nlv} lệnh mở` : "tắt", k === "list" ? "không hỗ trợ" : ""],
          ["Sàn thử – đã đóng", st.n ? `<span class="${cls(st.pnl)}">${usd2s(st.pnl)}</span>` : "chưa có", st.n ? `${st.n} lệnh · thắng ${nf(st.win / st.n * 100, 0)}% · phí ${usd2(st.fee || 0)} · funding ${usd2s(st.fund || 0)}` : "chờ tín hiệu"],
          ["Sàn thử – đang mở", `${pos.length} lệnh`, pos.length ? `<span class="${cls(open)}">${usd2s(open)}</span>` : ""]],
        pp: { n: st.n || 0, pnl: st.pnl || 0 },
        res: st.n || pos.length ? `<b class="${cls(tot)}">${sg(tot)}</b> <small class="faint">USDT · ${st.n} đóng · ${pos.length} mở</small>` : `<span class="faint">chưa có lệnh</span>`,
        params: P, rule: `<p><b>Luật đang chạy:</b> ${esc(B.rule || "")}.</p><p>Kiểm chứng ${T.per ? `${T.per} – ${T.how}` : "01/2022–10/2026 trên nến 1 giờ Binance futures (918 mã, kể cả mã đã huỷ niêm yết)"}: ${T.n} lệnh · thắng ${T.win}% · TB ${T.mean}/lệnh${T.mx ? ` · lời lớn nhất ${T.mx}` : ""} · lỗ lớn nhất −100% (${T.bad}) · ${T.yr}, sụt tối đa ${T.dd}.</p><p>Không cắt lỗ là theo kết quả kiểm chứng: cắt lỗ +15/+30/+50% đều làm phương pháp kém đi hoặc thành lỗ. Phí 0,30% khứ hồi + funding thật mỗi kỳ chốt đã trừ.</p>` };
    };
    // ---------- 📐 định lượng
    const RULE = {
      ou: "Mỗi tháng chọn tối đa 20 cặp trong 60 coin lớn: tương quan ≥ 0,75, đồng tích hợp (ADF < −3,34), chu kỳ bán rã 2–72 giờ. Hệ số phòng vệ cập nhật bằng Kalman. Chênh lệch lệch |Z| > ngưỡng → bán coin đắt + mua coin rẻ (trung tính thị trường); chốt |Z| < 0,5, cắt |Z| > 3,5, tối đa 10× bán rã, đóng hết cuối tháng.",
      rsi2: "Nến đã đóng: giá > EMA200, ADX14 < 30 (không bão giá), RSI(2) < ngưỡng, đóng dưới dải Keltner (EMA20 − 2 ATR) → Long (bản Short: gương lại); thoát khi nến đóng trên SMA5 / EMA10.",
      fund: "Ngay sau kỳ chốt funding: funding âm và thấp nhất 5% của chính coin đó trong 90 ngày (phe Short quá đông, đang trả phí) → Long, giữ cố định; bản có lọc: 8 giờ trước đó giá không giảm thêm (lực bán bị hấp thụ).",
      orb: "00:00 UTC: hôm qua là ngày hẹp nhất 7 ngày (NR7) hoặc Bollinger hẹp nhất 30 ngày → chờ mua ở Open + Stretch / bán ở Open − Stretch (Stretch = TB 10 ngày của khoảng cách nhỏ hơn từ giá mở tới đỉnh/đáy). Chốt nhanh theo ATR, cắt ở mức đối diện, 23:59 UTC đóng.",
      vwap: "VWAP neo 00:00 UTC trên nến 5 phút ± kσ (σ theo khối lượng). Tuỳ chọn: chỉ đánh khi HMM 2 trạng thái trên BTC 1 giờ báo thị trường đi ngang (p > 0,7) và có phân kỳ MFI; chốt khi giá về VWAP, cắt ở k + 1,5σ, hết ngày đóng.",
      liq: "Nến 5 phút đã đóng: 15 phút giá −X%, Open Interest −Y% so với cao nhất 4 nến trước (phe Long bị thanh lý), râu dưới ≥ 40% nến, khối lượng > 3× TB 20 nến → Long bắt hồi; chốt khi hồi 50% cú sập, cắt dưới đáy 50% cú sập, giữ tối đa theo thông số.",
    };
    const WQ = {
      ou: ["Hai coin hay đi cùng nhau mà <b>tạm lệch nhau quá xa</b> → bán coin đắt, mua coin rẻ, chờ chúng về lại gần nhau. Lời/lỗ gần như không phụ thuộc thị trường lên hay xuống.", "Cặp coin lệch nhau → đánh chúng về gần nhau"],
      rsi2: ["Giá bị đẩy <b>quá đà trong vài nến</b> (RSI 2 kỳ ở mức cực trị) mà thị trường không bão giá → đánh ngược lại, chờ giá hồi về trung bình rồi thoát.", "Giá quá đà vài nến → đánh ngược chờ hồi"],
      fund: ["Khi phe Short <b>đông bất thường</b> (funding âm sâu nhất trong 90 ngày của coin đó) → Long, ăn cú ép Short và nhận luôn funding.", "Phe Short quá đông → Long ăn cú ép"],
      orb: ["Sau một ngày giá <b>đứng yên bất thường</b> (biên độ hẹp nhất), giá hay bùng mạnh → đặt chờ ở 2 phía, phá phía nào đi theo phía đó, đóng trong ngày.", "Ngày tích luỹ hẹp → theo hướng phá vỡ"],
      vwap: ["Giá lệch <b>quá xa giá trung bình theo khối lượng</b> trong ngày (VWAP) → đánh chờ giá quay về VWAP, đóng trong ngày.", "Giá lệch xa VWAP → chờ quay về"],
      liq: ["Cú sập nhanh kèm Open Interest giảm mạnh = <b>phe Long bị thanh lý hàng loạt</b> → Long bắt cú hồi, giữ ngắn.", "Thác thanh lý → bắt cú hồi ngắn"],
    };
    const SIDE = [["1", "Long"], ["-1", "Short"]];
    const QSPEC = {
      ou: [{ f: "mode", type: "g", label: "Hệ số phòng vệ", opts: [["kal", "Kalman"], ["fix", "β cố định"]], desc: "tỉ lệ 2 chân của cặp", tip: "Kalman tự cập nhật theo giá – walk-forward chọn" },
        { f: "zin", type: "n", label: "Vào khi chênh lệch |Z| >", unit: "σ", dp: 1, desc: "chốt khi |Z| < 0,5 · cắt khi |Z| > 3,5", tip: "cao hơn = ít lệnh hơn; đã thử 2,8 – vẫn chưa có lợi thế" }],
      rsi2: [{ f: "side", type: "g", label: "Hướng", opts: SIDE, desc: "Short = bản gương (giá dưới EMA200, RSI2 quá cao)", tip: "6 tháng gần nhất bản Short tốt hơn" },
        { f: "tf", type: "g", label: "Khung nến", opts: [["H1", "1 giờ"], ["H4", "4 giờ"]], desc: "", tip: "4 giờ ít nhiễu hơn" },
        { f: "lvl", type: "n", label: "Mức RSI(2) cực trị", dp: 0, desc: "Long: RSI2 < mức · Short: RSI2 > 100 − mức", tip: "thấp hơn = ít lệnh, quá đà hơn" },
        { f: "kel", type: "b", label: "Cần đóng ngoài dải Keltner", desc: "EMA20 ± 2 ATR – lọc tín hiệu yếu", tip: "" },
        { f: "ex", type: "g", label: "Thoát khi nến đóng vượt", opts: [["sma5", "SMA5"], ["ema10", "EMA10"]], desc: "", tip: "SMA5 thoát sớm hơn" }],
      fund: [{ f: "hold", type: "n", label: "Giữ lệnh", unit: "giờ", dp: 0, desc: "đóng sau chừng này giờ", tip: "8 giờ = 1 kỳ funding" },
        { f: "abs", type: "b", label: "Lọc hấp thụ", desc: "chỉ vào khi 8 giờ trước đó giá không giảm thêm", tip: "" }],
      orb: [{ f: "flt", type: "g", label: "Nhận ngày tích luỹ bằng", opts: [["nr7", "NR7"], ["bb30", "Bollinger"], ["both", "Cả hai"]], desc: "NR7 = hẹp nhất 7 ngày · Bollinger = dải hẹp nhất 30 ngày", tip: "" },
        { f: "tp", type: "n", label: "Chốt lời", unit: "ATR", dp: 1, desc: "× ATR 14 ngày tính từ giá vào", tip: "thấp hơn = chốt sớm, thắng nhiều hơn nhưng ăn ít" }],
      vwap: [{ f: "side", type: "g", label: "Hướng", opts: SIDE, desc: "Long khi giá dưới VWAP, Short khi trên", tip: "" },
        { f: "k", type: "n", label: "Vào khi lệch VWAP ≥", unit: "σ", dp: 2, desc: "cắt lỗ ở k + 1,5σ", tip: "cao hơn = ít lệnh, lệch xa hơn" },
        { f: "hmm", type: "b", label: "Chỉ khi thị trường đi ngang", desc: "bộ lọc HMM trên BTC 1 giờ", tip: "" },
        { f: "mfi", type: "b", label: "Cần phân kỳ MFI", desc: "dòng tiền đã đổi chiều", tip: "" }],
      liq: [{ f: "side", type: "g", label: "Hướng", opts: SIDE, desc: "Long = bắt hồi sau cú sập", tip: "" },
        { f: "X", type: "n", label: "Giá rơi trong 15 phút ≥", unit: "%", mul: 100, dp: 1, desc: "", tip: "thấp hơn = nhiều lệnh hơn" },
        { f: "Y", type: "n", label: "Open Interest giảm ≥", unit: "%", mul: 100, dp: 1, desc: "so với cao nhất 4 nến trước", tip: "" },
        { f: "hold", type: "n", label: "Giữ tối đa", unit: "phút", mul: 5, dp: 0, desc: "chưa chốt/cắt thì đóng", tip: "" }],
    };
    const P0 = QX?.QP0 || QX?.QP || {}, S0 = QX?.QS0 || {};
    const rsB = (r) => !r ? `<span class="faint">chưa có</span>` : r.n ? `<b class="${cls(r.mean)}">${r.mean >= 0 ? "+" : ""}${nf(r.mean, 0)} bps</b>/lệnh <small class="faint">· ${nf(r.n, 0)} lệnh</small>` : `<span class="faint">không có lệnh</span>`;
    const lvOpen = LV?.qp?.open || [];
    const qM = (k) => {
      const B = QX?.[k] || {}, R = QX?.QR?.[k], st = B.st || {}, pos = B.pos || [], op = pos.reduce((a, x) => a + (xNet({ ...x, k }, "paper") || 0), 0), nlv = lvOpen.filter((p) => p.k === k).length;
      const paperOn = C.q_on !== false && C["q_" + k] !== false, liveOn = !!C["lq_" + k], edge = R?.t >= 2 && R?.mean > 0;
      const vr = !R?.n ? `<span class="pill">chưa kiểm chứng</span>` : edge ? `<span class="pill buy">có lợi thế</span>` : R.mean > 0 ? `<span class="pill">dương, chưa chắc</span>` : `<span class="pill sell">lỗ sau phí</span>`;
      const sz0 = S0[k] || { sz: B.sz, max: B.max };
      const P = [...(QSPEC[k] || []).map((p) => ({ ...p, g: "Điều kiện vào & thoát", def: P0[k]?.[p.f] })),
        { g: "Cỡ lệnh (sàn thử)", f: "sz", type: "n", label: "Mỗi lệnh dùng", unit: "% tài sản", dp: 1, def: sz0.sz, desc: "phần tài sản sàn thử cho 1 lệnh", tip: "tiền thật dùng cỡ riêng ở cột 💰" },
        { g: "Cỡ lệnh (sàn thử)", f: "max", type: "n", label: "Tối đa lệnh cùng lúc", dp: 0, def: sz0.max, desc: "đủ thì bỏ qua tín hiệu mới", tip: "" }].filter((p) => p.def !== undefined);
      P.forEach((p) => (p.sc = "qx", p.k = k));
      const tot = (st.pnl || 0) + op;
      return { sc: "qx", k, ico: B.ico || "📐", name: B.name || k, kind: "📐 Định lượng", grp: "q", verdict: vr, what: WQ[k][0], short: WQ[k][1], edge,
        paper: { on: paperOn, attr: `data-lbt="paper|${k}"`, note: "tiền ảo · chung tài sản sàn thử · mặc định bật" },
        live: { on: liveOn, attr: `data-lbt="live|${k}"`, note: liveOn ? `đi theo lệnh sàn thử · ${C.lq_sz}% vốn/lệnh` : edge ? "có lợi thế ngoài mẫu – cân nhắc bật Demo trước" : "chưa nên bật – chưa có lợi thế sau phí" },
        mech: "Tiền thật <b>đi theo đúng lệnh sàn thử</b> (mở/đóng cùng lúc) → tắt sàn thử là tắt luôn tiền thật. Cỡ lệnh thật chỉnh chung ở cột 💰.",
        ver: rsB(R), vs: [!R?.n ? "na" : edge ? "ok" : R.mean > 0 ? "mid" : "bad", R?.n ? `${R.mean >= 0 ? "+" : ""}${nf(R.mean, 0)} bps` : "—", R?.n ? `Kiểm chứng ngoài mẫu: ${R.n} lệnh · thắng ${nf(R.win, 0)}% · TB ${R.mean >= 0 ? "+" : ""}${nf(R.mean, 0)} bps/lệnh sau phí · t ${nf(R.t, 1)}` : "chưa có kết quả kiểm chứng ngoài mẫu"], tot, nOpen: pos.length, nlv, R,
        stats: [["Kiểm chứng ngoài mẫu", !R?.n ? "chưa có" : `<span class="${cls(R.mean)}">${R.mean >= 0 ? "+" : ""}${nf(R.mean, 0)} bps</span>/lệnh`, R?.n ? `${nf(R.n, 0)} lệnh · thắng ${nf(R.win, 0)}% · t ${nf(R.t, 1)}${isNum(R.ret10) ? ` · 10%/lệnh ≈ ${R.ret10 >= 0 ? "+" : ""}${nf(R.ret10, 0)}%/năm` : ""}` : "walk-forward 6 tháng → 2 tháng"],
          [LVN, liveOn ? `${nlv} lệnh mở` : "tắt", ""],
          ["Sàn thử – đã đóng", st.n ? `<span class="${cls(st.pnl)}">${usd2s(st.pnl)}</span>` : "chưa có", st.n ? `${nf(st.n, 0)} lệnh · thắng ${nf(st.win / st.n * 100, 0)}%` : "chờ tín hiệu"],
          ["Sàn thử – đang mở", `${pos.length} lệnh`, pos.length ? `<span class="${cls(op)}">${usd2s(op)}</span>` : ""]],
        pp: { n: st.n || 0, pnl: st.pnl || 0 },
        res: st.n || pos.length ? `<b class="${cls(tot)}">${sg(tot)}</b> <small class="faint">USDT · ${st.n || 0} đóng · ${pos.length} mở</small>` : `<span class="faint">chưa có lệnh</span>`,
        params: P, rule: `<p>${RULE[k]}</p><p>Mức chuẩn = tham số walk-forward chọn trên 6 tháng gần nhất. Kiểm chứng: <code>research/quant6a.py</code> (nến 1 giờ 01/2022 → nay, 100 coin/tháng theo khối lượng tháng trước, kể cả coin đã huỷ niêm yết) và <code>research/quant6b.py</code> (nến 5 phút + Open Interest ~16 tháng). Chỉ dùng nến đã đóng, vào ở giá mở nến kế tiếp; phí + chênh lệch + trượt 14–19 bps mỗi vòng (cặp coin: cả 2 chân). Đổi thông số khác chuẩn = kết quả kiểm chứng không còn áp dụng.</p>` };
    };
    // ⭐ 2 phương pháp chính (Bắt râu sập, Lướt giây) – cùng thanh 2 cần gạt; bấm tên mở trang riêng của nó
    const mainM = (k) => {
      const H = k === "hook", B = H ? bh : bsec, n = B?.n || 0, pend = H ? Object.keys(HK).length : 0, open = H ? posH.length : posS.length, nlv = H ? (LV?.ev || []).length : 0;
      const paperOn = H ? C.hk_on !== false : C.sec_on !== false, liveOn = !!C.lv_on && (H ? C.lv_hk !== false : !!C.lq_sec);
      return { main: 1, sc: "main", k, ico: H ? "🪝" : "⚡", name: H ? "Bắt râu sập" : "Lướt giây", grp: "main", params: [],
        short: H ? "Cú sập/vọt ≥ 3%/phút → chờ khớp ở râu nến, giữ ≤ 60 phút" : "Đọc sổ lệnh từng giây, vào–ra trong vài giây tới vài phút",
        vs: H ? ["ok", "+81 bps", "Kiểm chứng 01/2025–09/2026 (danh mục thật, thoát đuổi 150/100): ~3,7 lệnh/ngày · TB +81 bps/lệnh · thắng 88% · tổng +61% · sụt tối đa 5%"]
          : [n ? (B.net > 0 ? "mid" : "bad") : "na", n ? `${B.bps / n >= 0 ? "+" : ""}${nf(B.bps / n, 0)} bps` : "—", n ? `Sàn thử: ${n} lệnh · thắng ${nf(B.win / n * 100, 0)}% · ${usd2s(B.net)} – chưa có kiểm chứng trên dữ liệu quá khứ` : "chưa có lệnh"],
        paper: { on: paperOn }, live: { on: liveOn, note: H ? "" : "đi theo lệnh sàn thử · chưa có lợi thế" },
        tot: B?.net || 0, nOpen: open + pend, nlv, edge: H, pp: { n, pnl: B?.net || 0 } };
    };
    // ---------- 🔬 phòng thử nghiệm (research/lab.py): phương pháp nào kiểm chứng CẢ GIAI ĐOẠN có lời là tự có 2 công tắc ở đây – không viết thêm mã cho từng phương pháp (Jason 27/11/2026)
    // danh mục mục tiêu mỗi ngày: lab_targets.json → máy chủ riêng (worker/labx.js sàn thử · scalper/live.mjs tiền thật). Cấu hình: C.lx[id] = { paper, live, sz, lsz }
    const LXS = X.lx || null, LXD = LXS?.DEF || { sz: 10, lsz: 100 }, LXRES = new Set(["hook", "sec", "pump", "list", ...QK]);
    const lxPc = (v, d = 1) => (!isNum(v) ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v), d)}%`);
    const lxEst = (m) => {      // ước tính tiền thật: số lệnh × cỡ (không nhỏ hơn mức tối thiểu của sàn) so với số dư và 🛡️ giới hạn an toàn
      const bal = +lvSt.bal || 0, lev = Math.max(1, +C.lv_lev || 2), n = m.tgN, lim = LV?.risk?.lim || { margin: 0.8, notional: 2, worst: 0.35 }; if (!(bal > 0) || !n) return null;
      const each = Math.max(5.5, bal * m.lsz / 100 * (m.tgG || 1) / n), N = each * n, cap = bal * Math.min(lim.notional, lim.margin * lev, lim.worst / 0.2);
      return { bal, lev, n, each, N, cap, fit: Math.max(0, Math.floor(cap / each)), x: N / bal };
    };
    const lxM = (L) => {
      const k = L.id, c = C.lx?.[k] || {}, B = LXS?.m?.[k] || null, st = B?.st || { n: 0, pnl: 0 }, pos = B?.pos || [], open = B?.upnl || 0, A = L.per?.all || {}, b = L.bt || {}, tg = B?.tg || null;
      const nlv = lvOpen.filter((p) => p.lab === k).length, reArm = !!c.live && LXS?.ARM > 0 && !(+c.lvAt >= LXS.ARM) && !nlv;      // 💰 bật từ trước 15/12 (máy chủ khi đó không đọc được danh mục → chưa từng vào lệnh) → coi như CHƯA bật, gạt lại để xác nhận
      const paperOn = !!c.paper, lvOn = !!c.live && !reArm, srvOld = !LXS || (!LXS.ARM && !!LXS.err), okNow = A.ret > 0, sz = +c.sz || LXD.sz, lsz = +c.lsz || LXD.lsz, lxErr = LXS?.err && !LXS.day ? String(LXS.err) : "";
      const stS = LAB_ST[L.status] || LAB_ST.fail, tot = (st.pnl || 0) + open, from = (LABD.start || "2023").slice(0, 4), wmin = nf((LXS?.WMIN || 0.03) * 100, 0);
      const P = [{ g: "🧪 Sàn thử", f: "sz", type: "n", label: "Vốn cho danh mục này", unit: "% tài sản", dp: 0, def: LXD.sz, desc: "tổng vị thế ảo = chừng này % tài sản sàn thử (x1, không đòn bẩy)", tip: "1–50% · mỗi phương pháp một phần riêng" },
        { g: "💰 Binance", f: "lsz", type: "n", label: "Tổng vị thế mục tiêu", unit: "% số dư", dp: 0, def: LXD.lsz, desc: "100% = đúng 1× số dư như kiểm chứng · mã nào ra lệnh nhỏ hơn mức tối thiểu của sàn thì nâng lên mức tối thiểu", tip: "10–300% · trên 100% là thêm đòn bẩy" }];
      P.forEach((p) => (p.sc = "lx", p.k = k));
      const side = (sd) => pos.filter((p) => p.side === sd).map((p) => `${esc(p.sym.replace(/USDT$/, ""))} <small class="${cls(p.upnl)}">${sg(p.pct || 0, 1)}%</small>`).join(" · ");
      const extra = pos.length ? `<div class="lm-lx"><p><b class="up">Long ${pos.filter((p) => p.side > 0).length}</b> ${side(1) || "—"}</p><p><b class="down">Short ${pos.filter((p) => p.side < 0).length}</b> ${side(-1) || "—"}</p><small class="faint">Danh mục sàn thử ngày ${esc(B.id || "")} · % = lời/lỗ từng mã từ lúc vào</small></div>` : "";
      const tgS = lxErr ? `máy chủ riêng chưa đọc được danh mục (${esc(lxErr)}) – cần cập nhật máy chủ riêng; phương pháp này CHƯA chạy` : srvOld ? "máy chủ riêng chưa có bản này" : !tg ? "phòng thử nghiệm chưa công bố" : tg.stale ? "quá 4 ngày chưa có danh mục mới" : `ngày ${esc(LXS.day || "")} · số liệu tới ${esc(LXS.asof || "")}`;
      const M = { sc: "lx", k, lab: L, ico: "🗂", name: L.name, kind: "🗂 Danh mục theo ngày · đổi lúc 7g30", grp: "lx", wkM: Object.fromEntries(L.wk || []), lsz, wmin, lxLoss: lxPc(A.ret, 0), lxYr: lxPc(b.yr, 0), tgN: tg?.nl || 0, tgAll: tg?.n || 0, tgG: tg?.gross || 0, okNow,
        verdict: `<span class="pill ${stS[0] === "ok" ? "buy" : stS[0] === "warn" ? "warn" : ""}">${stS[1]}</span>${okNow ? "" : `<span class="pill sell">hết lời trong kiểm chứng</span>`}`,
        what: `${esc(L.desc || "")}${L.warn ? `<span class="lm-lxw">🔎 ${esc(L.warn)}</span>` : ""}`, short: esc(L.hold || ""),
        paper: { on: paperOn, srvOld, attr: `data-lbt="paper|${k}"`, note: srvOld ? "chờ máy chủ riêng cập nhật bản mới" : `tiền ảo · ${nf(sz, 0)}% tài sản sàn thử · theo đúng danh mục phòng thử nghiệm công bố mỗi ngày` },
        live: { on: lvOn, reArm, srvOld, attr: `data-lbt="live|${k}"`, risk: `kiểm chứng từng sụt ${nf(b.dd || 0, 0)}% ở 1× vốn`,
          // Jason 01/12/2026 "mở ra đi": tiền thật bật được cả khi kiểm chứng cả giai đoạn lỗ – bảng xác nhận cảnh báo đỏ + giữ nút 3 giây; lưu cờ any để máy chủ không tự đóng vì "không còn lời"
          note: reArm ? "⚠️ từng bật trước 15/12 nhưng chưa bao giờ vào lệnh (máy chủ khi đó không đọc được danh mục) – gạt lại để xác nhận" : srvOld && lvOn ? "chờ máy chủ riêng cập nhật bản mới – CHƯA chạy" : !okNow && !lvOn ? `kiểm chứng từ ${from} lỗ ${lxPc(A.ret, 0)} – bật là anh tự chịu rủi ro` : lvOn ? `${nf(lsz, 0)}% số dư · ${nlv} vị thế đang giữ · cắt lỗ −20% đặt sẵn trên sàn` : "lệnh thị trường · cỡ nhỏ nhất sàn cho phép · ký quỹ cô lập · cắt lỗ −20% trên sàn" },
        mech: `Hai công tắc chạy <b>riêng</b>: sàn thử giữ danh mục bằng tiền ảo, tiền thật giữ cùng danh mục trên Binance (chỉ mã có tỉ trọng ≥ ${wmin}%). Mỗi ngày có danh mục mới: mã rời danh mục thì đóng, mã mới thì mở; mã mà anh hoặc kiểu chơi khác của bot đang giữ thì bỏ qua. <b>Tắt công tắc = đóng hết vị thế</b> của phương pháp này. Phương pháp hết lời trong kiểm chứng, hoặc quá 4 ngày không có danh mục mới → bot tự đóng vị thế thật.`,
        ver: `<b class="${cls(b.yr)}">${lxPc(b.yr, 0)}</b>/năm`, vs: [stS[0] === "ok" ? "ok" : okNow ? "warn" : "bad", `${lxPc(b.yr, 0)}/năm`, `Kiểm chứng từ ${from}: ${lxPc(A.ret, 0)} · TB ${lxPc(b.day, 3)}/ngày · Sharpe ${nf(b.sharpe || 0, 2)} · sụt tối đa ${nf(b.dd || 0, 0)}% (1× vốn, sau phí)`], tot, nOpen: pos.length, nlv,
        stats: [[`Kiểm chứng từ ${from}`, `<span class="${cls(b.yr)}">${lxPc(b.yr, 0)}/năm</span>`, `TB ${lxPc(b.day, 3)}/ngày · Sharpe ${nf(b.sharpe || 0, 2)} · sụt tối đa ${nf(b.dd || 0, 0)}% · 1× vốn, sau phí`],
          ["Gần đây", `<span class="${cls(L.per?.y1?.ret)}">${lxPc(L.per?.y1?.ret, 0)}</span> 1 năm`, `1 quý ${lxPc(L.per?.q1?.ret)} · 1 tháng ${lxPc(L.per?.m1?.ret)} · 1 tuần ${lxPc(L.per?.w1?.ret)}`],
          [C.lv_env === "live" ? "Binance thật" : "Binance Demo", lvOn ? `${nlv} vị thế` : "tắt", lvOn ? `${nf(lsz, 0)}% số dư` : ""],
          ["Sàn thử – đã đóng", st.n ? `<span class="${cls(st.pnl)}">${usd2s(st.pnl)}</span>` : "chưa có", st.n ? `${st.n} lượt đóng mã · phí ${usd2(st.fee || 0)} · funding ${usd2s(st.fund || 0)}` : paperOn ? "chờ đổi danh mục" : "đang tắt"],
          ["Sàn thử – đang giữ", `${pos.length} mã`, pos.length ? `<span class="${cls(open)}">${usd2s(open)}</span> · ${usd2(B.gross || 0)} vị thế` : ""],
          ["Danh mục mục tiêu", tg ? `${tg.n} mã` : "—", tg && !tg.stale && tg.nl < tg.n ? `${tgS} · tiền thật chỉ vào ${tg.nl} mã ≥ ${wmin}%` : tgS]],
        pp: { n: st.n || 0, pnl: st.pnl || 0 }, extra,
        res: st.n || pos.length ? `<b class="${cls(tot)}">${sg(tot)}</b> <small class="faint">USDT · ${pos.length} mã đang giữ</small>` : `<span class="faint">chưa có lệnh</span>`,
        params: P, rule: `<p>${esc(L.desc || "")}</p><p><b>Cách bot đánh:</b> phòng thử nghiệm chấm lại mỗi ngày bằng số liệu tới hết hôm trước và công bố tỉ trọng từng mã cho ngày kế tiếp; máy chủ riêng đọc 10 phút/lần. Kiểm chứng giả định vào đúng giá mở cửa 00:00 UTC – bot vào trễ vài giờ (chờ Binance công bố số liệu ngày) nên kết quả thật sẽ lệch so với kiểm chứng.</p>
          <p><b>Kiểm chứng từ ${from}</b> (1× vốn, đã trừ phí + trượt giá + funding): ${lxPc(A.ret, 0)}, TB ${lxPc(b.day, 3)}/ngày, Sharpe ${nf(b.sharpe || 0, 2)}, sụt tối đa ${nf(b.dd || 0, 0)}%, ngày tệ nhất ${lxPc(b.worst, 1)}. Từng năm: ${Object.entries(b.by || {}).map(([y, v]) => `${y} ${lxPc(v, 0)}`).join(" · ")}.</p>
          ${(L.why || []).length ? `<p><b>Cổng kiểm chưa đạt:</b></p><ul>${L.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}${L.warn ? `<p>🔎 ${esc(L.warn)}</p>` : ""}
          <p><button type="button" class="btn sm" data-lxgo="${esc(k)}">Xem thẻ kiểm chứng đầy đủ →</button></p>` };
      M.est = lxEst(M); return M;
    };
    // danh sách chính: phương pháp có lời (đủ 2 công tắc) + phương pháp đã loại nhưng có danh mục hằng ngày (chỉ sàn thử – Jason 27/11/2026: "không thấy cần gạt đâu") – xếp sau cùng
    const LXL = (LABD?.methods || []).filter((L) => L.per?.all && !LXRES.has(L.id) && (L.per.all.ret > 0 || L.trade || C.lx?.[L.id]?.paper || C.lx?.[L.id]?.live || LXS?.m?.[L.id]?.n))
      .sort((a, b) => (b.per.all.ret > 0) - (a.per.all.ret > 0));
    const ML = [mainM("hook"), mainM("sec"), ...(QX ? QK.map(qM) : []), ...(SWX ? ["pump", "list"].map(swM) : []), ...LXL.map(lxM)], MM = Object.fromEntries(ML.map((m) => [m.k, m]));
    // 🧪 Jason 27/11/2026: phương pháp ĐÃ LOẠI (kiểm chứng cả giai đoạn lỗ) vẫn có công tắc SÀN THỬ trên thẻ kiểm chứng – tiền ảo, để theo dõi thực tế từ hôm nay;
    //    tiền thật vẫn khoá tới khi kiểm chứng cả giai đoạn có lời. Chỉ phương pháp có công bố danh mục hằng ngày (trade) mới có công tắc; bật sàn thử là vào danh sách chính.
    for (const L of (LABD?.methods || []).filter((L) => L.per?.all && L.trade && !LXRES.has(L.id) && !MM[L.id])) MM[L.id] = lxM(L);
    LB = { ML, MM };
    const nchgOf = (m) => m.params.filter((p) => String(p.top ? (C[p.f] ?? p.def) : lmV(p, p.def)) !== String(p.def)).length;
    // ---------- DANH SÁCH 1 CỘT: mỗi kiểu chơi = 1 thanh; cuối thanh chia 2 khúc = 2 cần gạt (💰 tiền thật | 🧪 sàn thử – quy ước toàn trang: THẬT luôn bên trái, Jason 04/12/2026)
    // máy tính: 1 dòng (tên · kiểm chứng · 💰 · 🧪 thẳng cột) · điện thoại: tên ở trên, 2 cần gạt chia đôi ở dưới
    const NM = { ou: "Cặp coin O-U", rsi2: "RSI(2) Connors", fund: "Funding âm → Long", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý", pump: "Short coin vừa bơm", list: "Short coin mới niêm yết" }, nmOf = (m) => NM[m.k] || m.name;
    const pOn = ML.filter((m) => m.paper.on), lOn = ML.filter((m) => m.live.on), pSum = pOn.reduce((a, m) => a + m.tot, 0), lvN = lOn.reduce((a, m) => a + (m.nlv || 0), 0);
    const szB = (v) => `<button type="button" data-qsz="${v}" class="${+C.lq_sz === v ? "on" : ""}">${v}%</button>`, mxB = (v) => `<button type="button" data-qmx="${v}" class="${+C.lq_max === v ? "on" : ""}">${v}</button>`;
    const ctx = QX ? `<div class="sc-cnt lb-ctx">${QX.reg ? `<span>Thị trường (HMM BTC): <b>${QX.reg.p > 0.7 ? "đi ngang" : "có xu hướng"}</b> · p ${nf(QX.reg.p * 100, 0)}%</span>` : ""}${QX.pairs ? `<span>Cặp tháng ${esc(QX.pairs.m || "")}: <b>${QX.pairs.L.length}</b>${QX.pairs.L.length ? ` – ${QX.pairs.L.slice(0, 5).map((q) => esc(q.id.replace(/USDT/g, ""))).join(", ")}${QX.pairs.L.length > 5 ? "…" : ""}` : ""}</span>` : ""}${QX.orb?.L?.length ? `<span>ORB ${esc(QX.orb.day)}: ${QX.orb.L.length} coin chờ phá vỡ</span>` : ""}${isNum(QX.uni) ? `<span>${nf(QX.uni, 0)} coin đang quét</span>` : ""}${SWX?.at ? `<span>giá & funding ${hms(SWX.at)}</span>` : ""}</div>` : "";
    const oldSrv = (QX && !QX.QLIM) || (SWX && !SWX.LIM);
    const LVT = C.lv_env === "live" ? "Binance thật" : "Binance Demo", LVI = C.lv_env === "live" ? "💰" : "🟡";
    const segV = (m, w) => {
      const P = w === "paper", on = P ? m.paper.on : m.live.on, none = !P && m.live.none, lock = !P && !none && !C.lv_on;
      const val = P ? (on ? (m.paper.srvOld ? "chờ máy chủ" : m.nOpen || m.tot ? `<b class="${cls(m.tot)}">${sg(m.tot)}</b>${m.nOpen ? ` · ${m.nOpen} mở` : ""}` : m.sc === "lx" ? "chờ danh mục" : "chờ tín hiệu") : m.nOpen || m.tot ? bi(`đã ${sg(m.tot)}`, `total ${sg(m.tot)}`) : "đang tắt")
        : none ? (m.live.noneT || "không hỗ trợ") : lock ? "chưa bật Binance" : on ? (m.live.srvOld ? "chờ máy chủ" : m.nlv ? `<b>${m.nlv}</b> lệnh mở` : m.sc === "lx" ? "chờ danh mục" : "chờ tín hiệu") : m.live.reArm ? "gạt lại để xác nhận" : "đang tắt";
      const tip = !P && m.live.reArm ? `${m.name}: từng bật trước 15/12 nhưng chưa bao giờ vào lệnh (máy chủ khi đó không đọc được danh mục) – gạt lại để xác nhận` : on && (P ? m.paper.srvOld : m.live.srvOld) ? `${m.name}: đã bật nhưng máy chủ riêng chưa có bản mới – cập nhật máy chủ thì mới có lệnh` : none ? m.live.none : lock ? "Tài khoản Binance của bot đang tắt – bật ở ⚙️ Thiết lập → 💵 trước" : `${on ? "Tắt" : "Bật"} ${m.name} trên ${P ? "sàn thử" : LVT === "Binance Demo" ? "Binance Demo" : "tiền thật"}`;
      return { P, on, none, lock, val, tip };
    };
    const seg = (m, w) => { const { P, on, none, lock, val, tip } = segV(m, w);
      return `<button type="button" class="lb-seg ${P ? "p" : "l"}${on ? " on" : ""}${none || lock ? " dis" : ""}" ${none ? "disabled" : `data-lbt="${w}|${m.k}"`} role="switch" aria-checked="${on}" aria-label="${esc(`${m.name} – ${P ? "Sàn thử" : LVT}: ${String(val).replace(/<[^>]+>/g, "")}`)}" title="${esc(tip)}">
        <i class="lb-sw" aria-hidden="true"></i><span class="lb-st"><b>${P ? "Sàn thử" : LVT}</b><small>${val}</small></span></button>`;
    };
    // 📱 điện thoại: hàng chỉ còn tên + 2 cần gạt → trạng thái ĐÁNG NÓI (có lệnh mở / đã có lời lỗ / đang chờ máy chủ / cần gạt lại) xuống 1 dòng nhỏ dưới tên; "chờ tín hiệu", "đang tắt" thì bỏ
    const msOf = (m) => { const a = segV(m, "live"), b = segV(m, "paper"), out = [];
      if (!a.none && ((a.on && (a.lock || m.live.srvOld || m.nlv)) || m.live.reArm)) out.push(`${LVI} ${a.val}`);
      if (b.on && (m.paper.srvOld || m.nOpen || m.tot)) out.push(`🧪 ${b.val}`);
      return out.join(" · "); };
    // 📅 KIỂM CHỨNG THEO TUẦN: 6 lần chạy gần nhất, cột phải = mới nhất; bấm 1 ô → cấu hình, các mã đã chạy
    const VR = (VFY?.runs || []).slice(-6), dmS = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
    const vfV = (c) => (c.u === "%" ? `${c.mean > 0 ? "+" : ""}${nf(c.mean, Math.abs(c.mean) >= 10 ? 0 : 1)}%` : `${c.mean > 0 ? "+" : ""}${nf(c.mean, 0)}`);
    const vfCell = (m, r) => { const c = r.m?.[m.k], wk = `${dmS(r.wk)}–${dmS(r.to)}`;
      if (m.sc === "lx") { const v = m.wkM[r.wk]; return !isNum(v) ? `<button type="button" class="vf-c na" data-lxgo="${esc(m.k)}" title="${esc(`Tuần ${wk}: chưa có số`)}">·</button>` : `<button type="button" class="vf-c ${v > 0 ? "up" : v < 0 ? "down" : ""}" data-lxgo="${esc(m.k)}" title="${esc(`Tuần ${wk}: ${lxPc(v, 2)} trên vốn (1× vốn, sau phí) – bấm xem thẻ kiểm chứng`)}">${v > 0 ? "+" : ""}${nf(v, Math.abs(v) >= 10 ? 0 : 1)}%</button>`; }
      if (!c || c.na) return `<button type="button" class="vf-c na" data-vfy="${m.k}|${r.wk}" title="${esc(`Tuần ${wk}: ${c?.na || "chưa có kiểm chứng cho kiểu chơi này"}`)}">·</button>`;
      if (!c.n) return `<button type="button" class="vf-c z${c.pend ? " pend" : ""}" data-vfy="${m.k}|${r.wk}" title="${esc(`Tuần ${wk}: ${c.pend ? "chưa đủ dữ liệu" : "không có lệnh nào"}`)}">${c.pend ? "…" : "0"}</button>`;
      return `<button type="button" class="vf-c ${c.mean > 0 ? "up" : c.mean < 0 ? "down" : ""}${r.bf ? " vbf" : ""}${c.pend ? " pend" : ""}" data-vfy="${m.k}|${r.wk}" title="${esc(`Tuần ${wk}: ${c.n} lệnh · TB ${vfV(c)}${c.u === "bps" ? " bps" : ""}/lệnh · thắng ${c.win}%${r.bf ? " · chạy bù" : ""}`)}">${vfV(c)}</button>`; };
    const row = (m) => { const n = nchgOf(m); return `<div class="lb-r${m.paper.on || m.live.on ? " on" : ""}" data-lbk="${m.k}">
        <button type="button" class="lb-nm" ${m.main ? `data-scpm="${m.k}" title="Mở trang ${esc(m.name)}"` : `data-lbopen="${m.k}" title="${esc(`${nmOf(m)} – bấm xem chi tiết & chỉnh thông số`)}"`}><i class="lb-vd ${m.vs[0]}" title="${esc(m.vs[2])}"></i><span class="lb-ic">${m.ico}</span>
          <span class="lb-tx"><b>${esc(nmOf(m))}${n ? ` <span class="lb-chg" title="${n} thông số khác chuẩn">⚙️${n}</span>` : ""}${m.live.on && m.vs[0] === "bad" ? ` <span class="lb-bad" title="${esc(bi("Đang chạy tiền thật nhưng kiểm chứng lỗ – nên tắt", "Real money on but it lost in testing – consider turning it off"))}">⚠️ ${bi("tiền thật · kiểm chứng lỗ", "real money · lost in testing")}</span>` : ""}</b><small class="lb-ds"><span class="lb-vm">${m.vs[1]} · </span>${m.short}</small>${((t) => (t ? `<small class="lb-ms">${t}</small>` : ""))(msOf(m))}</span><span class="lb-go" aria-hidden="true">›</span></button>
        ${VR.length ? `<span class="lb-ver vf">${VR.map((r) => vfCell(m, r)).join("")}</span>` : `<span class="lb-ver" title="${esc(m.vs[2])}">${m.vs[1]}</span>`}${seg(m, "live")}${seg(m, "paper")}</div>`; };
    // 🗂️ SẮP XẾP (Jason 15/12/2026): nhóm ĐANG BẬT lên đầu, CHƯA BẬT xuống dưới; trong mỗi nhóm vẫn chia theo LOẠI của phương pháp (chính · định lượng · giữ nhiều ngày · phòng thử nghiệm).
    //    Đang bật: phương pháp có tiền thật xếp trước. Mỗi nhóm thu gọn được (nhớ lựa chọn). Tên tài khoản không lặp ở từng hàng – nằm ở tiêu đề cột của từng nhóm loại.
    const GRN = [["main", "Phương pháp chính", "Main methods"], ["q", "Định lượng", "Quant"], ["sw", "Giữ nhiều ngày", "Multi-day"], ["lx", "Danh mục theo ngày", "Daily portfolios"]];
    const isOn = (m) => !!(m.paper.on || m.live.on), LBC = (window.__lbClp ||= lsGet("lbclp", {}) || {});
    const gcap = `<span class="lb-gv">${bi("tuần này", "this wk")}</span><span class="lb-gc l" title="${esc(LVT)}"><i class="gc-i">${LVI}</i><span class="gc-t">${LVT}</span></span><span class="lb-gc p" title="Sàn thử"><i class="gc-i">🧪</i><span class="gc-t">Sàn thử</span></span>`;
    // 🗑️ Jason 18/12/2026: phương pháp KIỂM CHỨNG LỖ (chấm đỏ) mà chưa bật → nhóm "Loại" riêng cuối danh sách, thu gọn sẵn (vẫn mở ra bật được)
    const isBad = (m) => m.vs?.[0] === "bad";
    const SG = [["on", bi("Đang bật", "On"), ML.filter(isOn)], ["off", bi("Chưa bật", "Off"), ML.filter((m) => !isOn(m) && !isBad(m))], ["bad", bi("Loại – kiểm chứng lỗ", "Rejected – lost in testing"), ML.filter((m) => !isOn(m) && isBad(m))]].filter(([, , L]) => L.length).map(([sk, st, L], si) => {      /* "rep": tiêu đề cột lặp lại (ngay dưới hàng tiêu đề chung, hoặc nhóm loại thứ 2 trở đi) → máy tính ẩn chữ, điện thoại vẫn hiện biểu tượng */
      const subs = GRN.map(([g, t, te]) => [bi(t, te), L.filter((m) => m.grp === g).sort((a, b) => (sk === "on" ? (b.live.on ? 1 : 0) - (a.live.on ? 1 : 0) : 0))]).filter(([, R]) => R.length), clp = sk === "bad" ? LBC.bad !== false : !!LBC[sk];
      return `<div class="lb-sg ${sk === "bad" ? "off bad" : sk}" data-lbg="${sk}"${clp ? " data-clp" : ""}><div class="lb-sh" data-lbclpb="${sk}"><b>${st}</b><small>${L.length}</small>${sk === "on" ? `<span class="lb-shn"><span>${LVI} ${lOn.length}${lvN ? ` · ${lvN} ${bi("lệnh mở", "open")}` : ""}</span><span>🧪 ${pOn.length}${pOn.length ? ` · <b class="${cls(pSum)}">${sg(pSum)}</b>` : ""}</span></span>` : ""}<button type="button" class="btn sm lb-clp" data-lbclp="${sk}" aria-expanded="${!clp}">${clp ? bi("Mở ra", "Show") : bi("Thu gọn", "Hide")}</button></div>
        ${subs.map(([t, R], i) => `<div class="lb-gh${i || si === 0 ? " rep" : ""}"><span class="lb-gn">${t} <small>${R.length}</small></span>${gcap}</div>${R.map(row).join("")}`).join("")}</div>`; });
    lxSeg = (id) => (MM[id]?.sc === "lx" ? `<div class="lb2-sw">${seg(MM[id], "live")}${seg(MM[id], "paper")}</div>` : "");
    const board = `<div class="lbx v3${VR.length ? " vf" : ""}" id="lb">
        <div class="lb-hr"><span>Kiểu chơi <small>${ML.length}</small></span>${VR.length ? `<span class="lb-ver vf" title="Kiểm chứng lại mỗi tuần bằng luật & tham số đang chạy, chỉ dùng số liệu có tại thời điểm vào lệnh. Số = lời TB mỗi lệnh sau phí (bps; Short nhiều ngày: %; 🗂 danh mục theo ngày: % trên vốn cả tuần). Cột phải là tuần gần nhất. Bấm 1 ô để xem cấu hình và các mã.">${VR.map((r, i) => `<i class="${i === VR.length - 1 ? "now" : ""}">${dmS(r.wk)}</i>`).join("")}</span>` : `<span class="lb-ver">Kiểm chứng</span>`}
          <span class="lb-hs l">${C.lv_on ? `<i class="lb-hi">${LVI}</i><span class="lb-hn">${LVT}</span>` : `<button type="button" class="lb-lockb" data-sctab="set" title="Tài khoản Binance của bot đang tắt – bấm để bật ở Thiết lập">🔒 ${bi("Bật", "Enable")} ${LVT}</button>`}</span>
          <span class="lb-hs p"><i class="lb-hi">🧪</i><span class="lb-hn">Sàn thử</span></span></div>
        ${SG.join("")}
      </div>
      <div class="lb-foot"><span>Gạt <b>${LVI}</b> để đánh trên Binance (luôn hỏi xác nhận) · gạt <b>🧪</b> để đánh tiền ảo · bấm tên để xem kết quả & chỉnh thông số</span>${QX ? `<span class="lb-cfg"><b>📐 Cỡ lệnh thật:</b><span class="bseg sc-seg">${[2, 3, 5, 10].map(szB).join("")}</span><b>tối đa</b><span class="bseg sc-seg">${[1, 2, 3].map(mxB).join("")}</span><small>/ kiểu</small></span>` : ""}</div>`;
    const drawer = `<div class="lb-dr" id="lbDr" hidden><div class="lb-dr-bg" data-lbclose></div><aside class="lb-dr-p" role="dialog" aria-modal="true" aria-label="Chi tiết phương pháp"><div class="lb-dr-h" aria-hidden="true"><i></i></div><button type="button" class="lb-dr-x" data-lbclose aria-label="Đóng">✕</button>${ML.filter((m) => !m.main).map((m) => `<div class="lb-dr-c" data-lbdr="${m.k}" hidden>${lmCard(m)}</div>`).join("")}</aside></div>`;
    // ---------- bảng lệnh (mọi phương pháp thử nghiệm)
    const lft = (t) => { const s = (Date.parse(t + "Z") - Date.now()) / 1000; return s <= 0 ? "sắp đóng" : s > 86400 ? `${Math.floor(s / 86400)} ngày ${Math.floor((s % 86400) / 3600)} giờ` : `${Math.floor(s / 3600)} giờ ${Math.floor((s % 3600) / 60)} phút`; };
    const lg = (L) => L.map((x) => `<span class="${x.side > 0 ? "up" : "down"}">${x.side > 0 ? "Long" : "Short"}</span> <b>${esc(x.sym.replace(/USDT$/, ""))}</b> ${px(x.e ?? x.ap)}${x.m ? ` → ${px(x.m)}` : ""}`).join("<br>");
    const OP = [...(QX ? QK.flatMap((k) => (QX[k]?.pos || []).map((p) => ({ ...p, k, q1: 1 }))) : []), ...(SWX ? ["list", "pump"].flatMap((k) => (SWX[k]?.pos || []).map((p) => ({ ...p, k, legs: [{ sym: p.sym, side: -1, e: p.e, m: p.m }], exp: p.t1 }))) : [])];
    const posT = OP.length ? `<div class="tw"><table class="rs sc-qpos keep"><thead><tr><th class="l">Kiểu chơi</th><th class="l">Lệnh</th><th>Lời/lỗ</th><th class="l">Vào lúc · đóng chậm nhất</th><th class="l">Lý do</th><th>Thao tác</th></tr></thead><tbody>${OP.map((p) => `<tr><td class="l">${MM[p.k]?.ico || XICO[p.k] || ""} ${esc(MM[p.k]?.name || XNM[p.k] || p.k)}</td><td class="l">${lg(p.legs)}${p.sl ? `<br><small class="faint">cắt ${px(p.sl)}</small>` : ""}${p.tp ? `<small class="faint"> · chốt ${px(p.tp)}</small>` : ""}</td>
        ${(() => { const u = xNet(p, "paper"), pc = p.N ? u / p.N * 100 : p.pct; return `<td class="${cls(pc)}"><b>${sg(pc, 2)}%</b><br><small>${sg(u)} USDT</small></td>`; })()}<td class="l"><small>${dt(p.t0 + "Z")}<br>→ ${p.q1 ? dt(p.exp + "Z") : `còn ${lft(p.exp)}`}</small></td><td class="l"><small>${esc(p.why || "")}</small></td>
        <td>${p.q1 ? mxRow(`q:${p.k}:${p.id}`, `${MM[p.k]?.name} ${p.legs.map((x) => x.sym.replace(/USDT$/, "")).join("/")} (sàn thử)`, false, null) : mxRow(`sw:${p.k}:${p.id}`, `Short ${p.sym.replace(/USDT$/, "")} (thử nghiệm)`, false, { e: p.e, q: p.q, sd: -1, f0: p.fee || 0, fr: 0.15, fund: p.fund || 0, m: p.m, sl: 0, paper: 1, long: 1 })}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Chưa có lệnh đang mở trên sàn thử.</p>`;
    const lvT = lvOpen.length ? `<div class="tw"><table class="rs sc-qpos keep"><thead><tr><th class="l">Kiểu chơi</th><th class="l">Lệnh trên Binance</th><th>Lời/lỗ</th><th class="l">Vào lúc</th><th>Thao tác</th></tr></thead><tbody>${lvOpen.map((p) => `<tr><td class="l">${XICO[p.k] || ""} ${esc(XNM[p.k] || p.name)}</td><td class="l">${lg(p.legs)}${p.legs.some((x) => x.stop) ? `<br><small class="faint">cắt lỗ trên sàn ${p.legs.map((x) => px(x.stop)).join(" / ")}</small>` : ""}</td>
        ${(() => { const u = xNet(p, "live"); return `<td class="${cls(u)}"><b>${sg(u)}</b> USDT</td>`; })()}<td class="l"><small>${dt(p.t0 + "Z")}</small></td><td>${mxRow(`lq:${p.id}`, `${p.name} ${p.legs.map((x) => x.sym.replace(/USDT$/, "")).join("/")} (${C.lv_env === "live" ? "Binance thật" : "Binance Demo"})`, true, null)}</td></tr>`).join("")}</tbody></table></div>` : "";
    const hwhy = { TIME: "hết giờ", SL: "cắt lỗ", TP: "chốt lời", X: "tín hiệu thoát", MANUAL: "đóng tay", OFF: "tắt phương pháp", EOD: "hết ngày", EOM: "hết tháng", NOPX: "mất giá", LIQ: "giá ×2 – mất trắng", DELIST: "ngừng giao dịch" };
    const HI = [...(QX ? QK.flatMap((k) => (QX[k]?.hist || []).map((h) => ({ ...h, k }))) : []), ...(SWX ? ["list", "pump"].flatMap((k) => (SWX[k]?.hist || []).map((h) => ({ ...h, k, legs: [{ sym: h.sym, side: -1, e: h.e, x: h.x }] }))) : [])].sort((a, b) => (a.t2 < b.t2 ? 1 : -1)).slice(0, 50);
    const histT = HI.length ? `<div class="tw" style="max-height:380px"><table class="rs keep"><thead><tr><th class="l">Kiểu chơi</th><th class="l">Lệnh</th><th>Lời/lỗ</th><th class="l">Vào → đóng</th><th class="l">Lý do đóng</th></tr></thead><tbody>${HI.map((h) => `<tr><td class="l">${MM[h.k]?.ico || ""} ${esc(MM[h.k]?.name || h.k)}</td><td class="l">${h.legs.map((x) => `<span class="${x.side > 0 ? "up" : "down"}">${x.side > 0 ? "L" : "S"}</span> ${esc(x.sym.replace(/USDT$/, ""))} ${px(x.e)} → ${px(x.x)}`).join("<br>")}</td>
        <td class="${cls(h.pct)}"><b>${sg(h.pct, 2)}%</b><br><small>${sg(h.net)} USDT</small></td><td class="l"><small>${dt(h.t0 + "Z")}<br>→ ${dt(h.t2 + "Z")}</small></td><td class="l"><small>${hwhy[h.why] || esc(h.why)}</small></td></tr>`).join("")}</tbody></table></div>` : "";
    // 📊 LỜI/LỖ TỪNG PHƯƠNG PHÁP (Jason 19/12/2026 "làm riêng 1 trang … biết lời lỗ của từng cách vào lệnh, bật tắt ngay tại trang đó, chỉ riêng cho các phương pháp")
    //    Binance (khoảng đang chọn, sau phí & funding, sổ lệnh) + 🧪 sàn thử (từ khi bật) · không tính ✋ lệnh tay · cần gạt = đúng công tắc của tab Tất cả (data-lbt, luôn hỏi xác nhận tiền thật)
    const perfPage = () => {
      const PFR = LVR.filter((r) => ["1d", "7d", "14d", "30d", "90d", "all"].includes(r[0])), rk = PFR.some((r) => r[0] === window.__lvRng) ? window.__lvRng : PFR.some((r) => r[0] === lsGet("lvrng", "7d")) ? lsGet("lvrng", "7d") : "7d";
      const [a, b] = lvRange(rk), TRa = lvTrAll().filter((r) => r.tm >= a && r.tm <= b), TRm = TRa.filter((r) => ttKey(r) !== "man"), TRh = TRa.filter((r) => ttKey(r) === "man");
      const kOf = (r) => { const k = ttKey(r); return k === "lab" ? r.lab || "_lab" : k === "quant" ? String(r.strat).replace(/^q[_:]/, "") : k; };
      const R = new Map(), get = (k) => R.get(k) || R.set(k, { n: 0, w: 0, v: 0, gw: 0, gl: 0, u: 0, no: 0, lo: null }).get(k);
      for (const r of TRm) { const o = get(kOf(r)), v = +r.pnl || 0; o.n++; o.v += v; if (v > 0) { o.w++; o.gw += v; } else o.gl -= v; if (!o.lo || v < o.lo.pnl) o.lo = r; }
      for (const e of LV?.ev || []) if (e.pos?.q > 0) { const o = get("hook"), u = +botPos(e.sym)?.up; o.no++; if (isNum(u)) o.u += u; }
      for (const p of LV?.swp?.open || []) { const o = get(p.k || "pump"), u = xNet({ ...p, k: p.k || "pump" }, "live"); o.no++; if (isNum(u)) o.u += u; }
      for (const p of LV?.qp?.open || []) { const o = get(p.lab || p.k), u = xNet(p, "live"); o.no++; if (isNum(u)) o.u += u; }
      // 🚩 LỆCH KIỂM CHỨNG 30 NGÀY (Jason 19/12/2026): chỉ gắn cờ để anh quyết – bot KHÔNG tự tắt
      //    🗂 danh mục: lời/lỗ 30 ngày (đã chốt + đang mở) ÷ vốn phương pháp (số dư × % tổng vị thế) so với kiểm chứng: kỳ vọng = lời TB ngày × số ngày chạy, độ lệch = biến động ngày × √ngày
      //    phương pháp khác: lời/lỗ TB mỗi lệnh (% cỡ lệnh) 30 ngày so với chính phương pháp đó trên 🧪 sàn thử (cùng tín hiệu, lịch sử dài hơn): z = (thật − thử) ÷ (độ lệch thử ÷ √n)
      //    z < −2 → 🚩 lệch xấu (≈ 2% khả năng chỉ do xui) · z < −1 → kém hơn · cần ≥ 5 lệnh (danh mục: ≥ 7 ngày)
      const D30 = Date.now() - 30 * 864e5, bal0 = +lvSt.bal || 0;
      const PAP = (typeof jRows === "function" ? jRows(window.__scLed?.data || null, X).filter((r) => r.env === "paper") : []).map((r) => ({ ...r, tm: jT(r.t2) })).filter((r) => isNum(r.tm) && isNum(r.pnl) && r.q > 0 && r.e > 0);
      const allLive = lvTrAll().filter((r) => ttKey(r) !== "man"), first = {}; for (const r of allLive) { const k = kOf(r); if (!(first[k] <= r.tm)) first[k] = r.tm; }
      const DEV = {};
      for (const k of new Set(allLive.map(kOf))) {
        const T30 = allLive.filter((r) => r.tm >= D30 && kOf(r) === k), o = R.get(k);
        if (k === "_lab") continue;
        if (!TT_Q[k] && !!LABD?.methods?.some((m) => m.id === k)) {
          const bt = LABD?.methods?.find((m) => m.id === k)?.bt, cap = bal0 * (+(C.lx?.[k]?.lsz) || 100) / 100, days = Math.min(30, (Date.now() - Math.max(D30, first[k] || Date.now())) / 864e5);
          if (!bt || !(cap > 0) || days < 7 || !isNum(bt.day) || !isNum(bt.vol)) continue;
          const real = (T30.reduce((a, r) => a + (+r.pnl || 0), 0) + (o?.u || 0)) / cap * 100, exp = bt.day * days, sd = bt.vol / Math.sqrt(365) * Math.sqrt(days), z = (real - exp) / sd;
          DEV[k] = { z, txt: bi(`${Math.round(days)} ngày: thật ${real >= 0 ? "+" : ""}${nf(real, 1)}% vốn phương pháp · kiểm chứng kỳ vọng ${exp >= 0 ? "+" : ""}${nf(exp, 1)}% (thường dao động ±${nf(sd, 1)}%)`, `${Math.round(days)}d: real ${nf(real, 1)}% vs backtest ${nf(exp, 1)}% ±${nf(sd, 1)}%`) };
        } else {
          const pc = (r) => (+r.pnl || 0) / (r.q * r.e) * 100, Lv = T30.filter((r) => r.q > 0 && r.e > 0).map(pc);
          let P = PAP.filter((r) => kOf(r) === k && r.tm < D30).map(pc); if (P.length < 30) P = PAP.filter((r) => kOf(r) === k).map(pc);
          if (Lv.length < 5 || P.length < 20) continue;
          const mL = Lv.reduce((a, v) => a + v, 0) / Lv.length, mP = P.reduce((a, v) => a + v, 0) / P.length, sP = Math.sqrt(P.reduce((a, v) => a + (v - mP) ** 2, 0) / (P.length - 1)) || 1e-9, z = (mL - mP) / (sP / Math.sqrt(Lv.length));
          DEV[k] = { z, txt: bi(`${Lv.length} lệnh 30 ngày: TB ${mL >= 0 ? "+" : ""}${nf(mL, 2)}%/lệnh · sàn thử cùng phương pháp ${mP >= 0 ? "+" : ""}${nf(mP, 2)}%/lệnh (${P.length} lệnh)`, `${Lv.length} trades: avg ${nf(mL, 2)}% vs paper ${nf(mP, 2)}% (${P.length})`) };
        }
      }
      const devB = (k) => { const d = DEV[k]; if (!d) return `<span class="faint" title="${esc(bi("Chưa đủ lệnh / ngày chạy để so", "Not enough data"))}">—</span>`;
        const [c, t] = d.z < -2 ? ["bad", bi("🚩 Lệch xấu", "🚩 Off")] : d.z < -1 ? ["warn", bi("Kém hơn", "Weaker")] : ["ok", bi("Trong mức", "In range")];
        return `<span class="pf-dev ${c}" title="${esc(d.txt + " · z " + nf(d.z, 1))}">${t}</span>`; };
      const nm0 = (k) => (k === "_lab" ? `🗂 ${bi("Danh mục – lệnh cũ chưa ghi phương pháp", "Portfolio – older trades, method not recorded")}` : MM[k] ? `${MM[k].ico} ${nmOf(MM[k])}` : ttName({ strat: TT_Q[k] ? "q_" + k : "q_lab", lab: TT_Q[k] ? null : k }, { ic: 1 }));
      const keys = new Set([...ML.filter((m) => m.paper.on || m.live.on || m.pp?.n || m.nOpen).map((m) => m.k), ...R.keys()]);
      const L = [...keys].map((k) => { const m = MM[k] || null, o = R.get(k) || { n: 0, w: 0, v: 0, gw: 0, gl: 0, u: 0, no: 0 }; return { k, m, o, on: !!(m && (m.paper.on || m.live.on)), pv: m ? +m.tot || 0 : 0, pn: m ? (m.pp?.n || 0) : 0, po: m ? m.nOpen || 0 : 0 }; });
      const T = TRm.reduce((s, r) => s + (+r.pnl || 0), 0), U = L.reduce((s, x) => s + x.o.u, 0), NO = L.reduce((s, x) => s + x.o.no, 0), W = TRm.filter((r) => r.pnl > 0).length;
      const GW = L.reduce((s, x) => s + x.o.gw, 0), GL = L.reduce((s, x) => s + x.o.gl, 0), act = L.filter((x) => x.o.n).sort((x, y) => y.o.v - x.o.v), best = act[0], wst = act[act.length - 1];
      const lOn = ML.filter((m) => m.live.on).length, pOn = ML.filter((m) => m.paper.on).length, pTot = ML.filter((m) => m.paper.on).reduce((s, m) => s + (+m.tot || 0), 0);
      const kq = (t, v, c, sub, tip) => `<span${tip ? ` title="${esc(tip)}"` : ""}><i>${t}</i><b class="${c || ""}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</span>`;
      const kp = `<div class="lv-kp">${[
        kq(bi("Đã chốt", "Realised"), sg$(T), cls(T), TRm.length ? `${TRm.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${nf(W / TRm.length * 100, 0)}%` : bi("chưa có lệnh đóng", "no closed trades"), bi("Tổng lời/lỗ các lệnh phương pháp đã đóng trong khoảng đang chọn, sau phí & funding (không tính lệnh tay)", "Closed method trades in range, after fees & funding (manual excluded)")),
        kq(bi("Chưa chốt", "Unrealised"), NO ? sg$(U) : "—", NO ? cls(U) : "", NO ? `${NO} ${bi("vị thế đang mở", "open positions")}` : bi("không có vị thế mở", "no open positions"), bi("Lời/lỗ tạm tính của vị thế phương pháp đang mở trên Binance lúc này", "Open method positions on Binance now")),
        kq(bi("Hệ số lời", "Profit factor"), GL > 0 ? nf(GW / GL, 2) : GW > 0 ? "∞" : "—", GW >= GL ? "up" : "down", `${sg$(GW)} / ${sg$(-GL)}`, bi("Tổng lời lệnh thắng ÷ tổng lỗ lệnh thua; > 1 là có lời", "Gross wins ÷ gross losses")),
        kq(bi("Đang bật", "Switched on"), `${LVI} ${lOn} · 🧪 ${pOn}`, "", pOn ? `${bi("sàn thử", "paper")} <span class="${cls(pTot)}">${sg$(pTot)}</span>` : "", bi("Số phương pháp đang bật trên Binance / sàn thử · số sàn thử = lời/lỗ từ khi bật (gồm lệnh đang mở)", "Methods on per account · paper P/L since switched on"))].join("")}</div>
        ${act.length ? `<div class="lv-kp k3">${kq(bi("Lời nhiều nhất", "Top earner"), sg$(best.o.v), cls(best.o.v), esc(nm0(best.k)))}${kq(bi("Lỗ nhiều nhất", "Biggest drag"), sg$(wst.o.v), cls(wst.o.v), esc(nm0(wst.k)))}${(() => { const w0 = TRm.reduce((m, r) => ((r.pnl || 0) < (m.pnl || 0) ? r : m), TRm[0]); return kq(bi("Lệnh lỗ nặng nhất", "Worst trade"), sg$(w0.pnl || 0), cls(w0.pnl), `${esc(String(w0.k).split(":")[0])} ${w0.side > 0 ? "Long" : "Short"} · ${esc(nm0(kOf(w0)))}`); })()}</div>` : ""}`;
      const mx = Math.max(1e-9, ...act.map((x) => Math.abs(x.o.v)));
      const bars = act.length ? `<div class="dbars lv-mb">${act.map((x) => `<div${x.m ? ` data-pfgo="${esc(x.k)}" role="button" tabindex="0" title="${esc(bi("Bấm để tới hàng của phương pháp này trong bảng", "Jump to this method's row"))}"` : ""}><span><b>${esc(nm0(x.k))}</b> <small class="faint">${x.o.n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${nf(x.o.w / x.o.n * 100, 0)}%</small></span><i><i class="${x.o.v >= 0 ? "up" : "down"}" style="width:${Math.max(2, Math.abs(x.o.v) / mx * 100).toFixed(0)}%"></i></i><b class="${cls(x.o.v)}">${sg$(x.o.v)}</b></div>`).join("")}</div>`
        : empty(bi("Chưa có lệnh phương pháp nào đóng trên Binance trong khoảng này.", "No method trades closed on Binance in this range."));
      const tdv = (v, z) => (z ? `<td class="${cls(v)}">${sg$(v)}</td>` : `<td class="faint">—</td>`);
      const row = (x) => { const o = x.o, m = x.m, sub = [o.n ? `${o.n} ${bi("lệnh", "tr.")} · ${nf(o.w / o.n * 100, 0)}%` : "", o.no ? `${o.no} ${bi("mở", "open")}` : ""].filter(Boolean).join(" · ");
        return `<tr id="pf-${esc(x.k)}" class="${x.on ? "on" : ""}"><td class="l pf-nm">${m ? `<button type="button" class="pf-nb" ${m.main ? `data-scpm="${m.k}"` : `data-lbopen="${m.k}"`} title="${esc(bi("Xem chi tiết & chỉnh thông số", "Details & settings"))}"><i class="lb-vd ${m.vs[0]}" title="${esc(m.vs[2])}"></i>${esc(nm0(x.k))}</button>` : `<span class="pf-nb">${esc(nm0(x.k))}</span>`}${DEV[x.k]?.z < -2 ? `<small class="pf-dvm">🚩 ${bi("lệch xấu so với kiểm chứng", "off vs backtest")}</small>` : ""}${sub ? `<small class="faint pf-sub">${sub}</small>` : ""}${x.pn || x.po ? `<small class="pf-subp">🧪 <span class="${cls(x.pv)}">${sg$(x.pv)}</span></small>` : ""}</td>
          <td class="pf-x">${o.n || "—"}</td><td class="pf-x">${o.n ? nf(o.w / o.n * 100, 0) + "%" : "—"}</td>${tdv(o.v, o.n)}<td class="pf-x ${o.no ? cls(o.u) : "faint"}">${o.no ? sg$(o.u) : "—"}</td><td class="pf-x">${o.n ? sg$(o.v / o.n) : "—"}</td><td class="pf-x">${o.gl > 0 ? nf(o.gw / o.gl, 2) : o.gw > 0 ? "∞" : "—"}</td>
          <td class="pf-p ${x.pn || x.po ? cls(x.pv) : "faint"}">${x.pn || x.po ? sg$(x.pv) : "—"}${x.pn || x.po ? `<small class="faint">${x.pn} ${bi("đóng", "cl.")}${x.po ? ` · ${x.po} ${bi("mở", "op.")}` : ""}</small>` : ""}</td>
          <td class="pf-dv">${devB(x.k)}</td>
          <td class="pf-s">${m ? seg(m, "live") : ""}</td><td class="pf-s">${m ? seg(m, "paper") : ""}</td></tr>`; };
      const grpOf = (x) => (x.m ? x.m.grp : x.k === "_lab" ? "lx" : TT_Q[x.k] ? "q" : "lx");
      const sortG = (A) => GRN.map(([g, t, te]) => [bi(t, te), A.filter((x) => grpOf(x) === g).sort((p, q) => q.o.v - p.o.v || q.pv - p.pv)]).filter(([, A2]) => A2.length);
      const head = `<thead><tr><th class="l">${bi("Phương pháp", "Method")}</th><th class="pf-x">${bi("Lệnh", "Trades")}</th><th class="pf-x">${bi("Thắng", "Won")}</th><th>${LVI} ${bi("Đã chốt", "Realised")}</th><th class="pf-x">${bi("Chưa chốt", "Open")}</th><th class="pf-x">${bi("TB / lệnh", "Avg")}</th><th class="pf-x">${bi("Hệ số lời", "PF")}</th><th class="pf-p">🧪 ${bi("Sàn thử", "Paper")}</th><th class="pf-dv" title="${esc(bi("Kết quả thật 30 ngày so với kiểm chứng – chỉ để anh cân nhắc, bot không tự tắt", "Real 30 days vs backtest – for your decision only"))}">${bi("So kiểm chứng 30 ngày", "vs backtest · 30d")}</th><th class="pf-s" title="${esc(LVT)}"><span class="pf-hl">${LVT}</span><i class="pf-hi">${LVI}</i></th><th class="pf-s" title="Sàn thử"><span class="pf-hl">Sàn thử</span><i class="pf-hi">🧪</i></th></tr></thead>`;
      const body1 = (A) => sortG(A).map(([t, A2]) => `<tr class="pf-g"><td class="l sbh" colspan="11">${t} <small class="faint">${A2.length}</small></td></tr>${A2.map(row).join("")}`).join("");
      const tbl = (S) => `<div class="tw"><table class="rs pf-t keep">${head}<tbody>${S.filter(([, A]) => A.length).map(([t, A]) => `${t ? `<tr class="pf-G"><td class="l" colspan="11"><b>${t}</b> <small class="faint">${A.length}</small><span class="pf-gi" aria-hidden="true"><i>${bi("Đã chốt", "Realised")}</i><i>${LVI}</i><i>🧪</i></span></td></tr>` : ""}${body1(A)}`).join("")}</tbody></table></div>`;
      const On = L.filter((x) => x.on), Off = L.filter((x) => !x.on), Rest = ML.filter((m) => !keys.has(m.k));
      const rng = `<div class="bseg pf-rng" role="group" aria-label="${bi("Khoảng thời gian", "Range")}">${PFR.map(([k, t]) => `<button type="button" data-pfr="${k}" class="${k === rk ? "on" : ""}" aria-pressed="${k === rk}">${t}</button>`).join("")}</div>`;
      const man = TRh.length ? `<p class="faint sc-cap">${bi(`Không tính ✋ ${TRh.length} lệnh tay trong khoảng này (${sg$(TRh.reduce((s, r) => s + (+r.pnl || 0), 0))}) – xem ở`, `Excludes ${TRh.length} manual trades in range (${sg$(TRh.reduce((s, r) => s + (+r.pnl || 0), 0))}) – see`)} <a href="#/bot/stats">${bi("Kết quả", "Results")}</a>.${defL("m2")}</p>` : `<p class="faint sc-cap">${defL("m2")}</p>`;
      const RED = Object.entries(DEV).filter(([, d]) => d.z < -2).map(([k]) => k);
      const redBar = RED.length ? `<div class="note pf-red"><p>🚩 <b>${RED.length} ${bi("phương pháp lệch xấu so với kiểm chứng (30 ngày)", "method(s) off vs backtest (30d)")}</b>: ${RED.map((k) => `<a href="#pf-${esc(k)}" data-pfgo="${esc(k)}">${esc(nm0(k))}</a>`).join(" · ")}. ${bi("Kết quả thật tệ hơn mức thường gặp của kiểm chứng – có thể thị trường đã đổi. Cân nhắc tắt ở cần gạt cuối hàng; bot không tự tắt.", "Real results are worse than the backtest usually allows. Consider switching off; the bot won't do it for you.")}</p></div>` : "";
      return `${redBar}<div class="pf-top">${rng}<span class="faint pf-note">${bi(`${LVI} ${LVT}: lệnh đã đóng trong khoảng đang chọn · 🧪 sàn thử: từ khi bật`, `${LVI} ${LVT}: closed in range · 🧪 paper: since switched on`)}</span></div>
        ${panel(bi("Tổng quan", "Summary"), kp + man)}
        ${panel(bi("Xếp hạng theo lời/lỗ thật", "Ranked by real P/L"), bars, `${LVI} ${LVT}`)}
        ${panel(bi("Từng phương pháp · bật / tắt tại chỗ", "Each method · switch on / off here"), `${tbl([[bi("Đang bật", "On"), On], [bi("Chưa bật – đã có lệnh", "Off – has trades"), Off]])}
          ${Rest.length ? `<details class="pf-more"><summary>${bi(`Chưa bật, chưa có lệnh – ${Rest.length} phương pháp`, `Off, no trades – ${Rest.length} methods`)}</summary>${tbl([["", Rest.map((m) => ({ k: m.k, m, o: { n: 0, w: 0, v: 0, gw: 0, gl: 0, u: 0, no: 0 }, on: false, pv: +m.tot || 0, pn: m.pp?.n || 0, po: m.nOpen || 0 }))]])}</details>` : ""}
          <p class="faint sc-cap">${bi(`Gạt ${LVI} để đánh trên ${LVT} (luôn hỏi xác nhận) · gạt 🧪 để đánh tiền ảo · bấm tên để xem chi tiết & chỉnh thông số. Chấm màu cạnh tên = kết quả kiểm chứng (xanh có lời · vàng chưa chắc · đỏ lỗ).`, `Flip ${LVI} to trade on ${LVT} (always confirmed) · flip 🧪 for paper · tap a name for details & settings. The dot = backtest verdict.`)}</p>`, `${L.length} ${bi("phương pháp có hoạt động", "active methods")}`)}${drawer}`;
    };
    if (TB === "ov") body = body.replace("<!--LB-->", ML.length ? `<div class="sc-msum"><span class="sc-msum-t">${bi("Phương pháp đang bật", "Methods on")}</span>${ML.filter((m) => m.paper.on || m.live.on).map((m) => `<span class="sc-msum-c">${m.ico || ""} ${esc(nmOf(m))}<small>${m.live.on ? LVI : ""}${m.paper.on ? "🧪" : ""}</small></span>`).join("") || `<span class="faint">${bi("chưa bật phương pháp nào", "none")}</span>`}<button type="button" class="btn sm" data-sctab="pm">${bi("Bật / tắt · thông số →", "Toggle · settings →")}</button></div>` : "");
    else body = !ML.length ? panel("🧪 Thử nghiệm", empty(`Chưa có dữ liệu – máy chủ riêng cần cập nhật bản mới (${SRV("")}). Các phương pháp thử nghiệm chỉ chạy ở máy chủ riêng (cần dữ liệu Binance futures).`))
      : `<div class="lb-top">${ctx}
          ${oldSrv ? `<p class="lm-warn">⚠️ Máy chủ riêng đang chạy bản cũ – thông số và công tắc sàn thử của 🗓️ giữ nhiều ngày chỉ có tác dụng sau khi chạy ${SRV("")}.</p>` : ""}</div>
        ${board}${drawer}
        ${lvT ? panel(C.lv_env === "live" ? "💰 Lệnh đang mở – Binance thật" : "🟡 Lệnh đang mở – Binance Demo", lvT) : ""}${panel("📌 Lệnh đang mở – sàn thử", posT + (ML.some((m) => m.sc === "lx" && m.nOpen) ? `<p class="lb-lxp">🗂 Danh mục đang giữ trên sàn thử: ${ML.filter((m) => m.sc === "lx" && m.nOpen).map((m) => `<button type="button" class="chip" data-lbopen="${esc(m.k)}">${esc(m.name)} · ${m.nOpen} mã · <b class="${cls(m.tot)}">${sg(m.tot)}</b></button>`).join(" ")}</p>` : ""), `${OP.length} lệnh`)}${histT ? panel("🧾 Lệnh đã đóng – sàn thử", histT, `${HI.length} gần nhất`) : ""}`;
    if (TB === "perf") body = perfPage();
  }
  const labN = TB === "ov" ? labUnseen(LABD).slice(-1)[0] : null;      // 📰 tin phòng thử nghiệm chưa xem → 1 dòng ở Tổng quan, bấm là mở Ứng viên mới
  const labBar = labN ? `<button type="button" class="lb2-bar" data-scpm="cand"><span>${esc(bi(labN.t, labN.te))}</span><i>${bi("Xem", "View")} →</i></button>` : "";
  if (TB === "cand") { body = scCandHtml(LABD, info, VFY, WKN, lxSeg); if (LABD?.news) lsSet("labseen", LABD.news.map(labKey)); }
  else if (TB === "learn") body = `${EN ? learnPanelEN : learnPanel}${panel("🧪 Kiểm nghiệm bằng lệnh ảo – chỉ đánh thật cái đã chứng minh có lời", shPanel(X.sh, C), X.sh ? `${nf(X.sh.open, 0)} lệnh ảo đang chạy` : "")}
      ${panel("🧪 Bộ học trực tuyến – học gộp theo nhóm thanh khoản", `${learn}${info(`<p>Mỗi giây, trên mọi thị trường, bot ghi tín hiệu rồi đo giá đi bao xa theo hướng tín hiệu sau 2 giây tới 15 phút – tính bằng <b>số lần dao động mỗi giây của chính coin đó</b>, nên coin lớn và coin nhỏ học chung được trong cùng nhóm thanh khoản. Kỳ vọng (bps) của một coin = số trong bảng × dao động của coin × √thời gian giữ, rồi co dần về số liệu riêng của coin khi coin có đủ mẫu. <b class="up">Ô xanh</b> = lợi thế rõ; ô mờ = chưa đủ số mẫu tối thiểu <b>${nf(C.min_n, 0)}</b>.</p>`)}
        <div class="sc-br"><p><b>🧠 Bộ nhớ học</b> – lưu lên MyBit khoảng 10 phút một lần, máy mới / cài lại không phải học lại từ đầu.</p>
        <p class="faint">${X.brain ? `Lần lưu gần nhất: <b>${dt(X.brain.at)}</b> · <b>${nf(X.brain.n, 0)}</b> mẫu · <b>${nf(X.brain.coins, 0)}</b> coin` : "Chưa lưu lần nào (lần đầu sau khoảng 1 phút chạy)."}</p>
        <div class="bsave"><button type="button" class="btn" id="scDl">⬇ Tải bộ nhớ học (JSON)</button><button type="button" class="btn" id="scWipe">🧹 Xoá bộ nhớ học</button></div></div>`, "tự học liên tục")}`;
  else if (TB === "ev") body = panel("📜 Sự kiện", `${feed(EVS, true)}<p class="faint sc-cap">${bi(`Gồm ${nf((X.log || []).length, 0)} sự kiện gần nhất của bot và ${nf((LV?.log || []).length, 0)} của tài khoản Binance. Kết quả từng ngày:`, `The bot's last ${nf((X.log || []).length, 0)} events and the Binance account's last ${nf((LV?.log || []).length, 0)}. Day-by-day results:`)} <a href="#/bot/days">📅 Kết quả theo ngày</a>.</p>`, bi(`${EVS.length} sự kiện`, `${EVS.length} events`));
  else if (TB === "set") body = `<div class="sc-setp" id="scForm"></div>`;
  if (window.__scMode === "acct") {      // 💵 TRANG BINANCE (#/bot/binance): số dư, ví, trạng thái tài khoản bot, kết nối khoá API trên trình duyệt (lệnh tay)
    // 11/2026: trang này = TIỀN (tài sản, ví, an toàn, khoá); hiệu quả & lệnh của bot nằm ở Bot Phản Xạ – không lặp lại thẻ lời/lỗ ở đây
    { if (rStale(H0)) return; } app().innerHTML = `<div class="ph"><h1>Tài khoản Binance</h1><span class="meta">${bi("Tài sản · ví · giới hạn an toàn · trạng thái khoá", "Assets · wallets · safety limits · key status")} · <a href="#/bot/scalp" data-scenvgo="1">${bi("Lời/lỗ & lệnh của bot → Bot Phản Xạ", "Bot P/L & trades → Reflex Bot")}</a></span></div>
      ${PG(bi("Tài khoản Binance", "Binance account"))}${lvOff ? lvOffP : ""}${walPanel || (lvOff ? "" : lvCards)}${lvRisk}${lvPanel || ""}<section class="panel" id="ahBx"></section><section class="panel" id="pvBx"></section>`;
    $$("[data-sctab-go]").forEach((a) => (a.onclick = () => { window.__scEnv = "live"; lsSet("scenv", "live"); window.__scTab = a.dataset.sctabGo; lsSet("sctab", a.dataset.sctabGo); }));
    $$("[data-scwal]").forEach((b) => (b.onclick = () => { window.__scWal = b.dataset.scwal; viewScalp(); }));
    $$("[data-scenvgo]").forEach((a) => (a.onclick = () => { window.__scEnv = "live"; lsSet("scenv", "live"); window.__scTab = "ov"; lsSet("sctab", "ov"); }));
    $$("[data-sctab]").forEach((b) => (b.onclick = () => { window.__scTab = scNormTab(b.dataset.sctab); lsSet("sctab", window.__scTab); location.hash = "#/bot/scalp"; }));
    if ($("#lvRes")) $("#lvRes").onclick = async () => { await lvResume(C); };
    if (typeof bxPanel === "function") bxPanel();
    ahPanel();
    return;
  }
  // 🧭 Buồng lái (Jason 20/12 "kết hợp A + B"): máy tính ≥1100px – menu lồng nhau bên trái thay 2 thanh ngang (tab + hàng lọc):
  //   mục cha (Tổng quan · Lệnh · Phương pháp · Hoạt động · Thiết lập) → mục con của mục đang mở (trạng thái lệnh, loại lệnh…) → tài khoản (thật trên, thử dưới).
  //   Dùng ĐÚNG các data-* của thanh cũ (data-sctab / data-scol / data-scpm / data-sclog / data-scenv) → cùng 1 bộ xử lý, 2 nơi luôn khớp; điện thoại vẫn dùng thanh cũ.
  // 🪭 QUẠT CHUYỂN TAB (điện thoại – Jason 20/12 "có nút, bấm vào thì hiện quạt"): nút nổi dưới góc phải (tầm ngón cái) ghi tab đang mở;
  //   bấm → các tab xoè ra như cánh quạt từ chính nút đó (xoay quanh tâm nút, lần lượt từng cánh), bấm cánh = sang tab, bấm ra ngoài / Esc = gập lại. Vuốt ngang trên nội dung vẫn đổi tab.
  const sxNav = (() => {
    const IC = { ov: "target", ord: "receipt", pm: "sliders-horizontal", log: "signal", set: "settings" }, it = (a, ic, t, n, on, cls = "") => `<button type="button" ${a} class="sx-i${cls}${on ? " on" : ""}" aria-current="${on ? "true" : "false"}">${ic ? miH(ic, "sx-ic") : ""}<span class="sx-t">${t}</span>${n ? `<i class="sx-n">${n}</i>` : ""}</button>`;
    let sub = "";
    if (TOP === "ord" && !lvOff) {
      const S = [["all", bi("Tất cả", "All"), "", ""], ["open", bi("Đang mở", "Open"), nOpenE, "live"], ["closed", bi("Đã đóng", "Closed"), nClosedE, ""], ["miss", bi("Hụt", "Missed"), MSX.length, "miss"], ["cmp", bi("So sánh", "Compare"), "", ""]];
      const M = [["hook", TT.hook.ic, bi(...TT.hook.n)], ["sec", TT.sec.ic, bi(...TT.sec.n)], ["swing", TT.pump.ic, bi("Short bơm / niêm yết", "Pump / listing shorts")], ["quant", TT.quant.ic, bi(...TT.quant.n)], ["lab", TT.lab.ic, bi(...TT.lab.n)], ["man", TT.man.ic, bi(...TT.man.n)]].filter(([k]) => k === OM || mCnt[k] || (k !== "sec" && k !== "quant"));
      sub = `<div class="sx-sub" role="group" aria-label="${bi("Trạng thái lệnh", "Trade status")}">${S.map(([k, t, n, d]) => it(`data-scol="${k}"`, "", `${d ? `<i class="sx-d sx-d-${d}" aria-hidden="true"></i>` : ""}${t}`, n, OL === k)).join("")}</div>
        <p class="sx-h">${bi("Loại lệnh", "Trade type")}</p><div class="sx-sub" role="group" aria-label="${bi("Loại lệnh", "Trade type")}">${it('data-scom="all"', "", bi("Mọi loại lệnh", "All types"), "", OM === "all")}${M.map(([k, ic, t]) => it(`data-scom="${k}"`, "", `<span class="sx-e">${ic}</span>${t}`, mCnt[k] || "", OM === k)).join("")}</div>`;
    } else if (TOP === "pm" || TOP === "log") {
      const m = subSeg.match(/<button[^>]*data-sc(pm|log)="[^"]+"[\s\S]*?<\/button>/g) || [];
      sub = `<div class="sx-sub">${m.map((b) => { const k = b.match(/data-sc(?:pm|log)="([^"]+)"/)[1], a = b.match(/data-sc(pm|log)=/)[1], t = (b.match(/<span>([\s\S]*?)<\/span>/) || [, ""])[1]; return it(`data-sc${a}="${k}"`, "", t, "", (a === "pm" ? PMS : LOGS) === k); }).join("")}</div>`;
    }
    const acc = envSeg ? `<p class="sx-h">${bi("Tài khoản", "Account")}</p><div class="sx-sub sx-acc">${[["live", "circle-dollar-sign", LVN, nLive], ["paper", "flask-conical", bi("Sàn thử", "Paper"), nPaper]].map(([k, ic, t, n]) => it(`data-scenv="${k}"`, ic, t, n, ENV === k, " sx-env-" + k)).join("")}</div>` : "";
    return `<aside class="sx-nav" aria-label="${bi("Các phần của bot", "Bot sections")}"><div class="sx-grp">${TABS.map(([k, t]) => it(`data-sctab="${k}"`, IC[k] || "circle-dot", t, badge[k] || "", k === TOP) + (k === TOP && sub ? sub : "")).join("")}</div>${acc}
      <a class="sx-i sx-go" href="#/bot/days">${miH("chart-column", "sx-ic")}<span class="sx-t">${bi("Kết quả & sổ lệnh", "Results & log")}</span><i class="sx-ar" aria-hidden="true">→</i></a></aside>`;
  })();
  if (METH) { { if (rStale(H0)) return; } app().innerHTML =`<div class="ph ph-bot"><h1>${bi("Phương pháp", "Methods")}</h1><span class="meta">${bi("Lời/lỗ từng phương pháp · bật / tắt Binance thật & sàn thử", "P/L per method · switch live & paper")}</span></div>
    <div class="sc-tbar sc-tbar-m">${subSeg.replace('class="sc-sub2"', 'class="sc-sub2 sc-sub2-m"')}${envSeg ? envSeg.replace('class="sc-env"', 'class="sc-env sc-env-t"') : ""}</div><div class="sc-body" data-tab="${TB}">${PG(bi("Phương pháp", "Methods"))}${labBar}${body}</div>`; }
  else { { if (rStale(H0)) return; } app().innerHTML = `<div class="ph ph-bot"><h1>Bot Phản Xạ</h1><span class="meta">Bắt râu sập · Lướt giây · <a href="#/bot/days">Kết quả & sổ lệnh →</a></span></div>
    ${sxNav}${hero}<div class="sc-tbar${envO ? " sx-empty" : ""}"><button type="button" class="sx-mb" data-sxopen aria-haspopup="dialog" aria-label="${bi("Chọn mục & bộ lọc", "Sections & filters")}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span class="sx-mbt">${esc(TABS.find(([k]) => k === TOP)?.[1] || "")}</span><svg class="cr-dn" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>${tabBar}<span class="sc-tmeta"><a href="#/bot/days">${bi("Kết quả & sổ lệnh →", "Results & trade log →")}</a></span>${envSeg && !envO ? envSeg.replace('class="sc-env"', 'class="sc-env sc-env-t"') : ""}</div><div class="sc-body" data-tab="${TB}">${PG(TABS.find(([k]) => k === TOP)[1])}${subSeg}${labBar}${body}</div>`; }      // Binance thật | Sàn thử nằm cùng hàng với các tab (đỡ tốn 1 dòng)
  app().classList.toggle("sx-on", !METH);
  sxMbSync(); sxDock();
  document.querySelectorAll("#app .oc-mth").forEach((m) => { if (!m.title) m.title = m.textContent.replace(/\s+/g, " ").trim(); });      // tên phương pháp dài bị cắt 1 dòng → rê chuột / giữ để xem đủ
  { const lanes = $("#app .sc-lanes"), mp = $('#app [data-ol="miss"]'), n = TOP === "ord" && !lvOff ? MSX.length : 0;      // 🛣 làn Hụt (Jason 20/12 "hụt thành các làn"): 3 lần hụt gần nhất cạnh làn Đang mở · Chờ khớp
    if (lanes && mp && n) { const sec = document.createElement("section"); sec.className = "sc-ocg m";
      sec.innerHTML = `<h4 class="sc-osh">${bi("Hụt", "Missed")}<i>${n}</i><small class="faint">${bi("giá không tới mức chờ", "price never reached")}</small></h4><div class="sc-ocs">${[...mp.querySelectorAll(".jc")].slice(0, 3).map((x) => x.outerHTML).join("")}</div><p class="sc-more-l"><button type="button" class="btn sm" data-scolgo="miss">${bi("Tất cả lệnh hụt", "All missed")} →</button></p>`;
      lanes.append(sec); if (lanes.querySelector(":scope > .sc-ocg.o")) lanes.classList.add("two");
      sec.querySelector("[data-scolgo]").onclick = () => { ($('#app .sx-nav [data-scol="miss"]') || $('#app .sc-ofl [data-scol="miss"]'))?.click(); scrollTo({ top: 0, behavior: "smooth" }); }; } }
  // (20/12) bỏ quạt chuyển tab – Jason: "bỏ kiểu fan này đi, thêm mấy tab ở trên đầu trang" → điện thoại hiện lại hàng tab trên đầu trang
  if (!window.__sxBound) { window.__sxBound = 1;      // 📱 menu Buồng lái dạng tấm trượt từ dưới lên (điện thoại / màn hẹp): 1 nút thay 2 thanh ngang
    document.addEventListener("click", (e) => { const H = document.documentElement, op = e.target.closest?.("[data-sxopen]");
      if (op) { H.classList.toggle("sx-sheet"); return; }
      if (!H.classList.contains("sx-sheet")) return;
      const it = e.target.closest?.(".sx-nav .sx-i, .sx-nav .ctx-c"); if (it || !e.target.closest?.(".sx-nav")) setTimeout(() => { H.classList.remove("sx-sheet"); sxMbSync(); }, it ? 140 : 0); });
    addEventListener("keydown", (e) => { if (e.key === "Escape") document.documentElement.classList.remove("sx-sheet"); });
    addEventListener("hashchange", () => document.documentElement.classList.remove("sx-sheet")); }      // 🧭 bố cục Buồng lái (menu trái) – route() gỡ lớp khi rời trang
  try { if (typeof ctxPlace === "function") ctxPlace(); } catch (e) { /* bỏ qua */ }
  try { window.__stkChk?.(); } catch (e) { /* bỏ qua */ }      // vẽ lại / đổi thẻ → đo lại vị trí dính của 2 thanh ngay      // hàng "Liên quan" luôn nằm ngay dưới thanh thẻ / hàng lọc dính (đổi thẻ thì dời theo)
  try { if (typeof CUR_TAB !== "undefined" && CUR_TAB && !$("#app .crumb[data-nd]")) navDecor(CUR_TAB); } catch (e) { /* bỏ qua */ }      // đường dẫn trang vẽ NGAY cùng nội dung – không chèn trễ làm cả trang nhảy xuống
  $$("[data-sctab]").forEach((b) => (b.onclick = async () => { if (window.__scDirty && window.__scTab === "set" && !(await askOk("Thiết lập có thay đổi chưa lưu – bỏ thay đổi?"))) return; window.__scDirty = false; if (b.dataset.scenv0) { window.__scEnv = b.dataset.scenv0; lsSet("scenv", b.dataset.scenv0); } scTabGo(b.dataset.sctab); }));
  $$("[data-scenv]").forEach((b) => (b.onclick = async () => {      // đổi sàn: giữ nguyên chỗ đang xem (không giật trang)
    if (window.__scEnv === b.dataset.scenv) return;
    window.__scEnv = b.dataset.scenv; lsSet("scenv", b.dataset.scenv); window.__scUseCache = true;
    $$("[data-scenv]").forEach((x) => { const on = x.dataset.scenv === b.dataset.scenv; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); });      // đổi nút ngay (bấm / phím e liên tiếp không đọc nhầm trạng thái cũ khi trang chưa vẽ xong)
    const root = $("#app"), y0 = b.getBoundingClientRect().top; root.style.minHeight = root.offsetHeight + "px";
    await viewScalp();
    const b2 = $(`[data-scenv="${b.dataset.scenv}"]`); if (b2) scrollTo(0, Math.max(0, scrollY + b2.getBoundingClientRect().top - y0));
    setTimeout(() => { root.style.minHeight = ""; }, 400);
    try { cusDraw(); } catch (e) { /* bỏ qua */ } }));
  if ($("#ivBox")) ivFill(LH, C, LVE, HT).catch(ivFail);      // 🤖 vs ✋ tính sau khi vẽ (cần nến 1 phút cho lệnh có can thiệp)
  $$(".sc-sub2 > *").forEach((b) => { const sm = b.querySelector("small"); if (sm && !b.title) b.title = sm.textContent.trim(); });
  { // 🔎 số liệu 1 thẻ đang mở (đọc từ chính thẻ + giá trực tiếp): lời/lỗ ròng, còn cách cắt lỗ / thanh lý bao xa, giá trị, giờ vào
    const ocInf = (c) => { const r = c.querySelector("[data-lpnl]"), k = r?.dataset.lpnl || c.querySelector("[data-lpx]")?.dataset.lpx || c.querySelector("[data-lpk]")?.dataset.lpk || "", e = +r?.dataset.e || 0, q = +r?.dataset.q || 0;
      const sd = +r?.dataset.sd || (c.classList.contains("L") ? 1 : c.classList.contains("S") ? -1 : 0), m = SCL.px?.[k] || +c.querySelector("[data-lpx]")?.dataset.v || e;
      const st = c.querySelector("[data-lpst]"), pnl = r && e > 0 && q > 0 && m > 0 ? sd * q * (m - e) + (+r.dataset.rp || 0) - (+r.dataset.f0 || 0) - q * m * (+r.dataset.fr || 0) / 100 + (+r.dataset.fund || 0) : st ? +st.dataset.lpst : NaN;
      const sl = r ? (+r.dataset.sl > 0 && +r.dataset.sl < 1e15 ? +r.dataset.sl : 0) : null, liq = +r?.dataset.liq || 0;
      const t0 = +c.querySelector("[data-held]")?.dataset.held || +c.querySelector("[data-t0]")?.dataset.t0 || 0;
      return { sym: String(k).split(":")[0].toUpperCase() || (c.querySelector(".r1 b")?.textContent || "").toUpperCase(), sd, pnl, sl, ds: sl > 0 && m > 0 ? Math.abs(sl / m - 1) * 100 : Infinity, dl: liq > 0 && m > 0 ? Math.abs(liq / m - 1) * 100 : Infinity, N: q * e, t0 }; };
    const QFD = [["loss", bi("Đang lỗ", "Losing"), (x) => x.pnl < -0.005, "dn", "win"], ["win", bi("Đang lời", "Winning"), (x) => x.pnl > 0.005, "up", "loss"], ["nosl", bi("Chưa cắt lỗ", "No stop"), (x) => x.sl === 0, "warn"], ["liq", bi("Gần thanh lý", "Near liquidation"), (x) => x.dl < 20, "bad"], ["L", "Long", (x) => x.sd > 0, "", "S"], ["S", "Short", (x) => x.sd < 0, "", "L"]];
    const SOK = { loss: (x) => (isNum(x.pnl) ? x.pnl : 1e12), win: (x) => (isNum(x.pnl) ? -x.pnl : 1e12), sl: (x) => x.ds, liq: (x) => x.dl, big: (x) => -x.N, new: (x) => (x.t0 ? -x.t0 : 1e15), old: (x) => (x.t0 || 1e15) };
    const ap = () => {      // tab Lệnh (cả Sàn thử & Binance): lọc trạng thái + phương pháp + 🔎 tìm coin / lọc nhanh / sắp xếp (nhóm Đang mở)
      const ol = window.__scOl || "all", om = window.__scOm || "all", Q = (window.__scQ || "").trim().toUpperCase(), QF = window.__scQF || (window.__scQF = {}), anyF = QFD.some(([k]) => QF[k]), so = soCur();
      $$("[data-ol]").forEach((d) => (d.hidden = ol !== "all" && d.dataset.ol !== ol));
      $$("[data-om]").forEach((d) => (d.hidden = om !== "all" && d.dataset.om !== om));
      const OC = [];
      $$("[data-ol] [data-omk]").forEach((c) => { let ok = om === "all" || c.dataset.omk === om; const g = c.matches(".sc-ocg .sc-ocs > .sc-oc") ? c.closest(".sc-ocg") : null;
        if (g) { const x = ocInf(c); if (ok && Q && !x.sym.includes(Q)) ok = false; if (g.classList.contains("o")) { OC.push([c, x, ok]); if (ok && anyF) ok = QFD.every(([k, , f]) => !QF[k] || f(x)); } c._sk = so === "def" || !SOK[so] ? null : SOK[so](x); }
        c.hidden = !ok; });
      $$(".sc-ocg > .sc-ocs").forEach((box) => { const C = $$(":scope > .sc-oc", box); C.map((c, i) => [c, c._sk, i]).sort((p, q) => (p[1] == null || q[1] == null ? p[2] - q[2] : p[1] - q[1] || p[2] - q[2])).forEach(([c, k], r) => { const v = k == null ? "" : String(r); if (c.style.order !== v) c.style.order = v; }); });      // CSS order chỉ nhận số nguyên → xếp hạng
      // chip lọc nhanh: đếm trong các lệnh đang mở khớp phương pháp + ô tìm; chỉ hiện chip có ích (0 < số < tổng) hoặc đang bật
      $$("[data-qfc]").forEach((box) => { const B = OC.filter(([, , ok]) => ok).map(([, x]) => x), n = B.length;
        const h = QFD.map(([k, t, f, tone]) => { const c = B.filter(f).length; return QF[k] || (c > 0 && c < n) ? `<button type="button" class="sc-qf${tone ? " " + tone : ""}${QF[k] ? " on" : ""}" data-qf="${k}" aria-pressed="${!!QF[k]}">${t} <b>${c}</b></button>` : ""; }).join("") + (anyF || Q ? `<button type="button" class="sc-qf x" data-qfx>${bi("Xoá lọc", "Clear")}</button>` : "");
        if (box.innerHTML !== h) box.innerHTML = h; box.hidden = !h; });
      $$(".sc-ocg").forEach((g) => { const i = g.querySelector(":scope > .sc-osh > i"), C = $$(":scope > .sc-ocs > .sc-oc", g); if (!i || !C.length) return; const v = C.filter((c) => !c.hidden).length; i.textContent = v < C.length ? `${v}/${C.length}` : String(C.length); });
      $$("[data-scso]").forEach((b) => { const t = `${bi("Xếp", "Sort")}: ${(SOO.find((o) => o[0] === so) || SOO[0])[1]}`, sp = b.querySelector("span"); if (sp && sp.textContent !== t) sp.textContent = t; b.classList.toggle("on", so !== "def"); });
      $$(".lvt-t tr.lvt-dh").forEach((h) => { let n = h.nextElementSibling, any = false; while (n && !n.classList.contains("lvt-dh")) { if (n.dataset.omk && !n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
      $$(".lvt-dhm").forEach((h) => { let n = h.nextElementSibling, any = false; while (n && !n.classList.contains("lvt-dhm")) { if (n.dataset.omk && !n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
      $$('[data-ol="closed"] .lvt-tw, [data-ol="closed"] .sc-hl.lvt').forEach((box) => { const n = $$("[data-omk]", box).filter((c) => !c.hidden).length; let e = box.nextElementSibling?.classList.contains("sc-omnone") ? box.nextElementSibling : null;      // lọc phương pháp không còn lệnh đã đóng nào → 1 dòng báo, ẩn khung bảng
        box.hidden = !n; if (!n) { if (!e) { e = document.createElement("p"); e.className = "sc-empty sc-omnone"; e.textContent = bi("Không có lệnh đã đóng của phương pháp này.", "No closed trades for this method."); box.after(e); } e.hidden = false; } else if (e) e.hidden = true; });
      $$("[data-ol] .sc-ocs").forEach((box) => { const n = $$("[data-omk]", box).filter((c) => !c.hidden).length; let e = box.nextElementSibling?.classList.contains("sc-omnone") ? box.nextElementSibling : null;
        const fx = !!(Q || (anyF && box.closest(".sc-ocg.o")));
        if (!n && $$("[data-omk]", box).length) { if (!e) { e = document.createElement("p"); e.className = "sc-empty sc-omnone"; box.after(e); } e.innerHTML = fx ? `${bi("Không có lệnh nào khớp bộ lọc.", "No trades match the filters.")} <button type="button" class="btn sm" data-qfx>${bi("Xoá lọc", "Clear filters")}</button>` : bi("Không có lệnh đang mở của phương pháp này.", "No open trades for this method."); e.hidden = false; } else if (e) e.hidden = true; });
    }; ap(); window.__scAp = ap;
    if (!window.__scQB) { window.__scQB = 1;      // gắn 1 lần cho cả trang (thanh công cụ được vẽ lại mỗi lượt làm mới)
      document.addEventListener("input", (e) => { const i = e.target.closest?.("[data-scq]"); if (!i) return; window.__scQ = i.value; window.__scAp?.(); });
      document.addEventListener("keydown", (e) => { const i = e.target.closest?.("[data-scq]"); if (i && e.key === "Escape" && i.value) { e.preventDefault(); e.stopPropagation(); i.value = ""; window.__scQ = ""; window.__scAp?.(); } });
      document.addEventListener("click", (e) => { const b = e.target.closest?.("#app [data-qf], #app [data-qfx]"); if (!b) return; const QF = window.__scQF || (window.__scQF = {});
        if (b.hasAttribute("data-qfx")) { window.__scQF = {}; window.__scQ = ""; document.querySelectorAll("[data-scq]").forEach((i) => (i.value = "")); }
        else { const k = b.dataset.qf, d = QFD.find((x) => x[0] === k); QF[k] = !QF[k]; if (QF[k] && d?.[4]) QF[d[4]] = false; }
        window.__scAp?.(); }); }
    $$("[data-scso]").forEach((b) => (b.onclick = () => { const so = soCur();
      pickMenu(b, bi("Sắp xếp lệnh đang mở", "Sort open trades"), SOO.map(([k, t]) => ({ k, label: esc(t), on: k === so })), (x) => { window.__scSo = x.k; lsSet("scso", x.k); window.__scAp?.(); }); }));
    $$("[data-scol]").forEach((b) => (b.onclick = () => { window.__scOl = b.dataset.scol; $$("[data-scol]").forEach((x) => x.classList.toggle("on", x.dataset.scol === b.dataset.scol)); ap(); if (b.dataset.scol === "cmp" && $("#ivBox") && !$("#ivBox").dataset.done) ivFill(LH, C, LVE, HT).catch(ivFail); }));      // mở So sánh mà biểu đồ chưa xong → tính lại ngay
    $$("[data-omdd]").forEach((b) => (b.onclick = () => { const M = JSON.parse(b.dataset.m || "[]"), om = window.__scOm || "all";
      pickMenu(b, bi("Phương pháp", "Method"), M.map(([k, ic, t, n]) => ({ k, ic, t, label: `${ic ? ic + " " : ""}${esc(t)}`, right: n ? `<small class="sc-bdg">${n}</small>` : "", on: k === om })), (x) => {
        window.__scOm = x.k; $$("[data-scom]").forEach((y) => y.classList.toggle("on", y.dataset.scom === x.k)); b.classList.toggle("on", x.k !== "all"); b.querySelector("span").textContent = `${x.ic ? x.ic + " " : ""}${x.t}`; ap(); }); })); }
    $$("[data-scom]").forEach((b) => (b.onclick = () => { const k = b.dataset.scom; window.__scOm = k; $$("[data-scom]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-current", x === b); }); const dd = $(".sc-omdd"); if (dd) { dd.classList.toggle("on", k !== "all"); const r = JSON.parse(dd.dataset.m || "[]").find((x) => x[0] === k); if (r) dd.querySelector("span").textContent = `${r[1] ? r[1] + " " : ""}${r[2]}`; } ap(); }));      // 🧭 loại lệnh ở menu trái = cùng bộ lọc với nút "Mọi loại lệnh"
  $$("[data-scwal]").forEach((b) => (b.onclick = () => { window.__scWal = b.dataset.scwal; viewScalp(); }));
  $$("[data-pfr]").forEach((b) => (b.onclick = () => { window.__lvRng = b.dataset.pfr; lsSet("lvrng", b.dataset.pfr); window.__scUseCache = true; viewScalp(); }));      // 📊 khoảng thời gian trang Lời/lỗ từng phương pháp (dùng chung với biểu đồ Tổng quan)
  $$("[data-pfgo]").forEach((b) => (b.onclick = b.onkeydown = (e) => { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault?.(); const r = document.getElementById("pf-" + b.dataset.pfgo); if (!r) return; const d = r.closest("details"); if (d) d.open = true; r.scrollIntoView({ behavior: "smooth", block: "center" }); r.classList.remove("pf-hit"); void r.offsetWidth; r.classList.add("pf-hit"); }));
  $$("[data-scpm]").forEach((b) => (b.onclick = () => { if (window.__scTab !== "pm") { scTabGo(b.dataset.scpm); return; } window.__scPm = b.dataset.scpm; lsSet("scpm", b.dataset.scpm); window.__scUseCache = true; viewScalp(); }));
  $$("[data-sclog]").forEach((b) => (b.onclick = () => { window.__scLog = b.dataset.sclog; lsSet("sclog", b.dataset.sclog); window.__scUseCache = true; viewScalp(); }));
  const evApply = () => { const c = window.__scEvF || "all", d = window.__scEvD || "all", sr = window.__scEvS || "all", ac = window.__scEvA || "all";
    $$(".sc-feed").forEach((ul) => { if (ul.dataset.f === "all" && !$(".sc-evf")) return; let hd = null, any = false; const fin = () => { if (hd) hd.hidden = !any; };
      for (const li of ul.children) { if (li.classList.contains("sc-fday")) { fin(); hd = li; any = false; continue; } if (!li.dataset.c) continue; li.hidden = (c !== "all" && li.dataset.c !== c) || (sr !== "all" && li.dataset.src !== sr) || (ac !== "all" && li.dataset.a !== ac) || (d !== "all" && li.dataset.d !== d); if (!li.hidden) any = true; } fin(); }); };
  $$("[data-scev]").forEach((b) => (b.onclick = () => { window.__scEvF = b.dataset.scev; $$("[data-scev]").forEach((x) => x.classList.toggle("on", x === b)); evApply(); }));
  $$("[data-scevs]").forEach((b) => (b.onclick = () => { window.__scEvS = b.dataset.scevs; $$("[data-scevs]").forEach((x) => x.classList.toggle("on", x === b)); evApply(); }));
  $$("[data-sceva]").forEach((b) => (b.onclick = () => { window.__scEvA = b.dataset.sceva; $$("[data-sceva]").forEach((x) => x.classList.toggle("on", x === b)); evApply(); }));
  $$("[data-scevd]").forEach((b) => (b.onclick = () => { window.__scEvD = b.dataset.scevd; $$("[data-scevd]").forEach((x) => x.classList.toggle("on", x === b)); evApply(); }));
  if ($(".sc-evf")) evApply();
  // 📈 nến quanh lệnh: gắn nút, và mở lại các biểu đồ anh đang xem trước lần tự làm mới (dùng nến đã tải, không nháy)
  const bindCh = (root = document) => [...$$("[data-hkc]", root).map((b) => [b, HT[+b.dataset.hkc], "#hkc" + b.dataset.hkc]),
   ...$$("[data-lvc]", root).filter((b) => !b.closest("#lvEqBox")).map((b) => { const h = LHr[+b.dataset.lvc]; return [b, h && { k: lvk(h), t0: h.t1, t1: h.t2, e: h.e, x: h.x, usd: h.pnl, ts: h.ts, c0: h.c0, lvp: h.lvp, net: h.net, base: lvBase, side: h.side, nl: h.nl, R: h.R, man: h.strat === "man", strat: h.strat }, "#lvc" + b.dataset.lvc]; })]
    .forEach(([b, t, sel]) => { if (!t) return; const box = $(sel); if (box && box.dataset.hkbox !== hkKey(t)) box.dataset.hkbox = hkKey(t); b.onclick = () => hkChartOpen(t, $(sel)); if (HKO.has(hkKey(t))) hkChartOpen(t, box, true); });
  bindCh(); window.__clBindCh = bindCh;
  rsTables($("#app"));
  if (ND) { window.__ntDo = null; setTimeout(() => ntDoRun(ND), 120); }
  { const tb = $(".sc-tabs"), on = tb?.querySelector("button.on"), x0 = window.__scTabX; window.__scTabX = null;      // tab đang chọn luôn nằm GIỮA thanh tab
    if (tb && on && tb.scrollWidth > tb.clientWidth + 2) {
      if (x0 != null) tb.scrollLeft = x0;
      const a = tb.getBoundingClientRect(), b = on.getBoundingClientRect(), to = Math.max(0, Math.min(tb.scrollWidth - tb.clientWidth, tb.scrollLeft + b.left + b.width / 2 - (a.left + a.width / 2)));
      if (Math.abs(to - tb.scrollLeft) > 1) tb.scrollTo({ left: to, behavior: x0 != null && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
    } }
  if (window.__scKeep != null) {      // đổi tab con: đặt lại cuộn NGAY sau khi vẽ (trước khi trình duyệt kịp hiện khung hình lệch) + thanh vị trí
    const k0 = window.__scKeep; window.__scKeep = null;
    if (typeof CUR_TAB !== "undefined" && CUR_TAB && $("#app .ph") && !$("#app .crumb[data-nd]")) navDecor(CUR_TAB);
    const bar = $(".sc-tabs"); if (bar) scrollTo(0, Math.max(0, scrollY + bar.getBoundingClientRect().top - k0));
  }
  // độ mới của số liệu (đếm từng giây, không vẽ lại trang)
  clearInterval(window.__scAgeT);
  window.__scAgeT = setInterval(() => { const el = $("#scAge"); if (!el) { clearInterval(window.__scAgeT); return; } const a = (Date.now() - Date.parse(el.dataset.at + "Z")) / 1000; el.textContent = `${LANG === "en" ? "data at" : "số liệu lúc"} ${hms(el.dataset.at)} · ${LANG === "en" ? `${Math.max(0, Math.round(a))}s ago` : `cách đây ${Math.max(0, Math.round(a))} giây`}`; el.className = a > 30 ? "warn" : "faint"; }, 1000);
  // ================================================================ (E) THIẾT LẬP: 3 mức có sẵn + cơ bản + nâng cao + tiền thật tách riêng
  const ORIG = { ...SCALP_DEF, ...scMig(rq.data) };
  const VR = { hk_r: [300, 500], hk_z: [4, 8], hk_v: [6, 10], hk_d1: [1, 2], hk_d2: [1.5, 2.5], hk_w: [6, 10], hk_h: [60, 120], hk_size: [1, 7.5], hk_max: [4, 10], hk_stop: [25, 35], hk_tra: [100, 300], hk_trg: [50, 150], hk_gmax: [3, 6], hk_f6: [6, 12], hk_knife: [8, 15], hk_r15: [50, 150], hk_fund: [30, 100], hk_mk15: [250, 400], hk_mkS: [1, 3], daily_stop: [2, 5], day_target: [0, 3], lv_daily: [3, 10], lv_lev: [1, 3] };
  const PRE = {
    safe: { n: bi("🛡️ Thận trọng", "🛡️ Cautious"), d: bi("Chỉ cú sốc rất mạnh (≥ 4%), khối lượng ≥ 10×, chờ khớp 6 phút, mỗi lần 3% tài sản, tối đa 4 lần cùng lúc.", "Only very strong shocks (≥ 4%), volume ≥ 10×, 6-minute fill window, 3% of equity per catch, at most 4 at once."), bt: "+15%", dd: "−2,7%", wd: "−1,1%", v: { hk_r: 400, hk_v: 10, hk_w: 6, hk_size: 3, hk_max: 4, daily_stop: 2, lv_daily: 3 } },
    std: { n: bi("⭐ Chuẩn đã kiểm chứng", "⭐ Tested standard"), d: bi("Cấu hình vòng 5 (mặc định): sốc ≥ 3%, khối lượng ≥ 8×, chờ 8 phút, mỗi lần 5% tài sản, tối đa 6 lần.", "Round-5 settings (default): shock ≥ 3%, volume ≥ 8×, 8-minute fill window, 5% of equity per catch, at most 6 at once."), bt: "+51%", dd: "−8,8%", wd: "−4,3%", v: {} },
    bold: { n: bi("🔥 Mạnh tay", "🔥 Aggressive"), d: bi("Sốc ≥ 3%, khối lượng ≥ 6×, chờ 10 phút, mỗi lần 7,5% tài sản, tối đa 8 lần. Lời lớn hơn nhưng sụt cũng sâu hơn.", "Shock ≥ 3%, volume ≥ 6×, 10-minute fill window, 7.5% of equity per catch, at most 8 at once. Bigger gains, deeper drawdowns."), bt: "+80%", dd: "−12,6%", wd: "−6,5%", v: { hk_r: 300, hk_v: 6, hk_w: 10, hk_size: 7.5, hk_max: 8, daily_stop: 5, lv_daily: 10 } } };
  PRE.std.v = Object.fromEntries(Object.keys(PRE.safe.v).map((k) => [k, SCALP_DEF[k]]));
  const curPre = () => Object.keys(PRE).find((p) => Object.entries(PRE[p].v).every(([k, v]) => +C[k] === +v)) || null;
  const sl = (k, t, mn, mx, stp, help, unit = "") => {
    const v = +C[k], d = SCALP_DEF[k], r = VR[k], out = r && (v < r[0] || v > r[1]), pc = (q) => ((Math.max(mn, Math.min(mx, q)) - mn) / (mx - mn) * 100).toFixed(1);
    return `<div class="sc-sl ${out ? "out" : ""}" data-k="${k}"><div class="sc-sl1"><label for="sc_${k}">${t}</label><span class="sc-nv"><input id="sc_${k}" class="sc-num" inputmode="decimal" value="${v}">${unit ? `<small>${unit}</small>` : ""}</span></div>
      <div class="sc-trk"${r ? ` style="--a:${pc(r[0])}%;--b:${pc(r[1])}%"` : ""}><input type="range" min="${mn}" max="${mx}" step="${stp}" value="${Math.max(mn, Math.min(mx, v))}" data-for="${k}" aria-label="${esc(t)}"><i class="sc-def" style="left:${pc(d)}%" title="${bi("mức chuẩn", "default")} ${d}"></i></div>
      <small class="sc-h">${help} <span class="faint">· ${bi("chuẩn", "default")} <b>${d}${unit}</b>${r ? ` · ${bi("đã kiểm chứng", "tested")} ${r[0]}–${r[1]}${unit}` : ""}</span></small><small class="sc-w">⚠️ Ngoài vùng đã kiểm chứng – kết quả quá khứ không áp dụng cho mức này.</small></div>`;
  };
  const f = () => {
    const box = $("#scForm"); if (!box) return;
    const num = (k, t) => `<div class="field"><label for="sc_${k}">${t}</label><input id="sc_${k}" inputmode="decimal" value="${C[k]}"></div>`;
    const cp = curPre(), LVL = C.lv_env === "live";
    const QON = ["ou", "rsi2", "fund", "orb", "vwap", "liq"].filter((k) => C["lq_" + k]).length, hkOn = C.hk_on !== false;
    const mslP = +C.lv_mslP > 0 ? +C.lv_mslP : 50, mslOld = !!LV?.man && !(LV.man.cap || []).includes("msl");      // 🛡️ lưới an toàn lệnh tay: máy chủ bản cũ chưa hiểu tuỳ chọn này
    const mslW = !LV?.man ? bi("chỉ chạy khi máy chủ riêng đang nối tài khoản Binance – hiện chưa thấy máy chủ đọc lệnh tay", "needs your private server connected to Binance – none seen yet") : mslOld ? bi("máy chủ riêng chưa có tính năng này – cần cập nhật (" + SRV("", 1) + ")", "your server needs the update first (" + SRV("", 1) + ")") : LV.man.msl?.hedge ? bi("tài khoản đang ở chế độ Hedge (2 chiều) – tính năng này chỉ chạy ở One-way, hiện KHÔNG đặt cắt lỗ", "account is in Hedge mode – this only runs in One-way; no stops are being placed") : "";
    const adv = (k, title, inner) => `<details class="sc-adv sc-sub" data-adv="${k}" ${window.__scAdvO?.[k] ? "open" : ""}><summary>${title} <small class="faint">(nâng cao)</small></summary>${inner}</details>`;
    const SECS = [["sum", bi("Tổng quan", "Overview")], ["acct", bi("Tài khoản & vốn", "Accounts & capital")], ["safe", bi("Giới hạn an toàn", "Safety limits")], ["meth", bi("Phương pháp", "Methods")], ["man", bi("Lệnh tay & thông báo", "Manual trades & alerts")], ["sys", bi("Phạm vi quét", "Scan scope")]];      // Jason 20/12: chia theo câu hỏi của người dùng – tiền ở đâu · chốt chặn nào · từng cách vào lệnh · lệnh tay · máy chủ
    const chip = (sec, ic, t, v, cl = "") => `<a href="#scs-${sec}" class="sc-schip ${cl}" data-scjump="${sec}"><span>${ic} ${t}</span><b>${v}</b></a>`;
    // ---- khối dựng giao diện: mỗi thiết lập = 1 dòng (tên + mô tả ngắn bên trái, điều khiển bên phải); giải thích dài nằm trong ⓘ cuối nhóm
    //      k = khoá thiết lập → biết dòng nào đang khác mức chuẩn (chấm + nút "↺ Chuẩn") và tên hiện trong danh sách thay đổi chưa lưu
    const row = (label, desc, ctrl, cls = "", k = "") => `<div class="sc-row ${cls}"${k ? ` data-k="${k}"` : ""}><div class="sc-rl"><b>${label}</b>${desc ? `<small>${desc}</small>` : ""}</div><div class="sc-rc">${ctrl}</div></div>`;
    const sw = (attr, on) => `<button type="button" class="sc-sw${on ? " on" : ""}" ${attr} role="switch" aria-checked="${on}"><i></i><span>${on ? "Bật" : "Tắt"}</span></button>`;
    const seg = (attr, cur, items) => `<div class="bseg sc-seg">${items.map(([v, t]) => `<button type="button" ${attr}="${v}" class="${cur === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const nin = (k, unit = "") => `<span class="sc-nin field"><input id="sc_${k}" inputmode="decimal" value="${C[k]}">${unit ? `<small>${unit}</small>` : ""}</span>`;
    const nr = (k, label, desc, unit) => row(label, desc, nin(k, unit), "", k);
    const grp = (title, inner, cls = "") => `<div class="sc-grp ${cls}">${title ? `<h4 class="sc-gt">${title}</h4>` : ""}<div class="sc-rows">${inner}</div></div>`;
    const sec = (id, title, meta, inner, cls = "") => `<section class="panel sc-sec ${cls}" id="scs-${id}"><div class="ph"><h2>${title}</h2>${meta ? `<span class="meta">${meta}</span>` : ""}</div>${inner}</section>`;
    // 1 phương pháp = 1 khối trong mục Phương pháp: tên · trạng thái · nút bật / tắt ở trang Phương pháp
    const mth = (id, title, st, inner, on = null) => `<div class="sc-mg" id="scs-${id}"><div class="sc-mh"><h3>${title}</h3>${st ? `<small class="${on === false ? "faint" : on ? "up" : ""}">${st}</small>` : ""}<button type="button" class="btn sm" data-sctab="pm">${bi("Bật / tắt ở Phương pháp →", "Toggle in Methods →")}</button></div>${inner}</div>`;
    const lvDayOn = C.lv_daily_on !== false, dslV = Number.isFinite(+C.lx_dsl) ? +C.lx_dsl : 20, topK = Math.round(+C.lx_topk || 0);
    const SA = window.__scSec && SECS.some((x) => x[0] === window.__scSec) ? window.__scSec : (() => { const v = lsGet("scsec", "sum"); return SECS.some((x) => x[0] === v) ? v : "sum"; })();
    box.innerHTML = `<div class="sc-stop"><nav class="sc-snav" aria-label="${bi("Các mục thiết lập", "Settings sections")}">${SECS.map(([k, t]) => `<a href="#scs-${k}" data-scjump="${k}" class="${k === SA ? "on" : ""}"${k === SA ? ' aria-current="true"' : ""}>${t}</a>`).join("")}</nav>
      <div class="sc-stool"><label class="sc-q"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" data-scfind value="${esc(window.__scFind || "")}" placeholder="${bi("Tìm thiết lập…", "Find a setting…")}" title="${bi("vd: cắt lỗ, đòn bẩy, thông báo", "e.g. stop, leverage, alerts")}" aria-label="${bi("Tìm thiết lập", "Find a setting")}" autocomplete="off" spellcheck="false"></label><button type="button" class="sc-qf${window.__scChgOnly ? " on" : ""}" data-scchg aria-pressed="${!!window.__scChgOnly}" title="${bi("Chỉ hiện các thiết lập đang khác mức chuẩn", "Only settings that differ from the defaults")}">${bi("Khác mức chuẩn", "Changed from default")} <b data-scchgn>0</b></button></div></div>
      <div class="sc-sbody">
      <p class="sc-empty sc-snone" hidden>${bi("Không có thiết lập nào khớp.", "No setting matches.")} <button type="button" class="btn sm" data-scfx>${bi("Xoá tìm kiếm", "Clear search")}</button></p>

      ${sec("sum", bi("Đang chạy thế nào", "What's running"), bi("bấm một ô để tới mục đó", "tap a tile to jump there"), `
        <h4 class="sc-gt">${bi("Tài khoản", "Accounts")}</h4><div class="sc-schips">${chip("acct", "💵", "Binance", !C.lv_on ? bi("đang tắt", "off") : `${LVL ? bi("TIỀN THẬT", "LIVE") : "Demo"} · x${C.lv_lev} · ${C.lv_all ? bi("toàn bộ số dư", "whole balance") : usd(C.lv_cap)}`, !C.lv_on ? "off" : LVL ? "live" : "ok")}${chip("acct", "🧪", bi("Sàn thử", "Paper"), usd(C.capital))}${chip("sys", "🖥️", bi("Chạy ở", "Runs on"), C.where === "vps" ? bi("máy chủ riêng", "private server") : "Cloudflare")}</div>
        <h4 class="sc-gt">${bi("Chốt chặn", "Brakes")}</h4><div class="sc-schips">${chip("safe", "⛔", bi("Binance – ngừng khi lỗ ngày", "Binance – daily loss stop"), lvDayOn ? `−${C.lv_daily}% ${bi("vốn", "capital")}` : bi("ĐANG TẮT", "OFF"), lvDayOn ? "ok" : "bad")}${chip("safe", "🧪", bi("Sàn thử – dừng khi lỗ ngày", "Paper – daily loss stop"), bi("không dừng", "never stops"), "ok")}${chip("safe", "🪝", bi("Cắt lỗ thảm hoạ Bắt râu sập", "Wick Catcher disaster stop"), +C.hk_stop ? `${nf(C.hk_stop, 0)}%` : bi("không đặt", "none"), +C.hk_stop ? "ok" : "warn")}${chip("safe", "🗂", bi("Cắt lỗ thảm hoạ danh mục", "Portfolio disaster stop"), dslV ? `${dslV}% · ${topK ? bi(`${topK} coin/phương pháp`, `${topK} coins/method`) : bi("mọi coin", "every coin")}` : bi("không đặt", "none"), dslV ? "ok" : "warn")}</div>
        <h4 class="sc-gt">${bi("Phương pháp", "Methods")}</h4><div class="sc-schips">${chip("meth-hook", "🪝", "Bắt râu sập", hkOn ? `${cp ? PRE[cp].n.replace(/^\S+\s/, "") : bi("tuỳ chỉnh", "custom")} · ${nf(C.hk_size, 1)}%/${bi("lần", "catch")} · ${bi("tối đa", "max")} ${C.hk_max}` : bi("đang tắt", "off"), hkOn ? "ok" : "off")}${chip("meth-pump", "🚀", bi("Short coin vừa bơm (Binance)", "Pumped-coin shorts (Binance)"), C.sw_lv_pump ? `${bi("bật", "on")} · ${C.sw_lv_sz}%/${bi("lệnh", "trade")}` : bi("tắt", "off"), C.sw_lv_pump ? "live" : "off")}${chip("meth-quant", "📐", bi("Định lượng (Binance)", "Quant (Binance)"), QON ? `${QON}/6 ${bi("phương pháp", "methods")}` : bi("tắt hết", "all off"), QON ? "live" : "off")}${chip("meth-sec", "⚡", "Lướt giây", C.sec_on === false ? bi("đang tắt", "off") : +C.day_target ? bi(`mục tiêu ${nf(C.day_target, 1)}%/ngày`, `target ${nf(C.day_target, 1)}%/day`) : bi("không đặt mục tiêu ngày", "no daily target"), C.sec_on === false ? "off" : "")}</div>
        <div id="scWarn" class="sc-warn"></div>`)}

      ${sec("acct", bi("Tài khoản & vốn", "Accounts & capital"), !C.lv_on ? bi("Binance đang tắt", "Binance off") : LVL ? bi("Binance thật – tiền thật", "Binance live – real money") : bi("Binance Demo – tiền ảo, giá thật", "Binance Demo – paper money, real prices"), `${grp("💵 Binance", `${row("Đặt lệnh trên Binance", "bot đặt lệnh 🪝 Bắt râu sập trên tài khoản của anh", sw('data-scv="1"', !!C.lv_on))} ${row("Môi trường", LVL ? "<span class=\"down\">đang dùng tiền thật</span>" : "tiền ảo, giá thật", seg("data-sce", C.lv_env || "demo", [["live", bi("Binance thật", "Binance live")], ["demo", "Binance Demo"]]))} ${row("Cỡ lệnh tính theo", C.lv_all ? "toàn bộ số dư futures – lời thì lệnh tự lớn, lỗ thì tự nhỏ" : "tối đa bằng ô Vốn tối đa bên dưới", seg("data-sca", C.lv_all ? "1" : "0", [["0", "Vốn tối đa"], ["1", "Toàn bộ số dư"]]), "", "lv_all")} ${row("Vốn tối đa", C.lv_all ? "không dùng khi chọn toàn bộ số dư" : "USDT ký quỹ bot được dùng", nin("lv_cap", "USDT"), C.lv_all ? "dim" : "", "lv_cap")} ${sl("lv_lev", "Đòn bẩy", 1, 5, 1, "ký quỹ cô lập", "×")} ${row("Khi vốn quá nhỏ", `chỉ đặt được 1 mức chờ${LV?.size?.mode && LV.size.mode !== "pct" ? ` – <b>đang áp dụng (${LV.size.mode === "min1" ? "1" : LV.size.mode === "min2" ? "2" : "3"} mức/lần)</b>` : ""}`, seg("data-scn", C.lv_small || "near", [["near", "Mức gần"], ["far", "Mức xa"]]), "", "lv_small")}`, `sc-real ${LVL ? "live" : ""}`)}
        ${grp("🧪 Sàn thử", `${nr("capital", "Vốn sàn thử", "tài sản ảo khi làm lại tài khoản sàn thử", "USDT")}<p class="faint sc-gnote">${bi("Tiền ảo, giá & khớp lệnh thật – mọi phương pháp chạy thử ở đây trước khi lên Binance.", "Paper money, real prices & fills – every method runs here before Binance.")}</p>`)}
        ${info(`<p><b>Toàn bộ số dư:</b> mỗi lần bắt ≤ 25% số dư, tổng lệnh mở ≤ 1× số dư, ${C.lv_daily_on === false ? "không tự ngừng khi lỗ trong ngày (công tắc đang tắt)" : `ngừng khi lỗ ngày ${C.lv_daily}% số dư`}.</p><p><b>Vốn nhỏ</b> (dưới ~44 USDT, sàn bắt mỗi lệnh ≥ ~5,5 USDT): mức gần 1,25× ~+108 bps/lệnh, khớp nhiều hơn; mức xa 1,5× ~+145 bps/lệnh nhưng nhiều lần giá không tới. Tổng lời 2 cách gần bằng nhau.</p><p><b>Khoá API</b> không nhập ở đây – chỉ nằm trên máy chủ riêng (${SRV(" --binance")}). Khoá riêng cho bot: chỉ bật Futures, TẮT rút tiền, giới hạn IP. Mỗi lần bắt có cắt lỗ trên sàn ${nf(C.hk_stop, 0)}% và tự đóng sau ${nf(C.hk_h, 0)} phút.${LVL ? " <b>Đang ở chế độ tiền thật: thay đổi làm tăng rủi ro phải xác nhận khi lưu.</b>" : ""}</p>`)}`)}

      ${sec("safe", bi("Giới hạn an toàn", "Safety limits"), bi("chốt chặn khi thị trường đi ngược – áp cho mọi phương pháp", "brakes when the market turns – apply to every method"), `${grp(bi("Lỗ trong ngày", "Daily loss"), `${row(bi("💵 Binance – ngừng mở mới khi lỗ trong ngày", "💵 Binance – stop opening after a daily loss"), C.lv_daily_on !== false ? `đang bật · lỗ tới −${usd2((LV?.size?.base ?? C.lv_cap) * C.lv_daily / 100)} hôm nay (${C.lv_daily}% vốn) thì bot thôi mở lệnh mới tới hết ngày – lệnh đang mở vẫn quản lý bình thường` : `<span class="down">đang TẮT – bot không tự ngừng dù lỗ bao nhiêu trong ngày</span> (giới hạn an toàn chung trên máy chủ vẫn áp dụng)`, sw('data-scld="1"', C.lv_daily_on !== false), "", "lv_daily_on")} ${C.lv_daily_on !== false ? sl("lv_daily", bi("… mức lỗ trong ngày", "… daily loss level"), 1, 30, 1, "% vốn bot dùng", "%") : ""}`)}
        ${grp(bi("Cắt lỗ thảm hoạ trên sàn", "Exchange disaster stops"), `${sl("hk_stop", bi("🪝 Bắt râu sập", "🪝 Wick Catcher"), 0, 60, 5, "từ giá vào; 0 = không cắt", "%")} ${row(bi("🗂 Danh mục theo ngày", "🗂 Disaster stop for portfolio trades"), (() => { const v = Number.isFinite(+C.lx_dsl) ? +C.lx_dsl : 20; return v > 0 ? bi(`lệnh 🗂 mới mở có cắt lỗ trên sàn khi giá đi ngược ${v}% (x${C.lv_lev || 2} → −${v * (C.lv_lev || 2)}% ký quỹ) · kiểm chứng của phương pháp không dùng mức này · lệnh đang mở chỉnh từng lệnh trên thẻ`, `new 🗂 trades get an exchange stop ${v}% against entry · the backtests don't use it · change open trades on their cards`) : `<span class="warn">${bi("không đặt cắt lỗ – lỗ tối đa mỗi lệnh = ký quỹ cô lập (giá chạm thanh lý)", "no stop – max loss per trade = its isolated margin")}</span>`; })(), seg("data-scdsl", String(Number.isFinite(+C.lx_dsl) ? +C.lx_dsl : 20), [["0", bi("Không đặt", "None")], ["15", "15%"], ["20", "20%"], ["30", "30%"]]), "", "lx_dsl")}`)}
        ${grp(bi("Số vị thế cùng lúc", "Concurrent positions"), `${row(bi("🏅 Số coin tối đa mỗi phương pháp danh mục", "🏅 Max coins per portfolio method"), (() => { const v = Math.round(+C.lx_topk || 0); return v > 0 ? bi(`mỗi sáng mỗi phương pháp 🗂 chỉ giữ ${v} coin có tỉ trọng lớn nhất, cỡ từng lệnh giữ nguyên${v === 2 ? " · kiểm chứng 2023→nay: Sharpe 1,62 (mọi coin 1,69), sụt 15,8% (30,7%), ~7 vị thế (35), ~2 lệnh mới/ngày (5)" : ""}`, `each 🗂 method only holds its ${v} largest-weight coins, same size per trade`) : bi("vào mọi coin trong danh mục (như trước) – nhiều phương pháp cộng lại có thể giữ 30+ vị thế", "every coin in the portfolio (as before) – can be 30+ positions"); })(), seg("data-sctopk", String(Math.round(+C.lx_topk || 0)), [["0", bi("Tất cả", "All")], ["1", "1"], ["2", "2"], ["3", "3"]]), "", "lx_topk")} ${sl("hk_max", "Binance: tối đa số lần bắt cùng lúc", 1, 20, 1, "nhiều coin cùng sập thì chỉ bắt chừng này · sàn thử không giới hạn")} ${sl("hk_gmax", "… trong đó khi cả thị trường cùng sập", 0, 20, 1, "≥ 10% coin cùng sập ≥ 1% / nhiều coin cùng sốc · 0 = không giới hạn (vòng 19)")}`)}`)}

      ${sec("meth", bi("Phương pháp", "Methods"), bi("thông số từng cách vào lệnh · bật / tắt ở trang Phương pháp", "per-method parameters · toggle them on the Methods page"), `
        ${mth("meth-hook", "🪝 Bắt râu sập", `${hkOn ? bi("đang bật", "on") : bi("đang tắt", "off")} · ${bi("mức", "preset")}: ${cp ? PRE[cp].n : bi("tuỳ chỉnh", "custom")}`, `${grp("Chọn nhanh một mức", `<div class="sc-pres">${Object.entries(PRE).map(([k, p]) => `<button type="button" class="sc-pre ${cp === k ? "on" : ""}" data-scp="${k}"><b>${p.n}</b><span>${p.d}</span><span class="sc-pbt"><i>${bi("22 tháng", "22 months")} <b class="up">${p.bt}</b></i><i>${bi("sụt tối đa", "max drawdown")} <b class="down">${EN ? p.dd.replace(",", ".") : p.dd}</b></i><i>${bi("ngày tệ nhất", "worst day")} <b class="down">${EN ? p.wd.replace(",", ".") : p.wd}</b></i></span></button>`).join("")}</div>`)}
          ${grp(bi("Cỡ lệnh", "Size"), `${sl("hk_size", "Mỗi lần bắt dùng", 0.5, 15, 0.5, "phần tài sản cho 1 cú sốc, chia đều 2 mức chờ", "%")} ${sl("hk_sSz", "Cỡ lệnh Short so với Long", 10, 100, 5, "vòng 60: Short lời rất ít nên bắt nhỏ hơn · vốn nhỏ thì đặt 1 mức thay vì 2", "%")}<p class="faint sc-gnote">${bi("Số lần bắt cùng lúc nằm ở Giới hạn an toàn.", "Concurrent catches live under Safety limits.")} <a href="#scs-safe" data-scjump="safe">${bi("Tới mục đó →", "Go there →")}</a></p>`)}
          ${grp(bi("Thoát lệnh", "Exit"), `${sl("hk_h", "Giữ sau khi khớp", 5, 240, 5, "hết giờ thì đóng", " phút")} ${sl("hk_tra", "Cắt lỗ đuổi – bắt đầu khi lời", 0, 1000, 25, "0 = tắt, giữ đủ giờ", " bps")} ${sl("hk_trg", "Cắt lỗ đuổi – đóng khi trả lại", 25, 500, 25, "tính từ đỉnh lời", " bps")} ${row("Cắt lỗ đuổi chỉ xét lúc nến phút đóng", C.hk_trm !== 0 ? "bật – theo giá cuối mỗi phút, không bị nhịp giật trong phút đẩy ra sớm (vòng 19: +48 bps/lệnh)" : "tắt – xét theo giá từng nhịp (cách cũ)", sw('data-sctrm="1"', C.hk_trm !== 0), "", "hk_trm")} ${row("Short giữ đủ giờ, không cắt lỗ đuổi", C.hk_sTr ? "tắt – Short cũng cắt lỗ đuổi như Long (cách cũ)" : `bật – Short giữ đủ ${nf(C.hk_h || 60, 0)} phút (vòng 60: +29 bps/lệnh so với đuổi lời)`, sw('data-scstr="1"', !C.hk_sTr), "", "hk_sTr")}`)}
          ${grp("Ngày vắng", `${row("Chưa khớp thì bắt gần hơn", C.hk_ad ? `từ ${C.hk_adH ?? 12}h chưa khớp lệnh nào → chờ ${C.hk_adD1 ?? 0.75}× / ${C.hk_adD2 ?? 1}× tới hết ngày` : "đang tắt – luôn chờ ở 2 mức bên dưới", sw('data-scad="1"', !!C.hk_ad))}${C.hk_ad ? `${sl("hk_adH", "Từ giờ", 0, 23, 1, "giờ Việt Nam, hôm đó chưa khớp lần nào", "h")}${sl("hk_adD1", "Lệnh chờ 1 (ngày vắng)", 0, 4, 0.05, "× độ lớn cú sốc", "×")}${sl("hk_adD2", "Lệnh chờ 2 (ngày vắng)", 0, 4, 0.05, "0 = chỉ 1 lệnh", "×")}` : ""}`)}
          ${grp(bi("🧪 Thử nghiệm · công tắc 💵 áp cho Binance", "🧪 Experiments · 💵 switches apply to Binance"), `${row(bi("💵 Ra ở đỉnh nhịp nảy – trên Binance", "💵 Exit at bounce top – on Binance"), `🪝 lệnh còn lỗ từ phút ${C.hk_u40 || 40} → đóng khi nhịp nảy vừa tạo đỉnh${C.hk_ub > 0 ? ` và giá đã bật ≥ ${nf(C.hk_ub / 100, 1)}% từ đáy` : ""} · kiểm chứng 23 tháng +157% so với +146% khi giữ đủ giờ`, sw('data-sclv="lv_u40"', !!C.lv_u40), "", "lv_u40")}${sl("hk_u40", "Còn lỗ từ phút này → ra ở đỉnh nhịp nảy", 0, 55, 5, "0 = tắt · đạo hàm đổi dấu, độ cong âm", " phút")}${sl("hk_ub", "… chỉ khi giá đã bật từ đáy ≥", 0, 1000, 50, "0 = như cũ (nảy bao nhiêu cũng bán) · vòng 21: 3% tốt nhất · áp cả Binance thật", " bps")}${row(bi("💵 Tăng cỡ lệnh khi bán tháo mạnh – trên Binance", "💵 Bigger size on heavy selling – on Binance"), `🪝 Long ×${C.hk_agX || 2} khi ≥ ${nf(C.hk_ag || 72.5, 1)}% khối lượng nến sốc là bán chủ động · ngày tệ nhất có thể sâu hơn (−5,2% so với −3,3%)`, sw('data-sclv="lv_ag"', !!C.lv_ag), "", "lv_ag")}${sl("hk_ag", "Bán tháo chủ động ≥ mức này → tăng cỡ lệnh Long", 0, 90, 2.5, "0 = tắt · % khối lượng nến sốc là bán chủ động", "%")}${sl("hk_agX", "… cỡ lệnh nhân", 1, 3, 0.25, "chỉ sàn thử", "×")}`)}
          ${adv("hk_in", "Điều kiện cú sốc & điểm vào", grp("", `${sl("hk_r", "Cú sốc tối thiểu trong 1 phút", 100, 1000, 25, "giá rơi/vọt trong 1 phút", " bps")}${sl("hk_z", "… mạnh hơn dao động thường", 2, 15, 0.5, "≥ z lần dao động 60 phút", "×")}${sl("hk_v", "… và khối lượng", 1, 30, 1, "≥ × trung vị 60 phút", "×")}${sl("hk_d1", "Lệnh chờ 1 sâu thêm", 0, 4, 0.1, "× độ lớn cú sốc", "×")}${sl("hk_d2", "Lệnh chờ 2 sâu thêm", 0, 4, 0.1, "0 = chỉ 1 lệnh", "×")}${sl("hk_w", "Chờ khớp tối đa", 1, 30, 1, "khớp muộn thường là dao rơi", " phút")}${sl("hk_mk15", "Mua ngay nếu 15 phút trước đã giảm ≥", 100, 1000, 25, "tháo chạy → bật lại nhanh", " bps")}${sl("hk_mkS", "… mua ngay bằng", 0, 10, 0.5, "lệnh thị trường; 0 = tắt", "%")}`))} ${adv("hk_flt", "Bộ lọc bỏ qua cú sốc xấu", grp("", `${sl("hk_f6", "Bỏ coin đã có cú sốc khác trong", 0, 48, 1, "đang bơm/xả liên tục; 0 = tắt", " giờ")}${sl("hk_knife", "Bỏ \"dao rơi\": 4 giờ đã đi ngược >", 0, 40, 1, "0 = tắt", "%")}${sl("hk_r15", "Bỏ \"xả sau bơm\" (Short): 15 phút đã chạy cùng hướng >", 0, 500, 10, "0 = tắt; Long không lọc", " bps")}${sl("hk_fund", "Bỏ khi phải trả funding ≥", 0, 300, 10, "trong lúc chờ + giữ; 0 = tắt", " bps")}`))} ${info(`<p>3 mức chọn nhanh: kiểm chứng trên ~900 hợp đồng futures Binance 01/2025 – 10/2026, có tính giới hạn số lần bắt cùng lúc, phí, trượt giá. Chọn một mức chỉ đổi điều kiện cú sốc, cỡ lệnh, số lần cùng lúc và mức dừng lỗ ngày – các ô khác giữ nguyên.</p><p>Cắt lỗ đuổi: kiểm chứng tốt nhất bắt đầu ở 150 bps, đóng khi trả lại 100 bps. <b>Vòng 19 (11/2026, chạy lại 4.959 lệnh theo từng giao dịch thật):</b> số liệu 3 mức trên tính theo nến 1 phút nên cao hơn thực tế khá nhiều; xét cắt lỗ đuổi theo giá từng nhịp bị nhịp giật đẩy ra sớm → bot giờ chỉ xét lúc nến phút đóng (+48 bps/lệnh), và khi cả thị trường cùng sập chỉ mở tối đa 5 lần bắt để ngày tệ nhất không sâu (đêm 10–11/10/2025). Cắt lỗ thảm hoạ chặt hơn 35% làm giảm lời. Mua ngay khi đã tháo chạy 15 phút: TB +119 bps/lệnh (vòng 8). Bộ lọc "xả sau bơm" chỉ áp cho Short vì với Long nó chặn nhầm lệnh lời. Kết quả quá khứ không bảo đảm tương lai.</p>`)}`, hkOn)}
        ${mth("meth-lx", "🗂 Danh mục theo ngày", bi(`mỗi sáng 7g30 · ${topK ? `giữ ${topK} coin/phương pháp` : "mọi coin"} · cắt lỗ ${dslV ? dslV + "%" : "không đặt"}`, `daily 7:30 · ${topK ? `${topK} coins/method` : "every coin"} · stop ${dslV ? dslV + "%" : "none"}`), grp("", row(bi("Số coin & cắt lỗ thảm hoạ", "Coins & disaster stop"), bi("chung cho mọi phương pháp danh mục – chỉnh ở Giới hạn an toàn", "shared by every portfolio method – set under Safety limits"), `<button type="button" class="btn sm" data-scjump="safe">${bi("Tới Giới hạn an toàn →", "Go to Safety limits →")}</button>`)))}
        ${mth("meth-pump", "🚀 Short coin vừa bơm ≥ 100%", C.sw_lv_pump ? bi("đang bật trên Binance · 00:00 UTC, Short x1, giữ 7 ngày, không cắt lỗ", "on, Binance · 00:00 UTC, x1, 7 days, no stop") : bi("đang tắt", "off"), `${C.sw_lv_pump ? "" : `<p class="faint sc-gnote">${bi("Bật ở trang Phương pháp thì chỉnh được cỡ lệnh và số lệnh cùng lúc tại đây.", "Turn it on in Methods to set size and count here.")}</p>`}${grp("", `${C.sw_lv_pump ? `${sl("sw_lv_sz", "… cỡ mỗi lệnh", 1, 25, 1, "% vốn, tối thiểu ~5,5 USDT", "%")}${sl("sw_lv_max", "… số lệnh giữ cùng lúc", 1, 5, 1, "", "")}` : ""}`)}${info(`<p><b>Short coin vừa bơm:</b> coin futures tăng ≥ 100%/24 giờ, khối lượng ≥ 10 triệu USD → Short lệnh thị trường, ký quỹ cô lập x1, giữ 7 ngày, không cắt lỗ (giá ×2 thì mất đúng phần tiền lệnh đó). Kiểm chứng 01/2022–10/2026: 111 lệnh, thắng 74%, TB +15%/lệnh; cắt lỗ +15%/+30% làm phương pháp lỗ. Mỗi lệnh ≤ 25% vốn, tổng ≤ 60% vốn.</p>`)}`, !!C.sw_lv_pump)}
        ${mth("meth-quant", "📐 Định lượng (6 phương pháp)", QON ? bi(`đang bật ${QON}/6 · ${C.lq_sz}%/lệnh · tối đa ${C.lq_max} lệnh mỗi phương pháp`, `${QON}/6 on · ${C.lq_sz}%/trade · max ${C.lq_max} per method`) : bi("chưa bật phương pháp nào", "none on"), "", QON > 0)}
        ${mth("meth-sec", "⚡ Lướt giây", C.sec_on !== false ? bi("đang chạy trên sàn thử", "running on paper") : bi("đang tắt", "off"), `${grp("", `${sl("day_target", "Mục tiêu lời mỗi ngày", 0, 10, 0.5, "0 = tắt; Bắt râu sập không dừng", "%")} ${row("Đạt mục tiêu thì nghỉ", "ngừng mở lệnh lướt giây tới hết ngày", sw('data-scl="1"', C.day_lock !== false), "", "day_lock")}`)}${adv("sec", "Cách vào lệnh, phí, kỷ luật, cú sốc BTC", `${grp("Cách vào lệnh & phí", `${row("Kiểu lệnh", "", seg("data-scm", C.mode, [["auto", "Tự chọn"], ["taker", "Taker"], ["maker", "Maker"]]))}${nr("fee_m", "Phí maker futures", "", "%")}${nr("fee_t", "Phí taker futures", "", "%")}${nr("fee_ms", "Phí maker spot", "", "%")}${nr("fee_ts", "Phí taker spot", "", "%")}`)}
          ${grp("Kỷ luật vào lệnh", `${nr("min_net", "Lời ròng tối thiểu sau phí", "", "bps")}${nr("k", "Kỳ vọng ≥ k × chi phí", "", "×")}${nr("min_n", "Số mẫu tối thiểu mỗi ô", "", "")}${nr("warm", "Học tối thiểu trước khi vào lệnh", "", "phút")}${nr("sh_min", "Số đợt 10 phút tối thiểu", "để tin một loại tình huống", "")}${nr("hmax", "Giữ tối đa", "≤ 1800", "giây")}${nr("cool", "Nghỉ sau khi đóng cùng coin", "", "giây")}${nr("risk", "Rủi ro mỗi lệnh", "", "%")}${nr("lev", "Đòn bẩy tối đa", "futures", "×")}${nr("max_pos", "Số vị thế mở tối đa", "", "")}${nr("max_h", "Tối đa lệnh mỗi giờ", "", "")}${nr("max_side", "Rủi ro tương quan tối đa", "số lệnh cùng chiều tương đương", "")}${nr("burst", "Tối đa lệnh mới trong 5 phút", "", "")}${nr("spread_max", "Bỏ qua khi chênh lệch >", "", "bps")}`, "c2")}
          ${grp("Cú sốc BTC ngược chiều lệnh đang giữ", `${row("Khi có cú sốc", "", seg("data-scb", C.bx_mode || "auto", [["auto", "Tự quyết"], ["on", "Thoát ngay"], ["off", "Không thoát"]]))}${nr("bx_z", "Cú sốc ≥ z lần dao động 1 phút", "", "×")}${nr("bx_r", "… và ≥ trong 60 giây", "", "bps")}${nr("bx_min", "Số cú sốc tối thiểu để tự áp dụng", "", "")}`)}`)}`, C.sec_on !== false)}`)}

      ${sec("man", bi("Lệnh tay & thông báo", "Manual trades & alerts"), bi("bot không tự đụng lệnh tay – trừ lưới an toàn khi anh bật", "the bot never touches manual trades – except the safety net if you turn it on"), `${grp(bi("🛡️ Lưới an toàn lệnh tay", "🛡️ Manual-trade safety net"), `${row(bi("🛡️ Lưới an toàn lệnh tay Short", "🛡️ Safety net for manual Shorts"), `${C.lv_msl ? bi(`đang bật · lệnh tay Short anh mở mới, sau 60 giây chưa có cắt lỗ → máy chủ đặt cắt lỗ trên sàn ở +${nf(mslP, 0)}% so với giá vào`, `on · a new manual Short with no stop after 60 s gets an exchange stop at +${nf(mslP, 0)}% from entry`) : bi("đang tắt · bot không đụng tới lệnh tay", "off · the bot never touches manual trades")}${mslW ? ` <span class="warn">· ${mslW}</span>` : ""}`, sw('data-sclv="lv_msl"', !!C.lv_msl), "", "lv_msl")} ${row(bi("… mức cắt lỗ", "… stop level"), bi("giá đi ngược bao nhiêu % so với giá vào thì cắt · chưa có kiểm chứng cho mức nào", "how far price may go against entry · no level is backtested"), seg("data-scmsl", String(mslP), [["15", "15%"], ["20", "20%"], ["30", "30%"], ["50", "50%"], ["85", "85%"]]), C.lv_msl ? "" : "dim", "lv_mslP")}`)}
        ${grp(bi("🔔 Thông báo về điện thoại", "🔔 Phone alerts"), `${(() => {
          // 🔔 nhắc lệnh tay nguy hiểm + ☀️ bản tin sáng (Jason 19/12/2026) – CHỈ gửi thông báo về điện thoại, không đặt / sửa / đóng lệnh nào
          const on = C.lv_mal !== false, X = +C.lv_malL || 40, Y = +C.lv_malQ || 15, Z = +C.lv_malH || 48, old = !!LV?.man && !(LV.man.cap || []).includes("mal");
          return `${row(bi("🔔 Nhắc lệnh tay nguy hiểm", "🔔 Manual-trade danger alerts"), `${on ? bi(`đang bật · gửi thông báo khi lệnh tay lỗ ≥ ${X}% ký quỹ, cách thanh lý < ${Y}% hoặc giữ quá ${Z} giờ – chỉ nhắc, không đóng lệnh`, `on · alerts at ${X}% margin loss, < ${Y}% from liquidation or ${Z} h held – alerts only`) : bi("đang tắt", "off")}${old ? ` <span class="warn">· ${bi("cần cập nhật máy chủ riêng", "needs the server update")}</span>` : ""}`, sw('data-scmal="lv_mal"', on))}
            ${row(bi("… khi lỗ", "… loss"), bi("% ký quỹ của lệnh · lỗ sâu thêm mỗi 25% thì nhắc tiếp", "% of the trade's margin · repeats every further 25%"), seg("data-scmall", String(X), [["25", "25%"], ["40", "40%"], ["60", "60%"]]), on ? "" : "dim")}
            ${row(bi("… khi cách thanh lý", "… distance to liquidation"), "", seg("data-scmalq", String(Y), [["10", "< 10%"], ["15", "< 15%"], ["25", "< 25%"]]), on ? "" : "dim")}
            ${row(bi("… khi giữ quá", "… held longer than"), "", seg("data-scmalh", String(Z), [["24", "24 giờ"], ["48", "48 giờ"], ["168", "7 ngày"]]), on ? "" : "dim")}
            ${row(bi("☀️ Bản tin sáng 8 giờ", "☀️ 8 am briefing"), bi("hôm qua lời / lỗ · sáng nay danh mục mở / đóng gì · vị thế chưa có cắt lỗ · gần thanh lý nhất – gửi về điện thoại", "yesterday's P/L · this morning's portfolio changes · positions without a stop – pushed to your phone"), sw('data-scmal="lv_mb"', C.lv_mb !== false))}`; })()}`)}
        ${info(`<p><b>🛡️ Lưới an toàn lệnh tay:</b> ngoại lệ duy nhất của nguyên tắc "bot không tự đụng tới lệnh tay", mặc định tắt. Chỉ áp cho lệnh tay <b>Short</b> mở <b>sau khi bật</b> (mở trên MyBit hay trên app Binance); lệnh đang mở lúc bật không bị đụng. Sau 60 giây lệnh chưa có cắt lỗ nào → máy chủ đặt 1 lệnh cắt lỗ trên sàn (đóng cả vị thế, theo giá mark) ở giá vào + mức đã chọn; nếu mức đó nằm sát giá thanh lý thì lùi về 90% quãng tới thanh lý. Anh đã đặt cắt lỗ riêng, hoặc huỷ / sửa lệnh bot đặt → bot không đặt lại. Vào thêm không làm mức cắt tự nới. Giá đã vượt mức lúc xét → bot không đặt, không đóng, chỉ báo. Bot không bao giờ tự đóng lệnh tay bằng lệnh thị trường. Tắt → thôi đặt cho lệnh mới; lệnh đã đặt vẫn nằm trên sàn. Chạy theo công tắc riêng này (kể cả khi "Đặt lệnh trên Binance" đang tắt hay bot đang tạm ngừng mở lệnh); chỉ chạy ở chế độ vị thế One-way; mã bot đang có lệnh thì bỏ qua. Sàn không nhận lệnh hoặc máy chủ không đọc được lệnh đang treo → bot báo, không đặt mù.</p><p><b>Chọn mức nào?</b> Chưa có kiểm chứng. Mức chặt cắt bớt lệnh thua lớn nhưng cũng cắt oan lệnh lẽ ra quay về lời. Xem bảng <a href="#/bot/stats/${LVL ? "live" : "demo"}">Kết quả → "Nếu lệnh tay Short có cắt lỗ"</a>: tính trên chính các lệnh tay đã đóng của anh, mỗi mức cắt oan bao nhiêu lệnh và lời / lỗ thay đổi ra sao. Với Short coin vừa bơm, kiểm chứng vòng 40 cho thấy cắt ở +30…50% làm kết quả xấu đi, +85% thì không.</p>`)}`)}

      ${sec("sys", bi("Phạm vi quét", "Scan scope"), "", `${grp("", `${row("Thị trường", "chọn ít nhất 1", `<div class="bseg sc-seg">${[["fut", "Futures"], ["spot", "Spot"]].map(([k, t]) => `<button type="button" data-sct="${k}" class="${C[k] ? "on" : ""}">${C[k] ? "✓ " : ""}${t}</button>`).join("")}</div>`)}${nr("min_vol", "Khối lượng 24h tối thiểu", "", "triệu USD")}${nr("max_mk", "Số thị trường tối đa", "", "")}`)}
        ${grp("", `${row(bi("Máy chủ bot", "Bot server"), bi("nơi chạy, khoá, cập nhật phiên bản: trong Cài đặt chung", "where it runs, key and updates: in Settings"), `<a class="btn sm" href="#/settings" data-hl="st-srv">${bi("Mở Cài đặt", "Open Settings")}</a>`)}`)}`)}
      <div class="sc-savebar"><span id="scDirtyMsg" class="faint">${window.__scDirty ? "● Có thay đổi chưa lưu" : "Chưa có thay đổi"}</span><details class="sc-diff" id="scDiff" hidden><summary>${bi("Xem", "Show")}</summary><div class="sc-diffl"></div></details><button type="button" class="btn" id="scUndo" hidden>${bi("Bỏ thay đổi", "Discard")}</button><button type="button" class="btn" id="scStd" title="${bi("Đưa Bắt râu sập & giới hạn lỗ ngày về mức chuẩn", "Reset Wick Catcher & daily-loss limits to defaults")}">↺ ${bi("Khôi phục chuẩn", "Defaults")}</button><button class="btn primary" id="scSave">💾 Lưu</button></div></div>`;
    // ✨ thiết lập thông minh: dòng khác mức chuẩn (chấm + "↺ Chuẩn") · tìm thiết lập · "Cần để ý" · danh sách thay đổi chưa lưu
    const nv = (v) => (v === undefined || v === null || v === "" ? "" : typeof v === "boolean" ? (v ? "1" : "0") : isFinite(+v) ? String(+v) : String(v));
    const isChg = (k) => k in SCALP_DEF && typeof SCALP_DEF[k] !== "object" && nv(C[k]) !== nv(SCALP_DEF[k]);
    const LBL = { lv_on: bi("Đặt lệnh trên Binance", "Trade on Binance"), lv_env: bi("Môi trường Binance", "Binance environment"), hk_ad: bi("Ngày vắng – bắt gần hơn", "Quiet days – closer orders"), mode: bi("Kiểu lệnh (Lướt giây)", "Order type (Scalp)"), bx_mode: bi("Cú sốc BTC (Lướt giây)", "BTC shock (Scalp)"), fut: bi("Quét Futures", "Scan futures"), spot: bi("Quét Spot", "Scan spot"), where: bi("Nơi chạy bot", "Where the bot runs"), lv_mal: bi("Nhắc lệnh tay nguy hiểm", "Manual-trade alerts"), lv_mb: bi("Bản tin sáng 8 giờ", "8 am briefing"), lv_malL: bi("Nhắc khi lỗ", "Alert at loss"), lv_malQ: bi("Nhắc khi cách thanh lý", "Alert near liquidation"), lv_malH: bi("Nhắc khi giữ quá", "Alert when held"), hk_on: "Bắt râu sập", sec_on: "Lướt giây", sw_lv_pump: bi("Short coin vừa bơm", "Pumped-coin shorts") };
    const labOf = (k) => LBL[k] || (box.querySelector(`[data-k="${k}"]`)?.querySelector(".sc-rl > b, .sc-sl1 > label")?.firstChild?.textContent || k).trim();
    const fmtV = (v) => (v === true ? bi("Bật", "On") : v === false ? bi("Tắt", "Off") : v === undefined || v === null || v === "" ? "—" : String(v));
    $$("[data-k]", box).forEach((el) => { const k = el.dataset.k; if (!isChg(k)) return; el.classList.add("chg"); const b = `<button type="button" class="sc-rst" data-scrst="${k}" title="${esc(bi("Về mức chuẩn", "Back to default"))}: ${esc(fmtV(SCALP_DEF[k]))}">↺ ${bi("Chuẩn", "Default")}</button>`;
      const lb = el.querySelector(":scope > .sc-rl > b"), ll = el.querySelector(":scope > .sc-sl1 > label"); if (lb) lb.insertAdjacentHTML("beforeend", b); else if (ll) ll.insertAdjacentHTML("afterend", b); });
    { const n = $$(".chg", box).length, c = box.querySelector("[data-scchgn]"); if (c) c.textContent = n;
      $$(".sc-snav a", box).forEach((a) => { const sx = $("#scs-" + a.dataset.scjump), k = sx ? $$(".chg", sx).length : 0; if (k) a.insertAdjacentHTML("beforeend", ` <i class="sc-nc" title="${esc(bi(`${k} mục khác mức chuẩn`, `${k} changed from default`))}">${k}</i>`); }); }
    { const W = [], out = $$(".sc-sl.out", box);
      if (C.lv_on && !lvDayOn) W.push(["bad", bi("Binance không tự ngừng mở lệnh mới dù lỗ bao nhiêu trong ngày", "Binance keeps opening trades whatever the daily loss"), "safe"]);
      if (!dslV) W.push(["warn", bi("Lệnh 🗂 danh mục mở mới không có cắt lỗ trên sàn – lỗ tối đa mỗi lệnh = ký quỹ", "New 🗂 portfolio trades get no exchange stop"), "safe"]);
      if (!+C.hk_stop) W.push(["warn", bi("Bắt râu sập không có cắt lỗ thảm hoạ", "Wick Catcher has no disaster stop"), "safe"]);
      if (out.length) W.push(["warn", bi(`${out.length} thông số ngoài vùng đã kiểm chứng: `, `${out.length} outside the tested range: `) + out.slice(0, 4).map((e) => esc((e.querySelector(".sc-sl1 > label")?.textContent || "").trim())).join(" · ") + (out.length > 4 ? " …" : ""), out[0].closest(".sc-mg[id], section[id]")?.id.slice(4) || "meth"]);
      if (LV?.man && (mslOld || !(LV.man.cap || []).includes("mal"))) W.push(["warn", bi("Máy chủ riêng cần cập nhật để chạy lưới an toàn / nhắc lệnh tay", "Private server needs an update for the safety net / alerts"), "man"]);
      if (C.lv_on && LVL && C.lv_all) W.push(["info", bi("Cỡ lệnh Binance theo toàn bộ số dư futures – lời thì lệnh tự lớn, lỗ thì tự nhỏ", "Binance sizing follows the whole futures balance"), "acct"]);
      if (C.sw_lv_pump) W.push(["info", bi(`🚀 Short coin vừa bơm đang chạy trên ${LVL ? "Binance thật" : "Binance Demo"} – x1, không cắt lỗ`, "🚀 Pumped-coin shorts are on – x1, no stop"), "meth-pump"]);
      if (C.lv_msl) W.push(["info", bi(`🛡️ Lưới an toàn lệnh tay đang bật – cắt lỗ +${nf(mslP, 0)}% cho lệnh tay Short mới`, `🛡️ Manual safety net on (+${nf(mslP, 0)}%)`), "man"]);
      const el = $("#scWarn"); if (el) el.innerHTML = `<h4 class="sc-gt">${bi("Cần để ý", "Worth a look")}</h4>` + (W.length ? `<ul>${W.map(([t, m, sx]) => `<li class="${t}"><span>${t === "bad" ? "⛔" : t === "warn" ? "⚠️" : "ℹ️"} ${m}</span><button type="button" class="btn sm" data-scjump="${sx}">${bi("Xem", "View")} →</button></li>`).join("")}</ul>` : `<p class="sc-wok">✓ ${bi("Không có gì bất thường – mọi chốt chặn đang bật.", "Nothing unusual – every brake is on.")}</p>`); }
    const diffK = () => [...new Set([...Object.keys(ORIG), ...Object.keys(C)])].filter((k) => !/^(syms|lv_live_ok|at|v|mig\d+|_\w*)$/.test(k) && typeof C[k] !== "object" && typeof ORIG[k] !== "object" && nv(C[k]) !== nv(ORIG[k]) && !(k === "hk_ag" && Math.abs(+ORIG[k] * 100 - +C[k]) < 1e-9));
    const sbar = () => { const K = diffK(), m = $("#scDirtyMsg"), d = $("#scDiff"), u = $("#scUndo"); if (!m) return;
      if (K.length) { m.textContent = bi(`● ${K.length} thay đổi chưa lưu`, `● ${K.length} unsaved change${K.length > 1 ? "s" : ""}`); m.className = "warn"; } else if (window.__scDirty) { m.textContent = "● Có thay đổi chưa lưu"; m.className = "warn"; } else { m.textContent = "Chưa có thay đổi"; m.className = "faint"; }
      if (d) { d.hidden = !K.length; d.querySelector(".sc-diffl").innerHTML = K.slice(0, 20).map((k) => `<div><b>${esc(labOf(k))}</b><span>${esc(fmtV(ORIG[k]))} → <b>${esc(fmtV(C[k]))}</b></span></div>`).join("") + (K.length > 20 ? `<small class="faint">+${K.length - 20}</small>` : ""); }
      if (u) u.hidden = !K.length && !window.__scDirty; };
    const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
    const flt = () => { const q = fold(window.__scFind).trim(), only = !!window.__scChgOnly, on = !!(q || only), R = $$(".sc-rows > *", box);
      box.classList.toggle("sc-filt", on);
      R.forEach((it) => { const ctx = q ? fold(`${it.textContent} ${it.closest(".sc-grp")?.querySelector(":scope > .sc-gt")?.textContent || ""} ${it.closest(".sc-mg")?.querySelector("h3")?.textContent || ""} ${it.closest("details.sc-adv")?.querySelector("summary")?.textContent || ""}`) : "";      // khớp cả tên nhóm / phương pháp: "cắt lỗ" ra cả 2 dòng trong nhóm "Cắt lỗ thảm hoạ"
        it.hidden = on && !((!q || ctx.includes(q)) && (!only || it.matches(".chg") || !!it.querySelector(".chg"))); });
      $$(".sc-grp", box).forEach((g) => { g.hidden = on && !$$(":scope > .sc-rows > *", g).some((x) => !x.hidden); });
      if (on) $$("details.sc-adv", box).forEach((d) => { if ($$(".sc-rows > *", d).some((x) => !x.hidden)) d.open = true; });
      $$(".sc-mg", box).forEach((m) => { m.hidden = on && !$$(".sc-grp", m).some((g) => !g.hidden); });
      const sa = window.__scSec || SA;      // 1 mục mỗi lần (như thẻ con) – đang tìm / lọc thì hiện mọi mục có kết quả
      $$(".sc-sbody > section", box).forEach((x) => { x.hidden = on ? x.id === "scs-sum" || !$$(".sc-grp", x).some((g) => !g.hidden) : x.id !== "scs-" + sa; });
      $$(".sc-snav a", box).forEach((a) => { const o = !on && a.dataset.scjump === sa; a.classList.toggle("on", o); if (o) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      const none = box.querySelector(".sc-snone"); if (none) none.hidden = !on || R.some((x) => !x.hidden); };
    const dirty = (rdNow) => { window.__scDirty = true; if (rdNow) { try { rd(); } catch (e) { /* ô đang gõ dở */ } } sbar(); };
    sbar(); flt();
    { const fi = box.querySelector("[data-scfind]"); if (fi) { fi.oninput = () => { window.__scFind = fi.value; flt(); }; fi.onkeydown = (e) => { if (e.key === "Escape" && fi.value) { e.preventDefault(); e.stopPropagation(); fi.value = ""; window.__scFind = ""; flt(); } }; } }
    $$("[data-scchg]", box).forEach((b) => (b.onclick = () => { window.__scChgOnly = !window.__scChgOnly; b.classList.toggle("on", window.__scChgOnly); b.setAttribute("aria-pressed", String(window.__scChgOnly)); flt(); }));
    $$("[data-scfx]", box).forEach((b) => (b.onclick = () => { window.__scFind = ""; window.__scChgOnly = false; f(); }));
    $$("[data-scrst]", box).forEach((b) => (b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); rd(); const k = b.dataset.scrst; C[k] = SCALP_DEF[k]; dirty(); f(); toast(bi(`${labOf(k)} về mức chuẩn – bấm 💾 Lưu để áp dụng`, `${labOf(k)} back to default – press 💾 Save`)); }));
    if ($("#scUndo")) $("#scUndo").onclick = () => { for (const k of Object.keys(C)) if (!(k in ORIG)) delete C[k]; Object.assign(C, ORIG); if (C.hk_ag > 0 && C.hk_ag <= 1) C.hk_ag *= 100; window.__scDirty = false; f(); toast(bi("Đã bỏ các thay đổi chưa lưu", "Unsaved changes discarded")); };
    const chk = (k) => { const w = box.querySelector(`.sc-sl[data-k="${k}"]`), r = VR[k], v = numIn($("#sc_" + k).value); if (w && r) w.classList.toggle("out", isFinite(v) && (v < r[0] || v > r[1])); };
    $$("#scForm input[type=range]").forEach((r) => (r.oninput = () => { $("#sc_" + r.dataset.for).value = r.value; chk(r.dataset.for); dirty(1); }));
    $$("#scForm .sc-num").forEach((n) => (n.oninput = () => { const k = n.id.slice(3), r = box.querySelector(`input[type=range][data-for="${k}"]`), v = numIn(n.value); if (r && isFinite(v)) r.value = v; chk(k); dirty(1); }));
    $$("#scForm details.sc-adv").forEach((d) => (d.ontoggle = () => { (window.__scAdvO ||= {})[d.dataset.adv] = d.open; }));
    // chuyển mục (thanh mục ở trên, ô Tổng quan, nút "Xem →"): hiện mục đó; đích là 1 khối con (vd 🪝 trong Phương pháp) thì cuộn tới khối
    $$("#scForm [data-scjump]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); const el = $("#scs-" + a.dataset.scjump); if (!el) return; const sx = el.matches("section") ? el : el.closest("section[id]"); if (!sx) return;
      if (window.__scFind || window.__scChgOnly) { window.__scFind = ""; window.__scChgOnly = false; const fi = box.querySelector("[data-scfind]"); if (fi) fi.value = ""; const cb = box.querySelector("[data-scchg]"); if (cb) { cb.classList.remove("on"); cb.setAttribute("aria-pressed", "false"); } }
      window.__scSec = sx.id.slice(4); lsSet("scsec", window.__scSec); flt();
      const off = (box.querySelector(".sc-stop")?.getBoundingClientRect().bottom || 140) + 10;
      if (el !== sx) scrollTo({ top: el.getBoundingClientRect().top + scrollY - off, behavior: "smooth" });
      else { const t = sx.getBoundingClientRect().top + scrollY - off; if (scrollY > t) scrollTo({ top: t }); } }));
    $$("#scForm [data-sctab-q]").forEach((b) => (b.onclick = async () => { if (window.__scDirty && !(await askOk("Thiết lập có thay đổi chưa lưu – bỏ thay đổi?"))) return; window.__scDirty = false; scTabGo("q"); }));
    // mục lục bên trái: tô mục đang xem
    // (mục lục cuộn theo trang đã bỏ: mỗi lần 1 mục)
    $$("#scForm [data-scp]").forEach((b) => (b.onclick = () => { rd(); Object.assign(C, PRE[b.dataset.scp].v); dirty(); f(); toast(bi(`Đã chọn ${PRE[b.dataset.scp].n} – bấm 💾 Lưu để áp dụng`, `${PRE[b.dataset.scp].n} selected – press 💾 Save to apply`)); }));
    if ($("#scStd")) $("#scStd").onclick = () => { rd(); for (const k of Object.keys(SCALP_DEF)) if (/^hk_/.test(k) || ["day_target"].includes(k)) C[k] = SCALP_DEF[k]; dirty(); f(); toast("Đã đưa Bắt râu sập & giới hạn ngày về mức chuẩn – bấm 💾 Lưu"); };
    $$("#scForm [data-scl]").forEach((b) => (b.onclick = () => { rd(); C.day_lock = C.day_lock === false; dirty(); f(); }));
    $$("#scForm [data-scb]").forEach((b) => (b.onclick = () => { rd(); C.bx_mode = b.dataset.scb; dirty(); f(); }));
    $$("#scForm [data-scv]").forEach((b) => (b.onclick = () => { rd(); C.lv_on = !C.lv_on; dirty(); f(); }));
    $$("#scForm [data-scsec]").forEach((b) => (b.onclick = () => { rd(); C.sec_on = C.sec_on === false; dirty(); f(); }));
    // ⛔ công tắc "ngừng khi lỗ trong ngày" trên Binance: tắt = bỏ chốt chặn → hỏi lại 1 lần
    $$("#scForm [data-scld]").forEach((b) => (b.onclick = async () => { rd(); const on = C.lv_daily_on !== false;
      if (on && !(await askOk(`TẮT "Ngừng mở mới khi lỗ trong ngày" trên ${LVL ? "Binance thật" : "Binance Demo"}?\n\nBot sẽ tiếp tục mở lệnh mới dù hôm nay đã lỗ bao nhiêu (chỉ còn các giới hạn an toàn chung: ký quỹ, tổng giá trị lệnh, sụt từ đỉnh).`))) return;
      C.lv_daily_on = !on; dirty(); f(); }));
    $$("#scForm [data-sclv]").forEach((b) => (b.onclick = async () => { rd(); const k = b.dataset.sclv;
      if (k === "lv_msl") {      // 🛡️ lưới an toàn lệnh tay: bật = cho phép máy chủ ĐẶT THÊM cắt lỗ vào lệnh tay mới → hỏi rõ 1 lần
        const P = +C.lv_mslP > 0 ? +C.lv_mslP : 50;
        if (!C[k] && !(await askOk(`Bật "Lưới an toàn lệnh tay Short" trên ${LVL ? "Binance thật" : "Binance Demo"}?\n\nTừ lúc lưu: lệnh tay SHORT anh mở mới (trên MyBit hay app Binance), sau 60 giây chưa có cắt lỗ nào → máy chủ riêng đặt 1 lệnh cắt lỗ trên sàn ở +${nf(P, 0)}% so với giá vào (đóng cả vị thế, theo giá mark).\n\n• Lệnh tay đang mở KHÔNG bị đụng tới.\n• Anh đã có cắt lỗ riêng, hoặc huỷ / sửa lệnh bot đặt → bot không đặt lại.\n• Bot không bao giờ tự đóng lệnh tay bằng lệnh thị trường.\n\nMức ${nf(P, 0)}% chưa có kiểm chứng. Bấm Lưu thiết lập để áp dụng.`))) return;
        C[k] = !C[k]; dirty(); f(); return;
      }
      if (!C[k] && !(await askOk(`Bật "${k === "lv_u40" ? "Ra ở đỉnh nhịp nảy" : "Tăng cỡ lệnh khi bán tháo mạnh"}" trên Binance ${LVL ? "TIỀN THẬT" : "Demo"}?\n\n${k === "lv_u40" ? `Lệnh 🪝 còn lỗ từ phút ${C.hk_u40 || 40} sẽ được đóng bằng lệnh thị trường khi nhịp nảy vừa tạo đỉnh${C.hk_ub > 0 ? ` (chỉ khi giá đã bật ≥ ${nf(C.hk_ub / 100, 1)}% từ đáy)` : ""}, không chờ hết giờ.` : `Lệnh 🪝 Long sẽ đặt cỡ ×${C.hk_agX || 2} khi nến sốc có ≥ ${nf(C.hk_ag || 72.5, 1)}% khối lượng là bán chủ động. Lời và lỗ của các lệnh đó đều lớn gấp ${C.hk_agX || 2}.`}\n\nMới kiểm chứng trên dữ liệu quá khứ, chưa có số liệu sàn thử. Bấm Lưu thiết lập để áp dụng.`))) return;
      C[k] = !C[k]; dirty(); f(); }));
    $$("#scForm [data-scsw]").forEach((b) => (b.onclick = async () => {
      rd();
      if (!C.sw_lv_pump && !(await askOk(`Bật 🚀 Short coin vừa bơm trên ${LVL ? "Binance thật" : "Binance Demo"}?\n\nKhi có coin tăng ≥ 100%/24h lúc 7:00 sáng, bot Short ${C.sw_lv_sz}% vốn mỗi lệnh (tối thiểu ~5,5 USDT), x1, giữ 7 ngày, KHÔNG cắt lỗ, tối đa ${C.sw_lv_max} lệnh cùng lúc.\nGiá tăng gấp đôi → mất trắng phần tiền của lệnh đó.`))) return;
      C.sw_lv_pump = !C.sw_lv_pump; dirty(); f();
    }));
    $$("#scForm [data-scmsl]").forEach((b) => (b.onclick = () => { rd(); C.lv_mslP = +b.dataset.scmsl; dirty(); f(); }));
    $$("#scForm [data-scmal]").forEach((b) => (b.onclick = () => { rd(); const k = b.dataset.scmal; C[k] = C[k] === false; dirty(); f(); }));      // 🔔 / ☀️ mặc định BẬT (chưa có = bật)
    [["scmall", "lv_malL"], ["scmalq", "lv_malQ"], ["scmalh", "lv_malH"]].forEach(([a, k]) => $$(`#scForm [data-${a}]`).forEach((b) => (b.onclick = () => { rd(); C[k] = +b.dataset[a]; dirty(); f(); })));
    $$("#scForm [data-scdsl]").forEach((b) => (b.onclick = () => { rd(); C.lx_dsl = +b.dataset.scdsl; dirty(); f(); }));
    $$("#scForm [data-sctopk]").forEach((b) => (b.onclick = () => { rd(); C.lx_topk = +b.dataset.sctopk; dirty(); f(); }));
    $$("#scForm [data-sca]").forEach((b) => (b.onclick = () => { rd(); C.lv_all = b.dataset.sca === "1"; dirty(); f(); }));
    $$("#scForm [data-scn]").forEach((b) => (b.onclick = () => { rd(); C.lv_small = b.dataset.scn; dirty(); f(); }));
    $$("#scForm [data-sce]").forEach((b) => (b.onclick = async () => {
      rd();
      if (b.dataset.sce === "live" && C.lv_env !== "live") {
        if (!(await askHold({ title: bi("Chuyển sang tiền thật", "Switch to real money"), lead: bi("Từ lúc này bot tự đặt lệnh bằng tiền của anh trên Binance.", "From now on the bot trades your own money on Binance."), F: lvFacts(C), note: bi("Quá khứ có lời không bảo đảm tương lai. Có thể mất tiền.", "Past results don't guarantee the future. You can lose money."), ok: bi("Giữ để dùng tiền thật", "Hold to use real money"), cancel: bi("Ở lại Demo", "Stay on Demo") }))) { toast("Chưa chuyển – giữ Demo"); return; }
        C.lv_live_ok = new Date().toISOString();
      }
      if (b.dataset.sce === "demo") delete C.lv_live_ok;
      C.lv_env = b.dataset.sce; dirty(); f();
    }));
    $$("#scForm [data-scad]").forEach((b) => (b.onclick = () => { rd(); C.hk_ad = !C.hk_ad; dirty(); f(); }));
    $$("#scForm [data-scstr]").forEach((b) => (b.onclick = () => { rd(); C.hk_sTr = C.hk_sTr ? 0 : 1; dirty(); f(); }));
    $$("#scForm [data-sctrm]").forEach((b) => (b.onclick = () => { rd(); C.hk_trm = C.hk_trm !== 0 ? 0 : 1; dirty(); f(); }));
    $$("#scForm [data-sch]").forEach((b) => (b.onclick = () => { rd(); C.hk_on = C.hk_on === false; dirty(); f(); }));
    $$("#scForm [data-scm]").forEach((b) => (b.onclick = () => { rd(); C.mode = b.dataset.scm; dirty(); f(); }));
    $$("#scForm [data-sct]").forEach((b) => (b.onclick = () => { rd(); C[b.dataset.sct] = !C[b.dataset.sct]; if (!C.fut && !C.spot) C[b.dataset.sct] = true; dirty(); f(); }));
    $$("#scForm .field input").forEach((n) => (n.oninput = dirty));
    if ($("#scSave")) $("#scSave").onclick = async () => {
      rd(); delete C.syms;
      // tiền thật: thay đổi làm TĂNG rủi ro phải xác nhận rõ
      if (C.lv_env === "live") {
        const ch = [];
        if (C.lv_on && !ORIG.lv_on) ch.push("BẬT đặt lệnh trên tài khoản thật");
        if (+C.lv_cap > +ORIG.lv_cap && !C.lv_all) ch.push(`vốn tối đa ${ORIG.lv_cap} → ${C.lv_cap} USDT`);
        if (C.lv_all && !ORIG.lv_all) ch.push("dùng TOÀN BỘ số dư ví futures (không giới hạn theo Vốn tối đa)");
        if (+C.lv_lev > +ORIG.lv_lev) ch.push(`đòn bẩy x${ORIG.lv_lev} → x${C.lv_lev}`);
        if (C.sw_lv_list && !ORIG.sw_lv_list) ch.push(`BẬT 🆕 Short coin mới niêm yết (${C.sw_lv_sz}% vốn/lệnh, tối đa ${C.sw_lv_max} lệnh, x1, không cắt lỗ – có thể mất trắng phần tiền của lệnh)`);
        if (C.sw_lv_pump && !ORIG.sw_lv_pump) ch.push(`BẬT 🚀 Short coin vừa bơm (${C.sw_lv_sz}% vốn/lệnh, tối đa ${C.sw_lv_max} lệnh, x1, không cắt lỗ)`);
        if (C.sw_lv_pump && (+C.sw_lv_sz > +ORIG.sw_lv_sz || +C.sw_lv_max > +ORIG.sw_lv_max)) ch.push(`Short coin vừa bơm: ${ORIG.sw_lv_sz}% → ${C.sw_lv_sz}% vốn/lệnh, tối đa ${ORIG.sw_lv_max} → ${C.sw_lv_max} lệnh`);
        if (+C.lv_daily > +ORIG.lv_daily) ch.push(`ngừng khi lỗ ngày ${ORIG.lv_daily}% → ${C.lv_daily}%`);
        { const K1 = Math.round(+C.lx_topk || 0), K0 = Math.round(+ORIG.lx_topk || 0); if (K1 !== K0) ch.push(`🏅 số coin mỗi phương pháp danh mục: ${K0 || "tất cả"} → ${K1 || "tất cả"} (áp từ lần đổi danh mục sáng kế tiếp; coin ngoài top bị đóng lúc đó)`); }
        { const D1 = Number.isFinite(+C.lx_dsl) ? +C.lx_dsl : 20, D0 = Number.isFinite(+ORIG.lx_dsl) ? +ORIG.lx_dsl : 20;
          if (D1 !== D0) ch.push(D1 > 0 ? `🗂 cắt lỗ thảm hoạ lệnh danh mục theo ngày: ${D0 > 0 ? D0 + "%" : "không đặt"} → ${D1}% (áp cho lệnh mở sau lúc lưu)` : `BỎ cắt lỗ thảm hoạ cho lệnh 🗂 danh mục theo ngày mở sau lúc lưu – lỗ tối đa mỗi lệnh = ký quỹ cô lập`); }
        { const P1 = +C.lv_mslP > 0 ? +C.lv_mslP : 50, P0 = +ORIG.lv_mslP > 0 ? +ORIG.lv_mslP : 50;
          if (C.lv_msl && (!ORIG.lv_msl || ORIG.lv_env !== "live")) ch.push(`${ORIG.lv_msl ? "🛡️ lưới an toàn lệnh tay ĐANG BẬT sẽ áp cho tài khoản thật" : "BẬT 🛡️ lưới an toàn lệnh tay"}: máy chủ tự đặt cắt lỗ +${P1}% cho lệnh tay Short mở mới chưa có cắt lỗ`);
          else if (C.lv_msl && P1 !== P0) ch.push(`🛡️ lưới an toàn lệnh tay: mức cắt lỗ +${P0}% → +${P1}% (áp cho lệnh mở sau lúc lưu)`);
          else if (!C.lv_msl && ORIG.lv_msl) ch.push("TẮT 🛡️ lưới an toàn lệnh tay (lệnh cắt lỗ đã đặt vẫn nằm trên sàn)"); }
        if (C.lv_daily_on === false && ORIG.lv_daily_on !== false) ch.push("TẮT ngừng mở mới khi lỗ trong ngày");
        if (+C.hk_size > +ORIG.hk_size) ch.push(`mỗi lần bắt ${ORIG.hk_size}% → ${C.hk_size}%`);
        if (+C.hk_sSz > +(ORIG.hk_sSz ?? 50)) ch.push(`cỡ lệnh Short so với Long ${ORIG.hk_sSz ?? 50}% → ${C.hk_sSz}%`);
        if (+C.hk_max > +ORIG.hk_max) ch.push(`số lần bắt cùng lúc ${ORIG.hk_max} → ${C.hk_max}`);
        if (+C.hk_stop > +ORIG.hk_stop || (!+C.hk_stop && +ORIG.hk_stop)) ch.push(`cắt lỗ thảm hoạ ${ORIG.hk_stop}% → ${+C.hk_stop ? C.hk_stop + "%" : "TẮT"}`);
        if (ch.length && !(await askOk(`Thay đổi trên tài khoản TIỀN THẬT:\n\n• ${ch.join("\n• ")}\n\nLưu và áp dụng?`))) { toast("Chưa lưu"); return; }
      }
      if (await Store.put("scalp", C)) { window.__scDirty = false; toast("Đã lưu – bot đọc thiết lập mới trong ≤ 30 giây"); viewScalp(); }
    };
  };
  if (C.hk_ag > 0 && C.hk_ag <= 1) C.hk_ag *= 100;      // bản lưu cũ dùng tỷ lệ 0–1 → đổi sang %
  const rd = () => { ["capital", "min_vol", "max_mk", "fee_m", "fee_t", "fee_ms", "fee_ts", "min_net", "k", "min_n", "warm", "sh_min", "hmax", "cool", "risk", "lev", "max_pos", "daily_stop", "day_target", "max_h", "spread_max", "max_side", "burst", "bx_z", "bx_r", "bx_min", "hk_r", "hk_z", "hk_v", "hk_d1", "hk_d2", "hk_adH", "hk_adD1", "hk_adD2", "hk_w", "hk_h", "hk_size", "hk_sSz", "hk_stop", "hk_tra", "hk_trg", "hk_u40", "hk_ub", "hk_ag", "hk_agX", "hk_max", "hk_gmax", "hk_f6", "hk_knife", "hk_r15", "hk_fund", "hk_mk15", "hk_mkS", "lv_cap", "lv_lev", "lv_daily", "sw_lv_sz", "sw_lv_max"].forEach((k) => { const el = $("#sc_" + k); if (!el) return; const v = numIn(el.value); if (isFinite(v)) C[k] = v; }); };
  f();
  $$("[data-scf]").forEach((b) => (b.onclick = () => { window.__scF = b.dataset.scf; viewScalp(); }));
  $$("[data-scg]").forEach((b) => (b.onclick = () => { window.__scG = b.dataset.scg; const y = scrollY; viewScalp().then(() => scrollTo(0, y)); }));
  $$("[data-scc]").forEach((b) => (b.onclick = () => { window.__scC = b.dataset.scc; const y = scrollY; viewScalp().then(() => scrollTo(0, y)); }));
  $$("[data-qsz]").forEach((b) => (b.onclick = async () => { C.lq_sz = +b.dataset.qsz; delete C.syms; if (await Store.put("scalp", C)) { toast(`Cỡ lệnh thật 📐: ${C.lq_sz}% vốn`); viewScalp(); } }));
  $$("[data-qmx]").forEach((b) => (b.onclick = async () => { C.lq_max = +b.dataset.qmx; delete C.syms; if (await Store.put("scalp", C)) { toast(`Tối đa ${C.lq_max} lệnh thật mỗi phương pháp`); viewScalp(); } }));
  // 🧪 khuôn thẻ phương pháp thử nghiệm: mở/đóng, nhảy tới thẻ, chỉnh thông số, lưu / về chuẩn, công tắc Giữ nhiều ngày
  $$("details[data-lmo]").forEach((d) => (d.ontoggle = () => { (window.__lmO ||= {})[d.dataset.lmo] = d.open; }));
  $$("[data-lmgo]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); const el = $("#lm-" + a.dataset.lmgo); if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - (($(".sc-tabs")?.getBoundingClientRect().bottom) || 70) - 10, behavior: "smooth" }); }));
  const lmDirty = (sec) => { if (!sec) return; const b = sec.querySelector("[data-lmsave]"); if (b) b.disabled = false; const m = sec.querySelector(".lm-dm"); if (m) { m.textContent = "● Có thay đổi chưa lưu"; m.className = "warn lm-dm"; } };
  $$("[data-lmb]").forEach((b) => (b.onclick = () => { const on = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", on); b.classList.toggle("on", on); b.querySelector("span").textContent = on ? "Bật" : "Tắt"; lmDirty(b.closest(".lm")); }));
  $$("[data-lmg] button").forEach((b) => (b.onclick = () => { b.parentElement.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); lmDirty(b.closest(".lm")); }));
  $$("[data-lmf]").forEach((i) => (i.oninput = () => lmDirty(i.closest(".lm"))));
  const lmRead = (sec) => {
    const out = {}, top = {};
    sec.querySelectorAll("[data-lmrow]").forEach((r) => {
      const f = r.dataset.lmrow.split("|")[2], t = r.dataset.type, d = r.dataset.def; let v;
      if (t === "n") { const i = r.querySelector("input"); v = numIn(i.value) / (+i.dataset.mul || 1); if (!isFinite(v)) return; v = +v.toFixed(6); if (i.dataset.top) { top[f] = v; return; } }
      else if (t === "b") v = r.querySelector("[data-lmb]").getAttribute("aria-checked") === "true";
      else { v = r.querySelector("[data-lmg] .on")?.dataset.v; if (v == null) return; if (/^-?\d+(\.\d+)?$/.test(v) && /^-?\d/.test(d)) v = +v; }
      if (String(v) !== d) out[f] = v;
    });
    return { out, top };
  };
  const lmKeep = (sc, k) => (sc === "swx" && C.swx?.[k]?.on === false ? { on: false } : sc === "lx" ? { ...(C.lx?.[k]?.paper ? { paper: true } : {}), ...(C.lx?.[k]?.live ? { live: true } : {}) } : {});
  $$("[data-lmsave]").forEach((b) => (b.onclick = async () => {
    const [sc, k] = b.dataset.lmsave.split("|"), { out, top } = lmRead(b.closest(".lm"));
    if (C.sw_lv_pump && (+top.sw_lv_sz > +C.sw_lv_sz || +top.sw_lv_max > +C.sw_lv_max) && !(await askOk(`Tăng cỡ Short coin vừa bơm trên Binance ${C.lv_env === "live" ? "TIỀN THẬT" : "Demo"}: ${C.sw_lv_sz}% → ${top.sw_lv_sz}% vốn/lệnh, tối đa ${C.sw_lv_max} → ${top.sw_lv_max} lệnh (x1, không cắt lỗ)?`))) return;
    if (sc === "lx" && C.lx?.[k]?.live && +out.lsz > (+C.lx[k].lsz || 100) && !(await askOk(`Tăng tổng vị thế mục tiêu của danh mục này trên Binance ${C.lv_env === "live" ? "TIỀN THẬT" : "Demo"}: ${+C.lx[k].lsz || 100}% → ${out.lsz}% số dư? Áp dụng từ lần đổi danh mục kế tiếp.`))) return;
    C[sc] = { ...(C[sc] || {}), [k]: { ...lmKeep(sc, k), ...out } }; Object.assign(C, top); delete C.syms;
    if (await Store.put("scalp", C)) { toast(Object.keys(out).length ? `Đã lưu ${Object.keys(out).length} thông số khác chuẩn – áp dụng cho lệnh mới trong ≤ 30 giây` : "Đã lưu – đang dùng mức chuẩn"); viewScalp(); }
  }));
  $$("[data-lmstd]").forEach((b) => (b.onclick = async () => {
    const [sc, k] = b.dataset.lmstd.split("|");
    if (!(await askOk("Đưa mọi thông số của phương pháp này về mức chuẩn?"))) return;
    C[sc] = { ...(C[sc] || {}), [k]: lmKeep(sc, k) }; if (sc === "swx" && k === "pump") { C.sw_lv_sz = SCALP_DEF.sw_lv_sz; C.sw_lv_max = SCALP_DEF.sw_lv_max; } delete C.syms;
    if (await Store.put("scalp", C)) { toast("Đã về mức chuẩn"); viewScalp(); }
  }));
  // 🧪 bảng thử nghiệm: bật/tắt sàn thử & tiền thật (nút, công tắc trong ngăn kéo, kéo-thả đều đi qua 2 hàm này)
  const lbEnv = () => (C.lv_env === "live" ? "tiền thật" : "Binance Demo");
  const lbSave = async (msg, fx) => { delete C.syms; if (await Store.put("scalp", C)) { if (fx) window.__lbFx = fx; toast(msg); window.__scUseCache = false; await viewScalp(); return true; } return false; };
  const lbPaper = async (m, on) => {
    if (m.paper.on === on) return false;
    if (m.main) {
      if (!on && !(await iosSheet({ title: `Tắt ${m.ico} ${m.name} trên sàn thử?`, body: m.k === "hook" ? `Ngừng đặt lệnh chờ ảo trên sàn thử; lệnh đang mở vẫn được quản lý tới khi đóng.${C.lv_on && C.lv_hk !== false ? "<br><b>Tiền thật vẫn chạy</b> – tắt riêng ở khúc 💰." : ""}` : `Ngừng lướt giây trên sàn thử; lệnh đang mở vẫn giữ tới khi đóng.${C.lq_sec ? " <b>Tiền thật lướt giây đi theo sàn thử nên cũng tắt.</b>" : ""}<br><b>Máy chủ riêng nhẹ hẳn:</b> thôi nhận sổ lệnh của mọi coin (chỉ còn giá khớp – đủ cho Bắt râu sập), thôi học từng giây, bỏ luồng spot nếu Bắt râu không đánh spot.`, ok: "Tắt", danger: true }))) return false;
      C[m.k === "hook" ? "hk_on" : "sec_on"] = on; if (!on && m.k === "sec") C.lq_sec = false;      // tiền thật lướt giây đi theo sàn thử
      return lbSave(on ? `Đã bật ${m.name} trên sàn thử` : `Đã tắt ${m.name} trên sàn thử`, on ? `paper|${m.k}` : "");
    }
    if (!on && !(await iosSheet({ title: `Tắt ${m.ico} ${esc(m.name)} trên sàn thử?`, body: m.sc === "qx" ? `Lệnh sàn thử đang mở của kiểu chơi này sẽ được đóng.${m.live.on ? `<br><b>Tiền thật đi theo sàn thử nên ${lbEnv()} cũng tắt</b> (lệnh thật đang mở vẫn được quản lý tới khi đóng).` : ""}` : m.sc === "lx" ? `Bot đóng hết ${m.nOpen || 0} vị thế ảo của danh mục này ở giá thị trường (đã tính phí).${m.live.on ? `<br><b>Khúc ${lbEnv()} chạy riêng nên vẫn bật</b> – muốn tắt thì gạt khúc bên cạnh.` : ""}` : "Chỉ ngừng mở lệnh mới – lệnh đang mở vẫn giữ tới khi hết giờ (hoặc anh đóng tay).", ok: "Tắt", danger: true }))) return false;
    if (m.sc === "qx") {
      if (on && C.q_on === false) { QK.forEach((x) => (C["q_" + x] = false)); C.q_on = true; }      // công tắc tổng cũ đang tắt → chỉ bật đúng cái này
      C["q_" + m.k] = on; if (!on) C["lq_" + m.k] = false;
    } else if (m.sc === "lx") C.lx = { ...(C.lx || {}), [m.k]: { ...(C.lx?.[m.k] || {}), paper: on } };
    else { const o = { ...(C.swx?.[m.k] || {}) }; if (on) delete o.on; else o.on = false; C.swx = { ...(C.swx || {}), [m.k]: o }; }
    return lbSave(on ? (m.paper.srvOld ? `Đã bật ${m.name} trên sàn thử – có lệnh sau khi máy chủ riêng cập nhật bản mới` : `Đã bật ${m.name} trên sàn thử – bot đọc trong ≤ 30 giây`) : `Đã tắt ${m.name} trên sàn thử`, on ? `paper|${m.k}` : "");
  };
  const lbLive = async (m, on) => {
    if (m.live.none) { toast(`${m.name}: không hỗ trợ tiền thật – ${m.live.none}`); return false; }
    if (m.live.on === on) return false;
    const LVLx = C.lv_env === "live";
    if (!on && m.sc === "lx" && m.nlv && !(await iosSheet({ title: `Tắt ${m.ico} ${esc(m.name)} trên ${LVLx ? "Binance thật" : "Binance Demo"}?`, body: `Bot đóng hết <b>${m.nlv} vị thế</b> của danh mục này trên Binance bằng lệnh thị trường trong khoảng 1 phút.`, ok: "Tắt & đóng hết", danger: true }))) return false;
    if (on) {
      if (!C.lv_on) { if (await iosSheet({ title: "Tài khoản Binance của bot đang tắt", body: `Muốn đánh ${esc(m.name)} trên Binance thì bật tài khoản trước ở ⚙️ Thiết lập → 💵 Binance (chọn Demo hoặc tiền thật, hạn mức, đòn bẩy), rồi quay lại gạt công tắc này.`, ok: "Mở Thiết lập" })) scTabGo("set"); return false; }
      const R = m.R, body = m.main && m.k === "sec" ? `Mỗi lệnh lướt giây trên sàn thử → bot vào lệnh thị trường y hệt trên Binance (${C.lq_sz || 5}% vốn, ký quỹ cô lập x${C.lv_lev || 2}, cắt lỗ đặt sẵn trên sàn, tối đa ${C.lq_max || 2} lệnh cùng lúc) và đóng cùng lúc với sàn thử.${C.sec_on === false ? " <b>Sàn thử lướt giây sẽ được bật cùng</b> (tiền thật đi theo sàn thử)." : ""}<br><br><b class="down">Lướt giây trên sàn thử đang lỗ sau phí${bsec?.n ? ` (${nf(bsec.bps / bsec.n, 0)} bps/lệnh, ${bsec.n} lệnh)` : ""}</b>; lệnh thật vào/ra trễ hơn sàn thử ~0,5–1 giây nên thường còn tệ hơn. Chỉ nên bật Demo để thử.` : m.main ? `Bot đặt lệnh Bắt râu sập trên tài khoản Binance theo thiết lập ở ⚙️ Thiết lập → 💵 Binance (${C.lv_all ? "toàn bộ số dư" : `tối đa ${C.lv_cap} USDT`}, x${C.lv_lev}, ngừng khi lỗ ${C.lv_daily}% trong ngày).${LVLx && !C.lv_live_ok ? "<br><b>Chưa xác nhận tiền thật</b> – vào ⚙️ Thiết lập → 💵 để xác nhận trước." : ""}` : m.sc === "qx"
        ? `Mỗi tín hiệu: lệnh thị trường <b>${C.lq_sz || 5}% vốn</b> (mỗi chân ≥ ~5,5 USDT), ký quỹ cô lập x${C.lv_lev || 2}, cắt lỗ đặt sẵn trên sàn, tối đa ${C.lq_max || 2} lệnh cùng lúc. Lệnh thật đi theo đúng lệnh sàn thử${m.paper.on ? "" : " – <b>sàn thử sẽ được bật cùng</b>"}.<br><br>${R?.n ? `Kiểm chứng ngoài mẫu: ${R.n} lệnh, thắng ${R.win}%, TB ${R.mean >= 0 ? "+" : ""}${R.mean} bps/lệnh sau phí.` : "Chưa có kết quả kiểm chứng ngoài mẫu."}${m.edge ? "" : " <b class=\"down\">Chưa có lợi thế sau phí.</b>"} Quá khứ không bảo đảm tương lai.`
        : m.sc === "lx" ? (() => { const E = m.est;
          return `<div class="sc-lvwarn">🚨 <b>Giữ nhiều vị thế cùng lúc</b> – ${esc(m.live.risk)}${m.lab.warn ? "; rà soát độc lập cho thấy con số quá khứ cao hơn nhiều so với kỳ vọng thực tế" : ""}.</div>${m.okNow ? "" : `<div class="sc-lvwarn">⛔ <b>Kiểm chứng cả giai đoạn đang LỖ ${m.lxLoss}</b> (${m.lxYr}/năm, sau phí) – phương pháp này chưa từng có lời trên dữ liệu quá khứ. Anh vẫn bật thì bot đánh theo danh mục hằng ngày dù lỗ, không tự dừng vì "không còn lời".</div>`}Mỗi ngày phòng thử nghiệm công bố danh mục → bot đặt lệnh thị trường trên Binance cho các mã có tỉ trọng ≥ ${m.wmin}%: cỡ mỗi mã = tỉ trọng × <b>${nf(m.lsz, 0)}% số dư</b>, <b>nhỏ hơn lệnh nhỏ nhất của sàn (~5–6 USDT) thì nâng lên đúng mức nhỏ nhất</b>; ký quỹ cô lập x${C.lv_lev || 2}, cắt lỗ −20% đặt sẵn trên sàn cho từng mã. Mã rời danh mục thì đóng, mã mới thì mở; <b>tắt công tắc = đóng hết</b>.${m.tgAll > m.tgN ? `<br><br><b class="down">Danh mục hôm nay có ${m.tgAll} mã nhưng chỉ ${m.tgN} mã đạt tỉ trọng ≥ ${m.wmin}%</b> → tiền thật chỉ giữ ${m.tgN}/${m.tgAll} mã, kết quả sẽ lệch so với kiểm chứng (sàn thử thì giữ đủ).` : ""}${E ? `<br><br>Ước tính với danh mục hôm nay: <b>${E.n} lệnh</b> × ~${nf(E.each, 1)} USDT ≈ <b>${nf(E.N, 0)} USDT</b> vị thế trên số dư <b>${nf(E.bal, 0)} USDT</b> (≈ ${nf(E.x, 1)}× số dư, ký quỹ ≈ ${nf(E.N / E.lev, 0)} USDT).${E.N > E.cap ? ` <b class="down">Vượt 🛡️ giới hạn an toàn của tài khoản (tối đa ≈ ${nf(E.cap, 0)} USDT vị thế) → bot chỉ mở được khoảng ${Math.min(E.n, E.fit)}/${E.n} mã, ưu tiên tỉ trọng lớn, phần còn lại bỏ qua</b> – kết quả sẽ lệch so với kiểm chứng.` : ""}` : ""}<br><br>🛡️ Giới hạn an toàn dùng chung cả tài khoản: đang giữ danh mục này thì Bắt râu sập và các kiểu khác còn ít chỗ để vào lệnh hơn.${m.live.srvOld ? "<br><br><b>Máy chủ riêng chưa có bản này</b> – bật xong cần cập nhật máy chủ (" + SRV("") + ") thì mới có lệnh." : ""}`; })()
        : m.k === "list" ? `<div class="sc-lvwarn">🚨 <b>Kiểu chơi rủi ro cao</b> – ${esc(m.live.risk)}. Coin mới niêm yết có thể tăng gấp nhiều lần trong vài ngày; mỗi lệnh có thể <b>mất trắng</b> phần tiền của lệnh đó.</div>24–30 giờ sau khi một coin lên Binance futures → Short <b>${C.sw_lv_sz}% vốn</b> mỗi lệnh (tối thiểu ~5,5 USDT), ký quỹ cô lập x1, giữ ${(X.sw?.list?.hold || 336) / 24} ngày, <b>không cắt lỗ</b>, tối đa ${C.sw_lv_max} lệnh cùng lúc (tính chung với Short coin vừa bơm).<br>Giá tăng gấp đôi → sàn thanh lý, mất đúng phần tiền của lệnh đó, không hơn.${m.live.srvOld ? "<br><br><b>Máy chủ riêng chưa có bản này</b> – bật xong cần cập nhật máy chủ (" + SRV("") + ") thì mới có lệnh." : ""}`
        : `Lúc 7:00 sáng, coin tăng ≥ ${X.sw?.pump?.chg || 100}%/24h → Short <b>${C.sw_lv_sz}% vốn</b> mỗi lệnh (tối thiểu ~5,5 USDT), x1, giữ ${(X.sw?.pump?.hold || 168) / 24} ngày, <b>không cắt lỗ</b>, tối đa ${C.sw_lv_max} lệnh cùng lúc.<br>Giá tăng gấp đôi → mất trắng phần tiền của lệnh đó.`;
      // ⚠️ sàn thử chưa chứng minh có lời (Jason 07/11/2026): < 10 lệnh đã đóng hoặc tổng lời/lỗ ≤ 0 → cảnh báo đỏ ở đầu bảng xác nhận, nút bấm chờ lâu hơn
      const PP = m.pp || { n: 0, pnl: 0 }, PMIN = 10, notYet = PP.n < PMIN || !(PP.pnl > 0);
      const warn = !notYet ? "" : `<div class="sc-lvwarn">⚠️ <b>Sàn thử chưa thấy lời</b> – ${PP.n ? `${nf(PP.n, 0)} lệnh đã đóng, tổng <b class="${cls(PP.pnl)}">${usd2s(PP.pnl)}</b>${PP.n < PMIN ? ` (chưa đủ ${PMIN} lệnh để biết)` : " – đang lỗ sau phí"}` : "chưa có lệnh nào đã đóng"}. Nên để chạy sàn thử tới khi có ít nhất ${PMIN} lệnh và tổng lời dương rồi mới đánh ${LVLx ? "tiền thật" : "Demo"}.</div>`;
      if (!(await iosSheet({ title: `${notYet ? "⚠️ " : ""}Bật ${m.ico} ${esc(m.name)} trên ${LVLx ? "Binance thật" : "Binance Demo"}?`, body: warn + body, ok: notYet ? (LVLx ? "Vẫn tiếp tục" : "Vẫn bật trên Demo") : LVLx ? "Tiếp tục" : "Bật trên Demo", danger: LVLx || notYet || m.k === "list" || m.sc === "lx", wait: (m.k === "list" || m.sc === "lx") && LVLx ? 5000 : LVLx ? (notYet ? 4000 : 1500) : notYet ? 1500 : 0 }))) return false;
      if (LVLx && !(await askHold({ title: `${bi("Đánh tiền thật với", "Real money with")} ${esc(m.name)}`, lead: bi("Bước cuối. Xem lại con số rồi giữ nút 3 giây.", "Last step. Check the figures, then hold for 3 seconds."), F: lvFacts(C, m.sc === "lx" && m.est ? [[bi("Mở khoảng", "Opens about"), bi(`${m.est.n} lệnh`, `${m.est.n} trades`), bi(`mỗi lệnh ~$${nf(m.est.each, 1)}`, `~$${nf(m.est.each, 1)} each`)]] : m.k === "list" || m.k === "pump" ? [[bi("Mỗi lệnh dùng", "Per trade"), `${nf(C.sw_lv_sz, 1)}%`, bi("vốn, không cắt lỗ", "of capital, no stop")]] : []), ok: bi("Giữ để bật tiền thật", "Hold to go live") }))) { toast("Chưa bật – vẫn như cũ"); return false; }
    }
    if (m.main && m.k === "hook") C.lv_hk = on;
    else if (m.main) { C.lq_sec = on; if (on) C.sec_on = true; }
    else if (m.sc === "qx") { if (on) { if (C.q_on === false) { QK.forEach((x) => (C["q_" + x] = false)); C.q_on = true; } C["q_" + m.k] = true; } C["lq_" + m.k] = on; }
    else if (m.sc === "lx") { const o = { ...(C.lx?.[m.k] || {}), live: on }; if (on && !m.okNow) o.any = true; else delete o.any; if (on) o.lvAt = Date.now(); else delete o.lvAt; C.lx = { ...(C.lx || {}), [m.k]: o }; }      // lvAt: mốc anh xác nhận (máy chủ chỉ vào lệnh thật khi mốc này sau 15/12/2026 – worker/labx.js LX_ARM)      // any: anh đã chấp nhận chạy dù kiểm chứng lỗ
    else if (m.k === "list") C.sw_lv_list = on;
    else C.sw_lv_pump = on;
    if (m.sc === "lx") return lbSave(on ? `Đã bật ${m.name} trên ${lbEnv()} – bot vào danh mục trong vài phút` : `Đã tắt ${m.name} trên ${lbEnv()} – bot đang đóng các vị thế của danh mục này`, on ? `live|${m.k}` : "");
    return lbSave(on ? `Đã bật ${m.name} trên ${lbEnv()} – áp dụng cho tín hiệu MỚI` : `Đã tắt ${m.name} trên ${lbEnv()} – lệnh đang mở vẫn được quản lý tới khi đóng`, on ? `live|${m.k}` : "");
  };
  const lbMove = async (k, from, to) => {      // kéo-thả: lib → paper / live = bật · paper → live = bật tiền thật · live → paper = tắt tiền thật · → lib = tắt nơi kéo ra
    const m = LB?.MM[k]; if (!m || from === to) return;
    if (to === "paper") return from === "live" ? lbLive(m, false) : m.paper.on ? toast(`${m.name} đang đánh sàn thử rồi`) : lbPaper(m, true);
    if (to === "live") return m.live.on ? toast(`${m.name} đang đánh ${lbEnv()} rồi`) : lbLive(m, true);
    if (to === "lib") return from === "live" ? lbLive(m, false) : from === "paper" ? lbPaper(m, false) : null;
  };
  $$("[data-lb2go]").forEach((b) => (b.onclick = () => { const c = document.getElementById("lb2-" + b.dataset.lb2go); if (!c) return; c.scrollIntoView({ behavior: "smooth", block: "center" }); c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); }));
  $$("[data-lxgo]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); window.__lmOpen = null; window.__lb2Go = b.dataset.lxgo; if (window.__scTab !== "pm") { scTabGo("cand"); return; } window.__scPm = "cand"; lsSet("scpm", "cand"); window.__scUseCache = true; viewScalp(); }));
  if (window.__lb2Go) { const c = document.getElementById("lb2-" + window.__lb2Go); if (c) { window.__lb2Go = null; requestAnimationFrame(() => { c.scrollIntoView({ block: "center" }); c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); }); } }
  $$("[data-vfy]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [k, wk] = b.dataset.vfy.split("|"); vfSheet(LB?.MM[k], (VFY?.runs || []).find((r) => r.wk === wk)); }));
  $$("[data-lbclpb]").forEach((h) => (h.onclick = (e) => { if (!e.target.closest("button")) h.querySelector(".lb-clp")?.click(); }));
  $$("[data-lbclp]").forEach((b) => (b.onclick = () => { const k = b.dataset.lbclp, g = b.closest(".lb-sg"), LBC = (window.__lbClp ||= {}); if (!g) return; const c = !g.hasAttribute("data-clp");      // 🗂️ thu gọn / mở 1 nhóm (Đang bật · Chưa bật) – nhớ trên máy
    g.toggleAttribute("data-clp", c); if (c) LBC[k] = 1; else if (k === "bad") LBC[k] = false; else delete LBC[k]; lsSet("lbclp", LBC);      /* nhóm Loại mặc định thu gọn → mở ra phải nhớ "false" */ b.setAttribute("aria-expanded", String(!c)); b.textContent = c ? bi("Mở ra", "Show") : bi("Thu gọn", "Hide"); }));
  // 📊 xếp hạng phương pháp (🧩 Lời/lỗ từng phương pháp – Jason 17/12/2026): bấm / chuột phải / giữ lâu 1 dòng → menu ngay tại chỗ:
  //    bật / tắt Binance (thật luôn trên) & sàn thử – đi qua CÙNG lbLive / lbPaper (bảng xác nhận 2 bước, bước cuối giữ nút 3 giây) · chỉnh thông số = mở ngăn chi tiết của phương pháp
  const lvmMenu = (row) => {
    const k = row.dataset.lvmm, m = LB?.MM?.[k], nm = row.dataset.lvmn || k, LVLx = C.lv_env === "live", accN = LVLx ? "Binance thật" : "Binance Demo", it = [];
    if (k === "man") it.push({ label: "📒 " + bi("Xem sổ lệnh →", "Open trade book →"), go: "j" });
    else if (m) {
      if (!m.live.none) it.push({ label: `${LVLx ? "💰" : "🟡"} ${m.live.on ? bi(`Tắt trên ${accN}`, `Turn off on ${accN}`) : bi(`Bật trên ${accN}`, `Turn on on ${accN}`)}`, sub: m.live.on ? (m.nlv ? bi(`đang bật · ${m.nlv} vị thế`, `on · ${m.nlv} positions`) : bi("đang bật", "on")) : bi("đang tắt", "off"), on: !!m.live.on, go: "l" });
      it.push({ label: `🧪 ${m.paper.on ? bi("Tắt trên sàn thử", "Turn off on paper") : bi("Bật trên sàn thử", "Turn on on paper")}`, sub: m.paper.on ? bi("đang bật", "on") : bi("đang tắt", "off"), on: !!m.paper.on, go: "p" });
      it.push({ label: "⚙️ " + bi("Chỉnh thông số & xem chi tiết →", "Settings & details →"), go: "d" });
    } else it.push({ label: "⚙️ " + bi("Mở bảng phương pháp →", "Open methods board →"), go: "b" });
    pickMenu(row, nm, it, (x) => { if (x.go === "l") lbLive(m, !m.live.on); else if (x.go === "p") lbPaper(m, !m.paper.on); else if (x.go === "d") { window.__lmOpen = k; scTabGo("lab"); } else if (x.go === "b") scTabGo("lab"); else location.hash = `#/bot/journal/${LVE}`; });
  };
  { const eb = $("#lvEqBox"); if (eb) {      // gắn 1 lần vào khung (khung vẽ lại bên trong khi đổi khoảng / cách xem vẫn giữ)
    const rowOf = (e) => e.target.closest?.("[data-lvmm]");
    eb.onclick = (e) => { const r = rowOf(e); if (r) lvmMenu(r); };
    eb.oncontextmenu = (e) => { const r = rowOf(e); if (!r) return; e.preventDefault(); if (r.getAttribute("aria-expanded") !== "true") lvmMenu(r); };      // chuột phải · Android giữ lâu
    eb.onkeydown = (e) => { const r = rowOf(e); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); lvmMenu(r); } };
  } }
  $$("[data-lbt]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [w, k] = b.dataset.lbt.split("|"), m = LB?.MM[k]; if (!m) return; if (w === "paper") lbPaper(m, !m.paper.on); else lbLive(m, !m.live.on); }));
  // ngăn kéo chi tiết: bên phải (máy tính) / trượt từ dưới (điện thoại); giữ mở sau khi lưu
  document.querySelectorAll("body > .lb-dr").forEach((x) => x.remove());
  const DR = $("#lbDr");
  if (DR) {
    document.body.appendChild(DR);      // ra ngoài #app: không bị hiệu ứng chuyển trang làm lệch vị trí cố định
    const show = (k, anim = true) => { DR.querySelectorAll("[data-lbdr]").forEach((c) => (c.hidden = c.dataset.lbdr !== k)); const was = !DR.hidden && DR.classList.contains("on"); DR.hidden = false; window.__lmOpen = k; if (!anim || was) DR.classList.add("on", "now"); else { DR.classList.remove("now"); void DR.offsetWidth; requestAnimationFrame(() => DR.classList.add("on")); } /* đọc lại bố cục 1 lần → có trạng thái đầu để trượt mượt */ DR.querySelector(".lb-dr-p").scrollTop = window.__lbDrY?.[k] || 0; document.documentElement.classList.add("lb-lock"); };
    const hide = () => { window.__lmOpen = null; DR.classList.remove("on", "now"); document.documentElement.classList.remove("lb-lock"); setTimeout(() => { if (!DR.classList.contains("on")) DR.hidden = true; }, 260); };
    DR.querySelector(".lb-dr-p").addEventListener("scroll", (e) => { if (window.__lmOpen) (window.__lbDrY ||= {})[window.__lmOpen] = e.target.scrollTop; }, { passive: true });
    $$("[data-lbopen]").forEach((b) => (b.onclick = () => show(b.dataset.lbopen)));
    DR.querySelectorAll("[data-lbclose]").forEach((b) => (b.onclick = hide));
    // điện thoại: vuốt vạch kéo (hoặc vuốt xuống khi đang ở đầu nội dung) để đóng; nền mờ không cuộn trang bên dưới
    { const P = DR.querySelector(".lb-dr-p"), BG = DR.querySelector(".lb-dr-bg"); let sy = null, dy = 0, t0 = 0, fromH = false;
      BG.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
      P.addEventListener("touchstart", (e) => { if (!matchMedia("(max-width:640px)").matches) return; fromH = !!e.target.closest(".lb-dr-h"); if (!fromH && P.scrollTop > 0) { sy = null; return; } sy = e.touches[0].clientY; dy = 0; t0 = Date.now(); }, { passive: true });
      P.addEventListener("touchmove", (e) => {
        if (sy == null) return; dy = e.touches[0].clientY - sy;
        if (dy <= 0) { if (fromH) e.preventDefault(); else { sy = null; P.style.transform = ""; P.style.transition = ""; BG.style.opacity = ""; } return; }
        e.preventDefault(); P.style.transition = "none"; P.style.transform = `translateY(${dy}px)`; BG.style.opacity = String(1 - Math.min(dy / 500, 0.7));
      }, { passive: false });
      const end = () => { if (sy == null) return; sy = null; const v = dy / Math.max(1, Date.now() - t0); P.style.transition = ""; BG.style.opacity = ""; if (dy > 110 || (dy > 30 && v > 0.6)) { hide(); P.style.transform = ""; } else P.style.transform = ""; };
      P.addEventListener("touchend", end); P.addEventListener("touchcancel", end); }
    if (!window.__lbKey) { window.__lbKey = 1; addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector("body > .lb-dr.on")) document.querySelector("body > .lb-dr [data-lbclose]")?.click(); }); addEventListener("hashchange", () => { if (!location.hash.startsWith("#/bot/scalp")) { document.querySelectorAll("body > .lb-dr").forEach((x) => x.remove()); document.documentElement.classList.remove("lb-lock"); window.__lmOpen = null; } }); }
    if (window.__lmOpen && LB?.MM[window.__lmOpen]) show(window.__lmOpen, false); else document.documentElement.classList.remove("lb-lock");
  } else document.documentElement.classList.remove("lb-lock");
  // hiệu ứng thẻ vừa thả vào cột
  if (window.__lbFx) { const [c, k] = window.__lbFx.split("|"); window.__lbFx = null; const el = document.querySelector(`#lb .lb-r[data-lbk="${k}"] .lb-seg.${c === "paper" ? "p" : "l"}`); if (el) { const g = el.closest(".lb-sg[data-clp]"); if (g) { g.removeAttribute("data-clp"); const b = g.querySelector(".lb-clp"); if (b) { b.setAttribute("aria-expanded", "true"); b.textContent = bi("Thu gọn", "Hide"); } }      /* chỉ mở lần này, không đổi lựa chọn đã nhớ */
      el.classList.add("lb-pop"); const r = el.getBoundingClientRect(); if (r.top < 120 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }
  // kéo-thả bằng con trỏ (chuột + cảm ứng): giữ ⠿ để kéo; gần mép màn hình thì tự cuộn
  const lbOk = (k, from, to) => { const m = LB?.MM[k]; if (!m || to === from) return null; if (to === "live") return !m.live.none && !!C.lv_on; if (to === "lib") return from !== "lib"; return true; };
  $$("#lb [data-lbgrip]").filter((g) => !g.__b && (g.__b = 1)).forEach((g) => g.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const card = g.closest(".lb-card"), k = card.dataset.lbk, from = card.dataset.lbsrc, r = card.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (er) { /* bỏ qua */ }
    const gh = card.cloneNode(true); gh.classList.add("lb-ghost"); gh.style.width = r.width + "px"; document.body.appendChild(gh);
    card.classList.add("lb-src"); document.documentElement.classList.add("lb-dragging");
    let over = null, y = e.clientY, raf = 0;
    const mv = (ev) => {
      y = ev.clientY; gh.style.transform = `translate(${ev.clientX - dx}px,${ev.clientY - dy}px) rotate(1.5deg) scale(1.02)`;
      const hit = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.matches?.("[data-lbcol]")), col = hit ? document.querySelector(`#lb .lb-bg[data-lbcol="${hit.dataset.lbcol}"]`) : null;      // tô sáng CẢ cột
      if (col !== over) { over?.classList.remove("lb-over", "lb-no"); over = col; const ok = col && lbOk(k, from, col.dataset.lbcol); if (col && ok !== null) col.classList.add(ok ? "lb-over" : "lb-no"); }
    };
    const auto = () => { const H = innerHeight, M = 80; if (y < M) scrollBy(0, -Math.ceil((M - y) / 6)); else if (y > H - M) scrollBy(0, Math.ceil((y - H + M) / 6)); raf = requestAnimationFrame(auto); };
    const up = async () => {
      g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); g.removeEventListener("pointercancel", up); cancelAnimationFrame(raf);
      document.documentElement.classList.remove("lb-dragging"); card.classList.remove("lb-src"); gh.remove();
      const to = over?.dataset.lbcol, ok = over && lbOk(k, from, to); over?.classList.remove("lb-over", "lb-no");
      if (to && ok === false) { const m = LB?.MM[k]; toast(to === "live" && !C.lv_on ? "Tài khoản Binance của bot đang tắt – bật ở tab ⚙️ Thiết lập → 💵 trước" : `${m?.name}: không hỗ trợ tiền thật`); return; }
      if (to && ok) await lbMove(k, from, to);
    };
    mv(e); raf = requestAnimationFrame(auto);
    g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
  }));
  if ($("#lvRes")) $("#lvRes").onclick = async () => { await lvResume(C); };
  // ⏸ tạm dừng do anh chọn: lưu mốc pz_until vào thiết lập – trang API gửi cho máy chủ riêng bản đã TẮT mở lệnh mới tới mốc đó, hết giờ tự chạy lại
  if ($("#scPz")) $("#scPz").onclick = async () => { if (await scPauseAsk(C)) viewScalp(); };
  if ($("#scPzOff")) $("#scPzOff").onclick = async () => { if (await scResumeNow(C)) viewScalp(); };
  if ($("#scRes")) $("#scRes").onclick = async () => { C.resume_at = new Date().toISOString(); delete C.syms; await Store.put("scalp", C); toast("Bot sẽ chạy tiếp trong ≤ 30 giây"); viewScalp(); };
  if ($("#scAuto")) $("#scAuto").onclick = () => { const off = !autoOff("scalp"); try { localStorage.setItem("mybit_auto_scalp", off ? "0" : "1"); } catch (e) { /* bỏ qua */ } toast(off ? "Đã dừng tự cập nhật – bấm lại để chạy tiếp" : "Trang tự cập nhật lại"); if (off) $("#scAuto").textContent = "▶ Tự cập nhật"; else softRender(() => viewScalp()); };
  lvEqBind(); cmpMark(); fdPlace();
  $$("[data-menter]").forEach((b0) => (b0.onclick = async () => {      // ✋ VÀO NGAY lệnh chờ Bắt râu sập
    let b = b0; const key = b.dataset.menter, real = b.dataset.mreal === "1", k = key.slice(3), nm = b.dataset.mname;
    const card = b.closest(".sc-oc"), cur = card?.querySelector(".lpx")?.textContent?.trim() || "—";
    const ok = await iosSheet({ title: `Vào ngay ${esc(nm)}?`, danger: real, wait: real ? 1200 : 0, ok: real ? "Vào ngay bằng TIỀN THẬT" : "Vào ngay",
      body: `Huỷ các lệnh chờ còn lại và <b>vào phần còn thiếu bằng lệnh thị trường</b> ở giá hiện tại${/\d/.test(cur) ? ` (~${esc(cur)})` : ""}. Sau đó bot quản lý như lệnh khớp thường: cắt lỗ thảm hoạ ${nf(C.hk_stop, 0)}%${C.hk_tra ? `, cắt lỗ đuổi (lời ≥ ${nf(C.hk_tra / 100, 1)}% thì đóng khi trả lại ${nf(C.hk_trg / 100, 1)}%${C.hk_sTr ? "" : ", chỉ lệnh Long"})` : ""}, giữ tối đa ${nf(C.hk_h, 0)} phút.<br><br><span class="faint">${HK_ENTER_NOTE}</span>` });
    if (!ok) return;
    if (!document.body.contains(b)) b = document.querySelector(`[data-menter="${CSS.escape(key)}"]`) || b;
    const now = new Date().toISOString(), R = {}; for (const [x, t] of Object.entries(C.enter_req || {})) if (Date.now() - Date.parse(t) < 30 * 60e3) R[x] = t;
    scCmd("enter", key, now); R[key] = now; C.enter_req = R; delete C.syms;
    b.disabled = true; b.classList.add("busy"); b.textContent = "Đang gửi…";
    if (await Store.put("scalp", C)) { (window.__mEntering ||= {})[key] = now; toast(real ? "Đã gửi – máy chủ vào lệnh thật trong vài giây" : "Đã gửi – sàn thử vào lệnh trong vài giây"); setTimeout(() => { delete window.__mEntering?.[key]; }, 60e3); }
    else { b.disabled = false; b.classList.remove("busy"); b.textContent = "Vào ngay"; }
  }));
  $$("[data-mclose]").forEach((b0) => (b0.onclick = async () => {
    let b = b0; const key = b.dataset.mclose, real = b.dataset.mreal === "1", pend = /^pp:/.test(key) && /lệnh chờ/.test(b.dataset.mname);
    if (!(await mxAsk(key, b.dataset.mname, real, pend))) return;
    if (!document.body.contains(b)) b = document.querySelector(`[data-mclose="${CSS.escape(key)}"]`) || b;      // trang đã vẽ lại trong lúc xem bảng
    const now = new Date().toISOString(), R = {}; for (const [k, t] of Object.entries(C.close_req || {})) if (Date.now() - Date.parse(t) < 30 * 60e3) R[k] = t;
    scCmd("close", key, now);      // đường nhanh (~1 giây) – thiết lập bên dưới là đường dự phòng (≤ 30 giây)
    R[key] = now; C.close_req = R; delete C.syms;
    b.disabled = true; b.classList.add("busy"); b.textContent = bi("⏳ Đang gửi lệnh đóng…", "⏳ Closing…");
    if (await Store.put("scalp", C)) { (window.__mClosing ||= {})[key] = now; toast(bi("Đã gửi – máy chủ đóng lệnh trong vài giây", "Sent – the server closes it in a few seconds")); setTimeout(() => { delete window.__mClosing?.[key]; }, 90e3); }
    else { b.disabled = false; b.classList.remove("busy"); b.innerHTML = bi("❌ Đóng lệnh", "❌ Close"); }
  })); if (window.__hzInfo) { const d = $(".hz2 > .sc-i"); if (d) d.open = true; }
  hzTop();
  if ($("#scOn")) $("#scOn").onclick = async () => { if (await scToggleOn(C)) viewScalp(); };
  if ($("#scReset")) $("#scReset").onclick = async () => { if (!(await askOk(`Làm lại tài khoản sàn thử với ${usd(C.capital)} (xoá lịch sử lệnh)? Bộ nhớ học được GIỮ nguyên.`))) return; C.reset_at = new Date().toISOString(); delete C.syms; await Store.put("scalp", C); toast("Bot làm lại tài khoản trong ≤ 30 giây"); viewScalp(); };
  if ($("#scWipe")) $("#scWipe").onclick = async () => { if (!(await askOk("Xoá TOÀN BỘ bộ nhớ học (cả bản lưu dùng chung)? Bot sẽ học lại từ đầu và phải chờ thời gian học tối thiểu."))) return; C.wipe_at = new Date().toISOString(); delete C.syms; await Store.put("scalp", C); toast("Bot xoá bộ nhớ học trong ≤ 30 giây"); viewScalp(); };
  if ($("#scDl")) $("#scDl").onclick = async () => { const r = await Store.get("scalpbrain"); if (!r.data) { toast("Chưa có bộ nhớ học được lưu"); return; } const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(r.data)], { type: "application/json" })); a.download = `mybit-scalp-brain-${String(r.data.at || "").slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  // ✋ lệnh tay: mở / đóng khung cắt lỗ – chốt lời, nút % nhanh, gửi lệnh (đường nhanh ~1 giây tới máy chủ riêng)
  // ước tính lời / lỗ nếu chạm mức đang gõ (đã trừ phí đóng) · % so với tiền ký quỹ · mức sai phía giá hiện tại → cảnh báo ngay
  const mfEst = (f) => { if (!f.dataset.q) return; const q = +f.dataset.q, ep = +f.dataset.ep, sd = +f.dataset.sd, mg = q * ep / Math.max(1, +f.dataset.lev || 1), fr = +f.dataset.fr || 0, m = SCL.px[f.dataset.k] || ep;
    [["sl", "[data-mfsl]"], ["tp", "[data-mftp]"]].forEach(([kk, sel]) => { const x = +f.querySelector(sel)?.value || 0, o = f.querySelector(`[data-mfe="${kk}"]`); if (!o) return;
      if (!(x > 0)) { o.className = "mf-est faint"; o.textContent = bi("chưa đặt", "not set"); return; }
      const bad = kk === "sl" ? (sd > 0 ? x >= m : x <= m) : (sd > 0 ? x <= m : x >= m), v = sd * q * (x - ep) - (+f.dataset.f0 || 0) - q * x * fr / 100;
      o.className = "mf-est " + (bad ? "warn" : v >= 0 ? "up" : "down");
      o.textContent = bad ? bi(`phải ${(kk === "sl") === (sd > 0) ? "dưới" : "trên"} giá hiện tại ${px(m)}`, `must be ${(kk === "sl") === (sd > 0) ? "below" : "above"} ${px(m)}`) : `≈ ${v >= 0 ? "+" : "−"}${usd2(Math.abs(v))} · ${v >= 0 ? "+" : "−"}${nf(Math.abs(v / mg * 100), 1)}%`; }); };
  const mfSave = (f) => { (window.__mfDraft ||= {})[f.dataset.mf] = { sl: f.querySelector("[data-mfsl]").value, tp: f.querySelector("[data-mftp]").value, pk: f.querySelector("[data-mfpk]").value, dd: f.querySelector("[data-mfdd]").value, hh: f.querySelector("[data-mfhh]").value }; };
  const mftSync = () => $$(".sc-mx[data-mft]").forEach((x) => x.setAttribute("aria-expanded", String(!!$(`[data-mf="${CSS.escape(x.dataset.mft)}"]`) && !$(`[data-mf="${CSS.escape(x.dataset.mft)}"]`).hidden)));
  $$("[data-mft]").forEach((b) => (b.onclick = () => { const f = $(`[data-mf="${CSS.escape(b.dataset.mft)}"]`); if (f) { f.hidden = !f.hidden; (window.__mfOpen ||= {})[b.dataset.mft] = !f.hidden; if (!f.hidden) { mfEst(f); f.querySelector("[data-mfsl]")?.focus({ preventScroll: true }); } } mftSync(); }));
  $$("[data-mf]").forEach((f) => {
    if (window.__mfOpen?.[f.dataset.mf]) f.hidden = false;
    const d = window.__mfDraft?.[f.dataset.mf]; if (d) { f.querySelector("[data-mfsl]").value = d.sl; f.querySelector("[data-mftp]").value = d.tp; f.querySelector("[data-mfpk]").value = d.pk; f.querySelector("[data-mfdd]").value = d.dd; f.querySelector("[data-mfhh]").value = d.hh; }
    if (f.__b) return; f.__b = 1;      // trang được VÁ (không vẽ lại) → khung cũ còn nguyên, không gắn trình xử lý lần 2
    f.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => { mfSave(f); mfEst(f); })); mfEst(f);
    f.querySelector("[data-mfpk]").addEventListener("change", (e) => {      // chọn lệnh sàn thử → chép giờ đóng còn lại, cắt lỗ / chốt lời (nếu cùng chiều)
      const o = e.target.selectedOptions[0], g = f.querySelector("[data-mfgo]");
      if (o?.value) { const left = Math.max(0, +o.dataset.exp - Date.now()); f.querySelector("[data-mfdd]").value = Math.floor(left / 864e5); f.querySelector("[data-mfhh]").value = +((left % 864e5) / 36e5).toFixed(2);
        // giá cắt lỗ / chốt lời chỉ chép khi CÙNG MÃ + cùng chiều (giá của coin khác đặt vào lệnh này sẽ khớp ngay hoặc vô nghĩa)
        if (o.dataset.c !== g.dataset.c) toast(bi(`Lệnh sàn thử là ${o.dataset.c}, khác mã – chỉ chép giờ đóng (giá cắt lỗ / chốt lời không dùng được cho ${g.dataset.c})`, `That paper trade is ${o.dataset.c}, another coin – only the close time is copied`), { type: "warn" });
        else if (+o.dataset.sd === +g.dataset.sd) { if (+o.dataset.sl > 0) f.querySelector("[data-mfsl]").value = +o.dataset.sl; if (+o.dataset.tp > 0) f.querySelector("[data-mftp]").value = +o.dataset.tp; }
        else toast(bi("Lệnh sàn thử này ngược chiều – chỉ chép giờ đóng", "That paper trade is the opposite side – only the close time is copied"), { type: "warn" }); }
      mfSave(f);
    });
  });
  $$("[data-mfq]").forEach((b) => (b.onclick = () => { const f = b.closest("[data-mf]"), g = f.querySelector("[data-mfgo]"), ep = +g.dataset.ep, sd = +g.dataset.sd, d = +b.dataset.d / 100, m = SCL.px[f.dataset.k] || ep;
    const tb = sd > 0 ? Math.max(m, ep) : Math.min(m, ep), v = b.dataset.mfq === "be" ? ep : b.dataset.mfq === "sl" ? m * (1 - sd * d) : tb * (1 + sd * d);      // cắt lỗ: % từ GIÁ HIỆN TẠI (luôn hợp lệ dù đang lỗ nặng) · chốt lời: % từ mức tốt hơn giữa giá vào và giá hiện tại → luôn là mức CÓ LỜI
    f.querySelector(b.dataset.mfq === "tp" ? "[data-mftp]" : "[data-mfsl]").value = +v.toPrecision(6); mfSave(f); mfEst(f); }));
  $$("[data-mfh]").forEach((b) => (b.onclick = () => { const f = b.closest("[data-mf]"), h = +b.dataset.mfh; f.querySelector("[data-mfdd]").value = h ? Math.floor(h / 24) || "" : ""; f.querySelector("[data-mfhh]").value = h ? h % 24 || "" : ""; mfSave(f); }));
  $$("[data-mfx]").forEach((b) => (b.onclick = () => { const f = b.closest("[data-mf]"); f.hidden = true; if (window.__mfOpen) window.__mfOpen[b.dataset.mfx] = false; delete window.__mfDraft?.[b.dataset.mfx]; mftSync(); }));
  mftSync();
  $$("[data-mfgo]").forEach((b) => (b.onclick = async () => {
    const sym = b.dataset.mfgo, f = b.closest("[data-mf]"), sl = +f.querySelector("[data-mfsl]").value || 0, tp = +f.querySelector("[data-mftp]").value || 0, sl0 = +b.dataset.sl0 || 0, tp0 = +b.dataset.tp0 || 0;
    const sd = +b.dataset.sd, m = SCL.px[sym.replace(/USDT$/, "") + ":F"] || +b.dataset.ep;
    if (sl && (sd > 0 ? sl >= m : sl <= m)) { toast(bi(`Cắt lỗ phải ${sd > 0 ? "thấp" : "cao"} hơn giá hiện tại ${px(m)}`, `Stop must be ${sd > 0 ? "below" : "above"} the current price ${px(m)}`), { type: "warn" }); return; }
    if (tp && (sd > 0 ? tp <= m : tp >= m)) { toast(bi(`Chốt lời phải ${sd > 0 ? "cao" : "thấp"} hơn giá hiện tại ${px(m)}`, `Target must be ${sd > 0 ? "above" : "below"} the current price ${px(m)}`), { type: "warn" }); return; }
    const pk = f.querySelector("[data-mfpk]").value, dd = +f.querySelector("[data-mfdd]").value || 0, hh = +f.querySelector("[data-mfhh]").value || 0, pk0 = b.dataset.pk0 || "", ex0 = +b.dataset.ex0 || 0;
    const exp = dd || hh ? Date.now() + (dd * 24 + hh) * 3600e3 : 0, lkCh = pk !== pk0 || Math.abs(exp - ex0) > 120e3;
    if (sl === sl0 && tp === tp0 && !lkCh) { toast(bi("Không có gì thay đổi", "Nothing changed")); return; }
    const now = new Date().toISOString();
    if (lkCh) await scCmd("close", `mlk:${sym}:${sd}:${Math.round(exp)}:${pk}`, now);
    if (sl !== sl0) await scCmd("close", `mst:${sym}:${sl}`, now);
    if (tp !== tp0) await scCmd("close", `mtp:${sym}:${tp}`, now);
    (window.__mCondBusy ||= {})[sym] = 1; setTimeout(() => { delete window.__mCondBusy?.[sym]; }, 25e3);
    delete window.__mfDraft?.[sym]; if (window.__mfOpen) window.__mfOpen[sym] = false; f.hidden = true;
    toast(bi("Đã gửi – máy chủ đặt lệnh trên Binance trong vài giây", "Sent – the server places it on Binance in a few seconds"));
  }));

  // ⚠ đặt cắt lỗ nhanh (2 / 5 / 10% cách giá hiện tại) – bấm 2 lần cho chắc
  $$("[data-slq]").forEach((b) => (b.onclick = () => { const r = $(`[data-slqr="${b.dataset.slq}"]`); if (!r) return; r.hidden = !r.hidden; b.setAttribute("aria-expanded", String(!r.hidden)); (window.__slqOpen ||= {})[b.dataset.slq] = !r.hidden; }));
  $$("[data-slqr]").forEach((r) => { if (window.__slqOpen?.[r.dataset.slqr]) { r.hidden = false; $(`[data-slq="${r.dataset.slqr}"]`)?.setAttribute("aria-expanded", "true"); } });
  $$("[data-slgo]").forEach((b) => (b.onclick = async () => {
    const sym = b.dataset.slgo, sl = +b.dataset.sl, sd = +b.dataset.sd, m = SCL.px[sym.replace(/USDT$/, "") + ":F"];
    if (m && (sd > 0 ? sl >= m : sl <= m)) { toast(bi(`Giá đã chạy qua ${px(sl)} – chọn mức xa hơn`, `Price is already past ${px(sl)} – pick a wider stop`), { type: "warn" }); return; }
    if (!tap2(b, bi(`Bấm lần nữa: cắt lỗ ${px(sl)}`, `Tap again: stop ${px(sl)}`))) return;
    b.disabled = true; await scCmd("close", `mst:${sym}:${sl}`, new Date().toISOString());
    (window.__mCondBusy ||= {})[sym] = 1; setTimeout(() => { delete window.__mCondBusy?.[sym]; }, 25e3); if (window.__slqOpen) window.__slqOpen[sym] = false;
    toast(bi(`Đã gửi cắt lỗ ${px(sl)} – máy chủ đặt trên Binance trong vài giây`, `Stop ${px(sl)} sent – placed on Binance in a few seconds`));
  }));
  // ⏱ giữ tiếp: +6 giờ / +1 ngày / +3 ngày tính từ giờ hẹn hiện tại (bỏ đóng theo lệnh sàn thử) · Bỏ hẹn = giữ tới khi anh tự đóng
  $$("[data-mext]").forEach((b) => (b.onclick = async () => {
    const sym = b.dataset.mext, h = +b.dataset.h, sd = +b.dataset.sd, exp = h ? Math.max(+b.dataset.ex0 || 0, Date.now()) + h * 3600e3 : 0;
    b.disabled = true; await scCmd("close", `mlk:${sym}:${sd}:${Math.round(exp)}:`, new Date().toISOString());
    toast(h ? bi(`Đã gia hạn – tự đóng lúc ${new Date(exp).toLocaleString(LOC, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}`, `Extended – closes at ${new Date(exp).toLocaleString(LOC, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}`) : bi("Đã bỏ hẹn đóng – lệnh giữ tới khi anh tự đóng", "Timer removed – the trade stays until you close it"));
  }));
  // 🧪 chép thiết lập từ lệnh sàn thử: chọn lệnh → xem trước sẽ chép gì → gửi máy chủ (hẹn đóng theo lệnh đó + cắt lỗ / chốt lời nếu cùng mã & chiều)
  $$("[data-mpk]").forEach((b) => (b.onclick = (ev) => {
    const sym = b.dataset.mpk, c0 = b.dataset.c, sd = +b.dataset.sd, O = window.__mpkO?.[sym] || []; if (!O.length) return;
    const left = (t) => { const H = Math.round(Math.max(0, t - Date.now()) / 36e5), d = Math.floor(H / 24), h = H % 24; return d ? bi(`${d} ngày ${h} giờ`, `${d}d ${h}h`) : bi(`${h} giờ`, `${h}h`); };
    pickMenu(ev.currentTarget, bi("Chép thiết lập từ lệnh sàn thử", "Copy setup from a paper trade"), O.map((x, i) => { const same = x.c === c0 && x.sd === sd;
      return { k: i, label: `🧪 <b>${esc(x.c)}</b> ${x.sd > 0 ? "Long" : "Short"} · ${esc(x.nm)}`, sub: [x.exp ? bi(`đóng sau ${left(x.exp)}`, `closes in ${left(x.exp)}`) : "", same ? [x.sl > 0 ? bi(`cắt lỗ ${px(x.sl)}`, `stop ${px(x.sl)}`) : bi("không cắt lỗ", "no stop"), x.tp > 0 ? bi(`chốt ${px(x.tp)}`, `target ${px(x.tp)}`) : ""].filter(Boolean).join(" · ") : bi("khác mã / chiều – chỉ chép giờ đóng", "other coin / side – close time only")].filter(Boolean).join(" · ") }; }), async (it) => {
      const x = O[it.k], same = x.c === c0 && x.sd === sd, m = SCL.px[c0 + ":F"] || 0, ok = (v, isSl) => v > 0 && (!m || (isSl ? (sd > 0 ? v < m : v > m) : (sd > 0 ? v > m : v < m)));
      const sl = same && ok(x.sl, 1) ? x.sl : 0, tp = same && ok(x.tp, 0) ? x.tp : 0, skip = same && ((x.sl > 0 && !sl) || (x.tp > 0 && !tp));
      const L = [x.exp ? bi(`• Tự đóng cùng lúc lệnh sàn thử ${x.c} ${x.sd > 0 ? "Long" : "Short"} (sau ${left(x.exp)})`, `• Close together with the paper trade (in ${left(x.exp)})`) : bi(`• Đóng theo lệnh sàn thử ${x.c}`, `• Close with paper trade ${x.c}`), sl ? bi(`• Cắt lỗ ${px(sl)} (lệnh điều kiện trên Binance)`, `• Stop ${px(sl)} on Binance`) : "", tp ? bi(`• Chốt lời ${px(tp)} (lệnh điều kiện trên Binance)`, `• Target ${px(tp)} on Binance`) : "", skip ? bi("• Bỏ qua mức giá đã bị giá hiện tại vượt qua", "• Skips levels price has already crossed") : "", !same ? bi("• Lệnh sàn thử khác mã / chiều nên không chép cắt lỗ, chốt lời", "• Different coin / side: stop & target not copied") : ""].filter(Boolean).join("\n");
      if (!(await askOk(bi(`Chép thiết lập sang lệnh thật ${c0} ${sd > 0 ? "Long" : "Short"}?\n\n${L}`, `Copy setup to the real ${c0} trade?\n\n${L}`)))) return;
      const now = new Date().toISOString();
      await scCmd("close", `mlk:${sym}:${sd}:${Math.round(x.exp || 0)}:${x.pk}`, now);
      if (sl) await scCmd("close", `mst:${sym}:${sl}`, now);
      if (tp) await scCmd("close", `mtp:${sym}:${tp}`, now);
      (window.__mCondBusy ||= {})[sym] = 1; setTimeout(() => { delete window.__mCondBusy?.[sym]; }, 25e3);
      toast(bi("Đã gửi – máy chủ cập nhật trên Binance trong vài giây", "Sent – the server updates Binance in a few seconds"));
    });
  }));
  // ✕ Đóng ▾: 1 nút → menu đóng một nửa / đóng hết (bấm vào mở đúng hộp xác nhận cũ)
  $$("[data-mcm]").forEach((b) => (b.onclick = () => {
    const card = b.closest(".sc-oc"), sym = b.dataset.mcm, half = card?.querySelector(`[data-mclose="mx:${sym}:0.5"]`), all = card?.querySelector(`[data-mclose="mx:${sym}:1"]`);
    miniMenu(b, `${esc(sym.replace(/USDT$/, ""))} · ${bi("đóng lệnh", "close")}`, [
      half && { ic: "½", t: bi("Đóng một nửa", "Close half"), sub: bi("nửa còn lại giữ nguyên cắt lỗ / chốt / hẹn đóng", "the other half keeps stop / target / timer"), run: () => half.click() },
      all && { ic: "✕", t: bi("Đóng hết lệnh", "Close all"), sub: bi("giá thị trường, ngay", "at market, now"), c: "down", run: () => all.click() }].filter(Boolean));
  }));
  maLoad(); manFund();
  $$("[data-cmpmore]").forEach((b) => (b.onclick = () => { window.__cmpN = (window.__cmpN || 50) + 100; viewScalp(); }));

  // 🔎 lọc 1 mã trong Lệnh đã đóng – chỉ dựng lại KHUNG đó (trước: vẽ lại cả trang Bot ~0,5 giây = khựng, giật), giữ con trỏ trong ô gõ
  const clRedo = (env, focus) => {
    const w = document.querySelector(`[data-clw="${env}"]`), f = window.__clRe?.[env]; if (!w || !f) { viewScalp(); return; }
    if (!focus && document.activeElement?.matches?.("[data-clf]") && w.contains(document.activeElement)) focus = true;      // đang gõ trong khung → vẽ xong trả con trỏ về ô gõ
    const y = w.getBoundingClientRect().top; w.outerHTML = f();
    const w2 = document.querySelector(`[data-clw="${env}"]`); if (!w2) return;
    clBind(w2); window.__clBindCh?.(w2); rsTables(w2);
    const dy = w2.getBoundingClientRect().top - y; if (Math.abs(dy) > 1) scrollBy(0, dy);      // khung không xê dịch trên màn hình
    if (focus) { const i = w2.querySelector("[data-clf]"); if (i) { i.focus({ preventScroll: true }); clDd(i, false); const n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { /* bỏ qua */ } } }
  };
  // ▾ danh sách mã: mở khi chạm ô / nút ▾, lọc theo chữ đang gõ (khớp đầu xếp trước), chạm ra ngoài / Esc thì đóng
  const clDd = (i, open, all) => { const w = i?.parentElement, dd = w?.querySelector(".cl-dd"); if (!dd) return;
    if (!open) { dd.hidden = true; w.classList.remove("dd-on"); i.setAttribute("aria-expanded", "false"); appPop(); return; }
    const q = all ? "" : i.value.trim().toUpperCase(); let n = 0;
    dd.querySelectorAll(".cl-o").forEach((o) => { const c = o.dataset.c.toUpperCase(), ok = !q || c.includes(q); o.hidden = !ok; o.classList.remove("kb"); o.style.order = ok && q && !c.startsWith(q) ? 1 : 0; if (ok) n++; });
    dd.querySelector(".cl-dd0").hidden = n > 0; dd.hidden = false; w.classList.add("dd-on"); i.setAttribute("aria-expanded", "true"); appPop();
    if (!window.__clDdOut) { window.__clDdOut = 1; document.addEventListener("pointerdown", (e) => { document.querySelectorAll(".cl-in.dd-on").forEach((x) => { if (!x.contains(e.target)) clDd(x.querySelector("[data-clf]"), false); }); }, true); } };
  const clGo = (env, v, focus) => { let c = String(v || "").trim().toUpperCase().replace(/USDT$/, "").replace(/[^A-Z0-9一-鿿]/g, "");
    if (c) { const O = [...document.querySelectorAll(`#cldd-${env} [data-c]`)].map((o) => o.dataset.c.toUpperCase()); if (!O.includes(c)) { const P = O.filter((x) => x.startsWith(c)); if (P.length === 1) c = P[0]; } }      // gõ dở "JC" + Enter / → : chỉ 1 mã khớp đầu → lọc mã đó
    if ((window.__clCoin[env] || "") === c) return; window.__clCoin[env] = c; lsSet("clcoin", window.__clCoin);
    if (c && !window.__scLed?.data && Date.now() - (window.__scLedTry || 0) > 60e3 && (window.__scLedTry = Date.now())) Store.get("scalpledger").then((r) => { window.__scLed = { t: Date.now(), data: r.data }; clRedo(env); }).catch(() => {});
    requestAnimationFrame(() => clRedo(env, focus)); };
  const clBind = (root = document) => {
    // gõ xong là lọc luôn: trùng đúng 1 mã đã có lệnh → lọc ngay (0,35 giây sau phím cuối). Vẫn có nút → và phím Enter. Bỏ lọc = nút "MÃ ✕" (ô gõ luôn trống, gọn)
    $$("[data-clf]", root).filter((i) => !i.__b && (i.__b = 1)).forEach((i) => { let tm = 0; i.addEventListener("input", () => { clearTimeout(tm); const env = i.dataset.clf, v = i.value.trim().toUpperCase();
        clDd(i, true); tm = setTimeout(() => { if (v && [...document.querySelectorAll(`#cldd-${env} [data-c]`)].some((o) => o.dataset.c.toUpperCase() === v)) clGo(env, v, true); }, 350); });
      i.addEventListener("focus", () => clDd(i, true));
      i.addEventListener("change", () => { if (i.value.trim()) clGo(i.dataset.clf, i.value); }); i.addEventListener("keydown", (e) => { const dd = i.parentElement.querySelector(".cl-dd"), O = dd ? [...dd.querySelectorAll(".cl-o:not([hidden])")] : [], k = O.findIndex((x) => x.classList.contains("kb"));
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && O.length) { e.preventDefault(); clDd(i, true); const n = (k + (e.key === "ArrowDown" ? 1 : -1) + O.length) % O.length; O.forEach((x, j) => x.classList.toggle("kb", j === n)); O[n].scrollIntoView({ block: "nearest" }); return; }
        if (e.key === "Escape") { clDd(i, false); return; }
        if (e.key === "Enter") { e.preventDefault(); if (k >= 0) { clDd(i, false); clGo(i.dataset.clf, O[k].dataset.c); } else if (i.value.trim()) clGo(i.dataset.clf, i.value, true); } }); });
    // bấm mã (danh sách ▾ / nút mã) khi ô đang gõ dở: xoá chữ gõ dở trước → lúc khung được dựng lại, ô gõ bị gỡ không bắn "change" với chữ cũ (trước: bấm BLESS mà lọc ra "B")
    $$("[data-clpick]", root).forEach((b) => (b.onclick = () => { document.querySelectorAll(`[data-clf="${b.dataset.clpick}"]`).forEach((i) => (i.value = "")); clGo(b.dataset.clpick, b.dataset.c); }));
    $$("[data-clgo]", root).forEach((b) => (b.onclick = (e) => { e.preventDefault(); const i = b.parentElement.querySelector("[data-clf]"); if (i) clGo(b.dataset.clgo, i.value, true); }));
    $$("[data-clfx]", root).forEach((b) => (b.onclick = () => clGo(b.dataset.clfx, "")));
    $$(".cl-dd, .cl-chips", root).forEach((x) => { if (!x.__md) { x.__md = 1; x.addEventListener("mousedown", (e) => e.preventDefault()); } });      // máy tính: bấm mã trong danh sách / nút mã khi đang gõ dở "B" → lọc đúng mã bấm (trước lọc "B")
    $$("[data-cldd]", root).forEach((b) => (b.onclick = (e) => { e.preventDefault(); const i = b.parentElement.querySelector("[data-clf]"), dd = b.parentElement.querySelector(".cl-dd"); clDd(i, !!dd?.hidden, true); }));
    $$("[data-clpg]", root).forEach((b) => (b.onclick = () => { const [e2, n] = b.dataset.clpg.split("|"); (window.__clPg ||= {})[e2] = +n; clRedo(e2);
      const w = document.querySelector(`[data-clw="${e2}"]`)?.closest(".panel"); if (w) { const r = w.getBoundingClientRect(), top = parseFloat(document.documentElement.style.getPropertyValue("--oflt")) || 120; if (r.top < top || r.top > innerHeight * 0.5) scrollTo({ top: scrollY + r.top - top - 8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }));
    $$("[data-clps]", root).forEach((b) => (b.onclick = () => { const [e2, n] = b.dataset.clps.split("|"); lsSet("clPs", +n); window.__clPg = {}; clRedo(e2); }));
    $$("[data-clmore]", root).forEach((b) => (b.onclick = () => { const e2 = b.dataset.clmore; (window.__clDays ||= {})[e2] = ((window.__clDays[e2]) || 7) + 7; b.disabled = true; requestAnimationFrame(() => clRedo(e2)); }));
  };
  clBind();
  $$("[data-mkeep]").forEach((b) => (b.onclick = () => extSheet(b.dataset.mkeep, b.dataset.mreal === "1")));
  // ⏰ bảng "Sắp tự đóng mà đang lỗ": gia hạn nhanh từng lệnh / cả bảng · tuỳ chọn số giờ / ngày / giờ đóng cụ thể · chờ hoà vốn (hỏi lại vì bỏ giới hạn giờ)
  // 🎯 Jason 06/12: gia hạn lệnh 🪝 → HỎI có bỏ luật "ra ở đỉnh nhịp nảy" (giảm lỗ khi đường lời/lỗ vừa đổi chiều – tiếp tuyến quay xuống) không.
  //   Luật này vẫn chạy khi thêm giờ → lệnh có thể bị đóng TRƯỚC giờ gia hạn. Hậu tố gửi máy chủ: "n" = bỏ, "p" = giữ.
  const pkOn = (key) => { const t = key.split(":")[0], o = extOf(key); return !!o && C.hk_u40 > 0 && (t === "lv" ? !!C.lv_u40 : t === "pp" && o.strat === "hook"); };
  const pkTxt = (n) => bi(`Bỏ luật "ra ở đỉnh nhịp nảy" cho ${n > 1 ? `${n} lệnh 🪝` : "lệnh 🪝 này"}?\n\nLệnh còn lỗ từ phút ${C.hk_u40} → bot đóng sớm khi nhịp nảy vừa tạo đỉnh (đường lời/lỗ vừa đổi chiều đi xuống) để giảm lỗ. Giữ luật này thì lệnh có thể bị đóng TRƯỚC giờ gia hạn.\n\nBỏ = giữ đủ giờ gia hạn. Cắt lỗ trên sàn và cắt lỗ đuổi vẫn chạy.`, `Drop the "exit at bounce peak" rule for ${n > 1 ? `${n} 🪝 trades` : "this 🪝 trade"}?\n\nFrom minute ${C.hk_u40}, a losing trade is closed early when a bounce peaks (P/L curve turns down) to cut the loss – so it may close BEFORE the extended time.\n\nDrop = keep it for the full extension. The exchange stop and the trailing stop still run.`);
  const pkAsk = async (n) => ((await askOk(pkTxt(n), { ok: bi("Bỏ luật này", "Drop the rule"), cancel: bi("Giữ luật", "Keep the rule") })) ? "n" : "p");
  const xpSend = async (key, sp, sx) => { if (sx == null) sx = sp[0] === "t" && pkOn(key) ? await pkAsk(1) : ""; sp = sp[0] === "t" ? sp + sx : sp; await scCmd("close", `kp:${key}:${sp}`, new Date().toISOString()); (window.__extUI ||= {})[key] = { o: sp[0] === "t" ? { x0: 1 } : { xm: sp, x0: 1 }, at: Date.now() }; };
  const xpLb = (sp) => sp === "be" ? bi("chờ về hoà vốn", "wait for break-even") : (() => { const n = +sp.slice(1); return n >= 1440 && n % 1440 === 0 ? `+${n / 1440} ${bi("ngày", "day(s)")}` : n >= 60 && n % 60 === 0 ? `+${n / 60} ${bi("giờ", "h")}` : `+${n} ${bi("phút", "min")}`; })();
  const xpRe = () => { window.__scUseCache = true; viewScalp(); };
  $$("[data-xpw]").forEach((b) => (b.onclick = () => { window.__xpW = b.dataset.xpw; xpRe(); }));
  $$("[data-xpx]").forEach((b) => (b.onclick = async () => { const [key, sp] = b.dataset.xpx.split("|");
    if (sp === "be" && !(await askOk(bi("Chờ về hoà vốn?\n\nLệnh sẽ KHÔNG tự đóng theo giờ nữa – chỉ đóng khi lời ≥ 0,15% (đủ phí). Nếu giá không quay lại, lỗ có thể sâu hơn (cắt lỗ trên sàn vẫn chạy).", "Wait for break-even?\n\nThe time limit is removed – it closes at ≥ +0.15%. Losses can grow if price never returns."), { ok: bi("Chờ hoà vốn", "Wait") }))) return;
    b.disabled = true; await xpSend(key, sp); toast(bi(`Đã gửi: ${xpLb(sp)} – máy chủ áp dụng trong vài giây`, `Sent: ${xpLb(sp)}`)); xpRe(); }));
  $$("[data-xpall]").forEach((b) => (b.onclick = async () => { const K = [...document.querySelectorAll("#expBox [data-xpk]")].map((x) => x.dataset.xpk); if (!K.length) return;
    if (!(await askOk(bi(`Gia hạn cả ${K.length} lệnh thêm 1 ngày?\n\nMỗi lệnh dời giờ tự đóng thêm 24 giờ. Cắt lỗ trên sàn vẫn chạy.`, `Extend all ${K.length} trades by 1 day?`), { ok: bi("Gia hạn", "Extend") }))) return;
    const nH = K.filter(pkOn).length, sx = nH ? await pkAsk(nH) : "";      // hỏi 1 lần cho cả bảng
    b.disabled = true; for (const k of K) await xpSend(k, b.dataset.xpall, pkOn(k) ? sx : ""); toast(bi(`Đã gia hạn ${K.length} lệnh +1 ngày`, `Extended ${K.length} trades`)); xpRe(); }));
  $$("[data-xpch]").forEach((b) => (b.onclick = () => { const c = document.querySelector(`.sc-oc [data-mkeep="${CSS.escape(b.dataset.xpch)}"]`)?.closest(".sc-oc"); if (c && typeof ocOpen === "function") { const I = ocInfo(c); I.env = ocEnv(c); ocOpen(I); } else toast(bi("Chưa mở được biểu đồ lệnh này – xem thẻ lệnh bên dưới.", "Chart not available – see the trade card below.")); }));
  const xpCustom = async (key) => { const r = (document.querySelector(`#expBox [data-xpk="${CSS.escape(key)}"]`)), sym = r?.querySelector(".xp-n b")?.textContent || "";
    const row = expRows(ENV === "paper").find((x) => x.key === key), end0 = row?.end || Date.now(), loc = (t) => { const z = new Date(t + 7 * 3600e3).toISOString(); return z.slice(0, 16); };
    const Q = [[180, bi("+3 giờ", "+3 h")], [360, bi("+6 giờ", "+6 h")], [720, bi("+12 giờ", "+12 h")], [2880, bi("+2 ngày", "+2 days")], [4320, bi("+3 ngày", "+3 days")], [10080, bi("+7 ngày", "+7 days")]];
    const body = `<p class="ext-h"><b>${esc(sym)}</b> · ${bi("đang tự đóng lúc", "closes at")} <b>${xpAt(end0)}</b> (${bi("còn", "in")} ${xpLeft(end0)})</p>
      <p class="ext-g">${bi("Chọn nhanh", "Quick pick")}</p><div class="ext-t">${Q.map(([m2, t]) => `<button type="button" class="ext-c" data-xq="${m2}">${t}</button>`).join("")}</div>
      <p class="ext-g">${bi("Hoặc tự nhập", "Or enter")}</p><div class="xp-in"><input id="xpN" type="number" min="1" max="168" step="1" inputmode="numeric" value="2" aria-label="${bi("Số lượng", "Amount")}"><div class="bseg xp-u" role="tablist"><button type="button" data-xu="60" class="on">${bi("giờ", "hours")}</button><button type="button" data-xu="1440">${bi("ngày", "days")}</button></div></div>
      <p class="ext-g">${bi("Hoặc chọn giờ đóng", "Or pick the close time")} <small class="faint">(${bi("giờ VN", "VN time")})</small></p><input id="xpD" type="datetime-local" class="xp-dt" value="${loc(end0 + 864e5)}" min="${loc(end0 + 6e4)}" max="${loc(end0 + 7 * 864e5)}">
      <p class="faint" id="xpP"></p>`;
    let mins = 120; const pv = () => { const p2 = document.getElementById("xpP"); if (p2) p2.innerHTML = `${bi("Sẽ tự đóng lúc", "Will close at")} <b>${xpAt(Math.max(end0, Date.now()) + mins * 6e4)}</b> · ${bi("thêm", "adds")} ${xpLb("t" + mins).replace("+", "")}${mins > 10080 ? ` · <b class="down">${bi("tối đa 7 ngày mỗi lần", "max 7 days per step")}</b>` : ""}`; const ok = document.querySelector("#iosSheet [data-ok]"); if (ok) ok.disabled = !(mins >= 1 && mins <= 10080); };
    const go = iosSheet({ title: bi("⏱ Gia hạn tuỳ chọn", "⏱ Custom extension"), body, ok: bi("Gia hạn", "Extend"), cancel: bi("Huỷ", "Cancel") });
    setTimeout(() => { const n = document.getElementById("xpN"), d = document.getElementById("xpD"); let u = 60;
      const fromN = () => { mins = Math.round((+n.value || 0) * u); pv(); };
      n.oninput = fromN; $$("#iosSheet [data-xu]").forEach((x) => (x.onclick = () => { u = +x.dataset.xu; $$("#iosSheet [data-xu]").forEach((y) => y.classList.toggle("on", y === x)); fromN(); }));
      $$("#iosSheet [data-xq]").forEach((x) => (x.onclick = () => { mins = +x.dataset.xq; $$("#iosSheet [data-xq]").forEach((y) => y.classList.toggle("on", y === x)); pv(); }));
      d.oninput = () => { const t = Date.parse(d.value + ":00Z") - 7 * 3600e3; if (isNum(t)) { mins = Math.round((t - Math.max(end0, Date.now())) / 6e4); pv(); } };
      fromN(); }, 0);
    if (!(await go) || !(mins >= 1 && mins <= 10080)) return;
    await xpSend(key, "t" + mins); toast(bi(`Đã gia hạn ${xpLb("t" + mins)} – tự đóng lúc ${xpAt(Math.max(end0, Date.now()) + mins * 6e4)}`, `Extended ${xpLb("t" + mins)}`)); xpRe(); };
  $$("[data-xpc]").forEach((b) => (b.onclick = () => xpCustom(b.dataset.xpc)));
  $$("[data-xpm]").forEach((b) => (b.onclick = (ev) => { const key = b.dataset.xpm, real = ENV !== "paper";
    pickMenu(ev.currentTarget, bi("Gia hạn lệnh này", "Extend this trade"), [{ k: "t60", label: bi("+1 giờ", "+1 hour") }, { k: "t360", label: bi("+6 giờ", "+6 hours") }, { k: "t4320", label: bi("+3 ngày", "+3 days") }, { k: "t10080", label: bi("+7 ngày", "+7 days") },
      { k: "cus", label: bi("Tuỳ chọn…", "Custom…"), sub: bi("số giờ / ngày, hoặc chọn giờ đóng", "hours / days, or a close time") }, { k: "be", label: bi("⚖️ Chờ về hoà vốn", "⚖️ Wait for break-even"), sub: bi("bỏ giới hạn giờ, đóng khi lời ≥ 0,15%", "no time limit, closes at ≥ +0.15%") },
      { k: "more", label: bi("Cách khác…", "More options…"), sub: bi("giữ tay · ra ở đỉnh nhịp nảy · áp lại chiến lược gốc", "manual hold · bounce peak · restore") }],
      async (x) => { if (x.k === "cus") return xpCustom(key); if (x.k === "more") return extSheet(key, real);
        if (x.k === "be" && !(await askOk(bi("Chờ về hoà vốn?\n\nLệnh sẽ KHÔNG tự đóng theo giờ nữa – chỉ đóng khi lời ≥ 0,15% (đủ phí). Nếu giá không quay lại, lỗ có thể sâu hơn (cắt lỗ trên sàn vẫn chạy).", "Wait for break-even?\n\nThe time limit is removed."), { ok: bi("Chờ hoà vốn", "Wait") }))) return;
        await xpSend(key, x.k); toast(bi(`Đã gửi: ${xpLb(x.k)} – máy chủ áp dụng trong vài giây`, `Sent: ${xpLb(x.k)}`)); xpRe(); }); }));
  function extSheet(key, real) {
    const o = extOf(key); if (!o) return;
    const t = key.split(":")[0], days = /^(sw|swp|q|lq)$/.test(t), hook = t === "lv" || (t === "pp" && o.strat === "hook"), sec = t === "pp" && o.strat !== "hook";
    const sym = String(o.sym || o.legs?.[0]?.sym || key.split(":")[1] || "").replace(/USDT$/, ""), now = Date.now();
    const pz = (v) => (typeof v === "number" ? v : Date.parse(String(v) + (/Z$/.test(String(v)) ? "" : "Z")));
    const end = t === "pp" ? pz(o.t0) + o.h * 1000 : t === "lv" ? o.pos.t1 + (o.hold || 60) * 60e3 : t === "sw" ? pz(o.t1) : pz(o.exp);
    const left = isNum(end) ? end - now : null, lt = (ms) => ms == null ? "—" : ms <= 0 ? bi("đã hết giờ", "time's up") : ms >= 864e5 ? `${Math.floor(ms / 864e5)} ${bi("ngày", "d")} ${Math.floor(ms % 864e5 / 36e5)} ${bi("giờ", "h")}` : ms >= 36e5 ? `${Math.floor(ms / 36e5)} ${bi("giờ", "h")} ${Math.floor(ms % 36e5 / 6e4)} ${bi("phút", "m")}` : `${Math.max(0, Math.round(ms / 6e4))} ${bi("phút", "min")}`;
    const strat = hook ? bi("🪝 Bắt râu sập: giữ 60 phút rồi đóng – kiểm chứng 22 tháng, 3.178 lệnh (Long lời ≥ 1,5% thì cắt lỗ đuổi, Short giữ đủ giờ)", "🪝 Wick catch: hold 60 min then close – tested over 22 months, 3,178 trades")
      : sec ? bi("⚡ Lướt giây: thoát theo tín hiệu trong vài phút", "⚡ Scalp: signal-based exit within minutes")
      : /^(sw|swp)$/.test(t) ? bi("🚀 Short coin vừa bơm: giữ 7 ngày rồi đóng", "🚀 Pumped-coin short: hold 7 days then close") : bi("📐 Định lượng: hạn giữ riêng của từng phương pháp", "📐 Quant: each method's own holding limit");
    const pr = (() => { const m = t === "lv" ? SCL.px[sym + ":F"] || o.pos?.m : t === "pp" ? SCL.px[key.slice(3)] || o.m : o.m || o.legs?.[0]?.m; const e = t === "lv" ? o.pos?.ap : o.e || o.ap || o.legs?.[0]?.e; const sd = o.side || o.legs?.[0]?.side || -1; return m > 0 && e > 0 ? sd * (m / e - 1) * 1e4 : null; })();
    const T = days ? [["t60", bi("+1 giờ", "+1 h")], ["t360", bi("+6 giờ", "+6 h")], ["t1440", bi("+1 ngày", "+1 day")]] : [["t5", bi("+5 phút", "+5 min")], ["t10", bi("+10 phút", "+10 min")], ["t30", bi("+30 phút", "+30 min")]];
    const opt = (spec, ic, tt, sub, cur) => `<button type="button" class="ext-o${cur ? " on" : ""}" data-ext="${spec}"><span class="ext-ic">${ic}</span><span><b>${tt}</b><small>${sub}</small></span></button>`;
    const tmr = Math.max(60, Math.round((Math.ceil((now + 7 * 36e5 - 7 * 36e5) / 864e5) * 864e5 + 0 - now) / 6e4));      // tới 7h sáng mai giờ VN = 00:00 UTC
    const body = `<p class="ext-h"><b>${esc(sym)}</b> ${isNum(pr) ? `<span class="${pr >= 0 ? "up" : "down"}">${pr >= 0 ? "+" : ""}${nf(pr / 100, 2)}%</span>` : ""} · ${o.xm ? EXT_LB[o.xm] : `${bi("tự đóng sau", "closes in")} <b>${lt(left)}</b>`}${real ? ` · <b class="down">${LV?.env === "demo" ? "Binance Demo" : bi("Binance thật", "Binance live")}</b>` : ""}</p>
      <div class="ext-st"><small>${bi("Chiến lược gốc", "Original strategy")}</small>${strat}</div>
      <div class="mxw">⚠️ ${bi("Gia hạn / giữ là làm KHÁC chiến lược đã kiểm chứng – số liệu kiểm chứng không còn áp cho lệnh này. Cắt lỗ thảm hoạ trên sàn luôn chạy; cắt lỗ đuổi vẫn chạy khi thêm giờ / ra ở đỉnh nhịp / hoà vốn.", "Extending / keeping deviates from the tested strategy – its stats no longer apply. The exchange stop always runs; the trailing stop still runs when adding time / peak / break-even.")}</div>
      <p class="ext-g">${bi("Thêm giờ", "Add time")}</p>${pkOn(key) ? `<label class="ext-np"><input type="checkbox" id="extNp"${o.npk ? " checked" : ""}><span><b>${bi("Bỏ luật “ra ở đỉnh nhịp nảy” khi thêm giờ", "Drop the “exit at bounce peak” rule when adding time")}</b><small>${bi(`Lệnh còn lỗ từ phút ${C.hk_u40} → bot đóng sớm khi nhịp nảy vừa tạo đỉnh (đường lời/lỗ vừa đổi chiều) để giảm lỗ – có thể đóng TRƯỚC giờ gia hạn. Đánh dấu = giữ đủ giờ; cắt lỗ trên sàn & cắt lỗ đuổi vẫn chạy.`, `From minute ${C.hk_u40} a losing trade closes early at a bounce peak – possibly before the extended time. Tick = keep it for the full extension; the exchange stop and trailing stop still run.`)}</small></span></label>` : ""}<div class="ext-t">${T.map(([sp, tx]) => `<button type="button" class="ext-c" data-ext="${sp}">${tx}</button>`).join("")}</div>
      <p class="ext-g">${bi("Hoặc chọn cách ra", "Or choose an exit")}</p>
      ${hook ? opt("peak", "🎯", bi("Ra ở đỉnh nhịp nảy kế tiếp", "Exit at the next bounce peak"), bi("đạo hàm đổi dấu, độ cong âm · tối đa thêm 60 phút · cách ra đã kiểm chứng tốt hơn đóng đúng giờ (+154% so với +146%, 22 tháng)", "slope turns down, curvature negative · max +60 min · tested better than the plain time exit"), o.xm === "peak") : ""}
      ${hook || sec ? opt("be", "⚖️", bi("Ra khi về hoà vốn", "Exit at break-even"), bi("đóng khi lời ≥ 0,15% (đủ phí) · không giới hạn giờ – có thể lỗ sâu hơn nếu giá không quay lại", "closes at ≥ +0.15% (covers fees) · no time limit – can lose more if price never returns"), o.xm === "be") : ""}
      ${opt("man", "✋", bi("Giữ, tôi tự đóng", "Keep, I'll close it"), bi("bot KHÔNG tự đóng nữa: hết giờ, cắt lỗ đuổi, ra ở đỉnh nhịp nảy đều tắt – chỉ còn cắt lỗ thảm hoạ trên sàn · nhắc mỗi 30 phút", "the bot won't close it: time stop, trailing stop and peak exit are off – only the exchange catastrophe stop remains · reminder every 30 min"), o.xm === "man")}
      ${o.xm === "man" ? `<p class="ext-g">${bi("Hoãn nhắc", "Snooze reminders")}${o.xs > now ? ` · <span class="faint">${bi("đang hoãn tới", "snoozed until")} ${hms(o.xs)}</span>` : ""}</p><div class="ext-t">${[[60, bi("🔕 1 giờ", "🔕 1 h")], [240, bi("🔕 4 giờ", "🔕 4 h")], [tmr, bi("🔕 tới 7h sáng mai", "🔕 till 7am")], ...(o.xs > now ? [[0, bi("🔔 Nhắc lại", "🔔 Resume")]] : [])].map(([mn, tx]) => `<button type="button" class="ext-c" data-snz="${mn}">${tx}</button>`).join("")}</div>` : ""}
      ${o.xm || o.x0 ? opt("0", "↩️", bi("Áp lại chiến lược gốc", "Back to the original strategy"), bi("bỏ gia hạn – đóng theo giờ gốc (đã quá giờ thì đóng ngay)", "drop the extension – closes at the original time (now if it's past)"), false) : ""}`;
    const done = (txt, o2) => { (window.__extUI ||= {})[key] = { o: o2, at: Date.now() }; document.querySelector("#iosSheet [data-x]")?.click(); toast(txt); };
    iosSheet({ title: bi("⏱ Gia hạn / giữ lệnh", "⏱ Extend / keep trade"), body, ok: bi("Xong", "Done"), cancel: bi("Đóng", "Close") });
    setTimeout(() => {
      $$("#iosSheet [data-ext]").forEach((x) => (x.onclick = async () => { const np = document.getElementById("extNp"), sp = x.dataset.ext + (x.dataset.ext[0] === "t" && np ? (np.checked ? "n" : "p") : "");
        await scCmd("close", `kp:${key}:${sp}`, new Date().toISOString());
        done(sp === "0" ? bi("Đã áp lại chiến lược gốc", "Back to the original strategy") : sp[0] === "t" ? bi(`Đã gia hạn ${x.textContent}`, `Extended ${x.textContent}`) : bi("Đã gửi – máy chủ áp dụng trong vài giây", "Sent – the server applies it within seconds"), sp === "0" ? { xm: null, x0: null } : sp[0] === "t" ? { x0: o.x0 || 1 } : { xm: sp, x0: o.x0 || 1 }); }));
      $$("#iosSheet [data-snz]").forEach((x) => (x.onclick = async () => { const mn = +x.dataset.snz; await scCmd("close", `kz:${key}:${mn}`, new Date().toISOString()); done(mn ? bi(`Đã hoãn nhắc ${x.textContent.replace("🔕 ", "")}`, "Reminders snoozed") : bi("Sẽ nhắc lại", "Reminders resumed"), { xs: mn ? Date.now() + mn * 6e4 : 0 }); }));
    }, 0);
  }
  $$("[data-madd]").forEach((b) => (b.onclick = () => manAddSheet(b.dataset.madd)));
  $$("[data-mtop]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); topupSheet(b.dataset.mtop, { manual: 1 }); }));      // 💉 nạp thêm ký quỹ ngay trên thẻ (Jason 15/12) – cùng bảng với lúc sắp thanh lý, luôn hỏi xác nhận
  // 📒 bấm "Binance (từ 7h) ⓘ" → bảng đối chiếu lời ngày MyBit ↔ Binance (bóc tách từng phần chênh)
  $$(".sc-bd").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const X = window.__bdInfo; if (!X) return; const { BD, st } = X, r = (t, v, sub = "", strong = false) => `<tr><td>${t}${sub ? `<small>${sub}</small>` : ""}</td><td>${strong ? "<b>" : ""}<span class="${cls(v)}">${sg$(v || 0)}</span>${strong ? "</b>" : ""}</td></tr>`;
    iosSheet({ title: bi("📒 Lời hôm nay: MyBit ↔ Binance", "📒 Today's P/L: MyBit ↔ Binance"), ok: bi("Đã hiểu", "Got it"), cancel: "",
      body: `<table class="mxe"><tbody>
        ${r(bi("Binance – lời/lỗ hôm nay", "Binance – today's P/L"), BD.utc.tot, bi(`từ 07:00 sáng (00:00 UTC) · ${BD.utc.n} lần chốt`, "from 00:00 UTC"), true)}
        ${r(bi("· chốt lời / lỗ", "· realized"), BD.utc.rp)}${r(bi("· phí giao dịch", "· fees"), BD.utc.fee)}${r(bi("· funding", "· funding"), BD.utc.fund, bi("cả lệnh đang mở", "incl. open trades"))}${nz(BD.utc.oth, 2) ? r(bi("· khác", "· other"), BD.utc.oth) : ""}
        ${r(bi("+ khác mốc giờ", "+ day boundary"), BD.vn.tot - BD.utc.tot, bi("khoản phát sinh 00:00 → 07:00 giờ VN (Binance tính vào hôm qua)", "items between 00:00 and 07:00 VN time"))}
        ${r(bi("+ khác cách ghi nhận", "+ booking method"), st - BD.vn.tot, bi("MyBit dồn cả lệnh vào ngày đóng: phí lúc mở & funding các ngày trước của lệnh đóng hôm nay tính vào hôm nay; funding / đóng bớt của lệnh còn mở chưa tính", "MyBit books the whole trade on its close day"))}
        ${r(bi("= MyBit – hôm nay", "= MyBit – today"), st, bi("từ 00:00 giờ VN · lệnh đã đóng", "from 00:00 VN · closed trades"), true)}
      </tbody></table><p class="mxn">${bi(`Số Binance đọc từ sổ thu chi của sàn lúc ${hms(BD.at)} (3 phút / lần). Phí trả bằng BNB quy ra USDT theo giá hiện tại. Cả hai đều chưa gồm lời/lỗ tạm tính của lệnh đang mở.`, "Read from the exchange income history every 3 minutes.")}</p>` }); }));
  $$("[data-swa]").forEach((b) => (b.onclick = () => swAddSheet(b.dataset.swa)));
  // ♻️ thùng "Vừa hết chờ": đặt lại lệnh chờ ở mức cũ / vào ở giá hiện tại (đều mở bảng đặt lệnh, anh xác nhận mới gửi) · ✕ bỏ khỏi thùng
  $$("[data-binre]").forEach((b) => (b.onclick = () => pxOrderSheet({ base: b.dataset.binre, sd: +b.dataset.sd, px: +b.dataset.px, cur: SCL.px[b.dataset.binre + ":F"] || null })));
  $$("[data-binnow]").forEach((b) => (b.onclick = () => { const c = b.dataset.binnow, m = SCL.px[c + ":F"]; if (!m) { toast(bi("Đang lấy giá – thử lại sau vài giây", "Loading the price – try again in a few seconds")); return; } pxOrderSheet({ base: c, sd: +b.dataset.sd, px: m, cur: m }); }));
  $$("[data-binx]").forEach((b) => (b.onclick = () => { const X0 = lsGet("binX", {}), now = Date.now(); for (const k in X0) if (now - X0[k] > 3 * 3600e3) delete X0[k]; X0[b.dataset.binx] = now; lsSet("binX", X0);
    const card = b.closest(".sc-oc"), sec = card?.closest(".sc-ocg"); card?.remove(); if (sec) { const n = sec.querySelectorAll(".sc-oc").length; if (!n) sec.remove(); else { const i = sec.querySelector(".sc-osh > i"); if (i) i.textContent = n; } } }));
  $$("[data-mlc]").forEach((b) => (b.onclick = async () => { const card = b.closest(".sc-oc"), nm = card?.querySelector(".r1 > span")?.textContent.replace(/\s+/g, " ").trim() || "";
    const ok = await iosSheet({ title: bi("Huỷ lệnh chờ giá?", "Cancel the price order?"), body: `<p>${esc(nm)}</p><p class="faint">${bi("Máy chủ huỷ lệnh trên Binance trong vài giây. Nếu lệnh đã khớp 1 phần, phần đã vào vẫn được đặt cắt lỗ / chốt lời như đã chọn.", "The server cancels it on Binance within seconds. If partly filled, that part keeps its stop/target.")}</p>`, ok: bi("Huỷ lệnh chờ", "Cancel order"), danger: true, cancel: bi("Giữ", "Keep") });
    if (!ok) return; await scCmd("close", `mlc:${b.dataset.mlc}`, new Date().toISOString()); b.disabled = true; b.textContent = bi("⏳ Đang huỷ…", "⏳ Cancelling…"); toast(bi("Đã gửi lệnh huỷ", "Cancel sent")); }));
  // ⚡ lệnh chờ giá → VÀO NGAY (override): bảng xác nhận so giá chờ với giá bây giờ (tốt / xấu hơn bao nhiêu), số tiền, cắt lỗ / chốt → máy chủ huỷ lệnh chờ rồi vào lệnh thị trường
  $$("[data-mln]").forEach((b) => (b.onclick = async () => {
    const d = b.dataset, c0 = d.sym.replace(/USDT$/, ""), sd = +d.sd, p0 = +d.px, m = SCL.px[c0 + ":F"] || null, real = d.real === "1", sl = +d.sl || 0, tp = +d.tp || 0, usd = +d.usd || 0;
    const worse = m ? sd * (m - p0) / p0 * 100 : null;      // > 0: vào ngay ĐẮT hơn giá chờ (Long mua cao hơn / Short bán thấp hơn)
    const slBad = m && sl && (sd > 0 ? sl >= m : sl <= m), tpBad = m && tp && (sd > 0 ? tp <= m : tp >= m);
    const body = `<p style="margin:2px 0 8px;text-align:center"><b>${esc(c0)}</b> <b class="${sd > 0 ? "up" : "down"}">${sd > 0 ? "Long" : "Short"}</b> · x${nf(+d.lev, 0)}${d.avg === "1" ? ` · ${bi("bình quân vào lệnh đang có", "averaging in")}` : ""}</p>
      <table class="mxe"><tbody>
      <tr><td>${bi("Giá chờ", "Order price")}<small>${bi("lệnh đang treo trên Binance", "resting on Binance")}</small></td><td><b>${px(p0)}</b></td></tr>
      <tr><td>${bi("Vào ngay", "Enter now")}<small>${bi("lệnh thị trường lúc máy chủ nhận", "market order when the server receives it")}</small></td><td>${m ? `~<b>${px(m)}</b>` : bi("giá thị trường", "market")}</td></tr>
      ${isNum(worse) ? `<tr><td>${bi("So với chờ", "vs waiting")}</td><td><b class="${worse > 0 ? "down" : "up"}">${worse > 0 ? bi(`kém hơn ${nf(worse, 2)}%`, `${nf(worse, 2)}% worse`) : bi(`tốt hơn ${nf(-worse, 2)}%`, `${nf(-worse, 2)}% better`)}</b><small>~${usd2(Math.abs(worse) / 100 * usd)}</small></td></tr>` : ""}
      <tr><td>${bi("Số tiền", "Amount")}</td><td><b>~${usd2(usd)}</b><small>${bi("phần chưa khớp", "unfilled part")}</small></td></tr>
      <tr><td>${bi("Cắt lỗ", "Stop")}</td><td>${sl ? `<b class="down">${px(sl)}</b>${slBad ? `<small class="down">${bi("đã nằm sai phía giá – máy chủ sẽ KHÔNG vào", "already crossed – the server will NOT enter")}</small>` : m ? `<small>${bi("cách", "away")} ${nf(Math.abs(m / sl - 1) * 100, 1)}%</small>` : ""}` : `<span class="faint">${d.avg === "1" ? bi("giữ như lệnh đang có", "keep current") : bi("không", "none")}</span>`}</td></tr>
      <tr><td>${bi("Chốt lời", "Target")}</td><td>${tp ? `<b class="up">${px(tp)}</b>${tpBad ? `<small class="warn">${bi("giá đã qua mức chốt – sẽ khớp ngay khi đặt", "price already past the target")}</small>` : ""}` : `<span class="faint">${bi("không", "none")}</span>`}</td></tr>
      ${+d.eh ? `<tr><td>${bi("Tự đóng", "Auto-close")}</td><td>${bi("sau", "in")} <b>${d.eh} ${bi("giờ", "h")}</b></td></tr>` : ""}
      </tbody></table><div class="mxw">⚠️ ${real ? bi("Lệnh TIỀN THẬT. Máy chủ huỷ lệnh chờ trước rồi mới vào – nếu lệnh đã lỡ khớp 1 phần thì chỉ vào phần còn lại.", "REAL money. The server cancels the order first – if partly filled, only the rest is entered.") : bi("Binance Demo. Máy chủ huỷ lệnh chờ trước rồi mới vào phần còn lại.", "Binance Demo. Cancels first, then enters the rest.")}</div>`;
    const ok = await iosSheet({ title: bi("⚡ Vào ngay, không chờ giá?", "⚡ Enter now instead of waiting?"), body, ok: slBad ? bi("Vẫn gửi", "Send anyway") : bi("⚡ Vào ngay", "⚡ Enter now"), danger: real, cancel: bi("Tiếp tục chờ", "Keep waiting") });
    if (!ok) return; await scCmd("close", `mln:${d.mln}`, new Date().toISOString()); b.disabled = true; b.textContent = bi("⏳ Đang vào…", "⏳ Entering…"); toast(bi("Đã gửi – máy chủ huỷ lệnh chờ và vào lệnh trong vài giây, lệnh hiện ở thẻ ✋ lệnh tay", "Sent – the server cancels and enters within seconds"));
  }));
  // 📋 chép lệnh sàn thử → Binance: bảng xác nhận (số tiền, đòn bẩy; xem lại cắt lỗ / chốt lời / giờ đóng sẽ chép) → máy chủ riêng vào lệnh thị trường
  $$("[data-mcopy]").forEach((b) => (b.onclick = async () => {
    const d = b.dataset, sym = d.sym, sd = +d.sd, c0 = sym.replace(/USDT$/, ""), m = SCL.px[c0 + ":F"] || null, real = LV?.env === "live", exp = +d.exp || 0, sl = +d.sl || 0, tp = +d.tp || 0;
    if ((LV?.ev || []).some((e) => e.sym === sym) || (LV?.swp?.open || []).some((p) => p.sym === sym)) { toast(bi(`Bot đang có lệnh ${c0} trên Binance – không chép (sàn gộp chung vị thế với bot)`, `The bot holds ${c0} on Binance – not copying (the exchange would merge it with the bot's position)`), { type: "warn" }); return; }
    // đã có lệnh tay cùng mã: cùng chiều → chép = vào thêm để BÌNH QUÂN giá; ngược chiều (chế độ 1 chiều) → lệnh mới sẽ đóng bớt vị thế cũ → không chép
    const P0 = MAN.L.find((p) => p.sym === sym && (p.ps === "BOTH" || !p.ps || p.ps === (sd > 0 ? "LONG" : "SHORT")));
    if (P0 && (P0.ps === "BOTH" || !P0.ps) && Math.sign(P0.amt) !== sd) { toast(bi(`Đang có ${c0} ${P0.amt > 0 ? "Long" : "Short"} – ngược chiều lệnh này, chép sẽ đóng bớt vị thế đó chứ không mở lệnh mới`, `You hold ${c0} ${P0.amt > 0 ? "Long" : "Short"} – opposite to this trade; copying would reduce it instead of opening`), { type: "warn" }); return; }
    const avg = !!P0, q0 = avg ? Math.abs(P0.amt) : 0, e0 = avg ? P0.ep : 0, lk0 = avg && MAN.lk?.[sym];
    const avgRow = (usd) => { const mm = m || P0?.mk; if (!avg || !(mm > 0) || !(usd > 0)) return ""; const q1 = usd / mm, e1 = (q0 * e0 + q1 * mm) / (q0 + q1); return `<tr><td>${bi("Giá vào bình quân", "Average entry")}<small>${bi("vị thế sau khi gộp", "position after merging")}</small></td><td>${px(e0)} → <b>~${px(e1)}</b><small>${qty(q0)} → ${qty(q0 + q1)}</small></td></tr>`; };
    const left = exp > Date.now() ? (() => { const s2 = (exp - Date.now()) / 1000; return s2 >= 86400 ? `${Math.floor(s2 / 86400)} ${bi("ngày", "d")} ${Math.floor((s2 % 86400) / 3600)} ${bi("giờ", "h")}` : `${Math.floor(s2 / 3600)} ${bi("giờ", "h")} ${Math.floor((s2 % 3600) / 60)} ${bi("phút", "m")}`; })() : null;
    const n0 = Math.max(6, Math.round(+d.n || 10));
    const body = `<p style="margin:2px 0 8px;text-align:center"><b>${esc(c0)}</b> <b class="${sd > 0 ? "up" : "down"}">${sd > 0 ? "Long" : "Short"}</b> · ${esc(d.nm)}</p>
      ${avg ? `<div class="mxw" style="margin:0 0 8px">➕ ${bi(`Đang có ${c0} ${sd > 0 ? "Long" : "Short"} ${qty(q0)} giá vào ${px(e0)} – chép = <b>vào thêm để bình quân giá</b>. Binance gộp thành 1 vị thế: cắt lỗ / chốt lời / hẹn đóng áp cho CẢ vị thế.`, `You already hold ${c0} ${sd > 0 ? "Long" : "Short"} ${qty(q0)} at ${px(e0)} – copying <b>adds to average the entry</b>. Binance merges it into one position: stop / target / auto-close apply to the WHOLE position.`)}</div>` : ""}
      <div class="cp-g"><label>${bi("Số tiền (USDT, giá trị lệnh)", "Amount (USDT notional)")}<input type="number" id="cpUsd" min="6" step="1" value="${n0}" inputmode="decimal"></label><label>${avg ? bi("Đòn bẩy (giữ như vị thế đang có)", "Leverage (kept from the position)") : bi("Đòn bẩy (ký quỹ cô lập)", "Leverage (isolated)")}<input type="number" id="cpLev" min="1" max="20" step="1" value="${avg ? P0.lev || 1 : +d.lev || 1}" inputmode="numeric"${avg ? " disabled" : ""}></label></div>
      <table class="mxe"><tbody>
      <tr><td>${bi("Vào lệnh", "Entry")}<small>${bi("lệnh thị trường lúc máy chủ nhận", "market order when the server receives it")}</small></td><td>${m ? `~<b>${px(m)}</b>` : bi("giá thị trường", "market")}</td></tr>
      <tbody id="cpAvg">${avgRow(n0)}</tbody><tbody>
      <tr><td>${bi("Cắt lỗ", "Stop")}${avg ? `<small>${bi("cho cả vị thế", "whole position")}</small>` : ""}</td><td>${sl ? `<b class="down">${px(sl)}</b>` : avg ? `<span class="faint">${bi("giữ như đang đặt", "keep current")}</span>` : `<span class="faint">${bi("không (như sàn thử)", "none (same as paper)")}</span>`}</td></tr>
      <tr><td>${bi("Chốt lời", "Target")}${avg ? `<small>${bi("cho cả vị thế", "whole position")}</small>` : ""}</td><td>${tp ? `<b class="up">${px(tp)}</b>` : avg ? `<span class="faint">${bi("giữ như đang đặt", "keep current")}</span>` : `<span class="faint">${bi("không (như sàn thử)", "none (same as paper)")}</span>`}</td></tr>
      <tr><td>${bi("Tự đóng", "Auto-close")}<small>${lk0 ? bi("vị thế đã có hẹn đóng – giữ hẹn cũ", "the position already has an auto-close – kept") : bi("và đóng ngay khi sàn thử đóng lệnh này", "and closes as soon as paper closes this trade")}</small></td><td>${lk0 ? bi("giữ như cũ", "unchanged") : left ? `${bi("sau", "in")} <b>${left}</b>` : bi("theo sàn thử", "with paper")}</td></tr>
      </tbody></table><div id="cpFx"></div><div class="mxw">⚠️ ${real ? bi("Lệnh TIỀN THẬT trên Binance. Giá vào là giá thị trường lúc khớp nên khác giá vào của sàn thử.", "REAL-money order on Binance. Entry is the market price at fill, so it differs from the paper entry.") : bi("Lệnh trên Binance Demo.", "Order on Binance Demo.")}</div>
      <p class="mxn">${bi("Sau khi vào, lệnh hiện ở thẻ ✋ lệnh tay – sửa cắt lỗ / chốt lời / giờ đóng hoặc đóng ở đó.", "Afterwards it shows as a ✋ manual trade – edit stop / target / timer or close it there.")}</p>`;
    let usd = n0, lev = +d.lev || 1, FX = LV?.man?.fx?.[sym] || null; const mkx = () => m || P0?.mk || 0;
    setTimeout(() => { const sh = document.getElementById("iosSheet"), i = $("#cpUsd"); if (!sh || !i) return;
      const re = () => { const v = +i.value || 0; if (avg) { const t = $("#cpAvg"); if (t) t.innerHTML = avgRow(v); }
        const r = fxChk(FX, v, mkx()), w = sh.querySelector("#cpFx"); if (w) w.innerHTML = fxHtml(r, FX, v, c0); fxLock(sh, r);
        w?.querySelector("[data-fxmin]")?.addEventListener("click", (e) => { i.value = e.currentTarget.dataset.fxmin; re(); }); };
      i.addEventListener("input", re); re(); if (!FX) bnFx(sym, LV).then((f) => { FX = f; if (document.getElementById("iosSheet") === sh) re(); }); }, 0);
    const ok = await iosSheet({ title: avg ? bi(`➕ Bình quân ${c0} – chép lệnh sàn thử?`, `➕ Average ${c0} – copy the paper trade?`) : bi("📋 Chép lệnh sàn thử sang Binance?", "📋 Copy the paper trade to Binance?"), body, ok: real ? bi("Vào lệnh TIỀN THẬT", "Place REAL order") : bi("Vào lệnh Demo", "Place Demo order"), danger: real, cancel: bi("Thôi", "Cancel"), wait: 1200 }).then((v) => { usd = +($("#cpUsd")?.value || usd); lev = +($("#cpLev")?.value || lev); return v; });
    if (!ok) return;
    if (!(usd >= 5)) { toast(bi("Số tiền tối thiểu khoảng 5–6 USDT (mức nhỏ nhất của sàn)", "Minimum about 5–6 USDT (exchange minimum)"), { type: "warn" }); return; }
    { const r = fxChk(FX, usd, mkx()); if (r) { toast(bi(`Chưa đủ 1 lệnh: cần ít nhất ${usd2(r.need)} – chưa gửi`, `Below the exchange minimum: at least ${usd2(r.need)} – not sent`), { type: "warn", ms: 8000 }); return; } }
    lev = Math.max(1, Math.min(20, Math.round(lev || 1)));
    await scCmd("close", `mcp:${sym}:${sd}:${+usd.toFixed(2)}:${lev}:${sl}:${tp}:${Math.round(exp)}:${d.mcopy}`, new Date().toISOString());
    b.disabled = true; b.textContent = bi("⏳ Đang gửi…", "⏳ Sending…");
    toast(bi("Đã gửi – máy chủ vào lệnh trên Binance trong vài giây, xem ở thẻ ✋ lệnh tay", "Sent – the server places it within seconds; see the ✋ manual card"));
  }));
  if (LV && (!window.__mwAt || Date.now() - window.__mwAt > 120e3)) { window.__mwAt = Date.now(); scCmd("close", "mw:", new Date().toISOString()); }      // mở trang → máy chủ đọc lại lệnh tay ngay (không chờ 20 giây)
  { const M = {}, k = (sym) => String(sym).replace(/USDT$/, "") + ":F";      // giá từ máy chủ: lệnh Bắt râu sập (m), Short bơm (m), định lượng (m từng chân), lệnh tay (mk)
    for (const e of X.live?.ev || []) if (e.m > 0) M[e.k || k(e.sym)] = e.m;
    for (const p of X.live?.swp?.open || []) if (p.m > 0) M[k(p.sym)] = p.m;
    for (const p of X.live?.qp?.open || []) for (const L of p.legs || []) if (L.m > 0) M[k(L.sym)] = L.m;
    for (const p of X.live?.man?.pos || []) if (p.mk > 0) M[k(p.sym)] = p.mk;
    for (const [id, p] of Object.entries(X.pos || {})) if (p.m > 0 && !M[id]) M[id] = p.m;
    sclSeed(M); }
  sclSync([...Object.keys(X.pos || {}), ...Object.keys(X.hk || {}), ...(X.live?.ev || []).map((e) => e.sym.replace(/USDT$/, "") + ":F"), ...MAN.L.map((p) => p.sym.replace(/USDT$/, "") + ":F"), ...(X.live?.man?.pend || []).map((m) => m.sym.replace(/USDT$/, "") + ":F"), ...(X.live?.swp?.open || []).map((p) => String(p.sym).replace(/USDT$/, "") + ":F"), ...(X.live?.qp?.open || []).flatMap((p) => (p.legs || []).map((L) => String(L.sym).replace(/USDT$/, "") + ":F")), ...rows.slice(0, 24).map(([id]) => id)]); sclApply();
  window.__scFull = Date.now(); window.__scSigV = scSig(X, window.__scTab);
  clearInterval(window.__scT);
  window.__scT = setInterval(async () => {
    if (location.hash !== "#/bot/scalp" && location.hash !== "#/bot/methods") { clearInterval(window.__scT); document.body.classList.remove("sc-set-on"); return; }
    if (!document.hidden && C.where === "vps") { scDownBar(); scVerDraw(); }      // 🔌 máy chủ im > 3 phút → dải báo đỏ
    // 📲 vừa mở lại app sau khi thu nhỏ (≥ 15 giây): số liệu trên trang đã cũ → tải mới & vẽ lại NGAY, không chờ anh ngừng chạm / vuốt
    //    (trước: chạm, cuộn liên tục ngay khi mở lại thì trang hoãn làm mới → lệnh chờ anh đã huỷ vẫn nằm đó tới khi để yên đủ lâu)
    const resume = Date.now() - (window.__resumeAt || 0) < 30e3;
    if (document.hidden || autoOff("scalp") || (resume ? userBusy(0) : userBusy()) || window.__scDirty || $("#scKeyOut")?.textContent || document.activeElement?.closest?.("#scForm")) return;   // đang xem / sửa dở / đang hiện khoá → không tải lại
    const fast = Date.now() < (window.__scFast || 0);
    if (!resume && Date.now() - (window.__scLast || 0) < (fast ? 900 : innerWidth < 980 ? 5000 : 3000)) return;     // điện thoại: 5 giây / lần · vừa bấm lệnh: 1 giây / lần
    if (resume) window.__resumeAt = 0;
    try { const r = await (resume ? Store.net("scalpstate") : Store.get("scalpstate")); if (resume) window.__scLast = 0; if (r.data?.at && r.data.at !== X.at) {
      // vẽ lại cả trang Bot tốn 0,1–0,8 giây (tab Lệnh nặng nhất) → chỉ vẽ khi CẤU TRÚC đổi; giá & lời/lỗ tạm tính đã chạy trực tiếp qua Binance,
      // các con số còn lại (tài sản, kết quả ngày…) cập nhật tối đa mỗi 20 giây (tab Lệnh 60 giây; điện thoại ×1,5)
      const sig = scSig(r.data, window.__scTab), age = Date.now() - (window.__scFull || 0), cap = (window.__scTab === "ord" ? 60e3 : 20e3) * (innerWidth < 980 ? 1.5 : 1);
      window.__scLast = Date.now();
      if (sig === window.__scSigV && age < cap && !fast && !resume) return;
      await softRender(() => viewScalp(), /^#\/bot\/(scalp|methods)$/); } } catch (e) { /* bỏ qua */ }
  }, 1000);
}

async function viewBot(sel) { const H0 = location.hash;
  const [I, S] = await Promise.all([tryLoad("data/ideas.json"), sectorsData(), coins()]);
  if (ME && !can("bot")) { { if (rStale(H0)) return; } app().innerHTML = `<div class="ph"><h1>🤖 Bot giao dịch</h1></div>${proLock("🤖 " + bi("Bot giao dịch", "Trading bot"), bi("Bot giao dịch tự động theo xu hướng ngày / 4 giờ, chạy trên sàn thử trước khi dùng tiền thật.", "Automated trend bot on daily / 4h, run on paper before real money."))}`; return; }
  const [rc, rs, rq, rv] = await Promise.all([Store.get("bot"), Store.get("botstate"), Store.get("sup"), Store.get("supstate")]);
  let B = botsOf(rc.data).map((b, i) => ({ ...BOT_DEF, ...b, id: b.id || "b" + (i + 1) }));
  if (!B.length) B = [{ ...BOT_DEF, id: "b1" }];
  const SS = statesOf(rs.data);
  const id = sel && B.some((b) => b.id === sel) ? sel : B.some((b) => b.id === lsGet("botsel", "")) ? lsGet("botsel", "") : B[0].id;
  lsSet("botsel", id);
  let C = B.find((b) => b.id === id);
  const st = SS[id] || null, Sx = st?.stats || {};
  const { items } = await sbIdeas();
  const reg = I?.btc_up ? "up" : "down", stats = I?.stats || {};
  const groups = [...new Set((COINS?.rows || []).map((r) => r.g).filter(Boolean))].sort();
  const pxNow = (k) => BYK[k]?.p;
  const putAll = async () => Store.put("bot", { v: 2, bots: B });
  const stOf = (b) => { const s = SS[b.id]; return !b.enabled ? ["Đang tắt", ""] : s?.paused ? ["Tạm dừng", "sell"] : s?.stats?.halt ? ["Ngừng mở lệnh", "warn"] : ["Đang chạy", "buy"]; };
  const status = !C.enabled ? ["Đang tắt", "", "Bật bot để bắt đầu – bot theo dõi thị trường mỗi phút trên máy chủ, kể cả khi anh tắt máy."] : st?.paused ? ["⛔ Tạm dừng", "sell", st.paused.why] : Sx.halt ? ["⏸ Ngừng mở lệnh", "warn", Sx.halt] : ["● Đang chạy", "buy", st?.last ? `${Sx.engine === "1m" ? "theo dõi mỗi phút" : "chạy mỗi 15 phút"} · kiểm tra gần nhất ${agoShort(st.last + "Z")} trước` : "chờ lượt chạy đầu tiên (≤ 2 phút)"];
  const eqNow = botEq(st, pxNow) ?? C.capital;
  const ret = st ? (eqNow / st.start - 1) * 100 : 0, mon = st?.month?.eq0 ? (eqNow / st.month.eq0 - 1) * 100 : 0, dd = st?.peak ? Math.max(0, (1 - eqNow / Math.max(st.peak, eqNow)) * 100) : 0;
  const prog = (v, max, cls2) => `<i class="bot-bar"><i class="${cls2}" style="width:${Math.max(2, Math.min(100, (v / (max || 1)) * 100)).toFixed(0)}%"></i></i>`;
  const R = st?.research, TH = st?.think;
  // ---- đội bot: thẻ từng bot + so sánh
  const row = (b) => { const s = SS[b.id], e = botEq(s, pxNow) ?? b.capital, r = s ? (e / s.start - 1) * 100 : 0, x = s?.stats || {}, [t, c] = stOf(b);
    return { b, s, e, r, x, t, c, d: s?.peak ? Math.max(0, (1 - e / Math.max(s.peak, e)) * 100) : 0 }; };
  const rowsB = B.map(row);
  const fleet = `<div class="bfleet">${rowsB.map(({ b, s, r, x, t, c }) => `<a href="#/bot/${enc(b.id)}" class="bcard ${b.id === id ? "on" : ""}">
      <span class="bcard-h"><b>${esc(b.name)}</b><span class="pill ${c}">${t}</span></span>
      <span class="bcard-v ${cls(r)}">${pct(r, 2)}</span><small>${esc(BOT_PRE[b.preset]?.t || "Tuỳ chỉnh")} · ${b.tf === "both" ? "swing + lướt" : b.tf === "d" ? "swing" : "lướt 4h"} · ${(s?.pos || []).length} lệnh mở · ${x.n || 0} đã đóng${isNum(x.win) ? ` · thắng ${nf(x.win, 0)}%` : ""}</small>
      ${s?.eq?.length > 2 ? spark(s.eq.map((q) => q[1]), { w: 160, h: 26 }) : ""}</a>`).join("")}
      ${B.length < 6 ? `<button class="bcard badd" id="bAdd"><b>➕ Thêm bot</b><small>nhân bản thiết lập bot đang chọn</small></button>` : ""}
      ${B.length <= 3 ? `<button class="bcard badd" id="bTrio"><b>⚖️ Tạo bộ so sánh</b><small>3 bot Thận trọng / Cân bằng / Mạo hiểm, cùng vốn, chạy song song</small></button>` : ""}</div>`;
  let cmp = "";
  if (B.length > 1) {
    const buckets = [...new Set(rowsB.flatMap(({ s }) => (s?.eq || []).map((q) => q[0].slice(0, 13))))].sort();
    const cols = [css("--brand"), css("--up"), css("--floor"), css("--down"), css("--ceil"), css("--ref")];
    const ser = rowsB.filter(({ s }) => s?.eq?.length).map(({ b, s }, i) => { const m = {}; s.eq.forEach(([t, v]) => (m[t.slice(0, 13)] = (v / s.start - 1) * 100)); let last = null, started = false;
      return { name: b.name, color: cols[B.indexOf(b) % cols.length], width: b.id === id ? 2.4 : 1.5, pts: buckets.map((k) => { if (m[k] != null) { last = m[k]; started = true; } return { x: k.slice(8, 10) + "/" + k.slice(5, 7) + " " + k.slice(11, 13) + "h", y: started ? last : null }; }) }; });
    cmp = panel("📊 So sánh các bot", `<div class="tw"><table><thead><tr><th class="l">Bot</th><th class="l">Khẩu vị</th><th>Lời/lỗ</th><th>Tháng này</th><th>Sụt tối đa</th><th>Lệnh</th><th>Thắng</th><th>Lãi TB</th><th>Đang mở</th></tr></thead><tbody>${rowsB.sort((p, q) => q.r - p.r).map(({ b, s, r, x, d }) => `<tr class="${b.id === id ? "on" : ""}"><td class="l"><a href="#/bot/${enc(b.id)}"><b>${esc(b.name)}</b></a></td><td class="l">${esc(BOT_PRE[b.preset]?.t || "Tuỳ chỉnh")} <small class="faint">rủi ro ${nf(b.risk, 1)}% · x${b.max_lev}</small></td><td class="${cls(r)}">${pct(r, 2)}</td><td class="${cls(x.mon_pct)}">${pct(x.mon_pct, 2)}</td><td class="${d > 0 ? "down" : ""}">${nf(isNum(x.dd) ? Math.max(x.dd, d) : d, 1)}%</td><td>${x.n || 0}</td><td>${isNum(x.win) ? nf(x.win, 0) + "%" : "—"}</td><td class="${cls(x.avgR)}">${isNum(x.avgR) ? nf(x.avgR, 2) + "R" : "—"}</td><td>${(s?.pos || []).length}</td></tr>`).join("")}</tbody></table></div>
      ${ser.length && buckets.length > 1 ? lineSvg(ser, { h: 190, dec: 1, zero: true, fmt: (v) => nf(v, 1) + "%" }) : `<p class="faint">Đường so sánh hiện sau vài giờ chạy.</p>`}
      <p class="faint" style="font-size:.75rem">Các bot cùng nhìn một thị trường và cùng danh sách tín hiệu, khác nhau ở thiết lập – nên chênh lệch kết quả là do cách chơi / khẩu vị rủi ro. Cần ≥ 30 lệnh mỗi bot mới đủ để kết luận.</p>`);
  }
  const thinkBox = TH ? `<p class="bth-h"><small>${esc(new Date(TH.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}</small> ${esc(TH.head)}</p>
      ${(TH.pos || []).length ? `<p class="sbh">Đang giữ</p>${TH.pos.map((p) => { const lo = Math.min(p.s, p.t), hi = Math.max(p.s, p.t), w = (v) => Math.max(0, Math.min(100, (v - lo) / (hi - lo || 1) * 100));
          return `<div class="bth-p"><div class="bth-l"><b>${p.side === "long" ? "Long" : "Short"} ${esc(p.k)}</b> <small>${p.mkt === "spot" ? "spot" : "fut x" + p.lev}</small><span class="${cls(p.u)}">${usd2s(p.u)}${isNum(p.r) ? ` · ${nf(p.r, 2)}R` : ""}</span></div>
            <div class="bth-rail"><i class="s" style="left:${w(p.s)}%"></i><i class="e" style="left:${w(p.e)}%"></i><i class="t" style="left:${w(p.t)}%"></i><i class="p" style="left:${w(p.p)}%"></i></div>
            <small class="faint">${esc(p.why)}</small></div>`; }).join("")}` : ""}
      ${(TH.cands || []).length ? `<p class="sbh">Ứng viên bot đang xét (${TH.n} từ máy chủ phân tích)</p><div class="bth-c">${TH.cands.map((t) => { const v = BOT_V[t.v] || [t.v, ""];
          return `<div class="bth-ci"><span class="pill ${v[1]}">${v[0]}</span><b>${t.side === "long" ? "Long" : "Short"} ${esc(t.k)}</b> <small class="faint">${t.tf === "d" ? "ngày" : "4h"} · ${t.mkt === "spot" ? "spot" : "fut"} · thống kê ${nf(t.win1, 0)}% · ${nf(t.avgR, 2)}R</small>${isNum(t.pm) ? ` <span class="pill brand" title="Xác suất chạm MT1 do mô hình học máy ước cho đúng tín hiệu này">🧬 ${nf(t.pm, 0)}%</span>` : ""}${t.play ? ` <span class="pill ${{ prefer: "buy", ok: "", weak: "warn", avoid: "sell" }[t.play] || ""}" title="Sổ tay riêng của mã cho thiết lập này">${{ prefer: "mã hợp", ok: "mã được", weak: "mã yếu", avoid: "mã tránh" }[t.play]}</span>` : ""}<div class="bth-why">${esc(t.why || "")}${isNum(t.p) ? ` <small class="faint">· giá ${px(t.p)} · vào ${px(t.e)} · SL ${px(t.s)} · MT1 ${px(t.t1)}</small>` : ""}</div></div>`; }).join("")}</div>` : ""}`
    : `<p class="muted">Bot chưa chạy phút nào – bật bot và chờ 1–2 phút.</p>`;
  { if (rStale(H0)) return; } app().innerHTML = `<div class="ph"><h1>Bot xu hướng</h1><span class="meta">Thử nghiệm · sàn thử · khung ngày/4 giờ · phân tích mỗi 15 phút ${mLink("r")}</span></div>
    ${PG("Bot xu hướng")}${supStrip(rv.data, rq.data)}
    ${panel(`📈 Các bot xu hướng của anh (${B.length}/6)`, fleet)}
    ${cmp}
    <section class="panel hero bot-hero"><div class="bot-st"><span class="pill ${status[1]} big">${status[0]}</span><b>${esc(C.name)}</b><small>${esc(status[2])}</small>
      <span class="bot-btns"><button class="btn ${C.enabled ? "" : "primary"}" id="bOn">${C.enabled ? "⏸ Tắt bot" : "▶ Bật bot"}</button>${st?.paused ? `<button class="btn primary" id="bRes">Chạy lại</button>` : ""}<button class="btn" id="bClose" ${st?.pos?.length ? "" : "disabled"}>Đóng hết lệnh</button><button class="btn" id="bReset">Làm lại từ đầu</button>${B.length > 1 ? `<button class="btn" id="bDel">Xoá bot</button>` : ""}</span></div>
      ${kpis([["Tài sản bot", usd2(eqNow), "", `vốn ban đầu ${usd(st?.start ?? C.capital)}`], ["Lời/lỗ từ đầu", pct(ret, 2), cls(ret)],
        ["Tháng này", `${pct(mon, 2)}`, cls(mon), `mục tiêu ${nf(C.target_month, 1)}%` + prog(Math.max(0, mon), C.target_month, "up")],
        ["Sụt so với đỉnh", `${nf(dd, 1)}%`, dd > C.max_dd * 0.7 ? "down" : "", `tạm dừng ở ${nf(C.max_dd, 0)}%` + prog(dd, C.max_dd, "down")],
        ["Số lệnh đã đóng", nf(Sx.n || 0, 0), "", isNum(Sx.win) ? `thắng ${nf(Sx.win, 0)}%` : "chưa có"], ["Lãi TB mỗi lệnh", isNum(Sx.avgR) ? nf(Sx.avgR, 2) + "R" : "—", cls(Sx.avgR)],
        ["Đang mở", `${(st?.pos || []).length}/${C.max_pos}`, "", isNum(Sx.heat) ? `rủi ro mở ${nf(Sx.heat, 1)}%/${nf(C.max_heat, 0)}% · vị thế ${nf(Sx.gross, 2)}×` + prog(Sx.heat, C.max_heat, "down") : ""], ["Rủi ro / lệnh", nf(C.risk * (Sx.risk_mult || 1), 2) + "%", "", (Sx.mult_why || []).join(" · ") || "% tài sản bot"]])}</section>
    <div class="g g2w">
      <div>
        ${PG("Suy nghĩ & nghiên cứu")}${panel("🧠 Bot đang nghĩ gì", thinkBox, "cập nhật mỗi phút")}
        ${panel("🧾 Báo cáo mỗi 2 phút", st?.report ? `<p class="faint" style="margin:0 0 6px">${esc(new Date(st.report.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}</p><ul class="bot-rl">${st.report.lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
          ${(st.reports || []).length > 1 ? `<details><summary class="faint">Các báo cáo trước (${st.reports.length - 1})</summary>${st.reports.slice(0, -1).reverse().map((r) => `<div class="brep"><small>${esc(new Date(r.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}</small><ul>${r.lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")}</details>` : ""}`
          : `<p class="muted">Báo cáo đầu tiên có trong vòng 2 phút sau khi bot chạy.</p>`, "tài sản · rủi ro · ứng viên · lệnh")}
        <div id="bModel"></div>
        ${panel("💭 Dòng suy nghĩ", st?.dlog?.length ? `<ul class="bot-log">${st.dlog.slice().reverse().slice(0, 60).map((l) => { const v = BOT_V[l.v] || ["", ""]; return `<li><small>${dt(l.t + "Z")}</small> <span class="pill ${v[1]}">${v[0]}</span> ${esc(l.m)}</li>`; }).join("")}</ul>` : `<p class="muted">Bot ghi lại mỗi khi đổi ý về một ứng viên (ví dụ từ CHỜ GIÁ sang VÀO).</p>`, "chỉ ghi khi bot đổi ý")}
        ${panel("📋 Báo cáo nghiên cứu hôm nay", R ? `<p class="faint" style="margin:0 0 6px">Viết lúc ${esc(new Date(R.at + "Z").toLocaleString(LOC))} · máy chủ phân tích lại mỗi 15 phút</p><ul class="bot-rl">${R.lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
          ${(R.sectors || []).length ? `<div class="tw"><table><thead><tr><th class="l">Nhóm anh chọn</th><th class="l">Trạng thái</th><th>30 ngày</th><th>So BTC</th><th class="l">Mạnh nhất 7n</th></tr></thead><tbody>${R.sectors.map((g) => `<tr><td class="l"><a href="#/sector/${enc(g.g)}">${esc(g.g)}</a></td><td class="l"><span class="pill ${QCOL[g.q] || ""}">${esc(g.q || "—")}</span></td><td class="${cls(g.r30)}">${pct(g.r30, 1)}</td><td class="${cls(g.rs30)}">${pct(g.rs30, 1)}</td><td class="l">${(g.top || []).map(([k, v]) => `${coinLink(k)} <small class="${cls(v)}">${pct(v, 0)}</small>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>` : ""}`
          : `<p class="muted">Chưa có báo cáo – bot viết báo cáo ở lượt phân tích đầu tiên mỗi ngày (giờ Việt Nam) sau khi anh bật.</p>`)}
        ${PG("Kết quả & lệnh")}${panel("📈 Tài sản của bot", st?.eq?.length > 1 ? lineSvg([{ name: "Tài sản (USDT)", color: css("--brand"), width: 2, pts: st.eq.map(([t, v]) => ({ x: new Date(t + "Z").toLocaleDateString(LOC, { day: "2-digit", month: "2-digit" }), y: v })) }], { h: 200, dec: 0, cur: true, hlines: [{ y: st.start, label: "vốn ban đầu" }] }) : `<p class="muted">Đường tài sản hiện sau vài giờ chạy.</p>`)}
        ${panel("Lệnh đang mở", st?.pos?.length ? `<div class="tw"><table><thead><tr><th class="l">Coin</th><th class="l">Lệnh</th><th>Vào</th><th>Giá</th><th>Cắt lỗ</th><th>MT1 / MT2</th><th>Lời/lỗ</th><th class="l">Trạng thái</th></tr></thead><tbody>${st.pos.map((p) => { const m = pxNow(p.k) || p.e, u = p.sd * p.q * (m - p.e) + p.real - p.fee0 - p.fund, rr = p.risk_usd ? u / p.risk_usd : null;
            return `<tr><td class="l">${coinLink(p.k, "/smc")}</td><td class="l"><b class="${p.sd > 0 ? "up" : "down"}">${p.sd > 0 ? "Long" : "Short"}</b> ${p.mkt === "spot" ? "spot" : "fut x" + p.lev}<br><small class="faint">${esc(p.name || "")} · ${p.tf === "d" ? "ngày" : "4h"}</small></td><td>${px(p.e)}</td><td>${px(m)}</td><td class="down">${px(p.s)}${p.s !== p.s0 ? "<br><small>hoà vốn</small>" : ""}</td><td class="up">${px(p.t1)} / ${px(p.t2)}</td><td class="${cls(u)}">${usd2s(u)}<br><small>${isNum(rr) ? nf(rr, 2) + "R" : ""}</small></td><td class="l">${p.tp1 ? '<span class="pill buy">đã chốt MT1</span>' : '<span class="pill">chờ MT1</span>'}<br><small class="faint">mở ${dt(p.opened + "Z")}</small></td></tr>`; }).join("")}</tbody></table></div>` : `<p class="muted">Không có lệnh đang mở.</p>`)}
        ${panel("Lệnh đã đóng", st?.hist?.length ? `<div class="tw" style="max-height:340px"><table><thead><tr><th class="l">Coin</th><th class="l">Lệnh</th><th>Vào</th><th>Lời/lỗ</th><th>R</th><th class="l">Lý do</th><th>Đóng lúc</th></tr></thead><tbody>${st.hist.slice().reverse().map((h) => `<tr><td class="l">${coinLink(h.k)}</td><td class="l">${h.side === "long" ? "Long" : "Short"} ${h.mkt === "spot" ? "spot" : "fut x" + h.lev}</td><td>${px(h.e)}</td><td class="${cls(h.pnl)}">${usd2s(h.pnl)}</td><td class="${cls(h.r)}">${isNum(h.r) ? nf(h.r, 2) : "—"}</td><td class="l">${esc({ SL: "Cắt lỗ", BE: "Hoà vốn sau MT1", TP1: "MT1", TP2: "MT2", TIME: "Hết thời gian", LIQ: "Thanh lý", MANUAL: "Anh đóng", PAUSE: "Tạm dừng", SUP_CUT: "Giám sát cắt", SUP_ROT: "Giám sát đổi lệnh" }[h.why] || h.why)}</td><td><small>${dt(h.closed + "Z")}</small></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Chưa có lệnh nào đóng.</p>`)}
        ${panel("📝 Nhật ký hành động", st?.log?.length ? `<ul class="bot-log">${st.log.slice().reverse().slice(0, 80).map((l) => `<li class="${l.k}"><small>${dt(l.t + "Z")}</small> ${esc(l.m)}</li>`).join("")}</ul>` : `<p class="muted">Chưa có hoạt động.</p>`)}
      </div>
      <div>${PG("Thiết lập")}${panel(`⚙️ Thiết lập: ${esc(C.name)}`, `<div id="bForm"></div>`)}
        ${panel("🔗 Giai đoạn 2: lệnh thật trên Binance", `<p class="sbp">Khi bot chạy ổn trên sàn thử vài tuần, anh sẽ chuyển sang Binance bằng một <b>khoá API riêng cho bot</b>: chỉ bật quyền Giao dịch (Spot & Futures), <b>tắt quyền Rút tiền</b>, và tự dán khoá vào phần bí mật của máy chủ – em không bao giờ thấy khoá. Có thể tắt khoá bất cứ lúc nào trên Binance.</p><p class="faint" style="font-size:.75rem">Chưa bật được ở giai đoạn này: máy chủ chạy bot đặt ở Mỹ, nơi Binance.com chặn kết nối – cần một máy chủ đặt ở châu Á để gửi lệnh. Em sẽ làm phần này khi anh sẵn sàng.</p>`)}</div>
    </div>`;
  // ---- form
  const T2 = (k, v) => `<button type="button" data-${k}="${v}"`;
  const form = () => {
    const m = botMatch(C, items, S), avgR = m.length ? m.reduce((a, x) => a + (x.avgR || 0), 0) / m.length : null;
    const hist = ["d", "h4"].filter((tf) => C.tf === "both" || C.tf === tf).flatMap((tf) => Object.entries(stats[tf] || {}).filter(([k]) => k !== "_all" && C.play.some((f) => BOT_FAM[f].includes(k)) && (C.sides === "both" || (C.sides === "long") === /_up$/.test(k))).map(([, v]) => v[reg] || v.all || {}))
      .filter((v) => isNum(v.avgR) && (v.n || 0) >= 100 && v.avgR >= C.min_avgR && (v.win1 || 0) >= C.min_win && (!C.edge_only || (v.avgR >= 0.05 && !(v.avgR_2y <= 0))));
    const hR = hist.length ? hist.reduce((a, v) => a + v.avgR * v.n, 0) / hist.reduce((a, v) => a + v.n, 0) : null;
    const perTrade = C.risk * (hR ?? avgR ?? 0.1), need = perTrade > 0 ? Math.ceil(C.target_month / perTrade) : null;
    $("#bForm").innerHTML = `
      <h4 class="bfh">1 · Mục tiêu & vốn</h4><div class="filters bff">
        <div class="field"><label>Tên bot</label><input id="b_name" value="${esc(C.name)}"></div>
        <div class="field"><label>Vốn giao cho bot (USDT)</label><input id="b_capital" inputmode="decimal" value="${C.capital}"></div>
        <div class="field"><label>Lợi nhuận mục tiêu / tháng (%)</label><input id="b_target_month" inputmode="decimal" value="${C.target_month}"></div>
        <div class="field"><label>Sụt tối đa → tạm dừng (%)</label><input id="b_max_dd" inputmode="decimal" value="${C.max_dd}"></div>
        <label class="chk"><input type="checkbox" id="b_protect" ${C.protect ? "checked" : ""}> Đạt mục tiêu tháng thì giảm 1/2 rủi ro để giữ lãi</label></div>
      <h4 class="bfh">2 · Khẩu vị rủi ro</h4><div class="bpre">${Object.entries(BOT_PRE).map(([k, p]) => `${T2("pre", k)} class="${C.preset === k ? "on" : ""}"><b>${p.t}</b><small>${p.d}</small></button>`).join("")}</div>
      <details class="badv"><summary>Tuỳ chỉnh chi tiết</summary><div class="filters bff">
        <div class="field"><label>Rủi ro mỗi lệnh (% tài sản)</label><input id="b_risk" inputmode="decimal" value="${C.risk}"></div>
        <div class="field"><label>Số lệnh mở cùng lúc tối đa (≤ 20)</label><input id="b_max_pos" inputmode="numeric" value="${C.max_pos}"></div>
        <div class="field"><label>Đòn bẩy tối đa (≤ x5, hệ thống còn hạ thêm)</label><input id="b_max_lev" inputmode="numeric" value="${C.max_lev}"></div>
        <div class="field"><label>Ngừng mở lệnh khi lỗ trong ngày (%)</label><input id="b_daily_stop" inputmode="decimal" value="${C.daily_stop}"></div></div></details>
      <h4 class="bfh">3 · Phong cách & cách chơi</h4>
      <div class="bseg">${[["both", "Swing + lướt"], ["d", "Swing khung ngày (giữ vài ngày–tuần)"], ["h4", "Lướt khung 4h (giữ vài giờ–ngày)"]].map(([v, t]) => `${T2("tf", v)} class="${C.tf === v ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="bseg">${[["trend", "📈 Theo xu hướng", "hồi Fibonacci, phá đỉnh/đáy"], ["reversal", "🔄 Bắt đảo chiều", "quét thanh khoản + CHoCH, quá mua/bán"], ["smc", "🧱 Smart Money", "hồi về Order Block"]].map(([v, t, d]) => `${T2("play", v)} class="${C.play.includes(v) ? "on" : ""}" title="${d}">${t}</button>`).join("")}</div>
      <div class="bseg">${[["both", "Long & Short"], ["long", "Chỉ Long"], ["short", "Chỉ Short"]].map(([v, t]) => `${T2("sides", v)} class="${C.sides === v ? "on" : ""}">${t}</button>`).join("")}
        <label class="chk"><input type="checkbox" id="b_spot" ${C.spot ? "checked" : ""}> Spot</label><label class="chk"><input type="checkbox" id="b_fut" ${C.fut ? "checked" : ""}> Futures</label></div>
      <h4 class="bfh">4 · Phạm vi nghiên cứu</h4>
      <p class="faint bfp">Chọn nhóm ngành bot được đánh (để trống = toàn thị trường).</p>
      <div class="bchips">${groups.map((g) => `${T2("sec", esc(g))} class="${C.sectors.includes(g) ? "on" : ""}">${esc(g)}</button>`).join("")}</div>
      <div class="filters bff"><div class="field"><label>Thêm coin cụ thể</label><input id="b_coins" placeholder="vd BTC, ETH, SOL" value="${esc(C.coins.join(", "))}"></div>
        <div class="field"><label>Loại trừ coin</label><input id="b_exclude" placeholder="vd PEPE, DOGE" value="${esc(C.exclude.join(", "))}"></div>
        <label class="chk" title="Long chỉ ở nhóm Dẫn dắt/Cải thiện, Short chỉ ở nhóm Tụt hậu/Suy yếu"><input type="checkbox" id="b_sector_lead" ${C.sector_lead ? "checked" : ""}> Chỉ đánh thuận dòng tiền nhóm ngành</label></div>
      <h4 class="bfh">5 · Bộ lọc chất lượng & quản lý lệnh</h4><div class="filters bff">
        <label class="chk"><input type="checkbox" id="b_edge_only" ${C.edge_only ? "checked" : ""}> Chỉ thiết lập có lợi thế lịch sử</label>
        <label class="chk"><input type="checkbox" id="b_htf_align" ${C.htf_align ? "checked" : ""}> Bắt buộc khung lớn cùng chiều</label>
        <div class="field"><label>Xác suất chạm MT1 tối thiểu (%)</label><input id="b_min_win" inputmode="decimal" value="${C.min_win}"></div>
        <div class="field"><label>Lãi TB tối thiểu (R)</label><input id="b_min_avgR" inputmode="decimal" value="${C.min_avgR}"></div>
        <div class="field"><label>Chốt bao nhiêu % ở MT1</label><input id="b_tp1_part" inputmode="numeric" value="${C.tp1_part}"></div>
        <label class="chk"><input type="checkbox" id="b_be_after_tp1" ${C.be_after_tp1 ? "checked" : ""}> Dời cắt lỗ về hoà vốn sau MT1</label>
        <label class="chk"><input type="checkbox" id="b_time_stop" ${C.time_stop ? "checked" : ""}> Đóng lệnh khi quá hạn kỳ vọng</label></div>
      <h4 class="bfh">6 · Kỷ luật & quản lý dòng tiền</h4><p class="faint bfp">Mở được nhiều lệnh nhưng tổng rủi ro luôn bị khoá trần – thua chuỗi hay tài sản đi xuống thì bot tự giảm khối lượng.</p><div class="filters bff">
        <div class="field"><label>Tổng rủi ro đang mở tối đa (% tài sản)</label><input id="b_max_heat" inputmode="decimal" value="${C.max_heat}"></div>
        <div class="field"><label>Số lệnh tối đa mỗi nhóm ngành</label><input id="b_max_sector" inputmode="numeric" value="${C.max_sector}"></div>
        <div class="field"><label>Tổng giá trị vị thế tối đa (× tài sản)</label><input id="b_max_gross" inputmode="decimal" value="${C.max_gross}"></div>
        <div class="field"><label>Luôn giữ tiền mặt tối thiểu (%)</label><input id="b_cash_min" inputmode="decimal" value="${C.cash_min}"></div>
        <label class="chk"><input type="checkbox" id="b_streak_cut" ${C.streak_cut ? "checked" : ""}> Thua 3 lệnh liên tiếp → giảm 1/2 rủi ro 24 giờ</label>
        <label class="chk"><input type="checkbox" id="b_eq_ma" ${C.eq_ma ? "checked" : ""}> Tài sản dưới trung bình 20 giờ → giảm 1/2 rủi ro</label></div>
      <h4 class="bfh">7 · Mô hình học theo từng mã</h4><div class="filters bff">
        <label class="chk" title="Bỏ thiết lập mà lịch sử riêng của mã cho thấy lỗ; xếp hạng & lọc theo xác suất của mô hình học máy; dùng mục tiêu đã tối ưu theo mã"><input type="checkbox" id="b_use_model" ${C.use_model ? "checked" : ""}> Dùng sổ tay từng mã + học máy để lọc, xếp hạng và đặt mục tiêu</label></div>
      <div class="bexp">
        <div><i>Khớp cấu hình lúc này</i><b>${m.length} lệnh</b><small>${m.slice(0, 4).map((x) => `${esc(x.k)} ${x.side === "long" ? "L" : "S"}`).join(" · ") || "không có"}</small></div>
        <div><i>Lãi TB lịch sử của các thiết lập đã chọn</i><b class="${cls(hR)}">${isNum(hR) ? nf(hR, 2) + "R" : "—"}</b><small>${hist.length} thiết lập, đã trừ phí</small></div>
        <div><i>Kỳ vọng mỗi lệnh</i><b class="${cls(perTrade)}">${pct(perTrade, 2)}</b><small>= rủi ro ${nf(C.risk, 1)}% × lãi TB</small></div>
        <div><i>Để đạt ${nf(C.target_month, 1)}%/tháng</i><b>${need ? "≈ " + need + " lệnh/tháng" : "—"}</b><small>${!need ? "" : need <= 12 ? "khả thi với cấu hình này" : need <= 30 ? "khó – cần nhiều tín hiệu" : "không thực tế – hạ mục tiêu hoặc tăng rủi ro"}</small></div></div>
      <div class="bsave"><button class="btn primary" id="bSave">💾 Lưu thiết lập</button><small class="faint">Bot dùng thiết lập mới từ phút kế tiếp; danh sách ứng viên cập nhật mỗi 15 phút.</small></div>`;
    const rd = () => { const g = (id) => $("#b_" + id); ["name"].forEach((k) => (C[k] = g(k).value.trim() || "Bot của tôi"));
      ["capital", "target_month", "max_dd", "risk", "max_pos", "max_lev", "daily_stop", "min_win", "min_avgR", "tp1_part", "max_heat", "max_sector", "max_gross", "cash_min"].forEach((k) => { const v = numIn(g(k).value); if (isFinite(v)) C[k] = v; });
      ["protect", "spot", "fut", "sector_lead", "edge_only", "htf_align", "be_after_tp1", "time_stop", "streak_cut", "eq_ma", "use_model"].forEach((k) => (C[k] = g(k).checked));
      C.coins = g("coins").value.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => BYK[x]); C.exclude = g("exclude").value.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean); };
    $$("#bForm [data-pre]").forEach((b) => b.onclick = () => { rd(); C.preset = b.dataset.pre; Object.assign(C, BOT_PRE[C.preset].v); form(); });
    $$("#bForm [data-tf]").forEach((b) => b.onclick = () => { rd(); C.tf = b.dataset.tf; form(); });
    $$("#bForm [data-sides]").forEach((b) => b.onclick = () => { rd(); C.sides = b.dataset.sides; form(); });
    $$("#bForm [data-play]").forEach((b) => b.onclick = () => { rd(); const v = b.dataset.play; C.play = C.play.includes(v) ? C.play.filter((x) => x !== v) : [...C.play, v]; if (!C.play.length) C.play = [v]; form(); });
    $$("#bForm [data-sec]").forEach((b) => b.onclick = () => { rd(); const v = b.dataset.sec; C.sectors = C.sectors.includes(v) ? C.sectors.filter((x) => x !== v) : [...C.sectors, v]; form(); });
    $$("#bForm input").forEach((e) => e.onchange = () => { rd(); form(); });
    $("#bSave").onclick = async () => { rd(); Object.assign(B.find((b) => b.id === id), C); await putAll(); toast("Đã lưu thiết lập bot"); viewBot(id); };
  };
  form();
  // ---- mô hình học theo từng mã: 1 câu kết luận · 3 con số dễ hiểu · bảng 1 dòng / mã · chi tiết kỹ thuật thu gọn
  tryLoad("data/coinmodel.json").then((CM) => {
    if (!CM || !$("#bModel")) return;
    const ml = CM.ml || {}, FN = { r1: "R:R tới MT1", prior_win: "trí nhớ của mã (thắng quá khứ)", setup_i: "loại thiết lập", compress: "độ nén giá (tam giác)", dslow: "khoảng cách MA200", mom10: "đà 10 nến", mom30: "đà 30 nến", stop_atr: "độ rộng cắt lỗ (ATR)", d20: "khoảng cách EMA20", d50: "khoảng cách EMA50", volz: "khối lượng bất thường", tri: "tam giác hội tụ", lo_slope: "độ dốc đáy", hi_slope: "độ dốc đỉnh", fibpos: "vị trí Fibonacci", rsi: "RSI", atrp: "biến động (ATR%)", slope50: "độ dốc EMA50", htf: "khung lớn", btc: "BTC trên/dưới MA200", mf: "dòng tiền chủ động", side: "chiều Long/Short", tf_d: "khung ngày/4h", prior_n: "số lần mã đã có tín hiệu" };
    const imp = Object.entries(ml.importance || {}).filter(([, v]) => v > 0), mx = Math.max(1e-9, ...imp.map(([, v]) => v));
    const NM = I?.names || {}, NMr = Object.fromEntries(Object.entries(NM).map(([a, b]) => [b, a]));
    const sn = (s) => esc(String(NM[s] || s).replace(/^SMC: /, "")), tfn = (tf) => (tf === "d" ? "ngày" : "4h");
    const PL = { prefer: ["buy", "Hợp"], ok: ["", "Được"], weak: ["warn", "Yếu"], avoid: ["sell", "Tránh"] };
    const on = C.use_model !== false, useML = on && ml.ok, pos = st?.pos || [], cands = st?.think?.cands || [];
    const keys = [...new Set([...pos.map((p) => p.k), ...cands.map((t) => t.k)])].slice(0, 12);
    const book = (k) => ["d", "h4"].flatMap((tf) => Object.entries(CM.coins?.[k]?.[tf] || {}).map(([s, v]) => ({ tf, s, ...v }))).sort((a, b) => b.shr - a.shr);
    const one = (v) => v ? `<span>${sn(v.s)} · ${tfn(v.tf)}</span><small class="faint">thắng ${nf(v.win, 0)}% · ${v.n} lần · ${v.shr >= 0 ? "+" : ""}${nf(v.shr, 2)}R/lệnh</small>` : `<small class="faint">—</small>`;
    const verdict = !on ? ["", "⏸", "Anh đang tắt phần này trong thiết lập bot – bot không dùng sổ tay từng mã, cũng không dùng điểm học máy."]
      : useML ? ["up", "✅", `Bot đang dùng cả hai lớp: <b>bỏ cách vào lệnh mà mã đó hay thua</b> (sổ tay) và <b>bỏ tín hiệu mô hình chấm dưới ${nf(C.min_win, 0)}%</b> khả năng chạm MT1.`]
      : ["warn", "⚠️", `Bot chỉ dùng <b>sổ tay từng mã</b> (bỏ cách vào lệnh mà mã đó hay thua). Điểm học máy <b>tạm chưa dùng</b> vì ${ml.auc ? "chưa đoán tốt hơn cách thống kê đơn giản" : esc(ml.why || "chưa huấn luyện")}.`];
    const rows = keys.map((k) => {
      const B = book(k), best = B.find((v) => v.play === "prefer" || v.play === "ok"), worst = [...B].reverse().find((v) => v.play === "avoid");
      const p = pos.find((x) => x.k === k), t = cands.find((x) => x.k === k), tn = CM.tune?.[k] || {};
      const now = p ? `<span class="pill brand">đang giữ</span> ${p.sd > 0 ? "Long" : "Short"} · ${tfn(p.tf)}` : t ? `${t.side === "long" ? "Long" : "Short"} · ${esc(String(t.name || "").replace(/^SMC: /, ""))} · ${tfn(t.tf)}${t.play && PL[t.play] ? ` <span class="pill ${PL[t.play][0]}" title="Lịch sử riêng của mã với đúng cách vào lệnh này">${PL[t.play][1]}</span>` : ""}` : "—";
      const pm = p?.pm ?? t?.pm, pass = isNum(pm) && pm >= C.min_win;
      const tg = [tn.d?.m ? `ngày ${nf(tn.d.m, 1)}R` : "", tn.h4?.m ? `4h ${nf(tn.h4.m, 1)}R` : ""].filter(Boolean).join(" · ");
      return `<div class="bm-row"><div class="bm-k1">${coinLink(k)}${tg ? `<small class="faint" title="Mục tiêu chốt lời đã tối ưu riêng cho mã (mặc định 1,5R)">🎯 ${tg}</small>` : ""}</div>
        <div class="bm-k2"><small class="faint bm-lb">Bot đang xét</small>${now}</div>
        <div class="bm-k3" title="Xác suất chạm MT1 do mô hình học máy ước cho đúng tín hiệu này">${isNum(pm) ? `<b class="${pass ? "up" : "down"}">🧬 ${nf(pm, 0)}%</b><small class="faint">${pass ? "đạt" : "dưới"} ngưỡng ${nf(C.min_win, 0)}%</small>` : `<small class="faint">chưa chấm</small>`}</div>
        <div class="bm-k4"><small class="faint bm-lb">✅ Hợp</small>${B.length ? one(best) : `<small class="faint">chưa đủ lịch sử</small>`}</div><div class="bm-k5"><small class="faint bm-lb">⛔ Tránh</small>${one(worst)}</div></div>`;
    });
    const full = keys.map((k) => { const B = book(k); return B.length ? `<div class="bm-c"><b>${coinLink(k)}</b><div class="bm-r">${B.map((v) => `<span class="pill ${PL[v.play]?.[0] || ""}" title="${esc(NM[v.s] || v.s)} · ${v.n} lần · thắng ${nf(v.win, 0)}% · lãi TB thực ${nf(v.avgR, 2)}R">${sn(v.s).slice(0, 26)} ${tfn(v.tf)} ${nf(v.shr, 2)}R</span>`).join("")}</div></div>` : ""; }).join("");
    $("#bModel").innerHTML = panel("🧬 Mô hình học theo từng mã", `<p class="bm-v ${verdict[0]}"><span>${verdict[1]}</span><span>${verdict[2]}</span></p>
      ${ml.auc ? `<div class="bexp bm-k">
        <div title="AUC trên dữ liệu mô hình chưa từng học: lấy ngẫu nhiên 1 tín hiệu thắng và 1 tín hiệu thua, mô hình chấm tín hiệu thắng cao hơn bao nhiêu % số lần"><i>Nhận ra tín hiệu thắng</i><b class="${ml.ok ? "up" : "down"}">${nf(ml.auc * 100, 0)}/100</b><small>đoán mò 50 · thống kê đơn giản ${nf(ml.auc_base * 100, 0)}</small></div>
        <div><i>Chỉ vào 30% tín hiệu điểm cao nhất</i><b class="${cls(ml.avgR_top30)}">${ml.avgR_top30 >= 0 ? "+" : ""}${nf(ml.avgR_top30, 2)}R/lệnh</b><small>vào tất cả: ${ml.avgR_all >= 0 ? "+" : ""}${nf(ml.avgR_all, 2)}R/lệnh</small></div>
</div>` : ""}
      <p class="faint bm-n" style="margin:-6px 0 10px">Học từ ${nf(CM.n_rows, 0)} tín hiệu cũ · học lại mỗi tuần · lần cuối ${CM.trained_at ? esc(new Date(CM.trained_at).toLocaleDateString(LOC)) : "—"}</p>
      <p class="sbh">Các mã bot đang xét</p>
      ${keys.length ? `<div class="bm-l"><div class="bm-row bm-hd"><div>Coin</div><div>Bot đang xét</div><div>Mô hình chấm</div><div>✅ Mã này hợp nhất với</div><div>⛔ Mã này nên tránh</div></div>${rows.slice(0, 6).join("")}${rows.length > 6 ? `<details class="bm-more"><summary>Xem thêm ${rows.length - 6} mã</summary>${rows.slice(6).join("")}</details>` : ""}</div>
        <p class="faint bm-n"><b>Hợp / Được / Yếu / Tránh</b> = lịch sử riêng của mã với cách vào lệnh đó (đã cân với trung bình chung để mã ít dữ liệu không bị chấm quá tay). <b>R</b> = bội số của mức rủi ro: +1R là lời đúng bằng số tiền chấp nhận mất.</p>`
        : `<p class="muted">Bật bot để thấy sổ tay của các mã bot đang xét.</p>`}
      <details class="bm-d"><summary>Chi tiết kỹ thuật – mô hình dựa vào gì, sổ tay đầy đủ</summary>
        ${ml.auc ? `<p class="faint">Kiểm tra trên ${nf(ml.n_test, 0)} tín hiệu gần nhất (20% dữ liệu) mà mô hình không được học · AUC ${nf(ml.auc, 3)} (thống kê thuần ${nf(ml.auc_base, 3)}) · Brier ${nf(ml.brier, 4)} (thống kê thuần ${nf(ml.brier_base, 4)}, càng thấp càng tốt) · tỉ lệ chạm MT1 chung ${nf(ml.base_rate, 0)}%. Chỉ dùng mô hình khi cả hai chỉ số đều tốt hơn thống kê thuần.</p>` : ""}
        ${imp.length ? `<p class="sbh">Mô hình dựa vào gì nhiều nhất</p><div class="bm-ig">${imp.map(([f, v]) => `<div class="bm-i"><span>${esc(FN[f] || f)}</span><i><i style="width:${(v / mx * 100).toFixed(0)}%"></i></i></div>`).join("")}</div>` : ""}
        ${full ? `<p class="sbh">Sổ tay đầy đủ (mọi cách vào lệnh, lãi TB đã cân / lệnh)</p>${full}` : ""}
        <p class="faint" style="font-size:.75rem">Các phương pháp hình học như "định lý Pytago", tam giác cân / đều trên biểu đồ chưa có bằng chứng thống kê; mô hình chỉ dùng những gì đo được (độ nén tam giác, Fibonacci, khối lượng, xu hướng…) và giữ lại cái nào thực sự giúp dự đoán trên dữ liệu chưa từng thấy. Dự đoán là xác suất, không phải chắc chắn.</p></details>`, "mỗi mã một cách chơi");
  });
  const save = async (patch, msg) => { Object.assign(C, patch); Object.assign(B.find((b) => b.id === id), C); await putAll(); toast(msg); viewBot(id); };
  $("#bOn").onclick = () => save({ enabled: !C.enabled }, C.enabled ? "Đã tắt bot – lệnh đang mở vẫn được quản lý tới khi đóng" : "Đã bật bot – bot bắt đầu theo dõi trong vòng 1–2 phút");
  if ($("#bRes")) $("#bRes").onclick = () => save({ resume_at: new Date().toISOString() }, "Bot sẽ chạy lại ở lượt kế tiếp");
  $("#bClose").onclick = async () => { if ((await askOk("Đóng TẤT CẢ lệnh của bot theo giá thị trường ở lượt chạy kế tiếp?"))) save({ close_all_at: new Date().toISOString() }, "Bot sẽ đóng hết lệnh ở lượt kế tiếp"); };
  $("#bReset").onclick = async () => { if ((await askOk(`Xoá toàn bộ lịch sử bot và bắt đầu lại với ${usd(C.capital)}?`))) save({ reset_at: new Date().toISOString() }, "Bot sẽ khởi tạo lại ở lượt kế tiếp"); };
  const nid = () => { let i = 1; while (B.some((b) => b.id === "b" + i)) i++; return "b" + i; };
  if ($("#bDel")) $("#bDel").onclick = async () => { if (!(await askOk(`Xoá bot "${C.name}"? Lịch sử của bot này sẽ mất.`))) return; B = B.filter((b) => b.id !== id); await putAll(); lsSet("botsel", B[0].id); toast("Đã xoá bot"); location.hash = "#/bot/" + B[0].id; };
  if ($("#bAdd")) $("#bAdd").onclick = async () => { const n = { ...C, id: nid(), name: `${C.name} (bản sao)`, enabled: false, reset_at: null, close_all_at: null, resume_at: null }; B.push(n); await putAll(); toast("Đã thêm bot – chỉnh thiết lập rồi bấm Bật"); location.hash = "#/bot/" + n.id; };
  if ($("#bTrio")) $("#bTrio").onclick = async () => {
    if (!(await askOk("Tạo 3 bot Thận trọng / Cân bằng / Mạo hiểm (cùng phạm vi & vốn với bot đang chọn) và bật cả 3?"))) return;
    for (const k of ["safe", "bal", "aggr"]) { if (B.length >= 6) break; B.push({ ...C, ...BOT_PRE[k].v, preset: k, id: nid(), name: BOT_PRE[k].t.replace(/^\S+\s/, "") + " – so sánh", enabled: true, reset_at: null, close_all_at: null, resume_at: null }); }
    await putAll(); toast("Đã tạo bộ so sánh – 3 bot bắt đầu trong 1–2 phút"); viewBot(id);
  };
  // tự làm mới trạng thái mỗi phút khi anh đang xem (không đụng vào form đang sửa)
  clearInterval(window.__botT); let dirty = false; $("#bForm").addEventListener("input", () => (dirty = true));
  window.__botT = setInterval(async () => {
    if (!/^#\/bot(\/(?!scalp|sup|days|home|binance|journal)[^/]*)?$/.test(location.hash)) { clearInterval(window.__botT); return; }     // chỉ trang Đội bot (trước đây cả #/bot/scalp → thỉnh thoảng vẽ trang Đội bot đè lên Bot Phản Xạ)
    if (document.hidden || dirty || userBusy() || document.activeElement?.closest?.("#bForm")) return;
    try { const r = await Store.get("botstate"); const s2 = statesOf(r.data)[id]; if (s2?.last && s2.last !== st?.last) softRender(() => viewBot(id), /^#\/bot(\/(?!scalp|sup|days|home|binance|journal)[^/]*)?$/); } catch (e) { /* bỏ qua */ }
  }, 60000);
}

async function viewSup(OUT) { const H0 = location.hash;
  const RE = () => (location.hash.startsWith("#/bot/sup") || location.hash.startsWith("#/bot/home") ? viewBotHome(location.hash.startsWith("#/bot/sup") ? "sup" : "") : viewBotHome());      // 11/2026: Rủi ro & giám sát là 1 phần của trang Tổng quan bot (không còn tab riêng)
  OUT = OUT || app();
  if (ME && !can("bot")) { OUT.innerHTML = `<div class="ph"><h1>🛡️ Bot giám sát</h1></div>${proLock("🛡️ " + bi("Bot giám sát", "Risk monitor"), bi("Giới hạn rủi ro chung cho mọi bot và khám nghiệm từng lệnh.", "Shared risk limits for every bot and per-trade post-mortems."))}`; return; }
  const [rc, rs, rq, rv] = await Promise.all([Store.get("bot"), Store.get("botstate"), Store.get("sup"), Store.get("supstate")]);
  let B = botsOf(rc.data).map((b, i) => ({ ...BOT_DEF, ...b, id: b.id || "b" + (i + 1) }));
  const SS = statesOf(rs.data), ss = rv.data || {}, C = { ...SUP_DEF, ...(rq.data || {}) }, a = ss.acct || {}, TH = ss.think || {};
  const nm = (id) => esc(B.find((b) => b.id === id)?.name || id || "");
  const status = !C.enabled ? ["Đang tắt", "", "Bật để bot giám sát theo dõi rủi ro chung, khám nghiệm lệnh và rút bài học."] : ss.halt ? ["⛔ Khoá toàn tài khoản", "sell", ss.halt.why] : C.mode === "auto" ? ["● Đang giám sát · tự hành động", "buy", ss.at ? `kiểm tra mỗi phút · gần nhất ${agoShort(ss.at + "Z")} trước` : "chờ lượt chạy đầu tiên (≤ 2 phút)"] : ["● Chỉ khuyên", "warn", "ghi lại đề xuất, không tự cắt / đổi / dừng bot"];
  const on = (ss.lessons || []).filter((l) => l.on && !C.off.includes(l.id)), SC = ss.self?.cut || { ok: 0, bad: 0, R: 0 };
  const bar = (v, max, c2) => `<i class="bot-bar"><i class="${c2}" style="width:${Math.max(2, Math.min(100, (v / (max || 1)) * 100)).toFixed(0)}%"></i></i>`;
  // ---- giám sát đang nghĩ gì: từng lệnh đang mở
  const items = (TH.items || []).map((it) => { const d = SUP_D[it.dec] || [it.dec, ""];
    return `<div class="sup-it"><div class="sup-h"><span class="pill ${d[1]}">${d[0]}</span><b>${it.side === "long" ? "Long" : "Short"} ${esc(it.k)}</b><small class="faint">${esc(it.bn || nm(it.b))}</small><span class="${cls(it.uR)}">đang ${supSg(it.uR)}R</span></div>
      <div class="sup-pb" title="Xác suất tới ${esc(it.tgt)} trước cắt lỗ: bot giám sát ước ${pct(it.pn * 100, 0, false)}; nếu giá đi hoàn toàn ngẫu nhiên là ${pct(it.prw * 100, 0, false)}"><i style="width:${(it.pn * 100).toFixed(0)}%"></i><b style="left:${(it.prw * 100).toFixed(0)}%"></b></div>
      <small class="faint">Xác suất tới ${esc(it.tgt)} <b>${pct(it.pn * 100, 0, false)}</b> (ngẫu nhiên ${pct(it.prw * 100, 0, false)} · lợi thế ×${nf(it.E, 2)}) · kỳ vọng nếu giữ <b class="${cls(it.EV)}">${supSg(it.EV)}R</b>${(it.why || []).length ? ` · ${esc(it.why.join("; "))}` : ""}</small></div>`; }).join("");
  // ---- chấm điểm bot
  const cards = Object.entries(ss.cards || {});
  const cardT = cards.length ? `<div class="tw"><table><thead><tr><th class="l">Bot</th><th class="l">Đánh giá</th><th>Lệnh</th><th>Thắng</th><th>Lãi TB</th><th title="Khoảng tin cậy 80% của lãi TB mỗi lệnh – hẹp dần khi có thêm lệnh">Tin cậy 80%</th><th title="Tổng lãi ÷ tổng lỗ">PF</th><th>20 lệnh gần</th><th>Phí</th><th title="Phí ÷ lãi gộp của các lệnh thắng">Phí / lãi gộp</th></tr></thead><tbody>${cards.map(([id, c]) => { const v = SUP_V[c.v] || [c.v, ""];
      return `<tr><td class="l"><a href="#/bot/${enc(id)}"><b>${esc(c.name)}</b></a>${c.paused ? ' <span class="pill sell">tạm dừng</span>' : !c.enabled ? ' <span class="pill">tắt</span>' : ""}</td><td class="l"><span class="pill ${v[1]}">${v[0]}</span></td><td>${c.n}</td><td>${isNum(c.win) ? c.win + "%" : "—"}</td><td class="${cls(c.avgR)}">${supSg(c.avgR)}R</td><td><small>${isNum(c.lo) ? `${supSg(c.lo)} … ${supSg(c.hi)}` : "—"}</small></td><td>${isNum(c.pf) ? nf(c.pf, 2) : "—"}</td><td class="${cls(c.last20)}">${supSg(c.last20)}R</td><td>${usd2(c.fees)}${c.fund ? `<br><small class="faint">funding ${usd2(c.fund)}</small>` : ""}</td><td class="${c.fee_share > 25 ? "down" : ""}">${isNum(c.fee_share) ? nf(c.fee_share, 0) + "%" : "—"}</td></tr>
        <tr class="sup-why"><td colspan="10"><small>${esc(c.why)}</small>${(c.sug || []).map((s, i) => `<div class="sup-sug">💡 ${esc(s.t)}${s.patch ? ` <button class="btn sm" data-sug="${enc(id)}|${i}">Áp dụng</button>` : s.from ? ` <a class="btn sm" href="#/bot/${enc(s.from)}">Xem</a>` : ""}</div>`).join("")}</td></tr>`; }).join("")}</tbody></table></div>`
    : `<p class="muted">Chưa có bot nào chạy.</p>`;
  // ---- bài học
  const L = ss.lessons || [];
  const lesT = L.length ? `<div class="tw"><table><thead><tr><th class="l">Lỗi</th><th class="l">Trạng thái</th><th>Số lệnh</th><th title="Lãi TB của lệnh có lỗi này">Có lỗi</th><th title="Lãi TB các lệnh còn lại">Không lỗi</th><th>% thua</th><th title="Tổng R mất ở các lệnh thua có lỗi này">Thiệt hại</th><th title="Khi bài học chặn một tín hiệu, bot giám sát theo dõi xem giá về cắt lỗ trước (chặn đúng) hay tới MT1 trước (chặn nhầm)">Chặn đúng / nhầm</th></tr></thead><tbody>${L.map((l) => {
      const off = C.off.includes(l.id), s = l.on ? (off ? ["ANH ĐÃ TẮT", ""] : ["ĐANG ÁP DỤNG", "buy"]) : l.adv ? ["KHUYÊN", "warn"] : /tự gỡ/.test(l.note) ? ["ĐÃ GỠ", "sell"] : ["CHƯA ĐỦ BẰNG CHỨNG", ""];
      return `<tr><td class="l"><b>${esc(l.t)}</b></td><td class="l"><span class="pill ${s[1]}">${s[0]}</span></td><td>${l.n}</td><td class="${cls(l.rA)}">${supSg(l.rA)}R</td><td class="${cls(l.rB)}">${supSg(l.rB)}R</td><td>${l.loss}%</td><td class="down">${supSg(l.cost, 1)}R</td><td>${l.sh ? `${l.sh.ok} / ${l.sh.bad}` : "—"}</td></tr>
        <tr class="sup-why"><td colspan="8"><div class="sup-sug">${l.on || l.adv ? "👉" : "·"} ${esc(l.how)}${l.note ? ` <span class="faint">– ${esc(l.note)}</span>` : ""}${l.on ? ` <button class="btn sm" data-off="${l.id}">${off ? "Bật lại" : "Tắt bài học này"}</button>` : ""}</div></td></tr>`; }).join("")}</tbody></table></div>`
    : `<p class="muted">Chưa có lệnh nào đóng để khám nghiệm. Bài học chỉ thành quy tắc khi có ≥ 6 lệnh mắc cùng một lỗi và các lệnh đó lỗ rõ hơn phần còn lại.</p>`;
  const blk = (ss.blocks || []).filter((b) => new Date(b.until + "Z") > new Date());
  // ---- khám nghiệm
  const rev = Object.values(ss.rev || {}).filter((x) => !x.old).sort((x, y) => (y.closed || "").localeCompare(x.closed || "")).slice(0, 60);
  const WHYL = { SL: "Cắt lỗ", BE: "Hoà vốn", TP1: "MT1", TP2: "MT2", TIME: "Hết thời gian", LIQ: "Thanh lý", MANUAL: "Anh đóng", SUP_CUT: "Giám sát cắt", SUP_ROT: "Giám sát đổi lệnh" };
  const revT = rev.length ? `<div class="tw" style="max-height:380px"><table><thead><tr><th class="l">Đóng lúc</th><th class="l">Bot</th><th class="l">Lệnh</th><th>R</th><th class="l">Lý do</th><th title="Đi được xa nhất / ngược xa nhất trong lúc giữ">Xa nhất +/−</th><th class="l">Lỗi tìm thấy</th></tr></thead><tbody>${rev.map((x) => `<tr><td class="l"><small>${dt(x.closed + "Z")}</small></td><td class="l"><small>${nm(x.b)}</small></td><td class="l">${coinLink(x.k)} <small>${x.side === "long" ? "Long" : "Short"} ${x.tf === "d" ? "ngày" : "4h"}</small></td><td class="${cls(x.r)}">${supSg(x.r)}</td><td class="l"><small>${esc(WHYL[x.why] || x.why || "")}</small></td><td><small>${isNum(x.mfe) ? `${supSg(x.mfe, 1)} / ${supSg(x.mae, 1)}` : "—"}</small></td><td class="l">${x.tags.length ? x.tags.map((t) => `<span class="pill ${x.r < 0 ? "sell" : ""}">${esc(SUP_TAG[t] || t)}</span>`).join(" ") : x.r < 0 ? '<small class="faint">không lỗi quy trình – thua trong xác suất</small>' : '<small class="faint">—</small>'}${x.pend ? ' <small class="faint">(đang theo dõi giá sau cắt lỗ)</small>' : ""}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Chưa có lệnh đóng.</p>`;
  // ---- phí
  const cv = cards.map(([, c]) => c), fees = cv.reduce((s, c) => s + (c.fees || 0), 0), fund = cv.reduce((s, c) => s + (c.fund || 0), 0), fR = cv.filter((c) => isNum(c.feeR));
  const feeP = `${kpis([["Phí đã trả", usd2(fees)], ["Funding (+ = trả)", usd2(fund), fund > 0 ? "down" : "up"], ["Phí TB mỗi lệnh", fR.length ? nf(fR.reduce((s, c) => s + c.feeR, 0) / fR.length, 3) + "R" : "—"], ["Phí / lãi gộp (cao nhất)", cv.some((c) => isNum(c.fee_share)) ? nf(Math.max(...cv.filter((c) => isNum(c.fee_share)).map((c) => c.fee_share)), 0) + "%" : "—", "", "bot có tỷ lệ phí / lãi gộp cao nhất"]])}
    <p class="sbp">Phí khứ hồi tính theo R = (phí mở + phí đóng + trượt giá 2 chiều) ÷ khoảng cách tới cắt lỗ. Futures 0,05%/chiều, spot 0,1%/chiều, trượt giá 0,05%/chiều → cắt lỗ cách 2%: futures tốn ≈ <b>0,10R</b>, spot ≈ <b>0,15R</b> mỗi lệnh; cắt lỗ cách 0,8% thì futures đã tốn ≈ 0,25R. Bot giám sát trừ phí này vào mọi phép so (đổi lệnh, chấm điểm) và học để bỏ lệnh có cắt lỗ quá hẹp so với phí.</p>`;
  const logH = (ss.log || []).slice().reverse().slice(0, 120).map((l) => { const d = SUP_D[l.k] || ["", ""]; return `<li class="${l.k === "stop" ? "stop" : ""}"><small>${dt(l.t + "Z")}</small>${d[0] ? ` <span class="pill ${d[1]}">${d[0]}</span>` : ""} ${esc(l.m)}</li>`; }).join("");
  OUT.innerHTML = `${PG("Rủi ro & giám sát")}<h3 class="bh-sub" id="sup">🛡️ Rủi ro & giám sát</h3><p class="faint bh-help" style="margin-top:0">Giám sát rủi ro · quản lý danh mục – đứng trên ${B.length} bot xu hướng · chạy mỗi phút trên máy chủ · sàn thử</p>
    <section class="panel hero bot-hero"><div class="bot-st"><span class="pill ${status[1]} big">${status[0]}</span><small>${esc(status[2])}</small>
      <span class="bot-btns">${ss.halt ? `<button class="btn primary" id="sRes">Mở khoá tài khoản</button>` : ""}<button class="btn ${C.enabled ? "" : "primary"}" id="sOn">${C.enabled ? "⏸ Tắt giám sát" : "▶ Bật giám sát"}</button></span></div>
      <p class="bth-h">${esc(TH.head || "")}</p>
      ${kpis([["Tài sản chung", isNum(a.eq) ? usd2(a.eq) : "—", "", `${a.n_bots || 0} bot đang chạy`], ["Hôm nay", pct(a.day_pct, 2), cls(a.day_pct), `khoá khi lỗ ${nf(C.acct_day, 0)}%` + bar(Math.max(0, -(a.day_pct || 0)), C.acct_day, "down")],
        ["Sụt so với đỉnh", `${nf(a.dd || 0, 1)}%`, a.dd > C.acct_dd * 0.6 ? "down" : "", `khoá khi sụt ${nf(C.acct_dd, 0)}% · quá nửa thì giảm 1/2 rủi ro` + bar(a.dd || 0, C.acct_dd, "down")],
        ["Rủi ro mở chung", `${nf(a.heat || 0, 1)}%`, "", `${a.n_pos || 0} lệnh`], ["Bài học áp dụng", `${on.length}`, "", (on.map((l) => l.t).join(", ") || "chưa có")],
        ["Cắt / đổi đúng", `${SC.ok}/${SC.ok + SC.bad}`, cls(SC.R), `${SC.bad} lần sai · ròng ${supSg(SC.R)}R so với giữ nguyên`]])}</section>
    ${PG("Cỗ máy vốn", -1)}${panel(`🎯 Cỗ máy vốn – sàn +${nf(C.goal_floor, 0)}%/năm, mục tiêu ×${nf(C.goal_x, 0)}–×${nf(C.goal_x2, 0)}`, engPanel(ss, C, B), "đặt rủi ro/lệnh từng bot theo toán · mỗi phút")}
    <div class="g g2w"><div>
      ${PG("Theo dõi trực tiếp", 0)}${panel("🧠 Giám sát đang nghĩ gì", items || `<p class="muted">Không có lệnh đang mở để đánh giá.</p>`, "mỗi phút · từng lệnh đang mở")}
      ${panel("🧾 Báo cáo giám sát", ss.report ? `<p class="faint" style="margin:0 0 6px">${esc(new Date(ss.report.at + "Z").toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}</p><ul class="bot-rl">${ss.report.lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        ${(ss.reports || []).length > 1 ? `<details><summary class="faint">Các báo cáo trước (${ss.reports.length - 1})</summary>${ss.reports.slice(0, -1).reverse().map((r) => `<div class="brep"><small>${esc(new Date(r.at + "Z").toLocaleString(LOC))}</small><ul>${r.lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")}</details>` : ""}` : `<p class="muted">Báo cáo đầu tiên có sau lượt chạy đầu tiên.</p>`, "mỗi 15 phút")}
      ${panel("📝 Nhật ký giám sát", logH ? `<ul class="bot-log">${logH}</ul>` : `<p class="muted">Chưa có hoạt động.</p>`)}
    </div><div>
      ${PG("Thiết lập & cách nghĩ")}${panel("⚙️ Thiết lập giám sát", `<div id="sForm"></div>`)}
      ${panel("🧭 Bot giám sát suy nghĩ thế nào", `<ul class="bot-rl">
        <li><b>Chi phí chìm không quan trọng.</b> Đang lỗ không phải lý do để gồng hay để cắt – chỉ so kỳ vọng <i>từ giờ trở đi</i>.</li>
        <li><b>Giá đi ngẫu nhiên thì giữ hay cắt như nhau</b> (kỳ vọng = 0, xác suất tới mục tiêu = khoảng cách tới cắt lỗ ÷ tổng hai khoảng). Lợi thế của lệnh = xác suất thống kê/mô hình ÷ xác suất ngẫu nhiên lúc vào.</li>
        <li><b>Cắt</b> khi lợi thế đã mất làm kỳ vọng ≤ −0,15R liên tục 3 phút: đèn thị trường đổi ngược, BTC đi ngược ≥ 3%, quá nửa thời gian kỳ vọng mà chưa chạy, funding ăn mòn. Lệnh đã chốt MT1 / đã hoà vốn không bị cắt.</li>
        <li><b>Đổi lệnh</b> khi một tín hiệu bị chặn vì hết chỗ có kỳ vọng (đã trừ phí mở + đóng + trượt giá) hơn lệnh yếu nhất ≥ <b>${nf(C.min_edge, 2)}R</b>; lệnh cũ phải giữ ≥ 1 giờ; tối đa 1 lần / 2 giờ, 3 lần / ngày mỗi bot.</li>
        <li><b>Tự chấm chính mình:</b> sau mỗi lần cắt/đổi, theo dõi giá có về cắt lỗ cũ (cắt đúng) hay tới mục tiêu (cắt sai). Lỗ ròng sau ≥ 8 lần → nâng ngưỡng cắt; lỗ rõ sau ≥ 15 lần → ngừng tự cắt, chỉ khuyên.</li>
        <li><b>Cỗ máy vốn:</b> rủi ro/lệnh của từng bot = min(mức vừa đủ cho mục tiêu ×${nf(C.goal_x, 0)}, trần an toàn sụt, ${nf(C.kelly, 1)}×Kelly, ${nf(C.max_risk, 1)}%) – tính trên lợi thế THẬN TRỌNG (cận dưới 80%); bot chưa chứng minh được lợi thế chỉ được ½ hoặc ¼ rủi ro.</li>
        <li><b>Cầu dao tài khoản:</b> sụt quá nửa giới hạn → mọi bot giảm 1/2 rủi ro; chạm giới hạn sụt hoặc lỗ trong ngày → khoá mở lệnh mới mọi bot (lệnh đang mở vẫn giữ cắt lỗ).</li></ul>`)}
    </div></div>
      ${PG("Đánh giá & học hỏi", 1)}${panel("🤖 Chấm điểm từng bot", cardT + `<p class="faint" style="font-size:.75rem">R = lời/lỗ chia cho số tiền rủi ro của lệnh, đã trừ phí & funding. Bot chỉ bị đánh giá "NÊN DỪNG" khi có ≥ <b>${C.min_trades}</b> lệnh và cả khoảng tin cậy 80% của lãi TB nằm dưới 0 – tức lỗ thật sự chứ không phải xui. Khi đó bot giám sát tạm dừng bot (nếu anh cho phép); anh bấm "Chạy lại" ở trang bot = cho thêm 10 lệnh thử.</p>`, "thống kê, không cảm tính")}
      ${panel("📚 Bài học rút ra", lesT + (blk.length ? `<p class="sbh">🔬 Đang tạm tránh (nghiên cứu gần đây ở các bot)</p><ul class="bot-rl">${blk.map((b) => `<li>${b.kind === "coin" ? `<b>${coinLink(b.k)}</b> – thua ${b.n} lệnh / 14 ngày (${supSg(b.R, 1)}R)` : b.kind === "side" ? `<b>Mọi lệnh ${b.side === "long" ? "Long" : "Short"}</b> – chế độ thị trường: ${b.n} tín hiệu / 7 ngày ở mọi thiết lập, TB ${supSg(b.R)}R (tự mở lại sớm nếu lệnh bị chặn lẽ ra thắng)` : `<b>${esc(b.name || b.setup)}</b> ${b.tf === "*" ? "mọi khung" : b.tf === "d" ? "ngày" : "4h"} ${b.side === "long" ? "Long" : "Short"} – ${b.n} ${b.tf === "*" ? "tín hiệu" : "lệnh"} / 30 ngày, TB ${supSg(b.R)}R`} · tới ${esc(new Date(b.until + "Z").toLocaleDateString(LOC))}</li>`).join("")}</ul>` : "")
        + `<p class="faint" style="font-size:.75rem">Lệnh của nhiều bot cùng đánh một tín hiệu chỉ tính là một bằng chứng. Mỗi bài học tự kiểm tra chính nó: nếu các tín hiệu nó chặn hoá ra thắng nhiều hơn thua, bài học tự gỡ.</p>`, "từ khám nghiệm mọi lệnh")}
      ${panel("🩺 Khám nghiệm lệnh", revT, "mỗi lệnh đóng đều được xét")}
      ${panel("💸 Phí giao dịch", feeP)}
`;
  // ---- form
  const f = () => {
    const ck = (k, t, tip = "") => `<label class="chk"${tip ? ` title="${esc(tip)}"` : ""}><input type="checkbox" id="s_${k}" ${C[k] ? "checked" : ""}> ${t}</label>`;
    $("#sForm").innerHTML = `<h4 class="bfh">Cách hành động</h4><div class="bseg">${[["auto", "🤖 Tự hành động"], ["advise", "💬 Chỉ khuyên"]].map(([v, t]) => `<button type="button" data-mode="${v}" class="${C.mode === v ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="filters bff">${ck("cut", "Cắt lệnh khi kỳ vọng phía trước âm")}${ck("rotate", "Đổi lệnh yếu lấy cơ hội tốt hơn (sau phí)")}${ck("lessons", "Áp dụng bài học vào cổng vào lệnh")}${ck("pause_bots", "Tạm dừng bot lỗ thật sự (thống kê)")}</div>
      <h4 class="bfh">Cầu dao toàn tài khoản</h4><div class="filters bff">
        <div class="field"><label>Khoá khi tài sản chung sụt (%)</label><input id="s_acct_dd" inputmode="decimal" value="${C.acct_dd}"></div>
        <div class="field"><label>Khoá khi lỗ trong ngày (%)</label><input id="s_acct_day" inputmode="decimal" value="${C.acct_day}"></div></div>
      <h4 class="bfh">🎯 Cỗ máy vốn</h4><div class="filters bff">
        <label class="chk"><input type="checkbox" id="s_engine" ${C.engine ? "checked" : ""}> Để cỗ máy đặt rủi ro/lệnh cho từng bot theo mục tiêu năm</label>
        <div class="field"><label>Sàn lợi nhuận / năm (%)</label><input id="s_goal_floor" inputmode="decimal" value="${C.goal_floor}"></div>
        <div class="field"><label>Mục tiêu (× tài sản / năm)</label><input id="s_goal_x" inputmode="decimal" value="${C.goal_x}"></div>
        <div class="field"><label>Mục tiêu cao (× / năm)</label><input id="s_goal_x2" inputmode="decimal" value="${C.goal_x2}"></div>
        <div class="field"><label>Trần rủi ro mỗi lệnh (%, ≤ 2)</label><input id="s_max_risk" inputmode="decimal" value="${C.max_risk}"></div>
        <div class="field"><label>Phần Kelly (0,25–1)</label><input id="s_kelly" inputmode="decimal" value="${C.kelly}"></div>
        <button type="button" class="btn sm" id="sGoalR">Bắt đầu năm mục tiêu mới từ hôm nay</button></div>
      <h4 class="bfh">Ngưỡng</h4><div class="filters bff">
        <div class="field"><label>Lợi thế tối thiểu để đổi lệnh (R)</label><input id="s_min_edge" inputmode="decimal" value="${C.min_edge}"></div>
        <div class="field"><label>Số lệnh tối thiểu để chấm bot</label><input id="s_min_trades" inputmode="numeric" value="${C.min_trades}"></div>
        <div class="field"><label>Dời hoà vốn khi lệnh đi +1R</label><select id="s_be1">${[["auto", "Tự động khi có bài học"], ["on", "Luôn bật"], ["off", "Tắt"]].map(([v, t]) => `<option value="${v}" ${C.be1 === v ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
      <div class="bsave"><button class="btn primary" id="sSave">💾 Lưu</button><small class="faint">Áp dụng từ phút kế tiếp.</small></div>`;
    $$("#sForm [data-mode]").forEach((b) => (b.onclick = () => { rd(); C.mode = b.dataset.mode; f(); }));
    $("#sSave").onclick = async () => { rd(); await Store.put("sup", C); toast("Đã lưu thiết lập bot giám sát"); RE(); };
    $("#sGoalR").onclick = async () => { if (!(await askOk("Bắt đầu năm mục tiêu mới từ hôm nay? Lợi nhuận tính lại từ 0%, sàn và đường mục tiêu tính từ hôm nay."))) return; rd(); C.goal_reset_at = new Date().toISOString(); await Store.put("sup", C); toast("Năm mục tiêu mới bắt đầu từ phút kế tiếp"); RE(); };
  };
  const rd = () => { ["cut", "rotate", "lessons", "pause_bots", "engine"].forEach((k) => (C[k] = $("#s_" + k).checked)); ["acct_dd", "acct_day", "min_edge", "min_trades", "goal_floor", "goal_x", "goal_x2", "max_risk", "kelly"].forEach((k) => { const v = numIn($("#s_" + k).value); if (isFinite(v)) C[k] = v; }); C.max_risk = Math.min(2, C.max_risk); C.be1 = $("#s_be1").value; };
  f();
  $("#sOn").onclick = async () => { C.enabled = !C.enabled; await Store.put("sup", C); toast(C.enabled ? "Đã bật bot giám sát" : "Đã tắt bot giám sát – các bot tự chạy theo kỷ luật riêng"); RE(); };
  if ($("#sRes")) $("#sRes").onclick = async () => { if (!(await askOk("Mở khoá toàn tài khoản? Đỉnh tài sản chung sẽ đặt lại theo hiện tại."))) return; C.resume_at = new Date().toISOString(); await Store.put("sup", C); toast("Sẽ mở khoá ở phút kế tiếp"); RE(); };
  $$("[data-off]").forEach((b) => (b.onclick = async () => { const id = b.dataset.off; C.off = C.off.includes(id) ? C.off.filter((x) => x !== id) : [...C.off, id]; await Store.put("sup", C); toast("Đã lưu"); RE(); }));
  $$("[data-sug]").forEach((b) => (b.onclick = async () => {
    const [bid, i] = decodeURIComponent(b.dataset.sug).split("|"), s = ss.cards?.[bid]?.sug?.[+i], bot = B.find((x) => x.id === bid);
    if (!s?.patch || !bot || !(await askOk(`Áp dụng cho ${bot.name}: ${s.t}?`))) return;
    Object.assign(bot, s.patch); await Store.put("bot", { v: 2, bots: B }); toast("Đã chỉnh thiết lập bot"); RE();
  }));
  clearInterval(window.__supT);
  window.__supT = setInterval(async () => {
    if (!/^#\/bot\/(sup|home)$/.test(location.hash)) { clearInterval(window.__supT); return; }
    if (document.hidden || userBusy() || document.activeElement?.closest?.("#sForm")) return;
    try { const r = await Store.get("supstate"); if (r.data?.at && r.data.at !== ss.at) softRender(() => RE(), /^#\/bot\/(sup|home)$/); } catch (e) { /* bỏ qua */ }
  }, 60000);
}

// Kết quả & sổ lệnh: 1 trang 2 phần – Theo ngày | Sổ lệnh & bài học (giữ môi trường đang xem khi chuyển)
function djSeg(cur, env) {
  const L = [["days", "Theo ngày", "lịch lời/lỗ · so sánh"], ["journal", "Sổ lệnh", "lệnh đã đóng · bài học"], ["stats", "Phân tích", "thói quen · coin · rủi ro"], ["miss", "Lệnh hụt", "cú sốc không khớp"], ["reports", "Báo cáo tối", "mỗi tối 20:45"]];
  return `<nav class="sc-sub2 dj-seg" aria-label="Kết quả & sổ lệnh">${L.map(([k, t, d]) => `<a href="#/bot/${k}${env ? "/" + env : ""}" class="${k === cur ? "on" : ""}" title="${d}"${k === cur ? ' aria-current="page"' : ""}><span>${t}</span><small>${d}</small></a>`).join("")}</nav>`;
}
// ---------------------------------------------------------------- HIỆU SUẤT THEO NGÀY, KHỬ TIỀN NẠP / RÚT
// lời/lỗ $ = tổng lời/lỗ các lệnh (không bao giờ tính tiền nạp là lời). % ngày = lời/lỗ ÷ (vốn đầu ngày + ½ tiền nạp/rút trong ngày) – kiểu Modified Dietz;
// % lũy kế = nối % từng ngày (∏(1 + r) − 1) – kiểu quỹ đầu tư (time-weighted), nạp thêm tiền không làm % tăng giả, rút bớt không làm % giảm giả.
function dayPerf(days, keys, env, X, C) {
  const FL = {}; if (env !== "paper") for (const [m, v] of X.live?.flow?.[env] || []) { const d = new Date(m * 60000 + 7 * 3600e3).toISOString().slice(0, 10); FL[d] = (FL[d] || 0) + v; }
  const out = {}; let cum = 0, cr = 1, prevEnd = null, inv = null;
  for (const d of keys) {
    const x = days[d] || {}, pnl = x.usd || 0, f = FL[d] || 0;
    let base = isNum(x.eq0) && x.eq0 > 0 ? x.eq0 : prevEnd != null ? prevEnd : env === "paper" ? (X.start ?? C.capital ?? null) : null;
    if (inv == null && base) inv = base;      // vốn ban đầu = tài sản đầu ngày đầu tiên có số liệu
    const den = base != null ? base + 0.5 * f : null, r = den && den > 0 ? pnl / den : null;
    cum += pnl; if (isNum(r)) cr *= 1 + r; if (inv != null) inv += f;
    prevEnd = isNum(x.eq1) && x.eq1 > 0 ? x.eq1 : base != null ? base + pnl + f : null;
    out[d] = { pnl, r, cum, cr: cr - 1, flow: f, base, end: prevEnd, inv };
  }
  return out;
}
// 📅 LỊCH THÁNG: mỗi ô 1 ngày – màu xanh/đỏ đậm nhạt theo % ngày; lời/lỗ $, % ngày, lũy kế $ và % (đã khử nạp/rút); ô có nạp/rút ghi số tiền
function calPanel(days, keys, PF, env, sel, TD) {
  if (!keys.length) return "";
  const mons = [...new Set(keys.map((d) => d.slice(0, 7)))].sort(), cur = mons.includes(window.__dMon) ? window.__dMon : (sel || TD).slice(0, 7), mi = mons.indexOf(cur);
  const [y, m] = cur.split("-").map(Number), first = new Date(Date.UTC(y, m - 1, 1)), nd = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
  const ds = Array.from({ length: nd }, (_, i) => `${cur}-${String(i + 1).padStart(2, "0")}`), act = ds.filter((d) => days[d]?.n);
  const mx = Math.max(1e-9, ...act.map((d) => Math.abs(PF[d]?.r ?? 0))), sg = (v, dp = 2) => `${v >= 0 ? "+" : "−"}${nf(Math.abs(v), dp)}`;
  const mP = act.reduce((a, d) => a + (PF[d]?.pnl || 0), 0), mR = ds.reduce((a, d) => (isNum(PF[d]?.r) && days[d]?.n ? a * (1 + PF[d].r) : a), 1) - 1, mF = ds.reduce((a, d) => a + (PF[d]?.flow || 0), 0);
  const win = act.filter((d) => PF[d].pnl > 0).length, last = [...ds].reverse().find((d) => PF[d]), L = last ? PF[last] : null;
  const GL = goalGet(), gHit = (d) => isNum(PF[d]?.r) && PF[d].r * 100 >= GL.d, gN = act.filter(gHit).length;      // 🏁 ngày đạt mục tiêu %/ngày
  const cell = (d) => {
    const x = days[d], P = PF[d], has = !!x?.n, r = P?.r, k = !has ? "none" : P.pnl > 0 ? "up" : P.pnl < 0 ? "down" : "flat", a = has && isNum(r) ? Math.round(10 + 34 * Math.min(1, Math.abs(r) / mx)) : 0, fut = d > TD;
    const tip = `${d}${has ? ` · ${nf(x.n, 0)} lệnh, thắng ${nf(x.win / x.n * 100, 0)}%` : ""}${P?.flow ? ` · ${P.flow > 0 ? "nạp" : "rút"} ${usd2(Math.abs(P.flow))}` : ""}`;
    const gh = has && gHit(d) ? (PF[d].r * 100 >= GL.s ? " g-hit g-x2" : " g-hit") : "";
    return `<button type="button" class="cal-d ${k}${gh}${d === sel ? " sel" : ""}${d === TD ? " today" : ""}${fut ? " fut" : ""}" ${fut ? "disabled" : `data-cald="${d}"`} style="--a:${a}%" title="${esc(tip)}">
      <span class="cal-h"><b class="cal-n">${+d.slice(8)}</b>${P?.flow ? `<i class="cal-f ${P.flow > 0 ? "in" : "out"}" title="${P.flow > 0 ? "nạp" : "rút"}">${P.flow > 0 ? "+" : "−"}${nf(Math.abs(P.flow), 0)}</i>` : ""}</span>
      ${has ? `<span class="cal-p">${sg(P.pnl)}</span><span class="cal-r">${isNum(r) ? sg(r * 100, 1) + "%" : "—"}</span>` : `<span class="cal-p cal-0">${fut ? "" : "–"}</span><span class="cal-r"></span>`}
      ${P && !fut ? `<span class="cal-c"><span>${sg(P.cum)}</span><span class="${cls(P.cr)}">${sg(P.cr * 100, 1)}%</span></span>` : ""}</button>`;
  };
  const nav = (j, t) => `<button type="button" class="cal-nb" ${j >= 0 && j < mons.length ? `data-calm="${mons[j]}"` : "disabled"} aria-label="Tháng ${t}">${t === "trước" ? "‹" : "›"}</button>`;
  const pick = `<select class="cal-pick" data-calpick aria-label="Chọn tháng">${mons.slice().reverse().map((q) => `<option value="${q}" ${q === cur ? "selected" : ""}>Tháng ${q.slice(5)}/${q.slice(0, 4)}</option>`).join("")}</select>`;
  const SD = sel && sel.startsWith(cur) ? sel : null, SP = SD ? PF[SD] : null, SX = SD ? days[SD] : null;
  const selBar = SD ? `<div class="cal-sel"><b>${ddmm(SD)}</b>${SX?.n ? `<span class="${cls(SP.pnl)}">${sg(SP.pnl)} USDT · ${isNum(SP.r) ? sg(SP.r * 100, 2) + "%" : "—"}</span><span>${nf(SX.n, 0)} lệnh · thắng ${nf(SX.win / SX.n * 100, 0)}%</span>` : `<span class="faint">không có lệnh</span>`}${SP?.flow ? `<span>${SP.flow > 0 ? "nạp" : "rút"} ${usd2(Math.abs(SP.flow))}</span>` : ""}<a href="#dDetail" data-caljump>Chi tiết ngày ↓</a></div>` : "";
  return panel("Lịch lời/lỗ", `<div class="cal-top">${nav(mi - 1, "trước")}${pick}${nav(mi + 1, "sau")}${cur !== TD.slice(0, 7) && mons.includes(TD.slice(0, 7)) ? `<button type="button" class="cal-nb cal-td" data-calm="${TD.slice(0, 7)}">Hôm nay</button>` : ""}</div>
      <div class="cal-sum"><span>Tháng <b class="${cls(mP)}">${sg(mP)} USDT</b> · <b class="${cls(mR)}">${sg(mR * 100, 2)}%</b></span><span>${win}/${act.length} ngày lời</span>${mF ? `<span>${mF > 0 ? "nạp ròng" : "rút ròng"} <b>${usd2(Math.abs(mF))}</b></span>` : ""}${L ? `<span>Lũy kế <b class="${cls(L.cum)}">${sg(L.cum)}</b> · <b class="${cls(L.cr)}">${sg(L.cr * 100, 2)}%</b></span>` : ""}${act.length ? `<span title="${esc(bi(`Ngày lời ≥ ${nf(GL.d, 2)}% tài sản đầu ngày (viền 🏁 trên lịch)`, `Days with ≥ ${nf(GL.d, 2)}% (🏁 outline)`))}">🏁 <b class="${gN ? "up" : ""}">${gN}/${act.length}</b> ${bi("ngày đạt mục tiêu", "goal days")}</span>` : ""}</div>
    <div class="cal">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((w) => `<span class="cal-w">${w}</span>`).join("")}${'<span class="cal-x"></span>'.repeat(lead)}${ds.map(cell).join("")}</div>${selBar}
    <p class="faint cal-note">Ô: lời/lỗ ngày · % ngày · dưới vạch = lũy kế từ đầu. Nạp/rút (số nhỏ góc ô) không tính là lời/lỗ.</p>`, L?.end ? `tài sản ${usd2(L.end)}` : "");
}
// 🧩 tên phương pháp theo mã lưu trong số liệu ngày (by / dtr): hook · sec · man · pump · q_<k>; short = 1 → tên ngắn cho nút lọc
const ST_NM = Object.fromEntries(Object.entries(TT).map(([k, t]) => [k, [`${t.ic} ${t.n[0]}`, `${t.ic} ${t.n[1]}`, `${t.ic} ${t.s[0]}`, `${t.ic} ${t.s[1]}`]]).concat([["hist", ["📜 Lịch sử Binance", "📜 Binance history", "📜 Lịch sử", "📜 History"]]]));      // 🗂️ từ danh mục loại lệnh TT
const ST_Q = { ou: "Cặp O-U", rsi2: "RSI(2)", fund: "Funding âm", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý" };
function stName(k, short) { const k2 = String(k).replace(/^q_/, ""); const N = ST_NM[k] || ST_NM[k2]; if (N) return short ? bi(N[2], N[3]) : bi(N[0], N[1]); return "📐 " + (ST_Q[k2] || k2); }
try { if (!window.__dSt) window.__dSt = localStorage.getItem("dSt") || "all"; } catch (e) { /* bỏ qua */ }
async function viewDays(envArg, dateArg, part) { const H0 = location.hash;
  const [rd, rs, rn, rq] = await Promise.all([Store.get("scalpdays"), Store.get("scalpstate"), Store.get("scalpnotes"), Store.get("scalp")]);
  const C = { ...SCALP_DEF, ...scMig(rq.data) }, X = rs.data || {}, ALL = rd.data || {}, NOTES = rn.data || {};
  const env = ["paper", "demo", "live"].includes(envArg) ? envArg : window.__dEnv || (C.lv_on ? (C.lv_env === "live" ? "live" : "demo") : "paper"); window.__dEnv = env;      // mặc định xem tài khoản Binance
  const src = ALL[env] || {}, days = JSON.parse(JSON.stringify(src.days || {})), dtr = JSON.parse(JSON.stringify(src.dtr || {})), TD = vnToday();
  // ✋ ngày trước: lệnh "anh bấm vào ngay" máy chủ đã gộp vào phương pháp bot → chuyển sang Lệnh tay (số theo phương pháp + danh sách lệnh của ngày); chỉ chuyển khi còn thấy nó nằm dưới tên bot
  if (env !== "paper") for (const h of (X.live?.hist || []).filter((x) => ivMan(x) && (x.env || "live") === env)) {
    const d = vnDayOf(h.t2); if (d === TD) continue;
    const k = h.k || String(h.sym).replace(/USDT$/, "") + ":F", bs = h.strat || "hook", R = (dtr[d] || []).find((r) => r[1] === k && r[3] !== "man" && Math.abs((+r[4] || 0) - (h.pnl || 0)) < 0.005);
    if (!R) continue; R[3] = "man";
    const B = days[d]?.by, b = B?.[bs]; if (!b?.n) continue;
    b.n--; b.usd = (b.usd || 0) - (h.pnl || 0); if (h.pnl > 0) b.win = Math.max(0, (b.win || 0) - 1); if (!b.n) delete B[bs];
    const m = (B.man ||= { n: 0, usd: 0, win: 0 }); m.n++; m.usd = (m.usd || 0) + (h.pnl || 0); if (h.pnl > 0) m.win = (m.win || 0) + 1;
  }
  // hôm nay: số liệu trực tiếp
  if (env === "paper" && X.today) {
    days[X.today.d] = { ...X.today, eq1: X.eq ?? X.today.eq1 };
    const tt = (X.trades || []).filter((t) => vnDayOf(t.t1) === X.today.d).map((t) => [t.t1.slice(11, 16), t.k, t.side, t.strat || "sec", t.usd, t.net, t.why, t.lv || null, t.hold]);
    if (tt.length >= (dtr[X.today.d] || []).length) dtr[X.today.d] = tt;
  }
  if (env !== "paper" && X.live?.env === env) {
    const h = [...(X.live.hist || []).map(asMan), ...(X.live.mh || [])].filter((x) => (x.env || "live") === env && vnDayOf(x.t2) === TD).sort((a, b) => (String(a.t2) < String(b.t2) ? -1 : 1));      // + ✋ lệnh tay
    if (h.length >= (dtr[TD] || []).length) dtr[TD] = h.map((x) => [x.t2.slice(11, 16), x.sym.replace(/USDT$/, "") + ":F", x.side, x.strat === "man" ? "man" : "hook", x.pnl, x.e ? x.side * (x.x / x.e - 1) * 1e4 : 0, x.why, null, null]);
    const D = (days[TD] ||= { n: 0, usd: 0, win: 0, by: {}, coins: {}, why: {} });
    if (h.length) { D.usd = h.reduce((a, x) => a + (x.pnl || 0), 0); D.n = Math.max(D.n || 0, h.length); D.win = h.filter((x) => x.pnl > 0).length;
      const by = {}; for (const x of h) { const st = x.strat === "man" ? "man" : x.strat || "hook", b = (by[st] ||= { n: 0, usd: 0, win: 0 }); b.n++; b.usd += x.pnl || 0; if (x.pnl > 0) b.win++; } D.by = { ...(D.by || {}), ...by }; }      // hôm nay: tách theo phương pháp từ lệnh thật
    else D.usd = X.live.day?.d === TD ? X.live.day.pnl : D.usd;
  }
  // 📜 các ngày TRƯỚC khi có bot / ngoài sổ bot: futures theo ngày dựng lại từ file Binance (Sổ thuế) – lời/lỗ chốt + phí + funding + thanh lý; ngày đã có số liệu bot thì giữ số bot
  let nHist = 0;
  if (env === "live") { try { await lazyJs("app-tax.js"); const HH = await txHistQuick(); if (HH && !HH.empty) { const full = typeof can !== "function" || can("acct_history"), cut = full ? "" : new Date(Date.now() - 90 * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
    const IX = new Map(HH.days.map((d, i) => [d, i]));
    for (const [d, g] of Object.entries(HH.fut)) { if (days[d]?.n || d < cut) continue; const u = g.pnl + g.fee + g.fund + g.liq + g.oth; if (!g.n && Math.abs(u) < 0.01) continue; const i = IX.get(d), e0 = i > 0 ? HH.eq[i - 1] : null, e1 = i != null ? HH.eq[i] : null;
      days[d] = { n: g.n, usd: u, win: g.w, by: { hist: { n: g.n || 1, usd: u, win: g.w } }, hist: 1, hf: g, ...(e0 > 1 ? { eq0: e0, eq1: e1 } : {}) }; nHist++; } } } catch (e) { /* chưa nhập file lịch sử */ } }      // eq0/eq1: tài sản ví dựng lại → % ngày
  const keys = Object.keys(days).sort(), cnt = Object.fromEntries(DENV.map(([e]) => [e, Object.values(ALL[e]?.days || {}).filter((d) => d.n).length]));
  const R = window.__dRange || 30, ks = R === "all" ? keys : keys.slice(-R);
  const sel = dateArg && days[dateArg] ? dateArg : keys.includes(TD) ? TD : keys[keys.length - 1];
  window.__DW = keys.length ? { env, days, dtr, keys, PF: {}, sel } : null;
  // nút Ảnh kết quả ngày / Tổng kết tháng nằm cùng hàng tab (Theo ngày · Sổ lệnh …); hàng tiêu đề chỉ còn tên trang → tự ẩn (tên đã ở thanh trên) – Jason 30/11
  const dwActs = keys.length ? `<span class="dw-acts"><button type="button" class="btn sm" data-dwshare title="${bi("Ảnh đẹp kết quả ngày đang chọn – tải về hoặc chia sẻ, có thể ẩn số tiền", "A shareable image of the selected day – download or share, amounts can be hidden")}">🖼 ${bi("Ảnh kết quả ngày", "Day image")}</button><button type="button" class="btn sm" data-dwwrap title="${bi("Nhìn lại cả tháng dạng story", "Look back at the month as a story")}">✨ ${bi("Tổng kết tháng", "Monthly wrap")}${typeof can === "function" && !can("wrapped") ? ' <small class="chg-pro">★ Pro</small>' : ""}</button></span>` : "";
  const head = `<div class="ph"><h1>Kết quả & sổ lệnh</h1></div><div class="dw-row" title="${bi("Ngày tính theo giờ Việt Nam", "Days in Vietnam time")}">${djSeg("days", env)}${dwActs}</div>
    <div class="bseg dseg d3">${DENV.map(([e, t, d, ts]) => `<a href="#/bot/days/${e}" class="${e === env ? "on" : ""}" title="${esc(d)}${cnt[e] ? ` · ${cnt[e]} ngày có lệnh` : ""}"><span class="dl">${t}</span><span class="ds">${ts}</span>${cnt[e] ? `<small>${cnt[e]}</small>` : ""}</a>`).join("")}</div>`;
  if (!keys.length) {
    { if (rStale(H0)) return; } app().innerHTML = head + panel(DENV.find((x) => x[0] === env)[1], `<p class="muted">${env === "paper" ? "Chưa có số liệu theo ngày – máy chủ riêng bắt đầu lưu sau khi cập nhật (" + SRV("", 1) + "), dựng lại các ngày cũ từ lịch sử lệnh." : env === "demo" ? "Chưa có lệnh nào trên Binance Demo." : "Chưa chạy trên Binance thật. Khi anh chuyển sang tiền thật, kết quả từng ngày hiện ở đây – tách riêng khỏi sàn thử & Demo."}</p>`);
    return;
  }
  // tổng hợp khoảng ngày đang xem
  const V = ks.map((d) => ({ d, ...days[d] })), act = V.filter((x) => x.n), tot = V.reduce((a, x) => a + (x.usd || 0), 0);
  let cum = 0, pk = 0, mdd = 0; const cumS = V.map((x) => { cum += x.usd || 0; pk = Math.max(pk, cum); mdd = Math.min(mdd, cum - pk); return cum; });
  const cumBy = (st) => { let c = 0; return V.map((x) => (c += x.by?.[st]?.usd || 0)); };
  const nT = V.reduce((a, x) => a + (x.n || 0), 0), nW = V.reduce((a, x) => a + (x.win || 0), 0), wd = act.filter((x) => x.usd > 0).length;
  const bestD = act.reduce((a, x) => (!a || x.usd > a.usd ? x : a), null), worstD = act.reduce((a, x) => (!a || x.usd < a.usd ? x : a), null);
  const PF = dayPerf(days, keys, env, X, C);      // % theo ngày & lũy kế đã khử tiền nạp/rút
  if (window.__DW) window.__DW.PF = PF;
  const pts = (f) => V.map((x, i) => ({ x: ddmm(x.d), y: f(x, i) }));
  const pctTip = (v) => (isNum(v) ? `${v >= 0 ? "+" : ""}${nf(v * 100, 2)}%` : "");
  // 🧩 phương pháp có lệnh trong khoảng đang xem (Bắt râu sập, Lướt giây, Short coin vừa bơm, định lượng, lệnh tay…) → đường cộng dồn riêng + lọc biểu đồ trái
  const STS = Object.entries(V.reduce((a, x) => { for (const [k, b] of Object.entries(x.by || {})) if (b?.n) a[k] = (a[k] || 0) + Math.abs(b.usd || 0) + 1e-9; return a; }, {})).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const SCOL = ["--up", "--warn", "#8B7CF6", "#22A6C8", "#E0679A", "#9AA4B2"].map((c) => (c.startsWith("--") ? css(c) || "#888" : c));
  const dF = STS.includes(window.__dSt) ? window.__dSt : "all", fx_ = (x, f) => (dF === "all" ? x[f] : x.by?.[dF]?.[f]) || 0;
  const fSeg = STS.length > 1 ? `<div class="bseg dst-seg" role="group" aria-label="${bi("Lọc theo phương pháp", "Filter by method")}"><button type="button" data-dst="all" class="${dF === "all" ? "on" : ""}">${bi("Tất cả", "All")}</button>${STS.map((k) => `<button type="button" data-dst="${esc(k)}" class="${dF === k ? "on" : ""}" title="${esc(stName(k))}">${esc(stName(k, 1))}</button>`).join("")}</div>` : "";
  const charts = `<div id="dCharts"><div class="g g2w"><div>${panel(`Lời/lỗ mỗi ngày (USDT)${dF !== "all" ? ` · ${esc(stName(dF))}` : ""}`, fSeg + lineSvg([{ name: dF === "all" ? "Lời/lỗ ngày" : stName(dF), bars: true, pts: V.map((x) => ({ x: ddmm(x.d), y: +fx_(x, "usd").toFixed(2), tip: dF === "all" ? pctTip(PF[x.d]?.r) : "", tc: cls(PF[x.d]?.r) })) }], { h: 200, dec: 2, zero: true, label: "lãi lỗ theo ngày" }))}</div>
    <div>${panel("Lời/lỗ cộng dồn", lineSvg([{ name: "Tổng", color: css("--brand"), width: 2, pts: V.map((x, i) => ({ x: ddmm(x.d), y: +cumS[i].toFixed(2), tip: pctTip(PF[x.d]?.cr), tc: cls(PF[x.d]?.cr) })) }, ...STS.map((k, j) => ({ name: stName(k), color: SCOL[j % SCOL.length], pts: cumBy(k).map((y, i) => ({ x: ddmm(V[i].d), y: +y.toFixed(2) })) }))], { h: 200, dec: 2, zero: true }))}</div></div>
    <div class="g g2w"><div>${panel(`Số lệnh & tỉ lệ thắng mỗi ngày${dF !== "all" ? ` · ${esc(stName(dF))}` : ""}`, lineSvg([{ name: "Số lệnh", bars: true, color: css("--line-2") || "#888", pts: pts((x) => fx_(x, "n")) }, { name: "Thắng (%)", color: css("--up"), width: 2, pts: pts((x) => (fx_(x, "n") ? +(fx_(x, "win") / fx_(x, "n") * 100).toFixed(0) : null)) }], { h: 180, dec: 0, zero: true }))}</div>
    <div>${panel("Sụt giảm lớn nhất trong ngày (%)", lineSvg([{ name: "Sụt từ đỉnh trong ngày", bars: true, color: css("--down"), pts: pts((x) => (isNum(x.mdd) ? -x.mdd : null)) }], { h: 180, dec: 1, zero: true }))}</div></div></div>`;
  const rangeSeg = `<div class="bseg">${[[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"], ["all", "Tất cả"]].map(([v, t]) => `<button type="button" data-dr="${v}" class="${R === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
  const GL = goalGet(), rV = V.filter((x) => isNum(PF[x.d]?.r) && x.n), gD = rV.filter((x) => PF[x.d].r * 100 >= GL.d).length, cR = V.reduce((a, x) => (isNum(PF[x.d]?.r) && x.n ? a * (1 + PF[x.d].r) : a), 1) - 1, nR = (1 + GL.d / 100) ** V.length - 1;      // 🏁 so với mục tiêu %/ngày
  const summ = panel(`${DENV.find((x) => x[0] === env)[1]} – tổng quan`, `${rangeSeg}${stg([["🏁 Ngày đạt mục tiêu", rV.length ? `${gD}/${rV.length}` : "—", gD ? "up" : "", `≥ ${nf(GL.d, 2)}%/ngày · <button type="button" class="goal-set" data-goalset>đổi ✎</button>`], ["🏁 So với nhịp mục tiêu", rV.length ? `${cR >= 0 ? "+" : ""}${nf(cR * 100, 2)}%` : "—", cR >= nR ? "up" : "down", `cần ${nf(nR * 100, 1)}% cho ${V.length} ngày${rV.length ? ` · ${cR >= nR ? "đạt" : `thiếu ${nf((nR - cR) * 100, 1)}%`}` : ""}`], ["Lời/lỗ", `${usd2s(tot)}`, cls(tot), act.length ? `TB ${tot / V.length >= 0 ? "+" : ""}${usd2(tot / V.length)}/ngày` : ""], ["Ngày lời", act.length ? `${wd}/${act.length}` : "—", "", "ngày có lệnh"], ["Số lệnh", nf(nT, 0), "", nT ? `thắng ${nf(nW / nT * 100, 0)}%` : ""],
    ["Ngày tốt nhất", bestD ? `${usd2s(bestD.usd)}` : "—", bestD ? cls(bestD.usd) : "up", bestD ? ddmm(bestD.d) : ""], ["Ngày tệ nhất", worstD ? `${usd2s(worstD.usd)}` : "—", worstD ? cls(worstD.usd) : "", worstD ? ddmm(worstD.d) : ""], ["Sụt tối đa", usd2(mdd), mdd < 0 ? "down" : "", "từ đỉnh lãi"]], "st3")}`, `${V.length} ngày · hôm nay trực tiếp`);
  const rows = keys.slice().reverse().map((d) => { const x = days[d], H = keys.filter((k) => k < d).map((k) => days[k]), r = dayLessons(x, dtr[d] || [], H, C, env); const p = isNum(PF[d]?.r) ? PF[d].r * 100 : null;
    return `<tr class="${d === sel ? "on" : ""}" data-dd="${d}"><td class="l"><a href="#/bot/days/${env}/${d}"><b>${ddmm(d)}</b></a>${d === TD ? ' <small class="pill brand">hôm nay</small>' : ""}</td><td class="${cls(x.usd)}"><b>${x.n || x.hist ? `${usd2s(x.usd)}` : "—"}</b>${x.hist ? ' <small class="faint" title="Lịch sử Binance (Sổ thuế)">📜</small>' : ""}</td><td class="${cls(p)}">${isNum(p) ? pct(p, 2) : "—"}</td><td>${nf(x.n || 0, 0)}</td><td>${x.n ? nf(x.win / x.n * 100, 0) + "%" : "—"}</td><td>${isNum(x.mdd) ? nf(x.mdd, 1) + "%" : "—"}</td><td class="l"><small>${esc((r.L.find((l) => l[0] === "down") || r.L[0] || ["", ""])[1].slice(0, 110))}</small></td></tr>`; }).join("");
  const list = panel("Từng ngày", `<div class="tw" style="max-height:420px"><table class="dtab"><thead><tr><th class="l">Ngày</th><th>Lời/lỗ</th><th>%</th><th>Lệnh</th><th>Thắng</th><th title="Sụt từ đỉnh trong ngày">Sụt</th><th class="l">Điểm chính</th></tr></thead><tbody>${rows}</tbody></table></div>`, "bấm ngày để xem chi tiết");
  // chi tiết ngày đang chọn
  const D = days[sel], T = (dtr[sel] || []).slice().sort((a, b) => (a[0] >= "17:00" ? "0" : "1").concat(a[0]).localeCompare((b[0] >= "17:00" ? "0" : "1").concat(b[0])))      /* giờ lưu theo UTC: 17:00–23:59 UTC là đầu ngày giờ VN */, H = keys.filter((k) => k < sel).map((k) => days[k]), LS_ = dayLessons(D, T, H, C, env);
  const p = isNum(PF[sel]?.r) ? PF[sel].r * 100 : null, btc = D.btc0 && D.btc1 ? (D.btc1 / D.btc0 - 1) * 100 : null;
  const coins = Object.entries(D.coins || {}).map(([k, v]) => [k, v[0], v[1]]).sort((a, b) => b[2] - a[2]), mx = Math.max(1e-9, ...coins.map((c) => Math.abs(c[2])));
  const coinBars = coins.length ? `<div class="dbars">${coins.map(([k, nn, u]) => `<div><span><b>${esc(k)}</b> <small class="faint">${nn} lệnh</small></span><i><i class="${u >= 0 ? "up" : "down"}" style="width:${(Math.abs(u) / mx * 100).toFixed(0)}%"></i></i><b class="${cls(u)}">${usd2s(u)}</b></div>`).join("")}</div>` : `<p class="muted">Không có lệnh.</p>`;
  const trT = T.length ? `<div class="dtl">${T.map((t) => `<div class="dtl-r"><span class="dtl-a"><small class="faint">${vnHM(t[0])}</small> ${t[3] === "hook" ? "🪝" : t[3] === "man" ? "✋" : t[3] === "pump" ? "📉" : String(t[3]).startsWith("q_") ? "📐" : "⚡"} <b>${scK(t[1])}</b> <span class="${t[2] > 0 ? "up" : "down"}">${t[2] > 0 ? "Long" : "Short"}</span>${t[7] === 2 ? ' <small class="faint">2 mức</small>' : ""}</span><b class="dtl-v ${cls(t[4])}">${usd2s(t[4])}</b>
      <small class="dtl-b"><span class="${cls(t[5])}">${pctB(t[5])}</span>${isNum(t[8]) ? ` · ${bi("giữ", "held")} ${t[8] >= 600 ? nf(t[8] / 60, 0) + "p" : nf(t[8], 0) + "s"}` : ""} · ${esc(WHYD[t[6]] || JWHY[t[6]] || t[6] || "")}</small></div>`).join("")}</div>` : D?.hist ? `<p class="tx-note">📜 ${bi(`Ngày từ lịch sử Binance (file nhập ở Sổ thuế): chỉ có tổng ngày – lời/lỗ chốt ${usd2(D.hf.pnl)} · phí ${usd2(D.hf.fee)} · funding ${usd2(D.hf.fund)}${D.hf.liq ? ` · thanh lý ${usd2(D.hf.liq)}` : ""} · ${D.hf.n} lần khớp đóng. Nhập file Futures Trade History để có từng lệnh.`, `Day from Binance history (tax-ledger import): daily totals only – realized ${usd2(D.hf.pnl)} · fees ${usd2(D.hf.fee)} · funding ${usd2(D.hf.fund)}${D.hf.liq ? ` · liquidation ${usd2(D.hf.liq)}` : ""} · ${D.hf.n} closing fills. Import Futures Trade History for individual trades.`)}</p>` : "";
  const nk = `${env}|${sel}`;
  // tiêu đề ngày kiểu người đọc: "Thứ Tư, 5 tháng 11" + "7 ngày trước" (năm chỉ hiện khi khác năm nay)
  const dT = (() => { const t = new Date(sel + "T00:00:00Z"), w = t.getUTCDay(), d = t.getUTCDate(), m = t.getUTCMonth(), y = t.getUTCFullYear(), y0 = +TD.slice(0, 4), age = Math.round((Date.parse(TD) - Date.parse(sel)) / 864e5);
    const main = bi(`${["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][w]}, ${d} tháng ${m + 1}${y !== y0 ? ` ${y}` : ""}`, `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][w]}, ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m]} ${d}${y !== y0 ? `, ${y}` : ""}`);
    const rel = age === 0 ? `<span class="dd-live"></span>${bi("Hôm nay · đang cập nhật", "Today · live")}` : age === 1 ? bi("Hôm qua", "Yesterday") : age > 1 && age < 14 ? bi(`${age} ngày trước`, `${age} days ago`) : age >= 14 && age < 70 ? bi(`${Math.round(age / 7)} tuần trước`, `${Math.round(age / 7)} weeks ago`) : "";
    return [`<span class="dd-ti">${main}</span>`, rel ? `<span class="dd-rel">${rel}</span>` : ""]; })();
  const blk = (D.f6 || 0) + (D.knife || 0) + (D.r15 || 0);
  const dK = [["Lời/lỗ", D.n ? `${usd2s(D.usd)}${isNum(p) ? ` <small>${pct(p, 2)}</small>` : ""}` : "—", cls(D.usd), isNum(p) ? `${pct(p, 2)} tài sản` : ""], ["Lệnh", D.n ? `${nf(D.n, 0)} <small>${bi("thắng", "won")} ${nf(D.win / D.n * 100, 0)}%</small>` : "0", ""], ["Phí", isNum(D.fees) ? usd2(D.fees) : null, "", isNum(D.fund) && D.fund ? bi(`funding ${D.fund >= 0 ? "nhận" : "trả"} ${usd2(Math.abs(D.fund))} (đã tính trong lời/lỗ)`, `funding ${D.fund >= 0 ? "received" : "paid"} ${usd2(Math.abs(D.fund))} (included in P/L)`) : "giao dịch; funding tính trong lời/lỗ"],
      ["Sụt từ đỉnh", isNum(D.mdd) && D.mdd > 0 ? nf(D.mdd, 1) + "%" : null, D.mdd >= 2 ? "down" : "", "trong ngày"], [bi("Tài sản cuối", "End equity"), isNum(D.eq1) ? usd2(D.eq1) : null, "", isNum(D.eq0) ? `${bi("đầu ngày", "start of day")} ${usd2(D.eq0)}${D.dep > 0 ? ` · ${bi("gồm nạp thêm", "incl. top-ups")} ${usd(D.dep)}` : ""}` : ""], ["BTC", isNum(btc) ? pct(btc, 1) : null, cls(btc), bi("BTC trong ngày", "BTC on the day")],
      ["Bộ lọc chặn", blk ? nf(blk, 0) : null, "", `${D.f6 || 0} bơm/xả · ${D.knife || 0} dao rơi · ${D.r15 || 0} xả sau bơm`]].filter((x) => x[1] != null);      // ô không có số → bỏ, khỏi trống "—"
  const detail = panel(dT[0], `${kpis(dK, false, "dd-kp")}
    <div class="g g2w dd-g"><div><p class="sbh">📚 Bài học trong ngày</p><ul class="bot-rl dles">${LS_.L.map(([c, m]) => `<li class="${c}">${esc(m)}</li>`).join("")}</ul>
      <p class="sbh">➡️ Rút kinh nghiệm cho ngày tiếp theo</p><ul class="bot-rl dles">${(LS_.N.length ? LS_.N : ["Không có điều chỉnh – giữ nguyên thiết lập."]).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
      <label class="dnote"><span class="sbh">📝 ${bi("Ghi chú của anh", "Your notes")}</span><textarea id="dNote" rows="2" placeholder="${bi("Nhận định của anh về ngày này… (tự lưu)", "Your take on this day… (saves automatically)")}">${esc(NOTES[nk] || "")}</textarea><small class="dnote-s" id="dNoteS" aria-live="polite">${NOTES[nk] ? bi("Đã lưu", "Saved") : ""}</small></label></div>
    <div><p class="sbh">Lời / lỗ theo coin</p>${coinBars}${T.length ? `<p class="sbh">Các lệnh</p>${trT}` : ""}</div></div>`, dT[1], "dd-p");
  // so sánh Demo / thật với sàn thử cùng ngày
  let cmp = "";
  if (env !== "paper" && ALL.paper?.days?.[sel]) { const P = ALL.paper.days[sel]; cmp = panel("So với sàn thử cùng ngày", `<div class="tw"><table><thead><tr><th class="l">Sàn</th><th>Lệnh</th><th>Thắng</th><th>Lời/lỗ</th><th>TB bps/lệnh</th></tr></thead><tbody>${[[DENV.find((x) => x[0] === env)[1], D], ["🧪 Sàn thử", P]].map(([t, x]) => `<tr><td class="l">${t}</td><td>${nf(x.n || 0, 0)}</td><td>${x.n ? nf(x.win / x.n * 100, 0) + "%" : "—"}</td><td class="${cls(x.usd)}">${x.n ? usd2(x.usd) : "—"}</td><td>${x.n ? bps(x.bps / x.n, 0) : "—"}</td></tr>`).join("")}</tbody></table></div><p class="faint" style="font-size:.75rem">${bi(`Sàn thử dùng vốn ${usd(C.capital)}, ${env === "demo" ? "Demo" : "tài khoản thật"} dùng tối đa ${usd(C.lv_cap)} → so sánh bằng bps/lệnh (không phụ thuộc cỡ lệnh). Chênh nhiều = khớp thật khác mô phỏng (trễ, thiếu lượt khớp ở râu nến).`, `The paper account uses ${usd(C.capital)}, ${env === "demo" ? "Demo" : "the live account"} uses at most ${usd(C.lv_cap)} → compared in bps per trade (independent of size). A big gap = real fills differ from the simulation (late, missing fills on wicks).`)}</p>`); }
  // màn rộng: lịch gọn bên trái (dính khi cuộn) · chi tiết ngày đang chọn + so sánh bên phải – lịch không còn trải hết chiều ngang với ô trống hoác
  const html = head + summ + `<div class="dgw"><div class="dlay" data-nostack><div id="dCal">${calPanel(days, keys, PF, env, sel, TD)}</div><div class="dside"><div id="dDetail">${detail}</div><div id="dCmp">${cmp}</div></div></div></div>` + charts + list;
  // lịch: chọn ngày / đổi tháng → CHỈ thay khung lịch + chi tiết ngày (phần trên trang giữ nguyên → không nhảy, không cuộn)
  if (part && $("#dCal")) { const T = document.createElement("div"); T.innerHTML = html; for (const id of ["dCal", "dDetail", "dCmp", "dCharts"]) { const a = $("#" + id), b = T.querySelector("#" + id); if (a && b) a.replaceWith(b); } }
  else { if (rStale(H0)) return; app().innerHTML = html; }
  // lịch: chọn ngày / đổi tháng → vẽ lại tại chỗ, KHÔNG chuyển trang (không cuộn lên đầu); địa chỉ cập nhật để quay lại đúng ngày
  const calRe = async (d, mon) => { const y0 = scrollY; if (mon) window.__dMon = mon; if (d && d !== sel) history.replaceState(history.state, "", `#/bot/days/${env}/${d}`);
    document.activeElement?.blur?.(); await viewDays(env, d || sel, true); if (Math.abs(scrollY - y0) > 2) scrollTo(0, y0); requestAnimationFrame(() => { if (Math.abs(scrollY - y0) > 2) scrollTo(0, y0); }); };
  $$("[data-calm]").forEach((b) => (b.onclick = () => calRe(null, b.dataset.calm)));
  $$("[data-calpick]").forEach((s2) => (s2.onchange = () => calRe(null, s2.value)));
  $$("[data-cald]").forEach((b) => (b.onclick = () => calRe(b.dataset.cald, null)));
  $$("[data-caljump]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); const t = $("#dDetail"); if (t) scrollTo({ top: t.getBoundingClientRect().top + scrollY - ((parseInt(getComputedStyle(document.documentElement).getPropertyValue("--stick")) || 60) + 10), behavior: "smooth" }); }));
  $$("[data-dst]").forEach((b) => (b.onclick = () => { window.__dSt = b.dataset.dst; try { localStorage.setItem("dSt", b.dataset.dst); } catch (e) { /* bỏ qua */ } calRe(null, null); }));
  $$("[data-dr]").forEach((b) => (b.onclick = () => { window.__dRange = b.dataset.dr === "all" ? "all" : +b.dataset.dr; viewDays(env, sel); }));
  $$(".dtab tr[data-dd]").forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest("a")) location.hash = `#/bot/days/${env}/${tr.dataset.dd}`; }));
  // 📝 ghi chú: tự giãn theo chữ, tự lưu sau khi ngừng gõ 0,8 giây / khi rời ô (không cần nút)
  { const ta = $("#dNote"), st = $("#dNoteS"); let t0 = 0, last = ta.value;
    const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(320, ta.scrollHeight + 2) + "px"; };
    const save = async () => { clearTimeout(t0); const v = ta.value.slice(0, 4000); if (v === last) return; st.textContent = bi("Đang lưu…", "Saving…"); st.className = "dnote-s";
      try { const r = await Store.get("scalpnotes"); const M = r.data || {}; if (v) M[nk] = v; else delete M[nk]; await Store.put("scalpnotes", M); NOTES[nk] = v; last = v; st.textContent = v ? bi("Đã lưu ✓", "Saved ✓") : ""; st.className = "dnote-s ok"; }
      catch (e) { st.textContent = bi("Chưa lưu được – thử lại", "Couldn't save – retry"); st.className = "dnote-s bad"; } };
    fit(); ta.oninput = () => { fit(); st.textContent = ""; clearTimeout(t0); t0 = setTimeout(save, 800); }; ta.onblur = save;
    ta.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); ta.blur(); } }; }
}

// ================================================================ 📒 SỔ LỆNH & BÀI HỌC – toàn bộ lịch sử giao dịch (sàn thử / Demo / thật) + bài học tổng hợp
// Nguồn: sổ lệnh đầy đủ máy chủ riêng lưu mãi (scalpledger, 5 phút/lần) + lệnh vừa đóng trong trạng thái trực tiếp (chưa kịp vào sổ).
const JSTRAT = Object.fromEntries(["hook", "sec", "pump", "list", "man"].map((k) => [k, [TT[k].ic, TT[k].n[0]]]));      // 🗂️ từ danh mục loại lệnh TT
const JWHY = Object.fromEntries(Object.entries(TT_WHY).map(([k, v]) => [k, bi(v[0], v[1])]));      // 🗂️ lý do đóng lệnh từ danh mục TT_WHY (app.js) – có cả X / OFF / REBAL / EOD… trước đây hiện mã thô
const JENV = [["all", "Tất cả", "Tất cả"], ["live", "Binance thật", "Thật"], ["demo", "Binance Demo", "Demo"], ["paper", "Sàn thử", "Sàn thử"]];
const jT = (s) => (s ? Date.parse(/Z$/.test(s) ? s : s + "Z") : NaN);
// jRows tốn ~10–20 ms với sổ vài nghìn lệnh (đổi giờ từng dòng) và 1 lần vẽ trang Bot gọi nhiều lần (bảng Binance, sàn thử, đồ thị) → nhớ kết quả theo cặp (sổ, trạng thái).
//   Kết quả dùng chung – nơi gọi chỉ được lọc / map ra mảng mới, không sửa tại chỗ.
const JR_MEMO = new WeakMap(), JR_NOX = {};
function jRows(LG, X) {
  const box = X && typeof X === "object" ? (JR_MEMO.get(X) || (JR_MEMO.set(X, {}), JR_MEMO.get(X))) : JR_NOX;
  if (box.LG === LG && box.out) return box.out;
  box.LG = LG; box.out = jRows0(LG, X); return box.out;
}
function jRows0(LG, X) {
  const M = new Map(), put = (r) => { if (!r.t2 || !(r.q > 0) || !(r.e > 0)) return; const k = `${r.env}|${r.k}|${String(r.t2).slice(0, 19)}`; if (!M.has(k)) M.set(k, r); };
  const IVK = new Set((X?.live?.hist || []).filter(ivMan).map((h) => ivKeyOf(h, X?.live?.env || "demo")));      // ✋ lệnh "anh bấm vào ngay" – sổ máy chủ ghi theo phương pháp bot → đổi thành lệnh tay
  for (const a of LG?.rows || []) put({ ive: IVK.has(`${a[0]}|${a[2]}|${String(a[8]).slice(0, 19)}`) ? 1 : 0, dx: Array.isArray(a[17]) ? a[17] : null, env: a[0], strat: IVK.has(`${a[0]}|${a[2]}|${String(a[8]).slice(0, 19)}`) ? "man" : a[1], k: a[2], side: a[3], q: a[4], e: a[5], x: a[6], t1: a[7], t2: a[8], fee: a[9], fund: a[10], pnl: a[11], why: a[12], lv: a[13], R: a[14], tot: a[15], note: a[16], lab: a[18] || null });
  for (const h of X?.live?.hist || []) put({ ive: ivMan(h) ? 1 : 0, dx: h.dx ? [h.dx.pk, h.dx.mn, h.dx.tr, h.dx.sl, h.dx.hs, h.dx.lag, h.dx.dl, h.dx.ox, h.dx.os, h.dx.rl] : null, env: h.env || "demo", strat: ivMan(h) ? "man" : h.strat || "hook", k: h.k || String(h.sym).replace(/USDT$/, "") + ":F", side: h.side, q: h.q, e: h.e, x: h.x, t1: h.t1 || h.ts, t2: h.t2, fee: h.fee, fund: h.fund || 0, pnl: h.pnl, why: h.why, lv: h.nl, R: h.R, tot: h.tot, note: h.note, lab: h.lab || null });
  for (const h of X?.live?.mh || []) { const dx = h.dx && isNum(h.dx.pk) ? [h.dx.pk, h.dx.mn] : null, k = String(h.sym).replace(/USDT$/, "") + ":F", env = h.env || "live";
    put({ dx, env, strat: "man", k, side: h.side, q: h.q, e: h.e, x: h.x, t1: h.t1, t2: h.t2, fee: h.fee, fund: h.fund || 0, pnl: h.pnl, why: h.why, lv: 1 });      // ✋ lệnh tay (chưa kịp vào sổ)
    if (dx) { const r0 = M.get(`${env}|${k}|${String(h.t2).slice(0, 19)}`); if (r0 && !r0.dx) r0.dx = dx; } }      // 📉 đỉnh / đáy máy chủ đọc sau → bổ sung cho dòng sổ cũ chưa có
  for (const t of X?.trades || []) { const n0 = t.net && t.usd ? Math.abs(t.usd / (t.net / 1e4)) : null; if (n0) put({ env: "paper", strat: t.strat || "sec", k: t.k, side: t.side, q: n0 / t.e, e: t.e, x: t.x, t1: t.t0, t2: t.t1, fee: (t.fee || 0) * n0 / 1e4, fund: t.fu || 0, pnl: t.usd, why: t.why, lv: t.lv, R: t.shock }); }
  for (const s of ["list", "pump"]) for (const h of X?.sw?.[s]?.hist || []) put({ env: "paper", strat: s, k: String(h.sym).replace(/USDT$/, "") + ":F", side: h.side, q: h.N / h.e, e: h.e, x: h.x, t1: h.t0, t2: h.t2, fee: h.fee, fund: h.fund, pnl: h.net, why: h.why, note: h.note });
  return [...M.values()].map((r) => { const N = r.q * r.e, g = r.side * r.q * (r.x - r.e); return { ...r, fee: +r.fee || 0, fund: +r.fund || 0, pnl: +r.pnl || 0, N, g, bps: (+r.pnl || 0) / N * 1e4, mv: r.side * (r.x / r.e - 1) * 100, hold: (jT(r.t2) - jT(r.t1)) / 1000, d: vnDayOf(String(r.t2).slice(0, 19)) }; })
    .sort((a, b) => jT(b.t2) - jT(a.t2));
}
const jHold = (s) => (!isNum(s) || s < 0 ? "—" : s < 120 ? `${nf(s, 0)} giây` : s < 7200 ? `${nf(s / 60, 0)} phút` : s < 172800 ? `${nf(s / 3600, 1)} giờ` : `${nf(s / 86400, 1)} ngày`);
const jTm = (s) => { const t = jT(s); return isNum(t) ? new Date(t).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"; };
const j$ = (v, d) => { const k = d ?? (Math.abs(v) < 1 ? 3 : 2); return `${nz(v, k) > 0 ? "+" : nz(v, k) < 0 ? "−" : ""}$${nf(Math.abs(v), k)}`; };
// bài học rút từ chính các lệnh trong khoảng đang xem (số liệu, không đoán)
function jLessons(F) {
  const out = [], grp = (f) => { const G = {}; for (const r of F) { const k = f(r); if (k == null) continue; const g = (G[k] ||= { n: 0, w: 0, pnl: 0, bps: 0 }); g.n++; g.pnl += r.pnl; g.bps += r.bps; if (r.pnl > 0) g.w++; } return Object.entries(G).map(([k, g]) => ({ k, ...g, ab: g.bps / g.n })); };
  if (F.length < 3) return { L: [["", "Cần ít nhất 3 lệnh trong khoảng đang xem để rút bài học."]], T: {} };
  const gp = F.reduce((a, r) => a + Math.max(0, r.g), 0), fee = F.reduce((a, r) => a + r.fee, 0), trap = F.filter((r) => r.g > 0 && r.pnl < 0), fund = F.reduce((a, r) => a + r.fund, 0);
  if (gp > 0) out.push([fee / gp > 0.4 ? "bad" : fee / gp > 0.2 ? "warn" : "good", `Phí giao dịch bằng ${nf(fee / gp * 100, 0)}% tiền lời theo giá (${j$(-fee)} / ${j$(gp)}).${fee / gp > 0.4 ? " Phí đang ăn phần lớn lợi nhuận – ưu tiên lệnh chờ (maker) và bỏ các cú sốc nhỏ." : ""}`]);
  if (trap.length) out.push(["warn", `${trap.length} lệnh lời theo giá nhưng LỖ sau phí/funding (tổng ${j$(trap.reduce((a, r) => a + r.pnl, 0))}) – lệnh "tưởng hoà" thật ra là lỗ.`]);
  if (Math.abs(fund) >= 0.01) out.push([fund < 0 ? "warn" : "good", `Funding cả khoảng: ${j$(fund)} (${fund < 0 ? "trả" : "nhận"}).`]);
  const why = grp((r) => r.why || "?").sort((a, b) => a.pnl - b.pnl);
  if (why.length > 1 && why[0].pnl < 0) out.push(["bad", `Đóng vì «${JWHY[why[0].k] || why[0].k}» lỗ nhiều nhất: ${why[0].n} lệnh, ${j$(why[0].pnl)}, TB ${pctB(why[0].ab)}/lệnh.`]);
  const bw = why[why.length - 1]; if (bw && bw.pnl > 0) out.push(["good", `Đóng vì «${JWHY[bw.k] || bw.k}» đem lại nhiều lời nhất: ${bw.n} lệnh, ${j$(bw.pnl)}.`]);
  const sd = grp((r) => (r.side > 0 ? "Long" : "Short")); if (sd.length === 2) { const [a, b] = sd.sort((x, y) => y.ab - x.ab); out.push([b.pnl < 0 ? "warn" : "", `${a.k} tốt hơn ${b.k}: TB ${pctB(a.ab)} vs ${pctB(b.ab)}/lệnh (thắng ${nf(a.w / a.n * 100, 0)}% vs ${nf(b.w / b.n * 100, 0)}%).`]); }
  const hr = grp((r) => { const h = (new Date(jT(r.t2)).getUTCHours() + 7) % 24; return h < 6 ? "0–6 giờ" : h < 12 ? "6–12 giờ" : h < 18 ? "12–18 giờ" : "18–24 giờ"; }).filter((g) => g.n >= 3).sort((a, b) => a.ab - b.ab);
  if (hr.length > 1) out.push([hr[0].pnl < 0 ? "warn" : "", `Khung giờ kém nhất (giờ VN): ${hr[0].k} – ${hr[0].n} lệnh, TB ${pctB(hr[0].ab)}; tốt nhất: ${hr[hr.length - 1].k} – TB ${pctB(hr[hr.length - 1].ab)}.`]);
  const hk = F.filter((r) => r.strat === "hook" && r.R), sh = grp((r) => (r.strat !== "hook" || !r.R ? null : Math.abs(r.R) < 400 ? "sốc < 4%" : Math.abs(r.R) < 800 ? "sốc 4–8%" : "sốc ≥ 8%")).sort((a, b) => a.ab - b.ab);
  if (hk.length >= 5 && sh.length > 1) out.push([sh[0].pnl < 0 ? "warn" : "", `Bắt râu sập theo cỡ cú sốc: ${sh.map((g) => `${g.k} ${g.n} lệnh, TB ${pctB(g.ab)}`).join(" · ")}.`]);
  const co = grp((r) => r.k.split(":")[0]).filter((g) => g.n >= 2).sort((a, b) => a.pnl - b.pnl);
  if (co.length && co[0].pnl < 0) out.push(["bad", `Coin lỗ lặp lại: ${co.filter((g) => g.pnl < 0).slice(0, 3).map((g) => `${g.k} (${g.n} lệnh, ${j$(g.pnl)})`).join(", ")}.`]);
  const W = F.filter((r) => r.pnl > 0), Lz = F.filter((r) => r.pnl <= 0), ah = (A) => A.reduce((a, r) => a + (isNum(r.hold) ? r.hold : 0), 0) / Math.max(1, A.length);
  if (W.length >= 2 && Lz.length >= 2) out.push(["", `Lệnh lời giữ TB ${jHold(ah(W))}, lệnh lỗ giữ TB ${jHold(ah(Lz))}.${ah(Lz) > ah(W) * 2 ? " Lệnh lỗ bị giữ lâu hơn hẳn – lỗ thường đến từ lệnh giữ tới hết giờ." : ""}`]);
  let st = 0, mx = 0; for (const r of F.slice().reverse()) { st = r.pnl < 0 ? st + 1 : 0; mx = Math.max(mx, st); }
  if (mx >= 3) out.push(["warn", `Chuỗi thua dài nhất: ${mx} lệnh liên tiếp.`]);
  return { L: out, T: { why, sd, hr, co } };
}
// nhóm / hệ coin (theo trang Nhóm ngành: AI, Meme, Layer 1…) – nhãn trên từng lệnh
const coinGrp = (k) => { const b = String(k || "").split(":")[0].replace(/USDT$/, ""); const R = typeof BYK === "object" && BYK ? BYK[b] || BYK[b.replace(/^1000+/, "")] || BYK[b.replace(/^1M/, "")] : null; return R?.g || ""; };
// 🏷️ nhóm coin (DeFi, Meme, AI, Cho vay…) ở dòng nhãn của thẻ lệnh – dòng này tự xuống hàng nên thẻ hẹp vẫn thấy (dòng tiêu đề thì bị ẩn khi thẻ < 360px)
//   bảng nhóm nằm trong dữ liệu coin; trang Bot chưa tải thì tải ngầm rồi vẽ lại 1 lần (Jason 04/12 "hiện loại / nhóm coin trên card")
const gC = (k) => { const g = coinGrp(k); if (!g && typeof BYK !== "undefined" && !BYK && typeof coins === "function" && !window.__gcLd) { window.__gcLd = 1; coins().then(() => { if (/^#\/bot/.test(location.hash) && !window.__scBusy) viewScalp(); }).catch(() => {}); }
  return g ? ` <span class="jtag sc-grp" title="${bi("Nhóm coin", "Coin group")}">${esc(g === "Khác" ? bi("Nhóm khác", "Other") : g)}</span>` : ""; };
const grpTag = (k) => { const g = coinGrp(k); return g ? `<span class="jtag" title="Nhóm coin">${esc(g)}</span>` : ""; };
// 🎯 LỆNH HỤT: cú sốc bot đã đặt lệnh chờ trên Binance nhưng giá không tới (huỷ, không mất phí) hoặc bỏ qua – lấy từ sổ lưu mãi trên máy chủ + 40 lần gần nhất trong trạng thái trực tiếp
function jMiss(LG, X) {
  const M = new Map();
  for (const m of [...(LG?.miss || []), ...(X?.live?.miss || [])]) { if (!m?.t0 || !m.k) continue; const env = m.env || X?.live?.env || "demo", key = `${env}|${m.k}|${String(m.t0).slice(0, 16)}`; if (!M.has(key)) M.set(key, { ...m, env, d: vnDayOf(String(m.t0).slice(0, 19)) }); }
  return [...M.values()].sort((a, b) => jT(b.t0) - jT(a.t0));
}
const jMissWhy = (m) => (m.what === "nofill" ? `Giá không tới · thiếu <b>${nf(m.gap, 2)}%</b>` : `Bỏ qua · ${esc(m.why || "không rõ lý do")}`);
async function viewJournal(envArg, mode) { const H0 = location.hash;
  const [rl, rs, rd, rn, rq] = await Promise.all([Store.get("scalpledger"), Store.get("scalpstate"), Store.get("scalpdays"), Store.get("scalpnotes"), Store.get("scalp"), coins().catch(() => null)]);
  const J = (window.__J ||= { R: 30, st: "all", res: "all", q: "", lim: 100 });
  const C = { ...SCALP_DEF, ...scMig(rq.data) }, X = rs.data || {}, LG = rl.data || null, ALL = rd.data || {}, NOTES = rn.data || {};
  const MISS = mode === "miss", A = jRows(LG, X), MS = jMiss(LG, X);
  const JE = MISS ? JENV.filter(([e]) => e !== "paper") : JENV, src0 = MISS ? MS : A;
  const cnt = Object.fromEntries(JE.map(([e]) => [e, e === "all" ? src0.length : src0.filter((r) => r.env === e).length]));
  const env0 = JE.some((x) => x[0] === envArg) ? envArg : JE.some((x) => x[0] === J.env) ? J.env : cnt.live ? "live" : MISS ? (cnt.demo ? "demo" : "live") : "paper", env = env0; J.env = env;
  const TD = vnToday(), from = J.R === "all" ? "" : new Date(Date.parse(TD + "T00:00:00Z") - (J.R - 1) * 864e5).toISOString().slice(0, 10), qq = J.q.trim().toUpperCase();
  const base = `#/bot/${MISS ? "miss" : "journal"}/`;
  const rangeSeg = jRgSeg();
  const stOpts = ["all", ...Object.keys(JSTRAT).filter((s) => A.some((r) => r.strat === s && (env === "all" || r.env === env)))];
  const head = `<div class="ph"><h1>Kết quả & sổ lệnh</h1><span class="meta">Giờ Việt Nam · ${LG?.at ? `cập nhật ${jTm(LG.at.slice(0, 19))}` : "sổ đầy đủ có sau khi cập nhật máy chủ riêng"}</span></div>${djSeg(MISS ? "miss" : "journal", env === "all" || (MISS && env === "paper") ? "" : env)}
    <div class="bseg dseg">${JE.map(([e, t, ts]) => `<a href="${base}${e}" class="${e === env ? "on" : ""}"><span class="dl">${t}</span><span class="ds">${ts}</span>${cnt[e] ? `<small>${cnt[e]}</small>` : ""}</a>`).join("")}</div>
    <div class="jf">${rangeSeg}${MISS ? "" : `<select id="jSt" aria-label="Phương pháp">${stOpts.map((s) => `<option value="${s}" ${J.st === s ? "selected" : ""}>${s === "all" ? "Mọi phương pháp" : JSTRAT[s][1]}</option>`).join("")}</select>
      <div class="bseg">${[["all", "Tất cả"], ["win", "Lời"], ["loss", "Lỗ"]].map(([v, t]) => `<button type="button" data-jx="${v}" class="${J.res === v ? "on" : ""}">${t}</button>`).join("")}</div>`}
      <input id="jQ" type="search" placeholder="Lọc coin…" value="${esc(J.q)}" autocomplete="off" enterkeyhint="search"></div>`;
  const bindCommon = (re) => {
    jRgBind(re);
    let qt = 0; $("#jQ").oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { J.q = e.target.value; re(); setTimeout(() => { const i = $("#jQ"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); }, 350); };
  };
  if (MISS) {      // ---------------------------------------------------------------- trang Lệnh hụt
    const F = MS.filter((m) => (env === "all" || m.env === env) && (!from || m.d >= from) && (!qq || m.k.toUpperCase().includes(qq)));
    const PP = A.filter((r) => r.env === "paper" && r.strat === "hook"), pOf = (m) => PP.find((r) => r.k === m.k && Math.abs(jT(r.t1) - jT(m.t0)) < 20 * 60e3) || null;
    const nf0 = F.filter((m) => m.what === "nofill"), sk = F.filter((m) => m.what !== "nofill"), near = nf0.filter((m) => m.gap < 1), hit = F.filter((m) => m.realHit);
    const PF0 = F.map(pOf).filter(Boolean), pS = PF0.reduce((a, r) => a + r.pnl, 0), gapAvg = nf0.length ? nf0.reduce((a, m) => a + (+m.gap || 0), 0) / nf0.length : null;
    const why = Object.entries(sk.reduce((o, m) => ((o[m.why || "?"] = (o[m.why || "?"] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);
    const summ = panel("Tổng quan lệnh hụt", stg([["Lần hụt", nf(F.length, 0), "", F.length ? `${nf0.length} giá không tới · ${sk.length} bỏ qua` : "không có"],
      ["Thiếu TB", isNum(gapAvg) ? nf(gapAvg, 2) + "%" : "—", "", near.length ? `${near.length} lần thiếu < 1%` : "khoảng cách giá tới mức chờ"],
      ["Sàn thử cùng cú sốc", PF0.length ? `${PF0.length} lệnh khớp` : "—", "", PF0.length ? `lời/lỗ ${j$(pS)} – phần bỏ lỡ` : "sàn thử cũng không khớp"],
      env === "live" ? ["Bỏ qua", nf(sk.length, 0), "", why.length ? `nhiều nhất: ${why[0][0]}` : "không đặt lệnh"] : ["Sàn chính đã chạm", nf(hit.length, 0), hit.length ? "warn" : "", "giá Binance chính tới mức chờ, Demo không tới"]]))
      + (F.length ? `<ul class="bot-rl dles">${[near.length ? ["", `${near.length}/${nf0.length} lần giá chỉ thiếu dưới 1% là khớp. Mức chờ gần hơn sẽ khớp nhiều hơn nhưng giá vào kém hơn – chỉ đổi khi anh quyết định.`] : null, PF0.length ? [pS > 0 ? "warn" : "good", `Sàn thử khớp ${PF0.length} cú sốc trong số này, tổng ${j$(pS)} – ${pS > 0 ? "đó là phần lời bị lỡ trên Binance" : "hụt ở đây không mất gì"}.`] : null, why.length ? ["", `Bỏ qua nhiều nhất: ${why.slice(0, 3).map(([w, n]) => `«${w}» ${n} lần`).join(" · ")}.`] : null].filter(Boolean).map(([c, m]) => `<li class="${c}">${esc(m)}</li>`).join("")}</ul>` : "");
    const S = F.slice(0, J.lim);
    const card = (m) => { const P = pOf(m), sym = m.k.split(":")[0];
      return `<div class="jc m"><div class="jc1"><span>🪝 <b>${esc(sym)}</b> <span class="${m.side > 0 ? "up" : "down"}">${m.side > 0 ? "Long" : "Short"}</span> ${grpTag(m.k)}${env === "all" ? ` <span class="sc-acc ${m.env}">${m.env === "live" ? "Thật" : "Demo"}</span>` : ""}</span><small class="faint">${jTm(m.t0)}</small></div>
        <div class="jc2"><span>${jMissWhy(m)}${m.realHit ? ` · <span class="warn">sàn chính đã chạm</span>` : ""}</span>${m.R ? `<span>sốc ${nf(m.R / 100, 1)}%</span>` : ""}</div>
        <div class="jc3">${m.what === "nofill" && m.lvl ? `<small>mức chờ ${px(m.lvl)} · giá xa nhất ${px(m.reach)}${isNum(m.real) && m.env !== "live" ? ` · sàn chính ${px(m.real)}` : ""}</small>` : ""}<small>${P ? `Sàn thử khớp: <b class="${cls(P.pnl)}">${j$(P.pnl)}</b> (${px(P.e)} → ${px(P.x)})` : `<span class="faint">Sàn thử: không khớp</span>`}</small></div></div>`; };
    const list = panel("Từng lần hụt", F.length ? `<div class="jt-m jt-all">${S.map(card).join("")}</div>${F.length > J.lim ? `<button class="btn" id="jMore" style="margin-top:10px">Xem thêm (${F.length - J.lim})</button>` : ""}` : `<p class="muted">Không có lần hụt nào trong khoảng đang xem.</p>`, F.length ? `${Math.min(F.length, J.lim)} / ${F.length}` : "");
    { if (rStale(H0)) return; } app().innerHTML = head + summ + list + `<p class="faint" style="font-size:var(--fs-xs)">Lệnh hụt = cú sốc bot đã đặt lệnh chờ trên Binance nhưng giá không tới (tự huỷ, không mất phí), hoặc bỏ qua không đặt. ${LG?.miss ? "" : "Hiện chỉ có 40 lần gần nhất – sau khi anh chạy " + SRV("") + ", máy chủ lưu mãi mọi lần hụt."}</p>`;
    const re = () => { J.lim = 100; viewJournal(env, "miss"); };
    bindCommon(re); if ($("#jMore")) $("#jMore").onclick = () => { J.lim += 100; viewJournal(env, "miss"); };
    return;
  }
  const F = A.filter((r) => (env === "all" || r.env === env) && (!from || r.d >= from) && (J.st === "all" || r.strat === J.st) && (J.res === "all" || (J.res === "win" ? r.pnl > 0 : r.pnl <= 0)) && (!qq || r.k.toUpperCase().includes(qq)));
  const n = F.length, w = F.filter((r) => r.pnl > 0), lo = F.filter((r) => r.pnl <= 0), net = F.reduce((a, r) => a + r.pnl, 0), fee = F.reduce((a, r) => a + r.fee, 0), fund = F.reduce((a, r) => a + r.fund, 0), gross = F.reduce((a, r) => a + r.g, 0);
  const sw = w.reduce((a, r) => a + r.pnl, 0), sl = lo.reduce((a, r) => a + r.pnl, 0), best = F.reduce((a, r) => (!a || r.pnl > a.pnl ? r : a), null), worst = F.reduce((a, r) => (!a || r.pnl < a.pnl ? r : a), null);
  const nMiss = MS.filter((m) => (env === "all" || m.env === env) && (!from || m.d >= from)).length;
  const summ = panel("Tổng quan", stg([["Số lệnh", nf(n, 0), "", n ? `thắng ${nf(w.length / n * 100, 0)}% · ${w.length} lời / ${lo.length} lỗ` : "không có lệnh"],
    ["Lời/lỗ ròng", n ? j$(net) : "—", cls(net), n ? `TB ${nf(F.reduce((a, r) => a + r.bps, 0) / n, 0)} bps/lệnh · sau phí & funding` : ""],
    ["Lời/lỗ theo giá", n ? j$(gross) : "—", cls(gross), "trước phí & funding"], ["Phí giao dịch", n ? j$(-fee) : "—", fee > 0 ? "down" : "", gross > 0 ? `${nf(fee / Math.max(1e-9, F.reduce((a, r) => a + Math.max(0, r.g), 0)) * 100, 0)}% tiền lời theo giá` : ""],
    ["Funding", n && nz(fund, 3) ? j$(fund) : "—", nz(fund, 3) ? cls(fund) : "", fund < 0 ? "đã trả" : fund > 0 ? "đã nhận" : "không có kỳ chốt nào"], ["Lời TB / lỗ TB", w.length || lo.length ? `${w.length ? j$(sw / w.length) : "—"} / ${lo.length ? j$(sl / lo.length) : "—"}` : "—", "", sl < 0 ? `hệ số lời ${nf(sw / -sl, 2)} (> 1 là có lời)` : ""],
    ["Lệnh tốt nhất", best ? j$(best.pnl) : "—", best ? cls(best.pnl) : "", best ? `${best.k.split(":")[0]} · ${jTm(best.t2)}` : ""], ["Lệnh tệ nhất", worst ? j$(worst.pnl) : "—", worst ? cls(worst.pnl) : "", worst ? `${worst.k.split(":")[0]} · ${jTm(worst.t2)}` : ""]]))
    .replace(/<\/section>\s*$/, env !== "paper" && nMiss ? `<p class="sc-goord"><span>${nMiss} lần đặt lệnh chờ nhưng không khớp (lệnh hụt) trong khoảng này</span><a class="btn sm" href="#/bot/miss/${env}">Xem lệnh hụt →</a></p></section>` : "</section>");
  // bài học tổng hợp
  const LS = jLessons(F), tb = (G, t) => (G?.length ? `<div class="jg"><p class="sbh">${t}</p><table class="jmini"><tbody>${G.slice().sort((a, b) => b.pnl - a.pnl).map((g) => `<tr><td class="l">${esc(JWHY[g.k] || g.k)}</td><td>${g.n}</td><td>${nf(g.w / g.n * 100, 0)}%</td><td class="${cls(g.pnl)}">${j$(g.pnl)}</td></tr>`).join("")}</tbody></table></div>` : "");
  const GG = Object.entries(F.reduce((o, r) => { const g = coinGrp(r.k) || "Chưa phân nhóm", x = (o[g] ||= { n: 0, w: 0, pnl: 0 }); x.n++; x.pnl += r.pnl; if (r.pnl > 0) x.w++; return o; }, {})).map(([k, g]) => ({ k, ...g }));
  const lessons = panel("Bài học tổng hợp", `<ul class="bot-rl dles">${LS.L.map(([c, m]) => `<li class="${c}">${esc(m)}</li>`).join("")}</ul>
    ${n >= 3 ? `<div class="jgs">${tb(LS.T.why, "Theo lý do đóng")}${tb(LS.T.sd, "Long / Short")}${tb(GG, "Theo nhóm coin")}${tb(LS.T.hr, "Theo giờ (VN)")}${tb((LS.T.co || []).slice(0, 4).concat((LS.T.co || []).slice(-4)).filter((g, i, a) => a.indexOf(g) === i), "Coin lỗ & lời nhiều nhất (≥ 2 lệnh)")}</div>` : ""}
    <p class="faint" style="font-size:var(--fs-xs)">Tính trên ${n} lệnh đang lọc. Cột: số lệnh · tỉ lệ thắng · lời/lỗ ròng.</p>`, n ? `${n} lệnh` : "");
  // nhật ký bài học từng ngày (bộ rút bài học của trang Kết quả theo ngày + ghi chú của anh)
  const denv = env === "all" ? (cnt.live ? "live" : "paper") : env, src = ALL[denv] || {}, days = src.days || {}, dtr = src.dtr || {}, dk = Object.keys(days).filter((d) => (!from || d >= from) && days[d]?.n).sort().reverse();
  const diary = dk.length ? panel(`Nhật ký bài học từng ngày – ${JENV.find((x) => x[0] === denv)[1]}`, dk.slice(0, 31).map((d, i) => { const D = days[d], H = Object.keys(days).filter((k) => k < d).sort().map((k) => days[k]), L = dayLessons(D, dtr[d] || [], H, C, denv), nt = NOTES[`${denv}|${d}`];
    return `<details class="jd" ${i < 2 ? "open" : ""}><summary><b>${ddmm(d)}</b> <span class="${cls(D.usd)}">${j$(D.usd || 0)}</span> <small class="faint">${D.n} lệnh · thắng ${nf(D.win / D.n * 100, 0)}%</small><a href="#/bot/days/${denv}/${d}" class="jd-a">chi tiết →</a></summary>
      <ul class="bot-rl dles">${L.L.map(([c, m]) => `<li class="${c}">${esc(m)}</li>`).join("")}</ul>${L.N.length ? `<p class="sbh">➡️ Rút kinh nghiệm</p><ul class="bot-rl dles">${L.N.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}${nt ? `<p class="jd-n">📝 ${esc(nt)}</p>` : ""}</details>`; }).join(""), `${dk.length} ngày có lệnh`) : "";
  // bảng lệnh: máy tính = bảng đủ cột, điện thoại = thẻ
  const S = F.slice(0, J.lim), sg = (r) => `<span class="${r.side > 0 ? "up" : "down"}">${r.side > 0 ? "Long" : "Short"}</span>`, ac = (r) => (r.env === "live" ? `<span class="sc-acc live">Thật</span>` : r.env === "demo" ? `<span class="sc-acc demo">Demo</span>` : `<span class="sc-acc paper">Sàn thử</span>`);
  const pT = (r) => (r.tot > 0 ? ` · ${nz(r.pnl / r.tot * 100, 2) > 0 ? "+" : ""}${nf(r.pnl / r.tot * 100, 2)}% TS` : "");
  const tbl = `<div class="tw jt-d" style="max-height:640px"><table class="jt keep"><thead><tr><th class="l">Vào → ra</th><th class="l">Lệnh</th><th>Giá vào → ra</th><th>KL · giá trị lệnh</th><th>Phí · funding</th><th>Ròng</th><th>Giữ</th><th class="l">Lý do đóng</th></tr></thead><tbody>${S.map((r) => `<tr>
      <td class="l"><small>${jTm(r.t1)}<br>→ ${jTm(r.t2)}</small></td><td class="l">${(JSTRAT[r.strat] || ["•"])[0]} <b>${esc(r.k.split(":")[0])}</b> ${sg(r)}${r.lv > 1 ? ` <small class="faint">${r.lv} mức</small>` : ""}<br>${grpTag(r.k)}${env === "all" ? " " + ac(r) : ""}</td>
      <td>${px(r.e)} → ${px(r.x)}<br><small class="${cls(r.mv)}">${nz(r.mv, 2) > 0 ? "+" : ""}${nf(r.mv, 2)}%</small></td><td>${qty(r.q)}<br><b>${usd2(r.N)}</b></td>
      <td><span class="down">${j$(-r.fee)}</span><br><small class="${nz(r.fund, 3) ? cls(r.fund) : ""}">${nz(r.fund, 3) ? j$(r.fund) : "—"}</small></td>
      <td class="${cls(r.pnl)}"><b>${j$(r.pnl)}</b><br><small>${nf(r.bps, 0)} bps${pT(r)}</small></td><td><small>${jHold(r.hold)}</small></td><td class="l jw"><small>${esc(JWHY[r.why] || r.why || "")}${r.note ? ` · ${esc(r.note)}` : ""}</small></td></tr>`).join("")}</tbody></table></div>`;
  const cards = `<div class="jt-m">${S.map((r) => `<div class="jc ${r.pnl > 0 ? "w" : "l"}"><div class="jc1"><span>${(JSTRAT[r.strat] || ["•"])[0]} <b>${esc(r.k.split(":")[0])}</b> ${sg(r)} ${grpTag(r.k)}${env === "all" ? " " + ac(r) : ""}</span><span class="jc-r"><b class="${cls(r.pnl)}">${j$(r.pnl)}</b><small class="jc-v">giá trị lệnh <b>${usd2(r.N)}</b></small></span></div>
      <div class="jc2"><span>${px(r.e)} → ${px(r.x)} <em class="${cls(r.mv)}">${nz(r.mv, 2) > 0 ? "+" : ""}${nf(r.mv, 2)}%</em></span></div>
      <div class="jc3"><small>${jTm(r.t1)} → ${jTm(r.t2)} · ${jHold(r.hold)}</small><small>KL ${qty(r.q)} · phí ${j$(-r.fee)}${nz(r.fund, 3) ? ` · funding ${j$(r.fund)}` : ""} · ${nf(r.bps, 0)} bps${pT(r)}</small><small class="faint">${esc(JWHY[r.why] || r.why || "")}${r.note ? ` · ${esc(r.note)}` : ""}</small></div></div>`).join("")}</div>`;
  const list = panel("Từng lệnh", n ? `${tbl}${cards}${n > J.lim ? `<button class="btn" id="jMore" style="margin-top:10px">Xem thêm (${n - J.lim} lệnh)</button>` : ""}` : `<p class="muted">Không có lệnh nào khớp bộ lọc.</p>`, n ? `${Math.min(n, J.lim)} / ${n} lệnh <button type="button" class="btn sm" id="jCsv">Tải CSV</button>` : "");
  { if (rStale(H0)) return; } app().innerHTML = head + summ + list + lessons + diary + (LG ? "" : `<p class="faint" style="font-size:var(--fs-xs)">Hiện chỉ có các lệnh gần đây (trong trạng thái trực tiếp). Sau khi anh chạy ${SRV("")}, máy chủ riêng lưu mãi mọi lệnh và dựng lại các lệnh cũ còn trong bộ nhớ.</p>`);
  const re = () => { J.lim = 100; viewJournal(env); };
  bindCommon(re);
  $$("[data-jx]").forEach((b) => (b.onclick = () => { J.res = b.dataset.jx; re(); }));
  $("#jSt").onchange = (e) => { J.st = e.target.value; re(); };
  if ($("#jMore")) $("#jMore").onclick = () => { J.lim += 100; viewJournal(env); };
  if ($("#jCsv")) $("#jCsv").onclick = () => {
    const H = ["tai_khoan", "phuong_phap", "coin", "nhom", "chieu", "gio_vao_VN", "gio_ra_VN", "gia_vao", "khoi_luong", "gia_tri_USDT", "gia_ra", "gia_di_%", "loi_lo_theo_gia", "phi", "funding", "loi_lo_rong", "bps_rong", "giu_giay", "ly_do", "ghi_chu"];
    const vn = (s) => { const t = jT(s); return isNum(t) ? new Date(t + 7 * 3600e3).toISOString().slice(0, 19).replace("T", " ") : ""; }, q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
    const L = F.map((r) => [r.env, r.strat, r.k.split(":")[0], coinGrp(r.k), r.side > 0 ? "Long" : "Short", vn(r.t1), vn(r.t2), r.e, r.q, r.N.toFixed(4), r.x, r.mv.toFixed(3), r.g.toFixed(4), r.fee.toFixed(4), r.fund.toFixed(4), r.pnl.toFixed(4), r.bps.toFixed(1), isNum(r.hold) ? Math.round(r.hold) : "", JWHY[r.why] || r.why || "", r.note || ""].map(q).join(","));
    const blob = new Blob(["﻿" + [H.join(","), ...L].join("\n")], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `mybit-so-lenh-${env}-${TD}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
}

// ================================================================ 🤖 BOT CỦA TÔI – 1 cửa vào cho mọi bot: đang chạy không, lời/lỗ hôm nay, lệnh mở, tiền thật, rủi ro chung
async function viewBotHome(focus) { const H0 = location.hash;
  if (ME && !can("bot")) { { if (rStale(H0)) return; } app().innerHTML = `<div class="ph"><h1>🤖 Tổng quan bot</h1></div>${proLock("🤖 " + bi("Tổng quan bot", "Bot overview"), bi("Mọi bot ở một chỗ: đang chạy, lời/lỗ hôm nay, lệnh đang mở.", "Every bot in one place: running, today's P/L, open trades."))}`; return; }
  const [rc, rs, rq, rv, rk, rx] = await Promise.all([Store.get("bot"), Store.get("botstate"), Store.get("sup"), Store.get("supstate"), Store.get("scalp"), Store.get("scalpstate")]);
  const X0 = rx.data || {}, X = X0.v === 2 ? X0 : { at: X0.at }, C = { ...SCALP_DEF, ...(typeof scMig === "function" ? scMig(rk.data) : rk.data || {}) }, LV = X.live || null;
  const age = X.at ? (Date.now() - Date.parse(X.at + "Z")) / 1000 : null, alive = age != null && age < 90;
  const sp = (v) => (isNum(v) ? `<b class="${cls(v)}">${v >= 0 ? "+" : ""}${nf(v, 2)}%</b>` : "—"), su = (v) => (isNum(v) ? `<b class="${cls(v)}">${usd2s(v)}</b>` : "—");
  // Bot Phản Xạ
  const day = X.day?.eq0 ? (X.eq / X.day.eq0 - 1) * 100 : null, ret = X.start ? (X.eq / X.start - 1) * 100 : null;
  const pend = Object.keys(X.hk || {}).length, posN = Object.keys(X.pos || {}).length, qN = X.q ? ["ou", "rsi2", "fund", "orb", "vwap", "liq"].reduce((a, k) => a + (X.q[k]?.pos?.length || 0), 0) : 0, swN = X.sw ? ["list", "pump"].reduce((a, k) => a + (X.sw[k]?.pos?.length || 0), 0) : 0;
  const lvOpen = (LV?.ev || []).length + (LV?.qp?.open?.length || 0) + (LV?.swp?.open?.length || 0), lvEnv = (LV?.env || C.lv_env) === "live" ? "Binance thật" : "Binance Demo";
  const scSt = !C.enabled ? ["Đang tắt", ""] : X.pause ? ["⏸ Tạm nghỉ", "warn"] : alive ? ["● Đang chạy", "buy"] : ["Chờ máy chủ", "warn"];
  // Bot xu hướng
  let B = botsOf(rc.data).map((b, i) => ({ ...BOT_DEF, ...b, id: b.id || "b" + (i + 1) })); if (!B.length) B = [{ ...BOT_DEF, id: "b1" }];      // giống trang Bot xu hướng
  const SS = statesOf(rs.data);
  const tr = B.map((b) => { const s = SS[b.id], q = s?.eq?.length ? s.eq[s.eq.length - 1][1] : null; return { b, s, on: !!b.enabled, pos: (s?.pos || []).length, r: s?.start && q ? (q / s.start - 1) * 100 : null }; });
  const trOn = tr.filter((x) => x.on).length, trPos = tr.reduce((a, x) => a + x.pos, 0);
  // ==== ✦ v3 (Jason 20/12 "làm lại bố cục từ đầu"): trung tâm bot – tiền thật lên đầu, rồi số liệu, từng cách vào lệnh, lệnh đang mở / cần để ý / vừa đóng, các bot khác
  const [LGr, LABD] = await Promise.all([Store.get("scalpledger").catch(() => ({ data: null })), window.__LABN ? null : tryLoad("lab.json").catch(() => null)]); { if (rStale(H0)) return; }
  if (LABD?.methods) try { window.__LABN = Object.fromEntries(LABD.methods.map((m) => [m.id, I18N.lang === "en" ? m.name_en || m.name : m.name])); } catch (e) { /* bỏ qua */ }      // tên phương pháp danh mục (thay mã seas20…)
  const E = C.lv_on ? (LV?.env || C.lv_env || "demo") : "paper", EN = TENV[E] || TENV.paper, ROWS = (() => { try { return jRows(LGr.data, X).filter((r) => r.env === E); } catch (e) { return []; } })();
  const dKey = (n) => vnDayOf(new Date(Date.now() - n * 864e5).toISOString().slice(0, 19)), D0 = dKey(0), D6 = dKey(6), D29 = dKey(29);
  const sum = (A) => A.reduce((a, r) => a + (+r.pnl || 0), 0), R30 = ROWS.filter((r) => r.d >= D29), R7 = R30.filter((r) => r.d >= D6), R1 = R30.filter((r) => r.d === D0);
  const day30 = (A) => { const m = {}; for (const r of A) m[r.d] = (m[r.d] || 0) + (+r.pnl || 0); let c = 0; return Array.from({ length: 30 }, (_, i) => (c += m[dKey(29 - i)] || 0)); };
  const win = R30.length ? R30.filter((r) => r.pnl > 0).length / R30.length * 100 : null, gw = R30.reduce((a, r) => a + Math.max(0, r.pnl), 0), gl = -R30.reduce((a, r) => a + Math.min(0, r.pnl), 0), pf = gl > 0 ? gw / gl : gw > 0 ? Infinity : null;
  const live = E !== "paper", bal = live ? LV?.st?.bal : X.eq, today = live ? (LV?.day?.pnl ?? sum(R1)) : (X.day?.eq0 ? X.eq - X.day.eq0 : sum(R1));
  // đường tài sản: Binance = tài sản futures theo giờ (máy chủ ghi) 30 ngày; sàn thử / chưa có = lời/lỗ cộng dồn 30 ngày
  const EH = live ? (LV?.eqHr?.[E] || []).filter((x) => x[1] > 0 && x[0] * 60e3 >= Date.now() - 30 * 864e5) : [];
  const SER = EH.length >= 12 ? EH.map((x) => +x[1]) : day30(R30), serLbl = EH.length >= 12 ? bi("Tài sản futures · 30 ngày", "Futures equity · 30 days") : bi("Lời/lỗ cộng dồn · 30 ngày", "Cumulative P/L · 30 days");
  const area = (V, w = 640, h = 132) => { if (!V || V.length < 2) return `<div class="bh-noch faint">${bi("Chưa đủ dữ liệu để vẽ đường", "Not enough data for a curve yet")}</div>`;
    const lo = Math.min(...V), hi = Math.max(...V), sp = hi - lo || 1, X0 = (i) => (i / (V.length - 1)) * w, Y0 = (v) => 6 + (1 - (v - lo) / sp) * (h - 12), up = V[V.length - 1] >= V[0];
    const L = V.map((v, i) => `${i ? "L" : "M"}${X0(i).toFixed(1)},${Y0(v).toFixed(1)}`).join(""), id = "bhg" + Math.random().toString(36).slice(2, 7);
    return `<svg class="bh-area ${up ? "up" : "down"}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="${L}L${w},${h}L0,${h}Z" fill="url(#${id})"/><path d="${L}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`; };
  const spark = (V) => { if (!V || V.every((v) => v === 0)) return ""; const lo = Math.min(0, ...V), hi = Math.max(0, ...V), sp = hi - lo || 1, w = 96, h = 26;
    return `<svg class="bh-spk ${V[V.length - 1] >= 0 ? "up" : "down"}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M0,${(2 + (1 - (0 - lo) / sp) * (h - 4)).toFixed(1)}H${w}" class="z"/><path d="${V.map((v, i) => `${i ? "L" : "M"}${(i / (V.length - 1) * w).toFixed(1)},${(2 + (1 - (v - lo) / sp) * (h - 4)).toFixed(1)}`).join("")}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`; };
  const $s = (v) => (isNum(v) ? `<b class="${cls(v)}">${sg$(v)}</b>` : `<b class="faint">—</b>`), pctOf = (v) => (isNum(v) && bal > 0 ? ` <small class="${cls(v)}">${v >= 0 ? "+" : ""}${nf(v / bal * 100, 2)}%</small>` : "");
  // lệnh đang mở (tiền thật hoặc sàn thử)
  const OPEN = [];
  if (live) { for (const e of LV?.ev || []) if (e.pos?.q > 0) OPEN.push({ k: e.sym, sd: e.side, t: ttName({ strat: "hook" }, { ic: 1 }), up: isNum(e.pos?.upnl) ? e.pos.upnl : null });
    for (const p of LV?.qp?.open || []) OPEN.push({ k: p.legs?.[0]?.sym || p.name, sd: p.legs?.[0]?.side, t: ttName({ strat: p.k === "lab" ? "q_lab" : "q:" + p.k, lab: p.lab }, { ic: 1 }), up: xNet0(p, "live", C.fee_t) });
    for (const p of LV?.swp?.open || []) OPEN.push({ k: p.sym, sd: -1, t: ttName({ strat: "pump", kk: p.k }, { ic: 1 }), up: xNet0(p, "live", C.fee_t) });
    const BS = new Set(OPEN.map((o) => o.k)); for (const p of LV?.man?.pos || []) if (+p.amt && !p.bot && !BS.has(p.sym)) OPEN.push({ k: p.sym, sd: +p.amt > 0 ? 1 : -1, t: ttName({ strat: "man" }, { ic: 1 }), up: manNet(p, C.fee_t ?? 0.05).up }); }
  else { for (const [k, p] of Object.entries(X.pos || {})) OPEN.push({ k, sd: p.side, t: ttName({ strat: p.strat === "hook" ? "hook" : "sec" }, { ic: 1 }), up: isNum(p.upnl) ? p.upnl : null }); }
  const pendN = live ? (LV?.ev || []).filter((e) => !(e.pos?.q > 0) && (e.lv || []).some((l) => l.st === "open" || l.st === "wait")).length : Object.keys(X.hk || {}).length;
  const upTot = OPEN.reduce((a, o) => a + (isNum(o.up) ? o.up : 0), 0), sym = (k) => esc(String(k || "").split(":")[0].replace(/USDT$/, ""));
  // theo cách vào lệnh – 30 ngày
  const MK = (r) => (ttKey(r) === "lab" && r.lab ? "lab:" + r.lab : ttKey(r)), G = {};
  for (const r of R30) { const k = MK(r), g = (G[k] ||= { k, nm: ttName(r, { ic: 1 }), A: [], n: 0, w: 0 }); g.A.push(r); g.n++; if (r.pnl > 0) g.w++; }
  const GR = Object.values(G).map((g) => ({ ...g, p30: sum(g.A), p7: sum(g.A.filter((r) => r.d >= D6)), S: day30(g.A) })).sort((a, b) => b.p30 - a.p30);
  const mTbl = GR.length ? `<div class="tw"><table class="bh-mt"><thead><tr><th class="l">${bi("Cách vào lệnh", "Method")}</th><th>${bi("Lệnh", "Trades")}</th><th>${bi("Thắng", "Win")}</th><th>7 ${bi("ngày", "days")}</th><th>30 ${bi("ngày", "days")}</th><th class="l">${bi("Đường 30 ngày", "30-day curve")}</th></tr></thead><tbody>${GR.map((g) => `<tr><td class="l"><b>${g.nm}</b></td><td>${g.n}</td><td>${nf(g.w / g.n * 100, 0)}%</td><td class="${cls(g.p7)}">${sg$(g.p7)}</td><td class="${cls(g.p30)}"><b>${sg$(g.p30)}</b></td><td class="l">${spark(g.S)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="faint bh-empty">${bi("Chưa có lệnh đóng trong 30 ngày.", "No closed trades in 30 days.")}</p>`;
  const openL = OPEN.length ? `<ul class="bh-ol">${OPEN.sort((a, b) => (a.up ?? 0) - (b.up ?? 0)).slice(0, 6).map((o) => `<li><span class="bh-sym"><b>${sym(o.k)}</b> <span class="${o.sd > 0 ? "up" : "down"}">${o.sd > 0 ? "Long" : "Short"}</span></span><small>${o.t}</small><span class="num">${isNum(o.up) ? `<b class="${cls(o.up)}">${sg$(o.up)}</b>` : "—"}</span></li>`).join("")}</ul>${OPEN.length > 6 ? `<p class="faint bh-more">+${OPEN.length - 6} ${bi("lệnh nữa", "more")}</p>` : ""}` : `<p class="faint bh-empty">${bi("Không có lệnh đang mở.", "No open trades.")}</p>`;
  const lastL = ROWS.length ? `<ul class="bh-ol">${ROWS.slice(0, 6).map((r) => `<li><a class="bh-sym" href="#/t/${E}/${sym(r.k)}/${jT(r.t2)}"><b>${sym(r.k)}</b> <span class="${r.side > 0 ? "up" : "down"}">${r.side > 0 ? "Long" : "Short"}</span></a><small>${ttName(r, { ic: 1 })} · ${agoShort(new Date(jT(r.t2)).toISOString())}</small><span class="num"><b class="${cls(r.pnl)}">${sg$(r.pnl)}</b></span></li>`).join("")}</ul>` : `<p class="faint bh-empty">${bi("Chưa có lệnh đóng.", "No closed trades yet.")}</p>`;
  const AT = (() => { try { return attnItems(); } catch (e) { return []; } })();
  const stP = !C.enabled && !C.lv_on ? [bi("Đang tắt", "Off"), ""] : LV?.halt && live ? ["⛔ " + bi("Ngừng mở mới", "Paused"), "sell"] : X.pause ? ["⏸ " + bi("Tạm nghỉ", "Resting"), "warn"] : alive ? ["● " + bi("Đang chạy", "Running"), "buy"] : [bi("Chờ máy chủ", "Waiting for server"), "warn"];
  const kt = (lbl, v, sub, tone = "") => `<div${tone ? ` data-kt="${tone}"` : ""}><small>${lbl}</small><b>${v}</b>${sub ? `<span class="faint">${sub}</span>` : ""}</div>`;
  const hero = `<section class="panel bh-hero">
      <div class="bh-hl"><div class="bh-acc"><span class="sc-acc ${E}">${EN[0]} ${EN[1]}</span><span class="pill ${stP[1]}">${stP[0]}</span></div>
        <small class="faint">${live ? bi("Tài sản futures", "Futures equity") : bi("Tài sản sàn thử", "Paper equity")}</small>
        <div class="bh-bal">${isNum(bal) ? usd2(bal) : "—"}</div>${!live && isNum(X.used) ? `<small class="faint">${bi("Đang trong lệnh", "In trades")} ${usd2(X.used)}${X.dep > 0 ? ` · ${bi("đã nạp thêm", "topped up")} ${usd(X.dep)}` : ""}</small>` : ""}
        <div class="bh-per"><span>${bi("Hôm nay", "Today")} ${$s(today)}${pctOf(today)}</span><span>7 ${bi("ngày", "days")} ${$s(sum(R7))}</span><span>30 ${bi("ngày", "days")} ${$s(sum(R30))}</span></div>
        <div class="bh-act"><a class="btn sm" href="#/bot/scalp/ord">${bi("Lệnh đang mở", "Open trades")} (${OPEN.length})</a><a class="btn sm" href="#/bot/days">${bi("Kết quả & sổ lệnh", "Results & journal")}</a><a class="btn sm" href="#/bot/methods">${bi("Phương pháp", "Methods")}</a><a class="btn sm" href="#/bot/scalp/set">${bi("Thiết lập", "Settings")}</a></div></div>
      <div class="bh-hr"><small class="faint">${serLbl}</small>${area(SER)}</div></section>`;
  const kpis = `<div class="stg bh-kp">${kt(bi("Đang mở", "Open"), OPEN.length, OPEN.length ? `${bi("tạm tính", "unrealized")} <span class="${cls(upTot)}">${sg$(upTot)}</span>` : "")}${kt(bi("Chờ khớp", "Waiting"), pendN, live ? bi("lệnh chờ bắt râu sập", "wick-catch orders") : "")}${kt(bi("Tỉ lệ thắng · 30 ngày", "Win rate · 30 d"), isNum(win) ? nf(win, 0) + "%" : "—", `${R30.length} ${bi("lệnh", "trades")}`, isNum(win) ? (win >= 50 ? "u" : "d") : "")}${kt(bi("Hệ số lời · 30 ngày", "Profit factor · 30 d"), pf === Infinity ? "∞" : isNum(pf) ? nf(pf, 2) : "—", `${bi("lời", "won")} ${sg$(gw)} · ${bi("lỗ", "lost")} ${sg$(-gl)}`, isNum(pf) ? (pf >= 1 ? "u" : "d") : "")}${kt(bi("Lời/lỗ · 7 ngày", "P/L · 7 d"), sg$(sum(R7)), `${R7.length} ${bi("lệnh", "trades")}`, sum(R7) > 0 ? "u" : sum(R7) < 0 ? "d" : "")}${kt(bi("Lời/lỗ · 30 ngày", "P/L · 30 d"), sg$(sum(R30)), `${GR.length} ${bi("cách vào lệnh", "methods")}`, sum(R30) > 0 ? "u" : sum(R30) < 0 ? "d" : "")}</div>`;
  const mid = `<div class="bh-cols">
      <div class="bh-side">
        <section class="panel bh-meth"><div class="ph"><h2>${bi("Theo cách vào lệnh", "By method")}</h2><span class="meta">${EN[1]} · 30 ${bi("ngày", "days")} · <a href="#/bot/methods/perf">${bi("Chi tiết →", "Details →")}</a></span></div>${mTbl}</section>
        <section class="panel"><div class="ph"><h2>${bi("Vừa đóng", "Recently closed")}</h2><span class="meta"><a href="#/bot/days">${bi("Sổ lệnh →", "Journal →")}</a></span></div>${lastL}</section></div>
      <div class="bh-side">
        <section class="panel"><div class="ph"><h2>${bi("Cần để ý", "Worth a look")}</h2></div><div id="bhAttn">${AT.length ? attnList(AT) : `<p class="attn-ok">✓ ${bi("Không có gì cần để ý.", "Nothing to check.")}</p>`}</div></section>
        <section class="panel"><div class="ph"><h2>${bi("Đang mở", "Open")}</h2><span class="meta"><a href="#/bot/scalp/ord">${bi("Tất cả →", "All →")}</a></span></div>${openL}</section>
      </div></div>`;
  const other = `<h3 class="bh-sub">${bi("Các bot khác", "Other bots")}</h3><div class="bh-mini">
      ${live ? `<a class="bh-m" href="#/bot/scalp"><b>🧪 ${bi("Sàn thử", "Paper")}</b><span>${X.eq ? usd2(X.eq) : "—"}</span><small>${bi("hôm nay", "today")} ${sp(day)} · ${bi("từ đầu", "since start")} ${sp(ret)} · ${posN} ${bi("lệnh mở", "open")}</small></a>` : `<a class="bh-m" href="#/bot/scalp/set"><b>💵 Binance</b><span class="faint">${bi("đang tắt", "off")}</span><small>${bi("bật ở Thiết lập › Tài khoản & vốn", "turn on in Settings › Accounts")}</small></a>`}
      <a class="bh-m" href="#/bot"><b>📈 ${bi("Bot xu hướng", "Trend bot")}</b><span>${trOn}/${B.length} ${bi("đang chạy", "running")}</span><small>${trPos} ${bi("lệnh mở", "open")} · ${tr.length ? tr.map((x) => `${esc(x.b.name)} ${sp(x.r)}`).join(" · ") : "—"} · ${bi("thử nghiệm", "experimental")}</small></a>
      <a class="bh-m" href="#/bot/binance"><b>💵 ${bi("Tài khoản Binance", "Binance account")}</b><span>${isNum(LV?.st?.bal) ? usd2(LV.st.bal) : "—"}</span><small>${bi("số dư, ví, khoá API – không có quyền rút tiền", "balance, wallet, API key – no withdrawal rights")}</small></a></div>`;
  { if (rStale(H0)) return; } app().innerHTML = `${botHubHead("home")}
    ${PG("Tổng quan bot")}
    ${hero}${(() => { const m1 = D0.slice(0, 8) + "01"; return goalBox({ bal, today, mtd: sum(ROWS.filter((r) => r.d >= m1)), lbl: bi(`Mục tiêu hôm nay · ${EN[1]}`, `Today's goal · ${EN[1]}`) }); })()}${kpis}${mid}${other}
    <div id="bhSup"></div>`;
  await viewSup($("#bhSup"));
  if (focus === "sup") requestAnimationFrame(() => $("#sup")?.scrollIntoView({ block: "start" }));
}
// đầu trang chung của trang chính Bot: 2 tab con "Tổng quan" (mọi bot) và "Rủi ro & giám sát" (Bot giám sát cũ) – cùng 1 trang
function botHubHead(on) {
  return `<div class="ph"><h1>Bot</h1><span class="meta">Lời/lỗ · lệnh mở · rủi ro chung</span></div>
`;
}

// ================================================================ 🔎 CHI TIẾT 1 LỆNH (#/t/<sàn>/<COIN>/<mốc ms>) – bấm thông báo của bot là tới đây
// Biểu đồ nến của coin đúng khung chơi + đường giá định vào (các mức chờ), giá vào thật, cắt lỗ, giá ra; mốc giờ cú sốc, giờ khớp, giờ ra (thật hoặc dự kiến);
// lý do vào lệnh, kế hoạch thoát, kết quả, nhật ký từng bước của lệnh. Tự tìm đúng lệnh theo coin + thời điểm (cú sốc / khớp / đóng gần mốc nhất).
// 💵 lệnh phương pháp (Short bơm / định lượng): lời/lỗ RÒNG nếu đóng ngay, cùng cách chốt sổ. Phí đóng: sàn thử Short bơm/niêm yết 0,15%/chiều ·
//   sàn thử định lượng 0,05% + trượt 0,02% · Binance = phí taker. Máy chủ Binance gửi upnl = lời giá thô; sàn thử gửi đã trừ phí vào + funding, chưa trừ phí đóng (06/12)
const xFr0 = (o, acc, ft) => (acc === "paper" ? (o.k === "pump" || o.k === "list" ? 0.15 : 0.07) : ft ?? 0.05);
const xExN = (o) => (+o.xN > 0 ? +o.xN : +o.q > 0 && +o.m > 0 ? o.q * o.m : +o.N || 0);      // giá trị lúc đóng (khối lượng × giá hiện tại) – phí đóng tính trên số này như lúc chốt sổ
const xNet0 = (o, acc, ft) => (isNum(o.upnl) ? o.upnl - (acc === "paper" ? 0 : (+o.fees || 0) - (+o.fund || 0)) - xExN(o) * xFr0(o, acc, ft) / 100 : null);
// 💵 lệnh tay trên Binance: lời/lỗ RÒNG nếu đóng ngay = lời giá (Binance) − phí MỞ đã trả (máy chủ đọc sổ khớp: fee0; chưa có → ước theo taker) − phí đóng + funding
//   dùng chung cho thẻ, dòng tổng hôm nay, "cả lệnh tới giờ", nhật ký – khớp số "Chốt sổ" (06/12)
function manNet(p, fr = 0.05) { const q = Math.abs(+p.amt || 0), F0 = isNum(p.fee0) && p.fee0 >= 0 ? +p.fee0 : q * (+p.ep || 0) * fr / 100; return { F0, up: (+p.up || 0) - F0 - q * (+p.mk || +p.ep || 0) * fr / 100 + (isNum(p.fund) ? +p.fund : 0) }; }
const TENV = { live: ["💰", "Binance thật", "live"], demo: ["🟡", "Binance Demo", "demo"], paper: ["🧪", "Sàn thử", "paper"] };
function tRecs(X, LG, C, env, sym) {
  const R = [], T = (s) => (s == null ? null : typeof s === "number" ? s : Date.parse(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s + "Z")), K = sym + ":F", LV = X.live || {};
  const same = (k) => String(k || "").split(":")[0].replace(/USDT$/, "") === sym;
  if (env !== "paper") {
    if ((LV.env || C.lv_env) === env) for (const e of LV.ev || []) if (same(e.sym)) R.push({ src: "ev", strat: "hook", status: e.pos?.q > 0 ? "open" : "wait", side: e.side, tS: T(e.t0), c0: e.c0, R: e.R, lv: (e.lv || []).map((l) => ({ px: l.px, st: l.st === "filled" || l.fq > 0 ? "f" : l.st === "cxl" ? "x" : "w", q: l.q })), tW: T(e.exp), tF: T(e.pos?.t1), e: e.pos?.ap || null, q: e.pos?.q || 0, hold: e.hold, stop: e.stop, stopKind: e.stopKind, id: e.id });
    for (const h of LV.hist || []) if ((h.env || "demo") === env && same(h.sym)) R.push({ src: "hist", strat: h.strat === "pump" ? (h.kk === "list" ? "list" : "pump") : "hook", status: "closed", side: h.side, tS: T(h.ts), c0: h.c0, R: h.R, lv: (h.lvp || []).map((px) => ({ px, st: "m" })), tF: T(h.t1 || h.ts), e: h.e, tX: T(h.t2), x: h.x, why: h.why, pnl: h.pnl, net: h.net, q: h.q, fee: h.fee, fund: h.fund, nl: h.nl, tot: h.tot, hold: C.hk_h });
    for (const m of LV.miss || []) if ((m.env || LV.env) === env && same(m.k)) R.push({ src: "miss", strat: "hook", status: "miss", side: m.side, tS: T(m.t0), R: m.R, lv: m.lvl ? [{ px: m.lvl, st: "x" }] : [], reach: m.reach, gap: m.gap, what: m.what, why: m.why, real: m.real, tW: T(m.t0) + (C.hk_w || 8) * 60e3 });
    { const MN = LV.man; if (MN && (MN.env || LV.env || C.lv_env) === env) for (const p of MN.pos || []) if (same(p.sym) && +p.amt) {      // ✋ lệnh tay đang mở trên Binance
      const O = MN.ord?.[p.sym] || [], px0 = (re) => +(O.find((o) => re.test(o.type || ""))?.px) || null;
      R.push({ src: "man", strat: "man", status: "open", side: +p.amt > 0 ? 1 : -1, tF: T(p.t1), e: +p.ep, q: Math.abs(+p.amt), stop: px0(/STOP/), tp: px0(/TAKE_PROFIT/), upnl: manNet(p, C.fee_t ?? 0.05).up, hold: null }); } }
    for (const p of LV.swp?.open || []) if (same(p.sym)) R.push({ src: "swp", strat: p.k === "list" ? "list" : "pump", status: "open", side: -1, tF: T(p.t0), e: p.ap, q: p.q, N: p.N, tXe: T(p.exp), why0: p.why, upnl: xNet0(p, "live", C.fee_t) });
    for (const p of LV.qp?.open || []) if ((p.legs || []).some((l) => same(l.sym))) { const L = p.legs.find((l) => same(l.sym)); R.push({ src: "qp", strat: p.k || "q", name: p.name, status: "open", side: L.side, tF: T(p.t0), e: L.ap ?? L.e, stop: L.stop, why0: p.why, upnl: xNet0(p, "live", C.fee_t) }); }
  } else {
    for (const [k, h] of Object.entries(X.hk || {})) if (same(k)) R.push({ src: "hk", strat: "hook", status: "wait", side: h.side, tS: T(h.t0), c0: h.c0, R: h.R, z: h.z, lv: (h.lv || []).map((l) => ({ px: l.px, st: l.f ? "f" : "w", d: l.d, mk: l.mk })), tW: T(h.exp), hold: C.hk_h });
    for (const [k, p] of Object.entries(X.pos || {})) if (same(k)) R.push({ src: "pos", strat: p.strat === "hook" ? "hook" : "sec", status: "open", side: p.side, tF: T(p.t0), e: p.e, q: p.q, hold: (p.h || 0) / 60, stop: p.sl, tp: p.tp > 0 && p.tp < 1e17 ? p.tp : null });
    for (const t of X.trades || []) if (same(t.k)) { const n0 = t.net && t.usd ? Math.abs(t.usd / (t.net / 1e4)) : null; R.push({ src: "tr", strat: t.strat || "sec", status: "closed", side: t.side, tS: T(t.ts), c0: t.c0, R: t.shock, lv: (t.lvp || []).map((px) => ({ px, st: "m" })), tF: T(t.t0), e: t.e, tX: T(t.t1), x: t.x, why: t.why, pnl: t.usd, net: t.net, hold: (t.h || 0) / 60, q: n0 ? n0 / t.e : null }); }
    for (const s of ["pump", "list"]) { const B = X.sw?.[s] || {};
      for (const p of B.pos || []) if (same(p.sym)) R.push({ src: "swpos", strat: s, status: "open", side: -1, tF: T(p.t0), e: p.e, q: p.q, N: p.N, tXe: T(p.t1), why0: p.why, upnl: xNet0({ ...p, k: s }, "paper", C.fee_t) });
      for (const h of B.hist || []) if (same(h.sym)) R.push({ src: "swh", strat: s, status: "closed", side: -1, tF: T(h.t0), e: h.e, tX: T(h.t2), x: h.x, why: h.why, pnl: h.net, N: h.N }); }
    const QX = X.q || {}; for (const k of Object.keys(QX)) { const B = QX[k] || {};
      for (const p of B.pos || []) { const L = (p.legs || []).find((l) => same(l.sym)); if (L) R.push({ src: "qpos", strat: k, status: "open", side: L.side, tF: T(p.t0), e: L.e, tXe: T(p.exp), stop: p.sl, tp: p.tp, why0: p.why, upnl: xNet0({ ...p, k }, "paper", C.fee_t) }); }
      for (const h of B.hist || []) { const L = (h.legs || []).find((l) => same(l.sym)); if (L) R.push({ src: "qh", strat: k, status: "closed", side: L.side, tF: T(h.t0), e: L.e, tX: T(h.t2), x: L.x, why: h.why, pnl: h.net }); } }
  }
  for (const a of LG?.rows || []) if (a[0] === env && same(a[2]) && !R.some((r) => r.status === "closed" && Math.abs((r.tX || 0) - T(a[8])) < 90e3)) R.push({ src: "led", strat: a[1], status: "closed", side: a[3], q: a[4], e: a[5], x: a[6], tF: T(a[7]), tX: T(a[8]), fee: a[9], fund: a[10], pnl: a[11], why: a[12], nl: a[13], R: a[14], tot: a[15] });
  return R.map((r) => ({ ...r, t0: r.tS ?? r.tF ?? r.tX, t1: r.tX ?? r.tXe ?? (r.tF && r.hold ? r.tF + r.hold * 60e3 : null) ?? r.tW ?? r.tS }));
}
// nến quanh 1 lệnh: futures (khoảng thời gian) → futures (chỉ mốc cuối – khoảng quá dài / mã đổi giờ niêm yết) → spot. Trước: chỉ 1 lần futures, hỏng là "Không lấy được nến"
async function trKl(env, sym, tf, st, en, lim) {
  const U = [];
  for (const b of env === "demo" ? ["https://demo-fapi.binance.com", "https://fapi.binance.com"] : ["https://fapi.binance.com"]) U.push(`${b}/fapi/v1/klines?symbol=${sym}USDT&interval=${tf}&startTime=${Math.floor(st)}&endTime=${Math.floor(en)}&limit=${lim}`);
  U.push(`https://fapi.binance.com/fapi/v1/klines?symbol=${sym}USDT&interval=${tf}&endTime=${Math.floor(en)}&limit=${Math.min(lim, 1000)}`, `https://api.binance.com/api/v3/klines?symbol=${sym}USDT&interval=${tf}&startTime=${Math.floor(st)}&endTime=${Math.floor(en)}&limit=${Math.min(lim, 1000)}`);
  for (const u of U) { try { const q = await fetch(u); if (!q.ok) continue; const J = await q.json(); if (Array.isArray(J) && J.length) return J; } catch (e) { /* thử nguồn kế */ } }
  return null;
}
function tPick(R, ms) {      // lệnh gần mốc nhất: mốc nằm trong [bắt đầu − 3 phút, kết thúc + 15 phút] → khoảng cách 0
  // mốc TRÙNG một thời điểm của lệnh (giờ đóng / khớp / sốc, lệch ≤ 3 giây) → chọn đúng lệnh đó. Trước: nhiều lệnh cùng coin gần nhau thì lấy nhầm lệnh trước
  //   (vd bấm ▶ lệnh AKE lỗ lại mở clip lệnh AKE lời đóng vài phút trước đó)
  { let ex = null, ed = 3001; for (const r of R) for (const t of [r.tX, r.tF, r.tS]) if (isNum(t) && Math.abs(t - ms) < ed) { ed = Math.abs(t - ms); ex = r; } if (ex) return ex; }
  let best = null, bd = Infinity;
  for (const r of R) { const a = (r.t0 ?? 0) - 3 * 60e3, b = (r.t1 ?? r.t0 ?? 0) + 15 * 60e3, d = ms >= a && ms <= b ? 0 : Math.min(Math.abs(ms - a), Math.abs(ms - b)); const w = d + (r.src === "led" ? 1 : 0); if (w < bd) { bd = w; best = r; } }
  return bd < 36 * 3600e3 ? best : null;
}
async function viewTrade(env, sym, ms) { const H0 = location.hash;
  env = TENV[env] ? env : "live"; sym = String(sym || "").toUpperCase().replace(/USDT$/, ""); ms = +ms || Date.now();
  const [rs, rq, rl] = await Promise.all([Store.get("scalpstate"), Store.get("scalp"), Store.get("scalpledger").catch(() => ({ data: null })), coins().catch(() => null)]);
  const X = rs.data || {}, C = { ...SCALP_DEF, ...scMig(rq.data) }, LG = rl.data || null;
  const ALLR = tRecs(X, LG, C, env, sym), r = tPick(ALLR, ms), E = TENV[env];
  const back = `<a href="#/bot/scalp" data-sctab-go="ord" class="btn sm">← ${bi("Lệnh của bot", "Bot trades")}</a>`;
  const head = (st) => `<div class="ph"><h1>${esc(sym)} ${r ? `<span class="${r.side > 0 ? "up" : "down"}">${r.side > 0 ? "Long" : "Short"}</span>` : ""}</h1><span class="meta"><span class="sc-acc ${env}">${E[0]} ${E[1]}</span> ${grpTag(sym)} ${st || ""}</span><a class="btn sm tr-cb" href="#/c/${enc(sym)}">${miH("coins", "mi")}<span>${bi(`Trang coin ${esc(sym)}`, `${esc(sym)} coin page`)}</span></a></div>`;
  if (!r) { { if (rStale(H0)) return; } app().innerHTML = head("") + panel(bi("Không tìm thấy lệnh", "Trade not found"), `<p class="muted">${bi(`Không còn dữ liệu lệnh ${esc(sym)} quanh ${dt(new Date(ms).toISOString())} trên ${E[1]} (lệnh cũ có thể đã ra khỏi bộ nhớ trực tiếp).`, "No trade data around that time.")}</p><p>${back} <a class="btn sm" href="#/bot/journal/${env}">${bi("Sổ lệnh →", "Trade book →")}</a></p>`); return; }
  const NM = { man: bi("Lệnh tay", "Manual trade"), hook: bi("Bắt râu sập", "Wick Catcher"), sec: bi("Lướt giây", "Scalp"), pump: bi("Short coin vừa bơm", "Pumped-coin short"), list: bi("Short coin mới niêm yết", "New-listing short"), ou: "Cặp coin O-U", rsi2: "RSI(2) Connors", fund: "Funding âm → Long", orb: "ORB + NR7", vwap: "VWAP ± σ", liq: "Thác thanh lý" };
  const ST = { wait: ["⏳ " + bi("Chờ khớp", "Waiting to fill"), "warn"], open: ["● " + bi("Đang giữ", "Open"), "buy"], closed: [(r.pnl ?? 0) >= 0 ? bi("Đã đóng · lời", "Closed · win") : bi("Đã đóng · lỗ", "Closed · loss"), (r.pnl ?? 0) >= 0 ? "buy" : "sell"], miss: ["✕ " + bi("Hụt – giá không tới", "Missed"), ""] }[r.status];
  const now = Date.now(), tm = (t) => (t ? new Date(t).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—");
  const fillsAvg = r.e || null, entLv = (r.lv || []).filter((l) => !l.mk), expX = r.tX ? null : r.tXe ?? (r.tF && r.hold ? r.tF + r.hold * 60e3 : null);
  const TFS = [["1m", 60], ["5m", 300], ["15m", 900], ["1h", 3600], ["4h", 14400]], tf0 = r.strat === "hook" || r.strat === "sec" ? "1m" : r.strat === "pump" || r.strat === "list" ? "1h" : "15m";
  const TF = TFS.some(([k]) => k === window.__tTf) ? window.__tTf : tf0;
  // ---- kế hoạch & kết quả
  const sd = r.side > 0, shk = r.R ? `${sd ? bi("sập", "dropped") : bi("vọt", "spiked")} ${nf(Math.abs(r.R) / 100, 1)}% ${bi("trong 1 phút", "in 1 minute")}${r.z ? ` · z ${nf(r.z, 1)}` : ""}` : "";
  const why = r.strat === "hook" ? bi(`${esc(sym)} ${shk} (thường là quét thanh lý). Bắt râu sập: đặt lệnh chờ ${sd ? "MUA" : "BÁN"} ngược chiều, sâu thêm so với giá sau cú sốc, đón giá hồi lại.`, `${esc(sym)} ${shk}. Wick Catcher: resting ${sd ? "buy" : "sell"} orders against the move, catching the snap-back.`)
    : r.strat === "pump" || r.strat === "list" ? `${NM[r.strat]}${r.why0 ? ` · ${esc(r.why0)}` : ""} – ${bi("bán khống x1, không cắt lỗ, giữ tối đa 7 ngày (coin vừa bơm thường xả lại).", "short x1, no stop, hold up to 7 days.")}`
    : r.strat === "sec" ? bi("Lướt giây: tín hiệu sổ lệnh / dòng tiền giây, vào khi lợi thế kỳ vọng lớn hơn phí.", "Order-book scalp.")
    : r.strat === "man" ? bi("Lệnh tay – anh tự vào lệnh trên Binance (hoặc chép từ bot), bot chỉ theo dõi và ghi sổ.", "Manual trade – opened by you; the bot tracks and books it.") : `${esc(r.name || NM[r.strat] || r.strat)}${r.why0 ? ` · ${esc(r.why0)}` : ""}`;
  const lvTxt = entLv.length ? entLv.map((l, i) => `<li><span>${bi("Mức", "Level")} ${i + 1}${l.d ? ` · ${nf(l.d, 2)}×` : ""}</span><b>${px(l.px)}</b><small class="${l.st === "f" ? "up" : l.st === "x" ? "faint" : "warn"}">${{ f: bi("đã khớp", "filled"), x: bi("đã huỷ / không tới", "cancelled"), w: bi("đang chờ", "waiting"), m: "" }[l.st] || ""}</small></li>`).join("") : "";
  const holdTxt = r.hold ? `${bi("giữ", "hold")} ${nf(r.hold, 0)} ${bi("phút", "min")}${r.strat === "hook" && C.hk_tra && (r.side > 0 || C.hk_sTr) ? bi(` · lời ≥ ${nf(C.hk_tra, 0)} bps thì cắt lỗ đuổi (trả lại ${nf(C.hk_trg, 0)} bps là đóng)`, ` · trailing stop after +${nf(C.hk_tra, 0)} bps`) : ""}` : "";
  const res = r.status === "closed" ? `<li><span>${bi("Giá ra", "Exit")}</span><b>${px(r.x)}</b><small>${tm(r.tX)} · ${esc(JWHY[r.why] || r.why || "")}</small></li><li><span>${bi("Lời/lỗ", "P/L")}</span><b class="${cls(r.pnl)}">${j$(r.pnl || 0)}</b><small>${isNum(r.net) ? pctB(r.net) : ""}${r.tot > 0 ? ` · ${nf(r.pnl / r.tot * 100, 2)}% ${bi("tổng tài sản", "of assets")}` : ""}${r.fee ? ` · ${bi("phí", "fee")} ${usd2(r.fee)}` : ""}</small></li>`
    : r.status === "miss" ? `<li><span>${bi("Kết quả", "Result")}</span><b>${r.what === "nofill" ? bi(`thiếu ${nf(r.gap, 2)}%`, `short by ${nf(r.gap, 2)}%`) : bi("bỏ qua", "skipped")}</b><small>${r.what === "nofill" ? `${bi("giá xa nhất", "furthest")} ${px(r.reach)}` : esc(r.why || "")} · ${bi("tự huỷ, không mất phí", "auto-cancelled, no fee")}</small></li>`
    : isNum(r.upnl) ? `<li><span>${bi("Tạm tính", "Unrealized")}</span><b class="${cls(r.upnl)}">${j$(r.upnl)}</b><small></small></li>` : "";
  const plan = `<ul class="tr-pl">
      <li><span>${bi("Phương pháp", "Method")}</span><b>${esc(NM[r.strat] || r.name || r.strat)}</b><small>${E[1]}</small></li>
      ${r.tS ? `<li><span>${bi("Cú sốc", "Shock")}</span><b>${tm(r.tS)}</b><small>${r.c0 ? `${bi("giá sau sốc", "post-shock")} ${px(r.c0)}` : ""}${shk ? ` · ${shk}` : ""}</small></li>` : ""}
      ${lvTxt ? `<li class="tr-lv"><span>${bi("Giá định vào", "Planned entry")}</span><ol>${lvTxt}</ol>${r.tW ? `<small>${bi("chờ khớp tới", "waits until")} ${tm(r.tW)}${r.tW > now && r.status === "wait" ? ` · ${bi("còn", "in")} ${Math.max(1, Math.round((r.tW - now) / 60e3))} ${bi("phút", "min")}` : ""}</small>` : ""}</li>` : ""}
      ${r.tF ? `<li><span>${bi("Vào lệnh", "Entered")}</span><b>${px(fillsAvg)}</b><small>${tm(r.tF)}${r.q ? ` · KL ${qty(r.q)} · ${bi("giá trị", "size")} ${usd2((r.N || r.q * (fillsAvg || 0)))}` : r.N ? ` · ${bi("giá trị", "size")} ${usd2(r.N)}` : ""}</small></li>` : ""}
      <li><span>${bi("Kế hoạch ra", "Exit plan")}</span><b>${expX ? `${bi("dự kiến", "expected")} ${tm(expX)}` : r.tX ? bi("đã ra", "exited") : r.status === "wait" ? bi("khi khớp", "after fill") : "—"}</b><small>${holdTxt}${r.stop ? ` · ${bi("cắt lỗ", "stop")} ${px(r.stop)}${r.stopKind === "soft" ? bi(" (dự phòng)", " (soft)") : ""}` : r.strat === "pump" || r.strat === "list" ? ` · ${bi("không cắt lỗ, giá ×2 = mất trắng", "no stop")}` : ""}${r.tp ? ` · ${bi("chốt lời", "target")} ${px(r.tp)}` : ""}</small></li>
      ${res}</ul>`;
  // ---- nhật ký từng bước (sự kiện bot + tài khoản có tên coin, trong khoảng lệnh)
  const a0 = (r.t0 || ms) - 10 * 60e3, a1 = Math.max(r.t1 || 0, r.t0 || 0, ms) + 15 * 60e3, inR = (t) => { const v = Date.parse(String(t) + (/Z$/.test(String(t)) ? "" : "Z")); return v >= a0 && v <= a1; };
  const LOGS = [...(env === "paper" ? (X.log || []) : (X.live?.log || []))].filter((l) => l?.m && new RegExp(`(^|[^A-Z0-9])${sym}([^A-Z0-9]|$)`).test(l.m) && inR(l.t)).sort((a, b) => (a.t < b.t ? -1 : 1)).slice(-30);
  const logP = LOGS.length ? panel(bi("Nhật ký lệnh", "Trade log"), `<ul class="bot-rl tr-log">${LOGS.map((l) => `<li><small class="faint">${hms(l.t)}</small> ${esc(l.m)}</li>`).join("")}</ul>`, `${LOGS.length}`) : "";
  // ---- các lệnh khác cùng coin
  const others = ALLR.filter((x) => x !== r && x.t0).sort((a, b) => b.t0 - a.t0).slice(0, 8);
  const othP = others.length ? panel(bi(`Lệnh ${sym} khác`, `Other ${sym} trades`), `<div class="tr-oth">${others.map((x) => `<a href="#/t/${env}/${enc(sym)}/${x.t0}" class="tr-o"><small class="faint">${tm(x.t0)}</small><span class="${x.side > 0 ? "up" : "down"}">${x.side > 0 ? "Long" : "Short"}</span><span>${esc(NM[x.strat] || x.strat)}</span>${x.status === "closed" ? `<b class="${cls(x.pnl)}">${j$(x.pnl || 0)}</b>` : `<small>${{ wait: bi("chờ khớp", "waiting"), open: bi("đang giữ", "open"), miss: bi("hụt", "missed") }[x.status]}</small>`}</a>`).join("")}</div>`) : "";
  // ================= 🧾 TRANG LỆNH – REVAMP 10/12/2026 =================
  //   đầu trang: COIN · Long/Short · tài khoản · phương pháp · trạng thái · LỜI/LỖ to · ô số (vào / ra / giá bây giờ TRỰC TIẾP / sau khi ra giá đi đâu / phí)
  //   🔁 VÀO LẠI ngay trên trang: Long / Short ngay (bảng xác nhận) · lệnh chờ ở giá vào cũ / mức chờ / −1…3% · chuột phải biểu đồ = giá bất kỳ
  //   biểu đồ: lịch sử lệnh + nối TIẾP tới hiện tại, cập nhật trực tiếp vài giây/lần, KHÔNG nhảy về chỗ cũ khi đang xem (chỉ vẽ thêm nến)
  const sd0 = r.side > 0 ? 1 : -1, liveAcc = env === "live" || env === "demo", eRef = fillsAvg || r.e || null;
  const held = r.tF ? ((r.tX || (r.status === "open" ? now : r.tF)) - r.tF) / 1000 : null;
  const plv = r.status === "closed" ? r.pnl : r.upnl, plp = r.status === "closed" && isNum(r.net) ? r.net : null;
  const tile = (k, v, sub, id = "") => `<div class="trk"${id ? ` id="${id}"` : ""}><small>${k}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ""}</div>`;
  const hero = `<section class="panel tr-hero">
    <div class="trh-top"><span class="nh-av trh-av" style="--h:${ntHue(sym)}" aria-hidden="true"><b>${esc(sym.replace(/^1000+/, "").slice(0, sym.length > 4 ? 3 : 4))}</b></span>
      <div class="trh-t"><div class="trh-1"><b class="trh-sym">${esc(sym)}</b><span class="nh-sd ${sd0 > 0 ? "up" : "down"}">${sd0 > 0 ? "Long" : "Short"}</span><span class="sc-acc ${env}">${E[0]} ${E[1]}</span>${grpTag(sym)}<span class="nh-st">${esc(NM[r.strat] || r.name || r.strat || "")}</span></div>
        <div class="trh-2"><span class="pill ${ST[1]}">${ST[0]}</span>${r.status === "closed" && r.why ? `<span>${esc(JWHY[r.why] || r.why)}</span>` : ""}${isNum(held) && held > 0 ? `<span>${bi("giữ", "held")} ${jHold(held)}</span>` : ""}${r.tF ? `<span class="faint">${tm(r.tF)}</span>` : ""}</div></div>
      <div class="trh-pl">${isNum(plv) ? `<b class="${cls(plv)}">${j$(plv)}</b><small>${isNum(plp) ? pctB(plp) : ""}${r.tot > 0 && isNum(plv) ? ` · ${nf(plv / r.tot * 100, 2)}% ${bi("tài sản", "of assets")}` : ""}${r.status !== "closed" ? ` · ${bi("tạm tính", "unrealized")}` : ""}</small>` : ""}</div>
      <a class="btn sm tr-cb" href="#/c/${enc(sym)}">${miH("coins", "mi")}<span>${bi(`Trang coin ${esc(sym)}`, `${esc(sym)} coin page`)}</span></a></div>
    <div class="trh-k">${tile(bi("Giá vào", "Entry"), eRef ? px(eRef) : "—", r.q ? `${qty(r.q)} · ${usd2(r.N || r.q * (eRef || 0))}` : r.N ? usd2(r.N) : "")}
      ${r.status === "closed" ? tile(bi("Giá ra", "Exit"), px(r.x), eRef && r.x ? `<span class="${cls(sd0 * (r.x / eRef - 1))}">${sd0 * (r.x / eRef - 1) >= 0 ? "+" : "−"}${nf(Math.abs(r.x / eRef - 1) * 100, 2)}%</span> ${bi("theo hướng lệnh", "in trade direction")}` : "") : tile(bi("Dự kiến ra", "Expected exit"), expX ? tm(expX) : "—", expX > now ? `${bi("còn", "in")} ${jHold((expX - now) / 1000)}` : "")}
      ${tile(bi("Giá bây giờ", "Price now"), `<span id="trNow">—</span>`, `<span id="trNowD">${bi("đang lấy giá…", "loading…")}</span>`, "trNowT")}
      ${r.status === "closed" ? tile(bi("Sau khi ra, giá đã đi", "After exit, price went"), `<span id="trAft">—</span>`, `<span id="trAft2"></span>`) : r.stop ? tile(bi("Cắt lỗ", "Stop"), `<span class="down">${px(r.stop)}</span>`, eRef ? `${bi("cách giá vào", "from entry")} ${nf(Math.abs(r.stop / eRef - 1) * 100, 2)}%` : "") : ""}
      ${r.fee || r.fund ? tile(bi("Phí · funding", "Fees · funding"), `<span class="down">${j$(-(r.fee || 0))}</span>`, r.fund ? `funding ${j$(r.fund)}` : "") : ""}</div>
  </section>`;
  const reP = liveAcc ? `<section class="panel tr-re" aria-label="${bi("Vào lại", "Re-enter")}"><div class="tre-h"><h2>🔁 ${bi(`Vào lại ${esc(sym)}`, `Re-enter ${esc(sym)}`)}</h2><small>${bi("mọi lệnh đều qua bảng xác nhận", "every order goes through a confirmation")} · ${E[1]}</small></div>
    <div class="tre-row"><span class="tre-l">${bi("Vào ngay", "Now")}<small>${bi("lệnh thị trường", "market order")}</small></span><div class="tre-bs">
      <button type="button" class="btn tre-b up${sd0 > 0 ? " same" : ""}" data-tre="1">${bi("Long ngay", "Long now")}</button><button type="button" class="btn tre-b down${sd0 < 0 ? " same" : ""}" data-tre="-1">${bi("Short ngay", "Short now")}</button></div></div>
    <div class="tre-row tre-pend"><span class="tre-l">${bi("Lệnh chờ", "Pending order")}<small>${bi("đặt sẵn trên Binance, khớp khi giá tới", "rests on Binance until the price comes")}</small></span><div class="tre-bs"><div class="bseg tre-sd" role="group" aria-label="${bi("Chiều lệnh chờ", "Side")}"><button type="button" data-trsd="1" class="${sd0 > 0 ? "on" : ""}">Long</button><button type="button" data-trsd="-1" class="${sd0 < 0 ? "on" : ""}">Short</button></div>
      <label class="tre-cu"><span>${bi("Tự nhập", "Custom")}</span><input type="number" step="any" inputmode="decimal" id="trPct" placeholder="${bi("vd −4", "e.g. −4")}" aria-label="${bi("% so với giá bây giờ (âm = giảm)", "% vs now (negative = lower)")}"><em>%</em><button type="button" class="btn sm" data-trpct>${bi("Đặt…", "Set…")}</button></label></div></div>
    <div id="trLo"><p class="faint tre-n">${bi("đang lấy giá…", "loading…")}</p></div>
    <p class="tre-n">${bi("Giá khác: chuột phải (giữ lâu trên điện thoại) vào biểu đồ đúng mức giá → Long / Short khi giá về. Bảng xác nhận có sẵn cắt lỗ %, đóng khi lời %, tự đóng sau x giờ.", "Other price: right-click (long-press on phone) the chart. The confirmation sheet has stop %, take-profit %, auto-close presets.")}</p></section>` : "";
  { if (rStale(H0)) return; } app().innerHTML = `${hero}${reP}
    <section class="panel tr-ch"><div class="tr-tb">${r.tS || r.tF ? `<button type="button" class="btn sm primary tr-clipb" data-trclip>▶ ${bi("Clip xem lại lệnh", "Replay clip")}</button>` : ""}<div class="tr-tfs bseg" role="tablist">${TFS.map(([k]) => `<button type="button" data-ttf="${k}" class="${k === TF ? "on" : ""}">${k}${k === tf0 ? " ★" : ""}</button>`).join("")}</div>
      <span class="tr-live" id="trLive" title="${bi("Nến cập nhật trực tiếp vài giây/lần", "Candles update live every few seconds")}"><i></i>${bi("Trực tiếp", "Live")}</span>
      <div class="tr-nav"><button type="button" class="btn sm" data-trfit>${bi("Về lúc vào lệnh", "Trade window")}</button><button type="button" class="btn sm" data-trrt>${bi("Tới hiện tại", "Latest")}</button></div>
      <span class="tr-lg"><i class="l-lv"></i>${bi("mức chờ", "levels")}<i class="l-e"></i>${bi("giá vào", "entry")}<i class="l-sl"></i>${bi("cắt lỗ", "stop")}<i class="l-x"></i>${bi("giá ra", "exit")}</span></div>
      <div id="trChart" class="tr-cv"><p class="faint" style="padding:12px">${bi("Đang lấy nến từ Binance…", "Loading candles…")}</p></div></section>
    <div class="g g2w"><div>${panel(bi("Lý do & kế hoạch", "Why & plan"), `<p class="tr-why">${why}</p>${plan}`)}</div><div>${logP}${othP}</div></div>
    <p class="tr-foot">${back} <a class="btn sm" href="#/bot/journal/${env}">${bi("Sổ lệnh →", "Trade book →")}</a></p>`;
  $$("[data-sctab-go]").forEach((a) => (a.onclick = () => { window.__scEnv = env === "paper" ? "paper" : "live"; lsSet("scenv", window.__scEnv); window.__scTab = "ord"; lsSet("sctab", "ord"); }));
  $("[data-trclip]")?.addEventListener("click", () => trClip(r, env, sym));
  if (window.__tClip) { window.__tClip = 0; setTimeout(() => trClip(r, env, sym), 50); }
  $$("[data-ttf]").forEach((b) => (b.onclick = () => { window.__tTf = b.dataset.ttf; $$("[data-ttf]").forEach((x) => x.classList.toggle("on", x === b)); window.__trVR = null; tChart(); }));
  $$("[data-tre]").forEach((b) => (b.onclick = () => trReSheet(sym, +b.dataset.tre, env, { N: r.N || (r.q && eRef ? r.q * eRef : 0) })));
  $$("[data-trsd]").forEach((b) => (b.onclick = () => { SD = +b.dataset.trsd; $$("[data-trsd]").forEach((x) => x.classList.toggle("on", x === b)); loDraw(1); }));
  const trPct = () => { const v = parseFloat(String($("#trPct")?.value || "").replace(",", ".").replace("−", "-")); if (!isNum(v) || !v || Math.abs(v) > 50) { toast(bi("Nhập % so với giá bây giờ, vd −4 (giảm 4%) hoặc 2,5 (tăng 2,5%)", "Enter % vs now, e.g. −4 or 2.5"), { type: "warn" }); return; } if (!(LAST > 0)) { toast(bi("Chưa có giá – chờ vài giây", "No price yet")); return; } pxOrderSheet({ base: sym, sd: SD, px: pxRound(LAST * (1 + v / 100), LAST), cur: LAST }); };
  $("[data-trpct]")?.addEventListener("click", trPct); $("#trPct")?.addEventListener("keydown", (e) => { if (e.key === "Enter") trPct(); });
  // ---- giá bây giờ + lệnh chờ gợi ý (cập nhật cùng nhịp nến trực tiếp)
  let LAST = null, LOK = "";
  const nowUpd = (m) => { if (!(m > 0)) return; LAST = m; const ref = r.status === "closed" ? r.x : eRef, d = ref ? m / ref - 1 : null;
    setT($("#trNow"), px(m)); const nd = $("#trNowD"); if (nd && isNum(d)) { const hh = sd0 * (m / (eRef || m) - 1); nd.className = ""; nd.innerHTML = `<b class="${cls(sd0 * d)}">${d >= 0 ? "+" : "−"}${nf(Math.abs(d) * 100, 2)}%</b> ${r.status === "closed" ? bi("so với lúc ra", "vs exit") : bi("so với giá vào", "vs entry")}${r.status === "closed" ? ` · ${bi("nếu còn giữ", "if still held")} <b class="${cls(hh)}">${hh >= 0 ? "+" : "−"}${nf(Math.abs(hh) * 100, 1)}%</b>` : ""}`; }
    loDraw(); };
  // ---- lệnh chờ gợi ý: chọn chiều Long / Short → giá giảm x% · tăng x% · mốc lệnh cũ · tự nhập (giá chạy là cập nhật theo)
  let SD = sd0;
  const loDraw = (force) => { const m = LAST, lo = $("#trLo"); if (!lo || !(m > 0)) return; const key = px(m) + "|" + SD; if (key === LOK && !force) return; LOK = key;
    const L = SD > 0 ? "Long" : "Short", kind = (p) => (SD > 0 ? p <= m : p >= m);
    const chip = (p, h, sub) => `<button type="button" class="btn sm tre-c" data-trlo="${p}" title="${kind(p) ? bi("lệnh giới hạn – khớp khi giá về đúng mức", "limit – fills at this price or better") : bi("lệnh dừng – vào khi giá chạm (theo đà)", "stop entry – on touch")}"><b>${h}</b><small>${sub}</small></button>`;
    const row = (t, sub, inner) => (inner ? `<div class="tre-row"><span class="tre-l">${t}<small>${sub}</small></span><div class="tre-bs">${inner}</div></div>` : "");
    const P = [1, 2, 3, 5, 8, 10], dn = P.map((k) => chip(m * (1 - k / 100), `−${k}%`, px(m * (1 - k / 100)))).join(""), up = P.map((k) => chip(m * (1 + k / 100), `+${k}%`, px(m * (1 + k / 100)))).join("");
    const C = []; const add = (p, t) => { if (!(p > 0)) return; const dd = (p / m - 1) * 100; if (Math.abs(dd) < 0.15 || Math.abs(dd) > 25 || C.some((c) => Math.abs(c.p / p - 1) < 0.002)) return; C.push({ p, t, dd }); };
    if (eRef) add(eRef, bi("giá vào cũ", "old entry")); if (r.status === "closed" && r.x) add(r.x, bi("giá ra", "exit"));
    entLv.forEach((l, i) => add(l.px, `${bi("mức", "level")} ${i + 1}`)); C.sort((a, b) => Math.abs(a.dd) - Math.abs(b.dd));
    const ol = C.slice(0, 5).map((c) => chip(c.p, esc(c.t), `${px(c.p)} · ${c.dd >= 0 ? "+" : "−"}${nf(Math.abs(c.dd), 1)}%`)).join("");
    const dnS = SD > 0 ? bi("chờ mua rẻ hơn · giới hạn", "buy the dip · limit") : bi("thủng xuống thì Short · dừng", "breakdown · stop"), upS = SD > 0 ? bi("vượt lên thì Long · dừng", "breakout · stop") : bi("chờ hồi lên bán · giới hạn", "sell the bounce · limit");
    const rDn = row(`${L} ${bi("khi giá giảm", "if price drops")}`, dnS, dn), rUp = row(`${L} ${bi("khi giá tăng", "if price rises")}`, upS, up);
    lo.innerHTML = `<div class="tre-k ${SD > 0 ? "k-up" : "k-dn"}">${SD > 0 ? rDn + rUp : rUp + rDn}${row(`${L} ${bi("ở mốc lệnh cũ", "at old levels")}`, bi("giá vào · giá ra · mức chờ", "entry · exit · levels"), ol)}</div>`;
    lo.querySelectorAll("[data-trlo]").forEach((x) => (x.onclick = () => pxOrderSheet({ base: sym, sd: SD, px: +x.dataset.trlo, cur: LAST })));
  };
  // ---- biểu đồ: lịch sử lệnh + nối TIẾP tới hiện tại (trực tiếp) – nến Binance futures, giờ máy anh
  const tChart = async () => {
    const tf = window.__tTf && TFS.some(([k]) => k === window.__tTf) ? window.__tTf : tf0, sec = TFS.find(([k]) => k === tf)[1], el = $("#trChart"); if (!el) return;
    const tA = r.t0 || ms, tB = Math.max(r.t1 || 0, expX || 0, r.tW || 0, tA), pre = 60 * sec * 1000;
    // khoảng lệnh + tới hiện tại; quá dài (lệnh cũ, khung nhỏ) → lấy 2 đoạn: quanh lệnh & gần đây, ghép lại (biểu đồ tự nối)
    let K = null; const span = (now - (tA - pre)) / (sec * 1000);
    if (span <= 1450) K = await trKl(env, sym, tf, tA - pre, now, 1500);
    else { const [A, B] = await Promise.all([trKl(env, sym, tf, tA - pre, Math.min(now, tB + 400 * sec * 1000), 1000), trKl(env, sym, tf, now - 500 * sec * 1000, now, 500)]);
      const mp = new Map(); for (const k of [...(A || []), ...(B || [])]) mp.set(+k[0], k); K = mp.size ? [...mp.values()].sort((x, y) => x[0] - y[0]) : null; }
    if (!$("#trChart")) return;
    if (!K) { el.innerHTML = `<p class="faint" style="padding:12px">${bi(`Không lấy được nến ${esc(sym)} từ Binance (futures lẫn spot) – mã có thể đã đổi tên hoặc bị huỷ niêm yết.`, "Couldn't load candles.")}</p>`; return; }
    el.innerHTML = ""; const off = -new Date().getTimezoneOffset() * 60, tt = (msv) => Math.floor(msv / 1000 / sec) * sec + off;
    chartDrop(window.__trC); clearInterval(window.__trLv);
    const c = mkChart(el, { height: el.clientHeight || 420 }); window.__trC = c; const dec = pdec(+K[K.length - 1][4]);
    const cs = c.addCandlestickSeries({ upColor: css("--up"), downColor: css("--down"), borderVisible: false, wickUpColor: css("--up"), wickDownColor: css("--down"), priceFormat: { type: "price", precision: dec, minMove: 10 ** -dec } });
    c.cs = cs;
    const bar = (k) => ({ time: tt(+k[0]), open: +k[1], high: +k[2], low: +k[3], close: +k[4] });
    const data = K.map(bar); cs.setData(data);
    const PL = [], TL = [], L = (price, color, title, style = 2, w = 1) => { if (!(isNum(price) && price > 0)) return; PL.push(+price); TL.push({ price: +price, color, title }); cs.createPriceLine({ price: +price, color, lineWidth: w, lineStyle: style, axisLabelVisible: true, title: "" }); };
    entLv.forEach((l, i) => { if (l.st !== "x") L(l.px, l.st === "f" ? css("--brand") : css("--ink-3"), `${bi("mức", "lvl")} ${i + 1}`, 2); });
    if (r.c0) L(r.c0, css("--brass") || css("--warn"), bi("sau sốc", "post-shock"), 3);
    if (fillsAvg) L(fillsAvg, css("--brand"), bi("vào", "entry"), 0, 2);
    if (r.stop) L(r.stop, css("--down"), bi("cắt lỗ", "stop"), 2);
    if (r.tp) L(r.tp, css("--up"), bi("chốt lời", "target"), 2);
    if (r.x) L(r.x, (r.pnl ?? 0) >= 0 ? css("--up") : css("--down"), bi("ra", "exit"), 0, 2);
    try { pxTags(el, c, cs, TL, () => LAST || +K[K.length - 1][4]); } catch (e) { /* bỏ qua */ }
    const PLr = PL.filter((p) => !LAST || Math.abs(p / LAST - 1) < 0.4);      // mức quá xa giá hiện tại không kéo giãn trục (biểu đồ dài tới hôm nay)
    if (PLr.length) cs.applyOptions({ autoscaleInfoProvider: (orig) => { const o = orig(); if (!o?.priceRange) return o; const lo = Math.min(o.priceRange.minValue, ...PLr), hi = Math.max(o.priceRange.maxValue, ...PLr), pd = (hi - lo) * 0.04; return { ...o, priceRange: { minValue: lo - pd, maxValue: hi + pd } }; } });
    const M = [], up = r.side > 0;
    if (r.tS) M.push({ time: tt(r.tS), position: up ? "aboveBar" : "belowBar", color: css("--brass") || "#d9a441", shape: up ? "arrowDown" : "arrowUp", text: bi("sốc", "shock") });
    if (r.tF) M.push({ time: tt(r.tF), position: up ? "belowBar" : "aboveBar", color: css("--brand"), shape: up ? "arrowUp" : "arrowDown", text: bi("vào", "in") });
    if (r.tX) M.push({ time: tt(r.tX), position: up ? "aboveBar" : "belowBar", color: (r.pnl ?? 0) >= 0 ? css("--up") : css("--down"), shape: "circle", text: `${bi("ra", "out")} ${j$(r.pnl || 0)}` });
    else if (expX && expX > now) M.push({ time: tt(Math.min(expX, now)), position: "aboveBar", color: css("--ink-3"), shape: "square", text: bi("dự kiến ra", "exp. exit") });
    cs.setMarkers(M.filter((m) => isNum(m.time)).sort((a, b) => a.time - b.time));
    // sau khi ra: giá đã đi xa nhất bao nhiêu theo / ngược hướng lệnh (giúp quyết định vào lại)
    const aft = () => { if (r.status !== "closed" || !r.x || !r.tX) return; const A = data.filter((d) => d.time >= tt(r.tX) && isNum(d.high)); if (!A.length) return;
      const hi = Math.max(...A.map((d) => d.high)), lo = Math.min(...A.map((d) => d.low)), fav = sd0 > 0 ? hi / r.x - 1 : 1 - lo / r.x, adv = sd0 > 0 ? 1 - lo / r.x : hi / r.x - 1;
      setT($("#trAft"), `+${nf(fav * 100, 2)}% / −${nf(adv * 100, 2)}%`); setT($("#trAft2"), bi(`đi tiếp theo hướng lệnh tối đa ${nf(fav * 100, 1)}% · ngược ${nf(adv * 100, 1)}%`, `max ${nf(fav * 100, 1)}% further · ${nf(adv * 100, 1)}% against`)); };
    aft(); nowUpd(+K[K.length - 1][4]);
    const ts = c.timeScale(), VR = window.__trVR;
    const fit = () => ts.setVisibleRange({ from: tt(tA) - 40 * sec, to: Math.min(tt(Math.max(tB, now)) + 4 * sec, Math.max(tt(tB) + 60 * sec, tt(tA) + 120 * sec)) });
    if (VR && VR.k === `${sym}|${ms}|${tf}`) { try { ts.setVisibleRange(VR.r); } catch (e) { fit(); } } else fit();
    ts.subscribeVisibleTimeRangeChange((rg) => { if (rg) window.__trVR = { k: `${sym}|${ms}|${tf}`, r: rg }; });      // nhớ chỗ anh đang xem (vẽ lại / tự cập nhật không nhảy về)
    $("[data-trfit]") && ($("[data-trfit]").onclick = fit); $("[data-trrt]") && ($("[data-trrt]").onclick = () => ts.scrollToRealTime());
    try { chartPxMenu(el, c, () => ({ base: sym, man: null, side: r.status === "closed" ? 0 : r.side, e: eRef, fut: true })); } catch (e) { /* bỏ qua */ }
    // 🔴 trực tiếp: vài giây hỏi 2 nến cuối → cập nhật / nối nến mới, chỉ vẽ thêm (không đặt lại khung nhìn)
    const live = $("#trLive"); let fails = 0;
    const pull = async () => { if (!location.hash.startsWith("#/t/") || !el.isConnected || window.__trC !== c) { clearInterval(window.__trLv); return; } if (document.hidden) return;
      const J = await trKl(env, sym, tf, Date.now() - 3 * sec * 1000, Date.now() + sec * 1000, 3).catch(() => null);
      if (!J?.length) { if (++fails > 2) live?.classList.add("off"); return; } fails = 0; live?.classList.remove("off"); live?.classList.add("on");
      for (const k of J) { const b2 = bar(k); if (b2.time >= data[data.length - 1].time) { if (b2.time === data[data.length - 1].time) data[data.length - 1] = b2; else data.push(b2); try { cs.update(b2); } catch (e) { /* nến cũ hơn */ } } }
      nowUpd(+J[J.length - 1][4]); aft(); };
    window.__trLv = setInterval(pull, sec <= 300 ? 4000 : 10000);
  };
  tChart();
  // lệnh chưa xong: 20 giây đọc lại trạng thái – CHỈ vẽ lại khi lệnh đổi trạng thái (khớp / đóng); biểu đồ giữ đúng chỗ anh đang xem
  clearInterval(window.__trT);
  if (r.status === "wait" || r.status === "open") window.__trT = setInterval(async () => { if (!location.hash.startsWith("#/t/")) { clearInterval(window.__trT); return; } if (document.hidden || userBusy()) return;
    try { const [s2, q2, l2] = await Promise.all([Store.get("scalpstate"), Store.get("scalp"), Store.get("scalpledger").catch(() => ({ data: null }))]); const r2 = tPick(tRecs(s2.data || {}, l2.data || null, { ...SCALP_DEF, ...scMig(q2.data) }, env, sym), ms);
      if (r2 && (r2.status !== r.status || r2.tX !== r.tX)) { const y = scrollY; disposeCharts(); window.__trC = null; await viewTrade(env, sym, ms); scrollTo(0, y); } } catch (e) { /* thử lại lượt sau */ } }, 20000);
}
// 🔁 VÀO LẠI NGAY từ trang lệnh (Jason 10/12/2026: "muốn vào lại phải sang trang coin rồi thao tác, rất mất thời gian")
//   lệnh thị trường TIỀN THẬT / Demo qua bảng xác nhận: số tiền (½× / 1× / 2× lệnh cũ), đòn bẩy, cắt lỗ %, chốt lời R:R, tự đóng sau → máy chủ riêng vào lệnh (lệnh tay ✋)
async function trReSheet(sym, sd, env, o = {}) {
  const c0 = String(sym).replace(/USDT$/, ""), S = c0 + "USDT", R = await pxLV(), LV = R?.LV, real = (LV?.env || "live") === "live";
  if (!LV || !(LV.env === "live" || LV.env === "demo") || !R.C?.lv_on || (LV.env === "live" && !R.C?.lv_live_ok)) { toast(bi("Tài khoản Binance của bot chưa bật (Bot Phản Xạ → Thiết lập)", "The bot's Binance account isn't enabled"), { type: "warn" }); return; }
  const bot = new Set([...(LV.ev || []).map((e) => e.sym), ...(LV.swp?.open || []).map((p) => p.sym), ...(LV.qp?.open || []).flatMap((p) => p.legs.map((L) => L.sym))]);
  if (bot.has(S)) { toast(bi(`Bot đang giữ ${c0} – Binance gộp chung vị thế nên không vào lệnh tay ở đây`, `The bot holds ${c0}`), { type: "warn" }); return; }
  const P0 = (LV.man?.pos || []).find((x) => x.sym === S && x.amt);
  if (P0 && Math.sign(P0.amt) !== sd) { toast(bi(`Đang có ${c0} ${P0.amt > 0 ? "Long" : "Short"} – ngược chiều, lệnh mới sẽ đóng bớt vị thế đó`, `You hold ${c0} the other way`), { type: "warn" }); return; }
  const mk = () => SCL.px[c0 + ":F"] || +P0?.mk || 0; let m = mk();
  if (!(m > 0)) { try { const K = await trKl(env, c0, "1m", Date.now() - 180e3, Date.now(), 3); m = +K?.[K.length - 1]?.[4] || 0; } catch (e) { /* bỏ qua */ } }
  if (!(m > 0)) { toast(bi("Chưa lấy được giá – thử lại sau vài giây", "No price yet – retry"), { type: "warn" }); return; }
  const N0 = Math.max(6, o.N > 0 ? +(+o.N).toFixed(2) : Math.round(+lsGet("pxoUsd", 10) || 10)), st = { usd: N0, lev: P0 ? Math.round(P0.lev || 1) : +lsGet("pxoLev", 3) || 3, slp: +lsGet("pxoSl", 3), tp: tpInit(), eh: 0 };
  let FX = LV.man?.fx?.[S] || null;
  const slOf = () => (st.slp > 0 ? pxRound(m * (1 - sd * st.slp / 100), m) : 0), tpOf = () => tpPx(m, sd, st.slp, st.tp, m);
  const chips = (k, L, v) => `<div class="pxo-ch">${L.map(([x, t]) => `<button type="button" data-rec="${k}" data-v="${x}" class="${String(x) === String(v) ? "on" : ""}">${t}</button>`).join("")}</div>`;
  const sum = () => { const q = st.usd / m, sl = slOf(), tp = tpOf(), loss = sl ? q * Math.abs(m - sl) + st.usd * 0.001 : null, win = tp ? q * Math.abs(tp - m) - st.usd * 0.001 : null;
    return `<tr><td>${bi("Vào", "Entry")}<small>${bi("lệnh thị trường lúc máy chủ nhận", "market order")}</small></td><td>~<b>${px(m)}</b> · ~${nf(q, q >= 100 ? 0 : 2)} ${esc(c0)}</td></tr>
      <tr><td>${bi("Ký quỹ", "Margin")}<small>${P0 ? bi("gộp vào vị thế đang có – giữ đòn bẩy", "merges into the open position") : bi("cô lập", "isolated")} x${st.lev}</small></td><td><b>${usd2(st.usd / st.lev)}</b></td></tr>
      <tr><td>${bi("Cắt lỗ", "Stop")}</td><td>${sl ? `<b class="down">${px(sl)}</b> <small>−${usd2(loss)}${pctMg(-loss, st.usd / st.lev)}</small>` : `<span class="warn">${bi("không đặt – rủi ro tới giá thanh lý", "none – risk to liquidation")}</span>`}</td></tr>
      <tr><td>${bi("Chốt lời", "Target")}</td><td>${tp ? `<b class="up">${px(tp)}</b> <small>+${usd2(win)}${pctMg(win, st.usd / st.lev)}</small>` : `<span class="faint">${bi("không", "none")}</span>`}</td></tr>
      <tr><td>${bi("Tự đóng", "Auto-close")}</td><td>${st.eh ? `${bi("sau", "after")} ${st.eh} ${bi("giờ", "h")}` : `<span class="faint">${bi("không", "no")}</span>`}</td></tr>`; };
  const body = `<p class="pxo-h"><b>${esc(c0)}</b> <b class="${sd > 0 ? "up" : "down"}">${sd > 0 ? "Long" : "Short"}</b> ${bi("ngay", "now")} · ${bi("giá", "price")} ~<b>${px(m)}</b></p>
    ${P0 ? `<div class="mxw" style="margin:0 0 8px">ℹ️ ${bi(`Đang có ${c0} cùng chiều – Binance gộp lệnh mới vào vị thế đó (giá vào bình quân).`, `You already hold ${c0} this way – it merges.`)}</div>` : ""}
    <div class="cp-g"><label>${bi("Số tiền (USDT, giá trị lệnh)", "Amount (USDT notional)")}<input type="number" id="reUsd" min="6" step="1" value="${st.usd}" inputmode="decimal"></label>
      ${P0 ? "" : `<label>${bi("Đòn bẩy", "Leverage")}<input type="number" id="reLev" min="1" max="20" step="1" value="${st.lev}" inputmode="numeric"></label>`}</div>
    ${o.N > 0 ? chips("mul", [[0.5, `½× ${usd2(o.N / 2)}`], [1, `1× ${usd2(o.N)}`], [2, `2× ${usd2(o.N * 2)}`]], o.N >= 6 ? 1 : -1) + (o.N < 6 ? `<p class="faint" style="margin:4px 0 0;font-size:.75rem">${bi("Lệnh cũ dưới mức tối thiểu $6 của sàn – đã làm tròn lên $6", "Old size below the $6 minimum – rounded up")}</p>` : "") : ""}
    <p class="ext-g">${bi("Cắt lỗ cách giá vào", "Stop distance")}</p>${chips("slp", SL_CH(), st.slp)}
    <p class="ext-g">${bi("Đóng khi lời (giá đi có lợi)", "Take profit at")}</p>${chips("tp", TP_CH(), st.tp)}
    <p class="ext-g">${bi("Tự đóng sau", "Auto-close after")}</p>${chips("eh", [[0, bi("Không", "No")], [1, "1 giờ"], [4, "4 giờ"], [24, "1 ngày"], [72, "3 ngày"], [168, "7 ngày"]], st.eh)}
    <table class="mxe"><tbody id="reSum">${sum()}</tbody></table><div id="reFx"></div>
    <div class="mxw">⚠️ ${real ? bi("Lệnh TIỀN THẬT trên Binance, vào theo giá thị trường lúc máy chủ nhận (có thể lệch chút so với giá đang thấy).", "REAL-money market order on Binance.") : bi("Lệnh Binance Demo.", "Binance Demo order.")}</div>`;
  setTimeout(() => { const sh = document.getElementById("iosSheet"); if (!sh) return;
    const upd = () => { m = mk() || m; const t = sh.querySelector("#reSum"); if (t) t.innerHTML = sum(); const r = fxChk(FX, st.usd, m), w = sh.querySelector("#reFx"); if (w) w.innerHTML = fxHtml(r, FX, st.usd, c0); fxLock(sh, r);
      w?.querySelector("[data-fxmin]")?.addEventListener("click", (e) => { st.usd = +e.currentTarget.dataset.fxmin; const i = sh.querySelector("#reUsd"); if (i) i.value = st.usd; upd(); }); };
    sh.querySelector("#reUsd")?.addEventListener("input", (e) => { st.usd = +e.target.value || 0; sh.querySelectorAll('[data-rec="mul"]').forEach((x) => x.classList.remove("on")); upd(); });
    sh.querySelector("#reLev")?.addEventListener("input", (e) => { st.lev = Math.max(1, Math.min(20, Math.round(+e.target.value || 1))); upd(); });
    sh.querySelectorAll("[data-rec]").forEach((b) => (b.onclick = () => { const k = b.dataset.rec, v = +b.dataset.v; sh.querySelectorAll(`[data-rec="${k}"]`).forEach((x) => x.classList.toggle("on", x === b));
      if (k === "mul") { st.usd = Math.max(6, +(o.N * v).toFixed(2)); const i = sh.querySelector("#reUsd"); if (i) i.value = st.usd; } else st[k] = k === "tp" ? b.dataset.v : v; upd(); }));
    upd(); if (!FX) bnFx(S, LV).then((f) => { FX = f; if (document.getElementById("iosSheet") === sh) upd(); }); }, 0);
  const ok = await iosSheet({ title: bi(`🔁 Vào lại ${c0} ${sd > 0 ? "Long" : "Short"}`, `🔁 Re-enter ${c0} ${sd > 0 ? "Long" : "Short"}`), body, ok: real ? bi(`Vào ${sd > 0 ? "Long" : "Short"} TIỀN THẬT`, `Enter ${sd > 0 ? "Long" : "Short"} REAL`) : bi(`Vào ${sd > 0 ? "Long" : "Short"} (Demo)`, `Enter ${sd > 0 ? "Long" : "Short"} (Demo)`), danger: real });
  if (!ok) return;
  if (!(st.usd >= 5)) { toast(bi("Số tiền tối thiểu khoảng 5–6 USDT (mức nhỏ nhất của sàn)", "Minimum about 5–6 USDT"), { type: "warn" }); return; }
  { const r = fxChk(FX, st.usd, m); if (r) { toast(bi(`Chưa đủ 1 lệnh: cần ít nhất ${usd2(r.need)} – chưa gửi`, `Below the exchange minimum: at least ${usd2(r.need)}`), { type: "warn", ms: 8000 }); return; } }
  if (!P0) lsSet("pxoLev", st.lev); lsSet("pxoSl", st.slp); lsSet("pxoTp", st.tp);
  const exp = st.eh ? Date.now() + st.eh * 3600e3 : 0;
  await scCmd("close", `mcp:${S}:${sd}:${+st.usd.toFixed(2)}:${st.lev}:${slOf()}:${tpOf()}:${Math.round(exp)}:re`, new Date().toISOString());
  toast(bi(`Đã gửi – máy chủ vào ${sd > 0 ? "Long" : "Short"} ${c0} ~${usd2(st.usd)} trong vài giây (thẻ ✋ lệnh tay)`, `Sent – the server enters within seconds`));
}
// ================================================================ XEM NHANH 1 thông báo lệnh bot: bấm vào là thấy ngay lệnh đó ra sao (biểu đồ nhỏ có mốc vào/ra + số chính),
// khỏi phải mở cả trang chi tiết. Dùng chung dữ liệu với trang lệnh (#/t/…).
async function tPeek(env, sym, ms, box) {
  env = TENV[env] ? env : "live"; sym = String(sym || "").toUpperCase().replace(/USDT$/, ""); ms = +ms || Date.now();
  const [rs, rq, rl] = await Promise.all([Store.get("scalpstate"), Store.get("scalp"), Store.get("scalpledger").catch(() => ({ data: null }))]);
  const X = rs.data || {}, C = { ...SCALP_DEF, ...scMig(rq.data) }, r = tPick(tRecs(X, rl.data || null, C, env, sym), ms);
  if (!r) { box.innerHTML = `<p class="faint">${bi("Lệnh này không còn trong bộ nhớ trực tiếp – mở chi tiết để xem sổ lệnh.", "This trade is no longer in live memory – open details for the ledger.")}</p>`; return null; }
  const now = Date.now(), tm = (t) => (t ? new Date(t).toLocaleString(LOC, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const expX = r.tX ? null : r.tXe ?? (r.tF && r.hold ? r.tF + r.hold * 60e3 : null), held = r.tF ? ((r.tX || now) - r.tF) / 1000 : null, N = r.N || (r.q && r.e ? r.q * r.e : null);
  const ST = { wait: ["⏳ " + bi("Đang chờ khớp", "Waiting to fill"), "warn"], open: ["● " + bi("Đang giữ", "Open"), "buy"], closed: [(r.pnl ?? 0) >= 0 ? bi("Đã đóng · lời", "Closed · win") : bi("Đã đóng · lỗ", "Closed · loss"), (r.pnl ?? 0) >= 0 ? "buy" : "sell"], miss: ["✕ " + bi("Không khớp", "Not filled"), "faint"] }[r.status] || ["", ""];
  const big = r.status === "closed" ? `<b class="tpk-pl ${cls(r.pnl)}">${j$(r.pnl || 0)}</b>${isNum(r.net) ? `<small class="${cls(r.net)}">${pctB(r.net)}</small>` : ""}` : isNum(r.upnl) ? `<b class="tpk-pl ${cls(r.upnl)}">${j$(r.upnl)}</b><small>${bi("tạm tính", "unrealized")}</small>` : "";
  const lv = (r.lv || []).filter((l) => !l.mk);
  const F = [
    r.tF ? [bi("Vào", "Entry"), `<b>${px(r.e)}</b>`, tm(r.tF)] : lv.length ? [bi("Chờ ở", "Resting at"), `<b>${lv.map((l) => px(l.px)).join(" · ")}</b>`, r.tW ? `${bi("tới", "until")} ${tm(r.tW)}` : ""] : null,
    r.tX ? [bi("Ra", "Exit"), `<b>${px(r.x)}</b>`, `${tm(r.tX)} · ${esc(JWHY[r.why] || r.why || "")}`] : expX ? [bi("Dự kiến ra", "Expected exit"), `<b>${tm(expX)}</b>`, expX > now ? `${bi("còn", "in")} ${jHold((expX - now) / 1000)}` : ""] : null,
    N ? [bi("Giá trị lệnh", "Size"), `<b>${usd2(N)}</b>`, r.q ? `${qty(r.q)} ${esc(sym)}` : ""] : null,
    held ? [bi("Thời gian giữ", "Held"), `<b>${jHold(held)}</b>`, r.hold ? `${bi("tối đa", "max")} ${nf(r.hold, 0)} ${bi("phút", "min")}` : ""] : null,
    r.status === "closed" && (r.fee || r.fund) ? [bi("Phí · funding", "Fees · funding"), `<b class="down">${j$(-(r.fee || 0))}</b>`, r.fund ? `funding ${j$(r.fund)}` : ""] : r.stop ? [bi("Cắt lỗ", "Stop"), `<b class="down">${px(r.stop)}</b>`, r.e ? `${bi("cách", "away")} ${nf(Math.abs(r.stop / r.e - 1) * 100, 1)}%` : ""] : null,
    r.R ? [bi("Cú sốc", "Shock"), `<b>${nf(Math.abs(r.R) / 100, 1)}%</b>`, r.c0 ? `${bi("giá sau sốc", "post-shock")} ${px(r.c0)}` : ""] : null,
  ].filter(Boolean);
  box.innerHTML = `<div class="tpk-h"><span class="pill ${ST[1]}">${ST[0]}</span><span class="${r.side > 0 ? "up" : "down"}"><b>${esc(sym)} ${r.side > 0 ? "Long" : "Short"}</b></span><span class="tpk-r">${big}</span></div>
    <div class="tpk-c" id="tpkC">${skChart(220)}</div>
    <dl class="tpk-f">${F.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `<small>${c}</small>` : ""}</dd></div>`).join("")}</dl>`;
  // nến 1 phút (Bắt râu / lướt giây) hoặc 1 giờ (giữ nhiều ngày), quanh lệnh
  const sec = r.strat === "pump" || r.strat === "list" ? 3600 : (r.t1 || now) - (r.t0 || ms) > 6 * 3600e3 ? 900 : 60, tf = { 60: "1m", 900: "15m", 3600: "1h" }[sec];
  const tA = r.t0 || ms, tB = Math.max(r.t1 || 0, expX || 0, tA); let st = tA - 25 * sec * 1000, en = Math.min(now, tB + 10 * sec * 1000); if ((en - st) / (sec * 1000) > 600) st = en - 600 * sec * 1000;
  const K = await trKl(env, sym, tf, st, en, 1000);
  const el = box.querySelector("#tpkC"); if (!el || !el.isConnected) return r;
  if (!K || typeof LightweightCharts === "undefined") { el.innerHTML = `<p class="faint">${bi("Không lấy được nến từ Binance.", "Couldn't load candles.")}</p>`; return r; }
  chartDrop(box.__c); el.innerHTML = ""; const off = -new Date().getTimezoneOffset() * 60, tt = (v) => Math.floor(v / 1000 / sec) * sec + off;
  const c = box.__c = LightweightCharts.createChart(el, { ...themeOpts(), autoSize: true, height: 190, rightPriceScale: { borderColor: css("--line"), scaleMargins: { top: 0.12, bottom: 0.08 } }, handleScroll: false, handleScale: false }); charts.push(c);
  const dec = pdec(+K[K.length - 1][4]), cs = c.addCandlestickSeries({ upColor: css("--up"), downColor: css("--down"), borderVisible: false, wickUpColor: css("--up"), wickDownColor: css("--down"), priceFormat: { type: "price", precision: dec, minMove: 10 ** -dec } });
  cs.setData(K.map((k) => ({ time: tt(+k[0]), open: +k[1], high: +k[2], low: +k[3], close: +k[4] })));
  const PL = [], L = (p, color, title, style = 2, w = 1) => { if (!(isNum(p) && p > 0)) return; PL.push(+p); cs.createPriceLine({ price: +p, color, lineWidth: w, lineStyle: style, axisLabelVisible: true, title }); };
  if (!r.tF) lv.forEach((l, i) => { if (l.st !== "x") L(l.px, css("--ink-3"), ""); });
  if (r.e) L(r.e, css("--brand"), bi("vào", "in"), 0, 2); if (r.stop) L(r.stop, css("--down"), bi("cắt lỗ", "stop")); if (r.x) L(r.x, (r.pnl ?? 0) >= 0 ? css("--up") : css("--down"), bi("ra", "out"), 0, 2);
  if (PL.length) cs.applyOptions({ autoscaleInfoProvider: (orig) => { const o = orig(); if (!o?.priceRange) return o; const lo = Math.min(o.priceRange.minValue, ...PL), hi = Math.max(o.priceRange.maxValue, ...PL), pd = (hi - lo) * 0.05; return { ...o, priceRange: { minValue: lo - pd, maxValue: hi + pd } }; } });
  const up = r.side > 0, M = [];
  if (r.tS) M.push({ time: tt(r.tS), position: up ? "aboveBar" : "belowBar", color: css("--brass") || "#d9a441", shape: up ? "arrowDown" : "arrowUp", text: bi("sốc", "shock") });
  if (r.tF) M.push({ time: tt(r.tF), position: up ? "belowBar" : "aboveBar", color: css("--brand"), shape: up ? "arrowUp" : "arrowDown", text: bi("vào", "in") });
  if (r.tX) M.push({ time: tt(r.tX), position: up ? "aboveBar" : "belowBar", color: (r.pnl ?? 0) >= 0 ? css("--up") : css("--down"), shape: "circle", text: bi("ra", "out") });
  cs.setMarkers(M.filter((m) => isNum(m.time)).sort((a, b) => a.time - b.time)); c.timeScale().fitContent();
  return r;
}
// xem nhanh coin (cảnh báo giá, cơ hội…): nến 15 phút 24 giờ qua + giá hiện tại
async function coinPeek(sym, box) {
  sym = String(sym || "").toUpperCase().replace(/USDT$/, "");
  box.innerHTML = `<div class="tpk-c" id="tpkC">${skChart(220)}</div><dl class="tpk-f" id="tpkF"></dl>`;
  let K = null; for (const u of [`https://fapi.binance.com/fapi/v1/klines?symbol=${sym}USDT&interval=15m&limit=96`, `https://api.binance.com/api/v3/klines?symbol=${sym}USDT&interval=15m&limit=96`]) { try { const q = await fetch(u); if (!q.ok) continue; const J = await q.json(); if (Array.isArray(J) && J.length) { K = J; break; } } catch (e) { /* thử nguồn khác */ } }
  const el = box.querySelector("#tpkC"); if (!el || !el.isConnected) return;
  if (!K || typeof LightweightCharts === "undefined") { el.innerHTML = `<p class="faint">${bi("Không lấy được nến.", "Couldn't load candles.")}</p>`; return; }
  chartDrop(box.__c); el.innerHTML = ""; const off = -new Date().getTimezoneOffset() * 60;
  const c = box.__c = LightweightCharts.createChart(el, { ...themeOpts(), autoSize: true, height: 190, handleScroll: false, handleScale: false }); charts.push(c);
  const dec = pdec(+K[K.length - 1][4]), cs = c.addCandlestickSeries({ upColor: css("--up"), downColor: css("--down"), borderVisible: false, wickUpColor: css("--up"), wickDownColor: css("--down"), priceFormat: { type: "price", precision: dec, minMove: 10 ** -dec } });
  cs.setData(K.map((k) => ({ time: Math.floor(+k[0] / 1000) + off, open: +k[1], high: +k[2], low: +k[3], close: +k[4] }))); c.timeScale().fitContent();
  const o = +K[0][1], l = +K[K.length - 1][4], hi = Math.max(...K.map((k) => +k[2])), lo = Math.min(...K.map((k) => +k[3])), ch = (l / o - 1) * 100;
  const f = box.querySelector("#tpkF"); if (f) f.innerHTML = [[bi("Giá", "Price"), `<b>${px(l)}</b>`, ""], ["24h", `<b class="${cls(ch)}">${ch >= 0 ? "+" : ""}${nf(ch, 2)}%</b>`, ""], [bi("Cao / thấp 24h", "24h high / low"), `<b>${px(hi)}</b>`, px(lo)]].map(([a, b, c2]) => `<div><dt>${a}</dt><dd>${b}${c2 ? `<small>${c2}</small>` : ""}</dd></div>`).join("");
}

// ---- 📈 bảng phụ bên trái (máy tính): khi 2 biểu đồ Tài sản futures & Lời/lỗ cộng dồn đã cuộn khỏi màn hình (hoặc đang ở tab khác / Sàn thử),
// hiện bản thu nhỏ ngay dưới hàng chỉ số của bảng phụ để luôn theo dõi được; bấm vào → về đúng biểu đồ lớn. Cùng khoảng thời gian & cách xem với biểu đồ chính.
function lvDockOn() { return location.hash.startsWith("#/bot/scalp") && !!window.__lvDk; }
window.lvDock = function lvDock() {
  const pulse = $("#pnpulse"); if (!pulse) return;
  let d = $("#pnDock");
  if (!lvDockOn()) { if (d) d.classList.remove("on"); return; }
  if (!d) { d = document.createElement("div"); d.id = "pnDock"; d.className = "pn-dock"; d.setAttribute("aria-label", bi("Biểu đồ bot đang theo dõi", "Pinned bot charts")); pulse.before(d);
    d.addEventListener("click", (e) => { if (e.target.closest("[data-pnd]")) lvDockGo(); }); }
  // chỉ dựng khi khung bảng phụ đang hiện và số liệu đổi (trước: dựng lại 2 biểu đồ mỗi lần trang tự làm mới, kể cả khi khung đang ẩn)
  let key = ""; try { key = JSON.stringify(window.__lvDk) + innerHeight + (EN ? 1 : 0); } catch (e) { key = String(Math.random()); }
  if (d.__k === key && d.firstChild) { lvDockVis(); return; }
  if (!lvDockShow()) { d.__k = ""; d.__stale = 1; lvDockVis(); return; }
  d.__k = key; d.__stale = 0;
  const D = window.__lvDk, card = (c) => c ? `<div class="pnd-c"><button type="button" class="pnd-t" data-pnd><span>${c.t}</span><b class="${c.vc}">${c.v}</b></button><small class="pnd-s">${c.s}</small>${lineSvg(c.S, { ...c.o, h: innerHeight >= 940 ? 80 : innerHeight >= 820 ? 66 : 54, ny: innerHeight >= 940 ? 2 : 1 })}</div>` : "";
  d.innerHTML = `<div class="pnd-in"><button type="button" class="pnd-h" data-pnd title="${bi("Về biểu đồ lớn", "Back to full charts")}"><b>${D.env}</b><span>${D.rl} ↗</span></button>${card(D.eq)}${card(D.cum)}</div>`;
  try { cbMount(d); } catch (e) { /* bỏ qua */ }
  lvDockVis();
};
function lvDockShow() {
  let show = lvDockOn();
  const b = $("#lvEqBox");
  if (show && b && b.isConnected && b.offsetParent !== null) { const r = b.getBoundingClientRect(); show = r.bottom < 90 || r.top > innerHeight - 40; }
  return show;
}
function lvDockVis() {
  const d = $("#pnDock"); if (!d) return;
  const show = lvDockShow();
  if (show && d.__stale) { d.__stale = 0; window.lvDock(); return; }      // số liệu đổi lúc khung đang ẩn → dựng khi cần hiện
  if (d.classList.contains("on") !== show) { d.classList.toggle("on", show); if (show) try { cbMount(d); } catch (e) { /* bỏ qua */ } }
}
async function lvDockGo() {
  if (window.__scEnv === "paper") $('[data-scenv="live"]')?.click();
  if (window.__scTab !== "ov") await scTabGo("ov");
  setTimeout(() => { const b = $("#lvEqBox"); if (b) window.scrollTo({ top: Math.max(0, scrollY + b.getBoundingClientRect().top - 72), behavior: "smooth" }); }, window.__scEnv === "paper" ? 450 : 60);
}
if (!window.__lvDockW) { window.__lvDockW = 1; let q = 0;
  addEventListener("scroll", () => { if (q) return; q = requestAnimationFrame(() => { q = 0; lvDockVis(); }); }, { passive: true });
  addEventListener("hashchange", () => setTimeout(lvDockVis, 50)); addEventListener("resize", () => lvDockVis()); }

// 🔔 việc yêu cầu từ thông báo: tìm đúng thẻ lệnh trên tab Lệnh → làm sáng + cuộn tới; đóng / gia hạn = bấm đúng nút (mở bảng XÁC NHẬN như bấm tay); hoãn nhắc = gửi luôn (không đổi lệnh)
async function ntDoRun(D) {
  if (D.do === "exp") { const b = document.getElementById("expBox"); if (b) { const t = parseFloat(document.documentElement.style.getPropertyValue("--oflt")) || 120; window.scrollTo({ top: Math.max(0, scrollY + b.getBoundingClientRect().top - t - 8), behavior: "smooth" }); b.classList.remove("nt-hl"); void b.offsetWidth; b.classList.add("nt-hl"); } else toast(bi("Không còn lệnh nào sắp tự đóng mà đang lỗ.", "Nothing is closing at a loss now.")); return; }
  const k = D.k, q = (a) => document.querySelector(`[${a}="${CSS.escape(k)}"]`);
  const btn = q("data-mclose") || q("data-mkeep"), card = btn?.closest(".sc-oc, .sc-ht, tr") || null;
  if (!btn) { toast(bi("Lệnh này đã đóng hoặc không còn đang mở – xem lại trong mục Đã đóng.", "This trade is already closed.")); window.__scOl = "closed"; document.querySelector('[data-scol="closed"]')?.click(); return; }
  if (card) { card.scrollIntoView({ block: "center", behavior: "smooth" }); card.classList.remove("nt-hl"); void card.offsetWidth; card.classList.add("nt-hl"); }
  await new Promise((r) => setTimeout(r, 380));
  // "Xem lệnh" từ thông báo → mở luôn biểu đồ của lệnh (giá, mức chờ, cắt lỗ…) kèm nút thao tác; lệnh CHỜ có thêm [Giữ, chờ tiếp] / [Huỷ chờ] (Jason 01/12)
  if (D.do === "show" && card?.matches(".sc-oc") && typeof ocOpen === "function") { const I = ocInfo(card); I.env = ocEnv(card); I.ntPend = !I.e && (I.lv.length > 0 || card.classList.contains("mpend")); ocOpen(I); return; }
  if (D.do === "close") q("data-mclose")?.click();
  else if (D.do === "ext") { const kb = q("data-mkeep"); if (kb) kb.click(); else toast(bi("Lệnh này không có tuỳ chọn gia hạn.", "This trade can't be extended.")); }
  else if (D.do === "snz") { await scCmd("close", `kz:${k}:60`, new Date().toISOString()); toast(bi("🔕 Đã hoãn nhắc 1 giờ", "🔕 Reminders snoozed for 1 hour")); }
}

// 📜 LỊCH SỬ TÀI KHOẢN từ ngày mở tài khoản (dựng lại từ file Binance nhập ở Sổ thuế) – trang Tài khoản Binance
//    tài sản ví theo ngày · vốn nạp ròng (P2P / nạp / rút) · lời/lỗ tích luỹ · futures theo tháng (lời/lỗ chốt, phí, funding, thanh lý)
//    Gói: xem 90 ngày gần nhất miễn phí; toàn bộ lịch sử cần tính năng "acct_history" (Pro)
async function ahPanel() {
  const box = $("#ahBx"); if (!box) return;
  const T = bi("📜 Lịch sử tài khoản", "📜 Account history"), meta = bi("dựng lại từ file Binance anh nhập ở Sổ thuế", "rebuilt from the Binance files imported in the tax ledger");
  box.innerHTML = `<div class="ph"><h2>${T}</h2><span class="meta">${meta}</span></div>${typeof skChart === "function" ? skChart(220) : ""}`;
  let H = null; try { await lazyJs("app-tax.js"); H = await txHistQuick(); } catch (e) { H = null; }
  if (!$("#ahBx")) return;
  if (H?.locked) { box.innerHTML = `<div class="ph"><h2>${T}</h2></div><p class="muted">🔒 ${bi("Sổ thuế đang khoá bằng mật khẩu riêng – mở sổ ở", "The tax ledger is locked with your password – unlock it in")} <a href="#/tax">${bi("Sổ thuế", "the tax ledger")} →</a> ${bi("để xem lịch sử trong tab này.", "to see the history in this tab.")}</p>`; return; }
  if (!H || H.empty) { box.innerHTML = `<div class="ph"><h2>${T}</h2></div><p class="muted">${bi("Xem tài sản, vốn nạp, lời/lỗ futures <b>từ ngày mở tài khoản</b>: tải file <i>Transaction History</i> trên Binance rồi nhập ở", "See assets, net deposits and futures P/L <b>since the account opened</b>: download <i>Transaction History</i> from Binance and import it in")} <a href="#/tax">${bi("Sổ thuế", "the tax ledger")} →</a></p>`; return; }
  const full = typeof can !== "function" || can("acct_history"), RG = [["90", bi("3 tháng", "3M")], ["365", bi("1 năm", "1Y")], ["all", bi("Từ đầu", "All")]];
  let rg = window.__ahR || "all"; if (!full && rg !== "90") rg = "90";
  const n = H.days.length, k0 = rg === "all" ? 0 : Math.max(0, n - +rg), D = H.days.slice(k0), EQ = H.eq.slice(k0), CP = H.cap.slice(k0);
  const lbl = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`, S = H.sum, pl = S.eq - S.cap, plp = S.cap > 0 ? pl / S.cap * 100 : null, cls2 = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
  const kpi = `<div class="tx-kpi ah-kpi">
    <div><i>${bi("Tài sản ví", "Wallet assets")}</i><b>${usd2(S.eq)}</b><small>${bi("theo file tới", "per files up to")} ${lbl(H.days[n - 1])} · ${bi("chưa tính lời/lỗ chưa chốt", "excl. unrealized P/L")}</small></div>
    <div><i>${bi("Vốn nạp ròng", "Net deposits")}</i><b>${usd2(S.cap)}</b><small>${bi("vào", "in")} ${usd2(S.cin)} · ${bi("ra", "out")} ${usd2(S.cout)} (P2P, ${bi("nạp / rút, mua bằng thẻ", "deposits / withdrawals, card buys")})</small></div>
    <div><i>${bi("Lời / lỗ tích luỹ", "Cumulative P/L")}</i><b class="${cls2(pl)}">${usd2(pl)}</b><small>${plp != null ? pct(plp, 1) + " " + bi("so với vốn nạp", "of net deposits") : ""} · ${bi("từ", "since")} ${lbl(H.from)}</small></div>
    <div><i>${bi("Futures từ đầu", "Futures since start")}</i><b class="${cls2(S.net)}">${usd2(S.net)}</b><small>${bi("chốt", "realized")} ${usd2(S.pnl)} · ${bi("phí", "fees")} ${usd2(S.fee)} · funding ${usd2(S.fund)}${S.liq ? ` · ${bi("thanh lý", "liquidation")} ${usd2(S.liq)}` : ""}</small></div></div>`;
  const chips = `<div class="tx-yr ah-rg">${RG.map(([k, t]) => `<button type="button" class="chip ${k === rg ? "on" : ""}" data-ahr="${k}" ${!full && k !== "90" ? 'disabled title="Gói Pro"' : ""}>${!full && k !== "90" ? "🔒 " : ""}${t}</button>`).join("")}</div>`;
  const step = D.length > 500 ? Math.ceil(D.length / 500) : 1, idx = D.map((_, i) => i).filter((i) => i % step === 0 || i === D.length - 1);      // > 500 ngày: lấy mẫu đều (đường vẫn đúng hình, SVG nhẹ)
  const chart = lineSvg([{ name: bi("Tài sản ví", "Wallet assets"), color: css("--brand"), width: 2, pts: idx.map((i) => ({ x: lbl(D[i]), y: +EQ[i].toFixed(2) })) },
    { name: bi("Vốn nạp ròng", "Net deposits"), color: css("--ink-3"), width: 1.5, pts: idx.map((i) => ({ x: lbl(D[i]), y: +CP[i].toFixed(2) })) },
    { name: bi("Lời / lỗ tích luỹ", "Cumulative P/L"), color: css("--brass") || css("--down"), width: 1.5, pts: idx.map((i) => ({ x: lbl(D[i]), y: +(EQ[i] - CP[i]).toFixed(2) })) }], { h: 240, dec: 2, zero: true, legKey: "ah3", legVal: { label: bi("Ngày cuối", "Latest"), fmt: usd2 } });
  const M = Object.entries(H.mon).filter(([m]) => rg === "all" || m >= D[0].slice(0, 7)).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const mrow = ([m, g]) => { const net = g.pnl + g.fee + g.fund + g.liq + g.oth; return `<tr><td>${m.slice(5, 7)}/${m.slice(0, 4)}</td><td class="${cls2(g.pnl)}">${g.n ? usd2(g.pnl) : "—"}</td><td>${g.fee ? usd2(g.fee) : "—"}</td><td class="${cls2(g.fund)}">${g.fund ? usd2(g.fund) : "—"}</td><td class="${g.liq ? "down" : ""}">${g.liq ? usd2(g.liq) : "—"}</td><td class="${cls2(net)}"><b>${g.n || g.fee ? usd2(net) : "—"}</b></td><td>${g.n ? nf(g.n, 0) : "—"}</td><td>${g.n ? nf(g.w / g.n * 100, 0) + "%" : "—"}</td><td class="${cls2(g.flow || 0)}">${g.flow ? usd2(g.flow) : "—"}</td></tr>`; };
  const tbl = M.length ? `<div class="tx-tw"><table class="tx-t ah-t"><thead><tr><th>${bi("Tháng", "Month")}</th><th>${bi("Lời/lỗ chốt", "Realized")}</th><th>${bi("Phí", "Fees")}</th><th>Funding</th><th>${bi("Thanh lý", "Liquidation")}</th><th>${bi("Futures ròng", "Futures net")}</th><th title="${bi("số lần khớp đóng có lời/lỗ", "closing fills with P/L")}">${bi("Lần chốt", "Closes")}</th><th>${bi("Lần lời", "Wins")}</th><th>${bi("Nạp ròng", "Net deposits")}</th></tr></thead><tbody>${M.map(mrow).join("")}</tbody></table></div>` : "";
  const notes = [H.miss.length ? bi(`Không lấy được giá ngày của ${H.miss.join(", ")} → tạm tính theo giá khớp gần nhất / bỏ qua.`, `No daily price for ${H.miss.join(", ")} → valued at last trade price / skipped.`) : "",
    bi(`Nguồn: ${H.files} file trong Sổ thuế. Tài sản = số dư ví dựng lại × giá đóng cửa ngày; chưa gồm lời/lỗ chưa chốt của lệnh futures đang mở. Nhập thêm file P2P / Futures / Spot để số chính xác hơn.`, `Source: ${H.files} files in the tax ledger. Assets = rebuilt balances × daily close; excludes unrealized P/L of open futures. Import P2P / Futures / Spot files for more precision.`)].filter(Boolean);
  box.innerHTML = `<div class="ph"><h2>${T}</h2><span class="meta">${meta} · <a href="#/tax">${bi("Sổ thuế", "Tax ledger")} →</a></span></div>${kpi}${chips}${chart}${!full ? `<p class="faint sc-cap">🔒 ${bi("Gói miễn phí xem 3 tháng gần nhất – toàn bộ lịch sử từ ngày mở tài khoản có ở gói Pro.", "Free plan shows the last 3 months – the full history since account opening is in Pro.")}</p>` : ""}${tbl}${notes.map((x) => `<p class="tx-note">${x}</p>`).join("")}`;
  box.querySelectorAll("[data-ahr]").forEach((b) => (b.onclick = () => { window.__ahR = b.dataset.ahr; ahPanel(); }));
}

// 🔔 bấm chip báo động trên thẻ lệnh tay → menu chỉnh (bắt 1 lần cho cả trang)
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-mal]"); if (!b) return;
  const sym = b.dataset.mal, coin = esc(sym.replace(/USDT$/, "")), A = maCfg(), on = A.on && !A.off?.[sym], push = can("notify_push");
  const save = async (A2) => { window.__MA = A2; $$("[data-mal]").forEach((x) => { x.outerHTML = maChip(x.dataset.mal); }); try { await api("manalert", "PUT", A2); toast(bi("Đã lưu báo động", "Alerts saved")); } catch (er) { toast(er.message); } };
  const off = (v) => { const o = { ...(A.off || {}) }; if (v) o[sym] = 1; else delete o[sym]; return o; };
  miniMenu(b, `🔔 ${bi("Báo động lệnh tay", "Manual-trade alerts")}${push ? "" : `<br><small>${bi("Gói hiện tại: báo trong chuông · báo đẩy về điện thoại là quyền lợi ★ Pro", "Your plan: bell only · phone push is ★ Pro")}</small>`}`, [
    { ic: on ? "🔕" : "🔔", t: on ? bi(`Tắt báo cho ${coin}`, `Turn off for ${coin}`) : bi(`Bật báo cho ${coin}`, `Turn on for ${coin}`), run: () => save({ ...A, on: true, off: off(on) }) },
    { sep: 1 },
    ...[10, 20, 30].map((v) => ({ on: A.liq === v, t: bi(`Khi cách thanh lý dưới ${v}%`, `When under ${v}% from liquidation`), sub: bi(`báo lần nữa khi dưới ${v / 2}%`, `again under ${v / 2}%`), run: () => save({ ...A, liq: v }) })),
    { sep: 1 },
    ...[3, 5, 10].map((v) => ({ on: A.loss === v, t: bi(`Mỗi khi lỗ thêm ${v}% tài khoản`, `Every ${v}% of account lost`), sub: bi(`lỗ ${v}%, ${v * 2}%, ${v * 3}%… số dư futures`, `at ${v}%, ${v * 2}%, ${v * 3}%… of futures balance`), run: () => save({ ...A, loss: v }) })),
  ]);
});

// ================================================================ 📈 PHÂN TÍCH (Kết quả & sổ lệnh → Phân tích): thói quen giao dịch, coin, rủi ro, chi phí, bot theo cú sốc
// Nguồn: cùng sổ lệnh với trang Sổ lệnh (jRows: sổ lưu mãi của máy chủ + lệnh vừa đóng). Mọi số là thống kê quá khứ, không phải khuyên mua / bán.
const ST_GRP = { bot: ["🤖", "Bot", "Bot"], man: ["✋", "Lệnh tay", "Manual"], ive: ["🤝", "Bot tìm · anh vào", "Bot-found · you entered"] };
const stGrp = (r) => (r.ive ? "ive" : r.strat === "man" ? "man" : "bot");
const stCol = (g) => (g === "bot" ? css("--brass") || css("--brand") : g === "man" ? "#3b82f6" : "#8b5cf6");      // 3 màu tách bạch: bot vàng đồng · lệnh tay xanh dương · bot tìm-anh vào tím
const stGN = (g) => `${ST_GRP[g][0]} ${bi(ST_GRP[g][1], ST_GRP[g][2])}`;
// chấm phân tán (trục ngang có thể log): mỗi chấm 1 lệnh, rê / chạm gần chấm → chi tiết lệnh
function scatterSvg(P, o = {}) {
  return svgMount((W, H, cx) => {
    const pl = 46, pr = 10, pt = 8, pb = 22, Q = P.filter((p) => isNum(p.x) && isNum(p.y));
    if (!Q.length) return `<svg width="${W}" height="${H}"></svg>`;
    const lx = (v) => (o.xlog ? Math.log10(Math.max(o.xmin || 0.1, v)) : v);
    let x0 = Math.min(...Q.map((p) => lx(p.x))), x1 = Math.max(...Q.map((p) => lx(p.x))); if (x1 - x0 < 1e-9) { x0 -= 1; x1 += 1; }
    let y0 = Math.min(0, ...Q.map((p) => p.y)), y1 = Math.max(0, ...Q.map((p) => p.y)); const pd = (y1 - y0) * 0.08 || 1; y0 -= pd; y1 += pd;
    const X = (v) => pl + (lx(v) - x0) / (x1 - x0) * (W - pl - pr), Y = (v) => pt + (y1 - v) / (y1 - y0) * (H - pt - pb);
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">`;
    const st0 = (y1 - y0) / 4, mg = 10 ** Math.floor(Math.log10(st0 || 1)), stp = [1, 2, 2.5, 5, 10].map((k) => k * mg).find((k) => k >= st0) || st0;
    for (let v = Math.ceil(y0 / stp) * stp; v <= y1 + 1e-9; v += stp) { const y = Y(v).toFixed(1); s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width=".5"/><text x="${pl - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--ink-3)">${esc(o.yfmt ? o.yfmt(v) : nf(v, 1))}</text>`; }
    s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--ink-3)" stroke-dasharray="3 3"/>`;
    for (const v of o.xticks || []) { const t = lx(v); if (t < x0 - 1e-9 || t > x1 + 1e-9) continue; const x = X(v).toFixed(1); s += `<line x1="${x}" x2="${x}" y1="${pt}" y2="${H - pb}" stroke="var(--line)" stroke-width=".5"/><text x="${x}" y="${H - 6}" text-anchor="middle" font-size="10" fill="var(--ink-3)">${esc(o.xfmt ? o.xfmt(v) : nf(v, 0))}</text>`; }
    for (const p of Q) s += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${p.r || 3.6}" fill="${p.c}" fill-opacity=".72" stroke="var(--surface)" stroke-width=".8"/>`;
    s += `</svg>`;
    cx.hover = (mx, my) => { let b = null, bd = 20 * 20; for (const p of Q) { const dx = X(p.x) - mx, dy = Y(p.y) - (my ?? Y(p.y)), d = dx * dx + dy * dy; if (d < bd) { bd = d; b = p; } } return b ? { x: X(b.x), html: b.tip } : null; };
    return s;
  }, { h: o.h || 220 });
}
const MFE_C = (window.__mfeC ||= lsGet("mfe", {}) || {});
// ⏭ giá đi tiếp ra sao SAU lúc anh đóng lệnh tay (Jason 19/12/2026 "theo dõi coin sau khi tôi đóng tay – đóng sớm sai hay đúng"): bps so với GIÁ ĐÓNG, theo chiều của lệnh
//    [sau 1 giờ, sau 4 giờ, sau 24 giờ, đi có lợi xa nhất, đi ngược xa nhất, số phút đã có nến] – đọc nến 15 phút của Binance, lưu trên máy; chỉ lưu hẳn khi đủ 24 giờ
const AF_C = (window.__afC ||= lsGet("afc", {}) || {});      // đỉnh lời / sụt sâu nhất (bps) của lệnh tay, đọc từ nến Binance – lưu trên máy để lần sau khỏi đọc lại
// 📐 CHỈ SỐ QUAN TRỌNG cho thẻ số Bot Phản Xạ (Binance): A = lệnh đã đóng xếp theo giờ đóng ({pnl, fee, t1|ts, t2, strat}), DD = { "YYYY-MM-DD": { usd } } theo ngày giờ VN.
// Trả về mảng thẻ [nhãn, số, dòng phụ, dấu, giải thích, sparkline] cho stc(); ít hơn 5 lệnh thì không có thẻ nào.
function kpiCards(A0, DD, today) {
  const A = (A0 || []).filter((h) => h && isNum(h.pnl) && h.t2);
  if (A.length < 5) return [];
  const n = A.length, sum = (X) => X.reduce((a, h) => a + h.pnl, 0), W = A.filter((h) => h.pnl > 0), L = A.filter((h) => h.pnl <= 0);
  const gw = sum(W), gl = -sum(L), net = gw - gl, wr = (W.length / n) * 100;
  const pfOf = (X) => { if (X.length < 3) return null; const g = X.filter((h) => h.pnl > 0).reduce((a, h) => a + h.pnl, 0), l = -X.filter((h) => h.pnl <= 0).reduce((a, h) => a + h.pnl, 0); return l > 0 ? g / l : g > 0 ? Infinity : null; };
  const pfT = (v) => (v == null ? "—" : v === Infinity ? "∞" : nf(v, 2)), pf = pfOf(A), pfB = pfOf(A.filter((h) => h.strat !== "man")), pfM = pfOf(A.filter((h) => h.strat === "man"));
  const fees = A.reduce((a, h) => a + (isNum(h.fee) ? h.fee : 0), 0), d0 = vnDayOf(String(A[0].t2).slice(0, 19));
  const aw = W.length ? gw / W.length : 0, al = L.length ? gl / L.length : 0, rr = al > 0 ? aw / al : null, be = rr != null ? 100 / (1 + rr) : null, exp = net / n;
  // sụt lớn nhất trên đường lời/lỗ cộng dồn của lệnh đã đóng (không lẫn tiền nạp / rút như đường tài sản)
  let c = 0, pk = 0, mdd = 0, pkD = d0, fD = "", tD = "";
  const ddS = A.map((h) => { c += h.pnl; if (c > pk) { pk = c; pkD = h.t2; } if (pk - c > mdd) { mdd = pk - c; fD = pkD; tD = h.t2; } return c - pk; });
  const now = pk - c, day = (t) => ddmm(vnDayOf(String(t).slice(0, 19)));
  // chuỗi thua liên tiếp (lệnh hoà tính là thua, như tỉ lệ thắng)
  let run = 0, rs = 0, mx = 0, mxS = 0;
  for (const h of A) { if (h.pnl <= 0) { run++; rs += h.pnl; if (run > mx || (run === mx && rs < mxS)) { mx = run; mxS = rs; } } else { run = 0; rs = 0; } }
  // thời gian giữ lệnh: trung vị (vài lệnh giữ nhiều ngày làm số trung bình vô nghĩa)
  const mins = (h) => (Date.parse(String(h.t2).slice(0, 19) + "Z") - Date.parse(String(h.t1 || h.ts || "").slice(0, 19) + "Z")) / 6e4;
  const med = (X) => { const m = X.map(mins).filter((v) => isFinite(v) && v >= 0).sort((a, b) => a - b); return m.length ? m[m.length >> 1] : null; };
  const fm = (m) => (m == null ? "—" : m < 60 ? bi(`${nf(m, 0)} phút`, `${nf(m, 0)} min`) : m < 1440 ? bi(`${nf(m / 60, 1)} giờ`, `${nf(m / 60, 1)} h`) : bi(`${nf(m / 1440, 1)} ngày`, `${nf(m / 1440, 1)} d`));
  const hA = med(A), hW = med(W), hL = med(L);
  // ngày tốt / tệ nhất trong 30 ngày (giờ VN)
  const td = today || vnToday(), d30 = new Date(Date.parse(td + "T00:00:00Z") - 29 * 864e5).toISOString().slice(0, 10);
  const D = Object.entries(DD || {}).filter(([d, v]) => d >= d30 && isNum(v?.usd) && nz(v.usd, 2)).sort((a, b) => a[1].usd - b[1].usd), dB = D[D.length - 1], dW = D[0];
  const base = bi(`${n} lệnh đã đóng từ ${ddmm(d0)}`, `${n} closed trades since ${ddmm(d0)}`);
  return [
    [`⚖️ ${bi("Hệ số lời", "Profit factor")}`, pfT(pf), `${bi("lời gộp", "gross win")} ${usd2(gw)} ÷ ${bi("lỗ gộp", "gross loss")} ${usd2(gl)} · ${bi("bot", "bot")} ${pfT(pfB)} · ${bi("tay", "manual")} ${pfT(pfM)}${gw > 0 && fees > 0 ? ` · ${bi("phí", "fees")} ${nf((fees / gw) * 100, 0)}% ${bi("lời gộp", "of gross win")}` : ""}`, pf == null ? 0 : pf >= 1 ? 1 : -1,
      bi(`Tổng tiền lời của lệnh thắng chia tổng tiền lỗ của lệnh thua (đã trừ phí & funding). Trên 1 là có lãi; dưới 1 là lỗ. Tính trên ${base}.`, `Gross profit of winners ÷ gross loss of losers, after fees & funding. Above 1 = profitable. Based on ${base}.`)],
    [`🎯 ${bi("Kỳ vọng mỗi lệnh", "Expectancy per trade")}`, sg$(exp), `${bi("lời TB", "avg win")} +${usd2(aw)} · ${bi("lỗ TB", "avg loss")} −${usd2(al)} · R:R ${rr != null ? nf(rr, 2) : "—"}${be != null ? ` · ${bi("cần thắng", "needs")} ≥${nf(be, 0)}% (${bi("đang", "now")} <b class="${wr >= be ? "up" : "down"}">${nf(wr, 0)}%</b>)` : ""}`, sgn(exp),
      bi(`Trung bình mỗi lệnh lời/lỗ bao nhiêu. R:R = lời TB ÷ lỗ TB. Với R:R này, tỉ lệ thắng phải đạt ít nhất mức "cần thắng" mới không lỗ. Tính trên ${base}.`, `Average result per trade. R:R = average win ÷ average loss; the win rate must reach the "needs" level to break even. Based on ${base}.`)],
    [`📉 ${bi("Sụt lớn nhất", "Max drawdown")}`, mdd > 0 ? "−" + usd2(mdd) : "$0", mdd > 0 ? `${bi("từ đỉnh lời cộng dồn", "from peak cumulative P/L")} · ${day(fD)} → ${day(tD)} · ${now > 0.005 ? `${bi("hiện dưới đỉnh", "now below peak")} <b class="down">−${usd2(now)}</b>` : bi("đang ở đỉnh", "at the peak now")}` : bi("chưa từng sụt", "no drawdown yet"), mdd > 0 ? -1 : 0,
      bi(`Lần giảm lớn nhất của tổng lời/lỗ các lệnh đã đóng tính từ mức cao nhất trước đó – cho biết đợt thua tệ nhất anh đã chịu. Không gồm lời/lỗ tạm tính của lệnh đang mở và tiền nạp / rút. Tính trên ${base}.`, `Largest fall of cumulative closed-trade P/L from a prior high. Excludes open positions and deposits / withdrawals. Based on ${base}.`), spark(ddS, { w: 150, h: 30 })],
    [`🔻 ${bi("Chuỗi thua dài nhất", "Longest losing streak")}`, bi(`${mx} lệnh`, `${mx} trades`), `${mx ? `${bi("mất", "lost")} ${sg$(mxS)} · ` : ""}${run ? `${bi("đang thua", "current streak")} <b class="down">${run}</b> ${bi("lệnh liên tiếp", "in a row")}` : bi("lệnh gần nhất thắng", "last trade won")}`, run ? -1 : 0,
      bi(`Số lệnh thua liên tiếp nhiều nhất (lệnh hoà tính là thua) và tổng tiền mất trong chuỗi đó. Tính trên ${base}.`, `Most losing trades in a row (break-even counts as a loss) and the total lost. Based on ${base}.`)],
    [`⏱️ ${bi("Giữ lệnh (trung vị)", "Holding time (median)")}`, fm(hA), `${bi("lệnh thắng", "winners")} ${fm(hW)} · ${bi("lệnh thua", "losers")} ${fm(hL)}${hW != null && hL != null && hL > hW * 1.5 ? ` · <b class="down">${bi("lệnh thua giữ lâu hơn", "losers held longer")}</b>` : ""}`, 0,
      bi(`Thời gian từ lúc vào tới lúc đóng, lấy trung vị (lệnh ở giữa) để vài lệnh giữ nhiều ngày không làm lệch số. Lệnh thua giữ lâu hơn hẳn lệnh thắng thường là dấu hiệu cắt lỗ chậm. Tính trên ${base}.`, `Entry-to-close time, median so a few multi-day holds don't skew it. Losers held much longer than winners usually means late stop-losses. Based on ${base}.`)],
    D.length ? [`📆 ${bi("Ngày tốt / tệ nhất · 30 ngày", "Best / worst day · 30 days")}`, `${sg$(dB[1].usd)} / ${sg$(dW[1].usd)}`, `${ddmm(dB[0])} · ${ddmm(dW[0])} · ${D.filter(([, v]) => v.usd > 0).length}/${D.length} ${bi("ngày lời", "green days")}`, sgn(D.reduce((a, [, v]) => a + v.usd, 0)),
      bi("Ngày (giờ VN) có tổng lời/lỗ các lệnh đóng cao nhất và thấp nhất trong 30 ngày gần nhất.", "Days (VN time) with the highest and lowest closed-trade P/L in the last 30 days.")] : null,
    // ➕ 7 thẻ số mới (Jason 20/12 "thêm 5–7 KPI"): 30 ngày · tháng này · chuỗi thắng · phí · coin lời / lỗ nhất · phương pháp tốt nhất · nhịp giao dịch
    ...(() => {
      const dOf = (h) => vnDayOf(String(h.t2).slice(0, 19)), A30 = A.filter((h) => dOf(h) >= d30), s30 = sum(A30), w30 = A30.filter((h) => h.pnl > 0).length;
      const mo = td.slice(0, 7), pm = new Date(Date.parse(mo + "-01T00:00:00Z") - 864e5).toISOString().slice(0, 7), AM = A.filter((h) => dOf(h).startsWith(mo)), APM = A.filter((h) => dOf(h).startsWith(pm)), sM = sum(AM), sPM = sum(APM);
      let wr2 = 0, wmx = 0, wmxS = 0, ws = 0; for (const h of A) { if (h.pnl > 0) { wr2++; ws += h.pnl; if (wr2 > wmx) { wmx = wr2; wmxS = ws; } } else { wr2 = 0; ws = 0; } }
      const f30 = A30.reduce((a, h) => a + (isNum(h.fee) ? h.fee : 0), 0);
      const by = (X, k) => { const m = {}; for (const h of X) { const key = k(h); if (!key) continue; (m[key] ||= { n: 0, s: 0 }); m[key].n++; m[key].s += h.pnl; } return Object.entries(m).sort((a, b) => b[1].s - a[1].s); };
      const CS = by(A30, (h) => String(h.sym || "").replace(/USDT$/, "")), cB = CS[0], cW = CS[CS.length - 1];
      const MS = by(A30, (h) => { try { return ttName(h); } catch (e) { return h.strat || ""; } }), mB = MS[0], mW = MS[MS.length - 1];
      const days30 = new Set(A30.map(dOf)).size, nT = A.filter((h) => dOf(h) === td).length;
      return [
        [`🗓️ ${bi("30 ngày", "30 days")}`, sg$(s30), `${A30.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${w30}/${A30.length}${A30.length ? ` (${nf((w30 / A30.length) * 100, 0)}%)` : ""}`, sgn(s30),
          bi("Tổng lời/lỗ các lệnh đóng trong 30 ngày gần nhất (giờ VN), đã trừ phí & funding.", "Closed-trade P/L over the last 30 days (VN time), after fees & funding.")],
        [`📅 ${bi("Tháng này", "This month")}`, sg$(sM), `${AM.length} ${bi("lệnh", "trades")} · ${bi("tháng trước", "last month")} ${sg$(sPM)}${APM.length ? ` · ${sM >= sPM ? `<b class="up">${bi("tốt hơn", "better")}</b>` : `<b class="down">${bi("kém hơn", "worse")}</b>`}` : ""}`, sgn(sM),
          bi("Tổng lời/lỗ các lệnh đóng từ ngày 1 tháng này (giờ VN), so với cả tháng trước.", "Closed-trade P/L since the 1st of this month (VN time), vs all of last month.")],
        [`🔥 ${bi("Chuỗi thắng dài nhất", "Longest winning streak")}`, bi(`${wmx} lệnh`, `${wmx} trades`), `${wmx ? `${bi("được", "made")} ${sg$(wmxS)} · ` : ""}${wr2 ? `${bi("đang thắng", "current streak")} <b class="up">${wr2}</b> ${bi("lệnh liên tiếp", "in a row")}` : bi("lệnh gần nhất chưa thắng", "last trade didn't win")}`, wr2 ? 1 : 0,
          bi(`Số lệnh thắng liên tiếp nhiều nhất và tổng tiền lời trong chuỗi đó. Tính trên ${base}.`, `Most winning trades in a row and the total made. Based on ${base}.`)],
        [`💸 ${bi("Phí đã trả", "Fees paid")}`, "−" + usd2(fees), `30 ${bi("ngày", "days")} −${usd2(f30)}${gw > 0 ? ` · ${nf((fees / gw) * 100, 0)}% ${bi("lời gộp", "of gross win")}` : ""} · ${bi("TB", "avg")} −${usd2(fees / n)}/${bi("lệnh", "trade")}`, fees > 0 ? -1 : 0,
          bi(`Tổng phí giao dịch sàn thu (không gồm funding). Phí ăn mất bao nhiêu phần trăm tiền lời gộp. Tính trên ${base}.`, `Total exchange trading fees (funding excluded) and their share of gross profit. Based on ${base}.`)],
        CS.length ? [`🪙 ${bi("Coin lời / lỗ nhất · 30 ngày", "Best / worst coin · 30 days")}`, `${esc(cB[0])} / ${esc(cW[0])}`, `${esc(cB[0])} ${sg$(cB[1].s)} (${cB[1].n} ${bi("lệnh", "trades")}) · ${esc(cW[0])} ${sg$(cW[1].s)} (${cW[1].n})`, sgn(cB[1].s + cW[1].s),
          bi("Coin có tổng lời/lỗ cao nhất và thấp nhất trong 30 ngày gần nhất.", "Coins with the highest and lowest total P/L in the last 30 days.")] : null,
        MS.length ? [`🧭 ${bi("Phương pháp tốt / kém nhất · 30 ngày", "Best / worst method · 30 days")}`, sg$(mB[1].s), `${esc(mB[0])} (${mB[1].n} ${bi("lệnh", "trades")})${MS.length > 1 ? ` · ${bi("kém nhất", "worst")} ${esc(mW[0])} ${sg$(mW[1].s)}` : ""}`, sgn(mB[1].s),
          bi("Phương pháp (cả lệnh tay) có tổng lời/lỗ cao nhất và thấp nhất trong 30 ngày gần nhất.", "Method (incl. manual) with the highest and lowest P/L in the last 30 days.")] : null,
        (() => { const Lg = A30.filter((h) => +h.side > 0), Sh = A30.filter((h) => +h.side < 0); if (!Lg.length && !Sh.length) return null; const sl = sum(Lg), ss = sum(Sh);
          return [`↕️ ${bi("Long / Short · 30 ngày", "Long / Short · 30 days")}`, `${sg$(sl)} / ${sg$(ss)}`, `Long ${Lg.length} ${bi("lệnh", "trades")}${Lg.length ? ` · ${bi("thắng", "won")} ${nf((Lg.filter((h) => h.pnl > 0).length / Lg.length) * 100, 0)}%` : ""} · Short ${Sh.length}${Sh.length ? ` · ${bi("thắng", "won")} ${nf((Sh.filter((h) => h.pnl > 0).length / Sh.length) * 100, 0)}%` : ""}`, sgn(sl + ss),
            bi("Lời/lỗ và tỉ lệ thắng tách theo chiều lệnh trong 30 ngày gần nhất – chiều nào đang hợp với thị trường.", "P/L and win rate split by side over the last 30 days.")]; })(),
        (() => { const X = A.slice().sort((a, b) => b.pnl - a.pnl), hb = X[0], hw = X[X.length - 1], nm = (h) => esc(String(h.sym || "").replace(/USDT$/, ""));
          return [`🏆 ${bi("Lệnh lời / lỗ nhất", "Best / worst trade")}`, `${sg$(hb.pnl)} / ${sg$(hw.pnl)}`, `${nm(hb)} ${day(hb.t2)} · ${nm(hw)} ${day(hw.t2)}`, sgn(hb.pnl + hw.pnl),
            bi(`Lệnh đơn lẻ lời nhiều nhất và lỗ nặng nhất. Tính trên ${base}.`, `Single best and worst trades. Based on ${base}.`)]; })(),
        (() => { const B = A30.filter((h) => h.strat !== "man"), M = A30.filter((h) => h.strat === "man"); if (!M.length || !B.length) return null; const sb = sum(B), sm = sum(M);
          return [`🤖 ${bi("Bot / lệnh tay · 30 ngày", "Bot / manual · 30 days")}`, `${sg$(sb)} / ${sg$(sm)}`, `bot ${B.length} ${bi("lệnh", "trades")} · ${bi("tay", "manual")} ${M.length} ${bi("lệnh", "trades")} · ${sb >= sm ? bi("bot làm tốt hơn", "bot did better") : bi("lệnh tay làm tốt hơn", "manual did better")}`, sgn(sb + sm),
            bi("Lời/lỗ 30 ngày của lệnh bot tự vào so với lệnh anh tự vào.", "30-day P/L of bot trades vs your own trades.")]; })(),
        [`📊 ${bi("Nhịp giao dịch", "Trading pace")}`, bi(`${nf(days30 ? A30.length / days30 : 0, 1)} lệnh/ngày`, `${nf(days30 ? A30.length / days30 : 0, 1)} /day`), `${bi("hôm nay", "today")} ${nT} ${bi("lệnh", "trades")} · ${days30} ${bi("ngày có lệnh / 30", "active days / 30")}`, 0,
          bi("Trung bình số lệnh đóng mỗi ngày có giao dịch trong 30 ngày gần nhất.", "Average closed trades per active day over the last 30 days.")],
      ];
    })(),
  ].filter(Boolean);
}
// 📊 BÁO CÁO TỐI – nhật ký (Jason 23/12/2026 "cần có trang ghi lại log tất cả các summary này"): máy chủ dựng mỗi tối 20:45 (app/nightreport.py),
//    lưu trong dữ liệu riêng "nightrep" (cần đăng nhập). Tối nào không có lệnh thật đóng thì không có báo cáo dựng lại.
async function viewNightReports() { const H0 = location.hash;
  const r = await Store.get("nightrep"); if (rStale(H0)) return;
  const v = r.data || {}, M = new Map();
  for (const x of [...(v.reps || []), ...(v.last ? [v.last] : [])]) if (x?.d) M.set(x.d, x);
  const R = [...M.values()].sort((a, b) => (a.d < b.d ? 1 : -1)), up = R.slice().reverse();
  const head = `<div class="ph"><h1>${bi("Báo cáo tối", "Nightly reports")}</h1><span class="meta">${bi("mỗi tối 20:45 giờ VN · lệnh tiền thật đóng trong 24 giờ", "every evening 20:45 VN · live trades closed in 24 h")}</span></div>${djSeg("reports")}`;
  if (!R.length) { app().innerHTML = head + panel(bi("Chưa có báo cáo", "No reports yet"), `<p class="muted">${bi("Báo cáo đầu tiên được dựng lúc 20:45 tối nay và gửi lên chuông, điện thoại. Lần đầu máy chủ dựng lại thêm các tối trước từ sổ lệnh.", "The first report is built at 20:45 tonight and sent to the bell and your phone. The first run also rebuilds earlier evenings from the trade log.")}</p>`); return; }
  const tot = R.reduce((a, x) => a + (+x.pnl || 0), 0), g = R.filter((x) => x.pnl > 0).length, best = R.reduce((a, x) => (x.pnl > a.pnl ? x : a)), worst = R.reduce((a, x) => (x.pnl < a.pnl ? x : a));
  const dl = (d) => `${ddmm(d)} · ${new Date(d + "T00:00:00Z").toLocaleDateString(LOC, { weekday: "short", timeZone: "UTC" })}`;
  const sum = kpis([[bi("Số tối", "Evenings"), nf(R.length, 0)], [bi("Tổng lời / lỗ", "Total P/L"), sg$(tot), cls(tot)], [bi("Tối lời", "Green evenings"), `${g}/${R.length}`],
    [bi("Tốt nhất", "Best"), `${sg$(best.pnl)} <small>${ddmm(best.d)}</small>`, cls(best.pnl)], [bi("Tệ nhất", "Worst"), `${sg$(worst.pnl)} <small>${ddmm(worst.d)}</small>`, cls(worst.pnl)]]);
  const sp = up.length > 1 ? `<div class="nr-sp">${spark(((c) => up.map((x) => (c += +x.pnl || 0)))(0), { w: 600, h: 60 })}</div>` : "";
  const items = R.map((x, i) => `<details class="nr-d"${i === 0 ? " open" : ""}><summary><b>${dl(x.d)}</b><span class="${cls(x.pnl)}">${sg$(x.pnl)} USDT</span><small class="faint">${nf(x.n, 0)} ${bi("lệnh", "trades")}${x.backfill ? ` · ${bi("dựng lại từ sổ lệnh", "rebuilt from the trade log")}` : ""}</small></summary><div class="nr-tx">${esc(x.text || "")}</div></details>`).join("");
  app().innerHTML = head + panel(bi("Tổng quan các tối", "All evenings"), sum + sp) + panel(bi("Từng tối", "By evening"), `<div class="nr-l">${items}</div>`, bi("mới nhất ở trên", "newest first"));
}
async function viewStats(envArg) { const H0 = location.hash;
  const [rl, rs] = await Promise.all([Store.get("scalpledger"), Store.get("scalpstate")]);
  const X = rs.data || {}, LG = rl.data || null, A = jRows(LG, X), J = (window.__J ||= { R: 30, st: "all", res: "all", q: "", lim: 100 });
  const cnt = Object.fromEntries(JENV.map(([e]) => [e, e === "all" ? A.length : A.filter((r) => r.env === e).length]));
  const env = JENV.some((x) => x[0] === envArg) ? envArg : JENV.some((x) => x[0] === J.env) ? J.env : cnt.live ? "live" : "paper"; J.env = env;
  const TD = vnToday(), from = J.R === "all" ? "" : new Date(Date.parse(TD + "T00:00:00Z") - (J.R - 1) * 864e5).toISOString().slice(0, 10);
  const F = A.filter((r) => (env === "all" || r.env === env) && (!from || r.d >= from) && r.N > 0).sort((a, b) => jT(a.t2) - jT(b.t2));
  const head = `<div class="ph"><h1>Kết quả & sổ lệnh</h1><span class="meta">${bi("Giờ Việt Nam", "Vietnam time")} · ${F.length} ${bi("lệnh trong khoảng", "trades in range")}</span></div>${djSeg("stats", env === "all" ? "" : env)}
    <div class="bseg dseg">${JENV.map(([e, t, ts]) => `<a href="#/bot/stats/${e}" class="${e === env ? "on" : ""}"><span class="dl">${t}</span><span class="ds">${ts}</span>${cnt[e] ? `<small>${cnt[e]}</small>` : ""}</a>`).join("")}</div>
    <div class="jf">${jRgSeg()}</div>`;
  const bind = () => jRgBind(() => viewStats(env));
  if (!F.length) { { if (rStale(H0)) return; } app().innerHTML = head + panel(bi("Phân tích", "Analysis"), `<p class="muted">${bi("Chưa có lệnh đã đóng trong khoảng này.", "No closed trades in this range.")}</p>`); bind(); return; }
  const sum = (a, f) => a.reduce((s2, x) => s2 + (f(x) || 0), 0), win = (a) => a.filter((r) => r.pnl > 0).length, pc = (v, d = 2) => `${v > 0 ? "+" : ""}${nf(v, d)}%`;
  const G = ["bot", "man", "ive"].filter((g) => F.some((r) => stGrp(r) === g));
  const dd = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
  const note = (t) => `<p class="faint sc-cap">${t}</p>`;
  // ---- ⑥ Bot · lệnh tay · bot tìm-anh vào: 3 đường cộng dồn theo ngày
  const days = []; { const a = from || F[0].d; for (let t = Date.parse(a + "T00:00:00Z"); t <= Date.parse(TD + "T00:00:00Z"); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10)); }
  const byDay = {}; for (const r of F) { const o = (byDay[r.d] ||= {}); o[stGrp(r)] = (o[stGrp(r)] || 0) + r.pnl; }
  const S6 = G.map((g) => { let c = 0; return { name: stGN(g), color: stCol(g), width: 2, pts: days.map((d) => ({ x: dd(d), y: +(c += byDay[d]?.[g] || 0).toFixed(2) })) }; });
  const p6 = panel(bi("🤖 Bot so với ✋ lệnh tay", "🤖 Bot vs ✋ manual"), stg(G.map((g) => { const a = F.filter((r) => stGrp(r) === g), s2 = sum(a, (r) => r.pnl); return [stGN(g), j$(s2), cls(s2), `${a.length} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${nf(win(a) / a.length * 100, 0)}% · ${bi("TB", "avg")} ${j$(s2 / a.length)} · ${pctB(sum(a, (r) => r.bps) / a.length)}`]; }))
    + lineSvg(S6, { h: 200, dec: 2, zero: true }) + note(bi("Lời/lỗ cộng dồn sau phí & funding. \"Bot tìm · anh vào\" = bot bắt được cú sốc nhưng lệnh chờ chưa khớp, anh bấm Vào ngay.", "Cumulative P/L after fees & funding. \"Bot-found · you entered\" = the bot spotted the shock, its orders hadn't filled, you tapped Enter now.")), `${F.length} ${bi("lệnh", "trades")}`);
  // ---- ③ Giữ bao lâu thì lời: chấm phân tán + bảng theo khoảng giữ
  const HB = [[0, 5, bi("< 5 phút", "< 5 min")], [5, 30, bi("5–30 phút", "5–30 min")], [30, 120, bi("30 phút – 2 giờ", "30 min – 2 h")], [120, 480, bi("2 – 8 giờ", "2 – 8 h")], [480, 1e9, bi("> 8 giờ", "> 8 h")]];
  const hRows = HB.map(([a, b, t]) => { const R = F.filter((r) => r.hold / 60 >= a && r.hold / 60 < b); return { t, R, n: R.length, w: win(R), av: R.length ? sum(R, (r) => r.bps) / R.length : null, s: sum(R, (r) => r.pnl) }; }).filter((x) => x.n);
  const bestH = hRows.filter((x) => x.n >= 3).sort((a, b) => b.av - a.av)[0], worstH = hRows.filter((x) => x.n >= 3).sort((a, b) => a.av - b.av)[0];
  const tb = (hd, rows) => `<div class="tw st-t"><table><thead><tr>${hd.map((h, i) => `<th class="${i ? "" : "l"}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  const p3 = panel(bi("⏱ Giữ bao lâu thì lời", "⏱ Hold time vs result"), scatterSvg(F.map((r) => ({ x: Math.max(0.2, r.hold / 60), y: r.bps / 100, c: stCol(stGrp(r)), tip: `<em>${esc(String(r.k).split(":")[0])} ${r.side > 0 ? "Long" : "Short"} · ${jTm(r.t2)}</em><span>${stGN(stGrp(r))} · ${bi("giữ", "held")} ${jHold(r.hold)}</span><span><b class="${cls(r.pnl)}">${j$(r.pnl)}</b> (${pctB(r.bps)})</span>` })),
      { xlog: 1, xmin: 0.2, xticks: [1, 5, 15, 60, 240, 1440, 4320], xfmt: (v) => (v < 60 ? v + bi("p", "m") : v < 1440 ? v / 60 + bi("g", "h") : v / 1440 + bi("n", "d")), yfmt: (v) => nf(v, 1) + "%", h: 230 })
    + `<div class="st-lg">${G.map((g) => `<span><i style="background:${stCol(g)}"></i>${stGN(g)}</span>`).join("")}</div>`
    + tb([bi("Giữ", "Held"), bi("Lệnh", "Trades"), bi("Thắng", "Won"), bi("TB / lệnh", "Avg / trade"), bi("Tổng", "Total")], hRows.map((x) => `<tr><td class="l">${x.t}</td><td>${x.n}</td><td>${nf(x.w / x.n * 100, 0)}%</td><td class="${cls(x.av)}">${pctB(x.av)}</td><td class="${cls(x.s)}">${j$(x.s)}</td></tr>`))
    + (bestH && worstH && bestH !== worstH ? note(bi(`Lời TB tốt nhất khi giữ <b>${bestH.t}</b> (${pctB(bestH.av)}/lệnh), kém nhất khi giữ <b>${worstH.t}</b> (${pctB(worstH.av)}/lệnh). Trục ngang chia theo log – mỗi chấm 1 lệnh, rê / chạm để xem.`, `Best average when held <b>${bestH.t}</b> (${pctB(bestH.av)}/trade), worst at <b>${worstH.t}</b> (${pctB(worstH.av)}/trade). Log time axis – one dot per trade.`)) : note(bi("Trục ngang chia theo log – mỗi chấm 1 lệnh, rê / chạm để xem.", "Log time axis – one dot per trade."))), `${F.length} ${bi("lệnh", "trades")}`);
  // ---- ④ Lời bỏ lỡ: đỉnh lời từng chạm so với lúc đóng
  const mKey = (r) => `${r.env}|${r.k}|${String(r.t2).slice(0, 19)}`;
  const pkOf = (r) => (Array.isArray(r.dx) && isNum(+r.dx[0]) && r.dx[0] !== null ? { pk: +r.dx[0], mn: isNum(+r.dx[1]) ? +r.dx[1] : null, src: "bot" } : MFE_C[mKey(r)] ? { pk: MFE_C[mKey(r)][0], mn: MFE_C[mKey(r)][1], src: "k" } : null);
  const mfeHtml = () => {
    const M = F.map((r) => { const p = pkOf(r); if (!p) return null; const re = r.mv * 100; return { r, pk: Math.max(p.pk, re), mn: p.mn, re, gb: Math.max(0, Math.max(p.pk, re) - re) }; }).filter(Boolean);
    const todo = F.filter((r) => !pkOf(r) && /:F$/.test(r.k) && r.hold >= 60 && r.hold <= 7 * 86400).length;
    if (!M.length) return `<p class="muted">${todo ? bi(`Đang đọc nến Binance cho ${todo} lệnh…`, `Reading Binance candles for ${todo} trades…`) : bi("Chưa có dữ liệu đỉnh lời.", "No peak data yet.")}</p>`;
    const W2 = M.filter((m) => m.pk > 0), kp = W2.length ? sum(W2, (m) => m.re) / sum(W2, (m) => m.pk) * 100 : null;
    const gbUsd = (m) => m.gb / 1e4 * m.r.N, top = M.slice().sort((a, b) => gbUsd(b) - gbUsd(a)).slice(0, 8);
    const gr = G.map((g) => { const a = M.filter((m) => stGrp(m.r) === g); return a.length ? [stGN(g), pctB(sum(a, (m) => m.gb) / a.length), "", `${bi("đỉnh TB", "avg peak")} ${pctB(sum(a, (m) => m.pk) / a.length)} · ${bi("chốt TB", "avg exit")} ${pctB(sum(a, (m) => m.re) / a.length)} · ${a.length} ${bi("lệnh", "trades")}`] : null; }).filter(Boolean);
    return stg([[bi("Giữ được của đỉnh", "Kept of the peak"), isNum(kp) ? nf(kp, 0) + "%" : "—", kp >= 60 ? "up" : kp < 35 ? "down" : "", bi("lệnh từng lời: tổng chốt được ÷ tổng đỉnh lời", "trades that went green: total exit ÷ total peak")], [bi("Trả lại ≈", "Gave back ≈"), j$(-sum(M, gbUsd)), "down", bi(`${M.length} lệnh – nếu đóng ngay ở đỉnh (không thể làm mọi lần)`, `${M.length} trades – if closed at the very top (not always possible)`)], ...gr.map((x) => [`${x[0]} ${bi("trả lại TB", "avg giveback")}`, x[1].replace(/^\+/, ""), "", x[3]])])
      + tb([bi("Lệnh", "Trade"), bi("Đỉnh lời", "Peak"), bi("Lúc đóng", "Exit"), bi("Trả lại", "Gave back")], top.map((m) => `<tr><td class="l">${stGRP0(m.r)} <b>${esc(String(m.r.k).split(":")[0])}</b> <span class="${m.r.side > 0 ? "up" : "down"}">${m.r.side > 0 ? "L" : "S"}</span> <small class="faint">${jTm(m.r.t2)}</small></td><td class="up">${pctB(m.pk)}</td><td class="${cls(m.re)}">${pctB(m.re)}</td><td class="down">${pctB(-m.gb)} <small class="faint">≈ ${j$(-gbUsd(m))}</small></td></tr>`))
      + note(bi(`Đỉnh lời = giá đi có lợi xa nhất trong lúc giữ (lệnh bot & lệnh tay mới: máy chủ ghi; lệnh tay cũ: đọc nến 1 phút / 15 phút của Binance – ước tính). % tính trên giá trị lệnh, trước phí.${todo ? ` Đang đọc thêm ${todo} lệnh…` : ""}`, `Peak = the furthest favourable move while held (bot & new manual trades: server log; older manual: Binance 1m/15m candles – estimate). % of trade value, before fees.${todo ? ` Reading ${todo} more…` : ""}`));
  };
  const stGRP0 = (r) => ST_GRP[stGrp(r)][0];
  const p4 = `<div id="stMfe">${panel(bi("🎯 Lời bỏ lỡ – đỉnh lời so với lúc đóng", "🎯 Missed profit – peak vs exit"), mfeHtml())}</div>`;
  // ---- ④b 🛡️ Nếu lệnh tay Short có cắt lỗ (Jason 15/12/2026): dùng mức lỗ sâu nhất THẬT của từng lệnh tay Short đã đóng → với mỗi mức cắt: bao nhiêu lệnh chạm mức
  //      (trong đó bao nhiêu lệnh lẽ ra thắng = cắt oan), lời/lỗ thật của các lệnh đó so với nếu đã cắt ở mức ấy (mức + 0,5% trượt giá, phí như lệnh thật).
  //      Số liệu để anh tự chọn mức cho 🛡️ lưới an toàn lệnh tay (Thiết lập → 💵 Binance) – không phải khuyến nghị, không tự đổi thiết lập.
  const MSL_LV = [15, 20, 30, 50, 85];
  const mslShorts = () => F.filter((r) => stGrp(r) === "man" && r.side < 0 && /:F$/.test(r.k));
  const mslHtml = () => {
    const S0 = mslShorts(), M = S0.map((r) => ({ r, p: pkOf(r) })).filter((x) => x.p && isNum(x.p.mn)), miss = S0.filter((r) => !pkOf(r)), todo = miss.filter((r) => r.hold >= 60 && r.hold <= 7 * 86400).length, nod = miss.length - todo;      // todo: trình duyệt đang đọc nến; nod: giữ < 1 phút / > 7 ngày – chờ máy chủ riêng ghi
    if (!M.length) return `<p class="muted">${todo ? bi(`Đang đọc nến Binance cho ${todo} lệnh tay Short…`, `Reading Binance candles for ${todo} manual shorts…`) : bi("Chưa có số liệu mức lỗ sâu nhất – máy chủ riêng sẽ ghi sau khi cập nhật.", "No worst-drawdown data yet – your server logs it after the update.")}</p>`;
    const act = sum(M, (x) => x.r.pnl), nW = M.filter((x) => x.r.pnl > 0).length, MC = X.cfg || {}, cur = +MC.lv_mslP > 0 ? +MC.lv_mslP : 50;
    const R = MSL_LV.map((L) => { const hit = M.filter((x) => -x.p.mn >= L * 100), a = sum(hit, (x) => x.r.pnl), st = sum(hit, (x) => -((L + 0.5) / 100) * x.r.N - (x.r.fee || 0)); return { L, n: hit.length, w: hit.filter((x) => x.r.pnl > 0).length, a, st, d: st - a }; });
    const deep = M.slice().sort((x, y) => x.p.mn - y.p.mn).slice(0, 6), nBig = M.filter((x) => x.r.mv <= -15).length;
    const tDeep = tb([bi("Lệnh đi ngược sâu nhất", "Deepest adverse moves"), bi("Sâu nhất", "Worst"), bi("Lúc đóng", "Exit"), bi("Lời / lỗ", "P/L")], deep.map((x) => `<tr><td class="l"><b>${esc(String(x.r.k).split(":")[0])}</b> <small class="faint">${jTm(x.r.t2)} · ${bi("giữ", "held")} ${jHold(x.r.hold)}</small></td><td class="down">${pctB(Math.min(0, x.p.mn))}</td><td class="${cls(x.r.mv)}">${pctB(x.r.mv * 100)}</td><td class="${cls(x.r.pnl)}">${j$(x.r.pnl)}</td></tr>`));
    return stg([[bi("Lệnh tay Short có số liệu", "Manual shorts with data"), `${M.length}`, "", `${bi("thắng", "won")} ${nW}/${M.length}${todo + nod ? ` · ${bi(`${todo + nod} lệnh chưa có số`, `${todo + nod} without data`)}` : ""}`], [bi("Lời / lỗ thật", "Actual P/L"), j$(act), cls(act), bi("sau phí & funding, không có cắt lỗ nào thêm", "after fees & funding, no added stop")], [bi("Lệnh lỗ từ 15% giá trở lên", "Trades that lost 15%+"), `${nBig}`, nBig ? "down" : "", bi("càng ít lệnh thì bảng dưới càng phụ thuộc vào vài lệnh", "the fewer, the more the table hinges on a few trades")]])
      + tb([bi("Mức cắt", "Stop at"), bi("Lệnh chạm", "Hit"), bi("Cắt oan", "Cut winners"), bi("Lời / lỗ thật", "Actual P/L"), bi("Nếu đã cắt", "If stopped"), bi("Chênh lệch", "Difference"), bi("Tổng sẽ là", "New total")],
        R.map((x) => `<tr><td class="l">+${x.L}%${MC.lv_msl && x.L === cur ? ` <span class="pill">${bi("đang chọn", "current")}</span>` : ""}</td><td>${x.n}</td><td class="${x.w ? "down" : ""}">${x.w}</td><td class="${cls(x.a)}">${x.n ? j$(x.a) : "—"}</td><td class="${cls(x.st)}">${x.n ? j$(x.st) : "—"}</td><td class="${cls(x.d)}"><b>${x.n ? j$(x.d) : "—"}</b></td><td class="${cls(act + x.d)}">${j$(act + x.d)}</td></tr>`))
      + note(bi(`<b>Lệnh chạm</b>: số lệnh mà giá từng đi ngược ≥ mức đó so với giá vào trong lúc giữ – có lưới an toàn ở mức ấy thì lệnh đã bị cắt tại đó; <b>cắt oan</b>: trong số đó bao nhiêu lệnh thật ra đã đóng có lời (lẽ ra thắng mà bị cắt). <b>Lời / lỗ thật</b> và <b>nếu đã cắt</b> (mức + 0,5% trượt giá, phí như lệnh thật) tính trên chính các lệnh chạm mức. <b>Chênh lệch dương</b> = có cắt lỗ thì tốt hơn; <b>âm</b> = cắt oan nhiều hơn cứu. <b>Tổng sẽ là</b>: lời / lỗ của các lệnh tay Short có số liệu trong khoảng này nếu có mức cắt đó.`,
        `<b>Hit</b>: trades where price went at least that far against entry while held – a safety stop there would have closed them; <b>cut winners</b>: how many of those actually closed green. <b>Actual P/L</b> and <b>if stopped</b> (level + 0.5% slippage, fees as paid) cover those trades only. <b>Positive difference</b> = the stop helps; <b>negative</b> = it cuts more winners than it saves. <b>New total</b>: P/L of the manual shorts with data in range, with that stop.`))
      + tDeep
      + note(bi(`Mức lỗ sâu nhất = giá đi ngược xa nhất trong lúc giữ so với giá vào bình quân: máy chủ ghi theo giá mark, không tính phút vào lệnh và phút đóng lệnh (lệnh cũ: nến 1 phút / 15 phút của Binance – ước tính; lệnh vào thêm nhiều lần chỉ gần đúng). Phép tính giả định đơn giản: cắt đúng mức + 0,5% trượt giá, không tính funding của lệnh bị cắt, không tính việc mức cắt bị lùi về trước giá thanh lý khi dùng đòn bẩy (đòn bẩy cao thì thực tế chạm sớm hơn bảng này). Đây là số của các lệnh ĐÃ QUA trong khoảng đang chọn – không bảo đảm tương lai, không phải khuyến nghị; mức cắt do anh chọn.${todo ? ` Đang đọc thêm ${todo} lệnh…` : ""}${nod ? ` ${nod} lệnh giữ dưới 1 phút / trên 7 ngày chờ máy chủ riêng ghi.` : ""}`,
        `Worst move = the furthest price went against the average entry while held: server log at mark price, excluding the entry and exit minutes (older trades: Binance 1m / 15m candles – estimate; scaled-in trades are approximate). Simplified: stop at the level + 0.5% slippage, no funding on stopped trades, and the pull-back of the stop in front of the liquidation price under leverage is not modelled (high leverage hits sooner than shown). Past trades in the selected range only – no guarantee, not advice; the level is yours to choose.${todo ? ` Reading ${todo} more…` : ""}${nod ? ` ${nod} trades held under 1 min / over 7 days wait for the server log.` : ""}`))
      + `<p class="sc-cap"><a class="btn sm" href="#/bot/scalp" data-stset="1">${bi("⚙️ Bật / chỉnh lưới an toàn ở Thiết lập →", "⚙️ Safety-net setting →")}</a></p>`;
  };
  const mslBind = () => $$("[data-stset]").forEach((a) => (a.onclick = () => { window.__scTab = "set"; lsSet("sctab", "set"); }));
  // ---- ④c ⏭ Sau khi anh đóng tay – đóng sớm hay đóng đúng? (Jason 19/12/2026): mỗi lệnh tay đã đóng → giá đi tiếp trong 24 giờ sau lúc đóng (theo chiều lệnh, so với giá đóng).
  //      Đóng sớm = sau đó giá còn đi tiếp có lợi ≥ 3% và 24 giờ sau vẫn ≥ +1%; đóng đúng = 24 giờ sau giá đã quay ngược ≥ 1%. Chỉ là số liệu để anh tự rút kinh nghiệm.
  const afMan = () => F.filter((r) => stGrp(r) === "man" && /:F$/.test(r.k) && r.x > 0 && Date.now() - jT(r.t2) >= 3600e3);
  const afOf = (r) => { const a = AF_C[mKey(r)]; return Array.isArray(a) && a.length >= 6 ? { p1: a[0], p4: a[1], p24: a[2], best: a[3], worst: a[4], mins: a[5] } : null; };
  const afV = (a) => (a.mins < 1440 ? "wait" : a.best >= 300 && a.p24 >= 100 ? "early" : a.p24 <= -100 ? "right" : "flat");
  const afHtml = () => {
    const S0 = afMan(), M = S0.map((r) => ({ r, a: afOf(r) })).filter((x) => x.a), todo = S0.length - M.length;
    if (!M.length) return `<p class="muted">${todo ? bi(`Đang đọc nến Binance sau lúc đóng cho ${todo} lệnh tay…`, `Reading Binance candles after close for ${todo} manual trades…`) : bi("Chưa có lệnh tay đã đóng hơn 1 giờ trong khoảng này.", "No manual trade closed more than 1 hour ago in this range.")}</p>`;
    const D = M.filter((x) => x.a.mins >= 1440), N = (x) => x.r.q * x.r.x, usd = (x, b) => b / 1e4 * N(x);
    const E = D.filter((x) => afV(x.a) === "early"), R = D.filter((x) => afV(x.a) === "right"), miss = sum(D, (x) => usd(x, x.a.p24));
    const pc0 = (a, n) => (n ? nf(a.length / n * 100, 0) + "%" : "—"), avg = (f) => (D.length ? sum(D, f) / D.length : null);
    const top = D.slice().sort((x, y) => usd(y, y.a.p24) - usd(x, x.a.p24)), lst = [...top.slice(0, 6), ...top.slice(-4).reverse().filter((x) => !top.slice(0, 6).includes(x))];
    const vTxt = { early: [bi("đóng sớm", "early"), "up"], right: [bi("đóng đúng", "right"), "down"], flat: [bi("trung tính", "neutral"), ""], wait: [bi("chưa đủ 24 giờ", "< 24 h"), "faint"] };
    return stg([[bi("Lệnh tay có số liệu 24 giờ", "Manual trades with 24 h data"), `${D.length}`, "", `${M.length - D.length ? bi(`${M.length - D.length} lệnh chưa đủ 24 giờ`, `${M.length - D.length} under 24 h`) : ""}${todo ? ` · ${bi(`đang đọc ${todo} lệnh`, `reading ${todo}`)}` : ""}`],
        [bi("Đóng sớm", "Closed early"), pc0(E, D.length), E.length ? "up" : "", bi(`${E.length} lệnh: sau đó giá còn đi có lợi ≥ 3%, 24 giờ sau vẫn ≥ +1%`, `${E.length} trades: price ran on ≥ 3% your way and was still ≥ +1% after 24 h`)],
        [bi("Đóng đúng", "Closed right"), pc0(R, D.length), R.length ? "down" : "", bi(`${R.length} lệnh: 24 giờ sau giá đã quay ngược ≥ 1%`, `${R.length} trades: 24 h later price had turned ≥ 1% against`)],
        [bi("Nếu giữ thêm 24 giờ", "If held 24 h more"), D.length ? j$(miss) : "—", cls(miss), bi(`trên ${D.length} lệnh, trước phí · TB sau 1 giờ ${pctB(avg((x) => x.a.p1))}, sau 4 giờ ${pctB(avg((x) => x.a.p4))}, sau 24 giờ ${pctB(avg((x) => x.a.p24))}`, `over ${D.length} trades, before fees · avg after 1 h ${pctB(avg((x) => x.a.p1))}, 4 h ${pctB(avg((x) => x.a.p4))}, 24 h ${pctB(avg((x) => x.a.p24))}`)]])
      + tb([bi("Lệnh tay", "Manual trade"), bi("Sau 1 giờ", "+1 h"), bi("Sau 4 giờ", "+4 h"), bi("Sau 24 giờ", "+24 h"), bi("Có lợi xa nhất", "Best"), bi("Nhận xét", "Verdict")],
        (lst.length ? lst : M.slice(0, 8)).map((x) => { const v = vTxt[afV(x.a)]; return `<tr><td class="l"><b>${esc(String(x.r.k).split(":")[0])}</b> <span class="${x.r.side > 0 ? "up" : "down"}">${x.r.side > 0 ? "L" : "S"}</span> <small class="faint">${bi("đóng", "closed")} ${jTm(x.r.t2)}</small></td><td class="${cls(x.a.p1)}">${pctB(x.a.p1)}</td><td class="${cls(x.a.p4)}">${pctB(x.a.p4)}</td><td class="${cls(x.a.p24)}">${x.a.mins >= 1440 ? pctB(x.a.p24) : "—"}</td><td class="up">${pctB(x.a.best)}</td><td class="${v[1]}">${v[0]}</td></tr>`; }))
      + note(bi("% = giá đi tiếp sau lúc anh đóng, so với giá đóng, theo chiều của lệnh (dương = giá còn đi có lợi cho lệnh đó, tức là đóng sớm; âm = giá quay ngược, tức là đóng đúng). Đọc nến 15 phút của Binance – ước tính, trước phí. Số lệnh ít thì chưa đủ để kết luận.",
        "% = how price moved after you closed, from the exit price, in the trade's direction (positive = it kept going your way, you closed early; negative = it turned, you closed right). Binance 15-minute candles – estimate, before fees. Small samples aren't conclusive."));
  };
  const p4c = afMan().length ? `<div id="stAf" class="st-full">${panel(bi("⏭ Sau khi anh đóng tay – đóng sớm hay đúng?", "⏭ After you closed – early or right?"), afHtml(), bi("24 giờ sau lúc đóng", "24 h after close"))}</div>` : "";
  async function afPull() {      // tối đa 80 lệnh mỗi lần mở trang, 3 lệnh cùng lúc; xong thì vẽ lại riêng khung ⏭
    const Q = afMan().filter((r) => { const a = afOf(r); return !a || a.mins < 1440; }).slice(-80); if (!Q.length) return;
    const me = location.hash; let k = 0;
    const one = async (r) => { const t2 = jT(r.t2), end = Math.min(t2 + 864e5, Date.now()), sym = String(r.k).split(":")[0] + "USDT";
      try { const K = (await fetchJ(`https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(sym)}&interval=15m&startTime=${t2}&endTime=${end}&limit=97`, 9000) || []).filter((x) => +x[0] >= t2 - 9e5 && +x[2] > 0);
        if (!K.length) return;
        const b = (v) => Math.round(r.side * (v / r.x - 1) * 1e4), at = (h) => { const c = K.filter((x) => +x[0] + 9e5 <= t2 + h * 3600e3).pop(); return c ? b(+c[4]) : b(+K[K.length - 1][4]); };
        const mins = Math.round((Math.min(+K[K.length - 1][0] + 9e5, end) - t2) / 6e4), hi = Math.max(...K.map((x) => +x[2])), lo = Math.min(...K.map((x) => +x[3]));
        AF_C[mKey(r)] = [at(1), at(4), at(24), Math.max(0, r.side > 0 ? b(hi) : b(lo)), Math.min(0, r.side > 0 ? b(lo) : b(hi)), mins]; } catch (e) { /* bỏ qua – lần sau đọc lại */ } };
    const run = async () => { while (k < Q.length) await one(Q[k++]); };
    await Promise.all([run(), run(), run()]);
    { const ks = Object.keys(AF_C); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((x) => delete AF_C[x]); lsSet("afc", AF_C); }
    if (location.hash !== me) return; const box = $("#stAf"); if (box) { box.innerHTML = panel(bi("⏭ Sau khi anh đóng tay – đóng sớm hay đúng?", "⏭ After you closed – early or right?"), afHtml(), bi("24 giờ sau lúc đóng", "24 h after close")); cbMount?.(box); }
  }
  const p4b = mslShorts().length ? `<div id="stMsl" class="st-full">${panel(bi("🛡️ Nếu lệnh tay Short có cắt lỗ", "🛡️ If manual shorts had a stop"), mslHtml(), bi("số liệu thật của anh", "your own trades"))}</div>` : "";
  // ---- ⑤ Bảng xếp hạng coin
  const CO = {}; for (const r of F) { const c = String(r.k).split(":")[0], o = (CO[c] ||= { c, n: 0, w: 0, s: 0, L: 0, Sh: 0, nL: 0, nS: 0 }); o.n++; if (r.pnl > 0) o.w++; o.s += r.pnl; if (r.side > 0) { o.L += r.pnl; o.nL++; } else { o.Sh += r.pnl; o.nS++; } }
  const CL = Object.values(CO).sort((a, b) => b.s - a.s), CT = CL.length > 15 ? [...CL.slice(0, 10), null, ...CL.slice(-5)] : CL;
  const p5 = panel(bi("🏆 Bảng xếp hạng coin", "🏆 Coin leaderboard"), tb([bi("Coin", "Coin"), bi("Lệnh · thắng", "Trades · won"), bi("Ròng", "Net"), "Long", "Short"], CT.map((o) => (!o ? `<tr class="st-gap"><td colspan="5">⋯</td></tr>` : `<tr><td class="l"><a href="#/c/${enc(o.c)}"><b>${esc(o.c)}</b></a></td><td>${o.n} <small class="faint">· ${nf(o.w / o.n * 100, 0)}%</small></td><td class="${cls(o.s)}" title="${esc(bi(`TB ${j$(o.s / o.n)}/lệnh`, `avg ${j$(o.s / o.n)}/trade`))}"><b>${j$(o.s)}</b></td><td class="${o.nL ? cls(o.L) : "faint"}" title="${o.nL} ${bi("lệnh Long", "longs")}">${o.nL ? j$(o.L) : "—"}</td><td class="${o.nS ? cls(o.Sh) : "faint"}" title="${o.nS} ${bi("lệnh Short", "shorts")}">${o.nS ? j$(o.Sh) : "—"}</td></tr>`)))
    + note(bi("Xếp theo lời/lỗ ròng sau phí. Nhiều coin thì hiện 10 mã tốt nhất và 5 mã kém nhất. Chạm tên coin để mở trang phân tích.", "Sorted by net P/L after fees. With many coins: top 10 and bottom 5. Tap a coin to open its page.")), `${CL.length} coin`);
  // ---- ⑦ Mức rủi ro theo thời gian: giá trị lệnh đang mở (dựng lại từ giờ vào / giờ ra của từng lệnh + lệnh đang mở)
  const LV = X.live || {}, now = Date.now(), OPEN = [];
  if (env !== "paper") { for (const p of (LV.man?.env || LV.env) === env || env === "all" ? LV.man?.pos || [] : []) if (+p.amt && +p.ep > 0) OPEN.push({ a: jT(p.t1) || now - 3600e3, b: now, N: Math.abs(p.amt) * p.ep }); for (const e of (LV.env === env || env === "all") ? LV.ev || [] : []) if (e.pos?.q > 0) OPEN.push({ a: jT(e.t0) || now, b: now, N: e.pos.q * e.pos.ap }); }
  if (env === "paper" || env === "all") for (const [, p] of Object.entries(X.pos || {})) if (p.q > 0) OPEN.push({ a: +p.t0 || now, b: now, N: p.q * p.e });
  const IVs = [...F.map((r) => ({ a: jT(r.t1), b: jT(r.t2), N: r.N })), ...OPEN].filter((x) => isNum(x.a) && isNum(x.b) && x.b >= x.a);
  const t0 = from ? Date.parse(from + "T00:00:00Z") - 7 * 3600e3 : Math.min(...IVs.map((x) => x.a)), stp = Math.max(15 * 60e3, Math.ceil((now - t0) / 320 / 60e3) * 60e3), SM = [];
  for (let t = t0; t <= now; t += stp) { let n = 0, s2 = 0; for (const x of IVs) if (x.a <= t + stp && x.b >= t) { n++; s2 += x.N; } SM.push({ t, n, s: s2 }); }
  const on = SM.filter((x) => x.n), mxN = Math.max(0, ...SM.map((x) => x.n)), mxS = Math.max(0, ...SM.map((x) => x.s));
  const sl = (() => { const M2 = LV.man; if (!M2 || env === "paper") return ""; const P = (M2.pos || []).filter((p) => +p.amt), no = P.filter((p) => !(M2.ord?.[p.sym] || []).some((o) => /^STOP/.test(o.type || ""))); return P.length ? bi(` Lúc này: ${P.length} lệnh tay đang mở, <b class="${no.length ? "down" : "up"}">${no.length} chưa đặt cắt lỗ</b>.`, ` Right now: ${P.length} manual trades open, <b class="${no.length ? "down" : "up"}">${no.length} without a stop</b>.`) : ""; })();
  const tl = (t) => { const d = new Date(t + 7 * 3600e3).toISOString(); return `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 13)}h`; };
  const p7 = panel(bi("🛡 Mức rủi ro theo thời gian", "🛡 Exposure over time"), stg([[bi("Thời gian có lệnh", "Time in market"), nf(on.length / Math.max(1, SM.length) * 100, 0) + "%", "", bi("trong khoảng đang xem", "of the range")], [bi("Cùng lúc nhiều nhất", "Max concurrent"), `${mxN} ${bi("lệnh", "trades")}`, mxN >= 5 ? "warn" : ""], [bi("Giá trị mở cao nhất", "Peak open value"), usd2(mxS), "", bi(`TB khi có lệnh ${usd2(on.length ? sum(on, (x) => x.s) / on.length : 0)}`, `avg when in market ${usd2(on.length ? sum(on, (x) => x.s) / on.length : 0)}`)]])
    + lineSvg([{ name: bi("Giá trị lệnh đang mở", "Open position value"), color: stCol("bot"), width: 1.6, pts: SM.map((x) => ({ x: tl(x.t), y: +x.s.toFixed(2), tip: `${x.n} ${bi("lệnh", "trades")}` })) }], { h: 170, dec: 0, zero: true, fmt: (v) => "$" + nf(v, 0) })
    + note(bi(`Dựng lại từ giờ vào – giờ ra của từng lệnh (cả bot lẫn lệnh tay), mỗi điểm ~${nf(stp / 3600e3, stp < 3600e3 ? 2 : 1)} giờ.${sl}`, `Rebuilt from each trade's entry / exit times (bot and manual), one point per ~${nf(stp / 3600e3, 1)} h.${sl}`)), "");
  // ---- ⑧ Phí, funding & trượt giá theo tuần
  const wk = (d) => { const t = new Date(d + "T00:00:00Z"), wd = (t.getUTCDay() + 6) % 7; return new Date(t.getTime() - wd * 864e5).toISOString().slice(0, 10); };
  const WK = {}; for (const r of F) { const o = (WK[wk(r.d)] ||= { f: 0, fu: 0, sl: 0, g: 0 }); o.f += r.fee; o.fu += -r.fund; o.g += r.g; if (Array.isArray(r.dx) && isNum(+r.dx[3]) && r.dx[3] !== null) o.sl += Math.max(0, +r.dx[3]) / 1e4 * r.N; }
  const WL = Object.keys(WK).sort(), tf = sum(F, (r) => r.fee), tfu = -sum(F, (r) => r.fund), tsl = sum(Object.values(WK), (o) => o.sl), tg = sum(F, (r) => Math.max(0, r.g)), tc = tf + tfu + tsl;
  const p8 = panel(bi("💸 Phí, funding & trượt giá", "💸 Fees, funding & slippage"), stg([[bi("Phí sàn", "Fees"), j$(-tf), "down"], ["Funding", j$(-tfu), cls(-tfu), tfu > 0 ? bi("tổng đã trả", "net paid") : bi("tổng nhận về", "net received")], [bi("Trượt giá lúc đóng (ước)", "Exit slippage (est.)"), j$(-tsl), tsl ? "down" : "", bi("lệnh bot có nhật ký thoát", "bot trades with exit log")], [bi("Chi phí / lời trước phí", "Costs / gross profit"), tg > 0 ? nf(tc / tg * 100, 0) + "%" : "—", tg > 0 && tc / tg > 0.3 ? "warn" : "", bi("tính trên các lệnh lời", "on winning trades")]])
    + lineSvg([{ name: bi("Chi phí mỗi tuần", "Costs per week"), bars: true, color: css("--down"), pts: WL.map((w) => { const o = WK[w], c = o.f + o.fu + o.sl; return { x: dd(w), y: +c.toFixed(3), tip: `${bi("phí", "fees")} ${usd2(o.f)} · funding ${usd2(o.fu)} · ${bi("trượt", "slip")} ${usd2(o.sl)}${o.g > 0 ? ` · ${nf(c / o.g * 100, 0)}% ${bi("lời trước phí", "of gross")}` : ""}` }; }) }], { h: 150, dec: 2, zero: true })
    + note(bi("Cột = phí + funding đã trả + trượt giá ước tính, theo tuần (thứ Hai). Rê / chạm cột để xem từng phần.", "Bars = fees + funding paid + estimated slippage per week (Mondays). Hover a bar for the breakdown.")), "");
  // ---- ⑩ Bot theo độ lớn cú sốc
  const HK = F.filter((r) => stGrp(r) === "bot" && r.strat === "hook" && isNum(+r.R) && +r.R);
  const RB = [[0, 300, "< 3%"], [300, 400, "3–4%"], [400, 600, "4–6%"], [600, 1000, "6–10%"], [1000, 1e9, "> 10%"]].map(([a, b, t]) => { const R = HK.filter((r) => Math.abs(+r.R) >= a && Math.abs(+r.R) < b); return { t, R, n: R.length, w: win(R), av: R.length ? sum(R, (r) => r.bps) / R.length : null, s: sum(R, (r) => r.pnl), nL: R.filter((r) => r.side > 0).length }; }).filter((x) => x.n);
  const p10 = !HK.length ? "" : panel(bi("🪝 Bot Bắt râu sập theo độ lớn cú sốc", "🪝 Wick Catcher by shock size"), lineSvg([{ name: bi("TB / lệnh", "Avg / trade"), bars: true, pts: RB.map((x) => ({ x: x.t, y: +(x.av / 100).toFixed(3), tip: `${x.n} ${bi("lệnh", "trades")} · ${bi("thắng", "won")} ${x.w}/${x.n} · ${j$(x.s)}`, tc: x.av >= 0 ? "up" : "down" })) }], { h: 140, dec: 2, zero: true, fmt: (v) => nf(v, 1) + "%" })
    + tb([bi("Cú sốc", "Shock"), bi("Lệnh", "Trades"), "Long / Short", bi("Thắng", "Won"), bi("TB / lệnh", "Avg / trade"), bi("Tổng", "Total")], RB.map((x) => `<tr><td class="l">${x.t}</td><td>${x.n}</td><td>${x.nL} / ${x.n - x.nL}</td><td>${nf(x.w / x.n * 100, 0)}%</td><td class="${cls(x.av)}">${pctB(x.av)}</td><td class="${cls(x.s)}">${j$(x.s)}</td></tr>`))
    + note(bi("Cú sốc = mức sập / vọt trong 1 phút lúc bot phát hiện. Số lệnh ít thì chưa đủ để kết luận – chỉ đổi ngưỡng bot khi anh quyết định.", "Shock = the 1-minute crash / spike when the bot fired. Small samples aren't conclusive – thresholds change only when you decide.")), `${HK.length} ${bi("lệnh", "trades")}`);
  { if (rStale(H0)) return; } app().innerHTML = head + `<div class="st-wrap">${p6}${p3}${p4}${p4c}${p4b}${p5}${p7}${p8}${p10}</div>`; bind(); mslBind(); cbMount?.(app());
  afPull();      // ⏭ đọc nến SAU lúc đóng của lệnh tay (chạy song song với đọc đỉnh lời bên dưới)
  // đọc đỉnh lời / sụt sâu nhất của lệnh tay từ nến Binance (tối đa 60 lệnh mỗi lần mở, 3 lệnh cùng lúc), xong thì vẽ lại riêng khung Lời bỏ lỡ
  const Q0 = F.filter((r) => !pkOf(r) && /:F$/.test(r.k) && r.hold >= 60 && r.hold <= 7 * 86400), isMS = (r) => stGrp(r) === "man" && r.side < 0;
  const Q = [...Q0.filter(isMS).slice(-90), ...Q0.filter((r) => !isMS(r)).slice(-60)].slice(0, 120); if (!Q.length) return;      // lệnh tay Short trước (bảng 🛡️ cần mức lỗ sâu nhất của chúng)
  const me = location.hash; let done = 0, k = 0;
  const one = async (r) => { const iv = r.hold <= 6 * 3600 ? "1m" : "15m", sym = String(r.k).split(":")[0] + "USDT";
    try { const K = await fetchJ(`https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(sym)}&interval=${iv}&startTime=${jT(r.t1)}&endTime=${jT(r.t2)}&limit=1500`, 9000);
      if (Array.isArray(K) && K.length) { const hi = Math.max(...K.map((x) => +x[2])), lo = Math.min(...K.map((x) => +x[3])), pk = (r.side > 0 ? hi / r.e - 1 : 1 - lo / r.e) * 1e4, mn = (r.side > 0 ? lo / r.e - 1 : 1 - hi / r.e) * 1e4; MFE_C[mKey(r)] = [Math.round(pk), Math.round(mn)]; } } catch (e) { /* bỏ qua */ } done++; };
  const run = async () => { while (k < Q.length) { const r = Q[k++]; await one(r); } };
  await Promise.all([run(), run(), run()]);
  { const ks = Object.keys(MFE_C); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((x) => delete MFE_C[x]); lsSet("mfe", MFE_C); }
  if (location.hash !== me) return; const box = $("#stMfe"); if (box) { box.innerHTML = panel(bi("🎯 Lời bỏ lỡ – đỉnh lời so với lúc đóng", "🎯 Missed profit – peak vs exit"), mfeHtml()); cbMount?.(box); }
  { const b2 = $("#stMsl"); if (b2) { b2.innerHTML = panel(bi("🛡️ Nếu lệnh tay Short có cắt lỗ", "🛡️ If manual shorts had a stop"), mslHtml(), bi("số liệu thật của anh", "your own trades")); mslBind(); cbMount?.(b2); } }
}

// Khoảng thời gian (Sổ lệnh · Phân tích): nút phân đoạn thay cho <select> – menu gốc của iOS bung đè lên chính nút lọc
function jRgSeg() { const J = (window.__J ||= { R: 30, st: "all", res: "all", q: "", lim: 100 }); return `<div class="bseg jrg" role="group" aria-label="${bi("Khoảng thời gian", "Range")}">${[[7, bi("7 ngày", "7D")], [30, bi("30 ngày", "30D")], [90, bi("90 ngày", "90D")], ["all", bi("Tất cả", "All")]].map(([v, t]) => `<button type="button" data-jrg="${v}" class="${J.R === v ? "on" : ""}" aria-pressed="${J.R === v}">${t}</button>`).join("")}</div>`; }
function jRgBind(re) { const J = window.__J; $$("[data-jrg]").forEach((b) => (b.onclick = () => { const v = b.dataset.jrg === "all" ? "all" : +b.dataset.jrg; if (J.R === v) return; J.R = v; re(); })); }

// 💵 ƯỚC TÍNH lời / lỗ NẾU CHẠM giá chốt / cắt lỗ (đặt ngay sau giá): (giá đó − giá vào) × khối lượng × chiều − phí mở lệnh (f0, đã trả) − phí đóng lệnh; chưa tính funding
//   (Jason 06/12: thẻ ghi +0,0x mà chốt sổ lỗ – trước chỉ trừ phí đóng, quên phí mở)
function pxEst(sd, q, e, x, frPct, mg, f0 = 0, add = 0) {
  if (!(q > 0) || !(e > 0) || !(x > 0)) return "";
  const v = sd * q * (x - e) - (+f0 || 0) - q * x * (frPct || 0) / 100 + (+add || 0) /* add = funding đã nhận/trả + phần đã chốt trước – số chốt sổ có cả 2 (06/12) */, pc = mg > 0 ? v / mg * 100 : sd * (x / e - 1) * 100;      // mg (ký quỹ): % = lời/lỗ so với tiền bỏ vào lệnh – khớp "% lệnh" ở đầu thẻ
  return ` <span class="k-est ${v >= 0 ? "up" : "down"}" title="${mg > 0 ? bi("Ước tính nếu chạm giá này: chênh giá × khối lượng, đã trừ phí mở & đóng lệnh, gồm funding đã nhận/trả tới giờ. % = so với tiền ký quỹ của lệnh.", "Estimate if this price is hit: price move × size, after opening & closing fees, incl. funding so far. % = of the trade's margin.") : bi("Ước tính nếu chạm giá này: chênh giá × khối lượng, đã trừ phí mở & đóng lệnh, gồm funding tới giờ", "Estimate if this price is hit: price move × size, after opening & closing fees, incl. funding so far")}">≈ ${v >= 0 ? "+" : "−"}${usd2(Math.abs(v))} <i>${pc >= 0 ? "+" : "−"}${nf(Math.abs(pc), 1)}%</i></span>`;
}

// 🎯 KHỐI MỨC GIÁ THỐNG NHẤT trên thẻ lệnh: mỗi mức (chốt lời · cắt lỗ · thanh lý) 1 hàng cùng khuôn – chấm màu · tên + còn cách bao xa (chạy theo giá) · giá · ≈ lời/lỗ nếu chạm
// o = { k, sd, q, e, m, fr, sl, tp, liq, mt, lev, pSl, pTp, noSl, slTag, top }      (slTag: nhãn nhỏ sau chữ "Cắt lỗ", vd 🛡️ lưới an toàn · top: mã (vd FIGHTUSDT) → hiện nút 💉 Nạp ký quỹ ở dòng Thanh lý, chỉ vị thế cô lập đang có trên Binance)
function lvRows(o) {
  const { k, sd, q, e, fr } = o, f0 = +o.f0 || 0, ad = (+o.fund || 0) + (+o.rp || 0), m = o.m > 0 ? o.m : e, MG = o.lev > 0 && q > 0 && e > 0 ? (q * e) / o.lev : 0;      // có đòn bẩy (lệnh thật) → % theo ký quỹ
  const dist = (x) => (m > 0 && x > 0 ? bi(`cách ${nf(Math.abs(x / m - 1) * 100, 1)}%`, `${nf(Math.abs(x / m - 1) * 100, 1)}% away`) : "");
  const g = (x) => (k && x > 0 ? `<small class="lv-g" data-ldst="${esc(k)}" data-px="${x}">${dist(x)}</small>` : "");
  const pend = (on) => (on ? ` <span class="pend" title="${bi("đang đặt trên Binance…", "placing on Binance…")}">⏳</span>` : "");
  const row = (c, lb, x, est, extra = "", attrs = "", tip = "") => `<div class="lv ${c}"${attrs}><i class="lv-d"></i><span class="lv-l"${tip ? ` title="${esc(tip)}"` : ""}><b>${lb}</b>${extra}${g(x)}</span><span class="lv-p">${px(x)}</span>${est || "<span></span>"}</div>`;
  const R = [];
  if (o.tp > 0) R.push(row("k-tp", bi("Chốt lời", "Target"), o.tp, pxEst(sd, q, e, o.tp, fr, MG, f0, ad), pend(o.pTp)));
  for (const t of (o.tps || []).slice().sort((a, b) => sd * (a.px - b.px)))      /* gần giá trước */ R.push(row("k-tp k-tpp", `${bi("Chốt", "Take")} ${t.lb}`, t.px, pxEst(sd, t.q, e, t.px, fr, o.lev > 0 && e > 0 ? (t.q * e) / o.lev : 0, q > 0 ? f0 * t.q / q : 0, q > 0 ? ad * t.q / q : 0), ` <small class="faint">${qty(t.q)} coin</small>${pend(t.pend)}`));      // chốt từng phần: số tiền ước tính chỉ cho phần đó
  if (o.sl > 0) R.push(row("k-sl", bi("Cắt lỗ", "Stop"), o.sl, pxEst(sd, q, e, o.sl, fr, MG, f0, ad), (o.slTag || "") + pend(o.pSl), ` data-lsd="${esc(k || "")}" data-sl="${o.sl}" data-sd="${sd}" data-lm="row"`));
  else if (o.noSl) R.push(`<div class="lv k-sl none"><i class="lv-d"></i><span class="lv-l"><b>${bi("Cắt lỗ", "Stop")}</b></span><span class="lv-x">${o.noSl}</span></div>`);
  if (o.liq > 0) {
    const iso = o.mt === "iso", mg0 = iso && q > 0 && e > 0 ? (q * e) / Math.max(1, o.lev || 1) : null, mg = mg0 && o.iw > 0 ? o.iw : mg0 /* iw: ký quỹ thật đang nằm trong lệnh (gồm phần 💉 nạp thêm) – trước chỉ tính ký quỹ lúc mở nên báo thiếu */, pc = e > 0 ? sd * (o.liq / e - 1) * 100 : null;
    const tip = iso ? bi(`Ký quỹ cô lập: giá chạm mức này thì sàn đóng lệnh, anh mất phần ký quỹ đã bỏ vào lệnh (~${usd2(mg)}), số dư còn lại trong tài khoản không bị đụng tới.`, `Isolated margin: at this price the exchange closes the trade and you lose the margin put into it (~${usd2(mg)}); the rest of your balance is untouched.`)
      : bi("Ký quỹ chéo (cross): cả số dư futures dùng chung để giữ lệnh – lỗ tới mức này là mất gần hết số dư futures (mức này còn đổi theo lời/lỗ các lệnh khác).", "Cross margin: your whole futures balance backs the trade – reaching this price wipes most of it (the level also moves with other positions' P/L).");
    const est = iso && mg ? ` <span class="k-est down" title="${esc(tip)}">≈ −${usd2(mg)} <i>−100%</i></span>` : pxEst(sd, q, e, o.liq, fr, MG, f0, ad);      // cô lập: mất trọn ký quỹ = −100% (trước ghi % chênh giá −96% → lệch với số tiền)
    R.push(row("k-lq", bi("Thanh lý", "Liquidation"), o.liq, est, "", "", tip) + `<small class="lv-n">${iso ? bi("cô lập: chỉ mất ký quỹ của lệnh này", "isolated: only this trade's margin") : bi("chéo: trừ vào cả số dư futures", "cross: whole futures balance")}${o.top && iso ? ` <button type="button" class="sc-topb" data-mtop="${esc(o.top)}" title="${bi("Chuyển thêm USDT từ số dư futures vào ký quỹ của đúng lệnh này: giá thanh lý lùi ra xa, không mở lệnh mới, không đổi khối lượng. Từ 1 USDT (khác Vào thêm – là lệnh mới, sàn bắt từ 5 USDT).", "Move more USDT from your futures balance into this trade's margin: liquidation moves further away, no new order, same size. From 1 USDT (unlike Add, which is a new order with the exchange's 5 USDT minimum).")}">💉 ${bi("Nạp ký quỹ", "Add margin")}</button>` : ""}</small>`);
  }
  return R.length ? `<div class="r3 sc-lvs lvg">${R.join("")}</div>` : "";
}

// 🖼 / ✨ nút trên đầu trang Kết quả & sổ lệnh → tải app-wrap.js khi bấm (không làm nặng lần mở trang)
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.("[data-dwshare],[data-dwwrap]"); if (!b || !window.__DW) return;
  try { await lazyJs("app-wrap.js"); } catch (er) { toast(er.message); return; }
  const D = window.__DW, d0 = (location.hash.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || D.sel;
  const d = D.days[d0]?.n ? d0 : [...D.keys].reverse().find((k) => D.days[k]?.n) || D.sel;      // ngày đang chọn chưa có lệnh (vd hôm nay mới mở) → ngày gần nhất có lệnh
  if (b.hasAttribute("data-dwshare")) window.wrapShareDay(D, d);
  else window.wrapMonth(D, (D.days[d0] ? d0 : d).slice(0, 7));
});
// ⏸ bảng Tạm dừng bot: chọn 1 mốc thời gian (nút dạng phân đoạn)
document.addEventListener("click", (e) => { const b = e.target.closest(".pz-o button"); if (!b) return; b.parentElement.querySelectorAll("button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); const h = document.querySelector("#pzH"); if (h) h.value = ""; });

// ================================================================ 🎬 CLIP XEM LẠI 1 LỆNH: giá chạy thế nào từ lúc chờ khớp → khớp → đóng → thêm 5 giây
// Giá: TỪNG GIAO DỊCH thật của Binance Futures (aggTrades, công khai) quanh lúc chờ/khớp và lúc đóng; đoạn giữa dài thì lấp bằng nến 1 phút (ghi rõ).
// Thời gian tua nhanh theo từng đoạn (chờ ≤ 3 giây clip, giữ ≤ 5 giây, 5 giây sau khi đóng ≤ 2 giây) – số × hiện trên clip; nút ⏩ 2× / 4× xem nhanh hơn nữa.
const TRC = { cap: { wait: 3, hold: 5, post: 2 } };      // 1 clip ≤ 10 giây dù lệnh giữ cả tuần (tua nhanh ×… ghi rõ trên clip)
const trcRGBA = (c, a) => { c = String(c || "").trim(); let m = c.match(/^#([0-9a-f]{3})$/i); if (m) c = "#" + m[1].split("").map((x) => x + x).join("");
  m = c.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i); if (m) return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
  m = c.match(/^rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean).slice(0, 3); return `rgba(${p.join(",")},${a})`; } return c || `rgba(128,128,128,${a})`; };
async function trcData(sym, env, a, b, dense) {
  const bases = env === "demo" ? ["https://demo-fapi.binance.com", "https://fapi.binance.com"] : ["https://fapi.binance.com"];
  let why = "";
  const J = async (p, bs = bases) => { for (const B of bs) { try { const q = await fetch(B + p); const j = await q.json().catch(() => null); if (q.ok && Array.isArray(j)) return j; why = `${q.status}${j?.msg ? " " + j.msg : ""}`; } catch (e) { why = e.message || "mạng"; } } return null; };
  const P = [], cov = []; let pages = 0, src = "";
  const agg = async (s, e) => {      // từng giao dịch futures: thử kèm endTime, không được thì chỉ startTime
    let A = await J(`/fapi/v1/aggTrades?symbol=${sym}USDT&startTime=${Math.floor(s)}&endTime=${Math.floor(Math.min(e, s + 3599e3))}&limit=1000`);
    if (!A) A = await J(`/fapi/v1/aggTrades?symbol=${sym}USDT&startTime=${Math.floor(s)}&limit=1000`);
    if (!A) return false; let n = 0, last = s;
    while (A && A.length) { for (const x of A) { if (x.T > e) break; if (x.T >= s) { P.push([x.T, +x.p, 0]); last = x.T; } } pages++; n++; const L = A[A.length - 1];
      if (L.T >= e || A.length < 1000 || n >= 14 || pages >= 32) { if (L.T >= e || A.length < 1000) last = e; break; }
      A = await J(`/fapi/v1/aggTrades?symbol=${sym}USDT&fromId=${L.a + 1}&limit=1000`); }
    cov.push([s, last]); src ||= "agg"; return true;
  };
  const sec = async (s, e) => {      // dự phòng: nến 1 GIÂY của sàn spot (cùng mã) – giá spot sát giá futures
    let t = Math.floor(s / 1000) * 1000, ok = false;
    for (let n = 0; t < e && n < 8; n++) { const K = await J(`/api/v3/klines?symbol=${sym}USDT&interval=1s&startTime=${t}&endTime=${Math.floor(Math.min(e, t + 999e3))}&limit=1000`, ["https://api.binance.com"]);
      if (!K) break; ok = true; if (!K.length) { t += 1000e3; continue; }
      for (const k of K) { const t0 = +k[0]; P.push([t0, +k[1], 0]); if (+k[2] !== +k[3]) { const up = +k[4] >= +k[1]; P.push([t0 + 300, up ? +k[3] : +k[2], 0], [t0 + 650, up ? +k[2] : +k[3], 0]); } P.push([t0 + 999, +k[4], 0]); }
      t = +K[K.length - 1][0] + 1000; if (K.length < 1000) break; }
    if (ok) { cov.push([s, Math.min(e, t)]); src ||= "spot1s"; } return ok;
  };
  for (const [s, e] of dense) { if (!(await agg(s, e))) await sec(s, e); }
  const span = (b - a) / 6e4, IV = span <= 1400 ? ["1m", 1] : span <= 7000 ? ["5m", 5] : span <= 21000 ? ["15m", 15] : ["1h", 60], im = IV[1] * 6e4;      // lệnh giữ cả tuần: nến to hơn (≤ 1.500 nến)
  const K = (await J(`/fapi/v1/klines?symbol=${sym}USDT&interval=${IV[0]}&startTime=${Math.floor(a / im) * im}&endTime=${Math.floor(b)}&limit=1500`)) || [];
  const inCov = (t) => cov.some(([s, e]) => t >= s && t <= e);
  for (const k of K) { const t = +k[0], o = +k[1], h = +k[2], l = +k[3], c = +k[4], up = c >= o;
    for (const [dt, p] of [[0, o], [im * 0.3, up ? l : h], [im * 0.66, up ? h : l], [im - 1e3, c]]) if (!inCov(t + dt) && t + dt >= a - im && t + dt <= b) P.push([t + dt, p, 1]); }
  P.sort((x, y) => x[0] - y[0]);
  const inAB = P.filter((x) => x[0] >= a && x[0] <= b);
  return { P, syn: inAB.filter((x) => x[2]).length, real: inAB.filter((x) => !x[2]).length, cov, src, why, iv: IV[0] };
}
function trcPlan(r) {
  const now = Date.now(), tS = r.tS ?? null, tF = r.tF ?? null, tX = r.tX ?? null;
  const a = (tS ?? (tF ? tF - 30e3 : (tX || now) - 60e3)) - 8e3;
  const waitEnd = tF ?? (r.status === "miss" ? r.tW ?? (tS ? tS + 8 * 60e3 : now) : Math.min(now, r.tW ?? now));
  const S = [];
  if (waitEnd > a) S.push({ k: "wait", a, b: waitEnd });
  if (tF) S.push({ k: "hold", a: tF, b: Math.min(now, tX ?? now) });
  const tEnd = tX ?? (r.status === "miss" ? waitEnd : null);
  if (tEnd && tEnd < now) S.push({ k: "post", a: tEnd, b: Math.min(now, tEnd + 5e3) });
  let c = 0; for (const s of S) { const real = Math.max(1, s.b - s.a) / 1000; s.cd = Math.max(0.6, Math.min(real, TRC.cap[s.k])); s.c0 = c; c += s.cd; s.k2 = real / s.cd; }
  return { S: S.filter((s) => s.b > s.a), a, b: S.length ? S[S.length - 1].b : now, T: c };
}
async function trClip(r, env, sym) {
  try { window.__trcClose?.(true); } catch (e) { /* bỏ qua */ } document.getElementById("trClip")?.remove();
  const L = trcPlan(r); if (!L.S.length) { toast(bi("Lệnh này chưa có đủ mốc thời gian để dựng clip.", "Not enough timestamps for a clip.")); return; }
  const side = r.side > 0 ? 1 : -1, E = TENV[env] || ["", env];
  const NMS = { hook: bi("Bắt râu sập", "Wick Catcher"), sec: bi("Lướt giây", "Scalp"), pump: bi("Short coin vừa bơm", "Pumped-coin short"), list: bi("Short coin mới niêm yết", "New-listing short"), man: bi("Lệnh tay", "Manual") };
  document.body.insertAdjacentHTML("beforeend", `<div id="trClip" class="trc" role="dialog" aria-modal="true" aria-label="${bi("Clip xem lại lệnh", "Trade replay")}"><div class="trc-bg" data-trcx></div>
    <div class="trc-in"><header class="trc-h"><div><b>🎬 ${esc(sym)} <span class="${side > 0 ? "up" : "down"}">${side > 0 ? "Long" : "Short"}</span> · ${esc(NMS[r.strat] || r.strat || "")}</b>
      <small>${E[0]} ${E[1]} · ${bi("giá thật Binance · tua nhanh theo từng đoạn", "real Binance prices · fast-forward per phase")}</small></div><button type="button" class="trc-x" data-trcx aria-label="${bi("Đóng", "Close")}">✕</button></header>
      <div class="trc-cv"><canvas width="1280" height="720"></canvas><div class="trc-ld"><i class="spin"></i>${bi("Đang tải giá từng giao dịch…", "Loading trades…")}</div></div>
      <div class="trc-ctl"><button type="button" class="trc-b trc-pp" aria-label="${bi("Phát / dừng", "Play / pause")}" disabled>▶ ${bi("Phát", "Play")}</button><button type="button" class="trc-b trc-rs" aria-label="${bi("Xem lại từ đầu", "Restart")}" title="${bi("Xem lại từ đầu", "Restart")}" disabled>↺ ${bi("Từ đầu", "Restart")}</button>
        <input type="range" class="trc-sc" min="0" max="1000" value="0" step="1" aria-label="${bi("Tua", "Seek")}" disabled><span class="trc-t">0:00</span>
        <div class="bseg trc-sp" role="group" aria-label="${bi("Tua nhanh", "Fast-forward")}"><button type="button" data-sp="1" class="on">1×</button><button type="button" data-sp="2">⏩ 2×</button><button type="button" data-sp="4">⏩ 4×</button></div>
        <button type="button" class="btn sm trc-rec" disabled title="${bi("Ghi lại clip thành video để lưu / gửi", "Record as a video file")}">⤓ ${bi("Lưu video", "Save video")}</button></div>
      <p class="trc-note faint"></p></div></div>`);
  const box = document.getElementById("trClip"), cv = box.querySelector("canvas"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
  requestAnimationFrame(() => box.classList.add("on"));
  const st = { ct: 0, play: false, sp: 1, raf: 0, last: 0, rec: null, dead: false };
  const close = (now) => { if (st.dead) return; st.dead = true; cancelAnimationFrame(st.raf); try { st.rec?.stop(); } catch (e) { /* bỏ qua */ } removeEventListener("keydown", key, true); removeEventListener("hashchange", onHash);
    if (window.__trcClose === close) window.__trcClose = null; if (now === true) box.remove(); else { box.classList.remove("on"); setTimeout(() => box.remove(), 260); } };
  const onHash = () => close(true); addEventListener("hashchange", onHash); window.__trcClose = close;      // chuyển trang (nút lùi điện thoại…) → đóng clip, dừng vẽ
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === " " && !/INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); toggle(); } };
  addEventListener("keydown", key, true);
  box.addEventListener("click", (e) => { if (e.target.closest("[data-trcx]")) close(); });
  // ---- dữ liệu: dày (từng giao dịch) ở đoạn chờ + quanh lúc khớp, và quanh lúc đóng; còn lại nến 1 phút
  const sw = L.S.find((s) => s.k === "wait"), sh = L.S.find((s) => s.k === "hold"), sp = L.S.find((s) => s.k === "post");
  let dense;
  if (L.b - L.a <= 20 * 60e3) dense = [[L.a, L.b]];
  else { dense = []; const w0 = L.a, w1 = sh ? Math.min(sh.b, sh.a + 90e3) : sw ? sw.b : L.a + 120e3; dense.push([w0, Math.min(w1, w0 + 15 * 60e3)]);
    if (sh && sh.b - 90e3 > dense[0][1]) dense.push([sh.b - 90e3, L.b]); else if (sp) dense.push([Math.max(dense[0][1], sp.a - 60e3), L.b]); }
  let D; try { D = await trcData(sym, env, L.a, L.b, dense); } catch (e) { D = null; }
  if (st.dead) return;
  if (!D || D.P.length < 2) { box.querySelector(".trc-ld").textContent = bi("Không lấy được giá từ Binance cho khoảng này.", "Couldn't load prices for this period."); return; }
  box.querySelector(".trc-ld").remove();
  const srcT = D.src === "spot1s" ? bi("giá spot từng giây", "spot 1-second prices") : bi("giao dịch futures thật", "real futures trades");
  box.querySelector(".trc-note").textContent = !D.real ? bi(`Binance không trả giá từng nhịp cho lệnh này${D.why ? ` (${D.why})` : ""} – cả clip vẽ theo nến ${D.iv} (nét đứt, nối thẳng giữa mở / đáy / đỉnh / đóng).`, `No tick data from Binance${D.why ? ` (${D.why})` : ""} – drawn from ${D.iv} candles (dashed).`)
    : D.syn ? bi(`${nf(D.real, 0)} điểm ${srcT} quanh lúc vào & lúc đóng · đoạn nét đứt ở giữa vẽ theo nến ${D.iv} (giữ lâu, quá nhiều giao dịch để tải hết)`, `${nf(D.real, 0)} ${srcT} around entry & exit · dashed middle from ${D.iv} candles`) : bi(`${nf(D.real, 0)} điểm ${srcT}`, `${nf(D.real, 0)} ${srcT}`);
  const P = D.P, TT = P.map((x) => x[0]);
  const idx = (t) => { let lo = 0, hi = TT.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (TT[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
  const pAt = (t) => { const k = idx(t); if (k < 0) return P[0][1]; const A = P[k], B = P[k + 1]; if (B && (A[2] || B[2]) && B[0] > A[0]) return A[1] + (B[1] - A[1]) * Math.min(1, (t - A[0]) / (B[0] - A[0])); return A[1]; };
  const toReal = (c) => { let s = L.S[0]; for (const x of L.S) if (c >= x.c0) s = x; return Math.min(s.b, s.a + (Math.max(0, c - s.c0)) * s.k2 * 1000); };
  const toClip = (t) => { for (const s of L.S) if (t <= s.b) return s.c0 + Math.max(0, t - s.a) / 1000 / s.k2; return L.T; };
  const segAt = (c) => { let s = L.S[0]; for (const x of L.S) if (c >= x.c0) s = x; return s; };
  // ---- khung vẽ
  const C0 = { bg: css("--surface") || "#fff", ink: css("--ink") || "#111", ink2: css("--ink-2") || "#555", ink3: css("--ink-3") || "#888", up: css("--up") || "#16a34a", dn: css("--down") || "#dc2626", br: css("--brand") || "#3b82f6", bs: css("--brass") || "#c9a227" };
  const X0 = 28, X1 = W - 170, Y0 = 118, Y1 = H - 96, cw = X1 - X0;
  const lvs = (r.lv || []).filter((l) => !l.mk && l.st !== "x" && l.px > 0);
  const PR = [], kA = Math.max(0, idx(L.a)), kB = Math.max(kA, idx(L.b)); for (let k = kA; k <= kB; k++) PR.push(P[k][1]);
  let lo = Math.min(...PR), hi = Math.max(...PR); for (const v of [...lvs.map((l) => l.px), r.e, r.x, r.c0].filter((v) => v > 0)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (r.stop > 0 && Math.abs(r.stop / ((lo + hi) / 2) - 1) < 0.25) { lo = Math.min(lo, r.stop); hi = Math.max(hi, r.stop); }
  const pad = (hi - lo || hi * 0.002) * 0.1; lo -= pad; hi += pad;
  const yOf = (p) => Y1 - (p - lo) / (hi - lo) * (Y1 - Y0), xOf = (c) => X0 + c / L.T * cw, dec = pdec(P[P.length - 1][1]), fx = (p) => nf(p, dec);
  // từng cột điểm ảnh: thấp / cao / cuối (vẽ dải dao động + đường giá) – tính sẵn 1 lần
  const NC = Math.ceil(cw), cMin = new Float64Array(NC), cMax = new Float64Array(NC), cLast = new Float64Array(NC), cSyn = new Uint8Array(NC);
  { let prev = pAt(L.a); for (let i = 0; i < NC; i++) { const t1 = toReal((i / NC) * L.T), t2 = toReal(((i + 1) / NC) * L.T); let a1 = idx(t1) + 1, a2 = idx(t2), mn = prev, mx = prev;
      const sy = D.cov.some(([s, e]) => t2 >= s && t1 <= e) ? 0 : 1;
      if (sy) { prev = pAt(t2); cMin[i] = cMax[i] = cLast[i] = prev; cSyn[i] = 1; continue; }      // đoạn nến: nối thẳng, không vẽ dải dao động
      for (let k = Math.max(0, a1); k <= a2; k++) { const p = P[k][1]; if (p < mn) mn = p; if (p > mx) mx = p; prev = p; }
      cMin[i] = mn; cMax[i] = mx; cLast[i] = prev; cSyn[i] = 0; } }
  const font = (w, s) => `${w} ${s}px "Be Vietnam Pro", system-ui, sans-serif`;
  const tag = (x, y, txt, col, al = "left") => { g.font = font(700, 17); const w = g.measureText(txt).width + 16; const xx = al === "right" ? x - w : al === "center" ? x - w / 2 : x; g.fillStyle = col; g.beginPath(); g.roundRect(xx, y - 14, w, 28, 8); g.fill(); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(txt, xx + 8, y + 1); };
  const hline = (p, col, dash, label, wdt = 1.5, x1 = X1, x0 = X0) => { if (!(p > 0)) return; const y = yOf(p); if (y < Y0 - 4 || y > Y1 + 4) return; g.save(); g.strokeStyle = col; g.lineWidth = wdt; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.restore();
    if (label) { let ly = y; while (LY.some((v) => Math.abs(v - ly) < 19)) ly += 19; LY.push(ly); g.font = font(600, 15); g.fillStyle = col; g.textBaseline = "middle"; g.fillText(label, X1 + 10, ly); } };
  let LY = [];
  const tm = (t) => { const d = new Date(t); return d.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + "." + Math.floor(d.getMilliseconds() / 100); };
  const draw = (c) => {
    const rt = toReal(c), seg = segAt(c), px0 = pAt(rt), xi = Math.min(NC - 1, Math.max(0, Math.floor((c / L.T) * NC))), filled = r.tF && rt >= r.tF, closed = r.tX && rt >= r.tX;
    g.fillStyle = C0.bg; g.fillRect(0, 0, W, H); LY = [];
    // nền từng đoạn + nhãn dòng thời gian dưới
    const SN = { wait: bi("⏳ Chờ khớp", "⏳ Waiting"), hold: bi("● Đang giữ", "● Holding"), post: bi("+5 giây sau", "+5 s after") };
    for (const s of L.S) { const xa = xOf(s.c0), xb = xOf(s.c0 + s.cd); g.fillStyle = trcRGBA(s.k === "hold" ? C0.br : C0.ink, s.k === "hold" ? 0.05 : 0.025); g.fillRect(xa, Y0 - 8, xb - xa, Y1 - Y0 + 16);
      g.fillStyle = trcRGBA(C0.ink, s === seg ? 0.85 : 0.4); g.font = font(s === seg ? 700 : 500, 16); g.textBaseline = "top"; g.textAlign = "left";
      const lb = `${SN[s.k]} · ${s.k2 > 1.05 ? "⏩ ×" + nf(s.k2, s.k2 < 10 ? 1 : 0) : "×1"}`; if (xb - xa > g.measureText(lb).width + 10) g.fillText(lb, xa + 6, Y1 + 30); }
    // trục giá: 4 vạch
    g.font = font(500, 14); g.textBaseline = "middle"; for (let i = 0; i <= 4; i++) { const p = lo + (hi - lo) * (i / 4), y = yOf(p); g.strokeStyle = trcRGBA(C0.ink, 0.06); g.lineWidth = 1; g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); }
    // các mức giá
    if (filled && r.e) hline(r.e, C0.br, [], `${bi("vào", "entry")} ${fx(r.e)}`, 2, closed ? xOf(toClip(r.tX)) : xOf(c), xOf(toClip(r.tF)));
    if (closed && r.x) hline(r.x, (r.pnl ?? 0) >= 0 ? C0.up : C0.dn, [3, 4], `${bi("ra", "exit")} ${fx(r.x)}`, 1.5, X1, xOf(toClip(r.tX)));
    if (r.stop > 0) hline(r.stop, trcRGBA(C0.dn, 0.8), [7, 6], `${bi("cắt lỗ", "stop")} ${fx(r.stop)}`, 1.5);
    lvs.forEach((l, i) => { if (!(filled && r.e && Math.abs(l.px / r.e - 1) < 1e-6)) hline(l.px, filled ? trcRGBA(C0.br, 0.45) : trcRGBA(C0.ink3, 0.95), [7, 6], `${bi("mức", "lvl")} ${i + 1} ${fx(l.px)}`, 1.5); else hline(l.px, trcRGBA(C0.br, 0.45), [7, 6], "", 1.5); });
    if (r.c0) hline(r.c0, trcRGBA(C0.bs, 0.9), [2, 5], bi("sau sốc ", "post-shock ") + fx(r.c0), 1.5);
    // 💵 lời/lỗ theo từng giá (sau khi khớp): tô vùng giữa giá vào và đường giá – xanh khi có lời, đỏ khi lỗ; trục trái quy mỗi mức giá ra $ và bps
    if (filled && r.e) { const ye = yOf(r.e), i0 = Math.max(0, Math.floor((toClip(r.tF) / L.T) * NC)), i1 = closed ? Math.min(xi, Math.floor((toClip(r.tX) / L.T) * NC)) : xi;
      for (let i = i0; i <= i1; i++) { const p = i === xi ? px0 : cLast[i], y = yOf(p), win = side * (p - r.e) >= 0; g.fillStyle = trcRGBA(win ? C0.up : C0.dn, 0.16); g.fillRect(X0 + i, Math.min(y, ye), 1, Math.abs(y - ye)); }
      g.font = font(600, 13); g.textBaseline = "middle"; g.textAlign = "left";
      for (let i = 0; i <= 4; i++) { const p = lo + (hi - lo) * (i / 4), y = yOf(p), bp = side * (p / r.e - 1) * 1e4, u = r.q ? side * (p - r.e) * r.q : null;
        g.fillStyle = trcRGBA(bp >= 0 ? C0.up : C0.dn, 0.85); g.fillText(`${u != null ? j$(u) + " · " : ""}${bp >= 0 ? "+" : ""}${nf(bp, 0)} bps`, X0 + 6, y - 9); } }
    // dải dao động + đường giá tới đầu phát
    g.fillStyle = trcRGBA(C0.ink, 0.13); for (let i = 0; i < xi; i++) { const ya = yOf(cMax[i]), yb = yOf(cMin[i]); if (yb - ya > 1.5) g.fillRect(X0 + i, ya, 1, yb - ya); }
    g.lineWidth = 2.2; g.lineJoin = "round"; let syn = -1;
    for (let i = 0; i <= xi; i++) { const s = cSyn[i]; if (s !== syn) { if (syn >= 0) g.stroke(); g.beginPath(); g.setLineDash(s ? [4, 4] : []); g.strokeStyle = closed ? C0.ink2 : C0.ink; g.moveTo(X0 + i, yOf(i ? cLast[i - 1] : cLast[0])); syn = s; } g.lineTo(X0 + i, yOf(i === xi ? px0 : cLast[i])); }
    g.stroke(); g.setLineDash([]);
    // mốc khớp / đóng
    if (filled) { const x = xOf(toClip(r.tF)), y = yOf(r.e || pAt(r.tF)); g.fillStyle = C0.br; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = C0.bg; g.lineWidth = 2.5; g.stroke();
      const fresh = rt - r.tF < 1500 * (seg.k2 || 1); if (fresh) { g.strokeStyle = trcRGBA(C0.br, 0.35); g.lineWidth = 6; g.beginPath(); g.arc(x, y, 16, 0, 7); g.stroke(); }
      tag(x, y + (side > 0 ? 34 : -34), bi("KHỚP", "FILLED"), C0.br, "center"); }
    if (closed) { const x = xOf(toClip(r.tX)), y = yOf(r.x || pAt(r.tX)), col = (r.pnl ?? 0) >= 0 ? C0.up : C0.dn; g.fillStyle = col; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = C0.bg; g.lineWidth = 2.5; g.stroke();
      tag(x, y + (side > 0 ? -34 : 34), `${bi("ĐÓNG", "CLOSED")} · ${(JWHY[r.why] || r.why || "").toString().slice(0, 22)}${isNum(r.pnl) ? " · " + j$(r.pnl) : ""}`, col, x > X1 - 220 ? "right" : "center"); }
    // đầu phát
    { const x = X0 + xi, y = yOf(px0); g.fillStyle = trcRGBA(C0.ink, 0.12); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = C0.ink; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      g.strokeStyle = trcRGBA(C0.ink, 0.25); g.setLineDash([2, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(x, Y0 - 8); g.lineTo(x, Y1 + 8); g.stroke(); g.setLineDash([]); }
    // đầu clip: tên · giai đoạn · giờ thật · giá · lời/lỗ tạm tính
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = C0.ink; g.font = font(800, 30); g.fillText(`${sym} `, 28, 52); let w = g.measureText(`${sym} `).width;
    g.fillStyle = side > 0 ? C0.up : C0.dn; g.fillText(side > 0 ? "Long" : "Short", 28 + w, 52); w += g.measureText(side > 0 ? "Long " : "Short ").width;
    g.font = font(500, 18); g.fillStyle = C0.ink3; g.fillText(`${E[0]} ${E[1]} · ${NMS[r.strat] || r.strat || ""}`, 28 + w + 6, 50);
    g.font = font(600, 20); g.fillStyle = C0.ink2; g.fillText(`${closed && rt > r.tX ? SN.post : SN[seg.k]}  ·  ${tm(rt)}  ·  ${seg.k2 > 1.05 ? "⏩ ×" + nf(seg.k2, seg.k2 < 10 ? 1 : 0) : bi("tốc độ thật", "real time")}`, 28, 86);
    g.textAlign = "right"; g.font = font(800, 34); g.fillStyle = C0.ink; g.fillText(fx(px0), W - 28, 52);
    if (filled && r.e) { const pp = closed && r.x ? r.x : px0, bp = side * (pp / r.e - 1) * 1e4, usd = r.q ? side * (pp - r.e) * r.q : null, col = bp >= 0 ? C0.up : C0.dn;
      g.font = font(700, 22); g.fillStyle = col; g.fillText(`${closed && isNum(r.pnl) ? j$(r.pnl) + " · " : usd != null ? j$(usd) + " · " : ""}${bp >= 0 ? "+" : ""}${nf(bp, 0)} bps`, W - 28, 86);
      g.font = font(500, 14); g.fillStyle = C0.ink3; g.fillText(closed ? bi("kết quả (sau phí)", "result (after fees)") : bi("tạm tính, chưa trừ phí", "unrealized, before fees"), W - 28, 108); }
    else if (lvs.length) { const near = lvs.reduce((m, l) => (Math.abs(l.px - px0) < Math.abs(m.px - px0) ? l : m)); g.font = font(600, 18); g.fillStyle = C0.ink3; g.fillText(`${bi("còn cách mức gần nhất", "to nearest level")} ${nf(Math.abs(near.px / px0 - 1) * 100, 2)}%`, W - 28, 86); }
    g.textAlign = "left";
    // thanh tiến độ
    g.fillStyle = trcRGBA(C0.ink, 0.08); g.fillRect(X0, H - 30, cw, 4); g.fillStyle = C0.br; g.fillRect(X0, H - 30, cw * Math.min(1, c / L.T), 4);
    g.font = font(500, 13); g.fillStyle = C0.ink3; g.textAlign = "right"; g.fillText("MyBit · " + bi("clip xem lại lệnh", "trade replay"), W - 28, H - 40); g.textAlign = "left";
  };
  // ---- điều khiển
  const pp = box.querySelector(".trc-pp"), sc = box.querySelector(".trc-sc"), tt = box.querySelector(".trc-t"), rec = box.querySelector(".trc-rec");
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const ui = () => { pp.textContent = st.play ? `⏸ ${bi("Dừng", "Pause")}` : `▶ ${bi("Phát", "Play")}`; sc.value = String(Math.round(st.ct / L.T * 1000)); tt.textContent = `${mmss(st.ct)} / ${mmss(L.T)}`; };
  const loop = (ts) => { st.raf = 0; if (st.dead) return; const dt = st.last ? Math.min(0.1, (ts - st.last) / 1000) : 0; st.last = ts;
    if (st.play) { st.ct = Math.min(L.T, st.ct + dt * st.sp); if (st.ct >= L.T) { st.play = false; if (st.rec) setTimeout(() => st.rec?.state === "recording" && st.rec.stop(), 700); } }
    draw(st.ct); ui(); if (st.play || st.rec) st.raf = requestAnimationFrame(loop); };      // dừng / hết clip → không vẽ lại mỗi khung hình nữa
  const kick = () => { if (!st.raf && !st.dead) { st.last = 0; st.raf = requestAnimationFrame(loop); } };
  const toggle = () => { if (st.rec) return; if (st.ct >= L.T) st.ct = 0; st.play = !st.play; st.last = 0; kick(); };
  pp.onclick = toggle; box.querySelector(".trc-rs").onclick = () => { if (st.rec) return; st.ct = 0; st.play = true; st.last = 0; kick(); };
  sc.oninput = () => { if (st.rec) return; st.ct = (+sc.value / 1000) * L.T; st.play = false; kick(); };
  box.querySelectorAll("[data-sp]").forEach((b) => (b.onclick = () => { st.sp = +b.dataset.sp; box.querySelectorAll("[data-sp]").forEach((x) => x.classList.toggle("on", x === b)); }));
  const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => window.MediaRecorder?.isTypeSupported?.(m));
  if (!mime || !cv.captureStream) rec.hidden = true;
  rec.onclick = () => { if (st.rec) { st.rec.stop(); return; }
    const ch = []; const R = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 4e6 }); st.rec = R;
    R.ondataavailable = (e) => e.data.size && ch.push(e.data);
    R.onstop = () => { st.rec = null; rec.textContent = "⤓ " + bi("Lưu video", "Save video"); box.classList.remove("rec"); if (st.dead || !ch.length) return;
      const ext = /mp4/.test(mime) ? "mp4" : "webm", url = URL.createObjectURL(new Blob(ch, { type: mime.split(";")[0] })), d = new Date(r.tF || r.tS || L.a);
      const a = document.createElement("a"); a.href = url; a.download = `${sym}-${side > 0 ? "long" : "short"}-${d.toISOString().slice(0, 16).replace(/[:T]/g, "")}.${ext}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30e3);
      toast(bi("Đã lưu clip video", "Video saved")); };
    st.ct = 0; st.sp = 1; box.querySelectorAll("[data-sp]").forEach((x) => x.classList.toggle("on", x.dataset.sp === "1")); st.play = true; st.last = 0; R.start(250); kick();
    rec.textContent = "■ " + bi("Đang ghi… bấm để dừng", "Recording… tap to stop"); box.classList.add("rec"); };
  [pp, sc, box.querySelector(".trc-rs"), rec].forEach((b) => (b.disabled = false));
  st.play = true; kick();
}
window.trClip = trClip;
document.addEventListener("click", (e) => { if (e.target.closest?.("a[data-clip]")) window.__tClip = 1;
  const b = e.target.closest?.("[data-clipat]"); if (b) { e.preventDefault(); e.stopPropagation(); const [env, sym, ms] = b.dataset.clipat.split("|"); trClipAt(env, sym, +ms); } }, true);
// mở clip ngay tại chỗ (không chuyển trang): tìm lệnh gần mốc rồi phát
async function trClipAt(env, sym, ms, open) {
  env = TENV[env] ? env : "live"; sym = String(sym || "").toUpperCase().replace(/USDT$/, "");
  try { const [rs, rq, rl] = await Promise.all([Store.get("scalpstate"), Store.get("scalp"), Store.get("scalpledger").catch(() => ({ data: null }))]);
    const C = { ...SCALP_DEF, ...scMig(rq.data) }, A = tRecs(rs.data || {}, rl.data || null, C, env, sym);
    const OP = A.filter((x) => x.status === "open" || x.status === "wait");
    const r = open ? (OP.length <= 1 ? OP[0] : OP.reduce((m, x) => (Math.abs((x.t0 || 0) - ms) < Math.abs((m.t0 || 0) - ms) ? x : m))) : tPick(A, ms || Date.now());      // lệnh đang mở giữ lâu (vài ngày) vẫn tìm được      // mở từ thẻ lệnh ĐANG MỞ → chỉ chọn lệnh đang mở / chờ (trước: lấy nhầm lệnh cùng coin đã đóng)
    if (!r) { toast(bi("Không còn dữ liệu lệnh này để dựng clip.", "No data for this trade.")); return; } trClip(r, env, sym); } catch (e) { toast(bi("Chưa tải được dữ liệu lệnh.", "Couldn't load the trade.")); }
}
window.trClipAt = trClipAt;
// ⏯ thao tác bot dùng chung: thẻ trạng thái trang Bot Phản Xạ + thẻ "Lệnh bot · trực tiếp" (mọi trang) – trả true khi đã lưu
async function scCfgNow() { const r = await Store.net("scalp"); return { ...SCALP_DEF, ...scMig(r?.data) }; }
async function scPauseAsk(C) {
    const tomorrow = Date.parse(vnToday() + "T00:00:00+07:00") + 864e5, O = [["1", "1 giờ"], ["2", "2 giờ"], ["4", "4 giờ"], ["8", "8 giờ"], ["12", "12 giờ"], ["24", "24 giờ"], ["day", `Hết hôm nay (tới 0:00)`]];
    const ok = await iosSheet({ title: bi("⏸️ Tạm dừng bot", "⏸️ Pause the bot"), sub: bi("ngày đánh không ăn – nghỉ một lúc rồi tự chạy lại", "take a break – resumes automatically"),
      body: `<div class="pz-f"><div class="bseg pz-o" role="radiogroup">${O.map(([k, t], i) => `<button type="button" role="radio" data-pzh="${k}" class="${k === "day" ? "on" : ""}" aria-checked="${k === "day"}">${t}</button>`).join("")}</div>
        <label class="field"><span>${bi("Hoặc số giờ khác", "Or another number of hours")}</span><input id="pzH" inputmode="decimal" placeholder="VD: 6"></label>
        <label class="field"><span>${bi("Lý do (tuỳ chọn)", "Reason (optional)")}</span><input id="pzW" placeholder="${bi("VD: thị trường giật, đã lỗ 3 lệnh", "e.g. choppy market")}"></label>
        <p class="faint">${bi(`Trong lúc dừng: không mở lệnh mới ở Bắt râu sập, Lướt giây, Định lượng, Short bơm – cả sàn thử và Binance ${C.lv_env === "live" ? "THẬT" : "Demo"}. Lệnh đang mở vẫn được quản lý và đóng theo luật; lệnh tay anh tự đặt vẫn chạy. Máy chủ áp dụng trong ≤ 30 giây, hết giờ tự chạy lại.`, "No new trades in any method (paper and Binance). Open trades are still managed. Resumes automatically.")}</p></div>`,
      ok: bi("Tạm dừng", "Pause") });
    if (!ok) return false;
    const h = numIn(document.querySelector("#pzH")?.value), k = document.querySelector(".pz-o button.on")?.dataset.pzh || "day";
    const until = h > 0 ? Date.now() + Math.min(h, 24 * 14) * 3600e3 : k === "day" ? tomorrow : Date.now() + +k * 3600e3;
    C.pz_until = Math.round(until); C.pz_at = new Date().toISOString(); C.pz_why = (document.querySelector("#pzW")?.value || "").trim().slice(0, 120); delete C.syms;
    if (await Store.put("scalp", C)) { toast(bi(`⏸️ Đã tạm dừng bot tới ${new Date(until).toLocaleString(LOC, { weekday: "short", hour: "2-digit", minute: "2-digit" })} – máy chủ áp dụng trong ≤ 30 giây`, "Paused")); return true; } return false;
}
async function scResumeNow(C) { C.pz_until = 0; delete C.syms; if (await Store.put("scalp", C)) { toast(bi("▶ Bot chạy lại – máy chủ mở lệnh mới lại trong ≤ 30 giây", "Resumed")); return true; } return false; }
async function scToggleOn(C) {
  if (C.enabled && !(await askOk(`Tắt Bot Phản Xạ?\n\nBot ngừng quét và không mở lệnh mới (cả sàn thử${C.lv_on ? " và Binance " + (C.lv_env === "live" ? "THẬT" : "Demo") : ""}).${C.lv_on ? " Lệnh đang mở trên Binance vẫn có cắt lỗ đặt sẵn trên sàn." : ""}`))) return false;
  C.enabled = !C.enabled; delete C.syms; await Store.put("scalp", C); toast(C.enabled ? "Đã bật – máy chủ khởi động bot trong ≤ 1 phút" : "Đã tắt – bot đóng kết nối trong ≤ 30 giây"); return true;
}
// ✂️ BỎ / ĐẶT LẠI CẮT LỖ lệnh 📐 / 🔬 trên Binance (Jason 19/12/2026) – luôn qua bảng xác nhận, máy chủ chỉ làm khi anh bấm (qsl:<id>:<%>, 0 = bỏ)
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.("[data-qsl]"); if (!b || b.disabled) return;
  const [id, pc] = b.dataset.qsl.split(":"), p = +pc || 0, nm = b.dataset.nm || "", mg = +b.dataset.mg || 0;
  const ok = await askOk(p > 0 ? bi(`Đặt lại cắt lỗ ${nm}?\n\nMáy chủ đặt lệnh cắt lỗ trên Binance ở mức giá đi ngược ${p}% so với giá vào (đóng cả vị thế, theo giá mark). Giá đã vượt mức đó thì máy chủ không đặt và báo lại.`, `Restore the stop on ${nm}?\n\nThe server places an exchange stop ${p}% against the entry price. If price is already past it, nothing is placed.`)
    : bi(`Bỏ cắt lỗ ${nm}?\n\nMáy chủ huỷ lệnh cắt lỗ của lệnh này trên Binance. Sau đó chặn duy nhất là giá thanh lý: lỗ tối đa = toàn bộ ký quỹ cô lập của lệnh${mg ? ` (~${usd2(mg)})` : ""}. Bot vẫn đóng lệnh như thường khi coin rời danh mục / đổi chiều hoặc khi anh bấm Đóng lệnh.\n\nKiểm chứng của phương pháp không dùng mức cắt này, nhưng 1 lệnh có thể mất trọn ký quỹ.`, `Remove the stop on ${nm}?\n\nThe server cancels this trade's exchange stop. Liquidation becomes the only limit: max loss = its whole isolated margin${mg ? ` (~${usd2(mg)})` : ""}.`), { danger: p <= 0, ok: p > 0 ? bi("Đặt cắt lỗ", "Place stop") : bi("Bỏ cắt lỗ", "Remove stop") });
  if (!ok) return;
  b.disabled = true; b.textContent = bi("Đang gửi…", "Sending…");
  await scCmd("close", `qsl:${id}:${p}`, new Date().toISOString());
  toast(p > 0 ? bi("Đã gửi – máy chủ đặt cắt lỗ trong vài giây", "Sent – the server places the stop in a few seconds") : bi("Đã gửi – máy chủ huỷ cắt lỗ trong vài giây", "Sent – the server cancels the stop in a few seconds"));
});
