# Připojení k hostingu Blueboard přes šifrované FTP. Používají ho nahrat.sh a nahrat-editor.sh.
SITE_URL="${SITE_URL:-https://zuzanaterapie.cz/}"

if [ -z "${FTP_USERNAME:-}" ] || [ -z "${FTP_PASSWORD:-}" ] || [ -z "${FTP_DIR:-}" ]; then
  echo "::warning::Na hosting se NIC NENAHRÁLO. V nastavení repozitáře chybí FTP_USERNAME, FTP_PASSWORD nebo FTP_DIR (postup je v NAVOD.md)."
  exit 0
fi

dir="${FTP_DIR#/}"
dir="${dir%/}"
base="ftp://${FTP_HOST}/${dir:+$dir/}"

hosting() {
  curl --silent --show-error --fail --ssl-reqd --connect-timeout 30 --retry 3 \
    --user "$FTP_USERNAME:$FTP_PASSWORD" "$@" </dev/null
}
