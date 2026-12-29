"""Vòng 60 – Jason (29/12/2026): "bắt râu sập: phân tích từng 15 giây từ 0 giây tới hết 2 giờ, mỗi 15 giây giả sử ra – data từ 2023 tới giờ – xem ra lúc nào lời nhất".
Dữ liệu: MỌI cú sốc qua đúng bộ lọc bot đang chạy (≥ 300 bps / 1 phút, z ≥ 4, khối lượng ≥ 8×, không cú sốc khác 6 giờ, …), 01/2023 → hôm qua, mọi mã futures USDT
(kể cả mã đã huỷ niêm yết). Giá theo TỪNG GIAO DỊCH THẬT (aggTrades), không dùng nến.
  bước 1  events : 2023 dựng mới + vòng 25 (01/2024 → 25/11/2026) + phần sau đó  → research_out/r60_ev.json.gz
  bước 2  shard  : mỗi cú sốc lưu
      P    = giá ở lưới 15 giây kể từ lúc nến sốc đóng (0 → 4 giờ), đã đổi theo chiều lệnh, bps so với giá đóng nến sốc → bảng VÀO lúc nào × RA lúc nào
      chân = lệnh mua ngay (2 giây sau) và lệnh chờ ở 0,5 / 0,75 / 1 / 1,25 / 1,5 / 2 lần cú sốc (chờ 8 phút, khớp khi giá đi XUYÊN mức):
             ex[k]  = lời gộp nếu ra bằng lệnh thị trường ở giây thứ 15·k kể từ lúc khớp (+1 giây trễ), k = 1…480 (2 giờ)
             fa/ad  = lời / lỗ sâu nhất trong từng khung 15 giây (để thử chốt lời, cắt lỗ, đuổi lời)
             mc     = lời theo giá đóng từng phút (bot xét đuổi lời theo giá này)
      funding = các lần chốt funding trong 4 giờ sau đó
Chạy: python research/round60.py events | shard i n   (workflow tick.yml)"""
import concurrent.futures as cf
import csv
import gzip
import io
import json
import os
import sys
import time
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "round60.log")
os.environ.setdefault("RS_NOCACHE", "1")

import numpy as np  # noqa: E402

OUT = "research_out"
EVF = os.path.join(OUT, "r60_ev.json.gz")
STEP, NG, NX = 15000, 961, 480
DS = (0.5, 0.75, 1.0, 1.25, 1.5, 2.0)
WAIT = 8 * 60000
LAT_IN, LAT_OUT = 2000, 1000


def ok(e):
    return e["R"] >= 300 and e["z"] >= 4 and (e["vx"] or 0) >= 8 and e["prior6"] == 0 and e["r4h"] > -1000 and (e["side"] > 0 or e["r15"] <= 100)


