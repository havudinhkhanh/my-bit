"""Vòng 31 – Short coin vừa bơm, KHÔNG đóng sau 7 ngày: vào thêm (trung bình giá) khi coin bơm tiếp, đủ ký quỹ để không bị quét,
giữ tới khi giá về có lời rồi mới ra (Jason 09/12/2026: "coin sau đó đằng nào nó cũng trả lại").

Dữ liệu: như vòng 30 (nến ngày mọi hợp đồng USDT từng có, kể cả đã huỷ niêm yết; funding thật theo tháng). Sự kiện: ngày tăng ≥ 100%, khối lượng ≥ 10 triệu USD,
bỏ ngày niêm yết / thiếu ngày dữ liệu. Vào lệnh Short ở giá mở ngày 2 (như bot) – 1 phần = 1 đơn vị tiền.
Cách giữ:
  thang vào thêm: giá (cao nhất ngày) lên tới giá bình quân × (1 + bước) → vào thêm 1 phần (tối đa n lần)
  ký quỹ dự phòng: mỗi phần để sẵn tiền đủ để mức thanh lý ở giá bình quân × L (L = 2 như x1 hiện tại, 3, 5 = giảm đòn bẩy bằng tiền để không)
  ra: giá đóng ngày ≤ giá bình quân × (1 − chốt) · hoặc giữ tối đa 365 ngày · mã bị huỷ niêm yết → đóng ở giá cuối
Đo: % lệnh ra có lời, % bị quét, % còn kẹt tới hôm nay (lỗ chưa chốt), số ngày giữ, tiền bị giam, funding phải trả, lời trên TỔNG tiền dùng (gồm ký quỹ dự phòng)
và lời / (tiền × năm) – so với cách đang chạy (giữ 7 ngày, x1, không vào thêm).
Chạy: python research/r31_pump_hold.py (qua research.yml)."""
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round31.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402

TODAY = dt.date.today()
COST = 30.0


def events(data):
    rows = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT"):
            continue
        g = (df.c / df.o - 1).values
        for i in np.where((g >= R30.CHG) & (df.qv.values >= R30.VOL))[0]:
            if i < 3 or i + 1 >= len(df):
                continue
            dd = df.d[i:i + 16].diff().dt.days.dropna()
            if (dd != 1).any():
                continue
            rows.append(dict(s=s, i=int(i), d=df.d[i], g1=g[i]))
    return pd.DataFrame(rows).sort_values("d").reset_index(drop=True)


def hold(df, i0, F, s, step, nadd, L, tp, maxd=365):
    """Short 1 phần ở giá mở i0; vào thêm khi giá cao nhất ≥ bình quân × (1+step); thanh lý ở bình quân × L; ra khi đóng cửa ≤ bình quân × (1−tp)."""
    e = df.o[i0]; q = 1 / e; units = 1; avg = e; fund = 0.0; fr = F.get(s); mae = 0.0; dead = df.d.iloc[-1] < pd.Timestamp(TODAY - dt.timedelta(days=4), tz="UTC")
    last = min(len(df), i0 + maxd); k = i0; state = "max"
    while k < last:
        h = df.h[k]
        while units <= nadd and step > 0 and h >= avg * (1 + step) and avg * (1 + step) < avg * L:      # vào thêm trước khi chạm thanh lý
            px = avg * (1 + step); q += 1 / px; units += 1; avg = units / q
        if h >= avg * L:
            state = "liq"; break
        mae = max(mae, h / avg - 1)
        if tp is not None and df.c[k] <= avg * (1 - tp) and k > i0:
            state = "tp"; break
        k += 1
    if state == "liq":
        pnl = -units * (L - 1); x_day = df.d[k]      # mất trọn ký quỹ của cả vị thế
    else:
        if state == "max":
            k = last - 1
            state = "dead" if dead and last == len(df) else ("open" if last == len(df) else "max")
        x = df.c[k]; x_day = df.d[k]; pnl = -q * (x - avg)
    if fr is not None:
        m = (fr.t >= df.d[i0]) & (fr.t < x_day)
        fund = float(fr.r[m].sum()) * units      # xấp xỉ: tính như cả vị thế mở từ đầu (Short nhận funding dương, trả funding âm)
    pnl += fund - COST / 1e4 * units
    cap = units * (L - 1)      # tiền thực bỏ ra = ký quỹ (gồm dự phòng) của mọi phần đã vào
    capmax = (nadd + 1) * (L - 1)      # tiền phải để sẵn cho cả thang
    days = max(1, (x_day - df.d[i0]).days)
    return dict(state=state, pnl=pnl, units=units, cap=cap, capmax=capmax, days=days, mae=mae, fund=fund, d0=df.d[i0], sym=s)


