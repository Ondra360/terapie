// Obsah webu, historie změn a práce se seznamy.
import { klicVzhledu, najdi, rozdelKostku, vzhledTextu } from "./lib/texty.js";
import { KOSTKY } from "./kostky.js";

export const CASTI = {
  domu: { nazev: "Úvodní obrazovka", pevna: true },
  uvod: { nazev: "Fotka a úvodní text" },
  terapie: { nazev: "Rozcestník" },
  teens: { nazev: "Teens a mladí dospělí" },
  deti: { nazev: "Děti" },
  rodice: { nazev: "Rodiče" },
  workshopy: { nazev: "Workshopy" },
  cena: { nazev: "Cena a místo" },
  "o-mne": { nazev: "O mně" },
  kontakt: { nazev: "Kontakt" },
};

export const DRUHY = {
  text: { nazev: "Text", popis: "Nadpis a odstavce" },
  fotka: { nazev: "Text s fotkou", popis: "Fotka vedle textu" },
  karty: { nazev: "Karty", popis: "Rámečky vedle sebe" },
};

export const NAZVY_POLI = { eyebrow: "Malý nadpis", title: "Nadpis", titleItalic: "Nadpis, druhý řádek", detailTitle: "Nadpis", brand: "Jméno", brandSub: "Text pod jménem", label: "Text odkazu", icon: "Ikonka", footer: "Text v patičce", email: "E-mail", phone: "Telefon", whatsappLabel: "Text tlačítka", workshopsTitle: "Nadpis", popisek: "Popisek fotky", autor: "Autor citátu" };

const odkazNaKontakt = (label) => ({ label, url: "#kontakt" });

// Co vznikne po kliknutí na „Přidat“
const SEZNAMY = [
  [/^web\.menu$/, { nazev: "Položka menu", nova: () => odkazNaKontakt("Nová položka"), min: 1 }],
  [/^rozcestnik\.cards$/, { nazev: "Karta", nova: () => ({ icon: "✧", title: "Nová karta", text: "Krátký popis.", link: odkazNaKontakt("Zjistit víc") }) }],
  [/^teens\.topics$/, { nazev: "Téma", nova: () => "Nové téma: napiš, o co jde." }],
  [/^rodice\.points$/, { nazev: "Bod", nova: () => "Nový bod." }],
  [
    /^workshopy\.workshops$/,
    {
      nazev: "Workshop",
      nova: () => ({
        title: "Nový workshop",
        teaser: "Pro koho je a o čem bude.",
        detailTitle: "",
        lead: "Jedna věta, která workshop představí.",
        text: "Podrobný popis workshopu.",
        sections: [{ title: "Pro koho je workshop určen?", text: "- Pro první skupinu\n- Pro druhou skupinu", tiles: false }],
      }),
    },
  ],
  [/^workshopy\.workshops\.\d+\.sections$/, { nazev: "Kapitola workshopu", nova: () => ({ title: "Nový nadpis", text: "Nový text.", tiles: false }) }],
  [/^stranka\.vlastni\.[\w-]+\.cards$/, { nazev: "Karta", nova: () => ({ title: "Nová karta", text: "Text karty." }) }],
  [/\.bloky\.\d+\.polozky$/, { nazev: "Štítek", nova: () => "Štítek" }],
  [/\.bloky\.\d+\.radky$/, { nazev: "Údaj", nova: () => ({ nazev: "Údaj", hodnota: "Hodnota" }) }],
];

export const seznam = (cesta) => SEZNAMY.find(([vzor]) => vzor.test(cesta))?.[1];

export function rozdel(cestaPolozky) {
  const i = cestaPolozky.lastIndexOf(".");
  return { cestaSeznamu: cestaPolozky.slice(0, i), index: Number(cestaPolozky.slice(i + 1)) };
}

