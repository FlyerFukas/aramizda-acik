import { expect, test } from "@playwright/test";

/**
 * ARAMA MOTORU YUZEYI — robots, site haritasi, paylasim gorseli (C1).
 *
 * Bu uc dosya urunun DISARIYA bakan tarafi. Ucu de "calisiyor gorunup"
 * yanlis olabilir: robots.txt dondurur ama yanlis yolu yasaklar, site
 * haritasi uretilir ama ozel bir sayfayi listeler, paylasim gorseli 200
 * doner ama bos kare olur. O yuzden ICERIGE bakiyoruz.
 */

test("robots.txt site haritasini gosteriyor", async ({ request }) => {
  const cevap = await request.get("/robots.txt");
  expect(cevap.status()).toBe(200);

  const metin = await cevap.text();
  expect(metin).toContain("Sitemap:");
  expect(metin).toContain("/sitemap.xml");
});

/**
 * ⚠️ EN KRITIK TEST — ozel sayfalar haritada OLMAMALI.
 *
 * Site haritasi "bunlari indeksle" demek. `/bildirimler` ya da `/ben`
 * oraya duserse, kisiye ozel sayfalari arama motoruna ELIMIZLE veririz.
 * `/bildirimler` bir donem metadata'si hic tanimlanmadigi icin `noindex`
 * bile degildi (19 Eylul).
 */
test("site haritasi kisiye ozel sayfalari ICERMIYOR", async ({ request }) => {
  const metin = await (await request.get("/sitemap.xml")).text();

  for (const yol of [
    "/ben",
    "/ayarlar",
    "/bildirimler",
    "/moderasyon",
    "/giris",
    "/kayit",
    "/sifre-sifirla",
    "/sifre-yenile",
    "/eposta-dogrula",
  ]) {
    expect(metin, `site haritasinda olmamali: ${yol}`).not.toContain(`${yol}<`);
  }
});

test("site haritasi herkese acik sayfalari ICERIYOR", async ({ request }) => {
  const cevap = await request.get("/sitemap.xml");
  expect(cevap.status()).toBe(200);

  const metin = await cevap.text();
  expect(metin).toContain("/tr/kesfet<");
  expect(metin).toContain("/en/kesfet<");
  expect(metin).toContain("/tr/yasal/aydinlatma<");
  // Baslik sayfalari organik trafigin ANA kaynagi (KANCA-DONGUSU 22.6).
  expect(metin).toContain("/tr/baslik/");
});

test("ozel sayfalarda noindex etiketi var", async ({ page }) => {
  /**
   * Oturumsuz ziyaretci girise yonleniyor, yani sayfanin KENDI etiketini
   * tarayicidan goremiyoruz. Bunun yerine robots.txt'in o yolu yasakladigini
   * dogruluyoruz; sayfa basina `noindex` kontrolu birim testinde
   * (`tests/birim/indeksleme-denetimi.test.ts`).
   */
  const metin = await (await page.request.get("/robots.txt")).text();
  expect(metin).toContain("/*/bildirimler");
  expect(metin).toContain("/*/sifre-yenile");
});

test("paylasim gorseli uretiliyor", async ({ request }) => {
  const cevap = await request.get("/tr/opengraph-image");
  expect(cevap.status()).toBe(200);
  expect(cevap.headers()["content-type"]).toContain("image/png");

  // Bos bir kare 46 KB olmaz; icerik gercekten ciziliyor.
  const govde = await cevap.body();
  expect(govde.byteLength).toBeGreaterThan(5000);
});

/**
 * ⚠️ PAYLASIM GORSELI DE CEVRILIYOR.
 *
 * Ilk yazilista `/en/opengraph-image` TURKCE uretiliyordu: rota
 * isleyicilerinde `setRequestLocale` guvenilir degil, dil ACIKCA
 * gecilmeli. Ayni sinif hata bu projede uc kez cikti.
 */
test("ingilizce paylasim gorseli turkceden FARKLI", async ({ request }) => {
  const tr = await (await request.get("/tr/opengraph-image")).body();
  const en = await (await request.get("/en/opengraph-image")).body();

  expect(tr.byteLength).toBeGreaterThan(0);
  expect(en.byteLength).toBeGreaterThan(0);
  expect(en.equals(tr), "iki dilin paylasim gorseli AYNI — dil gecmiyor").toBe(false);
});
