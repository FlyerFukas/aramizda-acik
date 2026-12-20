import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * "Ben de" dugmesi.
 *
 * Testler OTURUMSUZ calisiyor (Playwright temiz tarayici aciyor). Oturumlu
 * davranis — sayacin artmasi, isaretin kalici olmasi — elle dogrulandi
 * (12 Eylul). Buradaki testler dugmenin varligini, urun kurallarini ve
 * giris yonlendirmesini koruyor.
 */

/**
 * ⚠️ SECICI `article` ILE SINIRLI — `button[aria-pressed]` YETMIYOR.
 *
 * Once tum sayfadaki ilk `aria-pressed` dugme aliniyordu. 18 Eylul'de baslik
 * sayfasina TAKIP dugmesi eklendi; o da bir ac/kapa oldugu icin `aria-pressed`
 * tasiyor ve DOM'da hikayelerden ONCE geliyor. Uc test birden dustu.
 *
 * "Ben de" isaretleri hikaye KARTININ icinde (`HikayeKarti` bir `<article>`);
 * takip dugmesi sayfa basliginda. Ayrim yapisal ve kalici.
 */
const BENDE_DUGMELERI = "article button[aria-pressed]";

test("her hikayede 'Ben de' dugmesi var", async ({ page }) => {
  await ilkBasligaGit(page);

  const dugmeler = page.locator(BENDE_DUGMELERI);
  await expect(dugmeler.first()).toBeVisible();
  expect(await dugmeler.count()).toBeGreaterThan(0);

  // Metin "Begen" DEGIL (KARARLAR.md 9.3)
  await expect(dugmeler.first()).toContainText("Ben de");
});

test("dugme begeni dili kullanmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  /**
   * ⚠️ YALNIZCA DUGME METINLERI — sayfanin tamami DEGIL.
   *
   * Once `main`in tum metni taraniyordu ve test 18 Eylul'de KULLANICI
   * ICERIGINE takildi: bir tohum hikayesinde "Puanım yetti diye girdim"
   * geciyor ve `/puan/i` desenine esliyor. O cumle sinav puanindan
   * bahsediyor; arayuzun begeni dili kullanmasiyla hicbir ilgisi yok.
   *
   * Kural ARAYUZ metinleri icin gecerli, insanlarin yazdiklari icin degil
   * (ayni not `baslik.spec.ts` sayac testinde de var). Testin adi zaten
   * "dugme" diyor; secici de oyle olmali.
   *
   * ⚠️ Kullanici icerigini tarayan bir dil testi YAZMA: hikayeler
   * basarisizlik hakkinda, ve "puan", "beğen" gibi kelimeler o hikayelerde
   * dogal olarak geciyor. Yanlis alarm testi guvenilmez yapar, guvenilmez
   * test de kapatilir.
   */
  const dugmeMetinleri = await page.locator(BENDE_DUGMELERI).allInnerTexts();
  expect(dugmeMetinleri.length).toBeGreaterThan(0);
  expect(dugmeMetinleri.join(" · ")).not.toMatch(/beğen|like|puan|oy ver/i);
});

test("esik altindaki sayac dugmede gosterilmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  // Sayi gosteren dugmelerin hepsi esigin (3) ustunde olmali;
  // "· 1 kisi" veya "· 2 kisi" ASLA gorunmemeli — karsi-kanit uretir.
  const metinler = await page.locator(BENDE_DUGMELERI).allInnerTexts();
  for (const m of metinler) {
    const eslesme = m.match(/·\s*(\d+)\s*kişi/);
    if (eslesme) expect(Number(eslesme[1])).toBeGreaterThanOrEqual(3);
  }
});

test("oturumsuz tiklama giris sayfasina goturuyor", async ({ page }) => {
  await ilkBasligaGit(page);

  await page.locator(BENDE_DUGMELERI).first().click();

  // Kirilgan anda "once giris yap" uyarisi yerine sessizce goturuyoruz
  await expect(page).toHaveURL(/\/giris/, { timeout: 15_000 });
});

test("dugme erisilebilir durumda", async ({ page }) => {
  await ilkBasligaGit(page);

  const dugme = page.locator(BENDE_DUGMELERI).first();
  // Renk tek basina bilgi tasimamali: aria-pressed durumu bildiriyor
  await expect(dugme).toHaveAttribute("aria-pressed", /true|false/);
  await expect(dugme).toBeEnabled();
});
