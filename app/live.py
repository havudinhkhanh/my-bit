"""Lượt nhanh (15 phút/lần): giá + futures mới nhất, quét lại cơ hội giao dịch khung 4h/ngày, cảnh báo danh mục.
Kết quả ghi vào Cloudflare KV ("intraday") – trang web đọc qua /api/intraday, không cần đăng lại cả trang."""
from __future__ import annotations

import json
import logging
import os
import time
from datetime import datetime, timezone

import pandas as pd
import requests

from .analysis import derivs, ideas, levels, regime
from .data import store, update

log = logging.getLogger("live")


def _kv_put(key: str, obj) -> bool:
    acc, tok, ns = os.environ.get("CF_ACCOUNT_ID"), os.environ.get("CF_API_TOKEN"), os.environ.get("CF_KV_NAMESPACE_ID")
    if not (acc and tok and ns):
        return False
    url = f"https://api.cloudflare.com/client/v4/accounts/{acc}/storage/kv/namespaces/{ns}/values/{key}"
    try:
        r = requests.put(url, headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"},
                         data=json.dumps(obj, ensure_ascii=False, default=str, allow_nan=False).encode("utf-8"), timeout=30)
        return r.ok
    except Exception as e:  # noqa: BLE001
        log.warning("Không ghi được KV %s: %s", key, e)
        return False


class _Book(ideas.Book):
    def __init__(self, table: dict):
        super().__init__()
        self._t = table


def _px(tf, key):
    p = store.path(f"px/{tf}") / f"{key}.parquet"
    if not p.exists():
        return None
    d = pd.read_parquet(p)
    d["date"] = pd.to_datetime(d["date"])
    return d.drop_duplicates("date").sort_values("date").reset_index(drop=True)


