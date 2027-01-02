#!/usr/bin/env python3
"""切片「标准动作帧」贴纸总表 -> 角色动作序列帧。

素材目录：D:/Desktop/UI素材/徐颖桌宠/标准动作帧/
  - 被提拉.png   4 帧循环（被拎起悬挂摆荡，含拎头发的小手）
  - 走路.png     4 帧循环（正面行走 cycle）
  - 吃东西.png   4 帧循环（捧白碗吃，食物道具由喂食流程独立叠加）
  - 喝东西.png   4 帧循环（捧杯喝，饮品道具由喂食流程独立叠加）
  - 表情动作.png 4 个单帧动作：诧异 / 开心跳 / 撒娇 / 抱臂嘟嘴

输出：
  - 序列帧 actions/<action>/daily/001..004.png（同动作内共享缩放与底部居中锚点，避免帧间跳动）
  - 单帧表情直接覆盖平铺文件 actions/<action>/daily.png（perCostume 解析约定）

所有换装共用这套动作设计（换装只换衣服）；其他服装接入时把对应服装的
参考图重生成同样姿势的贴纸表，输出到 actions/<action>/<costume>/ 即可。
运行前提：先跑过 slice-poses.py（它负责清空与重建平铺姿态文件）。
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src/renderer/src/assets/characters/xuying"
DEFAULT_SOURCE = Path(r"D:\Desktop\UI素材\徐颖桌宠\标准动作帧")

CANVAS = 512
#: 多帧动作在画布上的最大内容高度（留出底部 16px 落地余量）
MAX_CONTENT = 452
#: 底部锚点留白（帧底边距画布底边的距离）
BOTTOM_PAD = 16

#: 序列帧动作：文件名 -> 动作名（4 帧循环）
SEQUENCE_SHEETS: dict[str, str] = {
    "被提拉.png": "held",
    "走路.png": "walk",
    "吃东西.png": "eat",
    "喝东西.png": "drink",
}

#: 表情单帧动作：文件名内从左到右的动作名（每个动作用该服装的平铺文件）
EMOTION_SHEET = "表情动作.png"
EMOTION_ORDER = ("surprised", "happy", "coquetry", "pouty")


def load_helpers():
    """复用 slice-poses.py 的白底转透明 / 裁边 / 画布工具。"""
    spec = importlib.util.spec_from_file_location(
        "slice_poses", Path(__file__).resolve().parent / "slice-poses.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载 slice-poses.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.white_to_alpha, module.trim_alpha, module.edge_fade, module.fit_canvas


def load_projection_helpers():
    """复用 slice-food.py 的投影切分工具。"""
    spec = importlib.util.spec_from_file_location(
        "slice_food", Path(__file__).resolve().parent / "slice-food.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载 slice-food.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.projection_counts, module.runs_from_projection


def slice_poses_by_projection(sheet: Image.Image, expected: int, runs_from_projection, projection_counts) -> list[Image.Image]:
    """按横向投影把一张一行 N 姿势的白底总表切成 N 张透明姿势图。"""
    columns = runs_from_projection(projection_counts(sheet, "x"))
    if len(columns) != expected:
        raise SystemExit(f"总表检测到 {len(columns)} 个姿势（{columns}），与期望 {expected} 个不符")
    poses: list[Image.Image] = []
    for (left, right) in columns:
        crop = sheet.crop((max(0, left - 6), 0, min(sheet.width, right + 6), sheet.height))
        poses.append(crop)
    return poses


def sequence_frames(poses: list[Image.Image], white_to_alpha, trim_alpha, edge_fade) -> list[Image.Image]:
    """把一个动作的多帧统一到共享缩放 + 底部居中锚点，保证播放时不跳动。"""
    trimmed = [trim_alpha(white_to_alpha(pose)) for pose in poses]
    trimmed = [pose for pose in trimmed if pose.width > 4 and pose.height > 4]
    if not trimmed:
        raise SystemExit("动作帧全部为空")
    max_height = max(pose.height for pose in trimmed)
    max_width = max(pose.width for pose in trimmed)
    scale = min(MAX_CONTENT / max_height, MAX_CONTENT / max_width)
    frames: list[Image.Image] = []
    for pose in trimmed:
        size = (max(1, round(pose.width * scale)), max(1, round(pose.height * scale)))
        resized = pose.resize(size, Image.LANCZOS)
        canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
        canvas.paste(resized, ((CANVAS - size[0]) // 2, CANVAS - BOTTOM_PAD - size[1]), resized)
        frames.append(edge_fade(canvas))
    return frames


def main() -> None:
    source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source_dir.exists():
        raise SystemExit(f"素材目录不存在: {source_dir}")
    white_to_alpha, trim_alpha, edge_fade, fit_canvas = load_helpers()
    projection_counts, runs_from_projection = load_projection_helpers()

    produced: list[str] = []

    # 1) 序列帧动作：4 帧循环 -> actions/<action>/daily/NNN.png
    for filename, action in SEQUENCE_SHEETS.items():
        sheet_path = source_dir / filename
        if not sheet_path.exists():
            raise SystemExit(f"缺少序列帧总表: {sheet_path}")
        sheet = Image.open(sheet_path).convert("RGB")
        poses = slice_poses_by_projection(sheet, 4, runs_from_projection, projection_counts)
        frames = sequence_frames(poses, white_to_alpha, trim_alpha, edge_fade)
        target_dir = ASSET_DIR / "actions" / action / "daily"
        target_dir.mkdir(parents=True, exist_ok=True)
        # 帧数固定为 4：直接覆盖写，不做先删后写（避免大批量删除触发保护）
        for index, frame in enumerate(frames, start=1):
            frame.save(target_dir / f"{index:03d}.png", optimize=True)
        produced.append(f"{action} x{len(frames)}")
        print(f"序列帧 {action}: {len(frames)} 帧 -> {target_dir}")

    # 2) 表情单帧动作：覆盖平铺文件 actions/<action>/daily.png（perCostume 解析约定）
    emotion_path = source_dir / EMOTION_SHEET
    if not emotion_path.exists():
        raise SystemExit(f"缺少表情总表: {emotion_path}")
    sheet = Image.open(emotion_path).convert("RGB")
    poses = slice_poses_by_projection(sheet, len(EMOTION_ORDER), runs_from_projection, projection_counts)
    for action, pose in zip(EMOTION_ORDER, poses):
        canvas = fit_canvas(edge_fade(trim_alpha(white_to_alpha(pose))))
        target = ASSET_DIR / "actions" / action / "daily.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)
        produced.append(action)
        print(f"表情 {action} -> {target}")

    # 3) 新素材同步刷新轮廓点击蒙版
    from gen_hitmasks import write_hitmasks

    write_hitmasks()
    print(f"完成 {len(produced)} 项 -> {ASSET_DIR}")


if __name__ == "__main__":
    main()
