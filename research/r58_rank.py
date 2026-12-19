"""Vòng 58 – XẾP HẠNG & CHỈ VÀO VÀI LỆNH MỖI NGÀY (Jason 19/12/2026: "mỗi ngày chục lệnh, tìm phương án ranking, vào vài lệnh thôi,
vào hết lỡ tôi quên là không kịp đóng").
Cùng dữ liệu, cùng phí, cùng cách tính như research/lab.py (W[ngày, mã] = tỉ trọng giữ trong ngày, vào ở giá mở cửa 7g VN).
Chỉ xét 6 phương pháp danh mục đang bật tiền thật: xmom14, idsetdm, tsm28ls, dip10, pumpred, idsetdf (mỗi phương pháp 1 phần vốn bằng nhau).

So sánh:
  A. ALL      – như hiện tại: mọi coin của cả 6 phương pháp
  B. TOPm K   – mỗi phương pháp chỉ giữ K coin tỉ trọng lớn nhất (giữ nguyên tỉ trọng → ít vốn hơn / phóng lên cho bằng tổng cũ)
  C. TOPc K   – gộp 6 phương pháp thành 1 danh mục (cộng tỉ trọng; 2 phương pháp ngược chiều trên cùng coin thì bù trừ),
                rồi chỉ giữ K coin có |tỉ trọng gộp| lớn nhất, mỗi coin 1 phần bằng nhau
  D. TOPs K   – như C nhưng điểm của mỗi phương pháp nhân Sharpe 90 ngày TRƯỚC đó (chỉ dùng số liệu quá khứ; Sharpe ≤ 0 → bỏ)
  +H          – có "vùng đệm": coin đang giữ còn nằm trong top 2K thì giữ tiếp (ít đóng / mở lại → ít lệnh, ít phí)
In: %/năm, Sharpe, sụt tối đa, 90 / 365 ngày gần nhất, số vị thế TB, số lệnh MỞ MỚI TB mỗi ngày. Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402

LIVE = ["xmom14", "idsetdm", "tsm28ls", "dip10", "pumpred", "idsetdf"]


def topk(W, K, hyst=False, eq=None):
    """Giữ K mã |W| lớn nhất mỗi ngày. eq=None: giữ tỉ trọng gốc; eq=g: mỗi mã g/K cùng dấu. hyst: mã hôm qua còn trong top 2K thì giữ."""
    T, N = W.shape; O = np.zeros_like(W); prev = set()
    for t in range(T):
        a = np.abs(W[t]); nz = np.flatnonzero(a > 1e-12)
        if not len(nz): prev = set(); continue
        rk = nz[np.argsort(-a[nz])]
        if hyst:
            keep = [j for j in rk[:2 * K] if j in prev][:K]
            pick = keep + [j for j in rk if j not in keep][:K - len(keep)]
        else:
            pick = list(rk[:K])
        for j in pick: O[t, j] = W[t, j] if eq is None else np.sign(W[t, j]) * eq / K
        prev = set(pick)
    return O


def opens(W):
    """Số lệnh MỞ MỚI mỗi ngày: mã có vị thế hôm nay mà hôm qua không có (hoặc đổi chiều)."""
    s = np.sign(W); n = ((s != 0) & (np.vstack([np.zeros((1, W.shape[1])), s[:-1]]) != s)).sum(1)
    return n


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    MM = {M["id"]: M for M in LM.METHODS}; W, X = {}, {}
    for k in LIVE:
        w = np.nan_to_num(MM[k]["fn"](D)["W"]); g, c, f, _, _ = L.pnl(D, w); W[k] = w; X[k] = g - c + f
    n = len(LIVE)

    def run(Wc, tag):
        g, c, f, gross, _ = L.pnl(D, Wc); x = (g - c + f)[sl]; s = L.stats(x, idx)
        npos = (np.abs(Wc[sl]) > 1e-12).sum(1); op = opens(Wc)[sl]
        return dict(tag=tag, yr=s["yr"], sh=s["sharpe"], dd=s["dd"], d90=s["d90"], d365=s["d365"], s365=s["s365"], worst=s["worst"],
                    pos=float(npos.mean()), pmax=int(npos.max()), op=float(op.mean()), op90=float(op[-90:].mean()), gross=float(gross[sl].mean()))

    R = []
    ALL = sum(W[k] for k in LIVE) / n; G = float(np.abs(ALL[sl]).sum(1).mean())
    R.append(run(ALL, "A  ALL (hiện tại)"))
    for K in (1, 2, 3):
        Wk = sum(topk(W[k], K) for k in LIVE) / n; R.append(run(Wk, f"B  TOPm {K}/pp giữ tỉ trọng"))
        Wk2 = sum(topk(W[k], K, eq=float(np.abs(W[k]).sum(1)[np.abs(W[k]).sum(1) > 0].mean() if (np.abs(W[k]).sum(1) > 0).any() else 1)) for k in LIVE) / n
        R.append(run(Wk2, f"B  TOPm {K}/pp chia đều"))
    # Sharpe 90 ngày trước đó của từng phương pháp (chỉ quá khứ) → điểm
    SH = {}
    for k in LIVE:
        s = pd.Series(X[k]); m = s.rolling(90, min_periods=60).mean().shift(1); sd = s.rolling(90, min_periods=60).std().shift(1)
        SH[k] = np.nan_to_num((m / sd.replace(0, np.nan)).values * np.sqrt(365))
    WS = sum(W[k] * np.maximum(SH[k], 0)[:, None] for k in LIVE)
    for K in (3, 5, 8):
        for h in (False, True):
            R.append(run(topk(ALL, K, h, eq=G), f"C  TOPc {K}{' +H' if h else ''}"))
            R.append(run(topk(WS, K, h, eq=G), f"D  TOPs {K}{' +H' if h else ''}"))
    print(f"\n#### Vòng 58 – chỉ vào vài lệnh mỗi ngày · {idx[0].date()} → {idx[-1].date()} · 6 phương pháp: {', '.join(LIVE)}")
    print("Tổng tỉ trọng TB (gross) của bản ALL:", round(G, 2), "· các bản C/D giữ cùng gross để so công bằng")
    print(f"{'phương án':<26} {'%/năm':>7} {'Sharpe':>6} {'sụt':>6} {'90 ngày':>8} {'365 ngày':>9} {'S365':>5} {'ngày tệ':>7} {'vị thế TB':>9} {'tối đa':>6} {'mở mới/ngày':>11} {'(90 ngày)':>9} {'gross':>6}")
    for r in R:
        print(f"{r['tag']:<26} {r['yr']:>6.1f}% {r['sh']:>6.2f} {r['dd']:>5.1f}% {r['d90']:>7.1f}% {r['d365']:>8.1f}% {r['s365']:>5.2f} {r['worst']:>6.2f}% {r['pos']:>9.1f} {r['pmax']:>6d} {r['op']:>11.2f} {r['op90']:>9.2f} {r['gross']:>6.2f}")
    print("\nTừng phương pháp (để biết phương pháp nào kéo):")
    for k in LIVE:
        s = L.stats(X[k][sl], idx); npos = (np.abs(W[k][sl]) > 1e-12).sum(1); op = opens(W[k])[sl]
        print(f"{k:<9} {s['yr']:>6.1f}%/năm Sharpe {s['sharpe']:>5.2f} sụt {s['dd']:>5.1f}% 90 ngày {s['d90']:>6.1f}% 365 ngày {s['d365']:>6.1f}% · vị thế TB {npos.mean():.1f} · mở mới/ngày {op.mean():.2f}")


if __name__ == "__main__":
    main()
