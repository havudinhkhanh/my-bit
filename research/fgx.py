"""THAM LAM / SỢ HÃI TỪNG COIN × CÁC PHƯƠNG PHÁP ĐANG CÓ (Jason 20/12/2026: "đo tham lam sợ hãi từng coin để vào ra lệnh có ok không"
→ "thử kết hợp nó với các phương pháp đang có, có combination nào proven không").

ĐĂNG KÝ TRƯỚC (chốt trước khi xem kết quả – không dò ngưỡng / cửa sổ):
  Điểm FG của 1 coin cho NGÀY d (0 = sợ hãi tột độ … 100 = tham lam tột độ) = trung bình thứ hạng phần trăm của tối đa 6 thành phần,
  mỗi thành phần so với CHÍNH coin đó trong 60 ngày gần nhất, chỉ dùng số liệu tới hết ngày d−1 (không nhìn trước):
    ret3  lợi suất 3 ngày            pos7  vị trí giá trong biên 7 ngày      fund3 tổng funding 3 ngày (phe Long trả phí = đông Long)
    oi3   % đổi giá trị hợp đồng mở 3 ngày   ls  tỉ lệ TÀI KHOẢN Long/Short (đám đông)   tk  tỉ lệ khối lượng chủ động Mua/Bán
  (oi3, ls, tk lấy từ tệp "metrics" 5 phút của data.binance.vision; thiếu tệp thì điểm tính từ các thành phần còn lại, cần ≥ 3).
  Cần ≥ 3 thành phần. Tham lam = FG ≥ 80, sợ hãi = FG ≤ 20.

  KẾT HỢP với mọi phương pháp trong research/lab_methods.py có ma trận tỉ trọng W (lời/lỗ = lab.pnl(W), cùng phí / trượt / funding):
    V1 "tránh cực"   bỏ Long khi coin đang tham lam (≥ 80), bỏ Short khi coin đang sợ hãi (≤ 20)
    V2 "ngược đám đông" chỉ giữ Long khi FG ≤ 50, chỉ giữ Short khi FG ≥ 50
    V3 "theo đám đông"  chỉ giữ Long khi FG ≥ 50, chỉ giữ Short khi FG ≤ 50
    (vị thế chưa có điểm FG giữ nguyên; KHÔNG phóng to phần còn lại – Sharpe không đổi theo cỡ, % lời thì nhỏ đi theo mức giữ)
  2 phương pháp ĐỘC LẬP: fgc (trong 40 coin lớn: mua 1/5 coin FG thấp nhất, bán khống 1/5 FG cao nhất, đổi mỗi ngày) và fgm (ngược lại).
  Bắt râu sập (lệnh MÔ HÌNH research/data/round22.json.gz, đúng bộ lọc bot đang chạy): so bps theo vùng FG của coin hôm trước.

  "ĐÃ KIỂM CHỨNG" (proven) chỉ khi ĐỦ cả: (1) Sharpe biến thể > gốc ở CẢ nửa đầu (07/2023–06/2025) LẪN nửa sau (07/2025 → nay);
  (2) chuỗi chênh lệch (biến thể − gốc, theo ngày, đã chỉnh về cùng mức giữ) có t ≥ 2; (3) biến thể qua cổng kiểm lịch sử của phòng thử nghiệm;
  (4) nửa sau biến thể có lời. Thử N tổ hợp thì ngẫu nhiên cũng có ~N×2,5% tổ hợp t ≥ 2 → báo cáo ghi rõ N.

Ra: research_out/fgx.md (báo cáo), research_out/fg_daily.csv.gz (điểm FG theo ngày × coin – số liệu thị trường công khai).
KHÔNG đọc / in lệnh thật của ai (log GitHub công khai).
Chạy: Actions › research.yml, script=fgx.py   (thử không mạng: python research/fgx.py --synthetic)"""
import concurrent.futures as cf
import csv
import datetime as dt
import gzip
import io
import json
import os
import sys
import zipfile

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "fgx.log")
os.environ.setdefault("LAB_CACHE", os.path.join(os.environ.get("RS_CACHE", "rs_cache"), "lab"))
import events as E  # noqa: E402
import lab as L  # noqa: E402

