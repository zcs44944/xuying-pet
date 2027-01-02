"""从素材目录的「桌宠动态效果制作方法」单图与吉他序列图生成角色动作素材。

用法：
    python scripts/slice-poses.py [素材目录]

素材约定（详见 docs/ASSET_PIPELINE.md）：
    - 素材目录下「桌宠动态效果制作方法 (n).png」为白底单张姿态图（1536x1536），
      n 为 0~38 的序号（无后缀为 0，(20) 重复文件以第一份为准）；
    - 「弹吉他动作.png」为 6 帧横排序列图（棋盘底）；
    - 脚本按 COSTUME_POSES 里的编号映射，去白底、裁边、统一缩放到 512x512 透明画布，
      输出到 src/renderer/src/assets/characters/xuying/actions/<action>/<costume>.png，
      并同步 costumes/<costume>/001.png（供换装间 / 配置中心展示）与 manifest.json。

新增素材时：把新图按同样规格放进素材目录、在 COSTUME_POSES 里补映射后重新运行即可。
"""
from __future__ import annotations

import glob
import json
import os
import re
import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src" / "renderer" / "src" / "assets" / "characters" / "xuying"
DEFAULT_SOURCE = Path(r"D:\Desktop\UI素材\徐颖桌宠")

POSE_SIZE = 512
MAX_CONTENT = 496
BOTTOM_MARGIN = 6

# 服装 -> 动作 -> 「桌宠动态效果制作方法 (n).png」的画序号
COSTUME_POSES: dict[str, dict[str, int]] = {
    "daily": {
        "idle": 4,
        "happy": 5,
        "stretch": 7,
        "angry": 25,
    },
    "maid": {
        "idle": 0,
        "wave": 1,
        "happy": 2,
        "surprised": 3,
        "eat": 21,
        "gift": 21,
        "sleep": 22,
        "peek": 24,
    },
    "floral": {
        "idle": 8,
        "happy": 9,
        "eat": 10,
        "gift": 10,
        "wave": 11,
        "sleep": 29,
        "peek": 28,
    },
    "yellow": {
        "idle": 13,
        "happy": 12,
        "wave": 14,
        "sit": 15,
        "sad": 15,
        "surprised": 33,
        "peek": 32,
    },
    "tennis": {
        "idle": 16,
        "wave": 17,
        "happy": 37,
        "surprised": 17,
    },
    "sporty": {
        "happy": 18,
        "sad": 19,
    },
}

# 喝饮料没有单独素材时复用「吃」的姿态（端盘 / 端蛋糕）
DRINK_ALIAS = ("eat",)

