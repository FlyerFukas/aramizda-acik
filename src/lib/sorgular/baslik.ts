import "server-only";

import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";

import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { db } from "@/lib/db";
import {
  baslik,
  baslikTakip,
  bende,
  bendeOlmadi,
  gonderi,
  iyiGeldi,
  kullaniciProfil,
  user,
  yanitOyu,
} from "@/lib/db/schema";
import { baslikKaniti, bendeKaniti } from "@/lib/kanit";
import { yanitDurumu, yanitSiraAgirligi, type YanitDurumu } from "@/lib/yanit-durumu";
import { slugYap, slugYolu, yoldanKimlik } from "@/lib/slug";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { AKIS, ARAMA, KANIT, type Konu } from "@/lib/yapilandirma";
import { dunyadanMi, ornekMi } from "@/lib/ornek";
import { GUNUN_SORUSU_SLUG, resmiMi } from "@/lib/resmi";

/**
 * Baslik sayfasi sorgulari (KANCA-DONGUSU.md 5.2).
 *
 * Baslik bu urunun SOSYAL KANIT BIRIMI: "Mulakattan elendim" basligi, altinda
 * 212 hikaye ile kanitin kendisidir.
 */

export type BaslikDetay = {
  kimlik: string;
  metin: string;
  /** Esik altindaysa null — az sayi karsi-kanit uretir (KARARLAR.md 11.2). */
  yasayanSayisi: number | null;
  /**
   * Benzer hikayeleri bulmak icin (KARARLAR.md 38.3). Konu yoksa (32 oncesi
   * ya da secilmemis) `slug` uzerinden trigram yedegine dusuluyor.
   */
  konu: Konu | null;
  slug: string;
};

export type YanitOzeti = {
  kimlik: string;
  yazarAdi: string | null;
  /**
   * Profil baglantisi icin KANONIK kullanici adi (KARARLAR.md 37.5).
   *
   * `yazarAdi` gorunur ad (displayUsername); URL'de kullanilamaz — tohum
   * verisinde "mert.y" gorunur, kullanici adi "tohum_merty"ydi ve baglanti
   * 404 veriyordu. ⚠️ Anonim gonderide `yazarAdi` gibi NULL.
   */
  yazarKullaniciAdi: string | null;
  /** Adin yaninda baykus (46.4): acik onayla, anonimde her zaman `false`. */
  yazarBaykus: boolean;
  /** 71: acik onayli ad isareti (anahtar); anonimde null. */
  yazarAdIsareti: string | null;
  /** 47.3: adiyla baskalarina 10 yanit ya da 10 baslik; anonimde `false`. */
  yazarVip: boolean;
  /** Yanitta ZORUNLU DEGIL — asil sey soylenen soz. */
  duyguEtiketi: string | null;
  govde: string;
  bendeSayisi: number | null;
  bendeHamSayi: number;
  bendeIsaretliMi: boolean;
  /**
   * "Yanitin iyi geldi" isareti verilmis mi (KARARLAR.md 9.2).
   *
   * Isareti yalnizca hikaye sahibi verebiliyor, yani bu alan yalnizca ona
   * anlamli. SAYI YOK — bir yanit en fazla bir isaret alabilir; gorunur bir
   * skor yanitlar arasinda yarisma uretirdi (9.6).
   */
  iyiGeldiIsaretliMi: boolean;
  /** Yaniti bu isteği yapan kisi mi yazdi — kendi yanitina isaret verilemiyor. */
  benimMi: boolean;
  /** Tohum icerigi mi — kartta "ornek" etiketi (KARARLAR.md 42, `lib/ornek.ts`). */
  ornekMi: boolean;
  /**
   * CIFT EKSEN OYUNDAN TURETILMIS DURUM (KARARLAR.md 18.3).
   *
   * ⚠️ HAM SAYAC BILEREK YOK. `olumlu_oy_sayisi` / `olumsuz_oy_sayisi` bu
   * tipte gecmiyor ve istemciye HIC ulasmiyor: sayi gorunur oldugu an skor
   * olur, skor siralama davetidir, siralama da 9.6'nin yasakladigi yarismayi
   * uretir. Ayrica "-3" gibi kucuk bir sayi 11.2'yi cigner.
   */
  durum: YanitDurumu;
  /** Bu kullanicinin kendi oyu — dugmenin secili halini gostermek icin. */
  oyum: 1 | -1 | null;
  olusturmaTarihi: Date;
};

