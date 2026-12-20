"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * ASILMA (KARARLAR.md 68, brif 4) — yeni paylasilan yazi, baslik sayfasindaki
 * yerine yukaridan 8 px inerek "asilir" (240 ms, globals.css `.asiliyor`).
 *
 * Paylasim ekrani yazinin kimligini oturum bellegine birakiyor
 * (`asilmayiIsaretle`); baslik sayfasi acilinca o yazi bir kez asiliyor ve
 * isaret siliniyor. Yazi o sayfada yoksa (akista kaldiysa) hicbir sey olmuyor.
 * Azaltilmis harekette `.asiliyor` suresi sifir: yazi duz belirir.
 */
const ANAHTAR = "aramizda-asilacak";

export function asilmayiIsaretle(gonderiKimlik: string) {
  try {
    sessionStorage.setItem(ANAHTAR, gonderiKimlik);
  } catch {
    // Gizli pencere ya da kapali depolama: hareket yalnizca olmaz.
  }
}

export function AsilmaIzi() {
  const yol = usePathname();

  useEffect(() => {
    let kimlik: string | null = null;
    try {
      kimlik = sessionStorage.getItem(ANAHTAR);
    } catch {
      return;
    }
    if (!kimlik) return;

    let deneme = 0;
    let kare = 0;
    const bul = () => {
      const oge = document.getElementById(`hikaye-${kimlik}`);
      if (oge) {
        try {
          sessionStorage.removeItem(ANAHTAR);
        } catch {}
        oge.classList.add("asiliyor");
        oge.addEventListener("animationend", () => oge.classList.remove("asiliyor"), {
          once: true,
        });
        return;
      }
      if (++deneme < 30) kare = requestAnimationFrame(bul);
    };
    // Yazi sunucuda cizildi: cogu zaman ilk denemede orada. Cerceve beklemeden
    // bak; yoksa (istemci gecisi henuz cizmediyse) birkac kare daha dene.
    bul();
    return () => cancelAnimationFrame(kare);
  }, [yol]);

  return null;
}
