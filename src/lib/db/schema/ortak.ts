import { timestamp } from "drizzle-orm/pg-core";

/**
 * Tablolarda tekrar eden zaman damgalari.
 *
 * Hepsi `withTimezone` — Neon UTC calisiyor, istemci yerel saate cevirecek.
 */

export const olusturmaTarihi = () =>
  timestamp("olusturma_tarihi", { withTimezone: true }).notNull().defaultNow();

export const guncellemeTarihi = () =>
  timestamp("guncelleme_tarihi", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/**
 * Yumusak silme (KARARLAR.md Bolum 2 "Silme politikasi").
 *
 * Bayrak yerine tarih tutuyoruz: "silindi mi" bilgisini de veriyor, "ne zaman
 * silindi" bilgisini de. `silinme_tarihi IS NULL` = silinmemis.
 *
 * Her sorguda filtrelenecek — uygulama katmaninda ortak bir yardimci yazilacak.
 */
export const silinmeTarihi = () => timestamp("silinme_tarihi", { withTimezone: true });
