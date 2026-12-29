# Ghi chú làm việc cho Claude

## App dùng riêng (Jason 19/12/2026)
- "Bỏ pro free đi, giờ app này tôi tự dùng thôi": KHÔNG còn gói Free / Standard / Pro – `can()` luôn đúng, không thêm khoá gói, nhãn ★ Pro, bảng giá hay nút nâng cấp mới. Trường `f` trong changelog không còn hiện.

## Nhật ký phiên bản ("Có gì mới", trang #/changes)
- Mỗi thay đổi người dùng thấy được (tính năng mới, cải tiến, sửa lỗi) → thêm 1 mục vào `site/changelog.json` trong CÙNG commit.
- Phiên bản = ngày theo giờ VN (`2026.11.17`); thêm mục vào phiên bản của ngày đó, chưa có thì tạo phiên bản mới ở ĐẦU mảng `rel` (mới nhất trước), kèm tiêu đề `t`/`te` và tóm tắt `s`/`se`.
- Mục: `c` = new | imp | fix | res · `a` = bot | live | chart | ui | notif | port | acct | perf | mascot | res · `t`/`te` tiêu đề VI/EN · `d`/`de` chi tiết (tuỳ chọn)
  · `f` = khoá tính năng theo gói (bot, futures, backtest…: hiện ★ Pro) · `aud: "admin"` = chỉ quản trị viên thấy (tài khoản Binance thật, máy chủ riêng, nghiên cứu nội bộ) · `go` = đường dẫn mở tính năng · `hi: 1` = điểm nhấn.
- Viết bằng lời người dùng; không ghi đường dẫn máy chủ, tên kho riêng, khoá, hay thông tin cá nhân.

## Phòng thử nghiệm phương pháp (research/lab.py, lab_methods.py)
- Quy tắc của Jason (27/11/2026): phương pháp nào kiểm chứng cả giai đoạn CÓ LỜI là phải có công tắc 🧪 sàn thử + 💰 tiền thật ngay, không cần nhắc.
- Cơ chế đã có sẵn và tự động: phương pháp trả ma trận tỉ trọng qua `_out(D, W)` → lab.py ghi `site/lab_targets.json` mỗi ngày → máy chủ riêng giữ danh mục (`worker/labx.js` sàn thử, `scalper/live.mjs` → `lxSync` tiền thật) → web tự hiện 2 công tắc (`lxM` trong `site/app-bot.js`). Thêm phương pháp mới: LUÔN đi qua `_out(D, W)`.
- Công tắc mặc định TẮT; bật tiền thật luôn qua xác nhận 2 bước, bước cuối là `askHold` (giữ nút 3 giây, nêu số dư / số được dùng / đòn bẩy / mức tự ngừng – Jason 22/12/2026 bỏ gõ chữ). Không tự bật thay Jason.

## Sàn thử là thước đo phương pháp (Jason 23/12/2026)
- "Không bao giờ được dừng vì lí do hết tiền, nó là ảo mà": lệnh ảo thiếu tiền → `need()` (worker/scalp_core.js) tự nạp thêm từng 100 USDT ảo, ghi `S.depL` để biểu đồ đánh dấu. Không thêm chỗ nào bỏ lệnh ảo vì hết vốn ảo.
- Tiền nạp không tính là lời (vốn, đỉnh, mốc đầu ngày cùng cộng lên); cỡ lệnh ảo dùng `sizeEq()` (không gồm tiền nạp), không dùng `equity()`.
- Sàn thử cũng không dừng vì lỗ trong ngày, không giới hạn số lần Bắt râu cùng lúc (lệnh quá `hk_max` có dấu `ov`). `hk_max` trong thiết lập là của Binance thật – không đổi số này để nới sàn thử.
- Chỉ sàn thử. Tài khoản Binance thật chạy độc lập, không đọc số dư / tiền nạp của sàn thử.

## Lệnh tay của Jason trên Binance (✋, scalper/live.mjs → mSync / mHist)
- Nguyên tắc: bot KHÔNG tự đụng tới lệnh tay (không đóng, không sửa / huỷ lệnh của Jason); mọi thao tác chỉ chạy khi Jason bấm trên trang.
- Ngoại lệ DUY NHẤT (Jason duyệt 15/12/2026): 🛡️ lưới an toàn `lv_msl` (mặc định TẮT, mức `lv_mslP` %) – `mSafe` chỉ ĐẶT THÊM 1 lệnh cắt lỗ cho lệnh tay Short mở SAU lúc bật mà sau 60 giây chưa có cắt lỗ. Không mở rộng (Long, lệnh mở trước lúc bật, tự đóng, tự dời / đặt lại mức) khi Jason chưa duyệt; không tự bật thay Jason.
- Mức cắt chưa có kiểm chứng: số liệu để chọn nằm ở trang Kết quả → bảng "Nếu lệnh tay Short có cắt lỗ" (máy chủ ghi đỉnh lời / mức lỗ sâu nhất của từng lệnh tay vào `dx` – `mExc`).

