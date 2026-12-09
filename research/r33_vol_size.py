"""Vòng 33 – "Quant chỉ đoán được độ biến động": dùng biến động để CHỈNH CỠ LỆNH và LỌC THỊ TRƯỜNG QUÁ NÓNG
cho 2 phương pháp giữ nhiều ngày đang chạy (Jason 10/12/2026: kiểm chứng, làm công tắc tắt/mở, CHƯA áp dụng).

Phương pháp (như worker/swing.js, x1, không cắt lỗ):
  pump – 00:00 UTC coin tăng ≥ 100%/24h & khối lượng ≥ 10 triệu USD → Short ở giá mở ngày sau, giữ 7 ngày, 5%/lệnh, tối đa 5
  list – coin mới niêm yết futures → Short ở giá mở ngày thứ 2 (≈ 24 giờ sau niêm yết), giữ 14 ngày, 10%/lệnh, tối đa 5
         (nến ngày → giờ vào lệch vài giờ so với bot thật; dùng để so tương đối các tuỳ chọn, không thay số kiểm chứng 1 giờ cũ)
Thước đo biến động lúc vào lệnh (chỉ dùng dữ liệu ĐÃ CÓ trước giờ vào):
  rng  = ln(cao/thấp) của ngày vừa xong (ngày bơm / ngày niêm yết) – "24 giờ qua rung cỡ nào" (ticker 24hr có sẵn cao/thấp)
  pre  = (chỉ pump) độ lệch chuẩn lợi nhuận ngày 14 ngày TRƯỚC ngày bơm – coin đã "nóng sẵn" (EVAA) hay "chết rồi mới bơm" (EDEN)
Tuỳ chọn:
  VS   cỡ lệnh theo biến động: cỡ = chuẩn × min(1, mốc / biến động) (chỉ THU NHỎ, tối thiểu ¼); mốc = trung vị các lần TRƯỚC đó (không nhìn trước)
  HOT  bỏ coin đã nóng sẵn: pre > phân vị 70% các lần trước
  MANIA thị trường quá nóng: 7 ngày qua đã có ≥ k lần bơm ≥ 100% (toàn sàn) → tạm không vào lệnh mới
  BTCV BTC biến động 30 ngày > phân vị 80% của 365 ngày trước → tạm không vào
So: từng lệnh (TB theo cỡ, khoảng tin cậy 90%), danh mục (TỔNG, sụt sâu nhất), tách 2024–25 / 2026."""
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round33.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402

TODAY = dt.date.today()
MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
rng_ = np.random.default_rng(11)


def ci(r, w):
    if len(r) < 5:
        return ""
    B = []
    for _ in range(2000):
        i = rng_.integers(0, len(r), len(r)); B.append((r[i] * w[i]).sum() / w[i].sum())
    return f"[{np.percentile(B, 5) * 100:+.1f} … {np.percentile(B, 95) * 100:+.1f}]"


def port(X, sz, mx):
    """danh mục: tối đa mx lệnh, cỡ = sz% × hệ số, cùng ngày ưu tiên tín hiệu mạnh hơn (cột pri), không trùng mã"""
    X = X.sort_values(["d0", "pri"], ascending=[True, False]).reset_index(drop=True)
    days = pd.date_range(X.d0.min(), X.d1.max(), freq="D", tz="UTC"); eq = cash = 1.0; opn = []; cur = []; n = 0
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
            if len(opn) >= mx or any(p["s"] == t.s for p in opn) or t.m <= 0:
                continue
            a = eq * sz / 100 * t.m; cash -= a; n += 1
            opn.append(dict(s=t.s, d0=t.d0, d1=t.d1, a=a, r=t.r, path=t.path))
        eq = cash + sum(p["a"] * (p["path"][min(len(p["path"]) - 1, (d - p["d0"]).days)] if p["path"] else 1) for p in opn); cur.append(eq)
    c = pd.Series(cur, index=days); dd = (1 - c / c.cummax()).max()
    cut = pd.Timestamp("2026-01-01", tz="UTC"); a, b = c[c.index < cut], c[c.index >= cut]
    p25 = (a.iloc[-1] - 1) * 100 if len(a) else np.nan; p26 = (b.iloc[-1] / a.iloc[-1] - 1) * 100 if len(a) and len(b) else np.nan
    return n, (c.iloc[-1] - 1) * 100, dd * 100, p25, p26


