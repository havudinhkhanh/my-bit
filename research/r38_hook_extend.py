"""Vòng 38 – Bắt râu sập: hết 60 phút mà CHƯA LỜI thì gia hạn từng 5 phút theo xu hướng có tốt hơn không? (Jason 15/12/2026:
"nếu bắt râu sập, mà 60p chưa lời việc tiếp tục gia hạn 5p rồi gia hạn tiếp dựa vào xu hướng liệu có làm kết quả tốt hơn").
Dữ liệu như vòng 7/29 (mọi cú sốc từ 01/2025, nến 1 phút, khớp 2 mức chờ, cắt lỗ thảm hoạ 35%), cách thoát nền = đang chạy:
giữ 60 phút + cắt lỗ đuổi (lời ≥ 1,5% thì trả lại tối đa 1%). Phút 60 (rồi mỗi 5 phút): lời ròng > 0 → đóng; chưa lời → gia hạn 5 phút NẾU
  any  luôn gia hạn (chờ hoà vốn) · mom5  5 phút qua giá đi đúng hướng lệnh · mom15  15 phút qua đi đúng hướng · ma15  giá đang tốt hơn TB 15 phút
… tới tối đa 90 / 120 / 180 phút. Trong lúc gia hạn vẫn chạy cắt lỗ đuổi + cắt lỗ thảm hoạ.
Thêm: kết quả theo độ lớn cú sốc (TAIKO 14/12 vọt 10,3% rồi chạy tiếp +35%) và thử bỏ cú sốc ≥ 8% / ≥ 10%.
Chạy: python research/r38_hook_extend.py (qua research.yml)."""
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

DS, W, HMAX = (1.5, 2.0), 8, 185
A, G, H0 = 150, 100, 60
MODES = ("any", "mom5", "mom15", "ma15")
CAPS = (90, 120, 180)
RULES = ["base"] + [f"{m}-{c}" for m in MODES for c in CAPS] + ["t90", "t120"]


def sim(rule, fav, adv, o_all):
    """→ (bps ròng, phút giữ). fav/adv: lời/lỗ tốt nhất/xấu nhất từng nến sau nến khớp; o_all[k]: lời/lỗ ở giá mở nến k."""
    if rule.startswith("t"):
        mode, cap, t_end = None, int(rule[1:]), int(rule[1:])
    elif rule == "base":
        mode, cap, t_end = None, H0, H0
    else:
        mode, cap = rule.split("-"); cap = int(cap); t_end = H0
    peak, k = 0.0, 0
    while True:
        while k < t_end:
            a, f = adv[k], fav[k]
            if a <= -R6.CAT:
                return -R6.CAT - R6.IN_M - R6.OUT_S, k + 1
            if peak >= A and a <= peak - G:
                return peak - G - R6.IN_M - R6.OUT_S, k + 1
            peak = max(peak, f); k += 1
        p = o_all[t_end]; net = p - R6.IN_M - R6.OUT_T
        if mode is None or net > 0 or t_end + 5 > cap:
            return net, t_end
        ok = {"any": True, "mom5": p > o_all[t_end - 5], "mom15": p > o_all[t_end - 15], "ma15": p > float(np.mean(o_all[t_end - 15:t_end + 1]))}[mode]
        if not ok:
            return net, t_end
        t_end += 5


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
        if i < 1440 or i + 2 + W + HMAX >= n:
            continue
        side = -1 if r[i] > 0 else 1; c0 = c[i]; mv = abs(math.expm1(r[i]))
        rec = dict(s=s, T=int(t0 + i), side=side, R=round(float(abs(r[i]) * 1e4)), prior6=int(((raw8 < i) & (raw8 >= i - 360)).sum()),
                   r15=round(float(side * (c[i - 1] / c[i - 16] - 1) * 1e4)), r4h=round(float(side * (c0 / c[i - 240] - 1) * 1e4)), res={})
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
            x = {}
            for k in RULES:
                v, hh = sim(k, fav, adv, o_all); x[k] = round(float(v), 1); x[k + "_h"] = int(hh)
            x["f"] = int(fill - i); x["o60"] = round(float(o_all[H0] - R6.IN_M - R6.OUT_T), 1)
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
    with gzip.open(os.path.join(E.OUT, "round38.json.gz"), "wt") as f:
        json.dump(evs, f, ensure_ascii=False, default=float)
    analyze(evs)


