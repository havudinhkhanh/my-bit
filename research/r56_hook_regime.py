"""Vòng 56 – Bắt râu sập dạo này yếu (Jason 19/12/2026: "cách cải thiện râu sập, perf dạo này sao đó").
Vòng 43 đã thử chiều / cắt lỗ / bỏ Short khi coin đang bơm → không cách nào hơn. Vòng này thử các BỘ LỌC THEO TRẠNG THÁI THỊ TRƯỜNG
(cùng dữ liệu cú sốc nến 1 phút của vòng 43, cùng danh mục như bot: tối đa 6 lệnh, dừng ngày −3%, 2,5% vốn/chân, cắt lỗ 35%):
  1) "Tự nghỉ khi đang xui": chỉ vào lệnh khi chính Bắt râu sập N ngày gần nhất (chỉ lệnh ĐÃ ĐÓNG trước lúc đó) còn lời – chung / tách theo chiều
  2) Theo BTC: bỏ Long khi BTC 7 ngày giảm mạnh, bỏ Short khi BTC 7 ngày tăng mạnh (và ngược lại)
  3) Thác thanh lý toàn sàn: số cú sốc trên mọi mã trong 30 phút trước đó
  4) Giờ trong ngày (giờ VN) · độ lớn cú sốc
Chống "khớp số": chọn ngưỡng nhìn trên 2025, đánh giá trên 2026 (cột 2026 + 60 ngày cuối). Chỉ dữ liệu giá công khai."""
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


def btc_feat(X):
    d = R43.R6.load("BTCUSDT"); c = d.c.ffill(); t = d.index.values.astype(np.int64)
    s = pd.Series(c.values, index=t)
    def at(T, lag):  # noqa: E306
        i = np.searchsorted(t, T) - 1; j = np.searchsorted(t, T - lag) - 1
        return (s.values[np.clip(i, 0, len(s) - 1)] / s.values[np.clip(j, 0, len(s) - 1)] - 1) * 100
    X["b1"] = at(X["T"].values, 1440); X["b7"] = at(X["T"].values, 7 * 1440)


