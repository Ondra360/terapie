// Drobné ovládací prvky, ze kterých se skládají panely i lišta u vybraného textu.

const CARY = {
  zpet: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  vpred: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  nahoru: "m6 15 6-6 6 6",
  dolu: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  kopie: "M9 9h11v11H9zM5 15H4V4h11v1",
  kos: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  uchyt: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  odrazky: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  odkaz: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19",
  text: "M4 6h16M4 10h16M4 14h16M4 18h9",
  nadpis: "M6 5v14M18 5v14M6 12h12",
  stitky: "M3 8h8v8H3zM14 8h7v8h-7z",
  tlacitko: "M3 8h18v8H3zM8 12h8",
  fotka: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01",
  ramecek: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h4",
  rozbal: "M4 6h12M4 18h12M4 12h12m2-1 2 2 2-2",
  sloupce: "M4 4h7v16H4zM13 4h7v16h-7z",
  triBoxy: "M2 6h5v12H2zM9.5 6h5v12h-5zM17 6h5v12h-5z",
  fotkaText: "M3 6h8v12H3zM14 7h7M14 11h7M14 15h5",
  udaje: "M4 7h8M17 7h3M4 12h8M17 12h3M4 17h8M17 17h3",
  citat: "M9 7H5v5h4V7zm0 5c0 3-1 4-3 5M19 7h-4v5h4V7zm0 5c0 3-1 4-3 5",
  cara: "M3 12h18",
  mezera: "M4 4h16M4 20h16M12 8v8M9.5 10 12 7.500l2.500 2.500M9.500 14l2.500 2.500 2.500-2.500",
  odhlasit: "M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10 12h10M17 8l4 4-4 4",
  hodiny: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  vlevo: "M4 6h16M4 12h10M4 18h13",
  stred: "M4 6h16M7 12h10M5.5 18h13",
  vpravo: "M4 6h16M10 12h10M7 18h13",
  oko: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  okoSkryte: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-2.7 3.5M6.5 6.6A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 5.3-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
};

export function ikona(nazev) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", "stroke-width": nazev === "uchyt" ? 3 : 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const cara = document.createElementNS("http://www.w3.org/2000/svg", "path");
  cara.setAttribute("d", CARY[nazev]);
  svg.append(cara);
  return svg;
}

export function h(znacka, atributy = {}, ...deti) {
  const prvek = document.createElement(znacka);
  for (const [nazev, hodnota] of Object.entries(atributy)) {
    if (hodnota === undefined || hodnota === null || hodnota === false) continue;
    if (nazev.startsWith("on")) prvek.addEventListener(nazev.slice(2), hodnota);
    else if (nazev in prvek && !["list", "form"].includes(nazev) && typeof hodnota !== "string") prvek[nazev] = hodnota;
    else prvek.setAttribute(nazev, hodnota);
  }
  prvek.append(...deti.flat().filter((d) => d !== null && d !== undefined && d !== false));
  return prvek;
}

export const tlacitkoIkona = (nazev, popis, onclick, dalsi = {}) =>
  h("button", { type: "button", class: "ikona", "aria-label": popis, title: popis, onclick, ...dalsi }, ikona(nazev));

export const pole = (popisek, prvek, poznamka) =>
  h("label", { class: "pole" }, h("span", { class: "popisek" }, popisek), prvek, poznamka && h("small", {}, poznamka));

export const skupina = (nadpis, ...deti) => h("section", { class: "skupina" }, nadpis && h("h3", {}, nadpis), ...deti);

export function posuvnik({ popisek, od, po, krok, hodnota, vychozi, onZmena, jednotka = "%" }) {
  const cislo = h("output", {}, `${hodnota} ${jednotka}`);
  const vstup = h("input", {
    type: "range",
    min: String(od),
    max: String(po),
    step: String(krok),
    "aria-label": popisek,
    oninput: () => {
      cislo.textContent = `${vstup.value} ${jednotka}`;
      onZmena(Number(vstup.value));
    },
    ondblclick: () => {
      vstup.value = vychozi;
      vstup.dispatchEvent(new Event("input"));
    },
  });
  vstup.value = hodnota;
  return h("div", { class: "pole" }, h("span", { class: "popisek" }, popisek, cislo), vstup);
}

// Několik možností vedle sebe, z nichž platí jedna
export function volba({ popisek, moznosti, hodnota, onZmena }) {
  const obal = h(
    "div",
    { class: "prepinac", role: "group", "aria-label": popisek },
    moznosti.map(([klic, nazev]) =>
      h("button", { type: "button", "aria-pressed": String(klic === hodnota), onclick: (e) => {
        obal.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
        onZmena(klic);
      } }, nazev),
    ),
  );
  return h("div", { class: "pole" }, h("span", { class: "popisek" }, popisek), obal);
}

