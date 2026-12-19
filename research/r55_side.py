"""Vòng 55 – Jason 19/12/2026: "chục lệnh vô 1 lần này, nếu chỉ Short hay chỉ Long thôi thì có tốt hơn không?"
Tách danh mục mỗi phương pháp đang bật tiền thật thành chân Long và chân Short (cùng tỉ trọng như cũ, không phóng to):
  · cả 2 chiều (hiện tại) · chỉ Long · chỉ Short – đã trừ phí, trượt, funding; xem cả giai đoạn, 365 ngày, 180 ngày, 90 ngày.
Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402

IDS = os.environ.get("R55_IDS", "xmom14,idsetdm,idsetdf,tsm28ls,dip10,pumpred").split(",")


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    MM = {M["id"]: M for M in LM.METHODS}
    print(f"\n#### Vòng 55 – chỉ Long / chỉ Short so với cả 2 chiều · {idx[0].date()} → {idx[-1].date()} · đã trừ phí, trượt, funding")
    print(f"{'phương pháp':<9} {'chiều':<11} {'cả giai đoạn':>12} {'%/năm':>7} {'Sharpe':>7} {'sụt':>6} {'365 ngày':>9} {'180 ngày':>9} {'90 ngày':>8} {'tuần lời':>8}")
    BAS = {"cả 2 chiều": [], "chỉ Long": [], "chỉ Short": []}
    for i in IDS:
        if i not in MM: continue
        W = np.nan_to_num(MM[i]["fn"](D)["W"])
        for nm, w in (("cả 2 chiều", W), ("chỉ Long", np.clip(W, 0, None)), ("chỉ Short", np.clip(W, None, 0))):
            g, c, f, _, _ = L.pnl(D, w); x = (g - c + f)[sl]; BAS[nm].append(x)
            if not np.abs(w[sl]).sum(): continue
            s = L.stats(x, idx); tt = (np.prod(1 + x) - 1) * 100; tail = lambda n: (np.prod(1 + x[-n:]) - 1) * 100  # noqa: E731
            wk = pd.Series(x, idx).groupby(idx.to_period("W-SUN")).apply(lambda v: np.prod(1 + v) - 1)
            print(f"{i:<9} {nm:<11} {tt:>11.1f}% {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {tail(365):>8.1f}% {tail(180):>8.1f}% {tail(90):>7.1f}% {(wk > 0).mean() * 100:>7.0f}%")
        print()
    print("RỔ chia đều các phương pháp trên:")
    for nm, Ls in BAS.items():
        x = np.mean(Ls, 0); s = L.stats(x, idx); tt = (np.prod(1 + x) - 1) * 100; tail = lambda n: (np.prod(1 + x[-n:]) - 1) * 100  # noqa: E731
        wk = pd.Series(x, idx).groupby(idx.to_period("W-SUN")).apply(lambda v: np.prod(1 + v) - 1)
        print(f"{'rổ':<9} {nm:<11} {tt:>11.1f}% {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {tail(365):>8.1f}% {tail(180):>8.1f}% {tail(90):>7.1f}% {(wk > 0).mean() * 100:>7.0f}%")


if __name__ == "__main__":
    main()
