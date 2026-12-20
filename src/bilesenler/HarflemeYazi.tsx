import type { HarflemeKaynak } from "@/lib/harfleme";
import { cn } from "@/lib/utils";

/**
 * Harflenmis yazi ya da yedek metin (KARARLAR.md 69.7).
 *
 * `kaynak` yoksa `metin` oldugu gibi cizilir (bugunku hal: Young Serif).
 * Varsa SVG maske olarak cizilir: `bg-current` sayesinde rengi bulundugu
 * yerin `color`undan gelir. Yukseklik yazi boyuna bagli (`1em`), genislik
 * SVG'nin oranindan. Metin ekran okuyucu icin `sr-only` olarak kalir.
 */
export function HarflemeYazi({
  kaynak,
  metin,
  className,
}: {
  kaynak: HarflemeKaynak;
  metin: string;
  className?: string;
}) {
  if (!kaynak) return <span className={className}>{metin}</span>;

  return (
    <span className={cn("inline-flex items-center", className)}>
      <span
        aria-hidden="true"
        className="inline-block h-[1em] shrink-0 bg-current"
        style={{
          aspectRatio: `${kaynak.en} / ${kaynak.boy}`,
          maskImage: `url(${kaynak.yol})`,
          WebkitMaskImage: `url(${kaynak.yol})`,
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
        }}
      />
      <span className="sr-only">{metin}</span>
    </span>
  );
}
