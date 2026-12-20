"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { geciciSifreVer } from "@/lib/eylemler/yonetim";

/**
 * Yonetim tablosunda "Gecici sifre" (KARARLAR.md 46.12).
 *
 * Onay sorusu once: bu islem uyenin mevcut sifresini ve acik oturumlarini
 * gecersiz kiliyor. Uretilen sifre YALNIZCA bu satirda, bir kez gorunuyor;
 * sayfa yenilenince kayboluyor (hicbir yerde saklanmiyor).
 */
export function GeciciSifreDugmesi({
  kullaniciKimlik,
  kullaniciAdi,
}: {
  kullaniciKimlik: string;
  kullaniciAdi: string;
}) {
  const t = useTranslations("Yonetim");
  const [sifre, setSifre] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [bekliyor, basla] = useTransition();

  function ver() {
    if (!window.confirm(t("geciciSifreOnay", { ad: kullaniciAdi }))) return;
    basla(async () => {
      const cevap = await geciciSifreVer(kullaniciKimlik);
      if (cevap.durum !== "tamam") {
        toast.error(t("geciciSifreHata"));
        return;
      }
      setSifre(cevap.sifre);
    });
  }

  async function kopyala() {
    if (!sifre) return;
    try {
      await navigator.clipboard.writeText(sifre);
      setKopyalandi(true);
    } catch {
      // Pano izni yoksa sifre zaten ekranda, elle kopyalanabilir.
    }
  }

  if (sifre) {
    return (
      <span className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-1.5">
          <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs select-all">
            {sifre}
          </code>
          <button
            type="button"
            onClick={kopyala}
            aria-label={t("kopyala")}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded p-0.5 focus-visible:ring-2 focus-visible:outline-none"
          >
            {kopyalandi ? (
              <Check className="size-3.5" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
          </button>
        </span>
        <span className="text-muted-foreground text-[11px] leading-tight">
          {t("geciciSifreNot")}
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={ver}
      disabled={bekliyor}
      className="border-border hover:bg-muted focus-visible:ring-ring rounded border px-2 py-0.5 text-xs whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
    >
      {bekliyor ? t("geciciSifreVeriliyor") : t("geciciSifre")}
    </button>
  );
}
