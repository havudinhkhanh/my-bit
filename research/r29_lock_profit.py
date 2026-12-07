"""Vòng 29 – Bắt râu sập: lệnh vừa vào mà đã LỜI 2–3% thì chốt / khoá lời luôn có lời hơn không? (Jason 07/12/2026 sau lệnh AZTEC:
"coin short mới vô mà nhảy được 2–3% thì cắt luôn – nhiều khi đỉnh lời rõ ràng 2%, mở lên thì đã thành lỗ").
Dữ liệu như vòng 7/28 (mọi cú sốc từ 01/2025, nến 1 phút, khớp 2 mức chờ), thêm các cách thoát:
  t60 giữ 60 phút · tr150 đuổi lời (≥ +1,5% thì trả lại tối đa 1%) · P200 / P300 chốt cứng +2% / +3% · R200/100, R300/150 đuổi lời chặt hơn
  · RP: đuổi lời tr150 + chốt cứng +2% / +3%. So danh mục thật (tối đa 6 lệnh, dừng ngày 3%) – áp cho cả 2 chiều, hoặc CHỈ lệnh Short (Long giữ tr150).
Thêm: bao nhiêu lệnh từng lời ≥ 2% trong 60 phút đầu rồi kết thúc LỖ (đúng kiểu AZTEC). Chạy: python research/r29_lock_profit.py (qua research.yml)."""
import gzip, json, os, sys
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round7.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import round7 as R7  # noqa: E402
import r28_hook_tradfi as R28  # noqa: E402  (vá R6.load để nhận diện hợp đồng cổ phiếu)

R7.RULES = [("t60", "T", 60), ("tr150", "R", (150, 100)), ("P200", "P", 200), ("P300", "P", 300), ("R200", "R", (200, 100)), ("R300", "R", (300, 150)),
            ("RP200", "RP", (150, 100, 200)), ("RP300", "RP", (150, 100, 300))]
EXS = [k for k, _, _ in R7.RULES]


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
        e["tf"] = R28.TF.get(e["s"], {}).get("tf", False)
    with gzip.open(os.path.join(E.OUT, "round29.json.gz"), "wt") as f:
        json.dump(evs, f, ensure_ascii=False, default=float)
    analyze(evs)


def analyze(evs):
    X = pd.DataFrame(evs).sort_values(["T", "s"], kind="mergesort").reset_index(drop=True)
    X["ts"] = pd.to_datetime(X["T"] * 60, unit="s", utc=True)
    X["vnday"] = (X.ts + pd.Timedelta(hours=7)).dt.strftime("%Y-%m-%d")
    X["half"] = X.ts.dt.year.astype(str) + np.where(X.ts.dt.month <= 6, "H1", "H2")
    DAYS = (X["T"].max() - X["T"].min()) / 1440
    V8 = X.vx >= 8; f6 = X.prior6 == 0; r15s = (X.side > 0) | (X.r15 <= 100); kn = X.r4h > -1000; tf = X.tf.astype(bool)
    CUR = V8 & f6 & r15s & kn

    def run(mask, exL, exS, name, cap=6, dstop=3.0, sz=0.025):
        x = X[mask]; eq = 1.0; peak = 1.0; dd = 0.0; open_ = []; day = None; day0 = 1.0; paused = False; n = 0; tr = []; hv = {}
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
            ex = exL if r.side > 0 else exS; legs = list(r.res.values()); pnl = sum(l[ex] / 1e4 * sz for l in legs)
            open_.append((t + max(l["f"] for l in legs) + 61, pnl, r.half)); n += len(legs); tr += [l[ex] for l in legs]
        for (tc, pnl, hf) in open_:
            eq *= 1 + pnl; peak = max(peak, eq); dd = max(dd, 1 - eq / peak); hv[hf] = hv.get(hf, 1.0) * (1 + pnl)
        a = np.array(tr) if tr else np.zeros(1)
        print(f"{name:<44} {n:>5} lệnh · TB {a.mean():+6.1f} bps · thắng {(a > 0).mean() * 100:4.1f}% · TỔNG {(eq - 1) * 100:+7.1f}% · sụt {dd * 100:5.1f}% · "
              + " ".join(f"{k}:{(v - 1) * 100:+.1f}%" for k, v in sorted(hv.items())))

    print(f"\n{len(X)} cú sốc · {DAYS:.0f} ngày · bộ lọc đang chạy (6 giờ · 15p chỉ Short · dao rơi 10%) · tối đa 6 lệnh · dừng ngày 3%")
    print("\n== Cùng 1 cách thoát cho cả Long & Short")
    for ex in EXS:
        run(CUR, ex, ex, ex)
    print("\n== Long giữ tr150, CHỈ lệnh Short đổi cách thoát")
    for ex in EXS:
        run(CUR, "tr150", ex, f"Short: {ex}")
    print("\n== Như trên + bỏ lọc 6 giờ + bỏ hợp đồng cổ phiếu (phương án vòng 28)")
    M2 = V8 & r15s & kn & ~tf
    for ex in ("tr150", "P200", "P300", "RP200", "RP300"):
        run(M2, "tr150", ex, f"Short: {ex}")
    print("\n== Kiểu AZTEC: lệnh từng lời ≥ 2% trong 60 phút đầu (mfe) rồi kết thúc LỖ – theo từng cách thoát")
    legs = [(r.side, l) for r in X[CUR].itertuples(index=False) for l in (r.res or {}).values()]
    for sd, nm in ((-1, "Short"), (1, "Long")):
        L = [l for s, l in legs if s == sd]; hit = [l for l in L if l["mfe"] >= 200]
        print(f"  {nm}: {len(L)} lệnh, {len(hit)} lệnh từng lời ≥ 2% (mfe) – " + " · ".join(
            f"{ex}: {sum(1 for l in hit if l[ex] < 0)} kết thúc lỗ, TB {np.mean([l[ex] for l in hit]) if hit else 0:+.0f} bps" for ex in EXS))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].endswith(".gz"):
        analyze(json.load(gzip.open(sys.argv[1], "rt")))
    else:
        main()