// Vzorník a vlastní barva. onZmena(undefined) vrátí původní barvu.
export function vyberBarvy({ popisek, hodnota, vzornik, onZmena, poznamka }) {
  const upozorneni = h("small", { class: "varovani" });
  const zkontroluj = (barva) => (upozorneni.textContent = (barva && poznamka?.(barva)) || "");
  const oznac = (barva) => {
    obal.querySelectorAll("[data-barva]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.barva === (barva ?? ""))));
    zkontroluj(barva);
  };
  const zvol = (barva) => {
    oznac(barva);
    onZmena(barva);
  };
  const vlastni = h("input", { type: "color", "aria-label": `${popisek}: vlastní barva`, title: "Vlastní barva", oninput: () => zvol(vlastni.value) });
  vlastni.value = hodnota ?? "#567365";
  const obal = h(
    "div",
    { class: "vzornik", role: "group", "aria-label": popisek },
    h("button", { type: "button", class: "vzorek puvodni", "data-barva": "", title: "Původní barva", "aria-label": "Původní barva", onclick: () => zvol(undefined) }),
    vzornik.map(([barva, nazev]) => {
      const vzorek = h("button", { type: "button", class: "vzorek", "data-barva": barva, title: nazev, "aria-label": nazev, onclick: () => zvol(barva) });
      vzorek.style.background = barva;
      return vzorek;
    }),
    vlastni,
  );
  oznac(hodnota);
  return h("div", { class: "pole" }, h("span", { class: "popisek" }, popisek), obal, upozorneni);
}

const ODKAZ = /^(#|\/|https?:\/\/|mailto:|tel:)/i;

export function vyberCile({ popisek, hodnota, casti, onZmena, strucne = false }) {
  const jina = "jina";
  const zname = casti.some(([id]) => `#${id}` === hodnota);
  const varovani = h("small", { class: "varovani" });
  const adresa = h("input", {
    type: "text",
    placeholder: "https://…",
    "aria-label": "Adresa",
    hidden: zname,
    oninput: () => {
      const text = adresa.value.trim();
      const cil = !text || ODKAZ.test(text) ? text : /^[^\s@]+@[^\s@]+$/.test(text) ? `mailto:${text}` : /^[\w-]+(\.[\w-]+)+/.test(text) ? `https://${text}` : null;
      varovani.textContent = cil === null ? "Napiš celou adresu, třeba https://example.com" : "";
      if (cil !== null) onZmena(cil);
    },
  });
  adresa.value = zname ? "" : (hodnota ?? "");
  const vyber = h(
    "select",
    {
      "aria-label": popisek,
      onchange: () => {
        adresa.hidden = vyber.value !== jina;
        if (vyber.value === jina) adresa.focus();
        else onZmena(vyber.value);
      },
    },
    casti.map(([id, nazev]) => h("option", { value: `#${id}` }, nazev)),
    h("option", { value: jina }, "Jiná adresa…"),
  );
  vyber.value = zname ? hodnota : jina;
  return h("div", { class: "pole" }, !strucne && h("span", { class: "popisek" }, popisek), vyber, adresa, varovani);
}

// Seznam, který jde přerovnat tažením za úchyt nebo šipkami na klávesnici
export function razeni(radky, onPresun) {
  const seznam = h("ul", { class: "razeni" }, radky);
  seznam.addEventListener("keydown", (e) => {
    const uchyt = e.target.closest(".uchyt");
    const smer = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!uchyt || !smer) return;
    e.preventDefault();
    const z = [...seznam.children].indexOf(uchyt.closest("li"));
    const na = z + smer;
    if (na >= 0 && na < seznam.children.length && seznam.children[na].querySelector(".uchyt")) onPresun(z, na, true);
  });
  seznam.addEventListener("pointerdown", (e) => {
    const uchyt = e.target.closest(".uchyt");
    if (!uchyt) return;
    e.preventDefault();
    uchyt.focus();
    const deti = [...seznam.children];
    const presouvany = uchyt.closest("li");
    const z = deti.indexOf(presouvany);
    let na = z;
    uchyt.setPointerCapture(e.pointerId);
    presouvany.classList.add("tazeny");
    const pohyb = (ev) => {
      const pred = deti.findIndex((li) => li.querySelector(".uchyt") && ev.clientY < li.getBoundingClientRect().top + li.offsetHeight / 2);
      const mezera = pred === -1 ? deti.length : pred;
      na = mezera > z ? mezera - 1 : mezera;
      deti.forEach((li, i) => {
        li.classList.toggle("sem-pred", na !== z && i === mezera);
        li.classList.toggle("sem-za", na !== z && mezera === deti.length && i === deti.length - 1);
      });
    };
    const konec = (ev) => {
      uchyt.removeEventListener("pointermove", pohyb);
      deti.forEach((li) => li.classList.remove("sem-pred", "sem-za", "tazeny"));
      if (ev.type === "pointerup" && na !== z) onPresun(z, na);
    };
    uchyt.addEventListener("pointermove", pohyb);
    uchyt.addEventListener("pointerup", konec, { once: true });
    uchyt.addEventListener("pointercancel", konec, { once: true });
  });
  return seznam;
}

export const uchyt = (nazev) => h("button", { type: "button", class: "ikona uchyt", "aria-label": `Přesunout: ${nazev}. Použij šipky nahoru a dolů.`, title: "Přetáhni" }, ikona("uchyt"));

const slozky = (barva) => [1, 3, 5].map((i) => parseInt(barva.slice(i, i + 2), 16));
const jas = (rgb) =>
  rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);

export function kontrast(barva, rgbPozadi) {
  const [a, b] = [jas(slozky(barva)), jas(rgbPozadi)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
