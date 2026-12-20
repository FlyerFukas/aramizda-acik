"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { dbIslem } from "@/lib/db";
import { baslik, engelleme, gonderi } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { DUYGULAR, GERI_ALMA_DAKIKA } from "@/lib/yapilandirma";

/**
 * Hikayeye yanit verme.
 *
 * ⚠️ BU DOSYA KUZEY YILDIZININ CALISTIGI YER.
 *
 * "Cevapsiz gonderi orani %0" (KARARLAR.md 9.5) yalnizca yanit mekanizmasi
 * varsa anlamli. Yanit yoksa oran yapisal olarak %100'dur ve baska bir sey
 * olamaz.
 *
 * Yanitlar ana hikayelerle AYNI tabloda (`ust_gonderi_kimlik` dolu):
 *   - Yanitlar da "ben de" alabiliyor
 *   - Ayni moderasyon akisindan geciyor
 *   - Ayni anonimlik ve geri alma kurallari gecerli
 *
 * FARK: yanitta duygu etiketi ZORUNLU DEGIL. Ana hikayede etiket kademeli
 * ifsanin ilk basamagi; yanitta ise asil sey soylenen soz.
 */

const sema = z.object({
  ustGonderiKimlik: z.string().uuid(),
  govde: z.string().trim().min(1, "yanitBos").max(4000, "govdeUzun"),
  duygu: z.enum(DUYGULAR).nullable().optional(),
  anonimMi: z.boolean(),
});

export type YanitGirdisi = z.infer<typeof sema>;

export type YanitSonuc =
  | { durum: "tamam"; yanitKimlik: string; geriAlmaBitis: string; ilkYanitMi: boolean }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz"; alan: string }
  | { durum: "hata" };

