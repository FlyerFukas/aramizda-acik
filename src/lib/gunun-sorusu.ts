import "server-only";

import { and, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, gonderi, kullaniciProfil, user } from "@/lib/db/schema";
import {
  GUNUN_SORUSU_BASLIK,
  GUNUN_SORUSU_SLUG,
  RESMI_GORUNEN_AD,
  RESMI_KULLANICI_ADI,
  RESMI_KULLANICI_KIMLIK,
  siradakiSoru,
  soruKarari,
  type SoruKarari,
} from "@/lib/resmi";

export type SoruSonucu = { durum: "yazildi"; soru: string } | Exclude<SoruKarari, { durum: "yaz" }>;

/**
 * "Gunun sorusu"nu yazar (KARARLAR.md 42.2 · 45.3). Cron gunde uc kez cagiriyor.
 *
 * IDEMPOTENT: son soru `SORU_ARALIGI_SAAT` icindeyse hicbir sey yazmaz. Vercel
 * cron'u bir cagriyi iki kez tetikleyebiliyor; cift soru akista bot gibi
 * gorunurdu.
 *
 * ICERIK KAPISI (45.3): son sorudan beri akisa `SORU_ICIN_HIKAYE_ESIGI`
 * hikaye dusmediyse de hicbir sey yazmaz. Karar `soruKarari`nda (saf).
 *
 * Resmi hesap ve baslik yoksa olusturuluyor (ilk calisma). Resmi hesabin
 * parolasi / `account` satiri YOK: kimse onunla giris yapamaz.
 */
export async function gununSorusunuYaz(simdi = new Date()): Promise<SoruSonucu> {
  await db
    .insert(user)
    .values({
      id: RESMI_KULLANICI_KIMLIK,
      name: RESMI_GORUNEN_AD,
      email: "resmi@kullanici-adi.invalid",
      emailVerified: true,
      username: RESMI_KULLANICI_ADI,
      displayUsername: RESMI_GORUNEN_AD,
      role: "user",
      banned: false,
      createdAt: simdi,
      updatedAt: simdi,
    })
    .onConflictDoNothing();
  await db
    .insert(kullaniciProfil)
    .values({ kullaniciKimlik: RESMI_KULLANICI_KIMLIK })
    .onConflictDoNothing();

  const [son] = await db
    .select({ tarih: gonderi.olusturmaTarihi })
    .from(gonderi)
    .where(and(eq(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK), isNull(gonderi.ustGonderiKimlik)))
    .orderBy(desc(gonderi.olusturmaTarihi))
    .limit(1);

  /**
   * Son sorudan beri akisa dusen hikayeler — akisin gosterdigiyle AYNI
   * gorunurluk: resmi olmayan, silinmemis, gizlenmemis ana hikaye, basligi
   * silinmemis. Ornek hikayeler de sayiliyor: kapinin olctugu sey akista
   * ne goruldugu (45.3).
   */
  let yeniHikaye = 0;
  if (son) {
    const [sayim] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(gonderi)
      .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
      .where(
        and(
          isNull(gonderi.ustGonderiKimlik),
          isNull(gonderi.silinmeTarihi),
          isNull(gonderi.gizlenmeTarihi),
          isNull(baslik.silinmeTarihi),
          ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),
          gt(gonderi.olusturmaTarihi, son.tarih),
        ),
      );
    yeniHikaye = sayim?.n ?? 0;
  }

  const karar = soruKarari(son?.tarih ?? null, yeniHikaye, simdi);
  if (karar.durum !== "yaz") return karar;

  await db
    .insert(baslik)
    .values({
      metin: GUNUN_SORUSU_BASLIK,
      slug: GUNUN_SORUSU_SLUG,
      acanKullaniciKimlik: RESMI_KULLANICI_KIMLIK,
      gonderiSayisi: 0,
      sonHareketTarihi: simdi,
    })
    .onConflictDoNothing();
  const [soruBasligi] = await db
    .select({ kimlik: baslik.kimlik })
    .from(baslik)
    .where(eq(baslik.slug, GUNUN_SORUSU_SLUG))
    .limit(1);

  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(gonderi)
    .where(and(eq(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK), isNull(gonderi.ustGonderiKimlik)));
  const soru = siradakiSoru(n);

  // Birkac yazma, aralarinda karar yok -> batch (CLAUDE.md surucu tablosu).
  await db.batch([
    db.insert(gonderi).values({
      baslikKimlik: soruBasligi!.kimlik,
      yazarKimlik: RESMI_KULLANICI_KIMLIK,
      anonimMi: false,
      tekCumle: soru,
      govde: soru,
      geriAlmaBitis: simdi,
      olusturmaTarihi: simdi,
    }),
    db
      .update(baslik)
      .set({
        gonderiSayisi: sql`(select count(*)::int from ${gonderi} where ${gonderi.baslikKimlik} = ${soruBasligi!.kimlik} and ${gonderi.ustGonderiKimlik} is null and ${gonderi.silinmeTarihi} is null)`,
        sonHareketTarihi: simdi,
      })
      .where(eq(baslik.kimlik, soruBasligi!.kimlik)),
  ]);

  return { durum: "yazildi", soru };
}
