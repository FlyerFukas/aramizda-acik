import { expect, test, type Page } from "@playwright/test";

import { HESAPLAR, OTURUM_DOSYASI } from "../yardim/hesaplar";
import {
  hikayeDurumu,
  proaktifBildirimSayisi,
  takipBildirimi,
  takipIsi,
} from "../yardim/veritabani";

/**
 * TAKIP BILDIRIMI FAN-OUT'U (KARARLAR.md 25.4 · KANCA-DONGUSU 4 · 7.1).
 *
 * ⚠️ BU TEST BIR SOZUN TUTULUP TUTULMADIGINI OLCUYOR.
 *
 * "Takip et" dugmesi sunu vaat ediyor: bu baslikta yeni bir hikaye yazilirsa
 * haberin olur. Vaat tutulmazsa dugme bir tercih kutusu olarak kalir —
 * hicbir sey yapmayan bir ozellik, bu projenin en sik tuzagi.
 *
 * ── OLCULEN ZINCIR ────────────────────────────────────────────────────────
 *
 *   B takip eder → A yazar → IS KAYDI acilir (istek icinde fan-out YOK)
 *   → tahliye kosar → B'ye bildirim → Kapi 2 teslimi geciktirir
 *   → A hikayeyi geri alir → is de bildirim de CASCADE ile gider
 *
 * Son adim bir temizlik degil, TASARIMIN KENDISI: takipciye "yeni hikaye
 * var" deyip bos sayfaya goturmemek icin hem is hem bildirim gonderiye
 * bagli (Kapi 2 ile ayni mantik).
 *
 * ── ⚠️ KOTA — BU TESTIN KENDISINI BOZABILIRDI ─────────────────────────────
 *
 * `takip_baslik` PROAKTIF bir tur, yani haftalik kotaya tabi (Kapi 5,
 * `haftalikProaktifKota = 2`). Test her kosuda B'ye bir proaktif bildirim
 * uretiyor; temizlemeseydi ucuncu kosuda kota dolar ve test "bildirim
 * gelmedi" diye duserdi — sebebi kodda aranirdi.
 *
 * Son adimdaki geri alma bunu da cozuyor: bildirim satiri silinince kota
 * sayimindan da dusuyor. Uygulamanin kendi mekanizmasiyla temizlik.
 */

test.describe.configure({ mode: "serial" });

const SEED_BASLIK = "Mülakattan elendim";
const DAMGA = `tkp${Date.now().toString(36)}`;
const HIKAYE = `Takip bildirimi sinamasi ${DAMGA}. Bu metin testin urettigi veridir.`;

let sayfaA: Page; // yazan — kompozor ekrani acik kaliyor
let sayfaB: Page; // takip eden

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

test("on kosul: B'nin haftalik proaktif kotasi dolu degil", async () => {
  /**
   * ⚠️ BU ON KOSUL BIR VAKANIN URUNU (19 Eylul).
   *
   * `takip_baslik` PROAKTIF bir tur; Kapi 5 haftada en fazla 2 tane
   * gecirtiyor. Kota doluysa `bildirimOlustur` sessizce "atlandi" donuyor ve
   * asagidaki test "takipciye bildirim uretilmedi" diye duser — yani URUN
   * DOGRU CALISIRKEN test kodu sucluyormus gibi gorunur.
   *
   * Tam olarak bu oldu: elle yapilan iki gosterim kosusu kotayi doldurdu.
   * Testin kendi temizligi (son adimdaki geri alma) normal kosularda kotayi
   * geri veriyor, ama yarida kalmis bir kosu iz birakabiliyor.
   *
   * Simdi sebep ile sonuc karismiyor: eksikse ne yapilacagi burada yaziyor.
   */
  const kota = await proaktifBildirimSayisi(HESAPLAR.iki.kullaniciAdi);

  expect(
    kota,
    `deneme_iki'nin haftalik proaktif kotasi dolu (${kota}/2) — Kapi 5 yeni ` +
      `takip bildirimini ENGELLEYECEK ve bu test yaniltici bicimde duser. ` +
      `Urun dogru calisiyor; temizlemek icin: pnpm test-hesap && pnpm tutarlilik --duzelt`,
  ).toBeLessThan(2);
});

