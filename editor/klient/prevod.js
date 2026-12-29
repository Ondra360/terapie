// Převod upraveného kousku stránky zpátky na text s **tučným** písmem a odrážkami.

const ZVLASTNI = /[\\*_`[\]<>]/g;

function obal(znacka, text) {
  const [, pred, stred, po] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return stred ? pred + znacka + stred + znacka + po : text;
}

const adresa = (odkaz) => (odkaz.getAttribute("href") ?? "").replace(/[\s()<>]/g, (z) => `%${z.charCodeAt(0).toString(16)}`);

function radek(uzel, chran) {
  let text = "";
  for (const n of uzel.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) text += chran ? n.data.replace(ZVLASTNI, "\\$&") : n.data;
    else if (n.nodeName === "BR") text += "\n";
    else if (/^(B|STRONG)$/.test(n.nodeName)) text += obal("**", radek(n, chran));
    else if (/^(I|EM)$/.test(n.nodeName)) text += obal("*", radek(n, chran));
    else if (n.nodeName === "A") text += n.textContent.trim() ? `[${radek(n, chran)}](${adresa(n)})` : radek(n, chran);
    else if (n.nodeType === Node.ELEMENT_NODE) text += radek(n, chran);
  }
  return text.replaceAll("****", "");
}

const zacatek = (text, chran) => (chran ? text.replace(/^([-+#>])/, "\\$1").replace(/^(\d+)([.)])/, "$1\\$2") : text);

function odstavce(koren, chran) {
  const bloky = [];
  let volny = "";
  const pridej = (text) => {
    const cisty = text.trim();
    if (cisty) bloky.push(zacatek(cisty, chran));
  };
  const uzavri = () => {
    pridej(volny);
    volny = "";
  };
  for (const n of koren.childNodes) {
    if (/^(UL|OL)$/.test(n.nodeName)) {
      uzavri();
      const polozky = [...n.children].map((li) => radek(li, chran).trim().replace(/\n+/g, "\n  ")).filter(Boolean);
      if (polozky.length) bloky.push(polozky.map((t, i) => (n.nodeName === "OL" ? `${i + 1}. ` : "- ") + t).join("\n"));
    } else if (/^(P|DIV|H\d)$/.test(n.nodeName)) {
      uzavri();
      if (n.querySelector("p,ul,ol,div")) bloky.push(odstavce(n, chran));
      else pridej(radek(n, chran));
    } else {
      const obalka = document.createElement("i");
      obalka.append(n.cloneNode(true));
      volny += radek(obalka, chran);
    }
  }
  uzavri();
  return bloky.filter(Boolean).join("\n\n");
}

const holy = (text) => text.replace(/^\s*-\s/gm, "").replace(/\s+/g, "");
const viditelny = (uzel) => holy(uzel.innerText ?? uzel.textContent);

// vykresli(text) vrátí HTML, aby šlo ověřit, že se po uložení ukáže přesně to, co člověk napsal.
export function naText(prvek, vykresli) {
  const druh = prvek.dataset.druh;
  if (druh === "text") return prvek.textContent.replace(/\s*\n\s*/g, " ").trim();
  const preved = (chran) => (druh === "radek" ? radek(prvek, chran).trim() : odstavce(prvek, chran));
  const sedi = (text) => {
    const zkouska = document.createElement("div");
    zkouska.innerHTML = vykresli(text);
    return holy(zkouska.textContent) === holy(prvek.textContent) || holy(zkouska.textContent) === viditelny(prvek);
  };
  const text = preved(false);
  if (sedi(text)) return text;
  // "**Délka:**50" by se nezvýraznilo, interpunkce proto patří za hvězdičky.
  const upraveny = text.replace(/([.,:;!?…]+)\*\*(?=[\p{L}\p{N}])/gu, "**$1");
  return sedi(upraveny) ? upraveny : preved(true);
}
