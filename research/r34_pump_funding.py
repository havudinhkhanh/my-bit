"""Vòng 34 – Short coin vừa bơm: CHẶN FUNDING ÂM (Jason 11/12/2026, sau IOTX: Short trả ~0,5–0,9%/giờ, cộng dồn ~25% giá trị lệnh trong 2 ngày.
"đã lần nào short coin vừa bơm mà bị funding âm vậy đâu" → "thử coi").

Dữ liệu: như vòng 30 (nến ngày mọi hợp đồng USDT từng có trên data.binance.vision, kể cả đã huỷ niêm yết; funding THẬT của Binance theo từng kỳ chốt,
kỳ 8 / 4 / 1 giờ đều quy về %/giờ = tỉ lệ ÷ số giờ của kỳ). Tháng đang chạy chưa có funding → lệnh đóng trong tháng này bị bỏ (như vòng 30).
Luật gốc A (đang chạy, worker/swing.js): ngày D tăng ≥ 100% & khối lượng ≥ 10 triệu USD → Short x1 ở giá mở ngày D+1, không cắt lỗ, giữ 7 ngày.
Luật Dpk (lời cả 2 giai đoạn ở vòng 30): chờ 1 ngày, vào ngày D+2, cắt lỗ 1,05 × đỉnh từ ngày bơm.

Tuỳ chọn thử (ngưỡng T = %/giờ Short phải trả; chỉ dùng thông tin ĐÃ BIẾT lúc quyết định – kỳ funding đã chốt):
  V  = không VÀO nếu kỳ funding chốt gần nhất trước lúc vào âm hơn −T/giờ
  X1 = đang giữ: mỗi 00:00 UTC, kỳ chốt gần nhất âm hơn −T/giờ → đóng ở giá mở ngày đó
  X24= đang giữ: mỗi 00:00 UTC, funding TRUNG BÌNH 24 giờ qua âm hơn −T/giờ → đóng (đỡ giật theo 1 kỳ lẻ)
  VX = V + X24
  T ∈ 0,02 · 0,05 · 0,1 · 0,2 %/giờ (chuẩn Binance 0,01%/8 giờ = 0,00125%/giờ; IOTX vừa rồi ~0,5–0,9%/giờ)
Đo: từng lệnh (TB, trung vị, thắng, mất trắng, funding đã trả TB, % lệnh bị chặn / thoát sớm), danh mục 5 lệnh × 5% như bot, 2024–25 vs 2026.
Thêm: mô tả – lệnh A chia theo funding lúc vào, và theo funding nặng nhất trong lúc giữ (để biết funding âm có báo trước giá còn tăng hay không).
Chạy: python research/r34_pump_funding.py (qua research.yml)."""
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round34.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402

TODAY = dt.date.today()
MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
COST = 30.0
TH = (0.02, 0.05, 0.1, 0.2)


def prep_f(fr):
    """funding → thêm cột rh = %/giờ (tỉ lệ ÷ số giờ của kỳ, suy từ khoảng cách 2 kỳ liền nhau, kẹp 1–8 giờ)"""
    if fr is None or not len(fr):
        return None
    fr = fr.sort_values("t").drop_duplicates("t").reset_index(drop=True)
    h = fr.t.diff().dt.total_seconds().div(3600).bfill().fillna(8).clip(1, 8).round()
    return fr.assign(h=h, rh=fr.r / h * 100)


def last_rh(fr, t):
    if fr is None:
        return np.nan
    m = fr.t < t
    return fr.rh[m].iloc[-1] if m.any() else np.nan


def avg24(fr, t):
    if fr is None:
        return np.nan
    m = (fr.t < t) & (fr.t >= t - pd.Timedelta(hours=24))
    if not m.any():
        return np.nan
    return fr.r[m].sum() * 100 / 24      # tổng % đã chốt trong 24 giờ ÷ 24 = %/giờ trung bình


