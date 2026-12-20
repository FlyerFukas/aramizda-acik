import "server-only";

import { and, asc, eq, isNull, lte, ne, sql } from "drizzle-orm";

import { kuyrukEsigi } from "@/lib/kuyruk-zaman";
import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { db } from "@/lib/db";
import { baslik, bende, bendeOlmadi, gonderi, user } from "@/lib/db/schema";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { bendeKaniti } from "@/lib/kanit";
import { slugYolu } from "@/lib/slug";
import type { HikayeOzeti } from "@/lib/sorgular/baslik";
import { YANIT_GARANTISI } from "@/lib/yapilandirma";
import { dunyadanMi, ORNEK_ONEKI, ornekMi } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK, resmiMi } from "@/lib/resmi";

/**
 * Yanit kuyrugu — KANCA-DONGUSU.md 7.1 KATMAN 2.
 *
 * ⚠️ BU DOSYA KUZEY YILDIZININ IKINCI GARANTI KATMANIDIR.
 * "Cevapsiz gonderi orani %0" hedefi, 30 dakikadir yanit almamis bir hikayenin
 * BIRININ ONUNE CIKMASIYLA tutuyor. Katman 1 (baslik takibi) bugun olu:
 * `baslik_takip` tablosu tamamen bos ve `kullanici_profil.son_aktif` uygulama
 * kodunda hic yazilmiyor. Yani su an tek calisan garanti katmani BURASI.
 *
 * ── IZLEYEN KIMLIGI NEDEN ZORUNLU (nullable DEGIL) ────────────────────────
 * Bu urunde yapilabilecek EN PAHALI HATA, bir kisinin kendi hikayesini "yanit
 * bekleyenler" baglaminda gormesidir — "kimse seninle ilgilenmedi" demenin
 * baska bir yolu. Filtre `yazar_kimlik <> izleyen`.
 *
 * `izleyenKimlik` bilerek `string`, `string | null` DEGIL: nullable olsaydi
 * filtre KOSULLU olurdu ve bir gun biri Katman 3 icin `null` gecerdi. O anda
 * hata derleme zamaninda degil, kullanicinin ekraninda ortaya cikardi.
 * Katman 3 (moderator paneli) bu fonksiyonu CAGIRMAYACAK — ayri bir fonksiyon
 * yazilacak ve ortak olan yalnizca WHERE yuklemi olacak, SELECT asla:
 * Katman 3'te anonimlik maskesi kalkiyor ve ayni projeksiyonu paylasmak,
 * gercek kullanici adini kullanici yuzeyine sizdirabilecek tek mekanizma olur
 * (KARARLAR.md 9.4).
 */

export type KuyrukSatiri = {
  hikaye: HikayeOzeti;
  /** Okuyucu hangi baslikta oldugunu bilmeden yanit yazamaz. */
  baslikMetni: string;
  baslikYolu: string;
};

