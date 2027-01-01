"""Kiểm chứng hằng tháng Bắt râu sập (vòng 7) trong 1 lần chạy CI: round7.py → r7_analyze.py + r7_port.py (t60 và tr150) + r7_extra.py (so với thiết lập đang chạy).
Kết quả đầy đủ ở research_out/r7_monthly.txt; dòng cuối log là bản gzip+base64 của tệp đó (đọc được qua log CI khi không tải được artifact).
Chạy: workflow research.yml với script=r7_monthly.py"""
import base64, gzip, os, subprocess, sys
OUT = "research_out"; os.makedirs(OUT, exist_ok=True)
subprocess.run([sys.executable, "research/round7.py"], check=False)
J = os.path.join(OUT, "round7.json.gz"); txt = []
for args in (["research/r7_analyze.py", J], ["research/r7_analyze.py", J, "tr150"], ["research/r7_port.py", J, "t60"], ["research/r7_port.py", J, "tr150"]):
    r = subprocess.run([sys.executable, *args], capture_output=True, text=True)
    txt.append(f"===== {' '.join(args)} (rc {r.returncode})\n{r.stdout}{r.stderr[-3000:]}")
r = subprocess.run([sys.executable, "research/r7_extra.py"], capture_output=True, text=True)
txt.append(f"===== research/r7_extra.py (rc {r.returncode})\n" + (open(os.path.join(OUT, "r7_extra.txt")).read() if os.path.exists(os.path.join(OUT, "r7_extra.txt")) else r.stderr[-3000:]))
s = "\n".join(txt); open(os.path.join(OUT, "r7_monthly.txt"), "w").write(s); print(s)
print("R7B64:" + base64.b64encode(gzip.compress(s.encode())).decode())
