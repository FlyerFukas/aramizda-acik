"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { authIstemcisi } from "@/lib/auth/istemci";

import { hataAnahtari } from "./KayitFormu";

/**
 * Yeni parola belirleme.
 *
 * ⚠️ JETON YOL SEGMENTINDE DEGIL SORGU PARAMETRESINDE.
 * better-auth `/api/auth/reset-password/<jeton>` ucunu kendisi sunuyor;
 * o uc jetonu dogruluyor ve `redirectTo` adresine `?token=<gecerli-jeton>`
 * ya da `?error=INVALID_TOKEN` ile YONLENDIRIYOR. Yani bu sayfaya gelen
 * jeton her zaman sorgu parametresinde oluyor — `[token]` dinamik segmenti
 * kurmak bu akisla uyusmuyordu.
 *
 * Jeton `useState` icine ALINMIYOR ve forma gizli alan olarak KONMUYOR:
 * adres cubugunda zaten var, ikinci bir kopya cikarmak sizma yuzeyini
 * genisletir.
 */

const sema = z.object({
  parola: z.string().min(10, "parolaKisa").max(128, "parolaKisa"),
});

type Alanlar = z.infer<typeof sema>;

export function SifreYenilemeFormu({ jeton }: { jeton: string | null }) {
  const t = useTranslations("Kimlik");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Alanlar>({ resolver: zodResolver(sema) });

  /**
   * Jeton yoksa ya da better-auth `?error=` ile dondurduyse form HIC
   * gosterilmiyor. Bos bir form gosterip gonderdikten sonra "gecersiz jeton"
   * demek, kullaniciya bosuna parola dusundurmek olurdu.
   */
  if (!jeton) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
          {t("baglantiGecersizBaslik")}
        </h1>
        <p className="text-muted-foreground leading-relaxed text-pretty">
          {t("baglantiGecersizAciklama")}
        </p>
        <Button nativeButton={false} render={<Link href="/sifre-sifirla" />}>
          {t("yeniBaglantiIste")}
        </Button>
      </div>
    );
  }

  async function gonder(alanlar: Alanlar) {
    setSunucuHatasi(null);

    const { error } = await authIstemcisi.resetPassword({
      newPassword: alanlar.parola,
      token: jeton!,
    });

    if (error) {
      setSunucuHatasi(hataAnahtari(error.code, error.status));
      return;
    }

    /**
     * Parola degisti ama OTURUM ACILMIYOR — kullanici giris ekranina gidiyor.
     * Sebep: sifirlama baglantisina ulasan herkes (orn. e-postaya erisen biri)
     * dogrudan oturum kazanmasin. Yeni parolayi bilerek girmesi gerekiyor.
     */
    toast.success(t("yeniParolaTamam"));
    router.push("/giris");
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("yeniParolaBaslik")}
      </h1>

      <form onSubmit={handleSubmit(gonder)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="parola">{t("yeniParola")}</Label>
          <Input
            id="parola"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.parola}
            {...register("parola")}
          />
          <p className="text-muted-foreground text-sm">{t("parolaIpucu")}</p>
          {errors.parola ? (
            <p className="text-destructive text-sm">{tHata(errors.parola.message ?? "genel")}</p>
          ) : null}
        </div>

        {sunucuHatasi ? (
          <p role="alert" className="text-destructive text-sm">
            {tHata(sunucuHatasi)}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t("gonderiliyor") : t("yeniParolaGonder")}
        </Button>
      </form>
    </div>
  );
}
