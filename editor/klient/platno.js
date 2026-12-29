// Stránka v editoru: klikání, psaní, lišta u vybraného prvku a přetahování.
import { kostkaOkolo, smiSem } from "./kostky.js";
import { rozdel } from "./obsah.js";
import { naText } from "./prevod.js";
import { h, ikona, tlacitkoIkona } from "./prvky.js";
import { prenes } from "./vykresleni.js";

const STYL_STRANKY = `
*,*::before,*::after{animation:none!important;transition:none!important}
html{scroll-behavior:auto!important}
.hero h1 em::after,.prose-section .section-head h2::after{transform:scaleX(1)!important}
.service,.workshop,.intro-visual,.btn,.nav-links a,.service-icon{transform:none!important}
.pathways .service::before,.scroll-progress{display:none!important}
[data-pole]{outline:0;cursor:text;white-space:pre-wrap}
[data-pole]:empty::before{content:attr(data-napoveda);opacity:.5}
[data-fotka]{cursor:pointer}
.kostka [data-misto]:empty{min-height:52px;border:1.5px dashed #8a958f88;border-radius:8px;display:grid;place-items:center}
.kostka [data-misto]:empty::before{content:"Prázdné místo";opacity:.6;font-size:.85rem}
.kostka-mezera>div{background:repeating-linear-gradient(135deg,#8a958f22 0 6px,transparent 6px 12px);border-radius:6px}
.kostka-cara{cursor:pointer}`;

const STYL_LISTY = `
:host{all:initial}
*{box-sizing:border-box;font:500 14px/1.2 system-ui,sans-serif}
.ram,.obrys,.cara{position:absolute;pointer-events:none;border-radius:4px}
.obrys{outline:1.5px dashed #ff4f00;outline-offset:3px}
.ram{outline:2px solid #ff4f00;outline-offset:4px}
.cara{background:#ff4f00;border-radius:3px}
.drzak{position:absolute;pointer-events:none}
.lista,.stitek{pointer-events:auto;display:flex;align-items:center;width:max-content;background:#141517;color:#fff;border-radius:10px;box-shadow:0 8px 24px #0004}
.lista{padding:4px;gap:1px}
button{display:grid;place-items:center;min-width:34px;height:34px;padding:0 7px;border:0;border-radius:7px;background:none;color:inherit;cursor:pointer}
button:hover:not(:disabled),button[aria-pressed=true]{background:#ffffff26}
button:disabled{opacity:.35;cursor:default}
button:focus-visible{outline:2px solid #ff4f00}
.delic{width:1px;height:22px;margin:0 4px;background:#ffffff33}
.uchyt{cursor:grab;touch-action:none}
.pismo-m{font-size:13px}.pismo-v{font-size:18px}
.plus{pointer-events:auto;display:flex;gap:4px;min-width:30px;height:30px;padding:0 7px;border-radius:15px;justify-content:center;background:#d64200;color:#fff;box-shadow:0 3px 10px #0003;white-space:nowrap}
button.plus:hover:not(:disabled){background:#b33700}
.stitek{gap:2px;padding:2px}
.stitek button{display:flex;gap:6px;height:30px;padding:0 10px}
[hidden]{display:none!important}`;

