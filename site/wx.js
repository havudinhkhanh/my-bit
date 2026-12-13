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
  // vị trí (Cài đặt › Trang trí & mùa › Vị trí thời tiết): wx_place = { mode: "gps" | "city", lat, lon, nm } – chỉ lưu trên máy này. Chưa chọn → TP.HCM
  const place = () => { const p = get("wx_place", null) || (get("wx_loc", null) ? { mode: "gps", ...get("wx_loc", null) } : null); return p && isFinite(p.lat) && isFinite(p.lon) ? p : null; };
  const loc = () => { const p = place(); return p ? { ...p, nm: p.mode === "gps" ? L("Vị trí của anh", "Your location") : p.nm || L("Nơi anh chọn", "Your place") } : HCM; };
  async function locNow() {      // theo vị trí máy: đã cho quyền thì lấy lại (≤ 30 phút một lần), không bật hộp xin quyền khi chưa bấm
    const p = place(); if (p?.mode !== "gps" || !navigator.geolocation) return loc();
    try { const P = await navigator.permissions?.query({ name: "geolocation" }); if (P && P.state !== "granted") return loc(); } catch (e) { return loc(); }
    try { const g = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { maximumAge: 30 * 60e3, timeout: 8000 })); put("wx_place", { ...p, lat: +g.coords.latitude.toFixed(2), lon: +g.coords.longitude.toFixed(2) }); } catch (e) { /* dùng toạ độ đã lưu */ }
    return loc();
  }

  // mã thời tiết WMO → cảnh. Nhóm (g) dùng để biết "trời đổi" – ngày ↔ đêm không tính; mưa nhỏ ↔ mưa to, bắt đầu gió giật mạnh, mưa đá CÓ tính (k = khoá so sánh)
  //   Mức: lv 1 mưa phùn / mưa nhỏ · 2 mưa · 3 mưa to · storm = dông (sấm chớp) · hail = mưa đá (mã 96, 99) · gust = gió giật (km/h) · fog = sương mù
  function scene(c, pr, day, gust) {
    let g = "clear", lv = 0, t = day ? L("Trời nắng", "Sunny") : L("Trời quang", "Clear night"), fog = false, hail = false, part = false;
    if (c === 1 || c === 2) { part = c === 2; t = day ? (part ? L("Nắng xen mây", "Partly sunny") : L("Nắng nhẹ", "Mostly sunny")) : L("Ít mây", "Partly cloudy"); }
    if (c === 3) { g = "cloud"; t = L("Nhiều mây, âm u", "Overcast"); }
    if (c === 45 || c === 48) { g = "cloud"; fog = true; t = L("Có sương mù", "Foggy"); }
    if (c >= 51 && c <= 57) { g = "rain"; lv = 1; t = L("Mưa phùn", "Drizzle"); }
    if (c === 61 || c === 80) { g = "rain"; lv = 1; t = c === 80 ? L("Mưa rào nhẹ", "Light showers") : L("Mưa nhỏ", "Light rain"); }
    if (c === 63 || c === 81 || c === 66) { g = "rain"; lv = 2; t = c === 81 ? L("Mưa rào", "Showers") : L("Đang mưa", "Raining"); }
    if (c === 65 || c === 67 || c === 82) { g = "rain"; lv = 3; t = c === 82 ? L("Mưa rào rất to", "Violent showers") : L("Mưa to", "Heavy rain"); }
    if (g === "rain" && lv < 3 && pr >= 4) { lv = 3; t = L("Mưa to", "Heavy rain"); }
    if (c === 95) { g = "storm"; lv = 3; t = L("Mưa dông, có sấm chớp", "Thunderstorm"); }
    if (c === 96 || c === 99) { g = "storm"; lv = 3; hail = true; t = c === 99 ? L("Dông kèm mưa đá lớn", "Thunderstorm with heavy hail") : L("Dông kèm mưa đá", "Thunderstorm with hail"); }
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) { g = "snow"; t = L("Có tuyết", "Snow"); }
    const gu = +gust || 0, wind = gu >= 60 ? 3 : gu >= 45 ? 2 : gu >= 30 ? 1 : 0;      // 30 = gió mạnh lên · 45 = gió giật · 60 = giật rất mạnh
    if (wind >= 2) t += L(gu >= 60 ? " · gió giật rất mạnh" : " · gió giật", gu >= 60 ? " · violent gusts" : " · gusty");
    const k = g + (g === "rain" ? lv : "") + (hail ? "H" : "") + (wind >= 2 ? "W" : "");
    return { g, k, lv, t, heavy: lv >= 3, hail, fog, part, wind, gust: gu, day };
  }

  async function fetchWx() {
    const p = await locNow(), u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m`
      + `&hourly=precipitation_probability,weather_code&daily=sunrise,sunset,uv_index_max,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`;
    const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error("wx " + r.status);
    const j = await r.json(), c = j.current || {}, H = j.hourly || {}, D = j.daily || {};
    const now = c.time || "", hi = Math.max(0, (H.time || []).findIndex((t) => t >= now.slice(0, 13)));
    const next = (H.time || []).slice(hi, hi + 6).map((t, i) => ({ t, p: H.precipitation_probability?.[hi + i] ?? null, c: H.weather_code?.[hi + i] ?? null }));
    return { p, c, next, D, sc: scene(c.weather_code ?? 0, c.precipitation ?? 0, !!c.is_day, c.wind_gusts_10m), at: Date.now() };
  }

  // lời nhắn: ngoài trời có gì + nên làm gì
  function words(W, prevG) {
    const { c, next, D, sc } = W, rainSoon = next.slice(1, 4).filter((x) => x.p != null), pMax = rainSoon.length ? Math.max(...rainSoon.map((x) => x.p)) : null;
    const hh = (t) => (t || "").slice(11, 16), uv = D.uv_index_max?.[0];
    let head = sc.t, lead = "";
    if (prevG != null && prevG.g === sc.g && prevG.k !== sc.k && sc.g === "rain") head = sc.lv > (prevG.lv || 0) ? L("Mưa nặng hạt hơn rồi", "The rain is getting heavier") : L("Mưa nhỏ lại rồi", "The rain is easing");
    prevG = prevG?.g ?? prevG;
    if (prevG != null && prevG !== sc.g) {
      if (sc.g === "clear" && (prevG === "rain" || prevG === "storm")) head = sc.day ? L("Tạnh mưa, nắng lại rồi", "Rain's over, the sun is back") : L("Tạnh mưa rồi", "The rain has stopped");
      else if (sc.g === "rain" && prevG !== "storm") head = L("Bắt đầu mưa rồi", "It's started raining");
      else if (sc.g === "storm") head = L("Có dông kéo tới", "A thunderstorm is rolling in");
      else if (sc.g === "cloud" && prevG === "clear") head = L("Trời chuyển âm u", "Clouds are rolling in");
    }
    const tips = [];
    if (sc.g === "rain" || sc.g === "storm") {
      tips.push(sc.hail ? L("Mưa đá – ở trong nhà, cất xe vào chỗ có mái", "Hail – stay indoors, get your vehicle under cover") : sc.g === "storm" ? L("Có sấm chớp – hạn chế ra ngoài, tránh đứng dưới cây to", "Lightning about – stay in, avoid big trees")
        : sc.lv >= 3 ? L("Mưa to – coi chừng đường ngập, chạy xe chậm lại", "Heavy rain – watch for flooded streets") : L("Ra ngoài nhớ mang áo mưa / ô", "Take a raincoat or umbrella if you head out"));
      const stop = next.slice(1).find((x) => x.c != null && x.c < 51); if (stop) lead = L(`Có thể tạnh khoảng ${hh(stop.t)}`, `May ease around ${hh(stop.t)}`);
    } else {
      if (pMax != null && pMax >= 50) lead = L(`Khả năng mưa ${pMax}% trong 3 giờ tới`, `${pMax}% chance of rain in the next 3 hours`);
      if (sc.day && uv >= 8) tips.push(L(`Nắng gắt (UV ${Math.round(uv)}) – che chắn, kem chống nắng`, `Strong sun (UV ${Math.round(uv)}) – cover up`));
      else if (sc.day && (c.apparent_temperature ?? 0) >= 36) tips.push(L("Oi nóng – uống đủ nước", "Hot and humid – stay hydrated"));
      else if (!sc.day && sc.g === "clear") tips.push(L("Trời quang, đêm dễ chịu", "Clear and pleasant tonight"));
    }
    if (sc.wind >= 2) tips.unshift(L(`Gió giật ${Math.round(sc.gust)} km/h – coi chừng cây đổ, biển quảng cáo; đi xe máy giữ chắc tay lái`, `Gusts of ${Math.round(sc.gust)} km/h – watch for falling branches and signs`));
    return { head, lead, tip: tips[0] || "", tip2: tips[1] || "" };
  }

  // ---------------------------------------------------------------- cảnh vẽ
  const SKY = {
    clear: ["#ffcf7a", "#f7a35c", "#7ec3f0"], clearN: ["#0b1530", "#16244a", "#2b3a68"], cloud: ["#9aa7b6", "#7d8a9a", "#5d6877"], cloudN: ["#202733", "#2a3240", "#38414f"],
    rain: ["#56657a", "#3e4b5e", "#2c3747"], rainN: ["#141b26", "#1b2431", "#243041"], storm: ["#2a2f3d", "#1d212c", "#121520"], snow: ["#c9d6e6", "#b3c3d6", "#8fa3bb"]
  };
  function paint(cv, sc) {
    const x = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1); let w = 0, h = 0, raf = 0, t0 = performance.now(), flash = 0, nextFlash = 1.2 + Math.random() * 2.5, shake = 0, bolts = [];
    const fit = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit(); addEventListener("resize", fit);
    const night = !sc.day, rainy = sc.g === "rain" || sc.g === "storm", key = sc.g + (night && sc.g !== "storm" && sc.g !== "snow" ? "N" : ""), C = SKY[key] || SKY.cloud;
    // gió: nghiêng hạt mưa + mây chạy nhanh + lá bay (giật ≥ 45 km/h) · mưa: số hạt / tốc độ / độ dài theo mức
    const tilt = [0.12, 0.3, 0.6, 0.95][sc.wind || 0], LV = sc.lv || (rainy ? 2 : 0);
    const nDrop = sc.g === "snow" ? 160 : rainy ? [0, 110, 240, 520][LV] : 0, spd = [0, 0.75, 1, 1.45][LV] || 1, len = [0, 0.7, 1, 1.5][LV] || 1;
    const drops = Array.from({ length: nDrop }, () => ({ x: Math.random() * 1.3 - 0.15, y: Math.random(), v: 0.6 + Math.random() * 0.8, l: 10 + Math.random() * 16, z: 0.4 + Math.random() * 0.6 }));
    const hail = sc.hail ? Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * -1, vy: 0, vx: 0, r: 1.8 + Math.random() * 2.6, b: 0 })) : [];
    const leaves = sc.wind >= 2 ? Array.from({ length: sc.wind >= 3 ? 26 : 14 }, () => ({ x: Math.random(), y: 0.25 + Math.random() * 0.7, r: Math.random() * 6, s: 4 + Math.random() * 5, v: 0.8 + Math.random(), c: ["#6f9a3c", "#a7843c", "#c9a24a", "#5d7f33"][Math.floor(Math.random() * 4)] })) : [];
    const gusts = sc.wind >= 1 ? Array.from({ length: 6 + sc.wind * 3 }, () => ({ x: Math.random(), y: Math.random(), l: 60 + Math.random() * 140, v: 0.6 + Math.random() })) : [];
    const splash = [];
    const nCl = sc.g === "clear" ? (sc.part ? 3 : 1) : sc.g === "cloud" ? 7 : 8;
    const clouds = Array.from({ length: nCl }, (_, i) => ({ x: Math.random() * 1.2 - 0.1, y: 0.04 + Math.random() * (rainy ? 0.22 : 0.32), s: 0.8 + Math.random() * 1.0, v: 0.004 + Math.random() * 0.008, d: i % 2 }));
    const stars = night && sc.g === "clear" ? Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.6, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6 })) : [];
    const cloudShape = (cx, cy, s, a, tone) => { x.save(); x.globalAlpha = a; x.fillStyle = tone; x.filter = "blur(2px)";
      [[0, 0, 60], [55, -18, 48], [105, 0, 56], [40, 18, 52], [-40, 12, 40]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); x.fill(); }); x.restore(); };
    const tone = sc.g === "storm" ? "#2b303b" : rainy ? (LV >= 3 ? "#3a4352" : "#4c5767") : sc.g === "cloud" ? (night ? "#454e5e" : "#c3ccd7") : night ? "#56607a" : "#ffffff";
    // tia chớp có nhánh – vẽ lại vài khung rồi tắt dần
    const mkBolt = () => { const pts = [], br = []; let px = w * (0.15 + Math.random() * 0.7), py = 0; pts.push([px, py]);
      while (py < h * (0.5 + Math.random() * 0.25)) { px += (Math.random() - 0.5) * 70; py += 16 + Math.random() * 30; pts.push([px, py]); if (Math.random() < 0.22) { const b = [[px, py]]; let bx = px, by = py; for (let k = 0; k < 4; k++) { bx += (Math.random() - 0.3) * 50 * (Math.random() < 0.5 ? -1 : 1); by += 14 + Math.random() * 22; b.push([bx, by]); } br.push(b); } }
      return { pts, br, a: 1 }; };
    const drawBolt = (B) => { x.save(); x.strokeStyle = `rgba(255,255,235,${B.a})`; x.shadowColor = "#dfe8ff"; x.shadowBlur = 22; x.lineJoin = "round";
      const line = (P, lw) => { x.lineWidth = lw; x.beginPath(); x.moveTo(P[0][0], P[0][1]); P.slice(1).forEach(([a, b]) => x.lineTo(a, b)); x.stroke(); };
      line(B.pts, 2.8); B.br.forEach((b) => line(b, 1.2)); x.restore(); };
    const frame = (tm) => {
      const t = (tm - t0) / 1000, g = x.createLinearGradient(0, 0, 0, h), S3 = sc.g === "clear" && !night ? ["#ffe2a8", "#a9d8f5", "#5fb2ee"] : C;      // trời nắng: xanh trên → vàng nhạt sát chân trời
      g.addColorStop(0, S3[2]); g.addColorStop(0.62, S3[1]); g.addColorStop(1, S3[0]);
      x.save(); if (shake > 0) { x.translate((Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 5 * shake); shake -= 0.08; }      // sấm: rung nhẹ cả cảnh
      x.fillStyle = g; x.fillRect(-10, -10, w + 20, h + 20);
      stars.forEach((st) => { x.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + st.p)); x.fillStyle = "#fff"; x.beginPath(); x.arc(st.x * w, st.y * h, st.r, 0, 7); x.fill(); }); x.globalAlpha = 1;
      if (sc.g === "clear") {      // mặt trời toả tia / trăng khuyết
        const sx = w * 0.78, sy = h * 0.2, R = Math.min(w, h) * 0.09;
        if (!night) { const gl = x.createRadialGradient(sx, sy, R * 0.4, sx, sy, R * 4.2); gl.addColorStop(0, "rgba(255,240,180,.95)"); gl.addColorStop(1, "rgba(255,240,180,0)"); x.fillStyle = gl; x.fillRect(0, 0, w, h);
          x.save(); x.translate(sx, sy); x.rotate(t * 0.12); x.strokeStyle = "rgba(255,226,140,.55)"; x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.rotate(Math.PI / 7); x.beginPath(); x.moveTo(R * 1.35, 0); x.lineTo(R * (1.9 + 0.25 * Math.sin(t * 2 + i)), 0); x.stroke(); } x.restore();
          x.fillStyle = "#fff3c4"; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill(); }
        else { x.fillStyle = "#f4f1e3"; x.beginPath(); x.arc(sx, sy, R * 0.8, 0, 7); x.fill(); x.fillStyle = C[2]; x.beginPath(); x.arc(sx + R * 0.35, sy - R * 0.15, R * 0.72, 0, 7); x.fill(); }
      }
      const cv0 = 1 + (sc.wind || 0) * 1.6 + (sc.g === "storm" ? 1 : 0);
      clouds.forEach((c) => { c.x += c.v / 60 * cv0; if (c.x > 1.3) c.x = -0.4; cloudShape(c.x * w, c.y * h, c.s * Math.max(0.7, w / 900), sc.g === "clear" ? 0.85 : 0.8, tone); });
      if (sc.g === "storm") {
        nextFlash -= 1 / 60;
        if (nextFlash <= 0) { flash = 1; shake = 1; nextFlash = 1.6 + Math.random() * 4; bolts.push(mkBolt()); if (Math.random() < 0.35) setTimeout(() => { flash = 0.7; bolts.push(mkBolt()); }, 160); }
        bolts = bolts.filter((B) => (B.a -= 0.05) > 0); bolts.forEach(drawBolt);
        if (flash > 0) { x.fillStyle = `rgba(235,240,255,${flash * 0.6})`; x.fillRect(-10, -10, w + 20, h + 20); flash -= 0.07; }
      }
      gusts.forEach((q) => { q.x += q.v * 0.012 * (1 + sc.wind); if (q.x > 1.2) { q.x = -0.3; q.y = Math.random(); } x.globalAlpha = 0.18 + 0.06 * sc.wind; x.strokeStyle = "#fff"; x.lineWidth = 1.2;
        x.beginPath(); x.moveTo(q.x * w, q.y * h); x.quadraticCurveTo(q.x * w + q.l * 0.5, q.y * h - 6 * Math.sin(t * 3 + q.y * 9), q.x * w + q.l, q.y * h); x.stroke(); }); x.globalAlpha = 1;
      if (nDrop) {
        x.lineCap = "round";
        drops.forEach((d) => {
          if (sc.g === "snow") { d.y += d.v * 0.0016; d.x += Math.sin(t + d.l) * 0.0006 + tilt * 0.002; if (d.y > 1) { d.y = -0.02; d.x = Math.random(); } if (d.x > 1.1) d.x = -0.1; x.globalAlpha = 0.8 * d.z; x.fillStyle = "#fff"; x.beginPath(); x.arc(d.x * w, d.y * h, 2.4 * d.z, 0, 7); x.fill(); return; }
          d.y += d.v * 0.022 * d.z * spd; d.x += tilt * 0.022 * d.z * spd * (h / Math.max(w, 1)); const X = d.x * w, Y = d.y * h, Ln = d.l * d.z * len;
          x.globalAlpha = (LV === 1 ? 0.28 : 0.35) + 0.45 * d.z; x.strokeStyle = "rgba(205,225,255,.9)"; x.lineWidth = (LV >= 3 ? 1.4 : LV === 1 ? 0.8 : 1.1) * d.z;
          x.beginPath(); x.moveTo(X, Y); x.lineTo(X - tilt * Ln, Y - Ln); x.stroke();
          if (d.y > 0.97) { if (LV >= 2 && splash.length < (LV >= 3 ? 260 : 140)) splash.push({ x: X, y: h - 2 - Math.random() * 22, r: 0, a: LV >= 3 ? 0.8 : 0.6 }); d.y = -0.05 * Math.random(); d.x = Math.random() * 1.3 - 0.15 - tilt * 0.3; }
          if (d.x > 1.2) d.x -= 1.35;
        });
        x.globalAlpha = 1; for (let i = splash.length - 1; i >= 0; i--) { const sp = splash[i]; sp.r += LV >= 3 ? 1.2 : 0.9; sp.a -= 0.035; if (sp.a <= 0) { splash.splice(i, 1); continue; } x.strokeStyle = `rgba(205,225,255,${sp.a})`; x.lineWidth = 1; x.beginPath(); x.ellipse(sp.x, sp.y, sp.r * 1.8, sp.r * 0.5, 0, 0, 7); x.stroke(); }
      }
      // mưa đá: viên trắng rơi nhanh, chạm đất nảy lên rồi lăn
      hail.forEach((q) => { if (q.b > 2) { q.y = -Math.random() * 0.4; q.x = Math.random(); q.vy = 0; q.vx = 0; q.b = 0; }
        q.vy += 0.0009; q.y += q.vy; q.x += q.vx + tilt * 0.002; if (q.y > 0.985) { q.y = 0.985; q.vy *= -0.38; q.vx = (Math.random() - 0.5) * 0.004; q.b++; }
        x.globalAlpha = 0.95; x.fillStyle = "#f2f6fb"; x.beginPath(); x.arc(q.x * w, q.y * h, q.r, 0, 7); x.fill(); x.globalAlpha = 0.35; x.fillStyle = "#9fb3c8"; x.beginPath(); x.arc(q.x * w + q.r * 0.3, q.y * h + q.r * 0.3, q.r * 0.6, 0, 7); x.fill(); });
      x.globalAlpha = 1;
      // lá bay theo gió giật
      leaves.forEach((f) => { f.x += f.v * 0.006 * sc.wind; f.y += Math.sin(t * 2 + f.r) * 0.0016; f.r += 0.08 * f.v; if (f.x > 1.1) { f.x = -0.1; f.y = 0.2 + Math.random() * 0.75; }
        x.save(); x.translate(f.x * w, f.y * h); x.rotate(f.r); x.fillStyle = f.c; x.beginPath(); x.ellipse(0, 0, f.s, f.s * 0.45, 0, 0, 7); x.fill(); x.restore(); });
      // sương mù / mưa to: lớp hơi nước mờ trôi ngang
      if (sc.fog || LV >= 3) { for (let i = 0; i < 3; i++) { const y = h * (0.55 + i * 0.15), off = ((t * 18 * (i + 1)) % (w + 400)) - 200; const fg = x.createLinearGradient(0, y - 60, 0, y + 60);
        fg.addColorStop(0, "rgba(220,228,238,0)"); fg.addColorStop(0.5, `rgba(220,228,238,${sc.fog ? 0.32 : 0.14})`); fg.addColorStop(1, "rgba(220,228,238,0)"); x.fillStyle = fg; x.fillRect(off - w, y - 60, w * 3, 120); } }
      x.restore(); x.globalAlpha = 1;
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
        ${w.lead ? `<p class="wx-lead">${esc(w.lead)}</p>` : ""}${w.tip ? `<p class="wx-tip">${esc(w.tip)}</p>` : ""}${w.tip2 ? `<p class="wx-tip">${esc(w.tip2)}</p>` : ""}
        <div class="wx-ch">${chip(L("Độ ẩm", "Humidity"), r0(c.relative_humidity_2m) + "%")}${chip(L("Gió", "Wind"), r0(c.wind_speed_10m) + (c.wind_gusts_10m >= 25 ? ` · ${L("giật", "gusts")} ${r0(c.wind_gusts_10m)}` : "") + " km/h")}${chip(L("Mây", "Clouds"), r0(c.cloud_cover) + "%")}${uv != null ? chip("UV", r0(uv)) : ""}${chip(sc.day ? L("Mặt trời lặn", "Sunset") : L("Mặt trời mọc", "Sunrise"), sc.day ? ss : sr)}</div>
        <div class="wx-a"><button type="button" class="wx-ok" data-wx="ok">${L("Đã xem", "Got it")}</button>${place()?.mode === "gps" ? "" : `<button type="button" data-wx="loc">📍 ${L("Dùng vị trí của tôi", "Use my location")}</button>`}<button type="button" data-wx="off">${get("wx_off", 0) ? L("Bật lại tự hiện", "Turn auto-show on") : L("Không tự hiện nữa", "Don't auto-show")}</button></div>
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
      else if (b.dataset.wx === "loc") navigator.geolocation?.getCurrentPosition((g) => { put("wx_place", { mode: "gps", lat: +g.coords.latitude.toFixed(2), lon: +g.coords.longitude.toFixed(2) }); b.remove(); check(true, true); },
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
      const seen = get("wx_seen", null), sc = W.sc, changed = seen && (seen.k || seen.g) !== sc.k, firstToday = !seen || seen.d !== today();
      if (changed || firstToday) { show(W, seen ? { g: seen.g, k: seen.k || seen.g, lv: seen.lv || 0 } : null, false); put("wx_seen", { g: sc.g, k: sc.k, lv: sc.lv, d: today(), at: Date.now() }); }
    } catch (e) { /* mất mạng / Open-Meteo lỗi: thử lại lượt sau */ }
  }
  window.WX = { show: () => check(true, true), check, place, refresh: () => { last = null; } };
  setTimeout(() => check(false), 1500);
  setInterval(() => check(true), 15 * 6e4);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && last && Date.now() - last.at > 15 * 6e4) check(true); });
})();
