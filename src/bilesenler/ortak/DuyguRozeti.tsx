import { cn } from "@/lib/utils";

/**
 * Duygu rozeti — renkli (KARARLAR.md 33.2).
 *
 * ⚠️ RENK SUS DEGIL, BILGI.
 * Yedi duygu bir YAY uzerinde duruyor: disa donukten ice donuge
 * (ofke → utanma → pismanlik → hayal kirikligi → yalnizlik → yorgunluk →
 * kaygi). Okuyucu akisi kaydirirken rengi TANIYOR, etiketi okumadan once
 * duyguyu seziyor. Etiketler once notr griydi; yedisi de ayni goruntudeydi
 * ve akista hicbir sey soylemiyorlardi.
 *
 * ⚠️ HIC BIR DUYGU OTEKINDEN DAHA "YUKSEK SESLI" DEGIL. Aydinlik ve kroma
 * yedisinde de ayni; yalnizca hue degisiyor. Biri daha parlak olsaydi bir
 * siralama uretirdi — bu urunde duygular yarismaz.
 *
 * ⚠️ RENK TEK BASINA BILGI TASIMIYOR: etiketin METNI her zaman yaziyor.
 * Renk gormeyenler icin rozet notr bir cipe donuyor, bilgi kaybolmuyor.
 *
 * ── NEDEN TAILWIND SINIFI DEGIL, CSS DEGISKENI ───────────────────────────
 * Duygu bir DEGISKEN (`hikaye.duyguEtiketi`). `text-duygu-${duygu}` gibi bir
 * sinif Tailwind'in statik taramasindan gecmez — uretilmez ve rozet renksiz
 * kalir, hata da vermez. Degisken adi calisma aninda kuruluyor; tema
 * degistiginde degiskenin kendisi degistigi icin rozet de kendiliginden
 * donuyor.
 */
export function DuyguRozeti({
  duygu,
  etiket,
  className,
}: {
  /** Sema degeri: `ofkeli`, `hayal_kirikligi`, … */
  duygu: string;
  /** Cevrilmis gorunur metin — bilesen ceviri yapmiyor. */
  etiket: string;
  className?: string;
}) {
  // Sema alt cizgi kullaniyor (`hayal_kirikligi`), CSS degiskeni tire.
  const anahtar = duygu.replaceAll("_", "-");

  /*
   * NOKTA + RENKLI SOZCUK (KARARLAR.md 65.5). Eskiden dolgulu hapti; kart
   * basina uc renkli hap, turuncu dunyada akisi bir sticker panosuna
   * ceviriyordu. Simdi bir el yazisi notundaki gibi: kucuk bir nokta ve
   * duygunun kendi renginde sozcuk. Metin/zemin orani `palet.py`de olculdu.
   */
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-[0.8125rem] leading-none", className)}
      style={{ color: `var(--duygu-${anahtar}, var(--muted-foreground))` }}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: "currentColor" }}
      />
      {etiket}
    </span>
  );
}
