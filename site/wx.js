/* ☁️ NGOÀI TRỜI – màn hình minh hoạ thời tiết THẬT phủ toàn app (Jason 13/12/2026: "hiện 1 trang illustration kiểu noti toàn app, màn hình là thời tiết…
   nếu là mưa thì là màn hình mưa, còn nắng lại thì hiện nắng lại, cho tôi biết ngoài trời có gì").
   · Hiện khi: thời tiết đổi nhóm (quang ↔ mây ↔ mưa ↔ dông) so với lần hiện trước, hoặc lần mở app đầu tiên trong ngày. Tự tắt sau 12 giây, chạm / Esc / "Đã xem" để tắt sớm.
   · Số liệu: Open-Meteo (miễn phí, không khoá, gọi thẳng từ trình duyệt) – kiểm tra 15 phút/lần khi trang đang mở.
   · Vị trí: mặc định TP.HCM; chỉ dùng vị trí thật khi anh bấm "Dùng vị trí của tôi" (trình duyệt hỏi quyền). Toạ độ làm tròn 2 số lẻ, CHỈ lưu trên máy này.
   · Cảnh vẽ bằng canvas (mưa rơi + bắn nước, chớp, mây trôi, nắng toả, sao đêm); máy bật "giảm chuyển động" → cảnh đứng yên.
   Dùng chung hàm của app.js: lsGet / lsSet / esc / LANG. */
