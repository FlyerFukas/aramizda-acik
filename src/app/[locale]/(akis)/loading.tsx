"use client";

import { useTranslations } from "next-intl";

/**
 * Bekleme ekrani — iskelet.
 *
 * DONEN CARK DEGIL ISKELET: cark "bir sey oluyor" der, iskelet "su gelecek"
 * der. Gelecek seyin BICIMINI gostermek algilanan bekleme suresini kisaltiyor
 * ve sayfa yerlestiginde zipllama (layout shift) olmuyor.
 *
 * `motion-safe:` oneki sart — Tailwind'in `animate-pulse`i kendiliginden
 * `prefers-reduced-motion` dinlemiyor. Hareket hassasiyeti olan kullanicida
 * nabiz efekti bas donmesi yapabiliyor.
 *
 * ⚠️ NEDEN `(akis)` ROTA GRUBUNDA, `[locale]` KOKUNDE DEGIL (18 Eylul):
 *
 * `loading.tsx` bulundugu segmenti VE ALTINDAKI HER SEYI Suspense'e sariyor.
 * Kokte durdugu surece Next kabugu erkenden akitiyordu ve o noktadan sonra
 * HTTP durum kodu DEGISTIRILEMIYOR: `notFound()` cagiran her sayfa govdede
 * 404 ekranini gosterip HTTP 200 donuyordu. Arama motoru olmayan basliklari
 * gecerli sayfa olarak indeksler.
 *
 * Iki e2e testi ("gecersiz baslik adresi 404 veriyor", "bozuk slug 404
 * veriyor") tam bu yuzden dusuyordu.
 *
 * Ayrica iskelet ZATEN akisa ozel: kanit cumlesi, iki dugme, baslik listesi.
 * Ayarlar ya da yasal metin sayfasinda akis iskeleti gostermek dogru degildi.
 *
 * ⚠️ NEDEN ISTEMCI BILESENI — CEVIRIYI SUNUCUDAN ALMA (18 Eylul):
 *
 * Bu dosya once sunucu bilesenidir ve `setRequestLocale(routing.defaultLocale)`
 * cagiriyordu. `setRequestLocale` bir OKUMA DEGIL YAZMA: istegin dilini
 * ayarliyor. Bu kurulumda dili baska hicbir sey belirlemiyor — proxy yok
 * (KARARLAR.md 50.3; varken de `x-next-intl-locale` birakmiyordu, olculdu)
 * — yani dil NE YAZILIRSA ODUR.
 *
 * Next, akisa erken baslamak icin bekleme kabugunu layout'un `await params`i
 * cozulmeden ONCE render ediyor. Sonuc: /en istegi iskelet yuzunden Turkce'ye
 * donuyor, ardindan cozulen layout ve sayfa da Turkce cikiyordu. `lang="en"`
 * dogru gorunmeye devam ettigi icin hata SESSIZDI.
 *
 * `setRequestLocale`i silmek yetmedi: `getTranslations` da yapilandirmayi
 * O ANDA cozup istek boyunca onbellege aliyor; dil yine varsayilana dusuyordu.
 * Cozum, ceviriyi sunucudan hic istememek. `useTranslations` layout'taki
 * `NextIntlClientProvider`dan okuyor — dogru dil, sunucu onbellegine dokunmadan.
 *
 * ⚠️ Buraya `getTranslations`, `getLocale` ya da `setRequestLocale` EKLEME.
 * Regresyon testi: `tests/e2e/akis.spec.ts` "ingilizce sayfada metinler
 * gercekten ingilizce".
 */
export default function BeklemeEkrani() {
  const t = useTranslations("Hata");

  return (
    <main
      className="mx-auto min-h-svh w-full max-w-2xl flex-1 px-5 py-14 sm:py-20"
      // Ekran okuyucuya durum bildiriliyor; gorsel iskelet `aria-hidden`.
      role="status"
      aria-label={t("yukleniyorEtiket")}
    >
      <div className="space-y-6 motion-safe:animate-pulse" aria-hidden="true">
        {/* Kanit cumlesi yeri */}
        <div className="space-y-2">
          <div className="bg-muted h-8 w-3/4 rounded-md" />
          <div className="bg-muted h-8 w-1/2 rounded-md" />
        </div>

        {/* Dugme sirasi */}
        <div className="flex gap-3">
          <div className="bg-muted h-11 w-24 rounded-md" />
          <div className="bg-muted h-11 w-36 rounded-md" />
        </div>

        {/* Baslik listesi */}
        <div className="space-y-5 pt-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="bg-muted h-5 w-2/3 rounded" />
              <div className="bg-muted h-4 w-1/3 rounded" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
