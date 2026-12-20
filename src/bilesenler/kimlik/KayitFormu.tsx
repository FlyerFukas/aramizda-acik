"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { CheckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { yapayEposta } from "@/lib/auth/epostasiz";
import { authIstemcisi } from "@/lib/auth/istemci";
import { misafirIsaretleriniTasi } from "@/lib/eylemler/misafir";

import { TurnstileAlani } from "./TurnstileAlani";

/**
 * Kayit formu.
 *
 * ALAN SAYISI BILINCLI OLARAK UC (KANCA-DONGUSU.md 4.2 — B=MAT):
 * Kullanicinin en kit kaynagi "sosyal sapkinlik"; her ek alan eylem cizgisini
 * yukseltiyor. Kullanici adi yine de soruluyor cunku giris yontemlerinden biri
 * ve gorunur kimligin tek parcasi.
 *
 * ANONIMLIK GUVENCESI FORMDA: Kullanicinin ilk sorusu "adim gorunecek mi".
 * Cevabi kayit olmadan once veriyoruz — bu urunde en buyuk giris engeli bu.
 *
 * ⚠️ GERCEK AD VE SOYAD HICBIR ZAMAN SORULMAZ (KARARLAR.md 35.1).
 * better-auth `name` alanini zorunlu tutuyor; oraya KULLANICI ADI yaziliyor.
 * Bu kural `tests/birim/kayit-anonimlik.test.ts` ile kilitli.
 *
 * ⚠️ E-POSTA ISTEGE BAGLI (KARARLAR.md 35 · 44.1). Bos birakilirsa teslim
 * edilemez bir yapay adres uretiliyor. Iki yolda da kisi DOGRUDAN giris
 * yapmis oluyor; e-posta yazan da dogrulama beklemiyor. Bedeli formda
 * acikca yaziyor: e-postasiz hesabin parolasi unutulursa kurtarilamaz.
 */

// Hata metinleri anahtar olarak tutuluyor; cevirisi render sirasinda yapiliyor.
const sema = z.object({
  kullaniciAdi: z
    .string()
    .min(3, "kullaniciAdiKisa")
    .max(24, "kullaniciAdiKisa")
    .regex(/^[a-zA-Z0-9_.]+$/, "kullaniciAdiGecersiz"),
  /**
   * ISTEGE BAGLI: bos dize ya da gecerli bir adres. Bosluk tek basina
   * "bos" sayiliyor — yanlislikla bir bosluk birakan kisi e-postasiz yola
   * dusmesin diye degil, hata almasin diye.
   */
  eposta: z.union([z.literal(""), z.string().trim().email("epostaGecersiz")]),
  parola: z.string().min(10, "parolaKisa"),
});

type Alanlar = z.infer<typeof sema>;

type AdDurumu = "bosta" | "alinmis" | "ayrilmis";

