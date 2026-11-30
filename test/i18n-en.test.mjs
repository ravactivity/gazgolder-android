import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.localStorage = { getItem: () => null, setItem() {} };
Object.defineProperty(globalThis, "navigator", { value: { language: "uk-UA" }, configurable: true });
await import("../www/js/i18n.js");
const I = globalThis.gasI18n;

test("an unknown system language falls back to English, which is the source language", () => {
  assert.equal(I.lang, "en");
  assert.equal(I.chosen, false);
  assert.equal(I.locale, "en-US");
  assert.equal(I.t("Save"), "Save");
  assert.equal(I.t("Use {v}%", { v: 42 }), "Use 42%");
  assert.equal(I.t("Share", null, "access"), "Share");
  assert.equal(I.tr("Save"), "Save");
  assert.equal(I.plural(1, "day", "days"), "day");
  assert.equal(I.plural(2, "day", "days"), "days");
  assert.equal(I.month(5, "gen"), "June");
  assert.equal(I.langName("ru"), "Russian");
  assert.equal((4600).toLocaleString("en-US"), "4,600");
});
