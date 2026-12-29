// Editor webu na tvém počítači: npm run editor → http://localhost:8090
// Uložit zapisuje jen do editor/koncept, na web změny pošle až Zveřejnit (web.mjs).
import { exec } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual as stejne } from "node:util";
import { doSouboru, zeSouboru } from "../lib/soubory.js";
import { sluc } from "./slouceni.mjs";
import { vytvorWeb } from "./web.mjs";

const koren = join(dirname(fileURLToPath(import.meta.url)), "..");
const naWebu = join(koren, "src", "_data"); // stránka tak, jak je na webu
const koncept = join(koren, "editor", "koncept"); // soubory, které se od webu liší
const zaklad = join(koncept, "zaklad"); // podoba webu, ze které rozdělané soubory vyšly
const historie = join(koren, "editor", "historie");
const MAX_AUTOMATICKYCH = 40; // starší podoby z ukládání se mažou, pojmenované zůstávají
const PORT = Number(process.env.PORT) || 8090;
const MAX_FOTKA = 10 * 1024 * 1024;
const web = vytvorWeb(koren);

const TYPY = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
const FOTKY = [".jpg", ".png", ".webp"];

// Adresa → složky, ve kterých se soubor hledá (první nalezený vyhrává)
const SLOZKY = {
  "/editor/": [join(koren, "editor", "klient")],
  "/lib/": [join(koren, "lib")],
  "/img/": [join(koncept, "img"), join(koren, "src", "img")],
};
const SOUBORY = {
  "/": join(koren, "editor", "klient", "index.html"),
  "/favicon.png": join(koren, "src", "favicon.png"),
  "/knihovny/nunjucks.js": join(koren, "node_modules", "nunjucks", "browser", "nunjucks.min.js"),
  "/knihovny/markdown-it.mjs": join(koren, "node_modules", "markdown-it", "dist", "browser", "markdown-it.esm.min.mjs"),
};

const nacti = (cesta) => readFile(cesta).catch(() => null);

async function nactiJson(slozka) {
  const soubory = (await readdir(slozka).catch(() => [])).filter((s) => s.endsWith(".json"));
  const dvojice = soubory.map(async (s) => [basename(s, ".json"), zeSouboru(await readFile(join(slozka, s), "utf8"))]);
  return Object.fromEntries(await Promise.all(dvojice));
}

/* ---------- rozdělané změny ---------- */
async function ulozSoubor(nazev, data, web) {
  if (stejne(data, web)) {
    await Promise.all([koncept, zaklad].map((slozka) => rm(join(slozka, `${nazev}.json`), { force: true })));
    return;
  }
  await mkdir(zaklad, { recursive: true });
  await writeFile(join(koncept, `${nazev}.json`), doSouboru(data));
  await writeFile(join(zaklad, `${nazev}.json`), doSouboru(web));
}

// Rozdělané změny postaví na podobu, která je na webu teď
async function srovnejKoncept() {
  const [web, moje, puvodni] = await Promise.all([naWebu, koncept, zaklad].map(nactiJson));
  for (const [nazev, data] of Object.entries(moje)) await ulozSoubor(nazev, sluc(puvodni[nazev] ?? web[nazev], data, web[nazev]), web[nazev]);
}

// Fotky, které jsou zatím jen v tomhle počítači a stránka je používá
async function noveFotky(obsah) {
  const pouzite = new Set([...JSON.stringify(obsah).matchAll(/\/img\/([\w.-]+)/g)].map(([, jmeno]) => jmeno));
  const mistni = await readdir(join(koncept, "img")).catch(() => []);
  return mistni.filter((jmeno) => pouzite.has(jmeno));
}

async function sablony() {
  const src = join(koren, "src");
  const casti = (await readdir(join(src, "_includes", "casti"))).map((s) => [`casti/${s}`, join(src, "_includes", "casti", s)]);
  const vse = [["index.njk", join(src, "index.njk")], ...casti];
  return Object.fromEntries(await Promise.all(vse.map(async ([nazev, cesta]) => [nazev, await readFile(cesta, "utf8")])));
}

async function telo(req, max) {
  const kusy = [];
  let velikost = 0;
  for await (const kus of req) {
    velikost += kus.length;
    if (velikost > max) throw Object.assign(new Error("Soubor je moc velký."), { stav: 413 });
    kusy.push(kus);
  }
  return Buffer.concat(kusy);
}

