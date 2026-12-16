"""Vòng 47 – Phương pháp đổi danh mục MỖI GIỜ (thay vì mỗi ngày): có lợi thế sau phí không?
Jason 16/12/2026: "nếu thêm 1 phương pháp mở mỗi 1h thì sao? thử nghiệm đi". Chỉ dữ liệu giá công khai (nến 1 giờ data.binance.vision).

Vũ trụ : mỗi tháng 80 hợp đồng USDT khối lượng lớn nhất THÁNG TRƯỚC (không nhìn trước), kể cả coin đã huỷ niêm yết.
Cách đo: tín hiệu tính lúc đóng nến giờ h, vào lệnh ở giá đóng giờ h, ăn biến động giờ h+1. Tổng tỉ trọng = 100% vốn (x1).
Phí    : mỗi lần đổi tỉ trọng trả |Δw| × phí một chiều. 3 mức: 0,07% (taker 0,05% + trượt 0,02%), 0,04% (taker VIP / BNB), 0,02% (lệnh chờ – maker).
Chưa tính funding (đổi mỗi giờ thì phần lớn lệnh không giữ qua mốc funding 8 giờ). k = số giờ giữ mỗi phần (danh mục chồng 1/k mỗi giờ → ít đổi hơn).

Phương pháp (đều trung lập thị trường: Long nhóm đầu / Short nhóm cuối 20% trừ khi ghi khác):
  rev1     đảo chiều 1 giờ: mua coin giảm mạnh nhất giờ qua, bán coin tăng mạnh nhất
  rev4     đảo chiều 4 giờ
  mom24    theo đà 24 giờ
  seas20   mùa vụ theo giờ trong ngày: coin nào 20 ngày qua hay tăng đúng giờ này thì mua (Heston–Sadka)
  seasR    như seas20 nhưng trừ đi trung bình mọi giờ của coin đó (chỉ lấy phần "giờ này khác thường")
  btcH     chỉ BTC: 30 ngày qua giờ này BTC hay tăng → Long, hay giảm → Short (không trung lập)
  fundH    giờ trước mốc funding (7, 15, 23 giờ UTC): bán coin tăng mạnh 8 giờ qua, mua coin giảm mạnh – ăn dòng đóng lệnh trước khi trả funding
"""
import concurrent.futures as cf
import os
import sys
import time

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round47.log")
os.environ.setdefault("R30_START", "2023-01")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402
import r45b_runup_path as R45  # noqa: E402

TOPN, Q = 80, 0.2
FEES = (0.0007, 0.0004, 0.0002)
EV0 = pd.Timestamp("2023-07-01")
END_M = (pd.Timestamp(R30.TODAY).to_period("M") - 1).strftime("%Y-%m")       # chỉ tháng đã đóng


def universe(daily):
    """tháng → danh sách top N theo khối lượng tháng trước"""
    rows = []
    for s, df in daily.items():
        dd = pd.to_datetime(df.d); dd = dd.dt.tz_localize(None) if dd.dt.tz is not None else dd
        d = df.assign(m=dd.dt.to_period("M").values).groupby("m").qv.sum()
        rows += [(m, s, v) for m, v in d.items()]
    T = pd.DataFrame(rows, columns=["m", "s", "v"])
    U = {}
    for m in pd.period_range("2023-02", END_M, freq="M"):
        p = T[T.m == m - 1].nlargest(TOPN, "v").s.tolist()
        if p:
            U[m] = p
    return U


def load_h(U):
    jobs = sorted({(s, str(m)) for m, L in U.items() for s in L})
    t0 = time.time(); by = {}
    with cf.ThreadPoolExecutor(64) as ex:
        for (s, _), df in zip(jobs, ex.map(lambda j: R45.fetch_1(j[0], "monthly", j[1], "k"), jobs)):
            if df is not None:
                by.setdefault(s, []).append(df[["t", "c"]])
    E.log(f"tải {len(jobs)} tệp nến 1 giờ trong {time.time() - t0:.0f}s · {len(by)} mã")
    C = pd.concat({s: pd.concat(L).drop_duplicates("t").set_index("t").c for s, L in by.items()}, axis=1).sort_index()
    C = C[~C.index.duplicated()]
    idx = pd.date_range(C.index.min().floor("h"), C.index.max().floor("h"), freq="h")
    return C.reindex(idx)


def xs_w(S, mask, q=Q):
    """điểm số → tỉ trọng Long nhóm đầu / Short nhóm cuối, tổng |w| = 1"""
    S = np.where(mask & np.isfinite(S), S, np.nan); W = np.zeros_like(S)
    for i in range(S.shape[0]):
        v = S[i]; ok = np.isfinite(v); n = ok.sum()
        if n < 10:
            continue
        k = max(1, int(n * q)); o = np.argsort(np.where(ok, v, np.nan))   # nan cuối
        lo = o[:k]; hi = o[n - k:n]
        W[i, hi] = 0.5 / k; W[i, lo] = -0.5 / k
    return W


def smooth(W, k):
    if k <= 1:
        return W
    cs = np.cumsum(np.vstack([np.zeros((1, W.shape[1])), W]), 0)
    out = (cs[k:] - cs[:-k]) / k
    return np.vstack([np.cumsum(W[:k - 1], 0) / k, out]) if k > 1 else out


