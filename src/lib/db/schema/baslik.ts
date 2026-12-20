import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./kimlik";
import { guncellemeTarihi, olusturmaTarihi, silinmeTarihi } from "./ortak";

/**
 * Baslik — urunun sosyal kanit birimi.
 *
 * KARARLAR.md 9.8: "Mulakattan elendim" basligi, altinda 212 gonderi ile
 * SOSYAL KANITIN KENDISIDIR. Eksi'nin baslik->entry omurgasi bu urun icin
 * yapisal olarak dogru secim.
 *
 * Sayac kanit diliyle gosterilecek:
 *   YANLIS  "Mulakattan elendim · 212 entry"
 *   DOGRU   "Mulakattan elendim · Bunu yasayan 212 kisi"
 */
/**
 * KONU — basligin ait oldugu hayat alani (KARARLAR.md 32.2).
 *
 * ⚠️ KAYNAK LISTE `src/lib/yapilandirma.ts` icindeki `KONULAR`. Burasi onun
 * veritabani karsiligi ve IKISI ELLE ESLESIYOR — Postgres enum'una deger
 * eklemek `ALTER TYPE ... ADD VALUE` yani ayri bir goc gerektiriyor.
 * `tests/birim/konu-denetimi.test.ts` ikisinin ayrismasini dusuruyor.
 *
 * ⚠️ Liste BUYUYEBILIR, DARALAMAZ: bir konu kalkarsa altindaki basliklar
 * gezinmede sahipsiz kalir.
 */
export const konuTuru = pgEnum("konu_turu", [
  "okul",
  "kariyer",
  "para",
  "aile",
  "iliskiler",
  "arkadaslik",
  "saglik",
  "sehir",
  "gelecek",
]);

