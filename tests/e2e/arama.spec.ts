import { expect, test } from "@playwright/test";

import { tohumBasliklariVar } from "./yardim/tohum";

/**
 * BASLIK ARAMASI — `/kesfet` (B4).
 *
 * Altyapi B1 ile ayni (`baslikAra`); bu dosya ARAMA EKRANININ davranisini
 * olcuyor. En kritik testler "sonuc yok" durumuyla ilgili: bu urunde bir
 * insana "aradigin sey yok" demek, yanlis soylenirse "sadece sen boylesin"
 * demektir.
 */

const ARAMA_KUTUSU = 'input[type="search"]';

async function ara(page: import("@playwright/test").Page, terim: string) {
  await page.goto("/tr/kesfet");
  await page.locator(ARAMA_KUTUSU).fill(terim);
}

test("arama kutusu oturumsuz ziyaretciye de acik", async ({ page }) => {
  /**
   * 5.1: kayit duvari yok. Arama, urunun "burada baskalari da var"
   * kanitina ulasmanin en dogrudan yolu — giris arkasina konsaydi kanit
   * yalnizca kayitli kullaniciya gorunurdu.
   */
  await page.goto("/tr/kesfet");
  await expect(page.locator(ARAMA_KUTUSU)).toBeVisible();
});

test("arama mevcut basligi buluyor", async ({ page }) => {
  await page.goto("/tr/kesfet");
  await tohumBasliklariVar(page);

  await page.locator(ARAMA_KUTUSU).fill("mulakat");
  await expect(page.getByRole("link", { name: /Mülakattan elendim/ })).toBeVisible();
});

test("arama yokken gundem listesi duruyor", async ({ page }) => {
  await page.goto("/tr/kesfet");
  await tohumBasliklariVar(page);

  await expect(page.locator("#basliklar")).toBeVisible();
});

test("ararken gundem listesi gizleniyor, temizleyince geri geliyor", async ({ page }) => {
  await page.goto("/tr/kesfet");
  await tohumBasliklariVar(page);

  await page.locator(ARAMA_KUTUSU).fill("mulakat");
  await expect(page.locator("#basliklar")).toHaveCount(0);

  /**
   * ⚠️ Liste KAYBOLMUYOR, gizleniyor: kullanici aramaktan vazgecerse geldigi
   * yere donmus olmali. Sunucudan yeniden istemek gerekseydi geri donus bir
   * bekleme yaratirdi.
   */
  await page.locator(ARAMA_KUTUSU).fill("");
  await expect(page.locator("#basliklar")).toBeVisible();
});

/**
 * ⚠️ EN KRITIK TEST — BOS SONUC METNI.
 *
 * Kullanici hayatinin en utandigi seyini arayip "hicbir sey bulunamadi"
 * okursa, tam da kirmaya calistigimiz "sadece ben" inanci pekisir
 * (Cialdini ch04 anti-deseni). Metin BASLIK hakkinda konusmali, INSANLAR
 * hakkinda degil.
 */
test("bos sonuc metni asagi yonlu sosyal kanit kurmuyor", async ({ page }) => {
  await ara(page, "zxqw vurgunum kaplumbaga");

  const ana = page.locator("main");
  await expect(ana).toContainText("Böyle bir başlık bulamadım");
  await expect(ana).not.toContainText(/kimse|hiç kimse|tek sen|yalnızsın/i);
  await expect(ana).not.toContainText(/sonuç bulunamadı|hiçbir şey bulunamadı/i);
});

/**
 * ⚠️ BULAMAMAK BIR CIKMAZ DEGIL, BIR DAVET.
 * Bos sonucun altinda kompozoru ARANAN METINLE acan bir cikis var.
 */
test("bos sonuc kompozoru aranan metinle aciyor", async ({ page }) => {
  await ara(page, "zxqw vurgunum kaplumbaga");

  await page.getByRole("button", { name: "Bu başlığı sen aç" }).click();
  await expect(page.locator("#kompozor-baslik")).toHaveValue("zxqw vurgunum kaplumbaga");
});

test("cok kisa terimde arama kosmuyor, sebebi yaziyor", async ({ page }) => {
  await ara(page, "mu");

  await expect(page.locator("main")).toContainText(/en az \d+ harf/i);
});

/**
 * ⚠️ 9.3 / mahremiyet — arama ekraninda olmayacaklar.
 * "En cok aranan" bir yarisma siralamasi; arama gecmisi ise insanlarin en
 * kirilgan bilgisi ("mülakattan elendim" aramasinin kayitli oldugunu kimse
 * gormek istemez).
 */
test("populer arama / arama gecmisi yok", async ({ page }) => {
  await page.goto("/tr/kesfet");

  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/en çok aranan|popüler arama|son aramalar|arama geçmişi/i);
});

test("sonuc sayisi gosterilmiyor", async ({ page }) => {
  await page.goto("/tr/kesfet");
  await tohumBasliklariVar(page);

  await page.locator(ARAMA_KUTUSU).fill("mulakat");
  await expect(page.getByRole("link", { name: /Mülakattan elendim/ })).toBeVisible();

  // "14 sonuç" gibi bir ozet bir bolluk/kitlik olcusu uretir.
  const metin = await page.locator("main").innerText();
  expect(metin).not.toMatch(/\d+\s*sonuç/i);
});
