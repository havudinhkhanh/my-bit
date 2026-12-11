"""Vòng 37 – Funding CỰC ÂM: Long / Short mà "lú lên 1 chút là cắt ngay", không chờ giờ đóng cố định (Jason 11/12/2026:
"nếu long/short funding cực âm, mà chơi theo kiểu lú lên 1 chút là cắt ngay, không chờ fix giờ cắt nữa, thì kết quả thế nào").

Dữ liệu: funding THẬT mọi hợp đồng USDT Binance (data.binance.vision, kể cả mã đã huỷ niêm yết) 01/2024 → hết tháng trước; nến 1 GIỜ quanh mỗi sự kiện.
Sự kiện: kỳ funding chốt âm hơn −T %/giờ (T = 0,1 → Short trả ≥ 0,8%/8 giờ; nhóm "rất cực" −0,3%/giờ), cùng coin cách nhau ≥ 7 ngày. Vào lệnh ở giá MỞ cây 1 giờ
bắt đầu đúng lúc chốt (đã biết mức funding) – x1, phí + trượt 30 bps khứ hồi, lệnh cắt lỗ trượt thêm 0,5% (đang ép giá, sổ lệnh mỏng). Cây 1 giờ chạm cả chốt & cắt → tính CẮT (bi quan).
Funding cộng / trừ theo từng kỳ chốt trong lúc giữ (Long NHẬN, Short TRẢ khi funding âm).
Cách chơi:
  Long  (ăn funding + ăn cú ép Short): chốt lời ngay khi giá lên +x% (1, 2, 3, 5, 10) · cắt lỗ −y% (3, 5, 10, 20, không) · giữ tối đa 8 / 24 / 72 / 168 giờ
  Short (đánh coin bị bơm, cắt NGAY khi lú lên): cắt lỗ +x% (1, 2, 3, 5, 10, 20) · chốt −y% (5, 10, 20, không) · giữ tối đa 24 / 72 / 168 giờ
  So với giữ cố định không cắt (24 / 72 / 168 giờ) – kiểu cũ.
Đo: TB/lệnh, trung vị, thắng, khoảng tin cậy 90% (bootstrap theo sự kiện), 2024–25 vs 2026, funding TB; tách nhóm coin vừa bơm ≥ 50%/3 ngày và mức −0,3%/giờ.
Chạy: python research/r37_negfund_tight.py (qua research.yml)."""
import concurrent.futures as cf
import datetime as dt
import itertools as it
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round37.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402

TODAY = dt.date.today()
START = "2024-01"
T0 = 0.1      # %/giờ
COST, SLIP = 0.003, 0.005
CUT = pd.Timestamp("2026-01-01", tz="UTC")
CACHE = os.path.join(E.CACHE, "h1"); os.makedirs(CACHE, exist_ok=True)


def months(a=START):
    y, m = map(int, a.split("-")); out = []
    while (y, m) < (TODAY.year, TODAY.month):
        out.append(f"{y}-{m:02d}"); m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def k1h(sym, m):
    p = os.path.join(CACHE, f"{sym}_{m}.pkl")
    if os.path.exists(p):
        return pd.read_pickle(p)
    b = E.get(f"{E.BASE}/monthly/klines/{sym}/1h/{sym}-1h-{m}.zip")
    df = E.parse(b) if b else None
    if df is not None:
        df = df[["t", "o", "h", "l", "c"]].copy(); df["t"] = pd.to_datetime(df.t * 60, unit="s", utc=True); df.to_pickle(p)
    return df


def prep_ev(K, i0, F):
    """mảng của 1 sự kiện: o/h/l 170 cây từ lúc vào · funding: giờ lệch so với lúc vào & tỉ lệ"""
    n = min(len(K), i0 + 170); t0 = K.t.iloc[i0]
    f = F[(F.t > t0) & (F.t <= t0 + pd.Timedelta(hours=170))]
    return dict(o=K.o.values[i0:n], h=K.h.values[i0:n], l=K.l.values[i0:n], fo=((f.t - t0).dt.total_seconds() / 3600).values, fr=f.r.values)


