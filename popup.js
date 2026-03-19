/**
 * M3U8批量下载器 - Popup 控制逻辑
 */

// State
let currentTabId = null;
let m3u8List = [];
let selectedItems = []; // 批量下载支持多选
let activeDownloaders = [];
let isDownloading = false;

// DOM Refs
const $ = (id) => document.getElementById(id);

const emptyState = $("emptyState");
const m3u8ListWrap = $("m3u8ListWrap");
const m3u8ListEl = $("m3u8List");
const listCount = $("listCount");
const downloadPanel = $("downloadPanel");
const progressSection = $("progressSection");
const orderSelect = $("orderSelect");
const concurrencySelect = $("concurrencySelect");
const autoRename = $("autoRename");
const filenamePrefix = $("filenamePrefix");
const btnDownload = $("btnDownload");
const btnCancel = $("btnCancel");
const btnClear = $("btnClear");
const btnRefresh = $("btnRefresh");
const progressBar = $("progressBar");
const progressLabel = $("progressLabel");
const progressPercent = $("progressPercent");
const progressDetail = $("progressDetail");
const logList = $("logList");

// Init
document.addEventListener("DOMContentLoaded", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTabId = tab?.id;

  await refreshList();

  btnRefresh.addEventListener("click", () => {
    btnRefresh.style.transform = "rotate(360deg)";
    btnRefresh.style.transition = "transform 0.5s";
    setTimeout(() => { btnRefresh.style.transform = ""; btnRefresh.style.transition = ""; }, 500);
    refreshList();
  });

  btnClear.addEventListener("click", clearList);
  btnDownload.addEventListener("click", startBatchDownload);
  btnCancel.addEventListener("click", cancelDownload);

  // 初始化前缀行显示状态
  if (autoRename && $("prefixRow")) {
    $("prefixRow").style.display = autoRename.checked ? "none" : "flex";
    autoRename.addEventListener("change", () => {
      $("prefixRow").style.display = autoRename.checked ? "none" : "flex";
    });
  }
});

// Load M3U8 List
async function refreshList() {
  if (!currentTabId) return;

  try {
    const resp = await chrome.runtime.sendMessage({
      action: "getM3U8List",
      tabId: currentTabId,
    });

    if (resp?.success) {
      m3u8List = resp.list || [];
      renderList();
    }
  } catch (e) {
    console.error("Failed to get M3U8 list:", e);
  }
}

// Render List
function renderList() {
  const count = m3u8List.length;
  listCount.textContent = count;

  if (count === 0) {
    emptyState.classList.remove("hidden");
    m3u8ListWrap.classList.add("hidden");
    downloadPanel.classList.add("hidden");
    progressSection.classList.add("hidden");
    selectedItems = [];
    return;
  }

  emptyState.classList.add("hidden");
  m3u8ListWrap.classList.remove("hidden");

  // 全部默认选中
  selectedItems = [...m3u8List];

  m3u8ListEl.innerHTML = "";
  m3u8List.forEach((item, idx) => {
    const el = document.createElement("div");
    el.className = "m3u8-item selected fade-in";

    const urlShort = truncateUrl(item.url, 40);
    const itemIndex = idx + 1;

    el.innerHTML = `
      <span class="item-index">${itemIndex}</span>
      <span class="item-url" title="${item.url}">${urlShort}</span>
    `;

    el.addEventListener("click", () => toggleItem(item, el));
    m3u8ListEl.appendChild(el);
  });

  // 显示下载面板
  if (selectedItems.length > 0) {
    downloadPanel.classList.remove("hidden");
    progressSection.classList.add("hidden");
  }
}

// Toggle Item Selection
function toggleItem(item, el) {
  const idx = selectedItems.findIndex(i => i.url === item.url);
  if (idx >= 0) {
    selectedItems.splice(idx, 1);
    el.classList.remove("selected");
  } else {
    selectedItems.push(item);
    el.classList.add("selected");
  }

  if (selectedItems.length > 0) {
    downloadPanel.classList.remove("hidden");
  } else {
    downloadPanel.classList.add("hidden");
  }
}

