// Spojení editoru s webem přes větev main na GitHubu.
// Co se v ní objeví, to .github/workflows/web.yml sestaví a nahraje na hosting.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const hlaska = (text) => Object.assign(new Error(text), { stav: 409 });

export function vytvorWeb(koren) {
  // vstup = co příkaz dostane na standardní vstup, promenne = proměnné prostředí navíc
  const git = (argumenty, { vstup, promenne } = {}) =>
    new Promise((hotovo, selhalo) => {
      const nastaveni = { cwd: koren, windowsHide: true, timeout: 120_000, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", ...promenne } };
      const proces = execFile("git", argumenty, nastaveni, (chyba, vystup) => (chyba ? selhalo(chyba) : hotovo(vystup.trim())));
      proces.stdin.end(vstup);
    });

  // Stáhne z GitHubu stránku tak, jak je teď na webu.
  async function stahni() {
    if ((await git(["branch", "--show-current"])) !== "main") throw hlaska("Složka editoru není přepnutá na hlavní verzi webu (větev main).");
    await git(["fetch", "--quiet", "origin", "main"]).catch((chyba) => {
      console.error(chyba.message);
      throw hlaska("Nejde se spojit s GitHubem. Zkontroluj internet a zkus to znovu.");
    });
    const kZapsani = await git(["status", "--porcelain", "--untracked-files=no", "--", "src"]);
    const navic = await git(["rev-list", "--count", "origin/main..HEAD"]);
    if (kZapsani || navic !== "0") throw hlaska("Ve složce webu jsou rozdělané úpravy mimo editor. Nejdřív je potřeba je dokončit.");
    await git(["merge", "--ff-only", "--quiet", "origin/main"]);
  }

  // Stránka tak, jak je na webu: poslední změna a texty ze src/_data
  async function precti() {
    const slozka = join(koren, "src", "_data");
    const nazvy = (await readdir(slozka)).filter((s) => s.endsWith(".json"));
    const texty = await Promise.all(nazvy.map((s) => readFile(join(slozka, s), "utf8")));
    return { zmena: await git(["rev-parse", "HEAD"]), soubory: Object.fromEntries(nazvy.map((s, i) => [basename(s, ".json"), texty[i]])) };
  }

  // Zapíše soubory jako jednu změnu a pošle ji na GitHub. Dokud ji GitHub nepřijme, ve složce se nic nezmění.
  async function odesli(soubory) {
    const docasna = await mkdtemp(join(tmpdir(), "editor-webu-"));
    try {
      const promenne = { GIT_INDEX_FILE: join(docasna, "index") };
      await git(["read-tree", "HEAD"], { promenne });
      for (const { cesta, data } of soubory) {
        const otisk = await git(["hash-object", "-w", "--stdin"], { vstup: data });
        await git(["update-index", "--add", "--cacheinfo", `100644,${otisk},${cesta}`], { promenne });
      }
      const strom = await git(["write-tree"], { promenne });
      const zmena = await git(["commit-tree", strom, "-p", "HEAD", "-m", "Úprava webu ve vizuálním editoru"]);
      await git(["push", "--quiet", "origin", `${zmena}:refs/heads/main`]).catch((chyba) => {
        console.error(chyba.message);
        throw hlaska("GitHub změny nepřijal, na webu se nic nezměnilo. Zkus to za chvíli znovu.");
      });
      await git(["merge", "--ff-only", "--quiet", zmena]);
      return zmena;
    } finally {
      await rm(docasna, { recursive: true, force: true });
    }
  }

  // "ceka" | "hotovo" | "chyba" | "nevim". Nahrávání končí úspěchem, až když je nová verze opravdu vidět na webu.
  async function stavNahravani(zmena) {
    const repozitar = (await git(["remote", "get-url", "origin"])).match(/github\.com[/:](.+?)(?:\.git)?$/)?.[1];
    if (!repozitar) return { stav: "nevim" };
    const adresa = `https://api.github.com/repos/${repozitar}/actions/workflows/web.yml/runs?head_sha=${zmena}&per_page=1`;
    const odpoved = await fetch(adresa, { headers: { Accept: "application/vnd.github+json", "User-Agent": "editor-webu" }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!odpoved?.ok) return { stav: "nevim" };
    const [beh] = (await odpoved.json()).workflow_runs;
    if (beh?.status !== "completed") return { stav: "ceka" };
    return { stav: beh.conclusion === "success" ? "hotovo" : "chyba", podrobnosti: beh.html_url };
  }

  return { stahni, precti, odesli, stavNahravani };
}
