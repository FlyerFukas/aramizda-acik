"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { engelleme, gonderi } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * ENGELLEME VE SESSIZE ALMA (KARARLAR.md Katman 3 · B5).
 *
 * ⚠️ IKISI FARKLI SEYLER — arayuzde iki dugme varsa iki davranis olmali.
 *
 *   engelle     → CIFT YONLU. Ben onu gormem, o beni gormez.
 *   sessize_al  → TEK YONLU. Ben onu gormem; o beni gormeye ve yanit
 *                 yazmaya devam eder ("etkilesim kapanmaz").
 *
 * Kural sorgu tarafinda: `lib/sorgular/engelleme-suzgeci.ts`. Bildirim
 * tarafinda ikisi de ayni — Kapi 1 her iki turde de bildirimi dusuruyor.
 *
 * ── ⚠️ ANONIMLIK: BU EYLEM BIR SIZINTI NOKTASI ─────────────────────────────
 *
 * Kullanici bir GONDERIDEN engelliyor, kisiden degil — ve o gonderi anonim
 * olabilir. Kimlik istemciye HIC gonderilmiyor; sunucu gonderiden yazari
 * kendisi buluyor. Boylece "engelle"ye basmak kimin yazdigini ogrenmenin
 * yolu olmuyor.
 *
 * Kaynak anonimse satira `kaynakAnonimMi` isaretleniyor; ayarlardaki liste
 * o kaydin yerine notr bir etiket gosteriyor. Bu sutun olmasaydi engelleme
 * listesi dogrudan bir deanonimlestirme araci olurdu.
 */

const sema = z.object({
  gonderiKimlik: z.uuid(),
  tur: z.enum(["engelle", "sessize_al"]),
});

export type EngellemeSonuc =
  | { durum: "tamam"; tur: "engelle" | "sessize_al" }
  | { durum: "girisGerekli" }
  | { durum: "kendisi" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function gonderidenEngelle(girdi: {
  gonderiKimlik: string;
  tur: "engelle" | "sessize_al";
}): Promise<EngellemeSonuc> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  const ayristirma = sema.safeParse(girdi);
  if (!ayristirma.success) return { durum: "hata" };
  const veri = ayristirma.data;

  /**
   * `sikayet` kovasiyla ayni pencere: ikisi de nadir, agir sonuclu ve
   * kotuye kullanilabilir eylemler. Ayri bir kova acmak sayilari cogaltirdi.
   */
  if (!(await sinirKontrol("sikayet", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    /**
     * ⚠️ YAZAR SUNUCUDA BULUNUYOR, ISTEMCIDEN ALINMIYOR.
     * Istemciye kimlik gondermek, anonim gonderinin yazarini arayuze
     * sizdirmak demekti — "engelle" dugmesi kimlik ogrenme araci olurdu.
     */
    const [hedef] = await db
      .select({ yazarKimlik: gonderi.yazarKimlik, anonimMi: gonderi.anonimMi })
      .from(gonderi)
      .where(and(eq(gonderi.kimlik, veri.gonderiKimlik), isNull(gonderi.silinmeTarihi)))
      .limit(1);

    if (!hedef?.yazarKimlik) return { durum: "hata" };
    if (hedef.yazarKimlik === kullaniciKimlik) return { durum: "kendisi" };

    await db
      .insert(engelleme)
      .values({
        engelleyenKimlik: kullaniciKimlik,
        engellenenKimlik: hedef.yazarKimlik,
        tur: veri.tur,
        kaynakAnonimMi: hedef.anonimMi,
      })
      .onConflictDoUpdate({
        target: [engelleme.engelleyenKimlik, engelleme.engellenenKimlik],
        set: {
          tur: veri.tur,
          /**
           * ⚠️ MASKE YALNIZCA SIKILASIR, GEVSEMEZ.
           *
           * Ayni kisi bir kez adiyla gorunur bir icerikten engellenmisse
           * kullanici adini ZATEN biliyor; sonradan anonim bir gonderiden
           * tekrar engellemek maskeyi geri getirmemeli — yoksa liste
           * anlasilmaz olur, korunan bir sey de olmaz.
           */
          kaynakAnonimMi: hedef.anonimMi ? engelleme.kaynakAnonimMi : false,
        },
      });

    // Engellenen kisinin icerigi her yerden kalkmali.
    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]/ayarlar", "page");

    return { durum: "tamam", tur: veri.tur };
  } catch {
    return { durum: "hata" };
  }
}

/**
 * Engellemeyi kaldirir (ayarlar sayfasindan).
 *
 * ⚠️ BU EYLEM OLMADAN ENGELLEME TEK YONLU BIR KAPI OLURDU. Kirilgan bir anda
 * verilen karar geri alinabilir olmali; aksi halde kullanici dugmeye basmaya
 * korkar ve kendini korumaz.
 */
export async function engellemeKaldir(engellenenKimlik: string): Promise<EngellemeSonuc> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  if (!(await sinirKontrol("sikayet", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    await db
      .delete(engelleme)
      .where(
        and(
          eq(engelleme.engelleyenKimlik, kullaniciKimlik),
          eq(engelleme.engellenenKimlik, engellenenKimlik),
        ),
      );

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]/ayarlar", "page");

    return { durum: "tamam", tur: "engelle" };
  } catch {
    return { durum: "hata" };
  }
}
