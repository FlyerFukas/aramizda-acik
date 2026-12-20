import "server-only";

import { and, asc, eq, isNull, lte, ne, sql } from "drizzle-orm";

import { MISAFIR_ONEKI } from "@/lib/auth/misafir-imza";
import { db } from "@/lib/db";
import { baslik, gonderi } from "@/lib/db/schema";
import { ORNEK_ONEKI } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { slugYolu } from "@/lib/slug";

/**
 * YANIT BEKLEYEN HIKAYELER — yonetim paneli (KARARLAR.md 54).
 *
 * Yanit kuyrugundan (`kuyruk.ts`) FARKI: o liste izleyene gore karistirilir,
 * 30 dakika bekler ve `ilk_yanit_zamani` alanina bakar; bu liste yoneticinin
 * "kimse beklemesin" gozu: hepsini EN UZUN BEKLEYEN ONCE gosterir.
 *
 * "Yanit almis" sayilmak icin BASKA bir GERCEK uyeden silinmemis ve
 * gizlenmemis bir yanit gerekiyor. Yonetim ozetindeki "24 saatte yanit"
 * olcusuyle ayni tanim: yanit SATIRLARINA bakiliyor (kuzey yildizi "hayalet"
 * dersi). Ornek hesap yanit verdiyse hikaye hala bekliyor sayilir; o yanit
 * gercek birinden gelmedi.
 *
 * Kapsam: gercek uyenin (ornek, misafir, resmi degil) silinmemis, gizlenmemis,
 * geri alma penceresi kapanmis ana hikayeleri; basligi silinmemis. Yoneticinin
 * kendi hikayesi listede yok (kendine yanit veremez).
 *
 * ⚠️ YAZAR ALANI YOK. `yazar_kimlik` yalnizca WHERE'de; secim listesinde
 * yazar, kullanici adi ya da anonimlik bilgisi yok. Panel bir hikayeyi
 * kisiyle yan yana getirmez (46.6); bu liste herkesin akista gordugunden
 * fazlasini gostermiyor. Koruyucu: `tests/birim/yonetim-denetimi.test.ts`.
 */

export type YanitBekleyenHikaye = {
  kimlik: string;
  baslikMetni: string;
  baslikYolu: string;
  /** Tek cumle, yoksa govdenin basi. Ikisi de yoksa (1. asama) null. */
  ozet: string | null;
  olusturmaTarihi: Date;
};

/** Ekranda iki satira kirpiliyor; sunucudan da fazlasi gelmesin. */
const OZET_SINIRI = 240;

/** Gercek uye kosulu, bir kimlik sutunu icin (`yonetim.ts` ile ayni tanim). */
const gercekKimlik = (kolon: unknown) => sql`(not starts_with(${kolon}, ${ORNEK_ONEKI})
  and not starts_with(${kolon}, ${MISAFIR_ONEKI})
  and ${kolon} <> ${RESMI_KULLANICI_KIMLIK})`;

export async function yanitBekleyenHikayeler(
  izleyenKimlik: string,
  sinir = 30,
): Promise<YanitBekleyenHikaye[]> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      baslikKimlik: baslik.kimlik,
      baslikMetni: baslik.metin,
      ozet: sql<
        string | null
      >`left(coalesce(nullif(${gonderi.tekCumle}, ''), ${gonderi.govde}), ${OZET_SINIRI})`,
      olusturmaTarihi: gonderi.olusturmaTarihi,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),
        lte(gonderi.geriAlmaBitis, new Date()),
        gercekKimlik(gonderi.yazarKimlik),
        ne(gonderi.yazarKimlik, izleyenKimlik),
        sql`not exists (
          select 1 from gonderi y
          where y.ust_gonderi_kimlik = ${gonderi.kimlik}
            and y.yazar_kimlik <> ${gonderi.yazarKimlik}
            and y.silinme_tarihi is null
            and y.gizlenme_tarihi is null
            and ${gercekKimlik(sql`y.yazar_kimlik`)}
        )`,
      ),
    )
    .orderBy(asc(gonderi.olusturmaTarihi))
    .limit(sinir);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    baslikMetni: s.baslikMetni,
    baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
    ozet: s.ozet,
    olusturmaTarihi: s.olusturmaTarihi,
  }));
}
