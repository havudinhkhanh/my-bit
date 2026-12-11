"""Vòng 36 – kiểm ĐỘ BỀN luật đề xuất từ vòng 35 (Short coin bơm, chờ giá trả lại 1 phần cú bơm rồi mới vào). Rà soát độc lập vòng 35 lưu ý:
tổ hợp đứng đầu có ~10 điểm % may mắn, thanh lý 1,96× quá lạc quan (funding âm rút dần ký quỹ), bỏ mất coin bị huỷ niêm yết, cùng coin bơm liên tiếp tính trùng.
Ở đây:
  • KHÔNG bỏ sự kiện thiếu ngày / huỷ niêm yết: dữ liệu đứt giữa chừng → đóng ở giá đóng cuối cùng có (bi quan hơn nữa thì tính mất trắng – in cả 2).
  • Gộp sự kiện cùng coin trong 14 ngày (chỉ lấy lần đầu).
  • Thanh lý THỰC TẾ hơn: ký quỹ cô lập = giá trị lệnh / đòn bẩy; funding phải trả trừ dần vào ký quỹ; thanh lý khi lỗ giá ≥ ký quỹ còn lại − 2,5% (ký quỹ duy trì)
    → x1: ~1,975× trừ funding đã trả · x0,5 (lệnh = ½ ô vốn): ~2,975×.
  • Lưới: bơm ≥ 120 / 150 / 200% · trả lại ≥ 1/4, 1/3, 1/2 biên độ ngày bơm · giữ 7 / 10 / 14 ngày · đòn bẩy x1 / x0,5. So với cách đang chạy (vào ngày 2) cùng cách tính.
  • Lời tính trên Ô VỐN (x0,5 → nửa lời, nhưng thanh lý xa hơn). Khoảng tin cậy 90% bootstrap theo sự kiện. Danh mục 5 ô × 5% như bot.
Chạy: python research/r36_pump_robust.py (qua research.yml)."""
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round36.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r35_pump_grid as R35  # noqa: E402

TODAY = dt.date.today()
MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
CUT = pd.Timestamp("2026-01-01", tz="UTC")
COST = 30.0
MM = 0.025


def entry(df, i, how, gb):
    n = len(df)
    if how == "D2":
        return i + 1
    lv = df.h[i] - (df.h[i] - df.o[i]) * gb
    return next((k + 1 for k in range(i, min(n - 1, i + 8)) if df.c[k] <= lv and (df.d[k + 1] - df.d[k]).days == 1), None)


