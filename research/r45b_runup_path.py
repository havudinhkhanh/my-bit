"""Vòng 45b – Coin tăng ≥ 4 lần trong ≤ 30 ngày và CÒN LẬP ĐỈNH MỚI: từ đó giá đi LÊN thêm a% trước hay XUỐNG b% trước?
(tiếp vòng 45 – đo thẳng theo ĐƯỜNG GIÁ bằng nến 1 giờ, không phụ thuộc lệnh giả định nào. Chỉ dữ liệu giá công khai – không có lệnh / số dư của ai.)

Vì sao: vòng 45 dùng nến ngày + lệnh thử giả định → hơn nửa số "thanh lý" rơi ngay trong nến ngày đầu, kết cục lật chỉ vì ±2% giá vào,
        và mẫu "giá ≥ 8 × đáy" chỉ 10 đợt (định nghĩa bơm 1 ngày ≥ 100% quá hẹp). Ở đây định nghĩa theo trạng thái của GIÁ.

Đợt chạy : ngày D0 đầu tiên giá cao nhất ≥ 4 × B (B = giá đóng thấp nhất của 30 nến ngày trước đó), khối lượng ngày ≥ 10 triệu USD,
           coin đã có ≥ 14 nến ngày; cùng coin 60 ngày sau D0 mới tính đợt mới.
           Chân sau của cùng 1 đợt chạy dài (đợt mới trong vòng 120 ngày) giữ đáy B của chân đầu.
Nến 1 giờ: giá đánh dấu (markPriceKlines – mức thanh lý tính theo giá này, không dính râu nến lỗi); kho dữ liệu có ngày bị thiếu giờ
           (vd 01/07/2021, 29/06/2026) → giờ nào thiếu thì vá bằng nến giá khớp; còn hở > 48 giờ mới dừng theo dõi.
           Coin huỷ niêm yết: bỏ đoạn giá đóng băng ở cuối (≥ 24 giờ không đổi).
Mốc xét  : "ô" (M, d) = giờ đầu tiên trong 45 ngày kể từ t0 (t0 = giờ đầu giá đóng ≥ 4 × B) mà giá đóng ≥ M × B, là ĐỈNH ĐÓNG CỬA MỚI của cả đợt,
           và đã ≥ d ngày kể từ t0. Mỗi đợt góp tối đa 1 mốc cho mỗi ô. p0 = giá đóng giờ đó.
Từ mốc, theo dõi 180 ngày:
  • chạm p0 × (1 + a) trước hay p0 × (1 − b) trước; cùng 1 nến giờ chạm cả hai → tính LÊN trước (bi quan cho phía Short)
    so với mức "hoà" = b / (a + b): tỉ lệ lên trước mà tại đó phía Short hoà vốn kỳ vọng giữa 2 mốc (lên trước nhiều hơn mức này → Short lỗ kỳ vọng)
  • đỉnh cao nhất sau đó; số ngày tới khi về ≤ 1,5 × B (gần đáy trước đợt chạy; ước lượng Kaplan–Meier vì nhiều đợt chưa đủ ngày theo dõi);
    giá sau 7 / 14 / 30 / 60 / 90 ngày
  • funding cộng dồn 7 / 14 / 30 ngày theo phía Short (âm = Short phải trả) – chỉ các tháng đã có tệp
Chạy: python research/r45b_runup_path.py (qua research.yml)."""
import concurrent.futures as cf
import datetime as dt
import io
import math
import os
import sys
import time
import zipfile

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round45b.log")
os.environ.setdefault("R30_START", "2020-01")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402

M0, LB, VOL, AGE, GAP = 4.0, 30, 10e6, 14, 60
RUN, HOR = 45, 180
CELLS = ((4, 0), (4, 7), (8, 0), (8, 3), (8, 7), (8, 14), (12, 7), (12, 14))
UPS = (0.15, 0.30, 0.45, 0.75, 1.50)
DNS = (0.20, 0.33, 0.47, 0.60)
KEY = ((0.45, 0.33), (0.45, 0.47), (0.30, 0.33), (1.50, 0.60))
TODAY = R30.TODAY
CACHE = os.path.join(E.CACHE, "h1"); os.makedirs(CACHE, exist_ok=True)
HOUR, DAY = np.timedelta64(1, "h"), np.timedelta64(1, "D")


