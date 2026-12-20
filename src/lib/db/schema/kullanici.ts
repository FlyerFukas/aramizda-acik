import { boolean, index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./kimlik";
import { guncellemeTarihi, olusturmaTarihi } from "./ortak";

/**
 * KIMLIK TABLOLARI BURADA DEGIL.
 *
 * `user`, `session`, `account`, `verification` tablolarini better-auth uretiyor:
 *
 *     npx @better-auth/cli generate
 *
 * Elle yazmiyoruz — alan adlari/tipleri kutuphanenin ic sozlesmesi, yanlis
 * tahmin calisma zamaninda auth'u kirar. Uretildikten sonra asagidaki
 * `kullanici_kimlik` alanlarina yabanci anahtar kisiti ayri bir gocte eklenecek
 * (bkz. dosya sonundaki not).
 */

/**
 * Kademe — KARARLAR.md 6.1 + 9.2.
 *
 * Enum anahtarlari ic kullanim icin. Kullaniciya gorunen ad `messages/*.json`
 * dosyasindan geliyor; ad karari (fidan/cinar mi, acemi/usta mi) degisirse
 * ceviri dosyasi degisir, sema degismez.
 */
export const kademe = pgEnum("kademe", ["fidan", "cinar"]);

/**
 * better-auth `user` tablosunun uygulama tarafi uzantisi.
 *
 * Neden ayri tablo: better-auth CLI kendi tablolarini yeniden uretebiliyor.
 * Uygulama alanlarini oraya koyarsak bir sonraki `generate` ezme riski tasiyor.
 */
export const kullaniciProfil = pgTable(
  "kullanici_profil",
  {
    /** better-auth `user.id` ile ayni deger. */
    kullaniciKimlik: text("kullanici_kimlik")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),

    kademe: kademe("kademe").notNull().default("fidan"),
    kademeTarihi: timestamp("kademe_tarihi", { withTimezone: true }),

    /**
     * KARARLAR.md 9.2 — kademenin TEK olcutu.
     *
     * "Kac entry yazdin" degil, "kac kisiye iyi geldin". `iyi_geldi` tablosundan
     * besleniyor. Entry sayaci bilerek YOK: uretkenlik degil dayanisma olculuyor.
     */
    destekSayaci: integer("destek_sayaci").notNull().default(0),

    /**
     * KANCA-DONGUSU.md 7.1 — yanit eslestirme katmani.
     * Yeni gonderi, son 24 saatte aktif olan takipcilere oncelikli gosterilecek.
     */
    sonAktif: timestamp("son_aktif", { withTimezone: true }).notNull().defaultNow(),

    /**
     * ⚠️ SESSIZ SAAT KAPISININ CALISTIGI ALAN (KANCA-DONGUSU.md 6.5, Kapi 4).
     *
     * Bu alan eklenene kadar `BILDIRIM.saatDilimi` HERKES ICIN SABIT
     * "Europe/Istanbul" idi ve yorumunda "GECICI" yaziyordu. Yanlis saat
     * diliminde kapi TERS calisir: Berlin'deki kullaniciya 23:00 sanilan anda
     * bildirim gider, ya da gundüz bildirimi 08:00'e ertelenir.
     *
     * NULL = "soylemedi" -> `BILDIRIM.saatDilimi` varsayilanina duser.
     * Bilerek nullable: varsayilani veriye gomup sonradan degistirememek
     * yerine, tercih edilmemis olmayi ayirt edilebilir tutuyoruz.
     */
    saatDilimi: text("saat_dilimi"),

    /**
     * UNIVERSITE — istege bagli, benzerlik temelli sosyal kanit icin
     * (KARARLAR.md 32.3).
     *
     * Cialdini ch04: sosyal kanitin en guclu bicimi BENZERLIK temelli
     * olanidir. "Bunu yasayan 9 kisi" iyi; "senin universitenden 4 kisi"
     * cok daha guclu. Urunun mekanizmasi tam olarak bu.
     *
     * ⚠️ AMA BU ALAN BIR IFSA VEKTORU — ve tablo semasinda durmasi onu
     * masum yapmiyor. Kucuk bir bolum + belirli bir hikaye = taninabilir
     * kisi. Urunun sozu "aramizda kalsin".
     *
     * Bes kisit (32.3), hepsi zorunlu:
     *   1. Istege bagli — NULL "soylemedi" demek, bos metin degil
     *   2. GONDERIDE ASLA GOSTERILMEZ, anonim olmayanda bile
     *   3. Yalnizca esik ustu toplu sayi (`KANIT.universiteSayimEsigi`)
     *   4. Universiteye gore akis/filtre YOK
     *   5. Bolum ve sinif SORULMAZ — bu yuzden o sutunlar hic YAZILMADI
     *
     * ⚠️ 2. ve 4. maddeler koda baglandi:
     * `tests/birim/universite-denetimi.test.ts`. Bu alanin bir gonderi
     * bilesenine prop olarak gecmesi testi dusuruyor.
     *
     * TABLO DEGIL SABIT LISTE: `UNIVERSITELER` slug'i tutuluyor. Yeni okul
     * eklemek goc gerektirmesin diye metin; gecerlilik sunucu eyleminde
     * `universiteGecerliMi` ile dogrulaniyor.
     */
    universite: text("universite"),

    /**
     * BAYKUS ROZETI (KARARLAR.md 46.4 · 46.11) — adin yaninda baykus.
     *
     * 46.11'den beri OTOMATIK: ayarlar eylemi Mimar Sinan secilince `true`,
     * baska bir universitede `false` yaziyor. Ayri sutun olarak kaliyor ki
     * sorgular `universite`ye dokunmadan okuyabilsin (32.3 kisit 4).
     */
    baykusRozeti: boolean("baykus_rozeti").notNull().default(false),
    /**
     * AD ISARETI (KARARLAR.md 71) — ACIK ONAYLA. Kisi Ayarlar'da isterse
     * kaydederken isaret anahtari (`AD_ISARETLERI`: kopru, aslan...) buraya
     * yaziliyor. Universite DEGIL isaret tutuyor: sorgular universiteye
     * dokunmuyor (32.3 kisit 4), baykus_rozeti ile ayni desen. NULL = yok.
     */
    adIsareti: text("ad_isareti"),

    /**
     * Kullanicinin ANONIMLIK VARSAYILANI (KARARLAR.md 9.4).
     *
     * ⚠️ VARSAYILAN ACIK ve oyle kalmali. Bu alan varsayilani DEGISTIRME
     * hakki veriyor, varsayilani kaldirmiyor.
     *
     * 9.4 ek karari: "Gorunurluk degisikligi ASLA otomatik olmayacak."
     * Yani bu alan yalnizca kullanicinin kendi eylemiyle degisir; hicbir
     * ozellik, kademe ya da kampanya bunu kendiliginden `false` yapamaz.
     */
    anonimVarsayilan: boolean("anonim_varsayilan").notNull().default(true),

    /**
     * PROAKTIF bildirim tercihi — haftalik kanit, yildonumu, takip basligi.
     *
     * ⚠️ TEPKI BILDIRIMLERI (ben de, yanit, iyi geldi, icerik gizlendi) BU
     * TERCIHE TABI DEGIL ve olmamali: onlar kullanicinin KENDI icerigine
     * gelen karsilik. Kapatilabilir olsalardi "hikayene yanit geldi"
     * bildirimi susturulabilirdi ve kuzey yildizinin teslim mekanizmasi
     * (15.1) delinirdi.
     */
    proaktifBildirim: boolean("proaktif_bildirim").notNull().default(true),

    olusturmaTarihi: olusturmaTarihi(),
    guncellemeTarihi: guncellemeTarihi(),
  },
  (t) => [
    index("kullanici_profil_son_aktif").on(t.sonAktif),
    index("kullanici_profil_kademe").on(t.kademe),
  ],
);

