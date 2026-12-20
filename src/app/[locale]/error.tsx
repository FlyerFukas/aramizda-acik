"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * Rota hatasi ekrani.
 *
 * ⚠️ BU EKRANIN TONU URUNUN TONU — teknik degil.
 * Bu uygulamaya gelen kisi cogu zaman kirilgan bir anda ve az once hayatinin
 * en utandigi seyini yazmis olabilir. Ham Next.js hata ekrani ya da "Bir
 * seyler ters gitti" gormek, o an "yazdiklarim gitti mi?" korkusunu tetikler.
 *
 * Bu yuzden metin uc sey soyluyor, bu sirayla:
 *   1. NE OLDU        "Bu sayfa acilmadi."
 *   2. KIMIN SUCU     "Sorun bizim tarafimizda, sende degil."  <- suclama yok
 *   3. VERI GUVENDE   "Yazdiklarin yerinde duruyor."           <- asil onemli olan
 *
 * Ucuncu cumle bu urunde en degerli olani: gonderi zaten veritabaninda,
 * kullanicinin bunu bilmesi gerekiyor.
 */
export default function HataEkrani({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Hata");

  useEffect(() => {
    /**
     * KVKK: hata nesnesi kullanici icerigi ya da e-posta tasiyabiliyor.
     * Uretimde yalnizca Next.js'in urettigi `digest` (sunucu gunlugundeki
     * kaydin anahtari) ve hata TURU loglaniyor — icerik degil.
     */
    console.error(
      "[rota hatasi]",
      process.env.NODE_ENV === "production" ? (error.digest ?? error.name) : error,
    );
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-20 sm:py-28">
      {/*
        `role="alert"` YOK — bu bir kesinti bildirimi degil, sayfanin kendisi.
        Ekran okuyucu zaten yeni sayfayi okuyor; alert rolu ust uste okuma
        yapar. Basligin `h1` olmasi yeterli semantik.
      */}
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>
      <p className="text-muted-foreground mt-3 leading-relaxed text-pretty">{t("aciklama")}</p>

      <div className="mt-7 flex flex-wrap gap-2">
        <Button type="button" onClick={reset}>
          {t("tekrarDene")}
        </Button>
        <Button variant="ghost" nativeButton={false} render={<Link href="/" />}>
          {t("anaEkran")}
        </Button>
      </div>
    </main>
  );
}
