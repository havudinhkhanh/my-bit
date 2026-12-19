"""Vòng 52 – Đúng ý Jason 18/12/2026: "chỉ cần 0,2–0,3% là ra, rồi vào lại rất nhanh 1–2 phút".
Vòng 50 vào lại ở giờ kế tiếp (nến 1 giờ) – vòng này dùng NẾN 1 PHÚT, 180 ngày gần nhất, đúng danh mục phòng thử nghiệm.
Mỗi vị thế-ngày: vào lúc 00:30 UTC (bot thật vào ~7g30 VN) –
  · GIỮ           = giữ tới hết ngày (luật hiện tại)
  · CHỐT tp + VÀO LẠI sau m phút = chạm +tp% (giá phải VƯỢT mức 0,02%) → đóng bằng lệnh giới hạn (2 bps); m phút sau vào lại bằng lệnh thị trường (taker + trượt)
  · CHỐT tp + CHỜ GIÁ LÙI pb%   = chốt xong đặt lệnh giới hạn vào lại thấp hơn (Long) / cao hơn (Short) pb% – cả 2 chiều đều phí giới hạn (trường hợp tốt nhất)
So trên CÙNG điểm vào 00:30; phí, trượt như phòng thử nghiệm. Chỉ dữ liệu giá công khai."""
import datetime as dt
import os
import sys

import numba as nb
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import events as E  # noqa: E402
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402
import r48_stagger as R48  # noqa: E402
from r50_tp import FM  # noqa: E402

IDS = os.environ.get("R52_IDS", "seas20,dip10,pump20,fneg,xmom14,idsetdm,idsetdf,idsetdk,pumpred,tsm28ls").split(",")
NDAYS = int(os.environ.get("R52_DAYS", "180"))
T0 = 30      # phút vào lệnh trong ngày (00:30 UTC)
THR = 0.0002      # giá phải vượt mức chốt 0,02% mới coi là khớp lệnh giới hạn
ONCE = [("chốt 0,2% rồi đứng ngoài tới mai", 0.002, 10 ** 6, 0.0), ("chốt 0,3% rồi đứng ngoài", 0.003, 10 ** 6, 0.0), ("chốt 0,5% rồi đứng ngoài", 0.005, 10 ** 6, 0.0),
        ("chốt 1% rồi đứng ngoài", 0.01, 10 ** 6, 0.0), ("chốt 2% rồi đứng ngoài", 0.02, 10 ** 6, 0.0)]      # vòng 52b (19/12): "chớm lời là đóng" như Jason làm tay
VAR = [("chốt 0,2% · vào lại sau 1 phút", 0.002, 1, 0.0), ("chốt 0,2% · vào lại sau 2 phút", 0.002, 2, 0.0),
       ("chốt 0,3% · vào lại sau 1 phút", 0.003, 1, 0.0), ("chốt 0,3% · vào lại sau 2 phút", 0.003, 2, 0.0),
       ("chốt 0,3% · chờ lùi 0,2% mới vào", 0.003, 0, 0.002), ("chốt 0,5% · chờ lùi 0,3% mới vào", 0.005, 0, 0.003)]


