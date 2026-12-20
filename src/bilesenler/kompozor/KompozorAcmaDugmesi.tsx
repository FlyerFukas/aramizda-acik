"use client";

import { Pencil, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useKompozor } from "@/lib/durum/kompozor";

/**
 * Kompozoru acan dugme (KARARLAR.md 6.4).
 *
 * "Yazi acma kismi ekranda ulasilabilir basit bir yerde olsun, ayri bir sekme
 * olmasin" — Firat'in onerisi.
 *
 * Mobilde sag altta yuzen dugme, masaustunde de ayni yerde: tek elle
 * erisilebilir ve icerigin onune gecmiyor.
 *
 * KLAVYE KISAYOLU `n`: yazi alanindayken calismiyor, yoksa her "n" harfi
 * kompozoru acardi.
 *
 * ⚠️ BUYUDU (KARARLAR.md 44.6). Prova kullanicisi: "kosede kucuk kalmis,
 * fark edilmiyor." Yukseklik 56 px, metin 16 px; urunun TEK birincil
 * eylemi bu dugme.
 *
 * ⚠️ OTURUMSUZ ZIYARETCIDE USTUNDE "Uye ol" (44.6). Duvar degil: yazma
 * dugmesi yine calisiyor, taslak tarayicida kaliyor (foot-in-the-door,
 * Cialdini ch03: kisi once yaziyor, uyelik gonderirken geliyor). Ikinci
 * satir GEREKCE veriyor ("e-posta gerekmez"): Cialdini ch01 "cunku" etkisi,
 * gerekce de urunun gercek bir ozelligi (44.1). Sahte sayi yok ("binlerce
 * kisi uye" gibi), aciliyet yok.
 */
export function KompozorAcmaDugmesi({
  baslikMetni,
  /**
   * ⚠️ Baslik sayfasindan aciliyorsa O BASLIGIN KIMLIGI de veriliyor.
   * Yalnizca metin tasinirsa gonderi ayni adi tasiyan YENI bir basliga
   * dusebiliyor (gerekce: `lib/durum/kompozor.ts` · KARARLAR.md 23.5).
   */
  baslikKimlik,
  girisVarMi = true,
}: {
  baslikMetni?: string;
  baslikKimlik?: string;
  /** `false`: dugmenin ustunde "Uye ol" (44.6). Sunucu sayfasi oturumdan geciyor. */
  girisVarMi?: boolean;
}) {
  const t = useTranslations("Kompozor");
  const tGez = useTranslations("Gezinme");
  const ac = useKompozor((d) => d.ac);
  const acikMi = useKompozor((d) => d.acikMi);

  useEffect(() => {
    function tusaBasildi(olay: KeyboardEvent) {
      if (olay.key !== "n" || olay.metaKey || olay.ctrlKey || olay.altKey) return;

      const hedef = olay.target as HTMLElement | null;
      const yaziyor =
        hedef?.tagName === "INPUT" ||
        hedef?.tagName === "TEXTAREA" ||
        hedef?.isContentEditable === true;
      if (yaziyor || acikMi) return;

      olay.preventDefault();
      ac(baslikMetni, baslikKimlik);
    }

    window.addEventListener("keydown", tusaBasildi);
    return () => window.removeEventListener("keydown", tusaBasildi);
  }, [ac, acikMi, baslikMetni, baslikKimlik]);

  return (
    /*
      Tek bir SABIT kap: iki dugme ust uste, saga yasli. Ayri ayri `fixed`
      olsalardi aralarindaki bosluk ekran boyuna gore kayardi.
      `pointer-events-none` kapta, `auto` dugmelerde: kapin bos kosesi
      alttaki icerigin tiklanmasini engellemesin.
    */
    <div
      data-yazma-dugmesi
      className="pointer-events-none fixed right-4 bottom-4 z-40 flex flex-col items-end gap-2.5 sm:right-8 sm:bottom-8"
    >
      {girisVarMi ? null : (
        <Link
          href="/kayit"
          className="bg-background/95 text-foreground border-border hover:bg-accent focus-visible:ring-ring pointer-events-auto inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium shadow-md backdrop-blur transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <UserPlus aria-hidden="true" className="size-4" />
          <span>
            {tGez("uyeOl")}
            <span className="text-muted-foreground font-normal"> · {tGez("epostaGerekmez")}</span>
          </span>
        </Link>
      )}
      <Button
        type="button"
        onClick={() => ac(baslikMetni, baslikKimlik)}
        className="pointer-events-auto h-14 gap-2.5 rounded-xl px-7 text-base font-semibold shadow-[0_14px_30px_-12px_color-mix(in_oklch,var(--primary)_70%,transparent)]"
      >
        <Pencil aria-hidden="true" className="size-5" />
        {t("ac")}
      </Button>
    </div>
  );
}