# 动作定义（与 manifest.actions 一致）：perCostume 表示按服装取 actions/<action>/<costume>.png
ACTION_DEFS: dict[str, dict] = {
    "idle": {"perCostume": True, "loop": True, "priority": 0, "effect": "breathe", "durationMs": 3200},
    "sit": {"perCostume": True, "loop": True, "priority": 1, "effect": "breathe", "durationMs": 3600},
    "peek": {"perCostume": True, "loop": True, "priority": 2, "effect": "sway", "durationMs": 2400},
    "sad": {"perCostume": True, "loop": True, "priority": 2, "effect": "breathe", "durationMs": 4200},
    "wave": {"perCostume": True, "loop": True, "priority": 3, "effect": "sway", "durationMs": 1800},
    "happy": {"perCostume": True, "loop": True, "priority": 3, "effect": "bounce", "durationMs": 900},
    "music": {
        "frames": [f"actions/music/{index:03d}.png" for index in range(1, 7)],
        "fps": 6,
        "loop": True,
        "priority": 4,
        "effect": "sway",
        "durationMs": 1400,
    },
    "gift": {"perCostume": True, "loop": True, "priority": 4, "effect": "bounce", "durationMs": 1200},
    "hug": {"perCostume": True, "loop": True, "priority": 4, "effect": "breathe", "durationMs": 3200},
    "angry": {"perCostume": True, "loop": True, "priority": 4, "effect": "shake", "durationMs": 600},
    "sleep": {"perCostume": True, "loop": True, "priority": 5, "effect": "breathe", "durationMs": 4200},
    # eat / drink：日常服已生成 4 帧标准序列（scripts/slice-standard-frames.py），
    # 其他服装暂用专属姿态 + nod 特效，后续按同姿势逐服装补帧
    "eat": {
        "perCostume": True,
        "perCostumeFrames": ["daily"],
        "perCostumeFrameCount": 4,
        "loop": True,
        "priority": 6,
        "effect": "nod",
        "durationMs": 2800,
        "fps": 5,
    },
    "drink": {
        "perCostume": True,
        "perCostumeFrames": ["daily"],
        "perCostumeFrameCount": 4,
        "loop": True,
        "priority": 6,
        "effect": "nod",
        "durationMs": 2800,
        "fps": 5,
    },
    "surprised": {"perCostume": True, "loop": True, "priority": 6, "effect": "bounce", "durationMs": 700},
    "keyboard": {"loop": True, "priority": 8, "effect": "type", "durationMs": 220},
    "keyboard_fast": {"loop": True, "priority": 8, "effect": "type-fast", "durationMs": 140},
    "mouse_move": {"loop": True, "priority": 7, "effect": "lean", "durationMs": 1500},
    "mouse_click": {"loop": True, "priority": 8, "effect": "bounce", "durationMs": 450},
    "stretch": {"perCostume": True, "loop": True, "priority": 7, "effect": "stretch", "durationMs": 2400},
    # 标准动作帧（scripts/slice-standard-frames.py）：所有换装共用同一套动作设计
    "held": {
        "perCostume": True,
        "perCostumeFrames": ["daily"],
        "perCostumeFrameCount": 4,
        "loop": True,
        "priority": 5,
        "effect": "none",
        "durationMs": 4000,
        "fps": 5,
    },
    "walk": {
        "perCostume": True,
        "perCostumeFrames": ["daily"],
        "perCostumeFrameCount": 4,
        "loop": True,
        "priority": 2,
        "effect": "none",
        "durationMs": 2400,
        "fps": 6,
    },
    "coquetry": {"perCostume": True, "loop": True, "priority": 3, "effect": "sway", "durationMs": 2400},
    "pouty": {"perCostume": True, "loop": True, "priority": 4, "effect": "shake", "durationMs": 900},
    # 静止微动作（与立绘同姿势，只有表情变化）：眨眼 / 说话 2 帧 / 咯咯笑
    "blink": {"perCostume": True, "loop": True, "priority": 1, "effect": "none", "durationMs": 280},
    "talk": {
        "perCostume": True,
        "perCostumeFrames": ["daily"],
        "perCostumeFrameCount": 2,
        "loop": True,
        "priority": 1,
        "effect": "none",
        "durationMs": 1700,
        "fps": 3,
    },
    "giggle": {"perCostume": True, "loop": True, "priority": 2, "effect": "none", "durationMs": 1200},
}

COSTUME_META: dict[str, dict] = {
    "daily": {"name": "日常", "category": "daily", "season": None, "sort": 0},
    "maid": {"name": "女仆", "category": "special", "season": None, "sort": 1},
    "floral": {"name": "碎花裙", "category": "season", "season": "spring", "sort": 2},
    "yellow": {"name": "夏日黄裙", "category": "season", "season": "summer", "sort": 3},
    "sporty": {"name": "运动", "category": "season", "season": "summer", "sort": 4},
    "tennis": {"name": "校园百褶裙", "category": "daily", "season": "spring", "sort": 5},
    # 以下 12 套来自服装总表（scripts/slice-costumes.py 切分），展示图即总表立绘
    "sailor": {"name": "水手服", "category": "daily", "season": "spring", "sort": 6},
    "whale": {"name": "鲸鱼抱抱", "category": "daily", "season": None, "sort": 7},
    "camisole": {"name": "蓝色吊带裙", "category": "season", "season": "summer", "sort": 8},
    "party": {"name": "黑色小礼裙", "category": "special", "season": None, "sort": 9},
    "bunny": {"name": "兔兔睡衣", "category": "special", "season": None, "sort": 10},
    "pajama": {"name": "猫咪睡衣", "category": "special", "season": None, "sort": 11},
    "hoodie": {"name": "卫衣耳机", "category": "season", "season": "winter", "sort": 12},
    "winter": {"name": "冬日暖装", "category": "season", "season": "winter", "sort": 13},
    "yukata": {"name": "浴衣", "category": "festival", "season": "summer", "sort": 14},
    "sunflower": {"name": "向日葵裙", "category": "season", "season": "autumn", "sort": 15},
    "catgirl": {"name": "猫耳娘", "category": "special", "season": None, "sort": 16},
    "cheer": {"name": "应援少女", "category": "special", "season": None, "sort": 17},
}