export function KayitFormu({
  captchaAcik = true,
}: {
  /** Sunucu sayfasi `prova.ts`ten okuyup geciyor (KARARLAR.md 40). */
  captchaAcik?: boolean;
}) {
  const t = useTranslations("Kimlik");
  const tGez = useTranslations("Gezinme");
  const tHata = useTranslations("KimlikHata");

  const [captchaJetonu, setCaptchaJetonu] = useState<string | null>(null);
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null);
  /**
   * AD MUSAIT MI (KARARLAR.md 44.2) — yazarken, gonderi beklenmeden.
   * "Her takma ad bir kisiye": kisi adin alinmis oldugunu formu gonderip
   * hata aldiginda degil, yazarken gormeli.
   */
  const [adSonucu, setAdSonucu] = useState<{ ad: string; durum: AdDurumu } | null>(null);
  /**
   * Widget'i sifirlamak icin ref yerine `key` sayaci kullaniyoruz.
   *
   * NEDEN: ref'i gonderme fonksiyonu icinde okumak React'in yeni
   * `react-hooks/refs` kuralini ihlal ediyor (render sirasinda ref okunmus
   * sayiliyor). Sayaci artirinca widget yeniden kuruluyor ve yeni jeton
   * uretiyor — `reset()` ile ayni sonuc, kurallara uygun yol.
   */
  const [captchaAnahtari, setCaptchaAnahtari] = useState(0);
  /**
   * E-POSTA ONAY KUTUSU (KARARLAR.md 45.7). Varsayilan KAPALI: kayit
   * kullanici adi + parola. Isteyen isaretleyip e-posta ekliyor.
   * Kapatilinca yazilan adres SILINIYOR; gizli bir alanda kalan adres,
   * kisinin "e-postasiz" sandigi hesaba sessizce baglanirdi.
   */
  const [epostaIle, setEpostaIle] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Alanlar>({
    resolver: zodResolver(sema),
    defaultValues: { eposta: "" },
  });

  const yazilanAd = (useWatch({ control, name: "kullaniciAdi" }) ?? "").trim();
  useEffect(() => {
    if (!sema.shape.kullaniciAdi.safeParse(yazilanAd).success) return;
    let iptal = false;
    // 450 ms: her tus vurusunda degil, yazma durunca sor.
    const zamanlayici = setTimeout(async () => {
      const { data, error } = await authIstemcisi.isUsernameAvailable({ username: yazilanAd });
      if (iptal) return;
      // 422 = bicim gecti ama ad ayrilmis (`kullanici-adi.ts`). Ag hatasi: sessiz.
      if (error) {
        if (error.status === 422) setAdSonucu({ ad: yazilanAd, durum: "ayrilmis" });
        return;
      }
      setAdSonucu({ ad: yazilanAd, durum: data?.available ? "bosta" : "alinmis" });
    }, 450);
    return () => {
      iptal = true;
      clearTimeout(zamanlayici);
    };
  }, [yazilanAd]);
  // Sonuc yalnizca SORULAN ad hala yaziliyken gecerli; ad degisince kendiliginden duser.
  const adDurumu = adSonucu?.ad === yazilanAd ? adSonucu.durum : null;

  async function gonder(alanlar: Alanlar) {
    setSunucuHatasi(null);

    // Kutuyu isaretleyip bos birakan kisi e-posta vermek istedi: sessizce
    // e-postasiz hesap acmak yerine alani isaretle.
    if (epostaIle && alanlar.eposta.trim() === "") {
      setError("eposta", { message: "epostaGecersiz" });
      return;
    }

    const epostasiz = alanlar.eposta.trim() === "";

    const { error } = await authIstemcisi.signUp.email({
      /*
        E-POSTASIZ YOL: teslim edilemez yapay adres (`.invalid`). Sunucudaki
        kanca bu hesabi dogrulanmis sayiyor; dogrulama e-postasi merkezde
        engelleniyor. Captcha AYNEN calisiyor — ayni uca gidiyoruz.
      */
      email: epostasiz ? yapayEposta() : alanlar.eposta.trim(),
      password: alanlar.parola,
      username: alanlar.kullaniciAdi,
      name: alanlar.kullaniciAdi,
      fetchOptions: captchaJetonu
        ? { headers: { "x-captcha-response": captchaJetonu } }
        : undefined,
    });

    if (error) {
      // Jeton tek kullanimlik — basarisiz denemeden sonra yenilenmeli.
      setCaptchaJetonu(null);
      setCaptchaAnahtari((n) => n + 1);
      setSunucuHatasi(hataAnahtari(error.code, error.status));
      return;
    }

    /*
      DOGRUDAN GIRIS — e-posta yazan icin de (KARARLAR.md 44.1). E-posta
      hicbir seyi kilitlemiyor; dogrulama beklemesi yok.

      `/sign-in/username` captcha arkasinda degil, ikinci bir jeton
      gerekmiyor. Kayit captcha'dan gecti; bu ayni kisinin hemen ardindan
      kendi yeni hesabina girmesi. Kompozorde yarim kalmis bir taslak
      varsa tarayicida duruyor, ana ekranda kaldigi yerden acilir.
    */
    const giris = await authIstemcisi.signIn.username({
      username: alanlar.kullaniciAdi,
      password: alanlar.parola,
    });
    if (giris.error) {
      setSunucuHatasi(hataAnahtari(giris.error.code, giris.error.status));
      return;
    }
    // Uyeliksiz birakilan "ben de"ler yeni hesaba (46.5).
    await misafirIsaretleriniTasi();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/*
        ZATEN UYE OLANA GIRIS, EN USTTE (KARARLAR.md 50.2). Ust bardaki ve
        yazma dugmesi ustundeki "Uye ol" buraya getiriyor; adres degisince
        yeniden giris yapmasi gereken mevcut uye de oradan geliyor. Uzun
        formun dibindeki kucuk baglanti telefonda gorunmuyordu.
      */}
      {/*
        79.3 (S05): "Giris yap" giris sayfasinda gonderme dugmesi; burada ayni
        sozcuk baska bir is (sayfa degistirme) yapiyordu. Soru cumlesi dugmenin
        icine girdi: "Hesabin varsa giris yap".
      */}
      <div className="border-border/70 bg-muted/40 flex items-center gap-3 rounded-xl border px-4 py-3">
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/giris" />}>
          {t("girisBaglantisi")}
        </Button>
      </div>

      <div className="space-y-2">
        <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
          <span className="text-muted-foreground mb-2 block font-mono text-xs font-medium tracking-[0.08em] uppercase">
            {tGez("uyeOl")}
          </span>{" "}
          {t("kayitBaslik")}
        </h1>
        {/* Anonimlik guvencesi — kayit oncesi en buyuk endise bu. */}
        <p className="text-muted-foreground leading-relaxed">{t("kayitAciklama")}</p>
      </div>

      <form onSubmit={handleSubmit(gonder)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="kullaniciAdi">{t("kullaniciAdi")}</Label>
          <Input
            id="kullaniciAdi"
            autoComplete="username"
            spellCheck={false}
            aria-invalid={!!errors.kullaniciAdi}
            aria-describedby="kullaniciAdi-ipucu"
            {...register("kullaniciAdi")}
          />
          {/* `aria-live`: ekran okuyucu "alinmis"i yazarken duysun, gondermeden once. */}
          <p id="kullaniciAdi-ipucu" aria-live="polite" className="text-muted-foreground text-sm">
            {errors.kullaniciAdi ? (
              <span className="text-destructive">
                {tHata(errors.kullaniciAdi.message ?? "genel")}
              </span>
            ) : adDurumu === "alinmis" ? (
              <span className="text-destructive">{t("adAlinmis")}</span>
            ) : adDurumu === "ayrilmis" ? (
              <span className="text-destructive">{t("adAyrilmis")}</span>
            ) : adDurumu === "bosta" ? (
              <span className="text-primary inline-flex items-center gap-1 font-medium">
                <CheckIcon aria-hidden className="size-4" />
                {t("adBosta")}
              </span>
            ) : (
              t("kullaniciAdiIpucu")
            )}
          </p>
        </div>

        <div className="space-y-2">
          {/* 79.2: kutu 16 px kaliyor, basilan alan 44 px (satir + kutunun ::after'i). */}
          <div className="flex min-h-11 items-center gap-2.5">
            <Checkbox
              id="eposta-ile"
              className="after:-inset-3.5"
              checked={epostaIle}
              aria-controls="eposta-alani"
              onCheckedChange={(deger) => {
                const acik = deger === true;
                setEpostaIle(acik);
                if (!acik) setValue("eposta", "", { shouldValidate: true });
              }}
            />
            <Label htmlFor="eposta-ile" className="flex-1 cursor-pointer py-3 font-medium">
              {t("epostaIleUyeOl")}
            </Label>
          </div>
          {epostaIle ? (
            <div id="eposta-alani" className="space-y-1.5">
              <Label htmlFor="eposta" className="sr-only">
                {t("eposta")}
              </Label>
              <Input
                id="eposta"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                placeholder={t("epostaYerTutucu")}
                aria-invalid={!!errors.eposta}
                aria-describedby="eposta-ipucu"
                {...register("eposta")}
              />
            </div>
          ) : null}
          {/*
            ⚠️ BEDEL KAYITTAN ONCE SOYLENIYOR, SONRA DEGIL.

            E-postasiz hesabin parolasi unutulursa kurtarilamaz. Bunu kisi
            parolasini unuttugu gun ogrenirse urun ona yalan soylemis olur.
            Iki taraf da tek cumlede: kazanc (kimlikle bag yok) ve bedel.
          */}
          <p id="eposta-ipucu" className="text-muted-foreground text-sm">
            {errors.eposta ? (
              <span className="text-destructive">{tHata(errors.eposta.message ?? "genel")}</span>
            ) : (
              t("epostaIpucu")
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="parola">{t("parola")}</Label>
          <Input
            id="parola"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.parola}
            aria-describedby="parola-ipucu"
            {...register("parola")}
          />
          <p id="parola-ipucu" className="text-muted-foreground text-sm">
            {errors.parola ? (
              <span className="text-destructive">{tHata(errors.parola.message ?? "genel")}</span>
            ) : (
              t("parolaIpucu")
            )}
          </p>
        </div>

        <TurnstileAlani key={captchaAnahtari} onJeton={setCaptchaJetonu} acik={captchaAcik} />

        {sunucuHatasi ? (
          <p role="alert" className="text-destructive text-sm">
            {tHata(sunucuHatasi)}
          </p>
        ) : null}

        {/* Dugme istek bitene kadar acik kalir, sirasinda metni degisir. */}
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t("gonderiliyor") : t("kayitGonder")}
        </Button>
      </form>
    </div>
  );
}

