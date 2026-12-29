#!/usr/bin/env bash
# Nahraje editor na hosting do složky editor/. Běží až po nahrat.sh, takže složka webu je už ověřená.
# Rozdělané úpravy, fotky a historii, které si editor na hostingu ukládá, nechává být.
set -euo pipefail

source "$(dirname "$0")/hosting.sh"

nahraj() {
  local soubory=()
  for soubor in "$@"; do soubory+=(--upload-file "_editor/$soubor" "${base}editor/$soubor"); done
  hosting --fail-early --ftp-create-dirs "${soubory[@]}"
}

node scripts/sestav-editor.mjs

vysledek=0
if [ -z "${EDITOR_HESLO:-}" ] || [ -z "${EDITOR_KLIC:-}" ]; then
  echo "::warning::Editor není zapnutý. V nastavení repozitáře chybí EDITOR_HESLO nebo EDITOR_KLIC (postup je v NAVOD.md)."
elif [ "${#EDITOR_HESLO}" -lt 12 ]; then
  echo "::error::EDITOR_HESLO musí mít aspoň 12 znaků. Dokud ho nezměníš, platí předchozí heslo."
  vysledek=1
else
  php scripts/nastaveni-editoru.php > _editor/soukrome/nastaveni.php
fi

# Editor se nahrává, jen když se změnil. Běžné zveřejnění textů tak nikomu nesahá na soubory, se kterými zrovna pracuje.
otisk="$(cd _editor && find . -type f | sort | xargs sha256sum | sha256sum | cut -d' ' -f1)"
if [ "$(hosting "${base}editor/soukrome/otisk.txt" 2>/dev/null || true)" != "$otisk" ]; then
  # Nejdřív zámek na soukromou složku a kontrola, že drží. Teprve pak do ní přijde heslo a klíč.
  nahraj soukrome/.htaccess soukrome/editor.html
  stav="$(curl --silent --output /dev/null --write-out '%{http_code}' "${SITE_URL}editor/soukrome/editor.html")"
  if [ "$stav" != 403 ]; then
    echo "::error::Složka editor/soukrome je vidět z internetu (odpověď $stav), editor se nenahrál."
    exit 1
  fi
  # Stránky, které ostatní soubory používají, až nakonec
  mapfile -t soubory < <(cd _editor && find . -type f ! -name index.php ! -path './soukrome/.htaccess' ! -path './soukrome/editor.html' | sed 's|^\./||' | sort)
  nahraj "${soubory[@]}" api/index.php index.php
  echo "$otisk" > _editor/soukrome/otisk.txt
  nahraj soukrome/otisk.txt
  echo "Nová verze editoru je na ${SITE_URL}editor/"
fi

# Podle čísla změny editor pozná, že je nová verze stránky na webu
echo "$GITHUB_SHA" > _editor/soukrome/zmena.txt
nahraj soukrome/zmena.txt
echo "Hotovo, editor ví o nové verzi webu."
exit "$vysledek"
