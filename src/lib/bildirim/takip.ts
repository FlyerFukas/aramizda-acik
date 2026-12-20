import "server-only";

import { and, asc, eq, ne, sql } from "drizzle-orm";

import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { db } from "@/lib/db";
import { baslikTakip, takipBildirimIsi } from "@/lib/db/schema";
import { BILDIRIM } from "@/lib/yapilandirma";

/**
 * TAKIP EDILEN BASLIKTA YENI HIKAYE (KANCA-DONGUSU.md 4 · 6.2 · 7.1 Katman 1).
 *
 * ⚠️ BU DOSYA, TAKIP DUGMESININ VERDIGI SOZ.
 *
 * Takip etmek KANCA-DONGUSU 4'teki yatirim tablosunda bir sonraki
 * TETIKLEYICIYI yukluyor: "takip ettigin baslikta yeni bir hikaye var."
 * Bu gonderilmezse dugme bir tercih kutusu olarak kalir — hicbir sey yapmayan
 * bir ozellik, bu projenin en sik tuzagi (DURUM.md 18, 22, 23, 41).
 *
 * ── ⚠️ FAN-OUT ARTIK ISTEGIN ICINDE DEGIL (19 Eylul · KARARLAR.md 25.4) ────
 *
 * Eskiden paylasim istegi icinde, `after()` icinde bir DONGU vardi: en fazla
 * 100 takipciye gonderiliyor, gerisi sunucu gunlugune bir uyari birakip
 * DUSUYORDU. Iki sessiz kusur:
 *
 *   1. Yuzuncu takipciden sonrasi hicbir sey almiyordu ve bunu yalnizca
 *      gunluge bakan biri gorebilirdi.
 *   2. `after()` yanittan sonra kossa da o cagrinin omru icinde kosuyor.
 *      Sunucusuz ortamda islev erken sonlanirsa geriye KAYIT KALMIYORDU.
 *
 * Simdi paylasim aninda TEK SATIR yaziliyor (`takipIsiAc`, O(1)) ve gonderim
 * `takipIsleriniIsle` ile, imleci ilerleterek yapiliyor. Yarida kalan is
 * kaybolmuyor; bir sonraki tahliye kaldigi yerden devam ediyor.
 *
 * ── ⚠️ KAPILAR FAN-OUT'TA DA GECERLI — ATLANMIYOR ──────────────────────────
 *
 * Her alici icin `bildirimOlustur` cagriliyor, yani KANCA-DONGUSU 6.5'in
 * butun kapilari tek tek isliyor: engelleme (1), geri alma penceresi (2),
 * sessiz saat (4, ALICININ kendi saat diliminde), haftalik proaktif kota (5).
 *
 * Toplu yazma ile hizlandirmak cazip ama YANLIS olurdu: `takip_baslik` bir
 * PROAKTIF tur, yani kotaya tabi. Kapilari atlayan bir fan-out tek seferde
 * kotayi tuketir ve kullanicinin haftasini urunun kendi durtusuyle doldurur.
 * Kapi 0 (kendi eylemine bildirim yok) asagidaki sorguda `ne(...)` ile
 * uygulaniyor — bir sorgu tasarrufu, kuralin kendisi degil.
 */

/**
 * Paylasim aninda cagriliyor: isi KAYDEDIYOR, gondermiyor.
 *
 * ⚠️ Burada takipci sorgusu bile YOK. Isin tamami tek bir INSERT; paylasim
 * istegi kac takipci oldugundan bagimsiz olarak ayni maliyeti oduyor.
 */
export async function takipIsiAc(girdi: {
  baslikKimlik: string;
  gonderiKimlik: string;
  yazarKimlik: string;
  geriAlmaBitis: Date;
}): Promise<void> {
  await db.insert(takipBildirimIsi).values({
    baslikKimlik: girdi.baslikKimlik,
    kaynakGonderiKimlik: girdi.gonderiKimlik,
    yazarKimlik: girdi.yazarKimlik,
    geriAlmaBitis: girdi.geriAlmaBitis,
  });
}

