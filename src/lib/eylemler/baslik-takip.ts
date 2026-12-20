"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { baslik, baslikTakip } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * BASLIK TAKIBI (KANCA-DONGUSU.md 4 · 7.1 Katman 1).
 *
 * ⚠️ BU DUGME BIR TERCIH DEGIL, BIR YATIRIM.
 *
 * KANCA-DONGUSU 4'teki yatirim tablosunda "baslik takip etmek" bir sonraki
 * TETIKLEYICIYI YUKLUYOR: "takip ettigin baslikta yeni bir hikaye var."
 * Yani takip, kullanicinin kendi donusunu kendisinin planlamasi.
 *
 * ⚠️ TAKIPCI SAYISI HICBIR YERDE GOSTERILMIYOR (9.6 · KANCA-DONGUSU 4:
 * "Sayiyi gosterme — gosterdigin an LinkedIn'e doner"). Bu tablo yalnizca
 * eslestirme ve bildirim icin okunuyor; bir populerlik olcusu degil.
 *
 * ⚠️ TAKIP GIZLI. Kimin neyi takip ettigini baska kimse goremiyor. Basliklar
 * "mülakattan elendim", "bolumumu sevmiyorum" gibi seyler; takip listesi
 * gorunur olsaydi kisinin hayatinin en kirilgan yerlerinin listesi olurdu.
 */

export type TakipSonucu =
  | { durum: "tamam"; takipEdiliyor: boolean }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function baslikTakibiDegistir(baslikKimlik: string): Promise<TakipSonucu> {
  // GUVENLIK: Server Action arayuzden gecmeden dogrudan POST ile cagrilabilir.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  /**
   * `bende` siniriyla ayni kova: ikisi de tek dokunusluk, ucuz, tekrarlanabilir
   * isaretlemeler. Ayri bir kova acmak sayilari cogaltirdi, korumayi degil.
   */
  if (!(await sinirKontrol("bende", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    /**
     * ⚠️ BASLIK GERCEKTEN VAR MI. Kimlik istemciden geliyor; silinmis ya da
     * uydurma bir kimlige takip satiri acmak veritabaninda olu kayit birakir
     * (yabanci anahtar var ama silinmis baslik `silinme_tarihi` ile duruyor).
     */
    const [hedef] = await db
      .select({ kimlik: baslik.kimlik })
      .from(baslik)
      .where(and(eq(baslik.kimlik, baslikKimlik), isNull(baslik.silinmeTarihi)))
      .limit(1);

    if (!hedef) return { durum: "hata" };

    const [mevcut] = await db
      .select({ baslikKimlik: baslikTakip.baslikKimlik })
      .from(baslikTakip)
      .where(
        and(
          eq(baslikTakip.baslikKimlik, baslikKimlik),
          eq(baslikTakip.kullaniciKimlik, kullaniciKimlik),
        ),
      )
      .limit(1);

    /**
     * ⚠️ OKU → KARAR → YAZ, ama ISLEM GEREKMIYOR.
     *
     * Yaris durumunda en kotu ihtimal: iki istek ayni anda "yok" gorup ikisi
     * de eklemeye calisir. Birincil anahtar (`baslikKimlik + kullaniciKimlik`)
     * ikinciyi reddeder ve `onConflictDoNothing` yutar. Silme tarafinda da
     * ikinci silme sifir satir etkiler. Yani sonuc her iki sirada da AYNI —
     * `dbIslem` maliyetine gerek yok (KARARLAR.md 20).
     */
    if (mevcut) {
      await db
        .delete(baslikTakip)
        .where(
          and(
            eq(baslikTakip.baslikKimlik, baslikKimlik),
            eq(baslikTakip.kullaniciKimlik, kullaniciKimlik),
          ),
        );
    } else {
      await db.insert(baslikTakip).values({ baslikKimlik, kullaniciKimlik }).onConflictDoNothing();
    }

    revalidatePath("/[locale]/baslik/[slug]", "page");

    return { durum: "tamam", takipEdiliyor: !mevcut };
  } catch {
    return { durum: "hata" };
  }
}