export type HikayeOzeti = {
  kimlik: string;
  /** Anonimse null — anonimlik bir GORUNTULEME karari (KARARLAR.md 9.4). */
  yazarAdi: string | null;
  /**
   * Profil baglantisi icin KANONIK kullanici adi (KARARLAR.md 37.5).
   *
   * `yazarAdi` gorunur ad (displayUsername); URL'de kullanilamaz — tohum
   * verisinde "mert.y" gorunur, kullanici adi "tohum_merty"ydi ve baglanti
   * 404 veriyordu. ⚠️ Anonim gonderide `yazarAdi` gibi NULL.
   */
  yazarKullaniciAdi: string | null;
  /** Adin yaninda baykus (46.4): acik onayla, anonimde her zaman `false`. */
  yazarBaykus: boolean;
  /** 71: acik onayli ad isareti (anahtar); anonimde null. */
  yazarAdIsareti: string | null;
  /** 47.3: adiyla baskalarina 10 yanit ya da 10 baslik; anonimde `false`. */
  yazarVip: boolean;
  duyguEtiketi: string | null;
  /** 47.4: ilk duygudan sonra secilenler (en fazla iki). */
  ekDuygular: string[];
  tekCumle: string | null;
  govde: string | null;
  /** Rumuz (67.1): anonim yazida imza; yoksa "anonim". Adiyla yazilanda hep null. */
  rumuz: string | null;
  /** Kunye (67.2): sabit listeden; uclu de istege bagli. */
  kunyeSure: string | null;
  kunyeYer: string | null;
  kunyeYil: number | null;
  kunyeDeneme: string | null;
  /** Esik altindaysa null. */
  bendeSayisi: number | null;
  /** Ham sayac — dugme iyimser guncelleme yaparken esigi kendisi hesapliyor. */
  bendeHamSayi: number;
  /** Bu isteği yapan kullanici isaretlemis mi. */
  bendeIsaretliMi: boolean;

  /**
   * "Bende olmadi" — karsi kutup (KARARLAR.md 19).
   *
   * Ham sayac VE isaret, "ben de" ile tam simetrik geliyor. Oran/net skor
   * HESAPLANMIYOR: iki sayi birbirinden bagimsiz, karsilastirilmiyor.
   */
  bendeOlmadiHamSayi: number;
  bendeOlmadiIsaretliMi: boolean;

  yanitSayisi: number;
  yanitlar: YanitOzeti[];
  yanitBekliyorMu: boolean;
  /**
   * Hikayeyi bu isteği yapan kisi mi yazdi.
   *
   * "Yanitin iyi geldi" dugmesi yalnizca ona gosteriliyor — baskasinin
   * hikayesindeki yanitlar icin bu isaret anlamsiz (KARARLAR.md 9.2).
   */
  benimMi: boolean;
  /** Tohum icerigi mi — kartta "ornek" etiketi (KARARLAR.md 42, `lib/ornek.ts`). */
  ornekMi: boolean;
  /**
   * "Dunyadan" uyarlamasi mi (KARARLAR.md 52). Dogruysa `ornekMi` de dogru;
   * kart "ornek" yerine "dunyadan" etiketi ciziyor.
   */
  dunyadanMi: boolean;
  /** Resmi "gunun sorusu" mu — "ben de" yok, "resmi" etiketi (42.2, `lib/resmi.ts`). */
  resmiMi: boolean;
  olusturmaTarihi: Date;
};

