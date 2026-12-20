import "server-only";

import { and, desc, eq, isNull, lte, ne, sql } from "drizzle-orm";

import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { db } from "@/lib/db";
import { baslik, bende, bendeOlmadi, gonderi, user } from "@/lib/db/schema";
import { baslikKaniti, bendeKaniti } from "@/lib/kanit";
import type { AkisHikayesi } from "@/lib/sorgular/akis";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { slugYolu } from "@/lib/slug";
import { ARAMA, BENZER, type Konu } from "@/lib/yapilandirma";
import { dunyadanMi, ornekMi } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK, resmiMi } from "@/lib/resmi";

/**
 * Benzer hikayeler — baslik sayfasinin dibi (KARARLAR.md 38.3).
 *
 * Okuyucu bir basligi bitirdiginde onune bir sonraki kaniti koyuyor:
 * yasadigi sey tek bir basliga sigmiyor, ayni hayat alaninda baskalari da
 * yazmis. Cialdini ch04 — sosyal kanitin en guclu bicimi BENZER insanlardan
 * gelen; ayni konu, ayni hayat alani demek.
 *
 * ── ⚠️ BU BIR ONERI MOTORU DEGIL (22.3) ──────────────────────────────────
 * Ilgili-icerik bolumu bagimliligin ders kitabi ornegi (Hooked ch04, "avin
 * odulu"): her sayfanin dibinde yeni bir sayfa. O motoru kuran uc sey
 * burada bilerek YOK:
 *   - SONSUZLUK. En fazla `BENZER.gosterim` kart; "daha fazla" yok,
 *     otomatik yukleme yok. Bolum biter.
 *   - POPULERLIK. Siralama ben de / yanit sayisina bakmiyor (9.3).
 *   - "SENIN ICIN". Kisisellestirilmis ilgi tahmini yok; izleyiciye gore
 *     degisen tek sey havuzun ICINDEKI dagitim.
 *
 * ── SECIM ──────────────────────────────────────────────────────────────
 *   1. BENZERLIK BIR FILTRE, SIRALAMA DEGIL (32.4). Konu varsa ayni konu;
 *      yoksa baslik adlari arasi trigram benzerligi (yedek).
 *   2. HAVUZ IHTIYAC SIRASIYLA: yanit bekleyen once, en uzun bekleyen en
 *      onde — baslik sayfasiyla ayni kural (9.5). Bu bolume kadar okuyan
 *      kisi ayni alanda bir sey yasamis; kuzey yildizinin en iyi okuyucusu.
 *   3. DAGITIM havuzun icinde (15.8): herkes ayni hikayeye yigilmasin.
 *   4. HER BASLIKTAN BIR hikaye: uc kart, uc ayri kanit.
 *
 * ⚠️ Kartta "yanit bekliyor" damgasi yok ve bolumun adi da oyle degil
 * (15.6): ihtiyac sirasi yalnizca HAVUZA girmeyi belirliyor.
 */
