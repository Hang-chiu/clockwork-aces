const CACHE = "clockwork-aces-v18";
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "vendor/pixi.min.js",
  "vendor/pixi-filters.js",
  "vendor/howler.min.js",
  "src/data.js",
  "src/feel.js",
  "src/perf.js",
  "src/daily.js",
  "src/share.js",
  "src/audio.js",
  "src/art.js",
  "src/combat.js",
  "src/pixi_stage.js",
  "src/ui.js",
  "src/main.js",
  "audio/bgm_adventure.mp3",
  "audio/bgm_boss.mp3",
  "audio/sfx_ui_tap.mp3",
  "audio/sfx_ui_confirm.mp3",
  "audio/sfx_ui_buy.mp3",
  "audio/sfx_ui_denied.mp3",
  "audio/sfx_ui_bounce.mp3",
  "audio/sfx_shoot.mp3",
  "audio/sfx_hit.mp3",
  "audio/sfx_hit_armor.mp3",
  "audio/sfx_kill_small.mp3",
  "audio/sfx_kill_big.mp3",
  "audio/sfx_pink.mp3",
  "audio/sfx_ult.mp3",
  "audio/sfx_switch.mp3",
  "audio/sfx_alert.mp3",
  "audio/sfx_zap.mp3",
  "audio/sfx_evo.mp3",
  "audio/sfx_wheel_tick.mp3",
  "audio/sfx_wheel_win.mp3",
  "audio/sfx_bar_break.mp3",
  "audio/sfx_clear.mp3",
  "audio/sfx_crate.mp3",
  "audio/sfx_coin.mp3",
  "audio/sfx_stamp.mp3",
  "audio/sfx_bomb_launch.mp3",
  "audio/sfx_bomb_whistle.mp3",
  "audio/sfx_hurt.mp3",
  "audio/sfx_boss_enter.mp3",
  "audio/sfx_graze.mp3",
  "audio/sfx_bullet_time.mp3",
  "audio/sfx_elite_cancel.mp3",
  "audio/sfx_ult_ready.mp3",
  "audio/sfx_daily_clear.mp3",
  "audio/sfx_share.mp3",
  "audio/sfx_tutorial.mp3",
  "audio/sfx_pink_pass.mp3",
  "art/pilots.png",
  "art/enemies.png",
  "art/bosses.png",
  "art/cover.webp",
  "art/sky-bg.webp",
  "art/cover-cyber.webp",
  "art/sky-cyber.webp",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isCode = /\.(html|js|json|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/");
  if (isCode) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
  } else {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});
