"""SỔ KIỂM CHỨNG trang "Cơ hội hôm nay" – theo dõi THẬT từng cơ hội trang đã đưa ra (không phải thống kê quá khứ).

Mỗi lượt quét (15 phút): cơ hội nào mới xuất hiện → ghi lại đúng như lúc trang hiện (giá vào = giá lúc đó, cắt lỗ, 2 mục tiêu, số liệu lịch sử kèm theo).
Các lượt sau: dùng nến THẬT sau thời điểm ghi, chấm theo đúng luật của thống kê lịch sử (ideas.simulate): chạm mục tiêu 1 → chốt nửa + dời cắt lỗ về
giá vào; chạm mục tiêu 2 / cắt lỗ → đóng; hết 60 nến → đóng theo giá. Kết quả tính theo R (1R = khoảng cắt lỗ), đã trừ phí + trượt như thống kê lịch sử.
→ trang so được "lịch sử nói X" với "thực tế các lần trang gợi ý ra Y". Chỉ dữ kiện, không phải lời khuyên.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from . import ideas

VER = 1
KEEP_DONE = 4000


def _id(x: dict) -> str:
    return f'{x.get("k")}|{x.get("tf")}|{x.get("setup")}|{x.get("side")}|{x.get("sat") or x.get("at")}'


def load(path) -> dict:
    try:
        d = json.loads(path.read_text())
        if d.get("v") == VER:
            return d
    except (OSError, ValueError):
        pass
    return {"v": VER, "since": datetime.now(timezone.utc).isoformat(timespec="seconds"), "open": [], "done": []}


def update(path, items: list[dict], px, now: datetime | None = None) -> dict:
    """items: cơ hội lượt này (đã có edge, avgR…); px(tf, key) → DataFrame nến (date, high, low, close). Ghi lại sổ, trả sổ."""
    now = now or datetime.now(timezone.utc)
    T = load(path)
    seen = {r["id"] for r in T["open"]} | {r["id"] for r in T["done"][-KEEP_DONE:]}
    busy = {(r["k"], r["tf"], r["setup"], r["side"]) for r in T["open"]}      # cùng mã + khung + mẫu hình + chiều đang theo dõi → không ghi trùng
    for x in items:
        i = _id(x)
        sd = 1 if x.get("side") in (1, "long") else -1
        if i in seen or (x.get("k"), x.get("tf"), x.get("setup"), sd) in busy or not (x.get("e") and x.get("s") and x.get("t1")):
            continue
        seen.add(i); busy.add((x.get("k"), x.get("tf"), x.get("setup"), sd))
        T["open"].append({"id": i, "k": x.get("k"), "tf": x.get("tf"), "setup": x.get("setup"), "side": sd,
                          "e": x["e"], "s": x["s"], "t1": x["t1"], "t2": x.get("t2") or x["t1"], "at": x.get("at"),
                          "t0": now.isoformat(timespec="seconds"), "edge": bool(x.get("edge")), "hR": x.get("avgR"), "hW": x.get("win1"), "hN": x.get("n")})
    keep, cache = [], {}
    for r in T["open"]:
        key = (r["tf"], r["k"])
        if key not in cache:
            try:
                cache[key] = px(r["tf"], r["k"])
            except Exception:  # noqa: BLE001
                cache[key] = None
        df = cache[key]
        if df is None or len(df) < 3:
            keep.append(r)
            continue
        t0 = pd.Timestamp(r["t0"]).tz_localize(None) if pd.Timestamp(r["t0"]).tzinfo else pd.Timestamp(r["t0"])
        dates = pd.to_datetime(df["date"])
        dates = dates.dt.tz_localize(None) if getattr(dates.dt, "tz", None) is not None else dates
        i = int(np.searchsorted(dates.values, np.datetime64(t0), side="right")) - 1      # nến đang chạy lúc ghi → chấm từ nến SAU nó
        if i < 0:
            keep.append(r)
            continue
        g = {"i": i, "side": r["side"], "e": r["e"], "s": r["s"], "t1": r["t1"], "t2": r["t2"]}
        if not ((r["side"] == 1 and r["s"] < r["e"] < r["t1"]) or (r["side"] == -1 and r["s"] > r["e"] > r["t1"])):
            continue      # số hỏng (giá đã vượt mục tiêu / cắt lỗ lúc ghi) → bỏ, không tính
        res = ideas.simulate(df.reset_index(drop=True), [g], horizon=60)
        if not res:
            keep.append(r)
            continue
        o = res[0]
        T["done"].append({**r, "R": round(float(o["R"]), 3), "hit1": bool(o["hit1"]), "d1": o.get("d1"), "end": now.isoformat(timespec="seconds")})
    T["open"] = keep[-3000:]
    T["done"] = T["done"][-KEEP_DONE:]
    try:
        path.write_text(json.dumps(T, ensure_ascii=False, separators=(",", ":"), default=str))
    except OSError:
        pass
    return T


def _agg(rows: list[dict]) -> dict:
    if not rows:
        return {"n": 0}
    R = np.array([r["R"] for r in rows], float)
    h = [r["hR"] for r in rows if r.get("hR") is not None]
    hw = [r["hW"] for r in rows if r.get("hW") is not None]
    return {"n": len(rows), "win1": round(float(np.mean([r["hit1"] for r in rows]) * 100), 1), "avgR": round(float(R.mean()), 3),
            "sumR": round(float(R.sum()), 2), "hR": round(float(np.mean(h)), 3) if h else None, "hW": round(float(np.mean(hw)), 1) if hw else None}


def summary(T: dict) -> dict:
    """Gọn để gửi lên trang: tổng, theo khung, theo lợi thế, theo mẫu hình, 20 lệnh vừa chấm."""
    D = T.get("done", [])
    by = lambda f: {k: _agg([r for r in D if f(r) == k]) for k in sorted({f(r) for r in D if f(r) is not None})}  # noqa: E731
    sm = {"since": T.get("since"), "open": len(T.get("open", [])), "all": _agg(D), "tf": by(lambda r: r.get("tf")),
          "edge": by(lambda r: "y" if r.get("edge") else "n"), "setup": by(lambda r: r.get("setup")),
          "recent": [{k: r.get(k) for k in ("k", "tf", "setup", "side", "R", "hit1", "edge", "end", "hR")} for r in D[-20:][::-1]]}
    return sm
