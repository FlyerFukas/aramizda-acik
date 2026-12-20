import "server-only";

import { and, desc, eq, gte, isNotNull, isNull, ne, or, sql } from "drizzle-orm";

import { baslikKaniti, bendeKaniti, haftalikKanitGecerliMi } from "@/lib/kanit";
import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { db } from "@/lib/db";
import { baslik, bende, bendeOlmadi, gonderi, kisiTakip, user } from "@/lib/db/schema";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import type { HikayeOzeti } from "@/lib/sorgular/baslik";
import { slugYolu } from "@/lib/slug";
import { AKIS, type Duygu, type Konu } from "@/lib/yapilandirma";
import { DUNYADAN_KIMLIK, dunyadanMi, ORNEK_ONEKI, ornekMi } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK, resmiMi, SORU_ICIN_HIKAYE_ESIGI } from "@/lib/resmi";

/**
 * Akis sorgulari — ana ekran ve baslik listesi.
 *
 * `server-only`: bu modul bir istemci bilesenine import edilirse DERLEME hata
 * verir. Veritabani baglanti dizgesinin tarayiciya sizmasindan iyidir.
 *
 * SIRALAMA NOTU (KARARLAR.md 9.3): Basliklar SON HAREKETE gore siralaniyor,
 * gonderi sayisina gore DEGIL. Sayi bir kanit, bir yarisma skoru degil.
 * "En cok yazilan basliklar" siralamasi bilerek yok — siralama yarisma uretir,
 * yarisma sosyal karsilastirma uretir, o da bu urunun cozmeye calistigi problem.
 */

export type BaslikOzeti = {
  kimlik: string;
  metin: string;
  slug: string;
  /**
   * Kanit esiginin altindaysa `null` doner.
   *
   * ⚠️ Cialdini ch04: az sayi sosyal kanit degil KARSI-kanittir. "Bunu yasayan
   * 2 kisi" yazisi "demek gercekten sadece ben" dedirtir — urunun amacinin tam
   * tersi. Esik altindayken sayi yerine icerigin kendisi konusuyor.
   */
  yasayanSayisi: number | null;
  sonHareketTarihi: Date;
};

/**
 * Kesfet'in "Su an konusulanlar" listesi — canli olanlar once.
 *
 * Silinmis basliklar ve icinde GORUNUR ana hikaye olmayan basliklar disarida:
 * bos bir baslik gostermek "burada kimse yok" sinyali verir (asagi yonlu
 * sosyal kanit).
 *
 * ⚠️ SIRA GORUNUR ICERIKTEN HESAPLANIYOR (KARARLAR.md 57), `son_hareket_tarihi`
 * sutunundan degil. O sutun yazma aninda tazeleniyor ama silme, geri alma ve
 * moderasyonla gizleme onu GERI ALMIYOR; gizlenen bir hikayenin basligi
 * "az once" diye tepede kaliyordu. `gonderi_sayisi >= 1` de ayni sebeple
 * gizleneni dusmuyordu. Simdi her okuma, basliktaki gorunur hikaye ve
 * yanitlarin en yenisine bakiyor: yeni yazi gelince baslik kendiliginden
 * one cikiyor, kaldirilinca kendiliginden geri dusuyor. Hicbir eylemin bu
 * listeyi ayrica "tazelemesi" gerekmiyor.
 *
 * Dunyadan (52) bu listeye girmiyor: ne basligi tasiyor ne siraya giriyor.
 * Maliyet: baslik basina `gonderi_baslik` (baslik, tarih) indeksiyle tek
 * yoklama; binlerce baslikta da milisaniyeler.
 */
