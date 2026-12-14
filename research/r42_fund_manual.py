"""Vòng 42 – "Funding cực âm → Long": chép lại cách ĐÓNG TAY của Jason thành luật (Jason 15/12/2026: "bạn replicate khả năng đóng tay của tôi được không?").
Sổ tiền thật 29/11–14/12: 12 lệnh anh đóng tay đều sớm (3 phút → 4 giờ, 1 lệnh 37 giờ) khi lời ~ +0,5–3%: tổng +1,1 USDT; 5 lệnh để bot tự đóng
(hết 72 giờ / chạm cắt lỗ −20% trên sàn): −4,8 USDT. Câu hỏi: luật "lời ≥ x% thì chốt ngay" có lời thật không, hay chỉ là may?
Sự kiện ĐÚNG LUẬT BOT (worker/quant.js fund): kỳ funding chốt ÂM và thấp nhất 5% của chính coin đó trong 90 ngày (≥ 150 kỳ lịch sử),
8 giờ trước đó giá KHÔNG giảm (đã hấp thụ) → Long ở giá mở cây 1 giờ ngay sau chốt; cùng coin không vào lại khi lệnh trước còn giữ (72 giờ).
Mọi hợp đồng USDT Binance (kể cả đã huỷ niêm yết) 01/2024 → hết tháng trước, nến 1 GIỜ (cùng cây chạm cả chốt & cắt → tính cắt), phí + trượt 30 bps khứ hồi,
cắt lỗ trượt thêm 0,5%, funding cộng/trừ từng kỳ khi giữ (vòng 37 R37.sim).
Thử: chốt lời +0,5 / 1 / 1,5 / 2 / 3 / 5% · cắt lỗ −20% (đang chạy, x1 giá) / −10 / −5 / không · giữ tối đa 8 / 24 / 72 giờ; so với giữ cố định 72 giờ không chốt.
Chạy: python research/r42_fund_manual.py (qua research.yml)."""
import concurrent.futures as cf
import itertools as it
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round42.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r37_negfund_tight as R37  # noqa: E402

CUT = pd.Timestamp("2026-01-01", tz="UTC")


