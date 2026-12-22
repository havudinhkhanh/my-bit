#!/usr/bin/env bash
# Cập nhật bot khi anh bấm "Cập nhật máy chủ" trên trang (dịch vụ mybit-update chạy tệp này bằng quyền root; bot KHÔNG có quyền root).
# Bot chỉ tạo được 1 tệp rỗng làm hiệu (data/update.req) – nội dung tệp không được đọc. Tệp này luôn chỉ làm đúng 1 việc: lấy nhánh chính của kho MyBit rồi khởi động lại bot.
# Bản mới lỗi cú pháp → không cài. Cài xong bot không gửi được trạng thái trong 2 phút → tự quay về bản cũ.
set -uo pipefail
R=/opt/my-bit; REQ=$R/scalper/data/update.req; ALIVE=$R/scalper/data/alive; OUT=/var/lib/mybit-update; URL=https://github.com/havudinhkhanh/my-bit.git
mkdir -p "$OUT"; exec 9>"$OUT/lock"; flock -n 9 || exit 0
rm -f -- "$REQ"
res() { printf '{"at":"%s","ok":%s,"m":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" "$2" > "$OUT/last.json.tmp" && chmod 644 "$OUT/last.json.tmp" && mv "$OUT/last.json.tmp" "$OUT/last.json"; echo "$2"; }
healthy() { local t0=$1 i; for i in $(seq 1 24); do sleep 5; [ -f "$ALIVE" ] && [ ! -L "$ALIVE" ] && [ "$(stat -c %Y "$ALIVE")" -gt "$t0" ] && systemctl is-active -q mybit-scalper && return 0; done; return 1; }
[ "$(git -C "$R" remote get-url origin)" = "$URL" ] || { res false "sai địa chỉ kho mã – không cập nhật"; exit 1; }
OLD=$(git -C "$R" rev-parse HEAD)
timeout 120 git -C "$R" pull -q --ff-only origin main || { res false "không tải được bản mới (mạng hoặc kho mã)"; exit 1; }
NEW=$(git -C "$R" rev-parse HEAD)
for f in "$R"/scalper/*.mjs "$R"/worker/*.js; do
  runuser -u mybit -- node --check "$f" >/dev/null 2>&1 || { git -C "$R" reset -q --hard "$OLD"; res false "bản mới lỗi cú pháp – giữ bản cũ"; exit 1; }
done
T0=$(date +%s); systemctl restart mybit-scalper
if healthy "$T0"; then res true "đã cập nhật và chạy lại"; exit 0; fi
if [ "$OLD" != "$NEW" ]; then git -C "$R" reset -q --hard "$OLD"; systemctl restart mybit-scalper; res false "bản mới không chạy được – đã quay về bản cũ"; else res false "đã khởi động lại nhưng bot chưa gửi được trạng thái"; fi
exit 1
