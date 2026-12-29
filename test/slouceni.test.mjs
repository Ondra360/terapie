import assert from "node:assert/strict";
import { test } from "node:test";
import { sluc, stejne } from "../lib/slouceni.js";
import { doSouboru, zeSouboru } from "../lib/soubory.js";

const zaklad = { uvod: { title: "Terapie", text: "Ahoj" }, menu: [{ label: "Děti" }, { label: "Cena" }] };

test("spojí změny z editoru a z webu", () => {
  const moje = { uvod: { title: "Nový nadpis", text: "Ahoj" }, menu: [{ label: "Pro děti" }, { label: "Cena" }] };
  const naWebu = { uvod: { title: "Terapie", text: "Dobrý den" }, menu: [{ label: "Děti" }, { label: "Ceník" }] };
  assert.deepEqual(sluc(zaklad, moje, naWebu), { uvod: { title: "Nový nadpis", text: "Dobrý den" }, menu: [{ label: "Pro děti" }, { label: "Ceník" }] });
});

test("když obě strany změní totéž, platí editor", () => {
  assert.equal(sluc("a", "b", "c"), "b");
});

test("co editor smazal, zůstane smazané", () => {
  assert.deepEqual(sluc({ a: 1, b: 2 }, { a: 1 }, { a: 3, b: 2 }), { a: 3 });
});

test("na pořadí klíčů nezáleží, na hodnotách ano", () => {
  assert.ok(stejne({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 }));
  assert.ok(!stejne({ a: 1 }, { a: "1" }));
  assert.ok(!stejne({ a: undefined }, { b: undefined }));
  assert.ok(!stejne([1, 2], [2, 1]));
});

test("kostky jsou v souboru jako text a zpátky se načtou stejné", () => {
  const data = { cards: [{ title: "Děti", bloky: [{ druh: "sloupce", sloupce: [{ bloky: [{ druh: "text", text: "„A“\n" }] }] }] }], bloky: [] };
  assert.equal(typeof JSON.parse(doSouboru(data)).cards[0].bloky, "string");
  assert.deepEqual(zeSouboru(doSouboru(data)), data);
  assert.deepEqual(zeSouboru('{"bloky":""}'), { bloky: [] });
});
