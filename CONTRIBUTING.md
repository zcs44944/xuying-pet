# 贡献指南（CONTRIBUTING）

感谢你愿意为小颖桌宠出一份力！无论是修 bug、加功能、写文档，还是做了新的 `.petpack` 角色包，都很欢迎。

## 开始之前

1. 先看看 [路线图](./docs/ROADMAP.md) 与 [产品需求](./docs/PRODUCT_REQUIREMENTS.md)，确认你的想法不重复、不跑偏。
2. 比较大的改动请先开 Issue 描述方案，避免做完不被采纳。
3. 阅读 [开发规范](./docs/DEVELOPMENT.md)，代码风格、命名、提交信息都按它来。

## 开发流程

```bash
git clone https://github.com/zcs44944/xuying-pet.git
cd xuying-pet
pnpm install
pnpm dev
```

1. 从 `main` 切出分支：`feat/xxx`、`fix/xxx`、`docs/xxx`。
2. 小步提交，提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)。
3. 本地通过质量门禁：

```bash
pnpm lint
pnpm typecheck
pnpm test
```

4. 提 PR 时说明：改了什么、为什么改、怎么验证的；UI 改动请附截图。

## 隐私红线（必须遵守）

- 不得让桌宠记录、保存、上传用户的键盘输入内容、鼠标轨迹、剪贴板内容。
- 不得加入未经用户明确同意的定位、遥测、后台上传。
- 不得默认开启任何键鼠监听；开关必须显式、可一键关闭。

## 素材要求

- 不要提交来源不明或未授权的图片、字体、音效。
- 新角色素材请放到 `assets/characters/<id>/` 并附 `manifest.json` 与授权说明。
- 不要在仓库里提交任何真实人物的照片或个人信息。

## 借鉴与署名

- 借鉴其他开源项目的**创意、交互或界面设计**时，请在 PR 描述与文档中注明来源项目、作者与许可证，不得复制其代码、素材或商标。
- 不得暗示本项目获得被参考项目的官方认可或合作。

## 行为准则

- 友善、就事论事，对事不对人。
- 不发布骚扰、歧视、政治敏感内容。
- 尊重他人的劳动成果，转载请注明出处。