def main():
    t00 = time.time(); syms = E.list_symbols(); evs = []
    with cf.ThreadPoolExecutor(32) as ex:
        for k, out in enumerate(ex.map(R43.process, syms)):
            evs += out
            if k % 200 == 0: E.log(f"  … {k}/{len(syms)} mã, {len(evs)} cú sốc, {time.time() - t00:.0f}s")
    X = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    X["ts"] = pd.to_datetime(X["T"] * 60, unit="s", utc=True); X["vnday"] = (X.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d")
    X["yr"] = X.ts.dt.year; X["hr"] = (X.ts.dt.hour + 7) % 24
    Tv = X["T"].values; X["casc"] = np.searchsorted(Tv, Tv, "left") - np.searchsorted(Tv, Tv - 30, "left")
    btc_feat(X)
    CUR = (X.prior6 == 0) & ((X.side > 0) | (X.r15 <= 100)) & (X.r4h > -1000)
    X["leg"] = [np.mean([l["s35"] for l in r.values()]) if r else np.nan for r in X.res]
    X["tc"] = X["T"] + [max([l["f"] for l in r.values()]) + 61 if r else 61 for r in X.res]
    END = X.ts.max(); T60 = END - pd.Timedelta(days=60)
    ok = CUR & X.leg.notna(); C = X[ok]

    def trail(days, by_side):
        """lời TB các lệnh đã đóng trong `days` ngày trước (không nhìn tương lai)."""
        out = np.full(len(X), np.nan); Ts = C["tc"].values; Vs = C["leg"].values; Ss = C["side"].values; o = np.argsort(Ts); Ts, Vs, Ss = Ts[o], Vs[o], Ss[o]
        cs = np.cumsum(Vs); cn = np.arange(1, len(Vs) + 1)
        csL = np.cumsum(np.where(Ss > 0, Vs, 0)); cnL = np.cumsum(Ss > 0); csS = np.cumsum(np.where(Ss < 0, Vs, 0)); cnS = np.cumsum(Ss < 0)
        for k, (T, sd) in enumerate(zip(X["T"].values, X["side"].values)):
            a = np.searchsorted(Ts, T - days * 1440); b = np.searchsorted(Ts, T)
            if b <= a: continue
            if by_side:
                S_, N_ = (csL, cnL) if sd > 0 else (csS, cnS)
                s0 = S_[b - 1] - (S_[a - 1] if a else 0); n0 = N_[b - 1] - (N_[a - 1] if a else 0)
            else:
                s0 = cs[b - 1] - (cs[a - 1] if a else 0); n0 = cn[b - 1] - (cn[a - 1] if a else 0)
            if n0 >= 10: out[k] = s0 / n0
        return out

    def run(mask, name, sz=0.025, cap=6, dstop=3.0):
        x = X[mask & ok]; eq = 1.0; peak = 1.0; dd = 0.0; op = []; day = None; d0 = 1.0; pz = False; tr = []; yr = {}; r60 = []
        for r in x.itertuples(index=False):
            still = []
            for (tc, p, y) in sorted(op):
                if tc <= r.T: eq *= 1 + p; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); yr[y] = yr.get(y, 1.0) * (1 + p)
                else: still.append((tc, p, y))
            op = still
            if r.vnday != day: day = r.vnday; d0 = eq; pz = False
            if not pz and (eq / d0 - 1) * 100 <= -dstop: pz = True
            if pz or len(op) >= cap: continue
            legs = list(r.res.values()); p = sum(l["s35"] / 1e4 * sz for l in legs)
            op.append((r.tc, p, r.yr)); tr += [l["s35"] for l in legs]
            if r.ts >= T60: r60 += [l["s35"] for l in legs]
        for (tc, p, y) in op: eq *= 1 + p; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); yr[y] = yr.get(y, 1.0) * (1 + p)
        a = np.array(tr or [0.0]); b = np.array(r60 or [0.0])
        print(f"{name:<44} {len(tr):>5} chân · TB {a.mean():+6.1f} · thắng {(a > 0).mean() * 100:4.1f}% · TỔNG {(eq - 1) * 100:+6.1f}% · sụt {dd * 100:4.1f}% · "
              + " ".join(f"{k}:{(v - 1) * 100:+5.1f}%" for k, v in sorted(yr.items())) + f" · 60 ngày cuối: {len(r60):>3} chân TB {b.mean():+6.1f}")

    print(f"\n#### Vòng 56 – Bắt râu sập: bộ lọc theo trạng thái thị trường · {len(X)} cú sốc · {X.ts.min():%d/%m/%Y} → {END:%d/%m/%Y}")
    print("cột năm = lời danh mục trong năm đó · 60 ngày cuối = TB bps/chân của 60 ngày gần nhất (giai đoạn đang yếu)\n")
    T = pd.Series(True, index=X.index); run(T, "ĐANG CHẠY")
    print("\n== 1) Tự nghỉ khi chính Bắt râu sập đang xui (chỉ vào khi N ngày qua còn lời)")
    for days in (7, 14, 30):
        for bs in (False, True):
            tv = trail(days, bs); run(pd.Series(~(tv < 0), index=X.index), f"{days} ngày qua ≥ 0 bps" + (" (tách theo chiều)" if bs else ""))
    for days, th in ((14, 30), (30, 30)):
        tv = trail(days, False); run(pd.Series(~(tv < th), index=X.index), f"{days} ngày qua ≥ {th} bps")
    print("\n== 2) Theo BTC 7 ngày")
    for th in (5, 10):
        run(~(((X.side > 0) & (X.b7 <= -th)) | ((X.side < 0) & (X.b7 >= th))), f"bỏ lệnh NGƯỢC xu hướng BTC 7 ngày ±{th}%")
        run(~(((X.side > 0) & (X.b7 >= th)) | ((X.side < 0) & (X.b7 <= -th))), f"bỏ lệnh THUẬN xu hướng BTC 7 ngày ±{th}%")
    for th in (3, 5):
        run(X.b1.abs() < th, f"nghỉ khi BTC 24 giờ chạy > ±{th}%")
    print("\n== 3) Thác thanh lý toàn sàn (số cú sốc mọi mã trong 30 phút trước)")
    for k in (1, 3, 6):
        run(X.casc < k, f"chỉ khi < {k} cú sốc khác trong 30 phút")
    run(X.casc >= 1, "chỉ khi có ≥ 1 cú sốc khác (đang có thác)")
    print("\n== 4) Giờ VN / độ lớn cú sốc – TB bps/chân theo nhóm (2025 | 2026)")
    lg = [(r.hr, r.R, r.yr, l["s35"]) for r in X[ok].itertuples(index=False) for l in r.res.values()]
    G = pd.DataFrame(lg, columns=["hr", "R", "yr", "v"])
    for lo, hi in ((0, 4), (4, 8), (8, 12), (12, 16), (16, 20), (20, 24)):
        g = G[(G.hr >= lo) & (G.hr < hi)]; a, b = g[g.yr == 2025].v, g[g.yr == 2026].v
        print(f"   {lo:02d}–{hi:02d} giờ   2025 {a.mean():+7.1f} ({len(a):>4}) | 2026 {b.mean():+7.1f} ({len(b):>4})")
    for lo, hi in ((300, 500), (500, 800), (800, 1500), (1500, 99999)):
        g = G[(G.R >= lo) & (G.R < hi)]; a, b = g[g.yr == 2025].v, g[g.yr == 2026].v
        print(f"   cú sốc {lo / 100:>4.0f}–{min(hi, 99999) / 100:<4.0f}%  2025 {a.mean():+7.1f} ({len(a):>4}) | 2026 {b.mean():+7.1f} ({len(b):>4})")
    print("\n   Theo tháng – TB bps/chân, số chân, và số cú sốc toàn sàn mỗi ngày (thị trường 'nóng' hay 'nguội')")
    G2 = pd.DataFrame([(r.ts.strftime("%Y-%m"), l["s35"]) for r in X[ok].itertuples(index=False) for l in r.res.values()], columns=["m", "v"])
    nd = X.groupby(X.ts.dt.strftime("%Y-%m")).size() / X.groupby(X.ts.dt.strftime("%Y-%m")).vnday.nunique()
    for m, g in list(G2.groupby("m"))[-12:]:
        print(f"   {m}  {g.v.mean():+7.1f} ({len(g):>3} chân, thắng {(g.v > 0).mean() * 100:3.0f}%) · {nd.get(m, 0):5.0f} cú sốc/ngày toàn sàn")


if __name__ == "__main__":
    main()
