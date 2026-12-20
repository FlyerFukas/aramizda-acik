import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { YASAL_SLUGLAR, type YasalSlug, yasalBelge } from "@/icerik/yasal";
import { acikGrafik, dilAlternatifleri, MARKA } from "@/lib/seo";

/**
 * Yasal belgeler — A5.
 *
 * Tek dinamik rota, dort belge: /yasal/aydinlatma · gizlilik · kosullar · cerez
 *
 * STATIK URETILIYOR (`generateStaticParams`): icerik veritabanina degil bir
 * module bagli. Uygulamanin geri kalani `force-dynamic`; burasi degil, cunku
 * bu sayfalar herkese ayni ve oturum okumuyor.
 */
/**
 * ⚠️ BURAYA `dynamicParams = false` EKLEME — bir kez eklenip geri alindi.
 *
 * Amac dogruydu (bilinmeyen slug gercek 404 donsun) ama bedeli agirdi:
 * eslesmeyen parametre rota katmaninda reddedilince Next KENDI ciplak 404
 * sayfasini basiyor — bizim `not-found.tsx`imiz degil. O sayfa her dilde
 * Ingilizce ve tasarimsiz.
 *
 * Asil sorun zaten baskaydi: `loading.tsx` kokte durdugu icin kabuk erken
 * akiyor ve `notFound()` durum kodunu degistiremiyordu. Iskelet `(akis)`
 * grubuna tasininca bu yol Suspense'siz kaldi, `notFound()` yeniden
 * HTTP 404 donuyor. Olcum: `tests/e2e/yasal.spec.ts`.
 */

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => YASAL_SLUGLAR.map((belge) => ({ locale, belge })));
}

function slugMu(deger: string): deger is YasalSlug {
  return (YASAL_SLUGLAR as readonly string[]).includes(deger);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/yasal/[belge]">): Promise<Metadata> {
  const { locale, belge } = await params;
  setRequestLocale(locale);
  if (!slugMu(belge)) return {};
  const b = yasalBelge(locale, belge);
  return {
    title: b.baslik,
    description: b.ozet,
    alternates: dilAlternatifleri(locale, `/yasal/${belge}`),
    openGraph: acikGrafik(locale, { title: `${b.baslik} · ${MARKA}`, description: b.ozet }),
  };
}

export default async function YasalSayfa({ params }: PageProps<"/[locale]/yasal/[belge]">) {
  const { locale, belge } = await params;
  setRequestLocale(locale);

  if (!slugMu(belge)) notFound();
  const b = yasalBelge(locale, belge);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {b.baslik}
      </h1>
      <p className="text-muted-foreground mt-2 text-pretty">{b.ozet}</p>
      <p className="text-muted-foreground mt-1 text-sm">{b.guncelleme}</p>

      {/*
        UZUN METIN YUZEYI -> `font-okuma` (KARARLAR.md 17.1).
        Serif yalnizca "biri yazmis" diyen metinlerde kullaniliyor; yasal
        metin de okunmak icin var, arayuz degil. `max-w-[62ch]` olcu satiri
        HikayeKarti ile ayni gerekceyle: uzun satirda goz satir basini
        kaybediyor.
      */}
      <div className="font-okuma mt-10 max-w-[62ch] space-y-9 text-[1.0625rem] leading-[1.7]">
        {b.bolumler.map((bolum) => (
          <section key={bolum.baslik} className="space-y-3">
            {/* Basliklar arayuz -> sans. Govde okuma -> serif. */}
            <h2 className="font-sans text-base font-semibold tracking-tight">{bolum.baslik}</h2>

            {bolum.paragraflar?.map((p) => (
              <p key={p.slice(0, 40)} className="text-pretty">
                {p}
              </p>
            ))}

            {bolum.maddeler ? (
              <ul className="list-disc space-y-1.5 pl-5">
                {bolum.maddeler.map((m) => (
                  <li key={m.slice(0, 40)} className="text-pretty">
                    {m}
                  </li>
                ))}
              </ul>
            ) : null}

            {/*
              VURGU KUTUSU — okunmasi zorunlu olan sey.
              Ozellikle "anonim paylasim ne demek DEGIL" maddesi: kullanici
              bunu yanlis anlarsa, anlatmayacagi bir seyi anlatir.
            */}
            {bolum.vurgu ? (
              <p className="border-primary/40 bg-muted/50 rounded-r-lg border-l-2 px-4 py-3 text-pretty">
                {bolum.vurgu}
              </p>
            ) : null}
          </section>
        ))}
      </div>

      <nav className="border-border/60 mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t pt-6 text-sm">
        {YASAL_SLUGLAR.filter((s) => s !== belge).map((s) => (
          <Link
            key={s}
            href={`/yasal/${s}`}
            className="text-muted-foreground hover:text-foreground underline underline-offset-4"
          >
            {yasalBelge(locale, s).baslik}
          </Link>
        ))}
      </nav>
    </main>
  );
}