def runs(df):
    """các đợt chạy của 1 coin trên nến ngày → [(D0 datetime64, B)]"""
    d, h, c, qv = df.d.values, df.h.values, df.c.values, df.qv.values
    n = len(df); out = []; i = AGE; lastD = lastB = None
    while i < n:
        lo = max(0, i - LB)
        if (d[i] - d[lo]) / DAY <= LB + 15:          # cửa sổ 30 nến không bị đứt dữ liệu
            B = c[lo:i].min()
            if B > 0 and h[i] >= M0 * B and qv[i] >= VOL:
                if lastD is not None and (d[i] - lastD) / DAY <= 120:
                    B = min(B, lastB)               # chân sau của cùng 1 đợt chạy dài → giữ đáy của chân đầu
                out.append((d[i], float(B))); lastD, lastB = d[i], float(B); i += GAP; continue
        i += 1
    return out


def keys(D0):
    """tệp 1 giờ cần cho 1 đợt: tháng (đã đóng) + từng ngày của tháng hiện tại"""
    a = pd.Timestamp(D0) - pd.Timedelta(days=2); b = min(pd.Timestamp(D0) + pd.Timedelta(days=RUN + HOR + 2), pd.Timestamp(TODAY) - pd.Timedelta(days=1))
    cur = TODAY.strftime("%Y-%m"); out = []
    for m in pd.period_range(a, b, freq="M").strftime("%Y-%m"):
        if m < cur:
            out.append(("monthly", m))
    if b.strftime("%Y-%m") == cur:
        d = max(a, pd.Timestamp(TODAY.replace(day=1)))
        while d <= b:
            out.append(("daily", d.strftime("%Y-%m-%d"))); d += pd.Timedelta(days=1)
    return out


def parse_h(b, src):
    z = zipfile.ZipFile(io.BytesIO(b)); raw = z.read(z.namelist()[0]).decode()
    L = [ln.split(",")[:5] for ln in raw.splitlines() if ln and ln[0].isdigit()]
    if not L:
        return None
    a = np.array(L, dtype=np.float64); ts = a[:, 0]
    ts = np.where(ts > 1e14, ts / 1000, ts)
    return pd.DataFrame({"t": pd.to_datetime(ts, unit="ms"), "o": a[:, 1], "h": a[:, 2], "l": a[:, 3], "c": a[:, 4], "src": src})


def fetch_1(sym, kind, key, src):
    p = os.path.join(CACHE, f"{sym}_{src}_{key}.pkl")
    if os.path.exists(p):
        return pd.read_pickle(p)
    b = E.get(f"{E.BASE}/{kind}/{'markPriceKlines' if src == 'm' else 'klines'}/{sym}/1h/{sym}-1h-{key}.zip")
    df = parse_h(b, src) if b else None
    if df is not None and kind == "monthly":
        df.to_pickle(p)
    return df


def fetch_h(sym, kind, key):
    """giá đánh dấu là chính; giờ nào thiếu thì vá bằng nến giá khớp"""
    m, k = fetch_1(sym, kind, key, "m"), fetch_1(sym, kind, key, "k")
    if m is None or k is None:
        return m if k is None else k
    add = k[~k.t.isin(m.t)]
    return pd.concat([m, add]).sort_values("t") if len(add) else m


def unfreeze(df):
    """bỏ đoạn giá đóng băng ở cuối chuỗi (coin đã huỷ niêm yết nhưng kho vẫn in nến phẳng)"""
    c, h, lo = df.c.values, df.h.values, df.l.values
    w = np.flatnonzero((h != lo) | np.r_[True, c[1:] != c[:-1]])
    return df.iloc[:w[-1] + 1] if len(w) and len(df) - 1 - w[-1] >= 24 else df


