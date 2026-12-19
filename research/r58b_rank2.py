"""Vòng 58b – kiểm tiếp phương án "mỗi phương pháp chỉ 2 coin mạnh nhất" (B TOPm2) theo góp ý rà soát độc lập vòng 58:
  1. bỏ dip10 (phương pháp mở lệnh nhiều nhất: ~3,9 lệnh mới/ngày, Sharpe thấp nhất trong nhóm, sụt 83%)
  2. ràng buộc thật: vùng đệm (coin còn trong top 4 của phương pháp thì giữ), bỏ lệnh < $5 (tỉ trọng < 5/vốn phương pháp), phí +50%
  3. chia 2 giai đoạn (2023-07→2025-06 · 2025-07→nay) + bỏ 5 ngày tốt nhất, đếm cả lệnh ĐÓNG / ĐỔI CỠ mỗi ngày
Cùng dữ liệu, phí, cách tính như research/lab.py · %/năm = lời TB ngày × 365 (không lãi kép) → so bằng Sharpe & sụt. Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402
from r58_rank import topk, opens  # noqa: E402

LIVE = ["xmom14", "idsetdm", "tsm28ls", "dip10", "pumpred", "idsetdf"]
MINW = float(os.environ.get("R58_MINW", "0.083"))      # ~ $5 / $60 vốn mỗi phương pháp


def closes(W):
    s = np.sign(W); p = np.vstack([np.zeros((1, W.shape[1])), s[:-1]]); return ((p != 0) & (p != s)).sum(1)


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    MM = {M["id"]: M for M in LM.METHODS}; W = {k: np.nan_to_num(MM[k]["fn"](D)["W"]) for k in LIVE}
    cut = np.searchsorted(idx, pd.Timestamp("2025-07-01"))

    def book(ids, K=None, hyst=False, minw=0.0):
        A = []
        for k in ids:
            w = W[k].copy()
            if minw: w[np.abs(w) < minw] = 0
            A.append(topk(w, K, hyst) if K else w)
        return sum(A) / len(LIVE)      # mỗi phương pháp vẫn 1/6 vốn như hiện tại (bỏ phương pháp = phần vốn đó để không)

    def run(Wc, tag, costx=1.0):
        c0 = D.cost; D.cost = c0 * costx
        try: g, c, f, gross, _ = L.pnl(D, Wc)
        finally: D.cost = c0
        x = (g - c + f)[sl]; s = L.stats(x, idx); a, b = L.stats(x[:cut], idx[:cut]), L.stats(x[cut:], idx[cut:])
        x15 = x * 1.5; npos = (np.abs(Wc[sl]) > 1e-12).sum(1)
        return (f"{tag:<34} {s['sharpe']:>6.2f} {s['dd']:>5.1f}% {s['worst']:>6.2f}% {a['sharpe']:>6.2f} {a['dd']:>5.1f}% {b['sharpe']:>6.2f} {b['dd']:>5.1f}% "
                f"{s['no5'] * 365:>6.1f}% {s['yr']:>6.1f}% {L._dd(x15) * 100:>6.1f}% {npos.mean():>6.1f} {npos.max():>4d} {opens(Wc)[sl].mean():>5.2f} {closes(Wc)[sl].mean():>5.2f} {float(gross[sl].mean()):>5.2f}")

    NOD = [k for k in LIVE if k != "dip10"]
    print(f"\n#### Vòng 58b – mỗi phương pháp 2 coin · {idx[0].date()} → {idx[-1].date()} · giai đoạn 1 tới 2025-06, giai đoạn 2 từ 2025-07 · bỏ lệnh < {MINW:.3f} tỉ trọng (~$5)")
    print(f"{'phương án':<34} {'Sharpe':>6} {'sụt':>6} {'ngày tệ':>7} {'S gđ1':>6} {'sụt1':>6} {'S gđ2':>6} {'sụt2':>6} {'bỏ5ngày':>7} {'%/năm':>7} {'sụt×1,5':>7} {'vị thế':>6} {'max':>4} {'mở':>5} {'đóng':>5} {'gross':>5}")
    rows = [
        (book(LIVE), "A  ALL 6 (hiện tại)", 1),
        (book(NOD), "A  ALL bỏ dip10", 1),
        (book(LIVE, 2), "B2 6 pp", 1),
        (book(NOD, 2), "B2 bỏ dip10", 1),
        (book(LIVE, 2, True), "B2 6 pp +đệm top4", 1),
        (book(NOD, 2, True), "B2 bỏ dip10 +đệm top4", 1),
        (book(LIVE, 2, True, MINW), "B2 6 pp +đệm +bỏ<$5", 1),
        (book(NOD, 2, True, MINW), "B2 bỏ dip10 +đệm +bỏ<$5", 1),
        (book(NOD, 2, True, MINW), "B2 bỏ dip10 +đệm +bỏ<$5 phí+50%", 1.5),
        (book(NOD, 3, True, MINW), "B3 bỏ dip10 +đệm +bỏ<$5", 1),
        (book(LIVE, None, False, MINW), "A  ALL 6 bỏ<$5", 1),
    ]
    for Wc, t, cx in rows: print(run(Wc, t, cx))
    print("\nmở / đóng = số lệnh mở mới / đóng mỗi ngày (TB cả giai đoạn) · bỏ5ngày = %/năm khi bỏ 5 ngày tốt nhất · sụt×1,5 = sụt nếu cỡ lệnh ×1,5")


if __name__ == "__main__":
    main()
