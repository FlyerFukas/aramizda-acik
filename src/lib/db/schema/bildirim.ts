import { boolean, index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { baslik } from "./baslik";
import { gonderi } from "./gonderi";
import { user } from "./kimlik";
import { olusturmaTarihi } from "./ortak";

/**
 * Bildirimler — KANCA-DONGUSU.md 6.
 *
 * ⚠️ BU TABLO KUZEY YILDIZININ TESLIM MEKANIZMASI.
 * §7.1 Katman 1: yeni gonderi, basligi takip eden ve son 24 saatte aktif olan
 * kullanicilara oncelikli gosterilir. Bildirim yoksa yeni bir hikaye ortada
 * durur ve kimsenin haberi olmaz — cevapsiz gonderi orani ne olculebilir ne
 * dusurulebilir.
 */

/**
 * Bildirim turleri.
 *
 * ENUM BASTAN TAM YAZILDI — henuz tetikleyicisi olmayan turler dahil.
 * Postgres enum'una sonradan deger eklemek ayri bir goc demek; liste bugun
 * tamamlanirsa `iyi_geldi` isareti veya yildonumu isi geldiginde yalnizca
 * tetikleyici yazilir.
 *
 * TEPKI (kotadan muaf)  : bende, yanit, iyi_geldi, icerik_gizlendi
 * PROAKTIF (kotaya tabi): haftalik_kanit, takip_baslik, yildonumu
 *
 * `icerik_gizlendi` (KARARLAR.md 18.6) sonradan eklendi — Postgres enum'una
 * deger eklemek `ALTER TYPE ... ADD VALUE` gerektiriyor. TEPKI listesinde
 * cunku kullanicinin KENDI icerigine olan bir seyi haber veriyor: sessiz
 * kalmak, kisinin hikayesinin aciklamasiz yok olmasi demek olurdu.
 */
export const bildirimTuru = pgEnum("bildirim_turu", [
  "bende",
  "yanit",
  "iyi_geldi",
  "haftalik_kanit",
  "takip_baslik",
  "yildonumu",
  "icerik_gizlendi",
  // YONETIM (KARARLAR.md 54): yalnizca yoneticiye; yeni gercek hikaye ve
  // yeni sikayet. Kota ve sessiz saat kapilarina tabi degil.
  "yeni_hikaye",
  "yeni_sikayet",
]);

export const bildirim = pgTable(
  "bildirim",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),

    /** Bildirimi ALAN kisi. */
    alanKullaniciKimlik: text("alan_kullanici_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    tur: bildirimTuru("tur").notNull(),

    /**
     * Olayin gectigi gonderi. Proaktif bildirimlerde bos olabilir
     * (haftalik kanit cumlesi belirli bir gonderiye bagli degil).
     */
    kaynakGonderiKimlik: uuid("kaynak_gonderi_kimlik").references(() => gonderi.kimlik, {
      onDelete: "cascade",
    }),

    /**
     * ⏸️ KAPI 2 ve 4'un calistigi alan (KANCA-DONGUSU.md 6.5).
     *
     * Hemen gonderilecekse `now()`. Gonderi hala geri alma penceresindeyse
     * pencere sonuna, sessiz saatteyse (23:00-08:00) ertesi sabah 08:00'e
     * kuruluyor. Kuyruk taramasi bu alana bakiyor.
     */
    planlananZaman: timestamp("planlanan_zaman", { withTimezone: true }).notNull().defaultNow(),

    /** Kullaniciya fiilen iletildigi an (Pusher). Bos = henuz teslim edilmedi. */
    teslimZamani: timestamp("teslim_zamani", { withTimezone: true }),

    okunduMu: boolean("okundu_mu").notNull().default(false),

    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    /** Rozet sayaci: okunmamis bildirimler. */
    index("bildirim_alici_okunmamis").on(t.alanKullaniciKimlik, t.okunduMu),
    /** Bildirim listesi — en yeni ustte. */
    index("bildirim_alici_tarih").on(t.alanKullaniciKimlik, t.olusturmaTarihi),
    /** Teslim kuyrugu taramasi: zamani gelmis ve henuz iletilmemis olanlar. */
    index("bildirim_kuyruk").on(t.planlananZaman, t.teslimZamani),
  ],
);

