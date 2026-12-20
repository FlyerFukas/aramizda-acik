import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { KayitFormu } from "@/bilesenler/kimlik/KayitFormu";
import { captchaAcikMi } from "@/lib/auth/prova";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/kayit">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Kimlik");
  /**
   * ⚠️ `noindex` — `giris` ile ayni gerekce (5.1: kayit duvari yok).
   */
  return { title: t("kayitBaslik"), robots: { index: false, follow: false } };
}

export default async function KayitSayfasi({ params }: PageProps<"/[locale]/kayit">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-5 py-14 sm:py-20">
      {/*
        Prova anahtari SUNUCUDA okunup prop olarak geciyor (KARARLAR.md
        40): `NEXT_PUBLIC_` olsaydi derleme anina gomulurdu.
      */}
      <KayitFormu captchaAcik={captchaAcikMi()} />
    </main>
  );
}
