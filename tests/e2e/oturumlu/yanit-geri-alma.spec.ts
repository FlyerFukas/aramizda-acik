import { expect, test, type Page } from "@playwright/test";

import { OTURUM_DOSYASI } from "../yardim/hesaplar";
import { hikayeDurumu } from "../yardim/veritabani";

/**
 * YANITTA GERI ALMA — pismanlik sigortasi yanitlar icin de (5.5).
 *
 * ⚠️ BU TESTIN ASIL SORUSU BIR ARAYUZ SORUSU DEGIL:
 * tek yanit geri alininca hikaye YANITSIZ DURUMA DONUYOR MU?
 *
 * Donmezse kuzey yildizi yalan soyler. `ilk_yanit_zamani` eski degerinde
 * kalirsa sifir yanitli hikaye sonsuza kadar "cevaplanmis" gorunur, yanit
 * kuyruguna (7.1 Katman 2) bir daha ASLA girmez ve gercekten cevapsiz kalan
 * kisi terk edilir. Tam da bu urunun onlemeye calistigi sey.
 *
 * Alan ekranda HICBIR YERDE basilmiyor; tek dogrulama yolu veritabani.
 *
 * ── ⚠️ HIKAYE ANONIM DEGIL, BILEREK ──────────────────────────────────────
 *
 * `anonimGonderi` hiz siniri dakikada 2 (KARARLAR.md 9.4). `cekirdek-dongu`
 * zaten bir anonim hikaye yaziyor; bu dosya da yazsaydi ust uste kosuldugunda
 * sinira dayanirdik ve hata "cokFazlaDeneme" olarak gorunurdu — sebebi kodda
 * aranirdi. Ad gorunur yazmak `gonderi` sinirini (dakikada 5) kullaniyor ve
 * yan fayda olarak anonim OLMAYAN yolu da kapsiyor; onu baska hicbir test
 * calistirmiyordu.
 */

test.describe.configure({ mode: "serial" });

const SEED_BASLIK = "Mülakattan elendim";
const DAMGA = `gal${Date.now().toString(36)}`;
const HIKAYE = `Yanit geri alma sinamasi ${DAMGA}. Bu metin testin urettigi veridir.`;
const YANIT = `Tek yanit ${DAMGA}. Geri alininca hikaye yanitsiza donmeli.`;

let sayfaA: Page; // hikayeyi yazan — kompozor ekrani acik kaliyor (temizlik icin)
let sayfaB: Page; // yaniti yazan ve geri alan

test.beforeAll(async ({ browser }) => {
  const baglamA = await browser.newContext({ storageState: OTURUM_DOSYASI.bir });
  const baglamB = await browser.newContext({ storageState: OTURUM_DOSYASI.iki });
  sayfaA = await baglamA.newPage();
  sayfaB = await baglamB.newPage();
});

test.afterAll(async () => {
  await sayfaA.context().close();
  await sayfaB.context().close();
});

test("hazirlik: A ad gorunur bir hikaye yaziyor", async () => {
  await sayfaA.goto("/tr");
  await sayfaA.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await sayfaA.locator("#kompozor-baslik").fill("mulakattan elend");
  const oneri = sayfaA.getByRole("button", { name: `${SEED_BASLIK} başlığına yaz` });
  await expect(oneri).toBeVisible({ timeout: 15_000 });
  await oneri.click();

  await sayfaA.getByRole("button", { name: "yorgun", exact: true }).click();
  await sayfaA.getByPlaceholder("Burada kalır").fill(HIKAYE);

  /**
   * Anonimlik VARSAYILAN ACIK (9.4) — bu testte bilerek kapatiliyor.
   *
   * ⚠️ ROLLE HEDEFLENIYOR — `#kompozor-anonim` ile DEGIL.
   *
   * Base UI'nin onay kutusu iki oge ciziyor: gorunur `role="checkbox"` ogesi
   * ve `<Label htmlFor>` calissin diye GIZLI bir `input`. `id` gizli input'a
   * gidiyor. Bu yuzden `#kompozor-anonim` gorunmez bir ogeyi secip
   * `uncheck()`i 30 saniye askida birakiyordu, `getByLabel` de iki oge
   * bulup "strict mode violation" veriyordu. Ikisi de "kod bozuk" gibi
   * okunan, aslinda yanlis hedefleme olan hatalar.
   */
  const anonimKutusu = sayfaA.getByRole("checkbox", { name: "Anonim paylaş" });
  await expect(anonimKutusu, "anonimlik varsayilan ACIK olmali (9.4)").toBeChecked();
  await anonimKutusu.click();
  await expect(anonimKutusu).not.toBeChecked();

  await sayfaA.getByRole("button", { name: "Paylaş", exact: true }).click();
  await expect(sayfaA.getByRole("button", { name: "Geri al" })).toBeVisible();

  const durum = await hikayeDurumu(DAMGA);
  expect(durum, "hikaye yazilmadi").not.toBeNull();
  expect(durum!.ilkYanitZamani, "yeni hikaye cevapsiz baslamali").toBeNull();
});

