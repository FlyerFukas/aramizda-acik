"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { gonderiSabitle } from "@/lib/eylemler/yonetim";

/**
 * `/yonetim` "Sabitle / Kaldir" (KARARLAR.md 62) ve "Ayin yazisi yap /
 * Ayin yazisindan indir" (80). En basa koymak yaziyi ayni anda sabitler.
 */
export function SabitleDugmesi({
  gonderiKimlik,
  sabitli,
  basta,
}: {
  gonderiKimlik: string;
  sabitli: boolean;
  basta: boolean;
}) {
  const t = useTranslations("Yonetim");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  function degistir(sabitle: boolean, basaKoy: boolean) {
    basla(async () => {
      const sonuc = await gonderiSabitle(gonderiKimlik, sabitle, basaKoy);
      if (sonuc.durum === "sinirDolu") {
        toast.error(t("sabitSinir"));
        return;
      }
      if (sonuc.durum !== "tamam") {
        toast.error(t("sabitHata"));
        return;
      }
      router.refresh();
    });
  }

  const sinif =
    "border-border hover:bg-muted focus-visible:ring-ring min-h-9 rounded border px-2.5 py-1 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50";

  return (
    <span className="flex shrink-0 flex-col items-stretch gap-1.5 sm:flex-row">
      <button
        type="button"
        onClick={() => degistir(true, !basta)}
        disabled={bekliyor}
        className={sinif}
      >
        {t(basta ? "normalBoy" : "basaKoy")}
      </button>
      <button
        type="button"
        onClick={() => degistir(!sabitli, false)}
        disabled={bekliyor}
        className={sinif}
      >
        {bekliyor ? t("yasakIsleniyor") : t(sabitli ? "sabitKaldir" : "sabitle")}
      </button>
    </span>
  );
}