def trade(df, i0, hold, fr, spx=0.0, v=None, x=None, T=0.0):
    """Short x1 vào giá mở ngày i0. v: chặn vào · x: "X1" / "X24" thoát sớm theo funding. → dict hoặc None (bị chặn / không đủ dữ liệu)"""
    if i0 >= len(df):
        return None
    e = df.o[i0]; t0 = df.d[i0]
    f_in = last_rh(fr, t0)
    if v and not np.isnan(f_in) and f_in < -T:
        return dict(blocked=True, f_in=f_in, d0=t0)
    liq = e * R30.LIQ; i1 = min(len(df), i0 + hold); path = []; how = "hold"; xp = None; x_day = None
    for i in range(i0, i1):
        if i > i0 and x:      # 00:00 UTC ngày i: đã biết funding tới trước giờ này
            f = last_rh(fr, df.d[i]) if x == "X1" else avg24(fr, df.d[i])
            if not np.isnan(f) and f < -T:
                how = "fexit"; xp = df.o[i]; x_day = df.d[i]; break
        if spx and df.h[i] >= spx:
            lv = max(spx, df.o[i]) if i > i0 else spx
            how = "cut"; xp = lv * 1.01; x_day = df.d[i]; path.append(max(0.0, 1 - (xp / e - 1))); break
        if df.h[i] >= liq:
            how = "wiped"; x_day = df.d[i]; path.append(0.0); break
        path.append(max(0.0, 1 - (df.c[i] / e - 1)))
    if how == "hold":
        if i1 >= len(df):
            return None      # chưa đủ ngày giữ
        xp = df.o[i1]; x_day = df.d[i1]
    if how == "wiped":
        r = -1.0; fund = 0.0
    else:
        r = -(xp / e - 1); fund = 0.0
        if fr is not None:
            m = (fr.t >= t0) & (fr.t < x_day); fund = fr.r[m].sum()
        r += fund - COST / 1e4
    fmin = np.nan
    if fr is not None:
        m = (fr.t >= t0) & (fr.t < (x_day if x_day is not None else t0))
        fmin = fr.rh[m].min() if m.any() else np.nan
    return dict(blocked=False, r=max(r, -1.0), fund=fund, how=how, wiped=how == "wiped", d0=t0, d1=x_day, path=path, f_in=f_in, fmin=fmin)


