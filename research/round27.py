"""Vòng 27 – Bắt râu sập: thêm CHỐT CỨNG khi lời chạm +X bps, còn lại giữ luật cũ (cắt lỗ đuổi 150/100 + hết 60 phút) (Jason 01/12/2026).
Cùng lưới vòng 13 (round8.process). Cách thoát: tr150 (đang chạy) · rpX = tr150 + chốt ở +X bps (X = 200, 250, 300, 400, 500).
Chạy: workflow research.yml, script=round27.py → research_out/round27.json.gz; danh mục: python research/r27_calc.py round27.json.gz"""
import concurrent.futures as cf
import gzip
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round27.log")
os.environ.setdefault("RS_NOCACHE", "1")
import events as E  # noqa: E402
import round6 as R6  # noqa: E402
import round8 as R8  # noqa: E402

R8.RULES = [("tr150", "R", (150, 100))] + [(f"rp{x}", "RP", (150, 100, x)) for x in (200, 250, 300, 400, 500)]

if __name__ == "__main__":
    t00 = time.time()
    syms = E.list_symbols()
    E.log(f"{len(syms)} mã · {R6.MONTHS[0]} → {R6.MONTHS[-1]} + {len(R6.DAYS)} ngày tháng này")
    evs = []
    with cf.ThreadPoolExecutor(32) as ex:
        for k, out in enumerate(ex.map(R8.process, syms)):
            evs += out
            if k % 100 == 0:
                E.log(f"  … {k}/{len(syms)} mã, {len(evs)} cú sốc, {time.time() - t00:.0f}s")
    with gzip.open(os.path.join(E.OUT, "round27.json.gz"), "wt") as f:
        json.dump(evs, f, ensure_ascii=False, default=float)
    E.log(f"{len(evs)} cú sốc · có khớp {sum(1 for e in evs if e['res'])} · {time.time() - t00:.0f}s")
