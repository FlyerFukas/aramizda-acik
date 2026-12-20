import "server-only";

import { and, desc, eq, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, bildirim, gonderi } from "@/lib/db/schema";
import { bendeKaniti } from "@/lib/kanit";
import { slugYolu } from "@/lib/slug";

/**
 * Bildirim sorgulari.
 *
 * ⚠️ IKI KURAL BU DOSYADA YASIYOR:
 *
 * 1. `planlanan_zaman <= now()` FILTRESI ZORUNLU.
 *    Kapi 2 (geri alma penceresi) ve Kapi 4 (sessiz saat) bildirimi ileri bir
 *    zamana kuruyor. Bu filtre olmasa kuyruktaki bildirim hemen gorunur ve iki
 *    kapi da hicbir sey yapmamis olur.
 *
 * 2. SAYI OKUMA ANINDA HESAPLANIYOR, kaydedilmiyor.
 *    Bildirim metnindeki sayi `kanit.ts` esiginden geciyor (KANCA-DONGUSU.md
 *    6.5: "Esik kontrolu ayni yardimciyla"). Sayiyi olusturma aninda metne
 *    gomseydik, ekranda 12 gosterilirken bildirimde 3 yazabilirdi — kullanici
 *    celiski gorurdu.
 */

export type BildirimOzeti = {
  kimlik: string;
  tur: string;
  /** Yonetici bildiriminde (54) dogrudan hikayeye inmek icin. */
  kaynakGonderiKimlik: string | null;
  okunduMu: boolean;
  olusturmaTarihi: Date;
  /** Kaynak gonderinin basligi — bildirim metni bunu icerir. */
  baslikMetni: string | null;
  /** Baglanti hedefi. Kaynak silinmisse null. */
  baslikYolu: string | null;
  /**
   * "Ben de" sayisi — ESIK ALTINDAYSA null.
   *
   * null donunce metin sayisiz varyanta duser: "Biri bunu yasadigini soyledi."
   * Az sayi sosyal kanit degil KARSI-kanittir (Cialdini ch04).
   */
  sayi: number | null;
};

/**
 * Rozet sayaci — okunmamis bildirim sayisi.
 *
 * Rozet SAYI gosteriyor ama bu bir sosyal kanit sayisi degil, kullanicinin
 * kendi kutusu; esik kurali burada gecerli degil.
 */
export async function okunmamisBildirimSayisi(kullaniciKimlik: string): Promise<number> {
  const [satir] = await db
    .select({ sayi: sql<number>`count(*)::int` })
    .from(bildirim)
    .where(
      and(
        eq(bildirim.alanKullaniciKimlik, kullaniciKimlik),
        eq(bildirim.okunduMu, false),
        lte(bildirim.planlananZaman, new Date()),
      ),
    );

  return satir?.sayi ?? 0;
}

export async function bildirimListesi(
  kullaniciKimlik: string,
  sinir = 30,
): Promise<BildirimOzeti[]> {
  const satirlar = await db
    .select({
      kimlik: bildirim.kimlik,
      tur: bildirim.tur,
      kaynakGonderiKimlik: bildirim.kaynakGonderiKimlik,
      okunduMu: bildirim.okunduMu,
      olusturmaTarihi: bildirim.olusturmaTarihi,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
      bendeHamSayi: gonderi.bendeSayisi,
    })
    .from(bildirim)
    // Kaynak gonderi proaktif bildirimlerde bos olabiliyor -> LEFT JOIN.
    .leftJoin(gonderi, eq(gonderi.kimlik, bildirim.kaynakGonderiKimlik))
    .leftJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        eq(bildirim.alanKullaniciKimlik, kullaniciKimlik),
        lte(bildirim.planlananZaman, new Date()),
      ),
    )
    .orderBy(desc(bildirim.olusturmaTarihi))
    .limit(sinir);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    tur: s.tur,
    kaynakGonderiKimlik: s.kaynakGonderiKimlik,
    okunduMu: s.okunduMu,
    olusturmaTarihi: s.olusturmaTarihi,
    baslikMetni: s.baslikMetni,
    baslikYolu: s.baslikKimlik && s.baslikMetni ? slugYolu(s.baslikMetni, s.baslikKimlik) : null,
    // Sayi yalnizca "ben de" bildiriminde anlamli; digerlerinde metin sayisiz.
    sayi: s.tur === "bende" ? bendeKaniti(s.bendeHamSayi ?? 0) : null,
  }));
}