def load_hours(EV):
    jobs = sorted({(s, k, key) for s, D0, _ in EV for k, key in keys(D0)})
    t0 = time.time(); by = {}
    with cf.ThreadPoolExecutor(64) as ex:
        for (s, _, _), df in zip(jobs, ex.map(lambda j: fetch_h(*j), jobs)):
            if df is not None:
                by.setdefault(s, []).append(df)
    E.log(f"tải {len(jobs)} tệp nến 1 giờ trong {time.time() - t0:.0f}s · {len(by)} mã có dữ liệu")
    return {s: unfreeze(pd.concat(L).drop_duplicates("t").sort_values("t").reset_index(drop=True)) for s, L in by.items()}


def first(mask):
    w = np.flatnonzero(mask)
    return int(w[0]) if len(w) else None


def marks(s, D0, B, hf, fr):
    """các mốc xét của 1 đợt → list dict"""
    t, h, lo, c = hf.t.values, hf.h.values, hf.l.values, hf.c.values
    i0 = int(np.searchsorted(t, D0))
    w = first(c[i0:i0 + 72] >= M0 * B)
    if w is None:
        return []                                   # nến ngày có râu ≥ 4 × B nhưng giá đóng giờ không tới → bỏ (râu lỗi)
    a0 = i0 + w; t0 = t[a0]; st = max(0, i0 - 24); end = int(np.searchsorted(t, t0 + RUN * DAY))
    cc = c[st:end]; prev = np.r_[-np.inf, np.maximum.accumulate(cc)[:-1]]; newhi = cc >= prev; ix = np.arange(st, end)
    out = []
    for M, dd in CELLS:
        w = first((ix >= a0) & (t[st:end] >= t0 + dd * DAY) & newhi & (cc >= M * B))
        if w is None:
            continue
        i = st + w; p0 = c[i]; stop = int(np.searchsorted(t, t[i] + HOR * DAY, side="right"))
        g = first(np.diff(t[i:stop]) > 48 * HOUR)   # dữ liệu đứt > 48 giờ (sau khi đã vá bằng nến giá khớp) → dừng theo dõi ở đó
        if g is not None:
            stop = i + g + 1
        hole = float(np.diff(t[i:stop]).max() / HOUR) if stop - i > 1 else 0.0
        H, L, C = h[i + 1:stop], lo[i + 1:stop], c[i + 1:stop]
        r = dict(s=s, D0=pd.Timestamp(D0), B=B, M=M, d=dd, ts=pd.Timestamp(t[i]), p0=p0, xB=p0 / B, age=float((t[i] - t0) / DAY), nd=len(H) / 24, src="".join(sorted(set(hf.src.values[i:stop]))), hole=hole)
        for a in UPS:
            u = first(H >= p0 * (1 + a))
            for b in DNS:
                dn = first(L <= p0 * (1 - b))
                if u is None and dn is None:
                    res, tt = "none", np.nan
                elif dn is None or (u is not None and u <= dn):
                    res, tt = ("amb" if u == dn else "up"), (u + 1) / 24
                else:
                    res, tt = "dn", (dn + 1) / 24
                r[f"r{a}_{b}"] = res; r[f"t{a}_{b}"] = tt
        r["pk"] = H.max() / p0 if len(H) else np.nan; r["pkd"] = (int(H.argmax()) + 1) / 24 if len(H) else np.nan
        bb = first(L <= 1.5 * B); r["bd"] = (bb + 1) / 24 if bb is not None else np.nan
        for D in (7, 14, 30, 60, 90, 180):
            r[f"c{D}"] = C[D * 24 - 1] / p0 if len(C) >= D * 24 else np.nan
        for D in (7, 14, 30):                       # funding theo phía Short: tổng tỉ lệ (dương = Short nhận, âm = Short trả)
            r[f"f{D}"] = np.nan
            if fr is not None and len(fr):
                ft = fr.t.values; t1 = t[i] + D * DAY
                if ft.max() >= t1 - 9 * HOUR and ft.min() <= t[i] + 9 * HOUR:
                    r[f"f{D}"] = float(fr.r.values[(ft > t[i]) & (ft <= t1)].sum())
        out.append(r)
    return out


def pct(x):
    return "—" if x != x else f"{100 * x:.0f}%"


def wil(k, n, z=1.645):
    if not n:
        return float("nan"), float("nan")
    p = k / n; den = 1 + z * z / n; ce = (p + z * z / (2 * n)) / den; hw = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return max(0.0, ce - hw), min(1.0, ce + hw)


