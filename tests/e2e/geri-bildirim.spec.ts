import { expect, test } from "@playwright/test";

/**
 * GERI BILDIRIM KANALI (KARARLAR.md 14.2 · C2).
 *
 * Iki kanal var ve SIRALARI onemli:
 *   1. Sabitlenmis RESMI BASLIK — asil yer. Oneriler gorunur, "ben de"
 *      dogal bir oylama yapiyor, urun kendi mekanigini kullaniyor.
 *   2. "Bize yaz" — ozel kanal. Birincinin sinirini kapatiyor
 *      ("herkes fikrini herkesin onunde soylemez"), yerine gecmiyor.
 *
 * Testlerin cogu bu sirayi ve akisin sozunu koruyor.
 */

/**
 * ⚠️ RESMI BASLIK ATLAMA SEBEBI DEGIL, ON KOSUL.
 *
 * Once bu testler "serit yoksa atla" diyordu. O kosul, seridin KENDISI
 * kaldirildiginda da saglanir — yani korumasi gereken seyin yok olmasi
 * testi susturur. Serit `scripts/tohum.ts` icinde `resmiMi: true` ile
 * uretiliyor; yoksa tohum atilmamistir.
 */
const RESMI_EKSIK = "Resmi baslik seridi yok — once: pnpm tohum";

test("resmi baslik akisin ustunde gorunuyor", async ({ page }) => {
  await page.goto("/tr");

  const serit = page.getByRole("link", { name: /Buranın kendisi hakkında/ });
  await expect(serit, RESMI_EKSIK).toBeVisible();
});

/**
 * ⚠️ AKISIN SOZU BOZULMAMALI.
 *
 * 22.4: akis TERS KRONOLOJIK, baska hicbir sinyal yok. Resmi baslik akisin
 * ICINDE bir hikaye karti olsaydi, "sabitlenmis icerik" bir SIRALAMA
 * ayricaligi olurdu ve o soz kirilirdi. Serit `article` DEGIL.
 */
test("resmi baslik bir hikaye karti DEGIL", async ({ page }) => {
  await page.goto("/tr");

  const serit = page.getByRole("link", { name: /Buranın kendisi hakkında/ });
  await expect(serit, RESMI_EKSIK).toBeVisible();

  const articleIcindeMi = await serit.evaluate((el) => el.closest("article") !== null);
  expect(
    articleIcindeMi,
    "resmi baslik bir hikaye kartinin icinde — akisin sirasina karismis",
  ).toBe(false);
});

test("resmi baslik oturumsuz ziyaretciye de gorunuyor", async ({ page }) => {
  /**
   * 5.1: kayit duvari yok. Urun hakkinda konusulan yeri yalnizca uyelere
   * gostermek, disaridan bakan birine urunun kapali oldugunu soylerdi.
   */
  await page.goto("/tr");
  const serit = page.getByRole("link", { name: /Buranın kendisi hakkında/ });
  await expect(serit, RESMI_EKSIK).toBeVisible();
});

test("resmi baslik SAYI ya da rozet tasimiyor", async ({ page }) => {
  await page.goto("/tr");
  const serit = page.getByRole("link", { name: /Buranın kendisi hakkında/ });
  await expect(serit, RESMI_EKSIK).toBeVisible();

  const metin = await serit.innerText();
  // "Resmî", "onaylı", "öne çıkan" gibi bir rozet dili yok (9.3 / 9.6).
  expect(metin).not.toMatch(/öne çıkan|resmî|onaylı|sabitlen/i);
});

test("oturumsuz ziyaretci 'Bize yaz'a ulasamiyor", async ({ page }) => {
  /**
   * Form `/ben` icinde ve o sayfa oturum arkasinda. Ozel kanal tanimi geregi
   * kimligi belli birinden gelmeli — anonim bir kanal, moderatorun geri
   * donmesini de imkansiz kilardi.
   */
  await page.goto("/tr/ben");
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});
