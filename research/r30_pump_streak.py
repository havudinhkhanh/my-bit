"""Vòng 30 – Short coin vừa bơm: bơm 2 ngày liền thì sao? (Jason 09/12/2026:
"có coin tăng 2 cây 100% liên tiếp, hoặc ngày đầu 100%, ngày sau tăng rất cao → bắt Short ngày sau thì thua. Case vậy nhiều không,
thường có mấy cây xanh như vậy, trung bình 2 không? Nếu 2 thì bắt Short coin bơm 2 ngày, vào ngày thứ 3 được không?")

Dữ liệu: nến NGÀY (UTC) mọi hợp đồng USDT vĩnh cửu từng có trên data.binance.vision (kể cả mã đã huỷ niêm yết → không thiên lệch "chỉ mã còn sống"),
01/2023 → hôm nay + funding thật (tệp tháng; tháng đang chạy chưa có → coi 0, ghi rõ tỉ lệ thiếu).
Luật đang chạy (worker/swing.js): 00:00 UTC, coin tăng ≥ 100%/24 giờ & khối lượng ≥ 10 triệu USD → Short x1, không cắt lỗ, giữ 7 ngày, tối đa 5 lệnh × 5% tài sản.
  24 giờ lúc 00:00 UTC ≈ nến ngày vừa đóng → ngày D tăng ≥ 100% → vào ở giá MỞ ngày D+1.
x1 Short: giá chạm ≈ 1,96 × giá vào (mức thanh lý Binance thực tế, EDEN 0,0921 → 0,18119) → mất trắng (−100%).
Phí: taker 5 + trượt 10 bps mỗi chiều. Funding: Short nhận khi funding dương, trả khi âm.

Câu hỏi:
 1. Sau ngày bơm ≥ 100%: ngày 2 còn xanh bao nhiêu lần? ≥ +20 / +50 / +100%? Chuỗi nến xanh liền nhau dài mấy cây (trung bình, trung vị)?
 2. Lệnh đang chạy (vào ngày 2) thua bao nhiêu khi ngày 2 lại bơm tiếp?
 3. Các cách vào khác:
    A  = đang chạy: vào mở cửa ngày 2
    B  = chờ 1 ngày, vào ngày 3 nếu ngày 2 còn XANH (đúng ý Jason: bơm 2 ngày → Short ngày 3)
    B20= như B nhưng ngày 2 tăng ≥ 20%
    B2x= cộng 2 ngày ≥ 100% và cả 2 ngày xanh (bắt cả kiểu 2 cây ~50–60%), vào ngày 3
    D  = luôn chờ 1 ngày: ngày D ≥ 100% → vào ngày 3 bất kể ngày 2 (so "vào trễ 1 ngày" thuần)
    R  = chờ nến ĐỎ đầu tiên (tối đa 5 ngày): vào mở cửa ngày sau nến đỏ đầu tiên
    H  = chia đôi: ½ vào ngày 2, ½ vào ngày 3 (bình quân giá)
   Mỗi cách giữ 7 ngày (thêm 3 / 14 ngày để so) – từng lệnh: TB, trung vị, % thắng, % mất trắng, theo nửa năm; danh mục 5 lệnh × 5%.
Chạy: python research/r30_pump_streak.py (qua research.yml)."""
import concurrent.futures as cf
import datetime as dt
import io
import os
import sys
import time
import zipfile

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round30.log")
import events as E  # noqa: E402

START = os.environ.get("R30_START", "2023-01")
CHG, VOL, LIQ, COST = 1.00, 10e6, 1.96, 30.0        # ngưỡng bơm, khối lượng, thanh lý x1, bps khứ hồi
TODAY = dt.date.today()
CACHE = os.path.join(E.CACHE, "d1"); os.makedirs(CACHE, exist_ok=True)


def months():
    y, m = map(int, START.split("-")); out = []
    while (y, m) < (TODAY.year, TODAY.month):
        out.append(f"{y}-{m:02d}"); m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def parse_d(b):
    z = zipfile.ZipFile(io.BytesIO(b)); raw = z.read(z.namelist()[0]).decode()
    L = [ln.split(",")[:8] for ln in raw.splitlines() if ln and ln[0].isdigit()]
    if not L:
        return None
    a = np.array(L, dtype=np.float64); ts = a[:, 0]
    ts = np.where(ts > 1e14, ts / 1000, ts)
    return pd.DataFrame({"d": pd.to_datetime(ts, unit="ms", utc=True).normalize(), "o": a[:, 1], "h": a[:, 2], "l": a[:, 3], "c": a[:, 4], "qv": a[:, 7]})


