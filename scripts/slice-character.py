"""把角色动作合图（6 列 x 4 行 + 底部小物）切分为动作帧与服装立绘。

用法：
    python scripts/slice-character.py <character-sheet.png>

输入：`b5561057-...png` 这类 1254x1254 的 RGBA 合图，白底透明噪声边缘，每行一套服装，
每行 6 个全身姿态；底部一行为小表情 / 道具。
输出：`src/renderer/src/assets/characters/xuying/` 下的 actions、costumes、preview.png。
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT_DIR = ROOT / "src/renderer/src/assets/characters/xuying"

# 行 -> 服装；列索引 -> 动作（None 表示该格暂不使用）
ROW_SPECS = [
    {
        "costume": "maid",
        "actions": {1: "hug", 3: "happy", 4: "eat"},
    },
    {
        "costume": "daily",
        "actions": {0: "idle", 1: "sit", 3: "drink", 4: "music", 5: "wave"},
    },
    {
        "costume": "floral",
        "actions": {2: "sleep", 4: "gift", 5: "surprised"},
    },
    {
        "costume": "sporty",
        "actions": {1: "sad", 4: "peek", 5: "angry"},
    },
]

# 行内容带（设计稿 1254x1254 坐标系，按比例换算）
ROW_BANDS = [(12, 282), (306, 548), (560, 830), (850, 1124)]
ALPHA_KEEP = 48  # 低于此值的半透明噪点视为背景


def detect_col_runs(alpha_small, y0, y1, count=6):
    """在行带内按列投影找出 count 个内容区间。"""
    w2, _ = alpha_small.size
    px = alpha_small.load()
    col = [sum(1 for y in range(y0, y1) if px[x, y] > 60) for x in range(w2)]
    runs, start = [], None
    for x, value in enumerate(col):
        if value > 0 and start is None:
            start = x
        elif value == 0 and start is not None:
            if x - start > 4:
                runs.append((start * 2, x * 2))
            start = None
    if start is not None:
        runs.append((start * 2, w2 * 2))
    if len(runs) != count:
        raise SystemExit(f"列检测到 {len(runs)} 段，预期 {count} 段，请检查输入图")
    return runs


def clean_alpha(im):
    """去掉低透明度噪点，保留角色本体。"""
    im = im.convert("RGBA")
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < ALPHA_KEEP else v)
    return Image.merge("RGBA", (r, g, b, a))


def trim_to_square(im, pad=6):
    """按 alpha 裁到内容包围盒，再居中贴到正方形透明画布。"""
    bbox = im.getchannel("A").point(lambda v: 255 if v > 0 else 0).getbbox()
    if bbox is None:
        raise ValueError("空白图像")
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad)
    y1 = min(im.height, y1 + pad)
    crop = im.crop((x0, y0, x1, y1))
    side = max(crop.width, crop.height)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2), crop)
    return canvas


def main():
    if SHEET is None or not SHEET.exists():
        raise SystemExit("用法: python scripts/slice-character.py <character-sheet.png>")
    sheet = Image.open(SHEET).convert("RGBA")
    sx = sheet.width / 1254
    sy = sheet.height / 1254
    alpha_small = sheet.getchannel("A").resize((sheet.width // 2, sheet.height // 2), Image.BOX)

    actions_dir = OUT_DIR / "actions"
    costumes_dir = OUT_DIR / "costumes"
    actions_dir.mkdir(parents=True, exist_ok=True)
    costumes_dir.mkdir(parents=True, exist_ok=True)

    thumbs = []
    for row_idx, (y0, y1) in enumerate(ROW_BANDS):
        y0s, y1s = round(y0 * sy) // 2, round(y1 * sy) // 2
        runs = detect_col_runs(alpha_small, y0s, y1s)
        spec = ROW_SPECS[row_idx]
        for col_idx, (cx0, cx1) in enumerate(runs):
            box = (
                max(0, cx0 - 4),
                max(0, round(y0 * sy) - 4),
                min(sheet.width, cx1 + 4),
                min(sheet.height, round(y1 * sy) + 4),
            )
            cell = trim_to_square(clean_alpha(sheet.crop(box)))
            thumbs.append(cell)

            if col_idx == 0:
                target = costumes_dir / spec["costume"] / "001.png"
                target.parent.mkdir(parents=True, exist_ok=True)
                cell.save(target)
                print("costume", spec["costume"], cell.size)

            action = spec["actions"].get(col_idx)
            if action:
                target = actions_dir / action / "001.png"
                target.parent.mkdir(parents=True, exist_ok=True)
                cell.save(target)
                print("action ", action, cell.size)

    # 预览图：4 行 x 6 列，浅紫底
    cell_side = 180
    margin = 12
    sheet_preview = Image.new(
        "RGB",
        (6 * cell_side + 7 * margin, 4 * cell_side + 5 * margin),
        (251, 248, 255),
    )
    for i, cell in enumerate(thumbs):
        r, c = divmod(i, 6)
        thumb = cell.resize((cell_side, cell_side), Image.LANCZOS)
        sheet_preview.paste(thumb, (margin + c * (cell_side + margin), margin + r * (cell_side + margin)), thumb)
    sheet_preview.save(OUT_DIR / "preview.png")
    print("preview ->", OUT_DIR / "preview.png")


if __name__ == "__main__":
    main()
