import { expect, test } from "@playwright/test";

/**
 * KENDI ARSIVI — `/ben` (KANCA-DONGUSU.md 5.6 · B3).
 *
 * ⚠️ BU DOSYA YALNIZCA OTURUMSUZ DAVRANISI OLCUYOR.
 *
 * Oturumlu e2e altyapisi (giris yapmis baglam) bu projede henuz yok; sayfanin
 * ICERIGINI dogrulayan testler o altyapi yazilinca eklenecek. Bunu burada
 * acikca yaziyorum cunku alternatifi daha kotu: "profil sayfasi test edildi"
 * sanmak.
 *
 * Icerik kurallarinin (kademe/rozet/puan dili yok, sifir sayi yok) su anki
 * koruyuculari birim testlerinde:
 *   - `tests/birim/arayuz-dili.test.ts` — yasak kelime denetimi
 *   - `tests/birim/kanit-esigi.test.ts` — `sifirsizSayi` kurali
 */

test("oturumsuz ziyaretci girise yonlendiriliyor", async ({ page }) => {
  /**
   * ⚠️ Oturum kapisi bir nezaket degil GIZLILIK SINIRI: bu sayfa kisinin
   * anonim paylastiklarini da listeliyor. Anonimlik vaadi, bu listenin
   * baskasina acilmamasina bagli.
   */
  await page.goto("/tr/ben");
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

test("oturumsuz ust barda profil girisi yok", async ({ page }) => {
  /**
   * 5.1: oturumsuz ziyaretciye kayit duvari kurulmuyor. Ulasamayacagi bir
   * sayfanin ikonunu gostermek de bir duvar bicimi — tiklayinca giris
   * formuna carpiyor.
   */
  await page.goto("/tr");
  const ustBar = page.getByRole("banner");
  await expect(ustBar.getByRole("link", { name: /profilim|my profile/i })).toHaveCount(0);
});

test("baska birinin arsivine giden bir adres YOK", async ({ page }) => {
  /**
   * ⚠️ Adres bicimi bir urun karari (KARARLAR.md §3: merkez kisi degil
   * baslik). `/profil/<kullaniciadi>` bicimindeki herkese acik bir kisi
   * sayfasi ALINMADI — alinirsa once anonimlik sorusu cozulmeli.
   *
   * Bu test o kararin sessizce degismesini engelliyor.
   */
  const cevap = await page.goto("/tr/profil/deneme_hesap");
  expect(cevap?.status()).toBe(404);
});
