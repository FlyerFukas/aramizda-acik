import "server-only";

import { and, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";

import { sessizSaatMi, sessizSaatSonu } from "@/lib/bildirim/zaman";
import { db } from "@/lib/db";
import { bildirim, engelleme, kullaniciProfil } from "@/lib/db/schema";
import { canliBildirimYolla } from "@/lib/pusher/sunucu";
import { BILDIRIM } from "@/lib/yapilandirma";

/**
 * Bildirim sevk katmani — KANCA-DONGUSU.md 6.5 karar tablosu.
 *
 * ⚠️ BU DOSYA BIR KARAR TABLOSUNUN UYGULAMASIDIR, YORUM DEGIL.
 * Kapilar SIRAYLA uygulanir, ILK ESLESEN KAZANIR. Sirayi degistirmek urun
 * davranisini degistirir; once KANCA-DONGUSU.md 6.5 guncellensin.
 *
 * IKI KATMAN BIRDEN (Furkan karari, 13 Eylul):
 *   kalici tablo -> bildirim sayfasi, rozet, kalici kayit. Pusher dusse de calisir.
 *   Pusher       -> o an ekranda olan kullaniciya ANINDA teslim.
 * Kalici kayit esas, Pusher susturulabilir. Pusher hatasi hicbir eylemi bozmaz.
 */

/**
 * TEPKI turleri — kullanicinin KENDI icerigine olan bir seyin karsiligi.
 * Kotadan MUAF (Kapi 3).
 *
 * `icerik_gizlendi` burada (KARARLAR.md 18.6): otomatik gizleme bir DURTME
 * degil, kisinin kendi hikayesine olan bir sey. Kotaya takilip gonderilmemesi,
 * kullanicinin hikayesinin aciklamasiz yok olmasi demek olurdu.
 */
const TEPKI_TURLERI = ["bende", "yanit", "iyi_geldi", "icerik_gizlendi"] as const;

/** PROAKTIF turler — urunun kendiliginden durtmesi. Kotaya TABI. */
const PROAKTIF_TURLERI = ["haftalik_kanit", "takip_baslik", "yildonumu"] as const;

/**
 * YONETIM turleri (KARARLAR.md 54) — YALNIZCA yoneticiye: yeni gercek hikaye
 * (yanit bekliyor) ve yeni sikayet. Kotadan ve sessiz saatten MUAF: amac
 * yanit bekleyen kisiyi bekletmemek; kota onu sessizce yutardi.
 */
export const YONETIM_TURLERI = ["yeni_hikaye", "yeni_sikayet"] as const;

export type BildirimTuru =
  | (typeof TEPKI_TURLERI)[number]
  | (typeof PROAKTIF_TURLERI)[number]
  | (typeof YONETIM_TURLERI)[number];

/** Kapi 4 ve 5 (sessiz saat, haftalik kota) YALNIZCA bunlara uygulanir. */
export function proaktifMi(tur: BildirimTuru): boolean {
  return (PROAKTIF_TURLERI as readonly string[]).includes(tur);
}

/**
 * Kaynak gonderi bildirim yazilmadan ONCE silindi mi?
 *
 * ⚠️ BU BIR HATA DEGIL, BEKLENEN BIR YARIS (19 Eylul, oturumlu e2e ile bulundu).
 *
 * Bildirimler `after()` icinde, yanit gonderildikten SONRA yaziliyor ve
 * yazilmadan once bes kapidan geciyorlar (her biri bir veritabani gidis
 * donusu). O aralikta kaynak icerik geri alinabiliyor — geri alma penceresi
 * tam olarak bunun icin var (KANCA-DONGUSU.md 5.5). Silinmis bir icerigin
 * bildirimi ZATEN gitmemeli; dogru sonuc "atlandi".
 *
 * Kapi 2'nin yorumu bu davranisin uzerine kurulu: kuyruktaki bildirim,
 * kaynak silindiginde CASCADE ile yok oluyor. Buradaki tek fark zamanlama —
 * silme, satir yazilmadan bir an ONCE gelmis.
 *
 * ⚠️ Bunu genel `catch`e birakmak yanlisti: normal bir durum icin ERROR
 * seviyesinde otuz satirlik bir yigin izi basiyordu. Gercek bir bildirim
 * hatasini o gurultunun icinde kimse fark etmez.
 */
function kaynakSilinmisMi(hata: unknown): boolean {
  // 23503 = foreign_key_violation (PostgreSQL)
  const kod = (hata as { code?: string; cause?: { code?: string } })?.code;
  const altKod = (hata as { cause?: { code?: string } })?.cause?.code;
  return kod === "23503" || altKod === "23503";
}

export function tepkiMi(tur: BildirimTuru): boolean {
  return (TEPKI_TURLERI as readonly string[]).includes(tur);
}

export type BildirimGirdisi = {
  /** Bildirimi ALAN kisi. */
  alanKullaniciKimlik: string;
  /**
   * Olayi TETIKLEYEN kisi. Kapi 1 (engelleme) bunun uzerinden calisiyor.
   * Proaktif bildirimlerde yok — urunun kendisi tetikliyor.
   */
  gonderenKullaniciKimlik?: string;
  tur: BildirimTuru;
  kaynakGonderiKimlik?: string;
  /**
   * Kapi 2 — tetikleyen ICERIGIN geri alma penceresi.
   *
   * Yanit bildiriminde YANITIN penceresi veriliyor, hikayenin degil: geri
   * alinabilecek olan yanittir.
   */
  geriAlmaBitis?: Date | null;
  /**
   * Ayni kaynaktan OKUNMAMIS ayni turde bildirim varsa yenisini acma.
   *
   * "Ben de" icin acik (6.2 "Ilk 'ben de'"). Bildirim metnindeki sayi okuma
   * aninda canli hesaplandigi icin var olan okunmamis bildirim kendiliginden
   * guncel kaliyor — ikinci bir satir yalnizca gurultu olurdu.
   */
  tekilMi?: boolean;
};

export type BildirimSonuc = "gonderildi" | "kuyruga_alindi" | "atlandi";

export async function bildirimOlustur(girdi: BildirimGirdisi): Promise<BildirimSonuc> {
  /**
   * KAPI 0 — kendi eylemine bildirim yok.
   *
   * Tabloda yazmiyor cunku bildirim karari degil mantik hatasi: kendi hikayene
   * "ben de" demek ya da kendi hikayene yanit yazmak bir BASKASININ ulasmasi
   * degil. `yanit.ts` ayni gerekceyle `ilk_yanit_zamani`ni da yazmiyor.
   */
  if (girdi.gonderenKullaniciKimlik === girdi.alanKullaniciKimlik) return "atlandi";

  try {
    // ── KAPI 1 — alici, gondereni engellemis/sessize almis mi? ──────────────
    //
    // Sema "sessize_al -> etkilesim kapanmaz" diyor, 6.5 ise ikisini de
    // bildirimden muaf tutuyor. KARAR TABLOSU GECERLI: sessize alma "bu kisiyi
    // gormek istemiyorum" demektir, bildirim tam da gormeye zorlar.
    if (girdi.gonderenKullaniciKimlik) {
      const [engel] = await db
        .select({ tur: engelleme.tur })
        .from(engelleme)
        .where(
          and(
            eq(engelleme.engelleyenKimlik, girdi.alanKullaniciKimlik),
            eq(engelleme.engellenenKimlik, girdi.gonderenKullaniciKimlik),
          ),
        )
        .limit(1);

      if (engel) return "atlandi";
    }

    // Tekillik: ayni kaynaktan okunmamis ayni turde bildirim zaten var mi?
    if (girdi.tekilMi && girdi.kaynakGonderiKimlik) {
      const [mevcut] = await db
        .select({ kimlik: bildirim.kimlik })
        .from(bildirim)
        .where(
          and(
            eq(bildirim.alanKullaniciKimlik, girdi.alanKullaniciKimlik),
            eq(bildirim.tur, girdi.tur),
            eq(bildirim.kaynakGonderiKimlik, girdi.kaynakGonderiKimlik),
            eq(bildirim.okunduMu, false),
          ),
        )
        .limit(1);

      if (mevcut) return "atlandi";
    }

    const simdi = new Date();
    let planlananZaman = simdi;

    // ── KAPI 2 — gonderi hala geri alma penceresinde mi? ────────────────────
    //
    // Pencere dolmadan bildirim gitmemeli: kisi yaziyi geri alirsa aliciya hic
    // ulasmamis olmali. `gonderiGeriAl` kaydi SILIYOR ve `kaynak_gonderi_kimlik`
    // CASCADE oldugu icin kuyruktaki bildirim de kendiliginden yok oluyor —
    // kapinin gercekten calismasi buna dayaniyor.
    if (girdi.geriAlmaBitis && girdi.geriAlmaBitis.getTime() > simdi.getTime()) {
      planlananZaman = girdi.geriAlmaBitis;
    }

    // ── KAPI 3 — tepki bildirimi: HER ZAMAN gonder, kotaya sayma ────────────
    //
    // Ilk eslesen kazandigi icin tepki bildirimleri Kapi 4 ve 5'e HIC girmiyor.
    // Bu bilincli bir okuma: burasi bir web uygulamasi, isletim sistemi
    // bildirimi yok. Bildirim ancak kullanici uygulamayi actiginda goruluyor.
    // Gece 03:00'te acan kisiye "yanit geldi"yi 08:00'e saklamak sessizlik
    // uretir — ve sessizlik bu uygulamada reddedilmedir (kuzey yildizi).
    //
    // ⚠️ WEB PUSH (isletim sistemi bildirimi) EKLENIRSE BU KARAR YENIDEN
    // DEGERLENDIRILMELI: o zaman gece telefon calan bir sey olur.
    // YONETIM turleri de (54) bu blogun disinda: tercih, sessiz saat, kota yok.
    if (proaktifMi(girdi.tur)) {
      /**
       * Alicinin KENDI tercihleri — saat dilimi ve proaktif bildirim izni.
       *
       * ⚠️ YALNIZCA PROAKTIF YOLDA OKUNUYOR. Tepki bildirimleri Kapi 3'te
       * zaten donduğu icin bu sorgu onlarin yolunda hic kosmuyor: en sik
       * kullanilan yola (ben de / yanit) ekstra bir tur eklemiyoruz.
       */
      const [profil] = await db
        .select({
          saatDilimi: kullaniciProfil.saatDilimi,
          proaktifBildirim: kullaniciProfil.proaktifBildirim,
        })
        .from(kullaniciProfil)
        .where(eq(kullaniciProfil.kullaniciKimlik, girdi.alanKullaniciKimlik))
        .limit(1);

      /**
       * KAPI 3.5 — kullanici proaktif bildirimleri kapatmis.
       *
       * Tepki bildirimleri bu tercihe TABI DEGIL (ayarlar.ts'te gerekcesi
       * yazili): "hikayene yanit geldi" susturulabilseydi kuzey yildizinin
       * teslim mekanizmasi (15.1) delinirdi.
       */
      if (profil && !profil.proaktifBildirim) return "atlandi";

      // ── KAPI 4 — sessiz saat (23:00-08:00), ALICININ saat diliminde ──────
      //
      // ⚠️ Kullanici saat dilimi soylemediyse (`null`) varsayilana dusuyor.
      // Once herkes icin sabitti ve yanlis dilimde kapi TERS calisiyordu:
      // Berlin'deki kullaniciya 23:00 sanilan anda bildirim gidiyordu.
      const dilim = profil?.saatDilimi ?? undefined;
      if (sessizSaatMi(planlananZaman, dilim)) {
        planlananZaman = sessizSaatSonu(planlananZaman, dilim);
      }

      // ── KAPI 5 — haftalik proaktif kotasi doldu mu? ───────────────────────
      const haftaBasi = new Date(simdi.getTime() - 7 * 24 * 60 * 60 * 1000);
      const [sayim] = await db
        .select({ sayi: sql<number>`count(*)::int` })
        .from(bildirim)
        .where(
          and(
            eq(bildirim.alanKullaniciKimlik, girdi.alanKullaniciKimlik),
            gte(bildirim.olusturmaTarihi, haftaBasi),
            inArray(bildirim.tur, [...PROAKTIF_TURLERI]),
          ),
        );

      if ((sayim?.sayi ?? 0) >= BILDIRIM.haftalikProaktifKota) return "atlandi";
    }

    // ── KAPI 6 — gonder ────────────────────────────────────────────────────
    const hemenMi = planlananZaman.getTime() <= simdi.getTime();

    const [olusan] = await db
      .insert(bildirim)
      .values({
        alanKullaniciKimlik: girdi.alanKullaniciKimlik,
        tur: girdi.tur,
        kaynakGonderiKimlik: girdi.kaynakGonderiKimlik ?? null,
        planlananZaman,
        teslimZamani: hemenMi ? simdi : null,
      })
      .returning({ kimlik: bildirim.kimlik });

    if (!olusan) return "atlandi";

    if (hemenMi) {
      await canliBildirimYolla(girdi.alanKullaniciKimlik, {
        kimlik: olusan.kimlik,
        tur: girdi.tur,
      });
      return "gonderildi";
    }

    return "kuyruga_alindi";
  } catch (hata) {
    /**
     * Kaynak icerik bu arada geri alindi — beklenen durum, sessizce atla.
     * Gerekce ve nasil bulundugu: `kaynakSilinmisMi`.
     */
    if (kaynakSilinmisMi(hata)) return "atlandi";

    /**
     * Bildirim hatasi cagiran eylemi BOZMAMALI.
     *
     * "Ben de" isareti ya da yanit veritabanina yazildi; bildirim
     * gonderilemedi diye kullaniciya hata gostermek, gerceklesmis bir eylemi
     * basarisiz gibi sunmak olur.
     */
    console.error(
      "[bildirim] olusturulamadi:",
      process.env.NODE_ENV === "production" ? (hata as Error)?.name : hata,
    );
    return "atlandi";
  }
}

/**
 * Kuyruk taramasi — zamani gelmis ama henuz iletilmemis bildirimleri teslim eder.
 *
 * ⚠️ CRON GEREKTIRMIYOR. Kalici kayit zaten yazildi ve bildirim sorgusu
 * `planlanan_zaman <= now()` filtresiyle calisiyor; kuyruktaki bildirim zamani
 * gelince kendiliginden GORUNUR. Bu fonksiyon yalnizca CANLI teslimi (Pusher)
 * ve `teslim_zamani` damgasini tamamliyor.
 *
 * Bu ayrim onemli: dogruluk cron'a bagli olsaydi, cron'un calismadigi bir gun
 * kimse bildirim goremezdi.
 */
export async function kuyrukIsle(sinir = 100): Promise<number> {
  const simdi = new Date();

  try {
    const bekleyenler = await db
      .select({
        kimlik: bildirim.kimlik,
        alanKullaniciKimlik: bildirim.alanKullaniciKimlik,
        tur: bildirim.tur,
      })
      .from(bildirim)
      .where(and(lte(bildirim.planlananZaman, simdi), isNull(bildirim.teslimZamani)))
      .limit(sinir);

    if (bekleyenler.length === 0) return 0;

    for (const kayit of bekleyenler) {
      // Kosullu guncelleme: iki es zamanli tarama ayni bildirimi iki kez
      // teslim etmesin (`teslim_zamani is null` sarti ikinci yaziciyi eliyor).
      const [damga] = await db
        .update(bildirim)
        .set({ teslimZamani: simdi })
        .where(and(eq(bildirim.kimlik, kayit.kimlik), isNull(bildirim.teslimZamani)))
        .returning({ kimlik: bildirim.kimlik });

      if (!damga) continue;

      await canliBildirimYolla(kayit.alanKullaniciKimlik, {
        kimlik: kayit.kimlik,
        tur: kayit.tur,
      });
    }

    return bekleyenler.length;
  } catch (hata) {
    console.error(
      "[bildirim] kuyruk islenemedi:",
      process.env.NODE_ENV === "production" ? (hata as Error)?.name : hata,
    );
    return 0;
  }
}
