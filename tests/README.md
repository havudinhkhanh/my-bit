# Kiểm tra tự động

Chạy trên máy: `node --test 'tests/*.test.mjs'` (Node 22 trở lên, không cần cài thêm gì).
GitHub tự chạy ở mỗi lần đẩy code và mỗi PR (`.github/workflows/check.yml`); bước đăng web nhanh (`web.yml`) cũng kiểm cú pháp trước khi đăng.

| Tệp | Kiểm gì |
|---|---|
| `syntax.test.mjs` | Cú pháp mọi file JavaScript (trang, Cloudflare Functions, worker, bot máy chủ riêng), các đoạn `<script>` trong trang HTML, mọi file JSON |
| `live_safety.test.mjs` | Chốt chặn của bot đặt lệnh thật: công tắc bật / xác nhận tiền thật, giới hạn ký quỹ 80% · giá trị lệnh 2× · mất xấu nhất 35% · số dư rơi 30% · lỗ ngày, từ chối khoá API có quyền rút tiền |
| `core.test.mjs` | Mật khẩu, cookie đăng nhập (không giả mạo được), gói hội viên, ⏸ tạm dừng bot tắt đủ mọi công tắc |

Sửa một giới hạn an toàn có chủ đích → sửa luôn test tương ứng trong cùng commit.
