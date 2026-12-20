import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { baslik } from "./baslik";
import { user } from "./kimlik";
import { guncellemeTarihi, olusturmaTarihi, silinmeTarihi } from "./ortak";

/**
 * Duygu etiketi — kademeli ifsanin 1. asamasi (KANCA-DONGUSU.md 5.4).
 *
 * Kullanicinin en kit kaynagi "sosyal sapkinlik": paylasmak norm disi
 * hissettiriyor. Bu yuzden yazmak zorunlu degil — tek bir etiket secmek
 * gecerli bir gonderidir.
 *
 * Gorunen metin `messages/*.json` dosyasindan geliyor.
 *
 * ⚠️ KAYNAK LISTE `src/lib/yapilandirma.ts` icindeki `DUYGULAR` (44.4).
 * Burasi onun veritabani karsiligi ve IKISI ELLE ESLESIYOR (sira dahil);
 * `tests/birim/duygu-denetimi.test.ts` ayrismayi dusuruyor. Yeni deger
 * SONA eklenir: `ALTER TYPE ... ADD VALUE` sona ekliyor.
 */
export const duyguEtiketi = pgEnum("duygu_etiketi", [
  "yorgun",
  "ofkeli",
  "hayal_kirikligi",
  "utanmis",
  "yalniz",
  "kaygili",
  "pismanlik",
  "kararsiz",
  "umutlu",
  "rahatlamis",
  "minnettar",
]);

/**
 * Gonderi — hem ana hikaye hem yanit.
 *
 *   ust_gonderi_kimlik IS NULL   -> ana hikaye
 *   ust_gonderi_kimlik dolu      -> o hikayeye yanit
 *
 * Tek tablo tutuldu cunku yanitlar da "ben de" alabiliyor ve ayni moderasyon
 * akisindan geciyor.
 */
