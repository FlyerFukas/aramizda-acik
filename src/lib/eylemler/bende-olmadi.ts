"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { isaretleyen } from "@/lib/auth/misafir";
import { db } from "@/lib/db";
import { bende, bendeOlmadi, gonderi } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { OZELLIK } from "@/lib/yapilandirma";

/**
 * "Bende olmadi" isaretini ac/kapat — "ben de"nin KARSI KUTBU (KARARLAR.md 19).
 *
 * ⚠️ BU BIR ASAGI OY DEGIL.
 * Iki dugme de birinci tekil sahis beyani: "bunu ben de yasadim" /
 * "bende oyle olmadi". Ikisi de isaretleyenin KENDISI hakkinda konusuyor.
 * Hicbiri yazar hakkinda hukum vermiyor — simetrik karsitlik bu yuzden guvenli.
 *
 * ⚠️ BILDIRIM URETMIYOR — bilerek.
 * "Ben de" bildirim gonderiyor cunku o bir ODUL: "biri bunu yasadigini soyledi"
 * (KANCA-DONGUSU.md 6.2). Karsi kutbun bildirimi odul degil DURTU olurdu:
 * "birinde olmamis" diye bildirim almak, hikayeyi yazani geri ceker. Sayi
 * ekranda duruyor, telefonu titretmiyor.
 */

export type BenDeOlmadiSonuc =
  | { durum: "tamam"; isaretli: boolean; sayi: number }
  | { durum: "kapali" }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function bendeOlmadiDegistir(gonderiKimlik: string): Promise<BenDeOlmadiSonuc> {
  // Geri alma bayragi kapaliysa eylem de kapali (19.5). Arayuz zaten
  // gostermiyor ama Server Action dogrudan POST ile cagrilabiliyor.
  if (!OZELLIK.bendeOlmadiAktif) return { durum: "kapali" };

  /**
   * KIM ISARETLIYOR (KARARLAR.md 46.5): uye ise oturumu, degilse imzali
   * misafir cerezi (yoksa yeni misafir kimligi). Kimlik SUNUCUDA cozuluyor;
   * Server Action dogrudan POST ile cagrilabiliyor, istemciden kimlik alinmiyor.
   */
  const kim = await isaretleyen();
  if ("hata" in kim) return { durum: "cokFazlaDeneme" };

  const kullaniciKimlik = kim.kimlik;

  // Ayni sinif eylem, ayni kota: "bende" sayaciyla ortak sinirlaniyor.
  if (!(await sinirKontrol("bende", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    const [mevcut] = await db
      .select({ gonderiKimlik: bendeOlmadi.gonderiKimlik })
      .from(bendeOlmadi)
      .where(
        and(
          eq(bendeOlmadi.gonderiKimlik, gonderiKimlik),
          eq(bendeOlmadi.kullaniciKimlik, kullaniciKimlik),
        ),
      )
      .limit(1);

    const isaretliyor = !mevcut;

    /**
     * IKI SAYAC DA tablolardan YENIDEN HESAPLANIYOR; +1/-1 yapilmiyor.
     *
     * `bende_sayisi` de guncelleniyor cunku asagida silinmis olabilir.
     * Es zamanli istekler artislari kaybettirir ve sayac gercekten kac kisi
     * oldugundan sapar — bu urunde sayac bir SOSYAL KANIT, yanlis olmasi
     * iddianin kendisini zayiflatir.
     */
    const sayaclariTazele = () =>
      db
        .update(gonderi)
        .set({
          bendeSayisi: sql`(select count(*)::int from ${bende} where ${bende.gonderiKimlik} = ${gonderiKimlik})`,
          bendeOlmadiSayisi: sql`(select count(*)::int from ${bendeOlmadi} where ${bendeOlmadi.gonderiKimlik} = ${gonderiKimlik})`,
        })
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .returning({ sayi: gonderi.bendeOlmadiSayisi });

    /**
     * KARSILIKLI DISLAMA (19.3).
     *
     * Bir kisi ayni hikayede hem "ben de" hem "bende olmadi" diyemez —
     * iki beyan birbirini yalanlar. Iki tablo arasinda CHECK kisiti
     * kurulamadigi icin kural burada, TEK ISLEMDE uygulaniyor.
     *
     * ⚠️ `db.transaction()` DEGIL `db.batch()`.
     * Surucu `neon-http` ve o surucu etkilesimli islem DESTEKLEMIYOR;
     * cagirinca firlatir, asagidaki `catch` de onu yutar ve dugme sessizce
     * hicbir sey yapmaz. `batch` Neon'un HTTP islemine ceviriliyor.
     */
    let guncel: { sayi: number } | undefined;

    if (isaretliyor) {
      const sonuclar = await db.batch([
        db.insert(bendeOlmadi).values({ gonderiKimlik, kullaniciKimlik }).onConflictDoNothing(),
        db
          .delete(bende)
          .where(
            and(eq(bende.gonderiKimlik, gonderiKimlik), eq(bende.kullaniciKimlik, kullaniciKimlik)),
          ),
        sayaclariTazele(),
      ]);
      guncel = sonuclar[2][0];
    } else {
      const sonuclar = await db.batch([
        db
          .delete(bendeOlmadi)
          .where(
            and(
              eq(bendeOlmadi.gonderiKimlik, gonderiKimlik),
              eq(bendeOlmadi.kullaniciKimlik, kullaniciKimlik),
            ),
          ),
        sayaclariTazele(),
      ]);
      guncel = sonuclar[1][0];
    }

    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]", "page");

    return { durum: "tamam", isaretli: isaretliyor, sayi: guncel?.sayi ?? 0 };
  } catch {
    return { durum: "hata" };
  }
}
