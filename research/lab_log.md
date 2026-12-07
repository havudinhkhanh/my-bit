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

## 30/11/2026 – nhìn lại tuần 23/11 → 29/11 (lượt thứ Hai hằng tuần)
NHÌN LẠI = đã biết kết quả → chỉ để gợi giả thuyết, không phải bằng chứng. Số của tuần là TẠM TÍNH tới 28/11 (tệp ngày 29/11 của Binance chưa có lúc chạy; ô kiểm chứng sẽ tự tính lại ở lượt sau).
Bối cảnh: BTC −3,1% (6 ngày), 100 mã lớn: 52 tăng / 48 giảm, trung vị +0,5% – chững lại sau 8 tuần giảm liên tiếp của rổ coin lớn. Tin trong tuần (chưa đối chiếu được hết): quỹ ETF BTC ở Mỹ bị rút ròng, tâm lý "sợ hãi tột độ".
Kiểu chơi của bot (site/verify.json): RSI(2) +203 bps/lệnh (23 lệnh, thắng 83%) · Short coin vừa bơm +28,7% (1 lệnh) · Cặp coin −3 bps/lệnh · ORB −52 bps/lệnh (47 lệnh) · Short coin mới niêm yết −9,6%/lệnh (2 lệnh) ·
Bắt râu sập (mô hình) −85 bps/lệnh, ≈ −4,7% tài khoản, thắng 71%: 6 lệnh lỗ nặng nhất đều là hợp đồng cổ phiếu (SKDD −2231, SOXS −1307, NBIS −1237, CRWV −1176, IREN −831, MUU −800 bps); bỏ 6 lệnh này thì 43 lệnh còn lại ≈ +79 bps/lệnh.
Tệp mới `research/week_scan.py` (chạy qua research.yml; `--synthetic` để thử): ~24 nhóm luật cố định × Long/Short – thứ trong tuần, khung 6 giờ, cỡ coin, sau cú tăng/giảm mạnh, funding, đà 14 ngày, ngày BTC hôm trước – in tuần cần xem và chính nhóm đó ở 8 tuần trước.
Kết quả quét (ròng, 1× vốn): lời nhất là các nhóm 1 ngày (Short rổ lớn thứ Ba +7,1%, Long thứ Hai +6,0% – 8 tuần trước âm, coi như may). Nhóm vừa lời tuần này vừa dương ≥ 5/8 tuần trước: Long sau ngày giảm ≥ 10% (+4,9%; TB trước +10,3%, dao động −27 … +62%/tuần),
Short sau ngày tăng ≥ 20% (+4,1%; TB trước +4,4%), Short nhóm yếu nhất 14 ngày (+3,9%; 6/8 – nhưng 8 tuần đó thị trường giảm liên tục, Short gì cũng lời → không tính), Short rổ lớn thứ Năm (+1,1%).
Thêm 2 ứng viên (ngưỡng 10% / 20% viết trong week_scan.py TRƯỚC khi xem kết quả, không dò; chỉ coin; chia đều, tối đa 20%/mã; giữ 1 ngày; qua `_out(D, W)`):
- `dip10` – Long coin hôm qua giảm ≥ 10%: KHÔNG đạt. Sharpe 0,65, +88%/năm trung bình nhưng sụt tối đa 83,5%, bỏ 5 ngày tốt nhất thì lỗ; theo năm 2023 −39% · 2024 −10% · 2025 +192% · 2026 −3%; funding nhận được chiếm phần lớn lời (0,14%/ngày trên 0,24%/ngày).
- `fade20` – Short coin hôm qua tăng ≥ 20%: KHÔNG đạt. Sharpe −0,48, cả giai đoạn −98,8%, ngày xấu nhất −63%; trả funding 0,24%/ngày.
  Kiểm trên dữ liệu ngẫu nhiên (seed 3 / 5 / 11), trước phí: dip10 +0,034 / +0,011 / −0,035 %/ngày (t = 1,0 / 0,4 / −1,0); fade20 ≈ 0 (1–2 ngày có lệnh) – không có lợi thế giả.
