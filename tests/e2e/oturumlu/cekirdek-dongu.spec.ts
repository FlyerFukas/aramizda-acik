import { expect, test, type Page } from "@playwright/test";

import { HESAPLAR, OTURUM_DOSYASI } from "../yardim/hesaplar";
import {
  destekSayaci,
  hikayeDurumu,
  ilkYanitZamaniYanitlaEsitMi,
  iyiGeldiVarMi,
  kuyruktakiBildirimler,
  okunmamisBildirimler,
} from "../yardim/veritabani";

/**
 * ÇEKIRDEK DONGU — iki gercek hesapla, uctan uca (KANCA-DONGUSU.md 5).
 *
 * ⚠️ BU DOSYA TAKIMIN EN BUYUK KOR NOKTASINI KAPATIYOR.
 *
 * 19 Eylul'e kadar oturumlu hicbir ekranin ICERIGI test edilmiyordu; e2e
 * yalnizca "oturumsuz ziyaretci girise yonleniyor mu" diyordu. Yani urunun
 * var olma sebebi olan dongu — yaz, biri gorsun, biri yanitlasin, haberin
 * olsun — tamamen elle dogrulaniyordu.
 *
 * ── ⚠️ NEDEN IKI HESAP ─────────────────────────────────────────────────────
 *
 * Tek hesapla bu dongu KURULAMAZ ve kurulmus gibi gorunur:
 *   - Kendi gonderine "ben de" diyemezsin (eylem reddediyor)
 *   - Kendi hikayene yazdigin yanit `ilk_yanit_zamani` YAZMAZ (Kapi 0)
 *   - Kendine bildirim gitmez
 * Tek hesaplik bir test yesil olur ve hicbir sey kanitlamaz.
 *
 * ── ⚠️ NEDEN SIRALI (`serial`) ─────────────────────────────────────────────
 *
 * Adimlar birbirinin uzerine kuruluyor (yaz → isaretle → yanitla → geri al)
 * ve hepsi AYNI hikayeye dokunuyor. Ayrica yazma hiz sinirlari kullanici
 * basina (gonderi: dakikada 5) — paralel kosu kendi kendini bogardi.
 *
 * ── ⚠️ TEST KENDI VERISINI UYGULAMANIN KENDI AKISIYLA TEMIZLIYOR ───────────
 *
 * Son adim hikayeyi GERI ALIYOR (pismanlik sigortasi, 5.5). Bu hem ozelligi
 * test ediyor hem de temizlik yapiyor: `gonderiGeriAl` islemi sayaclari
 * yeniden hesapliyor, yani kosudan sonra `pnpm tutarlilik` TEMIZ kaliyor.
 *
 * SQL ile temizlik YAPILMIYOR — 19 Eylul'de ham SQL ile silinen bir yanit
 * tam da bu yuzden hayalet birakmisti (sayac guncellenmedi).
 *
 * ⚠️ Hikaye MEVCUT bir tohum basligina yaziliyor (oneri panelinden secilerek).
 * Yeni baslik acsaydik, geri almadan sonra geride BOS bir baslik kalirdi.
 */

test.describe.configure({ mode: "serial" });

/**
 * Donguyu yazacagimiz MEVCUT tohum basligi.
 *
 * ⚠️ Slug'i `tohum_mulakattan-elendim` — yani `slugYap("Mülakattan elendim")`
 * ile ESLESMIYOR. Basligi elle yazan bir test bu yuzden ayni adi tasiyan
 * IKINCI bir baslik acardi (KARARLAR.md 23.5). Oneri panelinden secmek
 * zorunlu; secim kimligi tasiyor.
 */
const SEED_BASLIK = "Mülakattan elendim";

/** Bu kosuya ozel damga — paralel/tekrarli kosular birbirine karismasin. */
const DAMGA = `e2e${Date.now().toString(36)}`;
const HIKAYE = `Cekirdek dongu sinamasi ${DAMGA}. Bu metin testin urettigi veridir.`;
const YANIT = `Bende de oldu ${DAMGA}. Yalniz degilsin.`;

let sayfaA: Page; // A: hikayeyi yazan — kompozor ekrani ACIK kaliyor (geri alma icin)
let sayfaAGezinti: Page; // A: gezinme (bildirim, baslik sayfasi)
let sayfaB: Page; // B: okuyan, isaretleyen, yanitlayan

