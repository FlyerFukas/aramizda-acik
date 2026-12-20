"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { authIstemcisi } from "@/lib/auth/istemci";
import { misafirIsaretleriniTasi } from "@/lib/eylemler/misafir";

import { hataAnahtari } from "./KayitFormu";
import { TurnstileAlani } from "./TurnstileAlani";

/**
 * Giris formu — e-posta VEYA kullanici adi kabul ediyor.
 *
 * Tek alan tutuluyor: kullaniciya "hangisiyle kayit olmustum" diye
 * dusundurmek gereksiz bir yuk. Icinde "@" varsa e-posta sayiliyor.
 */

const sema = z.object({
  kimlik: z.string().min(1, "alanBos"),
  parola: z.string().min(1, "alanBos"),
});

type Alanlar = z.infer<typeof sema>;

/** `captchaAcik`: sunucu sayfasi `prova.ts`ten okuyup geciyor (KARARLAR.md 40). */
export function GirisFormu({ captchaAcik = true }: { captchaAcik?: boolean }) {
  const t = useTranslations("Kimlik");
  const tGez = useTranslations("Gezinme");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();

  const [captchaJetonu, setCaptchaJetonu] = useState<string | null>(null);
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null);
  /**
   * Widget'i sifirlamak icin ref yerine `key` sayaci kullaniyoruz.
   *
   * NEDEN: ref'i gonderme fonksiyonu icinde okumak React'in yeni
   * `react-hooks/refs` kuralini ihlal ediyor (render sirasinda ref okunmus
   * sayiliyor). Sayaci artirinca widget yeniden kuruluyor ve yeni jeton
   * uretiyor — `reset()` ile ayni sonuc, kurallara uygun yol.
   */
  const [captchaAnahtari, setCaptchaAnahtari] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Alanlar>({ resolver: zodResolver(sema) });

  async function gonder(alanlar: Alanlar) {
    setSunucuHatasi(null);

    const baslikOptions = captchaJetonu
      ? { headers: { "x-captcha-response": captchaJetonu } }
      : undefined;

    const epostaMi = alanlar.kimlik.includes("@");

    const { error } = epostaMi
      ? await authIstemcisi.signIn.email({
          email: alanlar.kimlik,
          password: alanlar.parola,
          fetchOptions: baslikOptions,
        })
      : await authIstemcisi.signIn.username({
          username: alanlar.kimlik,
          password: alanlar.parola,
          fetchOptions: baslikOptions,
        });

    if (error) {
      // Jeton tek kullanimlik — basarisiz denemeden sonra yenilenmeli.
      setCaptchaJetonu(null);
      setCaptchaAnahtari((n) => n + 1);
      setSunucuHatasi(hataAnahtari(error.code, error.status));
      return;
    }

    // Uyeliksiz birakilan "ben de"ler hesaba (46.5). Basarisizsa giris yine tamam.
    await misafirIsaretleriniTasi();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        <span className="text-muted-foreground mb-2 block font-mono text-xs font-medium tracking-[0.08em] uppercase">
          {tGez("girisYap")}
        </span>{" "}
        {t("girisBaslik")}
      </h1>

      <form onSubmit={handleSubmit(gonder)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="kimlik">{t("epostaVeyaKullaniciAdi")}</Label>
          <Input
            id="kimlik"
            autoComplete="username"
            spellCheck={false}
            aria-invalid={!!errors.kimlik}
            {...register("kimlik")}
          />
          {errors.kimlik ? (
            <p className="text-destructive text-sm">{tHata(errors.kimlik.message ?? "genel")}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="parola">{t("parola")}</Label>
          <Input
            id="parola"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.parola}
            {...register("parola")}
          />
          {errors.parola ? (
            <p className="text-destructive text-sm">{tHata(errors.parola.message ?? "genel")}</p>
          ) : null}
        </div>

        <TurnstileAlani key={captchaAnahtari} onJeton={setCaptchaJetonu} acik={captchaAcik} />

        {sunucuHatasi ? (
          <p role="alert" className="text-destructive text-sm">
            {tHata(sunucuHatasi)}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t("gonderiliyor") : t("girisGonder")}
        </Button>
      </form>

      {/*
        UYE OL, DUGME OLARAK (KARARLAR.md 50.2). Eskiden kucuk bir metin
        baglantisiydi; giris ile uye ol arasinda iki yonde de gorunur gecis.
      */}
      <div className="space-y-2">
        <p className="text-muted-foreground text-center text-sm">{t("hesapYokMu")}</p>
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          nativeButton={false}
          render={<Link href="/kayit" />}
        >
          {t("uyeOlDugmesi")}
        </Button>
      </div>

      <div className="text-muted-foreground space-y-2 text-sm">
        {/*
          `Kimlik.parolaUnuttum` metni aylardir ceviri dosyasindaydi ama HICBIR
          yerden baglanmiyordu: parolasini unutan kullanicinin sifirlama
          sayfasina ulasma yolu yoktu.
        */}
        <p>
          <Link href="/sifre-sifirla" className="underline underline-offset-4">
            {t("parolaUnuttum")}
          </Link>
        </p>
      </div>
    </div>
  );
}