def sim(P, side, tp, sl, H):
    """side +1 Long / −1 Short · tp, sl: % dương (0 = không) → (lời theo giá trị lệnh, cách thoát, số giờ) hoặc None (chưa đủ dữ liệu)"""
    o, h, l = P["o"], P["h"], P["l"]; e = o[0]; n = len(o)
    if n <= H:
        return None
    a_up = (tp if side > 0 else sl); a_dn = (sl if side > 0 else tp)
    up = e * (1 + a_up / 100) if a_up else np.inf; dn = e * (1 - a_dn / 100) if a_dn else -np.inf
    hu = h[:H] >= up; hd = l[:H] <= dn
    ju = int(np.argmax(hu)) if hu.any() else H; jd = int(np.argmax(hd)) if hd.any() else H
    if ju == H and jd == H:
        xp = o[H]; how = "time"; j = H; fo_max = H
    else:
        loss_up = side < 0
        take_up = ju < jd or (ju == jd and loss_up)      # cùng cây → tính lỗ trước
        j = ju if take_up else jd
        if take_up:
            xp = max(up, o[j]) if j > 0 else up; how = "sl" if loss_up else "tp"
        else:
            xp = min(dn, o[j]) if j > 0 else dn; how = "tp" if loss_up else "sl"
        fo_max = j + 0.5
    fr = P["fr"][P["fo"] <= fo_max].sum()
    r = side * (xp / e - 1) - side * fr - COST - (SLIP if how == "sl" else 0.0)
    return max(r, -1.0), how, j + (0 if how == "time" else 1)


