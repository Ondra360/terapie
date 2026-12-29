// Srozumitelný seznam toho, čím se stránka v editoru liší od webu.
import { KOSTKY } from "./kostky.js";
import { CASTI, NAZVY_POLI, seznam } from "./obsah.js";

const SOUBORY = { uvod: "Úvod", rozcestnik: "Rozcestník", omne: "O mně", web: "Celý web" };
const VZHLED = ["styl", "barva", "zarovnani", "sirka", "vyska", "tiles", "vzhled", "druh"];

const jeObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const stejne = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const zkrat = (text) => {
  const cisty = String(text).replace(/\s+/g, " ").trim();
  return cisty.length > 90 ? `${cisty.slice(0, 88)}…` : cisty;
};

// První text uvnitř položky, podle kterého ji člověk pozná
function ukazka(x) {
  if (typeof x === "string") return x;
  if (Array.isArray(x)) return x.map(ukazka).find(Boolean) ?? "";
  if (!jeObjekt(x)) return "";
  const { title, label, text, nazev, polozky, bloky, sloupce, radky } = x;
  return [title, label, text, nazev, polozky, radky, bloky, sloupce].map(ukazka).find(Boolean) ?? "";
}

// Vrátí [{ kde, co, pred?, po? }]. Texty pred/po chybí u změn, které se slovy popsat nedají (barva, pořadí).
export function zmeny(puvodni, nova) {
  const vysledek = [];
  const nazevCasti = (id) => (nova.stranka.vlastni[id] ?? puvodni.stranka.vlastni[id])?.title || CASTI[id]?.nazev || id;
  const pridej = (kde, co, texty = {}) => {
    const zaznam = { kde, co, ...texty };
    if (!vysledek.some((z) => stejne(z, zaznam))) vysledek.push(zaznam);
  };

  function druhPolozky(cesta, polozka) {
    if (jeObjekt(polozka) && polozka.druh in KOSTKY) return KOSTKY[polozka.druh].nazev;
    return seznam(cesta)?.nazev ?? "Položka";
  }

  function projdiSeznam(kde, cesta, a, b) {
    // Stejný začátek a konec přeskočí, aby přidání jedné položky nevypadalo jako přepsání všech za ní
    let od = 0;
    while (od < Math.min(a.length, b.length) && stejne(a[od], b[od])) od++;
    let konec = 0;
    while (konec < Math.min(a.length, b.length) - od && stejne(a.at(-1 - konec), b.at(-1 - konec))) konec++;
    const [stare, nove] = [a, b].map((x) => x.slice(od, x.length - konec));
    if (stare.length === nove.length && nove.every((x) => stare.some((y) => stejne(x, y)))) return pridej(kde, "Jiné pořadí");
    for (let i = 0; i < Math.max(stare.length, nove.length); i++) {
      if (i >= stare.length) pridej(kde, `Přidáno: ${druhPolozky(cesta, nove[i])}`, { po: zkrat(ukazka(nove[i])) });
      else if (i >= nove.length) pridej(kde, `Smazáno: ${druhPolozky(cesta, stare[i])}`, { pred: zkrat(ukazka(stare[i])) });
      else projdi(kde, `${cesta}.${od + i}`, stare[i], nove[i]);
    }
  }

  function projdi(kde, cesta, a, b) {
    if (stejne(a, b)) return;
    const klic = cesta.split(".").at(-1);
    if (VZHLED.includes(klic)) return pridej(kde, "Vzhled");
    if (klic === "src") return pridej(kde, "Jiná fotka");
    if (klic === "icon") return pridej(kde, "Jiná ikonka");
    if ([a, b].every((x) => Array.isArray(x) || (x === undefined && klic === "bloky"))) return projdiSeznam(kde, cesta, a ?? [], b ?? []);
    if (jeObjekt(a ?? {}) && jeObjekt(b ?? {}) && (a ?? b) !== undefined) {
      for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) projdi(kde, `${cesta}.${k}`, a?.[k], b?.[k]);
      return;
    }
    const co = klic === "url" ? "Kam vede odkaz" : klic === "alt" ? "Popis fotky" : (NAZVY_POLI[klic] ?? (/^\d+$/.test(klic) ? seznam(cesta.replace(/\.\d+$/, ""))?.nazev : null) ?? "Text");
    pridej(kde, co, { pred: zkrat(a ?? ""), po: zkrat(b ?? "") });
  }

  const { stranka: s1, vzhled: v1, ...texty1 } = puvodni;
  const { stranka: s2, vzhled: v2, ...texty2 } = nova;
  for (const soubor of Object.keys(texty2)) {
    const { menu: m1, ...a } = texty1[soubor];
    const { menu: m2, ...b } = texty2[soubor];
    if (m2) projdi("Menu", `${soubor}.menu`, m1, m2);
    projdi(SOUBORY[soubor] ?? nazevCasti(soubor), soubor, a, b);
  }
  for (const id of new Set([...Object.keys(s1.vlastni), ...Object.keys(s2.vlastni)])) {
    if (!s1.vlastni[id]) pridej(nazevCasti(id), "Nová část stránky", { po: zkrat(ukazka(s2.vlastni[id].cards ?? s2.vlastni[id].text)) });
    else if (!s2.vlastni[id]) pridej(nazevCasti(id), "Smazaná část stránky");
    else projdi(nazevCasti(id), `stranka.vlastni.${id}`, s1.vlastni[id], s2.vlastni[id]);
  }
  for (const id of new Set([...Object.keys(s1.mista ?? {}), ...Object.keys(s2.mista ?? {})])) {
    const cast = Object.keys(CASTI).filter((c) => id === c || id.startsWith(`${c}-`)).sort((x, y) => y.length - x.length)[0];
    projdi(nazevCasti(cast ?? id), `stranka.mista.${id}`, s1.mista?.[id], s2.mista?.[id]);
  }
  for (const id of s2.poradi) {
    const [byla, je] = [s1, s2].map((s) => s.skryte.includes(id));
    if (byla !== je) pridej(nazevCasti(id), je ? "Skrytá část" : "Znovu ukázaná část");
  }
  const spolecne = ([x, y]) => x.poradi.filter((id) => y.poradi.includes(id));
  if (!stejne(spolecne([s1, s2]), spolecne([s2, s1]))) pridej("Celá stránka", "Jiné pořadí částí");
  if (!stejne(v1, v2)) pridej("Celá stránka", "Vzhled: barvy, písmo nebo velikosti");
  return vysledek;
}
