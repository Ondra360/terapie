import { kostkaOkolo } from "./kostky.js";
import { vytvorNabidku } from "./nabidka.js";
import { rozdel, seznam, vytvorObsah } from "./obsah.js";
import { vytvorPanely } from "./panely.js";
import { vytvorPlatno } from "./platno.js";
import { h, ikona, vyberCile } from "./prvky.js";
import { vytvorVykreslovac } from "./vykresleni.js";
import { vytvorZverejneni } from "./zverejneni.js";

const $ = (vyber) => document.querySelector(vyber);

async function volej(metoda, adresa, telo) {
  const odpoved = await fetch(adresa, { method: metoda, headers: { "X-Editor": "1" }, body: telo });
  const data = await odpoved.json().catch(() => ({}));
  if (!odpoved.ok) throw new Error(data.chyba ?? "Editor neodpovídá. Je ještě otevřené okno, ve kterém běží?");
  return data;
}

let casovac;
function oznam(text, { vratit = false } = {}) {
  const obal = $("#oznameni");
  obal.replaceChildren(text);
  if (vratit) obal.append(h("button", { type: "button", onclick: () => (app.historie("zpet"), obal.classList.remove("videt")) }, "Vrátit"));
  obal.classList.add("videt");
  clearTimeout(casovac);
  casovac = setTimeout(() => obal.classList.remove("videt"), 6000);
}

const start = await volej("GET", "/api/obsah").catch((chyba) => {
  $("#stojan").append(h("p", { class: "kde" }, chyba.message));
  throw chyba;
});

