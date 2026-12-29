<?php
// Spojení editoru s webem přes větev main na GitHubu.
// Co se v ní objeví, to .github/workflows/web.yml sestaví a nahraje na hosting.
declare(strict_types=1);

function github(string $dotaz, array $promenne): object
{
    ['klic' => $klic, 'repozitar' => $repozitar] = nastaveni();
    [$vlastnik, $nazev] = explode('/', $repozitar);
    $spojeni = curl_init(nastaveni()['github'] ?? 'https://api.github.com/graphql');
    curl_setopt_array($spojeni, [
        CURLOPT_POSTFIELDS => json_encode(['query' => $dotaz, 'variables' => $promenne + ['vlastnik' => $vlastnik, 'nazev' => $nazev]]),
        CURLOPT_HTTPHEADER => ["Authorization: Bearer $klic", 'Content-Type: application/json', 'User-Agent: editor-webu'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 60,
    ]);
    $odpoved = curl_exec($spojeni);
    $stav = curl_getinfo($spojeni, CURLINFO_RESPONSE_CODE);
    if ($odpoved === false) {
        error_log('Editor webu: ' . curl_error($spojeni));
        throw chyba(503, 'Hosting se nedostane na GitHub. V administraci Blueboardu musí být ve Firewallu povolená adresa api.github.com.');
    }
    if ($stav === 401) {
        throw chyba(503, 'Klíč ke GitHubu neplatí nebo vypršel. Je potřeba vytvořit nový, postup je v NAVOD.md.');
    }
    $data = json_decode($odpoved);
    if ($stav !== 200 || !is_object($data)) {
        error_log("Editor webu: GitHub odpověděl $stav " . substr($odpoved, 0, 300));
        throw chyba(503, 'GitHub teď neodpovídá. Zkus to za chvíli znovu.');
    }
    return $data;
}

function nepovedloSe(object $odpoved): Chyba
{
    error_log('Editor webu: ' . json_encode($odpoved->errors ?? null));
    $zakazano = in_array('FORBIDDEN', array_column($odpoved->errors ?? [], 'type'), true);
    return chyba(503, $zakazano ? 'Klíč ke GitHubu nemá povolené úpravy webu (Contents: Read and write).' : 'GitHub změny nepřijal, na webu se nic nezměnilo. Zkus to za chvíli znovu.');
}

// Stránka tak, jak je na webu: poslední změna a texty ze src/_data
function stahniWeb(): array
{
    $odpoved = github(
        'query($vlastnik: String!, $nazev: String!, $vetev: String!) {
          repository(owner: $vlastnik, name: $nazev) {
            ref(qualifiedName: $vetev) {
              target {
                oid
                ... on Commit { file(path: "src/_data") { object { ... on Tree { entries { name object { ... on Blob { text } } } } } } }
              }
            }
          }
        }',
        ['vetev' => 'refs/heads/' . vetev()]
    );
    $posledni = $odpoved->data->repository->ref->target ?? null;
    if (!isset($posledni->file->object->entries)) {
        throw nepovedloSe($odpoved);
    }
    $soubory = [];
    foreach ($posledni->file->object->entries as $soubor) {
        if (substr($soubor->name, -5) === '.json') {
            $soubory[substr($soubor->name, 0, -5)] = $soubor->object->text;
        }
    }
    return ['zmena' => $posledni->oid, 'soubory' => $soubory];
}

// Pošle soubory jako jednu změnu. Vrátí její číslo, nebo null, když na webu mezitím přibyla jiná verze.
function odesliNaWeb(string $znama, array $soubory): ?string
{
    $pridane = [];
    foreach ($soubory as $cesta => $data) {
        $pridane[] = ['path' => $cesta, 'contents' => base64_encode($data)];
    }
    $odpoved = github(
        'mutation($vstup: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $vstup) { commit { oid } } }',
        ['vstup' => [
            'branch' => ['repositoryNameWithOwner' => nastaveni()['repozitar'], 'branchName' => vetev()],
            'expectedHeadOid' => $znama,
            'message' => ['headline' => 'Úprava webu ve vizuálním editoru'],
            'fileChanges' => ['additions' => $pridane],
        ]]
    );
    if (isset($odpoved->data->createCommitOnBranch->commit->oid)) {
        return $odpoved->data->createCommitOnBranch->commit->oid;
    }
    if (in_array('STALE_DATA', array_column($odpoved->errors ?? [], 'type'), true)) {
        return null;
    }
    throw nepovedloSe($odpoved);
}

function vetev(): string
{
    return nastaveni()['vetev'] ?? 'main';
}
