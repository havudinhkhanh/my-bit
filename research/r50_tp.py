"""Vòng 50 – Lệnh phòng thử nghiệm: "cứ nhú lời 0,01–0,02 $ là đóng, rồi vào lại" có hơn giữ cả ngày không?
Jason 18/12/2026: "mỗi ngày trong chục lệnh đều có 1-2 lệnh lỗ mất cả phần lời … trong card thấy có max và min giá … cứ nhú lên lời 0.02 0.01 là tự đóng, rồi vô ra liên tục".

Cách làm (cùng danh mục ngày, cùng giờ vào 00 UTC = 7 giờ sáng VN như phòng thử nghiệm):
  · GIỮ   = đúng luật hiện tại (giữ tới khi danh mục hôm sau đổi) – kết quả của research/lab.py
  · CHỐT 1 LẦN tp% = trong ngày chạm lời +tp% (theo nến 1 giờ) thì đóng bằng lệnh giới hạn, đứng ngoài tới hết ngày
  · CHỐT + VÀO LẠI tp% = chạm +tp% thì đóng, giờ kế tiếp vào lại ở giá mở cửa nến giờ, lặp tới hết ngày
  Lệnh ~6 $ của Jason: 0,01 $ ≈ 0,16% · 0,02 $ ≈ 0,32% · phí 1 vòng (vào taker 5 bps + trượt, ra giới hạn 2 bps) ≈ 0,07–0,12%.
Phí: vào / vào lại = phí taker + trượt như phòng thử nghiệm (6–10 bps), chốt bằng lệnh giới hạn = 2 bps; đứng ngoài cuối ngày mà hôm sau còn giữ
     = trả thêm phí vào lại hôm sau. Funding giữ như GIỮ (chênh nhỏ). Nến 1 giờ không biết đường đi trong giờ → vào lại ở giờ KẾ TIẾP (thận trọng).
Chỉ dữ liệu giá công khai."""
import os
import sys

import numba as nb
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402

IDS = os.environ.get("R50_IDS", "seas20,dip10,pump20,fneg,xmom14,idsetdm,idsetdf,idsetdk,pumpred,tsm28ls").split(",")
TPS = (0.0015, 0.003, 0.005, 0.01, 0.02)
FM = 0.0002      # phí lệnh giới hạn (maker)


def hourly(parts):
    """Nến 1 giờ khớp đúng ngày của D (cùng cách dựng với r48, giờ bắt đầu 00 UTC)."""
    allS = sorted({s for p in parts for s in p[0]}); ix = {s: j for j, s in enumerate(allS)}
    H0 = parts[0][3]; NH = sum(p[1]["o"].shape[0] for p in parts); S = len(allS)
    A = {k: np.full((NH, S), np.nan, np.float32) for k in "ohlc"}
    for ss, ar, fd, h0, full in parts:
        o = h0 - H0; jj = [ix[s] for s in ss]; n = ar["o"].shape[0]
        for k in "ohlc": A[k][o:o + n, jj] = ar[k]
    return A


@nb.njit(cache=True)
def _sim(hi, lo, op, o0, nx, sd, cs, same, tp, re):
    n = hi.shape[0]; out = np.zeros(n); nt = 0
    for k in range(n):
        s = sd[k]; e = o0[k]; r = 0.0; flat = False; h = 0
        while h < 24:
            a, b = hi[k, h], lo[k, h]
            if not (np.isfinite(a) and np.isfinite(b)):
                h += 1; continue
            t = e * (1 + s * tp)
            if (s > 0 and a >= t) or (s < 0 and b <= t):
                r += tp - FM; nt += 1; flat = True
                if re and h + 1 < 24 and np.isfinite(op[k, h + 1]) and op[k, h + 1] > 0:
                    e = op[k, h + 1]; r -= cs[k]; flat = False; h += 1; continue      # vào lại đầu giờ kế tiếp
                break
            h += 1
        if not flat: r += s * (nx[k] / e - 1)
        elif same[k]: r -= cs[k]      # hôm sau còn giữ cùng chiều → phải vào lại (GIỮ thì không tốn)
        else: r += cs[k]              # GIỮ phải trả phí đóng ở đầu hôm sau; chốt sớm đã trả lúc chốt → hoàn phần đó
        out[k] = r - s * (nx[k] / o0[k] - 1)
    return out, nt


