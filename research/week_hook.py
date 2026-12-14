"""NHÌN LẠI TUẦN → 2 giả thuyết về BẮT RÂU SẬP đã xếp hàng từ các lượt 30/11 và 07/12/2026 (cần mô hình nến 1 phút – máy chấm theo ngày không làm được):
  H1. "Nghỉ bắt râu khi hôm trước BTC đã giảm mạnh"            (rút ra từ tuần 30/11: BTC sập 3 ngày liền, Bắt râu sập lỗ −61 bps/lệnh)
  H2. "Chỉ bắt cú sập khi nhiều coin cùng sốc trong 60 phút"   (rút ra từ tuần 16/11: tuần cả thị trường sập là tuần Bắt râu sập lời nhất)
Dữ liệu: mọi cú sốc 01/2024 → 25/11/2026 đã lưu ở research/data/round25_ev.json.gz (mô hình nến 1 phút của vòng 22 / 25, luật thoát 'cur' = luật bot đang chạy),
lọc & cỡ lệnh ĐÚNG như research/verify.py::hook. Mẫu này DỪNG TRƯỚC các tuần đã gợi ra H1 (30/11) → với H1 đây là số liệu giả thuyết chưa từng thấy;
H2 rút ra từ tuần 16/11 nằm TRONG mẫu (1 tuần / 99 tuần).
Ngưỡng đặt TRƯỚC khi xem kết quả, không dò:
  H1: lợi suất BTC của ngày UTC liền trước ngày vào lệnh (đóng → đóng): ≤ −5% | −5…−2% | −2…+2% | ≥ +2%   (2% = ngưỡng sẵn có của week_scan.py; 5% = "giảm mạnh");
      thêm 1 biến thể duy nhất: tổng 3 ngày trước ≤ −10%.
  H2: số MÃ KHÁC có cú sốc CÙNG CHIỀU (nến 1 phút ≥ 3%, mạnh ≥ 4 lần dao động, khối lượng ≥ 8×) trong 60 phút trước cú sốc: 0 | 1–2 | ≥ 3.
Mọi điều kiện chỉ dùng số liệu có TRƯỚC lúc vào lệnh. Mô hình nến 1 phút thổi phồng mức lời tuyệt đối (xem vòng 23) → chỉ dùng để SO SÁNH giữa các nhóm.
Kiểm định: hoán vị nhãn theo NGÀY (lệnh cùng ngày phụ thuộc nhau), khoảng tin cậy bootstrap theo ngày, và từng nửa năm.
Chỉ ĐO – không đổi gì trong bot. Chạy: python research/week_hook.py [--synthetic]"""
import gzip
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "week_hook.log")
import events as E  # noqa: E402

log = E.log
SYN = "--synthetic" in sys.argv
SRC = os.path.join(HERE, "data", "round25_ev.json.gz")
SZ, W, FAR = 0.075, 8, ("1.25", "1.5")      # như verify.py::hook


