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

# Nejdřív zámek na soukromou složku a kontrola, že drží. Teprve pak do ní přijde heslo a klíč.
nahraj soukrome/.htaccess soukrome/editor.html
stav="$(curl --silent --output /dev/null --write-out '%{http_code}' "${SITE_URL}editor/soukrome/editor.html")"
if [ "$stav" != 403 ]; then
  echo "::error::Složka editor/soukrome je vidět z internetu (odpověď $stav), editor se nenahrál."
  exit 1
fi

mapfile -t soubory < <(cd _editor && find . -type f ! -path './soukrome/.htaccess' ! -path './soukrome/editor.html' | sed 's|^\./||' | sort)
nahraj "${soubory[@]}"

# Ruční spuštění (Run workflow) odemkne přihlášení tomu, kdo se moc krát spletl v hesle
if [ "${GITHUB_EVENT_NAME:-}" = workflow_dispatch ]; then
  echo '{}' > _editor/soukrome/pokusy.json
  nahraj soukrome/pokusy.json
  echo "Přihlášení do editoru je odemčené."
fi

# Podle čísla změny editor pozná, že je nová verze stránky na webu
echo "$GITHUB_SHA" > _editor/soukrome/zmena.txt
nahraj soukrome/zmena.txt

# Heslo až nakonec, aby špatně zadané nezastavilo nic z předchozího
if [ -z "${EDITOR_HESLO:-}" ] || [ -z "${EDITOR_KLIC:-}" ]; then
  echo "::warning::Editor je na hostingu, ale není zapnutý. V nastavení repozitáře chybí EDITOR_HESLO nebo EDITOR_KLIC (postup je v NAVOD.md)."
elif [ "${#EDITOR_HESLO}" -lt 12 ]; then
  echo "::error::EDITOR_HESLO musí mít aspoň 12 znaků. Dokud ho nezměníš, platí předchozí nastavení editoru."
  exit 1
else
  php scripts/nastaveni-editoru.php > _editor/soukrome/nastaveni.php
  nahraj soukrome/nastaveni.php
fi

echo "Hotovo, editor je na ${SITE_URL}editor/"
