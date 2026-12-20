import "server-only";

import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";

import { MISAFIR_ONEKI } from "@/lib/auth/misafir-imza";
import { db } from "@/lib/db";
import { baslik, geriBildirim, gonderi, moderasyonKaydi, sikayet, user } from "@/lib/db/schema";
import { slugYolu } from "@/lib/slug";
import { OTOMATIK_GIZLEME } from "@/lib/yapilandirma";

/**
 * Moderasyon paneli sorgulari — KARARLAR.md Bolum 2, Katman 3-4.
 *
 * ⚠️ BU DOSYA ANONIMLIK MASKESINI KALDIRAN TEK YER.
 * KARARLAR.md 9.4: "Anonimlik bir GORUNTULEME kararidir, veri silme karari
 * degil. Moderator panelinde gercek kimlik gorunur."
 *
 * Bu yuzden buradaki fonksiyonlar KULLANICI YUZEYINDEN CAGRILMAZ. Kuyruk
 * sorgusu (`sorgular/kuyruk.ts`) ayni yuklemi paylasabilirdi ama PROJEKSIYONU
 * asla paylasmiyor — ayni SELECT'i iki yuzeyin kullanmasi, gercek kullanici
 * adini kullanici ekranina sizdirabilecek tek mekanizma olurdu.
 *
 * Cagiran sayfa yetkiyi AYRICA kontrol ediyor; burada oturum okunmuyor.
 */

export type SikayetOzeti = {
  gonderiKimlik: string;
  /** ⚠️ GERCEK kullanici adi — anonim gonderide bile. Yalnizca bu panelde. */
  yazarAdi: string | null;
  yazarKimlik: string;
  anonimMi: boolean;
  yanitMi: boolean;
  metin: string;
  baslikMetni: string | null;
  baslikYolu: string | null;
  gizliMi: boolean;
  /** Farkli kullanici sayisi — `sikayet_essiz` indeksi tekrari engelliyor. */
  sikayetSayisi: number;
  /** Bu icerik turunun otomatik gizleme esigi; panelde "3/5" gibi gosteriliyor. */
  esik: number;
  sebepler: string[];
  ilkSikayetTarihi: Date;
};

/**
 * Bekleyen sikayet kuyrugu — otomatik gizlenmisler EN USTTE.
 *
 * Siralama gerekcesi: otomatik gizlenmis icerik su an KULLANICIDAN SAKLI ve
 * yazarina "gonderin gizlendi" bildirimi gitti. O kisi cevap bekliyor.
 * Henuz esigi gecmemis sikayetler bekleyebilir.
 */
export async function bekleyenSikayetler(sinir = 50): Promise<SikayetOzeti[]> {
  const satirlar = await db
    .select({
      gonderiKimlik: sikayet.gonderiKimlik,
      sikayetSayisi: sql<number>`count(*)::int`,
      ilkSikayetTarihi: sql<Date>`min(${sikayet.olusturmaTarihi})`,
      sebepler: sql<string[]>`array_agg(distinct ${sikayet.sebep}::text)`,
      yazarKimlik: gonderi.yazarKimlik,
      anonimMi: gonderi.anonimMi,
      ustGonderiKimlik: gonderi.ustGonderiKimlik,
      tekCumle: gonderi.tekCumle,
      govde: gonderi.govde,
      gizlenmeTarihi: gonderi.gizlenmeTarihi,
      yazarAdi: user.displayUsername,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
    })
    .from(sikayet)
    .innerJoin(gonderi, eq(gonderi.kimlik, sikayet.gonderiKimlik))
    .leftJoin(user, eq(user.id, gonderi.yazarKimlik))
    .leftJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(eq(sikayet.durum, "beklemede"))
    .groupBy(
      sikayet.gonderiKimlik,
      gonderi.yazarKimlik,
      gonderi.anonimMi,
      gonderi.ustGonderiKimlik,
      gonderi.tekCumle,
      gonderi.govde,
      gonderi.gizlenmeTarihi,
      user.displayUsername,
      baslik.kimlik,
      baslik.metin,
    )
    // Gizlenmisler once: yazarlari bildirim aldi ve cevap bekliyor.
    .orderBy(desc(sql`(${gonderi.gizlenmeTarihi} is not null)`), desc(sql`count(*)`))
    .limit(sinir);

  return satirlar.map((s) => {
    const yanitMi = s.ustGonderiKimlik !== null;
    return {
      gonderiKimlik: s.gonderiKimlik,
      // ⚠️ Anonimlik maskesi BURADA kaldiriliyor (9.4) — yalnizca bu panelde.
      yazarAdi: s.yazarAdi,
      yazarKimlik: s.yazarKimlik,
      anonimMi: s.anonimMi,
      yanitMi,
      metin: (s.govde ?? s.tekCumle ?? "").slice(0, 400),
      baslikMetni: s.baslikMetni,
      baslikYolu: s.baslikKimlik && s.baslikMetni ? slugYolu(s.baslikMetni, s.baslikKimlik) : null,
      gizliMi: s.gizlenmeTarihi !== null,
      sikayetSayisi: s.sikayetSayisi,
      esik: yanitMi ? OTOMATIK_GIZLEME.yanitSikayetEsigi : OTOMATIK_GIZLEME.hikayeSikayetEsigi,
      sebepler: s.sebepler ?? [],
      ilkSikayetTarihi: new Date(s.ilkSikayetTarihi),
    };
  });
}

