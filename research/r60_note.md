# Vòng 60 (29/12/2026) – Bắt râu sập: thử ra ở từng mốc 15 giây, 0 → 2 giờ (01/2023 → 27/12/2026)

Dữ liệu: 27.529 cú sốc qua bộ lọc bot, 798 mã (cả mã đã huỷ niêm yết), theo từng giao dịch thật; 10.425 chân bot thật sự khớp. Ròng = trừ phí, trượt 10 bps, funding.
Dựng dữ liệu: `round60.py` (workflow tick.yml, 20 máy) · tính: `r60_calc.py`. Đối chiếu vòng 25: cùng 6.168 chân, giữ 60 phút +129,5 (cũ +131), đuổi lời +95,1 (cũ +96).

## Từng chân (bps ròng TB)
0:15 −30 · 1:00 −23 · 1:45 +4 · 3:00 +59 · 6:00 +82 · 12:00 +110 · 18:00 +117 · 30:00 +105 · 45:00 +145 · 60:00 +138 · 75:00 +154 · **90:30 +167 (đỉnh)** · 105:00 +157 · 120:00 +150
- Hơn 60 phút: +28 [0 … +57]; chỉnh theo việc chọn trong 480 mốc p ≈ 0,33. Bỏ 10 ngày lớn nhất còn +3; 2026: 127 so với 126. → 45–120 phút là một mặt bằng, không có "giây vàng".
- Ra trước ~2 phút: lỗ. 45 phút hơn 30 phút +40 [+22 … +57].
- Long: +175 ở phút 60 [+64 … +251]. Short: +17 [−38 … +72] – chưa chứng minh được lợi thế ở bất kỳ mốc nào.
- Vào trễ: lợi thế của Long mất gần hết sau 3–4 phút.

## Danh mục (3,75% mỗi mức, tối đa 9 cú KỂ CẢ đang chờ khớp, trượt 10, trung vị 12 lần xếp ngẫu nhiên)
| Luật | Tổng 4 năm | Sụt tối đa | Ngày tệ | 2023/24/25/26 |
|---|---|---|---|---|
| đang chạy | +77% | 16,0% | −9,6% | 9/16/9/29 |
| giữ 60 phút | +139% | 29,2% | −22,0% | 19/22/11/48 |
| giữ 90 phút | +149% | 31,6% | −22,0% | 26/26/23/26 |
| Long như cũ · Short giữ 60 | +131% | 16,4% | −9,6% | 12/16/29/39 |
| **Long như cũ · Short giữ 60, nửa cỡ** | **+112%** | **13,7%** | −9,6% | 14/18/15/38 |
Trượt 30 bps: đang chạy +15%, đề xuất +51%.

- Lỗi đã sửa: `port()` cũ chỉ đếm cú đã khớp vào giới hạn 9 → cao hơn thực tế 20–45 điểm. Các vòng trước dùng cách đếm này cũng cao tương tự.
- Không hiệu quả: cắt sớm khi còn lỗ ở phút X (0/189 cách hơn ở 2023–24), nới đuổi lời, giảm cỡ khi cả nhóm sập.
- Dè dặt: Short giữ 60 hơn đuổi lời +29 bps [0 … +56], cả 4 năm cùng dấu; vòng 43 (22 tháng) không thấy Short nửa cỡ tốt hơn. Đã thử > 100 luật.
