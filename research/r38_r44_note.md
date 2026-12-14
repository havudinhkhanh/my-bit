# Vòng 38–44 (14–15/12/2026) – ghi chú kết quả kiểm chứng (chỉ số liệu kiểm chứng, không có số tài khoản)

| Vòng | Câu hỏi | Kết quả | Quyết định |
|---|---|---|---|
| 38 | Bắt râu sập: hết 60 phút chưa lời thì gia hạn 5 phút theo xu hướng? | chờ hoà vốn: tổng +57,6% → +45–48%; gia hạn theo xu hướng: không đổi | giữ 60 phút |
| 39 | Short coin bơm bị quét → vào lại sau X giờ / chờ giá quay đầu? | 24 biến thể đều âm (−2,6% … −38%/ô), 17–58% bị quét lần 2 | không vào lại |
| 40 | Short coin bơm + cắt lỗ bảo vệ 1,3× … 1,85× (nến 1 phút) | 150% + chờ trả lại: +26,9% → +28,3%/lệnh ở 1,85×, 0 lệnh cắt oan; 1,3–1,5× hại | thêm tuỳ chọn `swx.pump.sl` (mặc định tắt) |
| 41 | Funding cực âm: giữ 1–60 phút chốt lời nhỏ (lệnh thị trường / lệnh giới hạn / vào trước giờ chốt) | sau giờ chốt: 0/166 cách có lời; lệnh giới hạn: 0/216; vào trước 1 phút: +0,07% (trượt 0,1%), âm khi trượt 0,3% – funding đã nằm sẵn trong giá | không làm |
| 42 | Funding cực âm → Long đúng luật bot + chốt lời sớm +0,5 … +5% | 19.665 lệnh, 75 cách đều âm; chốt sớm tăng tỉ lệ thắng (44% → 94%) nhưng lệnh thua vẫn −8 … −10% | không bật tiền thật |
| 43 | Bắt râu sập: Long vs Short, cắt lỗ chặt hơn, bỏ Short khi coin đang bơm, cỡ theo chiều | đang chạy (cắt 35%): +78,9 bps/chân, thắng 87,9%, tổng +71,5%, sụt 5,5%. Cắt lỗ 25/20/15/10/7%: +64/+57/+46/+37/+26% (kém dần). Bỏ Short khi 24 giờ trước đã +20/30/50%: +61/+65/+67% (kém hơn – Short trên coin đã bơm ≥ 20% lại là nhóm tốt nhất, +180 … +200 bps). Short nửa cỡ: +55% (sụt 4,6%) – không hơn về lời/sụt. 45 ngày cuối: +13,6 bps/chân (giai đoạn yếu: 11/2026 Short −129, 12/2026 Long −39) | không đổi cấu hình |
| 44 | Short coin mới niêm yết – tính lại như vòng 36 | 751 lệnh 01/2023–11/2026: TB +1,7 … +2,1%/lệnh (số cũ +5,7%), cận dưới 90% ≤ 0, mất trắng 8,5%, 2024 lỗ; danh mục 0 … +21%/năm; cắt 1,85×: +2,2 … +2,6% | đổi số trên thẻ, thêm `swx.list.sl`, khuyên tắt tiền thật |

Bài học chung: tỉ lệ thắng cao không nói lên điều gì nếu lệnh thua không có đáy – phải nhìn "tỉ lệ thắng hoà vốn" = lỗ TB ÷ (lời TB + lỗ TB).
