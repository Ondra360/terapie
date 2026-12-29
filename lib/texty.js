// Funkce šablony, společné pro sestavení webu (eleventy.config.js) i pro editor v prohlížeči.
// Šablona předává cestu k textu, třeba "teens.title". Na webu z ní vznikne čistý text,
// v editoru navíc značka, podle které se pozná, co se na stránce upravuje.

import { vytvorKostky } from "./kostky.js";

export const BARVA = /^#[0-9a-f]{6}$/i;
export const ZAROVNANI = ["left", "center", "right"];

export const PISMA = {
  playfair: { nazev: "Playfair Display (původní)" },
  lora: { nazev: "Lora", css: '"Lora", Georgia, serif', google: "Lora:wght@400;500;600" },
  cormorant: { nazev: "Cormorant Garamond", css: '"Cormorant Garamond", Georgia, serif', google: "Cormorant+Garamond:wght@500;600" },
  dmsans: { nazev: "DM Sans (stejné jako text)", css: '"DM Sans", Arial, sans-serif' },
};

export const escape = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);

export const najdi = (data, cesta) => cesta.split(".").reduce((uzel, klic) => uzel?.[klic], data);

// Vlastní vzhled platí pro celý seznam najednou: "teens.topics.3" → "teens.topics.*"
export const klicVzhledu = (cesta) => cesta.replace(/\.\d+(?=\.|$)/g, ".*");

export const cislo = (hodnota, od, po) => (Number.isFinite(hodnota) ? Math.min(po, Math.max(od, hodnota)) : null);

// "….bloky.2.polozky.0" → ["….bloky.2", "polozky.0"]
export const rozdelKostku = (cesta) => cesta.match(/^(.+\.bloky\.\d+)\.(.+)$/)?.slice(1) ?? [];

// Kostka má vzhled svých textů u sebe, aby se s ní přesouval. Ostatní texty ho mají ve vzhled.json.
export function vzhledTextu(data, cesta) {
  const [kostka, uvnitr] = rozdelKostku(cesta);
  const vzhledy = kostka ? najdi(data, kostka)?.vzhled : data.vzhled?.texty;
  return vzhledy?.[klicVzhledu(uvnitr ?? cesta)] ?? {};
}

function styl(data, cesta, blok) {
  const { barva, velikost, zarovnani } = vzhledTextu(data, cesta);
  const pravidla = [];
  if (BARVA.test(barva)) pravidla.push(`color:${barva}`);
  const procenta = cislo(velikost, 50, 250);
  if (procenta && procenta !== 100) pravidla.push(`font-size:${procenta / 100}em`);
  if (blok && ZAROVNANI.includes(zarovnani)) pravidla.push(`text-align:${zarovnani}`);
  return pravidla.length && blok ? ["display:block", ...pravidla].join(";") : pravidla.join(";");
}

