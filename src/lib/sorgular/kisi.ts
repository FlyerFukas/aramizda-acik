import "server-only";

import { and, desc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";

import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { db } from "@/lib/db";
import { baslik, gonderi, kisiTakip, user } from "@/lib/db/schema";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { slugYolu } from "@/lib/slug";

/**
 * Kisi sayfasi sorgulari (KARARLAR.md 37).
 *
 * ── ⚠️ BU DOSYANIN TEK KURALI ────────────────────────────────────────────
 * ANONIM YAZILAN HICBIR SEY BURADAN CIKMAZ. Ne hikaye, ne yanit, ne de
 * "+3 anonim gonderi" gibi bir SAYI — sayinin kendisi de bir sizintidir:
 * "bu kisinin 3 anonim yazisi var" bilgisi, ayni gunlerdeki anonim
 * hikayelerle eslestirilebilir.
 *
 * HANDOFF §4.2 bunu zaten yasadi: "anonim icerikten yapilan bir islem,
 * listelendiginde kimligi sizdirir." Kural `tests/birim/kisi-anonimlik.test.ts`
 * ile kilitli.
 *
 * ⚠️ HICBIR SAYI YOK (9.6): takipci, takip edilen, gonderi sayisi — hicbiri
 * sorgulanmiyor. Sayi hesaplanmazsa yanlislikla gosterilemez.
 */

/** Kullanici adi bicimi — kayit formundakiyle ayni (KayitFormu `sema`). */
const KULLANICI_ADI = /^[a-zA-Z0-9_.]{3,24}$/;

export type KisiOzeti = {
  kimlik: string;
  /** Gorunur ad — kullanicinin yazdigi buyuk/kucuk harfle. */
  ad: string;
  katilmaTarihi: Date;
  /** Izleyen bu kisiyi takip ediyor mu. Oturumsuzda her zaman false. */
  takipEdiyorMu: boolean;
  /** Izleyenin kendi sayfasi mi — takip dugmesi yerine aciklama gosterilir. */
  benimMi: boolean;
  /** 46.4: adin yaninda baykus, acik onayla. */
  baykus: boolean;
  /** 71: acik onayli ad isareti (anahtar). */
  adIsareti: string | null;
  /** 47.3 */
  vip: boolean;
};

/**
 * Kullanici adindan kisiyi bulur.
 *
 * `null` doner — ve sayfa 404 verir — su durumlarda:
 *   - boyle bir kullanici yok ya da ad bicimsiz
 *   - hesap yasakli (`banned`)
 *   - ENGELLEME: izleyen onu engellemis/sessize almis ya da o izleyeni
 *     engellemis. ⚠️ "Bu kisi seni engelledi" demiyoruz; sayfa YOK. Engelin
 *     varligini soylemek de bir bilgi sizintisi.
 */
export async function kisiBul(
  izleyenKimlik: string | null,
  kullaniciAdi: string,
): Promise<KisiOzeti | null> {
  if (!KULLANICI_ADI.test(kullaniciAdi)) return null;

  const [satir] = await db
    .select({
      kimlik: user.id,
      ad: user.displayUsername,
      kullaniciAdi: user.username,
      katilmaTarihi: user.createdAt,
      baykus: yazarBaykusSutunu,
      adIsareti: yazarAdIsaretiSutunu,
      vip: yazarVipSutunu,
      takipEdiyorMu: izleyenKimlik
        ? sql<boolean>`exists (
            select 1 from ${kisiTakip}
            where ${kisiTakip.takipEdenKimlik} = ${izleyenKimlik}
              and ${kisiTakip.takipEdilenKimlik} = ${user.id}
          )`
        : sql<boolean>`false`,
    })
    .from(user)
    .where(
      and(
        // Eklenti kullanici adini kucuk harfle sakliyor; URL'deki bicim fark etmez.
        eq(user.username, kullaniciAdi.toLowerCase()),
        or(isNull(user.banned), eq(user.banned, false)),
        engellemeDisi(izleyenKimlik, user.id),
      ),
    )
    .limit(1);

  if (!satir) return null;

  return {
    kimlik: satir.kimlik,
    ad: satir.ad ?? satir.kullaniciAdi ?? kullaniciAdi,
    katilmaTarihi: satir.katilmaTarihi,
    takipEdiyorMu: Boolean(satir.takipEdiyorMu),
    benimMi: izleyenKimlik === satir.kimlik,
    baykus: Boolean(satir.baykus),
    adIsareti: satir.adIsareti ?? null,
    vip: Boolean(satir.vip),
  };
}

export type KisininYaniti = {
  kimlik: string;
  govde: string;
  olusturmaTarihi: Date;
  baslikMetni: string;
  baslikYolu: string;
};

/**
 * Kisinin ADIYLA yazdigi yanitlar.
 *
 * Furkan'in gerekcesi tam burada: "iyi seyler yazanlari takip etmek." Iyi
 * seyler cogunlukla YANITLARDA — destekleyici bir yanit yazani bulup ona
 * donebilmek.
 *
 * ⚠️ UST HIKAYENIN METNI GOSTERILMIYOR, yalnizca basligi. Ust hikaye anonim
 * olabilir; onun metnini baska birinin profiline tasimak, o anonim hikayeyi
 * kendi baglamindan koparip ikinci bir yerde yayinlamak olurdu. Baslik
 * baglantisi yeterli: okumak isteyen gider, orada tum baglamiyla okur.
 */
export async function kisininYanitlari(
  izleyenKimlik: string | null,
  sahipKimlik: string,
  limit = 20,
): Promise<KisininYaniti[]> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      govde: gonderi.govde,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        eq(gonderi.yazarKimlik, sahipKimlik),
        isNotNull(gonderi.ustGonderiKimlik),
        // ⚠️ ANONIM YANIT KISI SAYFASINDA ASLA (37.1).
        eq(gonderi.anonimMi, false),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),
        engellemeDisi(izleyenKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(desc(gonderi.olusturmaTarihi))
    .limit(limit);

  return satirlar
    .filter((s) => (s.govde ?? "").trim() !== "")
    .map((s) => ({
      kimlik: s.kimlik,
      govde: s.govde ?? "",
      olusturmaTarihi: s.olusturmaTarihi,
      baslikMetni: s.baslikMetni,
      baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
    }));
}

export type TakipEdilen = { ad: string; kullaniciAdi: string };

/**
 * Izleyenin takip ettigi kisiler — YALNIZCA KENDISI GORUR (37.2).
 *
 * Siralama takip tarihine gore, en yeni ustte. Populerlik ya da etkilesim
 * sirasi YOK (9.3).
 */
export async function takipEdilenler(izleyenKimlik: string): Promise<TakipEdilen[]> {
  const satirlar = await db
    .select({ ad: user.displayUsername, kullaniciAdi: user.username })
    .from(kisiTakip)
    .innerJoin(user, eq(user.id, kisiTakip.takipEdilenKimlik))
    .where(
      and(
        eq(kisiTakip.takipEdenKimlik, izleyenKimlik),
        or(isNull(user.banned), eq(user.banned, false)),
        engellemeDisi(izleyenKimlik, user.id),
      ),
    )
    .orderBy(desc(kisiTakip.olusturmaTarihi));

  return satirlar
    .filter((s): s is { ad: string | null; kullaniciAdi: string } => Boolean(s.kullaniciAdi))
    .map((s) => ({ ad: s.ad ?? s.kullaniciAdi, kullaniciAdi: s.kullaniciAdi }));
}
