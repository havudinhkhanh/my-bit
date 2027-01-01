"""DANH MỤC PHƯƠNG PHÁP ỨNG VIÊN của phòng thử nghiệm (research/lab.py chấm điểm – xem luật ở đầu tệp đó).

THÊM PHƯƠNG PHÁP MỚI (người hoặc lượt tìm tự động mỗi 4 ngày):
  1. viết 1 hàm  f(D) -> dict(g=…, c=…, f=…, expo=…, turn=…[, end=…, note=…, note_en=…])  – cách dễ nhất: dựng ma trận tỉ trọng W[ngày, mã]
     (giữ TRONG ngày d, chỉ dùng số liệu tới hết ngày d−1; tổng |W| ≤ 1) rồi `return _out(D, W)`;
     ⚠️ LUÔN đi qua `_out(D, W)` khi phương pháp diễn đạt được bằng tỉ trọng theo ngày: có W thì lab.py công bố tỉ trọng mục tiêu mỗi ngày (site/lab_targets.json)
     và phương pháp nào cả giai đoạn có lời là web TỰ có công tắc 🧪 sàn thử + 💰 tiền thật (worker/labx.js, scalper/live.mjs) – không phải viết thêm gì.
     Phương pháp không có W (vào/ra trong ngày) mà có lời → ghi rõ ở note / note_en là "chưa có công tắc, cần cầu nối riêng";
  2. thêm 1 mục vào METHODS (id không đổi về sau – web & phần theo dõi tiếp bám theo id), ghi NGUỒN (bài nghiên cứu / bài viết) vào src;
  3. KHÔNG sửa tham số của phương pháp đã có để "cho đẹp" – muốn thử tham số khác thì thêm id mới (v2). Phương pháp đã loại vẫn giữ lại để khỏi thử lại.
Dữ liệu D (lab.py): D.O/H/L/C/Q[ngày, mã] nến ngày UTC · D.F funding cộng theo ngày · D.O6/H6/L6/C6 nến 6 giờ · D.btc_oh[ngày, giờ] giá mở từng giờ của BTC ·
  D.rank[ngày, mã] thứ hạng khối lượng 30 ngày tính tới hôm trước (0 = lớn nhất, inf = không đủ điều kiện) · D.cost phí + trượt mỗi chiều · D.wd thứ (0 = thứ Hai)."""
import json
import os

import numpy as np
import pandas as pd

import lab as L


def _out(D, W, **kw):
    g, c, f, expo, turn = L.pnl(D, W); return dict(g=g, c=c, f=f, expo=expo, turn=turn, W=W, **kw)


def _ls(D, sig, reb, top=40, q=5):
    """Mua nhóm điểm cao nhất, bán khống nhóm thấp nhất (mỗi bên 50% vốn, chia đều) trong `top` mã khối lượng lớn; đổi danh mục vào ngày reb[d] = True."""
    W = np.zeros((D.nd, D.S)); w = np.zeros(D.S)
    for d in range(1, D.nd):
        if reb[d]:
            s = np.where((D.rank[d] < top) & np.isfinite(sig[d]), sig[d], np.nan); ok = np.nonzero(np.isfinite(s))[0]
            if len(ok) >= 2 * q:
                k = max(1, len(ok) // q); o = ok[np.argsort(s[ok])]; w = np.zeros(D.S); w[o[-k:]] = 0.5 / k; w[o[:k]] = -0.5 / k
        w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] = w
    return W


def xmom14(D):
    C = pd.DataFrame(D.C); sig = (C.shift(1) / C.shift(15) - 1).values      # lợi suất 14 ngày tính tới hôm trước
    return _out(D, _ls(D, sig, D.wd == 0))


def xrev1(D):
    C = pd.DataFrame(D.C); sig = -(C.shift(1) / C.shift(2) - 1).values      # hôm qua giảm mạnh nhất → mua, tăng mạnh nhất → bán
    return _out(D, _ls(D, sig, np.ones(D.nd, bool)))


def xcarry(D):
    F = pd.DataFrame(D.F); sig = -F.rolling(7, min_periods=5).mean().shift(1).values      # funding 7 ngày thấp nhất → mua (được trả phí), cao nhất → bán
    end = D.fund_until + 1
    ff = getattr(D, "fund_fill", None)      # tháng đang chạy: Binance chưa có tệp funding → lab.py bù bằng funding OKX cùng mã (fill_funding)
    note = (f"Funding từ {ff} lấy từ OKX (Binance chỉ công bố theo tệp tháng) – xếp hạng coin gần như trùng, mức funding có thể lệch chút.", f"Funding since {ff} comes from OKX (Binance publishes monthly files only).") if ff \
        else ("Funding chỉ có theo tệp tháng → số liệu tới hết tháng trước.", "Funding data is monthly → figures run to the end of last month.")
    return _out(D, _ls(D, sig, D.wd == 0), end=end, note=note[0], note_en=note[1])


def dcens(D):
    """Bám xu hướng kiểu "Catching Crypto Trends": tổ hợp 9 kênh Donchian, chỉ Long, cỡ lệnh theo độ biến động (mục tiêu 25%/năm mỗi mã), 20 mã lớn nhất."""
    C = pd.DataFrame(D.C); ens = np.zeros((D.nd, D.S)); LB = (5, 10, 20, 30, 60, 90, 150, 250, 360)
    for n in LB:
        up = C.rolling(n, min_periods=n).max().shift(1).values; lo = C.rolling(n, min_periods=n).min().shift(1).values; mid = (up + lo) / 2
        pos = np.zeros(D.S, bool); stop = np.full(D.S, np.nan)
        for d in range(D.nd):
            c = D.C[d]; ex = pos & (c < stop); pos &= ~ex
            en = ~pos & np.isfinite(up[d]) & (c >= up[d]); pos |= en; stop = np.where(en, mid[d], stop)
            stop = np.where(pos, np.fmax(stop, mid[d]), np.nan); ens[d] += pos
    ens /= len(LB)
    vol = (C.pct_change().rolling(60, min_periods=30).std() * np.sqrt(365)).values
    w = ens * np.minimum(1.0, 0.25 / vol) / 20; W = np.zeros((D.nd, D.S))
    W[1:] = np.where((D.rank[1:] < 20) & np.isfinite(w[:-1]), w[:-1], 0.0)      # tín hiệu hết hôm trước → giữ hôm nay
    return _out(D, W)


def trend6h(D):
    """Bản rút gọn của "AdaptiveTrend" (arXiv 2602.11708): nến 6 giờ, đà L nến > ngưỡng → Long, thoát bằng cắt lỗ đuổi α × ATR; mỗi tháng chọn lại tham số
    tốt nhất của tháng TRƯỚC cho từng mã và chỉ đánh mã có Sharpe tháng trước ≥ 1,3. 15 mã khối lượng lớn nhất, mỗi mã 1/15 vốn, chỉ Long."""
    nb = D.nd * 4; top = D.rank < 15; use = np.nonzero(top.any(0))[0]; O, H, Lo, C = (x[:, use].astype(float) for x in (D.O6, D.H6, D.L6, D.C6))
    pc = np.vstack([C[:1], C[:-1]]); tr = np.fmax(H - Lo, np.fmax(np.abs(H - pc), np.abs(Lo - pc))); atr = pd.DataFrame(tr).rolling(14, min_periods=14).mean().values
    nxt = np.vstack([O[1:], C[-1:]]); nxt = np.where(np.isnan(nxt), C, nxt); R = np.nan_to_num(nxt / O - 1)
    P = []; prm = [(Lb, th, a) for Lb in (8, 20, 40) for th in (0.03, 0.06, 0.10) for a in (2.0, 3.0, 4.0)]
    for Lb, th, a in prm:
        mom = C / np.vstack([np.full((Lb, C.shape[1]), np.nan), C[:-Lb]]) - 1; pos = np.zeros(C.shape[1], bool); stop = np.full(C.shape[1], np.nan); X = np.zeros(C.shape, bool)
        for b in range(nb - 1):
            ex = pos & (C[b] < stop); pos &= ~ex; ns = C[b] - a * atr[b]
            en = ~pos & (mom[b] > th) & np.isfinite(ns); pos |= en; stop = np.where(en, ns, np.where(pos, np.fmax(stop, ns), np.nan)); X[b + 1] = pos
        P.append(X)
    mon = (D.dates.year * 12 + D.dates.month).values; mb = np.repeat(mon, 4); W6 = np.zeros((nb, D.S))
    for m in np.unique(mon)[1:]:
        cur = np.nonzero(mb == m)[0]; prv = np.nonzero(mb == m - 1)[0]; d0 = cur[0] // 4
        for j, s in enumerate(use):
            if not top[d0, s]: continue
            best, bs = None, -1e9
            for k, X in enumerate(P):
                r = X[prv, j] * R[prv, j]; tot = r.sum()
                if tot > bs: bs, best = tot, (k, r)
            r = best[1]; sd = r.std()
            if sd > 0 and r.mean() / sd * np.sqrt(4 * 365) >= 1.3: W6[cur, s] = P[best[0]][cur, j] / 15
    R6 = np.zeros((nb, D.S)); R6[:, use] = R; cost6 = np.repeat(D.cost, 4, 0); F6 = np.repeat(np.nan_to_num(D.F) / 4, 4, 0)
    dW = np.abs(np.diff(W6, axis=0, prepend=np.zeros((1, D.S)))); day = lambda x: x.reshape(D.nd, 4).sum(1)  # noqa: E731
    return dict(g=day((W6 * R6).sum(1)), c=day((dW * cost6).sum(1)), f=day(-(W6 * F6).sum(1)), expo=np.abs(W6).sum(1).reshape(D.nd, 4).mean(1), turn=day(dW.sum(1)))


def seas2123(D):
    """Mùa vụ trong ngày (Quantpedia): mua BTC 21:00 UTC, bán 23:00 UTC mỗi ngày (04:00 → 06:00 giờ VN), toàn bộ vốn, lệnh thị trường."""
    o = D.btc_oh; g = np.nan_to_num(o[:, 23] / o[:, 21] - 1); c = np.full(D.nd, 2 * 0.0006)
    return dict(g=g, c=c, f=np.zeros(D.nd), expo=np.full(D.nd, 2 / 24), turn=np.full(D.nd, 2.0),
                note=f"Trước phí: {g[D.ev0:].mean() * 100:+.3f}%/ngày; phí 2 chiều 0,12%/ngày.", note_en=f"Before costs: {g[D.ev0:].mean() * 100:+.3f}%/day; round-trip cost 0.12%/day.")


def macdmt(D):
    """MACD hai khung trên BTC (Quantpedia 11/2025, bản 3 "D1H1 + thoát"): MACD(12, 26, 9) nến NGÀY đang trên đường tín hiệu (tính tới hết hôm trước) VÀ MACD nến GIỜ vừa cắt lên
    → mua ở giá đóng nến giờ đó; giữ khi nến giờ còn xanh, bán ở giá đóng của nến giờ ĐỎ đầu tiên. Chỉ Long, toàn bộ vốn, lệnh thị trường. Tham số đúng theo bài, không dò.
    Giá đóng nến giờ i = giá mở giờ i+1 (D.btc_oh) → mọi quyết định chỉ dùng giá đã có tại lúc khớp."""
    b = D.ix["BTCUSDT"]; nd = D.nd; o = D.btc_oh.ravel(); n = len(o); cl = np.append(o[1:], np.nan)      # cl[i]: giá đóng nến giờ i
    def macd_up(x):
        x = pd.Series(x); m = x.ewm(span=12, adjust=False).mean() - x.ewm(span=26, adjust=False).mean(); return (m - m.ewm(span=9, adjust=False).mean()).values
    hh = macd_up(cl); dd = macd_up(D.C[:, b].astype(float)); dup = np.zeros(nd, bool); dup[1:] = dd[:-1] > 0      # xu hướng ngày: chỉ dùng nến ngày ĐÃ đóng
    g = np.zeros(nd); c = np.zeros(nd); f = np.zeros(nd); hrs = np.zeros(nd); tr = np.zeros(nd); fee = 0.0006; Fb = np.nan_to_num(D.F[:, b].astype(float)); pos = False; ntr = 0
    for i in range(40, n - 1):
        d = i // 24
        if pos:      # đang giữ trong nến i: vào/giữ từ o[i], tới cl[i]
            if not np.isfinite(cl[i]): pos = False; c[d] += fee; tr[d] += 1; continue
            g[d] += cl[i] / o[i] - 1; hrs[d] += 1; f[d] -= Fb[d] / 24
            if cl[i] < o[i]: pos = False; c[d] += fee; tr[d] += 1      # nến đỏ → bán ở giá đóng nến này
        elif dup[d] and np.isfinite(hh[i]) and np.isfinite(hh[i - 1]) and hh[i] > 0 >= hh[i - 1] and np.isfinite(o[i + 1]):
            pos = True; d1 = (i + 1) // 24; c[d1] += fee; tr[d1] += 1; ntr += 1      # mua ở giá đóng nến i = giá mở nến i+1
    sl = slice(D.ev0, getattr(D, "nreal", nd)); k = max(1, sl.stop - sl.start)
    return dict(g=g, c=c, f=f, expo=hrs / 24, turn=tr,
                note=f"Trước phí: {g[sl].mean() * 100:+.3f}%/ngày · phí {c[sl].mean() * 100:.3f}%/ngày · khoảng {tr[sl].sum() / 2 / k * 365:.0f} lệnh/năm, mỗi lệnh giữ vài giờ. Vào/ra trong ngày nên chưa có công tắc – muốn chạy thật cần cầu nối riêng.",
                note_en=f"Before costs: {g[sl].mean() * 100:+.3f}%/day · costs {c[sl].mean() * 100:.3f}%/day · about {tr[sl].sum() / 2 / k * 365:.0f} trades/yr, each held a few hours. Intraday entries, so no switch yet – live trading would need its own bridge.")


def ovn10(D):
    """Qua đêm khi BTC ở đỉnh 10 ngày (Quantpedia 11/2024, "consolidated MAX(10)"): giá BTC lúc Phố Wall đóng cửa (16:00 giờ New York ≈ 21:00 UTC) là mức cao nhất của 10 lần đóng cửa gần nhất
    → mua ngay lúc đó, bán lúc 10:00 giờ New York (≈ 15:00 UTC) của phiên kế tiếp. Chỉ 3 "đêm" bài chọn: thứ Sáu → thứ Hai, thứ Hai → thứ Ba, thứ Ba → thứ Tư. Chỉ Long, toàn bộ vốn, lệnh thị trường.
    Tham số đúng theo bài (10 ngày; 16:00 / 10:00 giờ New York), không dò. Giản lược: giờ New York lấy cố định UTC−5 (mùa hè lệch 1 giờ), không bỏ ngày nghỉ lễ của NYSE.
    Quyết định bằng giá mở nến 21:00 UTC (đã có tại lúc khớp) và 9 mức 21:00 của các ngày trước."""
    b = D.ix["BTCUSDT"]; nd = D.nd; o = D.btc_oh; p21 = pd.Series(o[:, 21]); top = (p21 >= p21.rolling(10, min_periods=10).max()).values & np.isfinite(o[:, 21])
    g = np.zeros(nd); c = np.zeros(nd); f = np.zeros(nd); hrs = np.zeros(nd); tr = np.zeros(nd); fee = 0.0006; Fb = np.nan_to_num(D.F[:, b].astype(float)); ntr = 0
    def seg(d, h0, h1):      # giữ trong ngày d từ giờ h0 tới giờ h1 (h1 = 24: tới 00:00 hôm sau)
        a = o[d, h0]; z = o[d + 1, 0] if h1 == 24 and d + 1 < nd else (o[d, h1] if h1 < 24 else np.nan)
        if np.isfinite(a) and np.isfinite(z): g[d] += z / a - 1; hrs[d] += h1 - h0; f[d] -= Fb[d] * (h1 - h0) / 24; return True
        return False
    for d in range(10, nd):
        if D.wd[d] not in (4, 0, 1) or not top[d]: continue
        d2 = d + (3 if D.wd[d] == 4 else 1)      # phiên kế tiếp: thứ Sáu → thứ Hai, còn lại → hôm sau
        if not seg(d, 21, 24): continue
        c[d] += fee; tr[d] += 1; ntr += 1; last = d
        for k in range(d + 1, min(d2, nd)):
            if seg(k, 0, 24): last = k
        if d2 < nd and seg(d2, 0, 15): last = d2
        c[last] += fee; tr[last] += 1      # hết dữ liệu giữa chừng: tính phí đóng ở ngày cuối còn giá
    sl = slice(D.ev0, getattr(D, "nreal", nd)); k = max(1, sl.stop - sl.start)
    return dict(g=g, c=c, f=f, expo=hrs / 24, turn=tr,
                note=f"Trước phí: {g[sl].mean() * 100:+.3f}%/ngày · phí {c[sl].mean() * 100:.3f}%/ngày · khoảng {tr[sl].sum() / 2 / k * 365:.0f} lệnh/năm, mỗi lệnh giữ 18 giờ (cuối tuần: 66 giờ). Vào/ra theo giờ trong ngày nên chưa có công tắc – muốn chạy thật cần cầu nối riêng.",
                note_en=f"Before costs: {g[sl].mean() * 100:+.3f}%/day · costs {c[sl].mean() * 100:.3f}%/day · about {tr[sl].sum() / 2 / k * 365:.0f} trades/yr, each held 18 hours (weekend: 66). Timed intraday entries, so no switch yet – live trading would need its own bridge.")


def btcmax10(D):
    """BTC ở đỉnh 10 ngày thì giữ thêm 1 ngày (Quantpedia 03/2022 "Trend-following and Mean-reversion in Bitcoin" – chiến lược "MAX"; bài xét lại 09/2024 của Beluská & Vojtko):
    mỗi ngày lúc 00:00 UTC, giá BTC là mức CAO NHẤT của 10 mức giá ngày gần nhất (kể cả hôm nay) → giữ BTC trọn ngày đó; không thì đứng ngoài. Chỉ Long, toàn bộ vốn.
    Tham số đúng theo bài: cửa sổ 10 ngày là bản bài nêu tốt nhất trong 10 / 20 / 30 / 40 / 50; chỉ lấy nửa "MAX" vì bài 2024 ghi nửa "MIN" (mua ở đáy 10 ngày) hỏng ở đoạn ngoài mẫu 02/2022 → 08/2024.
    Bài không tính phí – ở đây trừ đủ phí + funding. Giá 00:00 UTC của ngày d = giá đóng nến ngày d−1 → chỉ dùng số liệu tới hết hôm trước. Cùng tín hiệu với `ovn10` nhưng giữ cả ngày, mọi thứ trong tuần."""
    b = D.ix["BTCUSDT"]; c = pd.Series(D.C[:, b].astype(float)); top = (c >= c.rolling(10, min_periods=10).max()).shift(1).fillna(False).values      # top[d]: giá đóng ngày d−1 là đỉnh 10 ngày
    W = np.zeros((D.nd, D.S)); W[:, b] = np.where(top & np.isfinite(D.O[:, b]), 1.0, 0.0)
    return _out(D, W)


def _noncoin_list():
    """Danh sách mã KHÔNG phải coin theo phân loại chính thức của Binance (research/data/noncoin.json – lấy từ exchangeInfo bằng research/tradfi_check.py)."""
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "noncoin.json"), encoding="utf-8") as f: return frozenset(json.load(f)["syms"])
    except Exception:  # noqa: BLE001
        return frozenset()


_NONCOIN = _noncoin_list()
_TRADFI_FROM = np.datetime64("2025-12-01")      # Binance mở hợp đồng TradFi từ 12/2025 (XAU 11/12/2025): mã trong danh sách chỉ bị loại khi CÒN dữ liệu từ mốc này (coin cũ trùng tên, đã huỷ trước đó, vẫn là coin).
#   Mã dùng lại tên coin cũ (vd. ANT: coin cũ đã huỷ niêm yết, nay Binance dùng lại tên cho hợp đồng TradFi) bị loại cả cột – kể cả đoạn lịch sử của coin cũ (nhỏ, chấp nhận).


