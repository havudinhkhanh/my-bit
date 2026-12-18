"""Vòng 51 – Tiếp vòng 50: thay vì chốt lời sớm, CHẶN LỆNH TRẢ LẠI LỜI (đúng điều Jason khó chịu: "1-2 lệnh lỗ mất cả phần lời").
Biến thể trên từng vị thế-ngày (nến 1 giờ, vào 00 UTC như phòng thử nghiệm; mỗi ngày tính lại từ giá mở cửa ngày):
  · CẮT LỖ cứng −x% · HOÀ VỐN: lời ≥ +A% thì dời cắt về giá vào · CẮT ĐUỔI: lời ≥ +A% thì cắt đuổi cách đỉnh T%
  · Kiểm vòng 50: chốt 1 lần +tp% nhưng vào từ 01 UTC (bot thật vào ~7g30–7g40 VN) và phải VƯỢT mức 0,1% mới tính khớp
Thận trọng: trong 1 nến giờ xét cắt TRƯỚC rồi mới cập nhật đỉnh (không cho vừa kích hoạt vừa cắt trong cùng nến); khớp cắt = giá cắt (hoặc giá mở nến nếu nhảy qua) trừ phí taker + trượt.
Đã cắt thì đứng ngoài tới hết ngày; hôm sau danh mục còn giữ thì vào lại (tốn phí vào). Chỉ dữ liệu giá công khai."""
import os
import sys

import numba as nb
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402
from r50_tp import hourly, FM  # noqa: E402

IDS = os.environ.get("R51_IDS", "seas20,dip10,pump20,fneg,xmom14,idsetdm,idsetdf,idsetdk,pumpred,tsm28ls").split(",")
VAR = [("cắt lỗ −3%", 1, 0.03, 0, 0), ("cắt lỗ −5%", 1, 0.05, 0, 0), ("cắt lỗ −8%", 1, 0.08, 0, 0), ("cắt lỗ −12%", 1, 0.12, 0, 0),
       ("hoà vốn sau +1%", 3, 0.01, 0, 0), ("hoà vốn sau +2%", 3, 0.02, 0, 0), ("hoà vốn sau +3%", 3, 0.03, 0, 0),
       ("đuổi +1% / cách 1%", 2, 0.01, 0.01, 0), ("đuổi +2% / cách 1%", 2, 0.02, 0.01, 0), ("đuổi +2% / cách 2%", 2, 0.02, 0.02, 0),
       ("đuổi +3% / cách 2%", 2, 0.03, 0.02, 0), ("đuổi +5% / cách 3%", 2, 0.05, 0.03, 0),
       ("chốt +0,3% từ 01h, vượt 0,1%", 0, 0.003, 0.001, 1), ("chốt +1% từ 01h, vượt 0,1%", 0, 0.01, 0.001, 1), ("chốt +2% từ 01h, vượt 0,1%", 0, 0.02, 0.001, 1)]


@nb.njit(cache=True)
def _sim(hi, lo, op, o0, nx, sd, cs, same, mode, a, t, h0):
    n = hi.shape[0]; out = np.zeros(n); nx_ = 0
    for k in range(n):
        s = sd[k]; base = s * (nx[k] / o0[k] - 1)
        e = o0[k]
        if h0 > 0:
            e = op[k, h0]
            if not (np.isfinite(e) and e > 0):
                continue
        r = s * (e / o0[k] - 1) * 0.0      # vào trễ: GIỮ thật cũng vào trễ → so trên cùng điểm vào (phần 00→01h coi như nhau)
        pk = 0.0; arm = False; flat = False
        for h in range(h0, 24):
            H, Lo, Op = hi[k, h], lo[k, h], op[k, h]
            if not (np.isfinite(H) and np.isfinite(Lo) and np.isfinite(Op)):
                continue
            fav = (H / e - 1) if s > 0 else (1 - Lo / e)
            adv = (Lo / e - 1) if s > 0 else (1 - H / e)      # lời/lỗ xấu nhất trong nến (âm = lỗ)
            st = -1e9
            if mode == 1: st = -a
            elif mode == 3 and arm: st = 0.0
            elif mode == 2 and arm: st = pk - t
            if mode != 0 and adv <= st:
                g = (Op / e - 1) * s
                px = st if g > st else g      # nhảy qua mức cắt → khớp ở giá mở nến
                r += px - cs[k]; flat = True; nx_ += 1; break
            if mode == 0 and fav >= a + t:
                r += a - FM; flat = True; nx_ += 1; break
            if fav > pk: pk = fav
            if (mode == 2 or mode == 3) and pk >= a: arm = True
        if not flat: r += s * (nx[k] / e - 1)
        elif same[k]: r -= cs[k]
        else: r += cs[k]
        hold = s * (nx[k] / e - 1)
        out[k] = r - hold if h0 > 0 else r - base
    return out, nx_