log = E.log
SYN = "--synthetic" in sys.argv
MCACHE = os.environ.get("FG_MCACHE") or os.path.join(os.environ.get("RS_CACHE", "rs_cache"), "metrics")
IS_END = "2025-07-01"
TOPM = int(os.environ.get("FG_TOP", "60"))      # tải metrics cho mã từng lọt top N khối lượng


# ---------------------------------------------------------------- dữ liệu
def load_D():
    if SYN: return L.extend(L.synthetic())
    syms = [s for s in E.list_symbols() if s not in L.SKIP]; log(f"{len(syms)} mã futures USDT · {L.START} → {L.TODAY}")
    parts, top = [], None
    for m in L.month_list():
        p = L.load_month(m, syms, top)
        if p[4]: v = np.nansum(p[1]["q"], 0); top = [p[0][j] for j in np.argsort(-v)[:160]]
        parts.append(p)
    D = L.extend(L.build(parts))
    try: L.fill_funding(D)
    except Exception as e: log(f"bù funding OKX lỗi: {e}")  # noqa: BLE001
    return D


def _metrics_day(sym, d):
    b = E.get(f"{E.BASE}/daily/metrics/{sym}/{sym}-metrics-{d}.zip")
    if not b: return None
    try:
        z = zipfile.ZipFile(io.BytesIO(b)); rows = list(csv.DictReader(io.StringIO(z.read(z.namelist()[0]).decode())))
    except Exception: return None  # noqa: BLE001
    if not rows: return None
    f = lambda k: np.array([float(r.get(k) or "nan") for r in rows])  # noqa: E731
    try: oiv, ls, tk = f("sum_open_interest_value"), f("count_long_short_ratio"), f("sum_taker_long_short_vol_ratio")
    except Exception: return None  # noqa: BLE001
    ok = np.isfinite(oiv)
    return (float(oiv[ok][-1]) if ok.any() else np.nan, float(np.nanmean(ls)) if np.isfinite(ls).any() else np.nan, float(np.nanmean(tk)) if np.isfinite(tk).any() else np.nan)


def load_metrics(D, syms):
    """→ 3 ma trận (ngày × mã của D): giá trị hợp đồng mở cuối ngày, tỉ lệ tài khoản L/S TB ngày, tỉ lệ khối lượng chủ động mua/bán TB ngày"""
    OI, LS, TK = (np.full((D.nd, D.S), np.nan) for _ in range(3))
    if SYN:
        rng = np.random.default_rng(5)
        for A in (OI, LS, TK): A[:] = np.exp(np.cumsum(rng.normal(0, 0.05, (D.nd, D.S)), 0))
        return OI, LS, TK, 1.0
    os.makedirs(MCACHE, exist_ok=True); days = [D.dates[i].date() for i in range(getattr(D, "nreal", D.nd))]
    months = sorted({(d.year, d.month) for d in days}); got = tot = 0
    probe = _metrics_day("BTCUSDT", days[-3])
    log(f"metrics thử BTCUSDT {days[-3]}: {'có' if probe else 'KHÔNG có'} {probe or ''}")
    if not probe: return OI, LS, TK, 0.0
    for (y, mo) in months:
        dm = [d for d in days if (d.year, d.month) == (y, mo)]; full = dm[-1] < L.TODAY - dt.timedelta(days=3) and (dt.date(y + (mo == 12), mo % 12 + 1, 1) - dt.timedelta(days=1)) in dm
        need = []
        for s in syms:
            p = os.path.join(MCACHE, f"{s}_{y:04d}-{mo:02d}.json")
            if os.path.exists(p):
                for k, v in json.load(open(p)).items():
                    i = D.ix[s]; di = (dt.date.fromisoformat(k) - days[0]).days
                    if 0 <= di < D.nd: OI[di, i], LS[di, i], TK[di, i] = v
            else: need.append(s)
        if not need: continue
        def one(s):
            return s, {str(d): _metrics_day(s, d) for d in dm}
        with cf.ThreadPoolExecutor(48) as ex:
            for s, res in ex.map(one, need):
                res = {k: v for k, v in res.items() if v}; tot += len(dm); got += len(res)
                if full: json.dump(res, open(os.path.join(MCACHE, f"{s}_{y:04d}-{mo:02d}.json"), "w"))
                i = D.ix[s]
                for k, v in res.items():
                    di = (dt.date.fromisoformat(k) - days[0]).days
                    if 0 <= di < D.nd: OI[di, i], LS[di, i], TK[di, i] = v
        log(f"  metrics {y:04d}-{mo:02d}: {len(need)} mã tải mới")
    return OI, LS, TK, (got / tot if tot else 1.0)


