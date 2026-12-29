// Připraví složku _editor, ze které scripts/nahrat-editor.sh nahraje editor na zuzanaterapie.cz/editor/.
import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { sablony } from "../editor/sablony.mjs";

const CIL = "_editor";
const KNIHOVNY = {
  "nunjucks.js": "node_modules/nunjucks/browser/nunjucks.min.js",
  "markdown-it.js": "node_modules/markdown-it/dist/browser/markdown-it.esm.min.mjs",
};

await rm(CIL, { recursive: true, force: true });
await mkdir(`${CIL}/knihovny`, { recursive: true });
await cp("editor/online", CIL, { recursive: true });
await cp("editor/klient", CIL, { recursive: true });
await cp("lib", `${CIL}/lib`, { recursive: true });
for (const [nazev, zdroj] of Object.entries(KNIHOVNY)) await cp(zdroj, `${CIL}/knihovny/${nazev}`);
// Stránku editoru vydá index.php až po přihlášení
await rename(`${CIL}/index.html`, `${CIL}/soukrome/editor.html`);
await writeFile(`${CIL}/soukrome/sablony.json`, JSON.stringify(await sablony()));
