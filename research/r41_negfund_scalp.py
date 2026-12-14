"""Vòng 41 – Funding CỰC ÂM: giữ RẤT NGẮN vài phút, lời 1 ít là chốt, tính đủ trượt giá (Jason 15/12/2026:
"funding cực âm, nếu giữ rất ngắn vài phút lời một ít, tính trượt giá ra luôn thì sao?").
Sự kiện như vòng 37: kỳ funding chốt ≤ −0,1%/giờ (Short trả ≥ 0,8%/8 giờ), cùng coin cách ≥ 7 ngày, mọi hợp đồng USDT (kể cả đã huỷ niêm yết), 01/2024 → hết tháng trước.
Nến 1 PHÚT (tệp ngày của data.binance.vision) quanh lúc chốt. 2 cách vào (Long – đúng chiều của "Funding cực âm → Long"):
  SAU   vào giá mở phút đầu tiên sau giờ chốt (như bot: chờ sổ funding cập nhật) – KHÔNG ăn funding kỳ này
  TRƯỚC vào giá mở 5 / 2 / 1 phút trước giờ chốt, giữ qua giờ chốt (chốt/cắt chỉ bật từ lúc chốt) → NHẬN funding kỳ đó (mức funding gần như biết trước qua giá dự báo – hơi lạc quan)
Thoát: chốt lời +x% (lệnh giới hạn chờ sẵn: phí 0,02%, cần giá vượt qua 0,05% mới tính khớp) · cắt lỗ −y% (lệnh thị trường) · hết N phút (lệnh thị trường).
Chi phí: vào lệnh thị trường phí 0,05% + trượt s · thoát thị trường phí 0,05% + trượt s · s = 0,1% hoặc 0,3% (coin bị ép, sổ mỏng). Cùng phút chạm cả chốt & cắt → tính cắt.
So với: Short cùng các mức (đánh ngược), và giữ cố định kiểu cũ trong cùng khung phút.
Chạy: python research/r41_negfund_scalp.py (qua research.yml)."""
import concurrent.futures as cf
import datetime as dt
import itertools as it
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round41.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r37_negfund_tight as R37  # noqa: E402

TODAY = dt.date.today()
CUT = pd.Timestamp("2026-01-01", tz="UTC")
FEE_T, FEE_M, THRU = 0.0005, 0.0002, 0.0005
SLIPS = (0.001, 0.003)
HMAX = 240


