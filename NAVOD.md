# Web Zuzany Krásové – návod

## Jak upravit text

1. Otevři <https://app.pagescms.org> a přihlas se.
2. Vyber repozitář **terapie**.
3. Vlevo klikni na část webu, třeba *Workshopy* nebo *Kontakt*.
4. Přepiš text a klikni na **Save**.

Změna je na <https://zuzanaterapie.cz> do pár minut. Nic dalšího není potřeba.

### Jak psát

- Prázdný řádek = nový odstavec.
- `**slovo**` = **tučně**.
- Řádek začínající `- ` = odrážka (ve workshopech).
- Hvězdičky ✧ u témat a bodů a čísla workshopů se doplňují samy.
- Fotky před nahráním zmenši, ideálně do 500 kB, ať se web načítá rychle.

## Vizuální editor

Otevři <https://zuzanaterapie.cz/editor/> a přihlas se heslem. Nejlíp se s ním pracuje na počítači. Na počítači s touhle složkou jde editor spustit i bez hesla dvojklikem na `spustit-editor.cmd`.

Otevře se stránka, kterou jde upravovat přímo: klikneš na text a přepíšeš ho, přetáhneš položku jinam, změníš barvu nebo velikost, přidáš část stránky nebo položku menu.

- **Přidat něco nového:** najeď myší na místo, kam to má přijít, a klikni na oranžové **+ Přidat**. Na výběr je text, nadpis, štítky, odkaz, tlačítko, fotka, rámeček, rozbalovací část, sloupce, údaje, citát, čára, mezera a hotové sestavy (třeba tři boxy vedle sebe nebo ceník). Totéž nabízí tlačítko v pravém panelu.
- Rámečky, sloupce a rozbalovací části jde plnit dalšími věcmi. U workshopu jde přidávat na zavřenou kartu (třeba štítky) i do rozbaleného obsahu.
- **Odkaz v textu:** označ slovo a klikni v černé liště na řetízek.
- **Uložit** ukládá jen v editoru, na webu se nic nezmění. Editor na internetu a editor v počítači mají rozdělané úpravy každý svoje.
- **Zveřejnit** pošle uložené úpravy na web. Nejdřív ukáže, co se změní, a teprve po potvrzení je odešle. Na webu jsou většinou do minuty a editor sám oznámí, až tam budou.
- Editor i Pages CMS jde střídat. Když se web mezitím změnil jinde, editor obojí spojí a před zveřejněním to ukáže ke kontrole. V jednu chvíli ať ale v editoru na internetu pracuje jen jeden člověk, rozdělaná stránka je společná.
- Vzhled seznamu (třeba témat nebo položek menu) se mění u všech položek najednou.
- **Historie** (nahoře vpravo): **Vrátit na začátek** vrátí stránku do podoby, která je na webu. Každé uložení se zapamatuje a dá se k němu vrátit, podobu si můžeš i pojmenovat. Když máš rozdělanou práci, editor ji před návratem sám schová do historie.
- Editor v počítači vypneš zavřením černého okna, které se při spuštění otevřelo. Na internetu se odhlásíš ikonou úplně vpravo nahoře, jinak přihlášení vydrží 30 dní.

## Pozvání Zuzany

Zuzana nepotřebuje účet na GitHubu. V Pages CMS otevři repozitář, klikni na **Collaborators** → **Invite collaborator** a zadej její e-mail. Přijde jí odkaz a přihlásí se stejnou adresou.

## Zapnutí automatického nahrávání (jednou)

Dokud tohle není nastavené, změny se uloží, ale na web se nedostanou.

1. V administraci Blueboardu najdi přihlašovací údaje k FTP.
2. Na GitHubu otevři repozitář `terapie` → **Settings** → **Secrets and variables** → **Actions**.
3. Na záložce **Secrets** přidej přes **New repository secret**:
   - `FTP_USERNAME`: přihlašovací jméno k FTP
   - `FTP_PASSWORD`: heslo k FTP
4. Na záložce **Variables** přidej přes **New repository variable**:
   - `FTP_DIR`: složka na hostingu, ve které leží `index.html` webu. Když je hned v té, která se po přihlášení otevře, napiš jen `/`.
5. Otevři **Actions** → **Web** → **Run workflow**. Zelená fajfka bez žlutého upozornění znamená, že je nová verze na webu.

Nahrávání nic nemaže. Když ve složce není web Zuzany, nic nepřepíše a skončí chybou.

## Když se změna na webu neobjeví

Otevři na GitHubu **Actions** a klikni na poslední běh. Červený křížek nebo žluté upozornění řekne, co chybí.

## Pro úpravy vzhledu

- Texty jsou v `src/_data/*.json`, šablona stránky v `src/index.njk`, její části v `src/_includes/casti`, vzhled v `src/css/style.css`, fotky v `src/img`.
- Formuláře v administraci popisuje `.pages.yml`. Když do textů přibude nové pole, musí přibýt i tam, jinak ho Pages CMS při uložení smaže.

```
npm install
npm start
```

Web pak běží na <http://localhost:8080> a při změně souborů se sám obnoví.

## Zapnutí editoru na internetu (jednou)

1. **Povol hostingu spojení s GitHubem.** V administraci Blueboardu otevři *Moje domény* → *zuzanaterapie.cz* → *Firewall* a přidej `api.github.com`.
2. **Vytvoř klíč**, kterým bude editor posílat úpravy: [nový klíč na GitHubu](https://github.com/settings/personal-access-tokens/new?name=Editor+webu&description=Editor+na+zuzanaterapie.cz&expires_in=365&contents=write). U *Repository access* zvol **Only select repositories** a vyber jen **terapie**. V *Permissions* má být jen **Contents: Read and write** (a Metadata, to se přidá samo). Klíč zkopíruj hned, GitHub ho ukáže jen jednou.
3. V [tajných hodnotách repozitáře](https://github.com/Ondra360/terapie/settings/secrets/actions) přidej přes *New repository secret*:

   | Název | Hodnota |
   |---|---|
   | `EDITOR_KLIC` | klíč z kroku 2 |
   | `EDITOR_HESLO` | heslo do editoru, aspoň 12 znaků, nepoužité nikde jinde |

4. V [Actions → Web](https://github.com/Ondra360/terapie/actions/workflows/web.yml) klikni na **Run workflow**. Asi za minutu se jde přihlásit.

Nové heslo nebo klíč nastavíš stejně, kroky 3 a 4. Změna hesla všechny odhlásí. Po osmi špatných heslech se přihlášení na čtvrt hodiny zamkne, krok 4 ho odemkne hned. Klíč platí rok, GitHub před koncem pošle e-mail.
