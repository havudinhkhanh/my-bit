"""Vòng 53 – Rà toàn bộ phương pháp phòng thử nghiệm: cặp nào GIỐNG NHAU (Jason 18/12/2026 "phương pháp nào giống nhau, trùng thì xoá").
Hai thước đo trên cùng giai đoạn kiểm chứng (cùng dữ liệu, cùng phí như research/lab.py):
  · tương quan lời/lỗ theo ngày (sau phí, funding) – chỉ tính ngày cả hai cùng có lệnh
  · trùng vị thế: trung bình mỗi ngày của Σ min(|w_a|, |w_b|) cùng chiều / min(tổng tỉ trọng a, b) – 100% = một bên nằm trọn trong bên kia
In các cặp tương quan ≥ 0,5 hoặc trùng vị thế ≥ 40%, kèm kết quả từng phương pháp để chọn giữ bản tốt hơn. Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    W, R, ST = {}, {}, {}
    for M in LM.METHODS:
        try:
            w = np.nan_to_num(M["fn"](D)["W"]); g, c, f, _, _ = L.pnl(D, w); x = (g - c + f)[sl]
        except Exception as e:  # noqa: BLE001
            print("LỖI", M["id"], e); continue
        W[M["id"]] = w[sl]; R[M["id"]] = x; ST[M["id"]] = L.stats(x, idx)
    ids = list(W); act = {i: (np.abs(W[i]).sum(1) > 1e-9) for i in ids}
    print(f"\n#### Vòng 53 – cặp phương pháp giống nhau · {idx[0].date()} → {idx[-1].date()} · {len(ids)} phương pháp")
    print(f"{'phương pháp':<9} {'%/năm':>7} {'Sharpe':>7} {'sụt':>6} {'365 ngày':>9} {'ngày có lệnh':>12}")
    for i in ids:
        s = ST[i]; print(f"{i:<9} {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['d365']:>8.1f}% {act[i].mean() * 100:>11.0f}%")
    rows = []
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            i, j = ids[a], ids[b]; both = act[i] & act[j]
            if both.sum() < 30: continue
            cr = float(np.corrcoef(R[i][both], R[j][both])[0, 1])
            Wa, Wb = W[i][both], W[j][both]; same = np.sign(Wa) == np.sign(Wb)
            ov = (np.minimum(np.abs(Wa), np.abs(Wb)) * same).sum(1) / np.maximum(1e-9, np.minimum(np.abs(Wa).sum(1), np.abs(Wb).sum(1)))
            opp = (np.minimum(np.abs(Wa), np.abs(Wb)) * (~same & (Wa != 0) & (Wb != 0))).sum(1) / np.maximum(1e-9, np.minimum(np.abs(Wa).sum(1), np.abs(Wb).sum(1)))
            rows.append((i, j, cr, float(ov.mean()), float(opp.mean()), float(both.mean())))
    rows.sort(key=lambda r: -max(abs(r[2]), r[3], r[4]))
    print(f"\n{'cặp':<20} {'tương quan':>10} {'trùng vị thế':>12} {'ngược chiều':>11} {'cùng có lệnh':>12}")
    for i, j, cr, ov, op, bo in rows:
        if abs(cr) >= 0.5 or ov >= 0.4 or op >= 0.4:
            print(f"{i + ' · ' + j:<20} {cr:>10.2f} {ov * 100:>11.0f}% {op * 100:>10.0f}% {bo * 100:>11.0f}%")
    print("\nNgược chiều ≥ 40% = hai phương pháp đánh NGƯỢC nhau trên cùng coin (bật cả hai thì tự triệt tiêu, chỉ mất phí).")


if __name__ == "__main__":
    main()
