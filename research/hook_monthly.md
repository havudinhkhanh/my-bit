# 🪝 Bắt râu sập – kiểm chứng lại hằng tháng

Mỗi tháng chạy lại `round6.py` (cách thoát) và `round7.py` (bộ lọc) trên toàn bộ futures USDT Binance từ 01/2025,
rồi `r7_analyze.py` + `r7_port.py` (danh mục thật: tối đa 6 lần bắt râu cùng lúc, dừng ngày khi lỗ 3%, 5%/cú sốc).
Con số quyết định là **r7_port**. Quy tắc đổi: chỉ đề xuất khi phương án mới (trong r7_port) hơn hiện tại về TỔNG lợi nhuận,
KHÔNG kém hơn ở quá 1 nửa năm, và KHÔNG làm sụt tối đa tệ hơn. Bot chỉ được đổi khi Jason quyết định.

Ghi chú mô phỏng: lệnh chờ ở 1,5× / 2× độ lớn cú sốc (bot đang 1,25× / 1,5×); "vào ngay" (hk_mk) chưa có trong r7_port;
trong 1 nến giả định giá đi xấu trước rồi mới tốt (thận trọng).

---

## 2026-11-01 (dữ liệu 2025-01-02 → 2026-09-30, 637 ngày, 918 mã)

**Thiết lập đang chạy** (worker/scalp_core.js `SCALP_DEF`): hk_z 4 · hk_r 300 · hk_v 8 · hk_d1 1,25 · hk_d2 1,5 · hk_w 8 · hk_h 60 ·
hk_stop 35 · hk_max 6 · hk_f6 6 · hk_knife 10 · hk_r15 100 **chỉ áp cho Short** (hk_r15L false) · hk_fund 50 · hk_mk on (mk15 300, mkS 2).
Thoát: giữ cố định 60 phút, không có cắt lỗ đuổi. → so với dòng "Lọc 15 phút chỉ áp cho Short" của r7_port (không phải dòng "Hiện tại" của script, dòng đó lọc 15p cả 2 chiều).

Tháng đầu tiên ghi sổ – chưa có số tháng trước để so.

**Cú sốc / lệnh**: round7 43 987 cú sốc đạt chuẩn cơ bản; qua bộ lọc của bot 2 928 lệnh (không giới hạn danh mục).
round6: 1 817 cú sốc qua bộ lọc · 2 953 lệnh (2025H1 411 · 2025H2 945 · 2026H1 947 · 2026H2 650).

**Danh mục thật (r7_port), thoát giữ 60p – thiết lập đang chạy**

| | lệnh/ngày | TB bps | thắng | TỔNG | sụt tối đa | 2025H1 | 2025H2 | 2026H1 | 2026H2 |
|---|---|---|---|---|---|---|---|---|---|
| Đang chạy (15p chỉ Short) | 3,7 | +53,2 | 62,7% | **+34,9%** | **14,1%** | −5% | +19% | +7% | +11% |
| – chỉ Long | 1,8 | +63,5 | 60,9% | +18,9% | 8,9% | −1% | +1% | +10% | +8% |
| – chỉ Short | 1,9 | +46,1 | 64,4% | +14,4% | 7,0% | −4% | +18% | −2% | +3% |
| Không giới hạn 6 lệnh / dừng ngày (tham khảo, lọc 15p 2 chiều) | 4,6 | +172,9 | 71,4% | +247,9% | 29,3% | −4% | +37% | +38% | +93% |

**Cách thoát (round6, TB bps/lệnh, Δ so với giữ 60p theo nửa năm)**
- Giữ 60p (hiện tại): +170,8 bps · thắng 71,2% · 2025H1 −48 · 2025H2 +134 · 2026H1 +135 · 2026H2 +414 · L +263 / S +44.
- Tốt nhất: **đuổi – lời ≥ 150 bps thì trả lại tối đa 100 bps** (tr150): +181,8 (Δ +10,9) · 2025H1 +72 · 2025H2 +11 · 2026H1 +31 · 2026H2 −57 · thắng 90,6% · 5% xấu nhất −852 (hiện tại −1962).
- Giữ 90p (★ hơn ở cả 4 nửa năm theo từng lệnh): +177,5 (Δ +6,7) – nhưng trong danh mục thật kém hơn (xem dưới).
- 17,5% số lệnh giống lệnh BEAT (đã lời ≥ 2% rồi đóng lỗ khi hết giờ), lỗ TB −897 bps. 88% lệnh từng lời ≥ 2%.

