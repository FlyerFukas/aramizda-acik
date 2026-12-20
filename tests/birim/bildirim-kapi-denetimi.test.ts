import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * BILDIRIM KAPILARI ATLANAMAZ — yapisal denetim.
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR.
 *
 * KANCA-DONGUSU 6.5 bir KARAR TABLOSU: alti kapi, sirayla, ilk eslesen
 * kazanir. Tablonun tamami `bildirim/gonder.ts` icindeki `bildirimOlustur`
 * fonksiyonunda. Yani kapilar ancak ORADAN gecen bildirimler icin isliyor.
 *
 * `bildirim` tablosuna dogrudan `insert` atan her yeni kod, kapilarin
 * TAMAMINI birden atlar ve bunu sessizce yapar — ekranda fazladan bir
 * bildirim gorunur, sebebi anlasilmaz.
 *
 * ── EN PAHALI SENARYO: FAN-OUT ───────────────────────────────────────────
 *
 * Takipci bildirimi bir DONGU (KARARLAR.md 25.4). Toplu `insert` ile
 * hizlandirmak cok cazip. Ama `takip_baslik` PROAKTIF bir tur, yani Kapi 5'e
 * (haftalik kota = 2) tabi. Kapilari atlayan bir fan-out tek seferde
 * kullanicinin haftalik kotasini tuketir — ve kota dolunca gonderilmeyen sey
 * urunun kendi durtusu degil, o kisiye ULASAN bir sonraki proaktif bildirim
 * olur. Kuzey yildizini dogrudan cigner.
 *
 * Bu yuzden kural kod incelemesine birakilmadi.
 */

const BILDIRIM_DIZINI = join(process.cwd(), "src", "lib", "bildirim");

/**
 * Tek istisna: kapilarin KENDISINI barindiran dosya. `bildirimOlustur` zaten
 * orada ve satiri yazan tek yer o olmali.
 */
const KAPI_DOSYASI = "gonder.ts";

function dosyalar(): string[] {
  return readdirSync(BILDIRIM_DIZINI).filter((d) => d.endsWith(".ts"));
}

describe("bildirim kapilari", () => {
  /**
   * ⚠️ BU TEST, DENETIMIN KENDISINI KORUYOR.
   *
   * 18 Eylul'de hiz siniri denetimi `.tsx` dosyalarini taramadigi icin bir
   * dosya gozden kacmisti (HANDOFF). Ayni sinif hata burada da mumkun:
   * dizine yeni dosya eklenir, denetim onu hic gormez ve yesil kalir.
   */
  it("bildirim dizininde taranacak dosya var ve gonder.ts iceriyor", () => {
    const hepsi = dosyalar();
    expect(hepsi.length).toBeGreaterThan(1);
    expect(hepsi).toContain(KAPI_DOSYASI);
  });

  it("yalnizca gonder.ts `bildirim` tablosuna insert ediyor", () => {
    const ihlaller: string[] = [];

    for (const ad of dosyalar()) {
      if (ad === KAPI_DOSYASI) continue;

      const icerik = readFileSync(join(BILDIRIM_DIZINI, ad), "utf8");

      // `db.insert(bildirim)` / `tx.insert(bildirim)` — degisken adi serbest.
      if (/\.insert\(\s*bildirim\s*\)/.test(icerik)) {
        ihlaller.push(ad);
      }
    }

    expect(
      ihlaller,
      `Bu dosyalar bildirim tablosuna DOGRUDAN yaziyor ve 6.5'teki alti kapiyi ` +
        `birden atliyor. Dogru yol: bildirimOlustur() cagirmak.`,
    ).toEqual([]);
  });

  it("takip fan-out'u her aliciyi bildirimOlustur uzerinden gonderiyor", () => {
    const icerik = readFileSync(join(BILDIRIM_DIZINI, "takip.ts"), "utf8");

    expect(icerik, "fan-out bildirimOlustur cagirmiyor — kapilar isletilmiyor").toContain(
      "bildirimOlustur(",
    );

    /**
     * Kapi 2'nin isleyebilmesi icin `geriAlmaBitis` GECMEK zorunda.
     * Gecilmezse bildirim hemen teslim edilir ve yazar hikayesini geri
     * aldiginda takipci bos sayfaya gider.
     */
    expect(icerik, "fan-out geriAlmaBitis gecmiyor — Kapi 2 isleyemez").toContain("geriAlmaBitis");
  });

  /**
   * ⚠️ TUR SINIFLANDIRMASI KAPI 3 VE 5'I BELIRLIYOR.
   *
   * `takip_baslik` PROAKTIF listesinde olmak zorunda. Yanlislikla TEPKI
   * listesine tasinirsa kotadan muaf olur (Kapi 3) ve urun, takip edilen her
   * baslik icin sinirsiz durtebilir hale gelir — ozerklik korumasinin
   * (Hooked ch04) tam tersi.
   */
  it("takip_baslik PROAKTIF sayiliyor, tepki degil", () => {
    const icerik = readFileSync(join(BILDIRIM_DIZINI, KAPI_DOSYASI), "utf8");

    const tepki = icerik.match(/const TEPKI_TURLERI = \[([^\]]*)\]/)?.[1] ?? "";
    const proaktif = icerik.match(/const PROAKTIF_TURLERI = \[([^\]]*)\]/)?.[1] ?? "";

    expect(proaktif, "takip_baslik proaktif listesinde degil").toContain("takip_baslik");
    expect(tepki, "takip_baslik tepki listesine tasinmis — kotadan muaf olur").not.toContain(
      "takip_baslik",
    );
  });
});
