<?php
// Přihlášení a nastavení, společné pro stránku editoru (index.php) i jeho akce (api/index.php).
declare(strict_types=1);

const SOUKROME = __DIR__;
const PRIHLASENI_DNI = 30;
const POKUSU = 8; // tolikrát se z jednoho místa dá splést heslo…
const POKUSY_SEKUND = 15 * 60; // …za tuhle dobu…
const ZAMEK_SEKUND = 30; // …a pak se po každém dalším špatném musí takhle dlouho počkat

ini_set('display_errors', '0');
ini_set('serialize_precision', '-1');

class Chyba extends Exception
{
}

function chyba(int $stav, string $text): Chyba
{
    return new Chyba($text, $stav);
}

// nastaveni.php vyrábí scripts/nahrat-editor.sh z tajných hodnot na GitHubu: heslo (otisk), klic, repozitar.
// Čte se jako data, protože PHP soubory si hosting chvíli pamatuje a staré heslo by ještě platilo.
function nastaveni(): ?array
{
    static $nastaveni = null;
    $soubor = SOUKROME . '/nastaveni.php';
    return $nastaveni ??= is_file($soubor) ? json_decode(substr(file_get_contents($soubor), strlen('<?php exit ?>')), true) : null;
}

function naPocitaci(): bool
{
    return PHP_SAPI === 'cli-server';
}

// Heslo ani přihlášení nesmí jít nešifrovaně
function jenSifrovane(): void
{
    $https = $_SERVER['HTTPS'] ?? '';
    if (naPocitaci() || ($https !== '' && $https !== 'off')) {
        return;
    }
    header('Location: https://zuzanaterapie.cz/editor/', true, 302);
    exit;
}

function hlavicky(): void
{
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    header('Referrer-Policy: same-origin');
    header("Content-Security-Policy: frame-ancestors 'self'");
}

/* ---------- přihlášení ---------- */

// Podpis závisí na hesle, takže změna hesla všechny odhlásí
function podpis(string $platiDo): string
{
    return hash_hmac('sha256', "prihlaseni|$platiDo", nastaveni()['heslo'] . nastaveni()['klic']);
}

function prihlasen(): bool
{
    $casti = explode('.', (string) ($_COOKIE['editor_webu'] ?? ''));
    return nastaveni() && count($casti) === 2 && ctype_digit($casti[0]) && (int) $casti[0] > time() && hash_equals(podpis($casti[0]), $casti[1]);
}

function nastavCookie(string $hodnota, int $platiDo): void
{
    setcookie('editor_webu', $hodnota, ['expires' => $platiDo, 'path' => '/editor/', 'secure' => !naPocitaci(), 'httponly' => true, 'samesite' => 'Lax']);
}

function prihlas(): void
{
    $platiDo = time() + PRIHLASENI_DNI * 86400;
    nastavCookie($platiDo . '.' . podpis((string) $platiDo), $platiDo);
}

function odhlas(): void
{
    nastavCookie('', 1);
}

// Ověří heslo a hlídá, aby ho nikdo nemohl zkoušet pořád dokola
function overHeslo(string $heslo): bool
{
    $soubor = @fopen(SOUKROME . '/pokusy.json', 'c+');
    if (!$soubor || !flock($soubor, LOCK_EX)) {
        throw chyba(500, 'Hosting nedovolí editoru ukládat soubory.');
    }
    try {
        $odkud = substr(hash_hmac('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? ''), nastaveni()['klic']), 0, 16);
        $nedavne = function (array $casy): array {
            return array_values(array_filter($casy, fn($cas) => $cas > time() - POKUSY_SEKUND));
        };
        $pokusy = array_filter(array_map($nedavne, json_decode((string) stream_get_contents($soubor), true) ?: []));
        $moje = $pokusy[$odkud] ?? [];
        if (count($moje) >= POKUSU && end($moje) > time() - ZAMEK_SEKUND) {
            throw chyba(429, 'Heslo bylo zadané špatně moc krát po sobě. Počkej 30 sekund a zkus to znovu.');
        }
        $spravne = password_verify($heslo, nastaveni()['heslo']);
        if ($spravne) {
            unset($pokusy[$odkud]);
        } else {
            $pokusy[$odkud][] = time();
        }
        ftruncate($soubor, 0);
        rewind($soubor);
        fwrite($soubor, json_encode($pokusy, JSON_FORCE_OBJECT));
        return $spravne;
    } finally {
        fclose($soubor);
    }
}
