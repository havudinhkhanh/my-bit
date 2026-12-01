# Mèo na na – chuyển video (Google Flow) thành khung vector

1. Tách khung: `ffmpeg -i walk.mp4 full/walk/%03d.png` (mỗi clip 1 thư mục: walk, run, sit_idle, sit_to_stand, stand_to_sit, turn;
   nhóm 2: groom_paw, groom_body, stretch, sit_to_loaf (thật ra đứng→nằm), loaf_to_curl (đứng→cuộn), sleep, wake;
   nhóm 3: roll, stalk, meow, annoyed, pounce).
2. `python3 conv.py full out` (chỉ ghi lại vài clip: `ONLY=sleep,wake python3 conv.py full out`) – lọc nền trắng ra hình mèo, mắt → lỗ, vòng cổ → lớp vàng, đồ viền, đưa mọi clip về cùng cỡ
   (cỡ theo diện tích thân, lấy 2 clip chuyển dáng làm thước), cắt vòng lặp khớp đầu–cuối + biến hình mượt chỗ nối, đo tốc độ chân (upf),
   ghi tâm thân từng khung (tx) để nối clip không trượt chân.
3. `python3 bestst.py out` – khung trong vòng đi / chạy giống dáng đứng nhất (st) → bắt đầu đi từ đó.
4. `python3 preview.py out walk 12` – ảnh lưới để soát.
5. Chép `out/<clip>.json` → `site/mascot-seq-v<tên>.json` (vwalk, vrun, vsit, vs2st, vst2s, vturn · vgpaw, vgbody, vstr, vs2l, vl2c, vsleep, vwake · vroll, vstalk, vmeow, vannoy, vpounce);
   clip chuyển dáng cắt bớt khung sau điểm `b` trong `CLIP` của mascot.js (vstr cắt còn 147 khung – cuối clip mèo quay mặt nhìn thẳng).
6. Nối clip: clip máy quay đứng yên dời khung theo tâm thân (`tx`) lúc vào / ra; `ae` khớp theo mắt (nằm → đứng); `yo` phát tới–lui đoạn nằm thở để giữ dáng.

7. Mắt: không khoét theo đốm màu nữa – json ghi vị trí mắt (đã lấp chỗ mất, làm mượt) + `es` (cỡ mắt), trình duyệt vẽ mắt cùng một kiểu mỗi khung (`pe`).
8. Khung giữa (48 hình/giây): `flowlib.py` – luồng quang học DIS trên video gốc; khung chính làm mượt mép theo thời gian có bù chuyển động (1-2-1), khung giữa i+½ nội suy theo luồng → json có `m` (khung giữa). Trình duyệt hiện khung chính / khung giữa gần nhất, không nắn viền.
9. `python3 finalize.py out4 [vwalk,…]` – chép vào site, cắt cho khớp chỉ số khung bảng đang chạy (giữ nguyên các mốc a/b/on trong mascot.js).

10. Nhóm 4 (30/11): `look_up, lick_lips, loaf, startle, swat, jump, yarn, scratch, slip, stairs_up, stairs_down, fireplace, basket_in, basket_out`
    → `vlook, vlick, vloaf, vstartle, vswat, vjump, vyarn, vscratch, vslip, vstup, vstdn, vfire, vbskin, vbskout` (prompt: `flow_prompts.md`).
11. 72 hình/giây: `SUB=2` (mặc định) → mỗi khoảng 2 khung giữa (i+⅓, i+⅔), json ghi `ms: 2`; trình duyệt chọn khung gần thời điểm nhất (`midAt`).
12. Clip mèo đi xa trong khung (`ROOT`: cầu thang, rổ, lò sưởi, trượt té): mốc chạy theo thân, đường đi ghi `rx` (đơn vị) → mascot.js dời khung mèo theo.
    Clip đi vào từ mép (`EDGE`) bỏ các khung đầu còn bị mép cắt.
13. Đạo cụ màu kem (len, trụ cào, rổ) đo bằng kênh b* (Lab): `pp` = khung đạo cụ đứng yên, `pb`/`pr` = tâm / bán kính cuộn len từng khung; cầu thang đo tay (`STAIR`) → `sg`.
    Trình duyệt vẽ đạo cụ PHÍA SAU mèo (video đã che đúng chỗ).
14. Nhảy cao quá mép trên (`jump`): `fix_top` nới khung lên, dựng lại các khung bị cắt từ khung đủ trước / sau (dời theo độ cao chân sau).
15. `stairs_down` chỉ dùng từ khung 54 (mèo đứng trên bậc giữa) → cắt bỏ 50 khung đầu khi chép vào site (mốc `a: 4` trong mascot.js).
16. Nhóm 5 (1/12): `brace_sit, brace_stand` → `vbsit, vbstand` (giữ thăng bằng khi cuộn trang). Video 15 giây → cắt sẵn khung gốc (ngồi 40–236, đứng 36–236) vào `full/<clip>` trước khi chạy.
    `brace_stand` nhỏ hơn dáng đi ~6% → `K *= 1.06`. Mắt `vbsit` khung 33–73 (cúi đầu) và 151–169 (lắc đầu) đo sai / mất → đặt lại theo đốm mắt vàng gần mũi + vị trí đỉnh đầu, làm mượt.
    mascot.js: `bsIn / bsH / bsOut` (ngồi) · `btIn / btH / btOut` (đứng) – vào thế, giữ thế phát tới–lui suốt lúc cuộn, ngừng cuộn thì ra.
