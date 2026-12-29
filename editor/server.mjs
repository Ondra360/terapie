// Editor webu na tvém počítači: npm run editor → http://localhost:8090
// Uložit zapisuje jen do editor/koncept, na web změny pošle až Zveřejnit (web.mjs).
// Stejné akce pro editor na internetu dělá online/api/index.php.
import { exec } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { sablony } from "./sablony.mjs";
import { vytvorWeb } from "./web.mjs";

const koren = join(dirname(fileURLToPath(import.meta.url)), "..");
const koncept = join(koren, "editor", "koncept"); // rozdělaná stránka a fotky, které ještě nejsou na webu
const rozdelane = join(koncept, "rozdelane.json");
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

// Adresa → složka, ve které soubor je
const SLOZKY = {
  "/editor/lib/": join(koren, "lib"),
  "/editor/": join(koren, "editor", "klient"),
  "/img/": join(koren, "src", "img"),
};
const SOUBORY = {
  "/editor/": join(koren, "editor", "klient", "index.html"),
  "/favicon.png": join(koren, "src", "favicon.png"),
  "/editor/knihovny/nunjucks.js": join(koren, "node_modules", "nunjucks", "browser", "nunjucks.min.js"),
  "/editor/knihovny/markdown-it.js": join(koren, "node_modules", "markdown-it", "dist", "browser", "markdown-it.esm.min.mjs"),
};

const chyba = (stav, text) => Object.assign(new Error(text), { stav });
const nacti = (cesta) => readFile(cesta).catch(() => null);

async function telo(req, max) {
  const kusy = [];
  let velikost = 0;
  for await (const kus of req) {
    velikost += kus.length;
    if (velikost > max) throw chyba(413, "Soubor je moc velký.");
    kusy.push(kus);
  }
  return Buffer.concat(kusy);
}
const teloJson = async (req) => JSON.parse(await telo(req, 8 * 1024 * 1024));