export function vytvorObsah(vychozi) {
  let data = structuredClone(vychozi);
  let ulozeno = JSON.stringify(data);
  let zpet = [];
  let vpred = [];
  let posledni = { klic: null, cas: 0 };

  // Když z místa zmizí poslední kostka, nezůstane po něm v obsahu ani stopa.
  function uklidMisto(cestaSeznamu) {
    const cesta = cestaSeznamu.split(".").slice(0, -1);
    const drzitel = najdi(data, cesta.join("."));
    if (drzitel.bloky.length || drzitel.druh === "ramecek" || drzitel.druh === "rozbal" || cesta.at(-2) === "sloupce") return;
    delete drzitel.bloky;
    while (cesta.length > 1 && !Object.keys(najdi(data, cesta.join("."))).length) {
      const klic = cesta.pop();
      delete najdi(data, cesta.join("."))[klic];
    }
  }

  // Cesta ke kostce podle ní samotné, protože se po přesunu mění
  function cestaKe(hledana, uzel = data, cesta = []) {
    if (uzel === hledana) return cesta.join(".");
    if (uzel === null || typeof uzel !== "object") return undefined;
    for (const [klic, dalsi] of Object.entries(uzel)) {
      const nalezena = cestaKe(hledana, dalsi, [...cesta, klic]);
      if (nalezena) return nalezena;
    }
    return undefined;
  }

  function seznamKostek(cesta) {
    if (!najdi(data, cesta)) nastav(cesta, []);
    return najdi(data, cesta);
  }

  const nastav = (cesta, hodnota) => {
    const klice = cesta.split(".");
    const posledniKlic = klice.pop();
    let uzel = data;
    for (const k of klice) uzel = uzel[k] ??= {};
    uzel[posledniKlic] = hodnota;
  };

  return {
    get data() {
      return data;
    },
    get neulozeno() {
      return JSON.stringify(data) !== ulozeno;
    },
    get lzeZpet() {
      return zpet.length > 0;
    },
    get lzeVpred() {
      return vpred.length > 0;
    },
    najdi: (cesta) => najdi(data, cesta),
    nastav,

    // Uloží stav pro tlačítko Zpět. Rychlé změny se stejným klíčem (psaní, tažení posuvníku) bere jako jednu.
    zapamatuj(klic) {
      const ted = Date.now();
      if (!(klic && klic === posledni.klic && ted - posledni.cas < 1500)) {
        zpet.push(JSON.stringify(data));
        if (zpet.length > 100) zpet.shift();
      }
      vpred = [];
      posledni = { klic, cas: ted };
    },
    zpet() {
      if (!zpet.length) return false;
      vpred.push(JSON.stringify(data));
      data = JSON.parse(zpet.pop());
      posledni = { klic: null, cas: 0 };
      return true;
    },
    vpred() {
      if (!vpred.length) return false;
      zpet.push(JSON.stringify(data));
      data = JSON.parse(vpred.pop());
      posledni = { klic: null, cas: 0 };
      return true;
    },
    oznacUlozene: () => (ulozeno = JSON.stringify(data)),
    // Celá jiná podoba stránky z historie
    nahrad: (nova) => (data = structuredClone(nova)),

    vlozKostky(cestaSeznamu, index, kostky) {
      seznamKostek(cestaSeznamu).splice(index, 0, ...kostky);
      return cestaKe(kostky[0]);
    },
    presunKostku(cesta, cestaCile, index) {
      const { cestaSeznamu, index: puvodni } = rozdel(cesta);
      const zdroj = najdi(data, cestaSeznamu);
      const cil = seznamKostek(cestaCile);
      const [kostka] = zdroj.splice(puvodni, 1);
      cil.splice(zdroj === cil && index > puvodni ? index - 1 : index, 0, kostka);
      uklidMisto(cestaSeznamu);
      return cestaKe(kostka);
    },
    uklidMisto,
    nazevPolozky(cesta) {
      const { cestaSeznamu } = rozdel(cesta);
      const kostka = cestaSeznamu.endsWith(".bloky") && najdi(data, cesta);
      if (!kostka) return seznam(cestaSeznamu).nazev;
      return KOSTKY[kostka.druh === "tlacitko" && kostka.styl === "odkaz" ? "odkaz" : kostka.druh].nazev;
    },

    vzhledTextu: (cesta) => vzhledTextu(data, cesta),
    nastavVzhledTextu(cesta, zmena) {
      const [cestaKostky, uvnitr] = rozdelKostku(cesta);
      const kostka = cestaKostky && najdi(data, cestaKostky);
      const vzhledy = kostka ? (kostka.vzhled ??= {}) : data.vzhled.texty;
      const klic = klicVzhledu(uvnitr ?? cesta);
      const novy = Object.fromEntries(Object.entries({ ...vzhledy[klic], ...zmena }).filter(([, h]) => h !== undefined));
      if (Object.keys(novy).length) vzhledy[klic] = novy;
      else delete vzhledy[klic];
      if (kostka && !Object.keys(vzhledy).length) delete kostka.vzhled;
    },

    nazevCasti: (id) => data.stranka.vlastni[id]?.title || CASTI[id]?.nazev || id,
    pridejCast({ druh, nazev, za, doMenu }) {
      let cislo = 1;
      while (data.stranka.vlastni[`cast-${cislo}`] || data.stranka.poradi.includes(`cast-${cislo}`)) cislo++;
      const id = `cast-${cislo}`;
      data.stranka.vlastni[id] = {
        druh,
        title: nazev,
        text: "Klikni sem a napiš text.",
        ...(druh === "fotka" && { photo: { src: "", alt: "" } }),
        ...(druh === "karty" && { cards: [1, 2].map((n) => ({ title: `Karta ${n}`, text: "Text karty." })) }),
      };
      const i = data.stranka.poradi.indexOf(za);
      const kontakt = data.stranka.poradi.indexOf("kontakt");
      data.stranka.poradi.splice(i >= 0 ? i + 1 : za === "domu" ? 0 : kontakt >= 0 ? kontakt : data.stranka.poradi.length, 0, id);
      // Poslední položka menu je zvýrazněné tlačítko, nová patří před něj.
      if (doMenu) data.web.menu.splice(Math.max(0, data.web.menu.length - 1), 0, { label: nazev, url: `#${id}` });
      return id;
    },
    smazCast(id) {
      const { stranka, vzhled, web } = data;
      stranka.poradi = stranka.poradi.filter((c) => c !== id);
      stranka.skryte = stranka.skryte.filter((c) => c !== id);
      delete stranka.vlastni[id];
      delete vzhled.pozadi[id];
      for (const druh of ["texty", "fotky"]) {
        for (const klic of Object.keys(vzhled[druh])) if (klic.startsWith(`stranka.vlastni.${id}.`)) delete vzhled[druh][klic];
      }
      const bylo = web.menu.length;
      web.menu = web.menu.filter((m) => m.url !== `#${id}`);
      return bylo !== web.menu.length;
    },
  };
}
