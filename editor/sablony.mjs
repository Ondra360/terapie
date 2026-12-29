// Šablony a styly, ze kterých editor vykresluje stránku stejně jako sestavený web.
import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const nacti = async (nazvy, slozka) => Object.fromEntries(await Promise.all(nazvy.map(async (nazev) => [nazev, await readFile(join(slozka, nazev), "utf8")])));

export async function sablony() {
  const casti = (await readdir(join(src, "_includes", "casti"))).map((s) => `casti/${s}`);
  return {
    sablony: { ...(await nacti(["index.njk"], src)), ...(await nacti(casti, join(src, "_includes"))) },
    soubory: await nacti(["src/css/style.css", "src/css/kostky.css", "src/js/main.js"], join(src, "..")),
  };
}
