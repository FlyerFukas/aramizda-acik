import "server-only";

import { and, eq, isNull, or } from "drizzle-orm";

import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";

/**
 * YONETICIYE BILDIRIM (KARARLAR.md 54).
 *
 * Furkan'in istedigi "otomatik ben de" yerine (52.9) kurulan durust karsilik:
 * yeni bir GERCEK hikaye gelince ya da bir icerik bildirilince yoneticiler
 * haberdar oluyor; okuyup gercekten tanidik geldiyse "ben de" diyor ya da
 * yaziyor. Etkilesimin kendisi yine bir insandan.
 *
 * - Alicilar: `role = admin`, yasakli olmayan. Olayi tetikleyen kisi
 *   (`haricKimlik`: hikayeyi yazan ya da sikayet eden) kendisine almiyor.
 * - `gonderenKullaniciKimlik` BILEREK YOK: Kapi 1 (engelleme) yoneticinin
 *   engelledigi birinin hikayesini ya da sikayetini sessizce yutmasin;
 *   moderasyon herkesi gormeli. Bildirim metninde yazar ya da sikayetci adi
 *   da yok (anonim hikaye yonetici bildiriminde de anonim).
 * - Yeni hikayede `geriAlmaBitis` veriliyor (Kapi 2): yazar geri alirsa
 *   kuyruktaki bildirim CASCADE ile yok oluyor, yonetici bos bir uyari
 *   gormuyor.
 * - Sikayette `tekilMi`: ayni icerige gelen ikinci sikayet okunmamis bir
 *   bildirim varken ikinci satir acmiyor.
 */
export async function yoneticilereBildir(girdi: {
  tur: "yeni_hikaye" | "yeni_sikayet";
  kaynakGonderiKimlik: string;
  haricKimlik: string | null;
  geriAlmaBitis?: Date | null;
}): Promise<void> {
  const yoneticiler = await db
    .select({ kimlik: user.id })
    .from(user)
    .where(and(eq(user.role, "admin"), or(isNull(user.banned), eq(user.banned, false))));

  for (const { kimlik } of yoneticiler) {
    if (kimlik === girdi.haricKimlik) continue;
    await bildirimOlustur({
      alanKullaniciKimlik: kimlik,
      tur: girdi.tur,
      kaynakGonderiKimlik: girdi.kaynakGonderiKimlik,
      geriAlmaBitis: girdi.geriAlmaBitis ?? null,
      tekilMi: girdi.tur === "yeni_sikayet",
    });
  }
}