def main():
    syms = E.list_symbols(); M = months(); E.log(f"{len(syms)} mã · {len(M)} tháng funding")
    jobs = [(s, m) for s in syms for m in M]
    FF = {}
    with cf.ThreadPoolExecutor(64) as ex:
        for (s, m), df in zip(jobs, ex.map(lambda j: R30.fetch_f(*j), jobs)):
            if df is not None and len(df):
                FF.setdefault(s, []).append(df)
    FF = {s: R34.prep_f(pd.concat(L)) for s, L in FF.items()}
    E.log(f"funding: {len(FF)} mã")
    ev = []
    for s, F in FF.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        last = None
        for t, rh in zip(F.t[F.rh <= -T0], F.rh[F.rh <= -T0]):
            if last is not None and (t - last).days < 7:
                continue
            last = t; ev.append(dict(s=s, t=t, rh=rh))
    EV = pd.DataFrame(ev).sort_values("t").reset_index(drop=True)
    need = sorted({(r.s, m) for r in EV.itertuples() for m in {r.t.strftime("%Y-%m"), (r.t + pd.Timedelta(days=8)).strftime("%Y-%m"), (r.t - pd.Timedelta(days=4)).strftime("%Y-%m")} if m < TODAY.strftime("%Y-%m")})
    with cf.ThreadPoolExecutor(48) as ex:
        KK = dict(zip(need, ex.map(lambda k: k1h(*k), need)))
    KS = {}
    for (s, m), df in KK.items():
        if df is not None:
            KS.setdefault(s, []).append(df)
    KS = {s: pd.concat(L).drop_duplicates("t").sort_values("t").reset_index(drop=True) for s, L in KS.items()}
    rows = []
    for r in EV.itertuples():
        K = KS.get(r.s)
        if K is None:
            continue
        tv = K.t.values.astype("datetime64[ns]").astype(np.int64); i0 = int(np.searchsorted(tv, r.t.value, "left"))
        if i0 >= len(K) or abs(tv[i0] - r.t.value) > 3600e9 or i0 < 72:
            continue
        pre = K.o.values[i0] / K.o.values[i0 - 72] - 1
        rows.append(dict(s=r.s, t=r.t, rh=r.rh, pre=pre, P=prep_ev(K, i0, FF[r.s])))
    X = pd.DataFrame(rows)
    print(f"\n#### Vòng 37 – funding cực âm (≤ −{T0}%/giờ) · {X.t.min():%d/%m/%Y} → {X.t.max():%d/%m/%Y} · {len(X)} sự kiện · {X.s.nunique()} mã "
          f"· trong đó coin vừa bơm ≥ 50%/3 ngày: {(X.pre >= 0.5).sum()} · rất cực (≤ −0,3%/giờ): {(X.rh <= -0.3).sum()}")
    print("x1, phí + trượt 30 bps khứ hồi, cắt lỗ trượt thêm 0,5%, cùng cây chạm cả chốt & cắt → tính cắt. % theo giá trị lệnh, đã gồm funding.")

    rng = np.random.default_rng(5)
    def ci(v):
        if len(v) < 10:
            return np.nan, np.nan
        B = np.array([rng.choice(v, len(v)).mean() for _ in range(2000)]); return np.percentile(B, 5), np.percentile(B, 95)

    def run(side, tp, sl, H, sub):
        L = []
        for r in sub.itertuples():
            o = sim(r.P, side, tp, sl, H)
            if o:
                L.append((o[0], o[1], o[2], r.t))
        if len(L) < 15:
            return None
        R = pd.DataFrame(L, columns=["r", "how", "h", "t"]); a, b = R[R.t < CUT], R[R.t >= CUT]; lo, hi = ci(R.r.values)
        return dict(n=len(R), m=R.r.mean(), lo=lo, hi=hi, md=R.r.median(), w=(R.r > 0).mean(), sl=(R.how == "sl").mean(), tp=(R.how == "tp").mean(), hh=R.h.mean(),
                    n1=len(a), m1=a.r.mean() if len(a) else np.nan, n2=len(b), m2=b.r.mean() if len(b) else np.nan)

    G = {"tất cả": X, "vừa bơm ≥50%/3 ngày": X[X.pre >= 0.5], "rất cực ≤ −0,3%/giờ": X[X.rh <= -0.3]}
    LONG = [(tp, sl, H) for tp, sl, H in it.product((1, 2, 3, 5, 10), (3, 5, 10, 20, 0), (8, 24, 72, 168))] + [(0, 0, H) for H in (24, 72, 168)]
    SHORT = [(tp, sl, H) for tp, sl, H in it.product((0, 5, 10, 20), (1, 2, 3, 5, 10, 20), (24, 72, 168))] + [(0, 0, H) for H in (24, 72, 168)]
    hdr = f"{'cách':<44}{'lệnh':>5}{'TB':>8}{'tin cậy 90%':>18}{'trung vị':>9}{'thắng':>7}{'cắt lỗ':>8}{'chốt':>6}{'giờ giữ':>8}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}"
    for gname, sub in G.items():
        for side, grid, nm in ((1, LONG, "LONG"), (-1, SHORT, "SHORT")):
            out = []
            for tp, sl, H in grid:
                o = run(side, tp, sl, H, sub)
                if o:
                    o["k"] = f"{nm} · " + (f"chốt +{tp}%" if side > 0 and tp else f"chốt −{tp}%" if tp else "không chốt") + " · " + (f"cắt −{sl}%" if side > 0 and sl else f"cắt khi lên +{sl}%" if sl else "không cắt") + f" · tối đa {H}g"
                    o["fix"] = not tp and not sl; out.append(o)
            if not out:
                continue
            D = pd.DataFrame(out)
            print(f"\n== {nm} · nhóm {gname} ({len(sub)} sự kiện)")
            print(hdr)
            show = pd.concat([D[D.fix], D[~D.fix].sort_values("m", ascending=False).head(10), D[~D.fix].assign(mn=lambda z: np.minimum(z.m1.fillna(-9), z.m2.fillna(-9))).sort_values("mn", ascending=False).head(5)]).drop_duplicates("k")
            if side < 0:      # đúng câu hỏi: Short cắt ngay khi lú lên 1 chút
                show = pd.concat([show, D[D.k.str.contains(r"cắt khi lên \+[12]%", regex=True)].sort_values("m", ascending=False).head(6)]).drop_duplicates("k")
            for r in show.itertuples():
                print(f"{('◦ ' if r.fix else '') + r.k:<44}{r.n:>5}{r.m * 100:+7.1f}%   [{r.lo * 100:+5.1f} … {r.hi * 100:+5.1f}]{r.md * 100:+8.1f}%{r.w * 100:6.0f}%{r.sl * 100:7.0f}%{r.tp * 100:5.0f}%{r.hh:8.0f}  |{r.n1:>6}{r.m1 * 100:+7.1f}%{r.n2:>6}{r.m2 * 100:+7.1f}%")
            print(f"   {len(D)} cách · TB dương: {(D.m > 0).mean() * 100:.0f}% · dương cả 2 giai đoạn: {((D.m1 > 0) & (D.m2 > 0)).mean() * 100:.0f}% · cận dưới tin cậy > 0: {(D.lo > 0).mean() * 100:.0f}%")
    print("\n◦ = giữ cố định không cắt (kiểu cũ). Nến 1 giờ: không biết thứ tự trong giờ → cùng cây chạm cả 2 mức tính lỗ; lệnh cắt sát (+1–2%) trên coin đang bị ép thực tế còn trượt nhiều hơn.")


if __name__ == "__main__":
    main()
