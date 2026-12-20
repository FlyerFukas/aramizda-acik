import {
  boolean,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { gonderi } from "./gonderi";
import { user } from "./kimlik";
import { olusturmaTarihi } from "./ortak";

/**
 * Moderasyon — KARARLAR.md Bolum 2, Katman 3 ve 4.
 *
 * 9.1 NOTU: Filtre ICERIGE degil YANITA bakar. Olumsuz duygu iceriyor olmak
 * (basarisizlik, ofke, hayal kirikligi) bu urunun cekirdegi — sikayet sebebi
 * degil. Sikayet edilen sey yikici YANIT.
 */

export const sikayetSebebi = pgEnum("sikayet_sebebi", [
  "spam",
  "hakaret",
  /** 9.1: yikici yanit — "kendi sucun" tarzi. Icerigin kendisi degil. */
  "yikici_yanit",
  "yanlis_bilgi",
  "diger",
]);

export const sikayetDurumu = pgEnum("sikayet_durumu", [
  "beklemede",
  "incelendi_kaldi",
  "incelendi_gizlendi",
]);

export const sikayet = pgTable(
  "sikayet",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),

    /** Sikayet edilen gonderi. Baslik sikayeti icin ayri akis gerekirse eklenir. */
    gonderiKimlik: uuid("gonderi_kimlik")
      .notNull()
      .references(() => gonderi.kimlik, { onDelete: "cascade" }),
    sikayetEdenKimlik: text("sikayet_eden_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    sebep: sikayetSebebi("sebep").notNull(),
    aciklama: text("aciklama"),

    durum: sikayetDurumu("durum").notNull().default("beklemede"),
    inceleyenKimlik: text("inceleyen_kimlik").references(() => user.id, {
      onDelete: "set null",
    }),
    incelemeTarihi: timestamp("inceleme_tarihi", { withTimezone: true }),

    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    /**
     * Ayni kullanici ayni gonderiyi iki kez sikayet edemesin.
     * (Duz index yeterli degildi — ESSIZ olmasi gerekiyor; 12 Eyl duzeltildi.)
     */
    uniqueIndex("sikayet_essiz").on(t.gonderiKimlik, t.sikayetEdenKimlik),
    index("sikayet_gonderi").on(t.gonderiKimlik),
    index("sikayet_durum").on(t.durum, t.olusturmaTarihi),
  ],
);

/**
 * Engelleme ve sessize alma — KARARLAR.md Bolum 2, Katman 3.
 *
 *   engelle     -> icerigi gorunmez, bildirim gelmez
 *   sessize_al  -> icerigi gorunmez ama etkilesim kapanmaz
 */
export const engellemeTuru = pgEnum("engelleme_turu", ["engelle", "sessize_al"]);

export const engelleme = pgTable(
  "engelleme",
  {
    engelleyenKimlik: text("engelleyen_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    engellenenKimlik: text("engellenen_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tur: engellemeTuru("tur").notNull().default("engelle"),
    /**
     * ⚠️ ANONIMLIK MASKESI — engelleme ANONIM bir icerikten mi yapildi.
     *
     * Bu sutun olmadan engelleme listesi bir DEANONIMLESTIRME ARACI olurdu:
     * kullanici anonim bir gonderiden "engelle"ye basar, sonra ayarlardaki
     * listede o kisinin KULLANICI ADINI gorur. Yani "anonim" dugmesi
     * kimlik ogrenmenin yolu haline gelirdi — urunun en temel vaadinin
     * tersi (`src/icerik/yasal.ts` aydinlatma metni bunu acikca vaat ediyor).
     *
     * `true` ise arayuz ad yerine notr bir etiket gosteriyor.
     *
     * ⚠️ Ayni kisi hem anonim hem adiyla gorunur bir icerikten engellenirse
     * `false`a DUSUYOR: kullanici adi zaten biliyor, maskelemek bir sey
     * korumaz, yalnizca listeyi anlasilmaz yapar.
     */
    kaynakAnonimMi: boolean("kaynak_anonim_mi").notNull().default(false),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.engelleyenKimlik, t.engellenenKimlik] }),
    index("engelleme_engellenen").on(t.engellenenKimlik),
  ],
);

