import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.localStorage = { store: { "gas-lang": "ru" }, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = String(v); } };
await import("../www/js/i18n.js");
const I = globalThis.gasI18n;

test("language comes from storage", () => {
  assert.equal(I.lang, "ru");
  assert.equal(I.chosen, true);
  assert.equal(I.locale, "ru-RU");
});

test("only a Russian system language gives Russian, anything else English", () => {
  assert.equal(I.fromTag("ru-RU"), "ru");
  assert.equal(I.fromTag("ru"), "ru");
  assert.equal(I.fromTag("RU_ru"), "ru");
  assert.equal(I.fromTag("uk-UA"), "en");
  assert.equal(I.fromTag("be"), "en");
  assert.equal(I.fromTag("de-DE"), "en");
  assert.equal(I.fromTag("rus"), "en");
  assert.equal(I.fromTag(""), "en");
  assert.equal(I.fromTag(undefined), "en");
  assert.equal(typeof I.systemLang(), "string");
});

test("exact phrases, parameters and context", () => {
  assert.equal(I.t("Save"), "Сохранить");
  assert.equal(I.t("Use {v}%", { v: 42 }), "Подставить 42%");
  assert.equal(I.t("Unknown text {x}", { x: 1 }), "Unknown text 1");
  assert.equal(I.t("Share"), "Поделиться");
  assert.equal(I.t("Share", null, "access"), "Открыть доступ");
  assert.equal(I.t("Share", null, "nope"), "Поделиться");
});

test("phrases inside composed text, with word boundaries", () => {
  assert.equal(I.tr("in 12 days"), "через 12 дн.");
  assert.equal(I.tr("  Minimum 20%  "), "  Минимум 20%  ");
  assert.equal(I.tr("2 990 L"), "2 990 л");
  assert.equal(I.tr("hot water only"), "только ГВС");
  assert.equal(I.tr("Cottage"), "Cottage");
  assert.equal(I.tr("в галерею, в папку «Gazgolder»"), "в галерею, в папку «Gazgolder»");
});

test("plurals, months and other languages", () => {
  assert.deepEqual([1, 2, 5, 11, 21, 22, 25, 1.5].map((n) => I.plural(n, "day", "days")), ["день", "дня", "дней", "дней", "день", "дня", "дней", "дня"]);
  assert.equal(I.plural(3, "unknown", "unknowns"), "unknowns");
  assert.equal(I.month(0), "январь");
  assert.equal(I.month(5, "gen"), "июня");
  assert.equal(I.tIn("en", "Save {n}", { n: 1 }), "Save 1");
  assert.equal(I.tIn("ru", "Save"), "Сохранить");
  assert.equal(I.tIn("ru", "Unknown"), "Unknown");
  assert.equal(I.langName("en"), "Английский");
  assert.equal(I.langName("ru", "en"), "Russian");
  assert.equal(I.langName("xx"), "xx");
  assert.equal(I.NAMES.ru, "Русский");
});

test("numbers and dates use the Russian locale", () => {
  assert.match((4600).toLocaleString("en-US"), /^4\s600$/);
  assert.match(new Date(2027, 4, 27).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }), /27 мая 2027/);
  assert.match(new Date(2027, 4, 27, 9, 5).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }), /09:05/);
  assert.match(new Date(2027, 4, 27, 9, 5).toLocaleString("de-DE"), /27\.5\.2027/);
});
