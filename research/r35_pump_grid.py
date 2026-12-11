"""Vòng 35 – Short coin vừa bơm: tìm cách cho lợi nhuận TB/lệnh DƯƠNG RÕ (Jason 11/12/2026: "làm gì để trung bình lợi nhuận của tôi không lỗ tới lời tốt").

Vì sao A (đang chạy) lỗ TB −2,8% dù trung vị +21%: 25% lệnh mất trắng (x1 không cắt lỗ, giá lên ~+96% là thanh lý) – đuôi lỗ ăn hết phần lời.
→ Cần cắt đuôi mà không cắt mất lệnh thắng. Lưới thử (mọi tổ hợp vào × cắt lỗ × ra × lọc), dữ liệu & funding như vòng 30/34:
  VÀO  E1 ngày 2 (như bot) · E2 ngày 3 · E3 sau nến ĐỎ đầu tiên (≤5 ngày) · E4 sau ngày đầu tiên đóng DƯỚI đáy hôm trước (gãy đà, ≤6 ngày)
       E5 khi giá đóng đã trả lại ≥ 1/3 cú bơm (≤7 ngày) · E6 chờ funding dịu: ngày đầu tiên từ ngày 2 funding kỳ gần nhất ≥ −0,1%/giờ (≤4 ngày)
  CẮT  S0 không (thanh lý ~1,96×) · S1 chạm 1,05× đỉnh · S2 chạm 1,15× đỉnh · S3 chạm +30% giá vào · S4 ĐÓNG ngày trên đỉnh → ra mở cửa hôm sau
       (đỉnh = giá cao nhất từ ngày bơm tới trước lúc vào; cắt bằng lệnh dừng trên sàn, trượt +1%; mở cửa nhảy qua mức cắt → khớp giá mở)
  RA   X7 giữ 7 ngày · X14 giữ 14 ngày · T30 chốt khi giá về −30% (tối đa 14 ngày) · T50 chốt −50% · TR dời cắt theo: giá giảm ≥ 20% → cắt ở đáy thấp nhất × 1,15
  LỌC  F0 không · Ff funding lúc vào ≥ −0,1%/giờ · Fw ngày bơm có râu trên ≥ 30% (đẩy lên rồi bị xả) · Fs ngày bơm đóng sát đỉnh (râu < 30%)
       Fb BTC 7 ngày trước lúc vào giảm · Fp bơm ≥ 150%
  Cùng ngày nến cắt & chốt đều chạm → tính CẮT trước (bi quan). Funding thật Binance cả lệnh. Phí 30 bps khứ hồi.
Chọn: xếp hạng trên 2024–25, XEM LẠI trên 2026 (chưa dùng để chọn) – tổ hợp nào tốt ở cả 2 mới đáng tin. Danh mục 5 lệnh × 5% như bot cho các tổ hợp đứng đầu.
Chạy: python research/r35_pump_grid.py (qua research.yml)."""
import datetime as dt
import itertools as it
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round35.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402

TODAY = dt.date.today()
MS = pd.Timestamp(TODAY.replace(day=1), tz="UTC")
CUT = pd.Timestamp("2026-01-01", tz="UTC")
COST = 30.0
EN = ("E1", "E2", "E3", "E4", "E5", "E6")
ST = ("S0", "S1", "S2", "S3", "S4")
XT = ("X7", "X14", "T30", "T50", "TR")
FL = ("F0", "Ff", "Fw", "Fs", "Fb", "Fp")
NM = {"E1": "vào ngày 2", "E2": "vào ngày 3", "E3": "sau nến đỏ đầu", "E4": "sau ngày gãy đáy", "E5": "trả lại ≥1/3", "E6": "chờ funding dịu",
      "S0": "không cắt", "S1": "cắt 1,05×đỉnh", "S2": "cắt 1,15×đỉnh", "S3": "cắt +30%", "S4": "đóng trên đỉnh",
      "X7": "giữ 7n", "X14": "giữ 14n", "T30": "chốt −30%", "T50": "chốt −50%", "TR": "cắt dời theo",
      "F0": "", "Ff": "funding ≥−0,1%/g", "Fw": "râu trên ≥30%", "Fs": "đóng sát đỉnh", "Fb": "BTC 7n giảm", "Fp": "bơm ≥150%"}