/**
 * Islem kaydi (audit log) — KARARLAR.md Bolum 2, Katman 4.
 *
 * "Kim neyi ne zaman sildi/gizledi/yasakladi." Geri almak ve tartismayi cozmek
 * icin sart. Anonim iceriklerde bu kayit ozellikle onemli.
 */
export const moderasyonKaydi = pgTable(
  "moderasyon_kaydi",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),
    /**
     * BILEREK NULLABLE + SET NULL.
     *
     * Moderator hesabi silinse bile "neyin ne zaman gizlendigi" kaydi ayakta
     * kalmali (KARARLAR.md Katman 4). CASCADE olsaydi hesap silinince denetim
     * izi de silinirdi — tam tersi gerekiyor.
     */
    moderatorKimlik: text("moderator_kimlik").references(() => user.id, {
      onDelete: "set null",
    }),
    /** "gonderi" | "baslik" | "kullanici" */
    hedefTur: text("hedef_tur").notNull(),
    hedefKimlik: text("hedef_kimlik").notNull(),
    /** "gizle" | "goster" | "sil" | "yasakla" | "yasak_kaldir" */
    islem: text("islem").notNull(),
    gerekce: text("gerekce"),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    index("moderasyon_kaydi_hedef").on(t.hedefTur, t.hedefKimlik),
    index("moderasyon_kaydi_moderator").on(t.moderatorKimlik, t.olusturmaTarihi),
  ],
);

/**
 * OZEL GERI BILDIRIM — "Bize yaz" (KARARLAR.md 14.2, ikinci kanal).
 *
 * ⚠️ NEDEN RESMI BASLIK YETMIYOR.
 *
 * 14.2 geri bildirimin asil yeri olarak sabitlenmis resmi basligi seciyor:
 * urun kendi mekanigini kullansin, oneriler gorunur olsun, "ben de" dogal
 * oylama yapsin. Ama ayni bolum sinirini da soyluyor: "Herkes fikrini
 * herkesin onunde soylemez."
 *
 * Bu urunde o sinir daha da keskin — burasi insanlarin en utandiklari seyi
 * yazdigi yer. "Su ozellik beni kotu hissettirdi" demek, herkesin onunde
 * soylenmesi zor bir cumle.
 *
 * ⚠️ `sikayet` TABLOSUNDAN AYRI ve bilerek. Sikayet bir ICERIK hakkinda ve
 * moderasyon esigini besliyor; geri bildirim URUN hakkinda ve hicbir esige
 * dokunmuyor. Ayni tabloya koymak, birinin "bu ozellik kotu" demesini bir
 * icerigi gizleyen sayaca eklemek olurdu.
 *
 * ⚠️ ODUL YOK (14.2 · 9.6 · Ariely ch04): geri bildirime puan/rozet
 * verilmiyor. Kucuk odul, hic odulden kotudur ve sosyal normu piyasa
 * normuna cevirir. Karsilik yalnizca GORUNURLUK.
 */
export const geriBildirim = pgTable(
  "geri_bildirim",
  {
    kimlik: uuid("kimlik").primaryKey().defaultRandom(),
    /**
     * ⚠️ NULLABLE + SET NULL: kisi hesabini silse bile soyledigi sey
     * kayitli kalir. Geri bildirim kisi hakkinda degil URUN hakkinda; onu
     * silmek, ogrendigimiz seyi unutmak olurdu. Kimlik gidiyor, bilgi
     * kaliyor.
     */
    yazarKimlik: text("yazar_kimlik").references(() => user.id, { onDelete: "set null" }),
    govde: text("govde").notNull(),
    /** Moderator okudu mu — bir "tamamlandi" kutusu degil, yalnizca takip. */
    okunduMu: boolean("okundu_mu").notNull().default(false),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [index("geri_bildirim_okunmamis").on(t.okunduMu, t.olusturmaTarihi)],
);

export type Sikayet = typeof sikayet.$inferSelect;
export type GeriBildirim = typeof geriBildirim.$inferSelect;
export type Engelleme = typeof engelleme.$inferSelect;
export type ModerasyonKaydi = typeof moderasyonKaydi.$inferSelect;
