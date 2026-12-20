"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { icerikGorunurlugu, sikayetiKapat } from "@/lib/eylemler/moderasyon";
import type { SikayetOzeti } from "@/lib/sorgular/moderasyon";
import { useRouter } from "@/i18n/navigation";

/**
 * Moderasyon kuyrugundaki tek satir.
 *
 * ⚠️ BU KART GERCEK KIMLIGI GOSTERIYOR — anonim gonderide bile (KARARLAR.md
 * 9.4: "Anonimlik bir GORUNTULEME kararidir, veri silme karari degil.
 * Moderator panelinde gercek kimlik gorunur.").
 *
 * Kartta "anonim paylasilmis" rozeti VAR: moderatorun, bu kisinin adinin
 * kullanici yuzunde GORUNMEDIGINI bilmesi gerekiyor. Yoksa bir moderator
 * kullaniciya "X'in yazdigi gonderi" diye cevap yazip anonimligi kirabilir.
 *
 * Her islem gerekce alanini `moderasyon_kaydi`na yaziyor (Katman 4).
 */
export function SikayetKarti({ sikayet }: { sikayet: SikayetOzeti }) {
  const t = useTranslations("Moderasyon");
  const tSebep = useTranslations("Sikayet");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [gerekce, setGerekce] = useState("");
  const [bekliyor, basla] = useTransition();

  function calistir(is: () => Promise<"tamam" | "yetkisiz" | "hata">) {
    basla(async () => {
      const cevap = await is();
      if (cevap !== "tamam") {
        toast.error(cevap === "yetkisiz" ? t("yetkisiz") : tHata("genel"));
        return;
      }
      toast.success(t("islendi"));
      setGerekce("");
      router.refresh();
    });
  }

  const sebepAnahtari = (s: string) =>
    ({
      spam: "sebepSpam",
      hakaret: "sebepHakaret",
      yikici_yanit: "sebepYikiciYanit",
      yanlis_bilgi: "sebepYanlisBilgi",
      diger: "sebepDiger",
    })[s] ?? "sebepDiger";

  return (
    <li className="border-border/60 rounded-xl border p-4">
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className={sikayet.gizliMi ? "text-foreground font-medium" : "text-muted-foreground"}>
          {sikayet.gizliMi ? t("gizli") : t("gorunur")}
        </span>
        <span aria-hidden="true">·</span>
        <span>{sikayet.yanitMi ? t("yanitEtiketi") : t("hikayeEtiketi")}</span>
        <span aria-hidden="true">·</span>
        {/* Esige ne kadar kaldigini moderator gorur; KULLANICI asla gormez. */}
        <span>{t("bildirimSayisi", { sayi: sikayet.sikayetSayisi, esik: sikayet.esik })}</span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-muted-foreground">{t("yazar")}:</span>
        {/* ⚠️ Gercek kimlik — yalnizca bu panelde (9.4). */}
        <span className="font-medium">{sikayet.yazarAdi ?? sikayet.yazarKimlik}</span>
        {sikayet.anonimMi ? (
          <span className="border-border text-muted-foreground rounded-md border px-2 py-0.5 text-xs">
            {t("anonimEtiketi")}
          </span>
        ) : null}
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {sikayet.sebepler.map((s) => (
          <span key={s} className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">
            {tSebep(sebepAnahtari(s))}
          </span>
        ))}
      </div>

      <p className="mt-3 leading-relaxed text-pretty break-words">{sikayet.metin}</p>

      {sikayet.baslikYolu ? (
        <Link
          href={`/baslik/${sikayet.baslikYolu}`}
          className="text-muted-foreground hover:text-foreground mt-2 inline-block text-sm underline underline-offset-4"
        >
          {sikayet.baslikMetni} — {t("baslikGit")}
        </Link>
      ) : null}

      <div className="mt-4 space-y-2">
        <Input
          value={gerekce}
          onChange={(e) => setGerekce(e.target.value)}
          placeholder={t("gerekce")}
          aria-label={t("gerekce")}
          maxLength={500}
        />
        <div className="flex flex-wrap gap-2">
          {sikayet.gizliMi ? (
            <Button
              type="button"
              size="sm"
              disabled={bekliyor}
              onClick={() =>
                calistir(() => icerikGorunurlugu(sikayet.gonderiKimlik, false, gerekce))
              }
            >
              {t("goster")}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={bekliyor}
              onClick={() =>
                calistir(() => icerikGorunurlugu(sikayet.gonderiKimlik, true, gerekce))
              }
            >
              {t("gizle")}
            </Button>
          )}

          {/*
            "Bildirimi kapat" icerige DOKUNMUYOR — yersiz sikayeti sayimdan
            dusuruyor. Kapatilmazsa o sikayet sayimda durur ve esigi bir
            sonraki sikayetle birlikte haksiz yere tetikler.
          */}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={bekliyor}
            onClick={() => calistir(() => sikayetiKapat(sikayet.gonderiKimlik, gerekce))}
          >
            {t("kapat")}
          </Button>
        </div>
      </div>
    </li>
  );
}
