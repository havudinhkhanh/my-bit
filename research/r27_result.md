# Vòng 27 – Bắt râu sập: thêm CHỐT CỨNG khi lời chạm +X, còn lại giữ luật cũ (01/12/2026)

Câu hỏi (Jason): chạm +3% là chốt liền, không thì theo luật cũ (cắt lỗ đuổi 150/100 + hết 60 phút)?
`python research/r27_calc.py round27.json.gz` – dữ liệu round27.json.gz (workflow research.yml, script=round27.py), cùng lưới & danh mục vòng 13.

```
2025-01-02 → 2026-10-31 · 669 ngày · 19813 cú sốc qua lọc
TB bps/lệnh (đã trừ phí) – lệnh 1 mức, khớp trong 8 phút:
  1.25× (2751 lệnh): tr150 +108 (88%) | rp200 +20 (88%) | rp250 +36 (88%) | rp300 +49 (88%) | rp400 +68 (88%) | rp500 +78 (88%)
  1.5× (2096 lệnh): tr150 +150 (90%) | rp200 +29 (90%) | rp250 +48 (90%) | rp300 +66 (90%) | rp400 +91 (90%) | rp500 +108 (90%)
```

| Cách thoát | Tổng (lãi gộp) | Sụt tối đa | Ngày tệ nhất | Theo nửa năm |
|---|---|---|---|---|
| ĐANG CHẠY: đuổi 150/100 + 60 phút | **+146%** | 9.4% | -3.3% | 2025H1 +1% 2025H2 +28% 2026H1 +33% 2026H2 +42% |
| thêm chốt cứng +200 bps | **+4%** | 14.3% | -3.2% | 2025H1 -5% 2025H2 +2% 2026H1 +1% 2026H2 +6% |
| thêm chốt cứng +250 bps | **+24%** | 11.6% | -3.3% | 2025H1 -4% 2025H2 +8% 2026H1 +7% 2026H2 +12% |
| thêm chốt cứng +300 bps | **+43%** | 11.2% | -3.3% | 2025H1 -2% 2025H2 +13% 2026H1 +11% 2026H2 +17% |
| thêm chốt cứng +400 bps | **+71%** | 11.0% | -3.3% | 2025H1 -1% 2025H2 +19% 2026H1 +18% 2026H2 +23% |
| thêm chốt cứng +500 bps | **+91%** | 10.7% | -3.3% | 2025H1 -0% 2025H2 +21% 2026H1 +23% 2026H2 +28% |

Kết luận: tỉ lệ thắng KHÔNG đổi (88–90%) – chốt cứng chỉ cắt mất phần lời của các lệnh hồi mạnh (> 3%), mà chính các lệnh này nuôi cả phương pháp.
Mức chốt càng thấp càng tệ; +3% còn +43% so với +146%. Giữ thoát hiện tại, không thêm chốt cứng.
