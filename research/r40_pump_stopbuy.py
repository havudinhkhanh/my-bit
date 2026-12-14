"""Vòng 40 – Short coin vừa bơm: đặt LỆNH CẮT LỖ BẢO VỆ (mua lại khi giá lên 1,3× / 1,5× / 1,7× / 1,85× giá vào) thay vì để bị thanh lý có tốt hơn không?
(Jason 15/12/2026 "ok thử luôn đi" – tiếp vòng 39: vào lại sau khi bị quét không gỡ được → thử PHÒNG bị quét.)
Sự kiện như vòng 36/39 (bơm ≥ 120% trong 1 ngày, KL ≥ 10 triệu USD, gộp cùng coin 14 ngày, giữ cả mã huỷ niêm yết). 3 cách vào:
  D2 ≥120% (cũ) · D2 ≥150% · GB ≥150% chờ trả lại 1/3 (đang chạy). x1 cô lập, giữ 7 ngày, nến 1 PHÚT.
Cắt lỗ bảo vệ: lệnh dừng mua lại khi giá chạm S × giá vào (trượt thêm 0,5%) – trước mức thanh lý (~1,975× trừ funding).
In: TB mỗi sự kiện (tính cả lệnh bị quét / bị cắt), tỉ lệ bị quét, bị cắt, số lệnh bị cắt mà NẾU GIỮ thì kết thúc LỜI (cắt oan), 2024–25 vs 2026.
Chạy: python research/r40_pump_stopbuy.py (qua research.yml)."""
import concurrent.futures as cf
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round40.log")
os.environ.setdefault("RS_NOCACHE", "1")
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r35_pump_grid as R35  # noqa: E402
import r36_pump_robust as R36  # noqa: E402
import r39_pump_reshort as R39  # noqa: E402

STOPS = (None, 1.3, 1.5, 1.7, 1.85)
SLIP = 0.005


def sim_stop(M, k0, fu, S):
    """như R39.short1m nhưng có lệnh dừng mua lại ở S × giá vào → dict(r, how) – how: hold | wiped | stop | gap"""
    o, h, c, T = M.o.values, M.h.values, M.c.values, M.index.values
    e = o[k0]; t0 = pd.Timestamp(int(T[k0]) * 60, unit="s", tz="UTC"); end = min(len(M), k0 + R39.HOLD_M); day = None; room = 1 - R39.MM; fund = 0.0
    for k in range(k0, end):
        tk = int(T[k]) // 1440
        if tk != day:
            day = tk
            if fu is not None:
                fund = fu.sum(t0, pd.Timestamp((tk + 1) * 86400, unit="s", tz="UTC"))
            room = 1 + min(fund, 0.0) - R39.MM
        liq = e * (1 + max(room, 0.0))
        if S is not None and e * S < liq and h[k] >= e * S:
            px = max(e * S, o[k]) * (1 + SLIP); t1 = pd.Timestamp(int(T[k]) * 60, unit="s", tz="UTC")
            f = fu.sum(t0, t1) if fu is not None else 0.0
            return dict(r=max(-1.0, -(px / e - 1) + f - R39.COST / 1e4), how="stop", t0=t0)
        if h[k] >= liq:
            return dict(r=-1.0, how="wiped", t0=t0)
    if k0 + R39.HOLD_M >= len(M):
        last = pd.Timestamp(int(T[-1]) * 60, unit="s", tz="UTC")
        if last >= pd.Timestamp(R39.TODAY, tz="UTC") - pd.Timedelta(days=2):
            return None
        xp, t1, how = c[-1], last, "gap"
    else:
        xp, t1, how = o[k0 + R39.HOLD_M], pd.Timestamp(int(T[k0 + R39.HOLD_M]) * 60, unit="s", tz="UTC"), "hold"
    f = fu.sum(t0, t1) if fu is not None else 0.0
    return dict(r=max(-1.0, -(xp / e - 1) + f - R39.COST / 1e4), how=how, t0=t0)


def one(job):
    s, d0, fu = job
    M = R39.load1m(s, d0, d0 + pd.Timedelta(days=8))
    if M is None:
        return None
    k0 = int(np.searchsorted(M.index.values, int(d0.value // 60e9)))
    if k0 >= len(M) - 1:
        return None
    out = {}
    for S in STOPS:
        t = sim_stop(M, k0, fu, S)
        if t is None:
            return None
        out[S] = t
    return out


def main():
    data = R30.load()
    ev = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values; last = None
        for i in np.where((g >= 1.2) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 1 >= len(df) or (df.d[i] - df.d[i - 3]).days != 3:
                continue
            if last is not None and (df.d[i] - df.d[last]).days <= 14:
                continue
            last = i; ev.append(dict(s=s, i=int(i), g1=g[i], d=df.d[i]))
    T = pd.DataFrame(ev).sort_values("d").reset_index(drop=True)
    trig = [(r.s, data[r.s].d[max(0, r.i - 1)], data[r.s].d[min(len(data[r.s]) - 1, r.i + 24)]) for r in T.itertuples()]
    FU = {s: R35.Fund(R34.prep_f(f)) for s, f in R30.funding_for(trig).items() if f is not None and len(f)}
    print(f"\n#### Vòng 40 – Short coin bơm + cắt lỗ bảo vệ · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} sự kiện bơm ≥ 120% · nến 1 phút")
    for nm, pmin, how, gb in (("D2 bơm ≥120% vào ngày 2 (cũ)", 1.2, "D2", 0), ("D2 bơm ≥150%", 1.5, "D2", 0), ("GB bơm ≥150% chờ trả lại 1/3 (đang chạy)", 1.5, "GB", 1 / 3)):
        jobs = []
        for r in T[T.g1 >= pmin].itertuples():
            df = data[r.s]; j = R36.entry(df, r.i, how, gb)
            if j is None or j >= len(df) or df.d[j] >= R39.MS - pd.Timedelta(days=8):
                continue
            jobs.append((r.s, df.d[j], FU.get(r.s)))
        with cf.ThreadPoolExecutor(16) as ex:
            res = [x for x in ex.map(one, jobs) if x]
        print(f"\n== {nm}: {len(res)} lệnh có đủ nến 1 phút")
        print(f"   {'cắt lỗ':<10}{'TB/sự kiện':>11}{'trung vị':>9}{'thắng':>7}{'bị quét':>8}{'bị cắt':>7}{'cắt oan':>8}{'lỗ TB khi cắt':>14}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}")
        base = [x[None] for x in res]
        for S in STOPS:
            X = pd.DataFrame([x[S] for x in res]); X["b"] = [b["r"] for b in base]
            a, b = X[X.t0 < R39.CUT], X[X.t0 >= R39.CUT]; st = X[X.how == "stop"]
            print(f"   {'không' if S is None else f'{S:g}×':<10}{X.r.mean() * 100:+10.1f}%{X.r.median() * 100:+8.1f}%{(X.r > 0).mean() * 100:6.0f}%{(X.how == 'wiped').mean() * 100:7.0f}%"
                  f"{len(st):>7}{int((st.b > 0).sum()):>8}{(st.r.mean() * 100 if len(st) else 0):+13.1f}%  |{len(a):>6}{a.r.mean() * 100:+7.1f}%{len(b):>6}{b.r.mean() * 100 if len(b) else np.nan:+7.1f}%")
    print("\nGhi chú: 'cắt oan' = lệnh bị cắt lỗ mà nếu cứ giữ (không cắt) thì kết thúc 7 ngày có LỜI. Trượt giá lệnh dừng 0,5% + phí 0,30% khứ hồi + funding thật.")


if __name__ == "__main__":
    main()
