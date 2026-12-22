// Dấu vân tay của mã chạy trên máy chủ riêng: băm runner.mjs + mọi tệp nó dùng tới. Máy chủ tự tính lúc khởi động (sys.ver), trang web đọc site/vpsver.json
// (cùng cách tính, ghi sẵn trong kho) → khác nhau = máy chủ đang chạy bản cũ. Chỉ tính mã máy chủ, sửa giao diện web thì KHÔNG báo có bản mới.
//   Ghi lại sau khi sửa scalper/ hay worker/:  node scalper/ver.mjs --write      (tests/vpsver.test.mjs kiểm tra)
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "..");
export function vpsFiles(entry = path.join(HERE, "runner.mjs"), seen = new Set()) {
  if (seen.has(entry)) return seen; seen.add(entry);
  for (const m of fs.readFileSync(entry, "utf8").matchAll(/^\s*(?:import|export)\s[^;]*?from\s+"(\.[^"]+)"/gm)) vpsFiles(path.join(path.dirname(entry), m[1]), seen);
  return seen;
}
export function vpsVer() {
  const h = crypto.createHash("sha256");
  for (const f of [...vpsFiles()].sort()) h.update(path.relative(ROOT, f).split(path.sep).join("/") + "\0").update(fs.readFileSync(f)).update("\0");
  return h.digest("hex").slice(0, 10);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = vpsVer(); if (process.argv.includes("--write")) fs.writeFileSync(path.join(ROOT, "site", "vpsver.json"), JSON.stringify({ ver: v }) + "\n");
  console.log(v);
}