/** B'nin dongu BASLAMADAN onceki kademe sayaci — sonunda buraya donmeli. */
let destekBaslangic = 0;

test.beforeAll(async ({ browser }) => {
  const baglamA = await browser.newContext({ storageState: OTURUM_DOSYASI.bir });
  const baglamB = await browser.newContext({ storageState: OTURUM_DOSYASI.iki });

  sayfaA = await baglamA.newPage();
  sayfaAGezinti = await baglamA.newPage();
  sayfaB = await baglamB.newPage();

  /**
   * ⚠️ TOHUM BASLIGI ON KOSUL — ve eksikse ATLAMIYORUZ, DUSUYORUZ.
   *
   * "Veri yoksa atla" bu projede 34 testi sessizce oldurmustu (HANDOFF
   * 18 Eylul). Atlanan test yesil gorunur ve yalan soyler. Eksikse
   * calistirilacak komut burada yaziyor.
   *
   * Genel tohum kontrolu `veri.setup.ts`te; buradaki kontrol DAHA DAR:
   * bu dongu tam olarak `SEED_BASLIK` basligina yaziyor (geri alinca
   * geride bos baslik kalmasin diye). O baslik yoksa 1. adim baska bir
   * yere yazar ve testin temizligi calismaz.
   */
  await sayfaB.goto("/tr/kesfet");
  await expect(
    sayfaB.getByRole("link", { name: new RegExp(SEED_BASLIK) }).first(),
    `"${SEED_BASLIK}" tohum basligi yok — once: pnpm tohum`,
  ).toBeVisible();

  destekBaslangic = await destekSayaci(HESAPLAR.iki.kullaniciAdi);
});

test.afterAll(async () => {
  await sayfaA.context().close();
  await sayfaB.context().close();
});

test("1. A kompozorle mevcut bir basliga hikaye yaziyor", async () => {
  await sayfaA.goto("/tr");
  await sayfaA.getByRole("button", { name: "Ne olduğunu yaz" }).click();

  const baslikAlani = sayfaA.locator("#kompozor-baslik");
  await expect(baslikAlani).toBeVisible();
  await baslikAlani.fill("mulakattan elend");

  /**
   * ⚠️ ONERI PANELINDEN SECILIYOR, baslik adi ELLE yazilmiyor (14.1 · 23.5).
   *
   * Secim basligin KIMLIGINI tasiyor. Elle yazilsaydi sunucu `slugYap(metin)`
   * ile eslestirmeye calisirdi ve tohum verisinin onekli slug'i yuzunden
   * AYNI ADI TASIYAN YENI bir baslik acilirdi — sosyal kanit ikiye bolunurdu.
   */
  const oneri = sayfaA.getByRole("button", { name: `${SEED_BASLIK} başlığına yaz` });
  await expect(oneri).toBeVisible({ timeout: 15_000 });
  await oneri.click();
  await expect(baslikAlani).toHaveValue(SEED_BASLIK);

  // Duygu etiketi TEK ZORUNLU alan (5.4 kademeli ifsa).
  await sayfaA.getByRole("button", { name: "yorgun", exact: true }).click();
  await sayfaA.getByPlaceholder("Burada kalır").fill(HIKAYE);

  await sayfaA.getByRole("button", { name: "Paylaş", exact: true }).click();

  // Paylasim sonrasi ekran: pismanlik sigortasi burada duruyor (5.5).
  await expect(sayfaA.getByRole("button", { name: "Geri al" })).toBeVisible();

  const durum = await hikayeDurumu(DAMGA);
  expect(durum, "hikaye veritabaninda yok").not.toBeNull();
  expect(durum!.yanitSayisi).toBe(0);
  expect(durum!.ilkYanitZamani, "yeni hikaye cevapsiz baslamali").toBeNull();
});

