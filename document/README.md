# 灵译隐私政策 / Lingyi Privacy Policy

本目录包含灵译（Lingyi）浏览扩展的隐私政策文件，部署在 GitHub Pages。

## 在线访问

隐私政策页面将通过 GitHub Pages 部署到：

```
https://<your-username>.github.io/Lingyi/
```

## 文件结构

| 文件 | 说明 |
|------|------|
| `index.html` | 隐私政策主页面（含中英文切换） |
| `styles.css` | 页面样式（Apple 风格毛玻璃设计） |
| `privacy-policy.md` | 中文隐私政策（Markdown 源文件） |
| `privacy-policy-en.md` | 英文隐私政策（Markdown 源文件） |

## 部署流程

本目录通过 GitHub Actions 自动部署到 GitHub Pages：

1. 工作流文件：`.github/workflows/deploy-pages.yml`
2. 触发条件：`document/` 目录或工作流文件有更新推送到 `main` 分支
3. 部署方式：GitHub Actions 官方 Pages 部署

## 首次配置 GitHub Pages

首次部署前，需要在仓库设置中启用 GitHub Pages：

1. 进入仓库 **Settings** → **Pages**
2. **Source** 选择 **GitHub Actions**
3. 保存设置

推送 `main` 分支后，工作流会自动触发部署。

## 本地预览

可以用任何静态文件服务器在本地预览：

```bash
# 使用 Python
cd document && python3 -m http.server 8080

# 或使用 Node.js
npx serve document
```

然后访问 `http://localhost:8080`。
