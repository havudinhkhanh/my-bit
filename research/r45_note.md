# Vòng 45 / 45b (15/12/2026) – coin bơm chạy xa kiểu FIGHT: lịch sử sau đó ra sao (chỉ số liệu giá công khai, không có số tài khoản)

Câu hỏi: coin đã bơm, lệnh Short bị kéo lỗ ≥ 70% / giá đã ≥ 8–12× đáy và còn lập đỉnh mới – trước đây có chưa, sau đó hồi hay chạy tiếp, có về đáy không.

| Vòng | Cách đo | Kết quả chính |
|---|---|---|
| 45 (`r45_runaway_short.py`) | nến ngày, 937 mã (kể cả đã huỷ niêm yết), lệnh Short thử ở P+1…P+14 sau ngày bơm ≥ 100%, xét từ lúc lỗ ≥ 70% | 86 đợt / 71 coin (79 đợt thuộc 2025–26). x1 không nạp thêm: 53–64% bị thanh lý trước khi về giá vào; đã qua ngày đầu chạm −70%: 37% (n=67); trụ thêm 3 ngày: 24% (n=33). Đẩy mức thanh lý ra 2,5× / 3× / 4× / 6× giá vào: 33–44% / 15–34% / 9–21% / 7–12%. 16/39 đợt đã về giá vào sau đó lại vượt mức thanh lý cũ trong 1 năm |
| 45b (`r45b_runup_path.py`) | nến 1 giờ giá đánh dấu (giờ thiếu vá bằng giá khớp), 301 đợt tăng ≥ 4× trong ≤ 30 ngày, mốc xét = đỉnh đóng cửa mới ở ≥ M× đáy sau ≥ d ngày | Lên thêm +45% TRƯỚC khi xuống −33%: ≥ 8× sau ≥ 7 ngày 52% (90%: 43–61, n=75) · ≥ 12× sau ≥ 7 ngày 58% (46–69, n=45) · ≥ 12× sau ≥ 14 ngày 57% (43–70, n=35); mức hoà của Short giữa 2 mốc là 42%. Ngã ngũ nhanh (trung vị 2–4 ngày). Lên trước → đỉnh sau đó trung vị 2,3–4,2× giá lúc xét; xuống trước → sau 30 ngày trung vị 0,39–0,65× |

- Về gần đáy (≤ 1,5× đáy, Kaplan–Meier, ô ≥ 12× sau ≥ 7 ngày): 2025–26 là 24% / 56% / 65% sau 30 / 90 / 180 ngày; 2020–22 là 0% / 0% / 6% (thị trường tăng – coin giữ mặt bằng giá mới).
- Giá đóng sau 30 ngày so với giá lúc xét (2025–26): trung vị 0,33–0,47×, 67–79% đợt thấp hơn; nhưng trước đó 30–47% đợt còn lên ≥ 2× giá lúc xét.
- Funding 14 ngày phía Short (2025–26, ≥ 12× đáy): trung vị −1 … −3%, 44% đợt phải trả ≥ 5%, 24–31% trả ≥ 20% (COAI, MYX, RIVER, LAB, PIPPIN, RAVE trả 70–170%); 2020–22 không đợt nào trả ≥ 5%.

Bài học:
- Short coin đã chạy ≥ 8–12× đáy và còn lập đỉnh mới KHÔNG có lợi thế thống kê ở khung vài ngày: tỉ lệ "lên thêm 45% trước" (52–58%) cao hơn mức hoà (42%). Phần giá rơi về chỉ đến ở khung 30–180 ngày và phải chịu được đoạn chạy tiếp trước đó.
- Nến ngày thổi phồng tỉ lệ thanh lý (giá xuyên 1,70× và 1,96× giá vào trong cùng 1 nến) và tỉ lệ về đáy (lệnh thử vào muộn có giá vào gần đáy) – câu hỏi kiểu này phải đo theo đường giá nến giờ.
- Kho data.binance.vision thiếu giờ trong nến giá đánh dấu ở 01/07/2021, 24/07/2021, 02/10/2022, 24/02/2023, 29/06/2026 → luôn vá bằng nến giá khớp; coin huỷ niêm yết có đoạn nến phẳng ở cuối → phải cắt.
- Lịch sử chỉ có ~47 đợt ≥ 12× đáy: không đủ để phân biệt 50% với 42% (cần ~240 đợt) → dừng đào sâu ở đây.