def pose_number(path: str) -> int:
    """从「桌宠动态效果制作方法 (n).png」的文件名解析编号（无后缀视为 0）。"""
    match = re.search(r"\((\d+)\)", os.path.basename(path))
    return int(match.group(1)) if match else 0


def white_to_alpha(image: Image.Image, near: int = 236, chroma: int = 26) -> Image.Image:
    """从四边洪水填充近白背景并设为透明（保留角色内部的白色衣物）。"""
    image = image.convert("RGBA")
    width, height = image.size
    pixels = image.load()
    seen = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def is_background(x: int, y: int) -> bool:
        red, green, blue, _ = pixels[x, y]
        return (
            red >= near
            and green >= near
            and blue >= near
            and max(red, green, blue) - min(red, green, blue) <= chroma
        )

    def push(x: int, y: int) -> None:
        index = y * width + x
        if not seen[index] and is_background(x, y):
            seen[index] = 1
            queue.append((x, y))

    for x in range(width):
        push(x, 0)
        push(x, height - 1)
    for y in range(height):
        push(0, y)
        push(width - 1, y)

    while queue:
        cx, cy = queue.popleft()
        red, green, blue, _ = pixels[cx, cy]
        pixels[cx, cy] = (red, green, blue, 0)
        if cx > 0:
            push(cx - 1, cy)
        if cx < width - 1:
            push(cx + 1, cy)
        if cy > 0:
            push(cx, cy - 1)
        if cy < height - 1:
            push(cx, cy + 1)
    return image


def strip_watermark(image: Image.Image) -> Image.Image:
    """擦掉素材右下角的「豆包 AI 生成」浅灰水印（位于内容包围盒之外，不接触角色）。"""
    image = image.convert("RGB")
    width, height = image.size
    pixels = image.load()
    for y in range(int(height * 0.92), height):
        for x in range(int(width * 0.76), width):
            red, green, blue = pixels[x, y]
            if min(red, green, blue) >= 150 and max(red, green, blue) - min(red, green, blue) <= 24:
                pixels[x, y] = (255, 255, 255)
    return image


def trim_alpha(image: Image.Image, threshold: int = 8) -> Image.Image:
    """按 alpha 阈值裁剪到内容包围盒。"""
    alpha = image.getchannel("A").point(lambda value: 255 if value > threshold else 0)
    bbox = alpha.getbbox()
    return image.crop(bbox) if bbox else image


