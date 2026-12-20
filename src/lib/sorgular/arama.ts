import "server-only";

import { and, desc, eq, isNull, ne, or, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, gonderi, user } from "@/lib/db/schema";
import { MISAFIR_ONEKI } from "@/lib/auth/misafir-imza";
import { DUNYADAN_KIMLIK, ornekMi } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { yazarBaykusSutunu, yazarAdIsaretiSutunu } from "@/lib/sorgular/baykus";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { yazarVipSutunu } from "@/lib/sorgular/vip";
import { slugYolu } from "@/lib/slug";

/**
 * ANA SAYFA ARAMASI (KARARLAR.md 47.1) — kisiler ve yazilar.
 * (Basliklar mevcut `baslikAra`dan geliyor; iki arama mantigi olmasin.)
 *
 * ⚠️ KISI ARAMASINDA YALNIZCA ADIYLA YAZMIS OLANLAR. Hic adiyla yazmamis
 * (yalnizca anonim yazan ya da yalnizca okuyan) biri aranarak bulunamaz:
 * aramayla "bu kisi burada uye" bilgisini sizdirmak, anonim yazani dolayli
 * ifsa ederdi.
 *
 * ⚠️ YAZI SONUCUNDA YAZAR YOK: yalnizca baslik ve metinden bir parca. Anonim
 * hikaye zaten akista herkese acik; arama ona ad eklemiyor.
 *
 * Engelleme: izleyenin engelledigi kisiler ne kisi ne yazi olarak cikiyor.
 */

export type KisiSonucu = {
  kullaniciAdi: string;
  gorunenAd: string;
  baykus: boolean;
  /** 71: acik onayli ad isareti (anahtar). */
  adIsareti: string | null;
  vip: boolean;
  ornekMi: boolean;
};

export type YaziSonucu = {
  kimlik: string;
  baslikMetni: string;
  /** Baslik sayfasi yolu; hikayeye `#hikaye-<kimlik>` ile iniliyor. */
  yol: string;
  /** Eslesen yerin cevresinden kisa bir parca. */
  parca: string;
};

/** `ilike` icin: `%`, `_` ve `\` kullanicidan geldiginde joker olmasin. */
function kalipKac(terim: string): string {
  return `%${terim.replace(/[\\%_]/g, (k) => `\\${k}`)}%`;
}

export async function kisiAra(
  terim: string,
  izleyenKimlik: string | null,
  limit = 5,
): Promise<KisiSonucu[]> {
  const kalip = kalipKac(terim);
  const satirlar = await db
    .select({
      kimlik: user.id,
      kullaniciAdi: user.username,
      gorunenAd: user.displayUsername,
      baykus: yazarBaykusSutunu,
      adIsareti: yazarAdIsaretiSutunu,
      vip: yazarVipSutunu,
    })
    .from(user)
    .where(
      and(
        or(sql`${user.username} ilike ${kalip}`, sql`${user.displayUsername} ilike ${kalip}`),
        sql`not starts_with(${user.id}, ${MISAFIR_ONEKI})`,
        ne(user.id, RESMI_KULLANICI_KIMLIK),
        or(isNull(user.banned), eq(user.banned, false)),
        // Yalnizca ADIYLA, gorunur bir sey yazmis olanlar.
        sql`exists (
          select 1 from gonderi g
          where g.yazar_kimlik = ${user.id} and g.anonim_mi = false
            and g.silinme_tarihi is null and g.gizlenme_tarihi is null
        )`,
        engellemeDisi(izleyenKimlik, user.id),
      ),
    )
    .orderBy(sql`length(${user.username})`, user.username)
    .limit(limit);

  return satirlar
    .filter((s) => s.kullaniciAdi)
    .map((s) => ({
      kullaniciAdi: s.kullaniciAdi!,
      gorunenAd: s.gorunenAd ?? s.kullaniciAdi!,
      baykus: Boolean(s.baykus),
      adIsareti: s.adIsareti ?? null,
      vip: Boolean(s.vip),
      ornekMi: ornekMi(s.kimlik),
    }));
}

export async function yaziAra(
  terim: string,
  izleyenKimlik: string | null,
  limit = 5,
): Promise<YaziSonucu[]> {
  const kalip = kalipKac(terim);
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      govde: gonderi.govde,
      tekCumle: gonderi.tekCumle,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),
        ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),
        // Dunyadan uyarlamalari aramada cikmiyor (KARARLAR.md 52).
        ne(gonderi.yazarKimlik, DUNYADAN_KIMLIK),
        or(sql`${gonderi.govde} ilike ${kalip}`, sql`${gonderi.tekCumle} ilike ${kalip}`),
        engellemeDisi(izleyenKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(desc(gonderi.olusturmaTarihi))
    .limit(limit);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    baslikMetni: s.baslikMetni,
    yol: slugYolu(s.baslikMetni, s.baslikKimlik),
    parca: parcaAl(s.govde ?? s.tekCumle ?? "", terim),
  }));
}

/** Eslesmenin cevresinden ~90 karakter; basta/sonda kirpildiysa uc nokta. */
export function parcaAl(metin: string, terim: string, genislik = 90): string {
  const i = metin.toLocaleLowerCase("tr").indexOf(terim.toLocaleLowerCase("tr"));
  if (metin.length <= genislik) return metin;
  const bas = Math.max(0, (i < 0 ? 0 : i) - Math.floor((genislik - terim.length) / 2));
  const son = Math.min(metin.length, bas + genislik);
  return `${bas > 0 ? "…" : ""}${metin.slice(bas, son).trim()}${son < metin.length ? "…" : ""}`;
}