**Cách thoát trong danh mục thật (r7_port, thiết lập đang chạy)**

| Thoát | lệnh/ngày | TB bps | thắng | TỔNG | sụt tối đa | 2025H1 | 2025H2 | 2026H1 | 2026H2 |
|---|---|---|---|---|---|---|---|---|---|
| giữ 60p (đang chạy) | 3,7 | +53,2 | 62,7% | +34,9% | 14,1% | −5% | +19% | +7% | +11% |
| **tr150 (đuổi ≥150 trả 100)** | 3,7 | +81,3 | 88,3% | **+60,9%** | **5,0%** | +4% | +18% | +18% | +11% |
| giữ 90p | 3,7 | +53,3 | 61,2% | +33,9% | 15,0% | −3% | +26% | +4% | +5% |
| tr150 – chỉ Long | 1,8 | +106,7 | 87,7% | +35,0% | 3,4% | +2% | +7% | +17% | +6% |
| tr150 – chỉ Short | 1,9 | +58,9 | 88,8% | +19,6% | 4,4% | +1% | +11% | +2% | +5% |

**Bộ lọc khác (r7_port, giữ 60p)** – so với đang chạy +34,9% / sụt 14,1%:
- Bỏ lọc 6 giờ (15p chỉ Short): +48,4% · sụt 16,5% · −7/+8/+19/+24 → sụt tệ hơn, kém 2 nửa năm ✗
- Tối đa 20 lệnh cùng lúc: +41,7% · sụt 20,3% ✗
- Bỏ dao rơi + 15p chỉ Short: +29,7% · sụt 14,9% ✗
- Lọc 15p cả 2 chiều ("Hiện tại" của script): +26,7% · sụt 14,8% ✗
- Thêm chặn "thị trường sập" (≥ 3/5/8 coin khác sốc trong 10p) + 15p chỉ Short: +24,1% / +22,0% / +26,1% (sụt 10–13%) ✗ lời thấp hơn
- Nới dao rơi 15–20% khi thị trường không sập: +10% → +18% ✗
- Với thoát tr150: bỏ lọc 6 giờ → +85,8% · sụt 4,3% · +4/+18/+31/+15 (hơn tr150 ở mọi mặt) – bước 2, chỉ xét sau khi tr150 chạy ổn.

**Kết luận tháng này**: đề xuất thêm thoát cắt lỗ đuổi tr150 (lời ≥ 150 bps → đóng khi trả lại 100 bps từ đỉnh lời, tối đa vẫn 60p).
Đạt cả 3 điều kiện: TỔNG +60,9% vs +34,9%; chỉ kém 1 nửa năm (2025H2 +18% vs +19%); sụt tối đa 5,0% vs 14,1%.
Rủi ro: theo từng lệnh tr150 kém hơn ở 2026H2 (−57 bps/lệnh); mô phỏng nến 1 phút, thực tế khớp lệnh đuổi có thể trượt nhiều hơn 20 bps.
Bộ lọc giữ nguyên. Chưa đổi gì trên bot – chờ Jason quyết.

**2026-11-01 – ĐÃ ÁP DỤNG** (Jason đồng ý): thêm `hk_tra: 150, hk_trg: 100` (cắt lỗ đuổi) vào `SCALP_DEF` – sàn thử (worker/scalp_core.js),
tài khoản Binance Demo/thật (scalper/live.mjs, kiểm tra mỗi 2 giây theo giá giữa) và trang thiết lập (2 thanh trượt, 0 = tắt).
Khác mô phỏng: bot gộp 2 mức khớp thành 1 vị thế giá TB (đỉnh lời tính lại khi khớp thêm mức); trên tài khoản thật, đóng đuổi thì huỷ luôn mức chưa khớp.
Tháng sau so sánh với mốc này: dòng "tr150 – thiết lập đang chạy" là thiết lập hiện tại.

---

## Ghi chú cho lượt kiểm chứng tháng sau (Jason dặn 2026-11-03)

- Bảng "🧪 Bộ lọc có đúng không?" (lệnh ẢO đi theo cú sốc bị chặn) lúc 03/11: khối lượng < 8× 34 lệnh ảo TB +233 bps (lệnh thật +221);
  dao rơi 12 lệnh ảo TB +562 bps, thắng 10/12. Sai số ±1.000 bps/lệnh → **chưa phân biệt được với may rủi** → giữ nguyên cả hai bộ lọc.