export async function yanitVer(girdi: YanitGirdisi): Promise<YanitSonuc> {
  // GUVENLIK: Server Action dogrudan POST ile cagrilabiliyor.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  const ayristirma = sema.safeParse(girdi);
  if (!ayristirma.success) {
    return { durum: "gecersiz", alan: ayristirma.error.issues[0]?.message ?? "genel" };
  }
  const veri = ayristirma.data;

  if (!(await sinirKontrol("gonderi", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  // Anonim yanitta da ek ve daha siki sinir (KARARLAR.md 9.4) — hikayeyle ayni
  // gerekce: anonim yazmanin sosyal maliyeti yok.
  if (veri.anonimMi && !(await sinirKontrol("anonimGonderi", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  const simdi = new Date();
  const geriAlmaBitis = new Date(simdi.getTime() + GERI_ALMA_DAKIKA * 60 * 1000);

  try {
    /**
     * ⚠️ TUM DIZI TEK ISLEMDE — `dbIslem`, `db` DEGIL (HANDOFF.md 4.1 + 8).
     *
     * Dizi: yaniti yaz -> ust gonderinin `yanitSayisi` ve `ilkYanitZamani`
     * alanlarini guncelle -> basligin `sonHareketTarihi`ni tazele.
     *
     * ⚠️ YARIDA KALIRSA KUZEY YILDIZI BOZULUR — ve sessizce.
     * Yanit yazilip `ilk_yanit_zamani` yazilamazsa hikaye yanit kuyrugunda
     * (7.1 Katman 2) SONSUZA KADAR "cevapsiz" kalir: `pnpm kuzey-yildizi`
     * onu hayalet olarak sayar, kuyruk onu tekrar tekrar gosterir, oysa
     * altinda zaten bir yanit vardir. Ters yonde yarida kalirsa sayac ile
     * gercek yanit sayisi ayrisir.
     *
     * ⚠️ OKUMALAR DA `tx` UZERINDEN. `db` ile okunursa islemin disinda kalir
     * ve tutarli goruntu elde edilemez — ozellikle `yanitSayisi` alt sorgusu
     * yeni eklenen satiri gormek zorunda.
     *
     * ⚠️ ERKEN DONUSLER HICBIR YAZMADAN ONCE. Yazmadan sonra `return`
     * etseydik islem GERI ALINMAZ, COMMIT olurdu — `return` bir iptal degil.
     * Iptal gerekseydi `throw` sart olurdu.
     */
    const islem = await dbIslem.transaction(async (tx) => {
      // Ust gonderi gercekten var mi, silinmis mi, hangi baslikta?
      const [ust] = await tx
        .select({
          kimlik: gonderi.kimlik,
          baslikKimlik: gonderi.baslikKimlik,
          yazarKimlik: gonderi.yazarKimlik,
          ilkYanitZamani: gonderi.ilkYanitZamani,
          ustGonderiKimlik: gonderi.ustGonderiKimlik,
        })
        .from(gonderi)
        .where(and(eq(gonderi.kimlik, veri.ustGonderiKimlik), isNull(gonderi.silinmeTarihi)))
        .limit(1);

      if (!ust) return null;

      // Yanita yanit yok — tek seviye. Ic ice thread bu urunde tartisma
      // uretir; burada tartisma degil dayanisma isteniyor.
      if (ust.ustGonderiKimlik !== null) return null;

      const [olusan] = await tx
        .insert(gonderi)
        .values({
          baslikKimlik: ust.baslikKimlik,
          ustGonderiKimlik: ust.kimlik,
          yazarKimlik: kullaniciKimlik,
          anonimMi: veri.anonimMi,
          // Yanitta etiket istege bagli (sema nullable).
          duyguEtiketi: veri.duygu ?? null,
          govde: veri.govde,
          geriAlmaBitis,
        })
        /**
         * ⚠️ `olusturmaTarihi` DE GERI ALINIYOR — `ilkYanitZamani` icin sart.
         * Gerekce hemen asagida, "KUZEY YILDIZI OLCUMU" yorumunun sonunda.
         */
        .returning({ kimlik: gonderi.kimlik, olusturmaTarihi: gonderi.olusturmaTarihi });

      if (!olusan) throw new Error("yanit yazilamadi");

      /**
       * KUZEY YILDIZI OLCUMU — `ilk_yanit_zamani`.
       *
       * "Cevapsiz" bu urunde "yanit satiri yok" demek DEGIL, "kimse BANA
       * ulasmadi" demek. Olcum de oyle olmali. Iki durumda yazilmiyor:
       *
       * 1. ⚠️ KENDI HIKAYENE YAZDIGIN YANIT SAYILMAZ. Kisi kendi gonderisine
       *    yorum yaparsa gonderi "cevaplanmis" gorunur ama kimse ona
       *    ulasmamistir.
       *
       * 2. ⚠️ ULASMAYAN YANIT SAYILMAZ (13 Eylul). Yazar, yanit yazani
       *    ENGELLEMISSE bildirim Kapi 1'de atiliyor (bildirim/gonder.ts): yanit
       *    veritabanina yaziliyor ama yazar bunu HIC ogrenmiyor. Alan yine de
       *    yazilsaydi hikaye "cevaplanmis" sayilir, yanit kuyrugundan (7.1
       *    Katman 2) duser ve baska kimse de gormezdi — yazar icin hikaye hala
       *    cevapsizken bir daha kimse ulasamazdi.
       *
       * `coalesce` ile yalnizca ILK kez yaziliyor; sonraki yanitlar degeri
       * degistirmiyor.
       *
       * ── ⚠️ DEGER YANITIN KENDI `olusturma_tarihi`SI, `simdi` DEGIL ────────
       *
       * Once buraya `simdi` yaziliyordu — istegin BASINDA alinan bir JS
       * `new Date()`. Yanit satirinin `olusturma_tarihi` alani ise
       * `defaultNow()`, yani VERITABANININ saati. Iki ayri saat, iki ayri an:
       * olculen farklardan biri 723 ms (19 Eylul, oturumlu e2e kosusu).
       *
       * Uc ayri bedeli vardi:
       *
       *   1. `pnpm tutarlilik` yanitlanmis HER hikayeyi "tutarsiz" sayiyordu.
       *      Surekli kirmizi yanan bir denetim okunmaz hale gelir — gercek
       *      bir bozulma o gurultunun icinde kaybolurdu.
       *
       *   2. `gonderiGeriAl` ayni alani `min(y.olusturma_tarihi)` ile YENIDEN
       *      HESAPLIYOR. Iki yazici ayni alan icin farkli kaynak kullaniyordu:
       *      bir yaniti geri alip geri koymak degeri sessizce oynatirdi.
       *
       *   3. Uygulama saati ile Neon'un saati esit olmak zorunda degil.
       *      Ters yonde kayarsa `ilk_yanit_zamani`, yanitin kendisinden ONCE
       *      bir ana dusebilir — sonradan bakan biri icin anlamsiz veri.
       *
       * Artik tek kaynak var: yanitin kendi satiri.
       */
      const baskasiYaniti = ust.yazarKimlik !== kullaniciKimlik;

      let ulasabilirMi = baskasiYaniti;
      if (baskasiYaniti) {
        const [engel] = await tx
          .select({ tur: engelleme.tur })
          .from(engelleme)
          .where(
            and(
              eq(engelleme.engelleyenKimlik, ust.yazarKimlik),
              eq(engelleme.engellenenKimlik, kullaniciKimlik),
            ),
          )
          .limit(1);
        ulasabilirMi = !engel;
      }

      const ilkYanitMi = ulasabilirMi && ust.ilkYanitZamani === null;

      await tx
        .update(gonderi)
        .set({
          yanitSayisi: sql`(
          select count(*)::int from ${gonderi} as y
          where y.ust_gonderi_kimlik = ${ust.kimlik}
            and y.silinme_tarihi is null and y.gizlenme_tarihi is null
        )`,
          ...(ulasabilirMi
            ? {
                /**
                 * ⚠️ DEGER VERITABANINDAN OKUNUYOR, JS'E UGRAMIYOR.
                 *
                 * `olusan.olusturmaTarihi`yi parametre olarak geri gondermek
                 * de YETMEDI (ilk deneme, 19 Eylul): Postgres `timestamptz`
                 * MIKROSANIYE tutuyor, JS `Date` yalnizca milisaniye. Degeri
                 * surucuden alip geri yollamak son uc haneyi kirpiyor ve alan
                 * yine yanitin kendi zamanindan sapiyordu — 723 ms yerine
                 * birkac mikrosaniye, ama `pnpm tutarlilik` yine kirmizi.
                 *
                 * Alt sorgu ayni islemin icinde, yeni eklenen satiri goruyor.
                 */
                ilkYanitZamani: sql`coalesce(
                  ${gonderi.ilkYanitZamani},
                  (select y.olusturma_tarihi from ${gonderi} as y where y.kimlik = ${olusan.kimlik})
                )`,
              }
            : {}),
        })
        .where(eq(gonderi.kimlik, ust.kimlik));

      // Baslik canli kalsin: akis siralamasi son harekete bakiyor.
      await tx
        .update(baslik)
        .set({ sonHareketTarihi: simdi })
        .where(eq(baslik.kimlik, ust.baslikKimlik));

      return { yanitKimlik: olusan.kimlik, ilkYanitMi, hikayeYazari: ust.yazarKimlik };
    });

    // Ust gonderi yok ya da yanita yanit denendi — hicbir sey yazilmadi.
    if (!islem) return { durum: "hata" };

    /**
     * BILDIRIM — "Hikayene bir yanit var." (KANCA-DONGUSU.md 6.2)
     *
     * ⚠️ BU, KUZEY YILDIZININ TESLIM ADIMIDIR. Yanit veritabanina yazildi ama
     * hikayeyi yazan kisi haberdar olmazsa, onun icin hala cevapsizdir.
     *
     * KAPI 2 BURADA ISLIYOR: `geriAlmaBitis` YANITIN penceresi. Yanitini 10
     * dakika icinde geri alan kisi hic yazmamis olmali — kuyruktaki bildirim,
     * yanit silindiginde CASCADE ile birlikte siliniyor.
     *
     * Kendi hikayesine yanit yazan kisiye bildirim gitmiyor (Kapi 0); ayni
     * gerekceyle `ilk_yanit_zamani` da yazilmiyor.
     */
    /**
     * ⚠️ BILDIRIM ISLEMIN DISINDA — commit'ten SONRA.
     *
     * Islemin icine alinsaydi, bildirim katmanindaki bir hata yaniti da geri
     * alirdi: kullanicinin yazdigi soz, ona ulastirilamadigi icin silinirdi.
     * Ayrica `after` zaten istek bittikten sonra kosuyor; islem cok once
     * kapanmis oluyor.
     */
    const { yanitKimlik, ilkYanitMi, hikayeYazari } = islem;
    after(async () => {
      await bildirimOlustur({
        alanKullaniciKimlik: hikayeYazari,
        gonderenKullaniciKimlik: kullaniciKimlik,
        tur: "yanit",
        kaynakGonderiKimlik: yanitKimlik,
        geriAlmaBitis,
      });
    });

    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]", "page");

    return {
      durum: "tamam",
      yanitKimlik,
      geriAlmaBitis: geriAlmaBitis.toISOString(),
      ilkYanitMi,
    };
  } catch {
    return { durum: "hata" };
  }
}