def fetch_d(sym, kind, key):
    p = os.path.join(CACHE, f"{sym}_{key}.pkl")
    if os.path.exists(p):
        return pd.read_pickle(p)
    b = E.get(f"{E.BASE}/{kind}/klines/{sym}/1d/{sym}-1d-{key}.zip")
    df = parse_d(b) if b else None
    if df is not None and kind == "monthly":
        df.to_pickle(p)
    return df


def fetch_f(sym, m):
    p = os.path.join(CACHE, f"{sym}_F{m}.pkl")
    if os.path.exists(p):
        return pd.read_pickle(p)
    b = E.get(f"{E.BASE}/monthly/fundingRate/{sym}/{sym}-fundingRate-{m}.zip")
    if not b:
        return None
    z = zipfile.ZipFile(io.BytesIO(b)); raw = z.read(z.namelist()[0]).decode()
    L = [ln.split(",") for ln in raw.splitlines() if ln and ln[0].isdigit()]
    if not L:
        return None
    df = pd.DataFrame({"t": pd.to_datetime([int(x[0]) for x in L], unit="ms", utc=True), "r": [float(x[-1]) for x in L]})
    df.to_pickle(p)
    return df


def load():
    syms = E.list_symbols(); E.log(f"{len(syms)} mã USDT (kể cả đã huỷ niêm yết)")
    M = months(); cur = TODAY.replace(day=1); DD = [(cur + dt.timedelta(days=i)).isoformat() for i in range((TODAY - cur).days)]
    jobs = [(s, "monthly", m) for s in syms for m in M] + [(s, "daily", d) for s in syms for d in DD]
    t0 = time.time(); by = {}
    with cf.ThreadPoolExecutor(64) as ex:
        for (s, _, _), df in zip(jobs, ex.map(lambda j: fetch_d(*j), jobs)):
            if df is not None:
                by.setdefault(s, []).append(df)
    E.log(f"tải {len(jobs)} tệp nến ngày trong {time.time() - t0:.0f}s · {len(by)} mã có dữ liệu")
    return {s: pd.concat(L).drop_duplicates("d").sort_values("d").reset_index(drop=True) for s, L in by.items()}


def funding_for(trig):
    need = sorted({(s, m) for s, d0, d1 in trig for m in pd.period_range(d0.tz_localize(None), d1.tz_localize(None), freq="M").strftime("%Y-%m") if m < TODAY.strftime("%Y-%m")})
    with cf.ThreadPoolExecutor(48) as ex:
        R = dict(zip(need, ex.map(lambda k: fetch_f(*k), need)))
    F = {}
    for (s, m), df in R.items():
        if df is not None:
            F.setdefault(s, []).append(df)
    return {s: pd.concat(L).sort_values("t") for s, L in F.items()}