/* ---------- historie: jeden soubor = jedna uložená podoba stránky ---------- */
async function verze() {
  const soubory = (await readdir(historie).catch(() => [])).filter((s) => /^\d+\.json$/.test(s));
  const vse = await Promise.all(soubory.map(async (s) => ({ id: basename(s, ".json"), ...JSON.parse(await readFile(join(historie, s), "utf8")) })));
  return vse.sort((a, b) => b.id - a.id);
}

async function zapisVerzi(obsah, nazev) {
  const vse = await verze();
  if (!nazev && vse[0] && JSON.stringify(vse[0].obsah) === JSON.stringify(obsah)) return;
  await mkdir(historie, { recursive: true });
  const id = Math.max(Date.now(), Number(vse[0]?.id ?? 0) + 1); // dvě podoby zapsané hned po sobě se nesmí přepsat
  await writeFile(join(historie, `${id}.json`), JSON.stringify({ nazev: nazev || null, obsah }));
  const stare = vse.filter((v) => !v.nazev).slice(MAX_AUTOMATICKYCH - 1);
  await Promise.all(stare.map((v) => rm(join(historie, `${v.id}.json`), { force: true })));
}

const seznamVerzi = async () => (await verze()).map(({ id, nazev }) => ({ id, nazev }));

async function nactiObsah(req) {
  const obsah = JSON.parse(await telo(req, 4 * 1024 * 1024));
  const zname = await nactiJson(naWebu);
  if (!jeObjekt(obsah) || !Object.entries(obsah).every(([nazev, data]) => Object.hasOwn(zname, nazev) && jeObjekt(data))) {
    throw Object.assign(new Error("Neznámý obsah."), { stav: 400 });
  }
  return { obsah, zname };
}

const jeObjekt = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

const api = {
  async "GET /api/obsah"() {
    const original = await nactiJson(naWebu);
    return {
      obsah: { ...original, ...(await nactiJson(koncept)) },
      puvodni: original, // stránka tak, jak je na webu
      verze: await seznamVerzi(),
      sablony: await sablony(),
      soubory: {
        "src/css/style.css": await readFile(join(koren, "src", "css", "style.css"), "utf8"),
        "src/css/kostky.css": await readFile(join(koren, "src", "css", "kostky.css"), "utf8"),
        "src/js/main.js": await readFile(join(koren, "src", "js", "main.js"), "utf8"),
      },
    };
  },

  async "PUT /api/obsah"(req) {
    const { obsah, zname } = await nactiObsah(req);
    for (const [nazev, data] of Object.entries(obsah)) await ulozSoubor(nazev, data, zname[nazev]);
    await zapisVerzi(obsah);
    return { verze: await seznamVerzi() };
  },

  // Pošle uložené změny na web. Vrátí zmenaNaWebu, když na webu mezitím přibylo něco, co člověk ještě neviděl.
  async "POST /api/zverejnit"(req) {
    const { obsah, zname } = await nactiObsah(req);
    await web.stahni();
    const aktualni = await nactiJson(naWebu);
    if (!stejne(zname, aktualni)) {
      await srovnejKoncept();
      return { zmenaNaWebu: true };
    }
    const zmenene = Object.entries(obsah).filter(([nazev, data]) => !stejne(data, aktualni[nazev]));
    if (!zmenene.length) throw Object.assign(new Error("Na webu už je přesně tohle."), { stav: 400 });
    const fotky = await noveFotky(obsah);
    const zmena = await web.odesli(
      [
        ...(await Promise.all(fotky.map(async (jmeno) => ({ cesta: `src/img/${jmeno}`, data: await readFile(join(koncept, "img", jmeno)) })))),
        ...zmenene.map(([nazev, data]) => ({ cesta: `src/_data/${nazev}.json`, data: doSouboru(data) })),
      ],
      "Úprava webu ve vizuálním editoru",
    );
    const znama = (await verze()).some((v) => v.nazev && stejne({ ...aktualni, ...v.obsah }, aktualni));
    if (!znama) await zapisVerzi(aktualni, "Web před zveřejněním");
    await zapisVerzi(obsah, "Zveřejněno na webu");
    await srovnejKoncept();
    await Promise.all(fotky.map((jmeno) => rm(join(koncept, "img", jmeno), { force: true })));
    return { zmena, verze: await seznamVerzi() };
  },

  async "GET /api/nahrano"(req, url) {
    const zmena = url.searchParams.get("zmena") ?? "";
    if (!/^[0-9a-f]{40}$/.test(zmena)) throw Object.assign(new Error("Neznámá změna."), { stav: 400 });
    return web.stavNahravani(zmena);
  },

  async "GET /api/verze"(req, url) {
    const nalezena = (await verze()).find((v) => v.id === url.searchParams.get("id"));
    if (!nalezena) throw Object.assign(new Error("Tahle podoba už v historii není."), { stav: 404 });
    return { obsah: nalezena.obsah };
  },

  async "POST /api/verze"(req, url) {
    const { obsah } = await nactiObsah(req);
    await zapisVerzi(obsah, String(url.searchParams.get("nazev") ?? "").trim().slice(0, 80));
    return { verze: await seznamVerzi() };
  },

  async "POST /api/fotka"(req, url) {
    const jmeno = String(url.searchParams.get("jmeno") ?? "");
    const pripona = extname(jmeno).toLowerCase();
    if (!FOTKY.includes(pripona)) throw Object.assign(new Error("Tenhle typ souboru nejde nahrát."), { stav: 400 });
    const zaklad = basename(jmeno, extname(jmeno)).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "fotka";
    const data = await telo(req, MAX_FOTKA);
    await mkdir(join(koncept, "img"), { recursive: true });
    const nazev = `${zaklad}-${Date.now().toString(36)}${pripona}`;
    await writeFile(join(koncept, "img", nazev), data);
    return { src: `/img/${nazev}` };
  },
};

