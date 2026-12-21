"""ĐỐI CHIẾU bộ lọc "chỉ coin" (research/lab_methods.py::_tradfi) với phân loại CHÍNH THỨC của Binance (exchangeInfo futures USDT).
Rà soát 21/12/2026: danh mục mục tiêu của altbtc28 / hi28 / xmomr / ptv52 có BZ, CL, NATGAS (dầu / khí theo tên mã) → bộ lọc lọt hàng hoá?
In ra: (1) các trường phân loại Binance trả về; (2) mã Binance xếp KHÔNG phải coin mà _tradfi bỏ sót (kèm lý do: số ngày, tỉ trọng khối lượng cuối tuần, biên độ cuối tuần);
(3) mã _tradfi loại nhầm (Binance xếp là coin); (4) mã đã huỷ niêm yết bị _tradfi gắn cờ (không còn trong exchangeInfo – soát bằng mắt).
Dòng (5) + (6) là nguồn của research/data/noncoin.json (danh sách `_NONCOIN` của lab_methods.py) – niêm yết thêm hợp đồng TradFi thì chạy lại và cập nhật tệp đó.
Chỉ đọc, không ghi tệp web. Chạy: python research/tradfi_check.py (qua research.yml; sandbox không tới được Binance)."""
import collections
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "tradfi_check.log")
import events as E  # noqa: E402
import lab as L  # noqa: E402
import lab_methods as LM  # noqa: E402

log = E.log


def main():
    b = E.get("https://www.binance.com/fapi/v1/exchangeInfo"); info = {}
    if b:
        try: info = {s["symbol"]: s for s in json.loads(b).get("symbols", [])}
        except Exception as e: log(f"exchangeInfo lỗi: {e}")  # noqa: BLE001
    log(f"exchangeInfo: {len(info)} mã")
    if not info: return
    keys = [k for k in next(iter(info.values())) if k not in ("filters", "orderTypes", "timeInForce")]; log("trường: " + ", ".join(keys))
    for k in ("contractType", "underlyingType", "status", "quoteAsset"):
        log(f"  {k}: " + str(collections.Counter(str(s.get(k)) for s in info.values()).most_common(12)))
    log("  underlyingSubType: " + str(collections.Counter(str(x) for s in info.values() for x in (s.get("underlyingSubType") or ["–"])).most_common(40)))
    for s in ("BTCUSDT", "BZUSDT", "CLUSDT", "NATGASUSDT", "XAUUSDT", "TSLAUSDT", "SOXLUSDT", "SNXXUSDT", "CRWVUSDT", "MEDIATEKUSDT", "PAXGUSDT"):
        if s in info: log(f"  {s}: " + json.dumps({k: info[s].get(k) for k in keys}, ensure_ascii=False))
        else: log(f"  {s}: KHÔNG có trong exchangeInfo")
    syms = [s for s in E.list_symbols() if s not in L.SKIP]; parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]: v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = L.build(parts); tf = LM._tradfi(D)
    we = D.wd >= 5; ok = np.isfinite(D.C) & np.isfinite(D.O); q = np.where(ok, np.nan_to_num(D.Q), 0.0); a = np.where(ok, np.abs(D.R), np.nan)
    vs = q[we].sum(0) / np.maximum(q.sum(0), 1e-9); n = ok.sum(0)
    with np.errstate(all="ignore"): rr = np.nanmean(a[we], 0) / np.nanmean(a[~we], 0)
    first = np.array([D.dates[np.argmax(ok[:, j])].strftime("%Y-%m-%d") if ok[:, j].any() else "–" for j in range(D.S)])
    q30 = q[-30:].mean(0); best = np.where(np.isfinite(D.rank), D.rank, 9999).min(0)
    def cls(s):
        x = info.get(s)
        if not x: return None
        return f"{x.get('contractType')}|{x.get('underlyingType')}|{','.join(x.get('underlyingSubType') or [])}"
    def noncoin(s):
        x = info.get(s)
        if not x: return None
        return ("TRADIFI" in str(x.get("contractType", "")).upper()) or (str(x.get("underlyingType", "COIN")).upper() not in ("COIN", "INDEX"))
    row = lambda j: f"{D.syms[j]:16s} {cls(D.syms[j])} · từ {first[j]} · {int(n[j])} ngày · KL cuối tuần {vs[j] * 100:.1f}% · biên độ cuối tuần/ngày thường {rr[j]:.2f} · hạng tốt nhất {int(best[j])} · KL 30 ngày {q30[j] / 1e6:.1f} tr"  # noqa: E731
    nc = [j for j in range(D.S) if noncoin(D.syms[j])]
    log(f"\nBinance xếp KHÔNG phải coin: {len(nc)} mã có dữ liệu · _tradfi bắt được {sum(tf[j] for j in nc)}")
    log("(2) BỎ SÓT – Binance: không phải coin, _tradfi: coin:")
    for j in sorted([j for j in nc if not tf[j]], key=lambda j: best[j]): log("  " + row(j))
    log("(3) LOẠI NHẦM – Binance: coin, _tradfi: không phải coin:")
    for j in [j for j in range(D.S) if tf[j] and noncoin(D.syms[j]) is False]: log("  " + row(j))
    log("(4) _tradfi gắn cờ nhưng mã không còn trong exchangeInfo:")
    for j in [j for j in range(D.S) if tf[j] and noncoin(D.syms[j]) is None]: log("  " + row(j))
    log("(5) mọi mã không phải coin theo Binance (để lập danh sách): " + " ".join(sorted(D.syms[j] for j in nc)))
    miss = sorted(s for s in info if noncoin(s) and s not in D.ix and s.endswith("USDT")); log("(6) không phải coin, chưa có dữ liệu trong máy chấm: " + " ".join(miss))


if __name__ == "__main__":
    main()
