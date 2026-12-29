// Editor na internetu proti nahrazenému GitHubu. Potřebuje PHP a složku _editor (scripts/sestav-editor.mjs).
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";

const PHP = process.env.PHP ?? "php";
const HESLO = "zkusebni-heslo-editoru";
const FOTKA = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

let koren, adresa, php, github, cookie, nastaveni;
const repo = {};

const falesnyGithub = createServer(async (req, res) => {
  let telo = "";
  for await (const kus of req) telo += kus;
  const { query, variables } = JSON.parse(telo);
  const odpovez = (stav, data) => res.writeHead(stav, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  if (req.headers.authorization !== "Bearer zkusebni-klic") return odpovez(401, { message: "Bad credentials" });
  if (query.startsWith("query")) {
    assert.deepEqual(variables, { vetev: "refs/heads/main", vlastnik: "nekdo", nazev: "web" });
    const entries = Object.entries(repo.soubory).map(([nazev, text]) => ({ name: `${nazev}.json`, object: { text } }));
    return odpovez(200, { data: { repository: { ref: { target: { oid: repo.zmena, file: { object: { entries } } } } } } });
  }
  const { branch, expectedHeadOid, fileChanges } = variables.vstup;
  assert.deepEqual(branch, { repositoryNameWithOwner: "nekdo/web", branchName: "main" });
  if (repo.predbehnuto || expectedHeadOid !== repo.zmena) {
    repo.predbehnuto = false;
    return odpovez(200, { data: { createCommitOnBranch: null }, errors: [{ type: "STALE_DATA", message: "Expected branch to point to…" }] });
  }
  repo.odeslano = Object.fromEntries(fileChanges.additions.map(({ path, contents }) => [path, Buffer.from(contents, "base64")]));
  repo.zmena = "b".repeat(40);
  odpovez(200, { data: { createCommitOnBranch: { commit: { oid: repo.zmena } } } });
});

const nasloukej = (server) => new Promise((hotovo) => server.listen(0, "127.0.0.1", () => hotovo(server.address().port)));

const prihlas = (heslo) => fetch(`${adresa}/editor/`, { method: "POST", redirect: "manual", body: new URLSearchParams({ heslo }) });

const cookies = (odpoved) => odpoved.headers.getSetCookie().map((c) => c.split(";")[0]);
const otevri = async (cookie) => {
  const odpoved = await fetch(`${adresa}/editor/`, { headers: { Cookie: cookie } });
  return { odpoved, editor: /editor\.js/.test(await odpoved.text()) };
};

async function volej(metoda, akce, { telo, hlavicky = {}, ...parametry } = {}) {
  const odpoved = await fetch(`${adresa}/editor/api/?${new URLSearchParams({ akce, ...parametry })}`, {
    method: metoda,
    headers: { Cookie: cookie, "X-Editor": "1", ...hlavicky },
    body: telo === undefined || Buffer.isBuffer(telo) ? telo : JSON.stringify(telo),
  });
  return { stav: odpoved.status, typ: odpoved.headers.get("content-type"), data: Buffer.from(await odpoved.arrayBuffer()) };
}
const volejJson = async (...args) => {
  const { stav, data } = await volej(...args);
  return { stav, ...JSON.parse(data) };
};

before(async () => {
  koren = await mkdtemp(join(tmpdir(), "editor-online-"));
  await cp("_editor", join(koren, "editor"), { recursive: true });
  await mkdir(join(koren, "img"));
  const env = { ...process.env, EDITOR_HESLO: HESLO, EDITOR_KLIC: "zkusebni-klic", GITHUB_REPOSITORY: "nekdo/web" };
  github = await nasloukej(falesnyGithub);
  nastaveni = execFileSync(PHP, ["scripts/nastaveni-editoru.php"], { env, encoding: "utf8" }).replace(/\}$/, `,"github":"http://127.0.0.1:${github}/graphql"}`);
  assert.ok(!nastaveni.includes(HESLO), "heslo nesmí být v nastavení čitelné");

  const volny = createServer();
  const port = await nasloukej(volny);
  await new Promise((hotovo) => volny.close(hotovo));
  adresa = `http://127.0.0.1:${port}`;
  php = spawn(PHP, ["-S", `127.0.0.1:${port}`, "-t", koren], { stdio: "ignore" });
  for (let i = 0; i < 50 && !(await fetch(adresa).catch(() => null)); i++) await new Promise((r) => setTimeout(r, 100));
});

