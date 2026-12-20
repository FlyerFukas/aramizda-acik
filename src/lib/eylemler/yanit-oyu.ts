"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { isaretleyen } from "@/lib/auth/misafir";
import { dbIslem } from "@/lib/db";
import { gonderi, yanitOyu } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { yanitDurumu, type YanitDurumu } from "@/lib/yanit-durumu";
import { YANIT_OYU } from "@/lib/yapilandirma";

/**
 * Yanit oyu — CIFT EKSEN (KARARLAR.md 18).
 *
 * ⚠️ OY YALNIZCA YANITA VERILIR. Hikayede asagi oy YOK (18.1).
 * Hikaye YASANMISLIKTIR, yanlislanamaz; yanit IDDIADIR, yanlislanabilir.
 * Asagi oy almis bir hikaye KARSI-KANITTIR ve urunun tek isini bozar.
 * Kontrol asagida sunucuda yapiliyor — Server Action dogrudan POST ile
 * cagrilabiliyor, istemci tarafi kontrol yalnizca gorsel kolaylik.
 *
 * ⚠️ DONUS DEGERINDE HAM SAYAC YOK (18.3). Yalnizca turetilmis durum
 * donuyor: "dogrulandi" | "notr" | "katlanmis". Sayi gorunur oldugu an skor
 * olur, skor siralama davetidir, siralama da 9.6'nin yasakladigi yarismayi
 * uretir.
 */

