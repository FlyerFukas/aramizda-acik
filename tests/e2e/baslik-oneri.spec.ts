import { expect, test } from "@playwright/test";

import { basliklariAc } from "./yardim/tohum";

/**
 * KOMPOZORDE BENZER BASLIK ONERISI (KARARLAR.md 14.1 · B1).
 *
 * Bu panel bir kolaylik ozelligi gibi gorunuyor ama urunun CALISMA KOSULU:
 * onerisiz bir dunyada 50 kisi 50 ayri baslik acar, hicbir baslik
 * `KANIT.baslikSayimEsigi`(8) esigini gecemez ve "Bunu yasayan 40 kisi"
 * cumlesi HIC KURULAMAZ. Testler bu yuzden yalnizca "panel aciliyor mu"ya
 * degil, panelin uc davranis kuralina bakiyor.
 */

type Sayfa = import("@playwright/test").Page;

/**
 * ⚠️ ATLAMA KOSULU PANELE DEGIL VERIYE BAKIYOR — bilerek.
 *
 * Ilk yazilisinda testler "oneri gorunmuyorsa atla" diyordu. O kosul, ozellik
 * TAMAMEN BOZULDUGUNDA da saglanir: takim yesil kalir, panel olmez ve kimse
 * fark etmez. Bu projede aynen bunun yasandigi bir gun var — `id="basliklar"`
 * dusunce 34 test sessizce atlandi (HANDOFF 18 Eylul).
 *
 * Dogru kosul: veri VAR MI. Veri varken oneri gelmiyorsa test DUSMELI.
 */

async function kompozoruAc(page: Sayfa) {
  await page.goto("/tr");
  await page.getByRole("button", { name: "Ne olduğunu yaz" }).click();
  await expect(page.locator("#kompozor-baslik")).toBeVisible();
}

/**
 * Baslik alanina yazar. BEKLEMEZ.
 *
 * ⚠️ Oneri ANINDA gelmiyor: `ARAMA.bekleme` (250 ms) + sunucu gidis donusu
 * var. Beklemeyi `expect(...).toBeVisible()` yapiyor — o kendiliginden
 * yeniden deniyor. `count()` ise DENEMEZ, tek seferde olcer: yazdiktan hemen
 * sonra `count()` cagirmak her zaman 0 verir. Ilk yazilista tam bunu yapip
 * 10 testi birden atlatmistim.
 */
async function baslikYaz(page: Sayfa, metin: string) {
  await page.locator("#kompozor-baslik").fill(metin);
}

const ONERI = /başlığına yaz/;

/**
 * ⚠️ ONERI PANELI YAPISI GEREGI YAVAS — varsayilan 5 sn yetmiyor.
 *
 * Zincir: `ARAMA.bekleme` (250 ms geciktirme) + sunucu eylemi + `pg_trgm`
 * benzerlik sorgusu. Tek basina kosarken bu testler 13-14 saniye suruyor;
 * sekiz iscinin ayni dev sunucusuna vurdugu tam takim kosusunda onay
 * suresi asiliyor ve hata "oneri gelmiyor" gibi okunuyor — oysa panel
 * calisiyor, yalnizca gec.
 *
 * Sureyi uzatmak burada bir ortbas DEGIL: olculmus bir gecikmeyi yaziya
 * dokmek. Panel GERCEKTEN bozulursa test yine duser, sadece 12 saniye
 * sonra duser.
 */
const ONERI_SURESI = { timeout: 12_000 };

test("yazarken benzer baslik oneriliyor", async ({ page }) => {
  await basliklariAc(page);

  await kompozoruAc(page);
  await baslikYaz(page, "mulakattan elend");

  await expect(page.getByRole("button", { name: ONERI }).first()).toBeVisible(ONERI_SURESI);
});