const app = {
  obsah: vytvorObsah(start.obsah),
  vykreslovac: vytvorVykreslovac(start),
  vybrano: null,
  otevrene: [], // které workshopy jsou rozbalené
  rezim: "uprava",
  aktivniZalozka: "prvek",
  verze: start.verze, // uložené podoby stránky, od nejnovější
  naWebu: start.puvodni, // stránka tak, jak je na webu
  oznam,

  /* ---------- změny ---------- */
  zmen(klic, zmena, { panel = true, vynut = true } = {}) {
    app.obsah.zapamatuj(klic);
    zmena(app.obsah.data);
    app.prekresli({ panel, vynut });
  },
  zmenVzhledTextu(cesta, zmena, moznosti) {
    const cista = { ...zmena, ...(zmena.velikost === 100 && { velikost: undefined }) };
    app.zmen(`vzhled:${cesta}:${Object.keys(zmena)}`, () => app.obsah.nastavVzhledTextu(cesta, cista), moznosti);
  },
  prekresli({ panel = true, vynut = false } = {}) {
    if (app.rezim === "uprava") app.platno.prekresli({ vynut });
    if (panel) obnovPanel();
    app.poZmene();
  },
  poZmene() {
    $("#zpet").disabled = !app.obsah.lzeZpet || app.rezim !== "uprava";
    $("#vpred").disabled = !app.obsah.lzeVpred || app.rezim !== "uprava";
    const { neulozeno } = app.obsah;
    $("#ulozit").disabled = !neulozeno;
    const jineNezWeb = JSON.stringify(app.obsah.data) !== JSON.stringify(app.naWebu);
    $("#zverejnit").disabled = !jineNezWeb;
    $("#stav").textContent = app.zverejneni.nahravaSe ? "Nahrává se na web…" : neulozeno ? "Neuložené změny" : jineNezWeb ? "Uloženo, na webu ještě ne" : "Stejné jako na webu";
  },
  historie(smer) {
    if (!app.obsah[smer]()) return;
    app.prekresli({ vynut: true });
  },

  /* ---------- výběr ---------- */
  vyber(vyber, { ukaz = false } = {}) {
    const stejny = JSON.stringify(vyber) === JSON.stringify(app.vybrano);
    if (stejny && app.aktivniZalozka === "prvek") return;
    app.vybrano = vyber;
    app.platno.obnovListu({ postav: true });
    if (ukaz) app.platno.ukaz(vyber);
    app.zalozka("prvek");
  },
  vyberOkolni() {
    app.vyber(app.platno.okoli(app.vybrano).at(-1) ?? null);
  },
  smazVybrane() {
    if (app.vybrano?.druh === "polozka") app.polozky.smaz(app.vybrano.cesta);
    else if (app.vybrano?.druh === "fotka" && kostkaOkolo(app.vybrano.cesta)) app.polozky.smaz(app.vybrano.cesta);
  },
  zalozka(nazev) {
    app.aktivniZalozka = nazev;
    document.querySelectorAll("[data-zalozka]").forEach((z) => z.setAttribute("aria-selected", String(z.dataset.zalozka === nazev)));
    obnovPanel();
    $("#historie").setAttribute("aria-pressed", String(nazev === "historie"));
    $("#obsah-panelu").scrollTop = 0;
  },

  /* ---------- položky seznamů ---------- */
  polozky: {
    // Stejnou změnu dostane i přehled rozbalených workshopů
    uprav(cestaSeznamu, zmena, vybrat) {
      app.obsah.zapamatuj();
      const data = app.obsah.najdi(cestaSeznamu);
      zmena(data);
      if (cestaSeznamu === "workshopy.workshops") {
        const otevrene = data.map((_, i) => Boolean(app.otevrene[i]));
        zmena(otevrene);
        app.otevrene = otevrene.map((o) => o === true || typeof o === "object");
      }
      app.vybrano = { druh: "polozka", cesta: `${cestaSeznamu}.${vybrat}` };
      app.prekresli({ vynut: true });
      if (app.aktivniZalozka === "prvek") app.platno.ukaz(app.vybrano);
    },
    presun(cesta, na, { ohnisko } = {}) {
      const { cestaSeznamu, index } = rozdel(cesta);
      app.polozky.uprav(cestaSeznamu, (pole) => pole.splice(na, 0, ...pole.splice(index, 1)), na);
      if (ohnisko) ohniskoNaUchyt(na);
    },
    pridej(cestaSeznamu, index) {
      const nova = seznam(cestaSeznamu).nova();
      app.polozky.uprav(cestaSeznamu, (pole) => pole.splice(index, 0, structuredClone(nova)), index);
      if (app.aktivniZalozka === "menu") $(`.razeni li:nth-child(${index + 1}) input`)?.select();
      else app.platno.pisDo(`${cestaSeznamu}.${index}`);
    },
    duplikuj(cesta) {
      const { cestaSeznamu, index } = rozdel(cesta);
      app.polozky.uprav(cestaSeznamu, (pole) => pole.splice(index + 1, 0, structuredClone(pole[index])), index + 1);
    },
    smaz(cesta) {
      const { cestaSeznamu, index } = rozdel(cesta);
      const nazev = app.obsah.nazevPolozky(cesta);
      const posledni = app.obsah.najdi(cestaSeznamu).length === 1;
      if (posledni && seznam(cestaSeznamu)?.min) return oznam("Poslední položku menu smazat nejde.");
      // Štítky bez jediného štítku nemají smysl, zmizí celá kostka
      const kostka = kostkaOkolo(cesta);
      if (posledni && kostka && kostka !== cesta) return app.polozky.smaz(kostka);
      const okoli = app.platno.okoli({ druh: "polozka", cesta }).at(-1) ?? null;
      app.obsah.zapamatuj();
      app.obsah.najdi(cestaSeznamu).splice(index, 1);
      if (cestaSeznamu === "workshopy.workshops") app.otevrene.splice(index, 1);
      if (cestaSeznamu.endsWith(".bloky")) app.obsah.uklidMisto(cestaSeznamu);
      app.vybrano = okoli;
      app.prekresli({ vynut: true });
      oznam(`${nazev}: smazáno.`, { vratit: true });
    },
  },

  /* ---------- kostky ---------- */
  kostky: {
    vloz(cestaSeznamu, index, kostky) {
      app.obsah.zapamatuj();
      const cesta = app.obsah.vlozKostky(cestaSeznamu, index, kostky);
      app.vybrano = { druh: "polozka", cesta };
      app.prekresli({ vynut: true });
      app.zalozka("prvek");
      app.platno.ukaz(app.vybrano);
      if (kostky[0].druh === "fotka") app.vymenFotku(cesta);
      else app.platno.pisDo(cesta);
    },
    presun(cesta, cestaCile, index) {
      app.obsah.zapamatuj();
      app.vybrano = { druh: "polozka", cesta: app.obsah.presunKostku(cesta, cestaCile, index) };
      app.prekresli({ vynut: true });
    },
    pocetSloupcu(cesta, pocet) {
      app.zmen(null, () => {
        const { sloupce } = app.obsah.najdi(cesta);
        while (sloupce.length < pocet) sloupce.push({ bloky: [{ druh: "text", text: "Další sloupec." }] });
        // Obsah odebraných sloupců se přesune do posledního, aby se neztratil
        const odebrane = sloupce.splice(pocet).flatMap((s) => s.bloky);
        sloupce.at(-1).bloky.push(...odebrane);
      });
    },
  },

  /* ---------- části stránky ---------- */
  novaCast(za) {
    app.vybrano = za ? { druh: "cast", id: za } : null;
    app.platno.obnovListu({ postav: true });
    app.zalozka("casti");
    $("#nova-cast").scrollIntoView({ block: "center" });
    $("#nova-cast").focus();
  },
  pridejCast(nastaveni) {
    app.obsah.zapamatuj();
    const id = app.obsah.pridejCast(nastaveni);
    app.vybrano = { druh: "cast", id };
    app.aktivniZalozka = "prvek";
    app.prekresli({ vynut: true });
    app.zalozka("prvek");
    app.platno.ukaz(app.vybrano);
    oznam(nastaveni.doMenu ? "Část je na stránce i v menu. Klikni na text a přepiš ho." : "Část je na stránce. Klikni na text a přepiš ho.");
  },
  presunCast(z, na, { ohnisko } = {}) {
    app.zmen(null, ({ stranka: { poradi } }) => poradi.splice(na, 0, ...poradi.splice(z, 1)));
    if (app.vybrano) app.platno.ukaz(app.vybrano);
    if (ohnisko) ohniskoNaUchyt(na + 1);
  },
  prepniCast(id) {
    const skryta = app.obsah.data.stranka.skryte.includes(id);
    if (!skryta && app.vybrano) app.vybrano = null;
    app.zmen(null, ({ stranka }) => (stranka.skryte = skryta ? stranka.skryte.filter((c) => c !== id) : [...stranka.skryte, id]));
    if (!skryta) oznam(`Část ${app.obsah.nazevCasti(id)} je skrytá. Zpátky ji ukážeš v záložce Části.`, { vratit: true });
  },
  smazCast(id) {
    const nazev = app.obsah.nazevCasti(id);
    app.vybrano = null;
    let zMenu;
    app.zmen(null, () => (zMenu = app.obsah.smazCast(id)));
    oznam(`Část ${nazev} je smazaná${zMenu ? " i z menu" : ""}.`, { vratit: true });
  },

  /* ---------- fotky ---------- */
  vymenFotku(cesta) {
    const vstup = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp" });
    vstup.addEventListener("change", async () => {
      const [soubor] = vstup.files;
      if (!soubor) return;
      try {
        oznam("Nahrávám fotku…");
        const { data, pripona } = await zmensi(soubor);
        const jmeno = soubor.name.replace(/\.\w+$/, "") + pripona;
        const { src } = await volej("POST", `/api/fotka?jmeno=${encodeURIComponent(jmeno)}`, data);
        const nova = !app.obsah.najdi(cesta).src;
        app.zmen(null, () => app.obsah.nastav(`${cesta}.src`, src));
        oznam(`${nova ? "Fotka je na stránce" : "Fotka je vyměněná"} (${Math.round(data.size / 1024)} kB). Doplň ještě její popis.`, { vratit: true });
      } catch (chyba) {
        oznam(chyba.message);
      }
    });
    vstup.click();
  },

  /* ---------- ukládání ---------- */
  // Vrátí, jestli je všechno uložené
  async uloz({ ticho = false } = {}) {
    if (!app.obsah.neulozeno) return true;
    try {
      ({ verze: app.verze } = await volej("PUT", "/api/obsah", JSON.stringify(app.obsah.data)));
      app.obsah.oznacUlozene();
      app.poZmene();
      if (app.aktivniZalozka === "historie") obnovPanel();
      if (!ticho) oznam("Uloženo v tomhle počítači. Na web to pošleš tlačítkem Zveřejnit.");
      return true;
    } catch (chyba) {
      oznam(`Neuložilo se. ${chyba.message}`);
      return false;
    }
  },
  // Uložená stránka se právě dostala na web
  jeNaWebu(verze) {
    app.naWebu = structuredClone(app.obsah.data);
    app.verze = verze;
    app.poZmene();
    if (app.aktivniZalozka === "historie") obnovPanel();
  },
  // Na webu mezitím někdo něco změnil: vezme odtud novou podobu spojenou s rozdělanými úpravami
  async nactiZnovu() {
    const { obsah, puvodni } = await volej("GET", "/api/obsah");
    app.naWebu = puvodni;
    app.obsah.zapamatuj();
    app.obsah.nahrad(obsah);
    app.obsah.oznacUlozene();
    app.vybrano = null;
    app.prekresli({ vynut: true });
  },

  /* ---------- historie ---------- */
  async zapisPodobu(nazev) {
    ({ verze: app.verze } = await volej("POST", `/api/verze?nazev=${encodeURIComponent(nazev)}`, JSON.stringify(app.obsah.data)));
    obnovPanel();
  },
  async zapamatujPodobu(nazev) {
    try {
      await app.zapisPodobu(nazev);
      oznam(`Zapamatováno: ${nazev}. Najdeš to v Historii.`);
    } catch (chyba) {
      oznam(`Nezapamatovalo se. ${chyba.message}`);
    }
  },
  // Nahradí celou stránku. Neuložená práce se předtím schová do historie, takže se nic neztratí.
  async nahradStranku(nacti, zprava) {
    try {
      const nova = { ...app.naWebu, ...(await nacti()) };
      if (app.obsah.neulozeno) await app.zapisPodobu("Před návratem");
      app.platno.odZacatku();
      app.obsah.zapamatuj();
      app.obsah.nahrad(nova);
      app.vybrano = null;
      app.otevrene = [];
      app.prekresli({ vynut: true });
      oznam(zprava, { vratit: true });
    } catch (chyba) {
      oznam(`Nepovedlo se to vrátit. ${chyba.message}`);
    }
  },
  naZacatek: () => app.nahradStranku(() => app.naWebu, "Stránka je zase jako na webu."),
  vratVerzi: ({ id, nazev }) => app.nahradStranku(async () => (await volej("GET", `/api/verze?id=${id}`)).obsah, `Vráceno: ${nazev ?? "uložená podoba"}.`),

  // Okno „Kam má odkaz vést“. Vrátí adresu, "" pro odebrání odkazu, nebo null, když si to člověk rozmyslí.
  zeptejSeNaCil(puvodni) {
    const dialog = $("#odkaz");
    let cil = puvodni ?? "#kontakt";
    const casti = ["domu", ...app.obsah.data.stranka.poradi].map((id) => [id, app.obsah.nazevCasti(id)]);
    $("#cil-odkazu").replaceChildren(vyberCile({ popisek: "Kam odkaz vede", hodnota: cil, casti, onZmena: (url) => (cil = url) }));
    $("#odebrat-odkaz").hidden = puvodni === undefined;
    dialog.returnValue = "";
    dialog.showModal();
    return new Promise((hotovo) => {
      dialog.addEventListener("close", () => hotovo({ pouzit: cil || null, odebrat: "" }[dialog.returnValue] ?? null), { once: true });
    });
  },

  klavesa(e) {
    if (!(e.ctrlKey || e.metaKey)) return false;
    const klavesa = e.key.toLowerCase();
    const akce = { s: () => app.uloz(), z: () => app.historie(e.shiftKey ? "vpred" : "zpet"), y: () => app.historie("vpred"), d: () => app.vybrano?.druh === "polozka" && app.polozky.duplikuj(app.vybrano.cesta) }[klavesa];
    if (!akce) return false;
    e.preventDefault();
    akce();
    return true;
  },
};

