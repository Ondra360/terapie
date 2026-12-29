<?php
// Editor webu na internetu: zuzanaterapie.cz/editor/. Bez hesla ukáže jen přihlášení.
declare(strict_types=1);

require __DIR__ . '/soukrome/spolecne.php';

hlavicky();
jenSifrovane();
header('Content-Type: text/html; charset=utf-8');

$hlaska = null;
if (!nastaveni()) {
    http_response_code(503);
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (overHeslo(is_string($_POST['heslo'] ?? null) ? $_POST['heslo'] : '')) {
            prihlas();
            header('Location: ./', true, 303);
            exit;
        }
        throw chyba(403, 'Heslo nesedí. Zkus to znovu.');
    } catch (Chyba $e) {
        http_response_code($e->getCode());
        $hlaska = $e->getMessage();
    }
} elseif (prihlasen()) {
    prihlas(); // kdo editor používá, toho neodhlásí
    readfile(SOUKROME . '/editor.html');
    exit;
}
?>
<!doctype html>
<html lang="cs">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Přihlášení – Editor webu</title>
    <link rel="icon" href="../favicon.png" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap" />
    <link rel="stylesheet" href="styl.css" />
  </head>
  <body class="prihlaseni">
    <main>
      <h1>Editor webu</h1>
      <?php if (!nastaveni()): ?>
      <p>Editor ještě není zapnutý. Postup je v NAVOD.md.</p>
      <?php else: ?>
      <p>Zuzana Krásová, zuzanaterapie.cz</p>
      <form method="post">
        <input type="text" name="jmeno" value="zuzanaterapie.cz" autocomplete="username" hidden />
        <label for="heslo">Heslo</label>
        <input type="password" id="heslo" name="heslo" autocomplete="current-password" required autofocus<?= $hlaska ? ' aria-invalid="true" aria-describedby="hlaska"' : '' ?> />
        <?php if ($hlaska): ?>
        <p class="varovani" id="hlaska" role="alert"><?= htmlspecialchars($hlaska) ?></p>
        <?php endif ?>
        <button class="tlacitko hlavni">Přihlásit se</button>
      </form>
      <?php endif ?>
    </main>
  </body>
</html>
