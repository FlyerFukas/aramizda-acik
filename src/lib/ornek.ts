/**
 * ORNEK ICERIK ETIKETI (KARARLAR.md 42).
 *
 * Tohum icerigi (`scripts/tohum.ts`, `tohum_` onekli hesaplar) canli sitede
 * gorunuyor. KANCA-DONGUSU 7.2 sahte sosyal kaniti yasakliyor: kisi okudugu
 * hikayenin uydurma oldugunu ogrendiginde kandirilmis hissetmemeli. Bu
 * yuzden her ornek hikaye ve yanit kartinda "ornek" diye isaretleniyor.
 *
 * ⚠️ Anonimligi bozmuyor: bayrak yalnizca "bu ornek" diyor; yazar hakkinda
 * hicbir bilgi tasimiyor ve gercek kullanicilarda hep `false`.
 */
export const ORNEK_ONEKI = "tohum_";

export function ornekMi(yazarKimlik: string | null | undefined): boolean {
  return typeof yazarKimlik === "string" && yazarKimlik.startsWith(ORNEK_ONEKI);
}

/**
 * "DUNYADAN" HESABI (KARARLAR.md 52) — baska topluluklardan Turkceye
 * uyarlanan hikayeleri yayinlayan TEK sistem hesabi.
 *
 * ⚠️ BILEREK `tohum_` ONEKLI: ornek icerigin bugune kadarki butun
 * disarida tutma kurallari (haftalik kanit, gundem, yanit kuyrugu, VIP,
 * yonetim sayilari) bu hesaba da otomatik uygulaniyor. Ornek onekinin
 * YETMEDIGI yerler ayrica `dunyadanMi`/`DUNYADAN_KIMLIK` ile kapali:
 * baslik sayaci ("Bunu yasayan N kisi"), yazi aramasi, kuzey yildizi.
 *
 * Kartta "ornek" yerine "dunyadan" etiketi; `dunyadanMi` dogruysa `ornekMi`
 * de dogru, kart once bunu soruyor.
 */
export const DUNYADAN_KIMLIK = "tohum_dunyadan";
export const DUNYADAN_KULLANICI_ADI = "dunyadan";

export function dunyadanMi(yazarKimlik: string | null | undefined): boolean {
  return yazarKimlik === DUNYADAN_KIMLIK;
}

/** `icerik/dunyadan.ts` `kaynakSatiri` bicimi; test ikisini birbirine bagliyor. */
const KAYNAK_SATIRI = /\n\n(Kaynak: r\/[A-Za-z0-9_]+ topluluğundan uyarlandı\.)$/;

/**
 * Dunyadan govdesinin sonundaki kaynak satirini AYIRIR (53.2): kartta
 * hikayenin son cumlesine yapisik degil, altinda kucuk ve soluk ayri bir
 * satir. Veri degismiyor; yalnizca gorunum. Yalnizca Dunyadan hikayesinde
 * cagrilmali: gercek bir kullanicinin yazdigi benzer bir satir ayrilmasin.
 */
export function kaynagiAyir(govde: string): { govde: string; kaynak: string | null } {
  const eslesme = govde.match(KAYNAK_SATIRI);
  if (!eslesme) return { govde, kaynak: null };
  return { govde: govde.slice(0, eslesme.index), kaynak: eslesme[1]! };
}
