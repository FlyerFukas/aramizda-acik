"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { aktifMi } from "@/lib/gezinme";
import { cn } from "@/lib/utils";

/**
 * UST BARDA HANGI SAYFADA OLDUGUNU GOSTEREN BAGLANTI (KARARLAR.md 53.1).
 *
 * Furkan: "sayfalar arasi geciste hangi sayfada oldugumuzu anlayabilelim,
 * sayfanin simgesi daha parlak hale gelsin." Ust bar `[locale]` duzeninde
 * ve bir SUNUCU bileseni; Next site ici gezinmede duzeni yeniden cizmiyor.
 * Aktiflik bu yuzden burada, istemcide, adres degistikce hesaplaniyor
 * (`BildirimRozeti` ile ayni ders).
 *
 * Aktif simge: birincil renk (koyu temada parlak), kalin cizgi, hafif dolgu
 * ve altinda bir nokta. Ekran okuyucu icin `aria-current="page"`.
 */

/** Ust bardaki her simge dugmesi ayni olcude: dar ekranda 32, genis ekranda 36 px. */
export const SIMGE_TABAN =
  "focus-visible:ring-ring relative inline-flex size-8 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none sm:size-9";
export const SIMGE_PASIF = "text-muted-foreground hover:text-foreground hover:bg-accent";
export const SIMGE_AKTIF =
  "text-primary bg-primary/12 hover:bg-primary/18 hover:text-primary [&_svg]:fill-primary/20 [&_svg]:stroke-[2.4]";

/** Aktif simgenin altindaki nokta. */
export function AktifNokta() {
  return (
    <span
      aria-hidden="true"
      className="bg-primary absolute -bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full"
    />
  );
}

export function GezinmeBaglantisi({
  href,
  etiket,
  yaziGorunsun = false,
  children,
}: {
  href: string;
  etiket: string;
  /** Erisilebilirlik S06: masaustunde simgenin yaninda ad gorunur. */
  yaziGorunsun?: boolean;
  children: React.ReactNode;
}) {
  const aktif = aktifMi(usePathname(), href);
  return (
    <Link
      href={href}
      aria-label={etiket}
      title={etiket}
      aria-current={aktif ? "page" : undefined}
      className={cn(
        SIMGE_TABAN,
        yaziGorunsun && "sm:w-auto sm:gap-1.5 sm:px-2.5",
        aktif ? SIMGE_AKTIF : SIMGE_PASIF,
      )}
    >
      {children}
      {yaziGorunsun ? <span className="hidden text-sm font-medium sm:inline">{etiket}</span> : null}
      {aktif ? <AktifNokta /> : null}
    </Link>
  );
}

/**
 * Oturumsuz ziyaretcinin "Giris yap" / "Uye ol" kapsulleri: kendi
 * sayfasindayken cerceve belirginlesiyor (ayni kural, metinli dugme).
 */
export function KapsulBaglanti({
  href,
  className,
  aktifClassName,
  children,
}: {
  href: string;
  className: string;
  aktifClassName: string;
  children: React.ReactNode;
}) {
  const aktif = aktifMi(usePathname(), href);
  return (
    <Link
      href={href}
      aria-current={aktif ? "page" : undefined}
      className={cn(className, aktif && aktifClassName)}
    >
      {children}
    </Link>
  );
}