def main():
    data = R30.load()
    T = events(data)
    E.log(f"{len(T)} sự kiện bơm")
    trig = [(r.s, data[r.s].d[r.i + 1], data[r.s].d[min(len(data[r.s]) - 1, r.i + 366)]) for r in T.itertuples()]
    F = R30.funding_for(trig); E.log(f"funding {len(F)} mã")
    print(f"\n#### Vòng 31 – Short coin vừa bơm, giữ tới khi có lời (vào thêm + ký quỹ dự phòng) · {len(T)} lần bơm ≥ 100% · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y}")
    print("Vào ở giá mở ngày 2. Tiền tính theo 'phần' = số tiền 1 lệnh. 'Tiền để sẵn' = ký quỹ cả thang (để không bị quét), 'lời/tiền để sẵn' = hiệu quả vốn thật.")
    print("Trạng thái cuối: tp = ra có lời · liq = bị quét · open = còn kẹt tới hôm nay (lỗ/lời chưa chốt, tính theo giá hôm nay) · dead = mã bị huỷ niêm yết, đóng ở giá cuối · max = hết 365 ngày\n")
    V = [("ĐANG CHẠY: x1, giữ 7 ngày, không vào thêm", dict(step=0, nadd=0, L=1.96, tp=None, maxd=7)),
         ("x1, giữ tới khi lời, không vào thêm", dict(step=0, nadd=0, L=1.96, tp=0.0)),
         ("ký quỹ ×2 (thanh lý ở +200%), giữ tới lời", dict(step=0, nadd=0, L=3, tp=0.0)),
         ("ký quỹ ×4 (thanh lý ở +400%), giữ tới lời", dict(step=0, nadd=0, L=5, tp=0.0)),
         ("x1 + vào thêm 1 lần ở +50%, giữ tới lời", dict(step=0.5, nadd=1, L=1.96, tp=0.0)),
         ("ký quỹ ×2 + vào thêm 1 lần ở +50%", dict(step=0.5, nadd=1, L=3, tp=0.0)),
         ("ký quỹ ×2 + vào thêm 2 lần, mỗi +50%", dict(step=0.5, nadd=2, L=3, tp=0.0)),
         ("ký quỹ ×4 + vào thêm 3 lần, mỗi +50%", dict(step=0.5, nadd=3, L=5, tp=0.0)),
         ("ký quỹ ×4 + vào thêm 3 lần, mỗi +100%", dict(step=1.0, nadd=3, L=5, tp=0.0)),
         ("ký quỹ ×2 + vào thêm 2 lần +50%, chốt khi lời 20%", dict(step=0.5, nadd=2, L=3, tp=0.2)),
         ("ký quỹ ×4 + vào thêm 3 lần +50%, chốt khi lời 20%", dict(step=0.5, nadd=3, L=5, tp=0.2))]
    out = {}
    print(f"{'cách giữ':<52}{'ra lời':>7}{'bị quét':>8}{'còn kẹt':>8}{'huỷ NY':>7}{'ngày giữ TV':>12}{'TB vào thêm':>12}{'lời/phần':>10}{'lời/tiền để sẵn':>16}{'lời/(tiền×năm)':>15}{'funding/phần':>13}{'tệ nhất (phần)':>15}")
    for nm, kw in V:
        L = []
        for r in T.itertuples():
            df = data[r.s]
            if r.i + 1 < len(df):
                L.append(hold(df, r.i + 1, F, r.s, **kw))
        X = pd.DataFrame(L); out[nm] = X
        st = X.state.value_counts(normalize=True) * 100
        cy = (X.capmax * X.days / 365).sum()
        print(f"{nm:<52}{st.get('tp', 0):6.0f}%{st.get('liq', 0):7.0f}%{st.get('open', 0):7.0f}%{st.get('dead', 0):6.0f}%{X.days.median():10.0f} n{(X.units - 1).mean():11.2f}"
              f"{X.pnl.mean() * 100:+9.1f}%{X.pnl.sum() / X.capmax.sum() * 100:+15.1f}%{X.pnl.sum() / cy * 100:+14.1f}%{X.fund.mean() * 100:+12.1f}%{X.pnl.min():+14.2f}")
    print("\n  (lời/phần = lời TB mỗi lần bơm tính theo 1 phần tiền lệnh; vào thêm thì lời/lỗ của các phần thêm cũng cộng vào → có thể < −100%)")
    # ---- trường hợp kẹt lâu nhất / lỗ nặng nhất ở cách giữ tới khi lời
    for nm in ("ký quỹ ×2 + vào thêm 2 lần, mỗi +50%", "ký quỹ ×4 + vào thêm 3 lần, mỗi +50%"):
        X = out[nm]
        print(f"\n== {nm}: 10 lần tệ nhất")
        for r in X.nsmallest(10, "pnl").itertuples():
            print(f"   {r.sym:<16} vào {r.d0:%d/%m/%Y} · {r.state:<4} · giữ {r.days:>3} ngày · vào thêm {r.units - 1} · giá đi ngược tối đa +{r.mae * 100:.0f}% · funding {r.fund * 100:+.0f}% · lãi/lỗ {r.pnl:+.2f} phần")
        tpX = X[X.state == "tp"]
        print(f"   lần ra lời: {len(tpX)} · ngày giữ trung vị {tpX.days.median():.0f} · 90% ra trong {tpX.days.quantile(0.9):.0f} ngày · lâu nhất {tpX.days.max()} ngày")
        print("   theo năm vào lệnh – lời/phần TB: " + " · ".join(f"{k}: {v * 100:+.0f}%" for k, v in X.groupby(X.d0.dt.year).pnl.mean().items()))
    print("\nGhi chú: funding tháng đang chạy chưa có → coi 0; vào thêm / thanh lý / chốt đo bằng giá cao nhất / đóng cửa NGÀY. Thanh lý = mất trọn ký quỹ (gồm phần dự phòng) của cả vị thế.")


if __name__ == "__main__":
    main()
