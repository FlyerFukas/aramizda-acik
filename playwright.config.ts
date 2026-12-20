import { defineConfig, devices } from "@playwright/test";

const TEMEL_URL = process.env.PLAYWRIGHT_TEMEL_URL ?? "http://localhost:3300";

/**
 * ⚠️ PROJE ZINCIRI — dort proje, iki kurulum.
 *
 *   veri-kontrol  ── tohum verisi var mi?            (oturum gerektirmez)
 *        ├── masaustu / mobil   oturumsuz kurallar, paralel
 *        └── oturum-kurulum ── iki hesabin cerezi
 *                 └── oturumlu  cekirdek dongu, SIRALI
 *
 * ⚠️ `masaustu`/`mobil` TEST HESAPLARINA BAGLI DEGIL. Oturumsuz takimi
 * giris kurulumuna bagimli kilmak, `pnpm test-hesap` calistirilmadigi
 * her makinede tum takimi olduruerdu — oysa o testlerin hesapla isi yok.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  /**
   * ⚠️ YERELDE DE 1 DENEME HAKKI — ve bu bir ATLAMA DEGIL.
   *
   * Gozlem (19 Eylul): tam takim 8 isciyle bir DEV SUNUCUSUNA vuruyor.
   * Her kosuda BIR ya da IKI test dusuyor, ama her seferinde BASKASI, ve
   * dusenlerin hepsi tek basina kosturuldugunda geciyor. Yani sinanan sey
   * degil, altindaki sunucu dalgalaniyor.
   *
   * Yeniden deneme burada dogru arac cunku SONUCU GIZLEMIYOR: Playwright
   * ikinci denemede gecen testi "passed" degil FLAKY olarak raporluyor.
   * Atlama yalan soyler, flaky soylemez — "gecti ama guvenme" der.
   *
   * ⚠️ Raporda `flaky` gorursen bunu gurultu sayma. Ayni test tekrar tekrar
   * flaky cikiyorsa orada gercek bir yaris vardir; iki kez ust uste duserse
   * takim zaten kirmizi kaliyor.
   */
  retries: process.env.CI ? 2 : 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: TEMEL_URL,
    trace: "on-first-retry",
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
  },
  projects: [
    {
      name: "veri-kontrol",
      testMatch: /veri\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "oturum-kurulum",
      testMatch: /kurulum\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["veri-kontrol"],
    },
    {
      name: "masaustu",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /oturumlu\//,
      dependencies: ["veri-kontrol"],
    },
    {
      name: "mobil",
      use: { ...devices["Pixel 7"] },
      testIgnore: /oturumlu\//,
      dependencies: ["veri-kontrol"],
    },
    {
      /**
       * OTURUMLU TAKIM — yalnizca masaustu, yalnizca SIRALI.
       *
       * ⚠️ TEK TARAYICI: ayni testi iki cihazda kosmak ayni iki hesabi
       * ayni anda kullanmak demek. Adimlar birbirinin verisini bekliyor
       * (yaz → isaretle → yanitla → geri al); iki kosu birbirinin
       * hikayesini bulup carpisirdi. Mobil gorunum zaten oturumsuz
       * takimda kapsaniyor.
       *
       * ⚠️ `workers: 1`: yazma hiz sinirlari KULLANICI basina (gonderi
       * dakikada 5, anonim gonderi dakikada 2). Paralel kosan iki oturumlu
       * test ayni hesabi paylasirdi ve ikisi de 429 alirdi — hata mesaji
       * "cokFazlaDeneme" olurdu ve sebep kodda aranirdi (HANDOFF 4.2).
       */
      name: "oturumlu",
      testMatch: /oturumlu\/.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["oturum-kurulum"],
      workers: 1,
      fullyParallel: false,
    },
  ],
  webServer: {
    // Port `dev` betiginin kendisinde (package.json) — burada tekrarlanmiyor.
    command: "pnpm dev",
    url: TEMEL_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
