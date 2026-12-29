<?php
// Přihlášení a nastavení, společné pro stránku editoru (index.php) i jeho akce (api/index.php).
declare(strict_types=1);

const SOUKROME = __DIR__;
const PRACE_SEKUND = 12 * 3600; // jak dlouho jde v otevřeném editoru pracovat bez nového hesla
const VSTUP_SEKUND = 60;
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

// Přihlášení jsou dvě podepsané cookies: „webu“ platí pro práci v otevřeném editoru,
// „vstup“ pustí jen k jednomu otevření stránky, takže příště se editor zase zeptá na heslo.
// Podpis závisí na hesle, změna hesla proto všechny odhlásí.
function podpis(string $druh, string $platiDo): string
{
    return hash_hmac('sha256', "$druh|$platiDo", nastaveni()['heslo'] . nastaveni()['klic']);
}

function plati(string $druh): bool
{
    $cookie = $_COOKIE["editor_$druh"] ?? '';
    $casti = is_string($cookie) ? explode('.', $cookie) : [];
    return nastaveni() && count($casti) === 2 && ctype_digit($casti[0]) && (int) $casti[0] > time() && hash_equals(podpis($druh, $casti[0]), $casti[1]);
}

function nastavCookie(string $druh, int $sekund): void
{
    $platiDo = (string) (time() + $sekund);
    $hodnota = $sekund > 0 ? $platiDo . '.' . podpis($druh, $platiDo) : '';
    // Zavřením prohlížeče cookies zmizí
    setcookie("editor_$druh", $hodnota, ['expires' => $sekund > 0 ? 0 : 1, 'path' => '/editor/', 'secure' => !naPocitaci(), 'httponly' => true, 'samesite' => 'Lax']);
}

function prihlasen(): bool
{
    return plati('webu');
}

function prihlas(): void
{
    nastavCookie('webu', PRACE_SEKUND);
    nastavCookie('vstup', VSTUP_SEKUND);
}

function odhlas(): void
{
    nastavCookie('webu', 0);
}

// Pustí do editoru jednou po zadání hesla
function vstup(): bool
{
    if (!prihlasen() || !plati('vstup')) {
        return false;
    }
    nastavCookie('vstup', 0);
    return true;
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