def be(a, b):
    """tỉ lệ 'lên trước' mà tại đó phía Short hoà vốn kỳ vọng giữa 2 mốc (+a thua a, −b thắng b)"""
    return b / (a + b)


def km(X, D):
    """% đợt đã về ≤ 1,5 × B trong D ngày – Kaplan–Meier (đợt hết dữ liệu trước D = bị cắt, không tính là 'không về')"""
    if not len(X):
        return float("nan")
    ev = X.bd.notna().values; t = np.where(ev, X.bd.values, X.nd.values).astype(float); S = 1.0
    for u in np.unique(t[ev & (t <= D)]):
        S *= 1 - (ev & (t == u)).sum() / (t >= u).sum()
    return 1 - S


def fp(X, a, b):
    r = X[f"r{a}_{b}"]; up = int(r.isin(["up", "amb"]).sum()); dn = int((r == "dn").sum()); no = len(X) - up - dn; n = up + dn
    lo, hi = wil(up, n)
    tu = X.loc[r.isin(["up", "amb"]), f"t{a}_{b}"]; td = X.loc[r == "dn", f"t{a}_{b}"]
    return dict(up=up, dn=dn, no=no, n=n, p=up / n if n else float("nan"), lo=lo, hi=hi, tu=tu.median() if len(tu) else float("nan"), td=td.median() if len(td) else float("nan"))


def nm(M, d):
    return f"≥ {M}× đáy" + (f", sau ≥ {d} ngày" if d else ", bất kỳ lúc nào")