## Quy ước giao diện (Jason 30/11/2026 – "nhớ lấy")
- Nút luôn có CHỮ (không chỉ biểu tượng); nút phẳng – không bóng nổi, không gradient.
  · Ngoại lệ Jason duyệt (02/12/2026): nút thu gọn / mở tất cả ở tiêu đề bảng chỉ biểu tượng (chữ để trong title + trình đọc màn hình).
  · Ngoại lệ Jason duyệt (08/12/2026): nút Làm mới trên thanh trên chỉ biểu tượng (thanh trên chật; chữ để trong title + aria-label).
  · Ngoại lệ Jason duyệt (13/12/2026): nút ☰ Menu trên thanh trên chỉ biểu tượng; nút ngôn ngữ chỉ chữ VI / EN (bỏ quả địa cầu).
  · Ngoại lệ Jason yêu cầu (15/12/2026): danh sách phương pháp (tab Phương pháp) – cần gạt thật / thử ở TỪNG HÀNG không lặp chữ "Binance thật" / "Sàn thử"; tên tài khoản nằm 1 lần ở tiêu đề cột của nhóm (điện thoại: biểu tượng 💰 / 🧪), cần gạt vẫn có aria-label + title.
- Cột chứa nút trong bảng luôn có tiêu đề ("Thao tác", "Xem lại"…), không để trống.
- Tên trang nằm trên thanh trên (điện thoại lẫn máy tính) → không lặp tiêu đề lớn trong trang.
- Jason 15/12/2026: danh sách dài (phương pháp…) → mục ĐANG BẬT gom lên đầu, CHƯA BẬT xuống dưới, trong mỗi nhóm vẫn chia theo loại; mỗi mục 1 dòng (điện thoại cũng 1 hàng: tên + cần gạt cùng hàng) – không để 1 mục chiếm 3–4 dòng.
- Jason 04/12/2026: mọi cặp THẬT / THỬ (công tắc, nút đổi sàn, cột bảng, danh sách xếp dọc) → THẬT luôn bên trái (hoặc trên), THỬ bên phải (hoặc dưới). Tên tài khoản thống nhất: "Binance thật" / "Binance Demo" / "Sàn thử".

## Kiểm tra tự động (tests/)
- Trước khi đẩy code: `node --test 'tests/*.test.mjs'` phải xanh. GitHub chạy lại ở mỗi PR / lần đẩy (check.yml); web.yml không đăng web nếu lỗi cú pháp.
- Đổi giới hạn an toàn của bot tiền thật (RISK, công tắc, kiểm khoá API) là việc Jason duyệt – sửa test tương ứng trong CÙNG commit, không nới test cho xanh.

## Mã trang web chia theo tệp (site/)
- app.js: khung chung, trang Tổng quan, hàm dùng chung. Trang tải khi cần (lazyJs): app-bot.js (bot), app-pf.js (Danh mục, Sàn thử), app-mkt.js (Cơ hội, Coin, Nhóm ngành, Radar, Cặp coin, Phương pháp), app-acct.js (Tài khoản, Quản trị, Có gì mới, Định nghĩa, Phím tắt, Công cụ), app-plan.js, app-tax.js, app-wrap.js.
- Hàm / biến khai báo trong tệp tải khi cần KHÔNG được gọi từ app.js hay tệp khác (lúc tệp chưa tải sẽ lỗi) – cần dùng chung thì chuyển về app.js. tests/split.test.mjs kiểm tra.
- Thêm tệp tải khi cần mới: hàm tạm `async function viewX(...a) { await lazyJs("tệp.js"); return viewX(...a); }` trong app.js + JSV + optimize_site.py (thu gọn & gắn phiên bản).

## Máy chủ riêng (VPS) – phiên bản & nút cập nhật (Jason 22/12/2026)
- Sửa bất kỳ tệp nào trong scalper/ hay worker/ mà máy chủ dùng → chạy `node scalper/ver.mjs --write` trong CÙNG commit (tests/vpsver.test.mjs kiểm tra). Trang tự hiện "Máy chủ bot có bản mới" + nút Cập nhật máy chủ.
- Nút chỉ tạo tệp hiệu `data/update.req`; dịch vụ `mybit-update` (root) chạy scalper/update.sh. KHÔNG cho trang / bot truyền tham số, địa chỉ hay lệnh vào đó. Không tự bấm cập nhật thay Jason.
- Lỗi không im lặng: thao tác hỏng phải báo bằng toast hoặc thông báo điện thoại; không viết `catch {}` rỗng ở chỗ đụng tới lệnh, lưu thiết lập, gửi thông báo.
- App mượt: không `background-attachment:fixed`, không hoạt ảnh vô hạn đổi box-shadow / SVG lúc không thấy (tests/perf_css.test.mjs).

