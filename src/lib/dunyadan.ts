import { DUNYADAN_SIRASI, DUNYADAN_TASLAKLARI, type DunyadanTaslak } from "@/icerik/dunyadan";

/**
 * "DUNYADAN" YAYIN KARARI (KARARLAR.md 52) — saf modul, veritabanina ve
 * Redis'e dokunmuyor; birim testi dogrudan cagiriyor.
 *
 * Yayini yapan: `lib/dunyadan-yayin.ts` (sunucu). Kaldirma ve durdurma:
 * `pnpm dunyadan`.
 */

/**
 * Iki yayin arasi en az bu kadar. Furkan, 2 Ekim: once 10, sonra 40 dakika
 * (52.8). Varsayilan bu; DAGITIMSIZ degistirmek icin `pnpm dunyadan aralik
 * <dk>` (Redis, `DUNYADAN_ARALIK_ANAHTARI`), varsa o geciyor.
 */
export const DUNYADAN_ARALIK_DAKIKA = 40;
export const DUNYADAN_ARALIK_ANAHTARI = "aramizda:dunyadan:aralik";

/** Redis'teki aralik: 1-1440 arasi tam sayi degilse varsayilan. */
export function araligiCoz(deger: unknown): number {
  const sayi = typeof deger === "number" ? deger : Number(deger);
  return Number.isInteger(sayi) && sayi >= 1 && sayi <= 1440 ? sayi : DUNYADAN_ARALIK_DAKIKA;
}

/** Upstash kilidi: ayni anda iki istek ayni taslagi yayinlamasin. */
export const DUNYADAN_KILIT_SANIYE = 300;

/**
 * ⚠️ ANAHTAR LISTE UZUNLUGUNA BAGLI (52.7). Liste bitince kilit alti saat
 * tutuluyor (veritabanina bos yere sorulmasin). Yeni hikaye eklenip dagitim
 * yapilinca liste uzuyor, anahtar degisiyor ve yayin BEKLEMEDEN kaldigi
 * yerden suruyor. Araligi kilit degil veritabanindaki son yayin tarihi
 * koruyor; anahtar degisse de 10 dakika kurali bozulmuyor.
 */
export const DUNYADAN_KILIT_ANAHTARI = `aramizda:dunyadan:kilit:${DUNYADAN_SIRASI.length}`;
/** `pnpm dunyadan durdur` bunu yaziyor; varken hicbir sey yayinlanmiyor. */
export const DUNYADAN_DURDUR_ANAHTARI = "aramizda:dunyadan:durdu";

export type DunyadanKarari =
  | { durum: "yayinla"; taslak: DunyadanTaslak; sira: number }
  | { durum: "erken"; kalanSaniye: number }
  | { durum: "bitti" };

/**
 * `yayinlanan`: hesabin KOK gonderi sayisi, SILINENLER DAHIL. Kaldirilan
 * bir yazi yeniden yayinlanmiyor ve sira kaymiyor; n'inci gonderi her zaman
 * `DUNYADAN_SIRASI[n]`.
 *
 * `sonTarih`: hesabin en son kok gonderisinin tarihi (silinmis olsa da).
 */
export function dunyadanKarari(
  yayinlanan: number,
  sonTarih: Date | null,
  simdi: Date,
  aralikDakika: number = DUNYADAN_ARALIK_DAKIKA,
): DunyadanKarari {
  if (yayinlanan >= DUNYADAN_SIRASI.length) return { durum: "bitti" };

  if (sonTarih) {
    const aralik = aralikDakika * 60_000;
    const gecen = simdi.getTime() - sonTarih.getTime();
    if (gecen < aralik) {
      return { durum: "erken", kalanSaniye: Math.ceil((aralik - gecen) / 1000) };
    }
  }

  const no = DUNYADAN_SIRASI[yayinlanan]!;
  const taslak = DUNYADAN_TASLAKLARI.find((t) => t.no === no);
  if (!taslak) throw new Error(`dunyadan: sirada olmayan taslak ${no}`);
  return { durum: "yayinla", taslak, sira: yayinlanan };
}

/**
 * Yalnizca CANLI dagitimda yayinliyor.
 *
 * ⚠️ YEREL VERITABANI = CANLI VERITABANI (HANDOFF 4.2). Bu kapi olmasaydi
 * gelistirme sunucusunda ana sayfayi acmak canliya Dunyadan yazisi basardi.
 * Onizleme dagitimlari da disarida. `DUNYADAN_KAPALI=1` ortam degiskeniyle
 * canlida da kapatilabiliyor (Redis olmadan, dagitimla).
 */
export function dunyadanAcikMi(ortam: Record<string, string | undefined>): boolean {
  return ortam.VERCEL_ENV === "production" && ortam.DUNYADAN_KAPALI !== "1";
}
