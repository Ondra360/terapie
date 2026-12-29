// Spojí rozdělané úpravy s tím, co mezitím přibylo na webu (třeba přes Pages CMS).
// Co změnila jen jedna strana, to platí. Když obě změnily totéž, vyhrává editor.
const jeObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

// Na pořadí klíčů nezáleží, Pages CMS je ukládá po svém
export function stejne(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => stejne(x, b[i]));
  if (!jeObjekt(a) || !jeObjekt(b)) return a === b;
  const klice = Object.keys(a);
  return klice.length === Object.keys(b).length && klice.every((k) => Object.hasOwn(b, k) && stejne(a[k], b[k]));
}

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
