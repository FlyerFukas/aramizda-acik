import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * "Yanitin iyi geldi" isareti — KARARLAR.md 9.2.
 *
 * Testler OTURUMSUZ calisiyor. Oturumlu davranis — isaretin kaydi, destek
 * sayacinin artmasi, bildirimin gitmesi — elle dogrulandi (13 Eylul, bkz.
 * `DURUM.md` "Doğrulanmış durum").
 *
 * Buradakiler oturumsuz ziyaretciye dair URUN KURALLARINI koruyor: isaret
 * yalnizca hikaye sahibine gorunur ve hicbir yerde SAYI olarak cikmaz.
 */

test("oturumsuz ziyaretciye 'iyi geldi' dugmesi gosterilmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  /**
   * Isareti yalnizca hikaye sahibi verebiliyor. Oturumsuz ziyaretci hicbir
   * hikayenin sahibi degil — dugme hic render edilmemeli. Gorunup giris
   * sayfasina goturmesi de yanlis olurdu: bu, herkesin verebilecegi bir
   * isaret oldugu izlenimini yaratirdi.
   */
  await expect(page.getByRole("button", { name: /iyi geldi/i })).toHaveCount(0);
});

test("'iyi geldi' hicbir yerde sayi olarak gorunmuyor", async ({ page }) => {
  await ilkBasligaGit(page);

  /**
   * KARARLAR.md 9.2 + 9.6: isaret bir SKOR degil. Bir yanit en fazla bir
   * isaret alabiliyor; gorunur bir sayac yanitlar arasinda yarisma uretirdi
   * ve "1 kisi" esik altinda kalarak karsi-kanit olurdu (11.2).
   */
  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/\d+\s*(kişi|kisi)?\s*(iyi geldi|faydalı|destek)/i);
  expect(metin).not.toMatch(/destek sayacı|kademe|fidan|çınar/i);
});
