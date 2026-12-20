"use client";

import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { baslikTakibiDegistir } from "@/lib/eylemler/baslik-takip";
import { cn } from "@/lib/utils";

/**
 * BASLIK TAKIP DUGMESI (KANCA-DONGUSU.md 4 · 7.1 Katman 1 · B2).
 *
 * ⚠️ BU DUGME BIR TERCIH KUTUSU DEGIL, BIR YATIRIM.
 *
 * KANCA-DONGUSU 4'un yatirim tablosunda "baslik takip etmek" bir sonraki
 * TETIKLEYICIYI yukluyor: "takip ettigin baslikta yeni bir hikaye var."
 * Kullanici kendi donusunu kendisi planliyor — urun onu geri cagirmiyor,
 * o kendine randevu veriyor. Fark onemli: birincisi durtme, ikincisi ozerklik.
 *
 * ── ⚠️ BURADA OLMAYACAKLAR ─────────────────────────────────────────────────
 *
 *   - TAKIPCI SAYISI. "234 takipçi" gosterdigin an LinkedIn'e donuyor
 *     (KANCA-DONGUSU 4: "Sayiyi gosterme"). Sayi hicbir yerde okunmuyor.
 *   - "EN COK TAKIP EDILEN BASLIKLAR" siralamasi (9.3 — yarisma).
 *   - Takip etmeye ITEN dil: "kacirma", "herkes takip ediyor". Dugme ne
 *     yaptigini soyluyor, ikna etmeye calismiyor.
 *
 * ── GORSEL AGIRLIK: IKINCIL, BILEREK ───────────────────────────────────────
 *
 * Bu sayfanin asil eylemi OKUMAK ve YANITLAMAK. Takip, sayfadan ayrilirken
 * alinan bir karar; birincil dugme agirligi verilirse okuma akisinin onune
 * geciyor. O yuzden cerceveli, sessiz, baslikla ayni satirda.
 */
export function TakipDugmesi({
  baslikKimlik,
  baslangicTakip,
  girisVarMi,
}: {
  baslikKimlik: string;
  baslangicTakip: boolean;
  girisVarMi: boolean;
}) {
  const t = useTranslations("Baslik");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  const [takip, iyimserAyarla] = useOptimistic(baslangicTakip);

  function degistir() {
    if (!girisVarMi) {
      router.push("/giris");
      return;
    }

    basla(async () => {
      /**
       * ⚠️ IYIMSER GUNCELLEME `startTransition` ICINDE.
       * Disinda cagrilirsa React uyari veriyor ve durum sunucu cevabi
       * gelmeden geri sariyor — dugme bir an yanlis sey gosteriyor.
       */
      iyimserAyarla(!takip);

      const cevap = await baslikTakibiDegistir(baslikKimlik);

      if (cevap.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (cevap.durum !== "tamam") {
        /*
          Hata: iyimser durum kendiliginden geri sariyor (transition bitince
          sunucudan gelen `baslangicTakip` yeniden gecerli oluyor).
        */
        toast.error(t("takipAciklama"));
        return;
      }

      /**
       * ⚠️ ONAY CUMLESI SESSIZ AMA VAR.
       *
       * Takip bir SOZ: "yeni hikaye yazilinca haberin olur." Kullanici o
       * sozun verildigini gormezse dugmenin ne yaptigini bilmiyor demektir.
       * Bir bildirimin gelecekte gelecegini vaat eden her eylem, o vaadi
       * simdi soylemek zorunda.
       */
      toast.success(cevap.takipEdiliyor ? t("takipBaslatildi") : t("takipBirakildi"));
      router.refresh();
    });
  }

  const Ikon = takip ? BellOff : Bell;

  return (
    <button
      type="button"
      onClick={degistir}
      disabled={bekliyor}
      aria-pressed={takip}
      /*
        Erisilebilir ad DEGISIYOR: takip ederken dugmenin isi "birakmak".
        Yalnizca gorsel durumu degistirip adi sabit birakmak, ekran okuyucu
        kullanicisina dugmenin ne yapacagini yanlis soyler.
      */
      aria-label={takip ? t("takipBirak") : t("takipEt")}
      title={t("takipAciklama")}
      className={cn(
        "focus-visible:ring-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
        "focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
        takip
          ? "border-bende/30 bg-bende-zemin text-bende font-medium"
          : "border-border text-muted-foreground hover:border-bende/40 hover:text-foreground",
      )}
    >
      <Ikon className="size-4" aria-hidden="true" />
      {takip ? t("takipEdiliyor") : t("takipEt")}
    </button>
  );
}