export async function gundemBasliklari(
  /**
   * KONU FILTRESI (KARARLAR.md 32.1) — bos birakilirsa TUMU.
   *
   * ⚠️ FILTRE, SIRALAMA DEGIL (22.4 · 32.4). Konu `where` yan tumcesine
   * giriyor, `orderBy`a ASLA. Siralama her zaman `son_hareket_tarihi`;
   * konunun bir oncelik sinyaline donusmesi akisin sozunu bozardi.
   * Koruyucu: `tests/birim/konu-denetimi.test.ts`.
   */
  konu?: Konu,
  limit = AKIS.baslikSayfaBoyutu,
): Promise<BaslikOzeti[]> {
  /** Gorunur hikaye ve gorunur hikayeye yanit; en yenisinin zamani. */
  const sonGorunurHareket = sql`(
    select max(g.olusturma_tarihi) from ${gonderi} as g
    where g.baslik_kimlik = ${baslik.kimlik}
      and g.silinme_tarihi is null
      and g.gizlenme_tarihi is null
      and g.yazar_kimlik <> ${DUNYADAN_KIMLIK}
      and (g.ust_gonderi_kimlik is null or exists (
        select 1 from ${gonderi} as ust
        where ust.kimlik = g.ust_gonderi_kimlik
          and ust.silinme_tarihi is null
          and ust.gizlenme_tarihi is null
      ))
  )`;
  // Bos olamaz (asagidaki `exists` en az bir gorunur hikaye istiyor); yine
  // de sutuna dusuyor ki tip hep Date kalsin.
  const hareket = sql<Date>`coalesce(${sonGorunurHareket}, ${baslik.sonHareketTarihi})`.mapWith(
    baslik.sonHareketTarihi,
  );

  const satirlar = await db
    .select({
      kimlik: baslik.kimlik,
      metin: baslik.metin,
      slug: baslik.slug,
      gonderiSayisi: baslik.gonderiSayisi,
      sonHareketTarihi: hareket,
    })
    .from(baslik)
    .where(
      and(
        isNull(baslik.silinmeTarihi),
        sql`exists (
          select 1 from ${gonderi} as gorunur
          where gorunur.baslik_kimlik = ${baslik.kimlik}
            and gorunur.ust_gonderi_kimlik is null
            and gorunur.silinme_tarihi is null
            and gorunur.gizlenme_tarihi is null
            and gorunur.yazar_kimlik <> ${DUNYADAN_KIMLIK}
        )`,
        /**
         * ⚠️ Konusu OLMAYAN basliklar filtre secilince DISARIDA kaliyor ve
         * bu dogru: "kariyer" diyen kisi konusu bilinmeyen basliklari
         * gormeyi beklemiyor. Filtresiz gorunumde ("tumu") hepsi var —
         * 32 oncesi acilmis basliklar kaybolmuyor (geriye donuk doldurma
         * YAPILMADI, uydurma veri olurdu).
         */
        konu ? eq(baslik.konu, konu) : undefined,
      ),
    )
    .orderBy(desc(hareket))
    .limit(limit);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    metin: s.metin,
    slug: s.slug,
    yasayanSayisi: baslikKaniti(s.gonderiSayisi),
    sonHareketTarihi: s.sonHareketTarihi,
  }));
}

export type HaftalikKanit = {
  /**
   * FARKLI GERCEK KISI sayisi (46.1). `oneCikanBaslik` doluysa O BASLIGA
   * yazan kisiler, bossa son 7 gunde herhangi bir hikaye yazan kisiler.
   */
  sayi: number;
  /** Cumleyi somutlastiran tek baslik; bir siralama olarak sunulmuyor. */
  oneCikanBaslik: string | null;
};

/**
 * Kesfet'in ust cumlesi: "Bu hafta 14 kisi 'Mulakattan elendim' yazdi."
 *
 * ⚠️ 46.1: CUMLE NE DIYORSA SAYI ODUR. Eskiden `sayi` son 7 gundeki TUM
 * hikayelerdi (ornekler dahil) ve cumle onu "kisi" diye, en kalabalik
 * basligin adiyla birlikte yaziyordu: 30 Eylul'de "Bu hafta 85 kisi
 * 'Ailemin beklentilerini...' yazdi" gorunuyordu, oysa sitede 24 hesap
 * vardi ve o basliga o hafta 85 kisi yazmamisti. Sahte sosyal kanit (42).
 * Simdi:
 *   - sayilan sey FARKLI YAZAR (`count(distinct)`), hikaye degil;
 *   - ornek (tohum) ve resmi hesap SAYILMIYOR;
 *   - baslikli cumlede sayi O BASLIGA yazanlar.
 *
 * Esik altindaysa `null` ve cumle HIC gosterilmez: "Bu hafta 3 kisi..."
 * kanit degil karsi-kanittir. Gercek hareket azken cumle yok; bu dogru olan.
 */