async function statika(cesta) {
  if (SOUBORY[cesta]) return [SOUBORY[cesta], await nacti(SOUBORY[cesta])];
  const predpona = Object.keys(SLOZKY).find((p) => cesta.startsWith(p));
  if (!predpona) return [cesta, null];
  for (const slozka of SLOZKY[predpona]) {
    const soubor = normalize(join(slozka, cesta.slice(predpona.length)));
    if (!soubor.startsWith(slozka + sep)) continue;
    const data = await nacti(soubor);
    if (data) return [soubor, data];
  }
  return [cesta, null];
}

const server = createServer(async (req, res) => {
  const odpovez = (stav, data, typ = "application/json; charset=utf-8") => {
    res.writeHead(stav, { "Content-Type": typ, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(data);
  };
  try {
    // Jen z tohoto počítače. Cizí stránka v prohlížeči nemůže editor ovládat ani číst.
    if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return odpovez(403, '{"chyba":"Zakázáno"}');
    if (req.method !== "GET" && req.headers["x-editor"] !== "1") return odpovez(403, '{"chyba":"Zakázáno"}');

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const akce = api[`${req.method} ${url.pathname}`];
    if (akce) return odpovez(200, JSON.stringify(await akce(req, url)));
    if (req.method !== "GET") return odpovez(404, '{"chyba":"Nenalezeno"}');

    const [soubor, data] = await statika(decodeURIComponent(url.pathname));
    if (!data) return odpovez(404, "Nenalezeno", "text/plain; charset=utf-8");
    odpovez(200, data, TYPY[extname(soubor)] ?? "application/octet-stream");
  } catch (chyba) {
    if (!chyba.stav) console.error(chyba);
    odpovez(chyba.stav ?? 500, JSON.stringify({ chyba: chyba.stav ? chyba.message : "Něco se nepovedlo. Podrobnosti jsou v okně editoru." }));
  }
});

// Než se editor otevře, stáhne si aktuální podobu webu a rozdělané změny postaví na ni.
await srovnejKoncept();
await web.stahni().then(srovnejKoncept, (chyba) => console.log(`Pozor, stránka v editoru nemusí být aktuální. ${chyba.message}`));
const ulozene = await nactiJson(koncept);
if (Object.keys(ulozene).length) await zapisVerzi({ ...(await nactiJson(naWebu)), ...ulozene });

// Prohlížeč se otevře, až když editor opravdu běží (spustit-editor.cmd)
const otevri = () => process.argv.includes("--otevrit") && exec(`start "" http://localhost:${PORT}`);
server.on("error", (chyba) => {
  if (chyba.code !== "EADDRINUSE") throw chyba;
  console.log("Editor už běží v jiném okně.");
  otevri();
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Editor běží na http://localhost:${PORT}\nVypneš ho zavřením tohoto okna.`);
  otevri();
});
