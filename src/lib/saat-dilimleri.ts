/**
 * Desteklenen saat dilimleri — KANCA-DONGUSU.md 6.5, Kapi 4.
 *
 * ⚠️ AYRI DOSYADA, ve bu zorunlu: `eylemler/ayarlar.ts` bir `"use server"`
 * modulu ve orada HER EXPORT ASYNC FONKSIYON OLMAK ZORUNDA. Sabit dizi
 * oradan disa aktarilinca derleme "Failed to collect configuration" ile
 * patliyor — mesaj sebebi soylemiyor, saatler kaybettirir.
 *
 * ⚠️ SERBEST METIN KABUL EDILMIYOR. Bu deger dogrudan `Intl` ve sessiz saat
 * hesabina giriyor; gecersiz bir dizge `Intl.DateTimeFormat` icinde firlatir
 * ve BILDIRIM SEVKINI komple durdurur.
 *
 * Liste dar tutuldu: hedef kitle Turkiye + Avrupa diasporasi.
 */
export const SAAT_DILIMLERI = [
  "Europe/Istanbul",
  "Europe/Berlin",
  "Europe/London",
  "Europe/Amsterdam",
  "Europe/Paris",
  "America/New_York",
  "America/Los_Angeles",
] as const;

export type SaatDilimi = (typeof SAAT_DILIMLERI)[number];