export type ModerasyonKaydiOzeti = {
  kimlik: string;
  moderatorAdi: string | null;
  islem: string;
  hedefTur: string;
  hedefKimlik: string;
  gerekce: string | null;
  olusturmaTarihi: Date;
};

/**
 * Son moderasyon islemleri — denetim izi (Katman 4).
 *
 * Panelde gorunur olmasi bilincli: yetki kullaniminin kendisi de gozetim
 * altinda. `moderator_kimlik` NULL olan satirlar OTOMATIK eslemeler.
 */
export async function sonModerasyonKayitlari(sinir = 30): Promise<ModerasyonKaydiOzeti[]> {
  const satirlar = await db
    .select({
      kimlik: moderasyonKaydi.kimlik,
      moderatorAdi: user.displayUsername,
      islem: moderasyonKaydi.islem,
      hedefTur: moderasyonKaydi.hedefTur,
      hedefKimlik: moderasyonKaydi.hedefKimlik,
      gerekce: moderasyonKaydi.gerekce,
      olusturmaTarihi: moderasyonKaydi.olusturmaTarihi,
    })
    .from(moderasyonKaydi)
    .leftJoin(user, eq(user.id, moderasyonKaydi.moderatorKimlik))
    .orderBy(desc(moderasyonKaydi.olusturmaTarihi))
    .limit(sinir);

  return satirlar;
}

/** Panel ozeti — bekleyen ve otomatik gizlenmis sayilari. */
export async function moderasyonOzeti(): Promise<{ bekleyen: number; gizli: number }> {
  const [bekleyen] = await db
    .select({ sayi: sql<number>`count(distinct ${sikayet.gonderiKimlik})::int` })
    .from(sikayet)
    .where(eq(sikayet.durum, "beklemede"));

  const [gizli] = await db
    .select({ sayi: sql<number>`count(*)::int` })
    .from(gonderi)
    .where(and(isNotNull(gonderi.gizlenmeTarihi), isNull(gonderi.silinmeTarihi)));

  return { bekleyen: bekleyen?.sayi ?? 0, gizli: gizli?.sayi ?? 0 };
}

/** "Bize yaz" ile gelen ozel geri bildirimler (KARARLAR.md 14.2 · C2). */
export type GeriBildirimOzeti = {
  kimlik: string;
  govde: string;
  /** Hesap silinmisse `null` — kayit kaliyor, kimlik gidiyor. */
  yazarAdi: string | null;
  /** Uye olmadan yazildi (46.10). */
  misafirMi: boolean;
  okunduMu: boolean;
  olusturmaTarihi: Date;
};

/**
 * Moderator panelindeki geri bildirim listesi.
 *
 * ⚠️ BU LISTE OLMADAN "BIZE YAZ" BIR KUYUYA KONUSMAK OLURDU.
 * Kullaniciya "yalnizca moderatorler okur" diyoruz; okunacak bir yer yoksa
 * o cumle yalan olur. Ozellik yalnizca yazma tarafiyla bitmiyor.
 *
 * ⚠️ ANONIMLIK MASKESI BURADA GECERLI DEGIL ve bu bilincli: geri bildirim
 * bir GONDERI degil, dogrudan moderatore yazilmis bir mesaj. Kullanici
 * yazarken kime yazdigini biliyor ("yalnizca moderatorler okur") — gonderi
 * anonimligiyle karistirilmamali.
 *
 * ⚠️ OKUNMAMISLAR ONCE, sonra yeniden eskiye. Okunmus olanlar da duruyor:
 * silinmeleri, ogrenilen seyin kaybolmasi demek olurdu.
 */
