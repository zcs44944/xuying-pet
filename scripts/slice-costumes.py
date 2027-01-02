"""从「321a066b…png」服装总表切出全部新增服装立绘。

用法：
    python scripts/slice-costumes.py [素材目录]

约定：
    - 服装总表为白底 PNG，共 5 列 × 4 行、每格一个角色（部分格子是重复服装 /
      纯表情姿态，按 SHEET_CELLS 里的映射决定保留哪些）；
    - 每格按「列内横向投影」自动检测上下边界（角色之间有空隙），
      再去白底、裁边、统一缩放到 512x512 透明画布；
    - 输出 costumes/<服装id>/001.png（换装间展示 + 桌宠兜底立绘）。

新增服装时：先在 SHEET_CELLS 里加格子映射，再在 slice-poses.py 的 COSTUME_META
里补名称 / 分类 / 季节 / 排序，并加一条数据库迁移，重新运行两个脚本即可。
"""
from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src" / "renderer" / "src" / "assets" / "characters" / "xuying"
DEFAULT_SOURCE = Path(r"D:\Desktop\UI素材\徐颖桌宠")

SHEET_FILE = "321a066b-d2da-43cc-99fc-ae4e442b44e8.png"
COLUMNS = 5

# (列号, 行号 0~3) -> 服装 id；没有映射的格子是重复服装 / 表情姿态，跳过
SHEET_CELLS: dict[tuple[int, int], str] = {
    (0, 2): "bunny",  # 粉色兔兔睡衣
    (1, 1): "sailor",  # 水手服 + 书本
    (1, 2): "whale",  # 鲸鱼抱抱（白毛衣）
    (1, 3): "catgirl",  # 猫耳娘 + 小黑猫
    (2, 1): "pajama",  # 猫咪睡衣（白色猫耳连帽）
    (2, 2): "yukata",  # 浴衣 + 团扇
    (3, 1): "camisole",  # 蓝色吊带裙
    (3, 2): "winter",  # 冬日围巾 + 热饮
    (3, 3): "hoodie",  # 卫衣 + 耳机（趴趴睡）
    (4, 1): "party",  # 黑色小礼裙 + 黑猫
    (4, 2): "sunflower",  # 向日葵草帽裙
    (4, 3): "cheer",  # 应援少女（蓝丝带白衫）
}

# 每列的行分隔线（y 坐标，含首尾）：相邻角色偶尔没有完整空隙，投影无法全部自动切开，
# 因此按列固定行界（依据整表投影人工校准）。
COLUMN_ROW_BOUNDS: dict[int, list[int]] = {
    0: [9, 300, 610, 903, 1194],
    1: [18, 328, 608, 927, 1165],
    2: [10, 329, 607, 919, 1187],
    3: [6, 320, 606, 925, 1182],
    4: [14, 331, 600, 921, 1160],
}

# 相邻格子越界侵入的碎块（鞋子 / 头发 / 道具边角），按服装 id 记录在总表坐标系中的擦除矩形。
# 这些碎块要么太大、要么与角色相连，无法用通用规则剔除，逐格人工标注最稳妥。
ERASE_RECTS: dict[str, list[tuple[int, int, int, int]]] = {
    # 左邻格子的头发沿左边界垂进来（保留格内自己的蓝色爱心与腿部，左边界止于 312）；
    # 顶部一条：上格「白 T 牛仔」的白鞋越过行界压在水手服头顶上方
    "sailor": [(256, 322, 312, 614), (312, 316, 531, 336)],
    # 上格「白 T 牛仔」的鞋从行界上方垂下来；左邻兔兔睡衣的头发沿左边界越界
    "whale": [(262, 608, 315, 927), (300, 608, 470, 630)],
    # 左邻「鲸鱼抱抱」格子的鲸鱼身体 / 鳍越过列界伸进来
    "hoodie": [(787, 980, 840, 1188)],
    # 左邻「卫衣+耳机」的头发越过列界
    "cheer": [(1050, 1035, 1092, 1160)],
    # 上格「运动球衣」的鞋从行界上方垂下来
    "camisole": [(830, 320, 995, 354)],
    # 左邻「蓝色吊带裙」的头发沿左边界越界（她的发梢最宽到 ~1075，自己的头发从 ~1088 开始）
    "party": [(1044, 325, 1082, 606)],
    # 左邻「鲸鱼抱抱」的头发与粉色爱心沿左边界越界（自己的裙摆从 ~577 开始）
    "yukata": [(519, 601, 564, 925)],
    # 右上角与「黑色小礼裙」共用的半个爱心（被列界切开，两边都擦）
    "catgirl": [(1040, 396, 1056, 448)],
}

ROW_MARGIN = 6  # 裁剪时上下左右多留的白边


