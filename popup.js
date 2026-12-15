const countEl = document.getElementById("count");
const toggleBtn = document.getElementById("toggle");

function render() {
  chrome.storage.local.get({ enabled: true, blockedCount: 0 }, (res) => {
    countEl.textContent = res.blockedCount || 0;
    const on = res.enabled !== false;
    toggleBtn.textContent = on ? "차단 켜짐 — 끄려면 클릭" : "차단 꺼짐 — 켜려면 클릭";
    toggleBtn.classList.toggle("off", !on);
  });
}

toggleBtn.addEventListener("click", () => {
  chrome.storage.local.get({ enabled: true }, (res) => {
    chrome.storage.local.set({ enabled: !(res.enabled !== false) }, render);
  });
});

chrome.storage.onChanged.addListener(render);
render();
