import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * BASLIK TAKIBI (KANCA-DONGUSU.md 4 · 7.1 Katman 1 · B2).
 *
 * Bu dosya OTURUMSUZ davranisi ve urun kurallarini olcuyor. Oturumlu
 * dongu (yaz → isaretle → yanitla → bildirim → geri al) 19 Eylul'den beri
 * `tests/e2e/oturumlu/` altinda, iki gercek hesapla kosuyor.
 *
 * Takip → bildirim zinciri tarayicida elle dogrulandi (HANDOFF 18 Eylul):
 * takipci bulundu, bildirim `kuyruga_alindi`, geri alma penceresine
 * planlandi, gonderi silininde CASCADE ile yok oldu.
 */

test("baslik sayfasinda takip dugmesi var", async ({ page }) => {
  await ilkBasligaGit(page);

  await expect(page.getByRole("button", { name: /^Takip et$/ })).toBeVisible();
});

test("oturumsuz takip denemesi girise goturuyor", async ({ page }) => {
  await ilkBasligaGit(page);

  /**
   * 5.1: ziyaretciye kayit duvari kurulmuyor — dugme GORUNUYOR ve basilabiliyor.
   * Giris, eylemi denedikten SONRA isteniyor. Dugmeyi gizlemek ya da devre disi
   * birakmak, ne kaybettigini bilmeden geri donmesi demek olurdu.
   */
  await page.getByRole("button", { name: /^Takip et$/ }).click();
  await page.waitForURL(/\/giris/);
  expect(page.url()).toContain("/giris");
});

/**
 * ⚠️ TAKIPCI SAYISI HICBIR YERDE GORUNMEYECEK.
 *
 * KANCA-DONGUSU 4: "Takipçi — Sayıyı gösterme, gösterdiğin an LinkedIn'e
 * döner." Bu, eklenmesi en kolay ve geri alinmasi en zor seylerden biri:
 * bir kez gorundukten sonra bir olcu haline gelir.
 */
test("takipci sayisi gosterilmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/\d+\s*(takipçi|takip eden|follower)/i);
});

/**
 * ⚠️ TAKIP BIR SOZ VERIYOR: "yeni hikaye yazilinca haberin olur."
 * O soz arayuzde YAZILI olmali; yazmayan bir dugme ne yaptigini soylemiyor
 * demektir ve kullanici onu ya hic kullanmaz ya da yanlis bekler.
 */
test("takip dugmesi ne yaptigini soyluyor", async ({ page }) => {
  await ilkBasligaGit(page);

  const dugme = page.getByRole("button", { name: /^Takip et$/ });
  await expect(dugme).toHaveAttribute("title", /yeni bir hikâye yazılınca haberin olur/i);
});
