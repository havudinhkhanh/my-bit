"""So EDEN (đang Short) với EVAA (bị quét 29/11/2026): nến ngày + nến 4 giờ 30 ngày gần nhất, khối lượng, % so với ngày bơm (Jason 09/12/2026)."""
import datetime as dt
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("RS_LOG", "round32.log")
import events as E  # noqa: E402
import r30_pump_streak as R30  # noqa: E402

T = dt.date.today()
for sym in ("EDENUSDT", "EVAAUSDT"):
    L = []
    for k in range(40, 0, -1):
        d = (T - dt.timedelta(days=k)).isoformat()
        x = R30.fetch_d(sym, "daily", d)
        if x is not None:
            L.append(x)
    if not L:
        print(sym, "không có dữ liệu"); continue
    D = pd.concat(L).drop_duplicates("d").sort_values("d").reset_index(drop=True)
    D["g"] = (D.c / D.o - 1) * 100
    print(f"\n== {sym} – nến ngày (UTC)")
    for r in D.itertuples():
        print(f"  {r.d:%d/%m} mở {r.o:<10.5g} cao {r.h:<10.5g} thấp {r.l:<10.5g} đóng {r.c:<10.5g} {r.g:+7.1f}%  khối lượng {r.qv / 1e6:8.1f} triệu USD  (cao/thấp trong ngày {r.h / r.l:.2f}×)")
    lo = D.l.min(); print(f"  đáy 40 ngày {lo:.5g} · đỉnh {D.h.max():.5g} · đỉnh/đáy {D.h.max() / lo:.1f}× · giá cuối / đáy {D.c.iloc[-1] / lo:.1f}×")
