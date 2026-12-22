// Chặn các lỗi làm app giật đã gặp (22/12/2026): đo bằng trình duyệt thật rồi ghi lại thành quy tắc.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const css = fs.readFileSync(new URL("../site/app.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
test("không dùng background-attachment:fixed (vẽ lại cả trang mỗi khung khi cuộn)", () => assert.ok(!/background-attachment\s*:\s*fixed/.test(css)));
test("xe tuần lộc chỉ hiện lúc bay (cử động ngầm = vẽ lại trang 60 lần / giây)", () => assert.match(css, /\.xm-sled:not\(#_z\):not\(\.fly\)\{display:none!important\}/));
test("chấm nhấp nháy vô hạn không được đổi box-shadow", () => { const k = css.match(/@keyframes sxPulse\{.*?\}\s*\}/s)[0]; assert.ok(!/box-shadow/.test(k)); });
test("biến --ctl chỉ là CHIỀU CAO nút (22/12: bị đặt trùng thành màu → nút, ô nhập bẹp)", () => { for (const m of css.matchAll(/--ctl:([^;}]+)/g)) assert.match(m[1], /^\d+px$/); });
