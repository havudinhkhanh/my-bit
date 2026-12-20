"""Bước 2 – kiểm định GỘP + PLACEBO cho bộ lọc "tránh cực" (V1) theo tham lam / sợ hãi từng coin (Jason 20/12/2026).
Rà soát độc lập lượt 1 (fgx.py): xmomr + V1 đạt 4 điều kiện nhưng 66 tổ hợp, t tính kiểu i.i.d. (thổi phồng khi vị thế giữ nhiều ngày),
V1 cải thiện 19/22 phương pháp nhưng các phương pháp trùng vị thế → thực chất 1 hiệu ứng đo nhiều lần. ĐĂNG KÝ TRƯỚC, chỉ 1 giả thuyết:
  H: "bỏ Long coin đang tham lam ≥ 80, bỏ Short coin đang sợ hãi ≤ 20" làm lời/lỗ ĐIỀU CHỈNH THEO RỦI RO tốt hơn, tính GỘP mọi phương pháp.
  Thống kê: mỗi phương pháp – chuỗi chênh lệch ngày (V1 × k − gốc; k đưa về cùng mức giữ) chia độ lệch chuẩn lời/lỗ gốc → trung bình qua
  các phương pháp → m. p1 = bootstrap khối theo TUẦN (2.000 lần, kiểm một phía m > 0). p2 = PLACEBO: 300 lần xáo điểm FG giữa các coin
  TRONG CÙNG NGÀY (giữ nguyên số ô cực mỗi ngày) → tỉ lệ placebo có m ≥ m thật. Thêm: bỏ 5 ngày chênh lệch tốt nhất vẫn > 0.
  ĐẠT khi p1 < 0,05 VÀ p2 < 0,05 VÀ bỏ 5 ngày tốt nhất vẫn dương.
  Bản kèm (ghi rõ, không chọn): FG3 = chỉ 3 thành phần giá / funding (ret3, pos7, fund3 – đủ số liệu 100%, chạy thật được ngay).
  Sửa so với lượt 1: điểm FG tính cho MỌI mã (không giới hạn nhóm "từng lọt top" – tránh dùng thông tin tương lai); t theo Newey-West (lag 7).
  Phân rã xmomr + V1: phần bỏ đi là Long hay Short, lời giá hay funding.
Ra: research_out/fgx2.md, fgx2.json. Không đọc lệnh thật của ai."""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
os.environ.setdefault("RS_LOG", "fgx2.log")
import fgx as X  # noqa: E402

E, L, log = X.E, X.L, X.log
NPL = int(os.environ.get("FG_PL", "300"))


def tstat_nw(x, lag=7):
    x = np.asarray(x, float); n = len(x); m = x.mean(); d = x - m; s = (d * d).mean()
    for k in range(1, lag + 1): s += 2 * (1 - k / (lag + 1)) * (d[k:] * d[:-k]).mean()
    return float(m / np.sqrt(max(s, 1e-30) / n))


def v1(W, FG):
    return np.where(((W > 0) & (FG >= 80)) | ((W < 0) & (FG <= 20)), 0.0, W)


