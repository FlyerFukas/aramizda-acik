import { expect, test } from "@playwright/test";

/**
 * Parola sifirlama ve e-posta dogrulama akisi.
 *
 * Bu testler OTURUMSUZ kosuyor — zaten akisin tamami oturumsuz. Jeton
 * uretimi ve parola degisikligi elle uctan uca dogrulandi (14 Eylul,
 * ciktisi DURUM.md'de): istek -> jeton -> `?token=` yonlendirmesi ->
 * parola degisti -> jeton tek kullanimlik.
 *
 * Buradakiler ULASILABILIRLIGI ve JETON KAPISINI koruyor.
 */

test("giris ekraninda parola sifirlama yolu var", async ({ page }) => {
  await page.goto("/tr/giris");

  /**
   * ⚠️ REGRESYON: `Kimlik.parolaUnuttum` metni ceviri dosyasinda vardi ama
   * hicbir yerden BAGLANMIYORDU — parolasini unutan kullanicinin sifirlama
   * sayfasina ulasma yolu yoktu. Bu testin varlik sebebi o.
   */
  const baglanti = page.getByRole("link", { name: /parolamı unuttum|forgot my password/i });
  await expect(baglanti).toBeVisible();

  await baglanti.click();
  await page.waitForURL(/\/sifre-sifirla/);
  await expect(page.getByLabel(/e-posta|email/i)).toBeVisible();
});

test("jetonsuz sifre-yenile parola alani GOSTERMIYOR", async ({ page }) => {
  await page.goto("/tr/sifre-yenile");

  /**
   * Bos bir form gosterip gonderdikten sonra "gecersiz jeton" demek,
   * kullaniciya bosuna parola dusundurmek olurdu. Form hic render edilmiyor.
   */
  await expect(
    page.getByRole("heading", { name: /bu bağlantı artık geçerli değil/i }),
  ).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  /**
   * ⚠️ `getByRole("link")` DEGIL `button`: Base UI `<Button nativeButton={false}>`
   * `<a role="button" href=...>` uretiyor — gezinme ama ekran okuyucuya
   * "dugme" diye duyuruluyor. Uygulama genelinde var olan bir desen
   * (ana ekrandaki "Oku" / "Ben de yasadim" da boyle). Test gercegi
   * yansitiyor; desen degisirse burasi da degisecek.
   */
  const yeniBaglanti = page.getByRole("button", { name: /yeni bağlantı iste/i });
  await expect(yeniBaglanti).toBeVisible();
  await expect(yeniBaglanti).toHaveAttribute("href", /sifre-sifirla/);
});

test("gecersiz jeton hatasi parola alanini acmiyor", async ({ page }) => {
  /**
   * better-auth jeton gecersizse `?error=INVALID_TOKEN` ile yonlendiriyor ve
   * `token` parametresini de birakabiliyor. Sayfa `error` varsa jetonu YOK
   * SAYIYOR — yoksa gecersiz jetonla form acilirdi.
   */
  await page.goto("/tr/sifre-yenile?token=gecersiz&error=INVALID_TOKEN");

  await expect(
    page.getByRole("heading", { name: /bu bağlantı artık geçerli değil/i }),
  ).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});

test("gecerli jetonla parola alani aciliyor", async ({ page }) => {
  await page.goto("/tr/sifre-yenile?token=ornek-jeton-degeri");

  await expect(page.getByRole("heading", { name: /yeni parola belirle/i })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(1);
});

test("e-posta dogrulama yeniden gonderme sayfasi acik", async ({ page }) => {
  /**
   * `KayitFormu` kayittan sonra bekleme ekranini zaten gosteriyor. Bu sayfa
   * o sekmeyi kapatmis ya da baglantinin suresi dolmus kisi icin — tek giris
   * noktasi olmadan o kullanici kilitli kaliyordu.
   */
  await page.goto("/tr/eposta-dogrula");
  await expect(page.getByLabel(/e-posta|email/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /yeniden gönder/i })).toBeVisible();
});

test("sifirlama akisi e-posta adresini URL'de tasimiyor", async ({ page }) => {
  /**
   * ⚠️ Adres `?eposta=` ile gecirilse tarayici gecmisine, sunucu gunluklerine
   * ve `Referer` basligina duserdi. Bu urunde bir adresin buraya kayitli
   * oldugunu bilmek, kisinin basarisizliklarini yazdigini ele verir.
   */
  await page.goto("/tr/eposta-dogrula");
  expect(page.url()).not.toMatch(/eposta=|email=/i);

  await page.goto("/tr/sifre-sifirla");
  expect(page.url()).not.toMatch(/eposta=|email=/i);
});
