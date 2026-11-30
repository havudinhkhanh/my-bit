"""NHÌN LẠI TUẦN – quét dữ liệu 1 tuần theo vài chiều ĐƠN GIẢN (lượt thứ Hai hằng tuần; Jason: "hết 1 tuần, đọc lại tuần đó, tìm cách đánh lời cho tuần đó").
Đây là NHÌN LẠI (đã biết kết quả) → chỉ để gợi GIẢ THUYẾT; giả thuyết nào muốn tính thì phải vào máy chấm (research/lab.py) + theo dõi trên giấy.

Dùng đúng bộ tải, phí + trượt và cách tính lời/lỗ của lab.py (quyết định bằng số liệu tới hết hôm trước, vào giá mở cửa; funding thật khi có).
Mỗi "nhóm" = 1 luật cố định, không tham số dò; in lời/lỗ ròng của tuần cần xem (chiều Long và chiều Short) và CHÍNH nhóm đó ở 8 tuần trước.
Các chiều: thứ trong tuần · khung 6 giờ · coin lớn / vừa / nhỏ · sau cú tăng / giảm mạnh hôm trước · theo funding hôm trước · mạnh / yếu 14 ngày · theo ngày BTC hôm trước.
Chạy: python research/week_scan.py [--synthetic] [YYYY-MM-DD = thứ Hai đầu tuần cần xem, mặc định tuần vừa xong]"""
import datetime as dt
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
SYN = "--synthetic" in sys.argv
_arg = [a for a in sys.argv[1:] if not a.startswith("--")]
_today = dt.datetime.now(dt.timezone.utc).date()
WK = dt.date.fromisoformat(_arg[0]) if _arg else _today - dt.timedelta(days=_today.weekday() + 7)
os.environ.setdefault("RS_LOG", "week_scan.log")
os.environ.setdefault("LAB_START", (pd.Timestamp(WK) - pd.DateOffset(months=5)).strftime("%Y-%m"))      # 8 tuần trước + 30 ngày khối lượng + 14 ngày đà
import events as E  # noqa: E402
import lab as L  # noqa: E402

log = E.log
NPREV = 8


def load():
    if SYN: return L.synthetic()
    syms = [s for s in E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]: v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        log(f"  {m}: {len(p[0])} mã{'' if p[4] else ' (tệp ngày)'}"); parts.append(p)
    D = L.build(parts)
    try: L.fill_funding(D)      # tháng đang chạy: funding lấy từ OKX (như lab.py)
    except Exception as e: log(f"bù funding OKX lỗi: {e}")  # noqa: BLE001
    return D


def _eq(mask, cap=0.2):
    """Chia đều 1× vốn cho các mã trong mask (mỗi mã tối đa `cap`) – ngày không có mã nào thì đứng ngoài."""
    n = mask.sum(1, keepdims=True); return np.where(mask, np.minimum(1.0 / np.maximum(n, 1), cap), 0.0)


