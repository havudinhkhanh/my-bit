# Nhật ký phòng thử nghiệm phương pháp

Mỗi lượt tìm (4 ngày/lần) ghi 1 mục: đã tìm ở đâu, thêm ứng viên nào, bỏ ý tưởng nào & vì sao. Kết quả chấm nằm ở `site/lab.json`.

## 26/11/2026 – lượt đầu (dựng máy)
Tìm: arXiv (2510.14435 "Cryptocurrency as an Investable Asset Class", 2602.11708 "AdaptiveTrend", 2212.06888 "Fundamentals of Perpetual Futures"), Quantpedia (mùa vụ trong ngày của BTC), "Catching Crypto Trends" (Zarattini, Pagani, Barbon), Keyrock (16.000 lần mở khoá token).
Thêm 6 ứng viên: `trend6h` (AdaptiveTrend rút gọn, chỉ Long – không có vốn hoá nên xếp theo khối lượng, bỏ chân Short coin nhỏ), `dcens` (9 kênh Donchian, cỡ lệnh theo biến động), `xmom14` (động lượng chéo 2 tuần – bài 2510.14435: +2,1%/tuần gộp sau 2020 trên spot), `xcarry` (funding thấp mua / cao bán), `xrev1` (đảo chiều 1 ngày), `seas2123` (BTC 21–23h UTC).
Bỏ / chưa làm: biến động thấp, beta, khối lượng, động lượng 12–24 tuần (bài 2510.14435: không có ý nghĩa sau 2020); chênh giá giữa các sàn (không thực thi được); bán trước mở khoá token & đánh ngược tỉ lệ Long/Short → QUEUE (thiếu dữ liệu).

## 26/11/2026 – bổ sung: hiệu ứng theo LỊCH (Jason: "lệnh nên đánh trong tuần / cuối tuần cũng nên nghiên cứu")
Thêm 3 ứng viên: `wkend` (chỉ giữ thứ Bảy + Chủ nhật), `wkday` (chỉ thứ Hai → thứ Sáu), `dowwf` (mỗi tháng chọn lại thứ tốt / thứ xấu từ 365 ngày trước, không biết trước).
Bắt râu sập theo lịch (`research/hook_calendar.py` → `hook_calendar.md`, 4.442 lệnh mô hình 01/2025 → 11/2026): cuối tuần so với trong tuần KHÔNG khác (chênh +11 bps, p = 0,86);
theo khung giờ VN: 12–18h tốt nhất (+190 bps, cả 2025 lẫn 2026; chênh +103 so với phần còn lại, p = 0,06), 0–6h yếu nhất (+32; p = 0,09), 18–24h yếu trong 90 ngày gần nhất (−11) – chưa đủ chắc để thành luật, cần kiểm bằng dữ liệu khớp lệnh thật.

## 26/11/2026 – rà soát độc lập `xmom14` (research/lab_diag.py) & bản bền `xmomr`
Sửa lỗi máy chấm: phí kéo tỉ trọng mỗi ngày trước đây tính thiếu (`lab.pnl`, xmom14 −1,8%/năm). Không có nhìn trước.
Kết luận về `xmom14`: không phải lỗi mã, nhưng con số +64%/năm phần lớn là may – đổi danh mục thứ khác cho 12 tháng −42% … +66% (thứ Hai +167%); 5 mã = 65% lời; bỏ 20 ngày tốt nhất còn −1%;
funding của các coin bị ép giá chiếm 40% lời; từ 2026 rổ "40 mã lớn" có ~9 hợp đồng cổ phiếu / hàng hoá (nay quá nửa). Kỳ vọng hợp lý 1× vốn: +10–20%/năm, sụt 25–45%.
Bản chia 7 phần + chỉ coin + nghịch biến động (chẩn đoán): Sharpe 1,38, +44%/năm, sụt 23%; kiểm lùi 07/2021 → 06/2023: Sharpe 0,95 – nhưng lookback 14 ngày là đỉnh lẻ (7: 0,49 · 28: 0,59).
→ Thêm `xmomr` ĐĂNG KÝ TRƯỚC, không dò: chỉ coin · điểm = trung bình thứ hạng 7/14/28 ngày · 7 phần theo thứ · nghịch biến động · tối đa 5%/mã.
Đổi luật trạng thái: trượt cổng kiểm lịch sử thì chuyển "loại" kể cả đang theo dõi; đã loại vẫn chấm lại mỗi lượt, qua lại cổng thì quay về theo dõi (tính lại từ đầu).
Việc còn để ngỏ: mặt nạ "chỉ coin" chuẩn từ exchangeInfo; chấm từ 2021 (LAB_START=2021-01); thêm cổng độ bền (7 phần, kẹp ±30%, trễ 1 ngày, tỉ trọng 5 mã lớn nhất) – chờ Jason quyết.