- **Xem lại khi đủ mẫu**: dao rơi ≥ 50 lệnh ảo khớp, khối lượng ≥ 100 lệnh ảo khớp. Chỉ đề xuất đổi khi chênh với lệnh thật vượt 2 lần sai số chuẩn
  VÀ r7_port (danh mục thật) xác nhận theo quy tắc ở đầu tệp.
- Khối lượng: xem riêng nhóm 5×–8× (`hkv.S.vol_hi`) và < 5× (`vol_lo`). Nếu chỉ nhóm 5×–8× lời đều → bước hợp lý là hạ `hk_v` xuống ~6×, KHÔNG bỏ hẳn bộ lọc.
- Bot chỉ được đổi khi Jason quyết định.

---

## 2026-12-01 (dữ liệu 2025-01-02 → 2026-10-31, 667 ngày, 930 mã)

**Thiết lập đang chạy** (worker/scalp_core.js `SCALP_DEF`): như tháng trước (hk_z 4 · hk_r 300 · hk_v 8 · hk_d1 1,25 · hk_d2 1,5 · hk_w 8 · hk_h 60 ·
hk_max 6 · hk_f6 6 · hk_knife 10 · hk_r15 100 **chỉ Short** (hk_r15L false) · hk_mk on) + **cắt lỗ đuổi hk_tra 150 / hk_trg 100** (áp từ 01/11).
Thêm từ tháng trước nhưng r7_port CHƯA mô phỏng: hk_trm 1 (đuổi xét ở giá đóng nến phút), hk_gmax 5, hk_u40 40 / hk_uw 9 / hk_ub 300 (ra ở đỉnh nhịp nảy), hk_ag 72,5 / hk_agX 2.
→ mốc so sánh: r7_port thoát **tr150**, dòng "Lọc 15 phút chỉ áp cho Short".

Cách lấy số: nhánh `status` đã chuyển sang repo riêng, artifact không tải được từ môi trường kiểm chứng → round6 đọc từ log CI;
round7 chạy kèm phân tích ngay trong CI (`research/r7_monthly.py`, `research/r7_extra.py`), kết quả nén in ở dòng cuối log.

**Cú sốc / lệnh**: round7 46 388 cú sốc (tháng trước 43 987); qua bộ lọc 3 049 lệnh (2 928) không giới hạn danh mục.
round6: 1 897 cú sốc qua bộ lọc · 3 077 lệnh (2025H1 411 · 2025H2 945 · 2026H1 947 · 2026H2 774) – thêm tháng 10/2026.

**Danh mục thật (r7_port), thoát tr150 – thiết lập đang chạy**

| | lệnh/ngày | TB bps | thắng | TỔNG | sụt tối đa | 2025H1 | 2025H2 | 2026H1 | 2026H2 |
|---|---|---|---|---|---|---|---|---|---|
| **Đang chạy** (tr150, 15p chỉ Short) | 3,8 | +85,5 | 88,4% | **+70,3%** (tháng trước +60,9%) | **5,0%** (5,0%) | +4% | +17% | +18% | +18% |
| – chỉ Long | 1,8 | +110,6 | 87,9% | +39,9% (+35,0%) | 3,4% | +2% | +6% | +17% | +10% |
| – chỉ Short | 1,9 | +62,8 | 88,9% | +22,2% (+19,6%) | 4,4% | +1% | +11% | +2% | +7% |
| (tham khảo) cùng bộ lọc, thoát giữ 60p | 3,8 | +69,3 | 63,1% | +52,2% | 13,0% | −5% | +20% | +8% | +24% |
| (tham khảo) không giới hạn 6 lệnh / dừng ngày, 15p 2 chiều | 4,6 | +182,2 | 90,7% | +297,6% | 13,1% | +3% | +40% | +48% | +86% |

→ tr150 vẫn hơn giữ 60p trong danh mục thật: +70,3% vs +52,2%, sụt 5,0% vs 13,0%. Tháng 10 thêm vào kéo 2026H2 từ +11% lên +18%.

**Cách thoát (round6, TB bps/lệnh)**
- Giữ 60p: +178,9 · thắng 71,4% · −48 / +134 / +135 / +407 · L +272 / S +52.
- tr150 (đang chạy): +182,0 (Δ +3,1 vs 60p; tháng trước +10,9) · thắng 90,7% · +24 / +146 / +166 / +330 · L +270 / S +63 · 5% xấu nhất −851 (60p −1940).
  Riêng 2026H2 tr150 kém giữ 60p −77 bps/lệnh (tháng trước −57) – khoảng cách đang nới, theo dõi tiếp.
