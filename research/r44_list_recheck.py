"""Vòng 44 – 🆕 Short coin MỚI NIÊM YẾT: kiểm lại bằng cách tính mới (Jason 15/12/2026 rà soát các kiểu chơi đang bật).
Số đang hiện trên trang (718 lệnh, +5,7%/lệnh, 2022–26) là của vòng 10 – cùng cách tính cũ mà ở Short coin bơm đã phải đổi từ +15% thành −2,8%/lệnh
(thanh lý quá lạc quan, bỏ sót mã bị huỷ niêm yết). Ở đây tính lại như vòng 36:
  • mọi hợp đồng USDT (kể cả đã huỷ niêm yết), nến ngày từ 01/2023; "niêm yết" = ngày đầu tiên có nến (bỏ mã đã có từ đầu dữ liệu)
  • Short x1 cô lập ở giá mở ngày thứ 2 (≈ 0–24 giờ sau niêm yết) hoặc ngày thứ 3 (≈ 24–48 giờ – bot vào khoảng giữa 2 mốc), giữ 7 / 14 ngày
  • thanh lý có trừ funding vào ký quỹ + ký quỹ duy trì 2,5%; dữ liệu đứt (huỷ niêm yết) → đóng ở giá cuối; phí + trượt 30 bps
  • thêm: 🛡️ cắt lỗ bảo vệ 1,85× (theo giá cao nhất ngày, trượt 0,5%)
Chạy: python research/r44_list_recheck.py (qua research.yml)."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round44.log")
import r30_pump_streak as R30  # noqa: E402
import r34_pump_funding as R34  # noqa: E402
import r35_pump_grid as R35  # noqa: E402
import r36_pump_robust as R36  # noqa: E402

SL = 1.85


def with_stop(df, i0, fu, hold, t):
    """t = kết quả R36.sim không cắt lỗ; nếu trong lúc giữ giá cao nhất ngày chạm SL × giá vào TRƯỚC khi thanh lý / hết giờ → đóng ở đó"""
    e = df.o[i0]
    for i in range(i0, min(len(df), i0 + hold)):
        if df.d[i] > t["d1"]:
            break
        if df.h[i] >= e * SL:
            f = fu.sum(df.d[i0], df.d[i] + pd.Timedelta(days=1)) if fu is not None else 0.0
            if min(f, 0.0) < -(SL - 1 - 0.03):      # funding âm đã ăn gần hết ký quỹ → vẫn bị thanh lý trước
                return t
            return dict(t, r=max(-1.0, -(SL * 1.005 - 1) + f - R36.COST / 1e4), wiped=False, stop=True, d1=df.d[i])
    return dict(t, stop=False)


def main():
    data = R30.load()
    first = min(df.d[0] for df in data.values())
    ev = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT") or len(df) < 4 or (df.d[0] - first).days < 20:
            continue
        if (df.d[2] - df.d[0]).days != 2:
            continue
        ev.append(dict(s=s, d=df.d[0]))
    T = pd.DataFrame(ev).sort_values("d").reset_index(drop=True)
    trig = [(r.s, data[r.s].d[0], data[r.s].d[min(len(data[r.s]) - 1, 20)]) for r in T.itertuples()]
    FU = {s: R35.Fund(R34.prep_f(f)) for s, f in R30.funding_for(trig).items() if f is not None and len(f)}
    print(f"\n#### Vòng 44 – Short coin mới niêm yết, tính lại · {T.d.min():%d/%m/%Y} → {T.d.max():%d/%m/%Y} · {len(T)} lần niêm yết (kể cả mã đã huỷ)")
    rng = np.random.default_rng(3)
    print(f"\n{'cách':<46}{'lệnh':>5}{'TB/lệnh':>9}{'cận dưới 90%':>13}{'trung vị':>9}{'thắng':>7}{'mất trắng':>10}{'bị cắt':>7}  | " + "  ".join(f"{y:>12}" for y in ("2023", "2024", "2025", "2026")) + "  | danh mục 5 ô × 5%")
    for day, hold, sl in [(1, 14, 0), (2, 14, 0), (1, 7, 0), (2, 7, 0), (2, 14, 1), (2, 7, 1), (1, 14, 1)]:
        L = []
        for r in T.itertuples():
            df = data[r.s]
            if day >= len(df):
                continue
            t = R36.sim(df, day, FU.get(r.s), hold, 1.0, False)
            if t is None or t["d1"] >= R36.MS:
                continue
            if sl:
                t = with_stop(df, day, FU.get(r.s), hold, t)
            t.update(s=r.s, g1=0.0); L.append(t)
        if len(L) < 20:
            continue
        X = pd.DataFrame(L); B = np.array([rng.choice(X.r.values, len(X)).mean() for _ in range(2000)])
        by = "  ".join(f"{(g.r.mean() * 100):+6.1f}% ({len(g):>3})" if len(g) else f"{'–':>12}" for g in (X[X.d0.dt.year == y] for y in (2023, 2024, 2025, 2026)))
        n, tot, yr, dd, p25, p26 = R35.portfolio(X)
        nm = f"vào ngày {day + 1} · giữ {hold} ngày" + (f" · 🛡️ cắt {SL}×" if sl else " · không cắt lỗ")
        print(f"{nm:<46}{len(X):>5}{X.r.mean() * 100:+8.1f}%{np.percentile(B, 5) * 100:+12.1f}%{X.r.median() * 100:+8.1f}%{(X.r > 0).mean() * 100:6.0f}%{X.wiped.mean() * 100:9.1f}%"
              f"{(X.stop.mean() * 100 if sl else 0):6.0f}%  | {by}  | {n} lệnh · /năm {yr:+.1f}% · sụt {dd:.0f}%")
    print("\nGhi chú: nến ngày → mức thanh lý / cắt lỗ xét theo giá cao nhất ngày (hơi bi quan). 'vào ngày 2' ≈ 0–24 giờ sau niêm yết, 'ngày 3' ≈ 24–48 giờ.")


if __name__ == "__main__":
    main()
