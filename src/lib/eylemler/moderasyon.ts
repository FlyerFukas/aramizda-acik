"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { yoneticilereBildir } from "@/lib/bildirim/yonetici";
import { db, dbIslem } from "@/lib/db";
import { gonderi, moderasyonKaydi, sikayet } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { OTOMATIK_GIZLEME } from "@/lib/yapilandirma";

/**
 * Sikayet + OTOMATIK GIZLEME — KARARLAR.md 18.6.
 *
 * ⚠️ BU DOSYADAN ONCE ESIK YOKTU. `sikayet` tablosu vardi, sikayetler
 * birikiyordu ve HICBIR SEY OLMUYORDU — ne otomatik bir eylem, ne de onlari
 * yazan bir arayuz. Bu, bu projenin en sik tuzagi: sessizce calismayan
 * ozellik (DURUM.md 18, 22, 23).
 *
 * Esik asilinca:
 *   1. icerik otomatik GIZLENIR (`gizlenme_tarihi`) — silinmez
 *   2. `moderasyon_kaydi`na yazilir (denetim izi, KARARLAR.md Katman 4)
 *   3. yazara bildirim gider
 *   4. moderator tek tikla geri alabilir (`gizlenme_tarihi = null`)
 */

const SEBEPLER = ["spam", "hakaret", "yikici_yanit", "yanlis_bilgi", "diger"] as const;

const sema = z.object({
  gonderiKimlik: z.string().uuid(),
  sebep: z.enum(SEBEPLER),
  aciklama: z.string().trim().max(1000).optional(),
});

export type SikayetGirdisi = z.infer<typeof sema>;

export type SikayetSonuc =
  | { durum: "tamam"; zatenVarMi: boolean }
  | { durum: "girisGerekli" }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz"; alan: string }
  | { durum: "hata" };

