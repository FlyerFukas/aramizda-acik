"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * BASLIGI PAYLAS (KARARLAR.md 51.4).
 *
 * Telefonda: story karti (METINSIZ, `hikaye-karti/route.tsx`) GORSEL olarak
 * sistemin paylasim menusune veriliyor; oradan Instagram/WhatsApp durumuna
 * gidiyor. Gorsel paylasilamiyorsa yalnizca baglanti paylasiliyor.
 * Masaustunde: kart indiriliyor ve baglanti panoya kopyalaniyor.
 *
 * Baglanti ve kart ikisi de BASLIGA ait; hikayeye degil. Anonim yazilan
 * hicbir sey disari tasinmiyor.
 */
export function PaylasDugmesi({
  baslikMetni,
  kartYolu,
}: {
  baslikMetni: string;
  kartYolu: string;
}) {
  const t = useTranslations("Baslik");
  const [bekliyor, setBekliyor] = useState(false);

  async function paylas() {
    setBekliyor(true);
    const adres = location.href.split("#")[0];
    try {
      const yanit = await fetch(kartYolu);
      const blob = yanit.ok ? await yanit.blob() : null;
      const dosya = blob ? new File([blob], "aramizda-kalsin.png", { type: "image/png" }) : null;

      if (dosya && navigator.canShare?.({ files: [dosya] })) {
        await navigator.share({
          files: [dosya],
          title: baslikMetni,
          text: `${baslikMetni} · ${adres}`,
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: baslikMetni, url: adres });
        return;
      }
      // Masaustu: karti indir + baglantiyi kopyala.
      if (blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "aramizda-kalsin.png";
        a.click();
        URL.revokeObjectURL(a.href);
      }
      await navigator.clipboard.writeText(adres);
      toast(t("paylasKopyalandi"));
    } catch (hata) {
      // Kullanici paylasim menusunu kapatti: hata degil.
      if ((hata as Error)?.name !== "AbortError") toast(t("paylasOlmadi"));
    } finally {
      setBekliyor(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={paylas} disabled={bekliyor}>
      <Share2 aria-hidden="true" />
      {t("paylas")}
    </Button>
  );
}
