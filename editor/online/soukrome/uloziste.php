<?php
// Rozdělaná stránka, nahrané fotky a historie. Všechno leží v téhle složce, kam se z internetu nikdo nedostane.
declare(strict_types=1);

const ROZDELANE = SOUKROME . '/rozdelane.json';
const FOTKY = SOUKROME . '/img';
const HISTORIE = SOUKROME . '/historie';
const FOTKY_NA_WEBU = SOUKROME . '/../../img';
const MAX_AUTOMATICKYCH = 40; // starší podoby z ukládání se mažou, pojmenované zůstávají

function doJson($data): string
{
    return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR);
}

// Soubor se objeví najednou celý, takže ho přerušené ukládání nepoškodí
function zapis(string $soubor, string $data): void
{
    $slozka = dirname($soubor);
    $docasny = $soubor . '.' . bin2hex(random_bytes(4));
    if ((!is_dir($slozka) && !@mkdir($slozka, 0755, true)) || @file_put_contents($docasny, $data) !== strlen($data) || !@rename($docasny, $soubor)) {
        @unlink($docasny);
        throw chyba(500, 'Hosting nedovolí editoru ukládat soubory.');
    }
}

function rozdelane(): ?object
{
    return is_file(ROZDELANE) ? json_decode(file_get_contents(ROZDELANE)) : null;
}

/* ---------- fotky ---------- */

// Nahrané fotky, které ještě nejsou na webu. Ty, co už tam jsou, uklidí.
function nezverejneneFotky(): array
{
    $zbyle = [];
    foreach (array_merge(glob(FOTKY . '/*.jpg') ?: [], glob(FOTKY . '/*.png') ?: []) as $soubor) {
        $jmeno = basename($soubor);
        if (is_file(FOTKY_NA_WEBU . "/$jmeno")) {
            unlink($soubor);
        } else {
            $zbyle[] = $jmeno;
        }
    }
    return $zbyle;
}

/* ---------- historie: jeden soubor = jedna uložená podoba stránky ---------- */

function verze(): array
{
    $soubory = array_filter(glob(HISTORIE . '/*.json') ?: [], fn($soubor) => ctype_digit(basename($soubor, '.json')));
    rsort($soubory, SORT_NATURAL);
    return array_map(function ($soubor) {
        $verze = json_decode(file_get_contents($soubor));
        $verze->id = basename($soubor, '.json');
        return $verze;
    }, array_values($soubory));
}

function seznamVerzi(): array
{
    return array_map(fn($v) => ['id' => $v->id, 'nazev' => $v->nazev], verze());
}

function zapisVerzi(object $obsah, ?string $nazev = null): void
{
    $vse = verze();
    if (!$nazev && $vse && doJson($vse[0]->obsah) === doJson($obsah)) {
        return;
    }
    $id = max((int) (microtime(true) * 1000), $vse ? (int) $vse[0]->id + 1 : 0); // dvě podoby zapsané hned po sobě se nesmí přepsat
    zapis(HISTORIE . "/$id.json", doJson(['nazev' => $nazev ?: null, 'obsah' => $obsah]));
    $automaticke = array_values(array_filter($vse, fn($v) => !$v->nazev));
    foreach (array_slice($automaticke, MAX_AUTOMATICKYCH - 1) as $stara) {
        @unlink(HISTORIE . "/{$stara->id}.json");
    }
}