after(async () => {
  falesnyGithub.close();
  php.kill();
  await new Promise((hotovo) => php.once("exit", hotovo));
  await rm(koren, { recursive: true, force: true });
});

const soukrome = (...cesta) => join(koren, "editor", "soukrome", ...cesta);

beforeEach(async () => {
  Object.assign(repo, { zmena: "a".repeat(40), soubory: { uvod: '{\n  "title": "Terapie"\n}\n', stranka: '{"vlastni":{},"skryte":[]}' }, odeslano: null, predbehnuto: false });
  await Promise.all(["rozdelane.json", "historie", "img", "pokusy.json", "zmena.txt"].map((s) => rm(soukrome(s), { recursive: true, force: true })));
  await writeFile(soukrome("nastaveni.php"), nastaveni);
  cookie = cookies(await prihlas(HESLO))[0];
});

test("bez nastavení se nejde přihlásit a akce nefungují", async () => {
  await rm(soukrome("nastaveni.php"));
  const stranka = await fetch(`${adresa}/editor/`);
  assert.equal(stranka.status, 503);
  assert.match(await stranka.text(), /ještě není zapnutý/);
  assert.equal((await prihlas("")).status, 503);
  assert.equal((await volej("GET", "obsah")).stav, 401);
});

test("bez hesla je vidět jen přihlášení", async () => {
  const stranka = await (await fetch(`${adresa}/editor/`)).text();
  assert.match(stranka, /type="password"/);
  assert.doesNotMatch(stranka, /editor\.js/);
  for (const [metoda, akce] of [["GET", "obsah"], ["PUT", "obsah"], ["POST", "zverejnit"], ["GET", "verze"], ["POST", "verze"], ["POST", "fotka"], ["GET", "fotka"], ["GET", "nahrano"]]) {
    for (const podvrh of ["", "editor_webu=", "editor_webu=9999999999.", `editor_webu=9999999999.${"0".repeat(64)}`, "editor_webu[]=1"]) {
      assert.equal((await volej(metoda, akce, { hlavicky: { Cookie: podvrh } })).stav, 401, `${metoda} ${akce} ${podvrh}`);
    }
  }
});

test("správné heslo pustí do editoru, špatné ne", async () => {
  const spatne = await prihlas("spatne");
  assert.equal(spatne.status, 403);
  assert.equal(spatne.headers.get("set-cookie"), null);
  const spravne = await prihlas(HESLO);
  assert.equal(spravne.status, 303);
  for (const c of spravne.headers.getSetCookie()) assert.match(c, /^editor_\w+=\d+\.\w{64}; path=\/editor\/; HttpOnly; SameSite=Lax$/i);
  assert.ok((await otevri(cookies(spravne).join("; "))).editor);
});

test("při dalším otevření chce heslo znovu, rozdělaná práce běží dál", async () => {
  const [prace, vstup] = cookies(await prihlas(HESLO));
  const { odpoved } = await otevri(`${prace}; ${vstup}`);
  assert.match(odpoved.headers.get("set-cookie"), /editor_vstup=(deleted)?;.*expires=Thu, 01.Jan.1970/i);
  assert.equal((await otevri(prace)).editor, false);
  assert.equal((await otevri(vstup)).editor, false);
  assert.equal((await otevri(`${prace}; ${prace.replace("webu", "vstup")}`)).editor, false, "jedna cookie nejde vydávat za druhou");
  cookie = prace;
  assert.equal((await volej("GET", "obsah")).stav, 200);
});

test("po osmi špatných heslech nepustí ani správné", async () => {
  for (let i = 0; i < 8; i++) assert.equal((await prihlas("spatne")).status, 403);
  assert.equal((await prihlas(HESLO)).status, 429);
});

test("zámek po 30 sekundách povolí jeden další pokus", async () => {
  const uplynulo = async (sekund) => {
    const pokusy = JSON.parse(await readFile(soukrome("pokusy.json"), "utf8"));
    for (const casy of Object.values(pokusy)) for (const i in casy) casy[i] -= sekund;
    await writeFile(soukrome("pokusy.json"), JSON.stringify(pokusy));
  };
  for (let i = 0; i < 8; i++) await prihlas("spatne");
  await uplynulo(20);
  assert.equal((await prihlas(HESLO)).status, 429);
  await uplynulo(11);
  assert.equal((await prihlas("spatne")).status, 403);
  assert.equal((await prihlas(HESLO)).status, 429, "další špatné heslo zase zamkne");
  await uplynulo(31);
  assert.equal((await prihlas(HESLO)).status, 303);
  assert.equal((await prihlas("spatne")).status, 403, "po přihlášení se počítá od začátku");
});