class Fund:
    """funding 1 mã → tra nhanh: kỳ chốt gần nhất (%/giờ) trước t, tổng tỉ lệ trong [t0, t1)"""
    def __init__(self, fr):
        self.t = fr.t.values.astype("datetime64[ns]").astype(np.int64); self.rh = fr.rh.values; self.cs = np.concatenate([[0.0], np.cumsum(fr.r.values)])

    def last(self, t):
        k = np.searchsorted(self.t, t.value, "left") - 1
        return self.rh[k] if k >= 0 else np.nan

    def sum(self, t0, t1):
        a = np.searchsorted(self.t, t0.value, "left"); b = np.searchsorted(self.t, t1.value, "left")
        return self.cs[b] - self.cs[a]


def entry(df, i, rule, fu):
    """chỉ số ngày vào (giá mở) theo luật – chỉ dùng thông tin đã biết trước giá mở đó"""
    n = len(df)
    if rule == "E1":
        return i + 1
    if rule == "E2":
        return i + 2
    if rule == "E3":
        return next((j + 1 for j in range(i + 1, min(n, i + 6)) if df.c[j] < df.o[j]), None)
    if rule == "E4":
        return next((j + 1 for j in range(i + 1, min(n, i + 7)) if df.c[j] < df.l[j - 1]), None)
    if rule == "E5":
        top = df.h[i]; base = df.o[i]
        return next((j + 1 for j in range(i, min(n, i + 8)) if df.c[j] <= top - (top - base) / 3), None)
    if rule == "E6":
        if fu is None:
            return i + 1
        return next((j for j in range(i + 1, min(n, i + 5)) if not (fu.last(df.d[j]) < -0.1)), None)
    return None


def sim(df, i0, fu, stp, xt, peak):
    """Short x1 vào giá mở ngày i0 → dict(r, wiped, d1, path, how)"""
    e = df.o[i0]; liq = e * R30.LIQ; hold = 7 if xt == "X7" else 14; i1 = min(len(df), i0 + hold)
    sp = {"S1": peak * 1.05, "S2": peak * 1.15, "S3": e * 1.3}.get(stp, 0.0)
    if sp and sp <= e * 1.005:
        sp = e * 1.02      # đỉnh đã thấp hơn giá vào (hiếm) → cắt sát +2%
    tp = {"T30": 0.7, "T50": 0.5}.get(xt, 0.0) * e
    path = []; how = None; xp = None; x_day = None; lo = e; tr = 0.0; flag = False
    for i in range(i0, i1):
        if flag:      # S4: hôm trước đóng trên đỉnh → ra giá mở
            how, xp, x_day = "cut", df.o[i] * 1.005, df.d[i]; break
        stop = min([x for x in (sp, tr) if x], default=0.0)      # Short: mức cắt gần nhất phía trên giá
        if stop and df.h[i] >= stop:
            xp = (max(stop, df.o[i]) if i > i0 else stop) * 1.01; how = "cut" if stop == sp else "trail"; x_day = df.d[i]
            if xp >= liq:
                how, xp = "wiped", None
            path.append(max(0.0, 1 - (xp / e - 1)) if xp else 0.0); break
        if df.h[i] >= liq:
            how, x_day = "wiped", df.d[i]; path.append(0.0); break
        if tp and df.l[i] <= tp:
            how, xp, x_day = "tp", tp, df.d[i]; path.append(1 - (tp / e - 1)); break
        lo = min(lo, df.l[i])
        if xt == "TR" and lo <= e * 0.8:
            tr = lo * 1.15
        if stp == "S4" and df.c[i] > peak:
            flag = True
        path.append(max(0.0, 1 - (df.c[i] / e - 1)))
    if how is None:
        if i1 >= len(df):
            return None
        how, xp, x_day = "hold", df.o[i1], df.d[i1]
    if how == "wiped":
        r = -1.0
    else:
        r = -(xp / e - 1) - COST / 1e4 + (fu.sum(df.d[i0], x_day) if fu is not None else 0.0)
    return dict(r=max(r, -1.0), wiped=how == "wiped", d0=df.d[i0], d1=x_day, path=path, how=how)


