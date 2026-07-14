# Contributing to 灵译 (Lingyi)

感谢你的关注！欢迎提交 Issue、PR 或参与讨论。

## 开发环境

- Node.js ≥ 22
- pnpm ≥ 9
- Chrome / Firefox 最新版（用于调试）

## 本地开发

```bash
# 克隆仓库
git clone https://github.com/findwei/lingyi.git
cd lingyi

# 安装依赖
pnpm install

# 启动开发模式（Chrome）
pnpm dev

# 启动开发模式（Firefox）
pnpm dev:firefox
```

### 加载扩展

1. 保持 `pnpm dev` 运行
2. Chrome：访问 `chrome://extensions` → 开启「开发者模式」→「加载已解压」→ 选择 `.output/chrome-mv3-dev`
3. Firefox：访问 `about:debugging` → 「临时载入附加组件」→ 选择 `.output/firefox-mv3-dev/manifest.json`

## 提交规范

本项目使用 [Conventional Commits](https://www.conventionalcommits.org/)：

```
type(scope): description

feat(translate): 添加自动语言检测
fix(popup): 修复主题切换闪烁
docs(readme): 更新安装说明
test(queue): 添加请求队列单元测试
```

类型：`feat` / `fix` / `docs` / `style` / `refactor` / `test` / `chore`

## 提交前检查

```bash
pnpm type-check    # TypeScript 类型检查
pnpm lint          # ESLint
pnpm test          # 运行测试
```

## 架构约束

- 所有 API 调用在 Background Service Worker 中执行，Content Script 不直接调用外部 API
- Content Script UI 使用 Shadow DOM 隔离
- API Key 存储于 `storage.local`，不暴露给 DOM
- 翻译流式输出通过 `browser.runtime.Port` 推送

详见 `docs/04-development-guide.md`。

## Issue 指南

- Bug 报告：描述复现步骤、预期行为、实际行为、浏览器版本
- 功能请求：描述使用场景、期望效果
- 问题咨询：先搜索已有 Issue，避免重复

## PR 流程

1. Fork 仓库并创建分支
2. 确保测试通过、代码符合规范
3. 提交 PR，描述改动内容和原因
4. 等待 Review，根据反馈修改
