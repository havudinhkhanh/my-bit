"""Vòng 45 – Short coin vừa bơm mà giá CHẠY TIẾP ≥ +70% so với giá vào (lệnh x1 chưa bị thanh lý): trong quá khứ sau đó ra sao?
(Jason 15/12/2026: "tìm toàn bộ sàn, toàn bộ thời gian, có case nào như FIGHT đã xảy ra trong quá khứ, kết quả thế nào, có hồi hay swing lại về đáy không")

Dữ liệu: nến NGÀY (UTC) mọi hợp đồng USDT vĩnh cửu từng có trên data.binance.vision (kể cả mã đã huỷ niêm yết), từ R30_START (mặc định 2020-01) → hôm nay.
Chỉ dữ liệu giá công khai – không có lệnh / số dư của ai trong tệp này.

Định nghĩa "tình huống kiểu FIGHT" (tổng quát, không theo 1 lệnh cụ thể):
  1. Ngày bơm P: nến ngày tăng ≥ 100% (đóng / mở) và khối lượng ≥ 10 triệu USD; bỏ 3 ngày đầu niêm yết; cùng coin trong 14 ngày chỉ lấy ngày bơm đầu.
     Đáy trước bơm B = giá đóng ngày trước P.
  2. Một lệnh Short giả định mở ở giá MỞ CỬA ngày P+k, k = 1…14 (mỗi ngày 1 lệnh thử) → giá vào E.
  3. Trong 10 ngày sau khi vào, giá chạm ≥ 1,70 × E (lệnh đang lỗ ≥ 70%, x1 cô lập chưa bị thanh lý ở ~1,96 × E). T* = ngày đầu tiên chạm.
Từ T* theo dõi tới 365 ngày (hoặc hết dữ liệu):
  • THANH LÝ: giá chạm LQ × E trước khi quay về E (LQ = 1,96 không nạp thêm · 2,5 · 3 · 4 · 6 nếu nạp thêm ký quỹ)
  • HỒI: giá quay về ≤ E (hoà vốn trước phí & funding) trước khi chạm LQ × E; kèm số ngày và mức lên cao nhất trong lúc chờ
  • cùng 1 nến ngày vừa chạm LQ × E vừa về ≤ E → không rõ thứ tự: in riêng (tính bi quan = thanh lý)
  • VỀ ĐÁY: sau T* giá có về ≤ 1,5 × B (gần đáy trước bơm) trong 30 / 60 / 90 / 180 ngày không
Nhiều lệnh thử của cùng 1 đợt bơm chồng nhau → in theo LỆNH THỬ và theo ĐỢT BƠM (mỗi đợt lấy lệnh thử đầu tiên rơi vào tình huống).
Không tính funding (Short coin đang bơm thường PHẢI TRẢ funding → thanh lý thật đến sớm hơn mức 1,96 một chút) – ghi rõ khi đọc kết quả.
Chạy: python research/r45_runaway_short.py (qua research.yml)."""
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round45.log")
os.environ.setdefault("R30_START", "2020-01")
import r30_pump_streak as R30  # noqa: E402

CHG, VOL = 1.00, 10e6
KMAX, WIN, UND = 14, 10, 1.70          # lệnh thử ngày P+1…P+14 · chạm ≥ 1,70 × E trong 10 ngày
LQS = (1.96, 2.5, 3.0, 4.0, 6.0)
HMAX = 365
TODAY = pd.Timestamp(R30.TODAY, tz="UTC")


