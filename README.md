# 灵译 · Lingyi

**AI 驱动，译得地道**

[![License](https://img.shields.io/github/license/findwei/lingyi)](./LICENSE)
[![CI](https://github.com/findwei/lingyi/actions/workflows/ci.yml/badge.svg)](https://github.com/findwei/lingyi/actions/workflows/ci.yml)

AI 驱动的浏览器翻译插件，支持 Chrome / Edge / Firefox。默认接入 OpenRouter 的免费模型路由，也支持 32+ AI Provider，让翻译更地道、更懂上下文。

---

## 目录

- [安装](#安装)
- [功能](#功能)
- [常见问题](#常见问题)
- [开发](#开发)
- [技术详情](#技术详情)
- [致谢](#致谢)

---

## 安装

| 浏览器 | 安装方式 |
|--------|----------|
| Chrome / Edge | Chrome Web Store / Microsoft Edge Add-ons（提交 `v0.1.2` 包后可用） |
| Firefox | Firefox Add-ons（提交 `v0.1.2` 包后可用） |
| 手动安装 | `pnpm build` → 浏览器加载 `.output/` 目录，或从 GitHub Release 下载安装包 |

> 商店上架前，请按下方[开发](#开发)说明手动加载。

---

## 功能

### 🌐 阅读翻译

访问任意外语网页，灵译自动检测语言并翻译。支持**双语对照**和**仅译文**两种模式，每段翻译都保留原文排版，阅读体验自然流畅。

### ✨ 划选查译

选中任意文本，翻译浮层即时弹出。无需离开当前页面，想看哪句划哪句。

### ✍️ 写作辅助

在任意输入框连续输入**三个空格**，自动将已输入内容翻译为目标语言。写邮件、发评论、填表单时不用来回切换翻译工具。

### 🎛️ 多引擎调度

默认使用 **OpenRouter** 的 `openrouter/free` 路由。首次使用时，在设置中填入你自己的 OpenRouter API Key；也可以切换到具体的 `:free` 模型或其他 AI Provider（OpenAI、Anthropic、DeepSeek、Gemini……）。

### 🏠 本地运行

通过 OpenAI-Compatible 接口连接本地 **Ollama**，数据不出本机，完全离线也能翻译。

### 🧩 悬浮操作坞

页面侧边常驻快捷操作按钮，一键翻译当前页面、切换模式，不用每次都点开插件。

### 🖱️ 右键菜单

选中文本 → 右键翻译，或页面空白处右键翻译整个页面。符合直觉的操作方式。

### 🌓 主题切换

亮色 / 暗色主题自动跟随系统，夜间翻译不刺眼。

---

## 常见问题

### 如何使用 OpenRouter 免费模型？

1. 打开「设置 → 模型与引擎」，选择 OpenRouter。
2. 在 OpenRouter 创建个人 API Key，并粘贴到灵译的 API Key 输入框。
3. 使用默认模型 `openrouter/free`，或填写具体的 `:free` 模型 ID。

免费模型可能受到额度、速率和可用性限制；灵译不承诺永久免费或无限量使用。

如果看到“已达到请求频率限制”，这是 OpenRouter 的服务端额度，不是 API Key 格式错误。灵译会自动降低免费模型请求速度并暂时冷却；请按提示等待后重试，或切换模型 / 配置其他 Provider。切换免费模型不保证绕过账户额度，这个限制无法由插件绕过。

### 支持哪些语言？

支持所选 AI Provider 覆盖的语言，并可自动检测源语言。不同模型对语言和上下文的支持范围可能不同。

### 会收集我的数据吗？

不会。所有数据（配置、翻译缓存）均存储在浏览器本地。API Key 加密保存在 `storage.local`，不会上传到任何第三方。

### 如何添加本地 Ollama？

设置 → API 服务商 → 添加 → 选择「Ollama」，填入本地服务地址（默认 `http://127.0.0.1:11434/`）。

---

## 开发

```bash
# 环境要求：Node.js ≥ 22，pnpm ≥ 9

git clone https://github.com/findwei/lingyi.git
cd lingyi
pnpm install
pnpm dev
```

`pnpm dev` 启动后：

1. Chrome：访问 `chrome://extensions` → 开启「开发者模式」→「加载已解压」→ 选择 `.output/chrome-mv3-dev`
2. Firefox：访问 `about:debugging` →「临时载入附加组件」→ 选择 `.output/firefox-mv3-dev/manifest.json`

代码变更后如扩展未自动刷新，手动点击扩展的刷新按钮即可。

更多开发细节见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

---

## 致谢

- [WXT](https://wxt.dev) — 下一代 WebExtension 开发框架
- [Vercel AI SDK](https://sdk.vercel.ai) — AI 统一接口
- [Radix UI](https://www.radix-ui.com) — 无障碍 UI 组件
- [Tailwind CSS](https://tailwindcss.com) — 原子化 CSS 框架
- [Jotai](https://jotai.org) — 原子化状态管理
- [Dexie.js](https://dexie.org) — IndexedDB 封装
- [webext-core](https://webext-core.org) — WebExt 工具库

---

## License

[MIT](./LICENSE) © 灵译 (Lingyi)
