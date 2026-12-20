import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * ENGELLEME SUZGECI DENETIMI — yapisal test.
 *
 * ⚠️ BU TEST BIR FONKSIYONU CALISTIRMIYOR, KAYNAK KODU OKUYOR.
 *
 * Yazildigi sebep gercek: `sorgular/baslik.ts` (baslik sayfasi) engelleme
 * suzgecini HIC uygulamiyordu. Akis suzuyordu, yanit kuyrugu suzuyordu,
 * baslik sayfasi suzmuyordu. Yani kullanici birini engelliyor, akista
 * gormuyor, ama basligin sayfasina girince yine karsisina cikiyordu.
 *
 * UYGULANMAYAN BIR ENGELLEME, ENGELLEME OLMAMASINDAN DAHA KOTUDUR:
 * kullanici korundugunu sanir ve korunmadigini en kotu anda ogrenir.
 * Hicbir test dusmemisti cunku kural her dosyada ELLE yaziliyordu.
 *
 * Kural artik tek yerde (`engelleme-suzgeci.ts`); bu test de onu cagirmayi
 * unutan yeni bir sorgu dosyasini yakaliyor.
 */

const DIZIN = "src/lib/sorgular";

/**
 * Bilerek suzmeyen dosyalar — her biri gerekcesiyle.
 * Buraya ekleme yapmak bir KARAR.
 */
const MUAF = new Map<string, string>([
  [
    "moderasyon.ts",
    "MODERATOR GORUNUMU. Moderator, bildirilen icerigi kendi kisisel " +
      "engellemesi yuzunden goremezse inceleyemez. Ayrica bu dosya " +
      "anonimlik maskesini bilerek KALDIRAN tek yer; kisisel suzgecler " +
      "buraya karismamali.",
  ],
  ["engelleme-suzgeci.ts", "Suzgecin KENDISI. Kendini cagirmasi beklenmiyor."],
  [
    "yonetim.ts",
    "YONETICI PANELI (46.6). Icerik gostermiyor, yalnizca uye ve SAYI; " +
      "yoneticinin kisisel engellemesi uye sayimini bozmamali.",
  ],
  [
    "yanit-bekleyen.ts",
    "YONETICI PANELI, YANIT BEKLEYEN (54). Operasyon listesi: isi kimsenin " +
      "beklememesi. Yoneticinin kisisel engellemesi bekleyen bir hikayeyi " +
      "ekipten saklamamali; moderasyon gorunumuyle ayni gerekce.",
  ],
  [
    "sabitleme.ts",
    "YONETICI PANELI, SABITLEME (62). Ana sayfaya ne sabitlenecegini secen " +
      "liste; yoneticinin kisisel engellemesi secimi daraltmamali.",
  ],
  [
    "ayarlar.ts",
    "Engelleme LISTESININ kendisi burada uretiliyor — engellenenleri " +
      "suzseydi liste her zaman bos cikardi.",
  ],
]);

/** `gonderi` tablosundan okuyan dosyalar suzgeci uygulamak zorunda. */
function gonderiOkuyanDosyalar(): string[] {
  return readdirSync(DIZIN)
    .filter((d) => d.endsWith(".ts"))
    .filter((d) => {
      const kaynak = readFileSync(`${DIZIN}/${d}`, "utf-8");
      return kaynak.includes("gonderi.yazarKimlik");
    });
}

describe("engelleme suzgeci denetimi", () => {
  it("gonderi okuyan dosyalar bulundu", () => {
    expect(gonderiOkuyanDosyalar().length).toBeGreaterThan(0);
  });

  it("gonderi okuyan her sorgu dosyasi engelleme suzgecini cagiriyor", () => {
    const eksikler = gonderiOkuyanDosyalar()
      .filter((d) => !MUAF.has(d))
      .filter((d) => !readFileSync(`${DIZIN}/${d}`, "utf-8").includes("engellemeDisi("));

    expect(
      eksikler,
      `engelleme suzgecini cagirmayan sorgu dosyasi(lari): ${eksikler.join(", ")}`,
    ).toEqual([]);
  });

  it("muaf listesindeki her dosya hala var", () => {
    const dizindekiler = new Set(readdirSync(DIZIN));
    for (const ad of MUAF.keys()) {
      expect(dizindekiler.has(ad), `muaf listesinde olan ${ad} artik yok`).toBe(true);
    }
  });

  /**
   * ⚠️ SUZGECIN ANLAM FARKINI KORUYOR.
   *
   * `KARARLAR.md` Katman 3: engelle CIFT YONLU, sessize alma TEK YONLU
   * ("etkilesim kapanmaz"). Kod bir donem ikisini ayni islemisti — iki ayri
   * dugme gosterip ikisini de ayni sey yapmak arayuzde yalandir.
   *
   * Ters yon kosulu `tur = 'engelle'` ile sinirli olmali; bu satir silinirse
   * sessize alma sessizce engellemeye donusur.
   */
  it("ters yon YALNIZCA engelle turunde uygulaniyor", () => {
    const kaynak = readFileSync(`${DIZIN}/engelleme-suzgeci.ts`, "utf-8");
    expect(kaynak).toContain("= 'engelle'");
  });
});