export const baslik = pgTable(
  "baslik",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),

    metin: text("metin").notNull(),

    /** `slugYap()` ciktisi. URL `slugYolu(metin, kimlik)` ile uretiliyor. */
    slug: text("slug").notNull(),

    /** Kullanici silinirse baslik ayakta kalsin diye nullable. */
    acanKullaniciKimlik: text("acan_kullanici_kimlik").references(() => user.id, {
      onDelete: "set null",
    }),

    /**
     * KONU — GEZINME BIRIMI (KARARLAR.md 32.1).
     *
     * ⚠️ BASLIK ILK ACILIRKEN BIR KEZ SECILIYOR. O basliga yazan herkes
     * miras aliyor; mevcut basliga yazana hicbir yeni soru sorulmuyor.
     * Kullanicilarin cogu bu yoldan geciyor (B1 onerisi zaten mevcut
     * basliga yonlendiriyor), yani ek maliyet yalnizca yeni baslik acanda.
     *
     * ⚠️ NULLABLE VE OYLE KALACAK. 32 karari yazilmadan once acilmis
     * basliklarda bu alan bos; geriye donuk DOLDURMA YAPILMADI. Bir
     * basligin konusunu sonradan tahmin etmek uydurma veri uretmek olurdu
     * ve bu projede ayni sinifta iki hata zaten yasandi (tohumun
     * `ilkYanitZamani` ve `destekSayaci` uydurmasi). Bos konulu basliklar
     * `/kesfet`te "tumu" altinda gorunuyor.
     *
     * ⚠️ SIRALAMA SINYALI DEGIL (32.4 · 22.4). Akis ters kronolojik ve
     * baska hicbir sinyal tasimiyor; konu yalnizca FILTRE.
     */
    konu: konuTuru("konu"),

    /**
     * "Bunu yasayan X kisi" — SADECE ana hikayeler sayilir, yanitlar sayilmaz.
     * (gonderi.ust_gonderi_kimlik IS NULL olanlar)
     */
    gonderiSayisi: integer("gonderi_sayisi").notNull().default(0),

    /**
     * RESMI BASLIK — urunun kendi geri bildirim kanali (KARARLAR.md 14.2).
     *
     * ⚠️ BU BIR "ONE CIKAN ICERIK" ALANI DEGIL ve olmayacak.
     *
     * 14.2: geri bildirim icin AYRI BIR FORM yazilmadi; urun kendi
     * mekanigini kullaniyor. Oneriler birer gonderi, destek "ben de" ile
     * geliyor — yani hangi onerinin cok istendigi kendiliginden gorunuyor.
     *
     * ⚠️ 9.3'e AYKIRI DEGIL: burada siralama yok, TEK bir baslik var ve
     * icerigine gore degil ISLEVINE gore sabitlenmis. "Haftanin hikayesi"
     * ya da "one cikan baslik" olarak kullanilmasi 9.6 ihlalidir — akisin
     * siralamasi ters kronolojik kalacak (22.4).
     */
    resmiMi: boolean("resmi_mi").notNull().default(false),

    /** Akis siralamasi icin. */
    sonHareketTarihi: timestamp("son_hareket_tarihi", { withTimezone: true })
      .notNull()
      .defaultNow(),

    olusturmaTarihi: olusturmaTarihi(),
    guncellemeTarihi: guncellemeTarihi(),
    silinmeTarihi: silinmeTarihi(),
  },
  (t) => [
    uniqueIndex("baslik_slug_essiz").on(t.slug),
    index("baslik_son_hareket").on(t.sonHareketTarihi),

    /**
     * KONU FILTRESI (32.1) — `/kesfet` cipleri bu indeksi kullaniyor.
     *
     * ⚠️ BILESIK VE SIRASI ONEMLI: once `konu` (esitlik), sonra
     * `son_hareket_tarihi` (siralama). Tek basina `konu` indeksi filtreyi
     * hizlandirir ama siralamayi yine dosyada yaptirir.
     *
     * ⚠️ SIRALAMA SUTUNU YINE `son_hareket_tarihi` — konu bir siralama
     * sinyali DEGIL (22.4). Indeksin konuyu ONCE alması bir oncelik degil,
     * yalnizca esitlik suzgecinin indeks anahtarinda once gelmesi gerektigi
     * icin.
     */
    index("baslik_konu_hareket").on(t.konu, t.sonHareketTarihi),

    /**
     * BENZER BASLIK ARAMASI ICIN TRIGRAM INDEKSI (KARARLAR.md 14.1 · B1).
     *
     * ⚠️ ARAMA `metin` UZERINDE DEGIL `slug` UZERINDE.
     * `slugYap` Turkce harfleri katliyor ("İşten çıkarıldım" ->
     * "isten-cikarildim"). Trigram eslesmesini katlanmis surum uzerinde
     * yapinca aksan duyarsizligi BEDAVA geliyor: klavyesinde Turkce harf
     * olmayan ya da acelesi olan biri "isten cikarildim" yazdiginda da ayni
     * basligi buluyor. `metin` uzerinde arasaydik "çıkarıldım" ile
     * "cikarildim" iki ayri sey olurdu.
     *
     * NEDEN ONEMLI: bu indeks yoksa oneri gelmez, oneri gelmezse 50 kisi 50
     * ayri baslik acar ve hicbir baslik `KANIT.baslikSayimEsigi`(8) esigini
     * gecemez — "Bunu yasayan 40 kisi" cumlesi hic kurulamaz (14.1'deki risk
     * tablosu). Yani bu indeks bir hiz eniyilemesi degil, urunun tek isini
     * yapabilmesinin kosulu.
     *
     * `pg_trgm` eklentisi `0007` gocunde kuruluyor; indeks ondan sonra gelir.
     */
    index("baslik_slug_trgm").using("gin", sql`${t.slug} gin_trgm_ops`),
  ],
);

/**
 * Baslik takibi — KANCA-DONGUSU.md 7.1 eslestirme katmaninin girdisi.
 *
 * Yeni bir gonderi dustugunde, o basligi takip eden ve son 24 saatte aktif olan
 * kullanicilara oncelikli gosterilir. "Cevapsiz gonderi orani %0" hedefinin
 * birinci katmani bu tablo.
 */
export const baslikTakip = pgTable(
  "baslik_takip",
  {
    baslikKimlik: uuid("baslik_kimlik")
      .notNull()
      .references(() => baslik.kimlik, { onDelete: "cascade" }),
    kullaniciKimlik: text("kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.baslikKimlik, t.kullaniciKimlik] }),
    index("baslik_takip_kullanici").on(t.kullaniciKimlik),
  ],
);

export type Baslik = typeof baslik.$inferSelect;
export type YeniBaslik = typeof baslik.$inferInsert;
export type BaslikTakip = typeof baslikTakip.$inferSelect;

/**
 * SIRALAMA NOTU (KARARLAR.md 9.3)
 *
 * Baslik sayfasinin varsayilan siralamasi KRONOLOJIK veya "yanit bekleyen once".
 * "En cok ben-de alan" siralamasi icin alan/indeks BILEREK yok — siralama
 * yarisma uretir, yarisma sosyal karsilastirma uretir, o da bu urunun cozmeye
 * calistigi problemin ta kendisi.
 */