export function vytvorFiltry({ markdownIt, soubor, editor = false }) {
  // Texty z administrace: **tučně**, odrážky "- ", nový řádek = nový řádek, prázdný řádek = nový odstavec.
  const md = markdownIt({ html: false, breaks: true, typographer: false });

  function vykresli(text, { tridaSeznamu, tridaDalsich, vzhled } = {}) {
    const tokeny = md.parse(String(text ?? ""), {});
    let odstavcu = 0;
    for (const token of tokeny) {
      if (tridaSeznamu && token.type === "bullet_list_open") token.attrJoin("class", tridaSeznamu);
      if (token.type === "paragraph_open" && token.level === 0 && odstavcu++ > 0 && tridaDalsich) token.attrJoin("class", tridaDalsich);
      if (vzhled && token.type === "inline") {
        const html = (obsah) => Object.assign(new token.constructor("html_inline", "", 0), { content: obsah });
        token.children = [html(`<span style="${vzhled}">`), ...token.children, html("</span>")];
      }
    }
    return md.renderer.render(tokeny, md.options, {});
  }

  function pole(cesta, druh, html, vzhled, { blok, napoveda = "Napiš text" } = {}) {
    if (!editor) return vzhled ? `<span style="${vzhled}">${html}</span>` : html;
    const styly = blok && !vzhled ? "display:block" : vzhled;
    const rezim = druh === "text" ? "plaintext-only" : "true";
    return `<span data-pole="${escape(cesta)}" data-druh="${druh}"${blok ? " data-blok" : ""} data-napoveda="${escape(napoveda)}" contenteditable="${rezim}" style="${styly}">${html}</span>`;
  }

  const filtry = {
    // Krátký text bez formátování. nahrada = cesta, ze které se text vezme, když je prázdný.
    text(cesta, moznosti = {}) {
      const hodnota = najdi(this.ctx, cesta) || (moznosti.nahrada && najdi(this.ctx, moznosti.nahrada));
      return pole(cesta, "text", escape(hodnota), styl(this.ctx, cesta, moznosti.blok), moznosti);
    },

    // Text v jednom odstavci: tučné písmo a konce řádků
    radek(cesta, moznosti = {}) {
      const html = md.renderInline(String(najdi(this.ctx, cesta) ?? ""));
      return pole(cesta, "radek", editor ? html.replaceAll("\n", "") : html, styl(this.ctx, cesta, moznosti.blok), moznosti);
    },

    // Celé odstavce a odrážky. varianta: "karta", "workshop" nebo "dlazdice"
    odstavce(cesta, varianta) {
      const vzhled = styl(this.ctx, cesta, true);
      const html = vykresli(najdi(this.ctx, cesta), {
        vzhled,
        tridaDalsich: varianta === "karta" ? "has-accent-marker" : undefined,
        tridaSeznamu: { workshop: "workshop-bullets", dlazdice: "workshop-bullets workshop-tools" }[varianta],
      });
      if (!editor) return html;
      return `<div data-pole="${escape(cesta)}" data-druh="odstavce" data-varianta="${varianta ?? ""}" data-blok data-napoveda="Napiš text" contenteditable="true">${html.replaceAll("\n", "")}</div>`;
    },

    fotka(cesta) {
      const { src, alt } = najdi(this.ctx, cesta) ?? {};
      const vyrez = cislo(this.ctx.vzhled?.fotky?.[cesta], 0, 100);
      return (
        ` src="${escape(src)}" alt="${escape(alt)}"` +
        (vyrez === null ? "" : ` style="object-position:50% ${vyrez}%"`) +
        (editor ? ` data-fotka="${escape(cesta)}"` : "")
      );
    },

    odkaz(cesta) {
      return ` href="${escape(najdi(this.ctx, cesta))}"` + (editor ? ` data-odkaz="${escape(cesta)}"` : "");
    },

    // Položka seznamu, kterou jde v editoru přesouvat, přidat a smazat
    polozka: (cesta) => (editor ? ` data-polozka="${escape(cesta)}"` : ""),

    // Část stránky. Stín a ořez roztáhnou barvu pozadí přes celou šířku i u užších částí.
    oblast(id) {
      const barva = this.ctx.vzhled?.pozadi?.[id];
      return (
        (BARVA.test(barva) ? ` style="background:${barva};box-shadow:0 0 0 100vmax ${barva};clip-path:inset(0 -100vmax)"` : "") +
        (editor ? ` data-oblast="${escape(id)}"` : "")
      );
    },

    // Barvy, písmo a velikost celého webu. Bez vlastního nastavení nepřidá do stránky nic.
    motiv(vzhled) {
      const { barvy = {}, pismo, velikost } = vzhled ?? {};
      const b = Object.fromEntries(Object.entries(barvy).filter(([, barva]) => BARVA.test(barva)));
      const promenne = [
        b.hlavni && `--rose:${b.hlavni};--rose-deep:color-mix(in srgb,${b.hlavni} 86%,#000)`,
        b.zelena && `--sage-deep:${b.zelena}`,
        b.zlata && `--gold:${b.zlata}`,
        b.text && `--ink:${b.text}`,
        b.vedlejsi && `--muted:${b.vedlejsi}`,
        b.pozadi && `--paper:${b.pozadi}`,
        PISMA[pismo]?.css && `--serif:${PISMA[pismo].css}`,
      ].filter(Boolean);
      const procenta = cislo(velikost, 80, 140);
      const css = [
        promenne.length && `:root{${promenne.join(";")}}`,
        procenta && procenta !== 100 && `html{font-size:${procenta}%}`,
        (b.hlavni || b.zelena) &&
          ".hero h1 em{background-image:linear-gradient(105deg,var(--sage-deep) 8%,color-mix(in srgb,var(--sage-deep) 65%,#fff) 36%,var(--rose-deep) 58%,var(--sage-deep) 83%)}",
        b.zlata && ".workshop .workshop-number,.colorfortext{color:var(--gold)}.brand-mark{border-color:var(--gold)}",
        b.vedlejsi && ".prose-section .section-head p,.prose-section .service p,.workshop-detail-content,.workshop-inline-content,.hero-copy{color:var(--muted)}",
        b.pozadi && ".parents-section,body.is-scrolled header{background:var(--paper)}",
      ]
        .filter(Boolean)
        .join("");
      const google = PISMA[pismo]?.google;
      const odkaz = google ? `<link href="https://fonts.googleapis.com/css2?family=${google}&display=swap" rel="stylesheet">` : "";
      return editor ? `${odkaz}<style id="motiv">${css}</style>` : odkaz + (css && `<style>${css}</style>`);
    },

    // "602 676 482" → "+420602676482"
    tel(telefon) {
      const cislice = String(telefon ?? "").replace(/[^\d+]/g, "");
      return cislice.startsWith("+") ? cislice : `+420${cislice}`;
    },

    // Vzhled a skript se vkládají přímo do stránky, aby po úpravě nezůstala v prohlížeči stará verze.
    soubor,
  };
  return { ...filtry, kostky: vytvorKostky(filtry, editor) };
}
