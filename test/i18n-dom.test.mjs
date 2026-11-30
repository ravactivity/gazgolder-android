import { test } from "node:test";
import assert from "node:assert/strict";

class Node {
  constructor(type, tag, attrs = {}, text = "") {
    this.nodeType = type; this.tagName = tag; this.attrs = { ...attrs }; this.childNodes = []; this.parentElement = null; this._text = text;
  }
  get nodeValue() { return this._text; }
  set nodeValue(v) { this._text = v; observer && observer.queue({ type: "characterData", target: this }); }
  append(...kids) { for (const k of kids) { k.parentElement = this; this.childNodes.push(k); observer && observer.queue({ type: "childList", addedNodes: [k] }); } return this; }
  get dataset() { return Object.fromEntries(Object.entries(this.attrs).filter(([k]) => k.startsWith("data-")).map(([k, v]) => [k.slice(5).replace(/-(\w)/g, (x, c) => c.toUpperCase()), v])); }
  hasAttribute(a) { return a in this.attrs; }
  getAttribute(a) { return this.attrs[a]; }
  setAttribute(a, v) { this.attrs[a] = v; }
  matches(sel) {
    return sel.split(",").map((s) => s.trim()).some((s) => {
      if (s.startsWith(".")) return (this.attrs.class || "").split(" ").includes(s.slice(1));
      if (s.startsWith("#")) return this.attrs.id === s.slice(1);
      if (s.startsWith("[")) return s.slice(1, -1) in this.attrs;
      return this.tagName === s.toUpperCase();
    });
  }
  closest(sel) { let n = this; while (n) { if (n.nodeType === 1 && n.matches(sel)) return n; n = n.parentElement; } return null; }
}
const el = (tag, attrs, ...kids) => new Node(1, tag.toUpperCase(), attrs).append(...kids);
const tx = (s) => new Node(3, undefined, {}, s);

let observer = null;
class FakeObserver {
  constructor(cb) { this.cb = cb; this.pending = []; this.on = false; observer = this; }
  observe() { this.on = true; }
  disconnect() { this.on = false; }
  queue(m) { if (this.on) this.pending.push(m); }
  flush() { const m = this.pending; this.pending = []; if (m.length) this.cb(m); }
}

const said = [];
const html = el("html", {});
globalThis.document = { documentElement: html };
globalThis.MutationObserver = FakeObserver;
globalThis.window = globalThis;
globalThis.alert = (m) => said.push(["alert", m]);
globalThis.confirm = (m) => { said.push(["confirm", m]); return true; };
globalThis.prompt = (m, d) => { said.push(["prompt", m, d]); return d; };
globalThis.localStorage = { getItem: () => "ru", setItem() {} };

const body = el("body", {},
  el("h2", {}, tx("Save")),
  el("div", { class: "note" }, tx("Save")),
  el("div", { "data-noi18n": "" }, tx("Save")),
  el("select", { id: "pf-sel" }, el("option", {}, tx("Main")), el("option", {}, tx("Main house"))),
  el("textarea", { placeholder: "Note" }, tx("Save")),
  el("input", { placeholder: "Note", title: "Save" }),
  el("button", { title: "Delete", "aria-label": "Delete" }, tx("Delete")),
  el("script", {}, tx("Save")),
  el("span", { class: "ms" }, tx("delete")),
  el("option", { "data-ctx": "unit" }, tx("day")),
  el("button", { "data-ctx": "f", "aria-label": "Make current" }, tx("Make current")),
);
html.append(body);
await import("../www/js/i18n.js");
const I = globalThis.gasI18n;

test("the page is translated on start, skipping notes, scripts, icons and marked blocks", () => {
  assert.equal(html.lang, "ru");
  const [h2, note, keep, sel, ta, input, button, script, icon, unit, cur] = body.childNodes;
  assert.equal(h2.childNodes[0].nodeValue, "Сохранить");
  assert.equal(note.childNodes[0].nodeValue, "Save");
  assert.equal(keep.childNodes[0].nodeValue, "Save");
  assert.equal(sel.childNodes[0].childNodes[0].nodeValue, "Основной");
  assert.equal(sel.childNodes[1].childNodes[0].nodeValue, "Main house");
  assert.equal(ta.childNodes[0].nodeValue, "Save");
  assert.equal(ta.getAttribute("placeholder"), "Примечание");
  assert.equal(input.getAttribute("title"), "Сохранить");
  assert.equal(button.getAttribute("aria-label"), "Удалить");
  assert.equal(button.childNodes[0].nodeValue, "Удалить");
  assert.equal(script.childNodes[0].nodeValue, "Save");
  assert.equal(icon.childNodes[0].nodeValue, "delete");
  assert.equal(unit.childNodes[0].nodeValue, "день");
  assert.equal(cur.childNodes[0].nodeValue, "Сделать текущей");
  assert.equal(cur.getAttribute("aria-label"), "Сделать текущей");
});

test("nodes added or changed later are translated by the observer", () => {
  const p = el("p", {});
  body.append(p);
  p.append(tx("Delete"));
  observer.flush();
  assert.equal(p.childNodes[0].nodeValue, "Удалить");
  p.childNodes[0].nodeValue = "Saved";
  observer.flush();
  assert.equal(p.childNodes[0].nodeValue, "Сохранено");
  p.setAttribute("title", "Delete");
  observer.queue({ type: "attributes", target: p });
  observer.flush();
  assert.equal(p.getAttribute("title"), "Удалить");
  const orphan = tx("Save");
  observer.queue({ type: "characterData", target: orphan });
  observer.flush();
  assert.equal(orphan.nodeValue, "Save");
});

test("alert, confirm and prompt messages are translated line by line", () => {
  alert("Save\nDelete");
  assert.equal(confirm("Delete"), true);
  assert.equal(prompt("Save", "x"), "x");
  alert(null);
  assert.deepEqual(said, [["alert", "Сохранить\nУдалить"], ["confirm", "Удалить"], ["prompt", "Сохранить", "x"], ["alert", ""]]);
});

test("translation helpers keep unknown text and user data", () => {
  assert.equal(I.tr(""), "");
  assert.equal(I.tr("Привет"), "Привет");
  assert.equal(I.tr("Save"), "Сохранить");
  assert.equal(I.tr("Save"), "Сохранить");
  I.setLang("xx");
  I.setLang("en");
  assert.equal(typeof I.systemLang(), "string");
});
