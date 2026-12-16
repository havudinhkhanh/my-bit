"""Vòng 46 – Phương pháp "mùa vụ theo thứ, 20 tuần" (seas20): đang giữ Long mà hôm sau tín hiệu đổi sang Short thì sao?
Jason 16/12/2026: "đang long sao mà chuyển short, nếu đang có vị thế long thì để long … lỗ mới có 1 ngày chuyển short luôn thì chả lỗ".
So bản gốc (đổi danh mục mỗi ngày, đảo chiều ngay) với các cách GIỮ:
  V1 đảo chiều → chỉ đóng, không mở ngược
  V2 đang giữ thì không đảo: tín hiệu ngược chiều → giữ nguyên; chỉ đóng khi coin rời cả 2 nhóm
  V3 đang lỗ thì giữ (kể cả tín hiệu ngược / rời nhóm) tới khi hoà vốn so với giá vào, rồi mới theo tín hiệu
  V3b như V3 nhưng giữ tối đa 14 ngày
  V4 mỗi phần giữ 7 ngày (mỗi ngày đổi 1/7 danh mục)
Mọi bản: tổng tỉ trọng ≤ 100% vốn, cùng cách tính phí / trượt / funding với phòng thử nghiệm (research/lab.py). Chỉ dữ liệu giá công khai."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402


def norm(W):
    g = np.abs(W).sum(1, keepdims=True); return np.where(g > 1, W / np.maximum(g, 1e-12), W)


def v1(T):
    W = np.zeros_like(T); p = np.zeros(T.shape[1])
    for d in range(T.shape[0]):
        w = T[d].copy(); w[np.sign(w) * np.sign(p) < 0] = 0.0; W[d] = p = w
    return W


def v2(T):
    W = np.zeros_like(T); p = np.zeros(T.shape[1])
    for d in range(T.shape[0]):
        w = T[d].copy(); flip = np.sign(w) * np.sign(p) < 0; w[flip] = p[flip]; W[d] = p = w
    return norm(W)


def v3(D, T, cap=None):
    W = np.zeros_like(T); p = np.zeros(T.shape[1]); ent = np.full(T.shape[1], np.nan); age = np.zeros(T.shape[1])
    for d in range(T.shape[0]):
        w = T[d].copy()
        if d > 0:
            px = D.C[d - 1]      # quyết định đầu ngày d bằng giá đóng hôm trước
            under = (p != 0) & np.isfinite(ent) & np.isfinite(px) & (np.sign(p) * (px / ent - 1) < 0)
            if cap: under &= age < cap
            w[under] = p[under]
        new = (np.sign(w) != np.sign(p)) & (w != 0); ent[new] = D.O[d][new]; age = np.where(w != 0, np.where(new, 1, age + 1), 0); ent[w == 0] = np.nan
        w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] = p = w
    return norm(W)


def v4(T):
    W = np.zeros_like(T)
    for d in range(T.shape[0]):
        W[d] = T[max(0, d - 6):d + 1].sum(0) / 7
    return W


def main():
    D = L.load_all() if hasattr(L, "load_all") else None
    if D is None:
        syms = [s for s in L.E.list_symbols() if s not in L.SKIP]; parts, top = [], None
        for m in L.month_list():
            p = L.load_month(m, syms, top)
            if p[4]:
                v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
            parts.append(p)
        D = L.extend(L.build(parts))
        try: L.fill_funding(D)
        except Exception as e: print("funding OKX lỗi", e)  # noqa: BLE001
    T = LM.seas20(D)["W"]; NR = getattr(D, "nreal", D.nd); sl = slice(D.ev0, NR); dates = D.dates[sl]
    V = [("V0 gốc – đổi mỗi ngày, đảo chiều ngay", T), ("V1 đảo chiều → chỉ đóng", v1(T)), ("V2 đang giữ thì không đảo chiều", v2(T)),
         ("V3 đang lỗ thì giữ tới hoà vốn", v3(D, T)), ("V3b như V3, tối đa 14 ngày", v3(D, T, 14)), ("V4 mỗi phần giữ 7 ngày", v4(T))]
    print(f"\n#### Vòng 46 – seas20: đảo chiều ngay hay giữ vị thế · {dates[0].date()} → {dates[-1].date()} · {len(dates)} ngày · đã trừ phí, trượt, funding")
    print(f"{'Cách':<40} {'cả giai đoạn':>13} {'%/năm':>8} {'Sharpe':>7} {'sụt sâu':>8} {'365 ngày':>9} {'90 ngày':>8} {'phí/ngày':>9} {'giữ TB':>7}  theo năm")
    for nm, W in V:
        g, c, f, ex, tu = L.pnl(D, W); net = (g - c + f)[sl]; st = L.stats(net, dates); tot = (np.prod(1 + net) - 1) * 100
        hold = ex[sl].mean() / max(tu[sl].mean(), 1e-9)
        print(f"{nm:<40} {tot:>12.1f}% {st['yr']:>7.1f}% {st['sharpe']:>7.2f} {st['dd']:>7.1f}% {st['d365']:>8.1f}% {st['d90']:>7.1f}% {c[sl].mean() * 100:>8.3f}% {hold:>5.1f} ngày  {st['by']}")
        st15 = L.stats((g - 1.5 * c + f)[sl], dates); print(f"{'':<40} phí +50%: Sharpe {st15['sharpe']} · bỏ 5 ngày tốt nhất: {st['no5']}%/ngày · lời gộp trước phí {g[sl].mean() * 100:.3f}%/ngày")


if __name__ == "__main__":
    main()
