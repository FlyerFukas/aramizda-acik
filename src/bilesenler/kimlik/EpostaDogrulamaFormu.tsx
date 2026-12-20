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
 * Dogrulama e-postasini yeniden gonderme.
 *
 * NE ZAMAN GEREKIYOR: `KayitFormu` kayittan hemen sonra zaten bekleme ekranini
 * gosteriyor. Bu sayfa o sekmeyi kapatmis ya da baglantinin suresi dolmus
 * kisiler icin — tek giris noktasi olmadan o kullanici kilitli kaliyordu.
 *
 * ⚠️ E-POSTA ADRESI URL'DE TASINMIYOR.
 * Adresi `?eposta=` ile gecirmek kolay olurdu ama o adres tarayici
 * gecmisine, sunucu gunluklerine ve `Referer` basligina duser. Bu urunde
 * bir adresin buraya kayitli oldugunu bilmek, kisinin basarisizliklarini
 * yazdigini ele verir. Kullanici adresi yeniden yaziyor.
 *
 * ⚠️ HESAP SIZDIRMASI ONLENIYOR: adres kayitli olsa da olmasa da ayni cumle.
 */

const sema = z.object({
  eposta: z.string().min(1, "alanBos").email("epostaGecersiz"),
});

type Alanlar = z.infer<typeof sema>;

export function EpostaDogrulamaFormu() {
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
    await authIstemcisi.sendVerificationEmail({
      email: alanlar.eposta,
      // Dogrulandiktan sonra donulecek yer; Turkce oneksiz (50.3).
      callbackURL: dilliYol(dil, "/"),
    });

    // Hata bilerek yutuluyor — bkz. hesap sizdirmasi notu.
    setGonderildi(true);
  }

  if (gonderildi) {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
          {t("dogrulaGonderildi")}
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
          {t("dogrulaBaslik")}
        </h1>
        <p className="text-muted-foreground text-pretty">{t("dogrulaAciklama")}</p>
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
          {isSubmitting ? t("gonderiliyor") : t("dogrulaGonder")}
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