export type YanitOyuSonuc =
  | { durum: "tamam"; oyum: 1 | -1 | null; yanitDurumu: YanitDurumu }
  | { durum: "girisGerekli" }
  | { durum: "kapali" }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function yanitOyuVer(yanitKimlik: string, yon: 1 | -1): Promise<YanitOyuSonuc> {
  /**
   * GERI ALMA BAYRAGI (18.7). Kapaliyken eylem hicbir sey yazmiyor —
   * ozelligi geri almak veri silmeyi gerektirmiyor.
   */
  if (!YANIT_OYU.aktif) return { durum: "kapali" };

  /**
   * KIM ISARETLIYOR (KARARLAR.md 46.5): uye ise oturumu, degilse imzali
   * misafir cerezi (yoksa yeni misafir kimligi). Kimlik SUNUCUDA cozuluyor;
   * Server Action dogrudan POST ile cagrilabiliyor, istemciden kimlik alinmiyor.
   */
  const kim = await isaretleyen();
  if ("hata" in kim) return { durum: "cokFazlaDeneme" };

  const kullaniciKimlik = kim.kimlik;

  if (yon !== 1 && yon !== -1) return { durum: "hata" };

  if (!(await sinirKontrol("bende", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    /**
     * ⚠️ TUM DIZI TEK ISLEMDE — `dbIslem`, `db` DEGIL (HANDOFF.md 4.1 + 8).
     *
     * Dizi: hedefi oku -> mevcut oyu oku -> karar ver (ekle / sil / yonunu
     * degistir) -> sayaclari yeniden hesapla.
     *
     * ⚠️ YARIDA KALIRSA SAYAC SAPAR — ve sapan sayac bir yaniti HAKSIZ YERE
     * KATLAR. `yanitDurumu` esigi (18.x) dogrudan bu iki sutundan besleniyor:
     * oy satiri yazilip sayac guncellenmezse, bir sonraki oyda hesap yanlis
     * tabandan baslar. Katlanan yanit kullaniciya "yardimci bulunmadi" der —
     * bu urunde bir insanin uzattigi eli geri cevirmek demek.
     *
     * ⚠️ OKUMALAR DA `tx` UZERINDEN: sayac alt sorgulari, ayni islemde yeni
     * yazilan/silinen oy satirini gormek zorunda.
     *
     * ⚠️ ERKEN DONUSLER HICBIR YAZMADAN ONCE — `return` islemi geri ALMAZ,
     * commit eder. Yazmadan sonra iptal gerekseydi `throw` sart olurdu.
     */
    const islem = await dbIslem.transaction(async (tx) => {
      const [hedef] = await tx
        .select({
          kimlik: gonderi.kimlik,
          ustGonderiKimlik: gonderi.ustGonderiKimlik,
          yazarKimlik: gonderi.yazarKimlik,
          silinmeTarihi: gonderi.silinmeTarihi,
        })
        .from(gonderi)
        .where(eq(gonderi.kimlik, yanitKimlik))
        .limit(1);

      if (!hedef || hedef.silinmeTarihi) return { durum: "hata" } as const;

      /**
       * ⚠️ EN KRITIK KONTROL: yalnizca YANIT oylanabilir.
       *
       * `ust_gonderi_kimlik` bos ise bu bir ANA HIKAYE. Bu satir kalkarsa
       * biri dogrudan POST ile bir hikayeye eksi oy verebilir ve urunun
       * savunmasiz iceriginin uzerine bir ceza mekanizmasi kurulmus olur.
       */
      if (!hedef.ustGonderiKimlik) return { durum: "yetkisiz" } as const;

      /**
       * Kendi yanitina oy veremezsin.
       *
       * Olumlu yonde kendini dogrulatmak, olumsuz yonde ise anlamsiz. Her iki
       * durumda da olculen sey TOPLULUGUN gorusu olmaktan cikar.
       */
      if (hedef.yazarKimlik === kullaniciKimlik) return { durum: "yetkisiz" } as const;

      const [mevcut] = await tx
        .select({ yon: yanitOyu.yon })
        .from(yanitOyu)
        .where(
          and(eq(yanitOyu.yanitKimlik, yanitKimlik), eq(yanitOyu.kullaniciKimlik, kullaniciKimlik)),
        )
        .limit(1);

      /**
       * Ayni yone tekrar basmak oyu GERI ALIR (toggle); farkli yone basmak
       * fikir degistirmektir ve satiri gunceller — yeni satir acmaz.
       * Bilesik birincil anahtar zaten ikinci satiri reddederdi.
       */
      let oyum: 1 | -1 | null;
      if (mevcut && mevcut.yon === yon) {
        await tx
          .delete(yanitOyu)
          .where(
            and(
              eq(yanitOyu.yanitKimlik, yanitKimlik),
              eq(yanitOyu.kullaniciKimlik, kullaniciKimlik),
            ),
          );
        oyum = null;
      } else {
        await tx
          .insert(yanitOyu)
          .values({ yanitKimlik, kullaniciKimlik, yon })
          .onConflictDoUpdate({
            target: [yanitOyu.yanitKimlik, yanitOyu.kullaniciKimlik],
            set: { yon },
          });
        oyum = yon;
      }

      /**
       * Sayaclar tablodan YENIDEN HESAPLANIYOR, +1/-1 yapilmiyor.
       *
       * `bende` ve `destek_sayaci` ile ayni gerekce: es zamanli istekler
       * artislari kaybettirebilir. Burada ayrica KATLAMA esigini besliyorlar —
       * sapmis bir sayac, bir yaniti haksiz yere katlayabilir.
       */
      const [guncel] = await tx
        .update(gonderi)
        .set({
          olumluOySayisi: sql`(
          select count(*)::int from ${yanitOyu}
          where ${yanitOyu.yanitKimlik} = ${yanitKimlik} and ${yanitOyu.yon} = 1
        )`,
          olumsuzOySayisi: sql`(
          select count(*)::int from ${yanitOyu}
          where ${yanitOyu.yanitKimlik} = ${yanitKimlik} and ${yanitOyu.yon} = -1
        )`,
        })
        .where(eq(gonderi.kimlik, yanitKimlik))
        .returning({
          olumlu: gonderi.olumluOySayisi,
          olumsuz: gonderi.olumsuzOySayisi,
        });

      return {
        durum: "tamam",
        oyum,
        // Ham sayac BURADA turetilmis duruma cevriliyor ve disari cikmiyor.
        yanitDurumu: yanitDurumu(guncel?.olumlu ?? 0, guncel?.olumsuz ?? 0),
      } as const;
    });

    if (islem.durum !== "tamam") return islem;

    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]", "page");

    return islem;
  } catch {
    return { durum: "hata" };
  }
}