def main():
    data = R30.load(); EV = []
    for s, df in data.items():
        if len(df) > AGE:
            EV += [(s, D0, B) for D0, B in runs(df)]
    E.log(f"{len(EV)} đợt chạy ≥ {M0:.0f}× trong ≤ {LB} ngày (nến ngày) của {len({e[0] for e in EV})} coin")
    HH = load_hours(EV)
    FR = R30.funding_for([(s, pd.Timestamp(D0, tz="UTC"), pd.Timestamp(D0, tz="UTC") + pd.Timedelta(days=RUN + 31)) for s, D0, _ in EV])
    FR = {s: f.assign(t=pd.to_datetime(f.t).dt.tz_localize(None)) for s, f in FR.items()}
    rows = []; nohr = 0
    for s, D0, B in EV:
        hf = HH.get(s)
        if hf is None or len(hf) < 48:
            nohr += 1; continue
        rows += marks(s, D0, B, hf, FR.get(s))
    T = pd.DataFrame(rows)
    if T.empty:
        print("không có mốc nào"); return
    T = T.sort_values(["ts", "s", "M", "d"]).reset_index(drop=True); T["yr"] = T.ts.dt.year
    nev = T.groupby(["s", "D0"]).ngroups
    print(f"\n#### Vòng 45b – Coin tăng ≥ {M0:.0f}× trong ≤ {LB} ngày và còn lập đỉnh mới: LÊN thêm trước hay XUỐNG trước · nến 1 giờ · {T.ts.min():%d/%m/%Y} → {T.ts.max():%d/%m/%Y}")
    print(f"{len(EV)} đợt chạy trên nến ngày → {nev} đợt có mốc xét ({T.s.nunique()} coin; {nohr} đợt không có nến giờ) · nguồn nến: giá đánh dấu {int((T.src == 'm').sum())} mốc · giá khớp / lẫn {int((T.src != 'm').sum())} mốc")
    print("Mỗi đợt góp tối đa 1 mốc cho mỗi ô. 'lên trước' = giá chạm mức trên trước mức dưới (xấu cho Short). Khoảng 90% = Wilson. 'hoà' = tỉ lệ lên trước mà tại đó Short hoà vốn kỳ vọng giữa 2 mốc = b / (a + b).")
    print(f"Vá giờ thiếu bằng nến giá khớp: {int(T.src.str.contains('k').sum())} mốc · còn hở > 3 giờ trong lúc theo dõi: {int((T.hole > 3).sum())} mốc (hở > 48 giờ thì dừng theo dõi)")

    print("\n== 1. LÊN TRƯỚC HAY XUỐNG TRƯỚC theo ô (số đợt đã ngã ngũ; ngày = trung vị số ngày tới lúc ngã ngũ)")
    for M, d in CELLS:
        X = T[(T.M == M) & (T.d == d)]
        if not len(X):
            print(f"{nm(M, d):<28} không có"); continue
        print(f"{nm(M, d):<28} n={len(X):<4} ×đáy lúc xét TV {X.xB.median():.1f} · đã chạy TV {X.age.median():.0f} ngày")
        for a, b in KEY:
            f = fp(X, a, b)
            print(f"      +{a * 100:.0f}% / −{b * 100:.0f}%: lên trước {f['up']}/{f['n']} = {pct(f['p'])} (90%: {pct(f['lo'])}–{pct(f['hi'])}; hoà {pct(be(a, b))}) sau TV {f['tu']:.1f} ngày · xuống trước sau TV {f['td']:.1f} ngày · chưa ngã ngũ {f['no']}")

    print("\n== 2. BẢNG ĐẦY ĐỦ: % đợt giá LÊN thêm a (hàng) TRƯỚC khi xuống b (cột) · trong ngoặc = mức hoà của Short")
    for M, d in ((8, 7), (8, 0), (12, 7), (4, 0)):
        X = T[(T.M == M) & (T.d == d)]
        if not len(X):
            continue
        print(f"-- {nm(M, d)} (n={len(X)})")
        print("   " + f"{'':<12}" + "".join(f"xuống −{b * 100:.0f}%".rjust(18) for b in DNS))
        for a in UPS:
            print("   " + f"lên +{a * 100:.0f}%".ljust(12) + "".join(f"{pct(fp(X, a, b)['p'])} ({pct(be(a, b))}) n={fp(X, a, b)['n']}".rjust(18) for b in DNS))

    print("\n== 3. GIÁ SAU MỐC XÉT ĐI ĐÂU (so với p0 = giá lúc xét)")
    for M, d in CELLS:
        X = T[(T.M == M) & (T.d == d)]
        if not len(X):
            continue
        bk = [f"{D} ngày {pct(km(X, D))}" for D in (30, 60, 90, 180)]
        cl = " · ".join(f"{D} ngày {X[f'c{D}'].median():.2f} ({pct((X[f'c{D}'].dropna() <= 1).mean())} dưới p0, n={X[f'c{D}'].notna().sum()})" for D in (7, 14, 30, 60, 90))
        print(f"{nm(M, d):<28} đỉnh sau đó TV {X.pk.median():.2f}× p0 (¼–¾: {X.pk.quantile(.25):.2f}–{X.pk.quantile(.75):.2f}; ≥ 1,45×: {pct((X.pk >= 1.45).mean())} · ≥ 2×: {pct((X.pk >= 2).mean())} · ≥ 3×: {pct((X.pk >= 3).mean())}) tới đỉnh sau TV {X.pkd.median():.0f} ngày"
              f"\n{'':<28} về ≤ 1,5 × đáy trong (Kaplan–Meier, n={len(X)}): " + " · ".join(bk) + f"\n{'':<28} giá đóng TV sau: {cl}")

    print("\n== 4. FUNDING CỘNG DỒN THEO PHÍA SHORT kể từ mốc xét (âm = Short phải trả; % giá trị lệnh)")
    for M, d in ((4, 0), (8, 0), (8, 7), (12, 7)):
        X = T[(T.M == M) & (T.d == d)]
        o = []
        for D in (7, 14, 30):
            f = X[f"f{D}"].dropna() * 100
            if len(f):
                o.append(f"{D} ngày: TV {f.median():+.1f}% (¼–¾: {f.quantile(.25):+.1f} … {f.quantile(.75):+.1f}; tệ nhất {f.min():+.1f}%; trả ≥ 5%: {pct((f <= -5).mean())}; n={len(f)})")
        print(f"{nm(M, d):<28} " + (" · ".join(o) if o else "không có dữ liệu funding"))

    print("\n== 5. THEO GIAI ĐOẠN THỊ TRƯỜNG: +45% / −33% · đỉnh sau đó · về ≤ 1,5 × đáy (Kaplan–Meier) · giá đóng sau 30 ngày · funding 14 ngày phía Short")
    for M, d in ((8, 7), (12, 7), (12, 14)):
        print(f"-- {nm(M, d)}")
        for lab, y0, y1 in (("2020–22", 2020, 2022), ("2023–24", 2023, 2024), ("2025–26", 2025, 2026)):
            X = T[(T.M == M) & (T.d == d) & T.yr.between(y0, y1)]
            if not len(X):
                continue
            f = fp(X, 0.45, 0.33); c30 = X.c30.dropna(); fu = X.f14.dropna() * 100
            print(f"   {lab}: n={len(X):<3} lên trước {f['up']}/{f['n']} = {pct(f['p'])} ({pct(f['lo'])}–{pct(f['hi'])}) · đỉnh TV {X.pk.median():.2f}× (≥ 2×: {pct((X.pk >= 2).mean())}) · về đáy 30 / 90 / 180 ngày: {pct(km(X, 30))} / {pct(km(X, 90))} / {pct(km(X, 180))}"
                  + (f" · sau 30 ngày TV {c30.median():.2f}× p0 ({pct((c30 <= 1).mean())} dưới p0)" if len(c30) else "")
                  + (f" · funding 14 ngày TV {fu.median():+.1f}%, trả ≥ 5%: {pct((fu <= -5).mean())}, trả ≥ 20%: {pct((fu <= -20).mean())}" if len(fu) else ""))

    print("\n== 5b. HAI PHÍA KHÔNG CÂN, và NẾU SAU MỐC 4 NGÀY VẪN CHƯA NGÃ NGŨ (+45% / −33% tính từ p0)")
    for M, d in ((8, 7), (8, 14), (12, 7), (12, 14)):
        X = T[(T.M == M) & (T.d == d)]; r = X["r0.45_0.33"]; tt = X["t0.45_0.33"]
        U, Dn = X[r.isin(["up", "amb"])], X[r == "dn"]; W = X[((tt > 4) | tt.isna()) & (X.nd > 4)]; fw = fp(W, 0.45, 0.33)
        print(f"{nm(M, d):<28} lên trước (n={len(U)}) → đỉnh sau đó TV {U.pk.median():.2f}× p0, sau 30 ngày TV {U.c30.median():.2f}× · xuống trước (n={len(Dn)}) → sau 30 ngày TV {Dn.c30.median():.2f}× p0, đỉnh sau đó TV {Dn.pk.median():.2f}×"
              f"\n{'':<28} sau mốc 4 ngày chưa chạm mốc nào (n={len(W)}): lên trước {fw['up']}/{fw['n']} = {pct(fw['p'])} ({pct(fw['lo'])}–{pct(fw['hi'])}) · chưa ngã ngũ {fw['no']}")

    NMR = {"up": "LÊN trước", "amb": "LÊN trước (cùng giờ)", "dn": "XUỐNG trước", "none": "chưa ngã ngũ"}
    for M, d in ((8, 7), (8, 14), (12, 7), (12, 14)):
        X = T[(T.M == M) & (T.d == d)].sort_values("ts")
        print(f"\n== 6. TỪNG ĐỢT – {nm(M, d)} · kết cục +45% / −33% (và +45% / −47%) · đỉnh so với p0 · ngày về ≤ 1,5 × đáy")
        for _, x in X.iterrows():
            print(f"   {x.s.replace('USDT', ''):<12} {x.ts:%d/%m/%y} · {x.xB:>5.1f}× đáy · chạy được {x.age:>4.1f} ngày → {NMR[x['r0.45_0.33']]:<20}"
                  + ("" if x['t0.45_0.33'] != x['t0.45_0.33'] else f" sau {x['t0.45_0.33']:>5.1f} ngày")
                  + f" · (−47%: {NMR[x['r0.45_0.47']]})" + f" · đỉnh {x.pk:>5.2f}× sau {x.pkd:>3.0f} ngày · về đáy " + ("chưa" if x.bd != x.bd else f"sau {x.bd:.0f} ngày") + f" · theo dõi {x.nd:.0f} ngày")
    T.to_csv(os.path.join("research_out", "r45b_marks.csv"), index=False)


if __name__ == "__main__":
    main()