test("B yanit yazinca geri alma penceresi GORUNUYOR", async () => {
  await sayfaB.goto("/tr");
  const kart = sayfaB.locator("article").filter({ hasText: DAMGA });
  await expect(kart).toBeVisible();
  await kart.getByRole("link", { name: "Yanıtla", exact: true }).click();
  await sayfaB.waitForURL(/\/baslik\//);

  const hikayeKarti = sayfaB.locator("article").filter({ hasText: DAMGA });
  await hikayeKarti.getByRole("button", { name: "Yanıtla", exact: true }).click();
  await hikayeKarti.getByPlaceholder("Bir şey yaz").fill(YANIT);
  await hikayeKarti.getByRole("button", { name: "Gönder", exact: true }).click();

  await expect(sayfaB.locator("article").filter({ hasText: YANIT })).toBeVisible();

  /**
   * ⚠️ SIGORTA GORUNMEK ZORUNDA. Sunucu tarafi 19 Eylul'den ONCE de hazirdi
   * (`yanitVer` `geriAlmaBitis` donduruyordu, `gonderiGeriAl` yanit durumunu
   * isliyordu) — eksik olan tam olarak bu dugmeydi. Yani bu onay, "verilmis
   * soz tutuluyor mu" sorusunun kendisi.
   */
  await expect(sayfaB.getByText(/dakika içinde geri alabilirsin/)).toBeVisible();

  const durum = await hikayeDurumu(DAMGA);
  expect(durum!.yanitSayisi).toBe(1);
  expect(durum!.ilkYanitZamani, "yanit yazildi ama ilk_yanit_zamani bos").not.toBeNull();
});

test("yanit geri alininca hikaye YANITSIZ DURUMA DONUYOR", async () => {
  const kutu = sayfaB.getByText(/dakika içinde geri alabilirsin/).locator("..");
  await kutu.getByRole("button", { name: "Geri al" }).click();

  // Yanit ekrandan da kalkiyor.
  await expect(sayfaB.locator("article").filter({ hasText: YANIT })).toHaveCount(0);

  /**
   * ⚠️ ASIL OLCUM. `gonderiGeriAl` islemi `ilk_yanit_zamani`ni bastan
   * hesapliyor: yazar disindan gelen ve engellenmemis EN ERKEN yanit. Boyle
   * yanit kalmadiysa NULL donmeli ve hikaye kuyruga geri girmeli.
   *
   * Bu satir olmasaydi ters yondeki bozulma sessiz kalirdi: yanit silinmis
   * ama hikaye hala "cevaplanmis" — kuzey yildizi hayalet sayar.
   */
  await expect
    .poll(async () => (await hikayeDurumu(DAMGA))?.ilkYanitZamani, {
      message: "yanit geri alindi ama hikaye hala 'cevaplanmis' gorunuyor",
    })
    .toBeNull();

  expect((await hikayeDurumu(DAMGA))!.yanitSayisi, "yanit sayaci dusmedi").toBe(0);

  // Pencere kapandi: kutu da gitti.
  await expect(sayfaB.getByText(/dakika içinde geri alabilirsin/)).toHaveCount(0);
});

test("temizlik: A hikayeyi geri aliyor", async () => {
  await sayfaA.getByRole("button", { name: "Geri al" }).click();

  await expect
    .poll(async () => await hikayeDurumu(DAMGA), { message: "hikaye silinmedi" })
    .toBeNull();
});