function ohniskoNaUchyt(index) {
  document.querySelectorAll(".razeni > li")[index]?.querySelector(".uchyt")?.focus();
}

function obnovPanel() {
  $("#obsah-panelu").replaceChildren(...panely[app.aktivniZalozka]().flat().filter(Boolean));
}

// Fotky z mobilu mívají i 8 MB. Na web stačí 1600 px.
async function zmensi(soubor) {
  const obraz = await createImageBitmap(soubor).catch(() => {
    throw new Error("Tuhle fotku nejde otevřít. Zkus JPG nebo PNG.");
  });
  const pomer = Math.min(1, 1600 / Math.max(obraz.width, obraz.height));
  const platno = h("canvas");
  platno.width = Math.round(obraz.width * pomer);
  platno.height = Math.round(obraz.height * pomer);
  const kresba = platno.getContext("2d");
  const png = soubor.type === "image/png";
  if (!png) {
    kresba.fillStyle = "#fff";
    kresba.fillRect(0, 0, platno.width, platno.height);
  }
  kresba.drawImage(obraz, 0, 0, platno.width, platno.height);
  const typ = png ? "image/png" : "image/jpeg";
  const data = await new Promise((hotovo) => platno.toBlob(hotovo, typ, 0.85));
  return { data, pripona: png ? ".png" : ".jpg" };
}