export async function benzerHikayeler(
  kaynak: { kimlik: string; konu: Konu | null; slug: string },
  izleyenKimlik: string | null,
): Promise<AkisHikayesi[]> {
  const simdi = new Date();

  /**
   * KONU YOKSA YEDEK: baslik adlari arasi trigram benzerligi.
   *
   * ⚠️ ESIK ARAMANINKI (0.35), DAHA ASAGISI DEGIL — olculdu. Turkce ekler
   * trigrami sisiriyor: "bolumumu sevmiyorum" ~ "staj bulamiyorum" 0.286
   * (ortak "-iyorum"), gercekten akraba olan "mulakattan elendim" ~
   * "mulakatta rezil oldum" ise 0.281. Iki cift ayni yerde; aradaki hicbir
   * esik onlari ayiramiyor. 0.35'te yedek yalnizca NEREDEYSE AYNI basliklari
   * buluyor ("staj bulamiyorum" ~ "is bulamiyorum" 0.60) — bu da tam olarak
   * ikiye bolunmus ayni deneyim (32.5), birbirine baglanmasi gereken kanit.
   * Alakasiz bir "benzer" kaniti sulandirir; eksik bir tane sulandirmaz.
   */
  const benzerlik = kaynak.konu
    ? eq(baslik.konu, kaynak.konu)
    : sql`similarity(${baslik.slug}, ${kaynak.slug}) > ${ARAMA.benzerlikEsigi}`;

  const havuz = db
    .select({
      kimlik: gonderi.kimlik,
      yazarKimlik: gonderi.yazarKimlik,
      anonimMi: gonderi.anonimMi,
      duyguEtiketi: gonderi.duyguEtiketi,
      ekDuygular: gonderi.ekDuygular,
      tekCumle: gonderi.tekCumle,
      rumuz: gonderi.rumuz,
      kunyeSure: gonderi.kunyeSure,
      kunyeYer: gonderi.kunyeYer,
      kunyeYil: gonderi.kunyeYil,
      kunyeDeneme: gonderi.kunyeDeneme,
      govde: gonderi.govde,
      bendeSayisi: gonderi.bendeSayisi,
      bendeOlmadiSayisi: gonderi.bendeOlmadiSayisi,
      yanitSayisi: gonderi.yanitSayisi,
      ilkYanitZamani: gonderi.ilkYanitZamani,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      /**
       * ⚠️ ACIK TAKMA AD ZORUNLU — kuyruk.ts ile ayni sebep: `gonderi.kimlik`
       * ve `baslik.kimlik` alt sorguda ayni ada dusuyor ve Postgres
       * "column reference is ambiguous" ile reddediyor.
       */
      baslikKimlik: sql<string>`${baslik.kimlik}`.as("benzer_baslik_kimlik"),
      baslikMetni: sql<string>`${baslik.metin}`.as("benzer_baslik_metin"),
      baslikGonderiSayisi: sql<number>`${baslik.gonderiSayisi}`.as("benzer_baslik_gonderi"),
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        // Yalnizca ana hikayeler.
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        // Otomatik gizlenmis icerik gorunmuyor (KARARLAR.md 18.6).
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),

        // Okudugu basligin kendisi degil — o zaten sayfanin ustunde.
        ne(baslik.kimlik, kaynak.kimlik),

        // Geri bildirim kanali (C2) bir deneyim degil; benzeri olamaz.
        eq(baslik.resmiMi, false),

        benzerlik,

        /**
         * PISMANLIK SIGORTASI (KANCA-DONGUSU.md 5.5). Bu bolum hikayeyi
         * baska bir basligin okuyucusunun ONUNE cikariyor — kuyruk gibi.
         * Geri alma penceresi kapanmadan cikarmiyoruz.
         */
        lte(gonderi.geriAlmaBitis, simdi),

        /**
         * Kendi hikayen sana "benzer" diye onerilmiyor. Anlamsiz oldugu
         * kadar, kuyruktaki yazar korumasiyla da ayni aile (15.8).
         */
        izleyenKimlik ? ne(gonderi.yazarKimlik, izleyenKimlik) : undefined,

        // Engelleme — tanim tek yerde (`engelleme-suzgeci.ts`).
        // Resmi "gunun sorusu" bir hikaye degil (42.2).
        ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),

        engellemeDisi(izleyenKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(
      // IHTIYAC SIRASI — yalnizca havuza girisi belirliyor.
      sql`(${gonderi.ilkYanitZamani} is null) desc`,
      sql`case when ${gonderi.ilkYanitZamani} is null then ${gonderi.olusturmaTarihi} end asc`,
      desc(gonderi.olusturmaTarihi),
    )
    .limit(BENZER.havuz)
    .as("benzer_havuz");

  /**
   * DAGITIM TOHUMU. Oturumlu izleyicide kendi kimligi (kuyrukla ayni);
   * oturumsuzda basligin kimligi — ayni sayfayi yenileyen ziyaretcinin
   * onunde kartlar yer degistirmesin.
   */
  const tohum = izleyenKimlik ?? kaynak.kimlik;

  const satirlar = await db
    .select({
      kimlik: havuz.kimlik,
      yazarKimlik: havuz.yazarKimlik,
      anonimMi: havuz.anonimMi,
      yazarAdi: user.displayUsername,
      yazarKullaniciAdi: user.username,
      yazarBaykus: yazarBaykusSutunu,
      yazarAdIsareti: yazarAdIsaretiSutunu,
      yazarVip: yazarVipSutunu,
      duyguEtiketi: havuz.duyguEtiketi,
      ekDuygular: havuz.ekDuygular,
      tekCumle: havuz.tekCumle,
      rumuz: havuz.rumuz,
      kunyeSure: havuz.kunyeSure,
      kunyeYer: havuz.kunyeYer,
      kunyeYil: havuz.kunyeYil,
      kunyeDeneme: havuz.kunyeDeneme,
      govde: havuz.govde,
      bendeSayisi: havuz.bendeSayisi,
      bendeOlmadiSayisi: havuz.bendeOlmadiSayisi,
      yanitSayisi: havuz.yanitSayisi,
      ilkYanitZamani: havuz.ilkYanitZamani,
      olusturmaTarihi: havuz.olusturmaTarihi,
      baslikKimlik: havuz.baslikKimlik,
      baslikMetni: havuz.baslikMetni,
      baslikGonderiSayisi: havuz.baslikGonderiSayisi,
      isaretliMi: izleyenKimlik
        ? sql<boolean>`${bende.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
      bendeOlmadiIsaretliMi: izleyenKimlik
        ? sql<boolean>`${bendeOlmadi.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
    })
    .from(havuz)
    .leftJoin(user, eq(user.id, havuz.yazarKimlik))
    .leftJoin(
      bende,
      izleyenKimlik
        ? and(eq(bende.gonderiKimlik, havuz.kimlik), eq(bende.kullaniciKimlik, izleyenKimlik))
        : sql`false`,
    )
    .leftJoin(
      bendeOlmadi,
      izleyenKimlik
        ? and(
            eq(bendeOlmadi.gonderiKimlik, havuz.kimlik),
            eq(bendeOlmadi.kullaniciKimlik, izleyenKimlik),
          )
        : sql`false`,
    )
    .orderBy(sql`md5(${havuz.kimlik}::text || ${tohum})`);

  // Her basliktan bir hikaye — dagitim sirasindaki ilk gorunen kaziniyor.
  const gorulen = new Set<string>();
  const secilen: typeof satirlar = [];
  for (const s of satirlar) {
    if (gorulen.has(s.baslikKimlik)) continue;
    gorulen.add(s.baslikKimlik);
    secilen.push(s);
    if (secilen.length === BENZER.gosterim) break;
  }

  return secilen.map((s) => ({
    kimlik: s.kimlik,
    // Anonimse yazar adi HIC disari cikmiyor (KARARLAR.md 9.4).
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
    rumuz: s.anonimMi ? s.rumuz : null,
    kunyeSure: s.kunyeSure,
    kunyeYer: s.kunyeYer,
    kunyeYil: s.kunyeYil,
    kunyeDeneme: s.kunyeDeneme,
    govde: s.govde,
    bendeSayisi: bendeKaniti(s.bendeSayisi),
    bendeHamSayi: s.bendeSayisi,
    bendeIsaretliMi: Boolean(s.isaretliMi),
    bendeOlmadiHamSayi: s.bendeOlmadiSayisi,
    bendeOlmadiIsaretliMi: Boolean(s.bendeOlmadiIsaretliMi),
    yanitSayisi: s.yanitSayisi,
    // Kart baslik baglamiyla basiliyor: yanitlar acilmiyor, sayfaya goturuyor.
    yanitlar: [],
    yanitBekliyorMu: s.ilkYanitZamani === null,
    // Sorgu izleyenin kendi hikayelerini zaten disarida birakiyor.
    benimMi: false,
    ornekMi: ornekMi(s.yazarKimlik),
    dunyadanMi: dunyadanMi(s.yazarKimlik),
    resmiMi: resmiMi(s.yazarKimlik),
    olusturmaTarihi: s.olusturmaTarihi,
    baslikMetni: s.baslikMetni,
    baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
    baslikKanitSayisi: baslikKaniti(s.baslikGonderiSayisi),
  }));
}