export async function yanitBekleyenler(izleyenKimlik: string): Promise<KuyrukSatiri[]> {
  const simdi = new Date();
  const esik = kuyrukEsigi(simdi);

  /**
   * HAVUZ — en uzun bekleyenler.
   *
   * Siralama IHTIYAC sirasi, populerlik degil (KARARLAR.md 9.3): en az ilgi
   * goren en onde. Ama havuz dogrudan ekrana basilmiyor; asagidaki dagitim
   * adimi araya giriyor.
   */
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
      olusturmaTarihi: gonderi.olusturmaTarihi,
      /**
       * ⚠️ ACIK TAKMA AD ZORUNLU.
       *
       * `gonderi.kimlik` ve `baslik.kimlik` alt sorguda ayni ada ("kimlik")
       * dusuyor ve Postgres "column reference is ambiguous" ile reddediyor.
       * Drizzle'in nesne anahtari yalnizca DIS projeksiyonu adlandiriyor, alt
       * sorgunun kolon adini degil.
       */
      baslikKimlik: sql<string>`${baslik.kimlik}`.as("kuyruk_baslik_kimlik"),
      baslikMetni: sql<string>`${baslik.metin}`.as("kuyruk_baslik_metin"),
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        // Yalnizca ana hikayeler — yanitlarin kendi kuyrugu yok.
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        // Otomatik gizlenmis icerik kuyruga girmiyor (KARARLAR.md 18.6).
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),

        /*
          ORNEK HIKAYE KUYRUGA GIRMEZ (KARARLAR.md 46.7). Kuyrugun isi gercek
          birinin cevapsiz kalmamasi; ornek hikayeye yanit yazmak kimseye
          ulasmiyor. Eskiden oturum acan kisinin ana sayfasinin tepesini
          haftalik ornekler dolduruyor, en yeni gercek hikayeyi asagi itiyordu.
        */
        sql`not starts_with(${gonderi.yazarKimlik}, ${ORNEK_ONEKI})`,

        /**
         * KUYRUGUN TANIMI: henuz BASKASINDAN yanit almamis.
         *
         * `ilk_yanit_zamani` yalnizca baskasinin yaniti geldiginde yaziliyor
         * (yanit.ts, Kapi 0 — kendi yanitin sayilmaz). Yani kisi kendi
         * hikayesine yorum yapmis olsa bile hikaye kuyrukta kalir; dogru olan
         * da bu, cunku ona kimse ULASMAMIS.
         */
        isNull(gonderi.ilkYanitZamani),

        // 30 dakika kurali.
        lte(gonderi.olusturmaTarihi, esik),

        /**
         * PISMANLIK SIGORTASI (KANCA-DONGUSU.md 5.5).
         *
         * Geri alma penceresi kapanmadan hikaye baskalarinin onune cikmasin.
         * Bugun `kuyrugaDusmeDakika` (30) > `GERI_ALMA_DAKIKA` (10) oldugu icin
         * ust kosul bunu zaten kapsiyor; yine de acikca yaziliyor — birinin
         * esigi dusurmesi sessiz bir ihlal uretmesin.
         */
        lte(gonderi.geriAlmaBitis, simdi),

        /** ⚠️ YAZAR KORUMASI — bu satir kalkarsa urun kendini vurur. */
        ne(gonderi.yazarKimlik, izleyenKimlik),

        /**
         * ENGELLEME — IKI YON BIRDEN.
         *
         * Tek yon yetmiyor: izleyen yazari engellemis olabilir (icerigi
         * gormemeli) ya da yazar izleyeni engellemis olabilir (ondan yanit
         * almamali). Kuyruk ikinci durumda yanit daveti gosterirse, yazilan
         * yanit yazarin gormek istemedigi kisiden gelir.
         */
        // Resmi "gunun sorusu" bir hikaye degil (42.2).
        ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),

        engellemeDisi(izleyenKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(asc(gonderi.olusturmaTarihi))
    .limit(YANIT_GARANTISI.kuyrukHavuzu)
    .as("havuz");

  /**
   * DAGITIM — herkes ayni hikayeye yigilmasin.
   *
   * `md5(hikaye_kimligi || izleyen_kimligi)` izleyiciye ozel ama SABIT bir
   * sira uretiyor: ayni kisi sayfayi yenileyince ayni hikayeleri goruyor
   * (kart altindan kaymiyor), farkli kisiler farkli hikayeleri goruyor.
   *
   * Rastgelelik havuzun ICINDE — havuza girmek hala en uzun beklemis olmaya
   * bagli. Bu bir "kesfet" ozelligi degil, kit olan dikkati dagitma araci.
   */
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
      olusturmaTarihi: havuz.olusturmaTarihi,
      baslikKimlik: havuz.baslikKimlik,
      baslikMetni: havuz.baslikMetni,
      bendeIsaretliMi: sql<boolean>`${bende.kullaniciKimlik} is not null`,
      bendeOlmadiIsaretliMi: sql<boolean>`${bendeOlmadi.kullaniciKimlik} is not null`,
    })
    .from(havuz)
    .leftJoin(user, eq(user.id, havuz.yazarKimlik))
    .leftJoin(
      bende,
      and(eq(bende.gonderiKimlik, havuz.kimlik), eq(bende.kullaniciKimlik, izleyenKimlik)),
    )
    .leftJoin(
      bendeOlmadi,
      and(
        eq(bendeOlmadi.gonderiKimlik, havuz.kimlik),
        eq(bendeOlmadi.kullaniciKimlik, izleyenKimlik),
      ),
    )
    .orderBy(sql`md5(${havuz.kimlik}::text || ${izleyenKimlik})`)
    .limit(YANIT_GARANTISI.kuyrukGosterim);

  return satirlar.map((s) => ({
    baslikMetni: s.baslikMetni,
    baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
    hikaye: {
      kimlik: s.kimlik,
      // Anonimse ad HIC disari cikmiyor (KARARLAR.md 9.4).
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
      bendeIsaretliMi: Boolean(s.bendeIsaretliMi),
      bendeOlmadiHamSayi: s.bendeOlmadiSayisi,
      bendeOlmadiIsaretliMi: Boolean(s.bendeOlmadiIsaretliMi),
      yanitSayisi: 0,
      /**
       * YANITLAR BILEREK BOS — sorgu tasarrufu degil, SIZINTI KAPATMA.
       *
       * Kuyruk satirinda tanim geregi baskasindan yanit yok; olabilecek tek
       * yanit YAZARIN KENDI yanitidir (o `ilk_yanit_zamani` yazmiyor). Onu
       * burada gostermek, uretebilecegimiz "kimse donmemis" sinyaline en yakin
       * sey olurdu: bir insanin kendi kendine konustugu bir kart. Okuyucu
       * baslik sayfasina gecerse zaten tam gercegi goruyor.
       */
      yanitlar: [],
      /**
       * Kartta "bekliyor" rozeti YOK — bu bayrak hesaplaniyor ama hicbir yerde
       * tuketilmiyor ve burada da tuketilmiyor. Damga yasagi (KARARLAR.md 13):
       * damga okuyucuya davet gibi gorunse de YAZARA "kimse seninle
       * ilgilenmedi" mesaji verir.
       */
      yanitBekliyorMu: true,
      // Sorgu zaten yazarin kendi hikayelerini disarida birakiyor.
      benimMi: false,
      ornekMi: ornekMi(s.yazarKimlik),
      dunyadanMi: dunyadanMi(s.yazarKimlik),
      resmiMi: resmiMi(s.yazarKimlik),
      olusturmaTarihi: s.olusturmaTarihi,
    },
  }));
}

