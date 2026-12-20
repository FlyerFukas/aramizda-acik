import { getTranslations } from "next-intl/server";

/**
 * MISAFIR KARSILAMA (KARARLAR.md 66.9) — mektubun ilk sayfasi.
 *
 * Yalnizca oturumsuz ziyaretciye, akisin en ustunde. Tek isi ilk kez gelene
 * "burasi ne ve neden guvenli" demek (erisilebilirlik K03). DUGME YOK: ilk
 * tiklama yazilar olmali, uye ol yolu zaten ust barda (44.6). Ozerklik
 * (KANCA-DONGUSU 4.3): davet, perde degil; okumak serbest.
 *
 * Baslik arastirmanin marka cumlesi: "Kimse yazmadi saniyordun. Yazmislar."
 * Urunun mekanizmasi (cogulcu cehalet) tek satirda.
 *
 * Kiremit yalniz sagdaki pulda (yuzeyin %10'u alti, 66.2). Pulun ustundeki
 * damga murekkep: "Ben de" diyenin pulu zarfa basildi.
 */
export async function KarsilamaMektubu() {
  const t = await getTranslations("Akis");
  const tBaslik = await getTranslations("Baslik");

  return (
    <section
      aria-label={t("karsilamaEtiketi")}
      className="border-foreground/80 relative mb-10 border-b-[3px] border-double pt-1 pb-8 sm:pb-10"
    >
      <Pul
        className="absolute top-0 right-0 w-[76px] rotate-[4deg] sm:w-[92px]"
        etiket={tBaslik("benDe")}
      />
      <p className="font-heading max-w-[13ch] pr-20 text-[2.25rem] leading-[1.04] tracking-[-0.01em] sm:max-w-[16ch] sm:pr-28 sm:text-[3rem]">
        {t("karsilamaBasligi")}
      </p>
      <p className="font-okuma mt-5 max-w-[34ch] text-[1.1875rem] leading-[1.55] text-pretty">
        {t("karsilamaMetni")}
      </p>
    </section>
  );
}

/**
 * Pul: tirtikli kenar SVG maskesiyle (kenar boyunca 8px aralikla yarim
 * daire), icinde "Ben de". Ustunde murekkep damga: halka + dalgali cizgiler.
 * Elle cizilmis gibi hafif egik; dekor degil, urunun eylemi.
 */
function Pul({ className, etiket }: { className?: string; etiket: string }) {
  const G = 88;
  const Y = 104;
  const A = 8;
  const delikler: { x: number; y: number }[] = [];
  for (let x = A / 2; x < G; x += A) delikler.push({ x, y: 0 }, { x, y: Y });
  for (let y = A / 2; y < Y; y += A) delikler.push({ x: 0, y }, { x: G, y });

  return (
    <svg aria-hidden="true" viewBox={`-6 -6 ${G + 12} ${Y + 12}`} className={className} fill="none">
      <defs>
        <mask id="pul-kenari">
          <rect x="0" y="0" width={G} height={Y} fill="#fff" />
          {delikler.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r="2.6" fill="#000" />
          ))}
        </mask>
      </defs>
      <g mask="url(#pul-kenari)">
        <rect x="0" y="0" width={G} height={Y} fill="var(--renk-muhur)" />
        <rect
          x="7"
          y="7"
          width={G - 14}
          height={Y - 14}
          stroke="var(--renk-muhur-metin)"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <text
          x={G / 2}
          y={Y / 2 + 8}
          textAnchor="middle"
          fill="var(--renk-muhur-metin)"
          style={{ fontFamily: "var(--font-heading)", fontSize: 22 }}
        >
          {etiket}
        </text>
      </g>
      {/* Damga: pulun sol altina tasan murekkep halka ve dalgalar. */}
      <g stroke="var(--foreground)" strokeOpacity="0.62" strokeWidth="1.4">
        <circle cx="10" cy={Y - 6} r="17" />
        <circle cx="10" cy={Y - 6} r="12.5" strokeOpacity="0.4" />
        <path d={`M30 ${Y - 14} q6 -4 12 0 t12 0 t12 0`} />
        <path d={`M30 ${Y - 7} q6 -4 12 0 t12 0 t12 0`} />
        <path d={`M30 ${Y} q6 -4 12 0 t12 0 t12 0`} />
      </g>
    </svg>
  );
}