def _tradfi(D):
    """Mã KHÔNG phải crypto (cổ phiếu, ETF, vàng, dầu… Binance niêm yết dạng futures USDT từ 2026): cuối tuần thị trường gốc đóng cửa nên khối lượng & biên độ
    thứ Bảy–Chủ nhật rất thấp. Là đặc tính cố định của mã (loại tài sản), không phải tín hiệu giao dịch. (Bản gốc + danh sách soát bằng mắt: research/lab_diag.py)
    Sửa 21/12/2026 (Jason duyệt): đối chiếu Binance thì phép đo cuối tuần bỏ sót 69 / 248 mã – dầu CL / BZ, khí NATGAS (biên độ cuối tuần 0,49–0,52 > ngưỡng 0,45), cổ phiếu
    mới niêm yết hoặc ít giao dịch → cộng thêm danh sách chính thức của Binance (`_NONCOIN`). Phép đo cũ giữ nguyên để bắt mã mới chưa kịp vào danh sách."""
    we = D.wd >= 5; ok = np.isfinite(D.C) & np.isfinite(D.O); q = np.where(ok, np.nan_to_num(D.Q), 0.0); a = np.where(ok, np.abs(D.R), np.nan)
    vs = q[we].sum(0) / np.maximum(q.sum(0), 1e-9); n = ok.sum(0)
    with np.errstate(all="ignore"): rr = np.nanmean(a[we], 0) / np.nanmean(a[~we], 0)
    lst = np.array([s in _NONCOIN for s in D.syms]) & (ok & (D.dates.values >= _TRADFI_FROM)[:, None]).any(0)
    return ((n >= 28) & (vs < 0.12) & (rr < 0.45)) | lst


def xmomr(D):
    """Bản BỀN của "mạnh mua – yếu bán" – đăng ký trước, KHÔNG dò tham số (rà soát độc lập 26/11/2026 đề xuất, xem lab_log.md):
    · chỉ coin (bỏ hợp đồng cổ phiếu / hàng hoá) · điểm = trung bình thứ hạng lợi suất 7, 14 và 28 ngày (không chọn riêng 14) · vốn chia 7 phần, mỗi phần đổi danh mục
    1 thứ khác nhau (hết may rủi chọn thứ) · tỉ trọng nghịch với biến động 30 ngày · mỗi mã tối đa 5% vốn."""
    tf = _tradfi(D); q = pd.DataFrame(D.Q).where(np.isfinite(D.C)); v30 = q.rolling(30, min_periods=20).mean().shift(1).values
    el = D.elig & ~tf; rk = np.argsort(np.argsort(-np.where(el, v30, -1), 1), 1).astype(float); rk[~el] = np.inf
    C = pd.DataFrame(D.C); U = rk < 40
    R3 = [(C.shift(1) / C.shift(lb + 1) - 1).where(U).rank(axis=1, pct=True) for lb in (7, 14, 28)]
    sig = ((R3[0] + R3[1] + R3[2]) / 3).values      # thiếu 1 trong 3 → NaN → không xét
    vol = (C / C.shift(1) - 1).rolling(30, min_periods=14).std().shift(1).values; iv = np.where(np.isfinite(vol), 1 / np.maximum(vol, 0.01), 1 / 0.08)
    W = np.zeros((D.nd, D.S))
    for k in range(7):
        w = np.zeros(D.S)
        for d in range(1, D.nd):
            if D.wd[d] == k:
                ok = np.nonzero(np.isfinite(sig[d]))[0]
                if len(ok) >= 10:
                    n = max(1, len(ok) // 5); o = ok[np.argsort(sig[d][ok])]; hi, lo = o[-n:], o[:n]; w = np.zeros(D.S)
                    w[hi] = 0.5 * iv[d, hi] / iv[d, hi].sum(); w[lo] = -0.5 * iv[d, lo] / iv[d, lo].sum()
            w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] += w / 7
    return _out(D, np.clip(W, -0.05, 0.05))


def xmomrf(D):
    """xmomr + "tránh cực" theo tham lam / sợ hãi TỪNG COIN (research/fgx.py → fgx2.py, Jason 20/12/2026). Luật chốt trước, không dò:
    điểm FG 0–100 = trung bình thứ hạng 60 ngày của 6 thành phần (lợi suất 3 ngày, vị trí giá 7 ngày, funding 3 ngày, đổi hợp đồng mở 3 ngày,
    tỉ lệ tài khoản Long/Short, tỉ lệ mua/bán chủ động), số liệu tới hết hôm trước; bỏ Long coin FG ≥ 80, bỏ Short coin FG ≤ 20.
    fgx2: kiểm định gộp 22 phương pháp t = 3,2, placebo 0/300; phần lời của xmomr đến gần hết từ việc KHÔNG Short coin đang hoảng loạn."""
    import os
    import fgx
    fgx.MCACHE = os.environ.get("FG_MCACHE") or os.path.join(L.CACHE, "metrics")      # lưu đệm cùng bộ đệm của phòng thử nghiệm (lab.yml)
    W = np.nan_to_num(np.asarray(xmomr(D)["W"], float)); syms = [D.syms[j] for j in np.nonzero(np.abs(W).sum(0) > 0)[0]]
    return _out(D, fgx.v1(W, fgx.fg_for(D, syms)), note="Điểm tham lam / sợ hãi dùng số liệu hợp đồng mở & tỉ lệ Long/Short của Binance (tệp ngày; ngày gần nhất lấy từ API).",
                note_en="Greed/fear score uses Binance open-interest & long/short data (daily files; latest day from the API).")


def _rm(D, W, win=126):
    """Đà CÓ KIỂM SOÁT RỦI RO kiểu Barroso & Santa-Clara (2015, "Momentum has its moments"; áp cho crypto: Yang 2025): nhân cả danh mục với k = biến động MỤC TIÊU / biến động THỰC TẾ gần đây
    của chính danh mục đó. Biến động thực tế = căn trung bình bình phương lời/lỗ ròng theo ngày của 126 ngày gần nhất (6 tháng – đúng cửa sổ của bài gốc).
    Máy chấm không cho đòn bẩy (tổng |W| ≤ 1) nên mục tiêu = biến động DÀI HẠN của chính danh mục (mọi ngày đã qua, cửa sổ nới dần) và k tối đa 1: chỉ GIẢM cỡ lệnh khi 6 tháng gần đây
    giật hơn mức bình thường của nó, không bao giờ tăng. k xét lại mỗi thứ Hai (bài gốc: mỗi tháng; Yang: mỗi tuần). Chưa đủ 126 ngày có lệnh → k = 1.
    Không nhìn trước: lời/lỗ ngày d−1 cần giá mở ngày d nên k của ngày d chỉ dùng lời/lỗ tới hết ngày d−2."""
    g, c, f, expo, _ = L.pnl(D, W); r2 = pd.Series(np.where(expo > 0, (g - c + f) ** 2, np.nan)).shift(2)
    rv = r2.rolling(win, min_periods=win).mean().values; lr = r2.expanding(min_periods=win).mean().values
    with np.errstate(all="ignore"): k0 = np.where(np.isfinite(rv) & (rv > 0) & np.isfinite(lr), np.minimum(1.0, np.sqrt(lr / rv)), 1.0)
    k = np.ones(D.nd); cur = 1.0
    for d in range(D.nd):
        if D.wd[d] == 0: cur = k0[d]
        k[d] = cur
    return W * k[:, None], k


def _rm_out(D, W):
    Wk, k = _rm(D, W); sl = slice(D.ev0, getattr(D, "nreal", D.nd))
    return _out(D, Wk, note=f"Hệ số cỡ lệnh: trung bình {k[sl].mean():.2f}, thấp nhất {k[sl].min():.2f}, hiện tại {k[sl][-1]:.2f} (1 = giữ nguyên như bản gốc; càng nhỏ = đang thu lệnh vì 6 tháng gần đây giật mạnh).",
                note_en=f"Size factor: mean {k[sl].mean():.2f}, lowest {k[sl].min():.2f}, now {k[sl][-1]:.2f} (1 = same as the base method; lower = cutting size because the last 6 months were unusually jumpy).")


def xmom14v(D):
    return _rm_out(D, xmom14(D)["W"])


def xmomrv(D):
    return _rm_out(D, xmomr(D)["W"])


def _basket(D, n=10):
    """Rổ n coin khối lượng lớn nhất, chia đều (tổng 1× vốn) – dùng cho các phép thử theo LỊCH (thứ trong tuần, cuối tuần)."""
    return np.where(D.rank < n, 1.0 / n, 0.0)


def wkend(D):
    return _out(D, _basket(D) * np.isin(D.wd, (5, 6))[:, None])      # chỉ giữ thứ Bảy + Chủ nhật (mở cửa 00:00 UTC thứ Bảy → 00:00 UTC thứ Hai)


def wkday(D):
    return _out(D, _basket(D) * (D.wd < 5)[:, None])      # chỉ giữ thứ Hai → thứ Sáu


def dowwf(D):
    """Thứ trong tuần, KHÔNG biết trước: đầu mỗi tháng xem 365 ngày vừa qua, thứ nào rổ coin tăng rõ (t ≥ 2) thì tháng này Long vào thứ đó, giảm rõ (t ≤ −2) thì Short."""
    B = _basket(D); b = (B * D.R).sum(1); mon = (D.dates.year * 12 + D.dates.month).values; pick = np.zeros(7); cur = None; W = np.zeros((D.nd, D.S))
    for d in range(D.nd):
        if mon[d] != cur:
            cur = mon[d]; pick = np.zeros(7); a = max(0, d - 365)
            if d - a >= 200:
                for w in range(7):
                    x = b[a:d][D.wd[a:d] == w]
                    if len(x) >= 25 and x.std() > 0:
                        t = x.mean() / x.std() * np.sqrt(len(x)); pick[w] = 1.0 if t >= 2 else -1.0 if t <= -2 else 0.0
        W[d] = B[d] * pick[D.wd[d]]
    return _out(D, W)


def _idset(D, regime=False, top=40, size=0.1, hold=60, edge=False, risk=None, cap=0.15, gross=1.0, mom=False, fast=False, reprice=False, drift=False, exact=False):
    """Mẫu hình của trang "Cơ hội hôm nay" (app/analysis/ideas.py – CÙNG hàm detect, không viết lại) trên nến NGÀY: hồi Fibonacci, phá đỉnh/thủng đáy 55 nến,
    bán/mua quá mức, SMC quét thanh khoản / Order Block. Tín hiệu đóng nến ngày d → vào lệnh giá mở ngày d+1, mỗi lệnh 10% vốn (tối đa 10 lệnh cùng lúc).
    Thoát theo đúng luật trang: chạm mục tiêu 1 → chốt nửa, dời cắt lỗ về giá vào; chạm mục tiêu 2 hoặc cắt lỗ → đóng; quá 60 ngày → đóng.
    Khác trang ở 1 điểm: khung ngày chỉ biết giá đóng/mở theo ngày → lệnh thoát ở giá mở hôm SAU ngày chạm (không đúng giá cắt lỗ / mục tiêu) – đúng như bot làm được.
    regime=True: chỉ Long khi BTC trên MA200, chỉ Short khi BTC dưới MA200.
    edge=True: giống lọc "có lợi thế" của trang nhưng KHÔNG nhìn trước – mỗi (mẫu hình, chiều, BTC trên/dưới MA200) chỉ được vào khi các lệnh CÙNG LOẠI
    đã biết kết quả trước ngày tín hiệu (đủ 60 ngày, chấm bằng ideas.simulate trên mọi coin) có ≥ 100 lệnh, lãi TB ≥ 0,05R và 365 ngày gần nhất vẫn dương.
    risk=0.01: cỡ lệnh theo rủi ro (mất đúng 1% vốn nếu chạm cắt lỗ, tối đa `cap` mỗi lệnh, tổng ≤ `gross`) – như trang đo bằng R; ưu tiên loại lãi TB đi tới cao hơn.
    mom=True: Long chỉ khi coin nằm nửa trên về lợi suất 14 ngày trong nhóm `top`, Short chỉ khi ở nửa dưới (thay lọc BTC bằng đà tương đối).
    fast=True: giữ tối đa 20 ngày, lệnh đã chốt nửa không chiếm chỗ. reprice=True: bỏ lệnh nếu giá mở đã ra ngoài (cắt lỗ, mục tiêu 1) – như trang.
    drift=True: tỉ trọng trôi theo giá từ lúc vào (giữ đúng số coin, không cân lại mỗi ngày).
    exact=True: trả thêm phần chỉnh lời/lỗ theo ngày để khớp ĐÚNG giá cắt lỗ / mục tiêu như trang đo (giá mở nếu đã nhảy qua) thay vì giá mở hôm sau –
    chỉ để nghiên cứu: bot theo tỉ trọng ngày không làm được (cần lệnh chờ trên sàn) → không có công tắc."""
    import bisect
    import os, sys
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if root not in sys.path: sys.path.insert(0, root)
    from app.analysis import ideas as IDS
    nr = getattr(D, "nreal", D.nd); W = np.zeros((D.nd, D.S)); X = np.zeros(D.nd)
    if fast: hold = 20
    use = np.nonzero((D.rank[:nr] < top).any(0))[0]
    b = D.ix.get("BTCUSDT"); btc = pd.Series(D.C[:nr, b]) if b is not None else None
    bup = (btc > btc.rolling(200, min_periods=200).mean()).values if btc is not None else np.ones(nr, bool)
    if mom:
        r14 = pd.DataFrame(D.C[:nr]).pct_change(14, fill_method=None).values
        r14 = np.where(D.rank[:nr] < top, r14, np.nan)
        mr = pd.DataFrame(r14).rank(axis=1, pct=True).values      # hạng lợi suất 14 ngày trong nhóm top, tính tới hết ngày tín hiệu
    sigs, known = [], {}      # known[key] = [(ngày biết kết quả, R)] – để lọc lợi thế đi tới (walk-forward)
    for j in use:
        ok = np.isfinite(D.C[:nr, j]); i0 = int(np.argmax(ok)) if ok.any() else nr
        if nr - i0 < 150: continue
        df = pd.DataFrame({"date": D.dates[i0:nr], "open": D.O[i0:nr, j].astype(float), "high": D.H[i0:nr, j].astype(float), "low": D.L[i0:nr, j].astype(float),
                           "close": D.C[i0:nr, j].astype(float), "volume": D.Q[i0:nr, j].astype(float)}).ffill()
        try: got = IDS.detect(df, "d")
        except Exception: continue  # noqa: BLE001
        if edge:
            try:
                for r in IDS.simulate(df, got, horizon=60):
                    i = r["i"] + i0
                    known.setdefault((r["setup"], r["side"], bool(bup[i])), []).append((i + 60, float(r["R"])))
            except Exception: pass  # noqa: BLE001
        for g in got:
            i = g["i"] + i0
            if i + 1 >= D.nd or not (D.rank[min(i + 1, D.nd - 1), j] < top): continue
            if regime and (bool(bup[i]) != (g["side"] == 1)): continue
            if mom and not (np.isfinite(mr[i, j]) and ((mr[i, j] >= 0.5) == (g["side"] == 1))): continue
            sigs.append([i, j, g["side"], g["e"], g["s"], g["t1"], g["t2"], g["setup"], 0.0])
    if edge:
        for v in known.values(): v.sort()
        KT = {k: [x[0] for x in v] for k, v in known.items()}

        def edge_of(i, key):
            v = known.get(key)
            if not v: return None
            n = bisect.bisect_left(KT[key], i)      # chỉ lệnh đã biết kết quả TRƯỚC ngày tín hiệu
            if n < 100: return None
            R = np.array([x[1] for x in v[:n]])
            if R.mean() < 0.05: return None
            rec = R[bisect.bisect_left(KT[key], i - 365):]
            return float(R.mean()) if len(rec) < 30 or rec.mean() > 0 else None
        keep = []
        for x in sigs:
            m = edge_of(x[0], (x[7], x[2], bool(bup[x[0]])))
            if m is not None: x[8] = m; keep.append(x)
        sigs = keep
    sigs.sort(key=lambda x: (x[0], -x[8]) if risk else tuple(x[:7]))
    pos = []      # [j, side, e, stop, t1, t2, size, d_in, hit1]
    k = 0
    for d in range(1, D.nd):
        while k < len(sigs) and sigs[k][0] < d:      # tín hiệu đóng nến d-1 → vào giá mở ngày d (có tỉ trọng ngay ngày d)
            i, j, sd, e, s0, t1, t2 = sigs[k][:7]; k += 1
            if i != d - 1 or any(p[0] == j for p in pos): continue
            o = D.O[d, j]
            if reprice and not (np.isfinite(o) and ((sd == 1 and s0 < o < t1) or (sd == -1 and t1 < o < s0))): continue
            if risk:
                sz = min(cap, risk / max(abs(e - s0) / e, 1e-6))
                if sum(p[6] for p in pos) + sz > gross + 1e-9: continue
            else:
                sz = size
                if sum(1 for p in pos if not (fast and p[8])) >= int(round(1 / size)): continue
            pos.append([j, sd, e, s0, t1, t2, sz, d, False])
        nxt = []
        for p in pos:
            j, sd, e, st, t1, t2, sz, d0, h1 = p
            dr = D.O[d, j] / D.O[d0, j] if drift and np.isfinite(D.O[d, j]) and D.O[d0, j] > 0 else 1.0
            W[d, j] += sd * sz * dr
            hi, lo = D.H[d, j], D.L[d, j]
            if not (np.isfinite(hi) and np.isfinite(lo)): nxt.append(p); continue
            o0, o1 = D.O[d, j], (D.O[d + 1, j] if d + 1 < D.nd else np.nan)

            def fix(q, lv, worse):      # chỉnh phần q đóng ĐÚNG giá lv trong ngày d (giá mở nếu đã nhảy qua) thay vì giá mở ngày d+1
                if exact and np.isfinite(o0) and np.isfinite(o1) and o0 > 0:
                    F = o0 if worse(o0) else lv
                    X[d] += sd * q * dr * (F - o1) / o0
            if (sd == 1 and lo <= st) or (sd == -1 and hi >= st):      # cắt lỗ (hoặc hoà vốn sau khi đã chốt nửa) → đóng từ mai
                fix(sz, st, (lambda x: x <= st) if sd == 1 else (lambda x: x >= st)); continue
            if not h1 and ((sd == 1 and hi >= t1) or (sd == -1 and lo <= t1)):
                fix(sz / 2, t1, (lambda x: x >= t1) if sd == 1 else (lambda x: x <= t1)); p = [j, sd, e, e, t1, t2, sz / 2, d0, True]
            if p[8] and ((sd == 1 and hi >= t2) or (sd == -1 and lo <= t2)):
                fix(p[6], t2, (lambda x: x >= t2) if sd == 1 else (lambda x: x <= t2)); continue
            if d - d0 >= hold: continue
            nxt.append(p)
        pos = nxt
    return (W, X) if exact else W


def idsetd(D):
    return _out(D, _idset(D), note="Thoát lệnh theo giá mở hôm sau ngày chạm cắt lỗ / mục tiêu (khung ngày) – lệch chút so với trang Cơ hội.",
                note_en="Exits at the next day's open after the stop / target is touched (daily bars) – slightly different from the Opportunities page.")


def idsetdr(D):
    return _out(D, _idset(D, regime=True), note="Thoát lệnh theo giá mở hôm sau ngày chạm cắt lỗ / mục tiêu (khung ngày) – lệch chút so với trang Cơ hội.",
                note_en="Exits at the next day's open after the stop / target is touched (daily bars) – slightly different from the Opportunities page.")


