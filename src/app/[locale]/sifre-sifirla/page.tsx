import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { SifreSifirlamaFormu } from "@/bilesenler/kimlik/SifreSifirlamaFormu";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/sifre-sifirla">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Kimlik");
  /**
   * ⚠️ `noindex` — kimlik akisi sayfasi.
   *
   * Arama sonucunda gorunmesinin kullaniciya faydasi yok; buraya
   * yalnizca giris ekranindaki baglantidan gelinir.
   */
  return { title: t("sifirlaBaslik"), robots: { index: false, follow: false } };
}

export default async function Sayfa({ params }: PageProps<"/[locale]/sifre-sifirla">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-5 py-14 sm:py-20">
      <SifreSifirlamaFormu />
    </main>
  );
}