def cases(s, df):
    """mọi (đợt bơm, k) rơi vào tình huống → list dict"""
    d, o, h, lo, c, qv = df.d.values, df.o.values, df.h.values, df.l.values, df.c.values, df.qv.values
    n = len(df); g = c / o - 1; out = []; last = -99
    gapd = np.r_[1, (np.diff(d).astype("timedelta64[D]").astype(int))]          # số ngày giữa 2 nến liền nhau (≠ 1 = dữ liệu đứt)
    alive = pd.Timestamp(d[-1]).tz_localize("UTC") >= TODAY - pd.Timedelta(days=4) if n else False
    for i in np.where((g >= CHG) & (qv >= VOL))[0]:
        if i < 3 or i - last < 14:
            continue
        last = i; B = c[i - 1]; first = True
        for k in range(1, KMAX + 1):
            j = i + k
            if j >= n or (gapd[i + 1:j + 1] != 1).any():
                break
            E = o[j]; end = min(n, j + WIN + 1)
            if (gapd[j + 1:end] != 1).any():
                end = j + 1 + int(np.argmax(gapd[j + 1:end] != 1))
            hit = np.where(h[j:end] >= UND * E)[0]
            if not len(hit):
                continue
            t = j + int(hit[0]); r = dict(s=s, pd_=pd.Timestamp(d[i]), g=g[i], k=k, ed=pd.Timestamp(d[j]), E=E, B=B, td=pd.Timestamp(d[t]), dt_=t - j, xB=UND * E / B, first=first, alive=alive)
            first = False
            stop = min(n, t + HMAX + 1)
            if (gapd[t + 1:stop] != 1).any():
                stop = t + 1 + int(np.argmax(gapd[t + 1:stop] != 1))
            H, L, C = h[t:stop], lo[t:stop], c[t:stop]
            # ---- đường đi của GIÁ sau T* (không phụ thuộc lệnh): đỉnh tiếp theo, đáy theo từng mốc, về đáy trước bơm
            r["pk"] = H.max() / E; r["pkd"] = int(H.argmax()); r["nd"] = len(H) - 1
            for D in (7, 14, 30, 60, 90, 180):
                r[f"mn{D}"] = L[:D + 1].min() / E if len(L) > 1 else np.nan
                r[f"c{D}"] = C[D] / E if len(C) > D else np.nan
                r[f"b{D}"] = bool((L[1:D + 1] <= 1.5 * B).any()) if len(L) > D else (True if (L[1:] <= 1.5 * B).any() else None)
            # ---- kết cục của LỆNH theo từng mức thanh lý
            for LQ in LQS:
                res, day, mx, amb = "open", None, H[0] / E, False
                if H[0] >= LQ * E:
                    res, day = "liq", 0
                elif C[0] <= E:
                    res, day = "rec", 0
                else:
                    for m in range(1, len(H)):
                        up, dn = H[m] >= LQ * E, L[m] <= E
                        if up and dn:
                            res, day, amb = "liq", m, True; break
                        if up:
                            res, day = "liq", m; break
                        mx = max(mx, H[m] / E)
                        if dn:
                            res, day = "rec", m; break
                    else:
                        res = "open365" if len(H) - 1 >= HMAX else ("open" if alive and stop == n else "delist")
                r[f"r{LQ}"] = res; r[f"d{LQ}"] = day; r[f"x{LQ}"] = mx; r[f"a{LQ}"] = amb
            # hồi được 1 nửa khoản lỗ (giá về ≤ 1,35 × E) trước khi chạm 1,96 × E?
            half = None
            if H[0] < 1.96 * E:
                for m in range(1, len(H)):
                    if H[m] >= 1.96 * E:
                        half = False; break
                    if L[m] <= 1.35 * E:
                        half = True; break
            r["half"] = half
            out.append(r)
    return out


def pct(x):
    return f"{100 * x:.0f}%"


def summ(T, nm, LQ=1.96):
    n = len(T)
    if not n:
        print(f"{nm:<34} không có"); return
    r = T[f"r{LQ}"]; liq, rec = (r == "liq").sum(), (r == "rec").sum(); oth = n - liq - rec; amb = T[f"a{LQ}"].sum()
    dl = T.loc[r == "liq", f"d{LQ}"].astype(float); dr = T.loc[r == "rec", f"d{LQ}"].astype(float); xr = T.loc[r == "rec", f"x{LQ}"]
    print(f"{nm:<34} n={n:<4} thanh lý {liq:>3} ({pct(liq / n):>4}) · hồi về giá vào {rec:>3} ({pct(rec / n):>4}) · chưa ngã ngũ {oth:>2}"
          f" | thanh lý sau TV {dl.median() if len(dl) else float('nan'):.0f} ngày · hồi sau TV {dr.median() if len(dr) else float('nan'):.0f} ngày (¼–¾: {dr.quantile(.25) if len(dr) else float('nan'):.0f}–{dr.quantile(.75) if len(dr) else float('nan'):.0f})"
          f" · lúc chờ hồi lên cao nhất TV {xr.median() if len(xr) else float('nan'):.2f}×E | cùng nến {amb}")


