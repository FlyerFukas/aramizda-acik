import { YANIT_OYU } from "@/lib/yapilandirma";

/**
 * Yanit oyundan TURETILMIS durum — KARARLAR.md 18.3.
 *
 * Saf mantik, veritabani yok: sorgu katmani `server-only` ile korunuyor ve
 * test ortamina import edilemiyor (DURUM.md tuzak 32). Bu kural urunun en
 * kritik davranislarindan biri; test edilebilir kalmasi sart.
 *
 * ⚠️ BU DOSYANIN VAR OLMA SEBEBI: HAM SAYAC ISTEMCIYE CIKMASIN.
 * Sayi gorunur oldugu an skor olur; skor siralama davetidir; siralama da
 * 9.6'nin yasakladigi yarismayi uretir. Ayrica "-3" gibi kucuk bir sayi
 * 11.2'nin esik kuralini cigner. Bunun yerine ayni bilgiyi DAVRANIS olarak
 * tasiyoruz: sayiyi degil SONUCU gosteriyoruz.
 */

export type YanitDurumu =
  /** Yanit listede uste cikar + sessiz etiket. Sayi YAZILMAZ. */
  | "dogrulandi"
  /** Hicbir sey olmaz — yanit oldugu gibi durur. */
  | "notr"
  /** Yanit katlanir. Silinmez, gizlenmez; sonuyor. "Yine de goster" hep durur. */
  | "katlanmis";

/**
 * Ham sayaclari gosterilebilir duruma cevirir.
 *
 * SIRA ONEMLI: once katlama, sonra dogrulama. Cok oy almis tartismali bir
 * yanit (or. 10 olumlu / 5 olumsuz) katlanmamali — oran kosulu tam bunu
 * engelliyor ve o yanit `dogrulandi`ya dusuyor.
 */
export function yanitDurumu(olumlu: number, olumsuz: number): YanitDurumu {
  /**
   * GERI ALMA BAYRAGI (18.7). Kapaliyken her yanit notr — oylar veritabaninda
   * durmaya devam eder ama EKRANDA hicbir etkisi olmaz. Ozelligi geri almak
   * veri silmeyi gerektirmiyor.
   */
  if (!YANIT_OYU.aktif) return "notr";

  /**
   * KATLAMA — iki kosul BIRDEN aranıyor.
   *
   * Yalnizca esik olsaydi: 6 olumsuz / 5 olumlu alan tartismali ama degerli
   * bir yanit katlanirdi. Yalnizca oran olsaydi: 2 olumsuz / 0 olumlu alan,
   * daha kimsenin okumadigi bir yanit katlanirdi — iki kisilik bir klik
   * grubu bir yaniti susturabilirdi.
   */
  const esikTuttu = olumsuz >= YANIT_OYU.katlamaEsigi;
  const oranTuttu = olumsuz >= YANIT_OYU.katlamaOrani * olumlu;
  if (esikTuttu && oranTuttu) return "katlanmis";

  /**
   * DOGRULAMA — NET olumlu uzerinden.
   *
   * Ham olumlu degil net (olumlu - olumsuz): 5 olumlu / 4 olumsuz alan bir
   * yanit "topluluk dogruladi" etiketi hak etmiyor, tartismali demektir.
   */
  if (olumlu - olumsuz >= YANIT_OYU.dogrulamaEsigi) return "dogrulandi";

  return "notr";
}

/**
 * Yanit siralamasinda kullanilan agirlik — dogrulanmis uste, katlanmis alta.
 *
 * ⚠️ BU BIR POPULERLIK SIRALAMASI DEGIL (9.3). Sayiya gore siralamiyoruz;
 * yalnizca UC KOVA var ve kovalar arasinda sira sabit. Kova icinde siralama
 * kronolojik kaliyor — konusma sirasi bozulmuyor.
 */
export function yanitSiraAgirligi(durum: YanitDurumu): number {
  if (durum === "dogrulandi") return 0;
  if (durum === "notr") return 1;
  return 2;
}