def trade(df, i0, hold, F, s, frac=1.0, stop=0.0, spx=0.0):
    """Short x1 vào giá mở ngày i0, giữ `hold` ngày → (lợi nhuận theo giá trị lệnh, mất trắng?, ngày thoát, đường giá trị theo ngày)"""
    if i0 >= len(df):
        return None
    e = df.o[i0]; liq = e * LIQ; path = []; i1 = min(len(df), i0 + hold); wiped = False
    cut = False
    if spx > 0:
        stop = spx / e - 1      # cắt lỗ đặt theo GIÁ (vd 1,05 × đỉnh từ ngày bơm) → đổi ra % so với giá vào
    for i in range(i0, i1):
        if stop and df.h[i] >= e * (1 + stop):      # cắt lỗ cứng trên sàn: giá chạm +stop so với giá vào → đóng (trượt thêm 1%)
            lv = max(stop, df.o[i] / e - 1) if i > i0 else stop      # mở cửa đã nhảy qua mức cắt → khớp ở giá mở (tệ hơn)
            cut = True; path.append(max(0.0, 1 - lv - 0.01)); break
        if df.h[i] >= liq:
            wiped = True; path.append(0.0); break
        path.append(max(0.0, 1 - (df.c[i] / e - 1)))
    if cut:
        r = -(1 - path[-1]); x_day = df.d[len(path) - 1 + i0]
    elif wiped:
        r = -1.0; x_day = df.d[len(path) - 1 + i0]
    if not (cut or wiped):
        x = df.o[i1] if i1 < len(df) else df.c[i1 - 1]; r = -(x / e - 1); x_day = df.d[i1] if i1 < len(df) else df.d[i1 - 1]
    open_ = i1 >= len(df)      # chưa đủ ngày giữ (lệnh còn mở tới hôm nay) → bỏ khỏi thống kê
    fr = F.get(s)
    if fr is not None and not wiped:      # funding cả lệnh bị cắt lỗ (trước: bỏ sót)
        m = (fr.t >= df.d[i0]) & (fr.t < x_day); r += fr.r[m].sum()
    r -= COST / 1e4
    return dict(r=max(r, -1.0), wiped=wiped, cut=cut, d0=df.d[i0], d1=x_day, path=path, open=open_ and not (cut or wiped))


def trade_add(df, i, hold, F, s, th):
    """Vào ngày 2 (giá mở D+1); nếu ngày 2 tăng > th → vào THÊM cùng số tiền ở giá mở ngày 3 (gộp 1 vị thế x1 trên Binance:
    giá vào bình quân, thanh lý ≈ 1,96 × giá bình quân). Đóng cả 2 cùng lúc sau `hold` ngày kể từ lần vào đầu.
    → lợi nhuận trên TỔNG tiền đã bỏ ra, số phần (1 hoặc 2), mất trắng?, đường giá trị / tiền bỏ ra theo ngày"""
    i0 = i + 1
    if i0 >= len(df):
        return None
    e1 = df.o[i0]; i1 = min(len(df), i0 + hold); add = i0 + 1 < i1 and (df.c[i0] / df.o[i0] - 1) > th
    q = 1 / e1; cap = 1.0; path = []; wiped = False; fr = F.get(s); fund = 0.0
    for k in range(i0, i1):
        if add and k == i0 + 1:
            q += 1 / df.o[k]; cap = 2.0
        avg = cap / q
        if df.h[k] >= avg * LIQ:
            wiped = True; path.append(0.0); break
        path.append(max(0.0, (cap - q * (df.c[k] - avg)) / cap))
    if wiped:
        r = -1.0; x_day = df.d[i0 + len(path) - 1]
    else:
        x = df.o[i1] if i1 < len(df) else df.c[i1 - 1]; x_day = df.d[i1] if i1 < len(df) else df.d[i1 - 1]; avg = cap / q
        r = -q * (x - avg) / cap
        if fr is not None:
            m1 = (fr.t >= df.d[i0]) & (fr.t < x_day); fund = fr.r[m1].sum()
            if add:
                m2 = (fr.t >= df.d[i0 + 1]) & (fr.t < x_day); fund = (fund + fr.r[m2].sum()) / 2
        r += fund
    r -= COST / 1e4
    return dict(r=max(r, -1.0), w=cap, wiped=wiped, d0=df.d[i0], d1=x_day, path=path, add=add)