def build():
    import datetime as dt
    import events as E
    import round6 as R6
    import round20 as R20
    import round22 as R22
    R20.RULES = []; R22.new_methods = lambda *a, **k: []
    days0 = list(R6.DAYS); syms = E.list_symbols(); lim = int(os.environ.get("R60_LIMIT", "0"))
    if lim:
        syms = syms[:: max(1, len(syms) // lim)]

    def detect(months, days):
        R6.MONTHS, R6.DAYS = months, days; ev = []; t0 = time.time()
        with cf.ThreadPoolExecutor(24) as ex:
            for k, (a, _) in enumerate(ex.map(R22.process_both, syms)):
                ev += a
                if k % 100 == 0:
                    E.log(f"  … {(months or ["ngày"])[0]} {k}/{len(syms)} mã · {len(ev)} cú sốc · {time.time() - t0:.0f}s")
        return ev
    old = json.load(gzip.open(os.path.join(HERE, "data", "round25_ev.json.gz"), "rt")); tmax = max(e["T"] for e in old)
    y23 = [f"2023-{m:02d}" for m in range(1, 13)]
    a = detect(["2022-12"] + y23, []); t23 = int(dt.datetime(2023, 1, 1, tzinfo=dt.timezone.utc).timestamp() // 60)
    a = [e for e in a if e["T"] >= t23]
    last = time.strftime("%Y-%m", time.gmtime(tmax * 60)); cur = E.TODAY.strftime("%Y-%m")
    b = detect([m for m in R6.months_from(last)], days0) if last < cur else detect([], days0)
    b = [e for e in b if e["T"] > tmax]
    L = [e for e in a + old + b if ok(e)]
    if lim:
        L = [e for e in L if e["s"] in set(syms)]
    seen = set(); X = []
    for e in sorted(L, key=lambda e: (e["T"], e["s"])):
        if (e["s"], e["T"]) not in seen:
            seen.add((e["s"], e["T"])); X.append([e["s"], e["T"], e["side"], e["R"], e["z"], e["vx"], e["r15"], e["r4h"]])
    E.log(f"cú sốc qua lọc: {len(X)} (2023 {sum(ok(e) for e in a)} · vòng 25 {sum(ok(e) for e in old)} · sau {last} {sum(ok(e) for e in b)}) · {len({x[0] for x in X})} mã")
    with gzip.open(EVF, "wt") as f:
        json.dump(X, f)


# ---------------------------------------------------------------- 1 cú sốc trên chuỗi giao dịch thật
def one(tt, pp, T, side):
    """tt (ms), pp: giao dịch từ T−10 phút tới T+1+242 phút. → (dict cú sốc, [chân]) hoặc None"""
    t0 = (T + 1) * 60000
    i0 = int(np.searchsorted(tt, t0)); i1 = int(np.searchsorted(tt, t0 - 60000))
    if i0 < 1 or i1 < 1 or i0 >= len(tt):
        return None
    c0, cp = pp[i0 - 1], pp[i1 - 1]; mv = abs(c0 / cp - 1); n = len(tt)
    at = lambda t: pp[np.minimum(np.searchsorted(tt, t), n - 1)]  # noqa: E731
    b = lambda p, e: side * (p / e - 1) * 1e4  # noqa: E731
    P = b(at(t0 + np.arange(NG) * STEP + LAT_OUT), c0)
    legs = []
    for D in (0.0,) + DS:
        k0 = int(np.searchsorted(tt, t0 + LAT_IN))
        if k0 >= n:
            break
        if D == 0:
            k, pin, tk = k0, pp[k0], 1
        else:
            L = c0 * (1 - side * D * mv); ke = int(np.searchsorted(tt, t0 + WAIT)); h = np.flatnonzero(side * (pp[k0:ke] / L - 1) < -1e-12)
            if not len(h):
                continue
            k = k0 + int(h[0]); pin, tk = (pp[k0], 1) if k == k0 else (L, 0)
        tf = int(tt[k])
        ex = b(at(tf + np.arange(1, NX + 1) * STEP + LAT_OUT), pin)
        a, z = k + 1, int(np.searchsorted(tt, tf + NX * STEP)); bk = ((tt[a:z] - tf) // STEP).astype(int); x = b(pp[a:z], pin)
        fa = np.full(NX, -np.inf); ad = np.full(NX, np.inf)
        m = bk < NX; np.maximum.at(fa, bk[m], x[m]); np.minimum.at(ad, bk[m], x[m])
        pv = np.concatenate([[0.0], b(pp[np.maximum(np.searchsorted(tt, tf + np.arange(1, NX) * STEP) - 1, k)], pin)])      # khung không có giao dịch → giá trước đó
        e_ = ~np.isfinite(fa); fa[e_] = pv[e_]; ad[e_] = pv[e_]
        me = (tf // 60000 + 1 + np.arange(120)) * 60000; mc = b(pp[np.maximum(np.searchsorted(tt, me) - 1, k)], pin); mx = b(at(me + LAT_OUT), pin)
        legs.append((D, tf - t0, b(pin, c0), tk, ex, fa, ad, mc, mx))
    return dict(mv=mv, c0=c0, P=P, n2h=int(np.searchsorted(tt, t0 + 7200000) - i0)), legs


i16 = lambda a: np.clip(np.round(np.asarray(a, float)), -32000, 32000).astype(np.int16)  # noqa: E731


def funding(E, s, months):
    out = []
    for m in months:
        z = E.get(f"{E.BASE}/monthly/fundingRate/{s}/{s}-fundingRate-{m}.zip")
        if not z:
            continue
        f = zipfile.ZipFile(io.BytesIO(z)); t = f.read(f.namelist()[0]).decode()
        for r in csv.reader(t.splitlines()):
            if r and r[0][:1].isdigit():
                out.append((int(r[0]), float(r[2])))
    return sorted(out)


def sym_job(job):
    import events as E
    import round18 as M
    s, evs = job; R, miss = [], []
    try:
        F = funding(E, s, sorted({time.strftime("%Y-%m", time.gmtime(x)) for e in evs for x in (e[1] * 60, e[1] * 60 + 15000)}))
    except Exception:  # noqa: BLE001
        F = []
    byd = {}
    for e in evs:
        byd.setdefault(tuple(sorted({M.utc(e[1] - 10), M.utc(e[1] + 243)})), []).append(e)
    for ds, g in byd.items():
        try:
            w = [((e[1] - 10) * 60000, (e[1] + 243) * 60000) for e in g]; X = [M.agg_file(s, d, w) for d in ds]
            if any(x is None for x in X):
                miss.append(f"{s} {ds}: thiếu tệp"); continue
            tt = np.concatenate([x[0] for x in X]); pp = np.concatenate([x[1] for x in X]); o = np.argsort(tt, kind="stable"); tt, pp = tt[o], pp[o]
            for e, (a, b) in zip(g, w):
                i, j = np.searchsorted(tt, a), np.searchsorted(tt, b, "right"); v = one(tt[i:j], pp[i:j], e[1], e[2]) if j > i else None
                if v is None:
                    miss.append(f"{s} {e[1]}: không có giao dịch"); continue
                t0 = (e[1] + 1) * 60000
                R.append((e, v[0], v[1], [(t - t0, r) for t, r in F if t0 <= t <= t0 + 14.6e6]))
        except Exception as x:  # noqa: BLE001
            miss.append(f"{s} {ds}: {type(x).__name__} {str(x)[:80]}")
    return R, miss


def shard(i, n):
    import events as E
    ev = json.load(gzip.open(EVF, "rt")); by = {}
    for e in ev:
        by.setdefault(e[0], []).append(e)
    load = [0] * n; mine = []
    for s, g in sorted(by.items(), key=lambda x: (-len(x[1]), x[0])):       # chia đều theo số cú sốc; mã nhiều lệnh cắt nhỏ theo đoạn
        for q in range(0, len(g), 12):
            k = load.index(min(load)); load[k] += len(g[q:q + 12])
            if k == i:
                mine.append((s, g[q:q + 12]))
    E.log(f"máy {i + 1}/{n}: {sum(len(g) for _, g in mine)} cú sốc"); t00 = time.time(); RR, miss = [], []
    with cf.ProcessPoolExecutor(4) as ex:
        for j, (R, m) in enumerate(ex.map(sym_job, mine)):
            RR += R; miss += m
            if j % 10 == 0:
                E.log(f"  … {j}/{len(mine)} · {len(RR)} cú sốc · {time.time() - t00:.0f}s")
    L = [(q, x) for q, r in enumerate(RR) for x in r[2]]
    np.savez_compressed(os.path.join(OUT, f"r60_{i:02d}.npz"),
                        s=np.array([r[0][0] for r in RR]), e=np.array([r[0][1:] for r in RR], float), mv=np.array([r[1]["mv"] for r in RR]), n2h=np.array([r[1]["n2h"] for r in RR]),
                        P=i16([r[1]["P"] for r in RR]), fu=np.array([json.dumps(r[3]) for r in RR]),
                        lk=np.array([q for q, _ in L]), lD=np.array([x[0] for _, x in L]), lt=np.array([x[1] for _, x in L]), lp=np.array([x[2] for _, x in L], np.float32), ltk=np.array([x[3] for _, x in L], np.int8),
                        ex=i16([x[4] for _, x in L]), fa=i16([x[5] for _, x in L]), ad=i16([x[6] for _, x in L]), mc=i16([x[7] for _, x in L]), mx=i16([x[8] for _, x in L]), miss=np.array(miss))
    E.log(f"xong: {len(RR)} cú sốc · {len(L)} chân · thiếu {len(miss)} · {time.time() - t00:.0f}s"); [E.log("   ", m) for m in miss[:20]]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    build() if sys.argv[1] == "events" else shard(int(sys.argv[2]), int(sys.argv[3]))
