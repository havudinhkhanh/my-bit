"""📊 Báo cáo tối (app/nightreport.py): dựng từ sổ lệnh + nhật ký bot, không cần D1 hay mạng.
Chạy: python -m unittest discover -s tests -p 'test_*.py'
"""
import pathlib
import sys
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import nightreport as nr  # noqa: E402

NOW = datetime(2026, 12, 23, 13, 50)          # 20:50 giờ VN


def row(strat, sym, side, pnl, t_out, why="MANUAL", hold=20, lab=None, env="live", fee=0.01):
    t1 = (t_out - timedelta(minutes=hold)).isoformat(timespec="seconds")
    return [env, strat, sym, side, 1, 1.0, 1.0, t1, t_out.isoformat(timespec="seconds"), fee, 0, pnl, why, 1, None, None, None, None, lab]


LEDGER = [
    row("man", "AAA:F", -1, 1.0, NOW - timedelta(hours=2), hold=10),
    row("man", "BBB:F", -1, 2.0, NOW - timedelta(hours=3), "EXCH", hold=12),
    row("hook", "BBB:F", -1, -0.5, NOW - timedelta(hours=4), "PEAK", hold=41),
    row("hook", "CCC:F", -1, 0.25, NOW - timedelta(hours=5), "UX", hold=3),
    row("q_lab", "DDD:F", -1, -3.0, NOW - timedelta(hours=6), "GONE", hold=180, lab="xmom14"),
    row("man", "EEE:F", 1, 9.0, NOW - timedelta(hours=30), hold=5),              # ngoài 24 giờ
    row("hook", "FFF:F", 1, 5.0, NOW - timedelta(hours=1), env="paper"),         # sàn thử: bỏ
]
LOG = [{"t": (NOW - timedelta(hours=h)).isoformat(timespec="seconds"), "k": "info", "m": m} for h, m in [
    (1, "🪝 AAA sập 1851 bps – BỎ QUA: dao rơi: 4 giờ qua giá đã đi ngược hướng lệnh -14.7% – không bắt"),
    (2, "🪝 BBB vọt 429 bps – BỎ QUA: coin đã có 2 cú sốc khác trong 6 giờ qua – đang bơm/xả liên tục, không bắt"),
    (3, "🪝 CCC vọt 499 bps – BỎ QUA: 15 phút trước đó giá vừa giảm 10.5% – cú sốc là xả sau bơm, ít bật lại, không bắt"),
    *[(4 + i / 10, "🪝 DDD sập 333 bps (z 22.4) → chờ mua ở 0.0007 / 0.0006") for i in range(6)],
    *[(5 + i / 10, "🪝 DDD: hết 8 phút giá không xuống tới lệnh chờ – huỷ") for i in range(5)],
    (30, "🪝 OLD sập 500 bps – BỎ QUA: dao rơi: cũ"),
]]


class Build(unittest.TestCase):
    def setUp(self):
        self.r = nr.build(LEDGER, LOG, NOW, {"xmom14": "Mạnh mua – yếu bán, 2 tuần"})

    def test_chi_lenh_that_trong_24_gio(self):
        self.assertEqual(self.r["n"], 5)
        self.assertAlmostEqual(self.r["pnl"], -0.25, places=2)

    def test_gom_theo_cach_choi_va_phuong_phap(self):
        by = {g["k"]: g for g in self.r["by"]}
        self.assertEqual(by["man"]["n"], 2)
        self.assertAlmostEqual(by["man"]["pnl"], 3.0)
        self.assertEqual(by["hook"]["why"], {"PEAK": 1, "UX": 1})
        self.assertIn("Mạnh mua – yếu bán, 2 tuần", by["q_lab:xmom14"]["name"])
        self.assertEqual(self.r["by"][0]["k"], "man")            # lời nhiều nhất đứng đầu

    def test_tin_hieu_bo_qua_va_lenh_cho(self):
        s = self.r["skips"]
        self.assertEqual(s["n"], 3)
        self.assertEqual(s["why"], {"dao rơi": 1, "coin có nhiều cú sốc liền nhau": 1, "xả sau bơm": 1})
        self.assertEqual((s["wait"], s["cancel"]), (6, 5))
        self.assertEqual(s["ex"][-1]["t"], "23/12 19:50")        # giờ VN

    def test_bai_hoc_co_so_lieu(self):
        L = " ".join(self.r["lessons"])
        self.assertIn("5 trên 6 lệnh chờ", L)
        self.assertIn("đỉnh nhịp nảy vẫn lỗ", L)
        self.assertIn("mất trên sàn", L)

    def test_chu_bao_cao(self):
        t = self.r["text"]
        self.assertTrue(t.startswith("Báo cáo tối 23/12: 24 giờ qua có 5 lệnh tiền thật đóng, tổng −0,25 USDT sau phí."))
        self.assertIn("✋ Lệnh tay: 2 lệnh, +3,00 USDT", t)
        self.assertIn("Hệ số lời:", t)

    def test_kpi(self):
        K = nr.kpis([r for r in LEDGER if r[0] == "live"], "2026-12-23")
        self.assertEqual(K["n"], 6)
        self.assertAlmostEqual(K["pf"], round(12.25 / 3.5, 2))
        self.assertEqual(K["hold_win"], 10)       # 3, 5, 10, 12 phút → phần tử giữa
        self.assertEqual(K["hold_loss"], 180)     # 41, 180

    def test_khong_co_lenh(self):
        r = nr.build([], [], NOW)
        self.assertEqual(r["n"], 0)
        self.assertIn("không có lệnh tiền thật nào đóng", r["text"])
        self.assertIsNone(r["kpi"])


