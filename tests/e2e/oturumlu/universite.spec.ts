import { expect, test, type Page } from "@playwright/test";

import { OTURUM_DOSYASI } from "../yardim/hesaplar";

/**
 * UNIVERSITE — benzerlik kaniti ve IFSA KORUMASI (KARARLAR.md 32.3).
 *
 * ⚠️ BU DOSYA IKI SEYI AYNI ANDA OLCUYOR VE IKINCISI DAHA ONEMLI:
 *
 *   1. Ozellik CALISIYOR MU — esik ustunde toplu sayi cumlesi cikiyor mu.
 *   2. Ozellik SIZDIRIYOR MU — universite hicbir gonderide gorunuyor mu.
 *
 * Ikincisi bir gerileme testi degil, bir GUVENLIK testi. Kucuk bir bolum +
 * belirli bir hikaye = taninabilir kisi; urunun sozu "aramizda kalsin".
 * Yapisal denetim (`tests/birim/universite-denetimi.test.ts`) kodu tariyor,
 * burasi EKRANI olcuyor — bir bilesen dolayli yoldan sizdirirsa kod taramasi
 * goremez.
 *
 * ── ⚠️ TEST KENDI AYARINI GERI ALIYOR ────────────────────────────────────
 *
 * Universite hesaba yaziliyor ve KALICI. Geri alinmazsa sonraki kosular
 * baska bir baslangic durumuyla basliyor; daha kotusu, oturumlu takimin
 * diger dosyalari beklemedikleri bir cumleyle karsilasiyor.
 */

test.describe.configure({ mode: "serial" });

/** Tohumda bu okuldan 6 yazar var — `KANIT.universiteSayimEsigi` (5) ustu. */
const OKUL = "msgsu";
const OKUL_ADI = "Mimar Sinan Güzel Sanatlar Üniversitesi";

let sayfa: Page;

test.beforeAll(async ({ browser }) => {
  const baglam = await browser.newContext({ storageState: OTURUM_DOSYASI.bir });
  sayfa = await baglam.newPage();
});

test.afterAll(async () => {
  await sayfa.context().close();
});

test("ayarlarda universite ISTEGE BAGLI ve ne yapacagi ONCEDEN yaziyor", async () => {
  await sayfa.goto("/tr/ayarlar");

  const secici = sayfa.locator("#universite");
  await expect(secici).toBeVisible();

  /**
   * ⚠️ VARSAYILAN "soylemek istemiyorum" VE ILK SIRADA (32.3 kisit 1).
   * Bir kimlik bilgisinde varsayilanin "bos" olmasi yeterli degil; en
   * kolay secim de o olmali.
   */
  await expect(secici.locator("option").first()).toHaveText("Söylemek istemiyorum");

  /**
   * ⚠️ KISITLAR KULLANICIYA SOYLENIYOR. Bir kimlik bilgisini ne yapacagini
   * soylemeden istemek bu urunun sozuyle celisir. Bu cumle silinirse alan
   * "neden soruyorlar" sorusuyla bakilan bir seye doner.
   */
  const aciklama = sayfa.getByText(/Gönderilerinde görünmez/);
  await expect(aciklama, "kisitlar kullaniciya soylenmiyor").toBeVisible();
});

