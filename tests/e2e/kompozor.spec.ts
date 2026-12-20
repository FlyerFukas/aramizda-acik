import { expect, test } from "@playwright/test";

/**
 * Kompozor — kademeli ifsa katmani.
 *
 * Testler OTURUMSUZ. Paylasimin kendisi elle dogrulandi (12 Eylul): uc asama,
 * yeni baslik olusturma, anonim yayin, geri alma. Buradakiler katmanin
 * davranisini ve urun kurallarini koruyor.
 */

test("yazma dugmesi her ekranda var", async ({ page }) => {
  await page.goto("/tr");
  await expect(page.getByRole("button", { name: "Ne olduğunu yaz" })).toBeVisible();

  // Baslik sayfasinda da — ayri sekme YOK (KARARLAR.md 6.4)
  // Listeye `/kesfet`ten giriliyor; ana ekran 22'den beri akis.
  await page.goto("/tr/kesfet");
  await expect(page.getByRole("button", { name: "Ne olduğunu yaz" })).toBeVisible();
  if ((await page.locator("#basliklar a").count()) > 0) {
    await page.locator("#basliklar a").first().click();
    await page.waitForURL(/\/baslik\//);
    await expect(page.getByRole("button", { name: "Ne olduğunu yaz" })).toBeVisible();
  }
});

test("kompozor katman olarak aciliyor, sayfa degismiyor", async ({ page }) => {
  await page.goto("/tr");
  const oncekiUrl = page.url();

  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();
  await expect(page.locator("#kompozor-baslik")).toBeVisible();

  // Ayri sayfaya gitmedi: kullanici okudugu yerden kopmadi
  expect(page.url()).toBe(oncekiUrl);
});

test("on bir duygu etiketi var ve secilebiliyor", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  /**
   * ⚠️ `#duygu-etiketleri` ILE — cıplak `fieldset` ile DEGIL.
   *
   * Konu cipleri (19 Eylul · §32) de bir `fieldset` icinde ve onlarda da
   * `aria-pressed` var. Genel secici sayiyi 7'den 16'ya cikarip bu testi
   * dusurmustu — iddia degismemisti, secici yanlisti.
   */
  const etiketler = page.locator("#duygu-etiketleri button[aria-pressed]");
  // 7 olumsuz + kararsiz, umutlu, rahatlamis, minnettar (KARARLAR.md 44.4).
  await expect(etiketler).toHaveCount(11);

  await etiketler.first().click();
  await expect(etiketler.first()).toHaveAttribute("aria-pressed", "true");
});

test("anonim kutusu VARSAYILAN ACIK", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  /**
   * KARARLAR.md 9.4 — kullanicinin en kit kaynagi sosyal sapkinlik;
   * anonimlik varsayilani bu urundeki en guclu tek kaldirac.
   *
   * NOT: Base UI Checkbox iki eleman uretiyor — `id` gizli native input'a
   * gidiyor, erisilebilirlik durumu gorunur dugmede. Rol uzerinden
   * sorguluyoruz ki ekran okuyucunun gordugu seyi dogrulamis olalim.
   */
  await expect(page.getByRole("checkbox", { name: /anonim/i })).toBeChecked();
});

test("metin alanlari zorunlu degil — 1. asamada durmak gecerli", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await page.locator("#kompozor-baslik").fill("Deneme başlığı");
  await page.locator("fieldset button[aria-pressed]").first().click();

  // Tek cumle ve govde BOS, yine de paylas aktif olmali
  await expect(page.getByRole("button", { name: "Paylaş", exact: true })).toBeEnabled();
});

test("duygu secilmeden paylas kapali", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();
  await page.locator("#kompozor-baslik").fill("Deneme başlığı");

  await expect(page.getByRole("button", { name: "Paylaş", exact: true })).toBeDisabled();
});

test("ozerklik cumlesi gorunuyor", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  // "Ama sen ozgursun" kalibi (KANCA-DONGUSU.md 4.3)
  await expect(page.locator("body")).toContainText("bırakabilirsin");
});

test("taslak kapatinca kaybolmuyor", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();
  await page.locator("#kompozor-baslik").fill("Kaybolmaması gereken taslak");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  // Utanc aninda yazilmis bir metni kaybettirmek bu urunde pahali bir hata
  await expect(page.locator("#kompozor-baslik")).toHaveValue("Kaybolmaması gereken taslak");
});

test("oturumsuz paylasim giris sayfasina goturuyor", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await page.locator("#kompozor-baslik").fill("Oturumsuz deneme");
  await page.locator("fieldset button[aria-pressed]").first().click();
  await page.getByRole("button", { name: "Paylaş", exact: true }).click();

  await expect(page).toHaveURL(/\/giris/, { timeout: 20_000 });
});