def main():
    data = load()
    # ---------------------------------------------------------------- 1. ngày bơm & chuỗi nến xanh
    rows = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values
        for i in np.where((g >= CHG) & (df.qv.values >= VOL))[0]:
            j = i
            while j < len(df) and df.c[j] > df.o[j]:
                j += 1
            k = i
            while k < len(df) and g[k] >= 0.20:
                k += 1
            dd = df.d[i:i + 16].diff().dt.days.dropna()
            rows.append(dict(s=s, i=int(i), d=df.d[i], g1=g[i], gap=bool((dd != 1).any()), hi1=df.h[i], g2=g[i + 1] if i + 1 < len(df) else np.nan, g3=g[i + 2] if i + 2 < len(df) else np.nan,
                             ng=j - i, n20=k - i, new=i < 3, qv=df.qv[i], run=(df.h[i + 1:i + 8].max() / df.c[i] - 1) if i + 1 < len(df) else np.nan))
    T = pd.DataFrame(rows).sort_values("d").reset_index(drop=True)
    T["half"] = T.d.dt.year.astype(str) + np.where(T.d.dt.month <= 6, "H1", "H2")
    print(f"\n#### Vòng 30 – Short coin vừa bơm · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(data)} mã có dữ liệu")
    print(f"Ngày bơm ≥ {CHG * 100:.0f}% & khối lượng ≥ {VOL / 1e6:.0f} triệu USD: {len(T)} lần · {T.s.nunique()} mã · trong đó ngày niêm yết (< 3 ngày dữ liệu) {T.new.sum()}")
    print("theo nửa năm: " + " · ".join(f"{k} {v}" for k, v in T.groupby("half").size().items()))
    t2 = T.dropna(subset=["g2"])
    print(f"\n== 1. Ngày 2 (ngày lệnh đang chạy vào) sau ngày bơm – {len(t2)} lần")
    for th, nm in [(0, "còn xanh"), (0.2, "≥ +20%"), (0.5, "≥ +50%"), (1.0, "≥ +100% (2 cây 100% liên tiếp)")]:
        print(f"  ngày 2 {nm:<32} {(t2.g2 > th if th == 0 else t2.g2 >= th).mean() * 100:5.1f}%  ({(t2.g2 > th if th == 0 else t2.g2 >= th).sum()} lần)")
    print(f"  ngày 2 đỏ                              {(t2.g2 <= 0).mean() * 100:5.1f}%")
    print(f"  ngày 2 TB {t2.g2.mean() * 100:+.1f}% · trung vị {t2.g2.median() * 100:+.1f}%")
    print(f"  7 ngày sau giá CAO NHẤT vượt giá đóng ngày bơm: TB +{T.run.mean() * 100:.0f}% · trung vị +{T.run.median() * 100:.0f}% · ≥ +96% (đủ thanh lý x1) {(T.run >= 0.96).mean() * 100:.1f}%")
    print("\n  Chuỗi nến XANH liền nhau tính cả ngày bơm (1 = chỉ ngày bơm, hôm sau đỏ luôn):")
    vc = T.ng.clip(upper=6).value_counts().sort_index()
    print("   " + " · ".join(f"{'≥6' if k == 6 else k} cây: {v} ({v / len(T) * 100:.0f}%)" for k, v in vc.items()))
    print(f"   TB {T.ng.mean():.2f} cây · trung vị {T.ng.median():.0f} cây · ≥ 2 cây {(T.ng >= 2).mean() * 100:.0f}% · ≥ 3 cây {(T.ng >= 3).mean() * 100:.0f}%")
    print("  Chuỗi ngày tăng ≥ 20% liền nhau:")
    vc = T.n20.clip(upper=5).value_counts().sort_index()
    print("   " + " · ".join(f"{'≥5' if k == 5 else k}: {v / len(T) * 100:.0f}%" for k, v in vc.items()) + f" · TB {T.n20.mean():.2f}")
    print("  Đã xanh 2 cây → ngày 3 còn xanh? " + f"{(T[T.ng >= 2].ng >= 3).mean() * 100:.0f}% · đã xanh 3 cây → ngày 4 còn xanh? {(T[T.ng >= 3].ng >= 4).mean() * 100:.0f}%")
    print("  theo nửa năm – TB số cây xanh: " + " · ".join(f"{k} {v:.2f}" for k, v in T.groupby("half").ng.mean().items()))

    # ---------------------------------------------------------------- 2. các cách vào lệnh
    TS = T[~T.new & ~T.gap].reset_index(drop=True)
    MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
    print(f"\n(Từ đây chỉ dùng {len(TS)} sự kiện: bỏ {int(T.new.sum())} ngày niêm yết, {int((T.gap & ~T.new).sum())} sự kiện thiếu ngày dữ liệu; lệnh chưa đóng / đóng trong tháng này (thiếu funding) bị bỏ)")
    def entries(rule):
        out = []
        for r in TS.itertuples():
            df = data[r.s]; i = r.i
            if rule == "A":
                out.append((r.s, i + 1, 1.0, r))
            elif rule == "B" and r.g2 > 0:
                out.append((r.s, i + 2, 1.0, r))
            elif rule == "B20" and r.g2 >= 0.2:
                out.append((r.s, i + 2, 1.0, r))
            elif rule == "D" and not np.isnan(r.g2):
                out.append((r.s, i + 2, 1.0, r))
            elif rule == "R":
                for j in range(i + 1, min(len(df), i + 6)):
                    if df.c[j] < df.o[j]:
                        out.append((r.s, j + 1, 1.0, r)); break
            elif rule == "H":
                out += [(r.s, i + 1, 0.5, r), (r.s, i + 2, 0.5, r)]
            elif rule in ("Dpk", "Rpk"):      # cắt lỗ = 1,05 × đỉnh cao nhất từ ngày bơm tới trước lúc vào; xa quá 50% thì bỏ
                j0 = i + 2 if rule == "Dpk" else next((j + 1 for j in range(i + 1, min(len(df), i + 6)) if df.c[j] < df.o[j]), None)
                if j0 is not None and j0 < len(df) and not (rule == "Dpk" and np.isnan(r.g2)):
                    sp = df.h[i:j0].max() * 1.05
                    if sp / df.o[j0] - 1 <= 0.5:
                        out.append((r.s, j0, 1.0, r, sp))
        if rule == "B2x":      # cộng 2 ngày ≥ 100%, cả 2 xanh (không cần ngày 1 ≥ 100%) – chỉ lần ĐẦU của mỗi đợt, từ cùng mốc với các cách khác
            for s, df in data.items():
                g = (df.c / df.o - 1).values; last = -9
                for i in range(1, len(df)):
                    if df.d[i] >= TS.d.min() and g[i - 1] > 0 and g[i] > 0 and df.c[i] / df.o[i - 1] - 1 >= CHG and df.qv[i] >= VOL:
                        if i - last > 1:
                            out.append((s, i + 1, 1.0, None))
                        last = i
        return out

    RULES = ("A", "B", "B20", "B2x", "D", "R", "H", "Dpk", "Rpk")
    TRIG = []
    for rule in RULES:
        for s, i0, fr, *_ in entries(rule):
            df = data[s]
            if i0 < len(df):
                TRIG.append((s, df.d[i0], df.d[min(len(df) - 1, i0 + 14)]))
    F = funding_for(TRIG); E.log(f"funding: {len(F)} mã")

    def mk(rule, hold, stop=0.0):
        L = []
        for s, i0, fr, src, *xx in entries(rule):
            t = trade(data[s], i0, hold, F, s, stop=stop, spx=xx[0] if xx else 0.0)
            if t and not t["open"] and t["d1"] < MS:
                t.update(s=s, w=fr, g2=getattr(src, "g2", np.nan), g1=getattr(src, "g1", 1.0)); L.append(t)
        if not L:
            return None
        X = pd.DataFrame(L); X["half"] = X.d0.dt.year.astype(str) + np.where(X.d0.dt.month <= 6, "H1", "H2")
        return X

    rng = np.random.default_rng(7)
    def ci(X):      # khoảng tin cậy 90% của TB/lệnh – bootstrap theo SỰ KIỆN (gộp ½+½ cùng sự kiện)
        g = X.assign(k=X.s + X.d0.dt.strftime("%Y%m%d") if "w" in X else X.s).groupby("k").apply(lambda z: (z.r * z.w).sum() / z.w.sum(), include_groups=False).values
        if len(g) < 5:
            return ""
        B = np.array([rng.choice(g, len(g)).mean() for _ in range(2000)])
        return f"[{np.percentile(B, 5) * 100:+.1f} … {np.percentile(B, 95) * 100:+.1f}]"

    res = {}
    print("\n== 2. Từng lệnh (Short x1, đã trừ phí 30 bps + funding) – % theo giá trị lệnh · [khoảng tin cậy 90% của TB]")
    print(f"{'cách vào':<40}{'giữ':>5}{'lệnh':>6}{'TB':>8}{'tin cậy 90%':>18}{'trung vị':>9}{'thắng':>7}{'mất trắng':>10}  theo nửa năm (TB)")
    NM = {"A": "A  đang chạy: vào ngày 2", "B": "B  ngày 2 còn xanh → vào ngày 3", "B20": "B20 ngày 2 ≥ +20% → vào ngày 3",
          "B2x": "B2x 2 ngày xanh cộng ≥100% → ngày 3", "D": "D  luôn chờ, vào ngày 3", "R": "R  chờ nến đỏ đầu tiên", "H": "H  ½ ngày 2 + ½ ngày 3",
          "Dpk": "Dpk vào ngày 3, cắt 1,05× đỉnh bơm", "Rpk": "Rpk chờ nến đỏ, cắt 1,05× đỉnh bơm"}
    def line(nm, hold, X, extra=""):
        w = X.w; rr = X.r
        print(f"{nm:<40}{hold:>4}n{len(X):>6}{(rr * w).sum() / w.sum() * 100:+7.1f}%{ci(X):>18}{rr.median() * 100:+8.1f}%{(rr > 0).mean() * 100:6.0f}%{X.wiped.mean() * 100:9.1f}%{extra}  "
              + " ".join(f"{k}:{v * 100:+.0f}%" for k, v in X.groupby("half").r.mean().items()))
    for rule in RULES:
        for hold in ((3, 7, 14) if rule not in ("Dpk", "Rpk") else (7,)):
            X = mk(rule, hold)
            if X is None:
                continue
            res[(rule, hold)] = X; line(NM[rule], hold, X, f" · bị cắt {X.cut.mean() * 100:.0f}%" if rule in ("Dpk", "Rpk") else "")

    # ---------------------------------------------------------------- 2b. vào ngày 2, ngày 2 còn tăng thì VÀO THÊM ngày 3 (trung bình giá)
    print("\n== 2b. Vào ngày 2 như đang chạy; ngày 2 còn tăng → VÀO THÊM cùng số tiền ở ngày 3 (gộp, giá bình quân) – lời / TỔNG tiền bỏ ra")
    ADD = {}
    for th, nm in [(0.0, "AD  ngày 2 xanh → vào thêm"), (0.2, "AD20 ngày 2 ≥ +20% → vào thêm"), (0.5, "AD50 ngày 2 ≥ +50% → vào thêm")]:
        L = []
        for r in TS.itertuples():
            t = trade_add(data[r.s], r.i, 7, F, r.s, th)
            if t and t["d1"] < MS and r.i + 8 < len(data[r.s]):
                t.update(s=r.s, g2=r.g2, g1=r.g1); L.append(t)
        X = pd.DataFrame(L); X["half"] = X.d0.dt.year.astype(str) + np.where(X.d0.dt.month <= 6, "H1", "H2"); ADD[nm] = X
        xa = X[X["add"]]
        print(f"  {nm:<34} {len(X)} lần · vào thêm {X['add'].sum()} lần · TB/tiền bỏ ra {(X.r * X.w).sum() / X.w.sum() * 100:+6.1f}% · thắng {(X.r > 0).mean() * 100:3.0f}% · mất trắng {X.wiped.mean() * 100:4.1f}%"
              f" · riêng lần CÓ vào thêm: TB {xa.r.mean() * 100:+6.1f}%, mất trắng {xa.wiped.mean() * 100:4.1f}%")
        NM[nm] = nm; res[(nm, 7)] = X

    # ---------------------------------------------------------------- 2c. thêm CẮT LỖ CỨNG (hiện không có – x1 để chạy tới thanh lý)
    print("\n== 2c. Thêm cắt lỗ cứng khi giá lên +X% so với giá vào (hiện: không cắt, x1 → tới ~+96% là mất trắng) – giữ 7 ngày")
    for rule in ("A", "D", "R"):
        for st in (0.3, 0.5, 0.7):
            X = mk(rule, 7, stop=st)
            nm = f"{rule}+cắt{int(st * 100)}"; NM[nm] = f"{NM[rule][:3].strip()} + cắt lỗ +{int(st * 100)}%"; res[(nm, 7)] = X; ADD[nm] = X
            line("  " + NM[nm], 7, X, f" · bị cắt {X.cut.mean() * 100:.0f}%")
    A = res[("A", 7)]
    print("\n  Lệnh đang chạy (A, giữ 7 ngày) chia theo ngày 2:")
    for nm, m in [("ngày 2 đỏ", A.g2 <= 0), ("ngày 2 xanh < +20%", (A.g2 > 0) & (A.g2 < 0.2)), ("ngày 2 +20…50%", (A.g2 >= 0.2) & (A.g2 < 0.5)), ("ngày 2 +50…100%", (A.g2 >= 0.5) & (A.g2 < 1)), ("ngày 2 ≥ +100%", A.g2 >= 1)]:
        x = A[m]
        if len(x):
            print(f"   {nm:<22} {len(x):>4} lệnh ({len(x) / len(A) * 100:4.1f}%) · TB {x.r.mean() * 100:+6.1f}% · thắng {(x.r > 0).mean() * 100:3.0f}% · mất trắng {x.wiped.mean() * 100:4.1f}%")

    # ---------------------------------------------------------------- 3. danh mục như bot (5 lệnh × 5%, x1)
    #   cùng ngày nhiều coin → ưu tiên coin bơm MẠNH NHẤT như bot thật (trước: xếp theo kết quả lệnh = nhìn trước tương lai)
    print("\n== 3. Danh mục như bot: tối đa 5 lệnh × 5% tài sản, cùng mã không vào trùng, cùng ngày ưu tiên coin bơm mạnh nhất – theo ngày")
    print("   (cột 2024–25 / 2026 = lời riêng từng giai đoạn: chọn cách trên 2024–25 rồi xem 2026 có giữ được không)")
    for rule in (*RULES, *ADD):
        X = res.get((rule, 7))
        if X is None or not len(X):
            continue
        X = X.assign(_g=-X.g1).sort_values(["d0", "_g"]).reset_index(drop=True)
        days = pd.date_range(X.d0.min(), X.d1.max(), freq="D", tz="UTC"); eq = 1.0; cash = 1.0; opn = []; curve = []; n = 0
        byd = {d: g for d, g in X.groupby("d0")}
        for d in days:
            keep = []
            for p in opn:
                if p["d1"] <= d:
                    cash += p["a"] * (1 + p["r"])
                else:
                    keep.append(p)
            opn = keep
            for t in (byd[d].itertuples() if d in byd else []):
                if sum(p["w"] for p in opn) + t.w > 5 + 1e-9 or any(p["s"] == t.s and p["d0"] == t.d0 for p in opn) or (rule != "H" and any(p["s"] == t.s for p in opn)):
                    continue
                a = eq * 0.05 * t.w; cash -= a; n += t.w
                opn.append(dict(s=t.s, d0=t.d0, d1=t.d1, a=a, r=t.r, path=t.path, w=t.w))
            mv = sum(p["a"] * (p["path"][min(len(p["path"]) - 1, (d - p["d0"]).days)] if p["path"] else 1) for p in opn)
            eq = cash + mv; curve.append(eq)
        c = pd.Series(curve, index=days); dd = (1 - c / c.cummax()).max(); yrs = len(c) / 365
        cut = pd.Timestamp("2026-01-01", tz="UTC"); c25 = c[c.index < cut]; c26 = c[c.index >= cut]
        p25 = (c25.iloc[-1] - 1) * 100 if len(c25) else float("nan"); p26 = (c26.iloc[-1] / c25.iloc[-1] - 1) * 100 if len(c25) and len(c26) else float("nan")
        print(f"  {NM[rule]:<40} {n:>6.0f} lệnh · TỔNG {(c.iloc[-1] - 1) * 100:+6.1f}% · /năm {(c.iloc[-1] ** (1 / yrs) - 1) * 100:+5.1f}% · sụt sâu nhất {dd * 100:4.1f}% · 2024–25 {p25:+6.1f}% · 2026 {p26:+6.1f}%")
    print("\nGhi chú: lệnh đóng trong tháng đang chạy (chưa có funding trên kho dữ liệu) bị bỏ. Thanh lý x1 ≈ 1,96× giá vào; cắt lỗ khớp ở mức cắt + trượt 1% (mở cửa vượt mức → giá mở).")
    print("Vào thêm (AD): quyết định vào thêm đã biết lúc chia chỗ trong danh mục – hơi lạc quan cho AD.")

if __name__ == "__main__":
    main()
