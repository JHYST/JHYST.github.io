# JHYST 的个人主页

[主页](https://jhyst.github.io/) · [文章归档](https://jhyst.github.io/blog/) · [标签](https://jhyst.github.io/tags/) · [RSS](https://jhyst.github.io/feed.xml)

这是一个用 Markdown 写作的静态个人站。桌面版左侧放精选文章和笔记，右侧的车站时刻表提供导航。手机上点右上角的菜单就能看到目录。按 `/` 或 `⌘ K`、`Ctrl K` 搜索全文，按 `Esc` 关闭。

## 本地预览

用 Node.js 20 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm start
```

打开 [http://127.0.0.1:4173](http://127.0.0.1:4173)。修改 Markdown 或模板后，重新运行 `npm test` 并刷新页面。该命令会生成网页，检查站内链接、锚点、订阅源和搜索索引。

`npm run test:e2e` 用 Playwright 检查手机和桌面布局、搜索、导航与主题切换。macOS 上有 Chrome 时直接使用本机版本。其他环境可以先运行 `npx playwright install chromium`。

## 写一篇新文章

在 `content/` 下添加 Markdown 文件，例如 `reading-log.md`。文件名用小写英文字母、数字或连字符，对应网址为 `/blog/reading-log/`。

```md
---
date: 2026-12-14
tags: 论文阅读, AI Agent
description: 用一两句话介绍这篇文章。
featured: true
---
# 文章标题

正文从这里开始。

## 小节标题

二级标题自动生成目录。
```

- `featured: true` 会让文章进入精选列表。省略这行时，文章会按日期进入近期笔记。
- `tags` 用英文逗号分隔。可选的 `source` 字段可以添加原稿链接。
- 构建时会将 Mermaid 流程图转成 SVG。公开文章来自 [JHYST/AI-](https://github.com/JHYST/AI-)，本站调整了标题与图表版式。
- 主页文案、诗句和导航在 `src/templates.mjs`。配色和交互在 `docs/assets/`。首页的动态树影由 `canopy.js` 绘制。浏览器开启“减少动态效果”后，树影会保持静止。
- 网站使用本地字体，授权文本见 `docs/assets/fonts/`。搜索在浏览器内完成，时刻表只显示读者设备上的访问时间和当前时间。

## 发布

GitHub Pages 使用 `main` 分支的 `/docs` 目录。提交时同时包含源文件和生成的静态页面。

```sh
npm test
git add content src docs
git commit -m "更新文章"
git push
```

删除文章或修改文件名时，同步移除 `docs/blog/` 下对应的旧文章目录。站点配置见 [GitHub Pages 设置](https://github.com/JHYST/JHYST.github.io/settings/pages)。

## 致谢

页面布局与日夜模式参考了 [Patrick 的个人站](https://youngy620.github.io/)。首页诗句出自陆游《冬夜读书示子聿》。
