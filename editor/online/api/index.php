<?php
// Akce editoru na internetu. Stejné dělá v počítači editor/server.mjs.
declare(strict_types=1);

require __DIR__ . '/../soukrome/spolecne.php';
require SOUKROME . '/github.php';
require SOUKROME . '/uloziste.php';

const MAX_TEXTU = 8 * 1024 * 1024;
const MAX_FOTKA = 10 * 1024 * 1024;

function telo(int $max): string
{
    $data = file_get_contents('php://input', false, null, 0, $max + 1);
    if ($data === '' || strlen($data) > $max) {
        throw chyba(413, 'Soubor je moc velký.');
    }
    return $data;
}

function teloJson(string ...$casti): object
{
    $data = json_decode(telo(MAX_TEXTU));
    foreach ($casti as $cast) {
        if (!is_object($data->$cast ?? null)) {
            throw chyba(400, 'Neznámý obsah.');
        }
    }
    if (!is_object($data)) {
        throw chyba(400, 'Neznámý obsah.');
    }
    return $data;
}

function parametr(string $nazev): string
{
    return is_string($_GET[$nazev] ?? null) ? $_GET[$nazev] : '';
}

$akce = [
    'GET obsah' => function (): array {
        return [
            'web' => stahniWeb(), // stránka tak, jak je na webu
            'koncept' => rozdelane(), // { obsah, zaklad }, zaklad = podoba webu, ze které úpravy vyšly
            'fotky' => nezverejneneFotky(),
            'verze' => seznamVerzi(),
            'prihlaseni' => true,
        ] + json_decode(file_get_contents(SOUKROME . '/sablony.json'), true);
    },

    'PUT obsah' => function (): array {
        $data = teloJson('obsah', 'zaklad');
        zapis(ROZDELANE, doJson(['obsah' => $data->obsah, 'zaklad' => $data->zaklad]));
        zapisVerzi($data->obsah);
        return ['verze' => seznamVerzi()];
    },

    // Pošle uložené změny na web. Když tam mezitím přibyla jiná verze, nic neodešle a vrátí ji.
    'POST zverejnit' => function (): array {
        $data = teloJson('soubory', 'pred', 'po');
        $web = stahniWeb();
        if ($web['zmena'] !== ($data->web ?? null)) {
            return ['web' => $web];
        }
        $soubory = [];
        foreach (get_object_vars($data->soubory) as $nazev => $text) {
            if (!isset($web['soubory'][$nazev]) || !is_string($text) || !is_object(json_decode($text))) {
                throw chyba(400, 'Neznámý obsah.');
            }
            $soubory["src/_data/$nazev.json"] = $text;
        }
        if (!$soubory) {
            throw chyba(400, 'Na webu už je přesně tohle.');
        }
        $stranka = doJson($data->po);
        foreach (nezverejneneFotky() as $jmeno) {
            if (strpos($stranka, "/img/$jmeno") !== false) {
                $soubory["src/img/$jmeno"] = file_get_contents(FOTKY . "/$jmeno");
            }
        }
        $zmena = odesliNaWeb($web['zmena'], $soubory);
        if ($zmena === null) {
            return ['web' => stahniWeb()];
        }
        $pred = doJson($data->pred);
        if (!array_filter(verze(), fn($v) => $v->nazev && doJson($v->obsah) === $pred)) {
            zapisVerzi($data->pred, 'Web před zveřejněním');
        }
        zapisVerzi($data->po, 'Zveřejněno na webu');
        @unlink(ROZDELANE);
        return ['zmena' => $zmena, 'fotky' => nezverejneneFotky(), 'verze' => seznamVerzi()];
    },

    // Číslo nahrané verze zapisuje scripts/nahrat-editor.sh, až když je nová stránka na webu
    'GET nahrano' => function (): array {
        $nahrana = trim((string) @file_get_contents(SOUKROME . '/zmena.txt'));
        return ['stav' => $nahrana !== '' && $nahrana === parametr('zmena') ? 'hotovo' : 'ceka'];
    },

    'GET verze' => function (): array {
        foreach (verze() as $verze) {
            if ($verze->id === parametr('id')) {
                return ['obsah' => $verze->obsah];
            }
        }
        throw chyba(404, 'Tahle podoba už v historii není.');
    },

    'POST verze' => function (): array {
        zapisVerzi(teloJson(), mb_substr(trim(parametr('nazev')), 0, 80));
        return ['verze' => seznamVerzi()];
    },

    'GET fotka' => function (): void {
        $jmeno = parametr('jmeno');
        if (!in_array($jmeno, nezverejneneFotky(), true)) {
            throw chyba(404, 'Fotka nenalezena.');
        }
        header('Content-Type: ' . (substr($jmeno, -4) === '.png' ? 'image/png' : 'image/jpeg'));
        readfile(FOTKY . "/$jmeno");
        exit;
    },

    'POST fotka' => function (): array {
        $typy = ['.jpg' => IMAGETYPE_JPEG, '.png' => IMAGETYPE_PNG];
        $data = telo(MAX_FOTKA);
        $znamy = preg_match('/^([a-z0-9-]{1,60})(\.jpg|\.png)$/D', parametr('jmeno'), $jmeno);
        if (!$znamy || (@getimagesizefromstring($data)[2] ?? null) !== $typy[$jmeno[2]]) {
            throw chyba(400, 'Tenhle typ souboru nejde nahrát.');
        }
        $nazev = $jmeno[1] . '-' . base_convert((string) (int) (microtime(true) * 1000), 10, 36) . $jmeno[2];
        zapis(FOTKY . "/$nazev", $data);
        return ['nazev' => $nazev];
    },

    'POST odhlasit' => function (): array {
        odhlas();
        return ['odhlaseno' => true];
    },
];

hlavicky();
jenSifrovane();
header('Content-Type: application/json; charset=utf-8');
try {
    if (!prihlasen()) {
        throw chyba(401, 'Přihlášení vypršelo. Otevři editor v nové záložce, přihlas se a pak to tady zkus znovu. O nic nepřijdeš, když tuhle záložku necháš otevřenou.');
    }
    // Tuhle hlavičku cizí stránka poslat nemůže, takže za přihlášeného člověka nic neudělá
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' && ($_SERVER['HTTP_X_EDITOR'] ?? '') !== '1') {
        throw chyba(403, 'Zakázáno.');
    }
    $vybrana = $akce[$_SERVER['REQUEST_METHOD'] . ' ' . parametr('akce')] ?? null;
    if (!$vybrana) {
        throw chyba(404, 'Nenalezeno.');
    }
    echo doJson($vybrana());
} catch (Chyba $e) {
    http_response_code($e->getCode());
    echo doJson(['chyba' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log('Editor webu: ' . $e);
    http_response_code(500);
    echo doJson(['chyba' => 'Něco se nepovedlo. Zkus to za chvíli znovu.']);
}