- Tốt nhất theo từng lệnh: **giữ 90p** +184,9 (Δ +2,9 vs tr150) nhưng so với tr150 theo nửa năm −57 / −9 / −26 / +84 → kém 3/4 nửa năm, 5% xấu nhất −2342 ✗.
- Đuổi ≥300 trả 100: +179,1 ✗. 17,4% số lệnh giống BEAT (lời ≥ 2% rồi đóng lỗ khi hết giờ), lỗ TB −883 bps; 88% lệnh từng lời ≥ 2%.

**Phương án khác trong danh mục thật (r7_port, thoát tr150)** – so với đang chạy +70,3% / sụt 5,0% / +4 +17 +18 +18:

| Phương án | lệnh/ngày | TB bps | TỔNG | sụt | 2025H1 | 2025H2 | 2026H1 | 2026H2 | Đạt quy tắc? |
|---|---|---|---|---|---|---|---|---|---|
| **Bỏ lọc 6 giờ** (hk_f6 0) | 5,0 | +84,8 | **+100,7%** | **4,3%** | +4% | +18% | +31% | +25% | ✓ (không kém nửa năm nào) |
| Bỏ lọc 6 giờ + tối đa 10 lệnh | 5,1 | +89,4 | +111,1% | 4,3% | +4% | +22% | +32% | +25% | ✓ (2 thay đổi cùng lúc, vốn tối đa 50%) |
| Tối đa 10 lệnh cùng lúc | 3,8 | +90,8 | +78,3% | 5,0% | +4% | +21% | +20% | +18% | ✓ (vốn tối đa 30% → 50%) |
| Tối đa 8 / 12 lệnh | 3,8 / 3,9 | +89,5 / +88,6 | +75,8% / +76,6% | 5,0% | | | | | ✓ |
| Khối lượng ≥ 5× (thay 8×) | 4,2 | +80,8 | +75,1% | 4,7% | +5% | +18% | +19% | +19% | ✓ sát (ghi chú 03/11: chờ đủ mẫu lệnh ảo) |
| Khối lượng ≥ 6× | 4,0 | +81,3 | +71,5% | 4,9% | +5% | +19% | +18% | +17% | ✓ sát |
| Bỏ lọc 15 phút (cả 2 chiều) | 4,0 | +80,5 | +69,8% | 6,2% | +3% | +19% | +18% | +17% | ✗ |
| Bỏ dao rơi (15p chỉ Short) | 5,9 | +74,5 | +106,5% | 9,5% | +10% | +18% | +24% | +28% | ✗ sụt gần gấp đôi |
| Dao rơi chặt 5% | 2,1 | +65,3 | +25,0% | 4,3% | | | | | ✗ |
| + chặn ≥ 8 / 12 coin khác sốc/10p | 3,6 | +69,5 / +73,4 | +50,7% / +55,1% | 5,0% | | | | | ✗ |
| Không dừng ngày | – | – | +70,3% | 5,0% | | | | | = (dừng ngày 3% không kích hoạt với tr150) |

Lưu ý: bỏ lọc 6 giờ CHỈ tốt khi có cắt lỗ đuổi – với thoát giữ 60p nó làm sụt 13,0% → 16,4% và 2025H2 +20% → +8% ✗.
Nhóm lệnh đang bị lọc 6 giờ chặn (thoát tr150): 685 lệnh, TB +93 bps, thắng 89%, 2025 +40 / 2026 +128 bps; đã ✓ tháng trước (+85,8% / 4,3%).

**Kết luận tháng này**: đề xuất **bỏ lọc "cú sốc khác trong 6 giờ"** (`hk_f6: 6 → 0`), giữ nguyên mọi thứ khác.
Đạt cả 3 điều kiện: TỔNG +100,7% vs +70,3%; không kém nửa năm nào (+4/+18/+31/+25 vs +4/+17/+18/+18); sụt tối đa 4,3% vs 5,0%. Hai tháng liền cùng kết quả.
Bước sau (chỉ xét khi bước này chạy ổn ≥ 1 tháng): hk_max 6 → 10 (+111,1% khi gộp, sụt không đổi) – nhưng vốn tối đa đang dùng tăng từ 30% lên 50% tài sản.
Rủi ro: mô phỏng chưa có hk_trm (đuổi theo nến phút), đỉnh nhịp nảy hk_u40/hk_ub, hk_ag, hk_gmax; lệnh/ngày tăng 3,8 → 5,0 (phí, trượt giá thật).
Chưa đổi gì trên bot – chờ Jason quyết.

