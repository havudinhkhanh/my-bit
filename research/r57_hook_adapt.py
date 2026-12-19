"""Vòng 57 – Jason 19/12/2026: bộ lọc "bỏ lệnh ngược xu hướng BTC 7 ngày (±10%)" có cách nào TỰ BẬT / TẮT theo tình hình trong tháng không?
Cùng dữ liệu cú sốc nến 1 phút của vòng 43/56, cùng danh mục như bot (tối đa 6 lệnh, dừng ngày −3%, 2,5% vốn/chân, cắt lỗ 35%).
"Lệnh ngược xu hướng" = Long khi BTC 7 ngày ≤ −th%, Short khi BTC 7 ngày ≥ +th%.
Cách tự bật / tắt (chỉ dùng lệnh ĐÃ ĐÓNG trước thời điểm quyết định – không nhìn tương lai):
  A) cửa sổ trượt N ngày: lệnh ngược xu hướng trong N ngày qua lỗ TB → bật bộ lọc (bỏ), lời → tắt (cho vào)
  B) theo tháng: đầu mỗi tháng xét tháng trước như trên rồi giữ nguyên cả tháng
Chỉ dữ liệu giá công khai."""
import concurrent.futures as cf
import os
import sys
import time

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round7.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import r43_hook_side_stop as R43  # noqa: E402
import r56_hook_regime as R56  # noqa: E402


def main():
    t00 = time.time(); syms = E.list_symbols(); evs = []
    with cf.ThreadPoolExecutor(32) as ex:
        for k, out in enumerate(ex.map(R43.process, syms)):
            evs += out
            if k % 200 == 0: E.log(f"  … {k}/{len(syms)} mã, {len(evs)} cú sốc, {time.time() - t00:.0f}s")
    X = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    X["ts"] = pd.to_datetime(X["T"] * 60, unit="s", utc=True); X["vnday"] = (X.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d"); X["yr"] = X.ts.dt.year
    X["mon"] = X.ts.dt.strftime("%Y-%m")
    R56.btc_feat(X)
    CUR = (X.prior6 == 0) & ((X.side > 0) | (X.r15 <= 100)) & (X.r4h > -1000)
    X["leg"] = [np.mean([l["s35"] for l in r.values()]) if r else np.nan for r in X.res]
    X["tc"] = X["T"] + [max([l["f"] for l in r.values()]) + 61 if r else 61 for r in X.res]
    ok = CUR & X.leg.notna(); END = X.ts.max(); T60 = END - pd.Timedelta(days=60)

    def run(mask, name, sz=0.025, cap=6, dstop=3.0, quiet=False):
        x = X[mask & ok]; eq = 1.0; peak = 1.0; dd = 0.0; op = []; day = None; d0 = 1.0; pz = False; tr = []; yr = {}; r60 = []; mo = {}
        for r in x.itertuples(index=False):
            still = []
            for (tc, p, y, m) in sorted(op):
                if tc <= r.T: eq *= 1 + p; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); yr[y] = yr.get(y, 1.0) * (1 + p); mo[m] = mo.get(m, 1.0) * (1 + p)
                else: still.append((tc, p, y, m))
            op = still
            if r.vnday != day: day = r.vnday; d0 = eq; pz = False
            if not pz and (eq / d0 - 1) * 100 <= -dstop: pz = True
            if pz or len(op) >= cap: continue
            legs = list(r.res.values()); p = sum(l["s35"] / 1e4 * sz for l in legs)
            op.append((r.tc, p, r.yr, r.mon)); tr += [l["s35"] for l in legs]
            if r.ts >= T60: r60 += [l["s35"] for l in legs]
        for (tc, p, y, m) in op: eq *= 1 + p; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); yr[y] = yr.get(y, 1.0) * (1 + p); mo[m] = mo.get(m, 1.0) * (1 + p)
        a = np.array(tr or [0.0]); b = np.array(r60 or [0.0])
        if not quiet:
            print(f"{name:<52} {len(tr):>5} chân · TB {a.mean():+6.1f} · TỔNG {(eq - 1) * 100:+6.1f}% · sụt {dd * 100:4.1f}% · "
                  + " ".join(f"{k}:{(v - 1) * 100:+5.1f}%" for k, v in sorted(yr.items())) + f" · 60 ngày cuối TB {b.mean():+6.1f} · tháng lỗ {sum(v < 1 for v in mo.values())}/{len(mo)}")
        return mo

    def ctr(th):
        return ((X.side > 0) & (X.b7 <= -th)) | ((X.side < 0) & (X.b7 >= th))

    def rolling_on(th, days, minn=8):
        """bật bộ lọc tại mỗi cú sốc nếu lệnh ngược xu hướng (đã đóng) trong `days` ngày qua lỗ TB (≥ minn lệnh); thiếu dữ liệu → tắt."""
        C = X[ok & ctr(th)]; Ts = C["tc"].values; Vs = C["leg"].values; o = np.argsort(Ts); Ts, Vs = Ts[o], Vs[o]; cs = np.concatenate([[0], np.cumsum(Vs)])
        a = np.searchsorted(Ts, X["T"].values - days * 1440); b = np.searchsorted(Ts, X["T"].values); n = b - a; s = cs[b] - cs[a]
        return pd.Series((n >= minn) & (s < 0), index=X.index)

    def monthly_on(th, minn=5):
        C = X[ok & ctr(th)]; g = C.groupby("mon").leg.agg(["mean", "count"]); prev = {}
        ms = sorted(X.mon.unique())
        for i, m in enumerate(ms):
            if i and ms[i - 1] in g.index and g.loc[ms[i - 1], "count"] >= minn: prev[m] = g.loc[ms[i - 1], "mean"] < 0
            else: prev[m] = False
        return X.mon.map(prev).astype(bool)

    print(f"\n#### Vòng 57 – tự bật / tắt bộ lọc 'bỏ lệnh ngược xu hướng BTC 7 ngày' · {len(X)} cú sốc · {X.ts.min():%d/%m/%Y} → {END:%d/%m/%Y}")
    T = pd.Series(True, index=X.index)
    base = run(T, "ĐANG CHẠY (không lọc)")
    for th in (5, 10):
        print(f"\n== ngưỡng ±{th}% · số cú sốc ngược xu hướng: {int((ok & ctr(th)).sum())}")
        run(~ctr(th), f"luôn bật bộ lọc ±{th}%")
        for days in (14, 30, 60):
            on = rolling_on(th, days); run(~(on & ctr(th)), f"A) tự bật khi lệnh ngược {days} ngày qua lỗ")
        on = monthly_on(th); run(~(on & ctr(th)), "B) theo tháng: tháng trước lệnh ngược lỗ → bật cả tháng")
    print("\n   Lệnh ngược xu hướng ±10% theo tháng (TB bps/chân, số) – xem có 'mùa' rõ không:")
    C = X[ok & ctr(10)]
    for m, g in C.groupby("mon"):
        print(f"   {m}  {g.leg.mean():+7.1f} ({len(g):>3})")


if __name__ == "__main__":
    main()
