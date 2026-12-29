// Spojí rozdělané úpravy s tím, co mezitím přibylo na webu (třeba přes Pages CMS).
// Co změnila jen jedna strana, to platí. Když obě změnily totéž, vyhrává editor.
import { isDeepStrictEqual as stejne } from "node:util";

const jeObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export function sluc(zaklad, moje, naWebu) {
  if (stejne(moje, zaklad)) return naWebu;
  if (stejne(naWebu, zaklad) || stejne(naWebu, moje)) return moje;
  const vse = [zaklad, moje, naWebu];
  if (vse.every(jeObjekt)) {
    const klice = new Set([...Object.keys(moje), ...Object.keys(naWebu)]);
    return Object.fromEntries([...klice].map((k) => [k, sluc(zaklad[k], moje[k], naWebu[k])]).filter(([, hodnota]) => hodnota !== undefined));
  }
  if (vse.every(Array.isArray) && vse.every((x) => x.length === moje.length)) return moje.map((x, i) => sluc(zaklad[i], x, naWebu[i]));
  return moje;
}
