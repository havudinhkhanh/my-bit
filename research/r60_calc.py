"""Vòng 60 – phần tính (chạy trên máy, đọc các tệp r60_XX.npz của round60.py). python research/r60_calc.py <thư mục>
Ròng = gộp − phí vào (lệnh chờ 2, thị trường 5) − phí ra 5 − trượt 10 − funding đi qua · cắt lỗ thảm hoạ −3.500 bps như bot."""
import glob, json, sys, time
import numpy as np

NX, SLIP, CAT = 480, 10.0, 3500.0


def load(d):
    Z = [np.load(f) for f in sorted(glob.glob(f"{d}/r60_[0-9]*.npz"))]; off = np.cumsum([0] + [len(z["s"]) for z in Z])
    C = {k: np.concatenate([z[k] for z in Z]) for k in ("s", "mv", "n2h", "P", "fu", "lD", "lt", "lp", "ltk", "ex", "fa", "ad", "mc", "mx", "miss")}
    e = np.concatenate([z["e"] for z in Z]); C.update(T=e[:, 0].astype(int), side=e[:, 1].astype(int), R=e[:, 2], r15=e[:, 5], r4h=e[:, 6]); C["lk"] = np.concatenate([z["lk"] + o for z, o in zip(Z, off)])
    k = C["lk"]; C["lT"], C["lside"], C["lr15"], C["lR"] = C["T"][k], C["side"][k], C["r15"][k], C["R"][k]
    C["day"] = (C["T"] * 60 + 7 * 3600) // 86400; C["lday"] = C["day"][k]; yr = np.array([time.gmtime(t * 60).tm_year for t in C["T"]]); C["yr"] = yr; C["lyr"] = yr[k]
    return C


def fund(C, idx):
    """funding phải trả (bps, + = trả) luỹ kế theo mốc ra 15 giây của từng chân"""
    F = np.zeros((len(idx), NX), np.float32)
    for q, i in enumerate(idx):
        for t, r in json.loads(C["fu"][C["lk"][i]]):
            a = int(np.ceil((t - C["lt"][i]) / 15000)) if t > C["lt"][i] else None
            if a is not None and a <= NX:
                F[q, max(a, 1) - 1:] += r * 1e4 * C["lside"][i]
    return F


def net(C, idx, slip=SLIP):
    """ma trận chân × mốc ra (bps ròng)"""
    fee = np.where(C["ltk"][idx] == 1, 5.0, 2.0)[:, None] + 5.0 + slip
    X = C["ex"][idx].astype(np.float32); lo = np.minimum.accumulate(C["ad"][idx], axis=1); X = np.where(lo <= -CAT, -CAT - 10, X)
    return X - fee - fund(C, idx)


def peak40(mc, lo, tm, hmax, u=40, ub=300, w=9):
    """luật bot: từ phút 40 mà còn lỗ → ra ở đỉnh nhịp nảy (đạo hàm parabol 9 phút đổi dấu) khi đã bật ≥ 300 bps từ đáy. → chỉ số phút ra hoặc −1"""
    x = np.arange(w) - (w - 1); G = np.linalg.pinv(np.stack([np.ones(w), x, x * x], 1)); n, m = mc.shape; j = np.full(n, -1)
    v = np.full((n, m), np.nan); a = np.full((n, m), np.nan)
    for k in range(w - 1, m):
        q = mc[:, k - w + 1:k + 1]; v[:, k] = q @ G[1]; a[:, k] = 2 * (q @ G[2])
    for k in range(w, m):
        ok = (j < 0) & (tm[:, k] >= u) & (tm[:, k] < hmax) & (mc[:, k] < 0) & (v[:, k] <= 0) & (a[:, k] < 0) & (v[:, k - 1] > 0) & (mc[:, k] - np.minimum(lo[:, k], 0) >= ub); j[ok] = k
    return j


def rule(C, idx, arm=150, gap=100, hmax=60, frm=0, slip=SLIP, u40=False, mask=None):
    """đuổi lời theo giá đóng từng phút (như bot; lệnh mua ngay KHÔNG đuổi) + hết giờ hmax phút; arm=None → chỉ giữ hết giờ. mask: chỉ đuổi ở các chân này. → (bps ròng, phút giữ)"""
    fee = np.where(C["ltk"][idx] == 1, 5.0, 2.0) + 5.0 + slip; mc, mx = C["mc"][idx][:, :hmax].astype(float), C["mx"][idx][:, :hmax].astype(float); n = len(idx)
    end = C["ex"][idx, hmax * 4 - 1].astype(float); hold = np.full(n, float(hmax)); out = end.copy(); F = fund(C, idx)
    ph = (C["lT"][idx] + 1) * 60000 + C["lt"][idx]; m1 = (60000 - ph % 60000) / 60000.0          # phút tới lúc nến phút đầu đóng
    tm = m1[:, None] + np.arange(hmax)[None]
    if arm is not None:
        pk = np.maximum(np.maximum.accumulate(mc, axis=1), 0); hit = (pk >= arm) & (mc <= pk - gap) & (tm >= frm) & (tm < hmax) & (C["lD"][idx] > 0)[:, None] & (True if mask is None else mask[:, None]); j = hit.argmax(1); h = hit.any(1)
        out[h] = mx[np.flatnonzero(h), j[h]]; hold[h] = tm[np.flatnonzero(h), j[h]]
    if u40:
        L_ = np.minimum.accumulate(C["ad"][idx], axis=1).astype(float); lm = L_[np.arange(n)[:, None], np.clip((tm * 4).astype(int), 0, NX - 1)]; j = peak40(mc, lm, tm, hmax); h = (j >= 0) & (tm[np.arange(n), np.maximum(j, 0)] < hold)
        out[h] = mx[np.flatnonzero(h), j[h]]; hold[h] = tm[np.flatnonzero(h), j[h]]
    lo = np.minimum.accumulate(C["ad"][idx], axis=1); q = np.clip(np.ceil(hold * 4).astype(int) - 1, 0, NX - 1); c = lo[np.arange(n), q] <= -CAT; out[c] = -CAT - 10
    return out - fee - F[np.arange(n), q], hold