export const gonderi = pgTable(
  "gonderi",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),

    baslikKimlik: uuid("baslik_kimlik")
      .notNull()
      .references(() => baslik.kimlik, { onDelete: "cascade" }),

    ustGonderiKimlik: uuid("ust_gonderi_kimlik").references((): AnyPgColumn => gonderi.kimlik, {
      onDelete: "cascade",
    }),

    /**
     * KARARLAR.md 9.4: yazar kimligi HER ZAMAN kaydedilir.
     * Anonimlik bir GORUNTULEME karari, bir veri silme karari degil.
     * Moderator panelinde gercek kimlik gorunur.
     */
    yazarKimlik: text("yazar_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    /** KARARLAR.md 9.4: VARSAYILAN ACIK. */
    anonimMi: boolean("anonim_mi").notNull().default(true),

    /**
     * Kademeli ifsa (KANCA-DONGUSU.md 5.4):
     *   asama 1  duygu_etiketi   — ana hikayede zorunlu, yanitta opsiyonel
     *   asama 2  tek_cumle       — opsiyonel
     *   asama 3  govde           — opsiyonel
     *
     * "1. asamada durmak gecerli bir gonderidir" karari geregi govde nullable.
     * Ana hikayede duygu etiketi zorunlulugu uygulama katmaninda (zod) —
     * DB'de CHECK kisiti yok, cunku sema henuz canli bir veritabaninda
     * dogrulanmadi. Canli dogrulamadan sonra eklenebilir.
     */
    duyguEtiketi: duyguEtiketi("duygu_etiketi"),
    /**
     * EK DUYGULAR (KARARLAR.md 47.4) — ilk secilen `duygu_etiketi`nde, en
     * fazla iki tane daha burada. Bos dizi = tek duygulu hikaye (eski
     * hikayelerin hepsi). Suzgec ikisine birden bakiyor (akis.ts).
     */
    ekDuygular: duyguEtiketi("ek_duygular")
      .array()
      .notNull()
      .default(sql`'{}'::duygu_etiketi[]`),
    tekCumle: text("tek_cumle"),
    govde: text("govde"),

    /**
     * RUMUZ (KARARLAR.md 67.1) — yaziya ozel imza, yalniz anonim ana yazida.
     * Hesaba bagli DEGIL: rumuzlar uzerinden bir kisinin yazilari
     * birbirine baglanamasin. NULL = "anonim".
     */
    rumuz: text("rumuz"),
    /**
     * KUNYE (67.2) — ne kadar surdu, nerede, hangi yil. Uclu de istege bagli.
     * Sure ve yer SABIT LISTEDEN (`KUNYE_SURELERI`, `KUNYE_YERLERI`); liste
     * dogrulamasi zod'da, yeni deger goc istemesin.
     */
    kunyeSure: text("kunye_sure"),
    kunyeYer: text("kunye_yer"),
    kunyeYil: smallint("kunye_yil"),
    /** 76: kacinci denemeydi; sabit listeden (`KUNYE_DENEMELERI`). */
    kunyeDeneme: text("kunye_deneme"),

    /** "Bunu yasayan X kisi" — `bende` tablosundan beslenen sayac. */
    bendeSayisi: integer("bende_sayisi").notNull().default(0),

    /**
     * "Bende olmadi" — "ben de"nin KARSI KUTBU (KARARLAR.md 19).
     *
     * `bende_olmadi` tablosundan besleniyor. Iki sayac da BAGIMSIZ gosteriliyor:
     * oran, yuzde, net skor YOK — o an siralama davetine donerdi (9.6).
     */
    bendeOlmadiSayisi: integer("bende_olmadi_sayisi").notNull().default(0),

    yanitSayisi: integer("yanit_sayisi").notNull().default(0),

    /**
     * YANIT OYU SAYACLARI — KARARLAR.md 18.
     *
     * ⚠️ BU IKI SAYI ISTEMCIYE ASLA GONDERILMEZ.
     * Sorgu katmani bunlardan TURETILMIS bir durum uretiyor
     * ("dogrulandi" | "notr" | "katlanmis") ve ekrana yalnizca o cikiyor.
     * Sayi gorunur oldugu an skor olur, skor siralama davetidir, siralama da
     * 9.6'nin yasakladigi yarismayi uretir. Ayrica "-3" gibi kucuk bir sayi
     * 11.2'nin esik kuralini cignerdi.
     *
     * Yalnizca YANITLARDA (ust_gonderi_kimlik dolu) anlamli; ana hikayelerde
     * her zaman 0 kalir.
     *
     * ⚠️ 18.1 "hikayede asagi oy yok" diyordu; 19 bunu DEGISTIRDI. Ama hikayeye
     * gelen karsi kutup BU SAYAC DEGIL: ayri bir mekanizma (`bende_olmadi`),
     * cunku anlami da farkli — "katilmiyorum" bir yargi, "bende olmadi" bir
     * beyan. Ikisi karistirilmamali.
     */
    olumluOySayisi: integer("olumlu_oy_sayisi").notNull().default(0),
    olumsuzOySayisi: integer("olumsuz_oy_sayisi").notNull().default(0),

    /**
     * KUZEY YILDIZI (KARARLAR.md 9.5).
     *
     * Cevapsiz gonderi orani %0 hedefinin olcum alani.
     * NULL ve olusturma tarihi 30 dakikayi gectiyse -> yanit kuyruguna dusuyor.
     * Medyan hedefi: < 30 dakika.
     */
    ilkYanitZamani: timestamp("ilk_yanit_zamani", { withTimezone: true }),

    /**
     * Pismanlik sigortasi (KANCA-DONGUSU.md 5.5) — 10 dakikalik geri alma
     * penceresi. Bu tarihe kadar gonderi tamamen kaldirilabilir.
     */
    geriAlmaBitis: timestamp("geri_alma_bitis", { withTimezone: true }).notNull(),

    /**
     * OTOMATIK GIZLEME — KARARLAR.md 18.6.
     *
     * `silinme_tarihi`nden AYRI ve bilerek oyle:
     *   silinme_tarihi   -> icerik kaldirildi (yumusak silme, kalici niyet)
     *   gizlenme_tarihi  -> sikayet esigi asildi, INCELEME BEKLIYOR
     *
     * Geri alinabilir olmasi sart: moderator tek tikla temizleyebilmeli.
     * Ayni alani kullansaydik "otomatik gizlendi" ile "moderator sildi"
     * ayirt edilemezdi ve yanlis bir otomatik gizleme kalici bir silme gibi
     * gorunurdu — savunmasiz icerikte kabul edilemez.
     */
    gizlenmeTarihi: timestamp("gizlenme_tarihi", { withTimezone: true }),

    /**
     * ANA SAYFADA SABITLENDI (KARARLAR.md 62). Yalnizca yonetici, `/yonetim`
     * panelinden; en fazla `SABIT_EN_COK` hikaye. Doluysa hikaye akisin
     * ustunde "Sabitlenenler" bolumunde gorunur ve akisin kendisinden cikar
     * (iki kez gorunmesin). Silinen ya da gizlenen hikaye bolumden kendiliginden
     * duser.
     */
    sabitlenmeTarihi: timestamp("sabitlenme_tarihi", { withTimezone: true }),

    /**
     * SITENIN EN BASINA KONDU (KARARLAR.md 80). Sabitlenmisin ust kademesi:
     * en fazla bir yazi, ana sayfanin tepesinde ve buyuk. Doluysa
     * `sabitlenmeTarihi` de doludur.
     */
    basaKonmaTarihi: timestamp("basa_konma_tarihi", { withTimezone: true }),

    olusturmaTarihi: olusturmaTarihi(),
    guncellemeTarihi: guncellemeTarihi(),
    silinmeTarihi: silinmeTarihi(),
  },
  (t) => [
    index("gonderi_baslik").on(t.baslikKimlik, t.olusturmaTarihi),
    index("gonderi_ust").on(t.ustGonderiKimlik),
    index("gonderi_yazar").on(t.yazarKimlik),
    /**
     * Yanit kuyrugu taramasi — kuzey yildizi Katman 2 (KANCA-DONGUSU.md 7.1).
     *
     * ⚠️ KISMI (partial) INDEKS — ve bu bir optimizasyon degil, DUZELTME.
     *
     * Onceki hali `(ilk_yanit_zamani, olusturma_tarihi)` uzerinde duz bir
     * indeksti ve YAPISAL OLARAK BOZUKTU: `ilk_yanit_zamani` yalnizca ANA
     * hikayelere yaziliyor (yanit.ts), yanitlarda hicbir zaman dolmuyor. Yani
     * indeksin "IS NULL" bolmesi = veritabanindaki TUM yanitlar + yanitsiz
     * hikayeler. Kuzey yildizi tuttukca yanitsiz hikaye sayisi sifira gider ama
     * yanit sayisi sinirsiz buyur — indeks URUN BASARILI OLDUKCA KOTULESIR.
     *
     * Kismi indeks yalnizca "su an cevapsiz ana hikayeler"i tutuyor: saglikli
     * bir uründe onlarca satir. Hikaye ilk yanitini alinca satir indeksten
     * DUSUYOR. `olusturma_tarihi` tek kolon oldugu icin "en uzun bekleyen once"
     * siralamasi da ek sirlama olmadan dogrudan indeksten geliyor.
     *
     * NOT: 30 dakika esigi predicate'e KONAMAZ — `now()` immutable degil.
     * Gerek de yok: kosul ayni kolon uzerinde bir aralik taramasi.
     */
    index("gonderi_yanit_kuyrugu")
      .on(t.olusturmaTarihi)
      .where(
        sql`${t.ustGonderiKimlik} is null and ${t.silinmeTarihi} is null and ${t.ilkYanitZamani} is null`,
      ),
  ],
);