def analyze(evs):
    X = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    X["ts"] = pd.to_datetime(X["T"] * 60, unit="s", utc=True)
    X["vnday"] = (X.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d")
    X["yr"] = X.ts.dt.year.astype(str)
    DAYS = (X["T"].max() - X["T"].min()) / 1440
    CUR = (X.prior6 == 0) & ((X.side > 0) | (X.r15 <= 100)) & (X.r4h > -1000)      # bộ lọc đang chạy

    def run(mask, ex, name, cap=6, dstop=3.0, sz=0.025):
        x = X[mask]; eq = 1.0; peak = 1.0; dd = 0.0; open_ = []; day = None; day0 = 1.0; paused = False; n = 0; tr = []; hv = {}; ext = 0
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
            legs = list(r.res.values()); pnl = sum(l[ex] / 1e4 * sz for l in legs)
            open_.append((t + max(l["f"] + l[ex + "_h"] for l in legs) + 1, pnl, r.yr)); n += len(legs); tr += [l[ex] for l in legs]
            ext += sum(1 for l in legs if l[ex + "_h"] > H0)
        for (tc, pnl, hf) in open_:
            eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
        a = np.array(tr) if tr else np.zeros(1)
        print(f"{name:<26} {n:>5} lệnh · TB {a.mean():+6.1f} bps · thắng {(a > 0).mean() * 100:4.1f}% · gia hạn {ext:>4} · TỔNG {(eq - 1) * 100:+7.1f}% · sụt {dd * 100:5.1f}% · "
              + " ".join(f"{k}:{(v - 1) * 100:+.1f}%" for k, v in sorted(hv.items())))

    print(f"\n{len(X)} cú sốc · {DAYS:.0f} ngày · bộ lọc đang chạy · tối đa 6 lệnh · dừng ngày 3% · cỡ 2,5%/chân")
    print("\n== Cách thoát: base = đang chạy (60 phút + đuổi lời 1,5%/1%) · <kiểu>-<tối đa phút> = gia hạn 5 phút khi chưa lời")
    for ex in RULES:
        run(CUR, ex, ex)

    legs = [(r.yr, r.R, l) for r in X[CUR].itertuples(index=False) for l in (r.res or {}).values()]
    L60 = [(y, l) for y, _, l in legs if l["base_h"] >= H0 and l["base"] <= 0]      # chân hết 60 phút mà còn lỗ (đúng nhóm được gia hạn)
    print(f"\n== Riêng {len(L60)} chân hết 60 phút còn lỗ: lời/lỗ TB nếu gia hạn (bps/chân, so với đóng ở phút 60)")
    for ex in RULES[1:]:
        dv = [l[ex] - l["base"] for _, l in L60]
        by = {}
        for (y, l), v in zip(L60, dv):
            by.setdefault(y, []).append(v)
        print(f"  {ex:<10} TB {np.mean(dv):+6.1f} · tốt hơn {np.mean([v > 0 for v in dv]) * 100:4.1f}% · tệ hơn {np.mean([v < 0 for v in dv]) * 100:4.1f}% · "
              + " ".join(f"{y}: {np.mean(v):+.1f} ({len(v)})" for y, v in sorted(by.items())))

    print("\n== Theo độ lớn cú sốc (cách thoát đang chạy), bps/chân")
    for lo, hi in ((300, 500), (500, 800), (800, 1000), (1000, 1500), (1500, 99999)):
        z = [l["base"] for _, R, l in legs if lo <= R < hi]
        if z:
            print(f"  {lo / 100:>4.0f}–{min(hi, 99999) / 100:<5.0f}% {len(z):>5} chân · TB {np.mean(z):+6.1f} · thắng {np.mean([v > 0 for v in z]) * 100:4.1f}% · "
                  f"tệ nhất {min(z):+.0f} · lỗ ≥ 10%: {sum(1 for v in z if v <= -1000)}")
    print("\n== Bỏ cú sốc quá lớn (cách thoát đang chạy)")
    for cut in (800, 1000, 1500):
        run(CUR & (X.R < cut), "base", f"bỏ cú sốc ≥ {cut / 100:.0f}%")
    run(CUR & (X.R < 1000) & (X.side > 0) | CUR & (X.side < 0) & (X.R < 1000), "base", "bỏ ≥10% (cả 2 chiều)")
    run(CUR & ((X.side > 0) | (X.R < 1000)), "base", "bỏ Short vọt ≥ 10%")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].endswith(".gz"):
        analyze(json.load(gzip.open(sys.argv[1], "rt")))
    else:
        main()