## 06/12/2026 – vòng 28 (Jason hỏi giữa tháng): bỏ hợp đồng cổ phiếu? bỏ lọc 6 giờ? gần đây ra sao
Dữ liệu vòng 7 chạy lại tới 05/12 (49.404 cú sốc, 933 mã, 703 ngày), danh mục thật (tối đa 6 lệnh, dừng ngày 3%), thoát tr150, 15p chỉ Short.
Hợp đồng cổ phiếu / hàng hoá nhận diện theo đặc tính cố định (khối lượng cuối tuần < 12%, biên độ cuối tuần < 45% ngày thường): 174 mã, 631 cú sốc.

| Phương án | lệnh/ngày | TB bps | TỔNG | sụt | 2025H1 | 2025H2 | 2026H1 | 2026H2 | 11/2026 | 12/2026 (tới 5/12) |
|---|---|---|---|---|---|---|---|---|---|---|
| Đang chạy | 3,8 | +79,5 | +69,5% | 5,0% | +3,6% | +17,5% | +18,4% | +17,7% | −1,0% | +0,5% |
| Bỏ hợp đồng cổ phiếu | 3,8 | +83,3 | +72,2% | 5,0% | +3,6% | +17,5% | +18,3% | +19,6% | +0,9% | +0,4% |
| Bỏ lọc 6 giờ | 5,1 | +82,1 | +106,5% | 4,3% | +4,1% | +17,8% | +31,1% | +28,6% | +2,0% | +0,8% |
| Bỏ lọc 6 giờ + bỏ cổ phiếu | 5,0 | +84,9 | +109,4% | 4,3% | +4,1% | +17,8% | +30,8% | +30,6% | +3,9% | +0,7% |

Riêng hợp đồng cổ phiếu (bộ lọc đang chạy): 49 lệnh cả giai đoạn, −0,1%; 11/2026 16 lệnh TB −435 (Short) / −210 (Long) bps – gần hết rơi vào 23/11 (SKDD −2104, MUU −1016, MVLL −746, RAM −657, NBIS −503, SOXS −476, IREN −439, CRWV −346).
Coin tệ nhất 60 ngày: CTK 12/10, RARE 16/11, XPL 05/12 chạm cắt lỗ thảm hoạ (−3530); SWARMS 05/12 −2005, AKE 10/11 −1661.
11/2026 là tháng lỗ đầu tiên của cách đang chạy kể từ 06/2025. "Bỏ 6 giờ + bỏ cổ phiếu" đạt cả 3 điều kiện của quy tắc tháng (tổng, từng nửa năm, sụt). Chưa đổi gì trên bot – chờ Jason quyết.

## 07/12/2026 – vòng 29 (sau lệnh AZTEC): lời 2–3% thì chốt / khoá lời luôn?
Cùng dữ liệu vòng 28 (49.494 cú sốc, 704 ngày), bộ lọc đang chạy, danh mục thật.
| Cách thoát (cả 2 chiều) | TB bps | TỔNG | sụt |
|---|---|---|---|
| t60 giữ 60 phút | +46,3 | +34,2% | 13,0% |
| **tr150 (đang dùng: lời ≥ 1,5% thì trả lại tối đa 1%)** | **+78,7** | **+68,7%** | **5,0%** |
| R200 (≥ 2%, trả lại tối đa 1%) | +73,8 | +63,1% | 5,3% |
| P200 chốt cứng +2% | −9,9 | −6,9% | 11,7% |
| P300 chốt cứng +3% | +6,8 | +3,9% | 9,7% |
| RP300 (tr150 + chốt cứng +3%) | +26,4 | +18,8% | 6,3% |
Chỉ đổi cho lệnh Short (Long giữ tr150): R200 +70,0% (≈ tr150, chênh không đáng kể), P200 +28,4%, P300 +34,1%. Với phương án vòng 28: tr150 +108,5% vs P300 +55,9%.
Kiểu AZTEC (từng lời ≥ 2% rồi kết thúc lỗ), lệnh Short: giữ 60 phút 301/1.169 lệnh · tr150 chỉ 6/1.169. → Khoá lời đã có sẵn (tr150) là tốt nhất; chốt cứng 2–3% làm mất các cú chạy lớn.
Nếu 1 lệnh tiền thật từng lời 2% mà vẫn kết thúc lỗ: kiểm xem luật đuổi lời có chạy cho lệnh đó không (bot chỉ đuổi lời phần LỆNH CHỜ; phần "mua ngay" giữ đủ giờ; chọn "Giữ, tôi tự đóng" thì tắt đuổi lời; lời 2% chỉ là râu nến còn giá giữa chưa tới 1,5%).
