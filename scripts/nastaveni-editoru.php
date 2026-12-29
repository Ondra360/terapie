<?php
// Vypíše nastaveni.php pro editor na internetu z EDITOR_HESLO, EDITOR_KLIC a GITHUB_REPOSITORY.
// Heslo se ukládá jen jako otisk. Sůl vychází z klíče, aby byl otisk pokaždé stejný a další nahrání nikoho neodhlásilo.
declare(strict_types=1);

[$heslo, $klic] = [(string) getenv('EDITOR_HESLO'), trim((string) getenv('EDITOR_KLIC'))];
$otisk = crypt($heslo, '$2y$12$' . substr(hash_hmac('sha256', 'sul', $klic), 0, 22));
if (!password_verify($heslo, $otisk)) {
    fwrite(STDERR, "Otisk hesla se nepovedlo vytvořit.\n");
    exit(1);
}
echo '<?php return ' . var_export(['heslo' => $otisk, 'klic' => $klic, 'repozitar' => getenv('GITHUB_REPOSITORY')], true) . ";\n";
