import { getFormatter, getTranslations } from "next-intl/server";

import { SeritIzi } from "@/bilesenler/baslik/SeritIzi";
import { Link } from "@/i18n/navigation";
import type { BaslikOzeti } from "@/lib/sorgular/akis";
import { slugYolu } from "@/lib/slug";

/**
 * Baslik listesindeki tek satir.
 *
 * Sayi kanit diliyle yaziliyor (KARARLAR.md 9.8):
 *   YANLIS  "Mulakattan elendim · 212 entry"
 *   DOGRU   "Mulakattan elendim · Bunu yasayan 212 kisi"
 *
 * `yasayanSayisi` null ise (esik alti) sayi yerine yalnizca tazelik bilgisi
 * gosteriliyor — az sayi karsi-kanit uretir.
 */
export async function BaslikKarti({ baslik }: { baslik: BaslikOzeti }) {
  const t = await getTranslations("Akis");
  const bicim = await getFormatter();

  return (
    <li>
      <Link
        href={`/baslik/${slugYolu(baslik.metin, baslik.kimlik)}`}
        className="group hover:bg-muted/60 focus-visible:ring-ring block rounded-lg px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="font-heading group-hover:text-baglanti block text-[1.25rem] leading-snug font-bold text-pretty transition-colors">
          {baslik.metin}
        </span>
        <span className="text-muted-foreground mt-1 block text-sm">
          {baslik.yasayanSayisi !== null
            ? t("yasayanSayisi", { sayi: baslik.yasayanSayisi })
            : t("yeniYazilmis")}
          <span aria-hidden="true"> · </span>
          {bicim.relativeTime(baslik.sonHareketTarihi)}
        </span>
        {/* 70.2: dalin kucugu; sayiyla ayni esik. */}
        <SeritIzi
          sayi={baslik.yasayanSayisi}
          anahtar={`dal-${baslik.kimlik}`}
          genislik={96}
          yukseklik={26}
          enFazla={40}
          className="mt-2 block"
        />
      </Link>
    </li>
  );
}
