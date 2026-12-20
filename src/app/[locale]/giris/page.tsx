import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { GirisFormu } from "@/bilesenler/kimlik/GirisFormu";
import { captchaAcikMi } from "@/lib/auth/prova";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/giris">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Kimlik");
  /**
   * ⚠️ `noindex` — giris formunun arama sonucunda isi yok.
   *
   * Ayrica 5.1: bu urun ziyaretciyi kayit duvariyla karsilamiyor.
   * Arama motorunun urunu 'giris yap' sayfasiyla temsil etmesi, tam
   * da kurmadigimiz duvari disaridan kurmak olurdu.
   */
  return { title: t("girisBaslik"), robots: { index: false, follow: false } };
}

export default async function GirisSayfasi({ params }: PageProps<"/[locale]/giris">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-5 py-14 sm:py-20">
      <GirisFormu captchaAcik={captchaAcikMi()} />
    </main>
  );
}