## 29/11/2026 – lượt tìm định kỳ
Tìm (13 lượt tìm, 9 nguồn mở được): arXiv q-fin 2026 (2611.01951 "The Cryptocurrency Trend Factor Revisited", 2604.26747 "Constrained LLM Agents", 2512.22476 "AutoQuant", 2601.07664 "Crypto Pricing with Hidden Factors", 2607.09426 "The Quarter-Hour Effect"); Quantpedia (mọi bài crypto 05/2025 → 11/2026); Concretum (mùa vụ của bám xu hướng trong ngày BTC); Robot Wealth (YOLO / carry); Unravel; Artemis ("BTC Regime-Gated Alt Factor Strategy"); GitHub crypto-stat-arb; OI / tỉ lệ Long/Short (không ra nghiên cứu độc lập nào).
Thêm 1 ứng viên: `macdmt` – BTC MACD hai khung (https://quantpedia.com/how-to-design-a-simple-multi-timeframe-trend-strategy-on-bitcoin/, Gemini 12/2018 → 11/2025, bản 3: Sharpe 1,07, Calmar 0,87, KHÔNG tính phí). Tham số đúng theo bài (12, 26, 9), dùng giá mở từng giờ của BTC, trừ 6 bps mỗi chiều. Vào/ra trong ngày → không có ma trận W, chưa có công tắc.
  Kiểm nhìn trước trên dữ liệu ngẫu nhiên (seed 3 / 5 / 11): trước phí +0,044 / −0,083 / +0,052 %/ngày (t = 1,2 / −2,4 / 1,2) – không có lợi thế giả; ~170–200 lệnh/năm.
Vào QUEUE (thiếu dữ liệu / thiếu luật): "Monday Asia Open Effect" của Concretum (luật vào/ra của tổ hợp không công bố); dòng lệnh đầu mỗi 15 phút → hướng giá 4–12 giờ (arXiv 2607.09426, cần aggTrades 10 giây, bài chưa có chiến lược sau phí; riêng phần dự báo 10 giây chỉ ~0,5 bps/lệnh, bằng 1/10 phí taker → bỏ).
Bỏ & vì sao:
- CTREND "Revisited" (2611.01951): bản sửa đủ lỗi của nhân tố xu hướng 28 chỉ báo chỉ còn Sharpe 0,01 trên toàn bộ coin, sau phí âm; số liệu dừng 06/2022; cần vốn hoá → không đáng viết lại.
- Constrained LLM Agents (2604.26747): nhân tố tốt nhất không công bố công thức, lời nằm ở coin nhỏ (bản theo vốn hoá "kém"), bảng phí mâu thuẫn (0,1% phí → +1,6%/năm).
- AutoQuant (2512.22476): tự nhận "no alpha claim"; BTC sau 2024 thua mua-rồi-giữ; xác suất khớp quá khứ 0,586.
- Artemis BTC regime-gated: 5 tín hiệu chế độ BTC không công bố, 7 mã chọn sau khi biết kết quả, 112 cấu hình dò trên cùng mẫu (Monte Carlo trung vị Sharpe 0,77).
- Quantpedia "Pre-Holiday Drift" cho BTC: tự bài chỉ Sharpe > 0,6 (dưới cổng 1,0), đo trên ETF BITO, vài lệnh/năm → không thêm cho có.
- crypto-stat-arb (GitHub): đảo chiều phần dư so với BTC theo giờ trên 12 cặp – trùng hướng đã thử (đảo chiều 1 ngày, lệch nhịp BTC), mẫu ngắn & mô tả không khớp, tham số từ lưới dò.
- Quantpedia xoay vòng BTC ↔ NASDAQ / vàng, "Halving clock": cần tài sản ngoài crypto hoặc không có kiểm chứng.
- Không đọc được: Unravel "Cross-Sectional Alpha Factors" (chuyển tên miền, bị chặn), Robot Wealth YOLO (trả tiền), "Cryptocurrency momentum has (not) its moments" (Springer chặn) → thử lại lượt sau.
