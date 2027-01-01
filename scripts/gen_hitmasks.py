"""为角色立绘生成轮廓点击蒙版（hitmasks.json）。

桌宠窗口是透明的固定尺寸窗口：为了让「只有小颖的轮廓、气泡、菜单和键鼠道具可点击，
其余区域穿透到桌面」，渲染层需要知道当前立绘哪些位置是不透明的。生产环境通过 file://
加载页面时 canvas 无法读取像素，所以在这里离线把每张立绘缩成 GRID × GRID 的位图：

    { "grid": 40, "masks": { "actions/idle/daily.png": "<hex>", ... } }

位图按行优先、小端位序打包成十六进制字符串，每格对应立绘的一个小方块；
格内不透明像素占比超过阈值即视为命中。

用法：
    python scripts/gen_hitmasks.py
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src" / "renderer" / "src" / "assets" / "characters" / "xuying"

#: 蒙版边长（格数）；显示 240px 时每格约 6px，放大 1.5 倍时约 9px
GRID = 40
#: 原始像素 alpha 超过该值视为不透明
ALPHA_THRESHOLD = 24
#: 格内不透明像素的平均灰度（0~255）达到该值视为该格命中（约 18% 像素不透明）
CELL_HIT_LEVEL = 46

#: 需要生成蒙版的立绘目录（相对 ASSET_DIR）
MASK_DIRS = ("actions", "costumes")


def build_mask(image_path: Path, grid: int = GRID) -> str:
    """把一张立绘压缩成 grid × grid 的轮廓位图并返回十六进制字符串。"""
    alpha = Image.open(image_path).convert("RGBA").getchannel("A")
    binary = alpha.point(lambda value: 255 if value > ALPHA_THRESHOLD else 0)
    cells = binary.resize((grid, grid), Image.BOX)
    packed = bytearray((grid * grid + 7) // 8)
    for row in range(grid):
        for col in range(grid):
            if cells.getpixel((col, row)) >= CELL_HIT_LEVEL:
                index = row * grid + col
                packed[index >> 3] |= 1 << (index & 7)
    return packed.hex()


def write_hitmasks(asset_dir: Path = ASSET_DIR, grid: int = GRID) -> Path:
    """扫描 actions/ 与 costumes/ 下的全部 PNG，写出 hitmasks.json。"""
    masks: dict[str, str] = {}
    for sub in MASK_DIRS:
        directory = asset_dir / sub
        if not directory.exists():
            continue
        for path in sorted(directory.rglob("*.png")):
            relative = path.relative_to(asset_dir).as_posix()
            masks[relative] = build_mask(path, grid)
    target = asset_dir / "hitmasks.json"
    with open(target, "w", encoding="utf-8", newline="\n") as handle:
        json.dump({"grid": grid, "masks": masks}, handle, ensure_ascii=False, separators=(",", ":"))
        handle.write("\n")
    print(f"轮廓蒙版 -> {target}（{len(masks)} 张）")
    return target


if __name__ == "__main__":
    write_hitmasks()
