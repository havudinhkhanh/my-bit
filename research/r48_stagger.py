"""Vòng 48 – Phương pháp phòng thử nghiệm (nến ngày) chạy lại MỖI VÀI GIỜ thay vì chỉ 7 giờ sáng VN (00 UTC).
Jason 16/12/2026: "lệnh nào bạn đặt vào mỗi sáng, giờ mỗi 1 tiếng chạy lại, đánh giá lại, vô lại thì có lời không? cái nào đang mở thì không đụng vào, đừng cắt".

Cách làm: vốn chia đều cho N phần, phần thứ a dùng "ngày" bắt đầu lúc a giờ UTC (nến ngày dựng lại từ nến 1 giờ, lệch a giờ).
Mỗi phần chạy ĐÚNG luật của phương pháp, giữ lệnh đủ thời gian của luật – lệnh của phần khác không bị đụng.
→ cứ mỗi 24 / N giờ có 1 phần đánh giá lại và vào lệnh mới. Ở đây N = 8 (mỗi 3 giờ) để vừa thời gian chạy; N = 24 (mỗi giờ) cho kết quả rất gần.
So 3 thứ: phần 00 UTC (= hiện tại, 7 giờ sáng VN) · từng giờ bắt đầu khác · gộp cả N phần (cách anh đề xuất).
Cùng phí / trượt / funding với phòng thử nghiệm (research/lab.py). Funding của ngày lệch giờ: nội suy giữa 2 ngày lịch. Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402

ANCH = tuple(range(0, 24, 3))
IDS = os.environ.get("R48_IDS", "seas20,dip10,pump20,fneg,xmom14,tsm28ls,pumpred,xrev1,fade20,idsetdm,idsetdf,idsetdk").split(",")


def build_shift(parts, a):
    allS = sorted({s for p in parts for s in p[0]}); ix = {s: j for j, s in enumerate(allS)}
    H0 = parts[0][3]; NH = sum(p[1]["o"].shape[0] for p in parts); S = len(allS)
    A = {k: np.full((NH, S), np.nan, np.float32) for k in "ohlcq"}; F = np.full((NH // 24 + 1, S), np.nan, np.float32); fu = None
    for ss, ar, fd, h0, full in parts:
        o = h0 - H0; jj = [ix[s] for s in ss]; n = ar["o"].shape[0]
        for k in "ohlcq": A[k][o:o + n, jj] = ar[k]
        F[o // 24:o // 24 + fd.shape[0], jj] = fd
        if np.isfinite(fd).any(): fu = o // 24 + fd.shape[0] - 1
    for k in "ohlcq": A[k] = A[k][a:]
    b = ix["BTCUSDT"]; nfull = A["c"].shape[0] // 24
    okd = np.isfinite(A["c"][:nfull * 24, b]).reshape(-1, 24).all(1); nd = int(np.max(np.nonzero(okd)[0])) + 1
    for k in "ohlcq": A[k] = A[k][:nd * 24]
    f0, f1 = np.nan_to_num(F[:nd]), np.nan_to_num(F[1:nd + 1]) if F.shape[0] > nd else np.nan_to_num(F[:nd])
    Fs = (f0 * (24 - a) + f1 * a) / 24; Fs[~np.isfinite(F[:nd])] = np.nan
    D = L.Data(); D.syms = allS; D.ix = ix; D.S = S; D.nd = nd; D.day0 = H0 // 24
    D.dates = pd.to_datetime((D.day0 + np.arange(nd)) * 86400 + a * 3600, unit="s"); D.wd = (D.day0 + np.arange(nd) + 3) % 7
    r = lambda x, n: x.reshape(nd * 24 // n, n, S)  # noqa: E731
    def agg(n):
        o = r(A["o"], n)[:, 0]; c = r(A["c"], n)[:, -1].copy()
        for k in range(n - 2, -1, -1): c = np.where(np.isnan(c), r(A["c"], n)[:, k], c)
        with np.errstate(all="ignore"):
            return o, np.nanmax(r(A["h"], n), 1), np.nanmin(r(A["l"], n), 1), c, np.nansum(r(A["q"], n), 1)
    D.O, D.H, D.L, D.C, D.Q = agg(24); D.O6, D.H6, D.L6, D.C6, _ = agg(6)
    D.F = Fs.astype(np.float32); D.fund_until = (fu if fu is not None else -1) - (1 if a else 0)
    D.btc_oh = A["o"][:, b].reshape(nd, 24).astype(np.float64)
    L.finish(D); return L.extend(D)


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    MM = {M["id"]: M for M in LM.METHODS}
    NET = {i: {} for i in IDS}
    for a in ANCH:
        D = build_shift(parts, a); NR = D.nreal; sl = slice(D.ev0, NR)
        for i in IDS:
            if i not in MM: continue
            try:
                W = MM[i]["fn"](D)["W"]; g, c, f, _, _ = L.pnl(D, W)
                NET[i][a] = pd.Series((g - c + f)[sl], index=pd.DatetimeIndex(D.dates[sl]).normalize())
            except Exception as e:  # noqa: BLE001
                print(f"LỖI {i} @ {a}h: {e}")
        L.log(f"xong giờ bắt đầu {a:02d} UTC · {D.dates[D.ev0].date()} → {D.dates[NR - 1].date()}")
    def st(x):
        x = x.dropna(); s = L.stats(x.values, x.index)
        return s
    print(f"\n#### Vòng 48 – phương pháp nến ngày chạy lại mỗi 3 giờ (vốn chia {len(ANCH)} phần lệch giờ, lệnh đang mở không đụng) · đã trừ phí, trượt, funding")
    print(f"{'phương pháp':<10} {'cách chạy':<34} {'cả giai đoạn':>12} {'%/năm':>7} {'Sharpe':>7} {'sụt':>6} {'365 ngày':>9}  theo năm")
    for i in IDS:
        R = NET.get(i) or {}
        if 0 not in R: continue
        rows = [("hiện tại: 07:00 VN (00 UTC)", R[0])]
        G = pd.concat(R, axis=1).sort_index(); comb = G.mean(1, skipna=True)
        rows.append((f"gộp {len(R)} phần (mỗi 3 giờ vào lại)", comb))
        tot = {a: (np.prod(1 + R[a].values) - 1) * 100 for a in R}
        for nm, x in rows:
            s = st(x); tt = (np.prod(1 + x.dropna().values) - 1) * 100
            print(f"{i:<10} {nm:<34} {tt:>11.1f}% {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['d365']:>8.1f}%  {s['by']}")
        print(f"{'':<10} {'từng giờ bắt đầu (giờ VN):':<34} " + " · ".join(f"{(a + 7) % 24:02d}h {v:+.0f}%" for a, v in sorted(tot.items())))
    print("\nGhi chú: 'gộp' = mỗi phần 1/" + str(len(ANCH)) + " vốn, chạy độc lập với giờ bắt đầu riêng (lệnh phần này không đóng lệnh phần khác).")
    print("Vốn nhỏ: mỗi phần chỉ còn 1/" + str(len(ANCH)) + " vốn → nhiều lệnh dưới mức tối thiểu 5 USDT của sàn sẽ không đặt được.")


if __name__ == "__main__":
    main()
