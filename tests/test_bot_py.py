"""🤖 Bot danh mục (app/bot.py): kiểm tĩnh, không cần thư viện hay dữ liệu.

Lỗi 14/12 → 20/12/2026: phần chẩn đoán trong run_all đặt biến tên `rows` (sổ lệnh, kiểu list) – trùng tham số
`rows` (dữ liệu thị trường, kiểu dict) của run_all → vòng bot bên dưới hỏng "'list' object has no attribute 'get'"
ở mọi lượt: kế hoạch cho bộ khớp lệnh mỗi phút không cập nhật, thông báo email / đẩy của bot không gửi.
Chạy: python -m unittest discover -s tests -p 'test_*.py'
"""
import ast
import pathlib
import unittest

SRC = (pathlib.Path(__file__).resolve().parent.parent / "app" / "bot.py").read_text(encoding="utf-8")


def _bound_names(fn: ast.FunctionDef) -> set[str]:
    """Tên được gán lại trong thân hàm (kể cả trong try / for / with), không tính hàm lồng bên trong."""
    out: set[str] = set()

    class V(ast.NodeVisitor):
        def visit_FunctionDef(self, n):  # hàm lồng có phạm vi riêng
            if n is fn:
                self.generic_visit(n)

        visit_AsyncFunctionDef = visit_FunctionDef

        def visit_Lambda(self, n):
            pass

        def visit_Name(self, n):
            if isinstance(n.ctx, ast.Store):
                out.add(n.id)

    V().visit(fn)
    return out


class RunAll(unittest.TestCase):
    def test_run_all_khong_gan_lai_tham_so_du_lieu(self):
        fn = next(n for n in ast.walk(ast.parse(SRC)) if isinstance(n, ast.FunctionDef) and n.name == "run_all")
        params = {a.arg for a in fn.args.args} - {"cfg_d1"}
        hit = sorted(params & _bound_names(fn))
        self.assertEqual(hit, [], f"run_all gán đè tham số {hit} – vòng bot dùng các tham số này cho mọi người dùng")


if __name__ == "__main__":
    unittest.main()
