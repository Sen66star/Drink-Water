// 喝水啦 service worker：離線快取 + 伺服器推播 + 圖示紅點
const CACHE = "hoshuila-v70";
try { importScripts("./opencc-t2cn.js"); } catch (err) {}   // 繁轉簡（只有使用者選簡體時才會用到）
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./opencc-t2cn.js", "./icon-180.png", "./icon-512.png", "./lines.json", "./pets/chick-yellow.webp", "./pets/chick-white.webp", "./pets/chick-white-sleep.webp",
  ...Array.from({ length: 33 }, (_, i) => `./stickers/s${String(i + 1).padStart(2, "0")}.webp`), "./stickers/c01.webp", "./stickers/c02.webp", "./stickers/c03.webp", "./stickers/c04.webp"];

self.addEventListener("install", e => {
  // 一個一個存，某個檔案抓不到也不影響新版上線
  e.waitUntil(Promise.race([
    // cache:"reload"：不要拿到瀏覽器暫存的舊檔（GitHub 會叫瀏覽器暫存 10 分鐘）
    caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))),
    new Promise(r => setTimeout(r, 10000))   // 最多等 10 秒，網路慢也不要卡住新版
  ]));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "hoshuila-pref").map(k => caches.delete(k))))   // 設定快取不能刪
      .then(() => self.clients.claim())
  );
});

// 只處理自己網站的檔案（推播伺服器的請求不要快取）
// 圖片：快取優先（貼圖、植物圖不會變，iPhone 一次抓幾十張會卡住）
// 其他（網頁、台詞）：網路優先，8 秒沒回應或離線就先用快取
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(webp|png|jpg|svg)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }))
    );
    return;
  }
  // 網路抓到的新版一定存起來（就算超過時間先用了舊的，下次打開也會是新的）
  const net = fetch(e.request, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(
    timeout(net, 8000)
      .catch(() => caches.match(e.request).then(r => r || net).catch(() => caches.match("./index.html")))
  );
});

// 診斷用：回報目前的版本
self.addEventListener("message", e => {
  if (e.data === "ver" && e.source) e.source.postMessage({ type:"ver", v:CACHE });
});

// 伺服器推播：一定要顯示通知（iPhone 規定，沒顯示會被取消推播權限）
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(zhFix(d).then(showPush));
});

// 使用者在設定選了「简体中文」：通知標題和內容轉成簡體字（設定存在 hoshuila-pref 快取裡，由網頁寫入）
let zhConv = null;
async function zhFix(d) {
  try {
    const r = await caches.open("hoshuila-pref").then(c => c.match("./__zh"));
    if (!r || (await r.text()) !== "hans" || !self.OpenCC) return d;
    zhConv = zhConv || self.OpenCC.Converter({ from: "tw", to: "cn" });
    return { ...d, title: d.title && zhConv(d.title), body: d.body && zhConv(d.body) };
  } catch (err) { return d; }
}

function showPush(d) {
  const jobs = [
    self.registration.showNotification(d.title || "喝水啦 💧", {
      body: d.body || "",
      icon: "icon-180.png",
      badge: "icon-180.png",
      tag: d.tag || "drink",
      renotify: true,
      data: { url: d.url || "./?from=push" }
    })
  ];
  // 主畫面圖示右上角的紅色數字：還欠幾杯
  if (typeof d.badge === "number" && self.navigator.setAppBadge) {
    jobs.push((d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  // App 剛好開著的話，讓畫面上的植物也一起叫
  const text = [d.title, d.body].filter(Boolean).join("\n");
  jobs.push(self.clients.matchAll({ type: "window" }).then(list => list.forEach(c => c.postMessage({ type: "push", body: text }))));
  return Promise.all(jobs);
}

// 點通知 → 回到 App
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      const url = (e.notification.data && e.notification.data.url) || "./?from=push";
      // App 開著：把網址交給畫面處理（例如取消求救、打開聊天室），再切回來
      for (const c of list) if ("focus" in c){ c.postMessage({ type: "open", url }); return c.focus(); }
      return clients.openWindow(url);   // 點通知打開時跳過開場動畫
    })
  );
});