export async function haftalikKanit(): Promise<HaftalikKanit | null> {
  const birHaftaOnce = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const kisi = sql<number>`count(distinct ${gonderi.yazarKimlik})::int`;
  const gercekHikaye = and(
    isNull(gonderi.ustGonderiKimlik),
    isNull(gonderi.silinmeTarihi),
    // Otomatik gizlenmis icerik gorunmuyor (KARARLAR.md 18.6).
    isNull(gonderi.gizlenmeTarihi),
    gte(gonderi.olusturmaTarihi, birHaftaOnce),
    sql`not starts_with(${gonderi.yazarKimlik}, ${ORNEK_ONEKI})`,
    ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),
  );

  const [oneCikan] = await db
    .select({ metin: baslik.metin, sayi: kisi })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(and(gercekHikaye, isNull(baslik.silinmeTarihi)))
    .groupBy(baslik.kimlik, baslik.metin)
    .orderBy(desc(kisi))
    .limit(1);
  if (oneCikan && haftalikKanitGecerliMi(oneCikan.sayi)) {
    return { sayi: oneCikan.sayi, oneCikanBaslik: oneCikan.metin };
  }

  const [toplam] = await db.select({ sayi: kisi }).from(gonderi).where(gercekHikaye);
  const sayi = toplam?.sayi ?? 0;
  return haftalikKanitGecerliMi(sayi) ? { sayi, oneCikanBaslik: null } : null;
}

/**
 * ─── HIKAYE AKISI (KARARLAR.md 22) ──────────────────────────────────────────
 *
 * Ana ekranin icerigi. Baslik listesi bir DIZINDI; bu akis iceriğin kendisi.
 *
 * ⚠️ SIRALAMA SINYALI YOK — yeni olan ustte, baska hicbir sey.
 * "En cok ben de alan" (9.3), "en cok yanit alan", "senin icin" — hicbiri.
 * Siralama yarisma uretir, yarisma sosyal karsilastirma uretir, o da bu urunun
 * cozmeye calistigi problemdir.
 *
 * ⚠️ YANIT BEKLEYENLER BU SIRAYA KARISMIYOR (22.4). Ihtiyac siralamasi kendi
 * bolumunde; orada yazarin kendi hikayesi eleniyor ve okuyucular farkli
 * hikayelere dagitiliyor. Ikisi de global akista uygulanamaz — yanitsizlari
 * tepeye toplamak, yazara "kimse seninle ilgilenmedi" ekrani gostermenin en
 * hizli yolu olurdu.
 */

export type AkisHikayesi = HikayeOzeti & {
  /** Kartta sessiz bir baglam satiri — gruplama DEGIL (22.5). */
  baslikMetni: string;
  baslikYolu: string;
  /** Esik altindaysa null: "Bunu yasayan N kisi". */
  baslikKanitSayisi: number | null;
};

export type AkisSayfasi = {
  hikayeler: AkisHikayesi[];
  /**
   * Sonraki partinin imleci. `null` ise AKIS BITTI.
   *
   * ⚠️ Akisin bir DIBI olmasi bilincli bir karar (22.3). Icerik bitince
   * oneriyle geri doldurmuyoruz; bagimlilik ureten mekanizma tam olarak
   * dipsizliktir.
   */
  sonrakiImlec: string | null;
};

/**
 * Imlec: "<olusturma tarihi ISO>|<gonderi kimligi>".
 *
 * OFFSET KULLANILMIYOR. Akis canli: aralarda yeni hikaye yazilirsa offset
 * kayar ve kullanici ayni karti iki kez ya da hic gormez. Imlec sabit bir
 * noktadan devam ediyor. Kimlik ikinci anahtar — ayni milisaniyede iki kayit
 * olursa tarih tek basina kararli bir sira vermiyor.
 */
function imlecCoz(imlec: string | null): { tarih: Date; kimlik: string } | null {
  if (!imlec) return null;
  const ayrac = imlec.lastIndexOf("|");
  if (ayrac < 1) return null;
  const tarih = new Date(imlec.slice(0, ayrac));
  const kimlik = imlec.slice(ayrac + 1);
  if (Number.isNaN(tarih.getTime()) || !kimlik) return null;
  return { tarih, kimlik };
}