def sim(df, i0, fu, hold, lev, wipe_gap):
    """→ r trên ô vốn, wiped, d0, d1, path (giá trị ô theo ngày), gap"""
    e = df.o[i0]; m = 1.0 / lev; path = []; fund = 0.0; how = None; x_day = None; xp = None
    for i in range(i0, min(len(df), i0 + hold)):
        if i > i0 and (df.d[i] - df.d[i - 1]).days != 1:      # dữ liệu đứt (huỷ niêm yết / ngừng giao dịch)
            how = "gap"; xp = df.c[i - 1]; x_day = df.d[i - 1]; break
        if fu is not None:
            fund = fu.sum(df.d[i0], df.d[i] + pd.Timedelta(days=1))      # funding tới hết ngày i (âm = Short trả)
        room = m + min(fund, 0.0) - MM      # lỗ giá tối đa (theo giá trị lệnh) trước khi bị thanh lý
        if df.h[i] >= e * (1 + max(room, 0.0)):
            how = "wiped"; x_day = df.d[i]; path.append(0.0); break
        path.append(max(0.0, 1 + lev * (-(df.c[i] / e - 1) + fund)))
    if how is None:
        i1 = i0 + hold
        if i1 >= len(df):
            if df.d[len(df) - 1] >= pd.Timestamp(TODAY, tz="UTC") - pd.Timedelta(days=2):
                return None      # lệnh còn chạy tới hôm nay
            how = "gap"; xp = df.c[len(df) - 1]; x_day = df.d[len(df) - 1]      # mã ngừng giao dịch
        else:
            how = "hold"; xp = df.o[i1]; x_day = df.d[i1]
    if how == "wiped" or (how == "gap" and wipe_gap):
        r = -1.0
    else:
        f = fu.sum(df.d[i0], x_day) if fu is not None else 0.0
        r = max(-1.0, lev * (-(xp / e - 1) + f - COST / 1e4))
    return dict(r=r, wiped=how == "wiped", gap=how == "gap", d0=df.d[i0], d1=x_day, path=path or [1.0])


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
    print(f"\n#### Vòng 36 – độ bền luật 'chờ trả lại rồi Short' · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} sự kiện bơm ≥ 120% (gộp cùng coin trong 14 ngày, giữ cả mã bị huỷ niêm yết)")
    print("Thanh lý có trừ funding vào ký quỹ cô lập + ký quỹ duy trì 2,5%. Lời theo Ô VỐN. Lệnh đóng trong tháng này bị bỏ (chưa có funding).")

    rng = np.random.default_rng(11)
    def ci(x):
        if len(x) < 8:
            return (np.nan, np.nan)
        B = np.array([rng.choice(x, len(x)).mean() for _ in range(3000)]); return np.percentile(B, 5), np.percentile(B, 95)

    rows = []; KEEP = {}
    for pmin in (1.2, 1.5, 2.0):
        TT = T[T.g1 >= pmin]
        for how, gb in (("D2", 0), ("GB", 0.25), ("GB", 1 / 3), ("GB", 0.5)):
            for hold in (7, 10, 14):
                for lev in (1.0, 0.5):
                    L = []
                    for r in TT.itertuples():
                        df = data[r.s]; j = entry(df, r.i, how, gb)
                        if j is None or j >= len(df):
                            continue
                        t = sim(df, j, FU.get(r.s), hold, lev, False)
                        if t is None or t["d1"] >= MS:
                            continue
                        tg = sim(df, j, FU.get(r.s), hold, lev, True)
                        t.update(s=r.s, g1=r.g1, rg=tg["r"]); L.append(t)
                    if len(L) < 15:
                        continue
                    X = pd.DataFrame(L); a, b = X[X.d0 < CUT], X[X.d0 >= CUT]; lo, hi = ci(X.r.values)
                    k = (pmin, how, round(gb, 2), hold, lev); KEEP[k] = X
                    rows.append(dict(k=k, n=len(X), m=X.r.mean(), lo=lo, hi=hi, md=X.r.median(), w=(X.r > 0).mean(), wp=X.wiped.mean(), gp=X.gap.mean(), mg=X.rg.mean(),
                                     n1=len(a), m1=a.r.mean() if len(a) else np.nan, n2=len(b), m2=b.r.mean() if len(b) else np.nan))
    R = pd.DataFrame(rows)
    def lab(k):
        return f"bơm ≥{int(k[0] * 100)}% · {'vào ngày 2 (đang chạy)' if k[1] == 'D2' else f'trả lại ≥{k[2]:.2f}'} · giữ {k[3]}n · x{k[4]:g}"
    print(f"\n{'luật':<52}{'lệnh':>5}{'TB/ô':>8}{'tin cậy 90%':>18}{'trung vị':>9}{'thắng':>7}{'mất trắng':>10}{'đứt dữ liệu':>12}{'nếu đứt=mất':>12}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}")
    for r in R.sort_values(["k"]).itertuples():
        print(f"{lab(r.k):<52}{r.n:>5}{r.m * 100:+7.1f}%   [{r.lo * 100:+5.1f} … {r.hi * 100:+5.1f}]{r.md * 100:+8.1f}%{r.w * 100:6.0f}%{r.wp * 100:9.1f}%{r.gp * 100:11.1f}%{r.mg * 100:+11.1f}%  |{r.n1:>6}{r.m1 * 100:+7.1f}%{r.n2:>6}{r.m2 * 100:+7.1f}%")
    G = R[R.k.str[1] == "GB"]
    print(f"\nTrong {len(G)} biến thể 'chờ trả lại': TB/ô dương {(G.m > 0).mean() * 100:.0f}% · cận dưới tin cậy 90% > 0: {(G.lo > 0).mean() * 100:.0f}% · dương cả 2024–25 & 2026: {((G.m1 > 0) & (G.m2 > 0)).mean() * 100:.0f}%")
    for pos, vals, nm in ((0, (1.2, 1.5, 2.0), "ngưỡng bơm"), (2, (0.25, 0.33, 0.5), "mức trả lại"), (3, (7, 10, 14), "giữ"), (4, (1.0, 0.5), "đòn bẩy")):
        print(f"  TB theo {nm}: " + " · ".join(f"{v:g} {G[G.k.str[pos] == v].m.mean() * 100:+.1f}% (24–25 {G[G.k.str[pos] == v].m1.mean() * 100:+.1f} | 2026 {G[G.k.str[pos] == v].m2.mean() * 100:+.1f})" for v in vals))

    print("\n== Danh mục như bot (5 ô × 5% tài sản) – đang chạy vs luật đề xuất & lân cận")
    for k in [(1.2, "D2", 0, 7, 1.0), (1.5, "D2", 0, 7, 1.0), (1.5, "GB", 0.33, 14, 1.0), (1.5, "GB", 0.33, 14, 0.5), (1.5, "GB", 0.33, 7, 1.0), (1.2, "GB", 0.33, 14, 1.0),
              (2.0, "GB", 0.33, 14, 1.0), (1.5, "GB", 0.25, 14, 1.0), (1.5, "GB", 0.5, 14, 1.0), (1.5, "GB", 0.5, 14, 0.5)]:
        if k in KEEP:
            n, tot, yr, dd, p25, p26 = R35.portfolio(KEEP[k])
            print(f"  {lab(k):<52} {n:>4} lệnh · TỔNG {tot:+7.1f}% · /năm {yr:+6.1f}% · sụt sâu nhất {dd:4.1f}% · 2024–25 {p25:+7.1f}% · 2026 {p26:+7.1f}%")
    print("\nGhi chú: nến ngày → ngày chạm thanh lý tính theo giá cao nhất ngày; funding cộng tới hết ngày đó (hơi bi quan). Danh mục: phần giá trị ô theo ngày đã gồm funding.")


if __name__ == "__main__":
    main()
