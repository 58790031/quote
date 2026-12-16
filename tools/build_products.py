#!/usr/bin/env python3
"""从《民品产品价格表【需同步更新】.xlsx》生成网页使用的 js/products.js。

用法：
    python tools/build_products.py
    python tools/build_products.py "D:\\报价资料\\民品产品价格表【需同步更新】.xlsx"

脚本只读取工作簿中的 Sheet1，忽略 Sheet2 中与 Sheet1 重复的内容。
如果价格表新增了产品，更新 Excel 后重新运行本脚本即可同步到网页。
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path

import openpyxl


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = ROOT.parent / "数据库" / "民品产品价格表【需同步更新】.xlsx"
OUTPUT = ROOT / "js" / "products.js"


def clean_text(value):
    if value is None:
        return None
    if not isinstance(value, str):
        return value
    value = value.replace("\u00a0", " ").replace("㎜", "mm")
    value = re.sub(r"\s+", " ", value).strip()
    return value or None


def to_money(value):
    if isinstance(value, (int, float)):
        return round(float(value) + 1e-9, 2)
    return None


def main() -> int:
    source = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source.exists():
        print(f"找不到产品价格表：{source}")
        return 1

    workbook = openpyxl.load_workbook(source, data_only=True, read_only=True)
    sheet = workbook["Sheet1"]
    products = []

    for row in sheet.iter_rows(min_row=2, values_only=True):
        if len(row) < 11:
            continue
        _seq, height, color, code, name, model, spec, unit, note, minimum, guide = row[:11]
        name = clean_text(name)
        model = clean_text(model)
        if not name or not model:
            continue
        color = clean_text(color)
        note = clean_text(note)
        products.append(
            {
                "id": f"p{len(products) + 1:03d}",
                "code": clean_text(code),
                "name": name,
                "model": model,
                "spec": clean_text(spec),
                "unit": clean_text(unit),
                "color": color,
                "note": note,
                "height": height,
                "min": to_money(minimum),
                "guide": to_money(guide),
            }
        )

    workbook.close()

    payload = (
        "/* 本文件由 tools/build_products.py 自动生成，请勿手工修改。 */\n"
        f"window.JC_PRODUCT_META = {json.dumps({'count': len(products), 'source': source.name, 'generatedAt': date.today().isoformat()}, ensure_ascii=False)};\n"
        "window.JC_PRODUCTS = "
        + json.dumps(products, ensure_ascii=False, indent=1)
        + ";\n"
    )
    OUTPUT.write_text(payload, encoding="utf-8")
    print(f"已生成 {OUTPUT}，共 {len(products)} 条产品。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
