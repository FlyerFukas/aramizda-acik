"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { yasakDurumuDegistir } from "@/lib/eylemler/yonetim";

/**
 * Yonetim tablosunda "Yasakla / Yasagi kaldir" (KARARLAR.md 59).
 *
 * Yasaklarken once GEREKCE soruluyor (bos birakilirsa islem yok); soru
 * metni sonucu da soyluyor: giris kapanir, acik oturumlar kapanir,
 * yazdiklari yerinde kalir. Kaldirirken yalnizca onay.
 */
export function YasakDugmesi({
  kullaniciKimlik,
  kullaniciAdi,
  yasakli,
}: {
  kullaniciKimlik: string;
  kullaniciAdi: string;
  yasakli: boolean;
}) {
  const t = useTranslations("Yonetim");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  function degistir() {
    let gerekce = "";
    if (yasakli) {
      if (!window.confirm(t("yasakKaldirOnay", { ad: kullaniciAdi }))) return;
    } else {
      const cevap = window.prompt(t("yasakGerekceSor", { ad: kullaniciAdi }));
      if (cevap === null) return;
      gerekce = cevap.trim();
      if (gerekce.length < 3) {
        toast.error(t("yasakGerekceGerekli"));
        return;
      }
    }

    basla(async () => {
      const sonuc = await yasakDurumuDegistir(kullaniciKimlik, !yasakli, gerekce);
      if (sonuc.durum === "gerekceGerekli") {
        toast.error(t("yasakGerekceGerekli"));
        return;
      }
      if (sonuc.durum !== "tamam") {
        toast.error(t("yasakHata"));
        return;
      }
      toast.success(t(yasakli ? "yasakKaldirildi" : "yasakTamam", { ad: kullaniciAdi }));
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={degistir}
      disabled={bekliyor}
      className={
        yasakli
          ? "border-border hover:bg-muted focus-visible:ring-ring rounded border px-2 py-0.5 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
          : "border-destructive/40 text-destructive hover:bg-destructive/10 focus-visible:ring-ring rounded border px-2 py-0.5 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
      }
    >
      {bekliyor ? t("yasakIsleniyor") : t(yasakli ? "yasakKaldir" : "yasakla")}
    </button>
  );
}
