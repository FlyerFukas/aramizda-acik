import { createHash } from "node:crypto";

import { sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { DUNYADAN_KIMLIK } from "@/lib/ornek";
import { KESFET_TAZELEME } from "@/lib/yapilandirma";

/**
 * HAREKET SURUMU — Kesfet'in kendiliginden tazelenmesi (KARARLAR.md 57).
 *
 * Gorunur icerik degistiginde (yeni hikaye ya da yanit, silme, gizleme,
 * baslik kaldirma) degisen kisa bir parmak izi doner. Istemci
 * (`KendiligindenTazele`) bunu yokluyor; degisince sayfayi yeniden ciziyor.
 *
 * ⚠️ SAYI DISARI CIKMIYOR: surum, toplam gonderi ve baslik sayisinin
 * KARMASI. Sayilar sitenin buyuklugunu soylerdi; esik alti sayi gosterilmez
 * (11.2) kurali bu uca da gecerli. Yazar, baslik adi, icerik yok.
 *
 * ⚠️ CDN'DE PAYLASILIYOR (`s-maxage`): ziyaretci sayisi kac olursa olsun bu
 * sorgu bolge basina `cdnSaniye`de bir calisiyor. Tarayici onbellege almiyor
 * (`max-age=0`), her yoklamada CDN'e soruyor.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const sonuc = await db.execute<{ son: string | null; gonderi: number; baslik: number }>(sql`
    select
      (select max(olusturma_tarihi)::text from gonderi
        where silinme_tarihi is null and gizlenme_tarihi is null
          and yazar_kimlik <> ${DUNYADAN_KIMLIK}) as son,
      (select count(*)::int from gonderi
        where silinme_tarihi is null and gizlenme_tarihi is null
          and yazar_kimlik <> ${DUNYADAN_KIMLIK}) as gonderi,
      (select count(*)::int from baslik where silinme_tarihi is null) as baslik
  `);
  const s = sonuc.rows[0];
  const surum = createHash("sha256")
    .update(`${s?.son ?? ""}|${s?.gonderi ?? 0}|${s?.baslik ?? 0}`)
    .digest("hex")
    .slice(0, 16);

  const saniye = KESFET_TAZELEME.cdnSaniye;
  return Response.json(
    { surum },
    {
      headers: {
        "Cache-Control": `public, max-age=0, s-maxage=${saniye}, stale-while-revalidate=${saniye}`,
      },
    },
  );
}
