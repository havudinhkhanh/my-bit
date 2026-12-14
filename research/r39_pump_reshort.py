"""Vòng 39 – Short coin vừa bơm mà BỊ QUÉT (thanh lý x1 cô lập): chờ X giờ / X ngày rồi Short lại có gỡ được bớt lỗ không? (Jason 15/12/2026:
"nếu short coin vừa bơm mà bị quét, việc sau x ngày x giờ vô lại, chờ short tiếp có gỡ được bớt lỗ không").
1) Sự kiện như vòng 36 (bơm ≥ 120% trong 1 ngày, khối lượng ≥ 10 triệu USD, gộp cùng coin 14 ngày, giữ cả mã bị huỷ niêm yết), 2 cách vào:
   D2 = vào giá mở ngày sau ngày bơm (đang chạy) · GB = bơm ≥ 150%, chờ giá trả lại ≥ 1/3 cú bơm (tuỳ chọn gb). x1 cô lập, giữ 7 ngày.
   Thanh lý: lỗ giá ≥ ký quỹ còn lại − 2,5% ký quỹ duy trì, funding phải trả trừ dần vào ký quỹ (như vòng 36).
2) Lệnh bị thanh lý → nến 1 PHÚT quanh lúc đó, tìm đúng phút bị quét, rồi thử vào lại (Short x1, giữ 7 ngày, cùng cách tính thanh lý):
   W<h>  chờ h giờ sau khi bị quét (1 · 4 · 12 · 24 · 48 · 72 · 120 · 168)
   DR<p> chờ giá rơi ≥ p% từ đỉnh sau khi bị quét (15 · 25 · 35%), tối đa 14 ngày
   BL    chờ giá đóng nến giờ quay lại DƯỚI giá thanh lý cũ (đợt bơm hụt hơi), tối đa 14 ngày
   So với: lệnh Short đầu tiên của các sự kiện KHÔNG bị quét (cùng cách vào) – để biết vào lại có tốt hơn Short bình thường không.
Lời tính trên Ô VỐN (lệnh = cả ô). Lệnh đóng trong tháng này bị bỏ (chưa có funding).
Chạy: python research/r39_pump_reshort.py (qua research.yml)."""
import concurrent.futures as cf
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round39.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r35_pump_grid as R35  # noqa: E402
import r36_pump_robust as R36  # noqa: E402

TODAY = dt.date.today()
MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
CUT = pd.Timestamp("2026-01-01", tz="UTC")
COST, MM, HOLD_M = 30.0, 0.025, 7 * 1440
WAITS = (1, 4, 12, 24, 48, 72, 120, 168)
DROPS = (0.15, 0.25, 0.35)
VARS = [f"W{h}" for h in WAITS] + [f"DR{int(p * 100)}" for p in DROPS] + ["BL"]


