"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authIstemcisi } from "@/lib/auth/istemci";

/**
 * SIFRE DEGISTIR (KARARLAR.md 46.12).
 *
 * E-postasiz hesabin sifresi "unuttum" ile sifirlanamiyor (44.1); bu yuzden
 * gecici sifreyle (yoneticiden) giren kisinin onu HEMEN kendi sifresiyle
 * degistirebilmesi sart. Degisince diger cihazlardaki oturumlar kapaniyor.
 */
export function SifreDegistir() {
  const t = useTranslations("Ayarlar");
  const [mevcut, setMevcut] = useState("");
  const [yeni, setYeni] = useState("");
  const [bekliyor, basla] = useTransition();

  function degistir() {
    if (yeni.length < 10) {
      toast.error(t("sifreKisa"));
      return;
    }
    basla(async () => {
      const { error } = await authIstemcisi.changePassword({
        currentPassword: mevcut,
        newPassword: yeni,
        revokeOtherSessions: true,
      });
      if (error) {
        toast.error(error.code === "INVALID_PASSWORD" ? t("mevcutSifreYanlis") : t("sifreHata"));
        return;
      }
      toast.success(t("sifreDegisti"));
      setMevcut("");
      setYeni("");
    });
  }

  return (
    <section className="border-border/60 space-y-3 border-t pt-8">
      <h2 className="text-lg font-semibold">{t("sifreBaslik")}</h2>
      <p className="text-muted-foreground text-sm text-pretty">{t("sifreAciklama")}</p>
      <div className="space-y-1.5">
        <Label htmlFor="mevcut-sifre">{t("mevcutSifre")}</Label>
        <Input
          id="mevcut-sifre"
          type="password"
          autoComplete="current-password"
          value={mevcut}
          onChange={(e) => setMevcut(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="yeni-sifre">{t("yeniSifre")}</Label>
        <Input
          id="yeni-sifre"
          type="password"
          autoComplete="new-password"
          value={yeni}
          onChange={(e) => setYeni(e.target.value)}
        />
        <p className="text-muted-foreground text-sm">{t("yeniSifreIpucu")}</p>
      </div>
      <Button type="button" onClick={degistir} disabled={bekliyor || !mevcut || !yeni}>
        {bekliyor ? t("sifreDegistiriliyor") : t("sifreDegistir")}
      </Button>
    </section>
  );
}