/**
 * TAHLIYE — bekleyen fan-out islerini parti parti isler.
 *
 * ⚠️ CRON GEREKTIRMIYOR, ama cron'a HAZIR. `kuyrukIsle` ile ayni desen
 * (`bildirim/gonder.ts`): kalici kayit zaten yazildi, tahliye yalnizca onu
 * ilerletiyor. Bugun `/bildirimler` render'inda ve `pnpm takip-isleri` ile
 * tetikleniyor; bir is calistirici geldiginde tek yapilacak sey bu
 * fonksiyonu cagirmak.
 *
 * @param isSiniri   bir tahliyede ele alinacak en fazla IS sayisi
 * @param partiBoyu  bir iste bu turda haber verilecek en fazla TAKIPCI
 * @returns          olusturulmasi denenen bildirim sayisi
 */
export async function takipIsleriniIsle(
  isSiniri = 5,
  /**
   * ⚠️ Tip acikca `number`: `BILDIRIM` nesnesi `as const` oldugu icin
   * cikarim `50` sabitine dusuyor ve baska bir deger gecen her cagri
   * derlenmiyordu ("Argument of type '500' is not assignable to '50'").
   */
  partiBoyu: number = BILDIRIM.takipPartiBoyu,
): Promise<number> {
  try {
    const isler = await db
      .select()
      .from(takipBildirimIsi)
      .where(eq(takipBildirimIsi.tamamlandiMi, false))
      // En eski is once: bekleyen kimse digerinin arkasinda kalmasin.
      .orderBy(asc(takipBildirimIsi.olusturmaTarihi))
      .limit(isSiniri);

    let sayac = 0;

    for (const is of isler) {
      /**
       * ⚠️ IMLECLE SAYFALAMA, OFFSET ILE DEGIL.
       *
       * Iki tahliye arasinda basliga yeni takipci eklenebilir. Offset
       * kullansaydik liste kayar ve aradaki biri ATLANIRDI — atlanan
       * takipci, sessizce tutulmamis bir soz demek. Imlec `olusturma_tarihi`
       * uzerinden ilerliyor ve yeni takipciler her zaman SONRA geliyor.
       */
      const takipciler = await db
        .select({ kullaniciKimlik: baslikTakip.kullaniciKimlik })
        .from(baslikTakip)
        .where(
          and(
            eq(baslikTakip.baslikKimlik, is.baslikKimlik),
            // Kapi 0 — yazar kendi gonderisini duymaz.
            ne(baslikTakip.kullaniciKimlik, is.yazarKimlik),
            /**
             * ⚠️ IMLEC KARSILASTIRMASI VERITABANINDA YAPILIYOR, JS'TE DEGIL.
             *
             * Once `gt(olusturmaTarihi, is.imlec)` yaziliydi: imlec satirdan
             * JS `Date`'e okunuyor, oradan parametre olarak geri gidiyordu.
             * Postgres `timestamptz` MIKROSANIYE tutuyor, JS `Date` yalnizca
             * milisaniye — yani imlec her turda AsAGI yuvarlaniyordu.
             *
             * Sonuc sessiz ve tam olarak bu tablonun onlemek icin var oldugu
             * seydi: imlec son takipcinin gercek zamanindan KUCUK kaldigi
             * icin bir sonraki tahliye AYNI KISIYI tekrar seciyordu. Parti
             * basina bir kisi, her turda, sonsuza kadar.
             *
             * `pnpm bildirim-durum` bunu "tamamlandi ama ilerleme 0/1"
             * olarak gosterdi — aracin varlik sebebi tam olarak bu.
             *
             * Ayni kusurun bugunku diger ornegi: `ilk_yanit_zamani`
             * (`eylemler/yanit.ts`).
             */
            sql`${baslikTakip.olusturmaTarihi} > coalesce(
              (select i.imlec from ${takipBildirimIsi} as i where i.kimlik = ${is.kimlik}),
              '-infinity'::timestamptz
            )`,
          ),
        )
        .orderBy(asc(baslikTakip.olusturmaTarihi))
        .limit(partiBoyu);

      /**
       * ⚠️ SIRAYLA, paralel degil.
       *
       * `bildirimOlustur` alici basina birkac sorgu kosuyor (engelleme,
       * kota, sessiz saat). Hepsini ayni anda acmak baglanti havuzunu
       * tuketir ve ayni veritabanini kullanan asil istekleri yavaslatir.
       */
      for (const takipci of takipciler) {
        await bildirimOlustur({
          alanKullaniciKimlik: takipci.kullaniciKimlik,
          /**
           * ⚠️ `gonderenKullaniciKimlik` VERILMIYOR.
           *
           * Verilseydi Kapi 1 (engelleme) yazar uzerinden calisirdi — dogru
           * gorunuyor ama yanlis: hikaye ANONIM paylasilmis olabilir.
           * Bildirimi "su kisi yazdi" bilgisine baglamak, anonimlik maskesini
           * bildirim katmanina sizdirmanin yolu olurdu.
           *
           * Bildirim zaten kisi hakkinda degil BASLIK hakkinda: "takip
           * ettigin baslikta yeni bir hikaye var."
           */
          tur: "takip_baslik",
          kaynakGonderiKimlik: is.kaynakGonderiKimlik,
          geriAlmaBitis: is.geriAlmaBitis,
          /**
           * Ayni baslikta ust uste hikaye dusebilir. Okunmamis bir "takip"
           * bildirimi dururken ikincisini acmak, takibi bir gurultu
           * kaynagina cevirir ve kullanici takibi birakir.
           *
           * Tahliye bir isi ikinci kez ele alirsa da ayni koruma isi gorur.
           */
          tekilMi: true,
        });
        sayac += 1;
      }

      /**
       * ⚠️ IMLEC HER PARTIDEN SONRA YAZILIYOR.
       *
       * Islem bundan sonra olurse bir sonraki tahliye BURADAN devam eder.
       * Imleci en sonda bir kez yazsaydik, yarida kalan is bastan baslar ve
       * ayni kisilere tekrar bildirim uretmeye calisirdi.
       */
      const son = takipciler.at(-1);
      await db
        .update(takipBildirimIsi)
        .set({
          /**
           * ⚠️ DEGER YINE VERITABANINDAN OKUNUYOR — ayni mikrosaniye gerekcesi.
           * Son takipcinin `olusturma_tarihi`sini JS uzerinden geri yazmak
           * imleci birkac mikrosaniye geriye kaydirir ve dongu kapanmaz.
           */
          ...(son
            ? {
                imlec: sql`(
                  select t.olusturma_tarihi from ${baslikTakip} as t
                  where t.baslik_kimlik = ${is.baslikKimlik}
                    and t.kullanici_kimlik = ${son.kullaniciKimlik}
                )`,
              }
            : {}),
          // Parti dolmadiysa liste bitmistir.
          tamamlandiMi: takipciler.length < partiBoyu,
        })
        .where(eq(takipBildirimIsi.kimlik, is.kimlik));
    }

    return sayac;
  } catch (hata) {
    /**
     * ⚠️ YUTULUYOR AMA SESSIZ DEGIL — ve is KAYBOLMUYOR.
     *
     * Tahliye cagiran sayfayi bozmamali. Onemli fark su: eski kodda hata
     * bildirimi yok ederdi, simdi is satiri `tamamlandi_mi = false` olarak
     * duruyor ve bir sonraki tahliye ayni yerden devam ediyor.
     */
    console.error("[bildirim] takip isleri islenemedi:", hata);
    return 0;
  }
}
