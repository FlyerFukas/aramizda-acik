"use client";

import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { yanitOyuVer } from "@/lib/eylemler/yanit-oyu";
import { cn } from "@/lib/utils";

/**
 * Yanit oyu — CIFT EKSEN (KARARLAR.md 18).
 *
 * ⚠️ SAYI GOSTERILMIYOR — hicbir yerde (18.3).
 * Bilesene ham sayac GELMIYOR bile: sorgu katmani yalnizca turetilmis durumu
 * ("dogrulandi" | "notr" | "katlanmis") ve kullanicinin kendi oyunu gonderiyor.
 * Sayi gorunur oldugu an skor olur, skor siralama davetidir, siralama da
 * 9.6'nin yasakladigi yarismayi uretir.
 *
 * ⚠️ `--destructive` KULLANILMIYOR (18.5).
 * Kirmizi bir "katilmiyorum" dugmesi, yaniti bir IHLAL gibi gosterir. Oysa
 * katilmamak normal ve saglikli. Agirlik farki renkle degil TIPOGRAFIYLE
 * (kalinlik) tasiniyor — erisilebilirlik acisindan da dogrusu bu: renk tek
 * basina bilgi tasimamali.
 *
 * ⚠️ AMBER (`--renk-bende`) BURADA YOK (16.3). O renk yalnizca "ben de"nin.
 */
export function YanitOyuAlani({
  yanitKimlik,
  baslangicOyum,
  /** "Katilmiyorum" secildiginde yanit kompozorunu odaklanmis acar (18.4). */
  onKatilmiyorum,
}: {
  yanitKimlik: string;
  baslangicOyum: 1 | -1 | null;
  onKatilmiyorum: () => void;
}) {
  const t = useTranslations("YanitOyu");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  const [oyum, iyimserAyarla] = useOptimistic(baslangicOyum, (_o, yeni: 1 | -1 | null) => yeni);

  function oyVer(yon: 1 | -1) {
    basla(async () => {
      // Ayni yone tekrar basmak oyu geri alir.
      const yeniOy = oyum === yon ? null : yon;
      iyimserAyarla(yeniOy);

      /**
       * KOMPOZOR OYDAN ONCE ACILIYOR.
       *
       * Sunucu cevabini beklemek, "katilmiyorum"a basan kisiyi bosluga
       * baktiriyordu. Oy zaten iyimser olarak isaretlendi; kompozorun
       * acilmasi da aninda olmali — 18.4'un amaci sifir maliyetli cezayi
       * ICERIGE cevirmek, ve o davet gecikirse kacirilir.
       */
      if (yeniOy === -1) onKatilmiyorum();

      const sonuc = await yanitOyuVer(yanitKimlik, yon);

      if (sonuc.durum === "girisGerekli") {
        router.push("/kayit");
        return;
      }
      if (sonuc.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (sonuc.durum === "kapali") return;
      if (sonuc.durum === "yetkisiz" || sonuc.durum === "hata") {
        toast.error(tHata("genel"));
        return;
      }
      // Basarili: sunucu revalidate ediyor, iyimser deger gercege donuyor.
    });
  }

  const cip =
    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs " +
    "transition-colors focus-visible:ring-ring focus-visible:ring-2 " +
    "focus-visible:outline-none disabled:opacity-60";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => oyVer(1)}
        disabled={bekliyor}
        aria-pressed={oyum === 1}
        className={cn(
          cip,
          oyum === 1
            ? "border-primary/30 bg-primary/10 text-primary font-medium"
            : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
        )}
      >
        <Check className="size-3.5" aria-hidden="true" />
        {t("katiliyorum")}
      </button>

      <button
        type="button"
        onClick={() => oyVer(-1)}
        disabled={bekliyor}
        aria-pressed={oyum === -1}
        className={cn(
          cip,
          // Secili halde KALIN — renk degil tipografi tasiyor (18.5).
          oyum === -1
            ? "border-foreground/25 bg-muted text-muted-foreground font-semibold"
            : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
        )}
      >
        <X className="size-3.5" aria-hidden="true" />
        {t("katilmiyorum")}
      </button>
    </div>
  );
}