def fit_canvas(image: Image.Image, size: int = POSE_SIZE) -> Image.Image:
    """等比缩放到统一画布：底部对齐、水平居中，脚底落在画布底部留白之上。"""
    image = image.convert("RGBA")
    scale = min(MAX_CONTENT / image.width, (size - BOTTOM_MARGIN - 4) / image.height)
    width = max(1, round(image.width * scale))
    height = max(1, round(image.height * scale))
    resized = image.resize((width, height), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(resized, ((size - width) // 2, size - BOTTOM_MARGIN - height), resized)
    return canvas


def edge_fade(image: Image.Image) -> Image.Image:
    """把紧贴透明区域的半透明暖白毛边压淡一点，减少白底残留的光晕。"""
    pixels = image.load()
    width, height = image.size
    alpha = image.getchannel("A")
    for y in range(1, height - 1):
        for x in range(1, width - 1):
            if alpha.getpixel((x, y)) == 0:
                continue
            if (
                alpha.getpixel((x - 1, y)) > 0
                and alpha.getpixel((x + 1, y)) > 0
                and alpha.getpixel((x, y - 1)) > 0
                and alpha.getpixel((x, y + 1)) > 0
            ):
                continue
            red, green, blue, value = pixels[x, y]
            if min(red, green, blue) >= 228 and max(red, green, blue) - min(red, green, blue) <= 24:
                pixels[x, y] = (red, green, blue, int(value * 0.45))
    return image


def load_pose_sources(source_dir: Path) -> dict[int, Path]:
    """收集「桌宠动态效果制作方法」单图：编号 -> 文件路径（编号 0 取无后缀那份）。"""
    sources: dict[int, Path] = {}
    pattern = str(source_dir / "桌宠动态效果制作方法*.png")
    files = sorted(glob.glob(pattern), key=lambda path: (pose_number(path), os.path.basename(path)))
    for path in files:
        number = pose_number(path)
        # 同名编号 (20) 有两份时优先取不带括号后缀的那份
        if number not in sources or (not re.search(r"\(\d+\)", os.path.basename(path))):
            sources[number] = Path(path)
    return sources


def slice_guitar(source_dir: Path) -> list[Image.Image]:
    """切出「弹吉他动作.png」的 6 帧（棋盘格透明底），返回统一画布后的帧。"""
    sheet_path = source_dir / "弹吉他动作.png"
    if not sheet_path.exists():
        raise SystemExit(f"缺少吉他序列图: {sheet_path}")
    sheet = Image.open(sheet_path).convert("RGB")
    frames: list[Image.Image] = []
    frame_count = 6
    frame_width = sheet.width / frame_count
    for index in range(frame_count):
        box = (round(index * frame_width), 0, round((index + 1) * frame_width), sheet.height)
        crop = sheet.crop(box)
        cut = checkerboard_to_alpha(crop)
        frames.append(fit_canvas(edge_fade(trim_alpha(cut))))
    return frames


def checkerboard_to_alpha(image: Image.Image, near: int = 186, chroma: int = 20) -> Image.Image:
    """去掉棋盘格背景（白 / 浅灰交替）并设为透明，保留角色内部浅色区域。"""
    return white_to_alpha(image, near=near, chroma=chroma)


def write_pose_files(source_dir: Path) -> None:
    sources = load_pose_sources(source_dir)
    if not sources:
        raise SystemExit(f"素材目录中没有找到姿态图: {source_dir}")

    # 记录本次写入的全部文件，收尾时只清理「多余」的过期 png（避免大批量删除）
    written: set[Path] = set()

    cache: dict[int, Image.Image] = {}

    def load_canvas(index: int) -> Image.Image:
        if index not in cache:
            if index not in sources:
                raise SystemExit(f"COSTUME_POSES 引用了不存在的姿态编号: {index}")
            raw = Image.open(sources[index])
            cut = edge_fade(trim_alpha(white_to_alpha(strip_watermark(raw))))
            cache[index] = fit_canvas(cut)
        return cache[index]

    for costume, poses in COSTUME_POSES.items():
        for action, index in poses.items():
            canvas = load_canvas(index)
            target = ASSET_DIR / "actions" / action / f"{costume}.png"
            target.parent.mkdir(parents=True, exist_ok=True)
            canvas.save(target, optimize=True)
            written.add(target)
            if action == "eat":
                drink_target = ASSET_DIR / "actions" / "drink" / f"{costume}.png"
                drink_target.parent.mkdir(parents=True, exist_ok=True)
                canvas.save(drink_target, optimize=True)
                written.add(drink_target)
        print(f"服装 {costume}: {len(poses)} 个姿态")

    # 运动装 idle 用上一版的运动立绘（唯一缺少正面站姿的一套）
    sporty_idle_source = ROOT / ".tmp" / "sporty-idle.png"
    if "idle" not in COSTUME_POSES["sporty"] and sporty_idle_source.exists():
        raw = Image.open(sporty_idle_source).convert("RGBA")
        canvas = fit_canvas(trim_alpha(raw))
        target = ASSET_DIR / "actions" / "idle" / "sporty.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)
        written.add(target)

    # 吉他 6 帧序列
    music_dir = ASSET_DIR / "actions" / "music"
    music_dir.mkdir(parents=True, exist_ok=True)
    for index, frame in enumerate(slice_guitar(source_dir), start=1):
        frame_path = music_dir / f"{index:03d}.png"
        frame.save(frame_path, optimize=True)
        written.add(frame_path)

    # 服装展示图 = idle 姿态；总表切分的服装（无姿态图）保留 slice-costumes.py 的立绘
    for costume in COSTUME_POSES:
        idle_file = ASSET_DIR / "actions" / "idle" / f"{costume}.png"
        if not idle_file.exists():
            raise SystemExit(f"服装 {costume} 缺少 idle 立绘: {idle_file}")
        costume_dir = ASSET_DIR / "costumes" / costume
        costume_dir.mkdir(parents=True, exist_ok=True)
        costume_file = costume_dir / "001.png"
        Image.open(idle_file).save(costume_file, optimize=True)
        written.add(costume_file)

    # 只清理经典服装展示目录里的多余 png（如姿态重编号后的残留 002.png）。
    # 总表切分的服装（slice-costumes.py）与按服装序列帧目录（slice-standard-frames.py）
    # 的文件不归本管线管理，一律不动。
    stale: list[Path] = []
    for costume in COSTUME_POSES:
        costume_dir = ASSET_DIR / "costumes" / costume
        if not costume_dir.is_dir():
            continue
        for file in costume_dir.glob("*.png"):
            if file != costume_dir / "001.png":
                stale.append(file)
    if stale:
        print(f"清理 {len(stale)} 个过期文件: {[str(f.relative_to(ASSET_DIR)) for f in stale[:8]]}")
        for file in stale:
            file.unlink()


def write_manifest() -> None:
    manifest = {
        "schemaVersion": 1,
        "id": "xuying",
        "name": "小颖",
        "version": "2.1.0",
        "author": "zcs44944",
        "description": "小颖桌宠默认角色：18 套服装 + 标准互动动作帧（被提拉 / 走路 / 吃 / 喝 / 表情）+ 静止微动作（眨眼 / 说话 / 咯咯笑）+ 吉他 6 帧序列 + 5 个程序化特效动作",
        "preview": "preview.png",
        "defaultCostume": "daily",
        "actions": ACTION_DEFS,
        "costumes": {
            costume: {"name": meta["name"], "image": f"costumes/{costume}/001.png"}
            for costume, meta in COSTUME_META.items()
        },
    }
    with open(ASSET_DIR / "manifest.json", "w", encoding="utf-8", newline="\n") as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def costume_display_image(costume: str) -> Image.Image:
    """读取服装展示图：优先 idle 姿态，总表切分的服装回退到 costumes/<id>/001.png。"""
    idle_file = ASSET_DIR / "actions" / "idle" / f"{costume}.png"
    if idle_file.exists():
        return Image.open(idle_file)
    return Image.open(ASSET_DIR / "costumes" / costume / "001.png")


def write_preview() -> None:
    costumes = list(COSTUME_META)
    cell = 232
    canvas = Image.new("RGB", (cell * len(costumes), cell + 26), (245, 241, 255))
    for index, costume in enumerate(costumes):
        image = costume_display_image(costume)
        image.thumbnail((cell - 8, cell - 8), Image.LANCZOS)
        canvas.paste(image, (index * cell + (cell - image.width) // 2, (cell - image.height) // 2), image)
    canvas.save(ASSET_DIR / "preview.png")


def main() -> None:
    source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source_dir.exists():
        raise SystemExit(f"素材目录不存在: {source_dir}")
    write_pose_files(source_dir)
    write_manifest()
    write_preview()
    # 同步刷新轮廓点击蒙版（hitmasks.json），供桌宠窗口做穿透判定
    from gen_hitmasks import write_hitmasks

    write_hitmasks()
    print(f"完成 -> {ASSET_DIR}")


if __name__ == "__main__":
    main()