export async function sikayetEt(girdi: SikayetGirdisi): Promise<SikayetSonuc> {
  // GUVENLIK: Server Action dogrudan POST ile cagrilabiliyor.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  const ayristirma = sema.safeParse(girdi);
  if (!ayristirma.success) {
    return { durum: "gecersiz", alan: ayristirma.error.issues[0]?.message ?? "genel" };
  }
  const veri = ayristirma.data;

  if (!(await sinirKontrol("sikayet", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    const [hedef] = await db
      .select({
        kimlik: gonderi.kimlik,
        yazarKimlik: gonderi.yazarKimlik,
        ustGonderiKimlik: gonderi.ustGonderiKimlik,
        silinmeTarihi: gonderi.silinmeTarihi,
        gizlenmeTarihi: gonderi.gizlenmeTarihi,
      })
      .from(gonderi)
      .where(eq(gonderi.kimlik, veri.gonderiKimlik))
      .limit(1);

    if (!hedef || hedef.silinmeTarihi) return { durum: "hata" };

    // Kendi icerigini sikayet etmek anlamsiz; sayaci da kirletir.
    if (hedef.yazarKimlik === kullaniciKimlik) return { durum: "yetkisiz" };

    /**
     * Ayni kisi ayni icerigi iki kez sikayet edemiyor — `sikayet_essiz`
     * benzersiz indeksi bunu zaten garanti ediyor. `onConflictDoNothing`
     * ikinci denemeyi sessizce yutuyor: kullaniciya hata gostermek, ilk
     * sikayetinin kaydedilmedigi izlenimi verirdi.
     */
    const eklenen = await db
      .insert(sikayet)
      .values({
        gonderiKimlik: veri.gonderiKimlik,
        sikayetEdenKimlik: kullaniciKimlik,
        sebep: veri.sebep,
        aciklama: veri.aciklama || null,
      })
      .onConflictDoNothing()
      .returning({ kimlik: sikayet.kimlik });

    const yeniSikayet = eklenen.length > 0;

    // Zaten gizlenmisse tekrar sayip tekrar bildirim gondermeye gerek yok.
    if (yeniSikayet && !hedef.gizlenmeTarihi) {
      await esikKontrol({
        gonderiKimlik: veri.gonderiKimlik,
        yazarKimlik: hedef.yazarKimlik,
        yanitMi: hedef.ustGonderiKimlik !== null,
        ustGonderiKimlik: hedef.ustGonderiKimlik,
      });
    }

    /**
     * YONETICIYE "YENI SIKAYET" (KARARLAR.md 54): Furkan "bildir'e basilinca
     * bana bildirim dusuyor degil mi" diye sordu; dusmuyordu, sikayet yalnizca
     * moderasyon kuyruguna giriyordu. Ayni icerige okunmamis bildirim varken
     * ikincisi acilmiyor (`tekilMi`). Sikayet edenin adi bildirimde yok.
     */
    if (yeniSikayet) {
      after(async () => {
        try {
          await yoneticilereBildir({
            tur: "yeni_sikayet",
            kaynakGonderiKimlik: veri.gonderiKimlik,
            haricKimlik: kullaniciKimlik,
          });
        } catch (hata) {
          console.error("[bildirim] yoneticiye sikayet bildirimi yazilamadi:", hata);
        }
      });
    }

    revalidatePath("/[locale]/baslik/[slug]", "page");
    return { durum: "tamam", zatenVarMi: !yeniSikayet };
  } catch {
    return { durum: "hata" };
  }
}

/**
 * ESIK KONTROLU — asimetrik (KARARLAR.md 18.6).
 *
 * ⚠️ ESIGIN ASIMETRIK OLMASI BIR IHMAL DEGIL, URUN KARARI:
 *   hikaye 5  -> bu urunun var olma sebebi olan savunmasiz icerigin iki-uc
 *                kisilik bir klik grubu tarafindan susturulmasina izin vermemek
 *   yanit  3  -> yanit bir IDDIADIR; yanlis ya da yikici bir iddianin hizli
 *                kapanmasi hikaye sahibini KORUR (9.1)
 *
 * Sayim FARKLI KULLANICI uzerinden: `sikayet_essiz` indeksi bir kisinin ayni
 * icerigi iki kez sikayet etmesini zaten engelliyor, yani satir sayisi =
 * farkli kullanici sayisi.
 */
async function esikKontrol(girdi: {
  gonderiKimlik: string;
  yazarKimlik: string;
  yanitMi: boolean;
  ustGonderiKimlik: string | null;
}): Promise<void> {
  const esik = girdi.yanitMi
    ? OTOMATIK_GIZLEME.yanitSikayetEsigi
    : OTOMATIK_GIZLEME.hikayeSikayetEsigi;

  /**
   * ⚠️ TUM DIZI TEK ISLEMDE — `dbIslem`, `db` DEGIL (HANDOFF.md 4.1 + 8).
   *
   * Dizi: sikayet say -> esik gecti mi -> gizle -> ust hikayeyi duzelt ->
   * denetim kaydi. Bu bir "oku -> karar ver -> yaz" zinciri ve yarida
   * kalirsa icerik GIZLI kalip DENETIM IZI YAZILMAZ — KARARLAR.md Katman 4
   * "kim neyi ne zaman gizledi" diyor, cevapsiz kalir.
   *
   * `db.transaction()` HTTP surucusunde `No transactions support` firlatir ve
   * cagiran taraf hatayi yutar: dugme sessizce hicbir sey yapmaz. `dbIslem`
   * WebSocket surucusu ve gercek islem aciyor.
   *
   * Okumalar da `tx` uzerinden — `db` ile okunsa islemin disinda kalir ve
   * tutarli goruntu elde edilemez.
   */
  const sonuc = await dbIslem.transaction(async (tx) => {
    const [sayim] = await tx
      .select({ sayi: sql<number>`count(*)::int` })
      .from(sikayet)
      .where(
        and(
          eq(sikayet.gonderiKimlik, girdi.gonderiKimlik),
          // Incelenip "kalsin" denmis sikayetler tekrar sayilmiyor — yoksa
          // moderatorun verdigi karar bir sonraki sikayetle gecersizlesirdi.
          eq(sikayet.durum, "beklemede"),
        ),
      );

    if ((sayim?.sayi ?? 0) < esik) return false;

    /**
     * GIZLE — silme DEGIL.
     *
     * `gizlenme_tarihi` ayri bir alan; `silinme_tarihi`ye dokunulmuyor.
     * Moderator tek tikla `null` yapip geri alabilir. Yanlis bir otomatik
     * gizlemenin kalici bir silme gibi gorunmesi, savunmasiz icerikte kabul
     * edilemez.
     *
     * `isNull(gizlenmeTarihi)` kosulu: es zamanli iki sikayet ayni anda esigi
     * gecerse ikinci guncelleme hicbir satir donmez ve ikinci bildirim gitmez.
     */
    const [gizlenen] = await tx
      .update(gonderi)
      .set({ gizlenmeTarihi: new Date() })
      .where(and(eq(gonderi.kimlik, girdi.gonderiKimlik), isNull(gonderi.gizlenmeTarihi)))
      .returning({ kimlik: gonderi.kimlik });

    if (!gizlenen) return false;

    /**
     * ⚠️ GIZLENEN YANIT, UST HIKAYENIN SAYACLARINI DUZELTMELI.
     *
     * `gonderiGeriAl`daki ile ayni gerekce: `ilk_yanit_zamani` dolu kalirsa
     * hikaye "cevaplanmis" sayilir ve yanit kuyrugundan (7.1 Katman 2) kalici
     * duser — gorunur tek yaniti gizlenmis bir hikaye, sifir yanitla ortada
     * kalir ve kimse bir daha gormez.
     *
     * Urun acisindan da dogrusu bu: esigi asip gizlenen bir yanit, birinin
     * gercekten ULASMASI degildi (KARARLAR.md 15.4).
     */
    if (girdi.yanitMi && girdi.ustGonderiKimlik) {
      const ustKimlik = girdi.ustGonderiKimlik;
      const [ust] = await tx
        .select({ yazarKimlik: gonderi.yazarKimlik })
        .from(gonderi)
        .where(eq(gonderi.kimlik, ustKimlik))
        .limit(1);

      if (ust) {
        await tx
          .update(gonderi)
          .set({
            yanitSayisi: sql`(
            select count(*)::int from ${gonderi} as y
            where y.ust_gonderi_kimlik = ${ustKimlik}
              and y.silinme_tarihi is null and y.gizlenme_tarihi is null
          )`,
            ilkYanitZamani: sql`(
            select min(y.olusturma_tarihi) from ${gonderi} as y
            where y.ust_gonderi_kimlik = ${ustKimlik}
              and y.silinme_tarihi is null and y.gizlenme_tarihi is null
              and y.yazar_kimlik <> ${ust.yazarKimlik}
          )`,
          })
          .where(eq(gonderi.kimlik, ustKimlik));
      }
    }

    /**
     * DENETIM IZI (KARARLAR.md Bolum 2, Katman 4).
     * `moderator_kimlik` NULL — bunu bir insan degil ESIK yapti. Kayit,
     * "kim neyi ne zaman gizledi" sorusunu otomatik eylemler icin de cevapliyor.
     */
    await tx.insert(moderasyonKaydi).values({
      moderatorKimlik: null,
      hedefTur: girdi.yanitMi ? "yanit" : "gonderi",
      hedefKimlik: girdi.gonderiKimlik,
      islem: "otomatik_gizle",
      gerekce: `sikayet esigi asildi (${sayim?.sayi} >= ${esik})`,
    });

    return true;
  });

  // Islem basarisizsa ya da esik gecilmediyse bildirim de gitmiyor.
  if (!sonuc) return;

  /**
   * YAZARA HABER VER — ISLEM DISINDA, bilerek.
   *
   * Sessiz kalmak, kisinin hikayesinin aciklamasiz yok olmasi demek olurdu —
   * bu urunde en kotu deneyim. Bildirim TEPKI turunde: kotaya takilmiyor.
   *
   * `gonderenKullaniciKimlik` YOK: bunu bir kisi degil esik tetikledi.
   * Sikayet edenlerin kimligi yazara ASLA gitmiyor.
   */
  after(async () => {
    await bildirimOlustur({
      alanKullaniciKimlik: girdi.yazarKimlik,
      tur: "icerik_gizlendi",
      kaynakGonderiKimlik: girdi.gonderiKimlik,
    });
  });
}

/**
 * ── MODERATOR EYLEMLERI ───────────────────────────────────────────────────
 *
 * ⚠️ HER ISLEM `moderasyon_kaydi`NA YAZILIYOR (KARARLAR.md Bolum 2, Katman 4).
 * "Kim neyi ne zaman gizledi/gosterdi" sorusu her zaman cevaplanabilir olmali.
 * Anonim icerikte bu ozellikle onemli: moderator gercek kimligi goruyor
 * (9.4) ve bu yetkinin denetlenebilir olmasi sart.
 */

/**
 * Moderator kapisi — oturum + rol + hiz siniri, tek yerde.
 *
 * ⚠️ HER MODERATOR EYLEMI BUNUNLA BASLIYOR. Ucunu ayri ayri her eylemde
 * tekrarlamak, birinde unutulmasi demek olurdu; tek kapi tek noktada
 * denetlenebilir.
 *
 * better-auth `admin()` eklentisi rolu `user.role` alanina yaziyor.
 */
async function moderatorKapisi(): Promise<{ kimlik: string } | null> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return null;
  if (oturum.user.role !== "admin") return null;

  // Ele gecirilmis moderator hesabi betikle toplu gizleme yapamasin.
  if (!(await sinirKontrol("moderasyon", oturum.user.id))) return null;

  return { kimlik: oturum.user.id };
}

export type ModerasyonSonuc = "tamam" | "yetkisiz" | "hata";

/**
 * Icerigi gizle ya da geri getir — TEK eylem, iki yon.
 *
 * Geri getirme (`gizle: false`) otomatik gizlemenin GERI ALINABILIR olmasinin
 * karsiligi: yanlis bir otomatik gizleme kalici bir silme gibi gorunmemeli
 * (18.6). Moderator tek tikla temizliyor.
 */
export async function icerikGorunurlugu(
  gonderiKimlik: string,
  gizle: boolean,
  gerekce?: string,
): Promise<ModerasyonSonuc> {
  const mod = await moderatorKapisi();
  if (!mod) return "yetkisiz";

  try {
    await dbIslem.transaction(async (tx) => {
      const [hedef] = await tx
        .select({ ustGonderiKimlik: gonderi.ustGonderiKimlik })
        .from(gonderi)
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .limit(1);

      if (!hedef) throw new Error("gonderi yok");

      await tx
        .update(gonderi)
        .set({ gizlenmeTarihi: gizle ? new Date() : null })
        .where(eq(gonderi.kimlik, gonderiKimlik));

      /**
       * Gizleme/gosterme ust hikayenin sayaclarini etkiliyor: gizli bir yanit
       * "ulasmis yanit" sayilmiyor (15.4). Ayni yeniden hesaplama.
       */
      if (hedef.ustGonderiKimlik) {
        const ustKimlik = hedef.ustGonderiKimlik;
        const [ust] = await tx
          .select({ yazarKimlik: gonderi.yazarKimlik })
          .from(gonderi)
          .where(eq(gonderi.kimlik, ustKimlik))
          .limit(1);

        if (ust) {
          await tx
            .update(gonderi)
            .set({
              yanitSayisi: sql`(
                select count(*)::int from ${gonderi} as y
                where y.ust_gonderi_kimlik = ${ustKimlik}
                  and y.silinme_tarihi is null and y.gizlenme_tarihi is null
              )`,
              ilkYanitZamani: sql`(
                select min(y.olusturma_tarihi) from ${gonderi} as y
                where y.ust_gonderi_kimlik = ${ustKimlik}
                  and y.silinme_tarihi is null and y.gizlenme_tarihi is null
                  and y.yazar_kimlik <> ${ust.yazarKimlik}
              )`,
            })
            .where(eq(gonderi.kimlik, ustKimlik));
        }
      }

      /**
       * Bekleyen sikayetler karara baglaniyor. Aksi halde icerik gorunur
       * yapildiktan sonra eski sikayetler hala "beklemede" kalir ve bir
       * sonraki sikayet esigi ANINDA yeniden tetikler — moderatorun karari
       * bir tik sonra gecersizlesirdi.
       */
      await tx
        .update(sikayet)
        .set({
          durum: gizle ? "incelendi_gizlendi" : "incelendi_kaldi",
          inceleyenKimlik: mod.kimlik,
          incelemeTarihi: new Date(),
        })
        .where(and(eq(sikayet.gonderiKimlik, gonderiKimlik), eq(sikayet.durum, "beklemede")));

      await tx.insert(moderasyonKaydi).values({
        moderatorKimlik: mod.kimlik,
        hedefTur: hedef.ustGonderiKimlik ? "yanit" : "gonderi",
        hedefKimlik: gonderiKimlik,
        islem: gizle ? "gizle" : "goster",
        gerekce: gerekce?.trim() || null,
      });
    });

    revalidatePath("/[locale]/moderasyon", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]", "page");
    return "tamam";
  } catch {
    return "hata";
  }
}

/**
 * Sikayeti "incelendi, icerik kalsin" diye kapat — icerige DOKUNMADAN.
 *
 * Esik henuz asilmamis ama sikayet yersizse kullaniliyor. Kapatilmazsa o
 * sikayet sayimda durmaya devam eder ve esigi bir sonraki sikayetle birlikte
 * haksiz yere tetikler.
 */
export async function sikayetiKapat(
  gonderiKimlik: string,
  gerekce?: string,
): Promise<ModerasyonSonuc> {
  const mod = await moderatorKapisi();
  if (!mod) return "yetkisiz";

  try {
    await dbIslem.transaction(async (tx) => {
      await tx
        .update(sikayet)
        .set({
          durum: "incelendi_kaldi",
          inceleyenKimlik: mod.kimlik,
          incelemeTarihi: new Date(),
        })
        .where(and(eq(sikayet.gonderiKimlik, gonderiKimlik), eq(sikayet.durum, "beklemede")));

      await tx.insert(moderasyonKaydi).values({
        moderatorKimlik: mod.kimlik,
        hedefTur: "gonderi",
        hedefKimlik: gonderiKimlik,
        islem: "sikayet_kapat",
        gerekce: gerekce?.trim() || null,
      });
    });

    revalidatePath("/[locale]/moderasyon", "page");
    return "tamam";
  } catch {
    return "hata";
  }
}