def boot(v, day, n=1000, seed=0):
    """khoảng tin cậy 95% của trung bình, lấy mẫu lại theo NGÀY (các cú cùng ngày dính nhau). v: (chân,) hoặc (chân × mốc)"""
    u, ix = np.unique(day, return_inverse=True); v = v.reshape(len(v), -1); S = np.zeros((len(u), v.shape[1])); np.add.at(S, ix, v); N = np.bincount(ix).astype(float)
    w = np.random.default_rng(seed).multinomial(len(u), np.ones(len(u)) / len(u), n).astype(float); m = (w @ S) / (w @ N)[:, None]
    return np.percentile(m, 2.5, axis=0), np.percentile(m, 97.5, axis=0), m


def bot_legs(C):
    """các chân bot thật sự đặt: lệnh chờ 1,25× / 1,5× + mua ngay khi 15 phút trước đã giảm ≥ 3%"""
    D = C["lD"]; return np.flatnonzero((D == 1.25) | (D == 1.5) | ((D == 0) & (C["lside"] > 0) & (C["lr15"] <= -300)))


def port(C, idx, val, hold, cap=9, stop=-3.0, w=None, seed=0):
    """danh mục như bot: 3,75% tài sản mỗi mức chờ, 2% mua ngay, tối đa `cap` cú cùng lúc – đếm CẢ cú đang chờ khớp (8 phút) như live.mjs active(), theo thứ tự cú sốc;
    các cú cùng phút xếp ngẫu nhiên (seed). Ngừng mở khi ngày ≤ −3%. Cỡ lệnh tính lúc mở. w: hệ số cỡ từng chân. → tổng %, sụt %, ngày tệ %, {năm: %}"""
    import heapq
    by = {}
    for q, i in enumerate(idx):
        by.setdefault(int(C["lk"][i]), []).append(q)
    rnd = np.random.default_rng(seed).random(len(C["T"])); order = np.lexsort((rnd, C["T"])); eq = pk = 1.0; dd = 0.0; day = d0 = None; dr = {}; yr = {}; H = []; slot = []

    def settle(t):
        nonlocal eq, pk, dd
        while H and H[0][0] <= t:
            _, pnl, d_, y_ = heapq.heappop(H); r = pnl / eq; eq += pnl; pk = max(pk, eq); dd = max(dd, 1 - eq / pk); dr[d_] = dr.get(d_, 1) * (1 + r); yr[y_] = yr.get(y_, 1) * (1 + r)
    for k in order:
        t = (int(C["T"][k]) + 1) * 60.0; settle(t); slot = [x for x in slot if x > t]
        if C["day"][k] != day:
            day, d0 = C["day"][k], eq
        if (eq / d0 - 1) * 100 <= stop or len(slot) >= cap:
            continue
        end = t + 480
        for q in by.get(int(k), []):
            i = idx[q]; te = t + C["lt"][i] / 1000 + hold[q] * 60; end = max(end, te) if len(by[int(k)]) > 1 or C["lD"][i] == 0 else max(end, te)
            heapq.heappush(H, (te, eq * (0.02 if C["lD"][i] == 0 else 0.0375) * (1 if w is None else w[q]) * val[q] / 1e4, int(C["day"][k]), int(C["yr"][k])))
        slot.append(end)
    settle(1e18)
    return (eq - 1) * 100, dd * 100, (min(dr.values()) - 1) * 100, {y: (v - 1) * 100 for y, v in sorted(yr.items())}


if __name__ == "__main__":
    C = load(sys.argv[1]); I = bot_legs(C); N = net(C, I); d = C["lday"][I]; y = C["lyr"][I]
    print(f"{len(C['s'])} cú sốc · {len(I)} chân bot · thiếu {len(C['miss'])}"); m = N.mean(0); lo, hi, _ = boot(N, d)
    cur, ch = rule(C, I, u40=True); print(f"đang chạy: TB {cur.mean():+.1f} thắng {(cur > 0).mean():.1%} giữ {ch.mean():.0f} phút")
    print("mốc | TB | tin cậy | trung vị | thắng | " + " | ".join(map(str, np.unique(y))))
    for k in list(range(1, 9)) + list(range(12, 481, 12)):
        x = N[:, k - 1]; print(f"{k * 15 // 60:3d}:{k * 15 % 60:02d} | {x.mean():+6.1f} | {lo[k - 1]:+.0f}…{hi[k - 1]:+.0f} | {np.median(x):+6.1f} | {(x > 0).mean():.0%} | " + " | ".join(f"{x[y == v].mean():+.0f}" for v in np.unique(y)))
    k = m.argmax(); print("đỉnh", (k + 1) * 15 / 60, "phút", m[k])
    for nm, v, h in [("đang chạy", cur, ch)] + [(f"giữ {t} phút", N[:, t * 4 - 1], np.full(len(I), float(t))) for t in (15, 30, 45, 60, 90, 120)]:
        a = port(C, I, v, h); print(f"{nm}: {a[0]:+.0f}% sụt {a[1]:.1f}% ngày tệ {a[2]:.1f}% " + str({q: round(z) for q, z in a[3].items()}))