def groups(D):
    """{tên nhóm: W[ngày, mã]} – mọi W[d] chỉ dùng số liệu tới hết ngày d−1 (shift(1)) hoặc lịch."""
    C = pd.DataFrame(D.C); r1 = (C.shift(1) / C.shift(2) - 1).values; m14 = (C.shift(1) / C.shift(15) - 1).values
    f1 = pd.DataFrame(D.F).shift(1).values; U10 = D.rank < 10; U40 = D.rank < 40; U100 = D.rank < 100; G = {}
    B10 = _eq(U10); wdn = ("T2", "T3", "T4", "T5", "T6", "T7", "CN")
    for k in range(7): G[f"Thứ: rổ 10 coin lớn – chỉ {wdn[k]}"] = B10 * (D.wd == k)[:, None]
    G["Cỡ coin: 10 mã lớn nhất"] = B10
    G["Cỡ coin: hạng 11–40"] = _eq(U40 & ~U10, 0.05)
    G["Cỡ coin: hạng 41–100"] = _eq(U100 & ~U40, 0.03)
    G["Sau cú TĂNG ≥ 10% hôm trước (100 mã lớn)"] = _eq(U100 & (r1 >= 0.10))
    G["Sau cú GIẢM ≥ 10% hôm trước (100 mã lớn)"] = _eq(U100 & (r1 <= -0.10))
    G["Sau cú TĂNG ≥ 20% hôm trước (100 mã lớn)"] = _eq(U100 & (r1 >= 0.20))
    with np.errstate(all="ignore"):
        q_hi = np.nanquantile(np.where(U40, m14, np.nan), 0.8, axis=1, keepdims=True); q_lo = np.nanquantile(np.where(U40, m14, np.nan), 0.2, axis=1, keepdims=True)
    G["Đà 14 ngày: nhóm MẠNH nhất (1/5 của 40 mã lớn)"] = _eq(U40 & (m14 >= q_hi))
    G["Đà 14 ngày: nhóm YẾU nhất (1/5 của 40 mã lớn)"] = _eq(U40 & (m14 <= q_lo))
    G["Funding hôm trước ÂM (100 mã lớn)"] = _eq(U100 & (f1 < 0))
    G["Funding hôm trước ≥ 0,05%/ngày (100 mã lớn)"] = _eq(U100 & (f1 >= 0.0005))
    b = D.ix["BTCUSDT"]; br = r1[:, b]
    G["Rổ 10 coin lớn – hôm trước BTC GIẢM ≥ 2%"] = B10 * (br <= -0.02)[:, None]
    G["Rổ 10 coin lớn – hôm trước BTC TĂNG ≥ 2%"] = B10 * (br >= 0.02)[:, None]
    G["Rổ 10 coin lớn – hôm trước BTC đi ngang (|Δ| < 2%)"] = B10 * (np.abs(br) < 0.02)[:, None]
    return G


def blocks6(D):
    """Khung 6 giờ (UTC 0–6 / 6–12 / 12–18 / 18–24 = giờ VN 7–13 / 13–19 / 19–1 / 1–7): Long rổ 10 coin lớn chỉ trong khung đó mỗi ngày, vào giá mở khung, ra giá mở khung kế.
    → {tên: (lời Long theo ngày, lời Short theo ngày)} đã trừ phí 2 chiều mỗi ngày."""
    nb = D.nd * 4; O = D.O6.astype(float); nxt = np.vstack([O[1:], D.C6[-1:].astype(float)]); nxt = np.where(np.isnan(nxt), D.C6, nxt)
    R6 = np.nan_to_num(nxt / O - 1, nan=0.0, posinf=0.0, neginf=0.0); B = _eq(D.rank < 10); out = {}
    vn = ("07–13h", "13–19h", "19–01h", "01–07h")
    for k in range(4):
        g = (B * R6[k:nb:4]).sum(1); c = (B * 2 * D.cost).sum(1)
        out[f"Khung giờ VN {vn[k]}: rổ 10 coin lớn"] = (g - c, -g - c)
    return out