def idsetdk(D):
    return _out(D, _idset(D, edge=True, risk=0.01, reprice=True, drift=True), note="Thoát lệnh theo giá mở hôm sau ngày chạm cắt lỗ / mục tiêu (khung ngày) – lệch chút so với trang Cơ hội.",
                note_en="Exits at the next day's open after the stop / target is touched (daily bars) – slightly different from the Opportunities page.")


def idsetdm(D):
    return _out(D, _idset(D, mom=True, risk=0.01, reprice=True, drift=True), note="Thoát lệnh theo giá mở hôm sau ngày chạm cắt lỗ / mục tiêu (khung ngày) – lệch chút so với trang Cơ hội.",
                note_en="Exits at the next day's open after the stop / target is touched (daily bars) – slightly different from the Opportunities page.")


def idsetdf(D):
    return _out(D, _idset(D, fast=True, reprice=True, drift=True), note="Thoát lệnh theo giá mở hôm sau ngày chạm cắt lỗ / mục tiêu (khung ngày) – lệch chút so với trang Cơ hội.",
                note_en="Exits at the next day's open after the stop / target is touched (daily bars) – slightly different from the Opportunities page.")


def idsetdx(D):
    W, X = _idset(D, edge=True, risk=0.01, reprice=True, drift=True, exact=True)
    o = _out(D, W, note="Chỉ để nghiên cứu: khớp đúng giá cắt lỗ / mục tiêu như trang Cơ hội đo – bot theo tỉ trọng ngày không làm được nên không có công tắc.",
             note_en="Research only: fills exactly at stop / target like the Opportunities page measures – the daily-weight bot can't do this, so no switch.")
    o["g"] = o["g"] + X; o["W"] = None
    return o


def _after(D, side, lo=None, hi=None, cap=0.2):
    """Luật "sau cú chạy mạnh" (rút ra từ nhìn lại tuần 23/11/2026 – research/week_scan.py; ngưỡng 10% / 20% đặt TRƯỚC khi xem kết quả, không dò):
    trong 100 coin khối lượng lớn nhất (bỏ hợp đồng cổ phiếu / hàng hoá), coin nào HÔM QUA (giá đóng so với giá đóng hôm kia) chạy quá ngưỡng thì hôm nay
    vào ở giá mở cửa, giữ đúng 1 ngày. Chia đều 1× vốn, mỗi mã tối đa `cap`; ngày không có mã nào thì đứng ngoài."""
    C = pd.DataFrame(D.C); r1 = (C.shift(1) / C.shift(2) - 1).values
    m = (D.rank < 100) & ~_tradfi(D)[None, :] & np.isfinite(D.O) & np.isfinite(r1)
    if lo is not None: m &= r1 <= lo
    if hi is not None: m &= r1 >= hi
    n = m.sum(1, keepdims=True); return _out(D, side * np.where(m, np.minimum(1.0 / np.maximum(n, 1), cap), 0.0))


def dip10(D):
    return _after(D, +1, lo=-0.10)      # hôm qua giảm ≥ 10% → Long 1 ngày


def _dip_rep(D, side, repeat, cap=0.2):
    """Rút ra từ nhìn lại tuần 21/12/2026 (research/week_scan.py): tuần đó `dip10` lỗ 27,8% còn chiều ngược lại lời – mấy coin sập (BTW, FIGHT…) rơi NỐI nhiều ngày.
    Tách đúng các lệnh của `dip10` làm hai, theo câu hỏi "đây có phải lần giảm mạnh ĐẦU TIÊN không": hôm qua giảm ≥ 10% (ngưỡng của `dip10`, không đổi) và trong 7 ngày
    TRƯỚC hôm qua coin đó đã có / chưa có ngày nào khác giảm ≥ 10%. 7 ngày = 1 tuần, đặt trước khi chấm, không dò. Vào giá mở cửa hôm nay, giữ đúng 1 ngày, chia đều,
    mỗi mã tối đa `cap`. Lưu ý chọn lọc: lúc thêm đã biết tuần 14/12 và 21/12 nghiêng về "rơi nối" – chỉ lịch sử dài + theo dõi trên giấy mới tính."""
    C = pd.DataFrame(D.C); dn = (C / C.shift(1) - 1) <= -0.10      # NaN → False
    y = dn.shift(1, fill_value=False).values; prev = (dn.shift(2, fill_value=False).rolling(7, min_periods=1).sum() > 0).values
    m = (D.rank < 100) & ~_tradfi(D)[None, :] & np.isfinite(D.O) & y & (prev if repeat else ~prev)
    n = m.sum(1, keepdims=True); return _out(D, side * np.where(m, np.minimum(1.0 / np.maximum(n, 1), cap), 0.0))


def dip10f(D):
    return _dip_rep(D, +1, False)      # lần giảm ≥ 10% ĐẦU TIÊN trong 8 ngày → Long 1 ngày (nghỉ bắt đáy khi coin đang rơi nối)


def dip10s(D):
    return _dip_rep(D, -1, True)      # giảm ≥ 10% lần thứ HAI trở lên trong 8 ngày → Short 1 ngày


def fade20(D):
    return _after(D, -1, hi=0.20)      # hôm qua tăng ≥ 20% → Short 1 ngày


def trend1d(D):
    """Vòng 59 (Jason 19/12/2026 "nghiên cứu cho tôi" – các cách chơi trên X): bám xu hướng khung NGÀY, chờ giá hồi về EMA20.
    Xu hướng tăng: giá đóng > EMA50 > EMA200 và EMA50 đi lên 3 ngày → hôm qua giá thấp nhất chạm EMA20 (±0,2%) mà đóng trên EMA20 → sáng nay Long.
    Giữ tới khi giá ĐÓNG cửa dưới EMA20 hoặc thủng đáy 10 ngày (cắt lỗ) → sáng hôm sau đóng. Xu hướng giảm: ngược lại (Short).
    30 coin khối lượng lớn nhất, tối đa 5 coin, mỗi coin 20% vốn. Vòng 59b (nến 1 giờ, rủi ro 1%/lệnh): Sharpe 0,77, sụt 39% – YẾU, nhạy tham số
    (EMA30 → lỗ) → chỉ để chạy thử trên sàn thử xem ngoài giai đoạn đã kiểm có giữ được không. Bản ngày này cắt lỗ theo giá ĐÓNG cửa (không dò nến giờ)."""
    import pandas as pd
    C = D.C; ema = lambda n: pd.DataFrame(C).ewm(span=n, adjust=False, min_periods=n).mean().values  # noqa: E731
    E20, E50, E200 = ema(20), ema(50), ema(200)
    up = (C > E50) & (E50 > E200) & (E50 > np.vstack([E50[:3], E50[:-3]])); dn = (C < E50) & (E50 < E200) & (E50 < np.vstack([E50[:3], E50[:-3]]))
    tL = up & (D.L <= E20 * 1.002) & (C > E20); tS = dn & (D.H >= E20 * 0.998) & (C < E20)
    lo10 = pd.DataFrame(D.L).rolling(10, min_periods=10).min().values; hi10 = pd.DataFrame(D.H).rolling(10, min_periods=10).max().values
    W = np.zeros((D.nd, D.S)); held = {}      # mã → (chiều, mức cắt lỗ)
    for d in range(1, D.nd):
        y = d - 1      # tín hiệu từ nến ngày hôm qua (đã đóng)
        for j, (s, sl) in list(held.items()):
            c = C[y, j]
            if not np.isfinite(c) or not np.isfinite(D.O[d, j]) or (s > 0 and (c < E20[y, j] or c < sl)) or (s < 0 and (c > E20[y, j] or c > sl)): del held[j]
        if len(held) < 5:
            cand = [j for j in np.nonzero((tL[y] | tS[y]) & (D.rank[d] < 30))[0] if j not in held and np.isfinite(D.O[d, j])]
            for j in sorted(cand, key=lambda j: D.rank[d, j])[:5 - len(held)]:
                s = 1 if tL[y, j] else -1; sl = lo10[y, j] * 0.998 if s > 0 else hi10[y, j] * 1.002
                if np.isfinite(sl): held[j] = (s, sl)
        for j, (s, _) in held.items(): W[d, j] = s * 0.2
    return _out(D, W)


def pump20(D):
    """Rút ra từ nhìn lại tuần 30/11/2026: nhóm lời nhất tuần đó trong research/week_scan.py là chiều NGƯỢC của `fade20` – coin hôm qua tăng ≥ 20% thì hôm nay Long, giữ 1 ngày
    (cùng ngưỡng 20% đã đặt từ tuần 23/11, không dò). Lưu ý chọn lọc: lúc thêm đã biết `fade20` (chiều Short) lỗ nặng trên lịch sử dài chủ yếu vì TRẢ funding – nên bản Long
    sống nhờ NHẬN funding âm của coin vừa bơm; chỉ phần theo dõi tiếp trên giấy mới là số liệu chưa thấy."""
    return _after(D, +1, hi=0.20)


def fneg(D, cap=0.2):
    """Rút ra từ nhìn lại tuần 30/11/2026 (research/week_scan.py – nhóm "Funding hôm trước ÂM", chiều Short: lời tuần đó và dương 5/8 tuần trước): trong 100 coin khối lượng lớn nhất
    (bỏ hợp đồng cổ phiếu / hàng hoá), coin nào tổng funding HÔM QUA âm (phe bán khống đang phải trả phí = nhiều người đang đặt cược giảm) thì hôm nay bán khống theo, vào giá mở cửa,
    giữ 1 ngày. Chia đều 1× vốn, mỗi mã tối đa `cap`; ngày không có mã nào thì đứng ngoài. Ngược hướng với `xcarry` (mua coin funding thấp). Ngưỡng 0 và cap 20% lấy nguyên từ week_scan.py."""
    f1 = pd.DataFrame(D.F).shift(1).values      # funding cộng cả ngày d−1
    m = (D.rank < 100) & ~_tradfi(D)[None, :] & np.isfinite(D.O) & np.isfinite(f1) & (f1 < 0)
    n = m.sum(1, keepdims=True); W = -np.where(m, np.minimum(1.0 / np.maximum(n, 1), cap), 0.0)
    ff = getattr(D, "fund_fill", None)
    note = (f"Funding từ {ff} lấy từ OKX (Binance chỉ công bố theo tệp tháng) – chỉ các mã có trên OKX được xét trong giai đoạn đó.", f"Funding since {ff} comes from OKX (Binance publishes monthly files only) – only symbols listed on OKX are considered in that span.") if ff \
        else ("Funding chỉ có theo tệp tháng → số liệu tới hết tháng trước.", "Funding data is monthly → figures run to the end of last month.")
    return _out(D, W, end=D.fund_until + 1, note=note[0], note_en=note[1])


def _hi(D, h):
    """"Gần đỉnh" (Fičura 2023, FFA WP 3/2023 – "high momentum"): điểm = log(giá đóng hôm trước) − log(giá CAO NHẤT trong h ngày tới hết hôm trước). Trong 40 coin khối lượng lớn nhất
    (bỏ hợp đồng cổ phiếu / hàng hoá): mua 1/5 coin sát đỉnh nhất, bán khống 1/5 coin xa đỉnh nhất, chia đều, giữ 1 tuần – đúng như bài (xếp 5 nhóm, chia đều, giữ 1 tuần; h = 1 tuần và 4 tuần).
    Bài xếp theo tuần lịch; ở đây vốn chia 7 phần, mỗi phần đổi danh mục 1 thứ khác nhau (bài học từ xmom14: kết quả không được phụ thuộc chọn thứ). Không dò tham số."""
    tf = _tradfi(D); q = pd.DataFrame(D.Q).where(np.isfinite(D.C)); v30 = q.rolling(30, min_periods=20).mean().shift(1).values
    el = D.elig & ~tf; rk = np.argsort(np.argsort(-np.where(el, v30, -1), 1), 1).astype(float); rk[~el] = np.inf
    C = pd.DataFrame(D.C).astype(float); H = pd.DataFrame(D.H).astype(float)
    sig = (np.log(C.shift(1)) - np.log(H.rolling(h, min_periods=h).max().shift(1))).where(rk < 40).values      # mọi số liệu tới hết ngày d−1
    W = np.zeros((D.nd, D.S))
    for k in range(7):
        w = np.zeros(D.S)
        for d in range(1, D.nd):
            if D.wd[d] == k:
                ok = np.nonzero(np.isfinite(sig[d]))[0]
                if len(ok) >= 10:
                    n = max(1, len(ok) // 5); o = ok[np.argsort(sig[d][ok], kind="stable")]; w = np.zeros(D.S); w[o[-n:]] = 0.5 / n; w[o[:n]] = -0.5 / n
            w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] += w / 7
    return _out(D, W)


def hi7(D):
    return _hi(D, 7)      # khoảng cách tới đỉnh 1 tuần – kết quả chính của bài (2,68%/tuần gộp, t = 4,93)


def hi28(D):
    return _hi(D, 28)      # khoảng cách tới đỉnh 4 tuần – biến thể bài nêu (2,60%/tuần gộp, t = 4,75)


def _tsm(D, short):
    """Đà chuỗi thời gian của THỊ TRƯỜNG (Han, Kang & Ryu – "Time-Series and Cross-Sectional Momentum in the Cryptocurrency Market", cặp (28, 5) bài chọn): lợi suất 28 ngày tính tới hết hôm trước
    được xếp hạng phần trăm so với MỌI lợi suất 28 ngày đã có trước đó (cửa sổ nới dần); thuộc 1/3 cao nhất → Long thị trường, 1/3 thấp nhất → Short (chỉ bản Long + Short), còn lại cầm tiền; giữ 5 ngày –
    vốn chia 5 phần, mỗi ngày 1 phần xét lại (bài: chạy độc lập từ từng ngày của kỳ giữ rồi lấy trung bình). Tham số đúng theo bài, không dò.
    Giản lược: bài dùng danh mục toàn thị trường theo vốn hoá – máy chấm không có vốn hoá nên lấy BTC làm đại diện (chiếm phần lớn vốn hoá); lịch sử xếp hạng chỉ bắt đầu từ 01/2023 (bài: từ 2014)."""
    b = D.ix["BTCUSDT"]; c = pd.Series(D.C[:, b].astype(float)); x = c.shift(1) / c.shift(29) - 1      # x[d]: lợi suất 28 ngày tới hết ngày d−1
    pr = x.expanding(min_periods=60).rank(pct=True).values      # hạng của x[d] trong mọi x[≤ d] – chỉ dùng quá khứ
    sig = np.where(pr > 2 / 3, 1.0, np.where((pr <= 1 / 3) & short, -1.0, 0.0)); sig[~np.isfinite(pr)] = 0.0
    W = np.zeros((D.nd, D.S)); st = np.zeros(5)
    for d in range(1, D.nd):
        st[d % 5] = sig[d]; W[d, b] = st.mean() if np.isfinite(D.O[d, b]) else 0.0
    return _out(D, W)


def tsm28(D):
    return _tsm(D, False)      # chỉ Long – kết quả chính của bài (Sharpe 1,51 sau phí 15 bps, 2014 → 08/2023)


def tsm28ls(D):
    return _tsm(D, True)      # Long + Short – biến thể bài nêu (Sharpe 1,07 sau phí; bài nhận xét chân Short chỉ làm giảm lời)


def _pumpx(D, how, pmin=1.5, hold=7, slot=0.2, nmax=5, vol=10e6):
    """Short coin vừa bơm – bản CHỜ (research/r35_pump_grid.py, Jason 11/12/2026: "làm gì để trung bình lợi nhuận không lỗ tới lời tốt").
    Ngày bơm d: giá đóng / giá mở − 1 ≥ pmin, khối lượng ngày ≥ 10 triệu USD, mã đã niêm yết ≥ 3 ngày (bỏ hợp đồng cổ phiếu / hàng hoá).
    how = "red": chờ nến ĐỎ đầu tiên trong 5 ngày sau ngày bơm → bán khống từ giá mở hôm sau · "give": chờ ngày đầu tiên (kể cả ngày bơm, tối đa 8 ngày) giá đóng đã trả lại
    ≥ 1/3 biên độ ngày bơm (đỉnh − (đỉnh − giá mở ngày bơm)/3) → bán khống từ giá mở hôm sau. Giữ `hold` ngày, không cắt lỗ, mỗi lệnh `slot` vốn, tối đa `nmax` lệnh
    (cùng ngày ưu tiên coin bơm mạnh hơn), cùng mã không vào trùng. Mọi quyết định chỉ dùng giá đóng đã có (tới hết hôm trước)."""
    tf = _tradfi(D); O, H, C, Q = D.O, D.H, D.C, np.nan_to_num(D.Q); nd = D.nd
    with np.errstate(all="ignore"): g = C / O - 1
    old = np.vstack([np.zeros((3, D.S), bool), np.isfinite(C[:-3])])
    pump = np.isfinite(g) & (g >= pmin) & (Q >= vol) & old & ~tf[None, :]
    start = {}      # ngày bắt đầu giữ → [(độ bơm, mã)]
    for d, j in zip(*np.nonzero(pump)):
        e = None
        if how == "red":
            e = next((k + 1 for k in range(d + 1, min(nd - 1, d + 6)) if np.isfinite(C[k, j]) and C[k, j] < O[k, j]), None)
        else:
            lv = H[d, j] - (H[d, j] - O[d, j]) / 3
            e = next((k + 1 for k in range(d, min(nd - 1, d + 9)) if np.isfinite(C[k, j]) and C[k, j] <= lv), None)
        if e is not None and e < nd:
            start.setdefault(e, []).append((g[d, j], j))
    W = np.zeros((nd, D.S)); act = {}      # mã → ngày giữ cuối
    for d in range(nd):
        act = {j: t for j, t in act.items() if t >= d}
        for _, j in sorted(start.get(d, []), reverse=True):
            if j in act or len(act) >= nmax:
                continue
            act[j] = d + hold - 1
        for j in act:
            if np.isfinite(O[d, j]):
                W[d, j] = -slot
    return W


# (15/12/2026, Jason "cái nào trùng thì xoá") đã gỡ 2 phương pháp TRÙNG: pumpgb = đúng luật ⏳ "chờ trả lại 1/3" của 🧪 Short coin vừa bơm trong bot (worker/swing.js, tuỳ chọn gb – giữ bản bot);
# idsetde = cùng bộ lọc "có lợi thế" với idsetdk (chỉ khác cách chia cỡ lệnh, kết quả gần như trùng). _pumpx(how="give") vẫn giữ để dùng lại khi cần.
def pumpred(D):
    return _out(D, _pumpx(D, "red"), note="Không cắt lỗ trong ngày: coin bơm tiếp gấp đôi thì phần vốn ở coin đó có thể mất trắng (≈ 7–12% số lệnh trong kiểm chứng).",
                note_en="No intraday stop: if a coin doubles again, the capital in that coin can be wiped (≈ 7–12% of trades in the check).")