test("prošlé přihlášení a přihlášení se starým heslem neplatí", async () => {
  const [platiDo, podpis] = cookie.split("=")[1].split(".");
  assert.equal((await volej("GET", "obsah", { hlavicky: { Cookie: `editor_webu=${Number(platiDo) + 1}.${podpis}` } })).stav, 401);
  await writeFile(soukrome("nastaveni.php"), nastaveni.replace(/\$2y\$12\$.{53}/, (otisk) => otisk.slice(0, -1) + (otisk.endsWith("a") ? "b" : "a")));
  assert.equal((await volej("GET", "obsah")).stav, 401);
});

test("cizí stránka nemůže za přihlášeného nic změnit", async () => {
  for (const [metoda, akce] of [["PUT", "obsah"], ["POST", "zverejnit"], ["POST", "verze"], ["POST", "fotka"], ["POST", "odhlasit"]]) {
    assert.equal((await volej(metoda, akce, { telo: {}, hlavicky: { "X-Editor": "" } })).stav, 403);
  }
});

test("uloží rozdělanou stránku beze změny a zapíše ji do historie", async () => {
  const obsah = { uvod: { title: "Nadpis „X“ / </script> \u2028 😀", velikost: 1.1, prazdne: {}, seznam: [] }, stranka: { vlastni: {}, skryte: [] } };
  const zaklad = { uvod: { title: "Terapie" }, stranka: { vlastni: {}, skryte: [] } };
  assert.equal((await volejJson("PUT", "obsah", { telo: { obsah, zaklad } })).verze.length, 1);
  assert.equal((await volejJson("PUT", "obsah", { telo: { obsah, zaklad } })).verze.length, 1, "stejná podoba se nezapisuje dvakrát");
  const nactene = await volejJson("GET", "obsah");
  assert.deepEqual(nactene.koncept, { obsah, zaklad });
  assert.deepEqual(nactene.web, { zmena: repo.zmena, soubory: repo.soubory });
  assert.ok(nactene.sablony["index.njk"] && nactene.soubory["src/css/style.css"] && nactene.prihlaseni);
  assert.deepEqual((await volejJson("GET", "verze", { id: nactene.verze[0].id })).obsah, obsah);
  assert.equal(repo.odeslano, null, "Uložit nesmí nic poslat na web");
});

test("historie si pamatuje 40 uložení a všechny pojmenované podoby", async () => {
  await volejJson("POST", "verze", { nazev: "Moje ř", telo: { i: -1 } });
  let posledni;
  for (let i = 0; i < 43; i++) posledni = await volejJson("PUT", "obsah", { telo: { obsah: { i }, zaklad: {} } });
  assert.equal(posledni.verze.length, 41);
  assert.equal(posledni.verze.at(-1).nazev, "Moje ř");
  assert.deepEqual((await volejJson("GET", "verze", { id: posledni.verze[0].id })).obsah, { i: 42 });
});

test("zveřejní jen změněné soubory a použité fotky", async () => {
  const { nazev } = await volejJson("POST", "fotka", { jmeno: "leto.png", telo: FOTKA });
  const { nazev: nepouzita } = await volejJson("POST", "fotka", { jmeno: "jina.png", telo: FOTKA });
  const ukazka = await volej("GET", "fotka", { jmeno: nazev });
  assert.equal(ukazka.typ, "image/png");
  assert.deepEqual(ukazka.data, FOTKA);

  const pred = { uvod: { title: "Terapie" } };
  const po = { uvod: { title: "Nové", src: `/img/${nazev}` } };
  await volejJson("PUT", "obsah", { telo: { obsah: po, zaklad: pred } });
  const text = `{\n  "title": "Nové",\n  "src": "/img/${nazev}"\n}\n`;
  const odpoved = await volejJson("POST", "zverejnit", { telo: { web: repo.zmena, soubory: { uvod: text }, pred, po } });
  assert.equal(odpoved.zmena, "b".repeat(40));
  assert.deepEqual(Object.keys(repo.odeslano).sort(), ["src/_data/uvod.json", `src/img/${nazev}`]);
  assert.equal(repo.odeslano["src/_data/uvod.json"].toString(), text);
  assert.deepEqual(repo.odeslano[`src/img/${nazev}`], FOTKA);
  assert.deepEqual(odpoved.verze.map((v) => v.nazev), ["Zveřejněno na webu", "Web před zveřejněním", null]);
  assert.equal((await volejJson("GET", "obsah")).koncept, null);

  // Fotka je v editoru vidět, dokud ji hosting nemá
  assert.deepEqual(odpoved.fotky.sort(), [nazev, nepouzita].sort());
  await writeFile(join(koren, "img", nazev), FOTKA);
  assert.deepEqual((await volejJson("GET", "obsah")).fotky, [nepouzita]);
  assert.deepEqual(await readdir(soukrome("img")), [nepouzita]);
});