def run(notify: bool = False) -> dict:
    t0 = time.time()
    update.futures_snapshot()
    update.prices_daily()
    update.prices_intraday()
    try:
        update.news()
    except Exception as e:  # noqa: BLE001
        log.warning("news: %s", e)
    uni = update._uni()
    now = store.read("fut_now")
    hist = store.read("fut_hist")
    if not hist.empty:
        hist["ts"] = pd.to_datetime(hist["ts"])
    try:
        table = json.loads(store.path("ideas_stats.json").read_text())
    except (OSError, ValueError):
        table = {}
    book = _Book(table)
    from .analysis import coinmodel
    scorer = coinmodel.Scorer()
    btc = _px("d", "BTC")
    btc_up = bool(btc is not None and regime.regime_series(btc).iloc[-1] > 0)
    prices, fut, items = {}, {}, []
    for r in uni.to_dict("records"):
        if not update._ok(r):
            continue
        k = r["key"]
        d = _px("d", k)
        h1 = _px("h1", k)
        h4 = _px("h4", k)
        p = None
        if h1 is not None and len(h1):
            p = float(h1["close"].iloc[-1])
            r24 = (p / float(h1["close"].iloc[-25]) - 1) * 100 if len(h1) > 25 else None
        elif d is not None and len(d) > 1:
            p = float(d["close"].iloc[-1])
            r24 = (p / float(d["close"].iloc[-2]) - 1) * 100
        else:
            continue
        prices[k] = [levels.sig(p), round(r24, 2) if r24 is not None else None]
        fm = json.loads(r.get("fut") or "{}")
        vl = derivs.venues(fm, now)
        oi = sum(v.get("oi_usd") or 0 for v in vl)
        w = [(v["f8"], v.get("oi_usd") or 0) for v in vl if v.get("f8") is not None]
        f8 = (sum(a * b for a, b in w) / sum(b for _, b in w)) if w and sum(b for _, b in w) > 0 else None
        if vl:
            fut[k] = [round(f8, 5) if f8 is not None else None, round(oi), derivs.oi_change(fm, hist, 24)]
        liquid = oi >= 2e6 or (d is not None and len(d) and float(d.get("qvol", d["volume"] * d["close"]).iloc[-2:].mean()) >= 2e6)
        if not liquid or not table:
            continue
        for tf, dd in (("d", d), ("h4", h4)):
            if dd is None or len(dd) < 150:
                continue
            lvx = levels.analyze(dd, 1.0 if tf == "d" else 4 / 24)
            fl = levels.money_flow(dd, None, f8)
            ctx = {"flow": fl, "zones": lvx.get("zones"), "crowd": [], "perp": bool(vl)}
            for x in ideas.current(k, tf, dd, book, btc_up, ctx):
                scorer.annotate(x, dd, btc_up)
                st = (table.get(tf, {}).get(x["setup"], {}).get("up" if btc_up else "down")) or {}
                x["avgR_2y"] = st.get("avgR_2y")
                x["edge"] = bool((x.get("avgR") or 0) >= 0.05 and (x.get("n") or 0) >= 100 and (st.get("avgR_2y") is None or st["avgR_2y"] > 0))
                # khung lớn: nếu thiết lập này ở đúng trạng thái khung lớn hiện tại (cùng/ngược chiều) có kỳ vọng âm trên ≥ 100 lần → không tính là có lợi thế
                if (x.get("htf_n") or 0) >= 100 and (x.get("htf_avgR") or 0) <= 0:
                    x["edge"] = False
                items.append(x)
    items.sort(key=lambda x: (x["edge"], x["score"] or -99), reverse=True)
    # 📒 sổ kiểm chứng: ghi cơ hội mới, chấm các cơ hội cũ bằng nến thật sau lúc ghi (app/analysis/idtrack.py)
    track = None
    try:
        from .analysis import idtrack
        track = idtrack.summary(idtrack.update(store.path("ideas_track.json"), items, _px))
    except Exception as e:  # noqa: BLE001
        log.warning("sổ kiểm chứng cơ hội: %s", e)
    out = {"ok": True, "at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "btc_up": btc_up, "prices": prices, "fut": fut, "ideas": items[:150], "track": track,
           "sec": round(time.time() - t0, 1)}
    ok = _kv_put("intraday", out)
    store.path("live_last.json").write_text(json.dumps({k: v for k, v in out.items() if k not in ("prices", "fut")}, ensure_ascii=False, default=str)[:200000],
                                            encoding="utf-8")
    if notify:
        try:
            from . import notify as nt
            from . import users
            be = users.backend()
            us = users.load(be) if be else None
            if us:
                cfg = users.config(be)
                rows = {}
                try:
                    cj = json.loads(store.path("last_rows.json").read_text())
                except (OSError, ValueError):
                    cj = {}
                for k, (p, _) in prices.items():
                    rows[k] = {**(cj.get(k) or {}), "p": p}
                rows["_light"] = cj.get("_light")
                for u in us:
                    pf = (u.get("data") or {}).get("portfolio") or {}
                    rst = nt.track(be, u, pf, lambda k: (rows.get(k) or {}).get("p"))
                    it = nt.items_for(pf, rows, {}, None, rst)
                    # cơ hội có lợi thế mới: coin đang giữ / theo dõi + 3 cơ hội mạnh nhất toàn thị trường
                    wl = set(((u.get("data") or {}).get("watchlist") or {}).get("symbols") or [])
                    mine = wl | {h.get("symbol") for h in pf.get("holdings") or []} | {f.get("symbol") for f in pf.get("futures") or []}
                    edge = [x for x in items if x.get("edge") and x.get("conf") != "Thấp"]
                    pick = [x for x in edge if x["k"] in mine] + [x for x in edge[:3] if x["k"] not in mine]
                    for x in pick[:6]:
                        it.append({"key": f"idea:{x['k']}:{x['setup']}:{x['at']}", "kind": "idea", "sev": 2 if x["k"] in mine else 1, "sym": x["k"], "url": f"#/plan/{x['k']}",
                                   "title": f"{x['k']}: {'LONG' if x['side'] == 'long' else 'SHORT'} – {x['name']} ({'4h' if x['tf'] == 'h4' else 'ngày'})",
                                   "body": f"Vào ~{levels.sig(x['e'])}, cắt lỗ {levels.sig(x['s'])}, MT1 {levels.sig(x['t1'])} ({x.get('t1_pct')}%), xác suất {x.get('win1')}% · lãi TB {x.get('avgR')}R"})
                    users.deliver(be, cfg, u, it, "MyBit – cảnh báo")
                # ----- bot giao dịch tự động (sàn thử)
                try:
                    from . import bot
                    try:
                        secs = json.loads(store.path("last_sectors.json").read_text())
                    except (OSError, ValueError):
                        secs = {}
                    cache = {}

                    def bars_of(k):
                        if k not in cache:
                            cache[k] = _px("h1", k)
                        return cache[k]
                    nb = bot.run_all(be, us, items, cj, secs, fut, prices, bars_of, cj.get("_light"), btc_up,
                                     lambda u, it: users.deliver(be, cfg, u, it, "MyBit – bot giao dịch"), cfg)
                    if nb:
                        log.info("Bot: đã chạy cho %d người", nb)
                except Exception as e:  # noqa: BLE001
                    log.warning("bot: %s", e)
                # ----- 📊 báo cáo tối (tài khoản quản trị, từ 20:45 giờ VN, mỗi ngày 1 lần) – chuông + đẩy + /api/nightreport
                try:
                    from . import nightreport
                    from .config import ROOT
                    try:
                        labs = {k: (v or {}).get("name") for k, v in (json.loads((ROOT / "site" / "lab_targets.json").read_text(encoding="utf-8")).get("m") or {}).items()}
                    except (OSError, ValueError, AttributeError):
                        labs = {}
                    nightreport.run(be, us, cfg, lambda u, it: users.deliver(be, cfg, u, it, "MyBit – báo cáo tối"), labs)
                except Exception as e:  # noqa: BLE001
                    log.warning("báo cáo tối: %s", e)
        except Exception as e:  # noqa: BLE001
            log.warning("notify live: %s", e)
    log.info("Lượt nhanh: %d coin, %d cơ hội (%d có lợi thế), KV=%s, %.0fs", len(prices), len(items), sum(x["edge"] for x in items), ok, time.time() - t0)
    return out
