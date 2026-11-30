import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { findChrome, launch, serve } from "../scripts/cdp.mjs";
import { demoFiles } from "../scripts/demo-data.mjs";

const skip = !findChrome() || typeof WebSocket === "undefined" ? "needs Chrome or Edge (set CHROME_PATH)" : false;
let srv, B;

before(async () => {
  if (skip) return;
  srv = await serve({ demo: await demoFiles() });
  B = await launch();
});
after(async () => { if (B) await B.close(); if (srv) srv.close(); });

const loaded = (extra = "") => B.eval(`
  for (let i = 0; i < 100; i++) { if (typeof state !== "undefined" && state.readings && state.readings.length && document.getElementById("m-sum").textContent) break; await new Promise((r) => setTimeout(r, 100)); }
  ${extra}`);
const open = async (q) => { await B.goto(`${srv.url}/index.html?${q}`); await loaded(); B.errors.length = 0; };

test("English UI with demo data: the App panel and its settings", { skip }, async () => {
  await B.goto(`${srv.url}/index.html?lang=en&demo`);
  const r = await loaded(`
    const $ = (id) => document.getElementById(id);
    const panel = document.querySelector('section[data-panel="phone"]');
    return {
      cards: [...panel.querySelectorAll(".m-card h3")].map((h) => h.textContent),
      sum: $("m-sum").textContent,
      syncDisabled: $("m-sync").disabled,
      onlyApp: panel.textContent.includes("only in the phone app"),
      archDisabled: $("m-arch").disabled,
      photoDays: $("m-photo-days").value, repeat: $("m-repeat-days").value, service: $("m-service-days").value,
      where: $("m-arch-where").value, gallery: $("m-gallery").value, tanks: $("m-shr-tanks").value, lang: $("m-lang").value,
      receipt: !!$("m-rf-receipt"), camera: !!$("m-camera"),
      readings: state.readings.length, refuels: state.refuels.length,
      demoWarn: !!document.querySelector(".m-demo"),
    };`);
  assert.deepEqual(r.cards, ["Language and theme", "Camera and recognition", "Reminders", "Widget", "Archive", "Storage", "Share", "Load archive"]);
  assert.match(r.sum, /^Main: \d+%$/);
  assert.equal(r.syncDisabled, true);
  assert.equal(r.onlyApp, true);
  assert.equal(r.archDisabled, true);
  assert.equal(r.photoDays, "14");
  assert.equal(r.repeat, "3");
  assert.equal(r.service, "7");
  assert.deepEqual([r.where, r.gallery, r.tanks, r.lang], ["default", "camera", "current", "en"]);
  assert.equal(r.receipt, false);
  assert.equal(r.camera, true);
  assert.ok(r.readings > 50 && r.refuels > 2, JSON.stringify(r));
  assert.equal(r.demoWarn, true);
  assert.deepEqual(B.errors, []);
});

test("settings are kept, the theme switches, tank switching updates the summary", { skip }, async () => {
  await open("lang=en&demo");
  const r = await B.eval(`
    const $ = (id) => document.getElementById(id);
    $("m-repeat-days").value = "5"; $("m-repeat-days").dispatchEvent(new Event("change"));
    $("m-photo-days").value = "500"; $("m-photo-days").dispatchEvent(new Event("change"));
    $("m-autorecog").checked = false; $("m-autorecog").dispatchEvent(new Event("change"));
    $("m-theme").value = "dark"; $("m-theme").dispatchEvent(new Event("change", { bubbles: true }));
    const saved = JSON.parse(localStorage.getItem("gas-mobile"));
    const theme = document.documentElement.dataset.theme;
    $("m-theme").value = "system"; $("m-theme").dispatchEvent(new Event("change", { bubbles: true }));
    return { saved, theme, after: document.documentElement.dataset.theme || "", photo: $("m-photo-days").value };`);
  assert.equal(r.saved.rem.refuel.days, 5);
  assert.equal(r.saved.rem.photo.days, 14);
  assert.equal(r.photo, "14");
  assert.equal(r.saved.autoRecog, false);
  assert.equal(r.theme, "dark");
  assert.equal(r.after, "");
  assert.deepEqual(B.errors, []);
});

test("Russian UI: no English left outside user data", { skip }, async () => {
  await open("lang=ru&demo");
  const r = await B.eval(`
    const OK = /^(Google|Telegram|WhatsApp|E-mail|Android|GAS|Gazgolder|EXIF|SRG|Wi-Fi|JPEG|PNG|ID|img|zip|jpg|png|t\\.me|profiles|deleted|Chrome|WebView|DCIM|Camera|Pictures|Documents|OK|C)$/;
    const latin = (s) => (s.match(/[A-Za-z][A-Za-z.-]*/g) || []).filter((w) => !OK.test(w));
    const panel = document.querySelector('section[data-panel="phone"]');
    const walk = (root) => { const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) {
      const p = n.parentElement; if (!p || p.closest(".note, .ms, [data-noi18n], script, style, #ed-file, #pf-sel, textarea, .pp-v, td, code")) continue;
      if (latin(n.nodeValue).length) out.push(n.nodeValue.trim()); } return out; };
    return { app: walk(panel), headings: [...document.querySelectorAll("h2, h3, button, label .label")].filter((e) => !e.closest("[data-noi18n], .ms")).map((e) => [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join("")).filter((s) => latin(s).length), sum: document.getElementById("m-sum").textContent, lang: document.documentElement.lang };`);
  assert.deepEqual(r.app, []);
  assert.deepEqual(r.headings.filter((s) => !/English/.test(s)), []);
  assert.match(r.sum, /^\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0439: \d+%$/);
  assert.equal(r.lang, "ru");
  assert.deepEqual(B.errors, []);
});

test("first launch asks for the language and theme", { skip }, async () => {
  await B.goto(`${srv.url}/index.html?demo`);
  await B.eval("localStorage.clear();");
  await B.goto(`${srv.url}/index.html?demo`);
  const r = await loaded(`
    await new Promise((r) => setTimeout(r, 300));
    const d = document.getElementById("m-welcome");
    const was = d && d.open;
    const offered = document.querySelector('#m-welcome [aria-pressed="true"][data-lang-set]').dataset.langSet;
    document.querySelector('#m-welcome [data-lang-set="ru"]').click();
    document.getElementById("m-welcome-ok").click();
    return { was, offered, sys: /^ru/i.test(navigator.language) ? "ru" : "en", now: d.open, lang: localStorage.getItem("gas-lang") };`);
  assert.equal(r.was, true);
  assert.equal(r.offered, r.sys);
  assert.equal(r.now, false);
  assert.equal(r.lang, "ru");
});

test("helper modules are loaded on the page", { skip }, async () => {
  await open("lang=en&demo");
  const r = await B.eval(`return { link: gasLink.parse("gazgolder://refuel"), rem: typeof gasReminders.plan, rc: gasReceipt.parseReceipt(["100 L x 40", "4000"]).total, smp: typeof gasSamples.createStore, sync: typeof gasSync.createSync };`);
  assert.deepEqual(r, { link: "refuel", rem: "function", rc: 4000, smp: "function", sync: "function" });
});
