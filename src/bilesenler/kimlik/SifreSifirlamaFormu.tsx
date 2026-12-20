"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { dilliYol } from "@/i18n/yol";
import { authIstemcisi } from "@/lib/auth/istemci";

/**
 * Parola sifirlama istegi.
 *
 * ⚠️ HESAP SIZDIRMASI (account enumeration) ONLENIYOR.
 * Adres kayitli olsa da olmasa da AYNI cumle gosteriliyor:
 * "Bu adres kayitliysa baglantiyi gonderdik."
 *
 * Aksi halde bu form bir e-posta dogrulama aracina donusurdu: saldirgan
 * adresleri tek tek deneyip hangisinin kayitli oldugunu ogrenirdi. Bu urunde
 * bunun bedeli agir — burada hesabi olmak, kisinin basarisizliklarini
 * yazdigini ele verir. `better-auth` sunucu tarafinda da ayni davraniyor.
 */

const sema = z.object({
  eposta: z.string().min(1, "alanBos").email("epostaGecersiz"),
});

type Alanlar = z.infer<typeof sema>;

export function SifreSifirlamaFormu() {
  const t = useTranslations("Kimlik");
  const tHata = useTranslations("KimlikHata");
  const dil = useLocale();
  const [gonderildi, setGonderildi] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Alanlar>({ resolver: zodResolver(sema) });

  async function gonder(alanlar: Alanlar) {
    /**
     * `redirectTo` better-auth'a nereye donecegini soyluyor. Jeton gecerliyse
     * `/sifre-yenile?token=...`, gecersizse `?error=INVALID_TOKEN` ile
     * donuyor — yol segmenti DEGIL sorgu parametresi (better-auth davranisi).
     */
    await authIstemcisi.requestPasswordReset({
      email: alanlar.eposta,
      // ⚠️ DIL ONEKI SABIT OLAMAZ — /en kullanicisi Turkce sayfaya duserdi.
      redirectTo: dilliYol(dil, "/sifre-yenile"),
    });

    /**
     * Hata bilerek YUTULUYOR ve her durumda ayni ekran gosteriliyor.
     * Hatayi gostermek, "bu adres kayitli degil" bilgisini sizdirirdi.
     */
    setGonderildi(true);
  }

  if (gonderildi) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
          {t("sifirlaGonderildi")}
        </h1>
        <p className="text-muted-foreground leading-relaxed text-pretty">
          {t("sifirlaGonderildiIpucu")}
        </p>
        <Link
          href="/giris"
          className="text-foreground inline-block text-sm underline underline-offset-4"
        >
          {t("girisDon")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
          {t("sifirlaBaslik")}
        </h1>
        <p className="text-muted-foreground text-pretty">{t("sifirlaAciklama")}</p>
        {/*
          46.12: e-postasiz hesaba baglanti gidemez. Kapali kapi yerine cikis
          yolu: "Bize yaz" kutusu -> yonetici gecici sifre verir.
        */}
        <p className="text-muted-foreground text-sm text-pretty">{t("sifirlaEpostasiz")}</p>
      </div>

      <form onSubmit={handleSubmit(gonder)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="eposta">{t("eposta")}</Label>
          <Input
            id="eposta"
            type="email"
            autoComplete="email"
            spellCheck={false}
            aria-invalid={!!errors.eposta}
            {...register("eposta")}
          />
          {errors.eposta ? (
            <p className="text-destructive text-sm">{tHata(errors.eposta.message ?? "genel")}</p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t("gonderiliyor") : t("sifirlaGonder")}
        </Button>
      </form>

      <Link
        href="/giris"
        className="text-muted-foreground inline-block text-sm underline underline-offset-4"
      >
        {t("girisDon")}
      </Link>
    </div>
  );
}
