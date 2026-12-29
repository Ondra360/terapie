#!/usr/bin/env bash
# Nahraje hotový web (_site) na hosting Blueboard přes šifrované FTP.
# Spouští ho .github/workflows/web.yml. Na hostingu nic nemaže, jen přidává a přepisuje.
set -euo pipefail

SITE_DIR="${SITE_DIR:-_site}"
SITE_URL="${SITE_URL:-https://zuzanaterapie.cz/}"
# Ověřovací značka Googlu je jen na webu Zuzany, takže podle ní poznáme správnou složku.
MARKER="PEEOXeGKYbY37OjHPNCqjHDCpE5CWO5d1mhMji3oJVI"

if [ -z "${FTP_USERNAME:-}" ] || [ -z "${FTP_PASSWORD:-}" ] || [ -z "${FTP_DIR:-}" ]; then
  echo "::warning::Web se sestavil, ale NENAHRÁL na hosting. V nastavení repozitáře chybí FTP_USERNAME, FTP_PASSWORD nebo FTP_DIR (postup je v NAVOD.md)."
  exit 0
fi

if ! grep -q "$MARKER" "$SITE_DIR/index.html"; then
  echo "::error::V sestaveném webu chybí ověřovací značka Googlu, nic se nenahrálo."
  exit 1
fi

dir="${FTP_DIR#/}"
dir="${dir%/}"
base="ftp://${FTP_HOST}/${dir:+$dir/}"

hosting() {
  curl --silent --show-error --fail --ssl-reqd --connect-timeout 30 --retry 3 \
    --user "$FTP_USERNAME:$FTP_PASSWORD" "$@" </dev/null
}

# Pojistka: ve složce na hostingu už musí být web Zuzany, jinak nic nepřepisuj.
if ! current="$(hosting "${base}index.html")"; then
  echo "::error::Nepodařilo se přečíst index.html na hostingu. Zkontroluj přihlašovací údaje a složku FTP_DIR. Nic se nenahrálo."
  exit 1
fi
if [[ "$current" != *"$MARKER"* ]]; then
  echo "::error::Ve složce FTP_DIR je jiný web. Nic se nenahrálo."
  exit 1
fi

# Nejdřív fotky a ostatní soubory, stránka až nakonec, aby neodkazovala na něco, co tam ještě není.
while IFS= read -r file; do
  echo "Nahrávám $file"
  hosting --ftp-create-dirs --upload-file "$SITE_DIR/$file" "$base$file"
done < <(cd "$SITE_DIR" && find . -type f ! -path ./index.html | sed 's|^\./||' | sort)
echo "Nahrávám index.html"
hosting --upload-file "$SITE_DIR/index.html" "${base}index.html"

# Kontrola, že návštěvníci opravdu vidí novou verzi.
for _ in 1 2 3 4 5; do
  if curl --silent --show-error --fail "${SITE_URL}?v=$(date +%s)" | cmp --silent - "$SITE_DIR/index.html"; then
    echo "Hotovo, nová verze je na $SITE_URL"
    exit 0
  fi
  sleep 5
done
echo "::error::Soubory se nahrály, ale na $SITE_URL je pořád jiná verze. Nejspíš je FTP_DIR jiná složka, než ze které web běží."
exit 1
