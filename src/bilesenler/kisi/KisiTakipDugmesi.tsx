"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { kisiTakibiDegistir } from "@/lib/eylemler/kisi-takip";

/**
 * Kisi takip dugmesi (KARARLAR.md 37).
 *
 * ⚠️ SAYI YOK — ne takipci ne takip edilen (9.6). Dugme yalnizca "ben onu
 * takip ediyor muyum" sorusunu yanitliyor.
 *
 * Altindaki tek satir ("Kimse gormez") bir guven sinyali: kisi takip
 * etmekten, bunun gorunur olacagi dusuncesiyle cekinebilir. Bu urunde
 * yakinlik gostermenin maliyeti sifir olmali.
 */
export function KisiTakipDugmesi({
  hedefKimlik,
  baslangic,
}: {
  hedefKimlik: string;
  baslangic: boolean;
}) {
  const t = useTranslations("Kisi");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [takipte, iyimser] = useOptimistic(baslangic, (_o, y: boolean) => y);

  function tikla() {
    basla(async () => {
      iyimser(!takipte);
      const sonuc = await kisiTakibiDegistir(hedefKimlik);
      if (sonuc.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (sonuc.durum === "cokFazlaDeneme") toast.error(tHata("cokFazlaDeneme"));
      else if (sonuc.durum === "hata") toast.error(tHata("genel"));
    });
  }

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        variant={takipte ? "outline" : "default"}
        aria-pressed={takipte}
        disabled={bekliyor}
        onClick={tikla}
      >
        {takipte ? t("takipEdiliyor") : t("takipEt")}
      </Button>
      <p className="text-muted-foreground text-xs">{t("takipGizli")}</p>
    </div>
  );
}