def remove_border_fragments(image: Image.Image, max_fraction: float = 0.3) -> Image.Image:
    """清掉贴在裁剪边缘、来自相邻格子的碎块（鞋子 / 头发 / 道具边角）。

    连通域判定：与主角色（最大连通域）无关、包围盒小于画布 max_fraction、
    且接触裁剪边缘的透明底连通域一律删除；角色本体和靠近角色的道具不受影响。
    """
    width, height = image.size
    alpha = image.getchannel("A")
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    components: list[list[tuple[int, int]]] = []
    for start_y in range(height):
        for start_x in range(width):
            index = start_y * width + start_x
            if visited[index] or alpha_pixels[start_x, start_y] == 0:
                continue
            visited[index] = 1
            queue.append((start_x, start_y))
            component: list[tuple[int, int]] = []
            while queue:
                x, y = queue.popleft()
                component.append((x, y))
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < width and 0 <= ny < height:
                        n_index = ny * width + nx
                        if not visited[n_index] and alpha_pixels[nx, ny] != 0:
                            visited[n_index] = 1
                            queue.append((nx, ny))
            components.append(component)

    if len(components) <= 1:
        return image

    components.sort(key=len, reverse=True)
    main_area = len(components[0])
    pixels = image.load()
    limit = max_fraction * max(width, height)
    for component in components[1:]:
        xs = [x for x, _ in component]
        ys = [y for _, y in component]
        bbox_w = max(xs) - min(xs) + 1
        bbox_h = max(ys) - min(ys) + 1
        if max(bbox_w, bbox_h) >= limit:
            continue
        touches_border = (
            min(xs) == 0
            or min(ys) == 0
            or max(xs) == width - 1
            or max(ys) == height - 1
        )
        if not touches_border:
            continue
        if len(component) > main_area * 0.5:
            continue
        for x, y in component:
            pixels[x, y] = (0, 0, 0, 0)
    return image


def nonwhite_mask_row_counts(image: Image.Image, x0: int, x1: int) -> list[int]:
    """统计列条带 [x0, x1) 内每一行的非白像素数量。"""
    strip = image.crop((x0, 0, x1, image.height)).convert("RGB")
    gray = strip.convert("L")
    width, height = gray.size
    pixels = gray.load()
    counts: list[int] = []
    for y in range(height):
        count = 0
        for x in range(width):
            if pixels[x, y] < 232:
                count += 1
        counts.append(count)
    return counts


def detect_row_runs(counts: list[int]) -> list[tuple[int, int]]:
    """把投影切成内容段：合并相邻近段、丢弃小装饰段。"""
    runs: list[tuple[int, int]] = []
    start: int | None = None
    last_content = -999
    for y, count in enumerate(counts):
        if count >= PROJECT_MIN_PIXELS:
            if start is None:
                start = y
            last_content = y
        elif start is not None and y - last_content > RUN_MERGE_GAP:
            runs.append((start, last_content))
            start = None
    if start is not None:
        runs.append((start, last_content))
    return [(top, bottom) for top, bottom in runs if bottom - top >= MIN_RUN_HEIGHT]


def main() -> None:
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "slice_poses", Path(__file__).resolve().parent / "slice-poses.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载 slice-poses.py")
    slice_poses = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(slice_poses)
    edge_fade = slice_poses.edge_fade
    fit_canvas = slice_poses.fit_canvas
    trim_alpha = slice_poses.trim_alpha
    white_to_alpha = slice_poses.white_to_alpha

    source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    sheet_path = source_dir / SHEET_FILE
    if not sheet_path.exists():
        raise SystemExit(f"缺少服装总表: {sheet_path}")

    sheet = Image.open(sheet_path).convert("RGB")
    width = sheet.width
    strip_width = width / COLUMNS

    produced: list[str] = []
    for (col, row), costume_id in sorted(SHEET_CELLS.items()):
        bounds = COLUMN_ROW_BOUNDS[col]
        top, bottom = bounds[row], bounds[row + 1]
        x0 = round(col * strip_width)
        x1 = round((col + 1) * strip_width)
        box = (
            max(0, x0 - ROW_MARGIN),
            max(0, top - ROW_MARGIN),
            min(width, x1 + ROW_MARGIN),
            min(sheet.height, bottom + ROW_MARGIN),
        )
        crop = sheet.crop(box).copy()
        if costume_id in ERASE_RECTS:
            draw = ImageDraw.Draw(crop)
            for (ex0, ey0, ex1, ey1) in ERASE_RECTS[costume_id]:
                # 矩形四周多擦一个 ROW_MARGIN，覆盖裁剪边距里的越界碎块
                local = (
                    ex0 - ROW_MARGIN - box[0],
                    ey0 - ROW_MARGIN - box[1],
                    ex1 + ROW_MARGIN - box[0],
                    ey1 + ROW_MARGIN - box[1],
                )
                draw.rectangle(local, fill=(255, 255, 255))
        cut = white_to_alpha(crop)
        cut = remove_border_fragments(cut)
        canvas = fit_canvas(edge_fade(trim_alpha(cut)))
        target = ASSET_DIR / "costumes" / costume_id / "001.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)
        produced.append(costume_id)
        print(f"服装 {costume_id}: 来自 ({col}, {row}) 格")

    print(f"完成 {len(produced)} 套 -> {ASSET_DIR / 'costumes'}")


if __name__ == "__main__":
    main()
