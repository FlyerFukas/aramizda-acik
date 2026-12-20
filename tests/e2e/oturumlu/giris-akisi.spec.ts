import { expect, test } from "@playwright/test";

import { HESAPLAR, PAROLA } from "../yardim/hesaplar";

/**
 * GERCEK FORMDAN GIRIS — captcha dahil.
 *
 * ⚠️ NEDEN AYRI BIR DOSYA: `kurulum.setup.ts` oturumu API ile aciyor, cunku
 * tum oturumlu takimi Cloudflare'in CDN'ine bagimli kilmak istemiyoruz.
 * Ama o tercih, giris formunun kendisini test etmemek anlamina gelemez —
 * kullanicinin gectigi yol bu. Kirilgan yer tam olarak burasi: captcha
 * jetonu gelmeden gonderilen istek sunucuda reddediliyor ve hata mesaji
 * "parolan yanlis" gibi okunuyor.
 *
 * ⚠️ BU DOSYA `storageState` KULLANMIYOR. `oturumlu` projesinde varsayilan
 * baglam OTURUMSUZ; cerezi ihtiyaci olan test kendi baglamini aciyor
 * (`cekirdek-dongu.spec.ts`). Buraya hazir oturum verilseydi form hic
 * gorunmezdi — test yesil olur, hicbir sey kanitlamazdi.
 */

/** Widget'in jetonu urettigi gizli alan (`@marsidev/react-turnstile`). */
const JETON_ALANI = 'input[name="cf-turnstile-response"]';

test("gecerli bilgilerle giris yapiliyor ve oturum aciliyor", async ({ page }) => {
  await page.goto("/tr/giris");
  await expect(page.getByRole("heading", { name: "Tekrar hoş geldin" })).toBeVisible();

  await page.locator("#kimlik").fill(HESAPLAR.bir.eposta);
  await page.locator("#parola").fill(PAROLA);

  /**
   * ⚠️ JETON GELMEDEN GONDERME.
   *
   * Form jeton yoksa `x-captcha-response` basligini HIC gondermiyor ve
   * sunucu istegi reddediyor. Beklemeden basmak, testi captcha'nin
   * yuklenme hizina bagli kilardi: bazen yesil, bazen kirmizi.
   *
   * Zaman asimi olursa sebep kodda degil ortamda: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   * eksik, ya da Cloudflare panelinde `localhost` bu widget'a ekli degil
   * (`TurnstileAlani` yorumu).
   */
  await expect
    .poll(
      async () =>
        (
          await page
            .locator(JETON_ALANI)
            .inputValue()
            .catch(() => "")
        ).length,
      {
        message: "Turnstile jetonu uretilmedi — site anahtarini ve alan adi iznini kontrol et",
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Giriş yap" }).click();

  // Giris basarili olunca ana ekrana donuyor.
  await page.waitForURL(/\/tr\/?$/, { timeout: 20_000 });

  // ⚠️ URL yetmez: oturum GERCEKTEN acildi mi? `/ben` oturum istiyor.
  await page.goto("/tr/ben");
  await expect(page.getByRole("heading", { name: "Senin yazdıkların" })).toBeVisible();
});

test("kullanici adiyla da giris yapiliyor", async ({ page }) => {
  /**
   * Form "@" iceriyorsa e-posta, icermiyorsa kullanici adi uzerinden
   * giris yapiyor — iki AYRI better-auth ucu (`signIn.email` /
   * `signIn.username`). Ayni test degiller; ikincisi kolayca bozulabilir
   * ve bozuldugu ekranda "bilgiler hatali" olarak gorunur.
   */
  await page.goto("/tr/giris");

  await page.locator("#kimlik").fill(HESAPLAR.iki.kullaniciAdi);
  await page.locator("#parola").fill(PAROLA);

  await expect
    .poll(
      async () =>
        (
          await page
            .locator(JETON_ALANI)
            .inputValue()
            .catch(() => "")
        ).length,
      {
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL(/\/tr\/?$/, { timeout: 20_000 });

  await page.goto("/tr/ben");
  await expect(page.getByRole("heading", { name: "Senin yazdıkların" })).toBeVisible();
});

test("yanlis parola oturum acmiyor ve formda kaliyor", async ({ page }) => {
  await page.goto("/tr/giris");

  await page.locator("#kimlik").fill(HESAPLAR.bir.eposta);
  await page.locator("#parola").fill("bu-parola-yanlis-12345");

  await expect
    .poll(
      async () =>
        (
          await page
            .locator(JETON_ALANI)
            .inputValue()
            .catch(() => "")
        ).length,
      {
        timeout: 30_000,
      },
    )
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Giriş yap" }).click();

  /**
   * ⚠️ ASIL OLCUM "hata mesaji gorundu mu" DEGIL, "oturum acilmadi mi".
   *
   * Metne bakan bir test, mesaj degistiginde duser ama guvenlik acigi
   * acildiginda DUSMEZ. Burada sorulan sey dogru soru: yanlis parolayla
   * korumali sayfaya girilebiliyor mu?
   */
  await expect(page).toHaveURL(/\/giris/);

  await page.goto("/tr/ben");
  await expect(page).toHaveURL(/\/giris/, { timeout: 15_000 });
});
