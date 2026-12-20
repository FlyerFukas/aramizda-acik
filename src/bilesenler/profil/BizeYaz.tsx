"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { geriBildirimGonder } from "@/lib/eylemler/geri-bildirim";

/**
 * "BIZE YAZ" — ozel geri bildirim kanali (KARARLAR.md 14.2 · C2).
 *
 * ⚠️ BU IKINCI KANAL, BIRINCI DEGIL.
 *
 * 14.2 geri bildirimin asil yeri olarak sabitlenmis RESMI BASLIGI seciyor:
 * orada oneriler gorunur oluyor, "ben de" dogal bir oylama yapiyor ve
 * urun kendi mekanigini kullaniyor. Bu form onun yerine gecmiyor, sinirini
 * kapatiyor: "Herkes fikrini herkesin onunde soylemez."
 *
 * ⚠️ FORMUN ALTINDA ACIK BASLIGA BAGLANTI VAR — ve bu bir suslemeydi degil.
 * Ozel kanali one cikarsaydik, gorunur olmasi gereken oneriler kapali
 * kutuya akardi ve resmi baslik olurdu. Metin tercihi kullaniciya birakiyor:
 * "herkesin gormesinde sakinca yoksa orasi daha iyi — orada baskalari da
 * destekleyebilir."
 *
 * ⚠️ NEDEN `/ben` ICINDE. 14.2 "Profil -> Bize yaz" diyor. Ayri bir sayfa
 * acmak, ziyaret edilmeyen bir sayfa uretirdi; burasi zaten kisinin kendi
 * defteri ve oturum arkasinda.
 *
 * ⚠️ ODUL YOK (9.6): "tesekkurler, 10 puan kazandin" gibi bir karsilik
 * sosyal normu piyasa normuna cevirir (Ariely ch04). Karsilik yalnizca
 * okundugunu soylemek.
 */
export function BizeYaz({
  resmiBaslikYolu,
  onGonderildi,
}: {
  resmiBaslikYolu: string | null;
  /** Ana sayfadaki kutu gonderince kapansin diye (46.10). */
  onGonderildi?: () => void;
}) {
  const t = useTranslations("GeriBildirim");
  const tHata = useTranslations("KimlikHata");
  const [govde, setGovde] = useState("");
  const [bekliyor, basla] = useTransition();

  function gonder() {
    if (!govde.trim()) {
      toast.error(t("bos"));
      return;
    }

    basla(async () => {
      const cevap = await geriBildirimGonder({ govde: govde.trim() });

      if (cevap.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (cevap.durum !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }

      /**
       * ⚠️ METIN "ISLEME ALINDI" DEMIYOR.
       * Soz vermedigimiz bir seyi soylemek, bir sonraki geri bildirimde
       * guveni tuketir. Yalnizca okunacagini soyluyoruz — verebilecegimiz
       * tek soz bu.
       */
      toast.success(t("gonderildi"));
      setGovde("");
      onGonderildi?.();
    });
  }

  return (
    <div>
      <p className="text-muted-foreground text-sm text-pretty">{t("aciklama")}</p>

      <Textarea
        value={govde}
        onChange={(e) => setGovde(e.target.value)}
        placeholder={t("yerTutucu")}
        aria-label={t("baslik")}
        rows={4}
        maxLength={4000}
        className="mt-3"
      />

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="button" size="sm" disabled={bekliyor} onClick={gonder}>
          {bekliyor ? t("gonderiliyor") : t("gonder")}
        </Button>

        {/*
          ACIK KANALA YONLENDIRME — ozel kanal birinci degil ikinci secenek.
          Resmi baslik yoksa (tohum atilmamis kurulum) satir hic gorunmuyor;
          olmayan bir yere davet etmek yerine sessiz kaliyoruz.
        */}
        {resmiBaslikYolu ? (
          <p className="text-muted-foreground text-sm">
            {t.rich("acikKanal", {
              baglanti: (parca) => (
                <Link
                  href={`/baslik/${resmiBaslikYolu}`}
                  className="hover:text-foreground underline underline-offset-4 transition-colors"
                >
                  {parca}
                </Link>
              ),
            })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