/** Slug yolundan baslik getirir. Yol bicimi: "metin--kimlik". */
export async function baslikGetir(slugYolu: string): Promise<BaslikDetay | null> {
  const kimlik = yoldanKimlik(slugYolu);

  // Kimlik UUID degilse sorguya hic gitme — gecersiz UUID Postgres'te hata firlatir.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(kimlik)) {
    return null;
  }

  const [satir] = await db
    .select({
      kimlik: baslik.kimlik,
      metin: baslik.metin,
      gonderiSayisi: baslik.gonderiSayisi,
      konu: baslik.konu,
      slug: baslik.slug,
    })
    .from(baslik)
    .where(and(eq(baslik.kimlik, kimlik), isNull(baslik.silinmeTarihi)))
    .limit(1);

  if (!satir) return null;

  return {
    kimlik: satir.kimlik,
    metin: satir.metin,
    // Bir soru "bunu yasayan N kisi" degildir (42.2).
    yasayanSayisi: satir.slug === GUNUN_SORUSU_SLUG ? null : baslikKaniti(satir.gonderiSayisi),
    konu: satir.konu,
    slug: satir.slug,
  };
}

/**
 * Kullanici bu basligi takip ediyor mu (B2).
 *
 * ⚠️ AYRI BIR SORGU, `baslikGetir`in ICINDE DEGIL — bilerek.
 *
 * `baslikGetir` oturumsuz da kosuyor ve takip durumu yalnizca oturumluyu
 * ilgilendiriyor. Birlestirseydik her ziyaretci icin gereksiz bir `left join`
 * kosardi; ayrica `baslikGetir`in donusu oturuma bagli hale gelir ve
 * onbelleklenebilirligi kaybolurdu.
 *
 * ⚠️ TAKIPCI SAYISI DONMUYOR ve donmeyecek (KANCA-DONGUSU 4: "Sayiyi
 * gosterme"). Bu fonksiyon yalnizca "ben takip ediyor muyum" sorusuna cevap
 * veriyor — baskasinin takibi kimseyi ilgilendirmiyor.
 */
export async function baslikTakipEdiliyorMu(
  baslikKimlik: string,
  kullaniciKimlik: string | null,
): Promise<boolean> {
  if (!kullaniciKimlik) return false;

  const [satir] = await db
    .select({ kullaniciKimlik: baslikTakip.kullaniciKimlik })
    .from(baslikTakip)
    .where(
      and(
        eq(baslikTakip.baslikKimlik, baslikKimlik),
        eq(baslikTakip.kullaniciKimlik, kullaniciKimlik),
      ),
    )
    .limit(1);

  return Boolean(satir);
}

/**
 * Basliktaki ana hikayeler.
 *
 * ── SIRALAMA (KARARLAR.md 9.3 + 9.5) ──────────────────────────────────────
 * "En cok ben-de alan" siralamasi YOK ve olmayacak — yarisma uretir, yarisma
 * sosyal karsilastirma uretir, o da bu urunun cozmeye calistigi problemdir.
 *
 * Bunun yerine: YANIT BEKLEYENLER ONCE, kendi aralarinda EN UZUN BEKLEYEN en
 * ustte. Sonra yanit almis olanlar, en yeniden eskiye.
 *
 * Bu bir populerlik siralamasi degil, IHTIYAC siralamasi: en az ilgi goren en
 * gorunur yerde duruyor. Kuzey yildizi "cevapsiz gonderi orani %0" dogrudan
 * bu siralamayla besleniyor.
 */
