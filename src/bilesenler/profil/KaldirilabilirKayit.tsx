"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { yaziKaldirmaDurumu } from "@/lib/eylemler/gonderi";
import { cn } from "@/lib/utils";

/**
 * BIRAKMA (KARARLAR.md 68, brif 5) — defterde "Yazıyı kaldır".
 *
 * Ema ritueli: yazi asili oldugu yerden alinir, ama geri donus yolu acik.
 * Onay penceresi YOK (B14): kaldirinca yazi 400 ms'de solar, yerine
 * "Kaldırıldı · Geri al" gelir. Odak bir sonraki anlamli dugmeye tasiniyor:
 * kaldirinca "Geri al"a, geri getirince "Yazıyı kaldır"a.
 *
 * Sayfa tazelenmiyor: satir yerinde kaliyor ki geri alma yolu gorunsun.
 * Baska bir sayfaya gidip donunce yazi listeden dusmus olur (yumusak silme).
 */
const SOLMA_MS = 400;

export function KaldirilabilirKayit({ kimlik, children }: { kimlik: string; children: ReactNode }) {
  const t = useTranslations("Profil");
  const tHata = useTranslations("KimlikHata");
  const [durum, setDurum] = useState<"duruyor" | "soluyor" | "kaldirildi">("duruyor");
  const [bekliyor, basla] = useTransition();
  const geriAlDugmesi = useRef<HTMLButtonElement>(null);
  const kaldirDugmesi = useRef<HTMLButtonElement>(null);
  const odaklanacak = useRef<"geriAl" | "kaldir" | null>(null);

  useEffect(() => {
    if (odaklanacak.current === "geriAl") geriAlDugmesi.current?.focus();
    if (odaklanacak.current === "kaldir") kaldirDugmesi.current?.focus();
    odaklanacak.current = null;
  }, [durum]);

  function kaldir() {
    basla(async () => {
      const cevap = await yaziKaldirmaDurumu(kimlik, true);
      if (cevap !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }
      const azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      odaklanacak.current = "geriAl";
      if (azHareket) {
        setDurum("kaldirildi");
        return;
      }
      setDurum("soluyor");
      window.setTimeout(() => setDurum("kaldirildi"), SOLMA_MS);
    });
  }

  function geriGetir() {
    basla(async () => {
      const cevap = await yaziKaldirmaDurumu(kimlik, false);
      if (cevap !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }
      odaklanacak.current = "kaldir";
      setDurum("duruyor");
    });
  }

  if (durum === "kaldirildi") {
    return (
      <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
        {t("kaldirildi")}
        <span aria-hidden="true">·</span>
        <button
          ref={geriAlDugmesi}
          type="button"
          onClick={geriGetir}
          disabled={bekliyor}
          className="text-foreground min-h-9 font-medium underline underline-offset-4 disabled:opacity-60"
        >
          {t("geriAl")}
        </button>
      </p>
    );
  }

  return (
    <div
      className={cn(
        "transition-opacity duration-400 ease-out",
        durum === "soluyor" ? "opacity-0" : "opacity-100",
      )}
    >
      {children}
      <button
        ref={kaldirDugmesi}
        type="button"
        onClick={kaldir}
        disabled={bekliyor || durum === "soluyor"}
        className="text-muted-foreground hover:text-foreground mt-2 min-h-9 text-sm underline underline-offset-4 transition-colors disabled:opacity-60"
      >
        {t("yaziyiKaldir")}
      </button>
    </div>
  );
}
