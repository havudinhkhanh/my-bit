"""Gỡ lỗi vòng 36: đếm sự kiện bơm theo năm với từng điều kiện lọc (tạm thời)."""
import os, sys
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
import r30_pump_streak as R30
data = R30.load(); c = {}
for s, df in data.items():
    g = (df.c / df.o - 1).values
    for i in np.where((g >= 1.2) & (df.qv.values >= R30.VOL))[0]:
        y = df.d[i].year; k = c.setdefault(y, [0, 0, 0, 0]); k[0] += 1
        if i >= 3: k[1] += 1
        if i >= 3 and (df.d[i] - df.d[i - 3]).days == 3: k[2] += 1
        if i >= 3 and not (df.d[i:i + 16].diff().dt.days.dropna() != 1).any(): k[3] += 1
        if y == 2024 and k[0] <= 3: print(s, df.d[i], df.d[max(0, i - 3):i + 1].tolist(), df.d.dtype)
print("năm: [tất cả, i≥3, 3 ngày liền trước, 16 ngày liền sau]", c)
