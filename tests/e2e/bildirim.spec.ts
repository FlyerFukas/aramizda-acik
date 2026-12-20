import { expect, test } from "@playwright/test";

/**
 * Bildirimler ve ust bar.
 *
 * Testler OTURUMSUZ calisiyor (Playwright temiz tarayici aciyor). Oturumlu
 * davranis — bildirim satirlarinin icerigi, kapilarin zamanlamasi — birim
 * testlerinde (`tests/birim/bildirim-kapilari.test.ts`) ve elle dogrulandi
 * (13 Eylul). Buradakiler oturumsuz ziyaretciye dair URUN KURALLARINI
 * koruyor.
 */

test("bildirim sayfasi oturumsuz ziyaretciyi girise yonlendiriyor", async ({ page }) => {
  await page.goto("/tr/bildirimler");
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

test("ust bar oturumsuz ziyaretciye kayit duvari kurmuyor", async ({ page }) => {
  await page.goto("/tr");

  /**
   * ⚠️ `locator("header")` DEGIL `getByRole("banner")`.
   *
   * Ana ekran 18 Eylul'de baslik listesinden akisa donunce sayfada tek
   * `<header>` kalmadi: her hikaye kartinin kendi `<header>`i var (yazar adi,
   * tarih, duygu etiketi). Eski secici 16 ogeye birden esliyor ve Playwright
   * strict mod hatasi veriyordu.
   *
   * `banner` rolu tam istedigimizi veriyor: `<header>` bu rolu yalnizca
   * `article`/`section`/`main`/`nav`/`aside` ICINDE DEGILKEN aliyor. Yani ust
   * bar eslesiyor, kart basliklari eslesmiyor — sayfaya kac kart eklenirse
   * eklensin.
   */
  const ustBar = page.getByRole("banner");
  await expect(ustBar).toBeVisible();

  /**
   * KANCA-DONGUSU.md 5.1: ana ekranda "kaydol/hesap ac/katil" YOK.
   * Kirilgan andaki kisiyi formla karsilamak onu kaybetmektir. Bu kural
   * ust bar eklendiginde en kolay bozulacak yer — gezinme cubuklarina
   * refleks olarak "Giris yap" dugmesi konur.
   */
  await expect(ustBar).not.toContainText(/kaydol|hesap aç|katıl|giriş yap/i);

  // Bildirim rozeti yalnizca oturum acmis kullaniciya gorunuyor.
  await expect(ustBar.getByRole("link", { name: /bildirim/i })).toHaveCount(0);
});

test("ust bar her sayfada ana ekrana donus veriyor", async ({ page }) => {
  await page.goto("/tr/giris");

  await page.locator("header a").first().click();
  await page.waitForURL(/\/tr\/?$/);
  expect(page.url()).toMatch(/\/tr\/?$/);
});
