// Kostky: texty, štítky, rámečky, odkazy a další kousky, které jde vložit na připravená místa stránky.
// Místo je seznam, jehož cesta vždy končí ".bloky". Kostka v něm může obsahovat další místo.
import { BARVA, ZAROVNANI, cislo, escape, najdi } from "./texty.js";

export const STYLY = {
  tlacitko: { plne: "Plné", obrys: "S obrysem", odkaz: "Odkaz se šipkou" },
  ramecek: { ram: "S linkou", plny: "Bez linky", stin: "Se stínem" },
  fotka: { zaoblena: "Zaoblená", hranata: "Hranatá", kulata: "Kulatá" },
};
const TRIDY_TLACITEK = { plne: "btn", obrys: "btn btn-quiet", odkaz: "tiny-link" };

function jeTmava(barva) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(barva.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 150;
}

export function vytvorKostky({ text, radek, odstavce, odkaz, polozka }, editor) {
  // Každá kostka vrátí svůj obsah, nebo prázdný text, když v ní na webu není co ukázat.
  const obsah = {
    text: (ja, k, c) => (k.text?.trim() || editor) && odstavce.call(ja, `${c}.text`),
    nadpis: (ja, k, c) => (k.text || editor) && `<h3 class="serif">${text.call(ja, `${c}.text`, { blok: true, napoveda: "Nadpis" })}</h3>`,
    stitky: (ja, k, c) => {
      const stitky = k.polozky.map((t, i) => (t || editor) && `<li${polozka(`${c}.polozky.${i}`)}>${text.call(ja, `${c}.polozky.${i}`, { napoveda: "Štítek" })}</li>`);
      return stitky.some(Boolean) && `<ul>${stitky.filter(Boolean).join("")}</ul>`;
    },
    tlacitko: (ja, k, c) =>
      (k.label || editor) &&
      `<a class="${TRIDY_TLACITEK[k.styl] ?? "btn"}"${odkaz.call(ja, `${c}.url`)}>${text.call(ja, `${c}.label`, { napoveda: "Text odkazu" })}${k.styl === "odkaz" ? " <span>→</span>" : ""}</a>`,
    fotka: (ja, k, c) => {
      if (!k.src && !editor) return "";
      const popisek = (k.popisek || editor) && `<figcaption>${text.call(ja, `${c}.popisek`, { blok: true, napoveda: "Popisek pod fotkou (nemusí být)" })}</figcaption>`;
      return `<figure style="width:${cislo(k.sirka, 10, 100) ?? 100}%"><img src="${escape(k.src)}" alt="${escape(k.alt)}" loading="lazy"${editor ? ` data-fotka="${escape(c)}"` : ""} />${popisek || ""}</figure>`;
    },
    ramecek: (ja, k, c) => misto(ja, `${c}.bloky`),
    rozbal: (ja, k, c) =>
      (k.title || editor) &&
      `<details${editor ? " open" : ""}><summary>${text.call(ja, `${c}.title`, { napoveda: "Nadpis, na který se klikne" })}</summary>${misto(ja, `${c}.bloky`)}</details>`,
    sloupce: (ja, k, c) => {
      const sloupce = k.sloupce.map((_, i) => misto(ja, `${c}.sloupce.${i}.bloky`));
      return sloupce.some(Boolean) && `<div class="sloupce" style="--pocet:${k.sloupce.length}">${sloupce.map((s) => `<div>${s}</div>`).join("")}</div>`;
    },
    udaje: (ja, k, c) => {
      const radky = k.radky.map((r, i) => {
        const cesta = `${c}.radky.${i}`;
        return (r.nazev || r.hodnota || editor) && `<div${polozka(cesta)}><dt>${text.call(ja, `${cesta}.nazev`, { napoveda: "Co" })}</dt><dd>${text.call(ja, `${cesta}.hodnota`, { napoveda: "Kolik" })}</dd></div>`;
      });
      return radky.some(Boolean) && `<dl>${radky.filter(Boolean).join("")}</dl>`;
    },
    citat: (ja, k, c) =>
      (k.text || editor) &&
      `<blockquote>${radek.call(ja, `${c}.text`, { blok: true, napoveda: "Citát" })}</blockquote>${k.autor || editor ? `<cite>${text.call(ja, `${c}.autor`, { napoveda: "Kdo to řekl" })}</cite>` : ""}`,
    cara: () => "<hr />",
    mezera: (ja, k) => `<div style="height:${cislo(k.vyska, 10, 300) ?? 40}px"></div>`,
  };

  function kostka(ja, k, cesta) {
    const html = obsah[k.druh]?.(ja, k, cesta);
    if (!html) return "";
    const tridy = ["kostka", `kostka-${k.druh}`, k.styl && STYLY[k.druh]?.[k.styl] && `styl-${k.styl}`, k.zarovnani && "zarovnana"].filter(Boolean);
    const styly = [];
    if (BARVA.test(k.barva)) {
      const promenna = k.druh === "ramecek" ? "ram" : "barva";
      styly.push(`--${promenna}:${k.barva}`, `--na-${promenna}:${jeTmava(k.barva) ? "#fff" : "#313b39"}`);
    }
    if (ZAROVNANI.includes(k.zarovnani)) styly.push(`text-align:${k.zarovnani}`);
    return `<div class="${tridy.join(" ")}"${styly.length ? ` style="${styly.join(";")}"` : ""}${polozka(cesta)}${editor ? ` data-kostka="${k.druh}"` : ""}>${html}</div>`;
  }

  // Místo bez kostek nepřidá na web nic
  function misto(ja, cesta, obal) {
    const html = (najdi(ja.ctx, cesta) ?? []).map((k, i) => kostka(ja, k, `${cesta}.${i}`)).join("");
    const trida = obal ? `kostky ${obal}` : "kostky";
    if (editor) return `<div class="${trida}" data-misto="${escape(cesta)}">${html}</div>`;
    return html && `<div class="${trida}">${html}</div>`;
  }

  // obal = další třída, třeba "wrap" pro místo přes celou šířku stránky
  return function (cesta, { obal } = {}) {
    return misto(this, cesta, obal);
  };
}
