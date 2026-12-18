"""Vòng 54 – CẦU DAO TUẦN (Jason 18/12/2026: "đảm bảo mỗi tuần tôi sẽ lời").
Khi lời/lỗ từ đầu tuần (thứ Hai 00 UTC = 7 giờ sáng VN) chạm −X% vốn → đóng hết, đứng ngoài tới hết Chủ nhật; thứ Hai bắt đầu lại.
Xét cuối mỗi ngày (danh mục phòng thử nghiệm đổi theo ngày). Đóng sớm tốn thêm phí ra (≈ phí 1 chiều × tổng tỉ trọng).
Thử trên: từng phương pháp đang bật tiền thật nên giữ + rổ chia đều vốn của chúng. Đã trừ phí, trượt, funding. Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402

IDS = os.environ.get("R54_IDS", "xmom14,idsetdm,tsm28ls,dip10,pumpred,idsetdf").split(",")
XS = (0.02, 0.03, 0.05, 0.08, 0.12)


def brk(x, gross, dates, X, cost=0.0008):
    """x = lời/lỗ ngày, gross = tổng tỉ trọng ngày (để tính phí ra khi cắt). Trả chuỗi sau cầu dao + số tuần bị cắt."""
    y = x.copy(); wk = pd.DatetimeIndex(dates).to_period("W-SUN"); cum = 0.0; cut = False; n = 0; cur = None
    for t in range(len(x)):
        if wk[t] != cur: cur = wk[t]; cum = 0.0; cut = False
        if cut: y[t] = 0.0; continue
        cum = (1 + cum) * (1 + x[t]) - 1
        if cum <= -X: cut = True; n += 1; y[t] = x[t] - cost * gross[t]
    return y, n


def rep(nm, x, idx):
    s = L.stats(x, idx); tt = (np.prod(1 + x) - 1) * 100; w = pd.Series(x, idx).groupby(idx.to_period("W-SUN")).apply(lambda v: np.prod(1 + v) - 1)
    return f"{nm:<26} {tt:>10.1f}% {s['yr']:>7.1f}% {s['sharpe']:>6.2f} {s['dd']:>5.1f}% {s['d365']:>8.1f}% {(w > 0).mean() * 100:>9.0f}% {w.min() * 100:>9.1f}% {w.quantile(0.1) * 100:>8.1f}%"


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    MM = {M["id"]: M for M in LM.METHODS}; NET, GR = {}, {}
    for i in IDS:
        W = np.nan_to_num(MM[i]["fn"](D)["W"]); g, c, f, gr, _ = L.pnl(D, W); NET[i] = (g - c + f)[sl]; GR[i] = gr[sl]
    NET["rổ"] = np.mean([NET[i] for i in IDS], 0); GR["rổ"] = np.mean([GR[i] for i in IDS], 0)
    hd = f"{'cách':<26} {'cả giai đoạn':>11} {'%/năm':>8} {'Sharpe':>6} {'sụt':>6} {'365 ngày':>9} {'tuần lời':>9} {'tuần tệ nhất':>10} {'10% tuần tệ':>9}"
    print(f"\n#### Vòng 54 – cầu dao tuần · {idx[0].date()} → {idx[-1].date()} · đã trừ phí, trượt, funding")
    for i in ["rổ"] + IDS:
        print(f"\n{i}" + (f" (chia đều {', '.join(IDS)})" if i == "rổ" else "")); print(hd); print(rep("không cầu dao", NET[i], idx))
        for X in XS:
            y, n = brk(NET[i], GR[i], idx, X); print(rep(f"cầu dao −{X * 100:.0f}% / tuần ({n} lần)", y, idx))
    print("\n'10% tuần tệ' = mức lỗ mà 10% số tuần tệ hơn. Cầu dao xét cuối ngày → lỗ 1 tuần vẫn có thể vượt mức (ngày giảm mạnh).")


if __name__ == "__main__":
    main()
