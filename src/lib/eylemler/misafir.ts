"use server";

import { sql } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { misafirCereziniSil, misafirKimligi } from "@/lib/auth/misafir";
import { dbIslem } from "@/lib/db";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * MISAFIR ISARETLERINI HESABA TASI (KARARLAR.md 46.5).
 *
 * Uye olmadan "ben de" diyen kisi sonra uye olunca (ya da giris yapinca) o
 * isaretler kaybolmasin, iki kez de sayilmasin: misafir satirlari hesaba
 * tasiniyor, misafir kimligi siliniyor, etkilenen sayaclar tablodan YENIDEN
 * hesaplaniyor (+1/-1 degil, bende.ts ile ayni ilke).
 *
 * KURALLAR — cakisma olursa UYENIN kendi isareti kalir:
 *   - "ben de" / "tanidik gelmedi" birbirini disliyor (19.3): uyenin karsi
 *     isareti olan hikayeye misafirin isareti tasinmiyor.
 *   - Uye kendi yanitina oy veremez: o oylar tasinmiyor.
 *   - Ayni isaret ikisinde de varsa tek satir kalir (`on conflict do nothing`).
 *
 * ⚠️ `dbIslem` — oku, karar ver, yaz, sil ve sayaclari tazele TEK ISLEMDE.
 * Yarida kalirsa misafir silinmis ama isaretler tasinmamis olurdu.
 *
 * Kimlikler SUNUCUDA: oturum better-auth'tan, misafir imzali cerezden.
 * Istemci hicbir sey gondermiyor.
 */
export async function misafirIsaretleriniTasi(): Promise<void> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return;
  const misafir = await misafirKimligi();
  if (!misafir) return;
  const uye = oturum.user.id;
  if (uye === misafir) return;
  // Isaret sinifi eylem, isaret kotasi.
  if (!(await sinirKontrol("bende", uye))) return;

  try {
    await dbIslem.transaction(async (tx) => {
      const etkilenen = await tx.execute<{ kimlik: string }>(sql`
        select gonderi_kimlik as kimlik from bende where kullanici_kimlik = ${misafir}
        union select gonderi_kimlik from bende_olmadi where kullanici_kimlik = ${misafir}
        union select yanit_kimlik from yanit_oyu where kullanici_kimlik = ${misafir}
      `);
      const kimlikler = etkilenen.rows.map((s) => s.kimlik);
      if (kimlikler.length === 0) {
        await tx.execute(sql`delete from "user" where id = ${misafir}`);
        return;
      }

      await tx.execute(sql`
        insert into bende (gonderi_kimlik, kullanici_kimlik, olusturma_tarihi)
        select b.gonderi_kimlik, ${uye}, b.olusturma_tarihi from bende b
        where b.kullanici_kimlik = ${misafir}
          and not exists (select 1 from bende_olmadi o
                          where o.gonderi_kimlik = b.gonderi_kimlik and o.kullanici_kimlik = ${uye})
        on conflict do nothing
      `);
      await tx.execute(sql`
        insert into bende_olmadi (gonderi_kimlik, kullanici_kimlik, olusturma_tarihi)
        select o.gonderi_kimlik, ${uye}, o.olusturma_tarihi from bende_olmadi o
        where o.kullanici_kimlik = ${misafir}
          and not exists (select 1 from bende b
                          where b.gonderi_kimlik = o.gonderi_kimlik and b.kullanici_kimlik = ${uye})
        on conflict do nothing
      `);
      await tx.execute(sql`
        insert into yanit_oyu (yanit_kimlik, kullanici_kimlik, yon, olusturma_tarihi)
        select y.yanit_kimlik, ${uye}, y.yon, y.olusturma_tarihi from yanit_oyu y
        where y.kullanici_kimlik = ${misafir}
          and not exists (select 1 from gonderi g
                          where g.kimlik = y.yanit_kimlik and g.yazar_kimlik = ${uye})
        on conflict do nothing
      `);

      // Misafir satirini sil: CASCADE kalan isaretlerini de goturuyor.
      await tx.execute(sql`delete from "user" where id = ${misafir}`);

      // Sayaclar tablodan yeniden (bende.ts · yanit-oyu.ts ile ayni ilke).
      await tx.execute(sql`
        update gonderi g set
          bende_sayisi = (select count(*)::int from bende where gonderi_kimlik = g.kimlik),
          bende_olmadi_sayisi = (select count(*)::int from bende_olmadi where gonderi_kimlik = g.kimlik),
          olumlu_oy_sayisi = (select count(*)::int from yanit_oyu where yanit_kimlik = g.kimlik and yon = 1),
          olumsuz_oy_sayisi = (select count(*)::int from yanit_oyu where yanit_kimlik = g.kimlik and yon = -1)
        where g.kimlik in (${sql.join(
          kimlikler.map((k) => sql`${k}::uuid`),
          sql`, `,
        )})
      `);
    });
    await misafirCereziniSil();
  } catch (hata) {
    // Tasima olmasa da kayit/giris basarili; isaretler misafirde kalir.
    console.warn("[misafir] isaretler tasinamadi:", (hata as Error).message);
  }
}
