#!/usr/bin/env python3
"""切片「标准动作帧」贴纸总表 -> 角色动作序列帧（以立绘为尺寸基准归一化）。

素材目录：D:/Desktop/UI素材/徐颖桌宠/标准动作帧/
  - 被提拉.png   4 帧循环（拎头发的手从画面顶端伸入，身体与立绘同大）
  - 走路.png     4 帧循环（正面行走 cycle）
  - 吃东西.png   4 帧循环（捧白碗吃，食物道具由喂食流程独立叠加）
  - 喝东西.png   4 帧循环（捧杯喝，饮品道具由喂食流程独立叠加）
  - 表情动作.png 4 个单帧动作：诧异 / 开心跳 / 撒娇 / 抱臂嘟嘴
  - 微动作.png   4 个与立绘同姿势的表情微动作：眨眼 / 说话A / 说话B / 咯咯笑

归一化规则：所有帧按「日常服立绘的内容包围盒」统一缩放并底部对齐——
序列帧共享同一个缩放系数（帧间不跳动），全部动作与立绘保持同一视觉大小、
同一落地基线，避免切换动作时桌宠忽大忽小。

输出：
  - 序列帧 actions/<action>/daily/NNN.png（held / walk / eat / drink / talk）
  - 单帧动作覆盖平铺文件 actions/<action>/daily.png（surprised / happy /
    coquetry / pouty / blink / giggle，perCostume 解析约定）

运行前提：先跑过 slice-poses.py（重建平铺姿态与 manifest），本脚本随后覆盖
daily 的表情平铺图并写入序列帧目录。
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSET_DIR = ROOT / "src/renderer/src/assets/characters/xuying"
DEFAULT_SOURCE = Path(r"D:\Desktop\UI素材\徐颖桌宠\标准动作帧")
COSTUME_ID = "daily"

CANVAS = 512
#: 参考立绘（尺寸基准）：内容高度与底边位置都以此为归一化目标
REFERENCE_IMAGE = ASSET_DIR / "actions" / "idle" / f"{COSTUME_ID}.png"

#: 序列帧动作：文件名 -> 动作名（4 帧循环）
SEQUENCE_SHEETS: dict[str, str] = {
    "被提拉.png": "held",
    "走路.png": "walk",
    "吃东西.png": "eat",
    "喝东西.png": "drink",
}

#: 归一化维度：提拉帧的「拎头发的手」只在头顶上方增加高度、不增加宽度，
#: 因此 held 按**内容宽度**对齐立绘（身高自然接近），其余动作按**内容高度**对齐
NORMALIZE_AXIS_BY_ACTION: dict[str, str] = {"held": "width"}

#: 表情单帧动作总表：从左到右依次覆盖平铺文件
EMOTION_SHEET = "表情动作.png"
EMOTION_ORDER = ("surprised", "happy", "coquetry", "pouty")

#: 微动作总表：姿势与立绘一致、只有表情变化（单元格序号 -> 动作, 帧号；0 表示平铺）
MICRO_SHEET = "微动作.png"
MICRO_CELLS: dict[int, tuple[str, int]] = {
    0: ("blink", 0),  # 平铺 blink/daily.png
    1: ("talk", 1),  # talk/daily/001.png
    2: ("talk", 2),  # talk/daily/002.png
    3: ("giggle", 0),  # 平铺 giggle/daily.png
}


def load_helpers():
    """复用 slice-poses.py 的白底转透明 / 裁边 / 画布工具。"""
    spec = importlib.util.spec_from_file_location(
        "slice_poses", Path(__file__).resolve().parent / "slice-poses.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载 slice-poses.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.white_to_alpha, module.trim_alpha, module.edge_fade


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


def reference_metrics() -> tuple[float, int]:
    """读取立绘的内容高度与底边 y，作为所有帧的归一化基准。"""
    ref = Image.open(REFERENCE_IMAGE).convert("RGBA")
    box = ref.getbbox()
    if box is None:
        raise SystemExit(f"参考立绘没有内容: {REFERENCE_IMAGE}")
    return float(box[3] - box[1]), box[3]


def normalize_pose(
    pose: Image.Image,
    scale: float,
    bottom_y: int,
    white_to_alpha,
    trim_alpha,
    edge_fade,
) -> Image.Image:
    """按共享缩放系数缩放姿势并底部居中贴到画布（底边与立绘基线一致）。"""
    trimmed = trim_alpha(white_to_alpha(pose))
    if trimmed.width < 4 or trimmed.height < 4:
        raise SystemExit("切出的姿势为空")
    size = (max(1, round(trimmed.width * scale)), max(1, round(trimmed.height * scale)))
    resized = trimmed.resize(size, Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    # 底边严格对齐立绘基线；内容超出画布顶端时用负坐标粘贴（PIL 自动裁掉溢出部分，
    # 如拎起的手被上边缘裁掉——「从画面外被拎起来」的预期效果）
    canvas.paste(resized, ((CANVAS - size[0]) // 2, bottom_y - size[1]), resized)
    return edge_fade(canvas)


def slice_poses_by_projection(sheet: Image.Image, expected: int, runs_from_projection, projection_counts) -> list[Image.Image]:
    """按横向投影把一张一行 N 姿势的白底总表切成 N 张姿势图。"""
    columns = runs_from_projection(projection_counts(sheet, "x"))
    if len(columns) != expected:
        raise SystemExit(f"总表检测到 {len(columns)} 个姿势（{columns}），与期望 {expected} 个不符")
    poses: list[Image.Image] = []
    for (left, right) in columns:
        poses.append(sheet.crop((max(0, left - 6), 0, min(sheet.width, right + 6), sheet.height)))
    return poses


def main() -> None:
    source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source_dir.exists():
        raise SystemExit(f"素材目录不存在: {source_dir}")
    white_to_alpha, trim_alpha, edge_fade = load_helpers()
    projection_counts, runs_from_projection = load_projection_helpers()
    idle_height, idle_bottom = reference_metrics()
    ref_image = Image.open(REFERENCE_IMAGE).convert("RGBA")
    ref_box = ref_image.getbbox()
    idle_width = float(ref_box[2] - ref_box[0])
    print(f"尺寸基准（{COSTUME_ID} 立绘）: 内容 {idle_width:.0f}x{idle_height:.0f}px，底边 y={idle_bottom}")

    produced: list[str] = []

    # 1) 序列帧动作：动作内共享缩放（帧间不跳动），并按立绘基准归一化
    for filename, action in SEQUENCE_SHEETS.items():
        sheet_path = source_dir / filename
        if not sheet_path.exists():
            raise SystemExit(f"缺少序列帧总表: {sheet_path}")
        sheet = Image.open(sheet_path).convert("RGB")
        poses = slice_poses_by_projection(sheet, 4, runs_from_projection, projection_counts)
        trimmed = [trim_alpha(white_to_alpha(p)) for p in poses]
        if NORMALIZE_AXIS_BY_ACTION.get(action) == "width":
            scale = idle_width / max(t.width for t in trimmed)
        else:
            scale = idle_height / max(t.height for t in trimmed)
        target_dir = ASSET_DIR / "actions" / action / COSTUME_ID
        target_dir.mkdir(parents=True, exist_ok=True)
        for index, pose in enumerate(poses, start=1):
            frame = normalize_pose(pose, scale, idle_bottom, white_to_alpha, trim_alpha, edge_fade)
            frame.save(target_dir / f"{index:03d}.png", optimize=True)
        produced.append(f"{action} x{len(poses)}")
        print(f"序列帧 {action}: {len(poses)} 帧（scale={scale:.3f}）-> {target_dir}")

    # 2) 表情单帧：覆盖平铺文件，同样归一化到立绘基准
    emotion_path = source_dir / EMOTION_SHEET
    if not emotion_path.exists():
        raise SystemExit(f"缺少表情总表: {emotion_path}")
    sheet = Image.open(emotion_path).convert("RGB")
    poses = slice_poses_by_projection(sheet, len(EMOTION_ORDER), runs_from_projection, projection_counts)
    for action, pose in zip(EMOTION_ORDER, poses):
        trimmed = trim_alpha(white_to_alpha(pose))
        scale = idle_height / trimmed.height
        canvas = normalize_pose(pose, scale, idle_bottom, white_to_alpha, trim_alpha, edge_fade)
        target = ASSET_DIR / "actions" / action / f"{COSTUME_ID}.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)
        produced.append(action)
        print(f"表情 {action}（scale={scale:.3f}）-> {target}")

    # 3) 微动作：眨眼（平铺）、说话 2 帧序列、咯咯笑（平铺）
    micro_path = source_dir / MICRO_SHEET
    if micro_path.exists():
        sheet = Image.open(micro_path).convert("RGB")
        poses = slice_poses_by_projection(sheet, len(MICRO_CELLS), runs_from_projection, projection_counts)
        micro_heights = [trim_alpha(white_to_alpha(p)).height for p in poses]
        micro_scale = idle_height / max(micro_heights)
        for index, pose in enumerate(poses):
            action, frame_no = MICRO_CELLS[index]
            if frame_no == 0:
                target = ASSET_DIR / "actions" / action / f"{COSTUME_ID}.png"
                target.parent.mkdir(parents=True, exist_ok=True)
            else:
                target = ASSET_DIR / "actions" / action / COSTUME_ID / f"{frame_no:03d}.png"
                target.parent.mkdir(parents=True, exist_ok=True)
            canvas = normalize_pose(pose, micro_scale, idle_bottom, white_to_alpha, trim_alpha, edge_fade)
            canvas.save(target, optimize=True)
            produced.append(f"{action}#{frame_no}")
            print(f"微动作 {action}#{frame_no}（scale={micro_scale:.3f}）-> {target}")
    else:
        print(f"提示: 缺少 {micro_path}，跳过微动作")

    # 4) 新素材同步刷新轮廓点击蒙版
    from gen_hitmasks import write_hitmasks

    write_hitmasks()
    print(f"完成 {len(produced)} 项 -> {ASSET_DIR}")


if __name__ == "__main__":
    main()
