import { expect, test } from "@playwright/test";

/**
 * Kayit ve giris ekranlari.
 *
 * GERCEK KAYIT DENENMIYOR: veritabanina yazar ve e-posta gondermeye calisir.
 * Uctan uca kayit elle dogrulandi (12 Eylul); buradaki testler ekranin
 * kendisini ve dogrulama davranisini koruyor.
 */

/**
 * Turnstile jetonunun gelmesini bekler.
 *
 * Jeton gelmeden form gonderilirse better-auth captcha hatasi doner ve test
 * yanlis mesaji dogrular. Yerelde Cloudflare'in test anahtari kullaniliyor,
 * jeton bir kac saniyede geliyor.
 */
async function captchaHazir(page: import("@playwright/test").Page) {
  await page
    .waitForFunction(
      () => {
        const g = document.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
        // Widget hic yoksa (site key tanimsiz) beklemeye gerek yok
        return !g || !!g.value;
      },
      null,
      { timeout: 20_000 },
    )
    .catch(() => {
      // Jeton gelmediyse testi kilitlemiyoruz; ilgili beklenti zaten patlar.
    });
}

test("kayit sayfasi aciliyor ve anonimlik guvencesi gorunuyor", async ({ page }) => {
  await page.goto("/tr/kayit");

  await expect(page.getByRole("heading", { name: "Aramıza katıl" })).toBeVisible();

  // Anonimlik guvencesi kayit oncesi en buyuk giris engelini kaldiriyor —
  // metnin kaybolmasi urun karari ihlali olur (KANCA-DONGUSU.md 4.2).
  await expect(page.locator("main")).toContainText("anonim görünür");
});

test("bos form gonderilince turkce dogrulama hatalari cikiyor", async ({ page }) => {
  await page.goto("/tr/kayit");
  await page.getByRole("button", { name: "Hesabı oluştur" }).click();

  await expect(page.locator("main")).toContainText("en az 3 karakter");
  await expect(page.locator("main")).toContainText("en az 10 karakter");

  // Erisilebilirlik: hatali alanlar isaretlenmeli
  await expect(page.locator('input[aria-invalid="true"]')).toHaveCount(3);
});

test("giris sayfasi tek kimlik alani sunuyor", async ({ page }) => {
  await page.goto("/tr/giris");

  await expect(page.getByRole("heading", { name: "Tekrar hoş geldin" })).toBeVisible();
  // E-posta mi kullanici adi mi diye dusundurmuyoruz
  await expect(page.locator("main")).toContainText("E-posta veya kullanıcı adı");
});

test("yanlis kimlikle giriste dogru hata mesaji cikiyor", async ({ page }) => {
  await page.goto("/tr/giris");

  await captchaHazir(page);

  await page.locator("#kimlik").fill("olmayan_kullanici_xyz");
  await page.locator("#parola").fill("kesinlikle-yanlis-parola");
  await page.getByRole("button", { name: "Giriş yap" }).click();

  // "Bir seyler ters gitti" degil, gercek sebep gorunmeli.
  //
  // `main` ile sinirlandirildi: Next.js'in rota duyurucusu da role="alert"
  // tasiyor ve sade `getByRole("alert")` iki elemana denk geliyor.
  await expect(page.locator('main [role="alert"]')).toContainText("eşleşmedi", {
    timeout: 15_000,
  });
});

test("kayit ve giris sayfalari birbirine bagli", async ({ page }) => {
  await page.goto("/tr/kayit");
  await page.getByRole("link", { name: "Giriş yap" }).click();
  await expect(page).toHaveURL(/\/tr\/giris/);

  await page.getByRole("link", { name: "Hesap aç" }).click();
  await expect(page).toHaveURL(/\/tr\/kayit/);
});

test("kimlik sayfalarinda konsol hatasi yok", async ({ page }) => {
  const hatalar: string[] = [];
  page.on("console", (m) => m.type() === "error" && hatalar.push(m.text()));
  page.on("pageerror", (e) => hatalar.push(e.message));

  // networkidle KULLANILMIYOR: Turnstile surekli ag trafigi uretiyor ve bu
  // durum hicbir zaman olusmuyor — test 30 saniye bekleyip patliyordu.
  await page.goto("/tr/kayit");
  await captchaHazir(page);
  await page.goto("/tr/giris");
  await captchaHazir(page);

  // Turnstile'in dis kaynakli uyarilari disarida birakiliyor
  const bizimkiler = hatalar.filter((h) => !/turnstile|cloudflare/i.test(h));
  expect(bizimkiler).toEqual([]);
});