def portfolio(X):
    X = X.assign(_g=-X.g1).sort_values(["d0", "_g"]).reset_index(drop=True)
    days = pd.date_range(X.d0.min(), X.d1.max(), freq="D", tz="UTC"); eq = cash = 1.0; opn = []; curve = []; n = 0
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
            a = eq * 0.05; cash -= a; n += 1; opn.append(dict(s=t.s, d0=t.d0, d1=t.d1, a=a, r=t.r, path=t.path))
        eq = cash + sum(p["a"] * (p["path"][min(len(p["path"]) - 1, (d - p["d0"]).days)] if p["path"] else 1) for p in opn); curve.append(eq)
    c = pd.Series(curve, index=days); dd = (1 - c / c.cummax()).max(); yrs = max(len(c) / 365, 0.1)
    c25 = c[c.index < CUT]; c26 = c[c.index >= CUT]
    p25 = (c25.iloc[-1] - 1) * 100 if len(c25) else float("nan"); p26 = (c26.iloc[-1] / c25.iloc[-1] - 1) * 100 if len(c25) and len(c26) else float("nan")
    return n, (c.iloc[-1] - 1) * 100, (c.iloc[-1] ** (1 / yrs) - 1) * 100, dd * 100, p25, p26


def main():
    data = R30.load()
    btc = data.get("BTCUSDT"); bmap = dict(zip(btc.d, btc.c)) if btc is not None else {}
    rows = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values
        for i in np.where((g >= R30.CHG) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 2 >= len(df) or (df.d[i:i + 16].diff().dt.days.dropna() != 1).any():
                continue
            rows.append(dict(s=s, i=int(i), g1=g[i], d=df.d[i], wick=(df.h[i] - df.c[i]) / max(df.h[i] - df.o[i], 1e-12)))
    T = pd.DataFrame(rows).sort_values("d").reset_index(drop=True)
    trig = [(r.s, data[r.s].d[max(0, r.i - 1)], data[r.s].d[min(len(data[r.s]) - 1, r.i + 26)]) for r in T.itertuples()]
    FU = {s: Fund(R34.prep_f(f)) for s, f in R30.funding_for(trig).items() if f is not None and len(f)}
    E.log(f"funding: {len(FU)} mã")
    print(f"\n#### Vòng 35 – Short coin vừa bơm: lưới vào × cắt × ra × lọc · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} sự kiện · {T.s.nunique()} mã")
    print("Chọn trên 2024–25, xem lại 2026. % theo giá trị lệnh (Short x1), đã trừ phí 30 bps + funding thật Binance. Lệnh đóng trong tháng này bị bỏ.")

    trades = {}
    for r in T.itertuples():
        df = data[r.s]; fu = FU.get(r.s)
        for en in EN:
            j0 = entry(df, r.i, en, fu)
            if j0 is None or j0 >= len(df):
                continue
            peak = df.h[r.i:j0].max()
            if peak / df.o[j0] - 1 > 0.8:      # đỉnh quá xa giá vào (giá đã sập rất sâu trước khi vào) – vẫn giữ, cắt theo đỉnh vô nghĩa → chỉ bỏ S1/S2
                pass
            fin = fu.last(df.d[j0]) if fu is not None else np.nan
            b0 = bmap.get(df.d[j0 - 1]); b7 = bmap.get(df.d[j0 - 1] - pd.Timedelta(days=7))
            meta = dict(s=r.s, g1=r.g1, ev=f"{r.s}{r.d:%Y%m%d}", fin=fin, wick=r.wick, btc7=(b0 / b7 - 1) if b0 and b7 else np.nan, far=peak / df.o[j0] - 1)
            for stp, xt in it.product(ST, XT):
                if stp in ("S1", "S2") and meta["far"] > 0.8:
                    continue
                t = sim(df, j0, fu, stp, xt, peak)
                if t is None or t["d1"] >= MS:
                    continue
                t.update(meta); trades.setdefault((en, stp, xt), []).append(t)

    def filt(X, f):
        if f == "Ff":
            return X[~(X.fin < -0.1)]
        if f == "Fw":
            return X[X.wick >= 0.3]
        if f == "Fs":
            return X[X.wick < 0.3]
        if f == "Fb":
            return X[X.btc7 < 0]
        if f == "Fp":
            return X[X.g1 >= 1.5]
        return X

    out = []; FR = {}
    for key, L in trades.items():
        X0 = pd.DataFrame(L)
        for f in FL:
            X = filt(X0, f)
            a, b = X[X.d0 < CUT], X[X.d0 >= CUT]
            if len(a) < 20 or len(b) < 8:
                continue
            FR[(*key, f)] = X
            out.append(dict(k=(*key, f), n1=len(a), m1=a.r.mean(), md1=a.r.median(), w1=(a.r > 0).mean(), wp1=a.wiped.mean(),
                            n2=len(b), m2=b.r.mean(), md2=b.r.median(), w2=(b.r > 0).mean(), wp2=b.wiped.mean(), n=len(X), m=X.r.mean(), f1=a.r.quantile(0.1)))
    R = pd.DataFrame(out)
    nm = lambda k: " · ".join(NM[x] for x in k if NM[x])
    def show(D, title):
        print(f"\n== {title}")
        print(f"{'tổ hợp':<62}{'2024–25: lệnh':>13}{'TB':>8}{'trung vị':>9}{'thắng':>7}{'mất trắng':>10}  |{'2026: lệnh':>11}{'TB':>8}{'trung vị':>9}{'thắng':>7}")
        for r in D.itertuples():
            print(f"{nm(r.k):<62}{r.n1:>13}{r.m1 * 100:+7.1f}%{r.md1 * 100:+8.1f}%{r.w1 * 100:6.0f}%{r.wp1 * 100:9.1f}%  |{r.n2:>11}{r.m2 * 100:+7.1f}%{r.md2 * 100:+8.1f}%{r.w2 * 100:6.0f}%")
    base = R[R.k.apply(lambda k: k == ("E1", "S0", "X7", "F0"))]
    show(base, "Gốc (bot đang chạy)")
    print(f"\n{len(R)} tổ hợp đủ lệnh · dương cả 2 giai đoạn: {((R.m1 > 0) & (R.m2 > 0)).sum()} · TB 2024–25 ≥ +5% và 2026 ≥ +5%: {((R.m1 >= 0.05) & (R.m2 >= 0.05)).sum()}")
    show(R.sort_values("m1", ascending=False).head(25), "25 tổ hợp TB cao nhất 2024–25 (chọn) → 2026 có giữ được không")
    show(R[(R.m1 > 0) & (R.m2 > 0)].assign(mn=lambda z: np.minimum(z.m1, z.m2)).sort_values("mn", ascending=False).head(20), "20 tổ hợp có giai đoạn TỆ hơn vẫn cao nhất (bền nhất)")
    print("\n== Trung bình theo từng yếu tố (TB/lệnh 2024–25 | 2026, trên mọi tổ hợp chứa yếu tố đó)")
    for pos, grp in ((0, EN), (1, ST), (2, XT), (3, FL)):
        print("  " + " · ".join(f"{NM[g] or 'không lọc'} {R[R.k.str[pos] == g].m1.mean() * 100:+.1f}|{R[R.k.str[pos] == g].m2.mean() * 100:+.1f}" for g in grp))

    print("\n== Danh mục như bot (5 lệnh × 5% tài sản) – gốc + 12 tổ hợp bền nhất")
    pick = [("E1", "S0", "X7", "F0")] + list(R[(R.m1 > 0) & (R.m2 > 0)].assign(mn=lambda z: np.minimum(z.m1, z.m2)).sort_values("mn", ascending=False).head(12).k)
    for k in pick:
        if k in FR:
            n, tot, yr, dd, p25, p26 = portfolio(FR[k])
            print(f"  {nm(k):<62} {n:>4} lệnh · TỔNG {tot:+7.1f}% · /năm {yr:+6.1f}% · sụt sâu nhất {dd:4.1f}% · 2024–25 {p25:+7.1f}% · 2026 {p26:+7.1f}%")
    print(f"\nGhi chú: {len(R)} tổ hợp thử cùng lúc → tổ hợp đứng đầu thường đẹp hơn thực tế (may mắn); tin hơn khi cả 2 giai đoạn cùng tốt & yếu tố tốt đều trên nhiều tổ hợp.")
    print("Nến ngày: không biết thứ tự cao/thấp trong ngày → ngày chạm cả cắt & chốt tính cắt trước. Cắt khớp +1% trượt. Thanh lý x1 ≈ 1,96× giá vào.")


if __name__ == "__main__":
    main()
