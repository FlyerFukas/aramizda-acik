"use server";

import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik } from "@/lib/db/schema";
import { okumaSiniriTamamMi } from "@/lib/hiz-siniri-anahtar";
import type { Konu } from "@/lib/yapilandirma";

/**
 * Secilen mevcut basligin konusu (KARARLAR.md 32.6).
 *
 * Kompozor iki yoldan mevcut bir basliga baglanabiliyor: oneri panelinden
 * secim ve baslik sayfasindan acilis. Ikincisi konuyu bilmiyor. Konuyu
 * taslak deposunda iki ayri yoldan tasimak yerine tek yerden okuyoruz —
 * iki yol ayrismasin (23.5 dersi).
 *
 * `undefined` = baslik yok/silinmis ya da okuma siniri; kompozor o durumda
 * seciciyi gosteriyor, sunucu zaten yalnizca konusuz basliga yaziyor.
 */
export async function baslikKonusu(baslikKimlik: string): Promise<Konu | null | undefined> {
  if (typeof baslikKimlik !== "string" || !/^[0-9a-f-]{36}$/i.test(baslikKimlik)) return undefined;
  if (!(await okumaSiniriTamamMi())) return undefined;

  const [satir] = await db
    .select({ konu: baslik.konu })
    .from(baslik)
    .where(and(eq(baslik.kimlik, baslikKimlik), isNull(baslik.silinmeTarihi)))
    .limit(1);

  return satir ? (satir.konu as Konu | null) : undefined;
}
