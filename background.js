/**
 * M3U8批量下载器 - Background Service Worker
 * 负责嗅探并记录所有 M3U8 资源请求
 */

// 存储每个 tab 捕获到的 M3U8 URL
const capturedM3U8 = {};

// 监听所有网络请求，嗅探 M3U8
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const url = details.url;
    if (isM3U8Url(url)) {
      const tabId = details.tabId;
      if (tabId < 0) return;

      if (!capturedM3U8[tabId]) {
        capturedM3U8[tabId] = [];
      }

      // 去重检测
      const exists = capturedM3U8[tabId].some((item) => item.url === url);
      if (!exists) {
        const entry = {
          url: url,
          timestamp: Date.now(),
          initiator: details.initiator || "",
          type: details.type,
          title: "",
          index: capturedM3U8[tabId].length + 1
        };
        capturedM3U8[tabId].push(entry);

        // 更新 badge
        updateBadge(tabId, capturedM3U8[tabId].length);
      }
    }
  },
  { urls: ["<all_urls>"] },
  ["requestBody"]
);

// 当 tab 关闭时清理数据
chrome.tabs.onRemoved.addListener((tabId) => {
  delete capturedM3U8[tabId];
});

// 当 tab 导航到新页面时清理旧数据
chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId === 0) {
    delete capturedM3U8[details.tabId];
    updateBadge(details.tabId, 0);
  }
});

// 处理来自 popup/content 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "getM3U8List": {
      const tabId = message.tabId;
      const list = capturedM3U8[tabId] || [];
      // 返回带序号的结果
      const indexedList = list.map((item, idx) => ({
        ...item,
        index: idx + 1
      }));
      sendResponse({ success: true, list: indexedList });
      break;
    }

    case "clearM3U8List": {
      const tabId = message.tabId;
      delete capturedM3U8[tabId];
      updateBadge(tabId, 0);
      sendResponse({ success: true });
      break;
    }

    case "m3u8FromContent": {
      const tabId = sender.tab?.id;
      if (tabId === undefined || tabId < 0) break;

      if (!capturedM3U8[tabId]) {
        capturedM3U8[tabId] = [];
      }
      const url = message.url;
      const exists = capturedM3U8[tabId].some((item) => item.url === url);
      if (!exists) {
        capturedM3U8[tabId].push({
          url,
          timestamp: Date.now(),
          initiator: message.initiator || "",
          type: "xmlhttprequest",
          title: message.title || "",
          index: capturedM3U8[tabId].length + 1
        });
        updateBadge(tabId, capturedM3U8[tabId].length);
      }
      sendResponse({ success: true });
      break;
    }

    case "showNotification": {
      chrome.notifications.create({
        type: "basic",
        iconUrl: "icons/icon48.png",
        title: "M3U8批量下载器",
        message: message.text,
      });
      sendResponse({ success: true });
      break;
    }
  }
  return true;
});

/**
 * 判断 URL 是否为 M3U8 格式
 */
function isM3U8Url(url) {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname.toLowerCase();
    const search = urlObj.search.toLowerCase();

    if (pathname.endsWith(".m3u8")) return true;
    if (pathname.includes(".m3u8") || pathname.includes("/m3u8")) return true;
    if (search.includes("m3u8") || search.includes("hls")) return true;
    if (pathname.includes("/hls/") && pathname.endsWith(".m3u8")) return true;
    if (pathname.includes("/playlist") && (search.includes("type=m3u8") || search.includes("format=m3u8"))) return true;

    return false;
  } catch {
    return false;
  }
}

/**
 * 更新 tab badge 显示数量
 */
function updateBadge(tabId, count) {
  try {
    if (count > 0) {
      chrome.action.setBadgeText({ text: String(count), tabId });
      chrome.action.setBadgeBackgroundColor({ color: "#4CAF50", tabId });
      chrome.action.setBadgeTextColor({ color: "#FFFFFF", tabId });
    } else {
      chrome.action.setBadgeText({ text: "", tabId });
    }
  } catch (e) {
    // 忽略错误
  }
}
