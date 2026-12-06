"""Vòng 28 – Bắt râu sập: (1) bỏ hợp đồng cổ phiếu / hàng hoá (Binance niêm yết từ 2026) có lời hơn không, (2) bỏ lọc "cú sốc khác trong 6 giờ",
(3) gần đây (từng tháng) bot vào bao nhiêu lệnh, lời/lỗ ra sao. Dữ liệu = vòng 7 (mọi cú sốc từ 01/2025, nến 1 phút, khớp 2 mức chờ) chạy lại tới hôm nay.
Nhận diện hợp đồng cổ phiếu bằng đặc tính cố định của mã (giống research/lab_methods.py::_tradfi): thị trường gốc đóng cuối tuần nên khối lượng
thứ Bảy–Chủ nhật < 12% tổng và biên độ cuối tuần < 45% ngày thường. Chạy: python research/r28_hook_tradfi.py (qua research.yml)."""
import gzip, json, os, sys, threading
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round7.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import round6 as R6  # noqa: E402
import round7 as R7  # noqa: E402

TF = {}; LK = threading.Lock(); _load = R6.load


def load_tf(s):
    d = _load(s)
    if d is not None and len(d) > 3000:
        m = d.index.values.astype(np.int64); wd = ((m // 1440) + 3) % 7; we = wd >= 5
        qv = d.qv.fillna(0).values; c = d.c.ffill().values; r = np.abs(np.diff(np.log(c), prepend=np.log(c[0]))); ok = d.c.notna().values
        vs = qv[we].sum() / max(qv.sum(), 1e-9)
        with np.errstate(all="ignore"):
            rr = np.nanmean(np.where(ok & we, r, np.nan)) / np.nanmean(np.where(ok & ~we, r, np.nan))
        days = len(np.unique(m // 1440))
        with LK:
            TF[s] = dict(vs=round(float(vs), 3), rr=round(float(rr), 3) if np.isfinite(rr) else None, days=int(days),
                         tf=bool(days >= 28 and vs < 0.12 and np.isfinite(rr) and rr < 0.45))
    return d


R6.load = load_tf


def main():
    import concurrent.futures as cf, time
    t00 = time.time(); syms = E.list_symbols(); E.log(f"{len(syms)} mã")
    evs = []
    with cf.ThreadPoolExecutor(32) as ex:
        for k, out in enumerate(ex.map(R7.process, syms)):
            evs += out
            if k % 100 == 0:
                E.log(f"  … {k}/{len(syms)} mã, {len(evs)} cú sốc, {time.time() - t00:.0f}s")
    for e in evs:
        e["tf"] = TF.get(e["s"], {}).get("tf", False)
    with gzip.open(os.path.join(E.OUT, "round28.json.gz"), "wt") as f:
        json.dump(evs, f, ensure_ascii=False, default=float)
    json.dump(TF, open(os.path.join(E.OUT, "r28_tf.json"), "w"))
    tfl = sorted(s for s, v in TF.items() if v["tf"])
    print(f"Hợp đồng cổ phiếu / hàng hoá nhận diện được ({len(tfl)}): " + " ".join(s.replace("USDT", "") for s in tfl))
    analyze(evs)


def analyze(evs, EX="tr150"):
    E_ = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    E_["ts"] = pd.to_datetime(E_["T"] * 60, unit="s", utc=True)
    E_["vnday"] = (E_.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d")
    E_["half"] = E_.ts.dt.year.astype(str) + np.where(E_.ts.dt.month <= 6, "H1", "H2")
    E_["mon"] = (E_.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m")
    DAYS = (E_["T"].max() - E_["T"].min()) / 1440

    def run(mask, cap=6, dstop=3.0, name="", sz=0.025, by="half"):
        x = E_[mask]; eq = 1.0; peak = 1.0; dd = 0.0; open_ = []; day = None; day0 = 1.0; paused = False; n = 0; tr = []; hv = {}; hn = {}
        for r in x.itertuples(index=False):
            t = r.T; still = []
            for (tc, pnl, hf) in sorted(open_):
                if tc <= t:
                    eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
                else:
                    still.append((tc, pnl, hf))
            open_ = still
            if r.vnday != day:
                day = r.vnday; day0 = eq; paused = False
            if not paused and (eq / day0 - 1) * 100 <= -dstop:
                paused = True
            if paused or len(open_) >= cap or not r.res:
                continue
            legs = list(r.res.values()); pnl = sum(l[EX] / 1e4 * sz for l in legs); g = getattr(r, by)
            tc = t + max(l["f"] for l in legs) + 61
            open_.append((tc, pnl, g)); n += len(legs); tr += [l[EX] for l in legs]; hn[g] = hn.get(g, 0) + len(legs)
        for (tc, pnl, hf) in open_:
            eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
        a = np.array(tr) if tr else np.zeros(1)
        print(f"{name:<52} {n:>5} lệnh ({n / DAYS:.1f}/ngày) · TB {a.mean():+6.1f} bps · thắng {(a > 0).mean() * 100:4.1f}% · TỔNG {(eq - 1) * 100:+7.1f}% · sụt {dd * 100:5.1f}% · "
              + " ".join(f"{k}:{(v - 1) * 100:+.1f}%({hn.get(k, 0)})" for k, v in sorted(hv.items())))
        return eq

    V8 = E_.vx >= 8; f6 = E_.prior6 == 0; r15s = (E_.side > 0) | (E_.r15 <= 100); kn = E_.r4h > -1000; tf = E_.tf.astype(bool)
    CUR = V8 & f6 & r15s & kn
    print(f"\n{len(E_)} cú sốc · {DAYS:.0f} ngày · thoát {EX} · tối đa 6 lệnh cùng lúc · dừng ngày khi lỗ 3% · cú sốc ở hợp đồng cổ phiếu: {int(tf.sum())}")
    print("\n== Danh mục thật, theo nửa năm (số trong ngoặc = số lệnh)")
    for m, nm in ((CUR, "Đang chạy (6 giờ · 15p chỉ Short · dao rơi 10%)"), (CUR & ~tf, "Đang chạy, BỎ hợp đồng cổ phiếu"),
                  (V8 & r15s & kn, "Bỏ lọc 6 giờ"), (V8 & r15s & kn & ~tf, "Bỏ lọc 6 giờ + BỎ hợp đồng cổ phiếu"),
                  (CUR & tf, "(chỉ hợp đồng cổ phiếu, để xem riêng)")):
        run(m, name=nm)
    print("\n== Theo tháng (giờ VN) – 'dạo này' ra sao")
    for m, nm in ((CUR, "Đang chạy"), (CUR & ~tf, "Đang chạy, bỏ cổ phiếu"), (V8 & r15s & kn, "Bỏ lọc 6 giờ"), (V8 & r15s & kn & ~tf, "Bỏ 6 giờ + bỏ cổ phiếu")):
        run(m, name=nm, by="mon")
    print("\n== Từng lệnh ở hợp đồng cổ phiếu (bộ lọc đang chạy), TB bps theo tháng & chiều")
    x = E_[CUR & tf & E_.res.map(bool)].copy(); x["b"] = x.res.map(lambda r: np.mean([l[EX] for l in r.values()]))
    if len(x):
        print(x.groupby(["mon", "side"]).b.agg(["count", "mean", "min"]).round(0).to_string())
        print("Tệ nhất:", ", ".join(f"{r.s.replace('USDT', '')} {r.vnday} {'L' if r.side > 0 else 'S'} {r.b:+.0f}" for r in x.nsmallest(12, "b").itertuples()))
    y = E_[CUR & ~tf & E_.res.map(bool)].copy(); y["b"] = y.res.map(lambda r: np.mean([l[EX] for l in r.values()]))
    print("Coin (không cổ phiếu) tệ nhất 60 ngày qua:", ", ".join(f"{r.s.replace('USDT', '')} {r.vnday} {'L' if r.side > 0 else 'S'} {r.b:+.0f}"
          for r in y[y["T"] > y["T"].max() - 60 * 1440].nsmallest(10, "b").itertuples()))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].endswith(".gz"):
        analyze(json.load(gzip.open(sys.argv[1], "rt")))
    else:
        main()