export async function baslikHikayeleri(
  baslikKimlik: string,
  /** Oturum acmis kullanici; yoksa hicbir hikaye isaretli gorunmez. */
  kullaniciKimlik: string | null,
  limit = AKIS.gonderiSayfaBoyutu,
): Promise<HikayeOzeti[]> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      anonimMi: gonderi.anonimMi,
      yazarKimlik: gonderi.yazarKimlik,
      yazarAdi: user.displayUsername,
      yazarKullaniciAdi: user.username,
      yazarBaykus: yazarBaykusSutunu,
      yazarAdIsareti: yazarAdIsaretiSutunu,
      yazarVip: yazarVipSutunu,
      duyguEtiketi: gonderi.duyguEtiketi,
      ekDuygular: gonderi.ekDuygular,
      tekCumle: gonderi.tekCumle,
      govde: gonderi.govde,
      rumuz: gonderi.rumuz,
      kunyeSure: gonderi.kunyeSure,
      kunyeYer: gonderi.kunyeYer,
      kunyeYil: gonderi.kunyeYil,
      kunyeDeneme: gonderi.kunyeDeneme,
      bendeSayisi: gonderi.bendeSayisi,
      yanitSayisi: gonderi.yanitSayisi,
      ilkYanitZamani: gonderi.ilkYanitZamani,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      /**
       * Kullanicinin kendi isareti.
       *
       * Ayri sorgu yerine LEFT JOIN: N hikaye icin N+1 sorgu yapmamak adina.
       * Oturum yoksa join hic kurulmuyor ve alan her zaman false kaliyor.
       */
      isaretliMi: kullaniciKimlik
        ? sql<boolean>`${bende.kullaniciKimlik} is not null`
        : sql<boolean>`false`,

      bendeOlmadiSayisi: gonderi.bendeOlmadiSayisi,
      bendeOlmadiIsaretliMi: kullaniciKimlik
        ? sql<boolean>`${bendeOlmadi.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
    })
    .from(gonderi)
    .leftJoin(user, eq(user.id, gonderi.yazarKimlik))
    .leftJoin(
      bende,
      kullaniciKimlik
        ? and(eq(bende.gonderiKimlik, gonderi.kimlik), eq(bende.kullaniciKimlik, kullaniciKimlik))
        : sql`false`,
    )
    .leftJoin(
      bendeOlmadi,
      kullaniciKimlik
        ? and(
            eq(bendeOlmadi.gonderiKimlik, gonderi.kimlik),
            eq(bendeOlmadi.kullaniciKimlik, kullaniciKimlik),
          )
        : sql`false`,
    )
    .where(
      and(
        eq(gonderi.baslikKimlik, baslikKimlik),
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        // Otomatik gizlenmis icerik gorunmuyor (KARARLAR.md 18.6).
        isNull(gonderi.gizlenmeTarihi),
        /**
         * ⚠️ ENGELLEME SUZGECI — 18 Eylul'de EKLENDI, oncesinde YOKTU.
         *
         * Akis ve yanit kuyrugu suzuyordu, baslik sayfasi SUZMUYORDU.
         * Yani kullanici birini engelliyor, akista gormuyor, ama basligin
         * sayfasina girince yine karsisina cikiyordu. Uygulanmayan bir
         * engelleme, engelleme olmamasindan daha kotu: kisi korundugunu
         * saniyor. Kural artik tek yerde (`engelleme-suzgeci.ts`).
         */
        engellemeDisi(kullaniciKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(
      // 1) Yanit bekleyenler once
      sql`(${gonderi.ilkYanitZamani} is null) desc`,
      // 2) Bekleyenler arasinda en uzun bekleyen en ustte
      sql`case when ${gonderi.ilkYanitZamani} is null then ${gonderi.olusturmaTarihi} end asc`,
      // 3) Yanit almislar arasinda en yeni once
      desc(gonderi.olusturmaTarihi),
    )
    .limit(limit);

  const yanitHaritasi = await yanitlariGetir(
    satirlar.map((s) => s.kimlik),
    kullaniciKimlik,
  );

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    // Anonimse yazar adi HIC disari cikmiyor — kimlik veritabaninda duruyor,
    // yalnizca moderator panelinde gorunecek.
    yazarAdi: s.anonimMi ? null : s.yazarAdi,
    // ⚠️ KANONIK AD DA ANONIMDE NULL (37.5) — yoksa profil baglantisi
    // olarak anonim hikayede istemciye SIZAR.
    yazarKullaniciAdi: s.anonimMi ? null : s.yazarKullaniciAdi,
    // Baykus anonimde ASLA (46.4): istemciye hic gitmiyor.
    yazarBaykus: s.anonimMi ? false : Boolean(s.yazarBaykus),
    // 71: anonimde ad isareti ASLA.
    yazarAdIsareti: s.anonimMi ? null : (s.yazarAdIsareti ?? null),
    yazarVip: s.anonimMi ? false : Boolean(s.yazarVip),
    duyguEtiketi: s.duyguEtiketi,
    ekDuygular: s.ekDuygular ?? [],
    tekCumle: s.tekCumle,
    govde: s.govde,
    // Rumuz yalniz anonimde (67.1); adiyla yazilanda istemciye gitmiyor.
    rumuz: s.anonimMi ? s.rumuz : null,
    kunyeSure: s.kunyeSure,
    kunyeYer: s.kunyeYer,
    kunyeYil: s.kunyeYil,
    kunyeDeneme: s.kunyeDeneme,
    bendeSayisi: bendeKaniti(s.bendeSayisi),
    bendeHamSayi: s.bendeSayisi,
    bendeIsaretliMi: Boolean(s.isaretliMi),
    bendeOlmadiHamSayi: s.bendeOlmadiSayisi,
    bendeOlmadiIsaretliMi: Boolean(s.bendeOlmadiIsaretliMi),
    yanitlar: yanitHaritasi.get(s.kimlik) ?? [],
    yanitSayisi: s.yanitSayisi,
    yanitBekliyorMu: s.ilkYanitZamani === null,
    benimMi: kullaniciKimlik !== null && s.yazarKimlik === kullaniciKimlik,
    ornekMi: ornekMi(s.yazarKimlik),
    dunyadanMi: dunyadanMi(s.yazarKimlik),
    resmiMi: resmiMi(s.yazarKimlik),
    olusturmaTarihi: s.olusturmaTarihi,
  }));
}

/**
 * Verilen hikayelerin yanitlarini tek sorguda getirir.
 *
 * N hikaye icin N sorgu yapmiyoruz: tum yanitlar `in` ile bir kerede
 * cekiliyor, sonra bellekte gruplaniyor.
 *
 * Yanitlar KRONOLOJIK: ilk gelen ustte. Ana hikayelerdeki "yanit bekleyen
 * once" siralamasi burada gecersiz — yanitlar arasinda ihtiyac hiyerarsisi
 * yok, konusma sirasi var.
 */
async function yanitlariGetir(
  ustKimlikler: string[],
  kullaniciKimlik: string | null,
): Promise<Map<string, YanitOzeti[]>> {
  const harita = new Map<string, YanitOzeti[]>();
  if (ustKimlikler.length === 0) return harita;

  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      ustKimlik: gonderi.ustGonderiKimlik,
      anonimMi: gonderi.anonimMi,
      yazarKimlik: gonderi.yazarKimlik,
      yazarAdi: user.displayUsername,
      yazarKullaniciAdi: user.username,
      yazarBaykus: yazarBaykusSutunu,
      yazarAdIsareti: yazarAdIsaretiSutunu,
      yazarVip: yazarVipSutunu,
      duyguEtiketi: gonderi.duyguEtiketi,
      govde: gonderi.govde,
      bendeSayisi: gonderi.bendeSayisi,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      isaretliMi: kullaniciKimlik
        ? sql<boolean>`${bende.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
      /**
       * "Yanitin iyi geldi" isareti — yalnizca BU kullanicinin verdigi.
       *
       * Isareti hikaye sahibi veriyor; dugmeyi de yalnizca o goruyor. Baska
       * birinin verdigi isaret bu sorguda hic gorunmuyor, gorunmesi de
       * gerekmiyor: gorunur bir sayac yok (KARARLAR.md 9.2 + 9.6).
       */
      iyiGeldiIsaretliMi: kullaniciKimlik
        ? sql<boolean>`${iyiGeldi.verenKullaniciKimlik} is not null`
        : sql<boolean>`false`,
      /**
       * Ham oy sayaclari — YALNIZCA SUNUCUDA. Asagida `yanitDurumu()` ile
       * turetilmis duruma cevriliyor ve donus tipine SAYI OLARAK GECMIYOR.
       */
      olumluOySayisi: gonderi.olumluOySayisi,
      olumsuzOySayisi: gonderi.olumsuzOySayisi,
      /** Kullanicinin kendi oyu; oturum yoksa join hic kurulmuyor. */
      oyum: kullaniciKimlik ? yanitOyu.yon : sql<number | null>`null`,
    })
    .from(gonderi)
    .leftJoin(user, eq(user.id, gonderi.yazarKimlik))
    .leftJoin(
      bende,
      kullaniciKimlik
        ? and(eq(bende.gonderiKimlik, gonderi.kimlik), eq(bende.kullaniciKimlik, kullaniciKimlik))
        : sql`false`,
    )
    .leftJoin(
      iyiGeldi,
      kullaniciKimlik
        ? and(
            eq(iyiGeldi.yanitKimlik, gonderi.kimlik),
            eq(iyiGeldi.verenKullaniciKimlik, kullaniciKimlik),
          )
        : sql`false`,
    )
    .leftJoin(
      yanitOyu,
      kullaniciKimlik
        ? and(
            eq(yanitOyu.yanitKimlik, gonderi.kimlik),
            eq(yanitOyu.kullaniciKimlik, kullaniciKimlik),
          )
        : sql`false`,
    )
    .where(
      and(
        inArray(gonderi.ustGonderiKimlik, ustKimlikler),
        isNull(gonderi.silinmeTarihi),
        // Otomatik gizlenmis yanit gorunmuyor (KARARLAR.md 18.6).
        isNull(gonderi.gizlenmeTarihi),
        /**
         * ⚠️ YANITLARDA DA SUZULUYOR — ve asil onemli yer BURASI.
         *
         * 9.1: bu urunde sikayet edilen sey icerigin olumsuz olmasi degil,
         * yikici YANIT. Yani birini engellemenin en yaygin sebebi onun
         * yaniti olacak. Hikayeleri suzup yanitlari suzmemek, engellemeyi
         * tam da en cok gerektigi yerde islevsiz birakirdi.
         */
        engellemeDisi(kullaniciKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(gonderi.olusturmaTarihi);

  for (const s of satirlar) {
    if (!s.ustKimlik) continue;
    const liste = harita.get(s.ustKimlik) ?? [];
    liste.push({
      kimlik: s.kimlik,
      yazarAdi: s.anonimMi ? null : s.yazarAdi,
      // ⚠️ KANONIK AD DA ANONIMDE NULL (37.5) — yoksa profil baglantisi
      // olarak anonim hikayede istemciye SIZAR.
      yazarKullaniciAdi: s.anonimMi ? null : s.yazarKullaniciAdi,
      // Baykus anonimde ASLA (46.4): istemciye hic gitmiyor.
      yazarBaykus: s.anonimMi ? false : Boolean(s.yazarBaykus),
      // 71: anonimde ad isareti ASLA.
      yazarAdIsareti: s.anonimMi ? null : (s.yazarAdIsareti ?? null),
      yazarVip: s.anonimMi ? false : Boolean(s.yazarVip),
      duyguEtiketi: s.duyguEtiketi,
      govde: s.govde ?? "",
      bendeSayisi: bendeKaniti(s.bendeSayisi),
      bendeHamSayi: s.bendeSayisi,
      bendeIsaretliMi: Boolean(s.isaretliMi),
      iyiGeldiIsaretliMi: Boolean(s.iyiGeldiIsaretliMi),
      benimMi: kullaniciKimlik !== null && s.yazarKimlik === kullaniciKimlik,
      ornekMi: ornekMi(s.yazarKimlik),
      // Ham sayac BURADA turetilmis duruma cevriliyor ve disari cikmiyor.
      durum: yanitDurumu(s.olumluOySayisi, s.olumsuzOySayisi),
      oyum: s.oyum === 1 ? 1 : s.oyum === -1 ? -1 : null,
      olusturmaTarihi: s.olusturmaTarihi,
    });
    harita.set(s.ustKimlik, liste);
  }

  /**
   * UC KOVA — dogrulanmis ustte, katlanmis altta (KARARLAR.md 18.3).
   *
   * ⚠️ BU BIR POPULERLIK SIRALAMASI DEGIL (9.3). Sayiya gore siralamiyoruz:
   * yalnizca UC kova var, kovalar arasinda sira sabit ve KOVA ICINDE siralama
   * KRONOLOJIK kaliyor — konusma sirasi bozulmuyor.
   *
   * Sorgu zaten `olusturma_tarihi` ile siralandigi icin kararli bir siralama
   * yetiyor: ayni kovadaki yanitlar geldikleri sirada kaliyor.
   */
  for (const liste of harita.values()) {
    liste.sort((a, b) => yanitSiraAgirligi(a.durum) - yanitSiraAgirligi(b.durum));
  }

  return harita;
}

/** Bir arama sonucu satiri. `/kesfet` aramasi (B4) da ayni tipi kullaniyor. */
export type BaslikArananSonuc = {
  kimlik: string;
  /** Baslik metninin KENDISI — kullanici bunu secince kompozore aynen yaziliyor. */
  metin: string;
  /** URL parcasi. */
  yol: string;
  /** Esik altindaysa null — az sayi karsi-kanit uretir (KARARLAR.md 11.2). */
  yasayanSayisi: number | null;
  /** Yazdigi sey mevcut basligin TAM karsiligi mi (slug esitligi). */
  tamEslesmeMi: boolean;
};

/**
 * BENZER BASLIK ARAMASI (KARARLAR.md 14.1 · B1 · B4).
 *
 * ── NEDEN `metin` DEGIL `slug` UZERINDE ARIYOR ─────────────────────────────
 *
 * `slugYap` Turkce harfleri katliyor: "İşten çıkarıldım" -> "isten-cikarildim".
 * Eslesmeyi katlanmis surumde yapinca aksan duyarsizligi BEDAVA geliyor.
 * Klavyesinde Turkce harf olmayan ya da acelesi olan biri "isten cikarildim"
 * yazdiginda da ayni basligi buluyor. `metin` uzerinde arasaydik "çıkarıldım"
 * ile "cikarildim" birbirini bulamazdi — ve bu, onerinin en cok ise yarayacagi
 * yerde (telefonda, hizli yazarken) calismamasi demekti.
 *
 * ── IKI KOL, FARKLI ISLER ──────────────────────────────────────────────────
 *
 *   1. `LIKE %terim%`  — KISMI YAZIM. Kullanici "mulakat" yazdiginda
 *      "mulakattan-elendim"i buluyor. Kesin, esikten bagimsiz.
 *   2. `similarity > ARAMA.benzerlikEsigi` — YAZIM HATASI. "mulakattan elendm"
 *      -> 0.59 ile ayni basligi buluyor. Gercek veriyle olculdu.
 *
 * Tek basina hicbiri yetmiyor: LIKE yazim hatasini affetmiyor, trigram kismi
 * yazimda dusuk skor veriyor ("mul" -> 0.12).
 *
 * ── SIRALAMA ───────────────────────────────────────────────────────────────
 *
 * Once TAM ESLESME: kullanici zaten var olan basligin adini harfi harfine
 * yazmissa, onu listenin dibinde aramasin. Sonra benzerlik, sonra gonderi
 * sayisi. Gonderi sayisi EN SONDA ve yalnizca esitlik bozucu: one alinsaydi
 * arama sonucu bir populerlik siralamasina donerdi (9.3: yarisma yok).
 *
 * ⚠️ `gin` indeksi `baslik_slug_trgm` bu sorgu icin var (sema dosyasi).
 */
export async function baslikAra(
  hamTerim: string,
  limit: number = ARAMA.enFazlaOneri,
): Promise<BaslikArananSonuc[]> {
  const terim = slugYap(hamTerim);
  if (terim.length < ARAMA.enAzKarakter) return [];

  const satirlar = await db
    .select({
      kimlik: baslik.kimlik,
      metin: baslik.metin,
      slug: baslik.slug,
      gonderiSayisi: baslik.gonderiSayisi,
      tamEslesmeMi: sql<boolean>`${baslik.slug} = ${terim}`,
    })
    .from(baslik)
    .where(
      and(
        isNull(baslik.silinmeTarihi),
        sql`(${baslik.slug} LIKE ${"%" + terim + "%"} OR similarity(${baslik.slug}, ${terim}) > ${ARAMA.benzerlikEsigi})`,
      ),
    )
    .orderBy(
      sql`(${baslik.slug} = ${terim}) DESC`,
      sql`similarity(${baslik.slug}, ${terim}) DESC`,
      desc(baslik.gonderiSayisi),
    )
    .limit(limit);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    metin: s.metin,
    yol: slugYolu(s.metin, s.kimlik),
    // Esik hesabi TEK YERDE (`baslikKaniti`); burada tekrarlanmiyor.
    yasayanSayisi: baslikKaniti(s.gonderiSayisi),
    tamEslesmeMi: Boolean(s.tamEslesmeMi),
  }));
}

