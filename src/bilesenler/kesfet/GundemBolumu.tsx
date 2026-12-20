import { TrendingUp } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { GundemBasligi } from "@/lib/sorgular/gundem";

/**
 * KESFET GUNDEMI (KARARLAR.md 45.5) — son gunlerde en genis kitlenin yazdigi
 * basliklar, girilen icerige gore kendiliginden degisiyor.
 *
 * ⚠️ EKRANDA SAYI YOK, SIRA NUMARASI YOK. "#1", "12 kisi", alev simgesi
 * gibi bir yarisma dili yok: 9.3'un korudugu sey. Basliklar yalnizca
 * adlariyla, kanit cipleri olarak duruyor; sira ima ediliyor ama
 * yazilmiyor.
 *
 * ⚠️ BOSSA HIC CIZILMIYOR. "Gundemde bir sey yok" cumlesi asagi yonlu
 * sosyal kanittir (Cialdini ch04).
 */
export async function GundemBolumu({ basliklar }: { basliklar: readonly GundemBasligi[] }) {
  if (basliklar.length === 0) return null;
  const t = await getTranslations("Kesfet");

  return (
    <section aria-labelledby="gundem-baslik" id="gundem">
      <h2
        id="gundem-baslik"
        className="font-heading flex items-center gap-2 text-[1.2rem] font-bold"
      >
        <TrendingUp aria-hidden="true" className="text-baglanti size-4" />
        {t("gundem")}
      </h2>
      <p className="text-muted-foreground mt-0.5 text-sm text-pretty">{t("gundemAciklama")}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {basliklar.map((b) => (
          <li key={b.kimlik} className="max-w-full">
            <Link
              href={`/baslik/${b.yol}`}
              className="border-border hover:border-baglanti/50 hover:bg-muted/60 focus-visible:ring-ring inline-flex max-w-full rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="truncate">{b.metin}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
