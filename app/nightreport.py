"""📊 Báo cáo tối hằng ngày của Bot Phản Xạ (tài khoản Binance thật của quản trị viên).

Chạy trong lượt nhanh 15 phút (GitHub Actions, đã có quyền đọc D1): từ 20:45 giờ VN, mỗi ngày một lần, đọc sổ lệnh
(`scalpledger`) và nhật ký bot (`scalpstate.log`) của tài khoản quản trị, dựng báo cáo 24 giờ qua rồi
  - lưu vào D1: user_data `nightrep` của chính tài khoản đó = báo cáo mới nhất + nhật ký các tối (trang #/bot/reports, cần đăng nhập),
  - ghi 1 thông báo vào chuông + đẩy lên điện thoại (theo cài đặt thông báo của anh),
  - để lịch "Báo cáo tối" của Claude đọc qua GET /api/nightreport?k=<khoá> (khoá đặt trong Cloudflare: NIGHT_REPORT_TOKEN).
Chỉ đọc sổ lệnh và nhật ký: không gọi sàn, không đổi thiết lập bot, không đặt / đóng lệnh.

Dòng sổ lệnh: [env, strat, sym, side, qty, entry, exit, t_in, t_out (UTC), fee, funding, net, why, nfill, shock, %eq, note, dx, lab].
"""
from __future__ import annotations

import json
import logging
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

log = logging.getLogger("nightreport")
VN = timedelta(hours=7)
START = (20, 45)          # giờ VN bắt đầu dựng báo cáo trong ngày
KEY = "nightrep"
KEEP = 120                # số báo cáo giữ lại trong nhật ký (trang Báo cáo tối)
BACKFILL = 30             # lần đầu: dựng lại tối đa 30 tối trước từ sổ lệnh


def _slim(r: dict) -> dict:
    """Bản lưu trong nhật ký: bỏ danh sách từng lệnh (đã có trong sổ lệnh) cho gọn."""
    return {k: v for k, v in r.items() if k != "trades"}

NAMES = {"hook": "🪝 Bắt râu sập", "man": "✋ Lệnh tay", "pump": "🚀 Short coin vừa bơm", "list": "🆕 Short coin mới niêm yết",
         "sec": "⚡ Lướt giây", "lab": "🗂 Danh mục theo ngày"}
QUANT = {"fund": "Funding âm → Long", "rsi2": "RSI(2) Connors", "ou": "Cặp coin O-U", "orb": "ORB + NR7", "vwap": "VWAP"}
WHY = {"TP": "chốt lời", "SL": "cắt lỗ", "TRAIL": "cắt lỗ đuổi", "PEAK": "ra ở đỉnh nhịp nảy", "TIME": "hết giờ giữ", "MANUAL": "anh đóng tay",
       "EXCH": "đóng trên sàn", "UX": "chạm mức giá anh đặt", "GONE": "mất trên sàn (đóng trên Binance / thanh lý)", "X": "rời danh mục"}


def f2(v: float, sign: bool = True) -> str:
    """Số tiền kiểu Việt Nam: +1,99 / −0,25."""
    s = f"{abs(v):,.2f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return (("+" if v > 0.004 else "−" if v < -0.004 else "") if sign else ("−" if v < -0.004 else "")) + s


def _t(s) -> datetime | None:
    try:
        return datetime.fromisoformat(str(s)[:19])
    except (TypeError, ValueError):
        return None


def _vn(t: datetime) -> datetime:
    return t + VN


def strat_name(x: list, labs: dict) -> tuple[str, str]:
    """(khoá nhóm, tên) cho một dòng sổ lệnh."""
    st = str(x[1] or "")
    if st == "q_lab":
        m = str(x[18]) if len(x) > 18 and x[18] else ""
        return f"q_lab:{m}", "🔬 Phòng thử nghiệm · " + (labs.get(m) or m or "chưa rõ phương pháp")
    if st.startswith("q_"):
        return st, "📐 Định lượng · " + QUANT.get(st[2:], st[2:])
    return st, NAMES.get(st, st)


