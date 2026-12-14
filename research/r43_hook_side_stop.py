"""Vòng 43 – Bắt râu sập: vì sao 3 tuần qua lệnh SHORT (bán cú vọt) lỗ trên tiền thật, và cấu hình nào sửa được? (Jason 15/12/2026: "critical review kết quả 2–3 tuần qua").
Sổ tiền thật 01/11–14/12: Long (bắt cú sập) 90 lệnh TB +1,05%, Short (bán cú vọt) 75 lệnh TB −0,17% (21 ngày gần nhất −1,19%); 2 lệnh chạm cắt lỗ −35% = −7,5 USDT.
Dữ liệu như vòng 7/38 (mọi cú sốc từ 01/2025, nến 1 phút, khớp 2 mức chờ, thoát đang chạy: 60 phút + đuổi lời 1,5%/1%). Thử:
  1) Long vs Short theo THÁNG (để biết Short lỗ gần đây là do thị trường hay do khớp lệnh thật)
  2) cắt lỗ thảm hoạ 35% (đang chạy) → 25 / 20 / 15 / 10 / 7% (lệnh cắt lỗ trượt thêm 0,3%) – riêng Long, riêng Short, và Long 35% + Short chặt hơn
  3) bỏ Short khi coin ĐANG BƠM: 24 giờ trước cú vọt đã tăng ≥ 20 / 30 / 50%, hoặc 4 giờ trước đã tăng ≥ 5 / 8%
  4) chỉ Long · Short nửa cỡ
Danh mục như bot (tối đa 6 lệnh, dừng ngày −3%, 2,5% vốn/chân). Chạy: python research/r43_hook_side_stop.py (qua research.yml)."""
import concurrent.futures as cf
import gzip
import json
import math
import os
import sys
import time

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round7.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import round6 as R6  # noqa: E402
import r28_hook_tradfi as R28  # noqa: E402,F401  (vá R6.load để nhận diện hợp đồng cổ phiếu)

DS, W, HMAX = (1.5, 2.0), 8, 65
A, G, H0 = 150, 100, 60
STOPS = (35, 25, 20, 15, 10, 7)
XSLIP = 30.0      # bps trượt thêm cho lệnh cắt lỗ (giá đang chạy mạnh)


def sim(fav, adv, o_all, S):
    peak = 0.0
    for k in range(H0):
        a, f = adv[k], fav[k]
        if a <= -S * 100:
            return -S * 100 - R6.IN_M - R6.OUT_S - XSLIP
        if peak >= A and a <= peak - G:
            return peak - G - R6.IN_M - R6.OUT_S
        peak = max(peak, f)
    return o_all[H0] - R6.IN_M - R6.OUT_T


def process(s):
    try:
        d = R6.load(s)
    except Exception:  # noqa: BLE001
        return []
    if d is None or len(d) < 3000:
        return []
    c = d.c.ffill().values; o = d.o.fillna(d.c.ffill()).values; h = d.h.fillna(d.c.ffill()).values; l = d.l.fillna(d.c.ffill()).values
    qv = d.qv.fillna(0).values; ok = d.c.notna().values; t0 = int(d.index[0]); n = len(d)
    r = np.diff(np.log(c), prepend=np.log(c[0]))
    sd = pd.Series(r).rolling(60, min_periods=40).std().shift(1).values
    mq = pd.Series(qv).rolling(60, min_periods=40).median().shift(1).values
    q24 = pd.Series(qv).rolling(1440, min_periods=600).sum().shift(1).values
    z = np.abs(r) / sd
    base = (z >= 4) & (np.abs(r) * 1e4 >= 300) & ok & (q24 >= 2e6)
    raw8 = np.flatnonzero(base & (qv >= 8 * mq))
    out = []
    for i in E.dedupe(raw8, 30):
        if i < 1442 or i + 2 + W + HMAX >= n:
            continue
        side = -1 if r[i] > 0 else 1; c0 = c[i]; mv = abs(math.expm1(r[i]))
        rec = dict(s=s, T=int(t0 + i), side=side, R=round(float(abs(r[i]) * 1e4)), prior6=int(((raw8 < i) & (raw8 >= i - 360)).sum()),
                   r15=round(float(side * (c[i - 1] / c[i - 16] - 1) * 1e4)), r4h=round(float(side * (c0 / c[i - 240] - 1) * 1e4)),
                   ch24=round(float((c[i - 1] / c[i - 1441] - 1) * 100), 1), ch4=round(float((c[i - 1] / c[i - 241] - 1) * 100), 1), res={})
        for D in DS:
            L = c0 * (1 - side * D * mv); Lt = L * (1 - side * R6.THR / 1e4); fill = None
            for j in range(i + 1, i + 1 + W):
                if (side > 0 and l[j] < Lt) or (side < 0 and h[j] > Lt):
                    fill = j; break
            if fill is None:
                continue
            seg_h, seg_l = h[fill + 1:fill + 1 + HMAX], l[fill + 1:fill + 1 + HMAX]
            pn = lambda px: side * (px / L - 1) * 1e4  # noqa: E731
            fav = pn(seg_h) if side > 0 else pn(seg_l); adv = pn(seg_l) if side > 0 else pn(seg_h)
            o_all = pn(o[fill + 1:fill + 2 + HMAX])
            x = {f"s{S}": round(float(sim(fav, adv, o_all, S)), 1) for S in STOPS}
            x["f"] = int(fill - i); x["mae"] = round(float(min(0.0, adv[:H0].min())))
            rec["res"][str(D)] = x
        out.append(rec)
    return out


