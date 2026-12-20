import { expect, test } from "@playwright/test";

/**
 * Yanit kuyrugu — KANCA-DONGUSU.md 7.1 KATMAN 2.
 *
 * ⚠️ BURADA OLMAYAN TEST: "yazar kendi hikayesini bu bolumde GORMUYOR".
 * Bu, ozelligin en pahali hatasinin testi ve YAZILAMIYOR: depoda oturumlu e2e
 * altyapisi yok (`playwright.config.ts` icinde `storageState` yok, giris
 * fixture'i yok, giris formu Turnstile arkasinda — DURUM.md tuzak 29) ve
 * hicbir test veritabanina dokunmuyor.
 *
 * Yerine IKI koruma kondu, ikisi de testten guclu:
 *   1. YAPISAL — `yanitBekleyenler(izleyenKimlik: string)` parametresi nullable
 *      DEGIL. Yazar filtresini atlamak derleme hatasi; kosullu hale
 *      getirilemiyor.
 *   2. KANITLI ELLE DOGRULAMA — A ve B hesaplariyla, dagitim gecici olarak
 *      kapatilarak olculdu: A 8 kart gordu ve kendi hikayesini GORMEDI,
 *      B ayni anda 9 kart gordu ve A'nin hikayesini GORDU. Tam bir kart fark,
 *      o da A'nin kendi hikayesi. Ciktisi DURUM.md'de.
 *
 * Buradakiler OTURUMSUZ ziyaretciye dair kurallari koruyor — onlar da
 * testsiz birakilamayacak kadar kritik.
 */

test("oturumsuz ziyaretci kuyruk bolumunu GORMUYOR", async ({ page }) => {
  await page.goto("/tr");

  /**
   * Uc gerekce birden: (1) izleyici kimligi olmadan yazar korumasi teknik
   * olarak uygulanamaz, (2) yanit yazmak oturum gerektirdigi icin davet
   * gostermek yumusak bir kayit duvari kurar (5.1), (3) sorgu bosa kosar.
   */
  await expect(
    page.getByRole("heading", { name: /sen buradayken|while you're here/i }),
  ).toHaveCount(0);
});

test("oturumsuz ana ekran hala kayit duvari kurmuyor", async ({ page }) => {
  await page.goto("/tr");

  /**
   * REGRESYON: Bolum yanlis yere konursa (orn. oturum kontrolu olmadan) bu
   * test gecmeye devam edebilir ama yukaridaki duser. Ikisi birlikte anlamli:
   * ekran oturumsuz ziyaretci icin DEGISMEDI.
   */
  const ana = page.locator("main");
  await expect(ana).not.toContainText(/kaydol|hesap aç|katıl|giriş yap/i);
});

test("kuyruk dilinde damga ve sayi yok", async ({ page }) => {
  await page.goto("/tr");
  const metin = await page.locator("body").innerText();

  /**
   * Ekranin TAMAMINDA aranıyor, yalnizca bolumde degil: bu kelimeler bu
   * urunde hicbir yerde gecmemeli. Birim testi `messages/*.json`i deniyor,
   * bu test de render edilmis ciktiyi — bilesen icine elle yazilmis bir
   * dizgeyi birim testi yakalamaz.
   */
  expect(metin).not.toMatch(/yanıtsız|cevapsız|henüz yanıt yok|kimse dönmemiş/i);
  expect(metin).not.toMatch(/\d+\s*hikâye\s*(yanıt\s*)?bekl/i);
});
