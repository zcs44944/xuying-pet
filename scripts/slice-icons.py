"""从图标设计稿切出桌面应用图标与 6 个托盘状态图标。

用法：
    python scripts/slice-icons.py <icons-sheet.png>

设计稿要求：白底，左侧为 128x128 桌面应用图标，右侧 2 行 3 列为托盘状态图标
（正常 / 睡觉 / 开心 / 生气 / 委屈 / 后台隐藏）。
"""
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = Path(sys.argv[1]) if len(sys.argv) > 1 else None

# 每个托盘图标的裁剪区域（设计稿 1536x1024 坐标系）
TRAY_CELLS = {
    "normal": (700, 104, 980, 420),
    "sleep": (980, 104, 1252, 420),
    "happy": (1252, 104, 1536, 420),
    "angry": (700, 500, 980, 796),
    "sad": (980, 500, 1252, 796),
    "hidden": (1252, 500, 1536, 796),
}
APP_CELL = (52, 88, 692, 728)


def content_bbox(im, thr=18):
    """返回裁剪区域内非白像素的包围盒（忽略极浅噪点）。"""
    px = im.convert("RGB").load()
    w, h = im.size
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if 765 - (r + g + b) > thr * 3:
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    if maxx < 0:
        return None
    return (minx, miny, maxx + 1, maxy + 1)


def white_to_alpha(im, near=232):
    """从图像四边向内洪水填充近白背景并设为透明，保留图形内部的白色区域。"""
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    seen = [[False] * w for _ in range(h)]
    q = deque()

    def is_bg(x, y):
        r, g, b, _ = px[x, y]
        return r >= near and g >= near and b >= near and max(r, g, b) - min(r, g, b) <= 28

    for x in range(w):
        for y in (0, h - 1):
            if not seen[y][x] and is_bg(x, y):
                seen[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y][x] and is_bg(x, y):
                seen[y][x] = True
                q.append((x, y))
    while q:
        cx, cy = q.popleft()
        r, g, b, _ = px[cx, cy]
        px[cx, cy] = (r, g, b, 0)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and is_bg(nx, ny):
                seen[ny][nx] = True
                q.append((nx, ny))
    return im


def trim_square(im, pad=8):
    """裁到内容包围盒并扩成正方形（透明填充）。"""
    bb = content_bbox(im)
    if bb is None:
        raise ValueError("区域内没有检测到内容")
    x0, y0, x1, y1 = bb
    x0 = max(0, x0 - pad); y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad); y1 = min(im.height, y1 + pad)
    c = im.crop((x0, y0, x1, y1))
    side = max(c.width, c.height)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(c, ((side - c.width) // 2, (side - c.height) // 2), c)
    return canvas


def main():
    if SHEET is None or not SHEET.exists():
        raise SystemExit("用法: python scripts/slice-icons.py <icons-sheet.png>")
    sheet = Image.open(SHEET).convert("RGB")
    # 1536x1024 设计稿；其它尺寸按比例换算坐标
    sx = sheet.width / 1536
    sy = sheet.height / 1024

    def scale_box(box):
        return (round(box[0] * sx), round(box[1] * sy), round(box[2] * sx), round(box[3] * sy))

    out_tray = ROOT / "resources" / "tray"
    out_tray.mkdir(parents=True, exist_ok=True)

    for name, box in TRAY_CELLS.items():
        crop = sheet.crop(scale_box(box))
        icon = trim_square(white_to_alpha(crop), pad=0)
        icon.resize((64, 64), Image.LANCZOS).save(out_tray / f"tray-{name}.png")
        print("tray", name, icon.size)

    app_crop = sheet.crop(scale_box(APP_CELL))
    app_icon = trim_square(white_to_alpha(app_crop), pad=0)
    app_icon.resize((512, 512), Image.LANCZOS).save(ROOT / "resources" / "icon.png")
    app_icon.resize((256, 256), Image.LANCZOS).save(
        ROOT / "resources" / "icon.ico",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("app icon", app_icon.size)


if __name__ == "__main__":
    main()
