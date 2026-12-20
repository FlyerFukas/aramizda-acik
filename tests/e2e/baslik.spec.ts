import { expect, test } from "@playwright/test";

import { ilkBasligaGit } from "./yardim/tohum";

/**
 * Baslik sayfasi testleri.
 *
 * Akistan bir baslik secip giriyoruz — sabit bir slug'a bagli kalmiyoruz,
 * tohum verisi degisince test kirilmasin.
 */

test("akistan baslik sayfasina gidiliyor", async ({ page }) => {
  await ilkBasligaGit(page);

  // URL bicimi: /tr/baslik/<slug>--<uuid>
  expect(page.url()).toMatch(/\/tr\/baslik\/[^/]+--[0-9a-f-]{36}$/);
  await expect(page.locator("h1")).toBeVisible();
});

test("sayac kanit diliyle yaziliyor, entry sayisi degil", async ({ page }) => {
  await ilkBasligaGit(page);

  // SADECE baslik sayaci — kullanici icerigini tarama. Hikayelerin icinde
  // "en cok o koydu" gibi masum cumleler geciyor; yasak dil kurali ARAYUZ
  // metinleri icin gecerli, insanlarin yazdiklari icin degil.
  /**
   * ⚠️ `h1 + p` DEGIL — o secici bir kez sessizce kirildi.
   * Takip dugmesi eklenince h1 bir `div` icine alindi ve sayac artik h1'in
   * kardesi degil. Yapiya degil ADA tutunuyoruz.
   */
  const sayac = page.locator("#baslik-sayaci");
  await expect(sayac).toHaveText(/Bunu yaşayan \d+ kişi|Yeni açılmış/);
  await expect(sayac).not.toHaveText(/entry/i);
});

test("anonim hikayelerde yazar adi sizmiyor", async ({ page }) => {
  await ilkBasligaGit(page);

  // Tohum kullanicilari "tohum_" onekli; anonim kartlarda bu asla gorunmemeli.
  const html = await page.content();
  expect(html).not.toContain("tohum_");
});

test("konsol hatasi yok", async ({ page }) => {
  const hatalar: string[] = [];
  page.on("console", (m) => m.type() === "error" && hatalar.push(m.text()));
  page.on("pageerror", (e) => hatalar.push(e.message));

  await ilkBasligaGit(page);
  await page.waitForLoadState("networkidle");

  expect(hatalar).toEqual([]);
});

test("gecersiz baslik adresi 404 veriyor", async ({ page }) => {
  const cevap = await page.goto("/tr/baslik/olmayan-baslik--00000000-0000-4000-8000-000000000000");
  expect(cevap?.status()).toBe(404);
});

test("bozuk slug 404 veriyor, hata firlatmiyor", async ({ page }) => {
  // UUID olmayan kimlik Postgres'te hata firlatirdi; sorgu katmani onu eliyor.
  const cevap = await page.goto("/tr/baslik/tamamen-bozuk-bir-yol");
  expect(cevap?.status()).toBe(404);
});
