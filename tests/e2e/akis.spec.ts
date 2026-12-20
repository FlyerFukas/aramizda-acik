import { expect, test } from "@playwright/test";

import { tohumBasliklariVar } from "./yardim/tohum";

/**
 * Akis (ana ekran) testleri.
 *
 * TOHUM VERISINE BAGIMLI DEGIL: icerik olsa da olmasa da gecmeli. Icerige bagli
 * kontroller kosullu yazildi.
 */

test("kok adres varsayilan dile yonlendiriyor", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tr(\/|$)/);
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
});

test("konsol hatasi yok", async ({ page }) => {
  const hatalar: string[] = [];
  page.on("console", (m) => m.type() === "error" && hatalar.push(m.text()));
  page.on("pageerror", (e) => hatalar.push(e.message));

  await page.goto("/tr");
  await page.waitForLoadState("networkidle");

  expect(hatalar).toEqual([]);
});

/**
 * REGRESYON TESTI — 12 Eylul.
 *
 * `setRequestLocale` yalnizca layout'ta cagrilinca ceviri SESSIZCE bozuluyordu:
 * `lang="en"` dogru gorunuyor ama metinler Turkce cikiyordu. Onceki test sadece
 * `lang` ozniteligine baktigi icin bunu kaciriyordu. Artik metne bakiyoruz.
 */
test("ingilizce sayfada metinler gercekten ingilizce", async ({ page }) => {
  await page.goto("/en");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  const govde = page.locator("main");
  await expect(govde).toContainText("Write now if you want");
  await expect(govde).not.toContainText("İstersen şimdi yaz");
});

test("turkce sayfada metinler turkce", async ({ page }) => {
  await page.goto("/tr");

  const govde = page.locator("main");
  await expect(govde).toContainText("İstersen şimdi yaz");
  await expect(govde).not.toContainText("Write now if you want");
});

test("tanimsiz dil 404 veriyor", async ({ page }) => {
  const cevap = await page.goto("/de");
  expect(cevap?.status()).toBe(404);
});

test("baslik listesi varsa sayim kanit diliyle yaziliyor", async ({ page }) => {
  // Baslik listesi artik `/kesfet`te (KARARLAR.md 22) — ana ekran akis.
  await page.goto("/tr/kesfet");

  await tohumBasliklariVar(page);

  // Esik ustundeki basliklar "Bunu yasayan N kisi", altindakiler "Yeni yazilmis"
  const metin = await page.locator("#basliklar").innerText();
  expect(metin).toMatch(/Bunu yaşayan \d+ kişi|Yeni yazılmış/);

  // YASAK: siralama/yarisma dili asla gorunmemeli (KARARLAR.md 9.3)
  expect(metin).not.toMatch(/en çok|en popüler|sıralama|beğeni/i);
});
