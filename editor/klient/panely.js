// Pravý panel: vybraný prvek, menu, části stránky a vzhled celého webu.
import { STYLY } from "./lib/kostky.js";
import { PISMA } from "./lib/texty.js";
import { kostkaOkolo } from "./kostky.js";
import { NAZVY_POLI, CASTI, DRUHY, rozdel, seznam } from "./obsah.js";
import { h, ikona, kontrast, pole, posuvnik, razeni, skupina, tlacitkoIkona, uchyt, volba, vyberBarvy, vyberCile } from "./prvky.js";

const BARVY_WEBU = [
  ["hlavni", "Tlačítka a odkazy", "#d66f89"],
  ["zelena", "Zelená v nadpisu", "#567365"],
  ["zlata", "Zlaté ozdoby", "#c99e54"],
  ["text", "Hlavní text", "#313b39"],
  ["vedlejsi", "Vedlejší text", "#66716c"],
  ["pozadi", "Pozadí stránky", "#fbfaf6"],
];

const POZADI = [
  ["#ffffff", "Bílá"],
  ["#fbfaf6", "Krémová"],
  ["#f9f5ef", "Písková"],
  ["#f6e9e8", "Růžová"],
  ["#edf4f0", "Mátová"],
  ["#dbe8df", "Šalvějová"],
];

const BEZ_VZHLEDU = /\.icon$/;

