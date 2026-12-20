"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { kisiTakip, user } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";

/**
 * KISI TAKIBI — ac/kapat (KARARLAR.md 37).
 *
 * ⚠️ SESSIZ. Takip edilen kisiye bildirim GITMIYOR. "X seni takip etti"
 * bir statu sinyali: insanlari takip ettirmek icin yazmaya iter —
 * LinkedIn'e donduren sey tam olarak bu (9.6).
 *
 * ⚠️ GIZLI. Takip listesini yalnizca takip eden kisi goruyor.
 */

export type KisiTakipSonucu =
  | { durum: "tamam"; takipEdiyor: boolean }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function kisiTakibiDegistir(hedefKimlik: string): Promise<KisiTakipSonucu> {
  // GUVENLIK: Server Action arayuzden gecmeden dogrudan POST ile cagrilabilir.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const benim = oturum.user.id;

  // Kendini takip etmek anlamsiz; DB'de de bir CHECK kisiti var.
  if (hedefKimlik === benim || typeof hedefKimlik !== "string" || hedefKimlik.length > 64) {
    return { durum: "hata" };
  }

  // Baslik takibiyle ayni kova: tek dokunusluk, ucuz, tekrarlanabilir isaret.
  if (!(await sinirKontrol("bende", benim))) return { durum: "cokFazlaDeneme" };

  try {
    /**
     * ⚠️ HEDEF GERCEKTEN TAKIP EDILEBILIR MI — uc kosul birden:
     *   - var ve yasakli degil
     *   - izleyen onu ENGELLEMEMIS/SESSIZE ALMAMIS
     *   - o izleyeni ENGELLEMEMIS
     * Son ikisi ortak suzgecten geciyor. Engellenmis birini takip edebilmek,
     * engellemenin arka kapisi olurdu: profil kapali ama "takip ettiklerin"
     * akisinda yazdiklari akmaya devam ederdi.
     */
    const [hedef] = await db
      .select({ kimlik: user.id })
      .from(user)
      .where(
        and(
          eq(user.id, hedefKimlik),
          or(isNull(user.banned), eq(user.banned, false)),
          engellemeDisi(benim, user.id),
        ),
      )
      .limit(1);

    if (!hedef) return { durum: "hata" };

    const [mevcut] = await db
      .select({ k: kisiTakip.takipEdilenKimlik })
      .from(kisiTakip)
      .where(
        and(eq(kisiTakip.takipEdenKimlik, benim), eq(kisiTakip.takipEdilenKimlik, hedefKimlik)),
      )
      .limit(1);

    /**
     * OKU → KARAR → YAZ ama ISLEM GEREKMIYOR (baslik-takip.ts ile ayni
     * gerekce): yaris durumunda birincil anahtar ikinci eklemeyi reddediyor,
     * `onConflictDoNothing` yutuyor; ikinci silme sifir satir etkiliyor.
     * Sonuc her iki sirada da ayni.
     */
    if (mevcut) {
      await db
        .delete(kisiTakip)
        .where(
          and(eq(kisiTakip.takipEdenKimlik, benim), eq(kisiTakip.takipEdilenKimlik, hedefKimlik)),
        );
    } else {
      await db
        .insert(kisiTakip)
        .values({ takipEdenKimlik: benim, takipEdilenKimlik: hedefKimlik })
        .onConflictDoNothing();
    }

    revalidatePath("/[locale]/u/[kullaniciAdi]", "page");
    revalidatePath("/[locale]/takip", "page");

    return { durum: "tamam", takipEdiyor: !mevcut };
  } catch {
    return { durum: "hata" };
  }
}