def main():
    syms = E.list_symbols(); M = R37.months(); E.log(f"{len(syms)} mã · {len(M)} tháng funding")
    jobs = [(s, m) for s in syms for m in M]
    FF = {}
    with cf.ThreadPoolExecutor(64) as ex:
        for (s, m), df in zip(jobs, ex.map(lambda j: R30.fetch_f(*j), jobs)):
            if df is not None and len(df):
                FF.setdefault(s, []).append(df)
    FF = {s: R34.prep_f(pd.concat(L)) for s, L in FF.items()}
    ev = []
    for s, F in FF.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT") or len(F) < 200:
            continue
        t = F.t.values.astype("datetime64[ns]").astype(np.int64); r = F.r.values
        for i in np.flatnonzero(r < 0):
            a = np.searchsorted(t, t[i] - 90 * 86400 * 10**9, "left"); h = r[a:i]
            if len(h) < 150 or (h < r[i]).mean() > 0.05:
                continue
            ev.append(dict(s=s, t=F.t.iloc[i], r=r[i], rh=F.rh.iloc[i]))
    EV = pd.DataFrame(ev).sort_values("t").reset_index(drop=True)
    E.log(f"{len(EV)} kỳ funding đạt chuẩn thấp nhất 5%/90 ngày – tải nến 1 giờ…")
    need = sorted({(r.s, m) for r in EV.itertuples() for m in {r.t.strftime("%Y-%m"), (r.t + pd.Timedelta(days=4)).strftime("%Y-%m"), (r.t - pd.Timedelta(days=1)).strftime("%Y-%m")}
                   if m < R37.TODAY.strftime("%Y-%m")})
    with cf.ThreadPoolExecutor(48) as ex:
        KK = dict(zip(need, ex.map(lambda k: R37.k1h(*k), need)))
    KS = {}
    for (s, m), df in KK.items():
        if df is not None:
            KS.setdefault(s, []).append(df)
    KS = {s: pd.concat(L).drop_duplicates("t").sort_values("t").reset_index(drop=True) for s, L in KS.items()}
    rows, busy = [], {}
    for r in EV.itertuples():
        K = KS.get(r.s)
        if K is None or (r.s in busy and r.t < busy[r.s]):
            continue
        tv = K.t.values.astype("datetime64[ns]").astype(np.int64); i0 = int(np.searchsorted(tv, r.t.value, "left"))
        if i0 >= len(K) - 80 or abs(tv[i0] - r.t.value) > 3600e9 or i0 < 9:
            continue
        r8 = K.c.values[i0 - 1] / K.c.values[i0 - 9] - 1
        if r8 < 0:      # bot: 8 giờ qua giá vẫn giảm → chưa hấp thụ, bỏ
            continue
        busy[r.s] = r.t + pd.Timedelta(hours=72)
        rows.append(dict(s=r.s, t=r.t, rh=r.rh, r8=r8, P=R37.prep_ev(K, i0, FF[r.s])))
    X = pd.DataFrame(rows)
    print(f"\n#### Vòng 42 – Funding cực âm → Long theo ĐÚNG LUẬT BOT · {X.t.min():%d/%m/%Y} → {X.t.max():%d/%m/%Y} · {len(X)} lệnh · {X.s.nunique()} mã")
    print("x1, phí + trượt 30 bps khứ hồi, cắt lỗ trượt thêm 0,5%, nến 1 giờ (cùng cây chạm cả chốt & cắt → tính cắt). % theo giá trị lệnh, đã gồm funding.")
    rng = np.random.default_rng(7)
    out = []
    for tp, sl, H in list(it.product((0.5, 1, 1.5, 2, 3, 5), (20, 10, 5, 0), (8, 24, 72))) + [(0, 20, 72), (0, 0, 72), (0, 20, 24)]:
        L = []
        for r in X.itertuples():
            o = R37.sim(r.P, 1, tp, sl, H)
            if o:
                L.append((o[0], o[1], o[2], r.t))
        R = pd.DataFrame(L, columns=["r", "how", "h", "t"]); a, b = R[R.t < CUT], R[R.t >= CUT]
        B = np.array([rng.choice(R.r.values, len(R)).mean() for _ in range(1000)])
        out.append(dict(k=(f"chốt +{tp:g}%" if tp else "không chốt") + " · " + (f"cắt −{sl}%" if sl else "không cắt") + f" · tối đa {H}g", n=len(R), m=R.r.mean(), lo=np.percentile(B, 5), md=R.r.median(),
                        w=(R.r > 0).mean(), tpr=(R.how == "tp").mean(), slr=(R.how == "sl").mean(), hh=R.h.mean(), aw=R.r[R.r > 0].mean(), al=R.r[R.r <= 0].mean(),
                        m1=a.r.mean(), n1=len(a), m2=b.r.mean(), n2=len(b), fix=not tp))
    D = pd.DataFrame(out)
    print(f"\n{'cách':<36}{'lệnh':>5}{'TB':>8}{'cận dưới 90%':>13}{'trung vị':>9}{'thắng':>7}{'chốt':>6}{'cắt':>5}{'giờ':>5}{'TB thắng':>9}{'TB thua':>9}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}")
    show = pd.concat([D[D.fix], D[~D.fix].sort_values("m", ascending=False).head(12), D[D.k.str.match(r"chốt \+(1|2|3)% · cắt −20% · tối đa 72g")]]).drop_duplicates("k")
    for r in show.itertuples():
        print(f"{('◦ ' if r.fix else '') + r.k:<36}{r.n:>5}{r.m * 100:+7.2f}%{r.lo * 100:+12.2f}%{r.md * 100:+8.2f}%{r.w * 100:6.0f}%{r.tpr * 100:5.0f}%{r.slr * 100:4.0f}%{r.hh:5.0f}"
              f"{r.aw * 100:+8.2f}%{r.al * 100:+8.2f}%  |{r.n1:>6}{r.m1 * 100:+7.2f}%{r.n2:>6}{r.m2 * 100:+7.2f}%")
    print(f"\n{len(D)} cách · TB dương {(D.m > 0).mean() * 100:.0f}% · dương cả 2 giai đoạn {((D.m1 > 0) & (D.m2 > 0)).mean() * 100:.0f}% · cận dưới 90% > 0: {(D.lo > 0).mean() * 100:.0f}%")
    print("◦ = không chốt lời (kiểu bot đang chạy: giữ 72 giờ, cắt lỗ −20% trên sàn). 'giờ' = số giờ giữ TB.")


if __name__ == "__main__":
    main()