@nb.njit(cache=True)
def _sim(O, H, Lo, C, sd, cs, same, tp, m, pb):
    n = O.shape[0]; out = np.zeros(n); cyc = np.zeros(n)
    for k in range(n):
        s = sd[k]; e0 = O[k, T0]; last = C[k, 1439]
        if not (np.isfinite(e0) and e0 > 0 and np.isfinite(last)):
            continue
        hold = s * (last / e0 - 1); r = 0.0; e = e0; inpos = True; t_re = 0; px_re = 0.0; nc = 0
        for t in range(T0, 1440):
            o, h, l = O[k, t], H[k, t], Lo[k, t]
            if not (np.isfinite(o) and np.isfinite(h) and np.isfinite(l)):
                continue
            if not inpos:
                if pb == 0.0:
                    if t >= t_re:
                        e = o; r -= cs[k]; inpos = True      # vào lại bằng lệnh thị trường ở giá mở nến phút
                else:
                    if (s > 0 and l <= px_re) or (s < 0 and h >= px_re):
                        e = px_re; r -= FM; inpos = True       # lệnh giới hạn chờ giá lùi khớp
                if not inpos:
                    continue
            tg = e * (1 + s * tp)
            if (s > 0 and h >= tg * (1 + THR)) or (s < 0 and l <= tg * (1 - THR)):
                r += tp - FM; nc += 1; inpos = False; t_re = t + m; px_re = tg * (1 - s * pb)
        if inpos:
            r += s * (last / e - 1)
        elif same[k]:
            r -= cs[k]
        else:
            r += cs[k]
        out[k] = r - hold; cyc[k] = nc
    return out, cyc


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for mo in L.month_list():
        p = L.load_month(mo, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = R48.build_shift(parts, 0); NR = D.nreal; d0 = NR - NDAYS
    MM = {M["id"]: M for M in LM.METHODS}; WS = {}
    for i in IDS:
        if i in MM:
            try: WS[i] = np.nan_to_num(MM[i]["fn"](D)["W"])
            except Exception as ex: print(f"LỖI {i}: {ex}")  # noqa: BLE001
    need = {}
    for i, W in WS.items():
        dd, jj = np.nonzero(W[d0:NR]); dd = dd + d0
        for d, j in zip(dd, jj): need.setdefault(int(j), set()).add(int(d))
    L.log(f"{sum(len(v) for v in need.values())} mã-ngày · {len(need)} mã cần nến 1 phút · {D.dates[d0].date()} → {D.dates[NR - 1].date()}")
    MIN = {}      # (j, d) → mảng 4×1440
    for n_, (j, ds) in enumerate(need.items()):
        sym = D.syms[j]; keys = set()
        for d in ds:
            day = (D.dates[d]).date(); keys.add(("monthly", f"{day:%Y-%m}") if day < dt.date(TODAY.year, TODAY.month, 1) else ("daily", f"{day}"))
        dfs = [x for x in (E.fetch(sym, k, key) for k, key in sorted(keys)) if x is not None]
        if not dfs: continue
        df = pd.concat(dfs).drop_duplicates("t").sort_values("t"); t = df["t"].to_numpy(); A = df[["o", "h", "l", "c"]].to_numpy()
        for d in ds:
            m0 = int((D.day0 + d) * 1440); a, b = np.searchsorted(t, [m0, m0 + 1440])
            if b - a < 1200: continue
            X = np.full((4, 1440), np.nan); X[:, t[a:b] - m0] = A[a:b].T; MIN[(j, d)] = X
        if n_ % 50 == 0: L.log(f"  nến phút {n_}/{len(need)}")
    sl = slice(d0, NR); idx = pd.DatetimeIndex(D.dates[sl]).normalize()
    if os.environ.get("R52_ONCE"): VAR[:] = ONCE
    print(f"\n#### Vòng 52 – chốt 0,2–0,3% rồi vào lại nhanh (nến 1 phút) · {idx[0].date()} → {idx[-1].date()} ({NDAYS} ngày) · đã trừ phí, trượt, funding")
    print(f"{'phương pháp':<9} {'cách':<34} {'180 ngày':>9} {'Sharpe':>7} {'sụt':>6} {'thắng ngày':>10} {'chốt/vị thế-ngày':>16} {'phí thêm/vị thế-ngày':>20}")
    ALL = {}
    for i, W in WS.items():
        g, c, f, _, _ = L.pnl(D, W); base = g - c + f
        dd, jj = np.nonzero(W[d0:NR]); dd = dd + d0; ok = [(int(d), int(j)) for d, j in zip(dd, jj) if (int(j), int(d)) in MIN]
        if not ok: continue
        P = np.stack([MIN[(j, d)] for d, j in ok]); w = np.array([W[d, j] for d, j in ok]); sd = np.sign(w)
        cs = np.array([float(D.cost[d, j]) if np.ndim(D.cost) == 2 else float(D.cost[j]) for d, j in ok])
        same = np.array([d + 1 < W.shape[0] and np.sign(W[d + 1, j]) == np.sign(W[d, j]) for d, j in ok])
        rows = [("GIỮ (hiện tại)", base, None, None)]
        for nm, tp, mm, pb in VAR:
            dl, cy = _sim(P[:, 0], P[:, 1], P[:, 2], P[:, 3], sd, cs, same, tp, mm, pb)
            out = np.zeros(D.nd); np.add.at(out, np.array([d for d, _ in ok]), np.abs(w) * dl)
            fee = cy * (cs + FM) if pb == 0 else cy * 2 * FM
            rows.append((nm, base + out, cy.mean(), fee.mean()))
        for nm, x, k, fe in rows:
            xs = x[sl]; s = L.stats(xs, idx); tt = (np.prod(1 + xs) - 1) * 100; ALL.setdefault(nm, []).append(xs)
            print(f"{i:<9} {nm:<34} {tt:>8.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['win']:>9.1f}% {('' if k is None else f'{k:.1f}'):>16} {('' if fe is None else f'{fe * 100:.2f}%'):>20}")
        print()
    print("TẤT CẢ phương pháp trên (chia đều vốn):")
    for nm, L_ in ALL.items():
        xs = np.mean(L_, 0); s = L.stats(xs, idx); tt = (np.prod(1 + xs) - 1) * 100
        print(f"{'gộp':<9} {nm:<34} {tt:>8.1f}% {s['sharpe']:>7.2f} {s['dd']:>5.1f}% {s['win']:>9.1f}%")
    print("\n'phí thêm' = phí của các vòng chốt / vào lại, tính trên giá trị vị thế (lệnh 6 $: 1% = 0,06 $).")


TODAY = dt.datetime.now(dt.timezone.utc).date()

if __name__ == "__main__":
    main()
