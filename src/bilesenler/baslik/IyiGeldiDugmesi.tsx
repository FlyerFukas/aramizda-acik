"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { iyiGeldiDegistir } from "@/lib/eylemler/iyi-geldi";
import { cn } from "@/lib/utils";

/**
 * "Yanitin iyi geldi" dugmesi — KARARLAR.md 9.2.
 *
 * YALNIZCA HIKAYE SAHIBINE gorunuyor ve yalnizca BASKASININ yaniti icin.
 * Kademenin tek besleyicisi bu isaret: "kac gonderi yazdin" degil "kac kisiye
 * iyi geldin".
 *
 * ⚠️ SAYAC YOK — bilerek. Bir yanit en fazla bir isaret alabilir (hikaye
 * sahibi tek kisi). Gorunur bir skor yanitlar arasinda yarisma uretirdi (9.6)
 * ve "0/1" gibi bir sayi esik kuralini cignerdi (11.2). Isaretin karsiligi
 * yaniti yazana BILDIRIMLE gidiyor, ekranda kimseye gorunmuyor.
 *
 * ERISILEBILIRLIK: renk tek basina bilgi tasimiyor — isaretliyken METIN de
 * degisiyor ("Bana iyi geldi" -> "Iyi geldi dedin") ve `aria-pressed` durumu
 * ekran okuyucuya bildiriliyor.
 */
export function IyiGeldiDugmesi({
  yanitKimlik,
  baslangicIsaretli,
}: {
  yanitKimlik: string;
  baslangicIsaretli: boolean;
}) {
  const t = useTranslations("Baslik");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  const [isaretli, iyimserAyarla] = useOptimistic(baslangicIsaretli, (_o, yeni: boolean) => yeni);

  function tikla() {
    basla(async () => {
      const yeni = !isaretli;
      iyimserAyarla(yeni);

      const sonuc = await iyiGeldiDegistir(yanitKimlik);

      if (sonuc.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (sonuc.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (sonuc.durum === "yetkisiz" || sonuc.durum === "hata") {
        toast.error(tHata("genel"));
        return;
      }

      /**
       * Isaret verildiginde kisa bir onay.
       *
       * Kullanici gorunur bir sey olmadigini dusunmemeli: isaret ekranda bir
       * sayi uretmiyor, karsiligi karsi tarafa gidiyor. Cumle tam olarak bunu
       * soyluyor — "ilettik".
       */
      if (sonuc.isaretli) toast.success(t("iyiGeldiIletildi"));
    });
  }

  return (
    <button
      type="button"
      onClick={tikla}
      disabled={bekliyor}
      aria-pressed={isaretli}
      className={cn(
        "inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-medium",
        "focus-visible:ring-ring transition-colors focus-visible:ring-2 focus-visible:outline-none",
        "disabled:opacity-60",
        isaretli
          ? "border-foreground/20 bg-muted text-foreground"
          : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
      )}
    >
      {isaretli ? t("iyiGeldiVerildi") : t("iyiGeldiVer")}
    </button>
  );
}
