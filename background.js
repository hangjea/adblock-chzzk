// 차단 횟수를 툴바 배지에 표시
function refreshBadge() {
  chrome.storage.local.get({ enabled: true, blockedCount: 0 }, (res) => {
    const n = res.blockedCount || 0;
    chrome.action.setBadgeText({ text: res.enabled === false ? "OFF" : n > 0 ? String(Math.min(n, 999)) : "" });
    chrome.action.setBadgeBackgroundColor({ color: "#19ce60" });
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.blockedCount || changes.enabled)) refreshBadge();
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true });
  refreshBadge();
});

refreshBadge();