def kpis(rows: list, today: str) -> dict | None:
    """6 chỉ số giống trang Tổng quan, tính trên các lệnh thật đã đóng được đưa vào."""
    A = sorted((x for x in rows if isinstance(x[11], (int, float)) and _t(x[8])), key=lambda x: str(x[8]))
    if len(A) < 5:
        return None
    W, L = [x for x in A if x[11] > 0], [x for x in A if x[11] <= 0]
    gw, gl = sum(x[11] for x in W), -sum(x[11] for x in L)

    def pf(X):
        g, l = sum(x[11] for x in X if x[11] > 0), -sum(x[11] for x in X if x[11] <= 0)
        return round(g / l, 2) if len(X) >= 3 and l > 0 else None
    aw, al = (gw / len(W) if W else 0), (gl / len(L) if L else 0)
    rr = aw / al if al > 0 else None
    c = pk = mdd = 0.0
    pk_t = fr = to = str(A[0][8])
    for x in A:
        c += x[11]
        if c > pk:
            pk, pk_t = c, str(x[8])
        if pk - c > mdd:
            mdd, fr, to = pk - c, pk_t, str(x[8])
    run = mx = 0
    rs = mxs = 0.0
    for x in A:
        if x[11] <= 0:
            run += 1
            rs += x[11]
            if run > mx or (run == mx and rs < mxs):
                mx, mxs = run, rs
        else:
            run, rs = 0, 0.0

    def med(X):
        m = sorted(v for v in ((((_t(x[8]) or datetime.min) - (_t(x[7]) or datetime.max)).total_seconds() / 60) for x in X) if v >= 0)
        return round(m[len(m) // 2]) if m else None
    day = defaultdict(float)
    d30 = (datetime.fromisoformat(today) - timedelta(days=29)).date().isoformat()
    for x in A:
        d = _vn(_t(x[8])).date().isoformat()
        if d >= d30:
            day[d] += x[11]
    D = sorted(((d, v) for d, v in day.items() if abs(v) >= 0.005), key=lambda z: z[1])
    vday = lambda t: _vn(_t(t)).strftime("%d/%m")  # noqa: E731
    return {"n": len(A), "since": vday(A[0][8]), "pf": round(gw / gl, 2) if gl > 0 else None,
            "pf_bot": pf([x for x in A if x[1] != "man"]), "pf_man": pf([x for x in A if x[1] == "man"]),
            "exp": round((gw - gl) / len(A), 3), "aw": round(aw, 2), "al": round(al, 2), "rr": round(rr, 2) if rr else None,
            "be": round(100 / (1 + rr)) if rr else None, "wr": round(len(W) / len(A) * 100),
            "mdd": round(mdd, 2), "mdd_from": vday(fr), "mdd_to": vday(to), "below_peak": round(pk - c, 2),
            "streak": mx, "streak_loss": round(mxs, 2), "cur_streak": run,
            "hold_win": med(W), "hold_loss": med(L),
            "best": [D[-1][0][8:10] + "/" + D[-1][0][5:7], round(D[-1][1], 2)] if D else None,
            "worst": [D[0][0][8:10] + "/" + D[0][0][5:7], round(D[0][1], 2)] if D else None,
            "green": sum(1 for _, v in D if v > 0), "days": len(D)}


def build(ledger: list, slog: list, now: datetime, labs: dict | None = None, env: str = "live") -> dict:
    """Dựng báo cáo 24 giờ tính tới `now` (UTC, không múi giờ). Hàm thuần – dễ kiểm tra."""
    labs = labs or {}
    t0 = now - timedelta(hours=24)
    rows = [x for x in ledger or [] if isinstance(x, list) and len(x) > 12 and x[0] == env]
    R = sorted((x for x in rows if (_t(x[8]) or datetime.min) > t0 and (_t(x[8]) or datetime.max) <= now), key=lambda x: str(x[8]))
    G: dict = {}
    for x in R:
        k, nm = strat_name(x, labs)
        g = G.setdefault(k, {"k": k, "name": nm, "n": 0, "pnl": 0.0, "win": 0, "why": Counter()})
        g["n"] += 1
        g["pnl"] += float(x[11] or 0)
        g["win"] += (x[11] or 0) > 0
        g["why"][str(x[12])] += 1
    by = sorted(G.values(), key=lambda g: -g["pnl"])
    for g in by:
        g["pnl"], g["why"] = round(g["pnl"], 2), dict(g["why"])
    tr = [{"sym": str(x[2]).split(":")[0], "side": "Long" if (x[3] or 0) > 0 else "Short", "k": strat_name(x, labs)[0], "pnl": round(float(x[11] or 0), 2),
           "why": str(x[12]), "in": _vn(_t(x[7])).strftime("%d/%m %H:%M") if _t(x[7]) else "", "out": _vn(_t(x[8])).strftime("%d/%m %H:%M")} for x in R]
    # 🪝 tín hiệu bỏ qua / lệnh chờ bị huỷ (nhật ký bot, giờ UTC)
    L = sorted((e for e in slog or [] if isinstance(e, dict) and (_t(e.get("t")) or datetime.min) > t0 and (_t(e.get("t")) or datetime.max) <= now), key=lambda e: str(e["t"]))
    why = Counter()
    ex = []
    wait = cancel = 0
    for e in L:
        m = str(e.get("m") or "")
        if "BỎ QUA" in m:
            r = ("dao rơi" if "dao rơi" in m else "coin có nhiều cú sốc liền nhau" if "cú sốc khác" in m else "xả sau bơm" if "xả sau bơm" in m
                 else m.split("BỎ QUA:", 1)[1].split("–")[0].strip()[:60])
            why[r] += 1
            ex.append({"t": _vn(_t(e["t"])).strftime("%d/%m %H:%M"), "m": m.replace("🪝 ", "")[:160]})
        elif "huỷ" in m:
            cancel += 1
        elif "chờ mua" in m or "chờ bán" in m:
            wait += 1
    lt = [t for t in (_t(e.get("t")) for e in slog or [] if isinstance(e, dict)) if t]
    full = bool(lt) and min(lt) <= t0          # nhật ký bot còn lưu đủ 24 giờ này không (nhật ký chỉ giữ vài trăm dòng gần nhất)
    tot = round(sum(float(x[11] or 0) for x in R), 2)
    today = _vn(now).date().isoformat()
    K = kpis([x for x in rows if (_t(x[8]) or datetime.min) > now - timedelta(days=45)], today)      # 45 ngày như bản chẩn đoán / trang Tổng quan
    # bài học tự rút từ số liệu (chỉ nói khi có số chứng minh)
    les = []
    if wait >= 5 and cancel / wait >= 0.6:
        les.append(f"Lệnh chờ Bắt râu sập đặt quá sâu: {cancel} trên {wait} lệnh chờ bị huỷ vì giá không tới.")
    pk = [x for x in R if x[12] == "PEAK"]
    if pk and sum(float(x[11] or 0) for x in pk) < 0:
        les.append(f"Thoát ở đỉnh nhịp nảy vẫn lỗ: {len(pk)} lệnh, {f2(sum(float(x[11] or 0) for x in pk))} USDT.")
    gone = [x for x in R if x[12] == "GONE"]
    if gone:
        les.append(f"{len(gone)} lệnh mất trên sàn (đóng thẳng trên Binance hoặc bị thanh lý), tổng {f2(sum(float(x[11] or 0) for x in gone))} USDT – nên đặt cắt lỗ.")
    if K and K["hold_win"] and K["hold_loss"] and K["hold_loss"] > 1.5 * K["hold_win"]:
        les.append(f"Lệnh lỗ giữ lâu hơn lệnh lời: trung vị {K['hold_loss']} phút so với {K['hold_win']} phút.")
    if K and K["be"] is not None and K["wr"] < K["be"]:
        les.append(f"Tỉ lệ thắng {K['wr']}% thấp hơn mức cần để hoà vốn ({K['be']}%) với lời / lỗ trung bình hiện tại.")
    if by and by[-1]["pnl"] < 0:
        les.append(f"Kéo lỗ nhiều nhất hôm nay: {by[-1]['name']} {f2(by[-1]['pnl'])} USDT ({by[-1]['n']} lệnh).")
    rep = {"v": 1, "d": today, "at": now.isoformat(timespec="seconds") + "Z", "from": t0.isoformat(timespec="seconds") + "Z", "env": env,
           "n": len(R), "pnl": tot, "by": by, "trades": tr[-40:],
           "skips": {"n": sum(why.values()), "why": dict(why), "wait": wait, "cancel": cancel, "ex": ex[-5:], "full": full or bool(L)}, "kpi": K, "lessons": les[:4]}
    rep["text"] = text(rep)
    return rep


def _n2(v) -> str:
    return "—" if v is None else f"{v:.2f}".replace(".", ",")


def text(r: dict) -> str:
    d = r["d"][8:10] + "/" + r["d"][5:7]
    out = [f"Báo cáo tối {d}: 24 giờ qua có {r['n']} lệnh tiền thật đóng, tổng {f2(r['pnl'])} USDT sau phí." if r["n"]
           else f"Báo cáo tối {d}: 24 giờ qua không có lệnh tiền thật nào đóng.", ""]
    for g in r["by"]:
        why = ", ".join(f"{WHY.get(k, k)} {v}" for k, v in sorted(g["why"].items(), key=lambda z: -z[1]))
        out.append(f"- {g['name']}: {g['n']} lệnh, {f2(g['pnl'])} USDT (thắng {g['win']}; {why}).")
    s = r["skips"]
    if not s.get("full", True) and not (s["n"] or s["wait"]):
        out += ["", "Nhật ký bot không còn lưu tới ngày này, nên không xem được tín hiệu Bắt râu sập bỏ qua."]
    elif s["n"] or s["wait"]:
        out += ["", f"Bắt râu sập bỏ qua {s['n']} cú sốc giá" + (" (" + ", ".join(f"{v} vì {k}" for k, v in sorted(s['why'].items(), key=lambda z: -z[1])) + ")" if s["n"] else "")
                + f"; đặt {s['wait']} lệnh chờ, {s['cancel']} lệnh bị huỷ vì giá không tới."]
        for e in s["ex"]:
            out.append(f"- {e['t']}: {e['m']}")
    K = r["kpi"]
    if K:
        out += ["", f"Chỉ số {K['n']} lệnh từ {K['since']}:",
                f"- Hệ số lời: {_n2(K['pf'])} (bot {_n2(K['pf_bot'])}, tay {_n2(K['pf_man'])}).",
                f"- Kỳ vọng mỗi lệnh: {f2(K['exp'])} USDT; lời TB {f2(K['aw'], False)}, lỗ TB {f2(K['al'], False)}"
                + (f", cần thắng ≥{K['be']}% (đang {K['wr']}%)." if K["be"] is not None else "."),
                f"- Sụt lớn nhất: −{f2(K['mdd'], False)} ({K['mdd_from']} → {K['mdd_to']}); hiện dưới đỉnh {f2(K['below_peak'], False)}.",
                f"- Chuỗi thua dài nhất: {K['streak']} lệnh ({f2(K['streak_loss'])})" + (f"; đang thua {K['cur_streak']} lệnh liên tiếp." if K["cur_streak"] else "."),
                f"- Giữ lệnh (trung vị): thắng {K['hold_win']} phút, thua {K['hold_loss']} phút.",
                (f"- Ngày tốt / tệ nhất 30 ngày: {f2(K['best'][1])} ({K['best'][0]}) / {f2(K['worst'][1])} ({K['worst'][0]}); {K['green']}/{K['days']} ngày lời."
                 if K["best"] else "- Ngày tốt / tệ nhất 30 ngày: chưa đủ số liệu.")]
    if r["lessons"]:
        out += ["", "Bài học:"] + [f"{i}. {x}" for i, x in enumerate(r["lessons"], 1)]
    return "\n".join(out)


def due(now: datetime, last: dict | None) -> bool:
    """Tới giờ dựng chưa (từ 20:45 giờ VN) và hôm nay đã dựng chưa."""
    v = _vn(now)
    return (v.hour, v.minute) >= START and (last or {}).get("d") != v.date().isoformat()


def run(be, us: list, cfg: dict, deliver, labs: dict | None = None, now: datetime | None = None, force: bool = False) -> int:
    """Lượt nhanh gọi mỗi 15 phút. Trả về số báo cáo đã dựng."""
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    n = 0
    for u in us or []:
        if u.get("role") != "admin":
            continue
        try:
            rs, _ = be.q("SELECT key, value FROM user_data WHERE user_id = ? AND key IN (?, ?)", [u["id"], "scalpledger", KEY])
            got = {r["key"]: r.get("value") for r in rs or []}
            old = json.loads(got.get(KEY) or "null") or {}
            if not force and not due(now, old.get("last")):
                continue
            ledger = (json.loads(got.get("scalpledger") or "{}") or {}).get("rows") or []
            if not ledger:
                continue
            ls, _ = be.q("SELECT json_extract(value, '$.log') AS lg FROM user_data WHERE user_id = ? AND key = 'scalpstate'", [u["id"]])
            slog = json.loads((ls[0].get("lg") if ls else None) or "[]")
            rep = build(ledger, slog, now, labs)
            reps = [x for x in (old.get("reps") or []) if x.get("d") != rep["d"]]
            if "reps" not in old:      # lần đầu có nhật ký: dựng lại các tối trước từ sổ lệnh (sổ lệnh còn đủ; nhật ký bot chỉ còn vài ngày)
                if old.get("last") and old["last"].get("d") != rep["d"]:
                    reps.append(old["last"])
                have = {x.get("d") for x in reps}
                for i in range(BACKFILL, 0, -1):
                    b = build(ledger, slog, now - timedelta(days=i), labs)
                    if b["n"] and b["d"] not in have:
                        reps.append({**b, "backfill": True})
            reps = sorted((_slim(x) for x in reps), key=lambda x: x["d"])[-(KEEP - 1):] + [_slim(rep)]
            hist = [{"d": x["d"], "n": x["n"], "pnl": x["pnl"]} for x in reps]
            be.q("INSERT INTO user_data(user_id, key, value, updated_at) VALUES(?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                 [u["id"], KEY, json.dumps({"v": 2, "last": rep, "reps": reps, "hist": hist}, ensure_ascii=False, default=str), now.isoformat(timespec="seconds") + "Z"])      # như users.save (không nhập users: cần requests / webpush)
            d = rep["d"][8:10] + "/" + rep["d"][5:7]
            deliver(u, [{"key": f"nightrep:{rep['d']}", "kind": "bot", "sev": 2, "url": "#/bot/stats/live",
                         "title": f"📊 Báo cáo tối {d}: {f2(rep['pnl'])} USDT · {rep['n']} lệnh", "body": rep["text"][:1500]}])
            n += 1
            log.info("Báo cáo tối %s: đã dựng", rep["d"])      # kho công khai: không in số lệnh / lời lỗ ra log Actions
        except Exception as e:  # noqa: BLE001
            log.warning("Báo cáo tối: lỗi %s", e)
    return n