## Báo cáo tối (app/nightreport.py, Jason 23/12/2026 "sửa cách lấy dữ liệu")
- Lượt nhanh 15 phút (app/live.py) gọi `nightreport.run`: từ 20:45 giờ VN, mỗi ngày 1 lần, đọc `scalpledger` + nhật ký `scalpstate` của tài khoản quản trị → lưu user_data `nightrep` + 1 thông báo chuông / đẩy. Chỉ đọc – không gọi sàn, không đổi thiết lập bot.
- Lịch "Báo cáo tối" của Claude đọc `GET /api/nightreport?k=<NIGHT_REPORT_TOKEN>` (thêm `&fmt=text` để lấy chữ). Khoá là biến bí mật Cloudflare Pages do Jason đặt; chưa đặt = cổng tắt (404). tests/nightreport.test.mjs, tests/test_nightreport.py.
- Kho công khai: không in số lệnh / lời lỗ của báo cáo ra log Actions; test chỉ dùng số giả.
- `nightrep` = {last, reps (≤ 120 tối, bỏ danh sách từng lệnh), hist}. Lần đầu có `reps` thì dựng lại tối đa 30 tối trước từ sổ lệnh. Trang xem lại: #/bot/reports (viewNightReports, app-bot.js); `?d=YYYY-MM-DD` trên cổng đọc lấy một tối cũ.

## Riêng tư (Jason 22/12/2026 – "đảm bảo privacy tối đa")
- Kho này CÔNG KHAI: mã, ghi chú, lời commit, nhật ký Actions, artifact và bộ nhớ đệm đều coi như ai cũng đọc được. KHÔNG đưa số dư, lời / lỗ, danh sách lệnh, vị thế, email, IP hay ảnh chụp tài khoản thật vào đó – kể cả làm ví dụ trong ghi chú nghiên cứu.
- Số liệu bot cần xem lại → ghi vào `priv/` (plog trong app/bot.py) và chỉ đẩy sang kho riêng tư bot-status. tests/privacy.test.mjs kiểm tra.
- Bảo mật web (22/12/2026): kết nối tới trang ngoài mới → phải thêm vào connect-src trong functions/_middleware.js (tests/mfa.test.mjs kiểm tra); thư viện JS đặt trong site/vendor, không tải từ CDN. API mới làm NỚI tiền thật / đổi khoá / quản trị → gọi `sudoNeed()` (functions/_lib/mfa.js); việc TẮT, giảm, đóng lệnh thì không bao giờ được chặn bằng hỏi mã. Không tự bật / tắt đăng nhập 2 lớp thay Jason.

## Bắt râu sập – luật riêng cho Short (Jason duyệt 29/12/2026: "sửa, chạy sàn thử, sàn thật luôn đi")
- Short (cú vọt): KHÔNG cắt lỗ đuổi (`hk_sTr` = 0), giữ đủ `hk_h` phút, cỡ mỗi lần bắt = `hk_sSz` % so với Long (50). Áp cho cả sàn thử lẫn Binance thật. Long, "mua ngay", luật đỉnh nhịp nảy, cắt lỗ thảm hoạ giữ nguyên.
- Vốn nhỏ (tiền thật): sàn bắt mỗi lệnh ≥ ~5,5 USDT → "nửa cỡ" = BỚT MỨC chờ (`shortLv` trong scalper/live.mjs), không đặt đủ mức ở cỡ tối thiểu.
- Vẫn ghi đuổi lời lẽ ra đóng ở đâu (`dx.ox` khi `rl: "hold"`, sàn thử `sx`) để so lại sau ≥ 30 lệnh Short. Bằng chứng: research/r60_note.md.
- Mô phỏng danh mục (`port()` trong research/r60_calc.py): giới hạn số cú cùng lúc phải đếm CẢ cú đang chờ khớp – các vòng trước không đếm nên % danh mục cao hơn thực tế.

## Hết tiền trống trên Binance thật (Jason duyệt 29/12/2026: "ok, sửa luôn")
- Sàn từ chối vì thiếu ký quỹ (-2019 / -2018) lúc MỞ lệnh → `err()` KHÔNG tăng bộ đếm 5 lỗi, chỉ bỏ lệnh đó + `lowNote` (tối đa 1 tin / 6 giờ). Lỗi khác, và lỗi khi đóng / huỷ / đặt cắt lỗ, vẫn đếm và ngừng như cũ – không nới thêm.
- Bắt râu thiếu tiền cho đủ mức → `fitLv`: bớt mức / bớt cỡ cho vừa 90% tiền trống (mua ngay trước, rồi mức gần / xa theo `lv_small`). Không bao giờ tăng cỡ; mọi giới hạn vốn / rủi ro khác giữ nguyên.
- `availUse` trừ tạm ký quỹ ngay sau mỗi lệnh mở (số thật đọc lại sau vài giây).
