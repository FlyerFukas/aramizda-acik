import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Bir kartin ustundeki baslik — akista, "Sen buradayken"de ve benzer
 * hikayelerde ayni (KARARLAR.md 38.1).
 *
 * ⚠️ BASLIK KARTIN EN AGIR OGESI, YAZAR ADI EN HAFIFI.
 * Eskiden baslik da yazar satiri da `text-sm`di ve koyu temada baglanti
 * rengi (L 0.89) ile soluk metin (L 0.85) neredeyse ayniydi: okuyucu
 * "Staj bulamiyorum"un bir baslik mi kullanici adi mi oldugunu ayirt
 * edemiyordu. Geri bildirim Furkan'in arkadaslarindan, yani hedef kitleden.
 *
 * Hiyerarsi artik: BASLIK (buyuk, kalin, tam kontrast) → yazar satiri
 * (kucuk, soluk) → govde (serif). Baslik bu urunun sosyal kanit birimi
 * (22.5) ve kartin adi olmayi hak ediyor; yazar ise cogu zaman "Anonim".
 *
 * Tek bilesen, uc yer: kuyruk bolumu basligi ayri yaziyordu ve ayni
 * karisiklik orada da vardi. Stil bir yerde degisip otekinde unutulmasin.
 */
export async function KartBasligi({
  metin,
  yol,
  kanitSayisi,
  className,
}: {
  metin: string;
  yol: string;
  /** "Bunu yasayan N kisi" — esik altindaysa null ve hic yazilmiyor (11.2). */
  kanitSayisi: number | null;
  className?: string;
}) {
  const t = await getTranslations("Baslik");

  return (
    <Link
      href={`/baslik/${yol}`}
      className={cn(
        "group focus-visible:ring-ring flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 rounded-sm",
        "focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <span className="text-foreground group-hover:text-baglanti font-heading text-[1.4rem] leading-[1.2] font-bold tracking-[-0.01em] text-balance decoration-1 underline-offset-[0.18em] transition-colors group-hover:underline">
        {metin}
      </span>
      {kanitSayisi !== null ? (
        <span className="text-muted-foreground text-sm">
          {t("yasayanSayisi", { sayi: kanitSayisi })}
        </span>
      ) : null}
    </Link>
  );
}