def delta(D, A, W, tp, re):
    """Chênh lời/lỗ theo ngày (so với GIỮ) khi chốt ở +tp%. Trả (chênh theo ngày, số lần chốt, số vị thế-ngày)."""
    nd = min(D.nreal, A["o"].shape[0] // 24); Wn = np.nan_to_num(W)
    dd, jj = np.nonzero(Wn[:nd]); S = A["o"].shape[1]
    r3 = lambda x: x[:nd * 24].reshape(nd, 24, S)  # noqa: E731
    hi, lo, op = r3(A["h"])[dd, :, jj].astype(np.float64), r3(A["l"])[dd, :, jj].astype(np.float64), r3(A["o"])[dd, :, jj].astype(np.float64)
    o0 = op[:, 0]; nx = o0 * (1 + D.R[dd, jj]); w = Wn[dd, jj]; sd = np.sign(w)
    cs = (D.cost[dd, jj] if np.ndim(D.cost) == 2 else D.cost[jj]).astype(np.float64)
    nxtW = np.vstack([Wn[1:], np.zeros((1, Wn.shape[1]))]); same = np.sign(nxtW[dd, jj]) == sd
    ok = np.isfinite(o0) & (o0 > 0) & np.isfinite(nx)
    d2, nt = _sim(hi[ok], lo[ok], op[ok], o0[ok], nx[ok], sd[ok], cs[ok], same[ok], tp, re)
    out = np.zeros(D.nd); np.add.at(out, dd[ok], np.abs(w[ok]) * d2)
    return out, nt, int(ok.sum())


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); A = hourly(parts); L.log(f"nến giờ {A['o'].shape} · ngày {D.nd} (thật {D.nreal})")
    MM = {M["id"]: M for M in LM.METHODS}; sl = slice(D.ev0, D.nreal); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    print(f"\n#### Vòng 50 – chốt lời sớm (+tp%) so với giữ cả ngày · {idx[0].date()} → {idx[-1].date()} · đã trừ phí, trượt, funding")
    print("Lệnh ~6 $: 0,15% ≈ 0,01 $ · 0,3% ≈ 0,02 $ · 0,5% ≈ 0,03 $ · 1% ≈ 0,06 $ · 2% ≈ 0,12 $")
    print(f"{'phương pháp':<9} {'cách':<22} {'cả giai đoạn':>12} {'%/năm':>7} {'Sharpe':>7} {'sụt':>6} {'365 ngày':>9} {'thắng ngày':>10} {'chốt/vị thế':>11}")
    for i in IDS:
        if i not in MM: continue
        try:
            W = MM[i]["fn"](D)["W"]; g, c, f, _, _ = L.pnl(D, W); base = (g - c + f)
        except Exception as e:  # noqa: BLE001
            print(f"LỖI {i}: {e}"); continue
        rows = [("GIỮ (hiện tại)", base, None)]
        for re in (False, True):
            for tp in TPS:
                dl, nt, npd = delta(D, A, W, tp, re)
                rows.append((f"{'chốt+vào lại' if re else 'chốt 1 lần'} {tp * 100:.2f}%", base + dl, nt / max(1, npd)))
        for nm, x, k in rows:
            xs = x[sl]; s = L.stats(xs, idx); tt = (np.prod(1 + xs) - 1) * 100
            print(f"{i:<9} {nm:<22} {tt:>11.1f}% {s['yr']:>6.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['d365']:>8.1f}% {s['win']:>9.1f}% {('' if k is None else f'{k:.2f}'):>11}")
        print()
    print("Ghi chú: 'chốt/vị thế' = số lần chốt lời trung bình mỗi vị thế-ngày. Chốt bằng lệnh giới hạn ở đúng mức +tp% (giả định khớp khi nến giờ chạm).")


if __name__ == "__main__":
    main()
