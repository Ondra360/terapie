// Okénko „Co přidat“, které se otevře u tlačítka plus.
import { KOSTKY, SESTAVY, smiSem } from "./kostky.js";
import { h, ikona } from "./prvky.js";

export function vytvorNabidku(app, okno) {
  const mrizka = (nadpis, polozky, { cestaSeznamu, index }) => {
    const povolene = polozky.map((p) => ({ ...p, kostky: p.nova() })).filter((p) => smiSem(cestaSeznamu, p.kostky));
    if (!povolene.length) return null;
    return h(
      "section",
      {},
      h("h3", {}, nadpis),
      h(
        "div",
        { class: "mrizka" },
        povolene.map(({ nazev, ikona: obrazek, kostky }) =>
          h(
            "button",
            {
              type: "button",
              onclick: () => {
                okno.hidePopover();
                app.kostky.vloz(cestaSeznamu, index, kostky);
              },
            },
            ikona(obrazek),
            nazev,
          ),
        ),
      ),
    );
  };

  return {
    // kotva = poloha tlačítka v okně editoru
    otevri(misto, kotva) {
      const jednotlive = Object.entries(KOSTKY).map(([druh, { nazev, nova }]) => ({ nazev, ikona: druh, nova: () => [nova()] }));
      okno.replaceChildren(...[mrizka("Co přidat", jednotlive, misto), mrizka("Hotové sestavy", SESTAVY, misto)].filter(Boolean));
      okno.showPopover();
      const { width, height } = okno.getBoundingClientRect();
      const okraj = 10;
      const vlevo = Math.min(Math.max(okraj, (kotva.left + kotva.right - width) / 2), innerWidth - width - okraj);
      const pod = kotva.bottom + 8;
      const nahore = pod + height + okraj <= innerHeight ? pod : Math.max(okraj, kotva.top - height - 8 >= okraj ? kotva.top - height - 8 : innerHeight - height - okraj);
      Object.assign(okno.style, { left: `${vlevo}px`, top: `${nahore}px` });
      okno.querySelector("button").focus({ focusVisible: false });
    },
    zavri: () => okno.matches(":popover-open") && okno.hidePopover(),
  };
}