def btc_daily(d0, d1):
    """{ngày UTC (số ngày từ 1970): lợi suất đóng → đóng} của BTCUSDT futures, tệp nến ngày theo tháng."""
    if SYN:
        rng = np.random.default_rng(5); return {d: float(r) for d, r in zip(range(d0, d1 + 1), rng.normal(0, 0.03, d1 - d0 + 1))}
    rows = []; p = pd.Period(pd.Timestamp(d0 * 86400, unit="s"), "M") - 1
    while p.start_time.value // 86400_000_000_000 <= d1:
        b = E.get(f"{E.BASE}/monthly/klines/BTCUSDT/1d/BTCUSDT-1d-{p}.zip"); x = E.parse(b) if b else None
        if x is None: log(f"  thiếu nến ngày BTC tháng {p}")
        else: rows.append(x)
        p += 1
    k = pd.concat(rows).drop_duplicates("t").sort_values("t"); day = (k.t.values // 1440).astype(int); c = k.c.values
    return {int(day[i]): float(c[i] / c[i - 1] - 1) for i in range(1, len(c)) if day[i] - day[i - 1] == 1}


def trade_bps(r):
    Lg = [(r["res"][D], SZ / 2) for D in FAR if D in r["res"] and r["res"][D]["f"] <= W]
    if r["side"] > 0 and r["r15"] <= -300 and "0.0" in r["res"]: Lg.append((r["res"]["0.0"], 0.02))
    if not Lg or any("cur" not in l for l, _ in Lg): return None
    return sum(l["cur"] * s for l, s in Lg) / sum(s for _, s in Lg), sum(l["cur"] / 1e4 * s for l, s in Lg) * 100


def table(X, key, order, title):
    log(f"\n{title}")
    halves = sorted(X.half.unique())
    log("| Nhóm | Lệnh | Ngày | TB bps/lệnh | KTC 95% (theo ngày) | Thắng | Tổng % tài khoản | " + " | ".join(halves) + " |\n|---|---|---|---|---|---|---|" + "---|" * len(halves))
    rng = np.random.default_rng(11)
    for g in order:
        v = X[X[key] == g]
        if not len(v): log(f"| {g} | 0 | 0 | – | – | – | – |" + " – |" * len(halves)); continue
        d = v.groupby("day").agg(b=("b", "sum"), n=("b", "size")); B, N = d.b.values, d.n.values
        bs = [B[i].sum() / N[i].sum() for i in (rng.integers(0, len(d), len(d)) for _ in range(2000))]; lo, hi = np.percentile(bs, [2.5, 97.5])
        hv = " | ".join(f"{v[v.half == h].b.mean():+.0f} ({(v.half == h).sum()})" if (v.half == h).any() else "–" for h in halves)
        log(f"| {g} | {len(v)} | {len(d)} | {v.b.mean():+.0f} | {lo:+.0f} … {hi:+.0f} | {(v.b > 0).mean() * 100:.0f}% | {v.a.sum():+.1f} | {hv} |")


def perm(X, flag, label):
    """Chênh TB bps/lệnh giữa nhóm có cờ và phần còn lại; p = hoán vị nhãn theo NGÀY (ngày được gán cờ nếu đa số lệnh của ngày có cờ → giữ nguyên cấu trúc cụm)."""
    Xf = X.assign(fl=flag); d = Xf.groupby("day").agg(b1=("b", lambda s: s[Xf.loc[s.index, "fl"]].sum()), n1=("fl", "sum"), b=("b", "sum"), n=("b", "size"))
    obs = d.b1.sum() / max(d.n1.sum(), 1) - (d.b.sum() - d.b1.sum()) / max(d.n.sum() - d.n1.sum(), 1)
    # hoán vị: xáo trộn các NGÀY (mỗi ngày mang nguyên bộ lệnh có cờ / không cờ của nó sang một ngày khác) – tương đương xáo nhãn ở cấp ngày
    frac = (d.n1 / d.n).values; b = d.b.values; n = d.n.values; mb = np.where(n > 0, b / n, 0.0); rng = np.random.default_rng(1); cnt = 0; K = 5000
    for _ in range(K):
        f = rng.permutation(frac); n1 = f * n; s1 = (mb * n1).sum(); st = s1 / max(n1.sum(), 1e-9) - (b.sum() - s1) / max(n.sum() - n1.sum(), 1e-9)
        cnt += abs(st) >= abs(obs)
    log(f"- {label}: {int(d.n1.sum())} lệnh có cờ / {int(d.n.sum())} · chênh {obs:+.0f} bps/lệnh so với phần còn lại · p (hoán vị theo ngày) = {cnt / K:.3f}")


def main():
    ev = json.load(gzip.open(SRC, "rt")); log(f"{len(ev)} cú sốc trong {os.path.basename(SRC)}")
    base = [r for r in ev if r["R"] >= 300 and r["z"] >= 4 and (r["vx"] or 0) >= 8]      # "cú sốc" theo định nghĩa của bot – dùng để đếm độ rộng (H2)
    rows = []
    for r in ev:
        if not (r["R"] >= 300 and r["z"] >= 4 and (r["vx"] or 0) >= 8 and r["prior6"] == 0 and r["r4h"] > -1000 and (r["side"] > 0 or r["r15"] <= 100)): continue
        t = trade_bps(r)
        if t: rows.append(dict(s=r["s"], T=int(r["T"]), side=int(r["side"]), b=t[0], a=t[1]))
    X = pd.DataFrame(rows).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True); X["day"] = X["T"] // 1440
    ts = pd.to_datetime(X["T"] * 60, unit="s"); X["half"] = ts.dt.year.astype(str) + np.where(ts.dt.month <= 6, "H1", "H2")
    log(f"{len(X)} lệnh qua lọc của bot · {ts.min():%d/%m/%Y} → {ts.max():%d/%m/%Y} · {X.day.nunique()} ngày · TB {X.b.mean():+.0f} bps/lệnh · thắng {(X.b > 0).mean() * 100:.0f}% · tổng {X.a.sum():+.1f}% tài khoản (mô hình nến 1 phút)")
    log(f"  Long (bắt cú sập) {int((X.side > 0).sum())} lệnh TB {X[X.side > 0].b.mean():+.0f} · Short (bắt cú vọt) {int((X.side < 0).sum())} lệnh TB {X[X.side < 0].b.mean():+.0f}")

    # ---- H1: BTC hôm trước
    R = btc_daily(int(X.day.min()) - 5, int(X.day.max()))
    r1 = X.day.map(lambda d: R.get(d - 1, np.nan)); r3 = X.day.map(lambda d: sum(R.get(d - k, np.nan) for k in (1, 2, 3)))
    miss = int(r1.isna().sum())
    if miss: log(f"  ⚠️ {miss} lệnh không có lợi suất BTC hôm trước – bỏ khỏi bảng H1")
    X["g1"] = np.select([r1 <= -0.05, r1 <= -0.02, r1 < 0.02, r1 >= 0.02], ["BTC hôm trước ≤ −5%", "−5% … −2%", "−2% … +2%", "≥ +2%"], default="?")
    O1 = ["BTC hôm trước ≤ −5%", "−5% … −2%", "−2% … +2%", "≥ +2%"]; X1 = X[X.g1 != "?"]
    table(X1, "g1", O1, "## H1 – theo lợi suất BTC của ngày UTC liền trước (mọi lệnh)")
    table(X1[X1.side > 0], "g1", O1, "## H1 – chỉ lệnh LONG (bắt cú sập)")
    table(X1[X1.side < 0], "g1", O1, "## H1 – chỉ lệnh SHORT (bắt cú vọt)")
    X["g1b"] = np.where(r3 <= -0.10, "3 ngày trước BTC ≤ −10%", "còn lại"); table(X[r3.notna()], "g1b", ["3 ngày trước BTC ≤ −10%", "còn lại"], "## H1 (biến thể duy nhất) – tổng 3 ngày trước của BTC")
    log("\n## H1 – có ý nghĩa thống kê không")
    perm(X1, (X1.g1 == O1[0]).values, "hôm trước BTC ≤ −5% (mọi lệnh)")
    perm(X1[X1.side > 0], (X1[X1.side > 0].g1 == O1[0]).values, "hôm trước BTC ≤ −5% (chỉ Long)")
    perm(X1, X1.g1.isin(O1[:2]).values, "hôm trước BTC ≤ −2% (mọi lệnh)")
    Xr = X[r3.notna()]; perm(Xr, (Xr.g1b == "3 ngày trước BTC ≤ −10%").values, "3 ngày trước BTC ≤ −10% (mọi lệnh)")
    keep = X1[X1.g1 != O1[0]]
    log(f"- Nếu NGHỈ sau ngày BTC ≤ −5%: còn {len(keep)}/{len(X1)} lệnh · TB {keep.b.mean():+.0f} (đang chạy {X1.b.mean():+.0f}) bps/lệnh · tổng {keep.a.sum():+.1f}% (đang chạy {X1.a.sum():+.1f}%) tài khoản")

    # ---- H2: độ rộng – số mã KHÁC có cú sốc cùng chiều trong 60 phút trước
    by = {}
    for r in base: by.setdefault(int(r["side"]), []).append((int(r["T"]), r["s"]))
    for k in by: by[k].sort()
    Ts = {k: np.array([t for t, _ in v]) for k, v in by.items()}
    def breadth(row):
        t = Ts[row.side]; a, b_ = np.searchsorted(t, row["T"] - 60), np.searchsorted(t, row["T"])      # [T−60, T): chỉ cú sốc ĐÃ xảy ra trước phút này
        return len({by[row.side][i][1] for i in range(a, b_)} - {row.s})
    X["nb"] = X.apply(breadth, axis=1); X["g2"] = np.select([X.nb == 0, X.nb <= 2], ["sập / vọt một mình (0 mã khác)", "1–2 mã khác"], default="≥ 3 mã khác cùng sốc")
    O2 = ["sập / vọt một mình (0 mã khác)", "1–2 mã khác", "≥ 3 mã khác cùng sốc"]
    table(X, "g2", O2, "## H2 – theo số mã KHÁC có cú sốc cùng chiều trong 60 phút trước (mọi lệnh)")
    table(X[X.side > 0], "g2", O2, "## H2 – chỉ lệnh LONG (bắt cú sập)")
    table(X[X.side < 0], "g2", O2, "## H2 – chỉ lệnh SHORT (bắt cú vọt)")
    log("\n## H2 – có ý nghĩa thống kê không")
    perm(X, (X.nb >= 3).values, "≥ 3 mã khác cùng sốc (mọi lệnh)"); perm(X[X.side > 0], (X[X.side > 0].nb >= 3).values, "≥ 3 mã khác cùng sốc (chỉ Long)"); perm(X, (X.nb >= 1).values, "≥ 1 mã khác cùng sốc (mọi lệnh)")
    k2 = X[X.nb >= 1]
    log(f"- Nếu CHỈ bắt khi có ≥ 1 mã khác cùng sốc: còn {len(k2)}/{len(X)} lệnh · TB {k2.b.mean():+.0f} (đang chạy {X.b.mean():+.0f}) bps/lệnh · tổng {k2.a.sum():+.1f}% (đang chạy {X.a.sum():+.1f}%) tài khoản")
    k3 = X[X.nb >= 3]
    log(f"- Nếu CHỈ bắt khi có ≥ 3 mã khác cùng sốc: còn {len(k3)}/{len(X)} lệnh · TB {k3.b.mean() if len(k3) else float('nan'):+.0f} bps/lệnh · tổng {k3.a.sum():+.1f}% tài khoản")
    log("\nLưu ý: 2 giả thuyết × vài cách cắt = ~10 phép so sánh → riêng may rủi cũng cho 1 ô p < 0,1. Tổng % tài khoản ở đây cộng thẳng từng lệnh (không giới hạn số lệnh cùng lúc, không dừng ngày như bot).")


if __name__ == "__main__":
    main()
