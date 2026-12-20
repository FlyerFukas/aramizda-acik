import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * Yanitlar — kuzey yildizinin calistigi yer (KARARLAR.md 9.5).
 *
 * Oturumlu davranis (yanit gonderme, ilk yanit tespiti, metrigin dusmesi)
 * elle dogrulandi 12 Eylul. Buradakiler oturumsuz kurallari koruyor.
 */

test("her hikayede yanitla dugmesi var", async ({ page }) => {
  await ilkBasligaGit(page);

  const dugmeler = page.getByRole("button", { name: "Yanıtla" });
  expect(await dugmeler.count()).toBeGreaterThan(0);
});

test("oturumsuz yanitlama giris sayfasina goturuyor", async ({ page }) => {
  await ilkBasligaGit(page);

  await page.getByRole("button", { name: "Yanıtla" }).first().click();
  await expect(page).toHaveURL(/\/giris/, { timeout: 15_000 });
});

test("yanitlar goruntuleniyor ve anonim kimlik sizmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  // Tohum kullanicilari "tohum_" onekli; hicbir yerde gorunmemeli
  const html = await page.content();
  expect(html).not.toContain("tohum_");
});

test("yanit bekleyen hikaye ustte — ihtiyac siralamasi", async ({ page }) => {
  await ilkBasligaGit(page);

  const kartlar = page.locator("article");
  const adet = await kartlar.count();
  /**
   * ⚠️ ATLAMA DEGIL DUSURME. Bu bir siralama testi; tek kartla siralama
   * dogrulanamaz ve "dogrulanamadi" ile "dogru" ayni sey degil. Tohum
   * her basliga birden fazla hikaye yaziyor — iki kart cikmiyorsa bozuk
   * olan tohumdur, testin susmasi gereken bir durum degil.
   */
  expect(
    adet,
    "siralama karsilastirmasi icin en az iki hikaye gerekli — pnpm tohum",
  ).toBeGreaterThan(1);

  /**
   * Siralama populerlik degil IHTIYAC siralamasi (KARARLAR.md 13 + 9.3):
   * yanit BEKLEYENLER ustte, yanit almislar altta. "En cok ben-de alan"
   * siralamasi yok ve olmayacak.
   *
   * ⚠️ BU TEST BIR DONEM GERCEK IDDIASINI HIC SINAMIYORDU: yalnizca sayfada
   * yarisma kelimeleri ariyordu, ustelik `main` metninde — yani KULLANICI
   * ICERIGINDE. Tohum verisine gercek yanitlar eklenince (13 Eylul) o kontrol
   * "En çok o koydu" (deyim) ve "Puanım yetti" (sinav puani) cumlelerinde
   * patladi. Arayuz dili denetimi `tests/birim/arayuz-dili.test.ts` icinde,
   * `messages/*.json` uzerinde yapiliyor — orasi bizim yazdigimiz metinler.
   *
   * Simdi asil invaryant sinanıyor: yanitsiz bir kart, yanitli bir karttan
   * SONRA gelemez.
   */
  const yanitliMi: boolean[] = [];
  for (let i = 0; i < adet; i += 1) {
    // YanitAlani yanit listesini yalnizca yanit VARSA render ediyor.
    yanitliMi.push((await kartlar.nth(i).locator("ul li").count()) > 0);
  }

  const ilkYanitli = yanitliMi.indexOf(true);
  if (ilkYanitli === -1) return; // hepsi yanitsiz — siralama zaten tutarli

  const sonrasindaYanitsiz = yanitliMi.slice(ilkYanitli).some((v) => !v);
  expect(sonrasindaYanitsiz, `siralama: ${JSON.stringify(yanitliMi)}`).toBe(false);
});
