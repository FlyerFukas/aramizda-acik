import { useTranslations } from "next-intl";

/**
 * YARIM CUMLE ISTEMLERI (KARARLAR.md 66.10, brif D3).
 *
 * Bos kutu en zor baslangic. "Tek cumleyle ne oldu?" kutusunun altinda
 * baslanmis cumleler: birine dokununca kutuya yazilir, imlec bosluga
 * konur. Kullanici yine kendi cumlesini yazabilir; bunlar istem, sablon
 * degil.
 *
 * Bicim kaynaklardan (Before I Die bosluk doldurma, Eksi tanim bicimi),
 * kelimeler taslak: kullaniciyla sinanmadi (brif 11). SABIT sira, rastgele
 * donmuyor (S05 tutarlilik).
 *
 * Her kalip `once|sonra` ikilisi: imlec ikisinin arasina konur.
 */
export function YarimCumleler({
  baslik,
  onSec,
}: {
  baslik: string;
  onSec: (metin: string, imlec: number) => void;
}) {
  const t = useTranslations("Kompozor");

  const kaliplar: { once: string; sonra: string }[] = [
    ...(baslik.trim() ? [{ once: `${baslik.trim()}: `, sonra: "" }] : []),
    { once: t("yarimCumle1"), sonra: "" },
    { once: "", sonra: t("yarimCumle2") },
    { once: t("yarimCumle3"), sonra: "" },
  ];

  return (
    <div className="mt-2.5">
      <p id="yarim-cumle-etiketi" className="text-muted-foreground text-xs">
        {t("yarimCumleEtiketi")}
      </p>
      <ul aria-labelledby="yarim-cumle-etiketi" className="mt-1.5 flex flex-wrap gap-1.5">
        {kaliplar.map((k) => {
          const gorunen = `${k.once}…${k.sonra}`.trim();
          return (
            <li key={gorunen}>
              <button
                type="button"
                onClick={() => onSec(k.once + k.sonra, k.once.length)}
                className="font-okuma border-border hover:border-foreground/40 hover:bg-secondary min-h-9 rounded-md border border-dashed px-2.5 py-1 text-[0.9375rem] italic transition-colors"
              >
                {gorunen}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