// Nahrané fotky, které ještě nejsou na webu. Ty, co už tam jsou, uklidí.
async function nezverejneneFotky() {
  const [nahrane, naWebu] = await Promise.all([join(koncept, "img"), join(koren, "src", "img")].map((slozka) => readdir(slozka).catch(() => [])));
  await Promise.all(nahrane.filter((jmeno) => naWebu.includes(jmeno)).map((jmeno) => rm(join(koncept, "img", jmeno), { force: true })));
  return nahrane.filter((jmeno) => !naWebu.includes(jmeno));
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

const api = {
  async "GET obsah"() {
    const ulozene = await nacti(rozdelane);
    return {
      web: await web.precti(), // stránka tak, jak je na webu
      koncept: ulozene && JSON.parse(ulozene), // { obsah, zaklad }, zaklad = podoba webu, ze které úpravy vyšly
      fotky: await nezverejneneFotky(),
      verze: await seznamVerzi(),
      ...(await sablony()),
    };
  },

  async "PUT obsah"(req) {
    const { obsah, zaklad } = await teloJson(req);
    await mkdir(koncept, { recursive: true });
    await writeFile(rozdelane, JSON.stringify({ obsah, zaklad }));
    await zapisVerzi(obsah);
    return { verze: await seznamVerzi() };
  },

  // Pošle uložené změny na web. Když tam mezitím přibyla jiná verze, nic neodešle a vrátí ji.
  async "POST zverejnit"(req) {
    const { web: znama, soubory, pred, po } = await teloJson(req);
    await web.stahni();
    const aktualni = await web.precti();
    if (aktualni.zmena !== znama) return { web: aktualni };
    const nazvy = Object.keys(soubory);
    if (!nazvy.length || !nazvy.every((nazev) => Object.hasOwn(aktualni.soubory, nazev))) throw chyba(400, "Neznámý obsah.");
    const text = JSON.stringify(po);
    const fotky = (await nezverejneneFotky()).filter((jmeno) => text.includes(`/img/${jmeno}`));
    const zmena = await web.odesli([
      ...(await Promise.all(fotky.map(async (jmeno) => ({ cesta: `src/img/${jmeno}`, data: await readFile(join(koncept, "img", jmeno)) })))),
      ...nazvy.map((nazev) => ({ cesta: `src/_data/${nazev}.json`, data: soubory[nazev] })),
    ]);
    if (!(await verze()).some((v) => v.nazev && JSON.stringify(v.obsah) === JSON.stringify(pred))) await zapisVerzi(pred, "Web před zveřejněním");
    await zapisVerzi(po, "Zveřejněno na webu");
    await rm(rozdelane, { force: true });
    return { zmena, fotky: await nezverejneneFotky(), verze: await seznamVerzi() };
  },

  async "GET nahrano"(req, url) {
    const zmena = url.searchParams.get("zmena") ?? "";
    if (!/^[0-9a-f]{40}$/.test(zmena)) throw chyba(400, "Neznámá změna.");
    return web.stavNahravani(zmena);
  },

  async "GET verze"(req, url) {
    const nalezena = (await verze()).find((v) => v.id === url.searchParams.get("id"));
    if (!nalezena) throw chyba(404, "Tahle podoba už v historii není.");
    return { obsah: nalezena.obsah };
  },

  async "POST verze"(req, url) {
    await zapisVerzi(await teloJson(req), (url.searchParams.get("nazev") ?? "").trim().slice(0, 80));
    return { verze: await seznamVerzi() };
  },

  async "GET fotka"(req, url) {
    const jmeno = url.searchParams.get("jmeno");
    if (!(await nezverejneneFotky()).includes(jmeno)) throw chyba(404, "Fotka nenalezena.");
    return { data: await readFile(join(koncept, "img", jmeno)), typ: TYPY[extname(jmeno)] };
  },

  async "POST fotka"(req, url) {
    const [, jmeno, pripona] = (url.searchParams.get("jmeno") ?? "").match(/^([a-z0-9-]{1,60})(\.jpg|\.png)$/) ?? [];
    if (!jmeno) throw chyba(400, "Tenhle typ souboru nejde nahrát.");
    const data = await telo(req, MAX_FOTKA);
    await mkdir(join(koncept, "img"), { recursive: true });
    const nazev = `${jmeno}-${Date.now().toString(36)}${pripona}`;
    await writeFile(join(koncept, "img", nazev), data);
    return { nazev };
  },
};

async function statika(cesta) {
  if (SOUBORY[cesta]) return [SOUBORY[cesta], await nacti(SOUBORY[cesta])];
  const predpona = Object.keys(SLOZKY).find((p) => cesta.startsWith(p));
  if (!predpona) return [cesta, null];
  const soubor = normalize(join(SLOZKY[predpona], cesta.slice(predpona.length)));
  return [soubor, soubor.startsWith(SLOZKY[predpona] + sep) ? await nacti(soubor) : null];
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
    if (url.pathname === "/") return res.writeHead(302, { Location: "/editor/" }).end();
    if (url.pathname === "/editor/api/") {
      const akce = `${req.method} ${url.searchParams.get("akce")}`;
      if (!Object.hasOwn(api, akce)) return odpovez(404, '{"chyba":"Nenalezeno"}');
      const vysledek = await api[akce](req, url);
      return vysledek.typ ? odpovez(200, vysledek.data, vysledek.typ) : odpovez(200, JSON.stringify(vysledek));
    }
    if (req.method !== "GET") return odpovez(404, '{"chyba":"Nenalezeno"}');

    const [soubor, data] = await statika(decodeURIComponent(url.pathname));
    if (!data) return odpovez(404, "Nenalezeno", "text/plain; charset=utf-8");
    odpovez(200, data, TYPY[extname(soubor)] ?? "application/octet-stream");
  } catch (potiz) {
    if (!potiz.stav) console.error(potiz);
    odpovez(potiz.stav ?? 500, JSON.stringify({ chyba: potiz.stav ? potiz.message : "Něco se nepovedlo. Podrobnosti jsou v okně editoru." }));
  }
});

// Než se editor otevře, stáhne si aktuální podobu webu
await web.stahni().catch((potiz) => console.log(`Pozor, stránka v editoru nemusí být aktuální. ${potiz.message}`));

// Prohlížeč se otevře, až když editor opravdu běží (spustit-editor.cmd)
const otevri = () => process.argv.includes("--otevrit") && exec(`start "" http://localhost:${PORT}`);
server.on("error", (potiz) => {
  if (potiz.code !== "EADDRINUSE") throw potiz;
  console.log("Editor už běží v jiném okně.");
  otevri();
});
server.listen(PORT, "127.0.0.1", () => {
  console.log(`Editor běží na http://localhost:${PORT}\nVypneš ho zavřením tohoto okna.`);
  otevri();
});