Lưu ý: `dip10` cả giai đoạn dương (+55%) nên web tự hiện 2 công tắc theo cơ chế sẵn có – mặc định TẮT, không ai bật; nó trượt cổng và từng sụt 83%.
Để lượt sau: kiểm "Bắt râu sập bỏ hợp đồng cổ phiếu" bằng mô hình nến 1 phút (round22) trên toàn bộ 01/2025 → nay – máy chấm theo ngày không làm được; giả thuyết "chỉ bắt cú sập khi nhiều coin cùng sốc" của tuần 16/11 cũng còn chờ cùng lý do.

## 01/12/2026 – lượt tìm định kỳ
Tìm (12 lượt tìm, 8 nguồn mở được): arXiv q-fin 2026 (2608.21888 "Short-horizon mean reversion in cryptocurrency markets", 2602.10785 "double out-of-sample walk-forward"); JRFM 09/2026 (Wu & Pinsky, phiên ngày / đêm BTC & ETH); Quantpedia (giữ BTC qua đêm); Financial Review ("Bitcoin intraday time-series momentum"); blog Alpha Research của Bryan Vine (carry funding sau phí); Zenodo (động lượng chuỗi thời gian trước / sau ETF); tìm thêm theo hướng OI, tỉ lệ Long/Short, taker buy/sell, nhân tố "xổ số" / MAX, động lượng phần dư – không ra nghiên cứu độc lập nào có số liệu sau phí.
Thêm 1 ứng viên: `ovn10` – BTC giữ qua đêm khi đang ở đỉnh 10 ngày (https://quantpedia.com/how-to-profitably-trade-bitcoins-overnight-sessions/, Gemini 10/2015 → 10/2024; bài nêu sau 10/2021 "trên 35%", sụt tối đa −12%, KHÔNG tính phí; mốc 10 ngày do tác giả chọn cho nhất quán với bài trước, tự nhận không phải mức tốt nhất).
  Luật: 21:00 UTC (16:00 New York) thứ Sáu / thứ Hai / thứ Ba, giá BTC cao nhất 10 lần đóng cửa gần nhất → mua, bán 15:00 UTC (10:00 New York) phiên kế tiếp. Trừ 6 bps mỗi chiều + funding. Giản lược: giờ New York cố định UTC−5, không bỏ ngày lễ NYSE. Vào/ra theo giờ → không có ma trận W, chưa có công tắc.
  Kiểm nhìn trước trên dữ liệu ngẫu nhiên (seed 3 / 5 / 11), trước phí: −0,058 / +0,019 / −0,029 %/ngày (t = −1,0 / 0,3 / −0,6) – không có lợi thế giả; ~27 lệnh/năm.
Bỏ & vì sao:
- Wu & Pinsky (JRFM 19(9) 692, Kraken 2016 → 2025): đảo chiều theo phiên 12 giờ. Tự bài: phí hoà vốn chỉ ~2,1 bps/chiều (BTC) và ~5,6 bps (ETH) – thấp hơn phí máy chấm (6 bps); không khác mua-rồi-giữ có ý nghĩa thống kê (SPA p 0,66–0,99); luật BTC chọn trên 2016–2020 lỗ 29% ở 2021–2025.
- arXiv 2608.21888 (đảo chiều nến 15 phút, 183 cặp Binance spot): dự báo được hướng (AUC 0,531) nhưng lợi thế gộp tối đa ~1,3 bps/lệnh so với phí khứ hồi rẻ nhất 5 bps – chính tác giả kết luận không khai thác được.
- "Bitcoin intraday time-series momentum" (Shen, Urquhart, Wang 2022): cần nến 30 phút; phí hoà vốn 3–10 bps/lệnh khi không đòn bẩy (dưới 12 bps khứ hồi của máy chấm); số liệu dừng 2020.
- Bryan Vine "Crypto Carry" (06/2026): trùng `xcarry` (funding 7 ngày, đổi hàng tuần). Tự bài: Sharpe ngoài mẫu 0,39, sụt 35%, xác suất khớp quá khứ 0,81.
- arXiv 2602.10785 (EMA trong ngày + walk-forward): luật là dò tham số liên tục trên nến 1–60 phút, ngoài mẫu chỉ "ngang mua-rồi-giữ" → không có luật cố định để chép.
- Zenodo 19671502 (TSMOM cỡ lệnh theo biến động, đổi hàng tháng, BTC / ETH + ETF): chỉ đọc được tóm tắt, không có tham số và phí; chênh trước / sau ETF không có ý nghĩa (p = 0,58); hướng bám xu hướng đã có `dcens`, `trend6h` (đều trượt).
- Không đọc được: Springer s11408-025-00474-9, Artemis "Factor Model – April 2026" (chuyển tên miền) → thử lại lượt sau.
Kết quả chấm (dữ liệu thật 07/2023 → 29/11/2026): `ovn10` KHÔNG đạt. +0,005%/ngày (+1,9%/năm), Sharpe 0,12, sụt tối đa 20,3%; trước phí +0,020%/ngày, phí 0,011%, funding −0,004%; ~35 lệnh/năm. Theo năm: 2023 +1,9% · 2024 +9,7% · 2025 −5,0% · 2026 −3,5%; 12 tháng gần nhất −4,9%. Trượt cả 5 cổng. Hiệu ứng bài mô tả (2015–2024) không còn thấy từ 2025.
Các phương pháp khác: không đổi trạng thái (dữ liệu vẫn tới 29/11 như lượt 30/11); `xmom14` vẫn là phương pháp duy nhất đang theo dõi (4 ngày, +14,3%).

## 05/12/2026 – lượt tìm định kỳ
Tìm (20 lượt tìm, 19 nguồn mở được): arXiv q-fin 2026 (2606.00060 "ML-Based Bitcoin Trading Under Transaction Costs", 2601.06084 "Who Sets the Range?", 2606.08232 memecoin Solana); MDPI (Mathematics 14(2) 346 & IJFS 14(5) 103 – chênh funding giữa các sàn); Quantpedia (mọi bài crypto 10/2025 → 10/2026); blog Alpha Research của Bryan Vine (tổng kết 6 bài); Robot Wealth ("A Cheat Code for Crypto"); QuantSeeker; CXO Advisory; nghiên cứu học thuật về khối lượng / đỉnh giá / coin "họ hàng" (Fičura FFA WP 3/2023; Garfinkel, Hsiao & Hu 2025; Bianchi, Babiak & Dickerson; Schwenkler & Zheng); beta (Financial Innovation 2025); BTC ↔ altcoin (Notas Económicas 59); tìm thêm theo hướng OI, taker buy/sell, dòng tiền ETF, BTC dominance, khung giờ chốt funding – không ra nghiên cứu độc lập nào có số liệu sau phí.
Thêm 2 ứng viên (cùng 1 nguồn, cùng 1 luật, 2 độ dài bài nêu – đăng ký trước cả hai, không dò): https://wp.ffu.vse.cz/pdfs/wps/2023/01/03.pdf (Fičura, CoinMarketCap giao ngay, 06/2017 → 12/2022, theo tuần, xếp 5 nhóm chia đều, giữ 1 tuần, KHÔNG tính phí, không có kiểm ngoài mẫu).
- `hi7` – "gần đỉnh 1 tuần": điểm = log(giá đóng) − log(giá cao nhất 7 ngày). Coin lớn & thanh khoản: nhóm sát đỉnh hơn nhóm xa đỉnh +2,68%/tuần (t = 4,93; alpha 3 nhân tố +2,22%, t = 5,72); bài nói hiệu ứng ổn định suốt 2017–2022 trong khi động lượng thường hết tác dụng từ đầu 2021.
- `hi28` – "gần đỉnh 4 tuần": +2,60%/tuần (t = 4,75).
  Viết lại: 40 coin khối lượng lớn nhất (bỏ hợp đồng cổ phiếu / hàng hoá như `xmomr`), mua 1/5 sát đỉnh nhất, bán 1/5 xa đỉnh nhất, chia đều, giữ 1 tuần; vốn chia 7 phần đổi vào 7 thứ khác nhau (bài xếp theo tuần lịch – chia 7 phần để khỏi phụ thuộc chọn thứ, bài học từ `xmom14`). Qua `_out(D, W)`.
  Cơ chế bài nêu: neo giá vào đỉnh gần (George & Hwang) – người giữ chần chừ đẩy giá vượt đỉnh nên tin tốt ngấm chậm. Lưu ý trước khi chấm: họ hàng gần của động lượng 7 / 28 ngày (đã thử, trượt); hiệu ứng đo trên giao ngay trước 2023, chưa trừ phí.
  Kiểm nhìn trước trên dữ liệu ngẫu nhiên (seed 3 / 5 / 11 / 17), trước phí: hi7 +0,009 / −0,037 / −0,008 / +0,008 %/ngày (t = 0,4 / −1,5 / −0,3 / 0,3); hi28 −0,034 / −0,048 / −0,014 / +0,037 (t = −1,1 / −1,5 / −0,5 / 1,2) – không có lợi thế giả.
Vào QUEUE (thiếu dữ liệu): bán khống coin "họ hàng" của coin vừa sập vì tin riêng (Schwenkler & Zheng, top 100 coin 2017–2020, Sharpe 1,2–2,1 sau phí theo bài) – cần bản đồ coin họ hàng dựng từ ~200 nghìn bài báo.
Bỏ & vì sao:
- Garfinkel, Hsiao & Hu (Financial Management 2025, Binance giao ngay 2018–2021): khối lượng bất thường hôm nay → lời thấp hôm sau (−0,50%/ngày, t = −7,2). Chính bài chỉ ra hiệu ứng CHỈ có khi coin không bán khống được và biến mất khi mở margin – mọi mã futures đều bán khống được → không còn cơ sở.
- Bianchi, Babiak & Dickerson (đảo chiều 1 ngày theo khối lượng, 2017–2022): lời nằm ở cặp nhỏ, kém thanh khoản; phí bài tự đặt 30–40 bps; trùng hướng `xrev1` (đã trượt nặng).
- Zhivkov (Mathematics 14(2) 346; IJFS 14(5) 103): ăn chênh funding giữa 26 sàn – mẫu 8 ngày, Sharpe TB −7,4, 12/20 danh mục lỗ; cần nhiều sàn; tác giả tự nói mẫu hình theo giờ quá nhỏ để giao dịch.
- arXiv 2606.00060 (XGBoost + lọc theo phí, BTC nến giờ 2018–2025): cần mô hình học máy huấn luyện lại mỗi quý, không có luật cố định; hơn mua-rồi-giữ không có ý nghĩa thống kê sau bootstrap.
- arXiv 2601.06084 (funding & biên 4 giờ): chỉ là khung giả thuyết, không có kiểm chứng. arXiv 2606.08232 (memecoin Solana): 15 ngày chạy giấy, luật giấu, bỏ 3 lệnh tốt nhất là lỗ.
- Bryan Vine (tổng kết): phần crypto sống sót chỉ có bám xu hướng và carry funding, Sharpe ròng 0,39–0,53 (dưới cổng 1,0; đã có `dcens`, `xcarry`); stat-arb crypto là ảo do giá cũ ở coin kém thanh khoản.
- Robot Wealth "Cheat Code" (dòng lệnh nhỏ lẻ đánh ngược, carry nhiều sàn của Unravel): không công bố công thức lẫn số liệu, dữ liệu trả tiền.
- Quantpedia 2026: "Attention Factor" (cần 0DTE, ETF, mạng xã hội), xoay vòng BTC ↔ NASDAQ / vàng, "Halving clock" – cần tài sản ngoài crypto hoặc không có luật giao dịch.
- Santos, Sebastião & Silva (LASSO dự báo BTC từ altcoin, 2017–2022): Sharpe 0,95 nhưng mô hình dự báo dò lại liên tục, phí khứ hồi 0,5% do bài chọn, không có luật cố định. Sila và cộng sự (beta crypto): beta quá khứ chỉ giải thích ~20% beta tương lai → hướng "beta thấp" yếu từ gốc.
- Không đọc được: "Cryptocurrency momentum has (not) its moments" (Springer & kho Vaasa đều chặn), báo cáo nhân tố quý của CF Benchmarks, SSRN 6750298, Magner và cộng sự (ResearchGate) → thử lại lượt sau.
Kết quả chấm (dữ liệu thật 07/2023 → 03/12/2026, 1.252 ngày): CẢ HAI KHÔNG đạt.
- `hi7`: −0,020%/ngày (−7,3%/năm), Sharpe −0,16, sụt tối đa 54,8%; trước phí +0,065%/ngày, phí 0,019%, TRẢ funding 0,066%/ngày (nhóm xa đỉnh bị bán khống thường có funding âm → funding ăn hết phần lời gộp). Theo năm: 2023 −14,4% · 2024 −9,8% · 2025 +20,4% · 2026 −42,7%; 12 tháng gần nhất −50,7%. Trượt cả 5 cổng.
- `hi28`: +0,044%/ngày (+16,2%/năm), Sharpe 0,33, sụt tối đa 54,9%; trước phí +0,085%/ngày, phí 0,015%, trả funding 0,026%. Theo năm: 2023 +18,1% · 2024 +10,8% · 2025 +43,2% · 2026 −39,5%; 12 tháng gần nhất −44,4%. Trượt 3 cổng (Sharpe, 12 tháng gần nhất, chỉ 1/4 nửa năm gần nhất có lời).
- Cả hai mất ~46–49% riêng trong 30 ngày cuối, có ngày −22% (mỗi mã bán khống chỉ ~6% vốn → phải có vài coin bị bán khống tăng gấp nhiều lần trong 1 ngày). Cùng giai đoạn `xcarry` −34% / 8 ngày, `fade20` −31% / 4 ngày → mọi phương pháp có chân bán khống đều dính. Chưa soát được từ máy này (không tới được Binance): cần xem đó là cú ép giá thật hay lỗi dữ liệu (đổi mệnh giá / mã niêm yết lại) – việc cho lượt sau, vì nó ảnh hưởng số liệu của mọi phương pháp Long + Short.
- `hi28` cả giai đoạn dương (+13,3%) nên web tự hiện 2 công tắc theo cơ chế sẵn có – mặc định TẮT, không ai bật; nó trượt cổng và vừa sụt 55%.
Các phương pháp khác: không đổi trạng thái (dữ liệu vẫn tới 03/12 như lượt 04/12). `xmom14` vẫn là phương pháp duy nhất đang theo dõi: 8 ngày, +14,1%, sụt 7,7% (cần ≥ 45 ngày mới xét "đạt").

## 07/12/2026 – nhìn lại tuần 30/11 → 06/12 (lượt thứ Hai hằng tuần)
NHÌN LẠI = đã biết kết quả → chỉ để gợi giả thuyết, không phải bằng chứng. Số của tuần là TẠM TÍNH tới 05/12 (tệp ngày 06/12 của Binance chưa có lúc chạy; ô kiểm chứng đánh dấu chờ, sẽ tự tính lại ở lượt sau). Lượt verify.yml theo lịch chưa chạy lúc 04:08 UTC → gọi tay.
Bối cảnh: BTC −28,2% trong 6 ngày (03/12 −10,3% · 04/12 −13,9% · 05/12 −5,3%), đáy khoảng 40,8 nghìn USD ngày 05/12 – thấp nhất từ đầu 2024. Tin: 02–03/12 các cơ quan Mỹ (NSA) hối chuyển sang mật mã hậu lượng tử → lo ngại riêng cho BTC; quỹ ETF BTC bị rút ~1,25 tỉ USD trong 2 phiên; hơn 4 tỉ USD lệnh bị thanh lý 03–05/12 (71% là Long). Altcoin giảm ít hơn nhiều: 100 mã lớn 33 tăng / 66 giảm, trung vị −7,9%; rổ 10 mã khối lượng lớn nhất (có cả hợp đồng cổ phiếu) chỉ −4,3%.
Kiểu chơi của bot (site/verify.json): RSI(2) +213 bps/lệnh (35 lệnh, thắng 77%; UAI +3538 và SNXX +1903 bps chiếm ~3/4 tổng) · Short coin vừa bơm +79,5% (1 lệnh, PORTAL) · ORB −10 bps/lệnh (85 lệnh) · Cặp coin −32 bps/lệnh (106 lệnh, thắng 46%; các cặp có NEAR lỗ nặng nhất) · Funding âm → Long −109 bps/lệnh (12 lệnh) · Short coin mới niêm yết −1,7%/lệnh (10 lệnh, phần lớn là hợp đồng cổ phiếu / ETF mới) ·
Bắt râu sập (mô hình) −61 bps/lệnh, 84 lệnh, thắng 67%, ≈ −5,1% tài khoản – tuần lỗ thứ 2 liên tiếp; lệnh lỗ nặng nhất lần này đều là coin nhỏ (XPL −3530, SWARMS −2432, PARTI −1283, 4 −1038, TAC −1008 bps), không phải hợp đồng cổ phiếu như tuần 23/11.
Ứng viên trong máy chấm, 7 ngày 29/11 → 05/12 (tuần chưa đủ 7 ngày nên chưa vào cột `wk`): xmom14 +15,8% (đang theo dõi) · các bản "mẫu hình trang Cơ hội" +2,6 … +44,5% · xmomr −0,1% · dip10 −10,2% · hi28 −12,8% · xrev1 −14,8% · xcarry −19,1% · fade20 −54,5%.
Quét `week_scan.py` (ròng, 1× vốn, 6 ngày): lời nhất = Long sau ngày tăng ≥ 20% (+17,1%; 8 tuần trước TB −3,6%, dương 4/8), Short coin funding hôm trước âm (+13,4%; TB +3,4%, 5/8), Short nhóm yếu nhất 14 ngày (+9,5%; 6/8 – là chân Short của xmom14 / xmomr, đã có trong máy chấm), Short rổ lớn sau ngày BTC giảm ≥ 2% (+8,8%, chỉ 2 ngày có lệnh; 4/8).
"Đánh thế nào thì lời" theo nhìn lại: đứng phía Short BTC trong 3 ngày sập liên tiếp (mua rồi giữ BTC −28%, altcoin −8%). Đây là sự kiện riêng của BTC – nhóm luật gần nhất ("sau ngày BTC giảm ≥ 2% thì Short") không có lợi thế ở 8 tuần trước → KHÔNG thêm thành phương pháp.
Thêm 2 ứng viên (ngưỡng lấy nguyên từ week_scan.py đã viết từ tuần 23/11, không dò; chỉ coin; chia đều, tối đa 20%/mã; giữ 1 ngày; qua `_out(D, W)`):
- `pump20` – Long coin hôm qua tăng ≥ 20% (chiều ngược của `fade20`): KHÔNG đạt, loại. +0,077%/ngày trung bình nhưng Sharpe 0,25, sụt tối đa 85,4%, bỏ 5 ngày tốt nhất là lỗ; theo năm 2023 −43,8% · 2024 −4,8% · 2025 −49,0% · 2026 +23,6%. Giá gộp −0,114%/ngày, sống nhờ NHẬN funding 0,241%/ngày, phí 0,050%. 7 ngày gần nhất +68% (ngày tốt nhất lịch sử +63%) – kiểu vé số.
  Lưu ý chọn lọc: lúc thêm đã biết `fade20` lỗ trên lịch sử dài → phép kiểm lịch sử của `pump20` không còn "mù"; dù vậy vẫn không đạt.
- `fneg` – Short coin có funding hôm qua âm: KHÔNG đạt, loại. −0,027%/ngày, Sharpe −0,13, sụt tối đa 87,5%, lỗ cả 4 năm (2023 −42% · 2024 −34% · 2025 −15% · 2026 −14%). Giá gộp +0,284%/ngày (coin funding âm đúng là giảm tiếp) nhưng TRẢ funding 0,239% + phí 0,072%/ngày → hết. 30 ngày gần nhất +51% là do thị trường giảm liên tục.
  Khớp với `xcarry` (mua coin funding thấp: giá gộp −0,155%/ngày): funding âm báo đúng chiều giá nhưng mức funding đã "định giá" gần hết phần đó – hai phía đều không ăn được sau phí.
  Kiểm trên dữ liệu ngẫu nhiên (seed 3 / 5 / 11 / 17), trước phí: pump20 ≈ 0 (1–2 ngày có lệnh; t = −1,2 / −0,8 / −0,3 / −1,0); fneg +0,031 / −0,193 / −0,049 / −0,034 %/ngày (t = 0,4 / −2,3 / −0,6 / −0,4 – âm vì dữ liệu thử có xu hướng tăng nhẹ mà đây là rổ chỉ Short) – không có lợi thế giả.
Cả hai bị loại (cả giai đoạn lỗ) nên không có công tắc. `xmom14` vẫn là phương pháp duy nhất đang theo dõi: 10 ngày, +18,4%, sụt 7,7% (cần ≥ 45 ngày).
Để lượt sau (cần mô hình nến 1 phút – round22, máy chấm theo ngày không làm được): "nghỉ Bắt râu sập khi hôm trước BTC giảm mạnh"; cùng hàng chờ với "chỉ bắt cú sập khi nhiều coin cùng sốc" (tuần 16/11).
