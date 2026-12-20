import { BILDIRIM } from "@/lib/yapilandirma";

/**
 * Sessiz saat hesabi — KANCA-DONGUSU.md 6.5, Kapi 4.
 *
 * Saf mantik, veritabani yok: `gonder.ts` `server-only` modullere bagli ve test
 * ortamina import edilemiyor. Sessiz saat bir URUN karari, yanlis calistiginda
 * gece 03:00'te bildirim gider — test edilebilir kalmasi sart.
 *
 * ⚠️ NEDEN ELLE SAAT DILIMI HESABI:
 * `Date` nesnesi SUNUCUNUN saat dilimini kullanir. Vercel'de sunucu UTC;
 * `new Date().getHours()` Istanbul'da 02:00 iken 23:00 doner ve sessiz saat
 * kapisi TERS calisir. Tum hesap `Intl` uzerinden hedef saat diliminde
 * yapiliyor.
 */

type DuvarSaati = {
  yil: number;
  ay: number;
  gun: number;
  saat: number;
  dakika: number;
};

/** Bir anin verilen saat dilimindeki duvar saati parcalari. */
function duvarSaati(an: Date, saatDilimi: string): DuvarSaati {
  const parcalar = new Intl.DateTimeFormat("en-US", {
    timeZone: saatDilimi,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    // DIKKAT: `hour12: false` bazi ICU surumlerinde gece yarisi icin "24" doner.
    // "h23" 00-23 araligini garanti ediyor.
    hourCycle: "h23",
  }).formatToParts(an);

  const al = (tur: Intl.DateTimeFormatPartTypes) =>
    Number(parcalar.find((p) => p.type === tur)?.value ?? "0");

  return {
    yil: al("year"),
    ay: al("month"),
    gun: al("day"),
    saat: al("hour"),
    dakika: al("minute"),
  };
}

/**
 * Duvar saatini gercek bir ana (UTC) cevirir.
 *
 * Tahmin -> okunan duvar saati -> fark kadar kaydir. Iki tur donuyor cunku yaz
 * saati gecislerinde ilk duzeltme kendisi de bir saat kayabiliyor.
 */
function duvarSaatindenAn(hedef: DuvarSaati, saatDilimi: string): Date {
  const hedefMs = Date.UTC(hedef.yil, hedef.ay - 1, hedef.gun, hedef.saat, hedef.dakika);
  let tahmin = hedefMs;

  for (let i = 0; i < 2; i += 1) {
    const okunan = duvarSaati(new Date(tahmin), saatDilimi);
    const okunanMs = Date.UTC(okunan.yil, okunan.ay - 1, okunan.gun, okunan.saat, okunan.dakika);
    tahmin += hedefMs - okunanMs;
  }

  return new Date(tahmin);
}

/** Verilen andaki yerel saat (0-23). */
export function yerelSaat(an: Date, saatDilimi: string | undefined = BILDIRIM.saatDilimi): number {
  return duvarSaati(an, saatDilimi ?? BILDIRIM.saatDilimi).saat;
}

/**
 * Sessiz saat penceresi icinde miyiz?
 *
 * Pencere gece yarisini asiyor (23:00 -> 08:00), bu yuzden kosul VEYA:
 * saat >= 23 ya da saat < 8.
 */
export function sessizSaatMi(
  an: Date,
  saatDilimi: string | undefined = BILDIRIM.saatDilimi,
): boolean {
  const saat = yerelSaat(an, saatDilimi ?? BILDIRIM.saatDilimi);
  return saat >= BILDIRIM.sessizBaslangicSaat || saat < BILDIRIM.sessizBitisSaat;
}

/**
 * Sessiz saatin bittigi an — kuyruktaki bildirim bu saatte gonderiliyor.
 *
 * Aksam 23:00'ten sonraysa ERTESI sabah, gece yarisindan sonraysa AYNI sabah.
 * Gun atlamasi `Date.UTC` tasma normalizasyonuyla yapiliyor (31 Aralik + 1 gun
 * dogru sekilde 1 Ocak oluyor); 24 saat eklemek yaz saati gecisinde 07:00 veya
 * 09:00 uretirdi.
 */
export function sessizSaatSonu(
  an: Date,
  saatDilimi: string | undefined = BILDIRIM.saatDilimi,
): Date {
  const simdi = duvarSaati(an, saatDilimi ?? BILDIRIM.saatDilimi);
  const ertesiSabahMi = simdi.saat >= BILDIRIM.sessizBaslangicSaat;

  const gun = new Date(Date.UTC(simdi.yil, simdi.ay - 1, simdi.gun + (ertesiSabahMi ? 1 : 0)));

  return duvarSaatindenAn(
    {
      yil: gun.getUTCFullYear(),
      ay: gun.getUTCMonth() + 1,
      gun: gun.getUTCDate(),
      saat: BILDIRIM.sessizBitisSaat,
      dakika: 0,
    },
    saatDilimi ?? BILDIRIM.saatDilimi,
  );
}