def load1m(s, t_from, t_to):
    """nến 1 phút [t_from, t_to) (pd.Timestamp UTC) → DataFrame index = phút epoch, cột o h l c (đã điền chỗ trống)"""
    L = []; cur = TODAY.replace(day=1)
    for m in pd.period_range(t_from.tz_localize(None), t_to.tz_localize(None), freq="M"):
        if m.start_time.date() < cur:
            L.append(E.fetch(s, "monthly", m.strftime("%Y-%m")))
        else:
            d = max(m.start_time.date(), t_from.date())
            while d < min(TODAY, t_to.date() + dt.timedelta(days=1)):
                L.append(E.fetch(s, "daily", d.isoformat())); d += dt.timedelta(days=1)
    L = [x for x in L if x is not None and len(x)]
    if not L:
        return None
    d = pd.concat(L).drop_duplicates("t").sort_values("t").set_index("t")
    a, b = int(t_from.value // 60e9), int(t_to.value // 60e9)
    d = d[(d.index >= a) & (d.index < b)]
    if not len(d):
        return None
    d = d.reindex(np.arange(int(d.index.min()), int(d.index.max()) + 1))
    c = d.c.ffill(); return pd.DataFrame(dict(o=d.o.fillna(c), h=d.h.fillna(c), l=d.l.fillna(c), c=c), index=d.index)


def short1m(M, k0, fu):
    """Short x1 vào giá mở phút k0 (vị trí trong M), giữ 7 ngày → dict(r, wiped, t0, t1) hoặc None nếu dữ liệu chưa đủ"""
    o, h, c, T = M.o.values, M.h.values, M.c.values, M.index.values
    e = o[k0]; t0 = pd.Timestamp(int(T[k0]) * 60, unit="s", tz="UTC"); end = min(len(M), k0 + HOLD_M); day = None; room = 1 - MM; fund = 0.0
    for k in range(k0, end):
        tk = int(T[k]) // 1440
        if tk != day:
            day = tk
            if fu is not None:
                fund = fu.sum(t0, pd.Timestamp((tk + 1) * 86400, unit="s", tz="UTC"))      # tới hết ngày đang xét (hơi bi quan như vòng 36)
            room = 1 + min(fund, 0.0) - MM
        if h[k] >= e * (1 + max(room, 0.0)):
            return dict(r=-1.0, wiped=True, t0=t0, t1=pd.Timestamp(int(T[k]) * 60, unit="s", tz="UTC"), e=e)
    if k0 + HOLD_M >= len(M):
        last = pd.Timestamp(int(T[-1]) * 60, unit="s", tz="UTC")
        if last >= pd.Timestamp(TODAY, tz="UTC") - pd.Timedelta(days=2):
            return None      # còn chạy tới hôm nay
        xp, t1 = c[-1], last      # mã ngừng giao dịch → đóng ở giá cuối
    else:
        xp, t1 = o[k0 + HOLD_M], pd.Timestamp(int(T[k0 + HOLD_M]) * 60, unit="s", tz="UTC")
    f = fu.sum(t0, t1) if fu is not None else 0.0
    return dict(r=max(-1.0, -(xp / e - 1) + f - COST / 1e4), wiped=False, t0=t0, t1=t1, e=e)


def reentry(M, kw, var, liq):
    """vị trí phút vào lại theo biến thể, hoặc None"""
    n = len(M); lim = min(n - 1, kw + 14 * 1440)
    if var[0] == "W":
        k = kw + int(var[1:]) * 60
        return k if k < n else None
    h, c = M.h.values, M.c.values
    if var.startswith("DR"):
        p = int(var[2:]) / 100; pk = h[kw]
        for k in range(kw + 1, lim):
            pk = max(pk, h[k])
            if c[k] <= pk * (1 - p):
                return k + 1
        return None
    for k in range(kw + 60, lim, 60):      # BL: đóng nến giờ dưới giá thanh lý cũ
        if c[k - 1] < liq:
            return k
    return None


def one(job):
    s, d_wipe, fuF, e0, liq0 = job
    M = load1m(s, d_wipe - pd.Timedelta(days=1), d_wipe + pd.Timedelta(days=24))
    if M is None:
        return None
    day0 = int(d_wipe.value // 60e9)
    hit = np.flatnonzero((M.index.values >= day0) & (M.h.values >= liq0))
    if not len(hit):
        return None
    kw = int(hit[0]); out = dict(s=s, tw=pd.Timestamp(int(M.index.values[kw]) * 60, unit="s", tz="UTC"))
    for v in VARS:
        k = reentry(M, kw, v, liq0)
        t = short1m(M, k, fuF) if k is not None and k < len(M) - 1 else None
        if t is not None and t["t1"] < MS:
            out[v] = t
    return out


def main():
    data = R30.load()
    ev = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values; last = None
        for i in np.where((g >= 1.2) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 1 >= len(df) or (df.d[i] - df.d[i - 3]).days != 3:
                continue
            if last is not None and (df.d[i] - df.d[last]).days <= 14:
                continue
            last = i; ev.append(dict(s=s, i=int(i), g1=g[i], d=df.d[i]))
    T = pd.DataFrame(ev).sort_values("d").reset_index(drop=True)
    trig = [(r.s, data[r.s].d[max(0, r.i - 1)], data[r.s].d[min(len(data[r.s]) - 1, r.i + 45)]) for r in T.itertuples()]
    FU = {s: R35.Fund(R34.prep_f(f)) for s, f in R30.funding_for(trig).items() if f is not None and len(f)}
    print(f"\n#### Vòng 39 – Short coin bơm bị quét rồi Short lại · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} sự kiện bơm ≥ 120%")

    for nm, pmin, how, gb in (("D2 bơm ≥120% vào ngày 2 (đang chạy)", 1.2, "D2", 0), ("D2 bơm ≥150%", 1.5, "D2", 0), ("GB bơm ≥150% chờ trả lại 1/3", 1.5, "GB", 1 / 3)):
        first, jobs = [], []
        for r in T[T.g1 >= pmin].itertuples():
            df = data[r.s]; j = R36.entry(df, r.i, how, gb)
            if j is None or j >= len(df):
                continue
            t = R36.sim(df, j, FU.get(r.s), 7, 1.0, False)
            if t is None or t["d1"] >= MS:
                continue
            first.append(dict(s=r.s, r=t["r"], wiped=t["wiped"], d0=t["d0"]))
            if t["wiped"]:
                e0 = df.o[j]; fu = FU.get(r.s); fund = fu.sum(df.d[j], t["d1"] + pd.Timedelta(days=1)) if fu is not None else 0.0
                jobs.append((r.s, t["d1"], fu, e0, e0 * (1 + max(1 + min(fund, 0.0) - MM, 0.0))))
        F = pd.DataFrame(first)
        with cf.ThreadPoolExecutor(16) as ex:
            res = [x for x in ex.map(one, jobs) if x]
        ok = F[~F.wiped]
        print(f"\n== {nm}: {len(F)} lệnh Short đầu · bị quét {F.wiped.sum()} ({F.wiped.mean() * 100:.0f}%) · lệnh không bị quét TB {ok.r.mean() * 100:+.1f}%/ô, thắng {(ok.r > 0).mean() * 100:.0f}%"
              f" · tìm được phút bị quét {len(res)}/{len(jobs)}")
        print(f"   {'vào lại':<8}{'lệnh':>5}{'TB/ô':>8}{'trung vị':>9}{'thắng':>7}{'bị quét lần 2':>14}{'gỡ ≥ 1/2 lỗ':>12}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}  · tổng cả 2 lệnh TB")
        for v in VARS:
            L = [x[v] for x in res if v in x]
            if len(L) < 5:
                print(f"   {v:<8}{len(L):>5}  (quá ít)"); continue
            X = pd.DataFrame(L); a, b = X[X.t0 < CUT], X[X.t0 >= CUT]
            print(f"   {v:<8}{len(X):>5}{X.r.mean() * 100:+7.1f}%{X.r.median() * 100:+8.1f}%{(X.r > 0).mean() * 100:6.0f}%{X.wiped.mean() * 100:12.0f}%{(X.r >= 0.5).mean() * 100:11.0f}%"
                  f"  |{len(a):>6}{a.r.mean() * 100 if len(a) else np.nan:+7.1f}%{len(b):>6}{b.r.mean() * 100 if len(b) else np.nan:+7.1f}%  · {(-1 + X.r.mean()) * 100:+.0f}%")
        if res:
            print("   chi tiết (mã · bị quét lúc · W24 / DR25 / BL):")
            for x in sorted(res, key=lambda z: z["tw"])[-25:]:
                print(f"     {x['s']:<14}{x['tw']:%d/%m/%Y %H:%M}  " + " · ".join(f"{v} {x[v]['r'] * 100:+.0f}%{'💀' if x[v]['wiped'] else ''}" if v in x else f"{v} –" for v in ("W24", "DR25", "BL")))
    print("\nGhi chú: 'gỡ ≥ 1/2 lỗ' = lệnh vào lại lời ≥ 50% ô (bù được nửa ô đã mất). Lệnh x1 Short lời tối đa 100% nên KHÔNG thể gỡ hết 1 lần mất trắng bằng 1 lệnh cùng cỡ.")


if __name__ == "__main__":
    main()