/**
 * ⚠️ AKSAN VE YAZIM HATASI TOLERANSI — onerinin en cok ise yarayacagi yer
 * telefonda hizli yazan biri. "mulakattan elend" Turkce harf tasimiyor ve
 * eksik yazilmis; yine de dogru basligi bulmali. Arama `slug` uzerinde
 * (katlanmis) + trigram oldugu icin bu calisiyor; biri gun gelip aramayi
 * `metin` uzerine tasirsa bu test duser.
 */
test("aksansiz ve eksik yazim ayni basligi buluyor", async ({ page }) => {
  await basliklariAc(page);

  await kompozoruAc(page);
  await baslikYaz(page, "mulakattan elend");

  await expect(page.getByRole("button", { name: /Mülakattan elendim başlığına yaz/ })).toBeVisible(
    ONERI_SURESI,
  );
});

/**
 * ⚠️ EN ONEMLI TEST — "SONUC YOK" DURUMU OLMAMALI.
 *
 * Eslesme bulunamayinca panel HIC gorunmuyor. "Bunu yazan kimse olmamis"
 * demek ASAGI YONLU SOSYAL KANIT olurdu (Cialdini ch04 anti-deseni):
 * kullaniciya tam da kirilgan aninda "burada yalnizsin" demek. Bu urun
 * bunun tersini yapmak icin var.
 */
test("eslesme yoksa panel hic gorunmuyor — bos durum metni YOK", async ({ page }) => {
  await kompozoruAc(page);
  await baslikYaz(page, "zxqw vurgunum kaplumbaga");
  await page.waitForTimeout(1200);

  await expect(page.getByRole("button", { name: ONERI })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Yine de yeni başlık aç" })).toHaveCount(0);

  const kompozor = page.locator('[role="dialog"]');
  await expect(kompozor).not.toContainText(/bulunamadı|sonuç yok|kimse yazmamış|henüz kimse/i);
});

/**
 * ⚠️ CIKIS HER ZAMAN ACIK (Cialdini ch07 — tepkisellik).
 *
 * Ozerkligi gorunur bicimde birakmayan yonlendirme tam tersini urettirir.
 * Cikisa basmak yazilani KAYBETTIRMEMELI; yalnizca paneli kapatmali.
 */
test("cikis acik: paneli kapatiyor, yazilani kaybetmiyor", async ({ page }) => {
  await basliklariAc(page);

  await kompozoruAc(page);
  await baslikYaz(page, "mulakattan elend");

  const cikis = page.getByRole("button", { name: "Yine de yeni başlık aç" });
  await cikis.click();

  await expect(page.getByRole("button", { name: ONERI })).toHaveCount(0);
  await expect(page.locator("#kompozor-baslik")).toHaveValue("mulakattan elend");
});

/**
 * Bir oneri secilince baslik alanina MEVCUT basligin metni AYNEN yaziliyor.
 * (Kimlik de tasininiyor ama o sunucu tarafi; burada gorunur sonuca bakiyoruz.)
 */
test("oneri secilince baslik alani mevcut baslikla doluyor", async ({ page }) => {
  await basliklariAc(page);

  await kompozoruAc(page);
  await baslikYaz(page, "mulakattan elend");

  const oneri = page.getByRole("button", { name: /Mülakattan elendim başlığına yaz/ });
  await oneri.click();
  await expect(page.locator("#kompozor-baslik")).toHaveValue("Mülakattan elendim");
});

/**
 * ⚠️ 9.3 / 9.6 — panel bir POPULERLIK SIRALAMASI DEGIL.
 * Rozet, sira numarasi, "en cok secilen" dili yasak; bunlar yarisma uretir.
 */
test("oneri paneli yarisma dili kullanmiyor", async ({ page }) => {
  await basliklariAc(page);

  await kompozoruAc(page);
  await baslikYaz(page, "mulakattan elend");
  await expect(page.getByRole("button", { name: ONERI }).first()).toBeVisible(ONERI_SURESI);

  const metin = await page.locator('[role="dialog"]').innerText();
  expect(metin).not.toMatch(/en popüler|en çok seçilen|1\.\s|trend|öne çıkan/i);
});