/**
 * AKISIN KAPSAMI (KARARLAR.md 37).
 *
 *   herkes  ana ekran — tum hikayeler, anonimler dahil
 *   kisi    bir kisinin profili — YALNIZCA adiyla yazdiklari
 *   takip   takip ettiklerinin yazdiklari — YALNIZCA adiyla yazilanlar
 *
 * ⚠️ `kisi` ve `takip` kapsamlarinda ANONIM HIKAYE ASLA DONMEZ.
 * Anonim bir hikaye bir kisinin profilinde ya da "takip ettiklerin"
 * akisinda gorunseydi, anonimlik o an biterdi: hikaye artik bir ADA bagli.
 * Bu, urunun "aramizda kalsin" sozunun tek bir satirla bozulabilecegi yer —
 * o yuzden kural burada, sorgunun ICINDE, ve bir yapisal testle kilitli
 * (`tests/birim/kisi-anonimlik.test.ts`). Arayuzde suzmek YETMEZ: veri
 * istemciye bir kez gittiyse sizmistir.
 *
 * `herkes.duygu` (44.5): ana akista duyguya gore suzgec.
 */
export type AkisKapsami =
  | { tur: "herkes"; duygu?: Duygu }
  | { tur: "kisi"; yazarKimlik: string }
  | { tur: "takip" }
  /** Ana sayfada sabitlenenler (62). Yalnizca sunucu kuruyor; istemci isteyemez. */
  | { tur: "sabit" };

