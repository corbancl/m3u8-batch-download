/**
 * M3U8批量下载器 - Content Script
 * 扫描页面中的 M3U8 链接
 */

(function () {
  "use strict";

  if (window.__m3u8BatchInjected) return;
  window.__m3u8BatchInjected = true;

  const M3U8_PATTERNS = [
    /\.m3u8(\?.*)?$/i,
    /\/hls\/.*\.m3u8/i,
    /[?&].*m3u8/i,
    /playlist\.m3u8/i,
    /index\.m3u8/i,
    /stream\.m3u8/i,
  ];

  function isM3U8Url(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const urlObj = new URL(url, location.href);
      const full = urlObj.href;
      return M3U8_PATTERNS.some((p) => p.test(full));
    } catch {
      return false;
    }
  }

  function reportM3U8(url, source) {
    if (!isM3U8Url(url)) return;
    chrome.runtime.sendMessage({
      action: "m3u8FromContent",
      url: new URL(url, location.href).href,
      initiator: location.href,
      title: document.title,
      source: source,
    }).catch(() => {});
  }

  // 扫描页面中的 M3U8 链接
  function scanPageLinks() {
    const links = [];

    // 扫描 <a> 标签
    document.querySelectorAll("a[href]").forEach((el) => {
      if (isM3U8Url(el.href)) {
        links.push({ url: el.href, source: "a" });
      }
    });

    // 扫描 <script> 标签
    document.querySelectorAll("script[src]").forEach((el) => {
      if (isM3U8Url(el.src)) {
        links.push({ url: el.src, source: "script" });
      }
    });

    // 扫描 <link> 标签
    document.querySelectorAll("link[href]").forEach((el) => {
      if (isM3U8Url(el.href)) {
        links.push({ url: el.href, source: "link" });
      }
    });

    // 扫描 <video> 标签
    document.querySelectorAll("video[src]").forEach((el) => {
      if (isM3U8Url(el.src)) {
        links.push({ url: el.src, source: "video" });
      }
    });

    // 扫描 <source> 标签
    document.querySelectorAll("source[src]").forEach((el) => {
      if (isM3U8Url(el.src)) {
        links.push({ url: el.src, source: "source" });
      }
    });

    // 去重
    const seen = new Set();
    const uniqueLinks = links.filter((link) => {
      if (seen.has(link.url)) return false;
      seen.add(link.url);
      return true;
    });

    // 报告所有链接
    uniqueLinks.forEach((link) => {
      reportM3U8(link.url, link.source);
    });

    console.log(`[M3U8批量下载器] 扫描到 ${uniqueLinks.length} 个链接`);
    return uniqueLinks;
  }

  // 立即扫描
  scanPageLinks();

  // 监听动态添加的元素
  const observer = new MutationObserver((mutations) => {
    let shouldScan = false;
    for (const mut of mutations) {
      for (const node of mut.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === "A" || node.tagName === "SCRIPT" || 
            node.tagName === "LINK" || node.tagName === "VIDEO" ||
            node.tagName === "SOURCE" || node.querySelector) {
          shouldScan = true;
          break;
        }
      }
      if (shouldScan) break;
    }
    if (shouldScan) {
      scanPageLinks();
    }
  });

  observer.observe(document, { childList: true, subtree: true });

})();
