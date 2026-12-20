import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

import { user } from "./kimlik";
import { olusturmaTarihi } from "./ortak";

/**
 * KISI TAKIBI (KARARLAR.md 37).
 *
 * Furkan'in istegi: "Belki insanlar iyi seyler yazanlari takip etmek
 * isteyebilir." Iyi seyler cogunlukla YANITLARDA yaziliyor — destekleyici
 * bir yanit yazani bulup ona geri donebilmek, Kabilenin Odulleri'nin (Hooked
 * ch04) urundeki en dogal karsiligi.
 *
 * ── ⚠️ UC SINIR, UCU DE BILEREK ──────────────────────────────────────────
 *
 * 1. SAYI YOK (9.6). "Takipci sayisini gostermek" kara listede. Bu tablo
 *    hicbir yerde SAYILMIYOR; yalnizca "ben onu takip ediyor muyum" ve
 *    "takip ettiklerimin yazdiklari" sorulariyla okunuyor.
 *
 * 2. GIZLI. Kimin kimi takip ettigini kimse goremiyor — takip edilen kisi
 *    dahil. `baslik_takip` ile ayni ilke (baslik-takip.ts): gorunur bir takip
 *    listesi, insanlarin birbirine yakinlik haritasi olurdu.
 *
 * 3. SESSIZ. "X seni takip etti" bildirimi YOK. O bir statu sinyali: takip
 *    ettirmek icin yazmaya iter, LinkedIn'e donduren sey tam olarak bu.
 *
 * ⚠️ ANONIM ICERIK TAKIPLE ASLA ESLESMEZ. Takip edilen kisinin anonim
 * yazdiklari ne profilinde ne takip akisinda gorunuyor. Bu kural sorgu
 * katmaninda (`sorgular/akis.ts` kapsam, `sorgular/kisi.ts`) ve bir yapisal
 * testle kilitli (`tests/birim/kisi-anonimlik.test.ts`).
 */
export const kisiTakip = pgTable(
  "kisi_takip",
  {
    takipEdenKimlik: text("takip_eden_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    takipEdilenKimlik: text("takip_edilen_kimlik")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    olusturmaTarihi: olusturmaTarihi(),
  },
  (t) => [
    primaryKey({ columns: [t.takipEdenKimlik, t.takipEdilenKimlik] }),
    // "Takip ettiklerimin yazdiklari" sorgusu takip_eden uzerinden gidiyor;
    // PK'nin ilk kolonu zaten o. Bu indeks ters yon icin — ileride takip
    // edilenin yeni gonderisini takipcilere dagitmak gerekirse.
    index("kisi_takip_edilen").on(t.takipEdilenKimlik),
    // Kendini takip etmek anlamsiz; uygulama da reddediyor, ama kural DB'de.
    check("kisi_takip_kendisi_degil", sql`${t.takipEdenKimlik} <> ${t.takipEdilenKimlik}`),
  ],
);

export type KisiTakip = typeof kisiTakip.$inferSelect;