export type KullaniciProfil = typeof kullaniciProfil.$inferSelect;
export type YeniKullaniciProfil = typeof kullaniciProfil.$inferInsert;

/**
 * YAPILMAYACAKLAR (KARARLAR.md 9.6) — bu tabloya asla eklenmeyecek alanlar:
 *
 *   - `takipci_sayisi`     → gorunur oldugu an LinkedIn'e doner
 *   - `seri` / `streak`    → "bugun de paylasmadin" sucluluk uretir
 *   - `puan` / `itibar`    → siralama ve karsilastirma dogurur
 *   - `gonderi_sayisi`     → uretkenlik olcusu; kademe destege bakiyor
 *
 * Sonradan eklemek kolay. Varsa kullanma cazibesi dogar — bu yuzden yok.
 */

/**
 * YABANCI ANAHTAR DURUMU — TAMAMLANDI (12 Eylul 2026)
 *
 * better-auth tablolari uretildikten sonra tum `*_kimlik` alanlarina yabanci
 * anahtar kisitlari eklendi. Silme davranislari:
 *
 *   kullanici_profil.kullanici_kimlik   CASCADE     profil kullaniciyla gider
 *   gonderi.yazar_kimlik                CASCADE     KVKK: hesap silinince icerik de
 *   baslik.acan_kullanici_kimlik        SET NULL    baslik ayakta kalir
 *   bende / iyi_geldi / baslik_takip    CASCADE     etkilesim kaydi anlamsizlasir
 *   engelleme                           CASCADE     iliski iki tarafli
 *   sikayet.sikayet_eden_kimlik         CASCADE     sikayet sahibiyle gider
 *   sikayet.inceleyen_kimlik            SET NULL    moderasyon kaydi korunur
 *   moderasyon_kaydi.moderator_kimlik   SET NULL    denetim izi SILINMEZ
 *
 * NOT: `moderasyon_kaydi` bilerek SET NULL — moderator hesabi silinse bile
 * "kim neyi ne zaman yaptı" kaydi ayakta kalmali (KARARLAR.md Katman 4).
 */
