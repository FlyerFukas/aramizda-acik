import "server-only";

import { sql, type SQL } from "drizzle-orm";

import { engelleme } from "@/lib/db/schema";

/**
 * ENGELLEME SUZGECI — tek tanim, uc kullanim yeri (B5).
 *
 * ⚠️ NEDEN ORTAK BIR FONKSIYON.
 *
 * Bu kural once `akis.ts` ve `kuyruk.ts` icinde ayri ayri, elle yazilmisti —
 * ve `baslik.ts`te (baslik sayfasi) HIC YOKTU. Yani kullanici birini
 * engelliyor, akista gormuyor, ama basligin sayfasina girince yine
 * karsisina cikiyordu. Uygulanmayan bir engelleme, engelleme olmamasindan
 * DAHA KOTU: kullanici korundugunu saniyor.
 *
 * Kuralin tek bir yerde durmasi, dorduncu bir sorgu eklendiginde unutulma
 * ihtimalini de azaltiyor.
 *
 * ── ⚠️ ENGELLE ve SESSIZE ALMA FARKLI SEYLER ───────────────────────────────
 *
 * `KARARLAR.md` Katman 3:
 *   - **Engelle**: "Engellenen kisinin icerigi gorunmez, bildirim gelmez."
 *   - **Sessize al**: "Engellemenin YUMUSAK hali: icerigi gormezsin ama
 *     etkilesim kapanmaz."
 *
 * Kod once ikisini AYNI islemisti: suzgec her iki turu de CIFT YONLU
 * eliyordu, yani sessize alinan kisi de seni goremiyordu. Bu, iki ayri dugme
 * gosterip ikisini de ayni sey yapmak demekti — arayuzde yalan.
 *
 * Artik:
 *   - `engelle`     → CIFT YONLU. Ben onu gormem, o beni gormez.
 *   - `sessize_al`  → TEK YONLU. Ben onu gormem; o beni gormeye ve yanit
 *                     yazmaya devam eder ("etkilesim kapanmaz").
 *
 * Bildirim tarafinda ikisi de ayni: `bildirim/gonder.ts` Kapi 1 her iki
 * turde de bildirimi dusuruyor. Gerekce orada yazili — sessize alma "bu
 * kisiyi gormek istemiyorum" demek, bildirim tam da gormeye zorlar.
 */
export function engellemeDisi(
  /** Icerigi OKUYAN kisi. Oturumsuzda `null` — suzgec hic kurulmuyor. */
  izleyenKimlik: string | null,
  /** Icerigin YAZARININ kimlik sutunu (`gonderi.yazarKimlik` gibi). */
  yazarSutunu: SQL | unknown,
): SQL | undefined {
  if (!izleyenKimlik) return undefined;

  return sql`not exists (
    select 1 from ${engelleme}
    where
      -- Ben onu engelledim ya da sessize aldim: her iki turde de gormem.
      (${engelleme.engelleyenKimlik} = ${izleyenKimlik}
       and ${engelleme.engellenenKimlik} = ${yazarSutunu})
      -- O beni ENGELLEDI: karsilikli gorunmezlik. Sessize almada bu yok.
      or (${engelleme.engelleyenKimlik} = ${yazarSutunu}
          and ${engelleme.engellenenKimlik} = ${izleyenKimlik}
          and ${engelleme.tur} = 'engelle')
  )`;
}
