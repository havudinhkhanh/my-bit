# Vòng 58 / 58b – chỉ vào vài lệnh mỗi ngày (19/12/2026)

Câu hỏi của Jason: 6 phương pháp danh mục theo ngày đang bật tiền thật mở ~5 lệnh mới/ngày, giữ ~35 vị thế (đỉnh 96) → quên là không kịp đóng. Có cách xếp hạng để chỉ vào vài lệnh?

Kiểm chứng 2023-07 → 2026-12-18, cùng phí / funding như lab.py (W = tỉ trọng giữ trong ngày, vào giá mở 7g VN).

| phương án | Sharpe | sụt | Sharpe 2023-07→2025-06 | Sharpe 2025-07→nay | vị thế TB / đỉnh | lệnh mới/ngày |
|---|---|---|---|---|---|---|
| Mọi coin (hiện tại) | 1.69 | 30.7% | 0.58 | 2.69 | 35 / 96 | 5.0 |
| **Mỗi phương pháp 2 coin lớn nhất (B2)** | **1.62** | **15.8%** | **0.92** | 2.26 | **7.5 / 11** | **2.3** |
| B2 + vùng đệm top 4 | 1.43 | 17.9% | 0.83 | 1.98 | 7.5 / 11 | 1.8 |
| Bỏ dip10 (mọi coin) | 1.56 | 31.2% | 0.18 | 2.95 | 32 / 41 | 2.0 |
| B2 bỏ dip10 | 1.56 | 17.5% | 0.35 | 2.82 | 6.4 / 9 | 1.3 |
| Gộp 6 phương pháp, giữ 3–8 coin chung | 0.56–1.43 | 35–74% | – | – | 3–8 | 0.7–2.8 |

Kết luận
- Chọn **B2**: mỗi phương pháp chỉ giữ 2 coin tỉ trọng lớn nhất, giữ nguyên cỡ lệnh từng coin. Sharpe gần như cũ (chênh nằm trong sai số ±0,5), sụt còn một nửa, vị thế ít hơn ~5 lần, lệnh mới ít hơn ~2 lần; giai đoạn 1 còn tốt hơn.
- Gộp chung rồi lấy top (C/D) sụt quá sâu (ngày tệ −15…−17%) – thiên về dip10 vì nó giữ ít coin, tỉ trọng mỗi coin lớn. Loại.
- Vùng đệm làm kém hơn → không dùng. Bỏ dip10 làm giai đoạn 1 sụp → giữ dip10.
- Mọi phương án đều nằm trong giai đoạn đã dùng để chọn 6 phương pháp (cùng mẫu) → nên bắt đầu ở cỡ ×1.
- Bật: Thiết lập → 🏅 Số coin tối đa mỗi phương pháp danh mục = 2 (lx_topk). Cần cập nhật máy chủ riêng.