test("2. B 'ben de' diyor — A'ya ANINDA bildirim gidiyor", async () => {
  await sayfaB.goto("/tr");
  const kart = sayfaB.locator("article").filter({ hasText: DAMGA });
  await expect(kart).toBeVisible();

  await kart.getByRole("button", { name: /^Ben de/ }).click();

  await expect
    .poll(async () => (await hikayeDurumu(DAMGA))?.bendeSayisi, {
      message: "'ben de' sayaci artmadi",
    })
    .toBe(1);

  /**
   * ⚠️ "BEN DE" BILDIRIMI ANINDA GIDIYOR — Kapi 2 gecerli degil.
   * Ortada geri alinabilir bir icerik yok; isaretin kendisi zaten aninda
   * geri alinabiliyor (`bende.ts` yorumu). Yani teslim beklemeden olculebilir.
   */
  await expect
    .poll(async () => await okunmamisBildirimler(HESAPLAR.bir.kullaniciAdi), {
      message: "A'ya 'ben de' bildirimi ulasmadi",
    })
    .toContain("bende");
});

test("3. B yanit yaziyor — ilk_yanit_zamani DOLUYOR (kuzey yildizi)", async () => {
  /**
   * ⚠️ AKISTA "Yanıtla" BIR BAGLANTI, BASLIK SAYFASINDA BIR DUGME.
   *
   * Akistaki kart yanit alanini ACMIYOR, baslik sayfasina goturuyor
   * (`HikayeKarti` · KARARLAR.md 22.5). Ikisini ayni rolle aramak,
   * yanlis oge bulundugunda anlasilmaz bir zaman asimi uretirdi.
   */
  const kart = sayfaB.locator("article").filter({ hasText: DAMGA });
  await kart.getByRole("link", { name: "Yanıtla", exact: true }).click();
  await sayfaB.waitForURL(/\/baslik\//);

  const hikayeKarti = sayfaB.locator("article").filter({ hasText: DAMGA });
  await hikayeKarti.getByRole("button", { name: "Yanıtla", exact: true }).click();
  await hikayeKarti.getByPlaceholder("Bir şey yaz").fill(YANIT);
  await hikayeKarti.getByRole("button", { name: "Gönder", exact: true }).click();

  await expect(sayfaB.locator("article").filter({ hasText: YANIT })).toBeVisible();

  /**
   * ⚠️ ASIL OLCUM BURASI — ve ekranda GORUNMUYOR.
   *
   * `ilk_yanit_zamani` kuzey yildizinin ta kendisi. Yazilmazsa hikaye yanit
   * kuyruguna (7.1 Katman 2) SONSUZA KADAR "cevapsiz" olarak girer, kimse
   * fark etmez ve `pnpm kuzey-yildizi` hayalet sayar. Arayuzden dolayli
   * olarak da olculemez: kuyruga dusme esigi 30 dakika.
   */
  await expect
    .poll(async () => (await hikayeDurumu(DAMGA))?.ilkYanitZamani !== null, {
      message: "ilk_yanit_zamani YAZILMADI — kuzey yildizi bozuk",
    })
    .toBe(true);

  expect((await hikayeDurumu(DAMGA))!.yanitSayisi).toBe(1);

  /**
   * ⚠️ DEGER DE DOGRU MU — "dolu" yetmez.
   *
   * Alan bir kez `yanitVer`, bir kez `gonderiGeriAl` tarafindan yaziliyor.
   * Ikisi ayni kaynagi kullanmazsa deger, yanitin kendi zamanindan sapar.
   * 19 Eylul'e kadar sapiyordu: `yanitVer` uygulamanin saatini (`new Date()`)
   * yaziyordu, yanit satirinin `olusturma_tarihi` ise veritabaninin saatini.
   * Olculen fark 723 ms; bedeli `pnpm tutarlilik`in her yanitlanmis hikayeyi
   * tutarsiz gostermesiydi — surekli kirmizi yanan denetim okunmaz olur.
   */
  expect(
    await ilkYanitZamaniYanitlaEsitMi(DAMGA),
    "ilk_yanit_zamani yanitin olusturma_tarihi ile ayni degil — iki farkli saat",
  ).toBe(true);

  /**
   * ⚠️ YANIT BILDIRIMI KUYRUKTA, TESLIM EDILMIS DEGIL — ve bu DOGRU.
   *
   * Kapi 2: bildirim yanitin geri alma penceresi (10 dk) dolana kadar
   * bekliyor. Yaniti geri alan biri, karsi tarafa "yanit geldi" dedirtmis
   * olmamali. Testin bunu "eksik" sanip teslim beklemesi yanlis olurdu.
   */
  await expect
    .poll(async () => await kuyruktakiBildirimler(HESAPLAR.bir.kullaniciAdi), {
      message: "yanit bildirimi kuyruga alinmadi",
    })
    .toContain("yanit");
});

test("4. A yanita 'iyi geldi' diyor — yatirimin karsiligi", async () => {
  /**
   * ⚠️ Isareti YALNIZCA hikaye sahibi verebiliyor (9.2). B'nin sayfasinda
   * bu dugme HIC yok; A'nin kendi gezinme sayfasindan gidiyoruz.
   */
  await sayfaAGezinti.goto(sayfaB.url());

  const hikayeKarti = sayfaAGezinti.locator("article").filter({ hasText: DAMGA });
  await hikayeKarti.getByRole("button", { name: "Bana iyi geldi" }).click();

  await expect(hikayeKarti.getByRole("button", { name: "İyi geldi dedin" })).toBeVisible();

  /**
   * ⚠️ DUGMENIN DEGISMESI YAZMANIN KANITI DEGIL — `poll` sart.
   *
   * Isaret IYIMSER guncelleniyor: dugme sunucu cevabini beklemeden
   * "İyi geldi dedin"e donuyor. Ilk yazista tam burada tek seferlik bir
   * okuma yapmistim ve test dustu — ama gercek bir hata degildi, yaristi.
   *
   * Bu ayrimin kendisi urun icin de onemli: iyimser guncelleme kullaniciya
   * aninda karsilik veriyor, dolayisiyla "ekranda oldu" ile "veritabaninda
   * oldu" ayni an DEGIL. Sessiz basarisizligi yakalayabilmek icin testin
   * ikincisini ayrica sormasi gerekiyor.
   */
  await expect
    .poll(async () => await iyiGeldiVarMi(YANIT), {
      message: "iyi_geldi satiri yazilmadi — isaret yalnizca ekranda kaldi",
    })
    .toBe(true);

  /**
   * KADEME SAYACI ARTTI MI (KARARLAR.md 9.2)?
   *
   * Isaretin karsiligi B'nin `destek_sayaci` alaninda birikiyor — kademenin
   * TEK besleyicisi bu. Ekranda hicbir yerde basilmiyor, yani yanlis olmasi
   * sessiz.
   */
  await expect
    .poll(async () => await destekSayaci(HESAPLAR.iki.kullaniciAdi), {
      message: "kademe sayaci artmadi",
    })
    .toBe(destekBaslangic + 1);
});

test("5. A hikayeyi geri aliyor — pismanlik sigortasi ve temizlik", async () => {
  /**
   * Kompozor ekrani 1. adimdan beri ACIK; geri alma penceresi 10 dakika
   * (`GERI_ALMA_DAKIKA`) ve dongu saniyeler suruyor.
   */
  await sayfaA.getByRole("button", { name: "Geri al" }).click();

  await expect
    .poll(async () => await hikayeDurumu(DAMGA), { message: "hikaye silinmedi" })
    .toBeNull();

  /**
   * ⚠️ Yanit da gitti mi? Hikaye silinince yanitlar CASCADE ile gidiyor.
   * Kalmis olsalardi ust gonderisi olmayan oksuz satirlar olurdu.
   */
  expect(await iyiGeldiVarMi(YANIT), "iyi_geldi satiri oksuz kaldi").toBe(false);

  /**
   * ⚠️ KADEME SAYACI DA GERI DONDU MU — BU SATIR BIR HATA YAKALADI.
   *
   * 19 Eylul'e kadar donmuyordu. `iyi_geldi` satiri CASCADE ile gidiyor ama
   * `kullanici_profil.destek_sayaci` ayri bir tabloda ve kimse dusurmuyordu.
   * Sonuc: artik VAR OLMAYAN bir yanit uzerinden kalici kademe. `pnpm
   * tutarlilik` bunu "deneme_iki: sayac 2, gercek 1" olarak gosterdi;
   * duzeltme `gonderiGeriAl` islemine eklendi.
   *
   * Sayacin dusmesi silmeyle AYNI islemde olmak zorunda — yarida kalirsa
   * hayalet kademe geri gelir.
   */
  expect(
    await destekSayaci(HESAPLAR.iki.kullaniciAdi),
    "kademe sayaci dusmedi — silinen yanit uzerinden hayalet kademe kaldi",
  ).toBe(destekBaslangic);
});