(function () {
  if (window.WX) return;
  const EN = typeof LANG !== "undefined" && LANG === "en", L = (vi, en) => (EN ? en : vi);
  const get = (k, d) => { try { return lsGet(k, d); } catch (e) { return d; } }, put = (k, v) => { try { lsSet(k, v); } catch (e) { /* riêng tư */ } };
  { const st = document.createElement("style"); st.id = "wxCss"; st.textContent = `
.wx-ov{position:fixed;inset:0;z-index:1400;display:flex;align-items:flex-end;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(20px,env(safe-area-inset-bottom));opacity:0;transition:opacity .38s ease}
.wx-ov.in{opacity:1}.wx-ov.out{opacity:0;pointer-events:none}
.wx-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.wx-card{position:relative;width:min(460px,100%);margin-bottom:min(8vh,60px);padding:20px 20px 16px;border-radius:22px;color:#fff;background:rgba(14,20,32,.38);border:1px solid rgba(255,255,255,.18);
  -webkit-backdrop-filter:blur(16px) saturate(1.2);backdrop-filter:blur(16px) saturate(1.2);transform:translateY(18px);transition:transform .5s cubic-bezier(.2,.8,.2,1);overflow:hidden}
.wx-ov.in .wx-card{transform:none}
.wx-clear:not(.wx-night) .wx-card{background:rgba(255,255,255,.28);color:#1d2a3a;border-color:rgba(255,255,255,.55)}
.wx-where{margin:0 0 4px;font-size:.78rem;font-weight:600;opacity:.8;letter-spacing:.01em}
.wx-h{margin:0;font:700 1.6rem/1.15 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:-.01em}
.wx-t{display:flex;align-items:center;gap:12px;margin:10px 0 4px}.wx-t b{font:700 3.4rem/1 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:-.03em}.wx-t span{font-size:.82rem;line-height:1.35;opacity:.85}
.wx-lead{margin:6px 0 0;font-weight:650;font-size:.95rem}.wx-tip{margin:4px 0 0;font-size:.9rem;opacity:.92}
.wx-ch{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}.wx-ch span{display:inline-flex;align-items:baseline;gap:5px;padding:5px 9px;border-radius:9px;background:rgba(255,255,255,.14);font-size:.78rem}
.wx-clear:not(.wx-night) .wx-ch span{background:rgba(255,255,255,.45)}.wx-ch i{font-style:normal;opacity:.75}.wx-ch b{font-weight:700}
.wx-a{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.wx-a button{height:36px;padding:0 14px;border:0;border-radius:11px;background:rgba(255,255,255,.16);color:inherit;font:600 .84rem/1 "Be Vietnam Pro",system-ui,sans-serif;cursor:pointer;box-shadow:none}
.wx-a button:hover{background:rgba(255,255,255,.26)}.wx-a .wx-ok{background:#fff;color:#16202e}.wx-clear:not(.wx-night) .wx-a button:not(.wx-ok){background:rgba(255,255,255,.5)}
.wx-src{margin:10px 0 0;font-size:.68rem;opacity:.6}
.wx-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;background:currentColor;opacity:.35;transform-origin:left;animation:wxBar 12s linear forwards}.wx-ov.hold .wx-bar{animation-play-state:paused;opacity:0}
@keyframes wxBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
@media (prefers-reduced-motion:reduce){.wx-ov,.wx-card{transition:none}.wx-bar{animation:none}}
`; document.head.appendChild(st); }
  const HCM = { lat: 10.78, lon: 106.70, nm: L("TP.HCM", "Ho Chi Minh City") };
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const loc = () => { const p = get("wx_loc", null); return p && isFinite(p.lat) && isFinite(p.lon) ? { ...p, nm: L("Vị trí của anh", "Your location") } : HCM; };

  // mã thời tiết WMO → nhóm cảnh (đổi nhóm mới hiện lại; ngày ↔ đêm cùng nhóm "quang" không tính là đổi)
  function scene(c, pr, day) {
    let g = "clear", t = day ? L("Trời nắng", "Sunny") : L("Trời quang", "Clear night");
    if (c === 2) { g = "clear"; t = day ? L("Nắng xen mây", "Partly sunny") : L("Ít mây", "Partly cloudy"); }
    if (c === 3) { g = "cloud"; t = L("Nhiều mây, âm u", "Overcast"); }
    if (c === 45 || c === 48) { g = "cloud"; t = L("Có sương mù", "Foggy"); }
    if ((c >= 51 && c <= 57)) { g = "rain"; t = L("Mưa phùn", "Drizzle"); }
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) { g = "rain"; t = c === 65 || c === 67 || c === 82 || pr >= 4 ? L("Mưa to", "Heavy rain") : c === 61 || c === 80 ? L("Mưa nhỏ", "Light rain") : L("Đang mưa", "Raining"); }
    if (c >= 95) { g = "storm"; t = L("Mưa dông, có sấm chớp", "Thunderstorm"); }
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) { g = "snow"; t = L("Có tuyết", "Snow"); }
    const heavy = c === 65 || c === 67 || c === 82 || c >= 95 || pr >= 4;
    return { g, t, heavy, day };
  }

  async function fetchWx() {
    const p = loc(), u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m`
      + `&hourly=precipitation_probability,weather_code&daily=sunrise,sunset,uv_index_max,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`;
    const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error("wx " + r.status);
    const j = await r.json(), c = j.current || {}, H = j.hourly || {}, D = j.daily || {};
    const now = c.time || "", hi = Math.max(0, (H.time || []).findIndex((t) => t >= now.slice(0, 13)));
    const next = (H.time || []).slice(hi, hi + 6).map((t, i) => ({ t, p: H.precipitation_probability?.[hi + i] ?? null, c: H.weather_code?.[hi + i] ?? null }));
    return { p, c, next, D, sc: scene(c.weather_code ?? 0, c.precipitation ?? 0, !!c.is_day), at: Date.now() };
  }

  // lời nhắn: ngoài trời có gì + nên làm gì
  function words(W, prevG) {
    const { c, next, D, sc } = W, rainSoon = next.slice(1, 4).filter((x) => x.p != null), pMax = rainSoon.length ? Math.max(...rainSoon.map((x) => x.p)) : null;
    const hh = (t) => (t || "").slice(11, 16), uv = D.uv_index_max?.[0];
    let head = sc.t, lead = "";
    if (prevG != null && prevG !== sc.g) {
      if (sc.g === "clear" && (prevG === "rain" || prevG === "storm")) head = sc.day ? L("Tạnh mưa, nắng lại rồi", "Rain's over, the sun is back") : L("Tạnh mưa rồi", "The rain has stopped");
      else if (sc.g === "rain" && prevG !== "storm") head = L("Bắt đầu mưa rồi", "It's started raining");
      else if (sc.g === "storm") head = L("Có dông kéo tới", "A thunderstorm is rolling in");
      else if (sc.g === "cloud" && prevG === "clear") head = L("Trời chuyển âm u", "Clouds are rolling in");
    }
    const tips = [];
    if (sc.g === "rain" || sc.g === "storm") {
      tips.push(sc.g === "storm" ? L("Có sấm chớp – hạn chế ra ngoài, tránh đứng dưới cây to", "Lightning about – stay in, avoid big trees") : L("Ra ngoài nhớ mang áo mưa / ô", "Take a raincoat or umbrella if you head out"));
      const stop = next.slice(1).find((x) => x.c != null && x.c < 51); if (stop) lead = L(`Có thể tạnh khoảng ${hh(stop.t)}`, `May ease around ${hh(stop.t)}`);
    } else {
      if (pMax != null && pMax >= 50) lead = L(`Khả năng mưa ${pMax}% trong 3 giờ tới`, `${pMax}% chance of rain in the next 3 hours`);
      if (sc.day && uv >= 8) tips.push(L(`Nắng gắt (UV ${Math.round(uv)}) – che chắn, kem chống nắng`, `Strong sun (UV ${Math.round(uv)}) – cover up`));
      else if (sc.day && (c.apparent_temperature ?? 0) >= 36) tips.push(L("Oi nóng – uống đủ nước", "Hot and humid – stay hydrated"));
      else if (!sc.day && sc.g === "clear") tips.push(L("Trời quang, đêm dễ chịu", "Clear and pleasant tonight"));
    }
    return { head, lead, tip: tips[0] || "" };
  }

  // ---------------------------------------------------------------- cảnh vẽ
  const SKY = {
    clear: ["#ffcf7a", "#f7a35c", "#7ec3f0"], clearN: ["#0b1530", "#16244a", "#2b3a68"], cloud: ["#9aa7b6", "#7d8a9a", "#5d6877"], cloudN: ["#202733", "#2a3240", "#38414f"],
    rain: ["#56657a", "#3e4b5e", "#2c3747"], rainN: ["#141b26", "#1b2431", "#243041"], storm: ["#2a2f3d", "#1d212c", "#121520"], snow: ["#c9d6e6", "#b3c3d6", "#8fa3bb"]
  };
  function paint(cv, sc) {
    const x = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1); let w = 0, h = 0, raf = 0, t0 = performance.now(), flash = 0, nextFlash = 2 + Math.random() * 3;
    const fit = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit(); addEventListener("resize", fit);
    const night = !sc.day, key = sc.g + (night && sc.g !== "storm" && sc.g !== "snow" ? "N" : ""), C = SKY[key] || SKY.cloud;
    const nDrop = sc.g === "rain" || sc.g === "storm" ? (sc.heavy ? 420 : 200) : sc.g === "snow" ? 160 : 0;
    const drops = Array.from({ length: nDrop }, () => ({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.8, l: 10 + Math.random() * 16, z: 0.4 + Math.random() * 0.6 }));
    const splash = [];
    const clouds = Array.from({ length: sc.g === "clear" ? ((sc.t === L("Nắng xen mây", "Partly sunny") || sc.t === L("Ít mây", "Partly cloudy")) ? 3 : 1) : 6 }, (_, i) => ({ x: Math.random(), y: 0.08 + Math.random() * 0.32, s: 0.7 + Math.random() * 0.9, v: 0.004 + Math.random() * 0.008, d: i % 2 }));
    const stars = night && (sc.g === "clear") ? Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.6, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6 })) : [];
    const cloudShape = (cx, cy, s, a, dark) => { x.save(); x.globalAlpha = a; x.fillStyle = dark ? "#3a4352" : night ? "#56607a" : "#ffffff"; x.filter = "blur(2px)";
      [[0, 0, 60], [55, -18, 48], [105, 0, 56], [40, 18, 52], [-40, 12, 40]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); x.fill(); }); x.restore(); };
    const bolt = () => { let px = w * (0.2 + Math.random() * 0.6), py = 0; x.save(); x.strokeStyle = "rgba(255,255,240,.95)"; x.lineWidth = 2.4; x.shadowColor = "#fff"; x.shadowBlur = 18; x.beginPath(); x.moveTo(px, py);
      while (py < h * 0.62) { px += (Math.random() - 0.5) * 60; py += 18 + Math.random() * 30; x.lineTo(px, py); } x.stroke(); x.restore(); };
    const frame = (tm) => {
      const t = (tm - t0) / 1000, g = x.createLinearGradient(0, 0, 0, h), S3 = sc.g === "clear" && !night ? ["#ffe2a8", "#a9d8f5", "#5fb2ee"] : C;      // trời nắng: xanh trên → vàng nhạt sát chân trời
      g.addColorStop(0, S3[2]); g.addColorStop(0.62, S3[1]); g.addColorStop(1, S3[0]);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      stars.forEach((s) => { x.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + s.p)); x.fillStyle = "#fff"; x.beginPath(); x.arc(s.x * w, s.y * h, s.r, 0, 7); x.fill(); }); x.globalAlpha = 1;
      if (sc.g === "clear") {      // mặt trời toả tia / trăng
        const sx = w * 0.78, sy = h * 0.2, R = Math.min(w, h) * 0.09;
        if (!night) { const gl = x.createRadialGradient(sx, sy, R * 0.4, sx, sy, R * 4.2); gl.addColorStop(0, "rgba(255,240,180,.95)"); gl.addColorStop(1, "rgba(255,240,180,0)"); x.fillStyle = gl; x.fillRect(0, 0, w, h);
          x.save(); x.translate(sx, sy); x.rotate(t * 0.12); x.strokeStyle = "rgba(255,226,140,.55)"; x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.rotate(Math.PI / 7); x.beginPath(); x.moveTo(R * 1.35, 0); x.lineTo(R * (1.9 + 0.25 * Math.sin(t * 2 + i)), 0); x.stroke(); } x.restore();
          x.fillStyle = "#fff3c4"; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill(); }
        else { x.fillStyle = "#f4f1e3"; x.beginPath(); x.arc(sx, sy, R * 0.8, 0, 7); x.fill(); x.fillStyle = C[2]; x.beginPath(); x.arc(sx + R * 0.35, sy - R * 0.15, R * 0.72, 0, 7); x.fill(); }
      }
      clouds.forEach((c) => { c.x += c.v / 60 * (sc.g === "storm" ? 2 : 1); if (c.x > 1.25) c.x = -0.35; cloudShape(c.x * w, c.y * h, c.s * Math.max(0.7, w / 900), sc.g === "clear" ? 0.85 : 0.75, sc.g === "rain" || sc.g === "storm"); });
      if (sc.g === "storm") { nextFlash -= 1 / 60; if (nextFlash <= 0) { flash = 1; nextFlash = 2.5 + Math.random() * 5; bolt(); } if (flash > 0) { x.fillStyle = `rgba(255,255,255,${flash * 0.55})`; x.fillRect(0, 0, w, h); flash -= 0.06; } }
      if (nDrop) {
        x.lineCap = "round";
        drops.forEach((d) => {
          if (sc.g === "snow") { d.y += d.v * 0.0016; d.x += Math.sin(t + d.l) * 0.0006; if (d.y > 1) { d.y = -0.02; d.x = Math.random(); } x.globalAlpha = 0.8 * d.z; x.fillStyle = "#fff"; x.beginPath(); x.arc(d.x * w, d.y * h, 2.4 * d.z, 0, 7); x.fill(); return; }
          d.y += d.v * 0.022 * d.z; d.x -= 0.0018 * d.z; const X = d.x * w, Y = d.y * h;
          x.globalAlpha = 0.35 + 0.45 * d.z; x.strokeStyle = "rgba(205,225,255,.9)"; x.lineWidth = 1.1 * d.z; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 3 * d.z, Y - d.l * d.z); x.stroke();
          if (d.y > 0.97) { if (splash.length < 140) splash.push({ x: X, y: h - 2 - Math.random() * 18, r: 0, a: 0.7 }); d.y = -0.05 * Math.random(); d.x = Math.random() * 1.1; }
        });
        x.globalAlpha = 1; for (let i = splash.length - 1; i >= 0; i--) { const s = splash[i]; s.r += 0.9; s.a -= 0.035; if (s.a <= 0) { splash.splice(i, 1); continue; } x.strokeStyle = `rgba(205,225,255,${s.a})`; x.lineWidth = 1; x.beginPath(); x.ellipse(s.x, s.y, s.r * 1.8, s.r * 0.5, 0, 0, 7); x.stroke(); }
      }
      x.globalAlpha = 1;
      if (!RM.matches) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", fit); };
  }

  // ---------------------------------------------------------------- màn hình
  let stop = null, tmr = 0;
  function close() { const el = document.getElementById("wxOv"); if (!el) return; clearTimeout(tmr); el.classList.add("out"); setTimeout(() => { stop?.(); stop = null; el.remove(); }, 380); document.removeEventListener("keydown", onKey); }
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function show(W, prevG, manual) {
    close(); const { c, D, sc, p } = W, w = words(W, prevG), r0 = (v) => (v == null ? "–" : Math.round(v));
    const el = document.createElement("div"); el.id = "wxOv"; el.className = "wx-ov wx-" + sc.g + (sc.day ? "" : " wx-night"); el.setAttribute("role", "dialog"); el.setAttribute("aria-label", L("Thời tiết ngoài trời", "Weather outside"));
    const uv = D.uv_index_max?.[0], ss = (D.sunset?.[0] || "").slice(11, 16), sr = (D.sunrise?.[1] || D.sunrise?.[0] || "").slice(11, 16);
    const chip = (k, v) => `<span><i>${k}</i><b>${v}</b></span>`;
    el.innerHTML = `<canvas class="wx-cv" aria-hidden="true"></canvas>
      <div class="wx-card">
        <p class="wx-where">${L("Ngoài trời", "Outside")} · ${esc(p.nm)} · ${new Date().toLocaleTimeString(EN ? "en-GB" : "vi-VN", { hour: "2-digit", minute: "2-digit" })}</p>
        <h2 class="wx-h">${esc(w.head)}</h2>
        <div class="wx-t"><b>${r0(c.temperature_2m)}°</b><span>${L("cảm giác", "feels")} ${r0(c.apparent_temperature)}°<br>${r0(D.temperature_2m_min?.[0])}° – ${r0(D.temperature_2m_max?.[0])}° ${L("hôm nay", "today")}</span></div>
        ${w.lead ? `<p class="wx-lead">${esc(w.lead)}</p>` : ""}${w.tip ? `<p class="wx-tip">${esc(w.tip)}</p>` : ""}
        <div class="wx-ch">${chip(L("Độ ẩm", "Humidity"), r0(c.relative_humidity_2m) + "%")}${chip(L("Gió", "Wind"), r0(c.wind_speed_10m) + " km/h")}${chip(L("Mây", "Clouds"), r0(c.cloud_cover) + "%")}${uv != null ? chip("UV", r0(uv)) : ""}${chip(sc.day ? L("Mặt trời lặn", "Sunset") : L("Mặt trời mọc", "Sunrise"), sc.day ? ss : sr)}</div>
        <div class="wx-a"><button type="button" class="wx-ok" data-wx="ok">${L("Đã xem", "Got it")}</button>${get("wx_loc", null) ? "" : `<button type="button" data-wx="loc">📍 ${L("Dùng vị trí của tôi", "Use my location")}</button>`}<button type="button" data-wx="off">${get("wx_off", 0) ? L("Bật lại tự hiện", "Turn auto-show on") : L("Không tự hiện nữa", "Don't auto-show")}</button></div>
        <p class="wx-src">${L("Số liệu: Open-Meteo · tự đóng sau 12 giây", "Data: Open-Meteo · closes in 12 s")}</p><i class="wx-bar"></i>
      </div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in"));
    stop = paint(el.querySelector(".wx-cv"), sc);
    const arm = () => { clearTimeout(tmr); tmr = setTimeout(close, 12000); el.querySelector(".wx-bar").style.animation = "none"; void el.offsetWidth; el.querySelector(".wx-bar").style.animation = ""; };
    if (!manual) arm(); else el.querySelector(".wx-src").textContent = L("Số liệu: Open-Meteo", "Data: Open-Meteo");
    el.querySelector(".wx-card").addEventListener("pointerenter", () => { clearTimeout(tmr); el.classList.add("hold"); });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-wx]");
      if (!b) { if (!e.target.closest(".wx-card")) close(); return; }
      if (b.dataset.wx === "ok") close();
      else if (b.dataset.wx === "off") { const off = !get("wx_off", 0); put("wx_off", off ? 1 : 0); b.textContent = off ? L("Bật lại tự hiện", "Turn auto-show on") : L("Không tự hiện nữa", "Don't auto-show"); if (typeof toast === "function") toast(off ? L("Đã tắt tự hiện – mở lại bằng lối tắt ☁️ Thời tiết ngoài trời", "Auto-show off – reopen via the ☁️ Weather shortcut") : L("Đã bật tự hiện", "Auto-show on")); }
      else if (b.dataset.wx === "loc") navigator.geolocation?.getCurrentPosition((g) => { put("wx_loc", { lat: +g.coords.latitude.toFixed(2), lon: +g.coords.longitude.toFixed(2) }); b.remove(); check(true, true); },
        () => { if (typeof toast === "function") toast(L("Không lấy được vị trí – vẫn dùng TP.HCM", "Couldn't get your location – using Ho Chi Minh City")); }, { maximumAge: 36e5, timeout: 9000 });
    });
    document.addEventListener("keydown", onKey);
    if (matchMedia("(hover:hover)").matches) el.querySelector(".wx-ok")?.focus({ preventScroll: true, focusVisible: false });      // điện thoại: không tự đặt con trỏ (khỏi viền vàng)
  }

  // đang bận (gõ chữ, bảng xác nhận / hộp thoại đang mở, trang đăng nhập) → để lượt sau
  const busy = () => { const a = document.activeElement; return document.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName || "") || a?.isContentEditable
    || document.querySelector("dialog[open], .msheet:not([hidden]), .ios-sheet.on, .ios-sheet:not([hidden]) .ios-sheet-in, #wxOv") || /login/.test(location.pathname); };
  let last = null;
  async function check(force, manual) {
    try {
      const W = (last && !force && Date.now() - last.at < 10 * 6e4) ? last : (last = await fetchWx());
      if (manual) { show(W, null, true); return; }
      if (get("wx_off", 0) || busy()) return;
      const seen = get("wx_seen", null), g = W.sc.g, changed = seen && seen.g !== g, firstToday = !seen || seen.d !== today();
      if (changed || firstToday) { show(W, seen?.g ?? null, false); put("wx_seen", { g, d: today(), at: Date.now() }); }
    } catch (e) { /* mất mạng / Open-Meteo lỗi: thử lại lượt sau */ }
  }
  window.WX = { show: () => check(true, true), check };
  setTimeout(() => check(false), 1500);
  setInterval(() => check(true), 15 * 6e4);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && last && Date.now() - last.at > 15 * 6e4) check(true); });
})();
