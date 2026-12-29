// Okno „Zveřejnit na web“: ukáže, co se změní, pošle to a počká, až je to opravdu na webu.
import { h } from "./prvky.js";
import { zmeny } from "./zmeny.js";

const WEB = "https://zuzanaterapie.cz/";
const cekej = (ms) => new Promise((hotovo) => setTimeout(hotovo, ms));

export function vytvorZverejneni(app, dialog, volej) {
  let probiha = false;
  dialog.addEventListener("cancel", (e) => probiha === "odesilani" && e.preventDefault());

  function ukaz(nadpis, ...obsah) {
    dialog.replaceChildren(h("h2", {}, nadpis), ...obsah.filter(Boolean));
    if (!dialog.open) dialog.showModal();
  }
  const tlacitko = (nazev, onclick, trida = "") => h("button", { type: "button", class: `tlacitko ${trida}`, onclick }, nazev);
  const zavrit = (nazev, trida) => tlacitko(nazev, () => dialog.close(), trida);
  const akce = (...tlacitka) => h("div", { class: "akce" }, tlacitka);
  const naWeb = () => h("a", { class: "tlacitko hlavni", href: `${WEB}?v=${Date.now()}`, target: "_blank", rel: "noopener" }, "Otevřít web");

  const radek = ({ kde, co, pred, po }) =>
    h("li", {}, h("strong", {}, kde), h("span", {}, co), pred && h("del", {}, pred), po && h("ins", {}, po));

  function potvrzeni(poznamka) {
    const seznam = zmeny(app.naWebu, app.obsah.data);
    if (!seznam.length) {
      dialog.close();
      return app.oznam("Na webu už je přesně tohle, není co zveřejnit.");
    }
    ukaz(
      "Zveřejnit na web?",
      poznamka && h("p", { class: "varovani" }, poznamka),
      h("p", {}, "Tohle se změní na zuzanaterapie.cz a uvidí to všichni:"),
      h("ul", { class: "zmeny" }, seznam.map(radek)),
      akce(tlacitko("Zveřejnit", posli, "hlavni"), zavrit("Zatím ne")),
    );
  }

  async function posli() {
    probiha = "odesilani";
    ukaz("Posílám na web…", h("p", {}, "Chvilku vydrž."));
    try {
      const odpoved = await volej("POST", "/api/zverejnit", JSON.stringify(app.obsah.data));
      if (odpoved.zmenaNaWebu) {
        await app.nactiZnovu();
        probiha = false;
        return potvrzeni("Na webu se mezitím něco změnilo. Tvoje úpravy jsou teď spojené s novou verzí, zkontroluj je a potvrď znovu.");
      }
      app.jeNaWebu(odpoved.verze);
      probiha = "nahravani";
      await hlidej(odpoved.zmena);
    } catch (chyba) {
      ukaz("Nezveřejnilo se to", h("p", {}, chyba.message), h("p", {}, "Tvoje úpravy zůstaly uložené v tomhle počítači."), akce(zavrit("Zavřít", "hlavni")));
    }
    probiha = false;
    app.poZmene();
  }

  async function hlidej(zmena) {
    ukaz("Nahrává se na web…", h("p", {}, "Většinou to trvá do minuty. Okno můžeš zavřít a pokračovat v úpravách."), akce(zavrit("Zavřít")));
    app.poZmene();
    const konec = Date.now() + 5 * 60_000;
    let vysledek = { stav: "ceka" };
    while (vysledek.stav === "ceka" && Date.now() < konec) {
      await cekej(10_000);
      vysledek = await volej("GET", `/api/nahrano?zmena=${zmena}`).catch(() => ({ stav: "nevim" }));
    }
    if (vysledek.stav === "hotovo") {
      if (!dialog.open) return app.oznam("Hotovo, úpravy jsou na webu.");
      return ukaz("Hotovo, je to na webu", h("p", {}, "Když uvidíš starou verzi, obnov stránku."), akce(naWeb(), zavrit("Zavřít")));
    }
    if (vysledek.stav === "chyba") {
      return ukaz(
        "Na web se to nenahrálo",
        h("p", {}, "Úpravy jsou v bezpečí na GitHubu, ale nahrání na hosting se nepovedlo. Na webu je pořád předchozí verze."),
        akce(h("a", { class: "tlacitko hlavni", href: vysledek.podrobnosti, target: "_blank", rel: "noopener" }, "Zobrazit chybu"), zavrit("Zavřít")),
      );
    }
    ukaz("Odesláno", h("p", {}, "Úpravy jsou odeslané, ale nejde ověřit, jestli už jsou vidět. Podívej se na web za pár minut."), akce(naWeb(), zavrit("Zavřít")));
  }

  return {
    get nahravaSe() {
      return Boolean(probiha);
    },
    async otevri() {
      if (probiha) return app.oznam("Předchozí úpravy se ještě nahrávají. Zkus to za chvilku.");
      if (await app.uloz({ ticho: true })) potvrzeni();
    },
  };
}
