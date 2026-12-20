import { expect, test } from "@playwright/test";

/**
 * Yasal belgeler — A5.
 *
 * Bu dosyanin asil isi metnin VAR OLDUGUNU degil, DOGRUYU SOYLEDIGINI
 * korumak. Aydinlatma metninin anonimlik paragrafi urunun en kritik
 * cumlesini tasiyor: kullaniciya gorunmeyen ad, moderatore gorunuyor.
 * O cumle bir gun "sadelestirilirse" kullaniciya yalan soylemis oluruz.
 */

const BELGELER = [
  { slug: "aydinlatma", tr: "Aydınlatma metni", en: "Data protection notice" },
  { slug: "gizlilik", tr: "Gizlilik", en: "Privacy" },
  { slug: "kosullar", tr: "Kullanım şartları", en: "Terms of use" },
  { slug: "cerez", tr: "Çerezler", en: "Cookies" },
] as const;

for (const belge of BELGELER) {
  test(`${belge.slug}: sayfa aciliyor ve basligi dogru`, async ({ page }) => {
    const cevap = await page.goto(`/tr/yasal/${belge.slug}`);
    expect(cevap?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(belge.tr);
  });

  test(`${belge.slug}: ingilizcesi gercekten ingilizce`, async ({ page }) => {
    await page.goto(`/en/yasal/${belge.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(belge.en);
  });
}

/**
 * ⚠️ EN KRITIK ICERIK TESTI.
 *
 * "Anonim" kelimesi kullaniciya iki farkli sey vaat edebilir: "kimse
 * bilmiyor" ya da "diger kullanicilar gormuyor". Bu urunde dogru olan
 * ikincisi — `src/lib/sorgular/moderasyon.ts` maskeyi kaldirabiliyor.
 * Metin bunu acikca yazmak zorunda; yazmazsa kullanici yanlis bir guvenle
 * hayatinin en kirilgan seyini yaziyor.
 */
test("aydinlatma metni anonimligin sinirini acikca soyluyor", async ({ page }) => {
  await page.goto("/tr/yasal/aydinlatma");
  const govde = page.locator("main");

  await expect(govde).toContainText("moderatör");
  await expect(govde).toContainText("veritabanında kayıtlı");
});

test("bilinmeyen belge 404 veriyor ve bizim ekranimizi gosteriyor", async ({ page }) => {
  const cevap = await page.goto("/tr/yasal/olmayan-belge");

  /**
   * ⚠️ IKI SEYI BIRDEN OLCUYOR — biri gecerken digeri bozulabilir.
   *
   * 1. HTTP 404: `loading.tsx` kokte dururken kabuk erken akiyordu ve Next
   *    durum kodunu degistiremiyordu; sayfa 404 gorunup 200 donuyordu.
   * 2. BIZIM ekranimiz: bu bir ara `dynamicParams = false` ile cozulmustu,
   *    ama o zaman Next kendi ciplak Ingilizce 404'unu basiyordu.
   * Ikisi ayri duzeltme; test ikisini birden bekliyor.
   */
  expect(cevap?.status()).toBe(404);
  await expect(page.locator("main")).toContainText("Burada bir şey yok");
});

/**
 * ⚠️ 404 EKRANI DA CEVRILMEK ZORUNDA.
 *
 * `not-found.tsx` params almiyor ve bu yuzden bir donem
 * `setRequestLocale(routing.defaultLocale)` cagiriyordu. `setRequestLocale`
 * okuma degil YAZMA: sabit `tr` yazmak /en istegini Turkce'ye ceviriyordu —
 * ustelik yalnizca bu ekrani degil, ayni istekte render edilen layout ve
 * sayfayi da. Cagri kaldirildi; bu test geri gelmesini engelliyor.
 */
test("ingilizce 404 ekrani ingilizce", async ({ page }) => {
  const cevap = await page.goto("/en/yasal/olmayan-belge");
  expect(cevap?.status()).toBe(404);

  const govde = page.locator("main");
  await expect(govde).toContainText("There's nothing here");
  await expect(govde).not.toContainText("Burada bir şey yok");
});

test("alt bar her ekranda dort belgeye de goturuyor", async ({ page }) => {
  await page.goto("/tr");

  const altBar = page.getByRole("contentinfo");
  await expect(altBar).toBeVisible();

  for (const belge of BELGELER) {
    await expect(altBar.getByRole("link", { name: belge.tr })).toHaveAttribute(
      "href",
      `/tr/yasal/${belge.slug}`,
    );
  }
});

test("alt bar dilini ve baglantilarini dile gore degistiriyor", async ({ page }) => {
  await page.goto("/en");

  const altBar = page.getByRole("contentinfo");
  await expect(altBar.getByRole("link", { name: "Privacy" })).toHaveAttribute(
    "href",
    "/en/yasal/gizlilik",
  );
});

/**
 * 5.1 kurali alt bar icin de gecerli: burasi "bize katil" demeyecek.
 * Alt barlar bu davetin en kolay sizdigi yer.
 */
test("alt bar kayit duvari kurmuyor", async ({ page }) => {
  await page.goto("/tr");
  await expect(page.getByRole("contentinfo")).not.toContainText(/kaydol|hesap aç|katıl|giriş yap/i);
});
