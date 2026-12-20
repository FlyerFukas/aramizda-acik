import { getTranslations } from "next-intl/server";

import { SuzgecSatiri } from "@/bilesenler/ortak/SuzgecSatiri";
import { DUYGULAR, type Duygu } from "@/lib/yapilandirma";

/**
 * DUYGU SUZGECI (KARARLAR.md 44.5 · 45.1) — ana akista "yalnizca bu duyguyu oku".
 *
 * Cizim `SuzgecSatiri`nda (Kesfet'teki konu suzgeciyle ortak, 45.6).
 *
 * ⚠️ ON BIR DUYGUNUN HEPSI (46.2). 44.5'te yalnizca altinda hikaye olan
 * duygular cip oluyordu; yeni eklenen olumlu duygular hic gorunmedi ve
 * Furkan "yeni duygular filtrede yok" dedi. Bos bir duyguya dokunan kisi
 * cikis yolu olan bir bos durumla karsilasiyor (akis sayfasi).
 *
 * ⚠️ SAYFANIN EN USTUNDE (45.1): oturum acikken yanit kuyrugu ve resmi serit
 * onu ekranin ortasina itiyordu.
 */
export async function DuyguSuzgeci({ secili }: { secili: Duygu | null }) {
  const t = await getTranslations("Akis");
  const tDuygu = await getTranslations("Duygu");

  return (
    <SuzgecSatiri
      listeKimligi="duygu-suzgeci-liste"
      baslik={t("duyguSuzgeci")}
      tumu={{ etiket: t("tumDuygular"), href: "/", secili: secili === null }}
      kaldirEtiketi={t("suzgeciKaldir")}
      secenekler={DUYGULAR.map((duygu) => ({
        anahtar: duygu,
        etiket: tDuygu(duygu),
        href: { pathname: "/", query: { duygu } },
        secili: duygu === secili,
        // Sema alt cizgi kullaniyor (`hayal_kirikligi`), CSS degiskeni tire.
        renk: `duygu-${duygu.replaceAll("_", "-")}`,
      }))}
    />
  );
}
