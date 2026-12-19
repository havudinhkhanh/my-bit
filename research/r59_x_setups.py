"""Vòng 59 – KIỂM CHỨNG CÁC CÁCH CHƠI FUTURES ĐANG ĐƯỢC BÀN NHIỀU TRÊN X (Jason 19/12/2026 "nghiên cứu cho tôi").
Bảng anh gửi: (1) bám xu hướng – chờ hồi về EMA, (2) phá kháng cự + chờ retest, (3) đánh trong biên (range), (4) funding cực đoan,
(5) khung quản trị: rủi ro cố định 1% / lệnh, tối đa 5 lệnh cùng lúc, đòn bẩy thấp, cỡ lệnh tính từ khoảng cách cắt lỗ.

Cách kiểm (mọi phương án dùng CÙNG khung 5):
  · dữ liệu nến 1 giờ Binance USDT-M 2023-07 → nay (cùng nguồn research/lab.py), nhóm coin = 30 / 50 mã khối lượng 30 ngày lớn nhất TÍNH TỚI HÔM TRƯỚC
  · tín hiệu ở giá ĐÓNG nến → vào ở giá MỞ nến kế (lệnh thị trường) hoặc giá mốc (lệnh chờ retest)
  · cắt lỗ / chốt lời dò trên nến 1 GIỜ; cùng 1 giờ chạm cả hai → tính CẮT LỖ (bảo thủ); giá mở nhảy qua cắt lỗ → khớp ở giá mở
  · phí taker 5 bps + trượt 1 bps (10 mã lớn) / 5 bps (mã khác) MỖI CHIỀU + funding thật theo ngày giữ
  · cỡ lệnh: rủi ro 1% tài sản (tài sản lúc vào) / khoảng cách cắt lỗ; mỗi lệnh tối đa 1× tài sản (5 lệnh → tối đa 5×); tối đa 5 lệnh mở, mỗi coin 1 lệnh
  · nhiều tín hiệu cùng lúc mà hết chỗ → ưu tiên coin khối lượng lớn hơn
In: số lệnh/tháng, % thắng, R trung bình sau phí, hệ số lời, lời kép/năm, sụt tối đa, Sharpe (ngày), từng năm, 2 giai đoạn, 365/90 ngày gần nhất.
Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402

BIG = 10 ** 9
RISK = 0.01
MAXN = 5
CAPX = 1.0      # mỗi lệnh tối đa 1× tài sản (danh nghĩa)


def hourly(parts, D):
    """ghép ma trận GIỜ (giờ × mã) theo đúng thứ tự mã của D – lab.build bỏ ma trận giờ nên làm lại ở đây"""
    H0 = parts[0][3]; NH = D.nd * 24; S = D.S
    A = {k: np.full((NH, S), np.nan, np.float32) for k in "ohlcq"}
    for ss, a, fd, h0, full in parts:
        o = h0 - H0; jj = [D.ix[s] for s in ss]; n = a["o"].shape[0]; n = max(0, min(n, NH - o))
        if n <= 0: continue
        for k in "ohlcq": A[k][o:o + n, jj] = a[k][:n]
    return A


def agg(A, n):
    NH, S = A["o"].shape; m = NH // n; r = lambda x: x[:m * n].reshape(m, n, S)  # noqa: E731
    with np.errstate(all="ignore"):
        o = r(A["o"])[:, 0]; c = r(A["c"])[:, -1]; h = np.nanmax(r(A["h"]), 1); l_ = np.nanmin(r(A["l"]), 1); q = np.nansum(r(A["q"]), 1)
    return dict(o=o, h=h, l=l_, c=c, q=q)


def ema(x, n): return pd.DataFrame(x).ewm(span=n, adjust=False, min_periods=n).mean().values


def atr(B, n=14):
    pc = np.vstack([B["c"][:1], B["c"][:-1]]); tr = np.nanmax(np.stack([B["h"] - B["l"], np.abs(B["h"] - pc), np.abs(B["l"] - pc)]), 0)
    return pd.DataFrame(tr).rolling(n, min_periods=n).mean().values


def first(m):
    if not len(m): return BIG
    i = int(np.argmax(m)); return i if m[i] else BIG


class Sim:
    def __init__(s, A, D):
        s.O, s.H, s.L, s.C = A["o"], A["h"], A["l"], A["c"]; s.D = D; s.NH = A["o"].shape[0]

    def exit(s, j, h, side, e, sl, tp, maxh, flag=None, lim=False):
        """vào lúc giờ h giá e → (giờ ra, giá ra, lý do). flag[giờ, mã] = True: thoát ở giá MỞ giờ kế (vd giá đóng cắt EMA)."""
        h1 = min(s.NH, h + maxh); Lw, Hh, Oo = s.L[h:h1, j], s.H[h:h1, j], s.O[h:h1, j]
        a = first((Lw <= sl) if side > 0 else (Hh >= sl))
        b = first((Hh >= tp) if side > 0 else (Lw <= tp)) if tp else BIG
        if lim and b == 0: bb = first(((Hh >= tp) if side > 0 else (Lw <= tp))[1:]); b = bb + 1 if bb < BIG else BIG      # lệnh chờ: giờ khớp không tính chốt lời (không biết chạm trước hay sau lúc khớp)
        f = first(flag[h:h1, j]) if flag is not None else BIG
        if a <= b and a <= f and a < BIG:
            o = Oo[a]; px = o if (np.isfinite(o) and a > 0 and ((side > 0 and o < sl) or (side < 0 and o > sl))) else sl; return h + a, px, "SL"
        if b < f and b < BIG: return h + b, tp, "TP"
        if f < BIG and h + f + 1 < s.NH and np.isfinite(s.O[h + f + 1, j]): return h + f + 1, float(s.O[h + f + 1, j]), "TR"
        cc = s.C[h:h1, j]; ok = np.flatnonzero(np.isfinite(cc))
        if not len(ok): return h, e, "NA"
        return h + ok[-1], float(cc[ok[-1]]), "TIME"


def run(name, sigs, sim, D, idx_days):
    """sigs: list (giờ vào, mã, chiều, giá vào, cắt lỗ, chốt lời|None, số giờ tối đa, flag) – đã có thứ tự ưu tiên trong cùng giờ.
    → mô phỏng danh mục 1% rủi ro, tối đa MAXN lệnh."""
    sigs = sorted(sigs, key=lambda z: (z[0], D.rank[min(z[0] // 24, D.nd - 1), z[1]]))
    openL = []; eq = 1.0; T = []; daypnl = np.zeros(D.nd); pend = []      # pend: (giờ ra, tiền lời/lỗ) – chỉ cộng vào tài sản khi lệnh ĐÃ ĐÓNG (sửa vòng 59b: trước cộng ngay lúc vào → lệnh sau dùng lời chưa có)
    for (h, j, side, e, sl, tp, maxh, flag, *lim) in sigs:
        openL = [o for o in openL if o[0] > h]
        for g_ in [p_ for p_ in pend if p_[0] <= h]: eq += g_[1]
        pend = [p_ for p_ in pend if p_[0] > h]
        if eq <= 0: break      # cháy tài khoản
        if len(openL) >= MAXN or any(o[1] == j for o in openL): continue
        d = h // 24
        if d >= D.nd or not np.isfinite(e) or e <= 0: continue
        slp = abs(e - sl) / e
        if not (0.003 <= slp <= 0.15): continue
        hx, px, why = sim.exit(j, h, side, e, sl, tp, maxh, flag, bool(lim and lim[0]))
        if why == "NA": continue
        dx = min(hx // 24, D.nd - 1); c = float(D.cost[min(d, D.nd - 1), j]) if np.isfinite(D.rank[d, j]) else 0.0010
        fd = np.nansum(D.F[d:dx + 1, j]) * max(1, hx - h) / (24 * (dx - d + 1)) if dx >= d else 0.0
        ret = side * (px / e - 1) - 2 * c - side * fd
        f = min(1.0, CAPX / (RISK / slp))      # đòn bẩy trần: lệnh cắt lỗ quá gần thì cỡ bị chặn → rủi ro < 1%
        R = ret / slp; gain = max(-eq, RISK * f * R * eq)
        T.append((d, dx, R * f, why, j, side)); daypnl[dx] += gain; pend.append((hx, gain))
        openL.append((hx, j))
    if not T: return dict(name=name, n=0)
    Rr = np.array([t[2] for t in T]); x = daypnl / np.maximum(1e-9, 1 + np.concatenate([[0], np.cumsum(daypnl)[:-1]]))
    sl = slice(D.ev0, D.nd); st = L.stats(x[sl], idx_days)
    cut = int(np.searchsorted(idx_days, pd.Timestamp("2025-07-01"))); a, b = L.stats(x[sl][:cut], idx_days[:cut]), L.stats(x[sl][cut:], idx_days[cut:])
    gw, gl = Rr[Rr > 0].sum(), -Rr[Rr < 0].sum(); months = (D.nd - D.ev0) / 30.4
    eqc = np.cumprod(1 + x[sl]); cagr = eqc[-1] ** (365 / len(eqc)) - 1
    why = pd.Series([t[3] for t in T]).value_counts(normalize=True).round(2).to_dict()
    return dict(x=x[sl], name=name, n=len(T), pm=len(T) / months, win=(Rr > 0).mean() * 100, R=Rr.mean(), pf=gw / gl if gl > 0 else np.inf, cagr=cagr * 100, dd=st["dd"], sh=st["sharpe"],
                s1=a.get("sharpe", np.nan), s2=b.get("sharpe", np.nan), d365=st["d365"], d90=st["d90"], by=st["by"], why=why, long=np.mean([t[5] > 0 for t in T]) * 100)


def main():
    syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]:
            v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = L.build(parts); A = hourly(parts, D); sim = Sim(A, D); NH = A["o"].shape[0]
    idx_days = pd.DatetimeIndex(D.dates[D.ev0:]).normalize(); h_ev = D.ev0 * 24
    rk = lambda h, j, n: D.rank[min(h // 24, D.nd - 1), j] < n  # noqa: E731
    RES = []

    # ---------- (1) BÁM XU HƯỚNG – CHỜ HỒI VỀ EMA ----------
    for tfn, nb, ef, es, ep, sw, maxh in (("4H", 4, 50, 200, 50, 5, 20 * 24), ("1D", 24, 50, 200, 20, 10, 60 * 24)):
        B = agg(A, nb); E1, E2, EP = ema(B["c"], ef), ema(B["c"], es), ema(B["c"], ep)
        up = (B["c"] > E1) & (E1 > E2) & (E1 > np.vstack([E1[:3], E1[:-3]])); dn = (B["c"] < E1) & (E1 < E2) & (E1 < np.vstack([E1[:3], E1[:-3]]))
        tL = up & (B["l"] <= EP * 1.002) & (B["c"] > EP); tS = dn & (B["h"] >= EP * 0.998) & (B["c"] < EP)
        lo = pd.DataFrame(B["l"]).rolling(sw, min_periods=sw).min().values; hi = pd.DataFrame(B["h"]).rolling(sw, min_periods=sw).max().values
        fl_long = np.zeros((NH, D.S), bool); fl_short = np.zeros((NH, D.S), bool)      # trailing: giá đóng cắt EMA hồi
        xl = np.repeat(B["c"] < EP, nb, 0); xs = np.repeat(B["c"] > EP, nb, 0); m_ = min(NH, xl.shape[0])
        for k in range(nb - 1, m_, nb): fl_long[k] = xl[k]; fl_short[k] = xs[k]
        for uni in (30, 50):
            for ex in ("2R", "trail"):
                for sides in ("long", "both"):
                    S_ = []
                    for k, j in zip(*np.nonzero(tL | (tS if sides == "both" else False))):
                        h = (k + 1) * nb
                        if h < h_ev or h >= NH or not rk(h, j, uni): continue
                        side = 1 if tL[k, j] else -1; e = A["o"][h, j]; sl = (lo[k, j] * 0.998) if side > 0 else (hi[k, j] * 1.002)
                        if not (np.isfinite(e) and np.isfinite(sl)) or side * (e - sl) <= 0: continue
                        tp = e + side * 2 * abs(e - sl) if ex == "2R" else None
                        S_.append((h, j, side, float(e), float(sl), tp, maxh, None if ex == "2R" else (fl_long if side > 0 else fl_short)))
                    RES.append(run(f"1 Xu hướng {tfn} top{uni} {ex} {sides}", S_, sim, D, idx_days))

    # ---------- (2) PHÁ KHÁNG CỰ + CHỜ RETEST ----------
    for tfn, nb, lb, wait, maxh in (("4H", 4, 20, 6, 10 * 24), ("1H", 1, 48, 12, 4 * 24)):
        B = agg(A, nb) if nb > 1 else dict(o=A["o"], h=A["h"], l=A["l"], c=A["c"], q=A["q"])
        res = pd.DataFrame(B["h"]).rolling(lb, min_periods=lb).max().shift(1).values; sup = pd.DataFrame(B["l"]).rolling(lb, min_periods=lb).min().shift(1).values
        vq = pd.DataFrame(B["q"]).rolling(20, min_periods=20).mean().shift(1).values; AT = atr(B)
        bu = (B["c"] > res) & (B["q"] > 1.5 * vq); bd = (B["c"] < sup) & (B["q"] > 1.5 * vq)
        for uni, unm in ((2, "BTC+ETH"), (30, "top30")):
            for R_ in (2, 3):
                S_ = []
                for k, j in zip(*np.nonzero(bu | bd)):
                    side = 1 if bu[k, j] else -1; lv = res[k, j] if side > 0 else sup[k, j]; h0 = (k + 1) * nb
                    if h0 < h_ev or h0 >= NH: continue
                    if unm == "BTC+ETH" and D.syms[j] not in ("BTCUSDT", "ETHUSDT"): continue
                    if unm != "BTC+ETH" and not rk(h0, j, uni): continue
                    if not np.isfinite(AT[k, j]): continue
                    seg = A["l"][h0:h0 + wait * nb, j] if side > 0 else A["h"][h0:h0 + wait * nb, j]
                    i = first(seg <= lv * 1.001) if side > 0 else first(seg >= lv * 0.999)
                    if i >= BIG: continue
                    h = h0 + i; e = float(lv); sl = e - side * float(AT[k, j])
                    S_.append((h, j, side, e, sl, e + side * R_ * abs(e - sl), maxh, None, True))
                RES.append(run(f"2 Phá + retest {tfn} {unm} {R_}R", S_, sim, D, idx_days))

    # ---------- (3) ĐÁNH TRONG BIÊN 1 GIỜ ----------
    B = dict(o=A["o"], h=A["h"], l=A["l"], c=A["c"]); E50 = ema(B["c"], 50); RK30 = np.repeat(D.rank < 30, 24, 0)[:NH]
    for win, wmax in ((72, 0.12), (48, 0.08)):
        HH = pd.DataFrame(B["h"]).rolling(win, min_periods=win).max().shift(1).values; LL = pd.DataFrame(B["l"]).rolling(win, min_periods=win).min().shift(1).values
        w = (HH - LL) / ((HH + LL) / 2); flat = np.abs(E50 / np.vstack([E50[:24], E50[:-24]]) - 1) < 0.01
        okr = (w > 0.025) & (w < wmax) & flat
        S_ = []
        for side in (1, -1):
            lvl = LL + 0.1 * (HH - LL) if side > 0 else HH - 0.1 * (HH - LL)
            hit = okr & ((B["l"] <= lvl) if side > 0 else (B["h"] >= lvl)) & RK30
            hit = hit & ~np.vstack([np.zeros((1, D.S), bool), hit[:-1]])      # chỉ lần chạm đầu
            for h, j in zip(*np.nonzero(hit)):
                if h < h_ev or not rk(h, j, 30): continue
                e = float(lvl[h, j]); sl = float(LL[h, j] - 0.1 * (HH[h, j] - LL[h, j])) if side > 0 else float(HH[h, j] + 0.1 * (HH[h, j] - LL[h, j])); tp = float((HH[h, j] + LL[h, j]) / 2)
                S_.append((int(h), int(j), side, e, sl, tp, 48, None, True))
        RES.append(run(f"3 Biên 1H {win}h rộng<{wmax:.0%} top30", S_, sim, D, idx_days))

    # ---------- (4) FUNDING CỰC ĐOAN (giữ 1 ngày, tối đa 5 coin, cùng khung lab) ----------
    f8 = np.vstack([np.full((1, D.S), np.nan), D.F[:-1]]) / 3      # funding TB mỗi kỳ 8 giờ của HÔM TRƯỚC
    tr20 = D.C > ema(D.C, 20); tr20 = np.vstack([np.zeros((1, D.S), bool), tr20[:-1]])
    for flt in ("thuần", "+xu hướng"):
        for hold in (1, 3):
            W = np.zeros((D.nd, D.S)); held = {}      # mã → (chiều, ngày hết hạn) · tối đa MAXN vị thế cùng lúc
            for d in range(1, D.nd):
                held = {j: v for j, v in held.items() if v[1] > d}
                sc = np.where(D.elig[d] & (D.rank[d] < 50), f8[d], np.nan)
                sh = np.flatnonzero(sc > 0.0005); lg = np.flatnonzero(sc < -0.0003)
                if flt != "thuần": sh = sh[~tr20[d, sh]]; lg = lg[tr20[d, lg]]
                for _, j, s_ in sorted([(abs(sc[j]), j, -1) for j in sh] + [(abs(sc[j]), j, 1) for j in lg], reverse=True):
                    if len(held) >= MAXN: break
                    if j not in held: held[j] = (s_, d + hold)
                for j, (s_, _) in held.items(): W[d, j] = s_ / MAXN
            g, c, f, _, _ = L.pnl(D, W); x = (g - c + f)[D.ev0:]; st = L.stats(x, idx_days); cut = int(np.searchsorted(idx_days, pd.Timestamp("2025-07-01")))
            a, b = L.stats(x[:cut], idx_days[:cut]), L.stats(x[cut:], idx_days[cut:]); eqc = np.cumprod(1 + x)
            nact = int((np.abs(W[D.ev0:]) > 0).any(1).sum())
            RES.append(dict(name=f"4 Funding cực đoan {flt} giữ {hold}n", n=nact, pm=nact / ((D.nd - D.ev0) / 30.4), win=st["win"], R=np.nan, pf=np.nan, cagr=(eqc[-1] ** (365 / len(eqc)) - 1) * 100,
                            dd=st["dd"], sh=st["sharpe"], s1=a.get("sharpe", np.nan), s2=b.get("sharpe", np.nan), d365=st["d365"], d90=st["d90"], by=st["by"], why={}, long=np.nan))

    print(f"\n#### Vòng 59 – các cách chơi đang bàn trên X · {idx_days[0].date()} → {idx_days[-1].date()} · rủi ro {RISK:.0%}/lệnh, tối đa {MAXN} lệnh, mỗi lệnh ≤ {CAPX:g}× tài sản")
    print(f"{'phương án':<38} {'lệnh':>5} {'/tháng':>6} {'thắng':>6} {'R TB':>6} {'HS lời':>6} {'lãi kép/năm':>11} {'sụt':>6} {'Sharpe':>6} {'S gđ1':>6} {'S gđ2':>6} {'365n':>7} {'90n':>6} {'Long%':>5}")
    for r in RES:
        if not r.get("n"): print(f"{r['name']:<38} không có lệnh"); continue
        print(f"{r['name']:<38} {r['n']:>5d} {r['pm']:>6.1f} {r['win']:>5.1f}% {r['R']:>6.3f} {r['pf']:>6.2f} {r['cagr']:>10.1f}% {r['dd']:>5.1f}% {r['sh']:>6.2f} {r['s1']:>6.2f} {r['s2']:>6.2f} {r['d365']:>6.1f}% {r['d90']:>5.1f}% {r['long']:>5.0f}")
    print("\nTừng năm (%):")
    for r in RES:
        if r.get("n"): print(f"{r['name']:<38} {r['by']}  thoát: {r['why']}")
    print("\nS gđ1 = Sharpe 2023-07→2025-06 · S gđ2 = 2025-07→nay · R TB = lời/lỗ trung bình mỗi lệnh tính theo khoảng cắt lỗ, đã trừ phí & funding")


if __name__ == "__main__":
    main()