test("universite secilince esik ustu toplu sayi CIKIYOR", async () => {
  await sayfa.goto("/tr/ayarlar");
  await sayfa.locator("#universite").selectOption(OKUL);
  await sayfa.getByRole("button", { name: "Kaydet", exact: true }).click();

  // Kayit BITENE kadar bekle — gerekce asagidaki temizlik testinde.
  await expect(sayfa.getByText("Kaydedildi.")).toBeVisible({ timeout: 15_000 });

  // Kaydedildigini ayar sayfasindan degil SONUCUNDAN dogruluyoruz.
  await sayfa.goto("/tr/kesfet");
  await sayfa
    .getByRole("link", { name: /Mülakattan elendim/ })
    .first()
    .click();
  await sayfa.waitForURL(/\/baslik\//);

  const cumle = sayfa.getByText(/Senin üniversitenden \d+ kişi de bunu yaşamış/);
  await expect(
    cumle,
    `Benzerlik kaniti cikmadi. Tohumda ${OKUL_ADI} yazarlari esigi geciyor olmali — pnpm tohum`,
  ).toBeVisible();

  /**
   * ⚠️ SAYI ESIGIN USTUNDE OLMAK ZORUNDA. Esik alti burada iki kat zararli:
   * hem karsi-kanit (11.2) hem de "3 kisi" = taninabilir oda.
   */
  const metin = (await cumle.innerText()).match(/\d+/)?.[0] ?? "0";
  expect(Number(metin), "esik altinda sayi gosterilmis").toBeGreaterThanOrEqual(5);
});

/**
 * ⚠️ EN ONEMLI TEST — SIZINTI.
 *
 * Universite secili BIR KULLANICI olarak bakiyoruz ve hicbir gonderide okul
 * adinin ya da slug'inin gecmedigini dogruluyoruz. 32.3 kisit 2: gonderide
 * ASLA gosterilmez, anonim olmayanda bile.
 */
test("universite HICBIR GONDERIDE gorunmuyor", async () => {
  const kartlar = sayfa.locator("article");
  await expect(kartlar.first()).toBeVisible();

  const kartMetni = await kartlar.allInnerTexts();
  const hepsi = kartMetni.join("\n");

  expect(hepsi, "okul adi bir gonderide gorunuyor — ifsa vektoru").not.toContain(OKUL_ADI);
  expect(hepsi, "okul slug'i bir gonderide gorunuyor").not.toMatch(/msgsu/i);
  expect(hepsi, "universite kelimesi gonderilere sizmis").not.toMatch(/üniversite/i);
});

/**
 * KISIT 4 — universiteye gore filtre/akis YOK.
 *
 * Uc gonderilik bir "Bogazici akisi" kucuk bir odadir. Toplu sayi cumlesi
 * bir BAGLANTI olmamali; olsaydi tam da acilmamasi gereken kapi acilirdi.
 */
test("toplu sayi cumlesi bir filtreye GOTURMUYOR", async () => {
  const cumle = sayfa.getByText(/Senin üniversitenden \d+ kişi de bunu yaşamış/);
  await expect(cumle).toBeVisible();

  const baglantiMi = await cumle.evaluate((e) => e.closest("a") !== null);
  expect(baglantiMi, "toplu sayi bir baglanti — 32.3 kisit 4 (universite filtresi yok)").toBe(
    false,
  );

  // `/kesfet`te universite cipi de olmamali.
  await sayfa.goto("/tr/kesfet");
  const cipler = await sayfa.locator("#konu-cipleri").innerText();
  expect(cipler, "kesfette universite filtresi acilmis").not.toMatch(/üniversite|msgsu/i);
});

/**
 * ⚠️ "SOYLEMEK ISTEMIYORUM"A DONEBILMEK BIR OZELLIK, TEMIZLIK DEGIL.
 *
 * 32.3 kisit 1 universiteyi istege bagli yapiyor — ama verdigini GERI
 * ALAMIYORSAN istege bagli degildir. Bir kimlik bilgisini tek yonlu kabul
 * etmek, urunun "aramizda kalsin" sozuyle celisir.
 *
 * Bu test ayni zamanda dosyanin temizligi: universite hesaba kalici
 * yaziliyor, geri alinmazsa sonraki kosular baska bir baslangic durumuyla
 * basliyor.
 */
test("universite GERI KALDIRILABILIYOR ve cumle kayboluyor", async () => {
  await sayfa.goto("/tr/ayarlar");

  /**
   * ⚠️ ETIKETLE SECILIYOR, bos deger dizgisiyle DEGIL.
   *
   * `selectOption("")` bu secicide calismadi (olculdu: kayit sonrasi deger
   * "msgsu" kaliyordu) — Playwright bos dizgiyi "eslesme yok" gibi ele
   * aliyor ve secim hic degismiyordu. Hata "kayit calismiyor" gibi
   * okunuyordu, oysa form hic degismemisti.
   */
  await sayfa.locator("#universite").selectOption({ label: "Söylemek istemiyorum" });
  await expect(sayfa.locator("#universite"), "secim formda degismedi").toHaveValue("");

  await sayfa.getByRole("button", { name: "Kaydet", exact: true }).click();

  /**
   * ⚠️ KAYIT BITMEDEN YENILEME — yakalanmis bir yaris (19 Eylul).
   *
   * `click()` hemen donuyor; kayit bir `useTransition` icinde suruyor.
   * Hemen `reload()` cagirmak, sunucu eylemi tamamlanmadan sayfayi
   * yeniliyordu. Tek basina kosarken makine yetisiyor, tam takimda
   * yetismiyordu — ve hata "kayit calismiyor" gibi okunuyordu.
   *
   * Onay bildirimi kaydin BITTIGINI soyleyen tek gorunur isaret.
   */
  await expect(sayfa.getByText("Kaydedildi.")).toBeVisible({ timeout: 15_000 });

  await sayfa.reload();
  await expect(sayfa.locator("#universite"), "geri kaldirma kaydedilmedi").toHaveValue("");

  // Cumle de gitmeli: universite yoksa benzerlik kaniti gosterilmiyor.
  await sayfa.goto("/tr/kesfet");
  await sayfa
    .getByRole("link", { name: /Mülakattan elendim/ })
    .first()
    .click();
  await sayfa.waitForURL(/\/baslik\//);
  await expect(sayfa.getByText(/Senin üniversitenden/)).toHaveCount(0);
});
