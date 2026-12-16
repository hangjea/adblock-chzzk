// 치지직 광고 넘기기 전용 (v1.4.1)
// 아무것도 숨기거나 막지 않는다. 광고 요소(display:none)를 건드리면
// 치지직이 광고 차단을 감지하고 재생을 멈추기 때문이다.
// 음소거는 하지 않는다 (v1.3.0에서 광고 후 음소거가 풀리지 않는 문제로 제거).
// 영상 광고가 나올 때만 빠르게 넘기고, SKIP 버튼이 뜨면 누른다.
// 광고가 끝나면 재생 속도를 원래대로 되돌린다.
(() => {
  "use strict";

  let enabled = true;
  let skippedCount = 0;

  chrome.storage.local.get({ enabled: true, blockedCount: 0 }, (res) => {
    enabled = res.enabled !== false;
    skippedCount = res.blockedCount || 0;
    if (enabled) start();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.enabled) {
      enabled = changes.enabled.newValue !== false;
      if (enabled) start();
    }
  });

  function bump() {
    skippedCount++;
    chrome.storage.local.set({ blockedCount: skippedCount });
  }

  function findPlayerContainer(video) {
    let el = video;
    for (let i = 0; i < 6 && el; i++) {
      el = el.parentElement;
      if (!el) break;
      if (el.querySelector('[class*="player"]')) return el;
    }
    return video.parentElement;
  }

  function playerShowsAd(container) {
    if (!container) return false;
    // 실제 치지직 광고 표시: "동영상 광고", "광고 페이지 보기",
    // "12 초 후 SKIP" 카운트다운, "광고 SKIP" 버튼
    const adPattern = /동영상 광고|광고 페이지 보기|광고 SKIP|\d+\s*초 후 SKIP/;
    const badges = container.querySelectorAll("span, div, button, a");
    for (const b of badges) {
      const t = (b.textContent || "").trim();
      if (t === "광고" || adPattern.test(t)) return true;
    }
    return false;
  }

  function tryClickSkip(container) {
    if (!container) return false;
    const btns = container.querySelectorAll("button, a");
    for (const b of btns) {
      if (b.disabled) continue;
      const t = (b.textContent || "").trim();
      if (t.includes("건너뛰기") || /skip/i.test(t)) {
        b.click();
        bump();
        return true;
      }
    }
    return false;
  }

  // 비디오별 광고 상태: 광고가 끝나면 재생 속도만 되돌린다.
  const videoState = new WeakMap();

  function getState(video) {
    let s = videoState.get(video);
    if (!s) {
      s = { inAd: false, seeked: false };
      videoState.set(video, s);
    }
    return s;
  }

  function restoreAfterAd(video) {
    const s = getState(video);
    if (!s.inAd) return;
    s.inAd = false;
    s.seeked = false;
    try { video.playbackRate = 1; } catch (_) {}
  }

  function tick(video) {
    if (!enabled) return;
    const container = findPlayerContainer(video);
    const s = getState(video);

    if (!playerShowsAd(container)) {
      // 광고가 끝남 → 재생 속도 복원
      restoreAfterAd(video);
      return;
    }

    s.inAd = true;

    // 광고 구간: 소리는 건드리지 않고 빠르게 재생해서 넘긴다.
    // 16배속은 버퍼가 못 따라와 1초씩 멈추는 문제가 있어 4배속으로 낮췄다.
    if (video.playbackRate !== 4) {
      try { video.playbackRate = 4; } catch (_) {}
    }
    // SKIP 버튼이 활성화되는 즉시 누른다
    if (tryClickSkip(container)) return;
    // seek은 광고당 한 번만. 반복 seek이 버퍼링 멈춤의 원인이었다.
    if (!s.seeked && isFinite(video.duration) && video.duration > 0) {
      s.seeked = true;
      try { video.currentTime = Math.max(0, video.duration - 0.5); } catch (_) {}
    }
  }

  const watchedVideos = new WeakSet();

  function watchVideo(video) {
    if (watchedVideos.has(video)) return;
    watchedVideos.add(video);
    video.addEventListener("timeupdate", () => tick(video));
    video.addEventListener("play", () => tick(video));
  }

  function watchAllVideos(root = document) {
    root.querySelectorAll("video").forEach(watchVideo);
  }

  let observer = null;
  let fastTimer = null;

  function start() {
    watchAllVideos();

    if (observer) observer.disconnect();
    observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.tagName === "VIDEO") watchVideo(node);
          if (node.querySelectorAll) watchAllVideos(node);
        });
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // 0.1초마다 점검: 카운트다운이 끝나 SKIP이 활성화되는 순간 바로 누르고,
    // 플레이어가 되돌린 재생 속도도 바로 다시 적용한다.
    if (fastTimer) clearInterval(fastTimer);
    fastTimer = setInterval(() => {
      if (!enabled) return;
      watchAllVideos();
      document.querySelectorAll("video").forEach(tick);
    }, 100);
  }
})();