export function vytvorPanely(app) {
  const { obsah } = app;
  const vstup = (hodnota, oninput, dalsi = {}) => {
    const prvek = h(dalsi.radky ? "textarea" : "input", { ...(!dalsi.radky && { type: "text" }), "aria-label": dalsi.popis, oninput: () => oninput(prvek.value) });
    prvek.value = hodnota ?? "";
    return prvek;
  };
  const casti = () => ["domu", ...obsah.data.stranka.poradi].map((id) => [id, obsah.nazevCasti(id)]);
  const jeSkryta = (id) => obsah.data.stranka.skryte.includes(id);
  const barvaWebu = (klic) => obsah.data.vzhled.barvy[klic] ?? BARVY_WEBU.find(([k]) => k === klic)[2];
  const vzornikTextu = () => [
    [barvaWebu("text"), "Hlavní text"],
    [barvaWebu("vedlejsi"), "Vedlejší text"],
    ["#b85370", "Růžová"],
    [barvaWebu("zelena"), "Barva z nadpisu"],
    ["#8a6a2c", "Tmavě zlatá"],
    ["#ffffff", "Bílá"],
  ];

  const pridatSem = (vyber) => {
    const misto = app.platno.mistoPro(vyber);
    return (
      misto &&
      skupina(
        null,
        h("button", { type: "button", class: "tlacitko hlavni siroke", onclick: (e) => app.nabidka.otevri(misto, e.currentTarget.getBoundingClientRect()) }, ikona("plus"), "Přidat text, štítky, odkaz…"),
      )
    );
  };

  const zarovnani = (hodnota, onZmena) =>
    h(
      "div",
      { class: "pole" },
      h("span", { class: "popisek" }, "Zarovnání"),
      h(
        "div",
        { class: "dvojice" },
        [["left", "vlevo", "Doleva"], ["center", "stred", "Na střed"], ["right", "vpravo", "Doprava"]].map(([smer, obrazek, nazev]) =>
          tlacitkoIkona(obrazek, nazev, () => onZmena(hodnota === smer ? undefined : smer), { "aria-pressed": String(hodnota === smer) }),
        ),
      ),
    );

  // Nastavení, které platí pro celou kostku
  function nastaveniKostky(cesta) {
    const kostka = obsah.najdi(cesta);
    const zmen = (klic, hodnota, moznosti) =>
      app.zmen(`${klic}:${cesta}`, () => {
        const k = obsah.najdi(cesta);
        if (hodnota === undefined) delete k[klic];
        else k[klic] = hodnota;
      }, moznosti);
    const bezPanelu = { panel: false };
    const styl = (popisek) => volba({ popisek, moznosti: Object.entries(STYLY[kostka.druh]), hodnota: kostka.styl, onZmena: (s) => zmen("styl", s, bezPanelu) });
    const barva = (popisek, vzornik) => vyberBarvy({ popisek, vzornik, hodnota: kostka.barva, onZmena: (b) => zmen("barva", b, bezPanelu) });
    const vyrazne = () => [[barvaWebu("hlavni"), "Barva tlačítek"], [barvaWebu("zelena"), "Zelená"], [barvaWebu("zlata"), "Zlatá"], ["#dbe8df", "Šalvějová"], ["#f6e9e8", "Růžová"], [barvaWebu("text"), "Tmavá"]];
    const podleDruhu = {
      tlacitko: () => [styl("Jak vypadá"), barva("Barva", vyrazne())],
      stitky: () => [barva("Barva štítků", vyrazne())],
      ramecek: () => [styl("Okraj"), barva("Barva pozadí", [...POZADI.filter(([b]) => b !== "#fbfaf6"), [barvaWebu("zelena"), "Zelená"]])],
      fotka: () => [
        styl("Tvar"),
        posuvnik({ popisek: "Šířka", od: 10, po: 100, krok: 5, hodnota: kostka.sirka, vychozi: 100, onZmena: (s) => zmen("sirka", s, bezPanelu) }),
      ],
      sloupce: () => [volba({ popisek: "Počet sloupců", moznosti: [2, 3, 4].map((n) => [n, String(n)]), hodnota: kostka.sloupce.length, onZmena: (n) => app.kostky.pocetSloupcu(cesta, n) })],
      citat: () => [barva("Barva", vzornikTextu())],
      cara: () => [barva("Barva", vyrazne())],
      mezera: () => [posuvnik({ popisek: "Výška", od: 10, po: 200, krok: 10, hodnota: kostka.vyska, vychozi: 40, jednotka: "px", onZmena: (v) => zmen("vyska", v, bezPanelu) })],
    };
    const ovladani = [
      podleDruhu[kostka.druh]?.(),
      !["cara", "mezera", "sloupce", "udaje", "rozbal"].includes(kostka.druh) && zarovnani(kostka.zarovnani, (z) => zmen("zarovnani", z)),
    ].filter(Boolean);
    return ovladani.length > 0 && skupina(obsah.nazevPolozky(cesta), ...ovladani);
  }

  function akcePolozky(cesta) {
    const { cestaSeznamu, index } = rozdel(cesta);
    const jeKostka = kostkaOkolo(cesta) === cesta;
    const pocet = obsah.najdi(cestaSeznamu).length;
    return skupina(
      jeKostka ? "Umístění" : `${seznam(cestaSeznamu).nazev} ${index + 1} z ${pocet}`,
      h(
        "div",
        { class: "akce" },
        !jeKostka && h("button", { type: "button", class: "tlacitko", onclick: () => app.polozky.pridej(cestaSeznamu, index + 1) }, ikona("plus"), `Další ${seznam(cestaSeznamu).nazev.toLowerCase()}`),
        h("button", { type: "button", class: "tlacitko", onclick: () => app.polozky.duplikuj(cesta) }, ikona("kopie"), "Duplikovat"),
        h("button", { type: "button", class: "tlacitko", disabled: index === 0, onclick: () => app.polozky.presun(cesta, index - 1) }, ikona("nahoru"), "Dopředu"),
        h("button", { type: "button", class: "tlacitko", disabled: index === pocet - 1, onclick: () => app.polozky.presun(cesta, index + 1) }, ikona("dolu"), "Dozadu"),
        h("button", { type: "button", class: "tlacitko nebezpecne", onclick: () => app.polozky.smaz(cesta) }, ikona("kos"), "Smazat"),
      ),
    );
  }

  const cil = (cesta) =>
    vyberCile({
      popisek: "Kam odkaz vede",
      hodnota: obsah.najdi(cesta),
      casti: casti(),
      onZmena: (url) => app.zmen(`cil:${cesta}`, () => obsah.nastav(cesta, url), { panel: false }),
    });

  function panelTextu({ cesta }, prvek) {
    const vzhled = obsah.vzhledTextu(cesta);
    const blok = "blok" in prvek.dataset;
    const nastavit = (zmena) => app.zmenVzhledTextu(cesta, zmena, { panel: false });
    const posledni = cesta.split(".").pop();
    const kapitola = cesta.match(/^(.*\.sections\.\d+)\.text$/)?.[1];
    const odkaz = prvek.closest("[data-odkaz]")?.dataset.odkaz;
    const polozka = prvek.closest("[data-polozka]")?.dataset.polozka ?? kapitola;
    const kostka = kostkaOkolo(cesta);
    const vSeznamu = kostka ? cesta.slice(kostka.length).match(/\.\d+(\.|$)/) : /\.\d+(\.|$)/.test(cesta);
    const dlazdice = kapitola && h("input", { type: "checkbox", checked: Boolean(obsah.najdi(`${kapitola}.tiles`)), onchange: (e) => app.zmen(null, () => obsah.nastav(`${kapitola}.tiles`, e.target.checked)) });
    return [
      kde({ druh: "pole", cesta }, NAZVY_POLI[posledni] ?? (posledni.match(/^\d+$/) ? obsah.nazevPolozky(cesta) : "Text")),
      pridatSem({ druh: "pole", cesta }),
      odkaz && skupina(null, cil(odkaz)),
      !BEZ_VZHLEDU.test(cesta) &&
        skupina(
          "Vzhled textu",
          posuvnik({ popisek: "Velikost", od: 50, po: 200, krok: 5, hodnota: vzhled.velikost ?? 100, vychozi: 100, onZmena: (velikost) => nastavit({ velikost: velikost === 100 ? undefined : velikost }) }),
          vyberBarvy({
            popisek: "Barva",
            hodnota: vzhled.barva,
            vzornik: vzornikTextu(),
            onZmena: (barva) => nastavit({ barva }),
            poznamka: (barva) => kontrast(barva, app.platno.pozadi({ druh: "pole", cesta })) < 3.5 && "Na tomhle pozadí bude text špatně čitelný.",
          }),
          blok && !kostka && zarovnani(vzhled.zarovnani, (smer) => app.zmenVzhledTextu(cesta, { zarovnani: smer })),
          vSeznamu && h("small", {}, "Vzhled se změní u všech položek najednou, ať k sobě ladí."),
          Object.keys(vzhled).length > 0 && h("button", { type: "button", class: "tlacitko", onclick: () => app.zmenVzhledTextu(cesta, { velikost: undefined, barva: undefined, zarovnani: undefined }) }, "Vrátit původní vzhled"),
        ),
      dlazdice && skupina(null, h("label", { class: "zaskrtnuti" }, dlazdice, "Ukázat odrážky jako dlaždice")),
      kostka && nastaveniKostky(kostka),
      polozka && akcePolozky(polozka),
    ];
  }

  function panelFotky({ cesta }, prvek) {
    const vyrez = obsah.data.vzhled.fotky[cesta];
    const kostka = kostkaOkolo(cesta);
    return [
      kde({ druh: "fotka", cesta }, "Fotka"),
      pridatSem({ druh: "fotka", cesta }),
      skupina(
        null,
        h("button", { type: "button", class: "tlacitko hlavni siroke", onclick: () => app.vymenFotku(cesta) }, kostka && !obsah.najdi(cesta).src ? "Vybrat fotku" : "Vyměnit fotku"),
        !kostka && posuvnik({
          popisek: "Výřez: nahoru a dolů",
          od: 0,
          po: 100,
          krok: 5,
          hodnota: vyrez ?? parseInt(getComputedStyle(prvek).objectPosition.split(" ")[1], 10),
          vychozi: 50,
          onZmena: (h2) => app.zmen(`vyrez:${cesta}`, (data) => (data.vzhled.fotky[cesta] = h2), { panel: false }),
        }),
        pole("Popis fotky", vstup(obsah.najdi(`${cesta}.alt`), (alt) => app.zmen(`alt:${cesta}`, () => obsah.nastav(`${cesta}.alt`, alt), { panel: false })), "Pro Google a lidi, kteří fotku nevidí."),
      ),
      kostka && nastaveniKostky(kostka),
      kostka && akcePolozky(kostka),
    ];
  }

  function panelCasti({ id }) {
    const vlastni = obsah.data.stranka.vlastni[id];
    const i = obsah.data.stranka.poradi.indexOf(id);
    const pevna = CASTI[id]?.pevna;
    return [
      kde({ druh: "cast", id }, obsah.nazevCasti(id)),
      pridatSem({ druh: "cast", id }),
      skupina(
        null,
        vyberBarvy({
          popisek: "Barva pozadí",
          hodnota: obsah.data.vzhled.pozadi[id],
          vzornik: POZADI,
          onZmena: (barva) => app.zmen(`pozadi:${id}`, ({ vzhled }) => (barva ? (vzhled.pozadi[id] = barva) : delete vzhled.pozadi[id]), { panel: false }),
        }),
      ),
      !pevna &&
        skupina(
          "Umístění",
          h(
            "div",
            { class: "akce" },
            h("button", { type: "button", class: "tlacitko", disabled: i <= 0, onclick: () => app.presunCast(i, i - 1) }, ikona("nahoru"), "Nahoru"),
            h("button", { type: "button", class: "tlacitko", disabled: i === obsah.data.stranka.poradi.length - 1, onclick: () => app.presunCast(i, i + 1) }, ikona("dolu"), "Dolů"),
            h("button", { type: "button", class: "tlacitko", onclick: () => app.prepniCast(id) }, ikona("okoSkryte"), "Skrýt"),
            vlastni && h("button", { type: "button", class: "tlacitko nebezpecne", onclick: () => app.smazCast(id) }, ikona("kos"), "Smazat"),
          ),
        ),
      id !== "kontakt" && skupina(null, h("button", { type: "button", class: "tlacitko siroke", onclick: () => app.novaCast(id) }, ikona("plus"), "Přidat novou část pod tuhle")),
    ];
  }

  // Nadpis panelu a nad ním cesta, po které jde vybrat okolní rámeček, kartu nebo celou část
  function kde(vyber, nadpis) {
    const okoli = app.platno.okoli(vyber);
    const nazev = (v) => (v.druh === "cast" ? obsah.nazevCasti(v.id) : obsah.nazevPolozky(v.cesta));
    return [
      okoli.length > 0 && h("nav", { class: "drobecky", "aria-label": "Kde to je" }, okoli.map((v) => h("button", { type: "button", onclick: () => app.vyber(v, { ukaz: true }) }, nazev(v)))),
      h("h2", { class: "nadpis-panelu" }, nadpis),
    ];
  }

  function prvek() {
    const vyber = app.vybrano;
    const naStrance = vyber && app.platno.prvek(vyber);
    if (!naStrance) {
      return [
        h("h2", {}, "Klikni na něco na stránce"),
        h("p", { class: "kde" }, "Text můžeš rovnou přepsat. Nový text, štítky nebo rámeček přidáš oranžovým plus, které se ukáže, když na nějaké místo najedeš myší."),
        skupina(
          null,
          h("button", { type: "button", class: "tlacitko siroke", onclick: () => app.zalozka("menu") }, "Upravit menu"),
          h("button", { type: "button", class: "tlacitko siroke", onclick: () => app.novaCast(null) }, "Přidat novou část stránky"),
          h("button", { type: "button", class: "tlacitko siroke", onclick: () => app.zalozka("web") }, "Změnit barvy a písmo"),
        ),
      ];
    }
    if (vyber.druh === "pole") return panelTextu(vyber, naStrance);
    if (vyber.druh === "fotka") return panelFotky(vyber, naStrance);
    if (vyber.druh === "cast") return panelCasti(vyber);
    const odkaz = naStrance.closest("[data-odkaz]")?.dataset.odkaz;
    const kostka = kostkaOkolo(vyber.cesta);
    return [
      kde(vyber, obsah.nazevPolozky(vyber.cesta)),
      pridatSem(vyber),
      (odkaz || obsah.najdi(vyber.cesta).druh === "tlacitko") && skupina(null, cil(odkaz ?? `${vyber.cesta}.url`)),
      kostka && nastaveniKostky(kostka),
      akcePolozky(vyber.cesta),
    ];
  }

  function menu() {
    const polozky = obsah.data.web.menu;
    const radky = polozky.map((p, i) => {
      const cesta = `web.menu.${i}`;
      const naSkrytou = jeSkryta(p.url?.slice(1));
      return h(
        "li",
        {},
        uchyt(p.label),
        h(
          "div",
          { class: "vyplnit" },
          vstup(p.label, (label) => app.zmen(`menu:${i}`, () => obsah.nastav(`${cesta}.label`, label), { panel: false }), { popis: "Název v menu" }),
          vyberCile({ popisek: `Kam vede ${p.label}`, strucne: true, hodnota: p.url, casti: casti(), onZmena: (url) => app.zmen(`cil:${cesta}.url`, () => obsah.nastav(`${cesta}.url`, url), { panel: false }) }),
          naSkrytou && h("small", { class: "varovani" }, "Tahle část je skrytá, odkaz nikam nevede."),
        ),
        tlacitkoIkona("kos", `Smazat z menu: ${p.label}`, () => app.polozky.smaz(cesta), { disabled: polozky.length === 1 }),
      );
    });
    return [
      h("h2", {}, "Menu"),
      h("p", { class: "kde" }, "Nahoře název, pod ním kam vede. Poslední položka je zvýrazněná barvou."),
      h("button", { type: "button", class: "tlacitko hlavni siroke pred-seznamem", onclick: () => app.polozky.pridej("web.menu", Math.max(0, polozky.length - 1)) }, ikona("plus"), "Přidat do menu"),
      polozky.reduce((delka, p) => delka + p.label.length, 0) > 80 && h("p", { class: "varovani" }, "Menu je dlouhé, na menším notebooku se zalomí do víc řádků. Pomůžou kratší názvy."),
      razeni(radky, (z, na, klavesnice) => app.polozky.presun(`web.menu.${z}`, na, { ohnisko: klavesnice })),
    ];
  }

  function castiStranky() {
    const { poradi } = obsah.data.stranka;
    const radek = (id) =>
      h(
        "li",
        { class: [jeSkryta(id) && "skryta", app.vybrano?.id === id && "vybrana"].filter(Boolean).join(" ") },
        CASTI[id]?.pevna ? h("span", { class: "odsazeni" }) : uchyt(obsah.nazevCasti(id)),
        h("button", { type: "button", class: "jmeno", disabled: jeSkryta(id), onclick: () => app.vyber({ druh: "cast", id }, { ukaz: true }) }, obsah.nazevCasti(id)),
        !CASTI[id]?.pevna && tlacitkoIkona(jeSkryta(id) ? "okoSkryte" : "oko", jeSkryta(id) ? "Zase ukázat" : "Skrýt na webu", () => app.prepniCast(id)),
        obsah.data.stranka.vlastni[id] && tlacitkoIkona("kos", `Smazat: ${obsah.nazevCasti(id)}`, () => app.smazCast(id)),
      );
    const nazev = vstup("", () => {}, { popis: "Název nové části" });
    nazev.id = "nova-cast";
    nazev.placeholder = "Třeba Časté otázky";
    const doMenu = h("input", { type: "checkbox", checked: true });
    const druhy = Object.entries(DRUHY).map(([druh, { nazev: popisek, popis }], i) => h("label", {}, h("input", { type: "radio", name: "druh", value: druh, checked: i === 0 }), h("span", {}, popisek), h("small", {}, popis)));
    const za = app.vybrano?.druh === "cast" ? app.vybrano.id : null;
    const formular = h(
      "form",
      {
        class: "skupina",
        onsubmit: (e) => {
          e.preventDefault();
          app.pridejCast({ druh: new FormData(formular).get("druh"), nazev: nazev.value.trim() || "Nová část", za, doMenu: doMenu.checked });
        },
      },
      h("h3", {}, "Přidat novou část"),
      h("p", {}, za && za !== "kontakt" ? `Přidá se pod část ${obsah.nazevCasti(za)}.` : "Přidá se před Kontakt. Pak ji můžeš přetáhnout jinam."),
      pole("Název", nazev),
      h("div", { class: "druhy" }, druhy),
      h("label", { class: "zaskrtnuti" }, doMenu, "Přidat i do menu"),
      h("button", { class: "tlacitko hlavni" }, ikona("plus"), "Přidat část"),
    );
    return [h("h2", {}, "Části stránky"), h("p", { class: "kde" }, "Přetažením změníš pořadí, okem část skryješ."), razeni([radek("domu"), ...poradi.map(radek)], (z, na, klavesnice) => app.presunCast(z - 1, Math.max(0, na - 1), { ohnisko: klavesnice })), formular];
  }

  function web() {
    const { vzhled, web: udaje } = obsah.data;
    const barvy = BARVY_WEBU.map(([klic, nazev, vychozi]) => {
      const barva = h("input", { type: "color", "aria-label": nazev, oninput: () => nastavit(barva.value) });
      const vratit = h("button", { type: "button", class: "tlacitko", hidden: !vzhled.barvy[klic], onclick: () => nastavit(undefined) }, "Původní");
      const nastavit = (hodnota) => {
        barva.value = hodnota ?? vychozi;
        vratit.hidden = !hodnota;
        app.zmen(`barva:${klic}`, (data) => (hodnota ? (data.vzhled.barvy[klic] = hodnota) : delete data.vzhled.barvy[klic]), { panel: false });
      };
      barva.value = vzhled.barvy[klic] ?? vychozi;
      return h("div", { class: "barva-webu" }, barva, h("span", {}, nazev), vratit);
    });
    const pismo = h(
      "select",
      { onchange: () => app.zmen(null, (data) => (pismo.value === "playfair" ? delete data.vzhled.pismo : (data.vzhled.pismo = pismo.value)), { panel: false }) },
      Object.entries(PISMA).map(([klic, { nazev }]) => h("option", { value: klic }, nazev)),
    );
    pismo.value = vzhled.pismo ?? "playfair";
    const udaj = (klic, popisek, poznamka, radky) => pole(popisek, vstup(udaje[klic], (t) => app.zmen(`web:${klic}`, (data) => (data.web[klic] = t), { panel: false }), { radky }), poznamka);
    return [
      h("h2", {}, "Celý web"),
      h("p", { class: "kde" }, "Změní se na všech místech najednou."),
      skupina("Barvy", barvy),
      skupina(
        "Písmo",
        pole("Nadpisy", pismo),
        posuvnik({
          popisek: "Velikost všech textů",
          od: 80,
          po: 140,
          krok: 5,
          hodnota: vzhled.velikost ?? 100,
          vychozi: 100,
          onZmena: (v) => app.zmen("velikost", (data) => (v === 100 ? delete data.vzhled.velikost : (data.vzhled.velikost = v)), { panel: false }),
        }),
      ),
      skupina("Google", udaj("title", "Název webu", "Ukazuje se ve vyhledávání a v záložce prohlížeče."), udaj("description", "Popis webu", "Jedna až dvě věty pod názvem ve vyhledávání.", true)),
    ];
  }

  const kdy = (id) => {
    const cas = new Date(Number(id));
    const dnu = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(cas).setHours(0, 0, 0, 0)) / 864e5);
    const den = ["Dnes", "Včera"][dnu] ?? cas.toLocaleDateString("cs", { day: "numeric", month: "long" });
    return `${den} v ${cas.toLocaleTimeString("cs", { hour: "2-digit", minute: "2-digit" })}`;
  };

  function historie() {
    const nazev = vstup("", () => {}, { popis: "Název podoby" });
    nazev.placeholder = "Třeba Verze pro Zuzanu";
    return [
      h("h2", {}, "Historie"),
      h("p", { class: "kde" }, "Klidně si hraj. Ke každé uložené podobě se můžeš vrátit."),
      skupina(
        "Začátek",
        h("p", {}, "Stránka přesně taková, jaká je teď na webu."),
        h("button", { type: "button", class: "tlacitko hlavni siroke", onclick: () => app.naZacatek() }, ikona("zpet"), "Vrátit na začátek"),
      ),
      h(
        "form",
        {
          class: "skupina",
          onsubmit: (e) => {
            e.preventDefault();
            app.zapamatujPodobu(nazev.value.trim() || "Moje podoba");
          },
        },
        h("h3", {}, "Zapamatovat, jak to vypadá teď"),
        nazev,
        h("button", { class: "tlacitko siroke" }, "Zapamatovat"),
      ),
      skupina(
        "Dřívější podoby",
        app.verze.length
          ? h("ul", { class: "verze" }, app.verze.map((v) => h("li", {}, h("span", {}, v.nazev ?? "Uloženo", h("small", {}, kdy(v.id))), h("button", { type: "button", class: "tlacitko", "aria-label": `Vrátit: ${v.nazev ?? "Uloženo"}, ${kdy(v.id)}`, onclick: () => app.vratVerzi(v) }, "Vrátit"))))
          : h("p", {}, "Zatím tu nic není. Podoba se zapamatuje pokaždé, když dáš Uložit."),
      ),
    ];
  }

  return { prvek, menu, casti: castiStranky, web, historie };
}
