import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * Moderasyon paneli ve ayarlar — yetki sinirlari.
 *
 * Testler OTURUMSUZ kosuyor. Moderator davranisi (gizle/goster, denetim izi,
 * gercek kimlik) elle dogrulandi (17 Eylul, ciktisi DURUM.md'de).
 *
 * ⚠️ BURADAKI IKI TESTIN KORUDUGU SEY: bu iki sayfa oturum GEREKTIRIYOR ve
 * moderasyon paneli AYRICA rol istiyor. Panel gercek kullanici adlarini
 * gosteren TEK yuzey (KARARLAR.md 9.4) — yetki kontrolu kayarsa anonimlik
 * maskesi komple duser.
 */

test("moderasyon paneli oturumsuz ziyaretciye acilmiyor", async ({ page }) => {
  await page.goto("/tr/moderasyon");
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

test("ayarlar oturumsuz ziyaretciye acilmiyor", async ({ page }) => {
  await page.goto("/tr/ayarlar");
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

test("oturumsuz ust barda ayarlar/moderasyon girisi yok", async ({ page }) => {
  await page.goto("/tr");
  // `banner` rolu ust bari veriyor; hikaye kartlarinin `<header>`leri degil.
  // Gerekce: tests/e2e/bildirim.spec.ts icindeki uzun not.
  const ustBar = page.getByRole("banner");
  await expect(ustBar.getByRole("link", { name: /ayarlar|settings/i })).toHaveCount(0);
  await expect(ustBar.getByRole("link", { name: /moderasyon|moderation/i })).toHaveCount(0);
});

test("bildirme menude, dugme tepsisinde degil", async ({ page }) => {
  // Baslik listesi artik `/kesfet`te (KARARLAR.md 22) — ana ekran akis.
  await ilkBasligaGit(page);

  /**
   * KARARLAR.md 9.1: sikayet edilen sey icerigin OLUMSUZ OLMASI degil —
   * bu urunun cekirdegi zaten olumsuz duygu — yikici YANITtir. Bildirme
   * dugmesi "ben de"nin yaninda dururken "begenmedim" anlaminda kullanilir.
   *
   * Yani "Bildir" DOGRUDAN gorunur olmamali; menunun arkasinda olmali.
   */
  await expect(page.getByRole("button", { name: /^bildir$/i })).toHaveCount(0);
});
