# 更新日志（CHANGELOG）

本项目的所有重要变更都记录在此文件。

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- M3 角色素材管线：`scripts/slice-character.py` 将动作合图切分为 4 套服装（日常 / 女仆 / 碎花裙 / 运动）与 14 个动作（idle、sit、peek、sad、wave、happy、music、gift、hug、angry、sleep、eat、drink、surprised），生成 `manifest.json`（Zod 校验）与 `preview.png`；`scripts/slice-icons.py` 切出应用图标与 6 状态托盘图标。
- M4 动画引擎：`EventBus` 类型安全事件总线、`AnimationEngine` 动作状态机（优先级、一次性动作自动回退 idle、同动作防抖 / restart、换装即时生效）、`usePetAnimation` Hook、程序化动效（breathe/bounce/sway/shake/nod/float）、点击随机反应，桌宠窗口改为展示真实小颖立绘；新增 14 个单元测试（累计 21 个）。
- M2 桌宠透明悬浮窗口：无边框透明置顶窗口、自定义拖动（区分点击）、位置记忆与多显示器工作区约束、贴边吸附、系统托盘（显示/隐藏/置顶/退出）、单实例锁、轨迹图标资源。
- 项目文档基线：README、产品需求、系统架构、数据库设计、设计规范、素材管线、开发规范、路线图。
- 赞赏码与开源协议说明。
- M1 工程脚手架：electron-vite 6 + React 19 + TypeScript 5.9 + Tailwind CSS 4、ESLint Flat Config、Prettier、Vitest、主进程/预加载/渲染进程基础骨架与 IPC 示例。

[Unreleased]: https://github.com/zcs44944/xuying-pet/commits/main
