"use client";

import { useEffect } from "react";

/**
 * Secili duygu cipini gorunur yere kaydirir (KARARLAR.md 44.5).
 *
 * Telefonda cip satiri tek satir ve yana kayiyor; `?duygu=` adresiyle
 * gelinince secili cip cogu zaman ekranin DISINDA kaliyordu ve kisi neyin
 * secili oldugunu goremiyordu (olculdu: 375 px'te "kararsiz" sagda,
 * gorunmuyor).
 *
 * ⚠️ `scrollIntoView` DEGIL, `scrollLeft`: o sayfayi da dikeyde
 * kaydirabiliyor. Burada yalnizca satirin kendisi yana kayiyor.
 */
export function SeciliCipiGoster({
  listeKimligi,
  secili,
}: {
  listeKimligi: string;
  secili: string | null;
}) {
  useEffect(() => {
    const liste = document.getElementById(listeKimligi);
    const cip = liste?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!liste || !cip || !secili) return;
    const fark = cip.getBoundingClientRect().left - liste.getBoundingClientRect().left;
    // Cipin solunda bir parca bosluk birak: "Hepsi"ye donulebildigi belli olsun.
    liste.scrollLeft = Math.max(0, liste.scrollLeft + fark - 48);
  }, [listeKimligi, secili]);

  return null;
}