export function vytvorPlatno(app, stojan) {
  let ram, doc, prekryv, casti;
  let sirka = 1280;
  let meritko = 1;
  let pod = null; // část stránky pod myší
  let poTazeni = false; // kliknutí, kterým končí přetažení, nic nevybírá
  let mys = null; // kde je kurzor myši
  let tichy = false; // kurzor odebírá nebo vrací editor, ne člověk

  const najdiPrvek = (vyber) => {
    if (!vyber || !doc) return null;
    if (vyber.druh === "cast") return doc.querySelector(`[data-oblast="${vyber.id}"]`);
    return doc.querySelector(`[data-${vyber.druh}="${CSS.escape(vyber.cesta)}"]`);
  };

  // Kapitola workshopu je nadpis a text pod ním
  const obdelnik = (prvek) => {
    const r = prvek.getBoundingClientRect();
    const dalsi = prvek.nodeName === "H3" && prvek.dataset.polozka ? prvek.nextElementSibling?.getBoundingClientRect() : null;
    const [vlevo, nahore, vpravo, dole] = [r.left, r.top, r.right, dalsi ? Math.max(r.bottom, dalsi.bottom) : r.bottom];
    return { left: vlevo, top: nahore, right: vpravo, bottom: dole, width: vpravo - vlevo, height: dole - nahore };
  };

  const umisti = (prvek, r) =>
    Object.assign(prvek.style, { left: `${r.left + ram.contentWindow.scrollX}px`, top: `${r.top + ram.contentWindow.scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });

  function rozmer() {
    if (!ram) return;
    const mezera = 32;
    const volne = stojan.clientWidth - mezera;
    meritko = Math.min(1, volne / sirka);
    const vyska = stojan.clientHeight - 16;
    Object.assign(ram.style, {
      width: `${sirka}px`,
      height: `${vyska / meritko}px`,
      transform: `scale(${meritko})`,
      marginLeft: `${(-sirka * meritko) / 2}px`,
    });
    if (casti) casti.drzaky.forEach((d) => (d.firstChild.style.zoom = String(1 / meritko)));
    obnovListu();
  }

  function novyRam(html) {
    const posun = ram?.contentWindow?.scrollY ?? 0;
    ram?.remove();
    ram = h("iframe", { title: "Stránka Zuzany Krásové" });
    stojan.append(ram);
    doc = ram.contentDocument;
    doc.open();
    doc.write(html);
    doc.close();
    casti = null;
    const obnovPosun = () => ram.contentWindow.scrollTo({ top: posun, behavior: "instant" });
    rozmer();
    obnovPosun();
    ram.contentWindow.addEventListener("load", () => {
      obnovPosun();
      obnovListu();
    });
  }

  /* ---------- lišta nad stránkou ---------- */
  function postavPrekryv() {
    prekryv = h("div", { "data-editor": "" });
    prekryv.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647";
    const koren = prekryv.attachShadow({ mode: "open" });
    const drzak = () => h("div", { class: "drzak" }, h("div", {}));
    casti = { obrys: h("div", { class: "obrys" }), ram: h("div", { class: "ram" }), cara: h("div", { class: "cara" }), lista: drzak(), stitek: drzak(), plusy: h("div", {}) };
    casti.drzaky = [casti.lista, casti.stitek];
    koren.append(h("style", {}, STYL_LISTY), casti.obrys, casti.ram, casti.stitek, casti.plusy, casti.lista, casti.cara);
    for (const c of ["obrys", "ram", "cara", "lista", "stitek"]) casti[c].hidden = true;
    // Kliknutí na lištu nesmí vzít kurzor z textu
    koren.addEventListener("pointerdown", (e) => e.preventDefault());
    koren.addEventListener("mousedown", (e) => e.preventDefault());
    doc.documentElement.append(prekryv);
  }

  function obsahListy(vyber, prvek) {
    const deti = [];
    const druh = prvek.dataset.druh;
    if (vyber.druh === "pole") {
      const { velikost = 100 } = app.obsah.vzhledTextu(vyber.cesta);
      const zmenVelikost = (o) => app.zmenVzhledTextu(vyber.cesta, { velikost: Math.min(200, Math.max(50, velikost + o)) });
      if (druh !== "text") deti.push(h("button", { type: "button", title: "Tučně (Ctrl+B)", "aria-label": "Tučně", onclick: () => doc.execCommand("bold") }, h("b", {}, "B")));
      if (druh !== "text") deti.push(tlacitkoIkona("odkaz", "Odkaz (Ctrl+K)", () => upravOdkaz(prvek)));
      if (druh === "odstavce") deti.push(tlacitkoIkona("odrazky", "Odrážky", () => prepniOdrazky(prvek)));
      deti.push(
        h("button", { type: "button", title: "Zmenšit", "aria-label": "Zmenšit text", onclick: () => zmenVelikost(-10) }, h("span", { class: "pismo-m" }, "A−")),
        h("button", { type: "button", title: "Zvětšit", "aria-label": "Zvětšit text", onclick: () => zmenVelikost(10) }, h("span", { class: "pismo-v" }, "A+")),
      );
    }
    if (vyber.druh === "fotka") deti.push(h("button", { type: "button", onclick: () => app.vymenFotku(vyber.cesta) }, "Vyměnit fotku"));
    const polozka = prvek.closest("[data-polozka]")?.dataset.polozka ?? kapitolaTextu(prvek);
    if (polozka) {
      const { cestaSeznamu, index } = rozdel(polozka);
      const nazev = app.obsah.nazevPolozky(polozka);
      const pocet = app.obsah.najdi(cestaSeznamu).length;
      const jeKostka = kostkaOkolo(polozka) === polozka;
      if (deti.length) deti.push(h("span", { class: "delic" }));
      const uchyt = tlacitkoIkona("uchyt", `${nazev}: přetáhni jinam`, undefined, { class: "uchyt" });
      uchyt.addEventListener("pointerdown", (e) => (jeKostka ? tahniKostku : tahniPolozku)(polozka, e));
      deti.push(
        uchyt,
        tlacitkoIkona("nahoru", "Posunout dopředu", () => app.polozky.presun(polozka, index - 1), { disabled: index === 0 }),
        tlacitkoIkona("dolu", "Posunout dozadu", () => app.polozky.presun(polozka, index + 1), { disabled: index === pocet - 1 }),
        jeKostka
          ? tlacitkoIkona("plus", "Přidat něco pod tohle", (e) => app.nabidka.otevri({ cestaSeznamu, index: index + 1 }, naObrazovce(e.currentTarget)))
          : tlacitkoIkona("plus", `Přidat další (${nazev.toLowerCase()})`, () => app.polozky.pridej(cestaSeznamu, index + 1)),
        tlacitkoIkona("kopie", "Duplikovat", () => app.polozky.duplikuj(polozka)),
        tlacitkoIkona("kos", `Smazat (${nazev.toLowerCase()})`, () => app.polozky.smaz(polozka)),
      );
    }
    return deti;
  }

  const kapitolaTextu = (prvek) => prvek.dataset.pole?.match(/^(.*\.sections\.\d+)\.text$/)?.[1];

  function obnovListu({ postav = false } = {}) {
    if (!casti) return;
    const vyber = app.vybrano;
    const prvek = najdiPrvek(vyber);
    casti.ram.hidden = casti.lista.hidden = !prvek;
    if (!prvek) return;
    const r = obdelnik(prvek);
    umisti(casti.ram, r);
    const obal = casti.lista.firstChild;
    if (postav || !obal.firstChild) {
      const deti = vyber.druh === "cast" ? [] : obsahListy(vyber, prvek);
      obal.replaceChildren(...(deti.length ? [h("div", { class: "lista", role: "toolbar", "aria-label": "Úpravy vybraného prvku" }, deti)] : []));
    }
    if (!obal.firstChild) return;
    const okno = ram.contentWindow;
    const velikost = casti.lista.getBoundingClientRect();
    const odstup = 12 / meritko;
    let nahore = r.top - velikost.height - odstup;
    if (nahore < 8) nahore = r.bottom + odstup;
    if (nahore + velikost.height > okno.innerHeight) nahore = Math.max(8, Math.min(r.top + odstup, okno.innerHeight - velikost.height - odstup));
    const vlevo = Math.max(8, Math.min(r.left, doc.documentElement.clientWidth - velikost.width - 8));
    Object.assign(casti.lista.style, { left: `${vlevo + okno.scrollX}px`, top: `${nahore + okno.scrollY}px` });
  }

  function ukazCast(sekce) {
    if (sekce?.dataset.oblast === pod) return;
    pod = sekce?.dataset.oblast ?? null;
    casti.stitek.hidden = !sekce;
    if (!sekce) return;
    const id = pod;
    casti.stitek.firstChild.replaceChildren(
      h(
        "div",
        { class: "stitek" },
        h("button", { type: "button", title: "Nastavit tuhle část", onclick: () => app.vyber({ druh: "cast", id }) }, app.obsah.nazevCasti(id)),
        id !== "kontakt" && h("button", { type: "button", title: "Přidat novou část pod tuhle", onclick: () => app.novaCast(id) }, ikona("plus"), "Část"),
      ),
    );
    umistiStitek();
  }

  function umistiStitek() {
    const sekce = pod && doc.querySelector(`[data-oblast="${pod}"]`);
    if (!sekce) return;
    const r = sekce.getBoundingClientRect();
    const okno = ram.contentWindow;
    const hlavicka = doc.querySelector("header")?.offsetHeight ?? 0;
    const vyska = casti.stitek.getBoundingClientRect().height;
    const nahore = Math.min(Math.max(r.top, hlavicka) + 10, r.bottom - vyska - 6);
    Object.assign(casti.stitek.style, { left: `${10 + okno.scrollX}px`, top: `${nahore + okno.scrollY}px` });
  }

  /* ---------- psaní ---------- */
  function ulozPole(prvek) {
    const { pole: cesta, druh } = prvek.dataset;
    if (!prvek.textContent.trim() && druh !== "odstavce" && prvek.firstChild) prvek.replaceChildren();
    const text = naText(prvek, (t) => app.vykreslovac.text(druh, t));
    if (text === app.obsah.najdi(cesta)) return;
    app.obsah.zapamatuj(`pole:${cesta}`);
    app.obsah.nastav(cesta, text);
    app.poZmene();
    obnovListu();
  }

  const hlas = (prvek) => prvek.dispatchEvent(new InputEvent("input", { bubbles: true }));

  function prepniOdrazky(prvek) {
    const vyber = doc.getSelection();
    if (!vyber.rangeCount) return;
    const bloky = [...prvek.querySelectorAll("p,li")].filter((b) => !b.querySelector("p") && vyber.containsNode(b, true));
    if (!bloky.length) return;
    const naSeznam = bloky[0].nodeName === "P";
    let posledni;
    if (naSeznam) {
      const ul = doc.createElement("ul");
      bloky[0].before(ul);
      for (const b of bloky) {
        const li = doc.createElement("li");
        li.append(...b.childNodes);
        ul.append(li);
        b.remove();
        posledni = li;
      }
    } else {
      for (const li of bloky.filter((b) => b.nodeName === "LI")) {
        const ul = li.parentElement;
        const p = doc.createElement("p");
        p.append(...li.childNodes);
        const zbytek = ul.cloneNode(false);
        while (li.nextSibling) zbytek.append(li.nextSibling);
        ul.after(p);
        if (zbytek.children.length) p.after(zbytek);
        li.remove();
        if (!ul.children.length) ul.remove();
        posledni = p;
      }
    }
    kurzorNaKonec(posledni);
    hlas(prvek);
  }

  function kurzorNaKonec(uzel) {
    const vyber = doc.getSelection();
    vyber.selectAllChildren(uzel);
    vyber.collapseToEnd();
  }

  const poziceKurzoru = (prvek) => {
    const vyber = doc.getSelection();
    if (!vyber.rangeCount || !prvek.contains(vyber.focusNode)) return null;
    const rozsah = doc.createRange();
    rozsah.selectNodeContents(prvek);
    rozsah.setEnd(vyber.focusNode, vyber.focusOffset);
    return rozsah.toString().length;
  };

  function vratKurzor(prvek, pozice) {
    prvek.focus({ preventScroll: true });
    const texty = doc.createTreeWalker(prvek, NodeFilter.SHOW_TEXT);
    let zbyva = pozice;
    while (texty.nextNode()) {
      const uzel = texty.currentNode;
      if (zbyva <= uzel.length) return doc.getSelection().collapse(uzel, zbyva);
      zbyva -= uzel.length;
    }
    kurzorNaKonec(prvek);
  }

  function vlozText(text) {
    doc.execCommand("insertText", false, text);
  }

  /* ---------- přetahování ---------- */
  // Společné pro položky i kostky. naPohyb(x, y) ukáže, kam věc spadne, naKonec() ji přesune.
  function tazeni(start, naPohyb, naKonec) {
    start.preventDefault();
    const uchyt = start.currentTarget;
    uchyt.setPointerCapture(start.pointerId);
    const okno = ram.contentWindow;
    let posuv = 0;
    casti.plusy.replaceChildren();
    const pohyb = ({ clientX: x, clientY: y }) => {
      posuv = y < 110 ? -14 : y > okno.innerHeight - 60 ? 14 : 0;
      naPohyb(x, y);
    };
    const casovac = setInterval(() => posuv && okno.scrollBy(0, posuv), 16);
    const konec = (e) => {
      clearInterval(casovac);
      uchyt.removeEventListener("pointermove", pohyb);
      casti.cara.hidden = true;
      poTazeni = true;
      setTimeout(() => (poTazeni = false), 0);
      if (e.type === "pointerup") naKonec();
    };
    uchyt.addEventListener("pointermove", pohyb);
    uchyt.addEventListener("pointerup", konec, { once: true });
    uchyt.addEventListener("pointercancel", konec, { once: true });
  }

  const vzdalenost = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  const nejblizsi = (obdelniky, x, y) => obdelniky.reduce((n, r, i) => (vzdalenost(r, x, y) < vzdalenost(obdelniky[n], x, y) ? i : n), 0);
  const TLOUSTKA = 4;

  // Karty, body, štítky a podobně jde přerovnat jen mezi sebou
  function tahniPolozku(cesta, start) {
    const { cestaSeznamu, index } = rozdel(cesta);
    const polozky = [...doc.querySelectorAll("[data-polozka]")].filter((p) => rozdel(p.dataset.polozka).cestaSeznamu === cestaSeznamu);
    let cil = index;
    tazeni(
      start,
      (x, y) => {
        const obdelniky = polozky.map(obdelnik);
        const vedleSebe = obdelniky.length > 1 && Math.abs(obdelniky[0].top - obdelniky[1].top) < 40 && obdelniky[1].left > obdelniky[0].left;
        const n = nejblizsi(obdelniky, x, y);
        const r = obdelniky[n];
        const za = vedleSebe ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
        const mezera = n + (za ? 1 : 0);
        cil = mezera > index ? mezera - 1 : mezera;
        umisti(
          casti.cara,
          vedleSebe
            ? { left: (za ? r.right + 5 : r.left - 5) - TLOUSTKA / 2, top: r.top, width: TLOUSTKA, height: r.height }
            : { left: r.left, top: (za ? r.bottom + 5 : r.top - 5) - TLOUSTKA / 2, width: r.width, height: TLOUSTKA },
        );
        casti.cara.hidden = cil === index;
      },
      () => cil !== index && app.polozky.presun(cesta, cil),
    );
  }

  // Kostku jde přetáhnout na kterékoli místo stránky, třeba z jedné karty do druhé
  function tahniKostku(cesta, start) {
    const { cestaSeznamu, index } = rozdel(cesta);
    const prvek = najdiPrvek({ druh: "polozka", cesta });
    const kostka = app.obsah.najdi(cesta);
    const mista = [...doc.querySelectorAll("[data-misto]")].filter((m) => !prvek.contains(m) && m.checkVisibility() && smiSem(m.dataset.misto, [kostka]));
    let cil = null;
    tazeni(
      start,
      (x, y) => {
        const cary = mista.flatMap((m) => {
          const { left, right, top, height } = m.getBoundingClientRect();
          const deti = [...m.children].map((d) => d.getBoundingClientRect());
          return Array.from({ length: deti.length + 1 }, (_, i) => {
            const [pred, za] = [deti[i - 1], deti[i]];
            const stred = !deti.length ? top + height / 2 : !pred ? za.top - 5 : !za ? pred.bottom + 5 : (pred.bottom + za.top) / 2;
            return { misto: m.dataset.misto, index: i, left, right, top: stred, bottom: stred };
          });
        });
        if (!cary.length) return;
        const c = cary[nejblizsi(cary, x, y)];
        const zustava = c.misto === cestaSeznamu && (c.index === index || c.index === index + 1);
        cil = zustava ? null : c;
        umisti(casti.cara, { left: c.left, top: c.top - TLOUSTKA / 2, width: c.right - c.left, height: TLOUSTKA });
        casti.cara.hidden = zustava;
      },
      () => cil && app.kostky.presun(cesta, cil.misto, cil.index),
    );
  }

  /* ---------- tlačítka „+ Přidat“ ---------- */
  const drzitel = (uzel) => uzel?.closest("[data-polozka],[data-oblast]");

  // Místa, na která jde přidat kostku, od nejbližšího ke kurzoru po celou část stránky
  function mistaKolem(prvek) {
    const vrstvy = [];
    for (let d = drzitel(prvek); d; d = d.dataset.oblast ? null : drzitel(d.parentElement)) {
      const mista = [...d.querySelectorAll("[data-misto]")].filter((m) => drzitel(m) === d && m.checkVisibility());
      if (mista.length) vrstvy.push(mista);
    }
    return vrstvy;
  }

  function ukazPlusy(prvek) {
    const vrstvy = mistaKolem(prvek);
    const klic = vrstvy.flat().map((m) => m.dataset.misto).join();
    if (klic !== casti.plusy.dataset.klic || !casti.plusy.firstChild) {
      casti.plusy.dataset.klic = klic;
      casti.plusy.replaceChildren(
        ...vrstvy.flatMap((mista, vrstva) =>
          mista.map((m) => {
            const misto = m.dataset.misto;
            const pridej = (e) => app.nabidka.otevri({ cestaSeznamu: misto, index: app.obsah.najdi(misto)?.length ?? 0 }, naObrazovce(e.currentTarget));
            const tlacitko = h("button", { type: "button", class: "plus", title: "Přidat sem text, štítky, odkaz…", "aria-label": "Přidat sem", onclick: pridej }, ikona("plus"), vrstva === 0 && "Přidat");
            const drzak = h("div", { class: "drzak" }, h("div", {}, tlacitko));
            drzak.firstChild.style.zoom = String(1 / meritko);
            return drzak;
          }),
        ),
      );
    }
    const okno = ram.contentWindow;
    const zabrane = [];
    vrstvy.flat().forEach((m, i) => {
      const r = m.getBoundingClientRect();
      const drzak = casti.plusy.children[i];
      const { width, height } = drzak.getBoundingClientRect();
      const nahore = (m.firstElementChild ? r.bottom + 4 : r.top - height / 2) + okno.scrollY;
      let vlevo = r.left + (r.width - width) / 2 + okno.scrollX;
      for (const z of zabrane) if (nahore < z.dole && nahore + height > z.nahore && vlevo < z.vpravo && vlevo + width > z.vlevo) vlevo = z.vpravo + 6;
      zabrane.push({ vlevo, nahore, vpravo: vlevo + width, dole: nahore + height });
      Object.assign(drzak.style, { left: `${vlevo}px`, top: `${nahore}px` });
    });
  }

  // Poloha prvku ze stránky přepočtená do okna editoru
  function naObrazovce(prvek) {
    const r = prvek.getBoundingClientRect();
    const o = ram.getBoundingClientRect();
    return { left: o.left + r.left * meritko, right: o.left + r.right * meritko, top: o.top + r.top * meritko, bottom: o.top + r.bottom * meritko };
  }

  /* ---------- odkaz v textu ---------- */
  async function upravOdkaz(prvek) {
    const vyber = doc.getSelection();
    const uzel = vyber.anchorNode;
    const odkaz = (uzel?.nodeType === Node.TEXT_NODE ? uzel.parentElement : uzel)?.closest("a");
    if (odkaz && prvek.contains(odkaz)) vyber.selectAllChildren(odkaz);
    else if (vyber.isCollapsed) {
      vyber.modify("move", "backward", "word");
      vyber.modify("extend", "forward", "word");
    }
    while (/\s$/.test(vyber.toString())) vyber.modify("extend", "backward", "character");
    if (!vyber.toString()) return app.oznam("Nejdřív označ slovo, na které se má klikat.");
    const rozsah = vyber.getRangeAt(0).cloneRange();
    tichy = true;
    const cil = await app.zeptejSeNaCil(odkaz?.getAttribute("href"));
    tichy = false;
    ram.focus();
    prvek.focus({ preventScroll: true });
    vyber.removeAllRanges();
    vyber.addRange(rozsah);
    if (cil === null) return;
    if (cil) doc.execCommand("createLink", false, cil);
    else doc.execCommand("unlink");
    vyber.collapseToEnd();
  }

  /* ---------- události stránky ---------- */
  function vyberPodleKliku(cil) {
    const nejblizsi = cil.closest("[data-pole],[data-fotka],[data-polozka],[data-oblast]");
    if (!nejblizsi) return app.vyber(null);
    const { pole, fotka, polozka, oblast } = nejblizsi.dataset;
    if (pole) app.vyber({ druh: "pole", cesta: pole });
    else if (fotka) app.vyber({ druh: "fotka", cesta: fotka });
    else if (polozka) app.vyber({ druh: "polozka", cesta: polozka });
    else app.vyber({ druh: "cast", id: oblast });
  }

  function poslouchej() {
    const vEditoru = (e) => e.target === prekryv;
    doc.addEventListener(
      "click",
      (e) => {
        if (vEditoru(e)) return;
        if (e.target.closest("a,button,summary,label")) e.preventDefault();
        if (poTazeni) return;
        if (e.target.closest(".menu-toggle")) return doc.querySelector(".nav-links").classList.toggle("open");
        if (e.target.matches(".workshop-inline > details > summary")) {
          const i = [...doc.querySelectorAll(".workshop-inline")].indexOf(e.target.closest(".workshop-inline"));
          app.otevrene[i] = !app.otevrene[i];
          obnovOtevrene();
        }
        vyberPodleKliku(e.target);
      },
      true,
    );
    doc.addEventListener("pointerdown", (e) => !vEditoru(e) && app.nabidka.zavri(), true);
    doc.addEventListener("focusin", (e) => {
      const prvek = e.target.closest?.("[data-pole]");
      if (!prvek || tichy) return;
      if (prvek.dataset.druh === "odstavce" && !prvek.firstChild) {
        const p = doc.createElement("p");
        p.append(doc.createElement("br"));
        prvek.append(p);
        doc.getSelection().collapse(p, 0);
      }
      app.vyber({ druh: "pole", cesta: prvek.dataset.pole });
    });
    doc.addEventListener("focusout", (e) => {
      if (!tichy && e.target.closest?.("[data-pole]")) app.prekresli({ panel: false });
    });
    doc.addEventListener("input", (e) => {
      const prvek = e.target.closest?.("[data-pole]");
      if (prvek) ulozPole(prvek);
    });
    doc.addEventListener("paste", (e) => {
      const prvek = e.target.closest?.("[data-pole]") ?? doc.activeElement?.closest?.("[data-pole]");
      if (!prvek) return;
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain").replace(/\r/g, "");
      if (prvek.dataset.druh === "text") return vlozText(text.replace(/\s*\n\s*/g, " "));
      text.split(/\n{2,}/).forEach((odstavec, i) => {
        if (i) doc.execCommand(prvek.dataset.druh === "odstavce" ? "insertParagraph" : "insertLineBreak");
        odstavec.split("\n").forEach((radek, j) => {
          if (j) doc.execCommand("insertLineBreak");
          if (radek) vlozText(radek);
        });
      });
    });
    for (const typ of ["dragstart", "drop"]) doc.addEventListener(typ, (e) => e.preventDefault());
    doc.addEventListener("keydown", (e) => {
      if (app.klavesa(e)) return;
      const prvek = e.target.closest?.("[data-pole]");
      if (!prvek) {
        if (e.key === "Delete" || e.key === "Backspace") app.smazVybrane();
        if (e.key === "Escape") app.vyberOkolni();
        return;
      }
      if (e.key === "Escape") return prvek.blur();
      const { druh } = prvek.dataset;
      if ((e.ctrlKey || e.metaKey) && ["i", "u"].includes(e.key.toLowerCase())) return e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && druh === "text") return e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (druh !== "text") upravOdkaz(prvek);
      } else if (e.key === "Enter" && druh === "text") {
        e.preventDefault();
        const stitek = prvek.closest("[data-polozka]")?.dataset.polozka.match(/^(.+\.polozky)\.(\d+)$/);
        if (stitek && prvek.textContent.trim()) app.polozky.pridej(stitek[1], Number(stitek[2]) + 1);
        else prvek.blur();
      } else if (e.key === "Enter" && druh === "radek") {
        e.preventDefault();
        doc.execCommand("insertLineBreak");
      } else if (e.key === " " && prvek.closest("summary")) {
        // Mezerník by jinak rozbaloval a sbaloval workshop
        e.preventDefault();
        vlozText(" ");
      }
    });
    doc.addEventListener("keyup", (e) => {
      if (e.key === " " && e.target.closest?.("summary")) e.preventDefault();
    });
    doc.addEventListener("pointermove", (e) => {
      if (vEditoru(e) || e.buttons) return;
      const prvek = e.target.closest?.("[data-pole],[data-fotka]");
      casti.obrys.hidden = !prvek || prvek === najdiPrvek(app.vybrano);
      if (prvek) umisti(casti.obrys, prvek.getBoundingClientRect());
      const sekce = e.target.closest?.("[data-oblast]");
      if (sekce) ukazCast(sekce);
      mys = { x: e.clientX, y: e.clientY };
      if (sekce) ukazPlusy(e.target);
    });
    doc.documentElement.addEventListener("pointerleave", () => {
      casti.obrys.hidden = true;
      mys = null;
      ukazCast(null);
      ukazPlusy(null);
    });
    let ceka = false;
    ram.contentWindow.addEventListener(
      "scroll",
      () => {
        if (ceka) return;
        ceka = true;
        requestAnimationFrame(() => {
          ceka = false;
          if (!casti) return;
          doc.body.classList.toggle("is-scrolled", ram.contentWindow.scrollY > 24);
          casti.obrys.hidden = true;
          obnovListu();
          umistiStitek();
        });
      },
      { passive: true },
    );
  }

  function obnovOtevrene() {
    doc.querySelectorAll(".workshop-inline").forEach((karta, i) => {
      karta.classList.toggle("is-open", Boolean(app.otevrene[i]));
      karta.querySelector("details").open = Boolean(app.otevrene[i]);
    });
    obnovListu();
  }

  new ResizeObserver(rozmer).observe(stojan);

  return {
    uprava() {
      const nova = app.vykreslovac.uprava(app.obsah.data);
      nova.head.append(Object.assign(nova.createElement("style"), { textContent: STYL_STRANKY }));
      novyRam("<!doctype html>" + nova.documentElement.outerHTML);
      doc.execCommand("defaultParagraphSeparator", false, "p");
      doc.execCommand("styleWithCSS", false, false);
      pod = null;
      postavPrekryv();
      poslouchej();
      rozmer();
      obnovOtevrene();
      obnovListu({ postav: true });
    },

    ostra() {
      casti = null;
      novyRam(app.vykreslovac.ostra(app.obsah.data));
    },

    // vynut = překreslit i text, ve kterém je kurzor (po změně vzhledu nebo po Zpět)
    prekresli({ vynut = false } = {}) {
      const nova = app.vykreslovac.uprava(app.obsah.data);
      const aktivni = doc.activeElement?.closest?.("[data-pole]");
      const cesta = aktivni?.dataset.pole;
      const pozice = vynut && aktivni ? poziceKurzoru(aktivni) : null;
      nova.body.className = doc.body.className;
      const menuOtevrene = doc.querySelector(".nav-links")?.classList.contains("open");
      if (vynut && aktivni) {
        tichy = true;
        aktivni.blur();
        tichy = false;
      }
      prenes(doc.body, nova.body);
      doc.querySelector(".nav-links")?.classList.toggle("open", Boolean(menuOtevrene));
      const motiv = doc.getElementById("motiv");
      const novyMotiv = nova.getElementById("motiv").textContent;
      if (motiv.textContent !== novyMotiv) motiv.textContent = novyMotiv;
      const pismo = nova.querySelector('link[href*="css2"]:not([href*="DM+Sans"])')?.href;
      if (pismo && !doc.querySelector(`link[href="${CSS.escape(pismo)}"]`)) doc.head.append(h("link", { rel: "stylesheet", href: pismo }));
      obnovOtevrene();
      if (pozice !== null) {
        const prvek = najdiPrvek({ druh: "pole", cesta });
        tichy = true;
        if (prvek) vratKurzor(prvek, pozice);
        tichy = false;
      }
      obnovListu({ postav: true });
      ukazPlusy(mys && doc.elementFromPoint(mys.x, mys.y));
    },

    sirka(nova) {
      sirka = nova;
      rozmer();
    },
    obnovListu,
    // Jiná podoba stránky začíná odshora a bez kurzoru v textu
    odZacatku() {
      doc.activeElement?.blur?.();
      ram.contentWindow.scrollTo({ top: 0, behavior: "instant" });
    },
    prvek: najdiPrvek,
    ukaz(vyber) {
      const prvek = najdiPrvek(vyber);
      if (!prvek) return;
      const r = prvek.getBoundingClientRect();
      const okno = ram.contentWindow;
      const hlavicka = doc.querySelector("header").offsetHeight;
      if (r.top < hlavicka || r.top > okno.innerHeight * 0.7) okno.scrollTo({ top: r.top + okno.scrollY - hlavicka - 60, behavior: "instant" });
      obnovListu();
    },
    // Označí první text v nové položce nebo kostce, aby šel hned přepsat
    pisDo(cesta) {
      const polozka = najdiPrvek({ druh: "polozka", cesta });
      const prvek = polozka?.querySelector('[data-pole$=".title"]') ?? polozka?.querySelector("[data-pole]");
      if (!prvek) return;
      ram.focus();
      prvek.focus({ preventScroll: true });
      doc.getSelection().selectAllChildren(prvek);
    },
    // Kam přidat kostku, když je vybraný tenhle prvek: do něj, pod něj, nebo na nejbližší místo pod ním
    mistoPro(vyber) {
      const prvek = najdiPrvek(vyber);
      if (!prvek) return null;
      const kostka = kostkaOkolo(vyber.cesta ?? "");
      if (kostka) {
        const uvnitr = kostka === vyber.cesta && najdiPrvek({ druh: "polozka", cesta: kostka })?.querySelector("[data-misto]");
        if (uvnitr) return { cestaSeznamu: uvnitr.dataset.misto, index: uvnitr.children.length };
        const { cestaSeznamu, index } = rozdel(kostka);
        return { cestaSeznamu, index: index + 1 };
      }
      for (const mista of mistaKolem(prvek)) {
        const pod = vyber.druh === "cast" ? null : mista.find((m) => prvek.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (pod) return { cestaSeznamu: pod.dataset.misto, index: 0 };
        if (vyber.druh !== "pole") return { cestaSeznamu: mista.at(-1).dataset.misto, index: mista.at(-1).children.length };
      }
      return null;
    },
    // Co všechno prvek obklopuje, od části stránky dovnitř
    okoli(vyber) {
      const prvky = [];
      const prvek = najdiPrvek(vyber);
      for (let p = vyber?.druh === "pole" || vyber?.druh === "fotka" ? prvek : prvek?.parentElement; p; p = p.parentElement) {
        if (p.dataset.polozka) prvky.unshift({ druh: "polozka", cesta: p.dataset.polozka });
        if (p.dataset.oblast) prvky.unshift({ druh: "cast", id: p.dataset.oblast });
      }
      return prvky;
    },
    // Barva pozadí pod vybraným textem, pro kontrolu čitelnosti
    pozadi(vyber) {
      for (let p = najdiPrvek(vyber); p; p = p.parentElement) {
        const barva = doc.defaultView.getComputedStyle(p).backgroundColor.match(/[\d.]+/g)?.map(Number);
        if (barva && (barva[3] ?? 1) > 0.5) return barva.slice(0, 3);
      }
      return [251, 250, 246];
    },
  };
}
