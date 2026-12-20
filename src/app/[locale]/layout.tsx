import { hasLocale, NextIntlClientProvider } from "next-intl";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans, Newsreader, Young_Serif } from "next/font/google";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { DOGRULAMA, MARKA } from "@/lib/seo";
import { siteAdresi } from "@/lib/site";

import { AltBar } from "@/bilesenler/AltBar";
import { HizOlcumu } from "@/bilesenler/HizOlcumu";
import { Kompozor } from "@/bilesenler/kompozor/Kompozor";
import { kullaniciAnonimVarsayilani } from "@/lib/sorgular/ayarlar";
import { TemaSaglayici } from "@/bilesenler/TemaSaglayici";
import { UstBar } from "@/bilesenler/UstBar";
import { Toaster } from "@/components/ui/sonner";
import { routing } from "@/i18n/routing";

import { AsilmaIzi } from "@/bilesenler/kompozor/AsilmaIzi";
import "../globals.css";

// DIKKAT: "latin-ext" olmadan Turkce ı ğ ş ü ö ç harfleri fontta bulunmaz ve
// tarayici yedek fonta duser — metin yer yer bozuk gorunur. next/font
// "latin-ext" yoksa DERLEME ANINDA patlar; sessiz dusus olmaz.

/**
 * DORT SES (KARARLAR.md 66.3) — arastirma Yon 1, hepsi Turkce glif
 * testinden gecti (referans/tasarim-arastirmasi-2026-11.md "Font dogrulamasi").
 *
 * BASLIK — Young Serif. Tek agirlik, iri ve sicak; baslikta tek basina
 * yeterli. Harfleme (D5) gelene kadar logo ve "Ben de" de bu yuzle.
 * ⚠️ Tek agirlik: globals.css `font-synthesis-weight: none` ile sahte
 * kalin kapatildi; `font-bold` bu yuzde 400 kalir.
 */
const baslikSerif = Young_Serif({
  variable: "--font-baslik",
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * OKUMA — Newsreader. Yazi govdesi (17.1: "biri yazmis"). Optik boyut
 * ekseni: 19px govdede metin kesimi, buyuk alintida baslik kesimi.
 */
const okumaSerif = Newsreader({
  variable: "--font-okuma-serif",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

/** ARAYUZ — Instrument Sans. Dugme, menu, etiket, yanit. */
const arayuzSans = Instrument_Sans({
  variable: "--font-arayuz",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/** DEFTER KAYDI — IBM Plex Mono: tarih, saat, gecici sifre. */
const esaralikliMono = IBM_Plex_Mono({
  variable: "--font-esaralikli",
  weight: ["400", "500"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * Site geneli metadata (KARARLAR.md 73).
 *
 * `metadataBase` olmadan kanonik/hreflang goreli yollari mutlak adrese
 * cevrilemiyordu. Aciklama artik dile gore: eskiden `/en` de Turkce
 * aciklamayla cikiyordu. ⚠️ Kanonik BURADA DEGIL, sayfalarda (`lib/seo.ts`).
 */
export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return {
    metadataBase: new URL(siteAdresi()),
    applicationName: MARKA,
    title: { default: MARKA, template: `%s · ${MARKA}` },
    description: t("anaAciklama"),
    openGraph: {
      siteName: MARKA,
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "website",
    },
    verification: {
      google: DOGRULAMA.google || undefined,
      yandex: DOGRULAMA.yandex || undefined,
      other: DOGRULAMA.bing ? { "msvalidate.01": DOGRULAMA.bing } : undefined,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  /**
   * Dili istek baglamina yaziyor.
   *
   * OLMAZSA SESSIZCE BOZULUR: `lang="en"` dogru gorunur ama `getTranslations`
   * varsayilan dile duser ve Ingilizce sayfada Turkce metin cikar. Hata vermez.
   */
  setRequestLocale(locale);

  /**
   * Kompozorun anonimlik baslangic degeri (KARARLAR.md 9.4 · /ayarlar).
   * Oturum yoksa sorgu HIC kosmuyor; varsayilan ACIK donuyor.
   */
  const anonimVarsayilan = await kullaniciAnonimVarsayilani();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${arayuzSans.variable} ${baslikSerif.variable} ${okumaSerif.variable} ${esaralikliMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <TemaSaglayici>
          <NextIntlClientProvider>
            {/*
              Ust bar oturumu okuyor; bu, altindaki sayfalari DINAMIK yapiyor.
              Bu urunde sorun degil — akis zaten `force-dynamic`, icerigin
              tamami canli. Statik uretilecek bir sayfa yok.
            */}
            <UstBar />
            {children}
            {/* 68: yeni paylasilan yazi baslik sayfasinda yerine asilir. */}
            <AsilmaIzi />
            {/* Yasal belgelere tek giris noktasi — A5. */}
            <AltBar locale={locale} />
            {/*
              Kompozor KATMAN olarak burada: ayri bir sayfa degil, her ekrandan
              acilabilen bir tabaka (KARARLAR.md 6.4). Acma dugmesi sayfalarda,
              katmanin kendisi burada.
            */}
            <Kompozor anonimVarsayilan={anonimVarsayilan} />
            {/* Hata ve bilgi baloncuklari — hiz siniri, baglanti hatasi vb. */}
            <Toaster position="bottom-center" />
            {/* 73.8: sayfa hizi; adres degil yalniz sayfa turu gider. */}
            <HizOlcumu />
          </NextIntlClientProvider>
        </TemaSaglayici>
      </body>
    </html>
  );
}
