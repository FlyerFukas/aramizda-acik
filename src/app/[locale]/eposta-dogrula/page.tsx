import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EpostaDogrulamaFormu } from "@/bilesenler/kimlik/EpostaDogrulamaFormu";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/eposta-dogrula">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Kimlik");
  /**
   * ⚠️ `noindex` — kimlik akisi sayfasi (`sifre-sifirla` ile ayni gerekce).
   */
  return { title: t("dogrulaBaslik"), robots: { index: false, follow: false } };
}

export default async function Sayfa({ params }: PageProps<"/[locale]/eposta-dogrula">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-5 py-14 sm:py-20">
      <EpostaDogrulamaFormu />
    </main>
  );
}
