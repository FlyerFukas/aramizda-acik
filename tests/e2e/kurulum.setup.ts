import { expect, test as kurulum } from "@playwright/test";

import { apiIleGiris, HESAPLAR, OTURUM_DOSYASI } from "./yardim/hesaplar";

/**
 * OTURUMLU E2E KURULUMU — iki hesap icin `storageState` uretir.
 *
 * ⚠️ NEDEN VAR: bu takimin en buyuk KOR NOKTASI oturumlu ekranlardi.
 * `/ben`, `/ayarlar`, `/moderasyon`, "Bize yaz", kompozor, yanit, "ben de",
 * bildirim — hicbirinin ICERIGI test edilmiyordu; e2e yalnizca "oturumsuz
 * ziyaretci girise yonleniyor mu" diyordu. Yani urunun cekirdek dongusu
 * (KANCA-DONGUSU.md 5) tamamen elle dogrulaniyordu.
 *
 * ⚠️ HESAPLARI BU DOSYA OLUSTURMUYOR — bilerek.
 * `pnpm test-hesap` hesaplari SILIP yeniden kuruyor; onu her e2e kosusunda
 * calistirmak, test disi verileri de goturen yikici bir yan etki olurdu.
 * Hesap yoksa burasi ANLASILIR BIR HATAYLA DURUYOR.
 *
 * ⚠️ ATLAMIYOR, DUSUYOR. Bu projede 34 testin sessizce atlandigi bir vaka
 * var (HANDOFF 18 Eylul): atlanan test dusmez, yalan soyler. Kurulum
 * yapilamiyorsa oturumlu takim KOSMAMALI ve bunu gurultuyle soylemeli.
 */

/**
 * ⚠️ SIRALI — YAKALANMIS BIR FLAKE (19 Eylul).
 *
 * Iki hesap paralel kosarken ikisi de ayni anda `/tr/ben`e gidiyordu ve o
 * rota dev sunucusunda HENUZ DERLENMEMIS oluyordu. Iki eszamanli ilk
 * derleme yarisi yariyi bozdu: sunucu `SyntaxError: Unexpected end of JSON
 * input` verdi, tarayici da ayni hatayi yedi, sayfa hic cizilmedi.
 *
 * Mesaj koda isaret ediyordu ("baslik bulunamadi") ama sebep koda degil
 * derleme yarisina aitti. Ikinci kosuda kendiliginden gecti — yani yesile
 * donen, tekrar tekrar geri gelen tipte bir flake. Sirali kosmak yarisi
 * tamamen ortadan kaldiriyor; iki giristen ibaret bir kurulumda paralellik
 * zaten olcusuz bir kazanc.
 */
kurulum.describe.configure({ mode: "serial" });

/**
 * Soguk derleme 5 saniyeyi asabiliyor (Turbopack ilk istek). Varsayilan
 * onay zaman asimi bu adim icin gercekci degil.
 */
const DERLEME_PAYI = { timeout: 30_000 };

kurulum("test anahtarlari kullaniliyor mu", async () => {
  /**
   * `apiIleGiris` captcha'yi Cloudflare'in TEST anahtariyla geciyor.
   * Gercek anahtarla o yol calismaz ve giris 403 doner — sebebi anlamak
   * zor olur. Onun yerine burada, bastan ve acikca soyluyoruz.
   */
  const siteAnahtari = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  expect(
    siteAnahtari.startsWith("1x") || siteAnahtari === "",
    `Turnstile GERCEK anahtarla yapilandirilmis (${siteAnahtari.slice(0, 6)}…). ` +
      `Oturumlu e2e kurulumu API ile giris yapiyor ve captcha'yi test ` +
      `anahtariyla geciyor. Yerel gelistirmede 1x0000... test anahtarlarini kullan.`,
  ).toBe(true);
});

kurulum("birinci hesabin oturumu kaydedildi", async ({ page }) => {
  await apiIleGiris(page.request, HESAPLAR.bir);

  // Cerezin GERCEKTEN ise yaradigini dogrula — dosyayi kaydetmeden once.
  await page.goto("/tr/ben");
  await expect(page.getByRole("heading", { name: "Senin yazdıkların" })).toBeVisible(DERLEME_PAYI);

  await page.context().storageState({ path: OTURUM_DOSYASI.bir });
});

kurulum("ikinci hesabin oturumu kaydedildi", async ({ page }) => {
  await apiIleGiris(page.request, HESAPLAR.iki);

  await page.goto("/tr/ben");
  await expect(page.getByRole("heading", { name: "Senin yazdıkların" })).toBeVisible(DERLEME_PAYI);

  await page.context().storageState({ path: OTURUM_DOSYASI.iki });
});