export type Bildirim = typeof bildirim.$inferSelect;
export type YeniBildirim = typeof bildirim.$inferInsert;

/**
 * TAKIPCI BILDIRIMI ISI — fan-out'un KALICI kaydi (KARARLAR.md 25.4).
 *
 * ⚠️ BU TABLO BIR BORCUN KAPANMASI.
 *
 * Fan-out once gonderiyi paylasan kisinin istegi icinde, `after()` icinde bir
 * dongude yapiliyordu ve iki sessiz kusuru vardi:
 *
 *   1. YUZUNCU TAKIPCIDEN SONRASI DUSUYORDU. Sinir asilinca sunucu gunlugune
 *      bir uyari yaziliyordu — yani kullanici icin tamamen gorunmez. Takip
 *      dugmesi o kisilere verilmis bir sozdu ve tutulmuyordu.
 *   2. ISTEK OLURSE IS DE OLUYORDU. `after()` yanittan sonra kosuyor ama yine
 *      de o cagrinin omru icinde; sunucusuz ortamda islev erken sonlanirsa
 *      geriye HICBIR KAYIT kalmiyordu. Kimse bir seyin kaybedildigini
 *      bilemezdi.
 *
 * Simdi paylasim ANINDA yalnizca BU SATIR yaziliyor (tek yazma, O(1)) ve
 * gonderim ayri bir tahliye adiminda, imleci ilerleterek yapiliyor. Islem
 * yarida kalirsa imlec nerede kalindigini biliyor; is kaybolmuyor.
 *
 * ⚠️ `kaynak_gonderi_kimlik` CASCADE — bilincli ve Kapi 2 ile ayni mantik.
 * Yazar hikayeyi geri alirsa bekleyen fan-out isi de kendiliginden yok
 * oluyor. Takipcilere "yeni hikaye var" deyip bos sayfaya goturmuyoruz.
 */
export const takipBildirimIsi = pgTable(
  "takip_bildirim_isi",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),

    baslikKimlik: uuid("baslik_kimlik")
      .notNull()
      .references(() => baslik.kimlik, { onDelete: "cascade" }),

    /** Haber verilecek hikaye. Silinirse is de gider (Kapi 2 ile ayni mantik). */
    kaynakGonderiKimlik: uuid("kaynak_gonderi_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),

    /** Yazar kendi takip ettigi baslikta kendi gonderisini duymaz (Kapi 0). */
    yazarKimlik: text("yazar_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    /** Kapi 2 bunu bekliyor; `bildirimOlustur`a oldugu gibi veriliyor. */
    geriAlmaBitis: timestamp("geri_alma_bitis", { withTimezone: true }).notNull(),

    /**
     * IMLEC — en son haber verilen takipcinin `baslik_takip.olusturma_tarihi`
     * degeri. Bos = daha kimseye gonderilmedi.
     *
     * ⚠️ Sayfalama OFFSET ile DEGIL imlecle: arada yeni takipci eklenirse
     * offset kayar ve birileri ATLANIR. Atlanan takipci, sessizce tutulmamis
     * bir soz demek — bu tablonun var olma sebebi tam olarak o.
     */
    imlec: timestamp("imlec", { withTimezone: true }),

    tamamlandiMi: boolean("tamamlandi_mi").notNull().default(false),

    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    /** Tahliye taramasi: bitmemis isler, en eski once (adalet). */
    index("takip_isi_bekleyen").on(t.tamamlandiMi, t.olusturmaTarihi),
  ],
);

export type TakipBildirimIsi = typeof takipBildirimIsi.$inferSelect;
