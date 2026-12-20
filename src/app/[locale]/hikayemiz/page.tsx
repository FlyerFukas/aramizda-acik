import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { acikGrafik, dilAlternatifleri } from "@/lib/seo";

/**
 * MARKA HIKAYESI (KARARLAR.md 69.10, 71) — "Burasi bir ozgecmis degil."
 *
 * Basarisizlik ozgecmisi yapisi YALNIZCA BURADA: defter ve profilde asla
 * (orada profesyonel kimlik katmani yok, brif 7). Sesi sirdan kullanicinin;
 * basari sutunu YOK, "ama sonra soyle oldu" kalibi YOK. Gerekce: basarisizlik
 * ozgecmisini ancak sonunda basarili olmus biri rahatca yazabilir elestirisi.
 *
 * Metin Furkan onayli (19 Kasim, "Hepsi onayli"). Ornek defter satirlari
 * GERCEK KISI DEGIL, "ornek" diye isaretli (42: tohum dili).
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hikayemiz">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Seo");
  // 73.3: marka aramasinin ikinci kapisi; baslikta marka adi acikca geciyor.
  return {
    title: { absolute: t("hikayemizBaslik") },
    description: t("hikayemizAciklama"),
    alternates: dilAlternatifleri(locale, "/hikayemiz"),
    openGraph: acikGrafik(locale, {
      title: t("hikayemizBaslik"),
      description: t("hikayemizAciklama"),
    }),
  };
}

export default async function HikayemizSayfasi({ params }: PageProps<"/[locale]/hikayemiz">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Hikayemiz");

  const defter = [t("defter1"), t("defter2"), t("defter3"), t("defter4")];
  const yoklar = [t("yok1"), t("yok2"), t("yok3"), t("yok4")];

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.5rem] leading-[1.05] tracking-[-0.015em] text-balance sm:text-[3rem]">
        {t("baslik")}
      </h1>
      <p className="font-okuma mt-5 max-w-[60ch] text-[1.1875rem] leading-[1.6] text-pretty">
        {t("giris")}
      </p>

      <h2 className="font-heading mt-12 text-[1.5rem]">{t("ozgecmisBaslik")}</h2>
      <p className="font-okuma mt-3 max-w-[60ch] text-[1.1875rem] leading-[1.6] text-pretty">
        {t("ozgecmis1")}
      </p>
      <p className="font-okuma mt-3 max-w-[60ch] text-[1.1875rem] leading-[1.6] text-pretty">
        {t("ozgecmis2")}
      </p>

      {/* Ornek defter: mono, tarihli satirlar (69.4 ile ayni ses). */}
      <figure className="border-foreground/15 mt-8 border-y py-5">
        <figcaption className="text-muted-foreground text-xs">{t("ornekEtiketi")}</figcaption>
        <ul className="mt-3 space-y-2 font-mono text-[0.875rem] tabular-nums">
          {defter.map((satir) => (
            <li key={satir}>{satir}</li>
          ))}
        </ul>
      </figure>
      <p className="font-okuma mt-6 max-w-[60ch] text-[1.1875rem] leading-[1.6] text-pretty">
        {t("ama")}
      </p>

      <h2 className="font-heading mt-12 text-[1.5rem]">{t("yokBaslik")}</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[1.0625rem]">
        {yoklar.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>

      <p className="font-heading mt-14 text-[1.75rem] leading-tight text-balance">{t("kapanis")}</p>
      <Link
        href="/"
        className="text-baglanti mt-4 inline-block text-base underline underline-offset-4"
      >
        {t("baglanti")}
      </Link>
    </main>
  );
}