// Start Batch Download
async function startBatchDownload() {
  console.log("[M3U8批量下载器] 点击下载按钮", { 
    selectedCount: selectedItems?.length, 
    isDownloading,
    listCount: m3u8List?.length 
  });

  if (!selectedItems?.length) {
    addLog("warn", "⚠️ 没有选中任何 M3U8 链接，请先刷新页面获取链接");
    return;
  }

  if (isDownloading) {
    addLog("warn", "⏳ 正在下载中...");
    return;
  }

  const order = orderSelect.value; // normal or reverse
  const concurrency = parseInt(concurrencySelect.value) || 5;
  const useAutoRename = autoRename.checked;
  const prefix = filenamePrefix.value.trim() || "video";

  // 根据顺序排序
  let downloadQueue = [...selectedItems];
  if (order === "reverse") {
    downloadQueue.reverse();
  }

  // 切换 UI
  downloadPanel.classList.add("hidden");
  progressSection.classList.remove("hidden");
  clearLog();
  isDownloading = true;
  btnDownload.disabled = true;

  let completed = 0;
  const total = downloadQueue.length;

  for (let i = 0; i < downloadQueue.length; i++) {
    if (!isDownloading) break;

    const item = downloadQueue[i];
    const fileIndex = useAutoRename ? (i + 1) : `${prefix}_${i + 1}`;
    const filename = `${fileIndex}.mp4`;

    addLog("info", `📥 开始下载第 ${i + 1}/${total} 个：${filename}`);
    setProgress(0, `下载 ${i + 1}/${total}`, "");

    try {
      const buffer = await downloadOne(item.url, concurrency, filename, i, total);
      
      if (!isDownloading) break;

      // 保存文件
      const blob = new Blob([buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      completed++;
      const overallPct = Math.round((completed / total) * 100);
      setProgress(overallPct, `完成 ${completed}/${total}`, `已保存: ${filename}`);
      addLog("success", `✅ 第 ${i + 1} 个下载完成：${filename} (${formatSize(buffer.byteLength)})`);

    } catch (err) {
      addLog("error", `❌ 第 ${i + 1} 个下载失败：${err.message}`);
    }
  }

  isDownloading = false;
  btnDownload.disabled = false;

  if (completed > 0) {
    addLog("success", `🎉 批量下载完成！共 ${completed} 个文件`);
    
    const notifyEnabled = true;
    if (notifyEnabled) {
      chrome.runtime.sendMessage({
        action: "showNotification",
        text: `批量下载完成！共 ${completed} 个视频文件`,
      });
    }
  }
}

// Download Single M3U8
function downloadOne(url, concurrency, filename, currentIdx, total) {
  return new Promise((resolve, reject) => {
    const downloader = new M3U8Downloader(url, {
      concurrency,
      filename,
      retries: 3,
    });
    activeDownloaders.push(downloader);

    downloader.addEventListener("info", (e) => {
      addLog("info", e.detail.message);
    });

    downloader.addEventListener("progress", (e) => {
      const d = e.detail;
      if (d.phase === "parse") {
        setProgress(Math.round((currentIdx / total) * 100), `解析 ${currentIdx + 1}/${total}`, d.message);
      } else if (d.phase === "download") {
        const basePct = (currentIdx / total) * 100;
        const dlPct = (d.current / d.total) * (100 / total);
        setProgress(Math.round(basePct + dlPct), `下载 ${currentIdx + 1}/${total}`, `${d.percent}%`);
      } else if (d.phase === "merge") {
        setProgress(Math.round(((currentIdx + 0.8) / total) * 100), `合并 ${currentIdx + 1}/${total}`, "合并中...");
      }
    });

    downloader.addEventListener("error", (e) => {
      reject(new Error(e.detail.message));
    });

    downloader.download().then((buffer) => {
      const idx = activeDownloaders.indexOf(downloader);
      if (idx >= 0) activeDownloaders.splice(idx, 1);
      resolve(buffer);
    }).catch((err) => {
      const idx = activeDownloaders.indexOf(downloader);
      if (idx >= 0) activeDownloaders.splice(idx, 1);
      reject(err);
    });
  });
}

// Cancel Download
function cancelDownload() {
  isDownloading = false;
  activeDownloaders.forEach(d => d.cancel());
  activeDownloaders = [];
  
  addLog("warn", "⏹ 下载已取消");
  btnDownload.disabled = false;
  progressSection.classList.add("hidden");
  downloadPanel.classList.remove("hidden");
}

// Clear List
async function clearList() {
  if (!currentTabId) return;
  await chrome.runtime.sendMessage({ action: "clearM3U8List", tabId: currentTabId });
  m3u8List = [];
  selectedItems = [];
  downloadPanel.classList.add("hidden");
  progressSection.classList.add("hidden");
  renderList();
}

// Progress Helpers
function setProgress(pct, label, detail) {
  progressBar.style.width = pct + "%";
  progressLabel.textContent = label;
  progressPercent.textContent = pct + "%";
  progressDetail.textContent = detail;
}

function addLog(type, text) {
  const el = document.createElement("div");
  el.className = `log-item ${type}`;
  el.textContent = text;
  logList.appendChild(el);
  logList.scrollTop = logList.scrollHeight;
}

function clearLog() {
  logList.innerHTML = "";
}

// Utility
function truncateUrl(url, maxLen) {
  if (!url) return "";
  if (url.length <= maxLen) return url;
  return url.substring(0, maxLen - 3) + "...";
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}