class Due(unittest.TestCase):
    def test_tu_2045_gio_vn_moi_ngay_mot_lan(self):
        self.assertFalse(nr.due(datetime(2026, 12, 23, 13, 44), None))           # 20:44 VN
        self.assertTrue(nr.due(datetime(2026, 12, 23, 13, 45), None))            # 20:45 VN
        self.assertFalse(nr.due(datetime(2026, 12, 23, 14, 0), {"d": "2026-12-23"}))
        self.assertFalse(nr.due(datetime(2026, 12, 23, 17, 1), {"d": "2026-12-23"}))   # 00:01 VN hôm sau: chờ tới 20:45
        self.assertTrue(nr.due(datetime(2026, 12, 24, 13, 50), {"d": "2026-12-23"}))


class Run(unittest.TestCase):
    def test_chi_quan_tri_vien_luu_va_bao_mot_lan(self):
        import json

        class BE:
            def __init__(self):
                self.data = {(1, "scalpledger"): json.dumps({"rows": LEDGER}), (1, "scalpstate"): json.dumps({"log": LOG})}

            def q(self, sql, p=None):
                if "json_extract(value, '$.log')" in sql:
                    return [{"lg": json.dumps(json.loads(self.data[(p[0], "scalpstate")])["log"])}], {}
                if "INSERT INTO user_data" in sql:
                    self.data[(p[0], p[1])] = p[2]
                    return [], {}
                if "key IN" in sql:
                    return [{"key": k, "value": v} for (u, k), v in self.data.items() if u == p[0] and k in p[1:]], {}
                return [], {}
        be, sent = BE(), []
        us = [{"id": 1, "role": "admin"}, {"id": 2, "role": "user"}]
        self.assertEqual(nr.run(be, us, {}, lambda u, it: sent.append((u["id"], it)), now=NOW), 1)
        self.assertEqual([u for u, _ in sent], [1])
        self.assertTrue(sent[0][1][0]["title"].startswith("📊 Báo cáo tối 23/12"))
        self.assertEqual(json.loads(be.data[(1, "nightrep")])["last"]["n"], 5)
        self.assertEqual(nr.run(be, us, {}, lambda u, it: sent.append(it), now=NOW + timedelta(minutes=15)), 0)     # đã làm hôm nay
        v = json.loads(be.data[(1, "nightrep")])
        self.assertEqual([x["d"] for x in v["reps"]], ["2026-12-22", "2026-12-23"])          # lần đầu: dựng lại tối 22/12 (lệnh EEE:F) từ sổ lệnh
        self.assertTrue(v["reps"][0]["backfill"])
        self.assertNotIn("trades", v["reps"][-1])                                               # nhật ký bỏ danh sách từng lệnh cho gọn
        self.assertEqual([h["d"] for h in v["hist"]], ["2026-12-22", "2026-12-23"])
        # tối hôm sau: thêm vào nhật ký, không dựng lại nữa
        self.assertEqual(nr.run(be, us, {}, lambda u, it: sent.append(it), now=NOW + timedelta(days=1)), 1)
        v = json.loads(be.data[(1, "nightrep")])
        self.assertEqual([x["d"] for x in v["reps"]], ["2026-12-22", "2026-12-23", "2026-12-24"])
        self.assertEqual(v["last"]["d"], "2026-12-24")


if __name__ == "__main__":
    unittest.main()
