"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { geriBildirimOkundu } from "@/lib/eylemler/geri-bildirim";
import type { GeriBildirimOzeti } from "@/lib/sorgular/moderasyon";
import { cn } from "@/lib/utils";

/**
 * Moderator panelinde bir geri bildirim satiri (KARARLAR.md 14.2 · C2).
 *
 * ⚠️ "OKUNDU" BIR TAMAMLANDI KUTUSU DEGIL.
 *
 * Geri bildirimin "kapanmasi" diye bir sey yok; kimseye "isleme alindi" sozu
 * verilmiyor ve kullanici tarafinda bir durum gorunmuyor. Isaret yalnizca
 * moderatorun kendi takibi icin — okunmamislar ustte duruyor.
 *
 * Bu ayrim onemli: bir "cozuldu" akisi kursaydik, cozulmeyen her geri
 * bildirim acik bir borc gibi birikirdi ve panel bir sikayet kuyruguna
 * donerdi. Oysa burasi ogrenme yeri.
 */
export function GeriBildirimKarti({ kayit }: { kayit: GeriBildirimOzeti }) {
  const t = useTranslations("GeriBildirim");
  const bicim = useFormatter();
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  function okunduIsaretle() {
    basla(async () => {
      const cevap = await geriBildirimOkundu(kayit.kimlik);
      if (cevap.durum !== "tamam") return;
      router.refresh();
    });
  }

  return (
    <li
      className={cn(
        "border-border/60 rounded-xl border px-4 py-3.5",
        // Okunmamis olan hafifce one cikiyor; okunmus olan soluyor ama KALIYOR.
        kayit.okunduMu ? "opacity-60" : "",
      )}
    >
      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
        {/* Hesap silinmisse ad yok — kayit kaliyor, kimlik gidiyor. */}
        <span>
          {kayit.yazarAdi ?? (
            <em>{kayit.misafirMi ? t("moderasyonMisafir") : t("moderasyonAnonim")}</em>
          )}
        </span>
        <span aria-hidden="true">·</span>
        <time dateTime={kayit.olusturmaTarihi.toISOString()}>
          {bicim.dateTime(kayit.olusturmaTarihi, { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>

      {/*
        Geri bildirim UZUN METIN olabiliyor ve birinin dusuncesi —
        `font-okuma` degil: §17.1 serif YALNIZCA hikaye anlatisi icin.
        Burasi arayuz metni, sans kaliyor.
      */}
      <p className="mt-2 leading-relaxed whitespace-pre-wrap">{kayit.govde}</p>

      {!kayit.okunduMu ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="mt-2"
          disabled={bekliyor}
          onClick={okunduIsaretle}
        >
          {t("moderasyonOkundu")}
        </Button>
      ) : null}
    </li>
  );
}