def main():
    D = load(); nd = D.nd; dates = D.dates
    d0 = int(np.searchsorted(dates.values, np.datetime64(WK))); have = min(7, nd - d0)
    log(f"NHÌN LẠI TUẦN {WK} → {WK + dt.timedelta(days=6)} (UTC) · dữ liệu {dates[0].date()} → {dates[nd - 1].date()} · {D.S} mã · funding tới {dates[max(D.fund_until, 0)].date()}")
    if have < 7: log(f"⚠️ tuần này mới có {max(have, 0)}/7 ngày dữ liệu – số của tuần là tạm tính")
    if have <= 0: log("chưa có dữ liệu của tuần – dừng"); return
    wks = [(d0 - 7 * k, 7 if k else have) for k in range(NPREV, -1, -1)]      # cũ → mới; cuối = tuần cần xem
    wsum = lambda x: [float((1 + x[a:a + n]).prod() - 1) * 100 if a >= 0 else np.nan for a, n in wks]  # noqa: E731
    rows = []
    for name, W in groups(D).items():
        W = np.where(np.isfinite(D.O), W, 0.0); act = (np.abs(W).sum(1) > 0)
        for side, sg in (("Long", 1), ("Short", -1)):
            g, c, f, _, _ = L.pnl(D, sg * W); rows.append((name, side, wsum(g - c + f), int(act[d0:d0 + have].sum())))
    for name, (lo, sh) in blocks6(D).items():
        rows.append((name, "Long", wsum(lo), have)); rows.append((name, "Short", wsum(sh), have))
    # bối cảnh
    b = D.ix["BTCUSDT"]; bw = wsum(D.R[:, b]); B10 = wsum((_eq(D.rank < 10) * D.R).sum(1)); B40 = wsum((_eq((D.rank < 40) & ~(D.rank < 10), 0.05) * D.R).sum(1))
    log("\nBỐI CẢNH (mua rồi giữ, chưa phí) – 8 tuần trước → tuần này:")
    for nm, x in (("BTC", bw), ("Rổ 10 coin lớn", B10), ("Rổ hạng 11–40", B40)): log(f"  {nm:16s} " + " ".join(f"{v:+6.1f}" for v in x))
    log("  từng ngày trong tuần (BTC %, rổ 10 %): " + " · ".join(f"{dates[d].strftime('%d/%m')} {D.R[d, b] * 100:+.1f}/{(_eq(D.rank < 10)[d] * D.R[d]).sum() * 100:+.1f}" for d in range(d0, d0 + have)))
    mv = np.where(D.rank[d0] < 100, np.nan_to_num(np.prod(1 + D.R[d0:d0 + have], 0) - 1), np.nan); o = np.argsort(mv)
    o = o[np.isfinite(mv[o])]
    log("  tăng mạnh nhất tuần (100 mã lớn): " + ", ".join(f"{D.syms[j][:-4]} {mv[j] * 100:+.0f}%" for j in o[::-1][:8]))
    log("  giảm mạnh nhất tuần (100 mã lớn): " + ", ".join(f"{D.syms[j][:-4]} {mv[j] * 100:+.0f}%" for j in o[:8]))
    log(f"  số mã tăng / giảm trong 100 mã lớn: {(mv[np.isfinite(mv)] > 0).sum()} / {(mv[np.isfinite(mv)] < 0).sum()} · trung vị {np.nanmedian(mv) * 100:+.1f}%")
    # bảng
    rows.sort(key=lambda r: -r[2][-1])
    log(f"\nMỌI NHÓM, xếp theo lời/lỗ ròng tuần {WK} (% vốn, 1× vốn, đã trừ phí + trượt + funding). Cột: tuần này | TB 8 tuần trước | số tuần dương/8 | 8 tuần trước (cũ → mới) | số ngày có lệnh")
    for name, side, x, na in rows:
        p = np.array(x[:-1]); ok = np.isfinite(p)
        log(f"{x[-1]:+7.2f} | {np.nanmean(p) if ok.any() else 0:+6.2f} | {int((p[ok] > 0).sum())}/{int(ok.sum())} | " + " ".join(f"{v:+6.1f}" for v in p) + f" | {na} ngày | {side:5s} · {name}")
    log("\nLỜI RÕ NHẤT TUẦN NÀY mà 8 tuần trước CŨNG dương (TB > 0 và ≥ 5/8 tuần dương) – ứng viên giả thuyết, CHƯA phải bằng chứng:")
    n = 0
    for name, side, x, na in rows:
        p = np.array(x[:-1]); ok = np.isfinite(p)
        if x[-1] > 0 and ok.sum() >= 6 and np.nanmean(p) > 0 and (p[ok] > 0).sum() >= 5: log(f"  {x[-1]:+6.2f}% tuần này · TB trước {np.nanmean(p):+.2f}% · {int((p[ok] > 0).sum())}/{int(ok.sum())} · {side} · {name}"); n += 1
    if not n: log("  (không nhóm nào)")
    log("\nLưu ý: ~50 nhóm × 9 tuần – riêng may rủi cũng cho vài nhóm '5/8 tuần dương'. Chỉ nhóm nào qua máy chấm (lịch sử từ 2023 + theo dõi trên giấy) mới được tính.")


if __name__ == "__main__":
    main()