def win1m(s, t):
    """nến 1 phút [t − 10 phút, t + HMAX phút] → DataFrame (index = phút epoch) hoặc None"""
    days = sorted({(t - pd.Timedelta(minutes=10)).date(), t.date(), (t + pd.Timedelta(minutes=HMAX)).date()})
    L = [E.fetch(s, "daily", d.isoformat()) for d in days]
    L = [x for x in L if x is not None and len(x)]
    if not L:
        return None
    d = pd.concat(L).drop_duplicates("t").sort_values("t").set_index("t")
    a = int(t.value // 60e9) - 10
    d = d[(d.index >= a) & (d.index <= a + 10 + HMAX)]
    if len(d) < HMAX:
        return None
    d = d.reindex(np.arange(a, a + 11 + HMAX)); c = d.c.ffill()
    return dict(o=d.o.fillna(c).values, h=d.h.fillna(c).values, l=d.l.fillna(c).values, c=c.values)


TS = 10      # vị trí phút chốt funding trong cửa sổ (cửa sổ bắt đầu 10 phút trước giờ chốt)


def sim(W, side, k0, tp, sl, N, slip, fund):
    """vào giá mở phút k0 (lệnh thị trường) → lời theo giá trị lệnh. tp/sl: % (0 = không), N: phút giữ tối đa (vào trước giờ chốt: tính từ lúc chốt), fund: funding của kỳ (đã theo chiều).
    Funding CHỈ tính khi vị thế còn mở lúc chốt (phút TS) – soát lại 15/12: bản đầu cộng funding cả khi đã chốt/cắt trước giờ chốt → lời ảo.
    Vào trước giờ chốt: chốt lời / cắt lỗ chỉ bật từ lúc chốt (mục đích là giữ qua giờ chốt để nhận funding)."""
    o, h, l = W["o"], W["h"], W["l"]; e = o[k0] * (1 + side * slip); arm = max(k0, TS)
    up = e * (1 + tp / 100) if tp else None; dn = e * (1 - sl / 100) if sl else None
    if side < 0:
        up, dn = (e * (1 + sl / 100) if sl else None), (e * (1 - tp / 100) if tp else None)
    for k in range(arm, min(len(o), arm + N)):      # giữ tối đa N phút KỂ TỪ lúc chốt (vào trước) / từ lúc vào (vào sau)
        hit_up = up is not None and h[k] >= up * (1 + (THRU if side > 0 else 0)); hit_dn = dn is not None and l[k] <= dn * (1 - (THRU if side < 0 else 0))
        loss = (hit_dn if side > 0 else hit_up)
        if loss:
            px = (min(dn, o[k]) if side > 0 else max(up, o[k])) * (1 - side * slip)
            return side * (px / e - 1) - FEE_T - FEE_T + (fund if k >= TS else 0.0), "sl"
        if hit_up if side > 0 else hit_dn:
            px = up if side > 0 else dn
            return side * (px / e - 1) - FEE_T - FEE_M + (fund if k >= TS else 0.0), "tp"
    kx = min(len(o) - 1, arm + N); px = o[kx] * (1 - side * slip)
    return side * (px / e - 1) - FEE_T - FEE_T + (fund if kx > TS else 0.0), "time"


def sim_mk(W, side, k0, d, tp, sl, N, slip):
    """Jason 15/12 "lời nhỏ đánh số lượng": VÀO BẰNG LỆNH GIỚI HẠN chờ sẵn (phí 0,02%, không trượt) ở giá mở phút k0 lùi d% (Long: thấp hơn),
    chỉ tính khớp khi giá đi QUA mức đó 0,05% trong 2 phút (không thì bỏ – không tốn gì). Chốt lời lệnh giới hạn 0,02%; cắt lỗ / hết giờ lệnh thị trường 0,05% + trượt.
    Bắt đầu xét thoát từ phút SAU phút khớp (không biết thứ tự trong phút → bi quan). → (lời, cách thoát) hoặc None nếu không khớp."""
    o, h, l = W["o"], W["h"], W["l"]; L = o[k0] * (1 - side * d / 100); kf = None
    for k in range(k0, min(len(o), k0 + 2)):
        if (side > 0 and l[k] <= L * (1 - THRU)) or (side < 0 and h[k] >= L * (1 + THRU)):
            kf = k; break
    if kf is None:
        return None
    e = L; up = e * (1 + tp / 100) if tp else None; dn = e * (1 - sl / 100) if sl else None
    if side < 0:
        up, dn = (e * (1 + sl / 100) if sl else None), (e * (1 - tp / 100) if tp else None)
    for k in range(kf + 1, min(len(o), kf + 1 + N)):
        hit_up = up is not None and h[k] >= up * (1 + (THRU if side > 0 else 0)); hit_dn = dn is not None and l[k] <= dn * (1 - (THRU if side < 0 else 0))
        if hit_dn if side > 0 else hit_up:
            px = (min(dn, o[k]) if side > 0 else max(up, o[k])) * (1 - side * slip)
            return side * (px / e - 1) - FEE_M - FEE_T, "sl"
        if hit_up if side > 0 else hit_dn:
            return side * ((up if side > 0 else dn) / e - 1) - FEE_M - FEE_M, "tp"
    kx = min(len(o) - 1, kf + 1 + N); px = o[kx] * (1 - side * slip)
    return side * (px / e - 1) - FEE_M - FEE_T, "time"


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
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        last = None
        for t, rh, r in zip(F.t[F.rh <= -R37.T0], F.rh[F.rh <= -R37.T0], F.r[F.rh <= -R37.T0]):
            if last is not None and (t - last).days < 7:
                continue
            last = t; ev.append(dict(s=s, t=t, rh=rh, r=r))
    EV = pd.DataFrame(ev).sort_values("t").reset_index(drop=True)
    EV = EV[EV.t < pd.Timestamp(TODAY, tz="UTC") - pd.Timedelta(days=2)]
    E.log(f"{len(EV)} sự kiện – tải nến 1 phút…")
    with cf.ThreadPoolExecutor(32) as ex:
        WS = list(ex.map(lambda r: win1m(r.s, r.t.floor("min")), EV.itertuples()))
    X = [(r, W) for r, W in zip(EV.itertuples(), WS) if W is not None]
    print(f"\n#### Vòng 41 – funding cực âm (≤ −{R37.T0}%/giờ), giữ vài phút · {EV.t.min():%d/%m/%Y} → {EV.t.max():%d/%m/%Y} · {len(EV)} sự kiện · có nến 1 phút: {len(X)}")
    print("Phí: vào/thoát thị trường 0,05% + trượt s mỗi chiều · chốt lời bằng lệnh giới hạn 0,02% (cần giá vượt 0,05%). Funding: SAU = không nhận · TRƯỚC = nhận đủ kỳ vừa chốt (Long nhận khi âm).")

    def run(side, when, tp, sl, N, slip):
        L = []
        for (r, W) in X:
            k0 = {"TRƯỚC": 8, "TRƯỚC 1p": 9, "TRƯỚC 5p": 5}.get(when, 11)      # W bắt đầu 10 phút trước chốt: 8 = 2 phút trước, 9 = 1 phút trước, 5 = 5 phút trước, 11 = 1 phút sau chốt
            fund = (-side * r.r) if when.startswith("TRƯỚC") else 0.0      # r < 0: Long nhận |r|, Short trả (chỉ khi còn giữ lúc chốt – xem sim)
            v, how = sim(W, side, k0, tp, sl, N, slip, fund); L.append((v, how, r.t, r.rh))
        R = pd.DataFrame(L, columns=["r", "how", "t", "rh"]); a, b = R[R.t < CUT], R[R.t >= CUT]
        R["fu"] = [(-side * r.r) if when.startswith("TRƯỚC") else 0.0 for (r, _) in X]
        return dict(n=len(R), m=R.r.mean(), fu=R.fu.mean(), tm=float(np.mean(np.sort(R.r.values)[len(R) // 20: len(R) - len(R) // 20])), md=R.r.median(), w=(R.r > 0).mean(), sl=(R.how == "sl").mean(), tp=(R.how == "tp").mean(), m1=a.r.mean(), n1=len(a), m2=b.r.mean(), n2=len(b),
                    vx=R[R.rh <= -0.3].r.mean() if (R.rh <= -0.3).sum() >= 10 else np.nan)

    G = list(it.product((0.3, 0.5, 1, 2, 3), (0, 1, 2, 5), (1, 2, 3, 5, 10, 15, 30, 60)))      # Jason 15/12: thêm giữ 1 / 2 phút
    hdr = f"{'cách':<46}{'lệnh':>5}{'TB':>8}{'bỏ 5% 2 đầu':>12}{'funding TB':>11}{'trung vị':>9}{'thắng':>7}{'chốt':>6}{'cắt':>5}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}{'rất cực':>9}"
    for slip in SLIPS:
        for side, nm in ((1, "LONG"), (-1, "SHORT")):
            for when in (("SAU", "TRƯỚC 5p", "TRƯỚC", "TRƯỚC 1p") if side > 0 else ("SAU", "TRƯỚC")):
                out = []
                for tp, sl, N in G:
                    o = run(side, when, tp, sl, N, slip); o["k"] = f"{nm} {when} · chốt {tp:g}% · {'cắt ' + str(sl) + '%' if sl else 'không cắt'} · ≤{N}p"; out.append(o)
                for N in (1, 2, 5, 15, 60, 240):
                    o = run(side, when, 0, 0, N, slip); o["k"] = f"◦ {nm} {when} · giữ cố định {N}p"; o["fix"] = 1; out.append(o)
                D = pd.DataFrame(out)
                print(f"\n== {nm} · vào {when} giờ chốt · trượt {slip * 100:.1f}%/chiều")
                print(hdr)
                short = D[D.k.str.contains(r"≤[12]p$", regex=True)].sort_values("m", ascending=False).head(6)      # đúng câu hỏi: giữ 1–2 phút
                show = pd.concat([D[D.get("fix", 0) == 1], D[D.get("fix", 0) != 1].sort_values("m", ascending=False).head(8), short,
                                  D.assign(mn=np.minimum(D.m1.fillna(-9), D.m2.fillna(-9))).sort_values("mn", ascending=False).head(4)]).drop_duplicates("k")
                for r in show.itertuples():
                    print(f"{r.k:<46}{r.n:>5}{r.m * 100:+7.2f}%{r.tm * 100:+11.2f}%{r.fu * 100:+10.2f}%{r.md * 100:+8.2f}%{r.w * 100:6.0f}%{r.tp * 100:5.0f}%{r.sl * 100:5.0f}%  |{r.n1:>6}{r.m1 * 100:+7.2f}%{r.n2:>6}{r.m2 * 100:+7.2f}%{r.vx * 100:+8.2f}%")
                print(f"   {len(D)} cách · TB dương {(D.m > 0).mean() * 100:.0f}% · dương cả 2 giai đoạn {((D.m1 > 0) & (D.m2 > 0)).mean() * 100:.0f}%")
    # ---- lệnh giới hạn cả 2 đầu (giảm phí + trượt) – vào sau giờ chốt
    hd2 = f"{'cách':<52}{'khớp':>6}{'lệnh':>6}{'TB':>8}{'bỏ 5% 2 đầu':>12}{'trung vị':>9}{'thắng':>7}{'chốt':>6}{'cắt':>5}  |{'24–25':>6}{'TB':>8}{'2026':>6}{'TB':>8}{'TB × khớp':>10}"
    for slip in SLIPS:
        for side, nm in ((1, "LONG"), (-1, "SHORT")):
            out = []
            for d, tp, sl, N in it.product((0, 0.1, 0.3), (0.2, 0.3, 0.5, 1), (0, 1, 2), (1, 2, 3, 5, 10, 30)):
                L = []
                for (r, W) in X:
                    v = sim_mk(W, side, 11, d, tp, sl, N, slip)
                    if v:
                        L.append((v[0], v[1], r.t))
                if len(L) < 50:
                    continue
                R = pd.DataFrame(L, columns=["r", "how", "t"]); a, b = R[R.t < CUT], R[R.t >= CUT]
                out.append(dict(k=f"{nm} giới hạn −{d:g}% · chốt {tp:g}% · {'cắt ' + str(sl) + '%' if sl else 'không cắt'} · ≤{N}p", f=len(R) / len(X), n=len(R), m=R.r.mean(),
                                tm=float(np.mean(np.sort(R.r.values)[len(R) // 20: len(R) - len(R) // 20])), md=R.r.median(), w=(R.r > 0).mean(), tp=(R.how == "tp").mean(), sl=(R.how == "sl").mean(),
                                m1=a.r.mean(), n1=len(a), m2=b.r.mean(), n2=len(b)))
            D = pd.DataFrame(out)
            if not len(D):
                continue
            print(f"\n== {nm} · vào SAU giờ chốt bằng LỆNH GIỚI HẠN (phí 0,02%, không trượt) · cắt lỗ / hết giờ trượt {slip * 100:.1f}%")
            print(hd2)
            show = pd.concat([D.sort_values("m", ascending=False).head(10), D.assign(mn=np.minimum(D.m1.fillna(-9), D.m2.fillna(-9))).sort_values("mn", ascending=False).head(4),
                              D[D.k.str.contains(r"≤[12]p$", regex=True)].sort_values("m", ascending=False).head(4)]).drop_duplicates("k")
            for r in show.itertuples():
                print(f"{r.k:<52}{r.f * 100:5.0f}%{r.n:>6}{r.m * 100:+7.2f}%{r.tm * 100:+11.2f}%{r.md * 100:+8.2f}%{r.w * 100:6.0f}%{r.tp * 100:5.0f}%{r.sl * 100:5.0f}%  |{r.n1:>6}{r.m1 * 100:+7.2f}%{r.n2:>6}{r.m2 * 100:+7.2f}%{r.m * r.f * 100:+9.3f}%")
            print(f"   {len(D)} cách · TB dương {(D.m > 0).mean() * 100:.0f}% · dương cả 2 giai đoạn {((D.m1 > 0) & (D.m2 > 0)).mean() * 100:.0f}%")
    print("\nGhi chú: % theo giá trị lệnh (x1). 'rất cực' = TB riêng nhóm ≤ −0,3%/giờ. TRƯỚC dùng mức funding thật của kỳ đó (thực tế chỉ biết mức dự báo → hơi lạc quan).")


if __name__ == "__main__":
    main()