def _api_hourly(sym, path, field):
    """Số liệu theo GIỜ 20 ngày gần nhất từ API futures Binance (fapi chặn máy GitHub ở Mỹ → thử cả cổng www.binance.com)."""
    for host in ("https://fapi.binance.com", "https://www.binance.com"):
        b = E.get(f"{host}/futures/data/{path}?symbol={sym}&period=1h&limit=500", tries=2)
        try: r = json.loads(b) if b else None
        except Exception: r = None  # noqa: BLE001
        if isinstance(r, list) and r and field in r[0]: return [(int(x["timestamp"]) // 1000, float(x[field])) for x in r]
    return None


def api_fill(D, OI, LS, TK, syms, ndays=18):
    """Tệp metrics của data.binance.vision ra TRỄ (hôm qua thường chưa có lúc bot cần) → ngày gần nhất thiếu số liệu thì lấy từ API theo giờ, gộp theo ngày UTC
    (OI = giá trị cuối ngày, 2 tỉ lệ = trung bình ngày – cùng cách gộp với tệp 5 phút). Không có thì để trống (điểm tính từ thành phần còn lại)."""
    NR = getattr(D, "nreal", D.nd); d0 = D.day0; n = 0
    def one(s):
        j = D.ix[s]; miss = [d for d in range(max(0, NR - ndays), NR) if not (np.isfinite(OI[d, j]) and np.isfinite(LS[d, j]) and np.isfinite(TK[d, j]))]
        if not miss: return s, None
        return s, (miss, _api_hourly(s, "openInterestHist", "sumOpenInterestValue"), _api_hourly(s, "globalLongShortAccountRatio", "longShortRatio"), _api_hourly(s, "takerlongshortRatio", "buySellRatio"))
    with cf.ThreadPoolExecutor(8) as ex:
        for s, r in ex.map(one, syms):
            if not r: continue
            miss, oi, ls, tk = r; j = D.ix[s]
            for d in miss:
                lo, hi = (d0 + d) * 86400, (d0 + d + 1) * 86400
                if oi:
                    v = [x for t, x in oi if lo <= t < hi]
                    if len(v) >= 20 and not np.isfinite(OI[d, j]): OI[d, j] = v[-1]; n += 1
                for A, ser in ((LS, ls), (TK, tk)):
                    if ser:
                        v = [x for t, x in ser if lo <= t < hi]
                        if len(v) >= 20 and not np.isfinite(A[d, j]): A[d, j] = float(np.mean(v))
    log(f"  metrics bù từ API (ngày gần nhất chưa có tệp): {n} mã-ngày")


_FG_CACHE = {}


def fg_for(D, syms):
    """Điểm FG (dùng cho ngày d = số liệu tới hết d−1) của các mã `syms` – lưu trên D để nhiều phương pháp dùng chung trong 1 lần chạy."""
    key = (id(D), tuple(sorted(syms)))
    if key not in _FG_CACHE:
        OI, LS, TK, _ = load_metrics(D, syms)
        if not SYN:
            try: api_fill(D, OI, LS, TK, syms)
            except Exception as e: log(f"  bù metrics API lỗi: {e}")  # noqa: BLE001
        _FG_CACHE[key] = fg_score(D, OI, LS, TK)[0]
    return _FG_CACHE[key]


def v1(W, FG):
    """"Tránh cực": bỏ Long ở coin đang tham lam (FG ≥ 80), bỏ Short ở coin đang sợ hãi (FG ≤ 20) – vị thế chưa có điểm giữ nguyên"""
    return np.where(((W > 0) & (FG >= 80)) | ((W < 0) & (FG <= 20)), 0.0, W)


def pct60(X, w=60, mn=40):
    """thứ hạng phần trăm của giá trị hôm nay trong w ngày gần nhất (gồm hôm nay) của CHÍNH mã đó; thiếu số liệu → nan"""
    X = np.asarray(X, float); out = np.full_like(X, np.nan)
    from numpy.lib.stride_tricks import sliding_window_view as sw
    V = sw(X, w, axis=0)      # (nd−w+1, S, w)
    cur = X[w - 1:]; n = np.isfinite(V).sum(-1); le = (V <= cur[..., None]).sum(-1)
    r = np.where((n >= mn) & np.isfinite(cur), (le - 1) / np.maximum(n - 1, 1), np.nan); out[w - 1:] = r
    return out


def fg_score(D, OI, LS, TK):
    C, H, Lo = D.C.astype(float), D.H.astype(float), D.L.astype(float)
    sh = lambda X, k: np.vstack([np.full((k, X.shape[1]), np.nan), X[:-k]])  # noqa: E731
    ret3 = C / sh(C, 3) - 1
    mx = pd.DataFrame(H).rolling(7, min_periods=5).max().values; mi = pd.DataFrame(Lo).rolling(7, min_periods=5).min().values
    pos7 = (C - mi) / np.where(mx - mi > 0, mx - mi, np.nan)
    fund3 = pd.DataFrame(D.F).rolling(3, min_periods=2).sum().values
    oi3 = OI / sh(OI, 3) - 1
    comps = dict(ret3=ret3, pos7=pos7, fund3=fund3, oi3=oi3, ls=LS, tk=TK)
    P = {k: pct60(v) for k, v in comps.items()}
    st = np.stack(list(P.values())); n = np.isfinite(st).sum(0)
    raw = np.where(n >= 3, np.nanmean(st, 0) * 100, np.nan)      # điểm CUỐI ngày d
    use = np.vstack([np.full((1, D.S), np.nan), raw[:-1]])      # dùng cho ngày d = số liệu tới hết d−1
    return use, raw, P


# ---------------------------------------------------------------- chấm
def seg_sh(x):
    x = np.asarray(x, float); sd = x.std(ddof=1) if len(x) > 2 else 0
    return float(x.mean() / sd * np.sqrt(365)) if sd > 0 else 0.0


def evaluate_variants(D, FG):
    import lab_methods as LM
    ev0 = D.ev0; NR = getattr(D, "nreal", D.nd); isd = int(np.searchsorted(D.dates.values, np.datetime64(IS_END)))
    rows, ntest = [], 0
    greed, fear = FG >= 80, FG <= 20; lo, hi = FG <= 50, FG >= 50; nan = ~np.isfinite(FG)
    VAR = {"V1 tránh cực": lambda W: np.where(((W > 0) & greed) | ((W < 0) & fear), 0.0, W),
           "V2 ngược đám đông": lambda W: np.where(nan | ((W > 0) & lo) | ((W < 0) & hi), W, 0.0),
           "V3 theo đám đông": lambda W: np.where(nan | ((W > 0) & hi) | ((W < 0) & lo), W, 0.0)}
    for M in LM.METHODS:
        try: out = M["fn"](D)
        except Exception as e: log(f"  {M['id']}: lỗi {e}"); continue  # noqa: BLE001
        W = out.get("W")
        if W is None: log(f"  {M['id']}: không có ma trận tỉ trọng – bỏ qua"); continue
        W = np.nan_to_num(np.asarray(W, float)); g, c, f, *_ = L.pnl(D, W)
        end = min(out.get("end", NR), NR)
        base_out = (np.asarray(out["g"]) - np.asarray(out["c"]) + np.asarray(out["f"]))[ev0:end]
        base = (g - c + f)[ev0:end]
        if np.abs(base - base_out).max() > 1e-6: log(f"  {M['id']}: lời/lỗ không khớp lab.pnl(W) (khớp giá trong ngày) – bỏ qua"); continue
        cov = float((np.abs(W) * np.isfinite(FG))[ev0:end].sum() / max(np.abs(W)[ev0:end].sum(), 1e-12))
        bI, bO = base[: isd - ev0], base[isd - ev0:]
        r = dict(id=M["id"], name=M["name"], base=dict(sh=round(seg_sh(base), 2), shI=round(seg_sh(bI), 2), shO=round(seg_sh(bO), 2), ret=round(float(np.prod(1 + base) - 1) * 100, 1)), cov=round(cov * 100), v={})
        for vn, fn in VAR.items():
            Wv = fn(W); gv, cv, fv, ex, _ = L.pnl(D, Wv); net = (gv - cv + fv)[ev0:end]; ntest += 1
            ex0 = np.abs(W).sum(1)[ev0:end]; ex1 = np.abs(Wv).sum(1)[ev0:end]; k = (ex0.mean() / ex1.mean()) if ex1.mean() > 0 else 0
            d = net * k - base; t = float(d.mean() / (d.std(ddof=1) or 1e-12) * np.sqrt(len(d)))
            st = L.stats(net, D.dates[ev0:end]); st15 = L.stats((gv - 1.5 * cv + fv)[ev0:end], D.dates[ev0:end]); why = L.judge(st, st15) if st.get("days", 0) > 5 else [("ít", "")]
            nI, nO = net[: isd - ev0], net[isd - ev0:]
            proven = seg_sh(nI) > seg_sh(bI) and seg_sh(nO) > seg_sh(bO) and t >= 2 and not why and float(np.prod(1 + nO) - 1) > 0
            r["v"][vn] = dict(sh=round(seg_sh(net), 2), shI=round(seg_sh(nI), 2), shO=round(seg_sh(nO), 2), ret=round(float(np.prod(1 + net) - 1) * 100, 1),
                              retO=round(float(np.prod(1 + nO) - 1) * 100, 1), keep=round(ex1.mean() / max(ex0.mean(), 1e-12) * 100), t=round(t, 2), gates=[w[0] for w in why], proven=proven)
        rows.append(r); log(f"  {M['id']:9s} gốc Sharpe {r['base']['sh']:+.2f} (nửa đầu {r['base']['shI']:+.2f} / sau {r['base']['shO']:+.2f}) · " +
                            " · ".join(f"{k.split()[0]} {v['sh']:+.2f} t={v['t']:+.1f}{' ✅' if v['proven'] else ''}" for k, v in r["v"].items()))
    return rows, ntest


def standalone(D, FG):
    import lab_methods as LM
    reb = np.ones(D.nd, bool); out = {}
    for k, sig in (("fgc", -FG), ("fgm", FG)):
        W = LM._ls(D, sig, reb, top=40, q=5); g, c, f, *_ = L.pnl(D, W); net = (g - c + f)[D.ev0:getattr(D, "nreal", D.nd)]
        st = L.stats(net, D.dates[D.ev0:getattr(D, "nreal", D.nd)]); st15 = L.stats((g - 1.5 * c + f)[D.ev0:getattr(D, "nreal", D.nd)], D.dates[D.ev0:getattr(D, "nreal", D.nd)])
        out[k] = dict(st={x: st.get(x) for x in ("yr", "sharpe", "dd", "d365", "s365", "by", "half")}, why=[w[0] for w in L.judge(st, st15)])
        log(f"  {k}: năm {st.get('yr')}% · Sharpe {st.get('sharpe')} · sụt {st.get('dd')}% · theo năm {st.get('by')}")
    return out


def hook_test(D, FG):
    P = os.path.join(HERE, "data", "round22.json.gz")
    if SYN or not os.path.exists(P): return None
    X = pd.DataFrame(json.load(gzip.open(P, "rt")))
    SZ, Wn, FAR = 0.075, 8, ("1.25", "1.5")
    F = (X.R >= 300) & (X.z >= 4) & (X.vx >= 8) & (X.prior6 == 0) & (X.r4h > -1000) & ((X.side > 0) | (X.r15 <= 100))
    def bps(r, EX="cur"):
        Lx = [(r.res[d], SZ / 2) for d in FAR if d in r.res and r.res[d]["f"] <= Wn]
        if r.side > 0 and r.r15 <= -300 and "0.0" in r.res: Lx.append((r.res["0.0"], 0.02))
        if not Lx or any(EX not in l for l, _ in Lx): return np.nan
        return sum(l[EX] * s for l, s in Lx) / sum(s for _, s in Lx)
    X = X[F].copy(); X["b"] = [bps(r) for r in X.itertuples(index=False)]; X = X.dropna(subset=["b"])
    X["day"] = (X["T"] // 1440).astype(int) - D.day0; sym = X["s"].astype(str); sym = np.where(sym.str.endswith("USDT"), sym, sym + "USDT")
    j = np.array([D.ix.get(s, -1) for s in sym]); ok = (j >= 0) & (X.day.values >= 0) & (X.day.values < D.nd)
    X = X[ok].copy(); X["fg"] = FG[X.day.values, j[ok]]; X = X.dropna(subset=["fg"])
    X["zone"] = pd.cut(X.fg, [-1, 20, 50, 80, 101], labels=["sợ hãi ≤20", "20–50", "50–80", "tham lam ≥80"])
    X["side_n"] = np.where(X.side > 0, "Long (bắt đáy)", "Short (bắt đỉnh)"); X["half"] = np.where(pd.to_datetime(X["T"] * 60, unit="s") < pd.Timestamp(IS_END), "đầu", "sau")
    tab = []
    for (sd, z), v in X.groupby(["side_n", "zone"], observed=True):
        tab.append(dict(side=sd, zone=str(z), n=len(v), bps=round(float(v.b.mean()), 1), win=round(float((v.b > 0).mean()) * 100), t=round(float(v.b.mean() / (v.b.std() / np.sqrt(len(v)) or 1e-9)), 2),
                        hI=round(float(v[v.half == "đầu"].b.mean()), 1) if (v.half == "đầu").any() else None, hO=round(float(v[v.half == "sau"].b.mean()), 1) if (v.half == "sau").any() else None))
    log(f"  bắt râu sập: {len(X)} lệnh mô hình có điểm FG")
    return dict(n=int(len(X)), tab=tab, all=round(float(X.b.mean()), 1))


def main():
    D = load_D(); NR = getattr(D, "nreal", D.nd)
    log(f"dữ liệu: {NR} ngày × {D.S} mã · {D.dates[0].date()} → {D.dates[NR - 1].date()}")
    ever = np.nonzero((D.rank[max(0, D.ev0 - 180):NR] < TOPM).any(0))[0]; syms = [D.syms[j] for j in ever]
    log(f"tải metrics cho {len(syms)} mã từng lọt top {TOPM}")
    OI, LS, TK, hit = load_metrics(D, syms); log(f"metrics có cho {hit * 100:.0f}% mã-ngày")
    FG, raw, P = fg_score(D, OI, LS, TK)
    cov = float(np.isfinite(FG[D.ev0:NR][:, ever]).mean()); log(f"điểm FG có cho {cov * 100:.0f}% mã-ngày (nhóm top {TOPM})")
    # bảng điểm theo ngày (thị trường công khai) – dùng ở máy để soi lệnh thật, KHÔNG in
    with gzip.open(os.path.join(E.OUT, "fg_daily.csv.gz"), "wt") as fo:
        fo.write("date,sym,fg," + ",".join(P) + "\n")
        for d in range(max(0, NR - 900), NR):
            for j in ever:
                if np.isfinite(raw[d, j]): fo.write(f"{D.dates[d].date()},{D.syms[j]},{raw[d, j]:.1f}," + ",".join(f"{P[k][d, j]:.3f}" if np.isfinite(P[k][d, j]) else "" for k in P) + "\n")
    log("== KẾT HỢP với phương pháp đang có =="); rows, ntest = evaluate_variants(D, FG)
    log("== Phương pháp độc lập =="); sa = standalone(D, FG)
    log("== Bắt râu sập (lệnh mô hình) =="); hk = hook_test(D, FG)
    res = dict(at=str(L.TODAY), to=str(D.dates[NR - 1].date()), ntest=ntest, cov=round(cov * 100), metrics=round(hit * 100), rows=rows, standalone=sa, hook=hk)
    json.dump(res, open(os.path.join(E.OUT, "fgx.json"), "w"), ensure_ascii=False, indent=1)
    pv = [(r["id"], k) for r in rows for k, v in r["v"].items() if v["proven"]]
    md = [f"# Tham lam / sợ hãi từng coin × phương pháp đang có – {res['to']}", "",
          f"Đã thử {ntest} tổ hợp (ngẫu nhiên ~{ntest * 0.025:.1f} tổ hợp có t ≥ 2). Metrics có cho {res['metrics']}% mã-ngày; điểm FG có cho {res['cov']}%.", "",
          f"**ĐÃ KIỂM CHỨNG: {len(pv)}** " + (", ".join(f"{a} + {b}" for a, b in pv) if pv else "– không tổ hợp nào đạt đủ 4 điều kiện"), "",
          "| Phương pháp | Gốc Sharpe (đầu/sau) | " + " | ".join(VN for VN in ["V1 tránh cực", "V2 ngược đám đông", "V3 theo đám đông"]) + " |", "|---|---|---|---|---|"]
    for r in rows:
        md.append(f"| {r['id']} | {r['base']['sh']:+.2f} ({r['base']['shI']:+.2f}/{r['base']['shO']:+.2f}) | " + " | ".join(
            f"{v['sh']:+.2f} ({v['shI']:+.2f}/{v['shO']:+.2f}) t {v['t']:+.1f} giữ {v['keep']}%{' ✅' if v['proven'] else ''}" for v in r["v"].values()) + " |")
    md += ["", "## Độc lập", ""] + [f"- {k}: {v['st']} · trượt: {v['why']}" for k, v in sa.items()]
    if hk:
        md += ["", f"## Bắt râu sập (mô hình, {hk['n']} lệnh, TB {hk['all']} bps)", "", "| Chiều | Vùng FG hôm trước | Lệnh | TB bps | Thắng | t | nửa đầu | nửa sau |", "|---|---|---|---|---|---|---|---|"]
        md += [f"| {x['side']} | {x['zone']} | {x['n']} | {x['bps']} | {x['win']}% | {x['t']} | {x['hI']} | {x['hO']} |" for x in hk["tab"]]
    open(os.path.join(E.OUT, "fgx.md"), "w").write("\n".join(md) + "\n"); log("\n".join(md[:6]))


if __name__ == "__main__":
    main()