def main():
    data = R30.load(); rows = []
    for s, df in data.items():
        if s in ("BTCDOMUSDT", "USDCUSDT", "FDUSDUSDT") or len(df) < 8:
            continue
        rows += cases(s, df)
    T = pd.DataFrame(rows)
    if T.empty:
        print("không có tình huống nào"); return
    T = T.sort_values(["td", "s", "k"]).reset_index(drop=True); T["yr"] = T.td.dt.year
    ev = T.groupby(["s", "pd_"]).ngroups; F = T[T["first"]]
    print(f"\n#### Vòng 45 – Short sau ngày bơm ≥ {CHG * 100:.0f}% mà giá chạy tiếp ≥ +{(UND - 1) * 100:.0f}% so với giá vào trong {WIN} ngày · {T.td.min():%d/%m/%Y} → {T.td.max():%d/%m/%Y} · {len(data)} mã có dữ liệu")
    print(f"{len(T)} lệnh thử rơi vào tình huống, thuộc {ev} đợt bơm của {T.s.nunique()} coin · theo năm (đợt bơm): " + " · ".join(f"{y} {v}" for y, v in F.groupby("yr").size().items()))
    print("Chú ý: không tính funding; nến ngày; 'hồi' = giá quay về giá vào (hoà vốn trước phí), 'thanh lý' = chạm mức thanh lý trước khi kịp hồi.")

    print("\n== 1. KẾT CỤC CỦA LỆNH x1 (thanh lý ở 1,96 × giá vào, không nạp thêm) kể từ lúc đang lỗ 70%")
    summ(T, "mọi lệnh thử"); summ(F, "mỗi đợt bơm 1 lệnh (lệnh đầu)")
    for a, b in ((1, 3), (4, 7), (8, 14)):
        summ(T[T.k.between(a, b)], f"vào ngày P+{a}…P+{b}")
    summ(T[T.g >= 1.5], "ngày bơm ≥ 150%"); summ(T[T.xB >= 5], "lúc đó giá đã ≥ 5× đáy trước bơm"); summ(T[(T.k >= 5) & (T.k <= 10) & (T.xB >= 4)], "GẦN FIGHT NHẤT: P+5…P+10, ≥ 4× đáy")
    summ(T[T.dt_ >= 4], "mất ≥ 4 ngày mới tới −70% (leo dần)"); summ(T[T.dt_ <= 1], "tới −70% trong ≤ 1 ngày (bốc thẳng)")
    for y in sorted(T.yr.unique()):
        summ(T[T.yr == y], f"năm {y}")

    print("\n== 2. NẾU NẠP THÊM KÝ QUỸ để đẩy mức thanh lý ra xa (mỗi đợt bơm 1 lệnh) – tỉ lệ vẫn bị thanh lý trước khi giá về giá vào")
    for LQ in LQS:
        summ(F, f"thanh lý ở {LQ:.2f} × giá vào" + (" (không nạp)" if LQ == 1.96 else f" (nạp thêm ≈ {int(round((LQ - 1.96) * 100))}% giá trị lệnh)"), LQ)

    print("\n== 3. HỒI NHANH HAY CHẬM (mỗi đợt bơm 1 lệnh, thanh lý 1,96×): tỉ lệ đã về giá vào sau N ngày kể từ lúc lỗ 70%")
    r, d = F["r1.96"], F["d1.96"].astype(float)
    print("   " + " · ".join(f"≤ {D} ngày: {pct(((r == 'rec') & (d <= D)).mean())}" for D in (1, 3, 7, 14, 30, 60, 90, 180, 365)) + f" · bị thanh lý: {pct((r == 'liq').mean())}")
    hv = F.half.dropna()
    print(f"   hồi được ÍT NHẤT 1 NỬA khoản lỗ (giá về ≤ 1,35 × giá vào) trước khi chạm thanh lý: {pct(hv.mean()) if len(hv) else '—'} (n={len(hv)})")

    print("\n== 4. GIÁ SAU ĐÓ ĐI ĐÂU (không phụ thuộc lệnh; mỗi đợt bơm 1 lệnh; so với giá vào E; lúc xét giá đang ở 1,70 × E)")
    print(f"   đỉnh cao nhất sau đó: trung vị {F.pk.median():.2f}×E (¼–¾: {F.pk.quantile(.25):.2f}–{F.pk.quantile(.75):.2f}) · tới đỉnh sau trung vị {F.pkd.median():.0f} ngày · {pct((F.pk >= 1.96).mean())} đợt vượt 1,96×E · {pct((F.pk >= 3).mean())} vượt 3×E · {pct((F.pk >= 5).mean())} vượt 5×E")
    for D in (7, 14, 30, 60, 90, 180):
        m, cc, b = F[f"mn{D}"].dropna(), F[f"c{D}"].dropna(), F[f"b{D}"].dropna()
        print(f"   sau {D:>3} ngày: giá đóng trung vị {cc.median():.2f}×E (n={len(cc)}) · {pct((cc <= 1).mean())} đợt đóng dưới giá vào · đáy thấp nhất trong khoảng trung vị {m.median():.2f}×E · đã về gần đáy trước bơm (≤ 1,5×B): {pct(b.astype(bool).mean()) if len(b) else '—'}")

    print("\n== 5. TỪNG ĐỢT (mỗi đợt bơm 1 lệnh thử đầu tiên rơi vào tình huống) – thanh lý 1,96× · ext = lên cao nhất so với giá vào · c30/c90 = giá đóng sau 30/90 ngày so với giá vào · đáy = có về ≤ 1,5× đáy trước bơm trong 180 ngày")
    NM = {"liq": "THANH LÝ", "rec": "HỒI", "open": "đang chạy", "delist": "hết dữ liệu", "open365": "chưa ngã ngũ sau 1 năm"}
    for _, x in F.sort_values("td").iterrows():
        d0 = x["d1.96"]
        print(f"   {x.s.replace('USDT', ''):<12} bơm {x.pd_:%d/%m/%y} +{x.g * 100:>4.0f}% · vào P+{x.k:<2} · −70% ngày {x.td:%d/%m/%y} (giá {x.xB:>5.1f}× đáy) → {NM[x['r1.96']]:<9}{'' if d0 is None or pd.isna(d0) else f' sau {int(d0):>3} ngày'} · đỉnh {x.pk:>5.2f}×E"
              f" · c30 {x.c30:>5.2f} · c90 {x.c90:>5.2f} · đáy {'có' if x.b180 else ('—' if x.b180 is None else 'không')}")
    T.to_csv(os.path.join("research_out", "r45_cases.csv"), index=False)


if __name__ == "__main__":
    main()
