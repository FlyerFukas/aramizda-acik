"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { isaretleyen } from "@/lib/auth/misafir";
import { db } from "@/lib/db";
import { geriBildirim } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * OZEL GERI BILDIRIM — "Bize yaz" (KARARLAR.md 14.2, ikinci kanal · C2).
 *
 * ⚠️ BIRINCI KANAL BU DEGIL. 14.2 geri bildirimin asil yeri olarak
 * SABITLENMIS RESMI BASLIGI seciyor: orada oneriler gorunur oluyor ve
 * "ben de" dogal bir oylama yapiyor. Bu kanal onun yerine gecmiyor,
 * SINIRINI kapatiyor: "Herkes fikrini herkesin onunde soylemez."
 *
 * Arayuz de bunu soyluyor — formun altinda acik basliga giden bir baglanti
 * var ("herkesin gormesinde sakinca yoksa orasi daha iyi"). Kullaniciyi
 * ozel kanala itmiyoruz; secenegi actik, tercihi ona birakiyoruz.
 *
 * ⚠️ ODUL YOK (9.6 · Ariely ch04). Geri bildirime puan, rozet ya da tesekkur
 * rozeti verilmiyor. Kucuk odul hic odulden kotudur ve sosyal normu piyasa
 * normuna cevirir — birisi "urunu dusundugu icin" degil "puan icin" yazmaya
 * baslar. Karsilik yalnizca GORUNURLUK: okundugunu soyluyoruz.
 */

const sema = z.object({
  govde: z.string().trim().min(1, "alanBos").max(4000, "govdeUzun"),
});

export type GeriBildirimSonuc =
  | { durum: "tamam" }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz"; alan: string }
  | { durum: "hata" };

export async function geriBildirimGonder(girdi: { govde: string }): Promise<GeriBildirimSonuc> {
  /**
   * UYE OLMAYAN DA YAZABILIR (KARARLAR.md 46.10): ana sayfadaki "Buranin
   * kendisi hakkinda" kutusu dogrudan buraya yaziyor. Kimlik sunucuda
   * cozuluyor (oturum ya da imzali misafir cerezi, 46.5); yazilan yalnizca
   * moderatorlere gidiyor. Fren: kisi basina saatte 20 (asagida) + IP basina
   * saatte 5 yeni misafir.
   */
  const kim = await isaretleyen();
  if ("hata" in kim) return { durum: "cokFazlaDeneme" };

  const kullaniciKimlik = kim.kimlik;

  const ayristirma = sema.safeParse(girdi);
  if (!ayristirma.success) {
    return { durum: "gecersiz", alan: ayristirma.error.issues[0]?.message ?? "genel" };
  }

  /**
   * `sikayet` kovasiyla ayni pencere (saatte 20): ikisi de moderatore is
   * cikaran, nadir ve kotuye kullanilabilir eylemler. Ayri bir kova acmak
   * sayilari cogaltirdi, korumayi degil.
   */
  if (!(await sinirKontrol("sikayet", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    await db.insert(geriBildirim).values({
      yazarKimlik: kullaniciKimlik,
      govde: ayristirma.data.govde,
    });

    revalidatePath("/[locale]/moderasyon", "page");
    return { durum: "tamam" };
  } catch {
    return { durum: "hata" };
  }
}

/**
 * Moderator bir geri bildirimi okundu isaretliyor.
 *
 * ⚠️ BU BIR "TAMAMLANDI" KUTUSU DEGIL, bir takip isareti. Geri bildirimin
 * kapanmasi diye bir sey yok — kimseye "isleme alindi" sozu verilmiyor.
 */
export async function geriBildirimOkundu(kimlik: string): Promise<GeriBildirimSonuc> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };
  if (oturum.user.role !== "admin") return { durum: "hata" };

  if (!(await sinirKontrol("moderasyon", oturum.user.id))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    await db
      .update(geriBildirim)
      .set({ okunduMu: true })
      .where(and(eq(geriBildirim.kimlik, kimlik), eq(geriBildirim.okunduMu, false)));

    revalidatePath("/[locale]/moderasyon", "page");
    return { durum: "tamam" };
  } catch {
    return { durum: "hata" };
  }
}
