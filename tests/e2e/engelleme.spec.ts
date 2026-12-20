import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * ENGELLEME VE SESSIZE ALMA (KARARLAR.md Katman 3 · B5).
 *
 * ⚠️ Oturumlu e2e baglami yok; bu dosya oturumsuz davranisi ve URUN
 * KURALLARINI olcuyor. Zincirin tamami tarayicida elle dogrulandi
 * (HANDOFF 18 Eylul): engelle → icerik baslik sayfasindan da kalkti,
 * anonim kaynakli engelleme listede ADSIZ gorundu, geri alma calisti.
 */

test("gonderi menusunde engelle ve sessize al var", async ({ page }) => {
  await ilkBasligaGit(page);

  await page.getByRole("button", { name: "Bu gönderi için seçenekler" }).first().click();

  await expect(page.getByRole("menuitem", { name: "Engelle" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Sessize al" })).toBeVisible();
});

/**
 * ⚠️ IKI DUGME VARSA IKI DAVRANIS OLMALI.
 *
 * Kod bir donem her iki turu de AYNI isliyordu (suzgec ikisini de cift yonlu
 * eliyordu). Iki ayri dugme gosterip ayni seyi yapmak arayuzde yalandir.
 * Metinler farki ACIKCA soylemek zorunda; bu test o cumlelerin silinmesini
 * engelliyor.
 */
test("engelle ve sessize alma farki metinde yaziyor", async ({ page }) => {
  await ilkBasligaGit(page);

  const menu = page.getByRole("button", { name: "Bu gönderi için seçenekler" }).first();

  await menu.click();
  await page.getByRole("menuitem", { name: "Sessize al" }).click();
  await expect(page.getByRole("dialog")).toContainText("O seni görmeye devam eder");
  await page.getByRole("button", { name: "Vazgeç" }).click();

  await menu.click();
  await page.getByRole("menuitem", { name: "Engelle" }).click();
  await expect(page.getByRole("dialog")).toContainText("Birbirinizin yazdıklarını görmezsiniz");
});

/**
 * ⚠️ ONAY EKRANI ZORUNLU — tek dokunusla engelleme YOK.
 *
 * Sonucu birinin icerigini tamamen gormemek. Yanlislikla basilan bir menu
 * ogesi bunu yapmamali; ayrica iki turun farki ancak onay ekraninda
 * anlatilabiliyor.
 */
test("engelleme onay istiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  await page.getByRole("button", { name: "Bu gönderi için seçenekler" }).first().click();
  await page.getByRole("menuitem", { name: "Engelle" }).click();

  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Vazgeç" })).toBeVisible();
});

/**
 * ⚠️ EN KRITIK TEST — ANONIMLIK SIZINTISI.
 *
 * Anonim bir gonderiden engellemek, kullanicinin o kisinin adini ogrenmesine
 * yol acmamali. Onay ekrani bunu ONCEDEN soyluyor; ayarlardaki liste de ad
 * yerine notr bir etiket gosteriyor (`engelleme.kaynak_anonim_mi`).
 *
 * Bu cumle silinirse kullanici "engelle"ye basip listede bir ad gormeyi
 * bekler; gormeyince de urunun bozuldugunu sanir. Daha kotusu, ters yonde
 * bir degisiklik (adi gostermek) sessizce bir deanonimlestirme araci yaratir.
 */
test("anonim gonderide kimligin gorunmeyecegi ONCEDEN soyleniyor", async ({ page }) => {
  await ilkBasligaGit(page);

  /**
   * Anonim bir gonderi bul: yazar adi "anonim" yazan kart.
   *
   * ⚠️ ATLAMA DEGIL DUSURME. Anonimlik bu urunde varsayilan (KARARLAR.md
   * 9.4) ve tohum anonim hikayeler uretiyor. Hicbiri yoksa sinanan sey
   * ortada yok demektir — sessizce gecmesi, deanonimlestirme korumasini
   * korumasiz birakir.
   */
  const anonimKart = page.locator("article").filter({ hasText: "anonim" }).first();
  await expect(anonimKart, "anonim gonderi yok — once: pnpm tohum").toBeVisible();

  await anonimKart.getByRole("button", { name: "Bu gönderi için seçenekler" }).first().click();
  await page.getByRole("menuitem", { name: "Engelle" }).click();

  await expect(page.getByRole("dialog")).toContainText("Kim olduğunu görmeyeceksin");
});

test("oturumsuz engelleme denemesi girise goturuyor", async ({ page }) => {
  await ilkBasligaGit(page);

  await page.getByRole("button", { name: "Bu gönderi için seçenekler" }).first().click();
  await page.getByRole("menuitem", { name: "Engelle" }).click();
  await page.getByRole("button", { name: "Engelle", exact: true }).click();

  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

/**
 * ⚠️ SAYI YOK. "3 kisiyi engelledin" bir basari olcusu degil; kimsenin kendi
 * savunmasini sayarak bakmasi gerekmiyor (9.6 ruhu).
 */
test("engelleme sayisi gosterilmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/\d+\s*(kişiyi engelledin|engellenen)/i);
});
