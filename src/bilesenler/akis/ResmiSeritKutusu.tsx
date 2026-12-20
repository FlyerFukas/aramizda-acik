"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { BizeYaz } from "@/bilesenler/profil/BizeYaz";
import { cn } from "@/lib/utils";

/**
 * "BURANIN KENDISI HAKKINDA" KUTUSU (KARARLAR.md 46.10).
 *
 * Eskiden herkese acik resmi basliga goturen bir baglantiydi; oraya yazmak
 * icin once kompozoru acmak, bir duygu secmek gerekiyordu ve yazilan herkese
 * gorunuyordu. Furkan: "tiklayinca icerik girilsin, moderasyona dussun."
 * Simdi kutunun ICINDE bir yazi alani aciliyor; yazilan yalnizca
 * moderatorlere gidiyor ("Bize yazilanlar"). Acik basliga yazmak isteyene
 * `BizeYaz` icinde ikinci secenek olarak baglanti duruyor.
 *
 * Uye olmayan da yazabiliyor (misafir kimligi, 46.5).
 */
export function ResmiSeritKutusu({
  etiket,
  baslik,
  davet,
  resmiBaslikYolu,
}: {
  etiket: string;
  baslik: string;
  davet: string;
  resmiBaslikYolu: string | null;
}) {
  const [acik, setAcik] = useState(false);
  const alanKimligi = useId();

  return (
    <div
      className={cn(
        "border-border bg-card/50 rounded-lg border transition-colors",
        acik ? "bg-card" : "hover:border-foreground/25 hover:bg-card",
      )}
    >
      <button
        type="button"
        aria-expanded={acik}
        aria-controls={alanKimligi}
        onClick={() => setAcik((a) => !a)}
        className="focus-visible:ring-ring flex w-full items-start justify-between gap-3 rounded-lg px-4 py-4 text-left focus-visible:ring-2 focus-visible:outline-none"
      >
        <span>
          <span className="sr-only">{etiket}</span>
          <span className="font-heading block text-[1.25rem] leading-snug font-bold text-pretty">
            {baslik}
          </span>
          <span className="text-muted-foreground mt-0.5 block text-sm text-pretty">{davet}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "text-muted-foreground mt-1 size-5 shrink-0 transition-transform",
            acik && "rotate-180",
          )}
        />
      </button>
      {acik ? (
        <div id={alanKimligi} className="px-4 pb-4">
          <BizeYaz resmiBaslikYolu={resmiBaslikYolu} onGonderildi={() => setAcik(false)} />
        </div>
      ) : null}
    </div>
  );
}
