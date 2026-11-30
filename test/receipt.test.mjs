import { test } from "node:test";
import assert from "node:assert/strict";

await import("../www/js/receipt.js");
const { parseReceipt, findDate, numbers } = globalThis.gasReceipt;

test("a gas station style receipt: liters × price = total", () => {
  const r = parseReceipt(["\u0410\u0417\u0421 № 12 \u041e\u041e\u041e \u0413\u0410\u0417-\u0421\u0415\u0420\u0412\u0418\u0421", "\u0418\u041d\u041d 7701234567", "\u0421\u0423\u0413 (\u043f\u0440\u043e\u043f\u0430\u043d-\u0431\u0443\u0442\u0430\u043d)", "2 150,00 \u043b x 32,50", "= 69 875,00", "\u0418\u0422\u041e\u0413\u041e 69 875,00", "12.10.2026 14:31"]);
  assert.deepEqual(r, { liters: 2150, price: 32.5, total: 69875, date: "2026-10-12", sure: true });
});

test("an invoice with labels on separate lines and Latin-model OCR garbage", () => {
  const r = parseReceipt({ lines: [{ text: "Ha\u043a\u043ba\u0434\u043da\u044f Nº 418 o\u0442 03/09/2026" }, { text: "Ko\u043b-\u0432o 1800 n" }, { text: "\u0426e\u043da 28.90 py6" }, { text: "Cy\u043c\u043ca 52020.00" }, { text: "T\u0435\u043b. 8 800 555 35 35" }] });
  assert.equal(r.liters, 1800);
  assert.equal(r.price, 28.9);
  assert.equal(r.total, 52020);
  assert.equal(r.date, "2026-09-03");
  assert.equal(r.sure, true);
});

test("rounding in the total is tolerated", () => {
  const r = parseReceipt(["1234,5 \u043b", "33,33", "41146,89"]);
  assert.equal(r.liters, 1234.5);
  assert.equal(r.price, 33.33);
  assert.equal(r.total, 41146.89);
});

test("without a consistent triple, keywords give the total and liters, the price is derived", () => {
  const r = parseReceipt(["\u041e\u0442\u043f\u0443\u0449\u0435\u043d\u043e 2000 \u043b", "\u0418\u0422\u041e\u0413\u041e 61000"]);
  assert.equal(r.liters, 2000);
  assert.equal(r.total, 61000);
  assert.equal(r.price, 30.5);
  assert.equal(r.sure, false);
});

test("nothing useful: empty result, no exception", () => {
  assert.deepEqual(parseReceipt({ lines: [] }), { liters: null, price: null, total: null, date: "", sure: false });
  assert.deepEqual(parseReceipt(null), { liters: null, price: null, total: null, date: "", sure: false });
  assert.equal(parseReceipt(["\u0421\u043f\u0430\u0441\u0438\u0431\u043e \u0437\u0430 \u043f\u043e\u043a\u0443\u043f\u043a\u0443!"]).total, null);
});

test("dates: dd.mm.yyyy, dd/mm/yy, invalid dates skipped", () => {
  assert.equal(findDate(["31.02.2026", "01/03/26"]), "2026-03-01");
  assert.equal(findDate(["\u043d\u0435\u0442 \u0434\u0430\u0442\u044b"]), "");
  assert.equal(findDate(["12.13.2026"]), "");
});

test("numbers: thousands separators, decimal comma, O misread as 0, parts of dates and times skipped", () => {
  assert.deepEqual(numbers(["69 875,00 \u0438 1O5,5"]).map((n) => n.v), [69875, 105.5]);
  assert.deepEqual(numbers(["12.10.2026 14:31"]).map((n) => n.v), []);
});
