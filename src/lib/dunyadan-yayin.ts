import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";

import { dunyadanGovdesi, type DunyadanTaslak } from "@/icerik/dunyadan";
import { db, dbIslem } from "@/lib/db";
import { baslik, gonderi, kullaniciProfil, user } from "@/lib/db/schema";
import {
  araligiCoz,
  DUNYADAN_ARALIK_ANAHTARI,
  DUNYADAN_DURDUR_ANAHTARI,
  DUNYADAN_KILIT_ANAHTARI,
  DUNYADAN_KILIT_SANIYE,
  dunyadanAcikMi,
  dunyadanKarari,
} from "@/lib/dunyadan";
import { redisBaglantisi } from "@/lib/hiz-siniri";
import { DUNYADAN_KIMLIK, DUNYADAN_KULLANICI_ADI } from "@/lib/ornek";
import { slugYap } from "@/lib/slug";

/**
 * "DUNYADAN" YAYINCISI (KARARLAR.md 52).
 *
 * Vercel Hobby cron'u gunde bir calisiyor; 10 dakikalik aralik icin ana
 * sayfa istegi `after()` ile bunu cagiriyor. Ziyaretci yoksa yayin da yok:
 * kimse okumuyorken yazi birikmesin.
 *
 * ⚠️ OTOMATIK ETKILESIM YOK (52, Furkan karari 7). Bu dosya yalnizca bir
 * baslik ve bir kok gonderi yaziyor; "ben de", yanit, oy ya da sayac
 * sisirme kodu YOK ve olmayacak (`tests/birim/dunyadan.test.ts` kilitliyor).
 *
 * ⚠️ BASLIK SAYACINA DOKUNMUYOR. "Bunu yasayan N kisi" gercek hikayeleri
 * sayiyor; Dunyadan hikayesi sayilmiyor (`eylemler/gonderi.ts` yeniden
 * hesabi da bu hesabi disarida birakiyor). Yeni acilan baslik bu yuzden
 * 0'da kaliyor ve Kesfet dizinine, site haritasina girmiyor; gercek biri
 * yazinca giriyor. Var olan bir basligin `son_hareket_tarihi` de
 * ilerletilmiyor: ice aktarilan yazi bir basligi "hareketli" gostermesin.
 *
 * Kilit: `SET NX EX 300`. Kilit tutuldugu surece baska istek veritabanina
 * hic gitmiyor. Karar "erken" ise kilidin suresi bir sonraki yayin anina
 * kadar uzatiliyor; yayindan sonra aralik kadar (varsayilan 40 dakika). Yani veritabani her istekte
 * degil, yayin araliginda bir kez soruluyor.
 */
export async function dunyadanYayinla(simdi = new Date()): Promise<string> {
  if (!dunyadanAcikMi(process.env)) return "kapali";
  const redis = redisBaglantisi();
  if (!redis) return "redis-yok";
  if (await redis.get(DUNYADAN_DURDUR_ANAHTARI)) return "durduruldu";
  // Aralik dagitimsiz ayarlanabiliyor (52.8): `pnpm dunyadan aralik <dk>`.
  const aralikDakika = araligiCoz(await redis.get(DUNYADAN_ARALIK_ANAHTARI));

  const kilit = await redis.set(DUNYADAN_KILIT_ANAHTARI, "1", {
    nx: true,
    ex: DUNYADAN_KILIT_SANIYE,
  });
  if (kilit !== "OK") return "kilitli";

  try {
    // Silinenler DAHIL: sira kaymasin, kaldirilan yeniden gelmesin.
    const [durum] = await db
      .select({
        yayinlanan: sql<number>`count(*)::int`,
        son: sql<string | null>`max(${gonderi.olusturmaTarihi})`,
      })
      .from(gonderi)
      .where(and(eq(gonderi.yazarKimlik, DUNYADAN_KIMLIK), isNull(gonderi.ustGonderiKimlik)));

    const karar = dunyadanKarari(
      durum?.yayinlanan ?? 0,
      durum?.son ? new Date(durum.son) : null,
      simdi,
      aralikDakika,
    );

    if (karar.durum === "bitti") {
      // Liste bitti: alti saat veritabanina hic sorma.
      await redis.expire(DUNYADAN_KILIT_ANAHTARI, 6 * 60 * 60);
      return "bitti";
    }
    if (karar.durum === "erken") {
      await redis.expire(DUNYADAN_KILIT_ANAHTARI, Math.max(1, karar.kalanSaniye));
      return "erken";
    }

    await hesabiHazirla(simdi);
    await yaz(karar.taslak, simdi);
    await redis.expire(DUNYADAN_KILIT_ANAHTARI, aralikDakika * 60);
    return "yayinlandi";
  } catch (hata) {
    /**
     * Kilit SILINMIYOR: kalici bir hata (ornegin kisit ihlali) her ana sayfa
     * isteginde yeniden denenip gunlugu doldurmasin. Kilit 5 dakikada
     * kendiliginden dusuyor, sonra bir kez daha deneniyor.
     */
    console.error("[dunyadan] yayin basarisiz:", hata);
    return "hata";
  }
}

