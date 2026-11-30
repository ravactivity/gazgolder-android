import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, serve } from "./cdp.mjs";
import { demoFiles } from "./demo-data.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const RED = "#B8332A";
const TANK = [["M38,41H70A13,13 0,0 1,70 67H38A13,13 0,0 1,38 41Z", 4], ["M48,41V35.5H60V41", 4], ["M38,67V74M70,67V74M33.5,75H42.5M65.5,75H74.5", 3.5],
  ["M44.68,49.76A4.5,6 0,1 0,46 54H42.2", 3.2], ["M49.5,60L54,48L58.5,60M51.3,55.4H56.7", 3.2],
  ["M70.5,50.2C69.5,48.6 67.9,48 66.4,48C64,48 62.4,49.4 62.4,51.2C62.4,55.4 71,52.8 71,57C71,58.9 69.2,60 66.6,60C64.6,60 63,59.2 62,57.8", 3.2]];
const art = (color = "#fff") => `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">${TANK.map(([d, w]) => `<path d="${d}" stroke-width="${w}"/>`).join("")}</g>`;
const vector = (color) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
${TANK.map(([d, w]) => `    <path
        android:pathData="${d}"
        android:strokeWidth="${w}"
        android:strokeColor="${color}"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />`).join("\n")}
</vector>
`;
const iconSvg = (px, shape) => {
  const bg = shape === "round" ? `<circle cx="54" cy="54" r="36" fill="${RED}"/>` : shape === "rounded" ? `<rect x="18" y="18" width="72" height="72" rx="14" fill="${RED}"/>` : `<rect x="0" y="0" width="108" height="108" fill="${RED}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${shape === "full" ? "14 14 80 80" : "18 18 72 72"}">${bg}${art()}</svg>`;
};
await import("../www/js/i18n.js");
const I = globalThis.gasI18n;
const LANG = { "en-US": "en", "ru-RU": "ru" };
const TAGLINE = "Tank level from gauge photos, a forecast and the best time to order";
const readMeta = (lang, f) => readFileSync(join(root, `fastlane/metadata/android/${lang}/${f}.txt`), "utf8").replace(/\r\n/g, "\n").trim();
const TEXT = Object.fromEntries(Object.entries(LANG).map(([lang, l]) => [lang, {
  title: readMeta(lang, "title"), short: readMeta(lang, "short_description"), full: readMeta(lang, "full_description"),
  tagline: I.tIn(l, TAGLINE), name: I.tIn(l, "Gazgolder"),
}]));

const out = (...p) => { const f = join(root, ...p); mkdirSync(dirname(f), { recursive: true }); return f; };

async function render(B, html, w, h, transparent) {
  await B.cmd("Emulation.setDefaultBackgroundColorOverride", transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
  await B.cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await B.goto("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><html><body style="margin:0;background:transparent">${html}</body></html>`));
  return B.screenshot({ x: 0, y: 0, width: w, height: h });
}

async function icons(B) {
  writeFileSync(out("android/app/src/main/res/drawable/ic_launcher_fg.xml"), vector("#FFFFFFFF"));
  writeFileSync(out("android/app/src/main/res/drawable/ic_launcher_mono.xml"), vector("#FF000000"));
  const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [d, px] of Object.entries(sizes)) {
    writeFileSync(out(`android/app/src/main/res/mipmap-${d}/ic_launcher.png`), await render(B, iconSvg(px, "rounded"), px, px, true));
    writeFileSync(out(`android/app/src/main/res/mipmap-${d}/ic_launcher_round.png`), await render(B, iconSvg(px, "round"), px, px, true));
  }
  const play = await render(B, iconSvg(512, "full"), 512, 512, false);
  for (const lang of Object.keys(TEXT)) writeFileSync(out(`fastlane/metadata/android/${lang}/images/icon.png`), play);
  for (const [lang, T] of Object.entries(TEXT)) {
    const name = T.name;
    const html = `<div style="width:1024px;height:500px;background:${RED};display:flex;align-items:center;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#fff">
      <svg width="360" height="360" viewBox="18 18 72 72" style="margin-left:56px;flex:none">${art()}</svg>
      <div style="margin-left:24px;margin-right:56px"><div style="font-size:84px;font-weight:700;letter-spacing:-1px">${name}</div>
      <div style="font-size:30px;line-height:1.3;opacity:.92;margin-top:12px">${T.tagline}</div></div></div>`;
    writeFileSync(out(`fastlane/metadata/android/${lang}/images/featureGraphic.png`), await render(B, html, 1024, 500, false));
  }
}