def expq(v, q, minn=10):
    """phân vị q của các giá trị TRƯỚC đó (mở rộng dần) – không nhìn trước"""
    out = []; hist = []
    for x in v:
        out.append(np.quantile(hist, q) if len(hist) >= minn else np.nan); hist.append(x)
    return np.array(out)


def main():
    data = R30.load()
    btc = data["BTCUSDT"].set_index("d"); br = np.log(btc.c).diff(); bv = br.rolling(30).std() * np.sqrt(365)
    bvq = bv.rolling(365, min_periods=180).quantile(0.8).shift(1)
    # ---------------- sự kiện
    P, L = [], []
    first = pd.Timestamp(R30.START + "-01", tz="UTC") + pd.Timedelta(days=5)
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT") or len(df) < 3:
            continue
        g = (df.c / df.o - 1).values; lr = np.log(df.c).diff().values
        for i in np.where((g >= R30.CHG) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 1 >= len(df):
                continue
            dd = df.d[i:i + 16].diff().dt.days.dropna()
            if (dd != 1).any():
                continue
            P.append(dict(s=s, i=int(i) + 1, d=df.d[i], pri=g[i], rng=np.log(df.h[i] / df.l[i]), pre=np.nanstd(lr[max(1, i - 14):i]) if i >= 5 else np.nan))
        if df.d[0] > first and len(df) > 16 and (df.d[:16].diff().dt.days.dropna() == 1).all():      # niêm yết trong khoảng dữ liệu
            L.append(dict(s=s, i=1, d=df.d[0], pri=df.qv[0], rng=np.log(df.h[0] / df.l[0]), pre=np.nan))
    EV = {"pump": pd.DataFrame(P).sort_values("d").reset_index(drop=True), "list": pd.DataFrame(L).sort_values("d").reset_index(drop=True)}
    allp = EV["pump"].d.values
    trig = [(e.s, data[e.s].d[min(e.i, len(data[e.s]) - 1)], data[e.s].d[min(len(data[e.s]) - 1, e.i + 15)]) for k in EV for e in EV[k].itertuples()]
    F = R30.funding_for(trig); E.log(f"funding {len(F)} mã")
    CFG = {"pump": dict(hold=7, sz=5, mx=5), "list": dict(hold=14, sz=10, mx=5)}
    print(f"\n#### Vòng 33 – cỡ lệnh theo biến động & lọc thị trường quá nóng · đến {TODAY:%d/%m/%Y}")
    for k, T in EV.items():
        cf = CFG[k]; rows = []
        T = T.copy(); T["rq"] = expq(T.rng.values, 0.5); T["pq"] = expq(T.pre.fillna(0).values, 0.7)
        T["mania"] = [((allp < np.datetime64(d.tz_localize(None))) & (allp >= np.datetime64((d - pd.Timedelta(days=7)).tz_localize(None)))).sum() for d in T.d]
        T["bhot"] = [bool(bv.get(d, np.nan) > bvq.get(d, np.nan)) for d in T.d]
        for e in T.itertuples():
            t = R30.trade(data[e.s], e.i, cf["hold"], F, e.s)
            if t and not t["open"] and t["d1"] < MS:
                t.update(s=e.s, pri=e.pri, rng=e.rng, pre=e.pre, rq=e.rq, pq=e.pq, mania=e.mania, bhot=e.bhot); rows.append(t)
        X = pd.DataFrame(rows)
        print(f"\n== {k}: {'Short coin vừa bơm' if k == 'pump' else 'Short coin mới niêm yết'} · {len(X)} lệnh đã đóng · giữ {cf['hold']} ngày · {cf['sz']}%/lệnh, tối đa {cf['mx']}")
        print(f"   biến động 24 giờ trước lúc vào (ln cao/thấp): trung vị {X.rng.median():.2f} · phân vị 90% {X.rng.quantile(0.9):.2f}")
        if k == "pump":
            print(f"   biến động 14 ngày trước bơm (độ lệch chuẩn lợi nhuận ngày): trung vị {X.pre.median():.3f} · phân vị 70% {X.pre.quantile(0.7):.3f} · 2026: phân vị 70% {X[X.d0 >= pd.Timestamp('2026-01-01', tz='UTC')].pre.quantile(0.7):.3f}")
        # liên hệ biến động ↔ kết quả
        X["rb"] = pd.qcut(X.rng, 3, labels=["êm", "vừa", "rung mạnh"])
        print("   kết quả theo biến động 24 giờ: " + " · ".join(f"{b}: TB {g.r.mean() * 100:+.1f}%, mất trắng {g.wiped.mean() * 100:.0f}% ({len(g)})" for b, g in X.groupby("rb", observed=True)))
        if k == "pump":
            Y = X.dropna(subset=["pre"]).copy(); Y["pb"] = pd.qcut(Y.pre, 3, labels=["coin êm trước bơm", "vừa", "đã nóng sẵn"])
            print("   theo biến động 14 ngày TRƯỚC bơm: " + " · ".join(f"{b}: TB {g.r.mean() * 100:+.1f}%, mất trắng {g.wiped.mean() * 100:.0f}% ({len(g)})" for b, g in Y.groupby("pb", observed=True)))
            X["mb"] = pd.cut(X.mania, [-1, 0, 2, 5, 999], labels=["0", "1–2", "3–5", "≥6"])
            print("   theo số lần bơm toàn sàn 7 ngày trước: " + " · ".join(f"{b}: TB {g.r.mean() * 100:+.1f}%, mất trắng {g.wiped.mean() * 100:.0f}% ({len(g)})" for b, g in X.groupby("mb", observed=True)))
        print("   theo BTC biến động cao (> phân vị 80% năm trước): " + " · ".join(f"{'BTC rung mạnh' if b else 'bình thường'}: TB {g.r.mean() * 100:+.1f}% ({len(g)})" for b, g in X.groupby("bhot")))
        V = [("chuẩn (đang chạy)", lambda x: np.ones(len(x))),
             ("VS cỡ theo biến động 24 giờ", lambda x: np.where(np.isnan(x.rq), 1, np.clip(x.rq / x.rng, 0.25, 1))),
             ("MANIA ≥ 3 lần bơm/7 ngày → bỏ", lambda x: (x.mania < 3).astype(float)),
             ("MANIA ≥ 6 lần bơm/7 ngày → bỏ", lambda x: (x.mania < 6).astype(float)),
             ("BTCV BTC rung mạnh → bỏ", lambda x: (~x.bhot).astype(float))]
        if k == "pump":
            V += [("HOT coin đã nóng sẵn → bỏ", lambda x: np.where(np.isnan(x.pq) | np.isnan(x.pre), 1, (x.pre <= x.pq).astype(float))),
                  ("HOT → cỡ ½ (không bỏ hẳn)", lambda x: np.where(np.isnan(x.pq) | np.isnan(x.pre), 1, np.where(x.pre <= x.pq, 1, 0.5))),
                  ("VS + HOT", lambda x: np.where(np.isnan(x.rq), 1, np.clip(x.rq / x.rng, 0.25, 1)) * np.where(np.isnan(x.pq) | np.isnan(x.pre), 1, (x.pre <= x.pq).astype(float))),
                  ("VS + MANIA≥6", lambda x: np.where(np.isnan(x.rq), 1, np.clip(x.rq / x.rng, 0.25, 1)) * (x.mania < 6))]
        else:
            V += [("VS + BTCV", lambda x: np.where(np.isnan(x.rq), 1, np.clip(x.rq / x.rng, 0.25, 1)) * (~x.bhot))]
        print(f"   {'tuỳ chọn':<34}{'lệnh':>6}{'cỡ TB':>7}{'TB/lệnh':>9}{'tin cậy 90%':>18}{'mất trắng':>10} │ danh mục:{'TỔNG':>8}{'sụt':>7}{'2024–25':>9}{'2026':>8}")
        for nm, fn in V:
            m = np.asarray(fn(X), dtype=float); Z = X.assign(m=m); Zk = Z[Z.m > 0]
            n, tot, dd, a, b = port(Z, cf["sz"], cf["mx"])
            print(f"   {nm:<34}{len(Zk):>6}{Zk.m.mean():>7.2f}{(Zk.r * Zk.m).sum() / Zk.m.sum() * 100:+8.1f}%{ci(Zk.r.values, Zk.m.values):>18}{Zk.wiped.mean() * 100:9.0f}% │ {n:>5} lệnh{tot:+7.1f}%{dd:6.0f}%{a:+8.1f}%{b:+7.1f}%")
    print("\nGhi chú: VS chỉ thu nhỏ lệnh (×¼…×1), không phóng to; mốc & phân vị tính từ các lần TRƯỚC đó. Funding tháng này chưa có → lệnh đóng trong tháng này bị bỏ.")


if __name__ == "__main__":
    main()
