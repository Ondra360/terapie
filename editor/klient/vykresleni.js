// Vykreslení stránky ze stejné šablony, ze které se sestavuje web.
import markdownIt from "./knihovny/markdown-it.js";
import { vytvorFiltry } from "./lib/texty.js";

const PRAZDNA_FOTKA =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect width="600" height="400" fill="#dfe5e0"/><path d="M190 270l75-90 55 62 35-38 60 66z" fill="#b4c1b8"/><circle cx="380" cy="150" r="24" fill="#b4c1b8"/></svg>',
  );

// nezverejnene = jména fotek, které zatím zná jen editor. Na webu ještě nejsou, takže je ukáže přes svoji adresu.
export function vytvorVykreslovac({ sablony, soubory }, nezverejnene, adresaFotky) {
  const Nacitac = nunjucks.Loader.extend({
    getSource: (nazev) => (sablony[nazev] ? { src: sablony[nazev], path: nazev, noCache: false } : null),
  });
  const prostredi = (editor) => {
    const env = new nunjucks.Environment(new Nacitac(), { autoescape: true });
    const filtry = vytvorFiltry({ markdownIt, editor, soubor: (cesta) => soubory[cesta] ?? "" });
    for (const [nazev, filtr] of Object.entries(filtry)) env.addFilter(nazev, filtr);
    return { env, filtry };
  };
  const uprava = prostredi(true);
  const ostra = prostredi(false);
  const stranka = ({ env }, obsah) => {
    let html = env.render("index.njk", obsah);
    for (const jmeno of nezverejnene) html = html.replaceAll(`"/img/${jmeno}"`, `"${adresaFotky(jmeno)}"`);
    return html;
  };

  return {
    // Stránka pro úpravy, bez skriptů
    uprava(obsah) {
      const doc = new DOMParser().parseFromString(stranka(uprava, { ...obsah, editor: true }), "text/html");
      doc.querySelectorAll("script").forEach((s) => s.remove());
      doc.querySelectorAll('img[src=""]').forEach((img) => (img.src = PRAZDNA_FOTKA));
      return doc;
    },
    // Přesně to, co uvidí návštěvníci
    ostra: (obsah) => stranka(ostra, obsah),
    // Kousek textu, pro kontrolu převodu
    text(druh, text) {
      const ctx = { ctx: { t: text } };
      return druh === "radek" ? ostra.filtry.radek.call(ctx, "t") : ostra.filtry.odstavce.call(ctx, "t");
    },
  };
}

// Přenese do živé stránky jen rozdíly, aby nezmizel kurzor, posun ani fotky.
export function prenes(zivy, novy) {
  if (zivy.nodeType !== novy.nodeType || zivy.nodeName !== novy.nodeName) {
    zivy.replaceWith(zivy.ownerDocument.importNode(novy, true));
    return;
  }
  if (zivy.nodeType !== Node.ELEMENT_NODE) {
    if (zivy.data !== novy.data) zivy.data = novy.data;
    return;
  }
  for (const { name } of [...zivy.attributes]) if (!novy.hasAttribute(name)) zivy.removeAttribute(name);
  for (const { name, value } of novy.attributes) if (zivy.getAttribute(name) !== value) zivy.setAttribute(name, value);
  if (zivy.isContentEditable && zivy === zivy.ownerDocument.activeElement) return;
  const stare = [...zivy.childNodes];
  const nove = [...novy.childNodes];
  nove.forEach((n, i) => (stare[i] ? prenes(stare[i], n) : zivy.append(zivy.ownerDocument.importNode(n, true))));
  stare.slice(nove.length).forEach((n) => n.remove());
}
