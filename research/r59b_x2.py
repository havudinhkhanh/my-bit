"""Vòng 59b – kiểm lại 3 ứng viên của vòng 59 sau khi sửa cách cộng tiền (rà soát độc lập: trước cộng lời/lỗ ngay lúc VÀO lệnh → lệnh sau
được tính cỡ bằng tiền lời chưa có). Thêm: tham số lân cận, phí ×2, và trộn 20% vào 6 phương pháp danh mục đang chạy thật (tương quan, Sharpe, sụt).
Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402
import r59_x_setups as X  # noqa: E402

LIVE = ["xmom14", "idsetdm", "tsm28ls", "dip10", "pumpred", "idsetdf"]


def trend1d(A, D, sim, idx_days, uni, ep, sw, sides, NH):
    B = X.agg(A, 24); E1, E2, EP = X.ema(B["c"], 50), X.ema(B["c"], 200), X.ema(B["c"], ep)
    up = (B["c"] > E1) & (E1 > E2) & (E1 > np.vstack([E1[:3], E1[:-3]])); dn = (B["c"] < E1) & (E1 < E2) & (E1 < np.vstack([E1[:3], E1[:-3]]))
    tL = up & (B["l"] <= EP * 1.002) & (B["c"] > EP); tS = dn & (B["h"] >= EP * 0.998) & (B["c"] < EP)
    lo = pd.DataFrame(B["l"]).rolling(sw, min_periods=sw).min().values; hi = pd.DataFrame(B["h"]).rolling(sw, min_periods=sw).max().values
    fl_l = np.zeros((NH, D.S), bool); fl_s = np.zeros((NH, D.S), bool)
    for k in range(min(B["c"].shape[0], NH // 24)): fl_l[k * 24 + 23] = B["c"][k] < EP[k]; fl_s[k * 24 + 23] = B["c"][k] > EP[k]
    S_ = []
    for k, j in zip(*np.nonzero(tL | (tS if sides == "both" else False))):
        h = (k + 1) * 24
        if h < D.ev0 * 24 or h >= NH or not D.rank[min(k + 1, D.nd - 1), j] < uni: continue
        side = 1 if tL[k, j] else -1; e = A["o"][h, j]; sl = (lo[k, j] * 0.998) if side > 0 else (hi[k, j] * 1.002)
        if not (np.isfinite(e) and np.isfinite(sl)) or side * (e - sl) <= 0: continue
        S_.append((h, j, side, float(e), float(sl), None, 60 * 24, fl_l if side > 0 else fl_s))
    return S_


def brk4h(A, D, NH, R_):
    B = X.agg(A, 4); res = pd.DataFrame(B["h"]).rolling(20, min_periods=20).max().shift(1).values; sup = pd.DataFrame(B["l"]).rolling(20, min_periods=20).min().shift(1).values
    vq = pd.DataFrame(B["q"]).rolling(20, min_periods=20).mean().shift(1).values; AT = X.atr(B)
    bu = (B["c"] > res) & (B["q"] > 1.5 * vq); bd = (B["c"] < sup) & (B["q"] > 1.5 * vq); S_ = []
    for k, j in zip(*np.nonzero(bu | bd)):
        side = 1 if bu[k, j] else -1; lv = res[k, j] if side > 0 else sup[k, j]; h0 = (k + 1) * 4
        if h0 < D.ev0 * 24 or h0 >= NH or not D.rank[min(h0 // 24, D.nd - 1), j] < 30 or not np.isfinite(AT[k, j]): continue
        seg = A["l"][h0:h0 + 24, j] if side > 0 else A["h"][h0:h0 + 24, j]
        i = X.first(seg < lv * 0.999) if side > 0 else X.first(seg > lv * 1.001)      # retest phải XUYÊN qua mốc 0,1% mới tính khớp (trước: chỉ cần chạm gần)
        if i >= X.BIG: continue
        e = float(lv); sl = e - side * float(AT[k, j]); S_.append((h0 + i, j, side, e, sl, e + side * R_ * abs(e - sl), 240, None, True))
    return S_


def daily(name, S_, sim, D, idx_days):
    r = X.run(name, S_, sim, D, idx_days); return r


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = L.build(parts); A = X.hourly(parts, D); sim = X.Sim(A, D); NH = A["o"].shape[0]; idx_days = pd.DatetimeIndex(D.dates[D.ev0:]).normalize()
    # sổ 6 phương pháp đang chạy (giống vòng 58) → lời/lỗ ngày theo ngày
    D2 = R48.build_shift(parts, 0); MM = {M["id"]: M for M in LM.METHODS}
    Wl = sum(np.nan_to_num(MM[k]["fn"](D2)["W"]) for k in LIVE) / len(LIVE); g, c, f, _, _ = L.pnl(D2, Wl)
    book = pd.Series((g - c + f), index=pd.DatetimeIndex(D2.dates).normalize())
    RES = []; XS = {}
    cands = []
    for ep in (20, 30):
        for sw in (10, 15):
            for sides in ("both", "long"):
                cands.append((f"Xu hướng 1D top30 EMA{ep} đáy{sw} trail {sides}", trend1d(A, D, sim, idx_days, 30, ep, sw, sides, NH)))
    cands.append(("Xu hướng 1D top50 EMA20 đáy10 trail both", trend1d(A, D, sim, idx_days, 50, 20, 10, "both", NH)))
    for R_ in (2, 3, 4): cands.append((f"Phá + retest 4H top30 {R_}R (khớp xuyên mốc)", brk4h(A, D, NH, R_)))
    for nm, S_ in cands:
        r = X.run(nm, S_, sim, D, idx_days); RES.append(r)
    c0 = D.cost.copy(); D.cost = c0 * 2
    for nm, S_ in cands[:1] + cands[-2:-1]:
        RES.append(X.run(nm + " · phí ×2", S_, sim, D, idx_days))
    D.cost = c0
    print(f"\n#### Vòng 59b – 2 ứng viên sau khi sửa cách cộng tiền · {idx_days[0].date()} → {idx_days[-1].date()} · rủi ro 1%/lệnh, tối đa 5 lệnh")
    print(f"{'phương án':<48} {'lệnh':>5} {'/tháng':>6} {'thắng':>6} {'R TB':>6} {'HS lời':>6} {'lãi kép/năm':>11} {'sụt':>6} {'Sharpe':>6} {'S gđ1':>6} {'S gđ2':>6} {'365n':>7}")
    for r in RES:
        if not r.get("n"): print(f"{r['name']:<48} không có lệnh"); continue
        print(f"{r['name']:<48} {r['n']:>5d} {r['pm']:>6.1f} {r['win']:>5.1f}% {r['R']:>6.3f} {r['pf']:>6.2f} {r['cagr']:>10.1f}% {r['dd']:>5.1f}% {r['sh']:>6.2f} {r['s1']:>6.2f} {r['s2']:>6.2f} {r['d365']:>6.1f}%  {r['by']}")
    # trộn: ứng viên tốt nhất mỗi họ (theo Sharpe) 20% + sổ 6 phương pháp 80%
    print("\nTrộn vào 6 phương pháp đang chạy (lời/lỗ ngày, cùng giai đoạn):")
    bk = book[book.index >= idx_days[0]]; sb = L.stats(bk.values, bk.index)
    print(f"{'6 phương pháp (hiện tại)':<48} Sharpe {sb['sharpe']:>5.2f} sụt {sb['dd']:>5.1f}%")
    for fam in ("Xu hướng", "Phá"):
        C_ = [r for r in RES if r.get("n") and r["name"].startswith(fam) and "phí" not in r["name"]]
        if not C_: continue
        best = max(C_, key=lambda r: r["sh"])
        xs = pd.Series(best["x"], index=idx_days); j = pd.concat([bk, xs], axis=1, join="inner").fillna(0); cr = float(np.corrcoef(j.iloc[:, 0], j.iloc[:, 1])[0, 1])
        for w in (0.2, 0.35):
            m = (1 - w) * j.iloc[:, 0] + w * j.iloc[:, 1]; s = L.stats(m.values, j.index)
            print(f"{(best['name'] + f' {w:.0%}'):<48} tương quan {cr:+.2f} · Sharpe {s['sharpe']:>5.2f} sụt {s['dd']:>5.1f}%")


if __name__ == "__main__":
    main()