export async function geriBildirimler(sinir = 50): Promise<GeriBildirimOzeti[]> {
  const satirlar = await db
    .select({
      kimlik: geriBildirim.kimlik,
      govde: geriBildirim.govde,
      yazarAdi: user.username,
      // 46.10: uye olmayan kutudan yazdiysa "hesabi silinmis" degil "misafir".
      misafirMi: sql<boolean>`starts_with(${geriBildirim.yazarKimlik}, ${MISAFIR_ONEKI})`,
      okunduMu: geriBildirim.okunduMu,
      olusturmaTarihi: geriBildirim.olusturmaTarihi,
    })
    .from(geriBildirim)
    .leftJoin(user, eq(user.id, geriBildirim.yazarKimlik))
    .orderBy(asc(geriBildirim.okunduMu), desc(geriBildirim.olusturmaTarihi))
    .limit(sinir);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    govde: s.govde,
    yazarAdi: s.yazarAdi,
    misafirMi: Boolean(s.misafirMi),
    okunduMu: s.okunduMu,
    olusturmaTarihi: s.olusturmaTarihi,
  }));
}

/**
 * TANINABILIR KUNYE (KARARLAR.md 67.5 · 68) — kimlik sizdirma riski olan yazilar.
 *
 * Kucuk bir baslikta yer + yil, ustune rumuz ya da sure, yazani taniyan
 * birine yetebilir. Bu bir IHLAL degil (alanlar istege bagli ve listeden),
 * bu yuzden sikayet kuyruguna girmiyor; moderatorun bakmasi icin ayri bir
 * liste. Son 30 gun, gizlenmis ve silinmis olanlar haric.
 */
export type TaninabilirKunye = {
  gonderiKimlik: string;
  baslikMetni: string | null;
  baslikYolu: string | null;
  metin: string;
  rumuz: string | null;
  kunyeSure: string | null;
  kunyeYer: string | null;
  kunyeYil: number | null;
  kunyeDeneme: string | null;
  olusturmaTarihi: Date;
};

export async function taninabilirKunyeler(sinir = 20): Promise<TaninabilirKunye[]> {
  const satirlar = await db
    .select({
      gonderiKimlik: gonderi.kimlik,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
      tekCumle: gonderi.tekCumle,
      govde: gonderi.govde,
      rumuz: gonderi.rumuz,
      kunyeSure: gonderi.kunyeSure,
      kunyeYer: gonderi.kunyeYer,
      kunyeYil: gonderi.kunyeYil,
      kunyeDeneme: gonderi.kunyeDeneme,
      olusturmaTarihi: gonderi.olusturmaTarihi,
    })
    .from(gonderi)
    .leftJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNotNull(gonderi.kunyeYer),
        isNotNull(gonderi.kunyeYil),
        sql`(${gonderi.rumuz} is not null or ${gonderi.kunyeSure} is not null or ${gonderi.kunyeDeneme} is not null)`,
        sql`${gonderi.olusturmaTarihi} > now() - interval '30 days'`,
      ),
    )
    .orderBy(desc(gonderi.olusturmaTarihi))
    .limit(sinir);

  return satirlar.map((s) => ({
    gonderiKimlik: s.gonderiKimlik,
    baslikMetni: s.baslikMetni,
    baslikYolu: s.baslikKimlik && s.baslikMetni ? slugYolu(s.baslikMetni, s.baslikKimlik) : null,
    metin: (s.govde ?? s.tekCumle ?? "").slice(0, 200),
    rumuz: s.rumuz,
    kunyeSure: s.kunyeSure,
    kunyeYer: s.kunyeYer,
    kunyeYil: s.kunyeYil,
    kunyeDeneme: s.kunyeDeneme,
    olusturmaTarihi: s.olusturmaTarihi,
  }));
}
