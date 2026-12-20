import { expect, type Page } from "@playwright/test";

/**
 * TOHUM VERISI — ON KOSUL, "varsa test et" DEGIL.
 *
 * ⚠️ BU DOSYA BIR VAKANIN URUNU (HANDOFF 18 Eylul).
 *
 * E2E takiminda 34 test, aylarca, hicbir sey dogrulamadan yesil gorundu.
 * Sebep bir mantik hatasi degildi; her testin basindaki su kaliptı:
 *
 *     const gidildi = await ilkBasligaGit(page);
 *     test.skip(!gidildi, "tohum verisi yok");
 *
 * `/kesfet` sayfasindaki `id="basliklar"` bir yeniden duzenlemede dusunce
 * sayac sifira indi, her test kendini atladi ve takim YESIL kaldi. Atlanan
 * test dusmez — yalan soyler. Kirilan sey, kirildigini soylemek zorunda.
 *
 * Bu yuzden buradaki yardimcilar BOOLEAN DONDURMUYOR. Veri yoksa testi
 * DUSURUYORLAR ve ne yapilacagini yaziyorlar: `pnpm tohum`.
 *
 * ⚠️ Yeni bir e2e testi yazarken "veri yoksa atla" KALIBINI KURMA.
 * Testin ihtiyac duydugu veri tohumda yoksa dogru cozum tohumu
 * genisletmek (`scripts/tohum.ts`), atlamak degil.
 */

/** Tohum verisi olmadan hicbir sey dogrulanamaz — bunu soyleyen tek cumle. */
const EKSIK = "Tohum verisi yok. Once: pnpm tohum";

/**
 * Baslik listesinin DOLU oldugunu dogrular. Sayfayi acmaz — cagiran taraf
 * zaten `/tr/kesfet`te.
 *
 * ⚠️ `#basliklar` capasi bilerek burada TEK YERDE yaziyor. Once her testin
 * icinde kopyalanmisti; capa dusunce 34 yerde ayni anda sessizce bozuldu.
 */
export async function tohumBasliklariVar(page: Page) {
  const basliklar = page.locator("#basliklar a");
  await expect(basliklar.first(), EKSIK).toBeVisible();
  return basliklar;
}

/** Kesfet sayfasini acar ve baslik listesinin dolu oldugunu dogrular. */
export async function basliklariAc(page: Page) {
  await page.goto("/tr/kesfet");
  return tohumBasliklariVar(page);
}

/** Ilk basligin sayfasini acar. Veri yoksa testi DUSURUR. */
export async function ilkBasligaGit(page: Page): Promise<void> {
  const basliklar = await basliklariAc(page);
  await basliklar.first().click();
  await page.waitForURL(/\/baslik\//);
}

/**
 * Sayfadaki hikaye kartlarini dondurur ve en az `enAz` tane oldugunu
 * dogrular. Tohum birden fazla hikaye uretiyor; bir tanesinin cikmasi
 * testin atlanma sebebi degil, tohumun bozuldugunun isaretidir.
 */
export async function hikayeler(page: Page, enAz = 1) {
  const kartlar = page.locator("article");
  await expect(kartlar.nth(enAz - 1), `${EKSIK} (en az ${enAz} hikaye gerekli)`).toBeVisible();
  return kartlar;
}
