# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.2] - 2026-09-15

### Added
- 添加 OpenRouter 首次配置引导，默认使用 `openrouter/free`，支持选择具体的 `:free` 模型。
- Popup 在缺少 OpenRouter API Key 时提供设置入口和密钥管理页入口。
- 增加 OpenRouter 免费模型限流识别、请求节流、冷却和可操作的中文错误提示。

### Changed
- 新安装默认使用 OpenRouter；API Key 由用户自行配置，项目不内置任何服务商密钥。
- 旧配置会自动移除已失效的网页翻译 Provider，并将相关功能切换到 OpenRouter。
- 批量翻译遇到限流时不再立即拆分并发逐条请求；优先读取 `Retry-After` / `X-RateLimit-Reset`，并在冷却期内阻止重复请求。
- 批量翻译改用带编号标签的结果协议；模型无法按条目返回时自动安全回退到逐条翻译，避免错配译文。

### Removed
- 移除 Google Translate 和 Microsoft Translator 网页抓取接口、专用队列及相关配置入口。

## [0.1.1] - 2026-07-24

### Added
- 添加 tag 触发的 GitHub Release 自动化流程，推送 `vX.Y.Z` 标签后自动生成 Chrome/Edge 与 Firefox 安装包。

### Changed
- 更新发布指南，补充 GitHub Release 自动打包流程说明。

## [0.1.0] - 2026-07-14

### Added
- 设置页面（8 个子页面）：通用、API 服务商、翻译、悬浮按钮、划选工具栏、右键菜单、输入翻译、配置管理
- 25+ AI Provider 支持（OpenAI、Anthropic、DeepSeek、Gemini、Azure 等）
- OpenAI-Compatible 接口（OpenRouter、SiliconFlow、Ollama 等）
- 免费翻译引擎：Microsoft Translator、Google Translate
- 阅读翻译：自动检测语言，支持双语对照和仅译文模式
- 划选查译：选中文本弹出翻译浮层
- 写作辅助：输入框三空格触发翻译
- 悬浮操作坞：侧边快捷操作按钮
- 右键菜单：翻译选中内容 / 翻译整个页面
- 翻译缓存：IndexedDB 持久化
- 请求队列：Token Bucket 限流 + 批量合并
- 主题切换：亮色 / 暗色
- i18n 国际化：英文 + 简体中文
- Shadow DOM 隔离：Content Script UI 不污染宿主页面

[0.1.2]: https://github.com/findwei/lingyi/releases/tag/v0.1.2
[0.1.1]: https://github.com/findwei/lingyi/releases/tag/v0.1.1
[0.1.0]: https://github.com/findwei/lingyi/releases/tag/v0.1.0