test("B basligi takip ediyor", async () => {
  await sayfaB.goto("/tr/kesfet");
  await sayfaB
    .getByRole("link", { name: new RegExp(SEED_BASLIK) })
    .first()
    .click();
  await sayfaB.waitForURL(/\/baslik\//);

  /**
   * ⚠️ ERISILEBILIR AD, EKRANDA YAZANDAN FARKLI — ve bu KASITLI.
   *
   * `TakipDugmesi` takip ederken `aria-label="Takibi bırak"` veriyor, cunku
   * dugmenin ISI odur; ekranda yazan "Takip ediliyor" ise DURUMU soyluyor.
   * `aria-label` erisilebilir adi EZIYOR, yani rolle arayan bir test
   * "Takip ediliyor" ile ASLA bulamaz. Ilk yazista tam bunu yapip 30 saniye
   * zaman asimi aldim ve hata "dugme yok" gibi okundu.
   */
  const takipEt = sayfaB.getByRole("button", { name: "Takip et", exact: true });
  const takibiBirak = sayfaB.getByRole("button", { name: "Takibi bırak", exact: true });

  /**
   * Zaten takip ediyorsa (onceki kosudan kalmis) once birak — testin
   * baslangic durumu belirli olmali. Bunu "varsa atla" ile gecmek, testi
   * kendi gecmisine bagimli kilardi.
   */
  if (await takibiBirak.isVisible().catch(() => false)) {
    await takibiBirak.click();
    await expect(takipEt).toBeVisible();
  }

  await takipEt.click();
  await expect(takibiBirak).toBeVisible();
});

test("A yazinca ISTEK ICINDE fan-out degil, IS KAYDI aciliyor", async () => {
  await sayfaA.goto("/tr");
  await sayfaA.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  await sayfaA.locator("#kompozor-baslik").fill("mulakattan elend");
  const oneri = sayfaA.getByRole("button", { name: `${SEED_BASLIK} başlığına yaz` });
  await expect(oneri).toBeVisible({ timeout: 15_000 });
  await oneri.click();

  await sayfaA.getByRole("button", { name: "yorgun", exact: true }).click();
  await sayfaA.getByPlaceholder("Burada kalır").fill(HIKAYE);
  await sayfaA.getByRole("button", { name: "Paylaş", exact: true }).click();
  await expect(sayfaA.getByRole("button", { name: "Geri al" })).toBeVisible();

  /**
   * ⚠️ IS KAYDI ACILDI AMA HENUZ ISLENMEDI.
   *
   * Eski kodda burada fan-out BITMIS olurdu: paylasim istegi takipcilerin
   * uzerinde donuyordu ve yuzuncuden sonrasi sessizce dusuyordu. Simdi
   * paylasim, takipci sayisindan bagimsiz olarak tek bir satir yaziyor.
   *
   * `imlecDoluMu: false` tam olarak bunu soyluyor: kimseye gonderilmedi.
   */
  await expect
    .poll(async () => await takipIsi(DAMGA), { message: "takip isi acilmadi" })
    .not.toBeNull();

  const is = await takipIsi(DAMGA);
  expect(is!.tamamlandiMi, "is paylasim aninda islenmis — fan-out hala istekte").toBe(false);
  expect(is!.imlecDoluMu, "imlec dolu — paylasim aninda gonderim yapilmis").toBe(false);

  // Bildirim de henuz YOK: tahliye kosmadi.
  expect(await takipBildirimi(HESAPLAR.iki.kullaniciAdi, DAMGA)).toBeNull();
});

test("tahliye kosunca B'ye bildirim dusuyor — ve Kapi 2 teslimi geciktiriyor", async () => {
  /**
   * Tahliye `/bildirimler` render'inda, LISTEDEN ONCE kosuyor. `after`'a
   * konsaydi bildirim bu render'dan sonra olusur ve takipci hikayeyi ancak
   * bir sonraki ziyaretinde gorurdu.
   */
  await sayfaB.goto("/tr/bildirimler");

  await expect
    .poll(async () => await takipIsi(DAMGA), { message: "is islenmedi" })
    .toMatchObject({ tamamlandiMi: true, imlecDoluMu: true });

  const bildirim = await takipBildirimi(HESAPLAR.iki.kullaniciAdi, DAMGA);
  expect(
    bildirim,
    "takipciye bildirim uretilmedi — takip dugmesinin sozu tutulmadi",
  ).not.toBeNull();

  /**
   * ⚠️ KAPI 2 — BILDIRIM VAR AMA TESLIM EDILMEDI, ve bu DOGRU.
   *
   * Hikaye hala geri alma penceresinde. Yazar vazgecerse takipciye "yeni
   * hikaye var" deyip bos sayfaya goturmus olmayacagiz. Testin bunu bir
   * eksiklik sanip teslim beklemesi yanlis olurdu.
   */
  expect(bildirim!.planlananGelecekte, "Kapi 2 calismadi — bildirim hemen teslim edilmis").toBe(
    true,
  );
  expect(bildirim!.teslimEdildiMi).toBe(false);
});

test("A hikayeyi geri alinca is de bildirim de CASCADE ile gidiyor", async () => {
  await sayfaA.getByRole("button", { name: "Geri al" }).click();

  await expect
    .poll(async () => await hikayeDurumu(DAMGA), { message: "hikaye silinmedi" })
    .toBeNull();

  /**
   * ⚠️ IKISI DE GITMELI.
   *
   * Bildirim kalsaydi takipci "yeni hikaye var" satirina tiklayip BOS
   * sayfaya giderdi — Kapi 2'nin onlemek icin var oldugu sey tam olarak bu.
   * Is kaydi kalsaydi tahliye artik var olmayan bir gonderi icin bildirim
   * uretmeye calisirdi.
   *
   * Ayrica bu silme, kotayi da geri veriyor: `takip_baslik` proaktif bir tur
   * ve haftalik kota satir sayiyor. Testin tekrar tekrar kosabilmesi buna
   * bagli.
   */
  expect(await takipIsi(DAMGA), "is kaydi oksuz kaldi").toBeNull();
  expect(
    await takipBildirimi(HESAPLAR.iki.kullaniciAdi, DAMGA),
    "bildirim oksuz kaldi — takipci bos sayfaya gider",
  ).toBeNull();
});

test("temizlik: B takibi birakiyor", async () => {
  await sayfaB.goto("/tr/kesfet");
  await sayfaB
    .getByRole("link", { name: new RegExp(SEED_BASLIK) })
    .first()
    .click();
  await sayfaB.waitForURL(/\/baslik\//);

  await sayfaB.getByRole("button", { name: "Takibi bırak", exact: true }).click();
  await expect(sayfaB.getByRole("button", { name: "Takip et", exact: true })).toBeVisible();
});
