"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { HarflemeYazi } from "@/bilesenler/HarflemeYazi";
import { HARFLEME } from "@/lib/harfleme";
import { cn } from "@/lib/utils";

/**
 * Isaret cipi — "ben de" ve "bende olmadi" dugmelerinin ortak govdesi.
 *
 * AYRI DOSYADA OLMASININ SEBEBI (KARARLAR.md 19.2): iki dugme SIMETRIK olmak
 * zorunda. Ayni sekil, ayni boyut, ayni dokunma alani, ayni efekt. Iki ayri
 * yerde yazilsalardi zamanla birbirinden kayarlardi ve o kayma sessizce bir
 * urun mesajina donerdi: "biri asil dugme, oteki ikincil".
 *
 * Ayrisan TEK sey ton:
 *   "bende" -> kiremit muhur (66.6) — urunun cekirdek etkilesimi
 *   "notr"  -> murekkep dolgu       — karsi kutup, ceza rengi DEGIL
 *
 * PUL YERI (66.6): basilmamisken kesik cizgili bos bir pul yeri; basilinca
 * muhur oturur. Iki ton ayni sekli tasir, yalniz murekkep farkli.
 *
 * ⚠️ `--destructive` HICBIR TONDA KULLANILMIYOR. Kirmizi bir "bende olmadi"
 * dugmesi hikayeyi bir IHLAL gibi gosterir; oysa farkli bir deneyim yasamis
 * olmak normal. Ayni gerekce 18.5'te yanit oylamasi icin de yazili.
 *
 * ERISILEBILIRLIK: renk tek basina bilgi tasimiyor — isaretliyken dolgu,
 * kenarlik ve metin agirligi birlikte degisiyor; `aria-pressed` durumu ekran
 * okuyucuya bildiriyor; `prefers-reduced-motion` aciksa efekt kapaniyor.
 */
export function IsaretCipi({
  metin,
  sayi,
  isaretli,
  bekliyor,
  ton,
  onTikla,
}: {
  metin: string;
  /** Esik altindaysa null — sayi hic basilmiyor (KARARLAR.md 11.2). */
  sayi: string | null;
  isaretli: boolean;
  bekliyor: boolean;
  ton: "bende" | "notr";
  onTikla: () => void;
}) {
  const azHareket = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onTikla}
      disabled={bekliyor}
      aria-pressed={isaretli}
      data-ton={ton}
      whileTap={azHareket ? undefined : { scale: 0.96 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={cn(
        "relative inline-flex min-h-10 items-center gap-2 rounded-md border px-3.5 py-1.5",
        "transition-[background-color,color,border-color] duration-200 ease-(--ease-yavas)",
        "focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
        ton === "bende"
          ? [
              "focus-visible:ring-ring/60",
              isaretli
                ? "muhur border-transparent"
                : "border-bende/55 text-bende hover:bg-bende-zemin border-dashed hover:border-solid",
            ]
          : [
              "focus-visible:ring-ring/50",
              isaretli
                ? "bg-foreground text-background border-transparent"
                : "border-foreground/30 text-muted-foreground hover:text-foreground border-dashed hover:border-solid",
            ],
      )}
    >
      {/*
        ── HAREKET DILI (KARARLAR.md 31.3) ───────────────────────────────

        ⚠️ KUTLAMA DEGIL. Konfeti, ziplama, parcacik patlamasi — hicbiri.
        Bunlar begeni dugmesinin dili ve 9.6 oyunlastirmayi yasakliyor.
        Ustelik icerik agir: birinin en utandigi anin altinda senlik yapan
        bir animasyon tonu dogrudan kirar.

        Anlatilmak istenen his: "biri az once yanina geldi." Karsiligi bir
        DALGA — disari dogru acilip sonen ince bir halka. Sessiz, bir kez,
        geri donmuyor.
      */}
      {!azHareket && isaretli ? (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0.6, scale: 1 }}
          animate={{ opacity: 0, scale: 1.18 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className={cn(
            "pointer-events-none absolute inset-0 rounded-md border-2",
            ton === "bende" ? "border-muhur" : "border-foreground/50",
          )}
        />
      ) : null}

      <motion.span
        key={isaretli ? "basili" : "bos"}
        initial={azHareket || !isaretli ? false : { scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="font-heading text-[1.0625rem] leading-none"
      >
        {/* 69.7: "Ben de" harflemesi gelince SVG; karsi kutup hep metin. */}
        <HarflemeYazi kaynak={ton === "bende" ? HARFLEME.benDe : null} metin={metin} />
      </motion.span>

      {/*
        SAYI YERINDE ARTIYOR (66.6, brif 3) — yukari kaymiyor, sayac donmesi
        degil. Eski deger soluyor, yenisi ayni yerde beliriyor: muhur
        basildi, rakam degisti, o kadar.
      */}
      {sayi !== null ? (
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={sayi}
            initial={azHareket ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={azHareket ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="text-sm font-medium tabular-nums"
          >
            {sayi}
          </motion.span>
        </AnimatePresence>
      ) : null}
    </motion.button>
  );
}