def main():
    import lab_methods as LM
    D = X.load_D(); NR = getattr(D, "nreal", D.nd); ev0 = D.ev0
    syms = [D.syms[j] for j in range(D.S)]
    OI, LS, TK, hit = X.load_metrics(D, syms); log(f"metrics (tệp mới tải) {hit * 100:.0f}%")
    FG, raw, P = X.fg_score(D, OI, LS, TK)
    FG3, _, _ = X.fg_score(D, OI * np.nan, LS * np.nan, TK * np.nan)
    BASE = []
    for M in LM.METHODS:
        try: out = M["fn"](D)
        except Exception as e: log(f"{M['id']} lỗi {e}"); continue  # noqa: BLE001
        W = out.get("W")
        if W is None: continue
        W = np.nan_to_num(np.asarray(W, float)); g, c, f, *_ = L.pnl(D, W); end = min(out.get("end", NR), NR)
        b = (g - c + f)[ev0:end]; bo = (np.asarray(out["g"]) - np.asarray(out["c"]) + np.asarray(out["f"]))[ev0:end]
        if np.abs(b - bo).max() > 1e-6 or np.abs(W[ev0:end]).sum() == 0 or b.std() == 0: continue
        BASE.append((M["id"], W, b, end))
    log(f"{len(BASE)} phương pháp có ma trận tỉ trọng")
    n0 = min(e for *_, e in BASE) - ev0      # cắt về cùng độ dài chung

    def pooled(F):
        Z, per = [], {}
        for mid, W, b, end in BASE:
            Wv = v1(W, F); g, c, f, ex, _ = L.pnl(D, Wv); net = (g - c + f)[ev0:end]
            e0, e1 = np.abs(W).sum(1)[ev0:end].mean(), np.abs(Wv).sum(1)[ev0:end].mean(); k = e0 / e1 if e1 > 0 else 0
            d = (net * k - b) / b.std(); Z.append(d[:n0]); per[mid] = (d, net, b)
        return np.mean(Z, 0), per

    res = {}
    for name, F in (("FG6", FG), ("FG3", FG3)):
        m, per = pooled(F); mm = float(m.mean())
        rng = np.random.default_rng(11); wk = [m[i:i + 7] for i in range(0, len(m), 7)]
        bs = np.array([np.concatenate([wk[i] for i in rng.integers(0, len(wk), len(wk))]).mean() for _ in range(2000)]); p1 = float((bs <= 0).mean())
        drop5 = float(np.sort(m)[:-5].mean())
        pl = []
        for r in range(NPL):
            Fp = F.copy()
            for d in range(ev0, NR):
                ok = np.nonzero(np.isfinite(F[d]))[0]
                if len(ok) > 1: Fp[d, ok] = F[d, rng.permutation(ok)]
            pl.append(float(pooled(Fp)[0].mean()))
            if r % 50 == 49: log(f"  {name} placebo {r + 1}/{NPL}")
        p2 = float((np.array(pl) >= mm).mean())
        pm = {mid: dict(t_nw=round(tstat_nw(d), 2), sh_v=round(X.seg_sh(net), 2), sh_b=round(X.seg_sh(b), 2)) for mid, (d, net, b) in per.items()}
        ok = p1 < 0.05 and p2 < 0.05 and drop5 > 0
        res[name] = dict(m=round(mm * 1e4, 3), t_nw=round(tstat_nw(m), 2), p_boot=round(p1, 3), p_placebo=round(p2, 3), drop5=round(drop5 * 1e4, 3), pass_=ok, per=pm,
                         n_methods=len(per), placebo_mean=round(float(np.mean(pl)) * 1e4, 3))
        log(f"{name}: m {mm * 1e4:+.2f} (×1e-4 độ lệch chuẩn/ngày) · t NW {res[name]['t_nw']} · p bootstrap {p1:.3f} · p placebo {p2:.3f} · bỏ 5 ngày {drop5 * 1e4:+.2f} → {'ĐẠT' if ok else 'chưa đạt'}")
    # phân rã xmomr + V1 (FG6): phần bị bỏ
    dec = None
    for mid, W, b, end in BASE:
        if mid != "xmomr": continue
        cut = W - v1(W, FG); sl = slice(ev0, end)
        def part(Wp):
            g, c, f, *_ = L.pnl(D, Wp, drift=False); return dict(gia=round(float(g[sl].sum()) * 100, 2), phi=round(float(-c[sl].sum()) * 100, 2), funding=round(float(f[sl].sum()) * 100, 2), ngay=int((np.abs(Wp[sl]).sum(1) > 0).sum()))
        dec = dict(long_bo=part(np.where(cut > 0, cut, 0)), short_bo=part(np.where(cut < 0, cut, 0)))
        log(f"xmomr – phần V1 bỏ đi (cộng dồn % vốn): Long {dec['long_bo']} · Short {dec['short_bo']}")
    out = dict(at=str(L.TODAY), res=res, xmomr_cut=dec)
    json.dump(out, open(os.path.join(E.OUT, "fgx2.json"), "w"), ensure_ascii=False, indent=1)
    md = ["# Kiểm định gộp + placebo – bộ lọc tránh cực (V1)", ""]
    for k, v in res.items():
        md += [f"## {k}: {'✅ ĐẠT' if v['pass_'] else '❌ chưa đạt'} · {v['n_methods']} phương pháp", "",
               f"m = {v['m']} (×1e-4) · t Newey-West {v['t_nw']} · p bootstrap tuần {v['p_boot']} · p placebo {v['p_placebo']} (placebo TB {v['placebo_mean']}) · bỏ 5 ngày tốt nhất {v['drop5']}", "",
               "| Phương pháp | t NW | Sharpe V1 | Sharpe gốc |", "|---|---|---|---|"] + [f"| {a} | {b['t_nw']} | {b['sh_v']} | {b['sh_b']} |" for a, b in v["per"].items()] + [""]
    if dec: md += ["## xmomr – phần V1 bỏ đi (nếu GIỮ thì được/mất, % vốn cộng dồn)", "", f"- Long bỏ: {dec['long_bo']}", f"- Short bỏ: {dec['short_bo']}"]
    open(os.path.join(E.OUT, "fgx2.md"), "w").write("\n".join(md) + "\n")


if __name__ == "__main__":
    main()