test("když je na webu novější verze, nic neodešle a vrátí ji", async () => {
  const telo = { web: "c".repeat(40), soubory: { uvod: "{}" }, pred: {}, po: {} };
  assert.deepEqual((await volejJson("POST", "zverejnit", { telo })).web, { zmena: repo.zmena, soubory: repo.soubory });
  repo.predbehnuto = true; // někdo stihne zveřejnit přesně mezi kontrolou a odesláním
  assert.equal((await volejJson("POST", "zverejnit", { telo: { ...telo, web: repo.zmena } })).web.zmena, repo.zmena);
  assert.equal(repo.odeslano, null);
  assert.deepEqual((await volejJson("GET", "obsah")).verze, []);
});

test("na GitHub nepustí nic jiného než texty webu", async () => {
  for (const soubory of [{ "../../scripts/nahrat": "{}" }, { novy: "{}" }, { uvod: "neni json" }, { uvod: "[]" }, { uvod: { a: 1 } }, {}]) {
    const { stav } = await volejJson("POST", "zverejnit", { telo: { web: repo.zmena, soubory, pred: {}, po: {} } });
    assert.equal(stav, 400, JSON.stringify(soubory));
  }
  assert.equal(repo.odeslano, null);
});

test("nahrát jde jen opravdová fotka", async () => {
  for (const [jmeno, telo] of [["a.php", FOTKA], ["../a.png", FOTKA], ["a.png\n", FOTKA], ["a.jpg", FOTKA], ["a.png", Buffer.from("<?php echo 1;")]]) {
    assert.equal((await volejJson("POST", "fotka", { jmeno, telo })).stav, 400, jmeno);
  }
  assert.equal((await volejJson("GET", "fotka", { jmeno: "../nastaveni.php" })).stav, 404);
  assert.equal((await volejJson("GET", "verze", { id: "../rozdelane" })).stav, 404);
});

test("pozná, že je nová verze nahraná na hostingu", async () => {
  const zmena = "d".repeat(40);
  assert.equal((await volejJson("GET", "nahrano", { zmena })).stav, "ceka");
  assert.equal((await volejJson("GET", "nahrano")).stav, "ceka");
  await writeFile(soukrome("zmena.txt"), `${zmena}\n`);
  assert.equal(JSON.parse((await volej("GET", "nahrano", { zmena })).data).stav, "hotovo");
});

test("srozumitelně řekne, proč nejde GitHub", async () => {
  await writeFile(soukrome("nastaveni.php"), nastaveni.replace("zkusebni-klic", "prosly"));
  cookie = cookies(await prihlas(HESLO))[0];
  assert.match((await volejJson("GET", "obsah")).chyba, /Klíč ke GitHubu neplatí/);
  await writeFile(soukrome("nastaveni.php"), nastaveni.replace(`:${github}/`, ":1/"));
  cookie = cookies(await prihlas(HESLO))[0];
  assert.match((await volejJson("GET", "obsah")).chyba, /ve Firewallu povolená adresa api\.github\.com/);
});

test("odhlášení smaže přihlášení", async () => {
  const odpoved = await fetch(`${adresa}/editor/api/?akce=odhlasit`, { method: "POST", headers: { Cookie: cookie, "X-Editor": "1" } });
  assert.match(odpoved.headers.get("set-cookie"), /editor_webu=(deleted)?;.*expires=Thu, 01.Jan.1970/i);
});