/**
 * "Ben de" — bu urunun cekirdek etkilesimi (KARARLAR.md 9.3).
 *
 * Tablo adi bilerek `begeni` DEGIL:
 *   begeni  -> populerlik olcer, siralama uretir, karsilastirma dogurur
 *   ben de  -> yalniz olmadiginin kaniti, dayanisma uretir
 *
 * Bilesik birincil anahtar ayni kullanicinin iki kez isaretlemesini engelliyor.
 */
export const bende = pgTable(
  "bende",
  {
    gonderiKimlik: uuid("gonderi_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),
    kullaniciKimlik: text("kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.gonderiKimlik, t.kullaniciKimlik] }),
    index("bende_kullanici").on(t.kullaniciKimlik),
  ],
);

/**
 * "Bende olmadi" — "ben de"nin KARSI KUTBU (KARARLAR.md 19).
 *
 * ⚠️ BU BIR ASAGI OY DEGIL, IKINCI BIR BEYAN.
 * Iki dugme de BIRINCI TEKIL SAHIS: biri "bunu ben de yasadim", digeri "bende
 * oyle olmadi". Ikisi de oy verenin KENDISI hakkinda konusuyor; hicbiri yazar
 * hakkinda hukum vermiyor. Simetrik karsitlik bu yuzden guvenli.
 *
 * Neden ayri tablo, neden `bende`ye `yon` kolonu degil: `bende` canli veri
 * tutuyor, bildirim katmani ve `kanit.ts` ondan besleniyor. Var olan tabloya
 * isaret degistiren bir kolon eklemek, -1 satirlarinin yanlislikla "kanit"
 * sayilmasi riskini her sorguya tasirdi. Ayri tablo bu riski yapisal olarak
 * kapatiyor.
 *
 * ⚠️ KARSILIKLI DISLAMA UYGULAMA KATMANINDA: bir kullanici ayni gonderide hem
 * `bende` hem `bende_olmadi` satirina sahip olamaz. Iki ayri tablo arasinda
 * CHECK kisiti kurulamadigi icin kural `eylemler/bende-olmadi.ts` ve
 * `eylemler/bende.ts` icinde, tek islemde uygulaniyor.
 */
export const bendeOlmadi = pgTable(
  "bende_olmadi",
  {
    gonderiKimlik: uuid("gonderi_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),
    kullaniciKimlik: text("kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.gonderiKimlik, t.kullaniciKimlik] }),
    index("bende_olmadi_kullanici").on(t.kullaniciKimlik),
  ],
);

/**
 * Yanit oyu — CIFT EKSEN (KARARLAR.md 18).
 *
 * ⚠️ YALNIZCA YANITLARA VERILIR. Hikayede asagi oy YOK ve olmayacak (18.1):
 * hikaye YASANMISLIKTIR, yanlislanamaz; yanit IDDIADIR, yanlislanabilir.
 * Asagi oy almis bir hikaye KARSI-KANITTIR ve bu urunun tek isini bozar.
 *
 * Kisit uygulama katmaninda zorlaniyor (zod + sorgu + eylem): oy verilen
 * satirin `ust_gonderi_kimlik`i DOLU olmak zorunda. Veritabani seviyesinde
 * ifade edilemiyor cunku kosul BASKA bir satirin alanina bakiyor.
 *
 * `iyi_geldi`den FARKI (18.2):
 *   iyi_geldi  -> yalnizca hikaye sahibi verir, "bu bana iyi geldi" der,
 *                 kademeyi besler, gorunur sayaci yok (15.5)
 *   yanit_oyu  -> herkes verir, "bu dogru / bu yanlis" der, yanit siralamasini
 *                 ve otomatik moderasyonu besler
 *
 * Bilesik birincil anahtar ayni kullanicinin iki kez oy vermesini engelliyor;
 * fikir degistirmek `yon` guncellemesi, yeni satir degil.
 */
export const yanitOyu = pgTable(
  "yanit_oyu",
  {
    yanitKimlik: uuid("yanit_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),
    kullaniciKimlik: text("kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    /** +1 katiliyorum · -1 katilmiyorum. Baska deger CHECK ile reddediliyor. */
    yon: integer("yon").notNull(),

    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.yanitKimlik, t.kullaniciKimlik] }),
    index("yanit_oyu_yanit").on(t.yanitKimlik),
    check("yanit_oyu_yon", sql`${t.yon} in (-1, 1)`),
  ],
);

/**
 * "Yanitin iyi geldi" — kademenin TEK besleyicisi (KARARLAR.md 9.2).
 *
 * "Ben de"den farki: `bende` bir hikayeye "ben de yasadim" der;
 * `iyi_geldi` bir YANITA "bu bana iyi geldi" der ve yalnizca hikaye sahibi
 * verebilir.
 *
 * `alan_kullanici_kimlik` ayrica tutuluyor: kademe sayaci bu alan uzerinden
 * artiyor, yaniti yazan kullaniciyi bulmak icin `gonderi` tablosuna gitmeye
 * gerek kalmiyor.
 */
export const iyiGeldi = pgTable(
  "iyi_geldi",
  {
    yanitKimlik: uuid("yanit_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),
    /** Hikaye sahibi — isareti veren. */
    verenKullaniciKimlik: text("veren_kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Yaniti yazan — destek sayaci artan kisi. */
    alanKullaniciKimlik: text("alan_kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.yanitKimlik, t.verenKullaniciKimlik] }),
    index("iyi_geldi_alan").on(t.alanKullaniciKimlik),
  ],
);

export type Gonderi = typeof gonderi.$inferSelect;
export type YeniGonderi = typeof gonderi.$inferInsert;
export type BenDe = typeof bende.$inferSelect;
export type BenDeOlmadi = typeof bendeOlmadi.$inferSelect;
export type IyiGeldi = typeof iyiGeldi.$inferSelect;
export type YanitOyu = typeof yanitOyu.$inferSelect;
