// Čtení a zápis souborů v src/_data.
// Kostky (klíč "bloky") se do souboru ukládají jako text. Pages CMS jejich tvar nezná a při uložení
// by je smazal, text ve skrytém políčku (.pages.yml) ale zachová.
export const zeSouboru = (obsah) =>
  JSON.parse(obsah, (klic, hodnota) => (klic === "bloky" && typeof hodnota === "string" ? JSON.parse(hodnota || "[]") : hodnota));

export const doSouboru = (data) =>
  JSON.stringify(data, (klic, hodnota) => (klic === "bloky" && Array.isArray(hodnota) ? JSON.stringify(hodnota) : hodnota), 2) + "\n";