app.platno = vytvorPlatno(app, $("#stojan"));
app.nabidka = vytvorNabidku(app, $("#nabidka"));
app.zverejneni = vytvorZverejneni(app, $("#zverejneni"), volej);
const panely = vytvorPanely(app);

$("#zpet").append(ikona("zpet"));
$("#vpred").append(ikona("vpred"));
$("#historie").prepend(ikona("hodiny"));
$("#historie").addEventListener("click", () => app.zalozka(app.aktivniZalozka === "historie" ? "prvek" : "historie"));
$("#zpet").addEventListener("click", () => app.historie("zpet"));
$("#vpred").addEventListener("click", () => app.historie("vpred"));
$("#ulozit").addEventListener("click", () => app.uloz());
$("#zverejnit").addEventListener("click", () => app.zverejneni.otevri());
document.querySelectorAll("[data-zalozka]").forEach((z) => z.addEventListener("click", () => app.zalozka(z.dataset.zalozka)));

const prepinac = (vyber, atribut, zmena) =>
  $(vyber).addEventListener("click", (e) => {
    const tlacitko = e.target.closest("button");
    if (!tlacitko) return;
    $(vyber).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === tlacitko)));
    zmena(tlacitko.dataset[atribut]);
  });
prepinac("#sirka", "sirka", (sirka) => app.platno.sirka(Number(sirka)));
prepinac("#rezim", "rezim", (rezim) => {
  app.rezim = rezim;
  $(".panel").inert = rezim !== "uprava";
  $(".panel").style.opacity = rezim === "uprava" ? "" : "0.4";
  app.platno[rezim]();
  app.poZmene();
});

document.addEventListener("keydown", (e) => {
  // V políčkách panelu ať Ctrl+Z funguje, jak je člověk zvyklý
  if (e.target.matches("input[type=text],textarea") && e.key.toLowerCase() !== "s") return;
  if (app.rezim === "uprava") app.klavesa(e);
});
window.addEventListener("beforeunload", (e) => {
  if (app.obsah.neulozeno) e.preventDefault();
});

app.platno.uprava();
app.zalozka("prvek");
app.poZmene();