def main():
    data = R30.load()
    rows = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values
        for i in np.where((g >= R30.CHG) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 2 >= len(df):
                continue
            if (df.d[i:i + 16].diff().dt.days.dropna() != 1).any():
                continue
            rows.append(dict(s=s, i=int(i), g1=g[i], d=df.d[i]))
    T = pd.DataFrame(rows).sort_values("d").reset_index(drop=True)
    trig = [(r.s, data[r.s].d[r.i + 1], data[r.s].d[min(len(data[r.s]) - 1, r.i + 12)]) for r in T.itertuples()]
    trig += [(r.s, data[r.s].d[max(0, r.i - 1)], data[r.s].d[r.i]) for r in T.itertuples()]      # funding trước lúc vào
    F = {s: prep_f(f) for s, f in R30.funding_for(trig).items()}
    E.log(f"funding: {len(F)} mã")
    print(f"\n#### Vòng 34 – Short coin vừa bơm + chặn funding âm · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} sự kiện bơm ≥ 100% · {T.s.nunique()} mã")
    print("Funding thật Binance, quy về %/giờ Short phải trả (âm = Short trả). Lệnh đóng trong tháng này bị bỏ (chưa có funding).")

    def entries(rule):
        out = []
        for r in T.itertuples():
            df = data[r.s]; i = r.i
            if rule == "A":
                out.append((r.s, i + 1, 0.0, r.g1))
            elif rule == "Dpk":
                j0 = i + 2
                sp = df.h[i:j0].max() * 1.05
                if j0 < len(df) and sp / df.o[j0] - 1 <= 0.5:
                    out.append((r.s, j0, sp, r.g1))
        return out

    def mk(rule, v=None, x=None, Tt=0.0):
        L = []; nb = 0
        for s, i0, sp, g1 in entries(rule):
            t = trade(data[s], i0, 7, F.get(s), spx=sp, v=v, x=x, T=Tt)
            if t is None:
                continue
            if t["blocked"]:
                if t["d0"] < MS:
                    nb += 1
                continue
            if t["d1"] >= MS:
                continue
            t.update(s=s, g1=g1, w=1.0); L.append(t)
        X = pd.DataFrame(L); X["half"] = X.d0.dt.year.astype(str) + np.where(X.d0.dt.month <= 6, "H1", "H2")
        X.attrs["nb"] = nb
        return X

    rng = np.random.default_rng(7)
    def ci(X):
        g = X.r.values
        if len(g) < 5:
            return ""
        B = np.array([rng.choice(g, len(g)).mean() for _ in range(2000)])
        return f"[{np.percentile(B, 5) * 100:+.1f} … {np.percentile(B, 95) * 100:+.1f}]"

    # ---------------------------------------------------------------- 0. mô tả: funding lúc vào / lúc giữ
    A = mk("A")
    print(f"\n== 0. Lệnh A (đang chạy) – {len(A)} lệnh có funding · chia theo funding kỳ chốt gần nhất LÚC VÀO (%/giờ)")
    bins = [(-9, -0.2), (-0.2, -0.1), (-0.1, -0.05), (-0.05, -0.02), (-0.02, -0.005), (-0.005, 0.005), (0.005, 9)]
    for lo, hi in bins:
        x = A[(A.f_in >= lo) & (A.f_in < hi)]
        if len(x):
            print(f"  lúc vào {lo:+.3f}…{hi:+.3f}%/giờ  {len(x):>4} lệnh · TB {x.r.mean() * 100:+6.1f}% · trung vị {x.r.median() * 100:+6.1f}% · thắng {(x.r > 0).mean() * 100:3.0f}% · mất trắng {x.wiped.mean() * 100:4.1f}% · funding TB {x.fund.mean() * 100:+6.1f}%")
    print(f"  không có funding lúc vào: {A.f_in.isna().sum()} lệnh")
    print("  chia theo funding NẶNG NHẤT trong lúc giữ (biết sau – chỉ để hiểu, không dùng để quyết định):")
    for lo, hi in bins:
        x = A[(A.fmin >= lo) & (A.fmin < hi)]
        if len(x):
            print(f"  nặng nhất {lo:+.3f}…{hi:+.3f}%/giờ  {len(x):>4} lệnh · TB {x.r.mean() * 100:+6.1f}% · thắng {(x.r > 0).mean() * 100:3.0f}% · mất trắng {x.wiped.mean() * 100:4.1f}% · funding TB {x.fund.mean() * 100:+6.1f}%")
    print(f"  funding đã trả cả lệnh: TB {A.fund.mean() * 100:+.2f}% · trung vị {A.fund.median() * 100:+.2f}% · tệ nhất {A.fund.min() * 100:+.1f}% · ≤ −5%: {(A.fund <= -0.05).mean() * 100:.1f}% số lệnh · ≤ −20%: {(A.fund <= -0.2).mean() * 100:.1f}%")
    print("  theo nửa năm – funding TB/lệnh: " + " · ".join(f"{k} {v * 100:+.2f}%" for k, v in A.groupby("half").fund.mean().items()))
    w = A.nsmallest(12, "fund")
    print("  12 lệnh trả funding nặng nhất: " + " · ".join(f"{r.s.replace('USDT', '')} {r.d0:%d/%m/%y} funding {r.fund * 100:+.0f}% → lệnh {r.r * 100:+.0f}%" for r in w.itertuples()))

    # ---------------------------------------------------------------- 1. từng lệnh
    print("\n== 1. Từng lệnh (Short x1, giữ 7 ngày, đã trừ phí 30 bps + funding) – % theo giá trị lệnh")
    print(f"{'cách':<34}{'lệnh':>6}{'bị chặn':>8}{'TB':>8}{'tin cậy 90%':>18}{'trung vị':>9}{'thắng':>7}{'mất trắng':>10}{'thoát sớm':>10}{'funding TB':>11}  theo nửa năm (TB)")
    res = {}
    def line(nm, X):
        print(f"{nm:<34}{len(X):>6}{X.attrs.get('nb', 0):>8}{X.r.mean() * 100:+7.1f}%{ci(X):>18}{X.r.median() * 100:+8.1f}%{(X.r > 0).mean() * 100:6.0f}%{X.wiped.mean() * 100:9.1f}%"
              f"{(X.how == 'fexit').mean() * 100:9.0f}%{X.fund.mean() * 100:+10.2f}%  " + " ".join(f"{k}:{v * 100:+.0f}%" for k, v in X.groupby("half").r.mean().items()))
    for rule, base in (("A", "A  đang chạy"), ("Dpk", "Dpk vào ngày 3 + cắt 1,05×đỉnh")):
        X = mk(rule); res[(rule, "gốc")] = X; line(base, X)
        for Tt in TH:
            for v, x, nm in ((1, None, "V"), (None, "X1", "X1"), (None, "X24", "X24"), (1, "X24", "VX")):
                X = mk(rule, v, x, Tt); res[(rule, f"{nm} {Tt:g}")] = X
                line(f"  {rule} + {nm} −{Tt:g}%/giờ", X)
        print()

    # ---------------------------------------------------------------- 2. danh mục như bot
    print("== 2. Danh mục như bot: tối đa 5 lệnh × 5% tài sản, cùng mã không trùng, cùng ngày ưu tiên coin bơm mạnh nhất")
    print("   (2024–25 / 2026 = lời riêng từng giai đoạn: chọn ngưỡng trên 2024–25 rồi xem 2026 có giữ được không)")
    for key, X in res.items():
        if not len(X):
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
                if len(opn) >= 5 or any(p["s"] == t.s for p in opn):
                    continue
                a = eq * 0.05; cash -= a; n += 1
                opn.append(dict(s=t.s, d0=t.d0, d1=t.d1, a=a, r=t.r, path=t.path))
            mv = sum(p["a"] * (p["path"][min(len(p["path"]) - 1, (d - p["d0"]).days)] if p["path"] else 1) for p in opn)
            eq = cash + mv; curve.append(eq)
        c = pd.Series(curve, index=days); dd = (1 - c / c.cummax()).max(); yrs = len(c) / 365
        cut = pd.Timestamp("2026-01-01", tz="UTC"); c25 = c[c.index < cut]; c26 = c[c.index >= cut]
        p25 = (c25.iloc[-1] - 1) * 100 if len(c25) else float("nan"); p26 = (c26.iloc[-1] / c25.iloc[-1] - 1) * 100 if len(c25) and len(c26) else float("nan")
        print(f"  {key[0]:<4}{key[1]:<10} {n:>5} lệnh · TỔNG {(c.iloc[-1] - 1) * 100:+6.1f}% · /năm {(c.iloc[-1] ** (1 / yrs) - 1) * 100:+5.1f}% · sụt sâu nhất {dd * 100:4.1f}% · 2024–25 {p25:+6.1f}% · 2026 {p26:+6.1f}%")
    print("\nGhi chú: V/X chỉ dùng kỳ funding đã chốt trước 00:00 UTC (không nhìn trước). Thoát sớm khớp ở giá mở ngày đó (chưa tính trượt thêm).")
    print("Funding Binance có trần theo từng mã – số ở đây là funding THẬT đã chốt trên Binance (không phải Bitget/Gate như trang coin).")


if __name__ == "__main__":
    main()