/** Sistem hesabi yoksa olusturur (`gunun-sorusu.ts` ile ayni desen). */
async function hesabiHazirla(simdi: Date) {
  await db
    .insert(user)
    .values({
      id: DUNYADAN_KIMLIK,
      name: DUNYADAN_KULLANICI_ADI,
      email: `${DUNYADAN_KULLANICI_ADI}@kullanici-adi.invalid`,
      emailVerified: true,
      username: DUNYADAN_KULLANICI_ADI,
      displayUsername: DUNYADAN_KULLANICI_ADI,
      role: "user",
      banned: false,
      createdAt: simdi,
      updatedAt: simdi,
    })
    .onConflictDoNothing();
  await db
    .insert(kullaniciProfil)
    .values({ kullaniciKimlik: DUNYADAN_KIMLIK })
    .onConflictDoNothing();
}

/**
 * Basligi bul ya da ac, sonra gonderiyi yaz: TEK ISLEMDE (CLAUDE.md surucu
 * tablosu: oku -> karar ver -> yaz). Slug mantigi kullanicinin baslik
 * actigi eylemle ayni (`eylemler/gonderi.ts`): ayni sluga dusen var olan
 * basliga yaziliyor, yoksa yaris korumali aciliyor.
 */
async function yaz(taslak: DunyadanTaslak, simdi: Date) {
  const [anaDuygu, ...ekDuygular] = taslak.duygular;
  const slug = slugYap(taslak.baslik);

  await dbIslem.transaction(async (tx) => {
    const bul = async () =>
      (
        await tx
          .select({ kimlik: baslik.kimlik })
          .from(baslik)
          .where(and(eq(baslik.slug, slug), isNull(baslik.silinmeTarihi)))
          .limit(1)
      )[0];

    let hedef = await bul();
    if (!hedef) {
      const [yeni] = await tx
        .insert(baslik)
        .values({
          metin: taslak.baslik,
          slug,
          acanKullaniciKimlik: DUNYADAN_KIMLIK,
          gonderiSayisi: 0,
          konu: taslak.konu,
          sonHareketTarihi: simdi,
        })
        .onConflictDoNothing({ target: baslik.slug })
        .returning({ kimlik: baslik.kimlik });
      hedef = yeni ?? (await bul());
    }
    if (!hedef) throw new Error(`baslik acilamadi: ${taslak.no}`);

    await tx.insert(gonderi).values({
      baslikKimlik: hedef.kimlik,
      yazarKimlik: DUNYADAN_KIMLIK,
      // Karar 1: kartta yazar adi yok.
      anonimMi: true,
      duyguEtiketi: anaDuygu ?? null,
      ekDuygular: ekDuygular.filter((d) => d !== anaDuygu),
      tekCumle: taslak.tekCumle,
      govde: dunyadanGovdesi(taslak),
      geriAlmaBitis: simdi,
      olusturmaTarihi: simdi,
    });
  });
}