/**
 * Olcum sayaci — kuyrukta kac hikaye var.
 *
 * ⚠️ KULLANICI YUZEYINE ASLA CIKMAZ. `scripts/kuzey-yildizi.ts` ve ileride
 * moderator paneli icin. Ekranda sayi gostermek her buyuklukte zararli:
 * kucuk sayi buranin issiz oldugunu soyler (asagi yonlu sosyal kanit), buyuk
 * sayi okuyucuya bir borc kuyrugu verir (6.3 + 9.6).
 *
 * Ayrica `count(*)` LIMIT'ten faydalanmaz, her zaman tum eslesen kumeyi gezer
 * — her sayfa yuklemesinde cagrilacak bir sey degil.
 *
 * Eskiden `eylemler/yanit.ts` icindeydi; o dosya `"use server"` oldugu icin
 * bu sayac oturum kontrolsuz bir public POST ucu olarak disari aciliyordu.
 */
export async function yanitBekleyenSayisi(): Promise<number> {
  const [satir] = await db
    .select({ sayi: sql<number>`count(*)::int` })
    .from(gonderi)
    .where(
      and(
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(gonderi.ilkYanitZamani),
        lte(gonderi.olusturmaTarihi, kuyrukEsigi()),
      ),
    );

  return satir?.sayi ?? 0;
}
