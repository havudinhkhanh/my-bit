"""NHÌN LẠI TUẦN – phần BÓC CHI TIẾT (đi kèm research/week_scan.py; lượt thứ Hai hằng tuần).
week_scan.py cho biết NHÓM nào lời / lỗ trong tuần; tệp này trả lời 3 câu tiếp theo, vẫn chỉ là NHÌN LẠI (đã biết kết quả – không phải bằng chứng):
  A. Từng phương pháp ứng viên của máy chấm (research/lab_methods.py) lời / lỗ TỪNG NGÀY trong tuần đó – site/lab.json chỉ ghi tuần đủ 7 ngày nên sáng thứ Hai chưa có.
  B. Các nhóm lời / lỗ nhất của week_scan.py là do COIN NÀO, ngày nào (1 coin tăng vài trăm % hay cả nhóm cùng chạy?) – kèm cờ hợp đồng cổ phiếu / hàng hoá.
  C. Giá mở / đóng từng ngày của các mã chạy mạnh nhất tuần – để soát bằng mắt: cú ép giá thật hay dữ liệu lạ (mã huỷ rồi niêm yết lại, đổi mệnh giá).
Dùng đúng bộ tải + cách tính lời/lỗ của lab.py (toàn bộ lịch sử từ 2023 vì nhiều phương pháp cần chỉ báo dài). Không đổi gì trong máy chấm, không ghi tệp web.
Chạy: python research/week_detail.py [--synthetic] [YYYY-MM-DD = thứ Hai đầu tuần cần xem, mặc định tuần vừa xong]"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "week_detail.log")
import events as E  # noqa: E402
import lab as L  # noqa: E402  (nạp trước week_scan để giữ LAB_START mặc định = toàn bộ lịch sử)
import lab_methods as LM  # noqa: E402
import week_scan as WS  # noqa: E402

log = E.log
SYN = WS.SYN; WK = WS.WK


def load():
    if SYN: return L.extend(L.synthetic())
    syms = [s for s in E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]: v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = L.extend(L.build(parts))
    try: L.fill_funding(D)
    except Exception as e: log(f"bù funding OKX lỗi: {e}")  # noqa: BLE001
    return D


def main():
    D = load(); NR = D.nreal; dates = D.dates
    d0 = int(np.searchsorted(dates.values, np.datetime64(WK))); have = min(7, NR - d0)
    log(f"BÓC CHI TIẾT TUẦN {WK} (UTC) · dữ liệu tới {dates[NR - 1].date()} · {have}/7 ngày" + (" – TẠM TÍNH" if have < 7 else ""))
    if have <= 0: log("chưa có dữ liệu của tuần – dừng"); return
    dd = range(d0, d0 + have); hdr = " ".join(f"{dates[d].strftime('%d/%m'):>7s}" for d in dd)
    tf = LM._tradfi(D); nm = lambda j: D.syms[j][:-4] + ("*" if tf[j] else "")  # noqa: E731

    # ---- A. từng phương pháp của máy chấm
    log(f"\nA. TỪNG PHƯƠNG PHÁP ỨNG VIÊN – lời/lỗ ròng % vốn (đã trừ phí + trượt + funding). Cột: cả tuần | 7 ngày TRƯỚC đó | {hdr} | id")
    rows = []
    for M in LM.METHODS:
        try:
            o = M["fn"](D); net = np.asarray(o["g"], float) - np.asarray(o["c"], float) + np.asarray(o["f"], float); end = min(o.get("end", NR), NR)
            x = np.where(np.arange(len(net)) < end, net, np.nan)
            rows.append((float(np.nanprod(1 + x[d0:d0 + have]) - 1) * 100, float(np.nanprod(1 + x[d0 - 7:d0]) - 1) * 100, x[d0:d0 + have] * 100, M["id"], M["name"]))
        except Exception as e:  # noqa: BLE001
            log(f"  LỖI {M['id']}: {e}")
    for w, p, x, i, n in sorted(rows, key=lambda r: -r[0]):
        log(f"{w:+7.2f} | {p:+7.2f} | " + " ".join(f"{v:+7.2f}" if np.isfinite(v) else "      –" for v in x) + f" | {i:9s} {n}")

    # ---- B. nhóm của week_scan: coin nào đóng góp
    G = WS.groups(D)
    pick = [k for k in G if any(t in k for t in ("GIẢM ≥ 10%", "TĂNG ≥ 10%", "TĂNG ≥ 20%", "Funding hôm trước ÂM", "hạng 11–40", "MẠNH nhất", "YẾU nhất"))]
    log("\nB. NHÓM CỦA week_scan – đóng góp GỘP theo coin (tỉ trọng × lời mở cửa → mở cửa hôm sau, % vốn, chiều Long, chưa phí). Dấu * = hợp đồng cổ phiếu / hàng hoá.")
    for k in pick:
        W = np.where(np.isfinite(D.O), G[k], 0.0)[d0:d0 + have]; C = W * D.R[d0:d0 + have]; tot = C.sum(0); o = np.argsort(-np.abs(tot))[:8]
        log(f"  {k}: tổng gộp {C.sum() * 100:+.1f}% · theo ngày " + " ".join(f"{v * 100:+.1f}" for v in C.sum(1)) + f" · số mã mỗi ngày {' '.join(str(int((W[i] != 0).sum())) for i in range(have))}")
        log("     " + ", ".join(f"{nm(j)} {tot[j] * 100:+.1f}" for j in o if tot[j] != 0))
        a = int(np.argmax(np.abs(C).max(1))); j = int(np.argmax(np.abs(C[a])))
        log(f"     ô lớn nhất: {nm(j)} ngày {dates[d0 + a].strftime('%d/%m')} – tỉ trọng {W[a, j] * 100:.1f}% × {D.R[d0 + a, j] * 100:+.1f}% = {C[a, j] * 100:+.1f}% vốn; bỏ riêng mã này cả tuần: {(C.sum() - tot[j]) * 100:+.1f}%")

    # ---- C. giá từng ngày của mã chạy mạnh nhất (100 mã lớn đầu tuần)
    mv = np.where(D.rank[d0] < 100, np.nan_to_num(np.prod(1 + D.R[d0:d0 + have], 0) - 1), np.nan); o = np.argsort(mv); o = o[np.isfinite(mv[o])]
    log(f"\nC. GIÁ MỞ → ĐÓNG TỪNG NGÀY (3 ngày trước tuần + tuần) của 5 mã tăng / 3 mã giảm mạnh nhất trong 100 mã lớn. Cột: {' '.join(dates[d].strftime('%d/%m') for d in range(d0 - 3, d0 + have))}")
    for j in list(o[::-1][:5]) + list(o[:3]):
        log(f"  {nm(j):10s} hạng {int(D.rank[d0, j]):3d} · tuần {mv[j] * 100:+.0f}% · " + " | ".join(f"{D.O[d, j]:.5g}→{D.C[d, j]:.5g}" for d in range(d0 - 3, d0 + have)))
        log(f"  {'':10s} khối lượng (triệu USD): " + " ".join(f"{D.Q[d, j] / 1e6:.0f}" for d in range(d0 - 3, d0 + have)) + " · funding ngày (%): " + " ".join(f"{D.F[d, j] * 100:+.2f}" if np.isfinite(D.F[d, j]) else "–" for d in range(d0 - 3, d0 + have)))
    b = D.ix["BTCUSDT"]
    log("\n  BTC từng ngày 14 ngày gần nhất (%): " + " ".join(f"{dates[d].strftime('%d/%m')} {D.R[d, b] * 100:+.1f}" for d in range(NR - 14, NR)))
    log("\nLưu ý: đây là NHÌN LẠI – chỉ để hiểu tuần đó và gợi giả thuyết; giả thuyết nào muốn tính phải vào máy chấm (lịch sử từ 2023 + theo dõi trên giấy).")


if __name__ == "__main__":
    main()