def run(W, R, fee):
    g = np.nansum(W[:-1] * R[1:], 1)
    to = np.abs(np.diff(np.vstack([np.zeros((1, W.shape[1])), W]), axis=0)).sum(1)[:-1]
    return g - to * fee, g, to


def stats(net, ix):
    s = pd.Series(net, index=ix); s = s[s.index >= EV0]
    yr = s.groupby(s.index.year).apply(lambda x: (np.prod(1 + x) - 1) * 100)
    sh = s.mean() / s.std() * np.sqrt(8760) if s.std() > 0 else 0
    eq = np.cumprod(1 + s.values); dd = (1 - eq / np.maximum.accumulate(eq)).max() * 100
    return f"{(eq[-1] - 1) * 100:>8.1f}% Sharpe {sh:>5.2f} sụt {dd:>5.1f}%  " + " ".join(f"{y}:{v:+.0f}%" for y, v in yr.items())


def main():
    daily = R30.load(); U = universe(daily)
    C = load_h(U); ix = C.index; syms = list(C.columns); c = C.values
    R = c / np.vstack([np.full((1, c.shape[1]), np.nan), c[:-1]]) - 1; R[~np.isfinite(R)] = np.nan
    R = np.clip(R, -0.5, 0.5)
    mon = ix.to_period("M"); mask = np.zeros_like(c, dtype=bool); col = {s: j for j, s in enumerate(syms)}
    for m, L in U.items():
        rows = mon == m; js = [col[s] for s in L if s in col]
        mask[np.ix_(rows, js)] = True
    mask &= np.isfinite(c)
    lc = np.log(c)
    def ret(h):
        x = lc - np.vstack([np.full((h, c.shape[1]), np.nan), lc[:-h]]); return x
    hr = ix.hour.values
    print(f"\n#### Vòng 47 – đổi danh mục mỗi giờ · nến 1 giờ · top {TOPN} coin/tháng · {ix[0]:%m/%Y} → {ix[-1]:%m/%Y} (đánh giá từ {EV0:%m/%Y}) · chưa tính funding")
    # mùa vụ theo giờ: trung bình lợi nhuận cùng giờ trong 20 ngày trước
    r1 = np.nan_to_num(R)
    def seas(days, resid=False):
        S = np.full_like(c, np.nan)
        for h in range(24):
            rows = np.flatnonzero(hr == h)
            X = r1[rows]; cs = np.cumsum(np.vstack([np.zeros((1, X.shape[1])), X]), 0)
            m = np.full_like(X, np.nan); m[days:] = (cs[days:-1] - cs[:-days - 1]) / days
            S[rows] = m
        if resid:
            cs = np.cumsum(np.vstack([np.zeros((1, c.shape[1])), r1]), 0); L = days * 24
            base = np.full_like(c, np.nan); base[L:] = (cs[L:-1] - cs[:-L - 1]) / L
            S = S - base
        return np.roll(S, -1, 0)      # điểm lúc đóng giờ h dùng cho giờ h+1 → mùa vụ của GIỜ KẾ TIẾP
    M = {}
    M["rev1"] = xs_w(-ret(1), mask)
    M["rev4"] = xs_w(-ret(4), mask)
    M["mom24"] = xs_w(ret(24), mask)
    M["seas20"] = xs_w(seas(20), mask)
    M["seasR"] = xs_w(seas(20, True), mask)
    W = np.zeros_like(c); jb = col.get("BTCUSDT")
    if jb is not None:
        sb = seas(30)[:, jb]; W[:, jb] = np.sign(np.nan_to_num(sb))
    M["btcH"] = W
    F = xs_w(-ret(8), mask); F[~np.isin(hr, (6, 14, 22))] = 0      # W[t] ăn nến t+1 → giữ trong nến mở lúc 7, 15, 23 giờ (giờ ngay trước mốc funding)
    M["fundH"] = F
    print(f"{'phương pháp':<9} {'k':>2} {'lời gộp/giờ':>11} {'đổi/giờ':>8}   " + "   ".join(f"phí {f * 100:.2f}%/chiều: cả giai đoạn · Sharpe · sụt · theo năm" for f in FEES[:1]))
    for nm, W0 in M.items():
        for k in (1, 4, 8, 24):
            if nm == "fundH" and k > 1:
                continue
            W = smooth(W0, k); _, g, to = run(W, R, 0)
            gm = np.mean(g[ix[1:] >= EV0]) * 1e4; tm = np.mean(to[ix[1:] >= EV0])
            print(f"{nm:<9} {k:>2} {gm:>9.2f}bp {tm:>8.3f}   gộp trước phí: {stats(g, ix[1:])}")
            for f in FEES:
                n, _, _ = run(W, R, f); print(f"{'':<9} {'':>2} {'':>11} {'':>8}   phí {f * 100:.2f}%: {stats(n, ix[1:])}")
    print("\nGhi chú: 'lời gộp/giờ' = lợi nhuận trước phí trung bình mỗi giờ (bp = 0,01%); 'đổi/giờ' = tổng |Δ tỉ trọng| mỗi giờ (1 = đổi toàn bộ danh mục một chiều).")
    print("Hoà vốn khi lời gộp/giờ ≈ đổi/giờ × phí. Vd đổi 1,0/giờ với phí 0,07% cần lời gộp ≥ 7 bp mỗi giờ.")


if __name__ == "__main__":
    main()
