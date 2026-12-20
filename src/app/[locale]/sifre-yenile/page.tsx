import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { SifreYenilemeFormu } from "@/bilesenler/kimlik/SifreYenilemeFormu";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/sifre-yenile">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Kimlik");
  /**
   * ⚠️ `noindex` — BU ADRES SIFIRLAMA JETONU TASIYOR.
   *
   * URL `?token=...` biciminde geliyor. Indekslenirse jeton arama
   * sonuclarina, oradan da referrer basliklarina ve ucuncu taraf
   * analitiklere sizabilir. Jeton bir saat gecerli ama bir saat de
   * bir hesabi ele gecirmeye yeter.
   */
  return { title: t("yeniParolaBaslik"), robots: { index: false, follow: false } };
}

/**
 * Jeton sorgu parametresinden geliyor — better-auth `/reset-password/<jeton>`
 * ucunda dogrulama yapip buraya `?token=` ya da `?error=` ile yonlendiriyor.
 *
 * Sayfa `force-dynamic`: sorgu parametresine bakiyor, onbelleklenemez.
 */
export const dynamic = "force-dynamic";

export default async function Sayfa({ params, searchParams }: PageProps<"/[locale]/sifre-yenile">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const sorgu = await searchParams;
  const ham = sorgu.token;
  // better-auth hata durumunda `?error=INVALID_TOKEN` gonderiyor; jeton yok sayiliyor.
  const jeton = typeof ham === "string" && ham.length > 0 && !sorgu.error ? ham : null;

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-5 py-14 sm:py-20">
      <SifreYenilemeFormu jeton={jeton} />
    </main>
  );
}