def main():
    t00 = time.time(); syms = E.list_symbols(); E.log(f"{len(syms)} mã")
    evs = []
    with cf.ThreadPoolExecutor(32) as ex:
        for k, out in enumerate(ex.map(process, syms)):
            evs += out
            if k % 100 == 0:
                E.log(f"  … {k}/{len(syms)} mã, {len(evs)} cú sốc, {time.time() - t00:.0f}s")
    with gzip.open(os.path.join(E.OUT, "round43.json.gz"), "wt") as f:
        json.dump(evs, f, ensure_ascii=False, default=float)
    analyze(evs)


def analyze(evs):
    X = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    X["ts"] = pd.to_datetime(X["T"] * 60, unit="s", utc=True)
    X["vnday"] = (X.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d")
    X["half"] = X.ts.dt.year.astype(str) + np.where(X.ts.dt.month <= 6, "H1", "H2")
    X["mon"] = X.ts.dt.strftime("%Y-%m")
    DAYS = (X["T"].max() - X["T"].min()) / 1440; TL = X.ts.max() - pd.Timedelta(days=45)
    CUR = (X.prior6 == 0) & ((X.side > 0) | (X.r15 <= 100)) & (X.r4h > -1000)      # bộ lọc đang chạy
    LG, SH = X.side > 0, X.side < 0

    def run(mask, exL, exS, name, cap=6, dstop=3.0, sz=0.025, szS=None):
        x = X[mask]; eq = 1.0; peak = 1.0; dd = 0.0; open_ = []; day = None; day0 = 1.0; paused = False; n = 0; tr = []; hv = {}; rec = []
        for r in x.itertuples(index=False):
            t = r.T; still = []
            for (tc, pnl, hf) in sorted(open_):
                if tc <= t:
                    eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
                else:
                    still.append((tc, pnl, hf))
            open_ = still
            if r.vnday != day:
                day = r.vnday; day0 = eq; paused = False
            if not paused and (eq / day0 - 1) * 100 <= -dstop:
                paused = True
            if paused or len(open_) >= cap or not r.res:
                continue
            ex = exL if r.side > 0 else exS; s1 = sz if (r.side > 0 or szS is None) else szS
            legs = list(r.res.values()); pnl = sum(l[ex] / 1e4 * s1 for l in legs)
            open_.append((t + max(l["f"] for l in legs) + 61, pnl, r.half)); n += len(legs); tr += [l[ex] for l in legs]
            if r.ts >= TL:
                rec += [l[ex] for l in legs]
        for (tc, pnl, hf) in open_:
            eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
        a = np.array(tr) if tr else np.zeros(1); b = np.array(rec) if rec else np.zeros(1)
        print(f"{name:<40} {n:>5} lệnh ({n / DAYS:4.1f}/ngày) · TB {a.mean():+6.1f} bps · thắng {(a > 0).mean() * 100:4.1f}% · lỗ≥10%: {(a <= -1000).mean() * 100:4.1f}% · TỔNG {(eq - 1) * 100:+7.1f}% · sụt {dd * 100:5.1f}% · "
              + " ".join(f"{k}:{(v - 1) * 100:+.1f}%" for k, v in sorted(hv.items())) + f" · 45 ngày cuối: {len(rec)} lệnh TB {b.mean():+.1f}")

    print(f"\n{len(X)} cú sốc · {DAYS:.0f} ngày · tới {X.ts.max():%d/%m/%Y} · bộ lọc đang chạy · tối đa 6 lệnh · dừng ngày 3% · 2,5% vốn/chân · cắt lỗ trượt thêm {XSLIP:.0f} bps")
    print("\n== 1) Đang chạy (cắt lỗ 35%): chung · chỉ Long · chỉ Short")
    run(CUR, "s35", "s35", "đang chạy – cả 2 chiều"); run(CUR & LG, "s35", "s35", "chỉ Long (bắt cú sập)"); run(CUR & SH, "s35", "s35", "chỉ Short (bán cú vọt)")
    print("\n   Theo tháng (bps/chân, số chân) – Long | Short")
    legs = [(r.mon, r.side, l["s35"]) for r in X[CUR].itertuples(index=False) for l in (r.res or {}).values()]
    Lm = pd.DataFrame(legs, columns=["mon", "side", "v"])
    for mon, g in list(Lm.groupby("mon"))[-9:]:
        a, b = g[g.side > 0].v, g[g.side < 0].v
        print(f"   {mon}  Long {a.mean():+7.1f} ({len(a):>3}, thắng {(a > 0).mean() * 100:3.0f}%) | Short {b.mean():+7.1f} ({len(b):>3}, thắng {(b > 0).mean() * 100:3.0f}%, lỗ≥10%: {(b <= -1000).sum()})")
    print("\n== 2) Cắt lỗ chặt hơn")
    for S in STOPS[1:]:
        run(CUR, f"s{S}", f"s{S}", f"cắt lỗ {S}% cả 2 chiều")
    for S in STOPS[1:]:
        run(CUR, "s35", f"s{S}", f"Long 35% · Short cắt {S}%")
    for S in STOPS[1:]:
        run(CUR & SH, "s35", f"s{S}", f"  riêng Short – cắt {S}%")
    for S in (20, 10):
        run(CUR & LG, f"s{S}", "s35", f"  riêng Long – cắt {S}%")
    print("\n== 3) Bỏ Short khi coin đang bơm sẵn")
    for th in (20, 30, 50):
        run(CUR & (LG | (X.ch24 < th)), "s35", "s35", f"bỏ Short nếu 24 giờ trước đã +{th}%")
    for th in (5, 8):
        run(CUR & (LG | (X.ch4 < th)), "s35", "s35", f"bỏ Short nếu 4 giờ trước đã +{th}%")
    for th in (20, 30):
        run(CUR & (LG | (X.ch24 < th)), "s35", "s15", f"bỏ Short 24g +{th}% & Short cắt 15%")
    print("\n   Short theo mức tăng 24 giờ trước cú vọt (bps/chân, cắt lỗ 35%)")
    Sx = [(r.ch24, l["s35"]) for r in X[CUR & SH].itertuples(index=False) for l in (r.res or {}).values()]
    Sd = pd.DataFrame(Sx, columns=["ch", "v"])
    for lo, hi in ((-999, 0), (0, 10), (10, 20), (20, 30), (30, 50), (50, 9999)):
        g = Sd[(Sd.ch >= lo) & (Sd.ch < hi)].v
        if len(g):
            print(f"   {lo:>5} … {hi:<5}% {len(g):>5} chân · TB {g.mean():+7.1f} · thắng {(g > 0).mean() * 100:4.1f}% · lỗ≥10%: {(g <= -1000).mean() * 100:4.1f}% · tệ nhất {g.min():+.0f}")
    print("\n== 4) Cỡ lệnh theo chiều")
    run(CUR, "s35", "s35", "Short nửa cỡ (1,25%/chân)", szS=0.0125)
    run(CUR & (LG | (X.ch24 < 30)), "s35", "s35", "Long gấp rưỡi cỡ (3,75%) + bỏ Short 24g +30%", sz=0.0375, szS=0.025)
    print("\nGhi chú: bps theo giá trị lệnh, sau phí. 'lỗ≥10%' = tỉ lệ chân lỗ từ 10% trở lên. 45 ngày cuối = 45 ngày gần nhất của dữ liệu.")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].endswith(".gz"):
        analyze(json.load(gzip.open(sys.argv[1], "rt")))
    else:
        main()
