import { expect, test } from "@playwright/test";

import { basliklariAc } from "./yardim/tohum";

/**
 * KONU ETIKETI (KARARLAR.md 32.1 · 32.2 · 32.4).
 *
 * ⚠️ BU DOSYANIN KORUDUGU IKI CUMLE:
 *
 *   1. Konu bir FILTRE, siralama sinyali DEGIL (22.4).
 *   2. MEVCUT bir basliga yazana hicbir yeni soru SORULMAZ (32.1).
 *
 * Ikincisi ozellikle kirilgan: kompozorde tek bir kosulun dusmesi yeter ve
 * sonuc sessizdir — ekranda fazladan bir soru cikar, kimse hata almaz, ama
 * 31.2'de kapatilan kompozor hiyerarsisi geri acilmis olur.
 */

test("kesfet konu cipleri gorunuyor ve tumu secili basliyor", async ({ page }) => {
  await basliklariAc(page);

  const cipler = page.locator("#konu-cipleri a");
  await expect(cipler.first()).toBeVisible();

  // "Tumu" HER ZAMAN ilk ve filtresiz gorunumde secili.
  const tumu = cipler.first();
  await expect(tumu).toHaveText("Tümü");
  await expect(tumu).toHaveAttribute("aria-current", "page");
});

test("konu secince liste DARALIYOR, siralama degismiyor", async ({ page }) => {
  await basliklariAc(page);
  const oncekiSayi = await page.locator("#basliklar li").count();

  await page.locator("#konu-cipleri a", { hasText: "kariyer" }).click();
  await page.waitForURL(/konu=kariyer/);

  const sonrakiSayi = await page.locator("#basliklar li").count();

  /**
   * ⚠️ ASIL IDDIA: filtre DARALTIYOR. Esitlik de gecerli olabilirdi (tum
   * basliklar kariyer olsaydi) ama tohumda dokuz konu var ve kariyer
   * hepsini kapsamiyor — daralmiyorsa filtre calismiyor demektir.
   */
  expect(sonrakiSayi).toBeGreaterThan(0);
  expect(sonrakiSayi, "konu filtresi listeyi daraltmadi").toBeLessThan(oncekiSayi);

  // Secili cip degisti.
  await expect(page.locator("#konu-cipleri a[aria-current='page']")).toHaveText("kariyer");
});

test("gecersiz konu parametresi hata degil, TUMU", async ({ page }) => {
  /**
   * Parametre elle yazilabiliyor ya da eski bir baglantidan gelebiliyor.
   * Kullaniciya "gecersiz konu" ekrani gostermek, bir gezinme kolayligini
   * hata mesajina cevirmek olurdu.
   */
  await page.goto("/tr/kesfet?konu=hayvan-haklari");

  await expect(page.locator("#basliklar li").first()).toBeVisible();
  await expect(page.locator("#konu-cipleri a[aria-current='page']")).toHaveText("Tümü");
});

test("bos konuda cikis yolu var ve metin KIMSE hakkinda degil", async ({ page }) => {
  // Tohumda `iliskiler` konulu baslik yok.
  await page.goto("/tr/kesfet?konu=iliskiler");

  await expect(page.getByRole("link", { name: "Tüm başlıkları göster" })).toBeVisible();

  /**
   * ⚠️ "Henuz kimse yazmamis" YASAK — asagi yonlu sosyal kanit yazmamayi
   * normallestirir (Cialdini ch04 anti-deseni). Cumle YOKLUGU degil
   * DARALTMAYI anlatmali.
   */
  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/henüz kimse|kimse yazmamış|ilk sen|hiç kimse/i);
});

/**
 * ⚠️ KONU SIRALAMAYA KARISMIYOR — arayuzden gorunur kanit.
 *
 * Yapisal denetim (`tests/birim/konu-denetimi.test.ts`) `orderBy`i tariyor;
 * burasi sonucu olcuyor. Ikisi ayri sey: biri kodun soyledigini, oteki
 * ekranin yaptigini kontrol ediyor.
 */
test("filtresiz liste ters kronolojik kaliyor", async ({ page }) => {
  await basliklariAc(page);

  const zamanlar = await page
    .locator("#basliklar li time")
    .evaluateAll((oge) => oge.map((e) => e.getAttribute("datetime") ?? ""));

  if (zamanlar.length < 2) return; // tek satirda siralama iddiasi yok

  const sirali = [...zamanlar].sort().reverse();
  expect(zamanlar, "liste ters kronolojik degil — bir siralama sinyali eklenmis").toEqual(sirali);
});

test("yeni baslik acarken konu SORULUYOR", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await expect(page.locator("#kompozor-baslik")).toBeVisible();
  await expect(page.getByText("Bu hangi alanla ilgili?")).toBeVisible();
});

/**
 * ⚠️ BU DOSYANIN EN ONEMLI TESTI (KARARLAR.md 32.1).
 *
 * Mevcut bir basliga yazan kisiye konu SORULMAMALI: konu basligin ozelligi
 * ve o baslik acilirken zaten secilmis. Kullanicilarin cogu bu yoldan
 * geciyor — B1 oneri paneli onlari mevcut basliga yonlendiriyor.
 *
 * Kosul tek bir satir (`secilenBaslikKimlik === null`) ve dustugunde hicbir
 * hata cikmaz; yalnizca fazladan bir soru gorunur. Sessiz gerileme.
 */
test("MEVCUT basliga yazarken konu SORULMUYOR", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await page.locator("#kompozor-baslik").fill("mulakattan elend");

  // Oneri paneli yapisi geregi yavas: bekleme + sunucu + trigram sorgusu.
  const oneri = page.getByRole("button", { name: /Mülakattan elendim başlığına yaz/ });
  await expect(oneri).toBeVisible({ timeout: 12_000 });
  await oneri.click();

  await expect(page.locator("#kompozor-baslik")).toHaveValue("Mülakattan elendim");
  await expect(
    page.getByText("Bu hangi alanla ilgili?"),
    "mevcut basliga yazarken konu soruluyor — 32.1 ihlali",
  ).toHaveCount(0);
});
