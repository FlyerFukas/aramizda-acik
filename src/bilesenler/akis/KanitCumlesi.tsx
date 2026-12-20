import { getTranslations } from "next-intl/server";

import type { HaftalikKanit } from "@/lib/sorgular/akis";

/**
 * Ana ekranin ust cumlesi — urunun ILK kaniti.
 *
 * Kullanici daha hicbir sey okumadan "yalniz degilim" sinyalini aliyor.
 *
 * KRITIK: `kanit` null ise bu bilesen HIC render edilmez. Esik altindaki sayiyi
 * gostermek ("Bu hafta 3 kisi...") kanit degil KARSI-kanittir — "demek gercekten
 * sadece ben" dedirtir. Esik mantigi `lib/sorgular/akis.ts` icinde.
 *
 * DAVET DEGIL KANIT: cumle "sen de yaz" demiyor, olan biteni bildiriyor.
 * KANCA-DONGUSU.md 5.1 — ana ekranda "kaydol/hesap ac/katil" yok.
 */
export async function KanitCumlesi({ kanit }: { kanit: HaftalikKanit | null }) {
  if (!kanit) return null;

  const t = await getTranslations("Akis");

  return (
    <p className="text-2xl leading-snug font-medium text-balance sm:text-3xl">
      {kanit.oneCikanBaslik
        ? t("kanitCumlesi", { sayi: kanit.sayi, baslik: kanit.oneCikanBaslik })
        : t("kanitCumlesiBasliksiz", { sayi: kanit.sayi })}
    </p>
  );
}