/**
 * better-auth hata kodunu ceviri anahtarina esler.
 *
 * Kodlar kutuphaneden dogrudan cikarildi (`better-auth/dist` icinde
 * tarandi) — tahminle yazilirsa kullaniciya "Bir seyler ters gitti"
 * gosterilir ve gercek sebep kaybolur. 12 Eylul'de tam bu oldu:
 * `INVALID_USERNAME_OR_PASSWORD` eslemede yoktu.
 *
 * GUVENLIK: "kullanici yok" ile "parola yanlis" AYNI mesaja esleniyor.
 * Ayirmak kullanici numaralandirma saldirisina kapi acar — hangi
 * e-postalarin kayitli oldugu tek tek ogrenilebilir.
 */
export function hataAnahtari(kod: string | undefined, durum: number | undefined): string {
  switch (kod) {
    // Kayit
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "epostaKullanimda";
    case "USERNAME_IS_ALREADY_TAKEN":
      return "kullaniciAdiKullanimda";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
      return "kullaniciAdiKisa";
    // Bicim istemcide denetleniyor; sunucudan gelen INVALID_USERNAME pratikte
    // ayrilmis ad demek (`kullanici-adi.ts`, KARARLAR.md 44.2).
    case "INVALID_USERNAME":
    case "INVALID_DISPLAY_USERNAME":
      return "kullaniciAdiAyrilmis";
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return "parolaKisa";
    case "INVALID_EMAIL":
    case "INVALID_EMAIL_FORMAT":
      return "epostaGecersiz";

    // Giris — hepsi ayni mesaja gidiyor (bkz. GUVENLIK notu)
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_USERNAME_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "USER_EMAIL_NOT_FOUND":
    case "EMAIL_NOT_FOUND":
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "gecersizKimlik";

    case "EMAIL_NOT_VERIFIED":
      return "dogrulanmamis";

    // Yonetici yasakladi (KARARLAR.md 59). Genel hata gostermek kisiyi
    // sonsuz "tekrar dene" dongusune sokardi.
    case "BANNED_USER":
      return "hesapAskida";

    // Turnstile
    case "VERIFICATION_FAILED":
    case "MISSING_RESPONSE":
      return "captcha";

    default:
      if (durum === 429) return "cokFazlaDeneme";
      return "genel";
  }
}