def _negf(D, side, hold, thr=-0.01, pmin=None, slot=0.1, nmax=10, gap=7, qmin=1e6):
    """Coin có funding CỰC ÂM (research/r37_negfund_tight.py, Jason 11–12/12/2026): ngày d tổng funding ≤ thr (Short đã trả ≥ 1% trong ngày ≈ ≥ 0,04%/giờ trung bình cả ngày),
    mã niêm yết ≥ 3 ngày, khối lượng ngày ≥ 1 triệu USD, bỏ hợp đồng cổ phiếu / hàng hoá; cùng mã cách ≥ `gap` ngày. pmin: chỉ coin đã tăng ≥ pmin trong 3 ngày.
    Vào từ giá mở hôm sau (r37 vào ngay giờ chốt – ở đây trễ tới 1 ngày vì phòng thử nghiệm chạy theo ngày), giữ `hold` ngày, không cắt lỗ.
    Tỉ trọng mỗi lệnh = min(slot, 1/số lệnh đang giữ), tối đa nmax lệnh (cùng ngày ưu tiên funding âm hơn)."""
    tf = _tradfi(D); F = D.F; C, O, Q = D.C, D.O, np.nan_to_num(D.Q); nd = D.nd
    old = np.vstack([np.zeros((3, D.S), bool), np.isfinite(C[:-3])])
    with np.errstate(all="ignore"):
        sig = np.isfinite(F) & (F <= thr) & old & (Q >= qmin) & ~tf[None, :]
        if pmin is not None:
            r3 = np.vstack([np.full((3, D.S), np.nan), C[3:] / C[:-3] - 1]); sig &= np.nan_to_num(r3, nan=-1) >= pmin
    start = {}; last = {}
    for d, j in sorted(zip(*np.nonzero(sig))):
        if j in last and d - last[j] < gap:
            continue
        last[j] = d
        if d + 1 < nd:
            start.setdefault(d + 1, []).append((F[d, j], j))
    W = np.zeros((nd, D.S)); act = {}
    for d in range(nd):
        act = {j: t for j, t in act.items() if t >= d}
        for _, j in sorted(start.get(d, [])):
            if j in act or len(act) >= nmax:
                continue
            act[j] = d + hold - 1
        live = [j for j in act if np.isfinite(O[d, j])]
        for j in live:
            W[d, j] = side * min(slot, 1.0 / len(live))
    return W


def negfs(D):
    return _out(D, _negf(D, -1, 7), note="Funding cực âm hay rơi vào coin nhỏ: dữ liệu funding tháng đang chạy lấy bù từ OKX, mã OKX không có thì phòng thử nghiệm không thấy tín hiệu.",
                note_en="Extreme negative funding is mostly in small coins: current-month funding is filled from OKX, so coins OKX doesn't list give no signal.")


def negfl(D):
    return _out(D, _negf(D, 1, 3, pmin=0.5, slot=0.2, nmax=5), note="Ăn vài cú ép Short cực mạnh: phần lớn lệnh lỗ (kiểm chứng: thắng ~29%, trung vị −13%) – kiểu xổ số.",
                note_en="Rides a few extreme short squeezes: most trades lose (check: ~29% wins, median −13%) – lottery-like.")


def _coin_rank(D):
    """Thứ hạng khối lượng 30 ngày (tới hôm trước) chỉ trong các mã LÀ coin – bỏ hợp đồng cổ phiếu / hàng hoá (cùng cách với `_hi`)."""
    tf = _tradfi(D); q = pd.DataFrame(D.Q).where(np.isfinite(D.C)); v30 = q.rolling(30, min_periods=20).mean().shift(1).values
    el = D.elig & ~tf; rk = np.argsort(np.argsort(-np.where(el, v30, -1), 1), 1).astype(float); rk[~el] = np.inf; return rk


def _ptv(X):
    """Giá trị "lý thuyết triển vọng" (Tversky & Kahneman 1992; công thức 1–4 của Chen, Lepori, Tai & Sung 2022) của từng cột trong X[tuần, mã] = lợi suất tuần vượt thị trường.
    Xếp lợi suất tăng dần; mỗi quan sát xác suất 1/N; lỗ nặng gấp λ = 2,25 lần lãi (α = β = 0,88); xác suất nhỏ ở hai đuôi được phóng đại (γ = 0,61 phía lãi, δ = 0,69 phía lỗ).
    Cột có dưới 9 quan sát → NaN (đúng như bài)."""
    a, lam, ga, de = 0.88, 2.25, 0.61, 0.69
    ok = np.isfinite(X); N = ok.sum(0); Xs = np.sort(np.where(ok, X, np.inf), 0); T = X.shape[0]      # NaN dồn về cuối
    j = np.arange(1, T + 1)[:, None]; val = j <= N[None, :]; Nn = np.maximum(N, 1)[None, :].astype(float)
    r = np.where(val, Xs, 0.0); neg = val & (r < 0)
    wp = lambda p: p ** ga / (p ** ga + (1 - p) ** ga) ** (1 / ga)  # noqa: E731
    wm = lambda p: p ** de / (p ** de + (1 - p) ** de) ** (1 / de)  # noqa: E731
    cl = lambda x: np.clip(x, 0.0, 1.0)  # noqa: E731
    pin = wm(cl(j / Nn)) - wm(cl((j - 1) / Nn))      # phía lỗ: vị trí j tính từ lỗ nặng nhất
    pip = wp(cl((Nn - j + 1) / Nn)) - wp(cl((Nn - j) / Nn))      # phía lãi: vị trí tính từ lãi lớn nhất
    v = np.where(r >= 0, np.abs(r) ** a, -lam * np.abs(r) ** a); pi = np.where(neg, pin, pip)
    out = np.where(val, pi * v, 0.0).sum(0); return np.where(N >= 9, out, np.nan)


