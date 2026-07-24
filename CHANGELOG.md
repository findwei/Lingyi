# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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

[0.1.1]: https://github.com/findwei/lingyi/releases/tag/v0.1.1
[0.1.0]: https://github.com/findwei/lingyi/releases/tag/v0.1.0
