import { getTranslations } from "next-intl/server";

import { SuzgecSatiri } from "@/bilesenler/ortak/SuzgecSatiri";
import { KONULAR, type Konu } from "@/lib/yapilandirma";

/**
 * KONU SUZGECI — `/kesfet` (KARARLAR.md 32.1 · 45.6).
 *
 * ⚠️ FILTRE, SIRALAMA DEGIL. Bu ayrim 22.4'un korudugu seyin ta kendisi:
 * konu neyin GOSTERILECEGINI daraltiyor, neyin ONCE gelecegini degil. Bir
 * konuyu "one cikarmak" ya da konulari populerlige gore siralamak 9.3
 * ihlali olurdu.
 *
 * ⚠️ SAYI YOK: "kariyer (24)" gibi bir sayac, esik alti karsi-kanit uretir
 * (11.2) ve konular arasinda bir yarisma hissi kurar.
 *
 * 45.6: cizim ana sayfadaki duygu suzgeciyle AYNI parca (`SuzgecSatiri`).
 * Eskiden etiketsiz, amber ve telefonda uc satirdi; prova kullanicisi bunun
 * bir suzgec oldugunu anlamadi ve "Kesfet'te de filtre olsun" dedi.
 *
 * ⚠️ `id="konu-cipleri"` bir TUTAMAK (e2e: `konu.spec.ts`, `universite.spec.ts`).
 */
export async function KonuCipleri({ secili }: { secili: Konu | null }) {
  const t = await getTranslations("Konu");
  const tKesfet = await getTranslations("Kesfet");

  return (
    <SuzgecSatiri
      listeKimligi="konu-cipleri"
      baslik={tKesfet("konuFiltresi")}
      /*
        "Tumu" ayrica konusu OLMAYAN basliklarin tek evi: 32 oncesi acilmis
        basliklar yalnizca filtresiz gorunumde var.
      */
      tumu={{ etiket: tKesfet("konuTumu"), href: "/kesfet", secili: secili === null }}
      kaldirEtiketi={tKesfet("suzgeciKaldir")}
      secenekler={KONULAR.map((konu) => ({
        anahtar: konu,
        etiket: t(konu),
        href: { pathname: "/kesfet", query: { konu } },
        secili: secili === konu,
      }))}
    />
  );
}
