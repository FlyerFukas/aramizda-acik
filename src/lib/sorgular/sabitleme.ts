import "server-only";

import { and, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, gonderi } from "@/lib/db/schema";
import { DUNYADAN_KIMLIK } from "@/lib/ornek";
import { slugYolu } from "@/lib/slug";

/**
 * SABITLEME PANELI — `/yonetim` (KARARLAR.md 62).
 *
 * Iki liste: su an ana sayfada sabitli olanlar ve sabitlenebilecek son
 * hikayeler. Gorunur ana hikayeler; ornek ve resmi ("Gunun sorusu") dahil,
 * yonetici bir davet sorusunu da sabitleyebilsin.
 *
 * ⚠️ YAZAR ALANI YOK (46.6): `yazar_kimlik` yalnizca Dunyadan'i disarida
 * birakmak icin WHERE'de. Koruyucu: `tests/birim/yonetim-denetimi.test.ts`.
 */

export type SabitlemeSatiri = {
  kimlik: string;
  baslikMetni: string;
  baslikYolu: string;
  /** Tek cumle, yoksa govdenin basi; ikisi de yoksa null. */
  ozet: string | null;
  olusturmaTarihi: Date;
  /** Ana sayfanin en basinda, buyuk (80). */
  basta: boolean;
};

const gorunurAnaHikaye = and(
  isNull(gonderi.ustGonderiKimlik),
  isNull(gonderi.silinmeTarihi),
  isNull(gonderi.gizlenmeTarihi),
  isNull(baslik.silinmeTarihi),
  ne(gonderi.yazarKimlik, DUNYADAN_KIMLIK),
);

async function liste(
  kosul: ReturnType<typeof and>,
  siralama: "sabit" | "yeni",
  sinir: number,
): Promise<SabitlemeSatiri[]> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
      ozet: sql<
        string | null
      >`left(coalesce(nullif(${gonderi.tekCumle}, ''), ${gonderi.govde}), 200)`,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      basaKonmaTarihi: gonderi.basaKonmaTarihi,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(and(gorunurAnaHikaye, kosul))
    .orderBy(siralama === "sabit" ? desc(gonderi.sabitlenmeTarihi) : desc(gonderi.olusturmaTarihi))
    .limit(sinir);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    baslikMetni: s.baslikMetni,
    baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
    ozet: s.ozet,
    olusturmaTarihi: s.olusturmaTarihi,
    basta: s.basaKonmaTarihi !== null,
  }));
}

export async function sabitlemeListeleri(): Promise<{
  sabitlenenler: SabitlemeSatiri[];
  sonHikayeler: SabitlemeSatiri[];
}> {
  const [sabitlenenler, sonHikayeler] = await Promise.all([
    liste(isNotNull(gonderi.sabitlenmeTarihi), "sabit", 10),
    // Geri alma suresi beklenmiyor (80): yazi akista zaten aninda gorunuyor.
    // Yazari geri alirsa `silinmeTarihi` ile sabitten de duser.
    liste(and(isNull(gonderi.sabitlenmeTarihi)), "yeni", 15),
  ]);
  return { sabitlenenler, sonHikayeler };
}

/**
 * Ana sayfanin en basindaki yazinin kimligi (80). Yalniz kimlik: yazinin
 * gorunurlugu (silinme, gizlenme, engelleme) `hikayeAkisi`nin kendi sabit
 * kapsamindan geliyor; orada yoksa burada da gosterilmiyor.
 */
export async function bastakiKimlik(): Promise<string | null> {
  const [satir] = await db
    .select({ kimlik: gonderi.kimlik })
    .from(gonderi)
    .where(and(isNotNull(gonderi.basaKonmaTarihi), isNotNull(gonderi.sabitlenmeTarihi)))
    .orderBy(desc(gonderi.basaKonmaTarihi))
    .limit(1);
  return satir?.kimlik ?? null;
}
