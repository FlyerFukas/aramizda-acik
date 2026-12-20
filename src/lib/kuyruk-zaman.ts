import { YANIT_GARANTISI } from "@/lib/yapilandirma";

/**
 * Yanit kuyrugu zaman hesabi — KANCA-DONGUSU.md 7.1 Katman 2.
 *
 * Ayri ve SAF dosya: `sorgular/kuyruk.ts` `server-only` ile korunuyor ve o
 * modul vitest'e import edilemiyor (DURUM.md tuzak 32). Esik bir URUN karari —
 * yanlis degerde kuyruk ya bos kalir ya da kullanicinin daha geri alabilecegi
 * hikayeleri baskalarina gosterir. Test edilebilir kalmak zorunda.
 */

/**
 * Bir hikayenin kuyruga dusmesi icin gecmesi gereken sure.
 *
 * ⚠️ DEGER YAPILANDIRMADAN OKUNUYOR, ELLE GOMULU DEGIL.
 * `yanitBekleyenSayisi` bir donem `30 * 60 * 1000`i dogrudan iceriyordu;
 * yapilandirmadaki deger degistiginde olcum ile ekran birbirinden ayrilirdi.
 *
 * ⚠️ BU DEGER `GERI_ALMA_DAKIKA`DAN BUYUK OLMAK ZORUNDA.
 * Kucuk olursa kuyruk, yazarin HALA GERI ALABILECEGI bir hikayeyi baskalarina
 * gosterir — pismanlik sigortasi (KANCA-DONGUSU.md 5.5) delinir. Sorgu ayrica
 * `geri_alma_bitis`i de kontrol ediyor; bu, o kontrolun ikinci katmani.
 */
export function kuyrukEsigi(simdi: Date = new Date()): Date {
  return new Date(simdi.getTime() - YANIT_GARANTISI.kuyrugaDusmeDakika * 60 * 1000);
}

/** Elle mudahale esigi (Katman 3) — su an yalnizca olcum betigi kullaniyor. */
export function elleMudahaleEsigi(simdi: Date = new Date()): Date {
  return new Date(simdi.getTime() - YANIT_GARANTISI.elleMudahaleDakika * 60 * 1000);
}