export async function hikayeAkisi(
  kullaniciKimlik: string | null,
  imlec: string | null = null,
  limit: number = AKIS.hikayeSayfaBoyutu,
  kapsam: AkisKapsami = { tur: "herkes" },
): Promise<AkisSayfasi> {
  const devam = imlecCoz(imlec);

  /**
   * "takip" kapsami oturum ister: takip listesi izleyenin KENDISININ.
   * Oturum yoksa bos sayfa — hata degil, cunku gosterilecek bir sey yok.
   */
  if (kapsam.tur === "takip" && !kullaniciKimlik) {
    return { hikayeler: [], sonrakiImlec: null };
  }

  const kapsamKosulu =
    kapsam.tur === "kisi"
      ? and(
          eq(gonderi.yazarKimlik, kapsam.yazarKimlik),
          // ⚠️ ANONIM HIKAYE KISI SAYFASINDA ASLA (37.1).
          eq(gonderi.anonimMi, false),
        )
      : kapsam.tur === "takip"
        ? and(
            sql`${gonderi.yazarKimlik} in (
              select ${kisiTakip.takipEdilenKimlik} from ${kisiTakip}
              where ${kisiTakip.takipEdenKimlik} = ${kullaniciKimlik}
            )`,
            // ⚠️ ANONIM HIKAYE TAKIP AKISINDA ASLA (37.1).
            eq(gonderi.anonimMi, false),
          )
        : kapsam.tur === "sabit"
          ? isNotNull(gonderi.sabitlenmeTarihi)
          : // Ana akis (suzgecsiz): sabitlenenler ustteki bolumde, burada iki
            // kez gorunmesin (62). Suzgec acikken bolum gizli, hikaye akista.
            kapsam.duygu
            ? undefined
            : isNull(gonderi.sabitlenmeTarihi);

  /**
   * DUYGU SUZGECI (KARARLAR.md 44.5) — FILTRE, siralama sinyali DEGIL.
   * Hangi hikayelerin akisa girecegini belirliyor, sirayi degil: sira yine
   * ters kronolojik (22.4). `kapsamKosulu`ndan AYRI, cunku o dilim anonimlik
   * testinin kilitledigi yer.
   */
  /**
   * GUNUN SORUSU ARKA ARKAYA GELMEZ (KARARLAR.md 46.9).
   *
   * Bir soru akista ancak KENDINDEN ONCEKI sorudan beri araya en az
   * `SORU_ICIN_HIKAYE_ESIGI` gorunur hikaye girmisse gosteriliyor. Yazma
   * kapisi (45.3) yeni sorulari bu kurala uyduruyor; bu kosul kapidan ONCE
   * yazilmis sorulari (30 Eylul: uc soru art arda) ve ileride kapinin bir
   * sekilde delinmesini de kapsiyor. Soru yine "Gunun sorusu" basliginda
   * duruyor; yalnizca AKIS onu gostermiyor.
   *
   * Hikaye kartlari icin kosul hep dogru (`case`): alt sorgu yalnizca resmi
   * satirlarda calisiyor.
   */
  const soruAraligiKosulu = sql`case when ${gonderi.yazarKimlik} <> ${RESMI_KULLANICI_KIMLIK} then true else (
    select count(h.kimlik) >= ${SORU_ICIN_HIKAYE_ESIGI} or bool_and(onceki.tarih is null)
    from (select max(p.olusturma_tarihi) as tarih from gonderi p
          where p.yazar_kimlik = ${RESMI_KULLANICI_KIMLIK} and p.ust_gonderi_kimlik is null
            and p.silinme_tarihi is null and p.olusturma_tarihi < ${gonderi.olusturmaTarihi}) as onceki
    left join gonderi h on onceki.tarih is not null
      and h.ust_gonderi_kimlik is null and h.silinme_tarihi is null and h.gizlenme_tarihi is null
      and h.yazar_kimlik <> ${RESMI_KULLANICI_KIMLIK}
      and h.olusturma_tarihi > onceki.tarih and h.olusturma_tarihi < ${gonderi.olusturmaTarihi}
  ) end`;

  const duyguKosulu =
    kapsam.tur === "herkes" && kapsam.duygu
      ? // 47.4: ilk duygu YA DA ek duygulardan biri.
        or(
          eq(gonderi.duyguEtiketi, kapsam.duygu),
          sql`${kapsam.duygu}::duygu_etiketi = any(${gonderi.ekDuygular})`,
        )
      : undefined;

  /**
   * Bir FAZLA cekiyoruz: donen sayi `limit`i asiyorsa daha var demektir.
   * Ayri bir `count(*)` sorgusu atmaktan ucuz — neon-http'de her sorgu ayri
   * bir HTTP turu.
   */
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
      bendeOlmadiSayisi: gonderi.bendeOlmadiSayisi,
      yanitSayisi: gonderi.yanitSayisi,
      ilkYanitZamani: gonderi.ilkYanitZamani,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
      baslikGonderiSayisi: baslik.gonderiSayisi,
      isaretliMi: kullaniciKimlik
        ? sql<boolean>`${bende.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
      bendeOlmadiIsaretliMi: kullaniciKimlik
        ? sql<boolean>`${bendeOlmadi.kullaniciKimlik} is not null`
        : sql<boolean>`false`,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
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
        // Yalnizca ana hikayeler — yanitlar akista tek basina gorunmuyor.
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),
        devam
          ? sql`(${gonderi.olusturmaTarihi}, ${gonderi.kimlik}) < (${devam.tarih.toISOString()}::timestamptz, ${devam.kimlik}::uuid)`
          : undefined,
        /**
         * Engelleme suzgeci — tanim `engelleme-suzgeci.ts`te, tek yerde.
         * Oturumsuz ziyaretcide filtre hic kurulmuyor.
         */
        engellemeDisi(kullaniciKimlik, gonderi.yazarKimlik),
        kapsamKosulu,
        duyguKosulu,
        soruAraligiKosulu,
      ),
    )
    .orderBy(desc(gonderi.olusturmaTarihi), desc(gonderi.kimlik))
    .limit(limit + 1);

  const dahaVar = satirlar.length > limit;
  const sayfa = dahaVar ? satirlar.slice(0, limit) : satirlar;
  const son = sayfa.at(-1);

  return {
    hikayeler: sayfa.map((s) => ({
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
      yanitSayisi: s.yanitSayisi,
      // Akista yanitlar acilmiyor: kart baslik sayfasina goturuyor.
      yanitlar: [],
      yanitBekliyorMu: s.ilkYanitZamani === null,
      benimMi: kullaniciKimlik !== null && s.yazarKimlik === kullaniciKimlik,
      ornekMi: ornekMi(s.yazarKimlik),
      dunyadanMi: dunyadanMi(s.yazarKimlik),
      resmiMi: resmiMi(s.yazarKimlik),
      olusturmaTarihi: s.olusturmaTarihi,
      baslikMetni: s.baslikMetni,
      baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
      baslikKanitSayisi: resmiMi(s.yazarKimlik) ? null : baslikKaniti(s.baslikGonderiSayisi),
    })),
    sonrakiImlec: dahaVar && son ? `${son.olusturmaTarihi.toISOString()}|${son.kimlik}` : null,
  };
}

/**
 * Site haritasi icin TUM yayinlanabilir basliklar (C1).
 *
 * ⚠️ `gundemBasliklari` DEGIL — o sayfalanmis bir vitrin (20 kayit,
 * `sonHareketTarihi`ne gore). Site haritasi vitrin degil ENVANTER: bir
 * basligin haritada olmamasi, arama motorunun onu hic bulamamasi demek.
 *
 * ⚠️ BOS BASLIKLAR DISARIDA (`gonderiSayisi >= 1`). Altinda hicbir hikaye
 * olmayan bir baslik, arama sonucundan gelen ziyaretciye bos bir sayfa
 * gosterir — bu urunde bos sayfa yalnizca hayal kirikligi degil
 * KARSI-KANITTIR ("demek buraya kimse yazmamis").
 *
 * ⚠️ SINIRSIZ DEGIL: `SITEMAP_SINIRI` protokolun 50.000 satir sinirinin
 * cok altinda ve sorgunun kacmasini engelliyor. Sinira yaklasildiginda
 * harita BOLUNMELI (`sitemap.ts` dizini + `generateSitemaps`), sessizce
 * kirpilmamali — o yuzden asildiginda gunluge uyari yaziliyor.
 */
const SITEMAP_SINIRI = 5000;

export async function sitemapBasliklari(): Promise<
  Array<{ kimlik: string; metin: string; sonHareketTarihi: Date }>
> {
  const satirlar = await db
    .select({
      kimlik: baslik.kimlik,
      metin: baslik.metin,
      sonHareketTarihi: baslik.sonHareketTarihi,
    })
    .from(baslik)
    .where(and(isNull(baslik.silinmeTarihi), gte(baslik.gonderiSayisi, 1)))
    .orderBy(desc(baslik.sonHareketTarihi))
    .limit(SITEMAP_SINIRI + 1);

  if (satirlar.length > SITEMAP_SINIRI) {
    console.warn(
      `[sitemap] Baslik sayisi ${SITEMAP_SINIRI} sinirini asti — harita ` +
        `BOLUNMELI (generateSitemaps). Simdilik en taze ${SITEMAP_SINIRI} baslik.`,
    );
  }

  return satirlar.slice(0, SITEMAP_SINIRI);
}

/**
 * SABITLENMIS RESMI BASLIK — geri bildirim kanali (KARARLAR.md 14.2 · C2).
 *
 * ⚠️ AKISIN SIRALAMASINA DOKUNMUYOR.
 *
 * 22.4: akis ters kronolojik ve baska hicbir sinyal yok. Resmi baslik akisin
 * ICINE karistirilmiyor; akisin USTUNDE, gorsel olarak farkli bir seritte
 * duruyor. Boylece "sabitlenmis icerik" bir SIRALAMA ayricaligi olmuyor —
 * akisin sozu bozulmuyor.
 *
 * ⚠️ TEK BASLIK. Cogul olsaydi bir "one cikanlar" bolumu olurdu ve 9.6'nin
 * yasakladigi editoryel siralama geri gelirdi. `limit(1)`.
 */
export async function resmiBaslik(): Promise<BaslikOzeti | null> {
  const [satir] = await db
    .select({
      kimlik: baslik.kimlik,
      metin: baslik.metin,
      slug: baslik.slug,
      gonderiSayisi: baslik.gonderiSayisi,
      sonHareketTarihi: baslik.sonHareketTarihi,
    })
    .from(baslik)
    .where(and(eq(baslik.resmiMi, true), isNull(baslik.silinmeTarihi)))
    .orderBy(desc(baslik.sonHareketTarihi))
    .limit(1);

  if (!satir) return null;

  return {
    kimlik: satir.kimlik,
    metin: satir.metin,
    slug: satir.slug,
    /**
     * ⚠️ Esik BURADA DA gecerli (11.2). Resmi baslik olmasi sayiyi ayricalikli
     * yapmiyor: "Bunu yasayan 2 kisi" burada da karsi-kanit uretir.
     */
    yasayanSayisi: baslikKaniti(satir.gonderiSayisi),
    sonHareketTarihi: satir.sonHareketTarihi,
  };
}
