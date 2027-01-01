"""从生成的食物 / 饮品贴纸总表切出喂食道具素材。

用法：
    python scripts/slice-food.py

约定（见 docs/ASSET_PIPELINE.md）：
    - .tmp/food-sheet.png：8 种食物，按 FEED_FOOD_ORDER 从左到右、从上到下排列；
    - .tmp/drink-sheet.png：6 种饮品，按 FEED_DRINK_ORDER 排列；
    - 两张表都是白底、物品互不接触的贴纸总表，按投影自动切分；
    - 输出 assets/items/<food|drink>/<id>.png（160 画布、透明底、居中）。

喂食目录（src/shared/data/feed-items.ts）新增物品时：
把生成的贴纸总表放进 .tmp/ 并在下面两个顺序数组里同步补 id，重新运行即可。
"""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src" / "renderer" / "src" / "assets" / "characters" / "xuying"

#: 食物总表 → 物品 id，按「列优先」（每列从上到下）排列；总表画面为 4 列 2 行：
#: 第 1 行是火锅 / 烤串 / 蛋糕 / 草莓，第 2 行是薯条 / 炸鸡 / 小笼包 / 冰淇淋
FEED_FOOD_ORDER = (
    "hotpot",
    "fries",
    "bbq",
    "fried-chicken",
    "cake",
    "xiaolongbao",
    "strawberry",
    "ice-cream",
)

#: 饮品总表 → 物品 id，按「列优先」排列；总表画面为 3 列 2 行：
#: 第 1 行是奶茶 / 草莓奶昔 / 美式咖啡，第 2 行是热牛奶 / 果汁 / 柠檬茶
FEED_DRINK_ORDER = (
    "bubble-tea",
    "hot-milk",
    "strawberry-milkshake",
    "juice",
    "americano",
    "lemon-tea",
)

#: 输出画布边长
ITEM_SIZE = 160
#: 内容最大边长
ITEM_MAX_CONTENT = 148

#: 投影切分参数：小于该尺寸的连通段（小星星 / 爱心装饰）会被合并进邻近物品
MIN_RUN = 90
RUN_MERGE_GAP = 30


def load_slice_poses():
    spec = importlib.util.spec_from_file_location(
        "slice_poses", Path(__file__).resolve().parent / "slice-poses.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载 slice-poses.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.edge_fade, module.trim_alpha, module.white_to_alpha


def runs_from_projection(counts: list[int], min_pixels: int = 3) -> list[tuple[int, int]]:
    """把投影切成内容段：忽略极小段并合并相近段（用于过滤小装饰）。"""
    runs: list[tuple[int, int]] = []
    start: int | None = None
    last_content = -999
    for index, count in enumerate(counts):
        if count >= min_pixels:
            if start is None:
                start = index
            last_content = index
        elif start is not None and index - last_content > RUN_MERGE_GAP:
            if last_content - start >= MIN_RUN:
                runs.append((start, last_content))
            start = None
    if start is not None and last_content - start >= MIN_RUN:
        runs.append((start, last_content))
    return runs


def projection_counts(image: Image.Image, axis: str) -> list[int]:
    """按行（axis='y'）或列（axis='x'）统计非白像素数量。"""
    gray = image.convert("L")
    width, height = gray.size
    pixels = gray.load()
    if axis == "y":
        return [sum(1 for x in range(width) if pixels[x, y] < 232) for y in range(height)]
    return [sum(1 for y in range(height) if pixels[x, y] < 232) for x in range(width)]


def fit_item(image: Image.Image) -> Image.Image:
    """等比缩放到 160 画布并水平垂直居中。"""
    scale = min(ITEM_MAX_CONTENT / image.width, ITEM_MAX_CONTENT / image.height)
    width = max(1, round(image.width * scale))
    height = max(1, round(image.height * scale))
    resized = image.resize((width, height), Image.LANCZOS)
    canvas = Image.new("RGBA", (ITEM_SIZE, ITEM_SIZE), (0, 0, 0, 0))
    canvas.paste(resized, ((ITEM_SIZE - width) // 2, (ITEM_SIZE - height) // 2), resized)
    return canvas


def slice_sheet(
    sheet: Image.Image, order: tuple[str, ...], kind: str, columns_count: int, helpers
) -> list[str]:
    """把一张贴纸总表按「列条带 → 条带内上下切分」切成物品并输出。"""
    edge_fade, trim_alpha, white_to_alpha = helpers
    columns = runs_from_projection(projection_counts(sheet, "x"))
    if len(columns) != columns_count:
        raise SystemExit(
            f"{kind} 总表检测到 {len(columns)} 列（{columns}），与期望 {columns_count} 列不符"
        )
    per_column = len(order) // columns_count
    produced: list[str] = []
    for (left, right) in columns:
        strip = sheet.crop((max(0, left - 8), 0, min(sheet.width, right + 8), sheet.height))
        rows = runs_from_projection(projection_counts(strip, "y"))
        if len(rows) != per_column:
            raise SystemExit(
                f"{kind} 总表第 {produced and '' or ''}列检测到 {len(rows)} 行（{rows}），与期望 {per_column} 行不符"
            )
        for (top, bottom) in rows:
            if len(produced) >= len(order):
                break
            item_id = order[len(produced)]
            crop = strip.crop((0, max(0, top - 8), strip.width, min(sheet.height, bottom + 8)))
            cut = white_to_alpha(crop)
            canvas = fit_item(edge_fade(trim_alpha(cut)))
            target = ASSET_DIR / "items" / kind / f"{item_id}.png"
            target.parent.mkdir(parents=True, exist_ok=True)
            canvas.save(target, optimize=True)
            produced.append(item_id)
            print(f"{kind}/{item_id}")
    if len(produced) != len(order):
        raise SystemExit(f"{kind} 总表只切出 {len(produced)} 个物品，期望 {len(order)} 个")
    return produced


def main() -> None:
    helpers = load_slice_poses()
    food_path = ROOT / ".tmp" / "food-sheet.png"
    drink_path = ROOT / ".tmp" / "drink-sheet.png"
    if not food_path.exists() or not drink_path.exists():
        raise SystemExit(f"缺少贴纸总表: {food_path} / {drink_path}")
    slice_sheet(Image.open(food_path).convert("RGB"), FEED_FOOD_ORDER, "food", 4, helpers)
    slice_sheet(Image.open(drink_path).convert("RGB"), FEED_DRINK_ORDER, "drink", 3, helpers)
    print(f"完成 -> {ASSET_DIR / 'items'}")


if __name__ == "__main__":
    main()
