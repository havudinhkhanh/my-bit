"""Bổ sung cho kiểm chứng hằng tháng: chạy round7.py rồi so các phương án với THIẾT LẬP ĐANG CHẠY trong danh mục thật của r7_port
(tối đa 6 lệnh, dừng ngày 3%). Từ 29/12/2026 đang chạy = "cur": Long đuổi lời tr150, Short giữ đủ 60 phút, cỡ Short 50% so với Long
(+ lọc 15 phút chỉ Short, 6 giờ, dao rơi 10%, khối lượng ≥ 8×). Dòng cuối log = gzip+base64 kết quả. Chạy: research.yml script=r7_extra.py"""
import base64, contextlib, gzip, io, os, runpy, subprocess, sys
OUT = "research_out"; os.makedirs(OUT, exist_ok=True)
if not os.path.exists(os.path.join(OUT, "round7.json.gz")):
    subprocess.run([sys.executable, "research/round7.py"], check=False)
buf = io.StringIO()
for EX in ("cur", "tr150", "t60"):
    sys.argv = ["r7_port.py", os.path.join(OUT, "round7.json.gz"), EX]
    with contextlib.redirect_stdout(io.StringIO()):
        g = runpy.run_path("research/r7_port.py")
    E, run = g["E"], g["run"]; V8, f6, r15s, kn = g["V8"], g["f6"], g["r15s"], g["kn"]; C = V8 & f6 & r15s & kn
    lab = {"cur": "Long tr150 · Short giữ 60p cỡ 50% (ĐANG CHẠY từ 29/12)", "tr150": "tr150 cả 2 chiều, Short cỡ 100% (mốc tháng trước)", "t60": "giữ 60p cả 2 chiều"}[EX]
    with contextlib.redirect_stdout(buf):
        print(f"\n===== thoát {EX}: {lab} · bộ lọc ĐANG CHẠY (≥8× · 6 giờ · 15 phút chỉ Short · dao rơi 10%)")
        run(C, name="ĐANG CHẠY")
        run(C & (E.side > 0), name="  – chỉ Long"); run(C & (E.side < 0), name="  – chỉ Short")
        for cap in (8, 10, 12): run(C, cap=cap, name=f"tối đa {cap} lệnh cùng lúc")
        run(V8 & r15s & kn, name="bỏ lọc 6 giờ")
        run(V8 & r15s & kn, cap=10, name="bỏ lọc 6 giờ + tối đa 10")
        run(f6 & r15s & kn & (E.vx >= 5), name="khối lượng ≥ 5× (thay 8×)")
        run(f6 & r15s & kn & (E.vx >= 6), name="khối lượng ≥ 6× (thay 8×)")
        run(V8 & f6 & kn, name="bỏ lọc 15 phút (cả 2 chiều)")
        run(V8 & f6 & r15s & (E.r4h > -500), name="dao rơi chặt hơn 5%")
        for N in (8, 12): run(C & (E.br10 < N), name=f"+ chặn khi ≥ {N} coin khác sốc/10p")
        run(C, dstop=1e9, name="không dừng ngày")
        if EX == "cur":
            G = run.__globals__; print("\n-- riêng Short (Long giữ tr150)")
            for sex, ssz in (("t60", 1.0), ("tr150", 0.5), ("tr150", 1.0), ("t90", 0.5)):
                G["SEX"], G["SSZ"] = sex, ssz; run(C, name=f"Short thoát {sex}, cỡ {ssz * 100:.0f}%")
            G["SEX"], G["SSZ"] = "t60", 0.5
            run(C & (E.side > 0), cap=6, name="bỏ hẳn Short (chỉ Long)")
s = buf.getvalue(); open(os.path.join(OUT, "r7_extra.txt"), "w").write(s); print(s)
print("R7B64:" + base64.b64encode(gzip.compress(s.encode())).decode())
