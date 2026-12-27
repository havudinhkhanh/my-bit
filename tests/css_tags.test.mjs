// Nhãn chiều lệnh trên thẻ ("chờ Short"): inline-flex nuốt khoảng trắng giữa 2 phần chữ → phải có gap (Jason 27/12/2026)
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../site/app.css", import.meta.url), "utf8");
test("nhãn chờ Long / Short có khoảng cách giữa 2 chữ", () => {
  const m = css.match(/\.sc-oc>\.r1>span:first-child>:is\(\.up,\.down\)\{display:inline-flex[^}]*\}/); assert.ok(m); assert.match(m[0], /gap:\.\d+em/); });
test("nền hàng tab che đúng khe tới hàng lọc (theo --oflg, mặc định 8px như app.js)", () => {
  assert.match(css, /\.sc-tbar::before\{bottom:calc\(-1 \* var\(--oflg,8px\) - 2px\)!important\}/); });
