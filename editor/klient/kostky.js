// Nabídka kostek, které jde vložit na stránku. Jak vypadají na webu, popisuje lib/kostky.js.
import { rozdelKostku } from "./lib/texty.js";

const text = (t = "Klikni sem a napiš text.") => ({ druh: "text", text: t });
const nadpis = (t = "Nový nadpis") => ({ druh: "nadpis", text: t });
const stitky = (...polozky) => ({ druh: "stitky", polozky });
const tlacitko = (label = "Napsat mi", styl = "plne") => ({ druh: "tlacitko", styl, label, url: "#kontakt" });
const ramecek = (bloky = [], dalsi) => ({ druh: "ramecek", styl: "ram", bloky, ...dalsi });
const rozbal = (title = "Klikni a rozbal", bloky = [text("Text, který se ukáže po rozbalení.")]) => ({ druh: "rozbal", title, bloky });
const sloupce = (...obsah) => ({ druh: "sloupce", sloupce: obsah.map((bloky) => ({ bloky })) });
const udaje = (...radky) => ({ druh: "udaje", radky: radky.map(([nazev, hodnota]) => ({ nazev, hodnota })) });
const fotka = () => ({ druh: "fotka", styl: "zaoblena", src: "", alt: "", popisek: "", sirka: 100 });

export const KOSTKY = {
  text: { nazev: "Text", nova: () => text() },
  nadpis: { nazev: "Nadpis", nova: () => nadpis() },
  stitky: { nazev: "Štítky", nova: () => stitky("Štítek", "Další štítek") },
  odkaz: { nazev: "Odkaz", nova: () => tlacitko("Zjistit víc", "odkaz") },
  tlacitko: { nazev: "Tlačítko", nova: () => tlacitko() },
  fotka: { nazev: "Fotka", nova: fotka },
  ramecek: { nazev: "Rámeček", nova: () => ramecek([text()]) },
  rozbal: { nazev: "Rozbalovací", nova: () => rozbal() },
  sloupce: { nazev: "Sloupce", nova: () => sloupce([text("Levý sloupec.")], [text("Pravý sloupec.")]) },
  udaje: { nazev: "Údaje", nova: () => udaje(["Délka", "50 minut"], ["Cena", "1 300 Kč"]) },
  citat: { nazev: "Citát", nova: () => ({ druh: "citat", text: "Sem napiš citát.", autor: "" }) },
  cara: { nazev: "Čára", nova: () => ({ druh: "cara" }) },
  mezera: { nazev: "Mezera", nova: () => ({ druh: "mezera", vyska: 40 }) },
};

const box = (n) => [ramecek([nadpis(`Box ${n}`), text("Krátký text.")])];

// Hotové sestavy z více kostek
export const SESTAVY = [
  { nazev: "Tři boxy vedle sebe", ikona: "triBoxy", nova: () => [sloupce(box(1), box(2), box(3))] },
  { nazev: "Box se štítky a odkazem", ikona: "ramecek", nova: () => [ramecek([stitky("Pro dospělé", "2 hodiny"), nadpis(), text(), tlacitko("Zjistit víc", "odkaz")])] },
  { nazev: "Časté otázky", ikona: "rozbal", nova: () => ["První otázka?", "Druhá otázka?", "Třetí otázka?"].map((otazka) => rozbal(otazka, [text("Sem napiš odpověď.")])) },
  { nazev: "Fotka vedle textu", ikona: "fotkaText", nova: () => [sloupce([fotka()], [nadpis(), text(), tlacitko()])] },
  { nazev: "Výrazná výzva", ikona: "tlacitko", nova: () => [ramecek([nadpis("Chceš si popovídat?"), text("Napiš mi a domluvíme se."), tlacitko()], { styl: "plny", zarovnani: "center" })] },
  { nazev: "Ceník", ikona: "udaje", nova: () => [ramecek([nadpis("Ceník"), udaje(["Individuální terapie", "1 300 Kč"], ["Konzultace pro rodiče", "1 500 Kč"])])] },
];

// Uvnitř zavřené karty workshopu se klikáním rozbaluje, proto tam nejsou tlačítka ani rámečky.
const V_ZAVRENE_KARTE = ["text", "nadpis", "stitky", "fotka", "udaje", "cara", "mezera"];

const druhy = (kostka) => [kostka.druh, ...[...(kostka.bloky ?? []), ...(kostka.sloupce ?? []).flatMap((s) => s.bloky)].flatMap(druhy)];

export function smiSem(cestaSeznamu, kostky) {
  const vsechny = kostky.flatMap(druhy);
  if (cestaSeznamu.includes(".uvod.bloky")) return vsechny.every((d) => V_ZAVRENE_KARTE.includes(d));
  // Sloupce ve sloupcích by byly tak úzké, že by se nedaly číst
  return !(/\.sloupce\.\d+\.bloky/.test(cestaSeznamu) && vsechny.includes("sloupce"));
}

// Nejbližší kostka, ve které text nebo položka leží: "….bloky.2.polozky.0" → "….bloky.2"
export const kostkaOkolo = (cesta) => (/\.bloky\.\d+$/.test(cesta) ? cesta : rozdelKostku(cesta)[0]);
