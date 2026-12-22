// 🔒 Kho mã CÔNG KHAI (Jason 22/12/2026: "đảm bảo trên github public không có thông tin portfolio, dữ liệu cá nhân"). Bài này chặn các đường rò đã từng có.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, readdirSync } from "node:fs"; import { execSync, spawnSync } from "node:child_process";
const rd = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), ls = (g) => execSync(`git ls-files ${g}`, { encoding: "utf8", cwd: new URL("..", import.meta.url) }).split("\n").filter(Boolean);
test("log GitHub Actions không in email người dùng", () => { for (const f of ls("'app/*.py' 'scripts/*.py'")) for (const l of rd(f).split("\n")) assert.ok(!(/\blog\.\w+\(|\bprint\(/.test(l) && /email["']\s*[\])]/.test(l)), `${f}: ${l.trim().slice(0, 120)}`); });
test("số liệu bot chỉ ghi vào priv/, không in ra log công khai và không nằm trong data/ (bộ nhớ đệm)", () => {
  const s = rd("app/bot.py"); assert.ok(!/log\.\w+\("(Bot lướt giây|Bot giám sát|Cỗ máy vốn)/.test(s)); assert.ok(!/data\/diag/.test(s)); assert.match(rd(".gitignore"), /^\/priv\/$/m);
  for (const l of s.split("\n").filter((x) => /\blog\.\w+\(/.test(x))) assert.ok(!/scalpstate|tài sản|trades|r\.get\(/.test(l), l.trim());
});
test("workflow: không tải dữ liệu / trang đã dựng lên artifact công khai", () => {
  for (const f of readdirSync(new URL("../.github/workflows/", import.meta.url))) { const s = rd(".github/workflows/" + f); for (const m of s.matchAll(/upload-artifact@[\s\S]*?path:\s*(\S+)/g)) assert.match(m[1], /^research_out/, `${f} → ${m[1]}`); assert.ok(!/cat .*priv\/|cat .*diag\.json/.test(s), f); }
});
test("không có khoá kho riêng tư → không đẩy báo cáo đi đâu", () => {
  const r = spawnSync("bash", ["scripts/publish_status.sh", "live", "README.md"], { cwd: new URL("..", import.meta.url), env: { PATH: process.env.PATH, HOME: process.env.HOME }, encoding: "utf8" }); assert.equal(r.status, 0); assert.match(r.stdout, /không đẩy báo cáo ra nhánh công khai/);
});
test("mã nguồn / ghi chú không chứa số tiền thật, email riêng, tệp dữ liệu người dùng", () => {
  const F = ls("."); for (const f of F) assert.ok(!/(^|\/)(portfolio|watchlist|journal|scalpstate|scalpledger|scalpdays|diag|taxbook\d*)\.(json|csv)$|\.env$|\.sqlite$/.test(f), f);
  for (const f of F.filter((x) => /\.(md|py|js|mjs|json|yml|yaml|sh|html)$/.test(x) && !/vendor|tests\//.test(x))) for (const l of rd(f).split("\n")) {
    if (l.length > 4000) continue;
    assert.ok(!/(sổ tiền thật|tiền thật)[^\n]{0,60}[−+-]\s?\d+[.,]\d+ ?(USDT|USD|\$)/i.test(l), `${f}: ${l.slice(0, 140)}`);
    for (const m of l.matchAll(/[\w.+-]+@(gmail|yahoo|outlook|icloud|hotmail)\.com/g)) assert.ok(/^(ban|vidu|ten)@/.test(m[0]), `${f}: có địa chỉ email`);
  }
});