const BAR = 24, NAV = 20;
const phoneChrome = `
  const st = document.createElement("style");
  st.textContent = \`:root { --font-body: Roboto, sans-serif; --font-display: "Roboto Condensed", Roboto, sans-serif; --safe-area-inset-top: ${BAR}px; --safe-area-inset-bottom: ${NAV}px; }
    #ph-bar, #ph-nav { position: fixed; left: 0; right: 0; z-index: 99999; pointer-events: none; color: #1b1f22; }
    #ph-bar { top: 0; height: ${BAR}px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px 0 16px; font: 500 13px/1 Roboto, sans-serif; letter-spacing: .02em; }
    #ph-bar svg { display: block; } #ph-bar .ic { display: flex; gap: 6px; align-items: center; }
    #ph-nav { bottom: 0; height: ${NAV}px; display: flex; align-items: center; justify-content: center; }
    #ph-nav i { width: 108px; height: 4px; border-radius: 2px; background: currentColor; opacity: .75; }
    html[data-theme="dark"] #ph-bar, html[data-theme="dark"] #ph-nav { color: #eef1f3; }\`;
  document.head.append(st);
  const bar = document.createElement("div"); bar.id = "ph-bar";
  bar.innerHTML = '<span>12:30</span><span class="ic">'
    + '<svg width="16" height="12" viewBox="0 0 16 12"><path fill="currentColor" d="M8 12 0 3.4A11.5 11.5 0 0 1 16 3.4z"/></svg>'
    + '<svg width="13" height="13" viewBox="0 0 13 13"><path fill="currentColor" d="M13 0v13H0z"/></svg>'
    + '<svg width="8" height="14" viewBox="0 0 8 14"><rect x="2.5" y="0" width="3" height="1.5" fill="currentColor"/><rect x=".75" y="1.5" width="6.5" height="11.75" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="2" y="5" width="4" height="7" fill="currentColor"/></svg></span>';
  const nav = document.createElement("div"); nav.id = "ph-nav"; nav.innerHTML = "<i></i>";
  document.body.append(bar, nav);
  await document.fonts.ready;`;

async function screenshots(srv, lang) {
  const B = await launch({ width: 360, height: 640, scale: 3 });
  try {
    await B.cmd("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
    await B.cmd("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await B.cmd("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36" });
    await B.goto(`${srv.url}/store-${lang}.html?lang=${LANG[lang]}`);
    await B.eval(`
      for (let i = 0; i < 200 && !(typeof state !== "undefined" && state.readings.length > 50 && document.getElementById("m-sum").textContent); i++) await new Promise((r) => setTimeout(r, 50));
      const s = document.createElement("style"); s.textContent = ".m-demo{display:none!important}"; document.head.append(s);
      ${phoneChrome}
      await new Promise((r) => setTimeout(r, 400));`);
    const shots = [
      ["light", 'gasShell.show("home")'],
      ["light", 'gasShell.show("log")'],
      ["light", 'gasShell.show("stats")'],
      ["light", 'gasShell.show("stats"); const el = document.querySelector(\'section[data-panel="level"]\'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64 - ' + BAR + ')'],
      ["light", 'gasShell.show("more"); gasShell.open("suppliers"); document.querySelector(\'[data-sup="gs"]\').click()'],
      ["light", 'gasShell.show("home"); gasShell.open("settings")'],
      ["dark", 'gasShell.show("home")'],
    ];
    let n = 0;
    for (const [theme, js] of shots) {
      await B.eval(`
        document.querySelector('[data-theme-set="${theme}"]').click();
        ${js};
        await new Promise((r) => setTimeout(r, 400));`);
      writeFileSync(out(`fastlane/metadata/android/${lang}/images/phoneScreenshots/${++n}.png`), await B.screenshot());
    }
  } finally { await B.close(); }
}

async function storePage(lang) {
  const demo = await demoFiles({ end: Date.now() - 2 * 864e5, suppliers: true, lang: LANG[lang] });
  const b64 = Object.fromEntries(Object.entries(demo).map(([k, v]) => [k, Buffer.from(v).toString("base64")]));
  return readFileSync(join(root, "www/index.html"), "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "").replace("</head>",
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Roboto+Condensed:wght@500;600;700&display=block"></head>').replace('<script src="js/mobile.js"></script>',
    `<script src="/__test/fake-cloud.js"></script><script src="/__test/fake-capacitor.js"></script>
<script>for (const [k, v] of Object.entries(${JSON.stringify(b64)})) __cap.put("/fake/data/data/" + (k === "suppliers.json" ? "" : "default/") + k, Uint8Array.from(atob(v), (c) => c.charCodeAt(0)));</script>
<script src="js/mobile.js"></script>`);
}
const srv = await serve({ extra: {
  ...Object.fromEntries(await Promise.all(Object.keys(LANG).map(async (lang) => [`/store-${lang}.html`, await storePage(lang)]))),
  "/__test/fake-cloud.js": readFileSync(join(root, "test/fixtures/fake-cloud.js")),
  "/__test/fake-capacitor.js": readFileSync(join(root, "test/fixtures/fake-capacitor.js")),
} });
try {
  const B = await launch({ width: 1100, height: 1100 });
  try { await icons(B); } finally { await B.close(); }
  for (const lang of Object.keys(TEXT)) {
    const T = TEXT[lang];
    if (T.title.length > 30 || T.short.length > 80 || T.full.length > 4000) throw new Error(`store text too long for ${lang}`);
    await screenshots(srv, lang);
  }
  console.log("store assets written to fastlane/metadata/android/ and launcher icons to android/app/src/main/res/");
} finally { srv.close(); }
