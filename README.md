# M3U8批量下载器

<div align="center">

![M3U8批量下载器](icons/icon128.png)

**批量获取页面中的 M3U8 链接，支持顺序/逆序下载并分别合并**

[![Version](https://img.shields.io/badge/version-1.0.0-green.svg)](https://github.com/M3U8BatchDownload/M3U8BatchDownload)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-blue.svg)](https://chrome.google.com/webstore)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

</div>

---

## ✨ 功能特性

- 📺 **批量嗅探** — 自动捕获页面中所有 M3U8/HLS 视频流
- ↕️ **顺序/逆序** — 支持正序(1→2→3)或逆序(3→2→1)下载
- 🔢 **自动编号** — 下载文件自动命名为 1.mp4, 2.mp4, 3.mp4...
- ⚡ **多线程下载** — 支持 3/5/8 线程并发下载
- 🔐 **AES-128 解密** — 自动处理加密的 HLS 流
- 📦 **分片合并** — 自动将 TS 分片合并为 MP4 文件

## 🚀 安装使用

1. 下载本项目代码并解压
2. 打开 Chrome 扩展管理页 `chrome://extensions/`
3. 开启右上角「开发者模式」
4. 点击「加载已解压的扩展程序」，选择本项目文件夹

## 📁 项目结构

```
M3U8BatchDownload/
├── manifest.json       # Chrome 扩展清单
├── background.js       # Service Worker
├── content.js         # Content Script
├── popup.html         # 弹窗界面
├── popup.js           # 弹窗逻辑
├── lib/
│   └── downloader.js  # M3U8 下载引擎
└── icons/             # 插件图标
```

## 📋 使用方法

1. 访问包含多个视频的网页（如视频列表页）
2. 播放任意视频，插件自动嗅探 M3U8 链接
3. 点击扩展图标，查看嗅探到的资源列表
4. 选择下载顺序（正序/逆序）
5. 设置并发数和命名方式
6. 点击「开始批量下载」

## ⚙️ 技术栈

- Chrome Extension Manifest V3
- Web Crypto API (AES-128)
- webRequest API
- Fetch API
- 原生 JavaScript，无第三方依赖

## 📝 License

MIT License