/**
 * "Senin universitenden N kisi de bunu yasamis" — KARARLAR.md 32.3.
 *
 * ⚠️ BU FONKSIYON BIR IFSA RISKINI YONETIYOR, BIR OZELLIK SUNMUYOR.
 *
 * Cialdini ch04: sosyal kanitin en guclu bicimi BENZERLIK temelli olanidir.
 * "Bunu yasayan 9 kisi" iyi, "senin universitenden 4 kisi" cok daha guclu —
 * urunun mekanizmasi tam olarak bu. Ama ayni cumle kucuk bir odayi tarif
 * ederse insanlar birbirini tanir ve urunun sozu ("aramizda kalsin") kirilir.
 *
 * Bu yuzden dondurulen sey bir LISTE ya da kimlik degil, yalnizca bir SAYI —
 * ve o sayi esigi gecmiyorsa `null`:
 *
 *   - Esik `KANIT.universiteSayimEsigi` (5) ve digerlerinden YUKSEK.
 *     Otekiler yalnizca karsi-kanit uretmesin diye var (11.2); burada
 *     ikinci ve daha agir bir sebep var.
 *   - Ziyaretcinin KENDISI sayilmiyor: cumle "de" diyor, yani baskalari.
 *   - Universitesini soylememis ziyaretciye hicbir sey gosterilmiyor;
 *     bir sayi ugruna alan doldurtmak 32.3'un 1. kisitini delerdi.
 *
 * ⚠️ BUNUN UZERINE FILTRE INSA ETME (32.3, kisit 4). Universiteye gore akis
 * ya da liste YOK: uc gonderilik bir "Bogazici akisi" kucuk bir odadir.
 * Bu sorgu sayiyi verir, kapiyi acmaz.
 */
export async function universiteKaniti(
  baslikKimlik: string,
  kullaniciKimlik: string | null,
): Promise<number | null> {
  if (!kullaniciKimlik) return null;

  const [benim] = await db
    .select({ universite: kullaniciProfil.universite })
    .from(kullaniciProfil)
    .where(eq(kullaniciProfil.kullaniciKimlik, kullaniciKimlik))
    .limit(1);

  const universite = benim?.universite;
  if (!universite) return null;

  const [satir] = await db
    .select({ sayi: sql<number>`count(distinct ${gonderi.yazarKimlik})::int` })
    .from(gonderi)
    .innerJoin(kullaniciProfil, eq(kullaniciProfil.kullaniciKimlik, gonderi.yazarKimlik))
    .where(
      and(
        eq(gonderi.baslikKimlik, baslikKimlik),
        // Yalnizca ana hikayeler — yanitlar "bunu yasadim" demiyor.
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        eq(kullaniciProfil.universite, universite),
        // Ziyaretcinin kendisi sayilmiyor.
        ne(gonderi.yazarKimlik, kullaniciKimlik),
      ),
    );

  const sayi = satir?.sayi ?? 0;
  return sayi >= KANIT.universiteSayimEsigi ? sayi : null;
}