def ptv52(D):
    """"Coin trông hấp dẫn thì đã bị mua đắt" (Chen, Lepori, Tai & Sung 2022 – "Explaining cryptocurrency returns: A prospect theory perspective"): với mỗi coin lấy 52 lợi suất TUẦN gần nhất
    (log, vượt thị trường) tính tới hết hôm trước, chấm điểm theo lý thuyết triển vọng (`_ptv`). Điểm THẤP (lịch sử trông xấu: hay lỗ, không có cú tăng vọt) → mua; điểm CAO (trông hấp dẫn, kiểu vé số) → bán khống;
    giữ 1 tuần. Cửa sổ 52 tuần, tối thiểu 9 quan sát, tham số Tversky–Kahneman – đúng theo bài, không dò.
    Giản lược: bài xếp 10 nhóm trên 1.573 coin giao ngay, theo tuần lịch (thứ Sáu → thứ Sáu); ở đây 40 coin khối lượng lớn nhất (bỏ hợp đồng cổ phiếu / hàng hoá) nên xếp 5 nhóm (8 coin mỗi bên, chia đều),
    vốn chia 7 phần đổi vào 7 thứ khác nhau (bài học từ xmom14); "thị trường" = BTC vì máy chấm không có vốn hoá (bài: chỉ số theo vốn hoá; phụ lục A11 của bài: đổi mốc so sánh không đổi kết quả)."""
    rk = _coin_rank(D); b = D.ix["BTCUSDT"]; lc = np.log(np.where(D.C > 0, D.C, np.nan).astype(float)); nd, S = D.nd, D.S
    W = np.zeros((nd, S)); w7 = np.zeros((7, S))
    for d in range(1, nd):
        k = D.wd[d]
        if d >= 9 * 7 + 2:
            e = d - 1 - 7 * np.arange(52); e = e[e - 7 >= 0]      # ngày kết thúc từng tuần: d−1, d−8, … (mọi số liệu tới hết ngày d−1)
            X = lc[e] - lc[e - 7]; X = X - X[:, [b]]; sig = np.where(rk[d] < 40, _ptv(X), np.nan); ok = np.nonzero(np.isfinite(sig))[0]
            if len(ok) >= 10:
                n = max(1, len(ok) // 5); o = ok[np.argsort(sig[ok], kind="stable")]; w = np.zeros(S); w[o[:n]] = 0.5 / n; w[o[-n:]] = -0.5 / n; w7[k] = w      # điểm thấp → mua, điểm cao → bán
        w7 = np.where(np.isfinite(D.O[d])[None, :], w7, 0.0); W[d] = w7.sum(0) / 7
    return _out(D, W)


def seas20(D):
    """Mùa vụ theo THỨ giữa các coin (Long, Zaremba, Demir, Szczygielski & Vasenin 2020 – "Seasonality in the cross-section of cryptocurrency returns"): điểm của coin cho ngày d = lợi suất trung bình (log, giá đóng)
    của chính coin đó vào CÙNG THỨ trong 20 tuần trước (các ngày d−7, d−14, … d−140). Mỗi ngày mua 1/5 coin điểm cao nhất, bán khống 1/5 thấp nhất, chia đều, giữ 1 ngày – đúng như bài (5 nhóm, 20 tuần, đổi mỗi ngày).
    Giản lược: 40 coin khối lượng lớn nhất (bỏ hợp đồng cổ phiếu / hàng hoá; bài: ~68 coin lớn nhất mỗi ngày, giao ngay); cần đủ cả 20 quan sát. Mọi số liệu dùng đều ≤ ngày d−7."""
    rk = _coin_rank(D); lr = np.diff(np.log(np.where(D.C > 0, D.C, np.nan).astype(float)), axis=0, prepend=np.nan); nd, S = D.nd, D.S; W = np.zeros((nd, S))
    for d in range(141, nd):
        x = lr[d - 7 * np.arange(1, 21)]; sig = np.where((rk[d] < 40) & np.isfinite(x).all(0) & np.isfinite(D.O[d]), x.mean(0), np.nan); ok = np.nonzero(np.isfinite(sig))[0]
        if len(ok) >= 10:
            n = max(1, len(ok) // 5); o = ok[np.argsort(sig[ok], kind="stable")]; W[d, o[-n:]] = 0.5 / n; W[d, o[:n]] = -0.5 / n
    return _out(D, W)


_OF_TK = {}


def altbtc28(D):
    """RÚT RA TỪ NHÌN LẠI TUẦN 14/12/2026 (đã biết kết quả – là giả thuyết, không phải bằng chứng): tuần đó BTC −2,4% trong khi coin hạng 41–100 +7,4%, và rổ altcoin
    hơn BTC ở 5 trong 6 tuần gần nhất → "bên nào đang hơn thì tiếp tục hơn" giữa altcoin và BTC. Luật đăng ký trước, KHÔNG dò tham số (1 bản duy nhất; 28 ngày = cửa sổ
    đã dùng ở tsm28ls / hi28; chia 7 phần như xmomr để hết may rủi chọn thứ):
    · rổ alt = 39 coin khối lượng lớn nhất ngoài BTC (chỉ coin – bỏ hợp đồng cổ phiếu / hàng hoá), chia đều · chênh ngày = lợi suất TB của rổ alt − lợi suất BTC (giá đóng)
    · tổng chênh 28 ngày tới hết hôm trước > 0 → Long rổ alt 50% vốn + Short BTC 50%; < 0 → ngược lại (Long BTC + Short rổ alt) · mỗi ngày 1/7 vốn xét lại, mỗi phần giữ 1 tuần."""
    rk = _coin_rank(D); b = D.ix["BTCUSDT"]; U = rk < 40; U[:, b] = False; C = pd.DataFrame(D.C); r = (C / C.shift(1) - 1).values
    with np.errstate(all="ignore"): alt = np.nanmean(np.where(U & np.isfinite(r), r, np.nan), 1)      # ngày t: rổ xếp hạng bằng số liệu tới t−1, lợi suất của ngày t
    sig = pd.Series(alt - r[:, b]).rolling(28, min_periods=28).sum().shift(1).values      # sig[d]: tới hết ngày d−1
    W = np.zeros((D.nd, D.S))
    for k in range(7):
        w = np.zeros(D.S)
        for d in range(1, D.nd):
            if D.wd[d] == k:
                jj = np.nonzero(U[d] & np.isfinite(D.O[d]))[0]; w = np.zeros(D.S)
                if np.isfinite(sig[d]) and sig[d] != 0 and len(jj) >= 10 and np.isfinite(D.O[d, b]):
                    sg = 1.0 if sig[d] > 0 else -1.0; w[jj] = sg * 0.5 / len(jj); w[b] = -sg * 0.5
            w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] += w / 7
    return _out(D, W)


def _of_tk(D):
    """Tỉ lệ khối lượng chủ động Mua/Bán theo NGÀY (TK[ngày, mã], trung bình các mốc 5 phút) của mọi coin từng lọt 40 coin khối lượng lớn nhất – tệp "metrics" của data.binance.vision.
    Dùng chung bộ tải + bộ đệm theo tháng của research/fgx.py (như xmomrf); ngày gần nhất chưa có tệp thì fgx lấy từ API. Không có mạng / thiếu tệp → NaN (phương pháp tự đứng ngoài)."""
    import os
    import fgx
    if id(D) not in _OF_TK:
        fgx.MCACHE = os.environ.get("FG_MCACHE") or os.path.join(L.CACHE, "metrics")
        syms = [D.syms[j] for j in np.nonzero((_coin_rank(D) < 40).any(0))[0]]
        OI, LS, TK, _ = fgx.load_metrics(D, syms)
        if not fgx.SYN:
            try: fgx.api_fill(D, OI, LS, TK, syms)
            except Exception as e: L.log(f"  bù metrics API lỗi (order flow): {e}")  # noqa: BLE001
        _OF_TK.clear(); _OF_TK[id(D)] = (TK, D)      # giữ D để id không bị dùng lại
    return _OF_TK[id(D)][0]


def _of(D, ortho, TK=None):
    """"Dòng lệnh chủ động" (Anastasopoulos, Gradojevic, Liu, Maynard & Tsiakas – "Order flow and cryptocurrency returns", Journal of Financial Markets 2026; bảng 7, xếp nhóm THEO TUẦN):
    OF ngày = ln(khối lượng mua chủ động / khối lượng bán chủ động), chia cho độ lệch chuẩn 30 ngày của chính nó (công thức 2 của bài – không trừ trung bình). Coin có OF tuần qua CAO NHẤT → mua,
    THẤP NHẤT → bán khống; 5 nhóm, chia đều, giữ 1 tuần – đúng như bài. ortho = True: bản "trực giao" của bài – lấy phần dư của OF sau khi hồi quy (cửa sổ nới dần, từng coin) theo lợi suất cùng ngày,
    tức phần dòng lệnh KHÔNG giải thích được bằng biến động giá. Không dò tham số.
    Giản lược (ghi rõ): bài dùng dòng lệnh giao ngay gộp ~300 sàn theo 11 đồng tiền (cryptocompare), 82 coin, 02/2020 → 06/2022, tuần lịch thứ Bảy → thứ Sáu; ở đây chỉ có dòng lệnh futures USDT của Binance,
    40 coin khối lượng lớn nhất (bỏ hợp đồng cổ phiếu / hàng hoá, 8 coin mỗi bên), vốn chia 7 phần đổi vào 7 thứ khác nhau (bài học từ xmom14). Bài không nêu cách gộp OF ngày thành tuần → lấy trung bình
    OF ngày đã chuẩn hoá của 7 ngày gần nhất (cần ≥ 5 ngày); bài không nêu số độ trễ của hồi quy trực giao → 1 biến (lợi suất cùng ngày) + hệ số chặn, cần ≥ 60 quan sát. Mọi số liệu tới hết ngày d−1."""
    if TK is None: TK = _of_tk(D)
    with np.errstate(all="ignore"):
        of = np.log(np.where(TK > 0, TK, np.nan).astype(float)); of = np.where(np.isfinite(D.C), of, np.nan)
        sd = pd.DataFrame(of).rolling(30, min_periods=20).std().values; z = of / np.where(sd > 0, sd, np.nan)
        if ortho:
            r = np.diff(np.log(np.where(D.C > 0, D.C, np.nan).astype(float)), axis=0, prepend=np.nan); ok = np.isfinite(z) & np.isfinite(r); x = np.where(ok, r, 0.0); y = np.where(ok, z, 0.0)
            n = ok.cumsum(0).astype(float); sx, sy, sxx, sxy = x.cumsum(0), y.cumsum(0), (x * x).cumsum(0), (x * y).cumsum(0)      # hồi quy nới dần: hệ số tại ngày t chỉ dùng số liệu ≤ t
            vx = sxx - sx * sx / n; b = np.where(vx > 0, (sxy - sx * sy / n) / vx, np.nan); a = (sy - b * sx) / n
            z = np.where(ok & (n >= 60), z - a - b * r, np.nan)
    sig = pd.DataFrame(z).rolling(7, min_periods=5).mean().shift(1).where(_coin_rank(D) < 40).values      # 7 ngày d−7 … d−1
    W = np.zeros((D.nd, D.S))
    for k in range(7):
        w = np.zeros(D.S)
        for d in range(1, D.nd):
            if D.wd[d] == k:
                ok = np.nonzero(np.isfinite(sig[d]))[0]
                if len(ok) >= 10:
                    q = max(1, len(ok) // 5); o = ok[np.argsort(sig[d][ok], kind="stable")]; w = np.zeros(D.S); w[o[-q:]] = 0.5 / q; w[o[:q]] = -0.5 / q
            w = np.where(np.isfinite(D.O[d]), w, 0.0); W[d] += w / 7
    return _out(D, W, note="Dòng lệnh mua / bán chủ động lấy từ tệp metrics của Binance (ngày gần nhất lấy từ API).", note_en="Taker buy/sell flow comes from Binance metrics files (latest day from the API).")


def ofw(D):
    return _of(D, False)      # xếp theo OF tuần – bài: +1,61%/tuần gộp (t = 2,13), Sharpe 1,68, chưa trừ phí


def ofwo(D):
    return _of(D, True)      # xếp theo OF tuần đã "trực giao" với lợi suất – bài: +1,74%/tuần gộp (t = 2,28), Sharpe 1,79, chưa trừ phí


_UNL = {}
_UNL_LIST = "https://defillama-datasets.llama.fi/emissionsProtocolsList"      # cùng bộ dữ liệu công khai mà trang Coin của MyBit đang dùng (app/data/src.py → ll_emission)
_UNL_ONE = "https://defillama-datasets.llama.fi/emissions/"
_UNL_SYM = ("https://api.llama.fi/emissions", "https://api.coingecko.com/api/v3/coins/list")      # gecko_id → ký hiệu coin (thử lần lượt)
_UNL_DAYS = 6      # lịch mở khoá ít đổi: làm mới bộ đệm mỗi 6 ngày (như app/data/update.py)


def _unl_one(name):
    """1 token của DefiLlama → dict(g = gecko_id, mx = tổng cung tối đa, sym = ký hiệu nếu tệp có, ev = [[giây, lượng token, hạng mục, kiểu, đã mở khoá trước đó]]). Lỗi / thiếu → None."""
    from urllib.parse import quote
    b = L.E.get(_UNL_ONE + quote(str(name), safe=""), tries=2)
    if not b: return None
    try:
        j = json.loads(b)
        if isinstance(j, dict) and isinstance(j.get("body"), str): j = json.loads(j["body"])
        if not isinstance(j, dict): return None
        meta = j.get("metadata") or {}; tok = str(meta.get("token") or "")
        g = j.get("gecko_id") or (tok.split(":", 1)[1] if tok.startswith("coingecko:") else None)
        num = lambda x: float(x) if isinstance(x, (int, float)) and np.isfinite(x) else 0.0  # noqa: E731
        secs = []      # mỗi hạng mục: (mốc giây tăng dần, lượng ĐÃ mở khoá cộng dồn)
        for sec in (j.get("documentedData") or {}).get("data") or j.get("data") or []:
            p = sorted((int(num(x.get("timestamp"))), num(x.get("unlocked"))) for x in (sec.get("data") or []) if isinstance(x, dict))
            if p: secs.append((np.array([a for a, _ in p]), np.array([v for _, v in p])))
        def before(ts):      # tổng đã mở khoá tới 1 ngày TRƯỚC sự kiện (không gồm chính đợt mở khoá đó)
            tot = 0.0
            for t, v in secs:
                i = int(np.searchsorted(t, ts - 86400, side="right")) - 1
                if i >= 0: tot += v[i]
            return tot
        sm = j.get("supplyMetrics") or {}; mx = num(sm.get("maxSupply")) or num(meta.get("total")) or sum(float(v.max()) for _, v in secs)
        ev = []
        for e in meta.get("events") or j.get("events") or []:
            if not isinstance(e, dict): continue
            ts = int(num(e.get("timestamp"))); n = e.get("noOfTokens"); amt = sum(num(x) for x in n) if isinstance(n, list) else num(n)
            if ts > 0 and amt > 0: ev.append([ts, amt, str(e.get("category") or ""), str(e.get("unlockType") or ""), before(ts)])
        sym = next((str(v) for v in (j.get("symbol"), j.get("tSymbol"), meta.get("symbol"), meta.get("tSymbol")) if isinstance(v, str) and v), None)
        return dict(g=g, mx=mx, sym=sym, ev=ev, keys=sorted(j)[:20], mkeys=sorted(meta)[:20])
    except Exception:  # noqa: BLE001
        return None


def _unl_symmap():
    """gecko_id → ký hiệu (chữ hoa) từ danh sách công khai; nguồn nào lỗi thì thử nguồn kế. Chỉ đọc 2 trường id / ký hiệu."""
    out = {}
    for url in _UNL_SYM:
        b = L.E.get(url, tries=2)
        if not b: continue
        try: rows = json.loads(b)
        except Exception: continue  # noqa: BLE001
        if isinstance(rows, dict): rows = rows.get("body") if isinstance(rows.get("body"), list) else list(rows.values())
        for r in rows if isinstance(rows, list) else []:
            if not isinstance(r, dict): continue
            g = r.get("gecko_id") or r.get("id"); s = r.get("tSymbol") or r.get("symbol")
            if isinstance(g, str) and isinstance(s, str) and g and s: out.setdefault(g, s.upper())
    return out


def _unl_fetch():
    import concurrent.futures as cf
    import time
    path = os.path.join(L.CACHE, "unlocks.json"); old = None
    try:
        with open(path, encoding="utf-8") as f: old = json.load(f)
    except Exception: old = None  # noqa: BLE001
    if old and time.time() - old.get("at", 0) < _UNL_DAYS * 86400 and old.get("tok"): return old
    try:
        b = L.E.get(_UNL_LIST, tries=2); names = json.loads(b) if b else None
        if isinstance(names, dict): names = names.get("body") if isinstance(names.get("body"), list) else None
        if not isinstance(names, list) or not names: raise RuntimeError("không lấy được danh sách token của lịch mở khoá (DefiLlama)")
        names = [n for n in names if isinstance(n, str)][:1500]; t0 = time.time(); tok = {}
        def one(n): return (n, None) if time.time() - t0 > 900 else (n, _unl_one(n))      # quá 15 phút thì thôi – không để lượt chấm hằng ngày bị treo vì nguồn ngoài
        with cf.ThreadPoolExecutor(8) as ex:
            for n, r in ex.map(one, names):
                if r and r["ev"]: tok[n] = r
        if len(tok) < max(20, 0.8 * len(names), 0.9 * len((old or {}).get("tok") or {})):      # đọc thiếu (mạng chập chờn) thì KHÔNG lưu làm bản mới – tránh danh mục ngày mai lặng lẽ mất lệnh
            raise RuntimeError(f"lịch mở khoá: chỉ đọc được {len(tok)}/{len(names)} token")
        sm = _unl_symmap(); k0 = next(iter(tok.values()))
        L.log(f"  lịch mở khoá DefiLlama: {len(tok)}/{len(names)} token có sự kiện · {sum(len(r['ev']) for r in tok.values())} sự kiện · bảng ký hiệu {len(sm)} · khoá {k0['keys']} / {k0['mkeys']} · "
              f"hạng mục {sorted({e[2] for r in tok.values() for e in r['ev']})[:12]} · kiểu {sorted({e[3] for r in tok.values() for e in r['ev']})[:8]}")
        for r in tok.values():
            r["sym"] = (r.get("sym") or sm.get(r.get("g") or "") or "").upper() or None; r.pop("keys", None); r.pop("mkeys", None)
        new = dict(at=time.time(), tok=tok); os.makedirs(L.CACHE, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f: json.dump(new, f)
        return new
    except Exception as e:  # noqa: BLE001
        if old and old.get("tok") and time.time() - old.get("at", 0) < 30 * 86400: L.log(f"  lịch mở khoá: làm mới lỗi ({e}) → dùng bộ đệm cũ"); return old
        raise      # bộ đệm quá 30 ngày cũng coi như không có: thà báo lỗi (lab.py giữ kết quả lượt trước) còn hơn chấm bằng lịch cũ


def _unl_events(D):
    """Sự kiện mở khoá của các token CÓ hợp đồng trên Binance: [(cột mã trong D, giây UTC, phần của tổng cung tối đa, phần so với lượng đã mở khoá trước đó, hạng mục, kiểu)].
    Ghép mã: gecko_id → ký hiệu → <KÝ HIỆU>USDT (hoặc 1000<KÝ HIỆU>USDT); 2 token DefiLlama trùng 1 mã Binance thì bỏ cả hai (không đoán). Chạy thử không mạng (--synthetic): sự kiện giả ngẫu nhiên."""
    if id(D) in _UNL: return _UNL[id(D)][0]
    import fgx
    if fgx.SYN:
        rng = np.random.default_rng(int(os.environ.get("UNL_SEED", "11"))); ev = []; t0 = D.day0 * 86400
        for j in rng.choice(np.arange(2, D.S), 30, replace=False):
            for _ in range(8):
                ev.append((int(j), int(t0 + rng.integers(30, D.nd) * 86400 + rng.integers(0, 24) * 3600), float(rng.choice([0.002, 0.008, 0.03])), float(rng.choice([0.02, 0.12, 0.3])), str(rng.choice(["insiders", "privateSale", "airdrop"])), "cliff"))
        info = dict(tok=30, at=None)
    else:
        raw = _unl_fetch(); by = {}
        for n, r in raw["tok"].items():
            s = r.get("sym"); j = next((D.ix[c] for c in (f"{s}USDT", f"1000{s}USDT") if c in D.ix), None) if s else None
            if j is not None and D.syms[j] not in _NONCOIN: by.setdefault(j, []).append(r)
        ev = []; use = {j: v[0] for j, v in by.items() if len(v) == 1}
        for j, r in use.items():
            for ts, amt, cat, typ, unl in r["ev"]:
                ev.append((j, int(ts), amt / r["mx"] if r.get("mx") else np.nan, amt / unl if unl and unl > 0 else np.nan, cat, typ))
        info = dict(tok=len(use), at=raw.get("at"))
        if len(use) < 15: raise RuntimeError(f"lịch mở khoá: chỉ ghép được {len(use)} token với mã Binance – chưa đủ để chấm")
        L.log(f"  lịch mở khoá: {len(use)} token ghép được với mã Binance ({len(by) - len(use)} mã bị trùng, bỏ) · {len(ev)} sự kiện")
    _UNL.clear(); _UNL[id(D)] = ((ev, info), D); return ev, info


def _unl(D, pick, pre, post, min_age, slot=0.1, half=0.5):
    """Bán khống trước đợt mở khoá lớn, mua BTC cùng số tiền để khử phần thị trường. pick(sự kiện) chọn đợt nào tính; giữ từ giá mở cửa đầu tiên sau mốc (T − pre ngày) tới giá mở cửa
    đầu tiên sau mốc (T + post ngày). Mã phải có giá và niêm yết ≥ min_age ngày tại lúc vào. Mỗi mã `slot` vốn; nhiều hơn half / slot mã cùng lúc thì chia đều `half` vốn; BTC mua đúng bằng tổng bán khống
    (tổng |W| ≤ 1). Không cắt lỗ. Lịch mở khoá được công bố từ trước nên tín hiệu ngày d không cần số liệu nào của ngày d."""
    (ev, info) = _unl_events(D); nd, S = D.nd, D.S; b = D.ix["BTCUSDT"]; live = np.isfinite(D.O); age = np.cumsum(live, 0)      # số ngày đã có giá tính tới ngày đó
    on = np.zeros((nd, S), bool); ntr = 0; nev = 0
    for j, ts, fmax, funl, cat, typ in ev:
        if j == b or not pick(fmax, funl, cat, typ): continue
        d0 = -(-(ts - pre * 86400) // 86400) - D.day0; d1 = -(-(ts + post * 86400) // 86400) - D.day0      # làm tròn LÊN tới 00:00 UTC kế tiếp
        if d1 <= 1 or d0 >= nd: continue
        nev += 1
        if d0 < 1 or not live[d0, j] or age[d0 - 1, j] < min_age: continue      # chưa niêm yết đủ lâu lúc vào → bỏ cả đợt (không vào giữa chừng)
        on[d0:min(d1, nd), j] = True; ntr += d0 >= D.ev0
    on &= live; n = on.sum(1); per = np.where(n > 0, np.minimum(slot, half / np.maximum(n, 1)), 0.0)
    W = np.where(on, -per[:, None], 0.0); W[:, b] += np.where(np.isfinite(D.O[:, b]), per * n, 0.0)
    if not ntr: raise RuntimeError("lịch mở khoá: không có đợt nào khớp luật – kiểm tra lại định dạng dữ liệu")
    import datetime as _dt
    at = _dt.datetime.fromtimestamp(info["at"], _dt.timezone.utc).strftime("%d/%m/%Y") if info.get("at") else "—"
    return _out(D, W, note=f"Lịch mở khoá lấy từ DefiLlama (bản {at}): {info['tok']} token có hợp đồng Binance, {ntr} lượt bán khống trong giai đoạn kiểm. ⚠️ Lịch QUÁ KHỨ là bản hiện nay của DefiLlama – có thể đã được sửa / bổ sung sau khi sự việc xảy ra, nên kết quả lịch sử có thể đẹp hơn thật; phần theo dõi trên giấy cũng được tính lại mỗi lượt bằng lịch mới nhất nên chưa sạch hẳn. Funding tháng đang chạy của coin nhỏ chưa có (tính 0) → tháng hiện tại hơi đẹp hơn thật tới khi Binance công bố tệp tháng. Không cắt lỗ: coin bị ép Short tăng gấp đôi thì phần vốn ở coin đó mất trắng.",
                note_en=f"Unlock calendar from DefiLlama (snapshot {at}): {info['tok']} tokens with a Binance contract, {ntr} shorts in the test window. ⚠️ PAST schedules are DefiLlama's current version – they may have been edited or added after the fact, so history can look better than reality; paper-tracking is also recomputed from the latest calendar on every run, so it is not fully clean either. Current-month funding for small coins is missing (counted as 0), so the running month looks slightly better than reality until Binance publishes the monthly file. No stop: a squeezed coin that doubles wipes the capital in that coin.")


def unl14(D):
    """Đợt mở khoá "nội bộ" (đội ngũ / nhà đầu tư vòng kín) dạng trả một lần (cliff) ≥ 0,5% tổng cung tối đa: bán khống từ T − 14 ngày, đóng ở T + 2 ngày – đúng luật của bản kiểm chứng trên hợp đồng Binance
    (mkmk749278/360-v2 PR #1062: 319 lệnh / 56 token, +5,66%/lệnh sau phí + trượt + funding thật; có mua BTC đối ứng +3,83%; phần hơn so với ngày thường của chính các token đó +2,85 điểm %, khoảng tin cậy [−1,0; +6,1] – CHƯA chắc).
    Tự điền chỗ nguồn không nêu (ghi rõ, không dò): "nội bộ" = hạng mục insiders + privateSale của DefiLlama; mỗi mã 10% vốn, tối đa 50% vốn bán khống, mua BTC bằng đúng số đó; niêm yết ≥ 30 ngày."""
    return _unl(D, lambda fmax, funl, cat, typ: typ.lower() == "cliff" and cat.lower() in ("insiders", "privatesale") and np.isfinite(fmax) and fmax >= 0.005, 14, 2, 30)


def unl7(D):
    """Đợt mở khoá trả một lần (cliff, mọi hạng mục) ≥ 10% LƯỢNG ĐÃ MỞ KHOÁ trước đó (tức nguồn cung đang lưu hành tăng mạnh): bán khống 7 ngày trước, đóng đúng ngày mở khoá, mua BTC đối ứng, mỗi mã 10% vốn –
    theo nvinnikov/token-unlock-study (hợp đồng Hyperliquid, 68 token, 2023–2026: 86 lệnh, +6,3%/lệnh sau funding + phí 0,4%/vòng, 78% thắng, t = 4,0; riêng 2026 15 lệnh +2,6%, khoảng 90% [−1,8; +7,4] – không khác 0;
    tác giả tự ghi: chọn 7 ngày sau khi xem 6 độ dài, luật chốt 25/11/2026, đang chạy giấy 0/20 lệnh). Ở đây đổi sang hợp đồng Binance; niêm yết ≥ 45 ngày như nguồn; chưa đọc được tệp RULES.md nên mốc vào / ra lấy theo mô tả "khoảng 7 ngày trước, giữ 7 ngày"."""
    return _unl(D, lambda fmax, funl, cat, typ: typ.lower() == "cliff" and np.isfinite(funl) and funl >= 0.10, 7, 0, 45)


SRC = dict(opp=dict(t="Trang Cơ hội hôm nay của MyBit – app/analysis/ideas.py (mẫu hình & luật thoát)", u="#/ideas"),
           coa=dict(t="Cryptocurrency as an Investable Asset Class: Coming of Age (arXiv 2510.14435)", u="https://arxiv.org/abs/2510.14435"),
           at=dict(t="Systematic Trend-Following with Adaptive Portfolio Construction (arXiv 2602.11708)", u="https://arxiv.org/abs/2602.11708"),
           cct=dict(t="Catching Crypto Trends – Zarattini, Pagani, Barbon", u="https://abarbon.com/papers/catching-crypto-trends"),
           qp=dict(t="Quantpedia – Are There Seasonal Intraday or Overnight Anomalies in Bitcoin?", u="https://quantpedia.com/are-there-seasonal-intraday-or-overnight-anomalies-in-bitcoin/"),
           fpf=dict(t="Fundamentals of Perpetual Futures (arXiv 2212.06888)", u="https://arxiv.org/abs/2212.06888"),
           sb=dict(t="Quantpedia – The Seasonality of Bitcoin", u="https://quantpedia.com/the-seasonality-of-bitcoin/"),
           ny=dict(t="NYDIG – The Temporalities of Bitcoin Returns", u="https://nydig.com/research/the-temporalities-of-bitcoin-returns"),
           mtf=dict(t="Quantpedia – How to Design a Simple Multi-Timeframe Trend Strategy on Bitcoin", u="https://quantpedia.com/how-to-design-a-simple-multi-timeframe-trend-strategy-on-bitcoin/"),
           mao=dict(t="Concretum – Seasonality in Bitcoin Intraday Trend Trading (Monday Asia Open Effect)", u="https://concretumgroup.com/seasonality-in-bitcoin-intraday-trend-trading/"),
           qh=dict(t="The Quarter-Hour Effect: Periodic Algorithmic Trading and Return Predictability in Cryptocurrency Futures (arXiv 2607.09426)", u="https://arxiv.org/abs/2607.09426"),
           ovn=dict(t="Quantpedia – How To Profitably Trade Bitcoin's Overnight Sessions?", u="https://quantpedia.com/how-to-profitably-trade-bitcoins-overnight-sessions/"),
           tmr=dict(t="Quantpedia – Trend-following and Mean-reversion in Bitcoin (03/2022)", u="https://quantpedia.com/trend-following-and-mean-reversion-in-bitcoin/"),
           tmr2=dict(t="Beluská & Vojtko – Revisiting Trend-following and Mean-reversion Strategies in Bitcoin (Quantpedia, 09/2024)", u="https://quantpedia.com/revisiting-trend-following-and-mean-reversion-strategies-in-bitcoin/"),
           xmq=dict(t="Glenn-So-JH/crypto-momentum-xmom – Market-neutral long-short on crypto perpetual futures: pre-registered design, costs measured from 50M trades, placebo tests", u="https://github.com/Glenn-So-JH/crypto-momentum-xmom"),
           wk=dict(t="MyBit – Nhìn lại từng tuần (research/week_scan.py), tuần 23/11/2026", u="#/bot/scalp/cand"),
           wk2=dict(t="MyBit – Nhìn lại từng tuần (research/week_scan.py), tuần 30/11/2026", u="#/bot/scalp/cand"),
           tsm=dict(t="Han, Kang & Ryu – Time-Series and Cross-Sectional Momentum in the Cryptocurrency Market: A Comprehensive Analysis under Realistic Assumptions", u="https://acfr.aut.ac.nz/__data/assets/pdf_file/0009/918729/Time_Series_and_Cross_Sectional_Momentum_in_the_Cryptocurrency_Market_with_IA.pdf"),
           hm=dict(t="Fičura – Impact of size and volume on cryptocurrency momentum and reversal (FFA Working Paper 3/2023)", u="https://wp.ffu.vse.cz/pdfs/wps/2023/01/03.pdf"),
           np_=dict(t="Schwenkler & Zheng – News-Driven Peer Co-Movement in Crypto Markets", u="https://cdar.berkeley.edu/sites/default/files/cryptopeers_latestversion.pdf"),
           kr=dict(t="Keyrock – What 16,000+ Token Unlocks Teach Us", u="https://keyrock.com/from-locked-to-liquidity-what-16000-token-unlocks-teach-us/"),
           r35=dict(t="MyBit – Vòng 35: Short coin vừa bơm, lưới vào / cắt / ra / lọc (research/r35_pump_grid.py)", u="#/bot/scalp/cand"),
           r37=dict(t="MyBit – Vòng 37: funding cực âm, Long / Short cắt sát vs giữ cố định (research/r37_negfund_tight.py)", u="#/bot/scalp/cand"),
           ptv=dict(t="Chen, Lepori, Tai & Sung – Explaining cryptocurrency returns: A prospect theory perspective (J. Int. Financial Markets, Institutions & Money 79, 2022)", u="https://eprints.soton.ac.uk/458065/1/AcceptedManuscript.pdf"),
           seas=dict(t="Long, Zaremba, Demir, Szczygielski & Vasenin – Seasonality in the cross-section of cryptocurrency returns (Finance Research Letters 35, 2020)", u="https://core.ac.uk/download/326516059.pdf"),
           rmm=dict(t="Yang – Cryptocurrency market risk-managed momentum strategies (Finance Research Letters 85, 2025)", u="https://ideas.repec.org/a/eee/finlet/v85y2025ipas1544612325011377.html"),
           of=dict(t="Anastasopoulos, Gradojevic, Liu, Maynard & Tsiakas – Order flow and cryptocurrency returns (Journal of Financial Markets, 2026)", u="https://www.efmaefm.org/0EFMAMEETINGS/EFMA%20ANNUAL%20MEETINGS/2025-Greece/papers/OrderFlowpaper.pdf"),
           wk3=dict(t="MyBit – Nhìn lại từng tuần (research/week_scan.py), tuần 14/12/2026", u="#/bot/scalp/cand"),
           wk4=dict(t="MyBit – Nhìn lại từng tuần (research/week_scan.py), tuần 21/12/2026", u="#/bot/scalp/cand"),
           mil=dict(t="Grobys & Shahzad – Cryptocurrency momentum: Is it an illusion? (SSRN 4633099; ý kiến ngược)", u="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=4633099"),
           ms=dict(t="Szemerey & Szulyovszky – Microstructure Signals and Crypto Perpetual Futures Returns from Five Minutes to Twenty Days (SSRN 7780918, 12/2026)", u="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7780918"),
           ppc=dict(t="Kim – Price Path Continuity and the Cross-Section of Cryptocurrency Returns (SSRN 6871159, 06/2026)", u="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=6871159"),
           apf=dict(t="Cao, Luo, Cheng & Dong – Anatomy of Cryptocurrency Perpetual Futures Returns (SSRN 6365329; Journal of Futures Markets, sắp đăng)", u="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=6365329"),
           msb=dict(t="Aperiodic – We tested 195 microstructure signals across 6 years of crypto perps (12/2026)", u="https://blog.aperiodic.io/p/microstructure-5-minute-vs-daily"),
           ul1=dict(t="mkmk749278/360-v2 PR #1062 – Shorts from market structure: one edge survives (unlock shorts) – kiểm chứng trên hợp đồng Binance, 319 lệnh / 56 token", u="https://github.com/mkmk749278/360-v2/pull/1062"),
           ul2=dict(t="nvinnikov/token-unlock-study – Does shorting a token before a large unlock pay after funding and costs? (luật chốt 25/11/2026, đang chạy giấy)", u="https://github.com/nvinnikov/token-unlock-study"),
           ul3=dict(t="Kim – The 72-Hour Shock? Preliminary Evidence from 52 Token Unlock Events on Binance (SSRN 6632838, 04/2026)", u="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=6632838"))

# 🕙 Jason 16/12/2026: danh mục ngày D tới sau 10:00 VN (03:00 UTC) → phương pháp giữ ~1 ngày KHÔNG mở lệnh mới hôm đó (vào lệch giờ kiểm chứng:
#    vòng 48 – đổi giờ bắt đầu thì mùa vụ theo thứ / bắt đáy 10% / mẫu hình Cơ hội lỗ nặng), chỉ đóng lệnh hết tín hiệu.
#    Phương pháp giữ nhiều ngày / đổi danh mục theo tuần dưới đây thì vào trễ vẫn được (vòng 48: BTC đà 28 ngày, mạnh mua – yếu bán 2 tuần lời ở mọi giờ).
LATE_OK = {"trend6h", "dcens", "xmomr", "xmomrf", "xmom14", "xcarry", "hi7", "hi28", "ptv52", "tsm28", "tsm28ls", "pumpred", "negfs", "negfl", "ofw", "ofwo", "unl14", "unl7"}

# 🧹 Rà trùng 18/12/2026 (research/r53_overlap.py – tương quan lời/lỗ ngày ≥ 0,7 hoặc trùng / ngược vị thế ≥ 50%) – bỏ khỏi danh sách (hàm vẫn giữ để bản khác dùng):
#   xmom14v ≈ xmom14
#   xmomrv ≈ xmomr
#   fade20 ≈ pump20 (ngược chiều y hệt)
#   tsm28 ≈ tsm28ls
#   hi7 ≈ hi28
#   idsetd ≈ idsetdf / idsetdm
#   idsetdr ≈ idsetdf / idsetdm
METHODS = [
    dict(id="trend6h", fn=trend6h, name="Bám xu hướng nến 6 giờ (tự chọn tham số mỗi tháng)", name_en="6-hour trend following (monthly re-tuned)", hold="giữ vài ngày · chỉ Long", hold_en="holds days · long only",
         desc="15 coin lớn nhất. Giá tăng đủ mạnh trong 2–10 ngày thì mua, thoát bằng cắt lỗ đuổi theo biên độ dao động. Đầu mỗi tháng chọn lại bộ số tốt nhất của tháng trước cho từng coin và chỉ đánh coin vừa có tháng tốt.",
         desc_en="Top 15 coins. Buy when price has risen enough over 2–10 days, exit on an ATR trailing stop. Each month re-pick last month's best settings per coin and only trade coins that just had a good month.", src=[SRC["at"]]),
    dict(id="dcens", fn=dcens, name="Bám xu hướng nhiều khung (9 kênh Donchian)", name_en="Multi-horizon trend (9 Donchian channels)", hold="giữ vài tuần · chỉ Long", hold_en="holds weeks · long only",
         desc="20 coin lớn nhất. Giá vượt đỉnh 5 … 360 ngày thì mua từng phần, mỗi kênh tự thoát khi giá thủng đường giữa kênh. Coin càng biến động thì lệnh càng nhỏ.",
         desc_en="Top 20 coins. Scale in as price breaks 5…360-day highs; each channel exits below its mid-line. More volatile coins get smaller size.", src=[SRC["cct"]]),
    dict(id="xmomr", fn=xmomr, name="Mạnh mua – yếu bán, bản bền (chỉ coin, chia 7 phần)", name_en="Cross-sectional momentum, robust version (crypto only, 7 tranches)", hold="mỗi ngày đổi 1/7 danh mục · Long + Short", hold_en="1/7 rebalanced daily · long + short",
         desc="Trong 40 coin lớn (bỏ hợp đồng cổ phiếu, vàng, dầu): mua nhóm mạnh nhất và bán khống nhóm yếu nhất theo điểm gộp 7, 14 và 28 ngày. Vốn chia 7 phần đổi vào 7 thứ khác nhau, coin càng giật thì lệnh càng nhỏ, mỗi coin tối đa 5% vốn. Luật được chốt trước khi chấm, không chỉnh cho đẹp.",
         desc_en="Among the top 40 coins (stock, gold and oil contracts excluded): long the strongest and short the weakest by a blended 7/14/28-day score. Capital is split into 7 tranches rebalanced on different weekdays, jumpier coins get smaller size, max 5% per coin. Rules fixed before scoring.", src=[SRC["coa"]]),
    dict(id="xmomrf", fn=xmomrf, name="Mạnh mua – yếu bán, bản bền + tránh cực (tham lam / sợ hãi từng coin)", name_en="Robust cross-sectional momentum + avoid extremes (per-coin greed / fear)", hold="mỗi ngày đổi 1/7 danh mục · Long + Short", hold_en="1/7 rebalanced daily · long + short",
         desc="Y như \"Mạnh mua – yếu bán, bản bền\" nhưng có thêm 1 bộ lọc: chấm điểm tham lam / sợ hãi 0–100 cho từng coin (giá, funding, hợp đồng mở, tỉ lệ tài khoản Long/Short, lực mua bán chủ động – so với chính coin đó 60 ngày qua). Không Long coin đang tham lam ≥ 80, không Short coin đang sợ hãi ≤ 20. Kiểm định gộp trên 22 phương pháp + 300 lần xáo điểm ngẫu nhiên: bộ lọc có thật; với phương pháp này, phần cải thiện gần như toàn bộ đến từ việc không Short coin đang hoảng loạn.",
         desc_en="Same as the robust momentum method plus one filter: a 0–100 greed/fear score per coin (price, funding, open interest, account long/short ratio, taker flow – each vs the coin's own last 60 days). No longs on coins at greed ≥ 80, no shorts on coins at fear ≤ 20. A pooled test over 22 methods plus 300 random-label placebos says the filter is real; here nearly all the gain comes from not shorting coins in panic.", src=[SRC["coa"]]),
    dict(id="xmom14", fn=xmom14, name="Mạnh mua – yếu bán, 2 tuần", name_en="2-week cross-sectional momentum", hold="đổi danh mục mỗi thứ Hai · Long + Short", hold_en="rebalanced Mondays · long + short",
         desc="Trong 40 mã khối lượng lớn nhất (từ 2026 gồm cả hợp đồng cổ phiếu, vàng, dầu trên Binance): mua 8 mã tăng mạnh nhất 14 ngày qua, bán khống 8 mã yếu nhất, hai bên bằng tiền nhau nên ít phụ thuộc thị trường lên hay xuống.",
         desc_en="Among the 40 most-traded contracts (since 2026 this includes stock, gold and oil contracts on Binance): long the 8 strongest over 14 days, short the 8 weakest, equal money each side.", src=[SRC["coa"]],
         warn="Rà soát độc lập 26/11/2026: con số này phần lớn là may. Cùng luật nhưng đổi danh mục vào thứ khác thì 12 tháng qua chỉ từ −42% tới +66% (thứ Hai: +167%); 5 mã đóng góp 65% tổng lời; bỏ 20 ngày tốt nhất là hết lời. Kỳ vọng hợp lý chỉ khoảng +10–20%/năm ở 1× vốn, sụt 25–45%. Xem bản bền (xmomr). ⚠️ 14/12/2026: ngày 08/12/2026 phương pháp này ghi +40,7% là SỐ ẢO – SNXX (hợp đồng ETF, đang nằm bên mua) gộp cổ phiếu 8 → 1, giá trên Binance nhân 8 nhưng khối lượng hợp đồng chia 8 nên người giữ không lời thêm đồng nào. Bỏ số ảo đó thì ngày 08/12 khoảng −1,4% và phần theo dõi trên giấy tới 12/12 chỉ khoảng +2% (không phải +45,7%).",
         warn_en="Independent review 26 Nov 2026: this number is mostly luck. The same rule rebalanced on other weekdays made −42% to +66% over the last 12 months (Monday: +167%); 5 symbols are 65% of the profit; without the 20 best days nothing is left. A fair expectation is about +10–20%/yr at 1×, with 25–45% drawdowns. See the robust version (xmomr). ⚠️ 14 Dec 2026: the +40.7% booked on 8 Dec 2026 is NOT real – SNXX (an ETF contract held long) had a 1-for-8 reverse split; the Binance price went ×8 while contract size went ÷8, so holders gained nothing. Without it, 8 Dec is about −1.4% and paper-tracking to 12 Dec is about +2% (not +45.7%)."),
    dict(id="xcarry", fn=xcarry, name="Ăn chênh funding giữa các coin", name_en="Cross-sectional funding carry", hold="đổi danh mục mỗi thứ Hai · Long + Short", hold_en="rebalanced Mondays · long + short",
         desc="Trong 40 coin lớn: mua 8 coin funding thấp nhất (được trả phí), bán khống 8 coin funding cao nhất (cũng được trả phí). Lời = phí nhận được ± chênh giá hai nhóm.",
         desc_en="Among the top 40 coins: long the 8 lowest-funding coins and short the 8 highest – both sides collect funding. P&L = funding received ± the price spread.", src=[SRC["fpf"]]),
    dict(id="xrev1", fn=xrev1, name="Đảo chiều 1 ngày giữa các coin", name_en="1-day cross-sectional reversal", hold="đổi danh mục mỗi ngày · Long + Short", hold_en="rebalanced daily · long + short",
         desc="Trong 40 coin lớn: mua 8 coin giảm mạnh nhất hôm qua, bán khống 8 coin tăng mạnh nhất, giữ 1 ngày.",
         desc_en="Among the top 40 coins: long yesterday's 8 biggest losers, short the 8 biggest winners, hold one day.", src=[SRC["coa"]]),
    dict(id="wkend", fn=wkend, name="Chỉ đánh cuối tuần (thứ Bảy + Chủ nhật)", name_en="Weekends only (Sat + Sun)", hold="giữ 2 ngày mỗi tuần · chỉ Long", hold_en="holds 2 days a week · long only",
         desc="Giữ rổ 10 coin lớn nhất chỉ trong thứ Bảy và Chủ nhật, các ngày khác đứng ngoài. Để xem cuối tuần có khác trong tuần không.",
         desc_en="Hold the 10 largest coins only on Saturday and Sunday, flat otherwise – tests whether weekends differ from weekdays.", src=[SRC["sb"], SRC["ny"]]),
    dict(id="wkday", fn=wkday, name="Chỉ đánh trong tuần (thứ Hai → thứ Sáu)", name_en="Weekdays only (Mon → Fri)", hold="giữ 5 ngày mỗi tuần · chỉ Long", hold_en="holds 5 days a week · long only",
         desc="Giữ rổ 10 coin lớn nhất từ thứ Hai tới thứ Sáu, nghỉ cuối tuần. Cặp so sánh với phương pháp chỉ đánh cuối tuần.",
         desc_en="Hold the 10 largest coins Monday to Friday, flat on weekends – the mirror test of the weekend-only method.", src=[SRC["sb"], SRC["ny"]]),
    dict(id="dowwf", fn=dowwf, name="Thứ tốt / thứ xấu trong tuần (tự chọn lại mỗi tháng)", name_en="Good / bad weekdays (re-picked monthly)", hold="giữ 1 ngày · Long + Short", hold_en="holds 1 day · long + short",
         desc="Đầu mỗi tháng nhìn 365 ngày vừa qua: thứ nào rổ 10 coin lớn tăng rõ thì tháng này mua vào thứ đó, thứ nào giảm rõ thì bán khống. Chỉ dùng số liệu đã có tại lúc chọn.",
         desc_en="Each month look back 365 days: go long on weekdays where the top-10 basket clearly rose, short where it clearly fell. Uses only data available at pick time.", src=[SRC["sb"], SRC["ny"]]),
    dict(id="seas2123", fn=seas2123, name="BTC khung giờ 04:00–06:00 sáng (giờ VN)", name_en="BTC 21:00–23:00 UTC window", hold="giữ 2 giờ mỗi ngày · chỉ Long", hold_en="holds 2 hours daily · long only",
         desc="Mua BTC lúc 04:00 sáng và bán lúc 06:00 sáng giờ Việt Nam, ngày nào cũng làm. Nghiên cứu cũ (2015–2022) thấy BTC hay tăng ở khung giờ này.",
         desc_en="Buy BTC at 21:00 UTC and sell at 23:00 UTC every day. Older research (2015–2022) found BTC tends to rise in this window.", src=[SRC["qp"]]),
    dict(id="idsetdk", fn=idsetdk, name="Mẫu hình trang Cơ hội – có lợi thế, cỡ lệnh theo rủi ro (khung ngày)", name_en="Opportunities-page setups, edge-filtered, risk-sized (daily)", hold="giữ vài ngày – vài tuần · Long + Short", hold_en="holds days–weeks · long + short",
         desc="Kiểm đúng điều trang Cơ hội đo: mỗi lệnh chạm cắt lỗ chỉ mất 1% vốn (cắt lỗ xa thì lệnh nhỏ, gần thì lệnh to, tối đa 15% vốn/lệnh, tổng ≤ 100%), chỉ loại đang có lợi thế tính đi tới, chỗ trống ưu tiên loại lãi TB cao hơn, bỏ lệnh nếu giá mở đã ra ngoài vùng cắt lỗ – mục tiêu 1.",
         desc_en="Tests what the Opportunities page actually measures: each trade risks 1% of equity at its stop (wide stop = small size, max 15% per trade, total ≤ 100%), edge-filtered walk-forward, free slots go to higher-edge types, skipped if the open is already outside stop – target 1.", src=[SRC["opp"]]),
    dict(id="idsetdm", fn=idsetdm, name="Mẫu hình trang Cơ hội – thuận đà tương đối 14 ngày (khung ngày)", name_en="Opportunities-page setups with 14-day relative momentum (daily)", hold="giữ vài ngày – vài tuần · Long + Short", hold_en="holds days–weeks · long + short",
         desc="Thay lọc theo BTC bằng đà tương đối: chỉ Long coin đang ở nửa mạnh hơn về lợi suất 14 ngày trong 40 coin lớn, chỉ Short coin ở nửa yếu hơn. Cỡ lệnh theo rủi ro 1% vốn như trên.",
         desc_en="Replaces the BTC filter with relative momentum: long only coins in the stronger half by 14-day return among the top 40, short only the weaker half. Risk-sized at 1% like above.", src=[SRC["opp"]]),
    dict(id="idsetdf", fn=idsetdf, name="Mẫu hình trang Cơ hội – vòng quay nhanh 20 ngày (khung ngày)", name_en="Opportunities-page setups, fast 20-day turnover (daily)", hold="giữ vài ngày – 3 tuần · Long + Short", hold_en="holds days–3 weeks · long + short",
         desc="Như bản gốc nhưng giữ tối đa 20 ngày, lệnh đã chốt nửa không chiếm chỗ của tín hiệu mới, và bỏ lệnh nếu giá mở đã ra ngoài vùng cắt lỗ – mục tiêu 1.",
         desc_en="Like the original but holds at most 20 days, half-closed runners don't take a slot, and entries are skipped if the open is outside stop – target 1.", src=[SRC["opp"]]),
    dict(id="idsetdx", fn=idsetdx, name="Mẫu hình trang Cơ hội – khớp đúng giá như trang đo (nghiên cứu)", name_en="Opportunities-page setups, exact fills as the page measures (research)", hold="giữ vài ngày – vài tuần · Long + Short", hold_en="holds days–weeks · long + short",
         desc="Giống bản \"có lợi thế, cỡ lệnh theo rủi ro\" nhưng chốt / cắt lỗ ĐÚNG giá mục tiêu / cắt lỗ trong ngày (giá mở nếu đã nhảy qua) như số liệu trang Cơ hội. Trả lời câu hỏi: lợi thế trang báo có thật khi gộp thành danh mục không. Chỉ để nghiên cứu – cần lệnh chờ trên sàn nên không có công tắc.",
         desc_en="Same as 'edge-filtered, risk-sized' but exits EXACTLY at the target / stop intraday (open if gapped), like the page's stats. Answers whether the page's edge holds as a portfolio. Research only – needs resting exchange orders, so no switch.", src=[SRC["opp"]]),
    dict(id="macdmt", fn=macdmt, name="BTC: MACD hai khung (ngày + giờ)", name_en="BTC two-timeframe MACD (daily + hourly)", hold="giữ vài giờ · chỉ Long", hold_en="holds hours · long only",
         desc="Chỉ BTC. Khi xu hướng theo nến ngày đang lên và nến giờ vừa bật tăng trở lại (MACD cắt lên) thì mua; giữ chừng nào nến giờ còn xanh, gặp nến giờ đỏ đầu tiên là bán. Bài gốc không tính phí – ở đây trừ đủ phí mỗi lần vào ra.",
         desc_en="BTC only. When the daily trend is up and the hourly chart turns up again (MACD cross), buy; hold while hourly candles stay green and sell at the first red one. The source ignores fees – here every entry and exit pays full costs.", src=[SRC["mtf"]]),
    dict(id="dip10", fn=dip10, name="Bắt đáy sau ngày giảm ≥ 10% (giữ 1 ngày)", name_en="Buy after a −10% day (1-day hold)", hold="giữ 1 ngày · chỉ Long", hold_en="holds 1 day · long only",
         desc="Rút ra từ nhìn lại tuần 23/11/2026. Trong 100 coin lớn nhất, coin nào hôm qua giảm từ 10% trở lên thì sáng nay mua, giữ đúng 1 ngày rồi bán; vốn chia đều, mỗi coin tối đa 20%. Ngày không có coin nào giảm mạnh thì đứng ngoài. Ngưỡng 10% đặt trước khi xem kết quả, không dò.",
         desc_en="Drawn from the look-back at the week of 23 Nov 2026. Among the 100 largest coins, buy any coin that fell 10% or more yesterday, hold exactly one day; equal split, max 20% per coin. No such coin → stay out. The 10% threshold was fixed before looking at results.", src=[SRC["wk"]],
         warn="Ý tưởng đến từ việc nhìn lại 1 tuần đã biết kết quả – chỉ kết quả kiểm lịch sử dài và theo dõi trên giấy mới có giá trị.", warn_en="The idea comes from looking back at one known week – only the long history check and paper-tracking count."),
    dict(id="pump20", fn=pump20, name="Mua theo coin vừa tăng ≥ 20% (giữ 1 ngày)", name_en="Buy after a +20% day (1-day hold)", hold="giữ 1 ngày · chỉ Long", hold_en="holds 1 day · long only",
         desc="Rút ra từ nhìn lại tuần 30/11/2026. Trong 100 coin lớn nhất, coin nào hôm qua tăng từ 20% trở lên thì sáng nay mua, giữ đúng 1 ngày rồi bán; vốn chia đều, mỗi coin tối đa 20%. Ngày không có coin nào tăng mạnh thì đứng ngoài. Đây là chiều ngược của phương pháp Short sau ngày tăng ≥ 20% (đã loại): coin vừa bơm thường có funding âm nên bên mua được trả phí. Ngưỡng 20% giữ nguyên từ tuần 23/11, không dò.",
         desc_en="Drawn from the look-back at the week of 30 Nov 2026. Among the 100 largest coins, buy any coin that rose 20% or more yesterday, hold exactly one day; equal split, max 20% per coin. No such coin → stay out. It is the mirror of the (rejected) short-after-a-+20%-day rule: freshly pumped coins usually carry negative funding, so longs get paid. The 20% threshold is unchanged from the 23 Nov look-back.", src=[SRC["wk2"]],
         warn="Ý tưởng đến từ việc nhìn lại 1 tuần đã biết kết quả, và lúc thêm đã biết chiều ngược lại (Short) lỗ trên lịch sử dài – kết quả kiểm lịch sử vì thế đẹp hơn thật. Chỉ phần theo dõi trên giấy từ ngày thêm mới có giá trị.", warn_en="The idea comes from looking back at one known week, and it was added knowing its mirror (short) lost over the long history – so the history check flatters it. Only paper-tracking from the day it was added counts."),
    dict(id="fneg", fn=fneg, name="Short theo coin có funding âm (giữ 1 ngày)", name_en="Short coins with negative funding (1-day hold)", hold="giữ 1 ngày · chỉ Short", hold_en="holds 1 day · short only",
         desc="Rút ra từ nhìn lại tuần 30/11/2026. Trong 100 coin lớn nhất, coin nào hôm qua có funding âm (nhiều người đang bán khống tới mức phải trả phí) thì sáng nay bán khống theo, giữ đúng 1 ngày; vốn chia đều, mỗi coin tối đa 20%. Bên bán khống phải TRẢ funding – đã trừ đủ. Không có cắt lỗ trong ngày.",
         desc_en="Drawn from the look-back at the week of 30 Nov 2026. Among the 100 largest coins, short any coin whose funding was negative yesterday (shorts crowded enough to be paying), hold exactly one day; equal split, max 20% per coin. Shorts PAY the funding – fully charged here. No intraday stop.", src=[SRC["wk2"]],
         warn="Ý tưởng đến từ việc nhìn lại 1 tuần đã biết kết quả – chỉ kết quả kiểm lịch sử dài và theo dõi trên giấy mới có giá trị.", warn_en="The idea comes from looking back at one known week – only the long history check and paper-tracking count."),
    dict(id="ovn10", fn=ovn10, name="BTC: giữ qua đêm khi đang ở đỉnh 10 ngày", name_en="BTC overnight hold at a 10-day high", hold="giữ 18 giờ (cuối tuần 66 giờ) · chỉ Long", hold_en="holds 18 hours (weekend 66) · long only",
         desc="Chỉ BTC. Lúc chứng khoán Mỹ đóng cửa (04:00 sáng giờ VN) vào thứ Sáu, thứ Hai, thứ Ba: nếu giá BTC đang cao nhất 10 ngày thì mua, giữ tới 22:00 giờ VN của phiên Mỹ kế tiếp rồi bán (lệnh thứ Sáu giữ qua cuối tuần). Bài gốc đo 2015–2024 và không tính phí – ở đây trừ đủ phí mỗi lần vào ra.",
         desc_en="BTC only. At the US stock close (21:00 UTC) on Friday, Monday and Tuesday: if BTC is at a 10-day high, buy and hold until 15:00 UTC of the next US session (Friday's trade is held over the weekend). The source covers 2015–2024 and ignores fees – here every entry and exit pays full costs.", src=[SRC["ovn"]]),
    dict(id="hi28", fn=hi28, name="Mua coin sát đỉnh 4 tuần – bán coin xa đỉnh 4 tuần", name_en="Nearness to the 4-week high (long near, short far)", hold="mỗi ngày đổi 1/7 danh mục, mỗi phần giữ 1 tuần · Long + Short", hold_en="1/7 rebalanced daily, each held a week · long + short",
         desc="Cùng luật với bản đỉnh tuần nhưng đo khoảng cách tới mức cao nhất 28 ngày: mua 8 coin sát đỉnh 4 tuần nhất, bán khống 8 coin xa đỉnh nhất trong 40 coin lớn, giữ 1 tuần. Biến thể chính bài gốc nêu (~2,6%/tuần trước phí, 2017–2022).",
         desc_en="Same rule as the 1-week version but measured against the 28-day high: long the 8 coins nearest their 4-week high, short the 8 furthest below it among the top 40, held one week. A variant reported by the same source (~2.6%/week before costs, 2017–2022).", src=[SRC["hm"]]),
    dict(id="tsm28ls", fn=tsm28ls, name="BTC: mạnh thì Long, yếu thì Short (đà 28 ngày)", name_en="BTC time-series momentum, long + short (28-day look-back, 5-day hold)", hold="giữ 5 ngày, mỗi ngày xét lại 1/5 vốn · Long + Short", hold_en="5-day hold, 1/5 re-checked daily · long + short",
         desc="Cùng luật với bản chỉ Long, thêm chiều ngược: mức tăng giảm 28 ngày của BTC thuộc 1/3 yếu nhất so với quá khứ thì bán khống BTC 5 ngày. Biến thể chính bài gốc nêu (Sharpe 1,07 sau phí, 2014 → 08/2023); tác giả nhận xét chân bán khống chỉ làm giảm lời chứ không giảm rủi ro.",
         desc_en="Same rule as the long-only version plus the other side: when BTC's 28-day return sits in the bottom third of its own history, short BTC for 5 days. A variant reported by the same source (Sharpe 1.07 after costs, 2014 → Aug 2023); the authors note the short leg only erodes returns without reducing risk.", src=[SRC["tsm"]]),
    dict(id="pumpred", fn=pumpred, name="Short coin bơm ≥ 150% – chờ nến đỏ đầu tiên", name_en="Short ≥150% pumps after the first red day", hold="giữ 7 ngày · chỉ Short", hold_en="holds 7 days · short only",
         desc="Bản sửa của bot Short coin vừa bơm (vào ngay hôm sau thì lỗ vì 1/4 số lệnh bị quét). Chỉ coin tăng từ 150% trong 1 ngày, khối lượng ≥ 10 triệu USD; không vào ngay mà chờ ngày đầu tiên giá đóng ĐỎ (trong 5 ngày), sáng hôm sau mới bán khống, giữ 7 ngày. Mỗi lệnh 20% vốn, tối đa 5 lệnh. Không cắt lỗ trong ngày.",
         desc_en="A fix of the pump-short bot (entering the next morning loses because 1 in 4 trades gets liquidated). Only coins up 150%+ in a day with ≥ $10M volume; instead of entering at once, wait for the first RED daily close (within 5 days), short at the next open, hold 7 days. 20% of capital per trade, max 5. No intraday stop.", src=[SRC["r35"]],
         warn="Chọn từ 655 tổ hợp thử (vòng 35) – tổ hợp đứng đầu thường đẹp hơn thật. Chọn trên 2024–25 và vẫn lời ở 2026 nhưng mỗi giai đoạn chỉ ~25–30 lệnh; theo dõi tiếp trên giấy mới là số liệu chưa thấy.",
         warn_en="Picked from 655 tested combinations (round 35) – the top pick usually looks better than reality. Chosen on 2024–25 and still profitable in 2026, but only ~25–30 trades per period; paper-tracking is the unseen data."),
    dict(id="negfs", fn=negfs, name="Short coin funding cực âm – giữ 7 ngày", name_en="Short extreme negative funding – hold 7 days", hold="giữ 7 ngày · chỉ Short", hold_en="holds 7 days · short only",
         desc="Coin nào trong ngày Short phải trả funding từ 1% trở lên (đám đông Short quá đông, giá hợp đồng thấp hơn spot) → sáng hôm sau bán khống, giữ đúng 7 ngày, không cắt lỗ. Mỗi lệnh tối đa 10% vốn, tối đa 10 lệnh. Kiểm chứng vòng 37: giữ cố định lời nhẹ ~+1,6%/lệnh (2024–25 +0,3%, 2026 +2,7%) dù đã trả funding; cắt sát khi giá lú lên thì lỗ.",
         desc_en="When shorts pay ≥ 1% funding in a day on a coin (crowded shorts, perp below spot) → short at the next open, hold exactly 7 days, no stop. Max 10% of capital per trade, max 10. Round 37: a fixed hold earned a thin ~+1.6% per trade (2024–25 +0.3%, 2026 +2.7%) after funding; tight stops lost.", src=[SRC["r37"]],
         warn="Lời mỏng, 2024–25 gần như hoà; phải trả funding suốt lúc giữ – coin bị ép tiếp thì lỗ lớn (không cắt lỗ).", warn_en="Thin edge, 2024–25 roughly flat; pays funding while held – big losses if the squeeze continues (no stop)."),
    dict(id="negfl", fn=negfl, name="Long coin vừa bơm có funding cực âm – giữ 3 ngày", name_en="Long pumped coins with extreme negative funding – hold 3 days", hold="giữ 3 ngày · chỉ Long", hold_en="holds 3 days · long only",
         desc="Ngược lại với Short bơm: coin đã tăng ≥ 50% trong 3 ngày mà Short vẫn phải trả funding ≥ 1%/ngày → Long sáng hôm sau, NHẬN funding và chờ đám Short bị ép phải mua lại, giữ 3 ngày. Mỗi lệnh 20% vốn, tối đa 5 lệnh. Kiểm chứng vòng 37: TB +8,7%/lệnh (2024–25 +12%, 2026 +5%) nhưng chỉ 29% lệnh thắng.",
         desc_en="The flip side of pump shorts: a coin up ≥ 50% in 3 days while shorts still pay ≥ 1%/day funding → long at the next open, COLLECT funding and wait for shorts to be squeezed, hold 3 days. 20% of capital per trade, max 5. Round 37: mean +8.7% per trade (2024–25 +12%, 2026 +5%) but only 29% winners.", src=[SRC["r37"]],
         warn="Kiểu xổ số: lời đến từ vài cú ép cực mạnh – giới hạn lời mỗi lệnh ở +10% là thành lỗ. Rà soát độc lập vòng 37 đánh giá CHƯA đáng tin.", warn_en="Lottery-like: profit comes from a few extreme squeezes – capping each trade at +10% turns it negative. The independent review of round 37 rated it NOT credible."),
    dict(id="ptv52", fn=ptv52, name="Mua coin trông xấu – bán coin trông hấp dẫn (lý thuyết triển vọng, 52 tuần)", name_en="Prospect-theory value (long unattractive, short attractive; 52 weeks)", hold="mỗi ngày đổi 1/7 danh mục, mỗi phần giữ 1 tuần · Long + Short", hold_en="1/7 rebalanced daily, each held a week · long + short",
         desc="Người chơi nhỏ lẻ hay nhìn lịch sử giá 1 năm của coin để chọn: coin từng có vài cú tăng vọt, ít tuần lỗ nặng trông hấp dẫn nên bị mua đắt. Trong 40 coin lớn (bỏ hợp đồng cổ phiếu, vàng, dầu): mua 8 coin có lịch sử 52 tuần trông XẤU nhất, bán khống 8 coin trông HẤP DẪN nhất (chấm theo công thức tâm lý học \"lý thuyết triển vọng\"), giữ 1 tuần. Nghiên cứu gốc (1.573 coin giao ngay, 2015–2020): nhóm trông xấu hơn nhóm hấp dẫn ~5,9%/tuần (theo vốn hoá), còn ~3,9% sau phí 2% – ở đây trừ đủ phí, trượt và funding.",
         desc_en="Retail traders pick coins from their one-year price history: coins with a few big jumps and few heavy losing weeks look attractive and get overpriced. Among the top 40 coins (stock, gold and oil contracts excluded): long the 8 whose 52-week history looks WORST, short the 8 that look MOST attractive (scored with the prospect-theory formula from psychology), held one week. The source (1,573 spot coins, 2015–2020) found the unattractive group beat the attractive one by ~5.9%/week (value-weighted), ~3.9% after a 2% cost – here full fees, slippage and funding are charged.", src=[SRC["ptv"]],
         warn="Hiệu ứng gốc mạnh nhất ở coin nhỏ, khó bán khống; trên 40 coin lớn có thể yếu hơn nhiều. Chân bán khống là các coin vừa tăng mạnh – dễ dính ép giá.", warn_en="The original effect is strongest in small, hard-to-short coins and may be much weaker in the top 40. The short leg holds recent big winners – squeeze-prone."),
    dict(id="seas20", fn=seas20, name="Coin hay tăng vào thứ này thì mua đúng thứ này (mùa vụ theo thứ, 20 tuần)", name_en="Same-weekday seasonality across coins (20 weeks)", hold="đổi danh mục mỗi ngày · Long + Short", hold_en="rebalanced daily · long + short",
         desc="Mỗi ngày, trong 40 coin lớn (bỏ hợp đồng cổ phiếu, vàng, dầu): xem 20 tuần qua từng coin lời lỗ trung bình bao nhiêu vào đúng THỨ hôm nay; mua 8 coin có trung bình cao nhất, bán khống 8 coin thấp nhất, giữ 1 ngày. Nghiên cứu gốc (151 coin giao ngay, 2016–2019, CHƯA trừ phí) thấy nhóm cao hơn nhóm thấp ~0,31%/ngày – nhưng danh mục đổi gần hết mỗi ngày nên phí ăn phần lớn; ở đây trừ đủ phí, trượt và funding.",
         desc_en="Each day, among the top 40 coins (stock, gold and oil contracts excluded): look at each coin's average return on this same weekday over the past 20 weeks; long the 8 highest, short the 8 lowest, held one day. The source (151 spot coins, 2016–2019, BEFORE costs) found the high group beat the low one by ~0.31%/day – but the book turns over almost fully every day, so costs eat most of it; here full fees, slippage and funding are charged.", src=[SRC["seas"]],
         warn="Bằng chứng gốc yếu (t ≈ 2), mẫu dừng 2019, chưa trừ phí; phí đổi danh mục mỗi ngày rất lớn.", warn_en="Weak original evidence (t ≈ 2), sample ends 2019, before costs; daily turnover is very costly."),
    dict(id="trend1d", fn=trend1d, name="Bám xu hướng khung ngày – chờ hồi về EMA20", name_en="Daily trend – buy the pullback to EMA20", hold="giữ tới khi đóng cửa cắt EMA20 · Long & Short", hold_en="holds until a close through EMA20 · long & short",
         desc="Cách chơi đang được bàn nhiều trên X (Jason gửi 19/12/2026). Trong 30 coin lớn: xu hướng tăng (giá > EMA50 > EMA200, EMA50 đi lên) mà hôm qua giá hồi chạm EMA20 rồi đóng trên → sáng nay Long; xu hướng giảm thì ngược lại. Giữ tới khi giá đóng cửa vượt ngược EMA20 hoặc thủng đáy / đỉnh 10 ngày. Tối đa 5 coin, mỗi coin 20% vốn.",
         desc_en="A setup widely discussed on X. Among the top 30 coins: in an uptrend (price > EMA50 > EMA200, EMA50 rising), if yesterday's low touched EMA20 and closed above it, go long this morning; mirror for downtrends. Hold until a close back through EMA20 or the 10-day low/high. Max 5 coins, 20% each.",
         src=[dict(t="MyBit – vòng 59/59b: các cách chơi Futures đang bàn trên X (research/r59_note.md)", u="#/bot/methods")],
         warn="Vòng 59b: Sharpe 0,77, sụt 39%, đổi EMA30 thì lỗ – yếu và nhạy tham số. Chỉ chạy thử trên sàn thử để xem ngoài giai đoạn đã kiểm có giữ được lời không.", warn_en="Round 59b: Sharpe 0.77, 39% drawdown, loses with EMA30 – weak and parameter-sensitive. Paper only, to see whether it holds out of sample."),
    dict(id="ofw", fn=ofw, name="Mua coin được gom chủ động – bán coin bị xả chủ động (dòng lệnh 1 tuần)", name_en="Order flow, 1 week (long the most taker-bought, short the most taker-sold)", hold="mỗi ngày đổi 1/7 danh mục, mỗi phần giữ 1 tuần · Long + Short", hold_en="1/7 rebalanced daily, each held a week · long + short",
         desc="Trong 40 coin khối lượng lớn nhất: xem tuần qua lệnh MUA chủ động (mua thẳng giá chào) nhiều hay ít hơn lệnh BÁN chủ động ở từng coin. Mua 8 coin được mua chủ động mạnh nhất, bán khống 8 coin bị bán chủ động mạnh nhất, giữ 1 tuần.",
         desc_en="Among the 40 most-traded coins: compare aggressive (market) buying with aggressive selling in each coin over the past week. Long the 8 most aggressively bought, short the 8 most aggressively sold, hold a week.", src=[SRC["of"]]),
    dict(id="ofwo", fn=ofwo, name="Dòng lệnh 1 tuần – phần giá chưa phản ánh", name_en="Order flow, 1 week – the part prices have not reflected", hold="mỗi ngày đổi 1/7 danh mục, mỗi phần giữ 1 tuần · Long + Short", hold_en="1/7 rebalanced daily, each held a week · long + short",
         desc="Như bản dòng lệnh 1 tuần, nhưng trước khi xếp hạng thì bỏ đi phần mua / bán chủ động đã đi kèm giá tăng / giảm cùng ngày. Còn lại là coin được gom mạnh mà giá chưa tăng tương xứng (mua) và coin bị xả mạnh mà giá chưa giảm tương xứng (bán khống).",
         desc_en="Like the 1-week order-flow version, but first strips out the buying / selling that already came with same-day price moves. What is left: coins bought hard without a matching rise (long) and coins sold hard without a matching fall (short).", src=[SRC["of"]]),
    dict(id="altbtc28", fn=altbtc28, name="Altcoin hay BTC: bên nào đang hơn thì theo bên đó (28 ngày)", name_en="Altcoins vs BTC: follow whichever side has been ahead (28 days)", hold="mỗi ngày đổi 1/7 danh mục, mỗi phần giữ 1 tuần · Long + Short", hold_en="1/7 rebalanced daily, each held a week · long + short",
         desc="Rút ra từ nhìn lại tuần 14/12 (đã biết kết quả – chỉ là giả thuyết): tuần đó BTC giảm trong khi phần lớn altcoin tăng, và altcoin hơn BTC ở 5 trong 6 tuần gần nhất. Luật: so rổ 39 coin lớn nhất ngoài BTC với BTC trong 28 ngày qua – rổ altcoin hơn thì mua rổ altcoin và bán khống BTC, BTC hơn thì làm ngược lại; hai bên bằng tiền nhau nên thị trường lên hay xuống không quan trọng, chỉ ăn phần chênh.",
         desc_en="Derived from the look-back at the week of 14 Dec (hindsight – a hypothesis only): BTC fell that week while most altcoins rose, and altcoins beat BTC in 5 of the last 6 weeks. Rule: compare a basket of the 39 largest coins excluding BTC with BTC over the past 28 days – if the basket is ahead, long the basket and short BTC; if BTC is ahead, do the opposite. Both legs are equal in size, so market direction does not matter, only the gap.", src=[SRC["wk3"]]),
    dict(id="dip10f", fn=dip10f, name="Bắt đáy chỉ ở lần giảm ≥ 10% đầu tiên (giữ 1 ngày)", name_en="Buy only the first −10% day (1-day hold)", hold="giữ 1 ngày · chỉ Long", hold_en="holds 1 day · long only",
         desc="Rút ra từ nhìn lại tuần 21/12 (đã biết kết quả – chỉ là giả thuyết): tuần đó bắt đáy sau ngày giảm ≥ 10% lỗ nặng vì vài coin sập rơi nối nhiều ngày liền. Luật: như bản bắt đáy sau ngày giảm ≥ 10%, nhưng chỉ mua khi đó là lần giảm mạnh ĐẦU TIÊN – trong 7 ngày trước đó coin chưa có ngày nào khác giảm ≥ 10%; coin đang rơi nối thì nghỉ. Trong 100 coin lớn nhất, giữ đúng 1 ngày, vốn chia đều, mỗi coin tối đa 20%. Ngưỡng 10% giữ nguyên từ tuần 23/11, 7 ngày đặt trước khi chấm.",
         desc_en="Derived from the look-back at the week of 21 Dec (hindsight – a hypothesis only): buying after a −10% day lost heavily that week because a few collapsing coins kept falling day after day. Rule: same as the buy-after-a-−10%-day version, but only when it is the FIRST big drop – no other −10% day in the 7 days before it; coins already in a run of drops are skipped. Top 100 coins, exactly one day, equal split, max 20% per coin. The 10% threshold is unchanged since 23 Nov; the 7 days were fixed before scoring.", src=[SRC["wk4"]],
         warn="Ý tưởng đến từ việc nhìn lại 1 tuần đã biết kết quả, và lúc thêm đã biết hai tuần gần nhất nghiêng về phía này – chỉ kết quả kiểm lịch sử dài và theo dõi trên giấy từ ngày thêm mới có giá trị.", warn_en="The idea comes from looking back at one known week, and it was added knowing the last two weeks leaned this way – only the long history check and paper-tracking from the day it was added count."),
    dict(id="dip10s", fn=dip10s, name="Short coin đang rơi nối: giảm ≥ 10% lần thứ hai trong 8 ngày (giữ 1 ngày)", name_en="Short coins in a run of drops: second −10% day within 8 days (1-day hold)", hold="giữ 1 ngày · chỉ Short", hold_en="holds 1 day · short only",
         desc="Rút ra từ nhìn lại tuần 21/12 (đã biết kết quả – chỉ là giả thuyết): tuần đó cách lời nhất là bán khống coin vừa giảm ≥ 10% hôm trước, vì vài coin sập rơi nối nhiều ngày. Luật: trong 100 coin lớn nhất, coin nào hôm qua giảm ≥ 10% VÀ trong 7 ngày trước đó đã có ít nhất một ngày khác giảm ≥ 10% thì sáng nay bán khống, giữ đúng 1 ngày; vốn chia đều, mỗi coin tối đa 20%. Lần giảm mạnh đầu tiên thì không đụng. Không có cắt lỗ trong ngày.",
         desc_en="Derived from the look-back at the week of 21 Dec (hindsight – a hypothesis only): the most profitable play that week was shorting coins that had fallen 10% or more the day before, as a few collapsing coins kept falling. Rule: among the 100 largest coins, short any coin that fell 10% or more yesterday AND had at least one other −10% day in the 7 days before that; hold exactly one day; equal split, max 20% per coin. A first big drop is left alone. No intraday stop.", src=[SRC["wk4"]],
         warn="Ý tưởng đến từ việc nhìn lại 1 tuần đã biết kết quả, và lúc thêm đã biết hai tuần gần nhất nghiêng về phía này – chỉ kết quả kiểm lịch sử dài và theo dõi trên giấy từ ngày thêm mới có giá trị.", warn_en="The idea comes from looking back at one known week, and it was added knowing the last two weeks leaned this way – only the long history check and paper-tracking from the day it was added count."),
    dict(id="unl14", fn=unl14, name="Short trước đợt mở khoá token của đội ngũ / quỹ (14 ngày trước → 2 ngày sau), mua BTC đối ứng", name_en="Short ahead of insider token unlocks (14 days before → 2 days after), hedged with BTC",
         hold="giữ 16 ngày quanh ngày mở khoá · Short coin + Long BTC", hold_en="holds 16 days around the unlock · short coin + long BTC",
         desc="Nhiều dự án khoá token của đội ngũ và nhà đầu tư vòng kín rồi trả một cục vào ngày định sẵn – ai cũng biết trước ngày đó sẽ có thêm hàng để bán, nên giá hay yếu dần từ trước. Luật: đợt trả một lần cho đội ngũ / quỹ từ 0,5% tổng cung trở lên → bán khống coin đó từ 14 ngày trước, đóng 2 ngày sau; đồng thời mua BTC bằng đúng số tiền để thị trường chung lên hay xuống không ảnh hưởng. Mỗi coin 10% vốn, không cắt lỗ. Lịch mở khoá lấy từ DefiLlama.",
         desc_en="Many projects lock team and private-investor tokens and release them in one chunk on a scheduled date – everyone knows extra supply is coming, so the price often weakens beforehand. Rule: for a one-off team / investor release of 0.5% of max supply or more, short the coin from 14 days before and cover 2 days after, while buying the same amount of BTC so the overall market direction does not matter. 10% of capital per coin, no stop. Unlock calendar from DefiLlama.", src=[SRC["ul1"], SRC["kr"], SRC["ul3"]],
         warn="Nguồn là 1 bản kiểm chứng cá nhân trên GitHub (chưa bình duyệt) và chính tác giả ghi phần hơn so với ngày thường CHƯA chắc (khoảng tin cậy chứa 0), lệnh điển hình đi ngược 10,6% trước khi về. Lịch mở khoá quá khứ có thể đã được sửa sau. Rà soát độc lập 29/12/2026: bản này gần như lúc nào cũng đang bán khống (86% vốn, 98% số ngày) nên thực chất là cược \"altcoin thua BTC\" – lời 2024–2025, lỗ 2023 và 2026 đúng theo nhịp đó; CHƯA thấy bằng chứng riêng của hiệu ứng mở khoá.",
         warn_en="The source is one individual's GitHub backtest (not peer-reviewed); its author notes the excess over ordinary dates is NOT established (interval includes 0) and the median trade first moves 10.6% against the short. Past unlock schedules may have been edited later. Independent review 29 Dec 2026: this version is short almost all the time (86% of capital, 98% of days), so it is effectively an \"altcoins underperform BTC\" bet – profitable in 2024–2025, losing in 2023 and 2026 in step with that; NO separate evidence of an unlock effect yet."),
    dict(id="unl7", fn=unl7, name="Short 7 ngày trước đợt mở khoá làm lượng token lưu hành tăng ≥ 10%, mua BTC đối ứng", name_en="Short for 7 days into unlocks that add ≥ 10% to unlocked supply, hedged with BTC",
         hold="giữ 7 ngày, đóng đúng ngày mở khoá · Short coin + Long BTC", hold_en="holds 7 days, closes on the unlock day · short coin + long BTC",
         desc="Cùng ý với bản 14 ngày nhưng chỉ chọn đợt THẬT lớn so với lượng đang lưu hành: đợt trả một lần (bất kể cho ai) bằng từ 10% lượng token đã mở khoá trước đó → bán khống coin đó 7 ngày trước, đóng ở lần mở cửa 00:00 UTC đầu tiên sau giờ mở khoá, mua BTC bằng đúng số tiền. Mỗi coin 10% vốn, không cắt lỗ. Ít lệnh (nguồn: khoảng 2 lệnh mỗi tháng).",
         desc_en="Same idea as the 14-day version but only for unlocks that are truly large relative to what already circulates: a one-off release (to anyone) worth 10% or more of the supply unlocked so far → short the coin 7 days before, cover at the first 00:00 UTC open after the unlock, buy the same amount of BTC. 10% of capital per coin, no stop. Few trades (source: about 2 a month).", src=[SRC["ul2"], SRC["kr"]],
         warn="Nguồn là 1 nghiên cứu cá nhân trên GitHub: kết quả trong mẫu, tác giả tự ghi năm 2026 không khác 0 và độ dài 7 ngày được chọn sau khi xem 6 độ dài; bản gốc chạy trên Hyperliquid, ở đây đổi sang Binance. Lịch mở khoá quá khứ có thể đã được sửa sau.",
         warn_en="The source is one individual's GitHub study: in-sample, with 2026 alone not distinguishable from zero and the 7-day window chosen after looking at six; the original trades Hyperliquid, here it is moved to Binance. Past unlock schedules may have been edited later."),
    dict(id="btcmax10", fn=btcmax10, name="BTC: đang ở đỉnh 10 ngày thì giữ thêm 1 ngày", name_en="BTC: hold one more day while at a 10-day high", hold="giữ 1 ngày, xét lại mỗi sáng · chỉ Long", hold_en="holds 1 day, re-checked daily · long only",
         desc="Chỉ BTC. Mỗi sáng 07:00 giờ VN: nếu giá BTC đang là mức cao nhất của 10 ngày gần nhất thì giữ BTC trọn ngày hôm đó, không thì đứng ngoài. Ý: BTC hay đi tiếp khi vừa lập đỉnh ngắn hạn. Bài gốc đo 2015–2022 (xét lại tới 08/2024) và không tính phí – ở đây trừ đủ phí + funding.",
         desc_en="BTC only. Each day at 00:00 UTC: if BTC is at its highest price of the last 10 days, hold BTC for that day, otherwise stay out. Idea: BTC tends to keep going right after a short-term high. The source covers 2015–2022 (revisited to Aug 2024) and ignores fees – here full costs and funding are charged.",
         warn="Nguồn không tính phí, và phần kiểm ngoài mẫu của nguồn dừng ở 08/2024. Cùng họ 'bám xu hướng BTC' với các phương pháp đã chấm (đà 28 ngày, giữ qua đêm ở đỉnh 10 ngày) – những cái đó yếu từ 2025.",
         warn_en="The source ignores fees and its out-of-sample check ends in Aug 2024. Same 'BTC trend' family as methods already scored (28-day momentum, overnight hold at a 10-day high), which have been weak since 2025.", src=[SRC["tmr"], SRC["tmr2"]]),
]

# Ý tưởng có nguồn nhưng CHƯA kiểm được (thiếu dữ liệu) – lượt tìm tự động xem ở đây trước để khỏi trùng, có dữ liệu thì chuyển thành hàm ở trên
QUEUE = [
    dict(name="Đánh ngược tỉ lệ Long/Short của số đông", name_en="Fade the crowd's long/short ratio", why="Dữ liệu tỉ lệ Long/Short 5 phút của Binance chỉ có ~16 tháng; chưa tìm được nghiên cứu độc lập có số liệu sau phí.",
         why_en="Binance long/short ratio data covers only ~16 months; no independent after-cost study found yet.", src=[]),
    dict(name="BTC bám xu hướng trong ngày, chỉ đánh 24 giờ từ sáng thứ Hai giờ châu Á", name_en="BTC intraday trend, only the 24 hours from Monday's Asia open",
         why="Concretum (01/2026): tổ hợp bám xu hướng trong ngày của BTC lời tập trung từ ~19:00 Chủ nhật giờ New York trong 24 giờ (Sharpe cả tổ hợp ≈ 1,6 TRƯỚC phí, 2018–2025). Bài không công bố luật vào/ra của tổ hợp nên chưa viết lại được mà không tự bịa tham số; cần luật gốc hoặc nến phút.",
         why_en="Concretum (Jan 2026): a BTC intraday trend ensemble earns most of its profit in the 24 hours from ~19:00 Sunday New York time (ensemble Sharpe ≈ 1.6 before fees, 2018–2025). The entry/exit rules are not published, so it cannot be rebuilt without inventing parameters; needs the original rules or minute bars.", src=[SRC["mao"]]),
    dict(name="Dòng lệnh đầu mỗi 15 phút báo trước hướng giá 4–12 giờ sau", name_en="Order flow at each quarter-hour predicts the next 4–12 hours",
         why="arXiv 2607.09426 (Binance futures, 2021 → 10/2024): lệch mua/bán trong 10 giây đầu mỗi mốc 15 phút đi cùng hướng giá 4–12 giờ sau (chênh 5–17 bps giữa nhóm cao và thấp). Cần dữ liệu từng lệnh khớp (aggTrades) từng 10 giây – máy chấm chỉ có nến giờ; bài cũng chưa có chiến lược sau phí.",
         why_en="arXiv 2607.09426 (Binance futures, 2021 → Oct 2024): buy/sell imbalance in the first 10 seconds of each quarter-hour lines up with returns 4–12 hours later (5–17 bps interquartile). Needs 10-second trade data (aggTrades) – the lab only has hourly bars; the paper has no after-cost strategy either.", src=[SRC["qh"]]),
    dict(name="Bán khống coin \"họ hàng\" sau khi 1 coin cùng nhóm sập vì tin riêng", name_en="Short the news-peers of a coin hit by an idiosyncratic crash",
         why="Schwenkler & Zheng (top 100 coin, 10/2017 → 11/2020): coin vừa giảm bất thường (phần riêng, không do thị trường) thì các coin hay được báo chí nhắc cùng và niêm yết cùng sàn lại TĂNG lệch trong tuần đó rồi trôi về trong 4+ tuần; bán khống nhóm này + mua BTC, giữ 6–12 tuần: Sharpe 1,2–2,1 SAU phí theo bài. Cần bản đồ coin nào là \"họ hàng\" của coin nào (dựng từ ~200 nghìn bài báo bằng mô hình ngôn ngữ) – máy chấm chưa có; mẫu dừng 2020.",
         why_en="Schwenkler & Zheng (top 100 coins, Oct 2017 → Nov 2020): after a coin suffers an idiosyncratic crash, coins that the news co-mentions with it and that share its exchanges rise abnormally that week, then drift back over 4+ weeks; shorting them against long BTC for 6–12 weeks had Sharpe 1.2–2.1 after fees per the paper. Needs the news-based peer map (built from ~200k articles with a language model) – the lab has none; sample ends 2020.", src=[SRC["np_"]]),    dict(name="Hợp đồng mở & chuỗi lệnh cùng chiều báo trước coin hơn / kém BTC (khung ngày)", name_en="Open interest and trade-run length predict returns net of Bitcoin (daily bars)",
         why="Szemerey & Szulyovszky (12/2026, Binance perpetual): thử 195 thước đo dòng lệnh / thanh khoản / vị thế × 5 khung = 975 phép thử, 178 cái còn đứng sau khi chỉnh thử-nhiều-lần. Trong ngày thì tín hiệu đã nằm sẵn trong giá và nhỏ hơn chênh mua-bán (không ăn được); ở nến ngày không thước đo nào báo trước lợi suất tuyệt đối, chỉ hợp đồng mở và độ dài chuỗi lệnh cùng chiều báo trước lợi suất SO VỚI BTC. Mới đọc được tóm tắt: chưa có chiều, độ lớn, số ngày giữ hay số liệu sau phí → chưa viết được luật mà không tự bịa. Hợp đồng mở đã có trong bộ đệm; chuỗi lệnh cần dữ liệu từng lệnh khớp. Bổ sung 29/12/2026 (bài blog của chính tác giả): tổ hợp 4 thước đo (basis, tỉ lệ khối lượng chờ bán ở giá tốt nhất, chuỗi lệnh bán dài nhất, giá trị hợp đồng mở) đã khử BTC, giữ 15 ngày, 100 mã lớn nhất: Sharpe ngoài mẫu (06/2023 → 11/2026) 1,00 trước phí, 0,80 sau phí 5 bps + funding – tự nó đã dưới cổng 1,0; \"không thước đo nào trong 4 cái có ý nghĩa riêng ở nửa sau\"; bản không khử BTC còn −0,01. Chiều và cách dựng từng thước đo vẫn không công bố; 3 trong 4 cần sổ lệnh / từng lệnh khớp.",
         why_en="Szemerey & Szulyovszky (Dec 2026, Binance perpetuals): 195 order-flow / liquidity / positioning measures × 5 horizons = 975 tests, 178 survive a multiple-testing correction. Intraday the information is already in the price and smaller than the spread; on daily bars nothing predicts outright returns, only open interest and trade-run length predict returns NET OF BTC. Only the abstract was readable: no sign, size, holding period or after-cost numbers, so no rule can be written without inventing one. Open interest is already cached; trade runs need tick data. Added 29 Dec 2026 (the authors' own blog post): a BTC-hedged composite of 4 measures (basis, best-ask share, longest sell run, open-interest notional), 15-day hold, top 100 contracts: out-of-sample (Jun 2023 → Nov 2026) Sharpe 1.00 gross, 0.80 after 5 bp costs + funding – already below the 1.0 gate; \"none of the four signals is significant alone in the second half\"; unhedged it is −0.01. Signs and constructions are still unpublished; 3 of the 4 need order-book / tick data.", src=[SRC["ms"], SRC["msb"]]),
    dict(name="Coin tăng đều từng chút thì còn tăng, coin tăng giật thì đảo chiều (14 ngày)", name_en="Smooth 14-day price paths continue, jumpy ones reverse",
         why="Kim (SSRN, 06/2026; mẫu coin rộng 01/2020 → 04/2026, hồi quy theo tuần): lợi suất ngắn hạn nhìn chung ĐẢO chiều, nhưng nếu được tích từ nhiều bước nhỏ đều đặn (thước đo \"độ liên tục đường giá có trọng số theo hạng\", 14 ngày) thì lại ĐI TIẾP. Tóm tắt không có con số nào, không có công thức của thước đo, chưa trừ phí; bản tin QuantSeeker ghi hiệu ứng mạnh nhất ở NGOÀI nhóm coin lớn nhất – trong khi máy chấm chỉ đánh 40 mã lớn. Toàn văn chưa mở được (đã thử 2 lượt).",
         why_en="Kim (SSRN, Jun 2026; a broad coin sample Jan 2020 → Apr 2026, weekly regressions): short-term returns reverse on average, but continue when they were accumulated through many small steady steps (a 14-day rank-weighted price-path-continuity measure). The abstract gives no numbers, no formula and no costs; QuantSeeker notes the effect is strongest OUTSIDE the largest coins, while the lab trades the top 40. Full text not accessible (tried in 2 rounds).", src=[SRC["ppc"]]),
    dict(name="Hai nhân tố riêng của hợp đồng vĩnh cửu: chênh giá với giao ngay + giá–khối lượng", name_en="Two perpetual-futures factors: basis and price-volume",
         why="Cao, Luo, Cheng & Dong (Journal of Futures Markets, sắp đăng; cùng nhóm có bài PERP3, IREF 112, 10/2026): xếp hạng theo 170 đặc trưng, 63 cái cho lợi suất tổng (giá + funding) có ý nghĩa thống kê, và 2 nhân tố – log basis (giá hợp đồng so với giá giao ngay) và một nhân tố giá–khối lượng – giải thích được cả 63. Mới đọc được tóm tắt: chưa biết cách dựng 2 nhân tố, kỳ đổi danh mục, mức lời, có trừ phí hay không. Basis cần giá giao ngay / premium index – máy chấm chưa tải; các vòng cũ thử premium / basis lệch ở khung ngắn đều không đạt.",
         why_en="Cao, Luo, Cheng & Dong (Journal of Futures Markets, in press; same group's PERP3, IREF 112, Oct 2026): of 170 sorting characteristics, 63 earn significant total returns (price + funding), and two factors – log basis (perp vs spot) and a price-volume factor – explain all 63. Only the abstract was readable: factor construction, rebalancing, return size and cost treatment are unknown. Basis needs spot prices / the premium index, which the lab does not load; earlier short-horizon premium/basis rounds failed.", src=[SRC["apf"]]),
    dict(name="Danh mục trung tính BTC gộp 4 tín hiệu (xu hướng + funding + dòng lệnh + ít biến động), đổi danh mục thật chậm", name_en="BTC-neutral book blending four signals (trend, funding, order flow, low volatility), traded very slowly",
         why="Glenn-So (GitHub, 2026; ~110 hợp đồng Binance, luật đăng ký trước, phí đo từ 50 triệu lệnh khớp + funding thật): Sharpe 1,54 giai đoạn dựng 2020–2024 → 1,07 giai đoạn kiểm 2025–2026 (khoảng 90% từ −0,14 tới 2,26 – chưa khác 0). Tác giả tự ghi: bỏ tín hiệu xu hướng còn 0,54, bỏ funding nhận được còn 0,43, 39% lời kiểm đến từ việc hơi nghiêng Short altcoin so với BTC. Công thức từng tín hiệu nằm trong mã nguồn chưa đọc được → chưa viết lại mà không tự bịa tham số.",
         why_en="Glenn-So (GitHub, 2026; ~110 Binance perps, pre-registered rules, costs measured from 50M trades plus actual funding): Sharpe 1.54 in development 2020–2024 → 1.07 in the 2025–2026 test (90% interval −0.14 to 2.26 – not distinguishable from zero). The author notes: 0.54 without the trend signal, 0.43 without funding income, and 39% of the test return comes from a small short-altcoin tilt against BTC. The signal formulas sit in source files not yet readable, so it cannot be rebuilt without inventing parameters.", src=[SRC["xmq"]]),
]