def delta(D, A, W, mode, a, t, h0):
    nd = min(D.nreal, A["o"].shape[0] // 24); Wn = np.nan_to_num(W); dd, jj = np.nonzero(Wn[:nd]); S = A["o"].shape[1]
    r3 = lambda x: x[:nd * 24].reshape(nd, 24, S)  # noqa: E731
    hi, lo, op = (r3(A[k])[dd, :, jj].astype(np.float64) for k in "hlo")
    o0 = op[:, 0]; nx = o0 * (1 + D.R[dd, jj]); w = Wn[dd, jj]; sd = np.sign(w)
    cs = (D.cost[dd, jj] if np.ndim(D.cost) == 2 else D.cost[jj]).astype(np.float64)
    nxtW = np.vstack([Wn[1:], np.zeros((1, Wn.shape[1]))]); same = np.sign(nxtW[dd, jj]) == sd
    ok = np.isfinite(o0) & (o0 > 0) & np.isfinite(nx)
    d2, nt = _sim(hi[ok], lo[ok], op[ok], o0[ok], nx[ok], sd[ok], cs[ok], same[ok], mode, a, t, h0)
    out = np.zeros(D.nd); np.add.at(out, dd[ok], np.abs(w[ok]) * d2)
    return out, nt / max(1, int(ok.sum()))


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); A = hourly(parts)
    MM = {M["id"]: M for M in LM.METHODS}; sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    print(f"\n#### Vòng 51 – cắt lỗ / hoà vốn / cắt đuổi so với giữ · {idx[0].date()} → {idx[-1].date()} · đã trừ phí, trượt, funding")
    print(f"{'phương pháp':<9} {'cách':<30} {'cả giai đoạn':>12} {'%/năm':>7} {'Sharpe':>7} {'sụt':>6} {'365 ngày':>9} {'ngày tệ nhất':>12} {'bị cắt':>7}")
    for i in IDS:
        if i not in MM: continue
        try:
            W = MM[i]["fn"](D)["W"]; g, c, f, _, _ = L.pnl(D, W); base = g - c + f
        except Exception as e:  # noqa: BLE001
            print(f"LỖI {i}: {e}"); continue
        rows = [("GIỮ (hiện tại)", base, None)]
        for nm, mode, a, t, h0 in VAR:
            dl, k = delta(D, A, W, mode, a, t, h0); rows.append((nm, base + dl, k))
        for nm, x, k in rows:
            xs = x[sl]; s = L.stats(xs, idx); tt = (np.prod(1 + xs) - 1) * 100
            print(f"{i:<9} {nm:<30} {tt:>11.1f}% {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['d365']:>8.1f}% {s['worst']:>11.2f}% {('' if k is None else f'{k * 100:.0f}%'):>7}")
        print()
    print("'bị cắt' = % vị thế-ngày bị cắt / chốt trong ngày. Mỗi ngày đặt lại mốc từ giá mở cửa ngày (vị thế giữ nhiều ngày coi như mở lại mỗi ngày).")


if __name__ == "__main__":
    main()
