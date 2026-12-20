import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

/**
 * TEK ADRES (KARARLAR.md 49) + TURKCE ONEKSIZ (KARARLAR.md 50.3).
 *
 * Site yalnizca `aramizdakalsin.app`te yasiyor ve Turkce adreslerde dil
 * oneki yok: `/kesfet`, `/baslik/...`. Ingilizce `/en/...`.
 *
 * Uc katman, hepsi Vercel'in yonlendirme katmaninda (fonksiyon calismadan):
 *
 *   1. Eski Vercel adresi → yeni adres (308, TEK ADIM). Arkadaslara
 *      dagitilan baglanti `aramizda-ivory.vercel.app/tr` dogrudan
 *      `aramizdakalsin.app/`ye gidiyor; `/tr` once yeni adrese, sonra
 *      oneksize iki adimda gitmesin.
 *   2. `/tr` ve `/tr/...` → oneksiz (308). Bugune kadar paylasilan ve
 *      arama motorunun bildigi adresler kirilmiyor.
 *   3. Oneksiz yol → `[locale]` rotasina `tr` ile YENIDEN YAZMA
 *      (`afterFiles`: statik dosyalar, `/robots.txt`, `/sitemap.xml`,
 *      `/api` onden; dinamik rotalardan once).
 *
 * ⚠️ NEDEN PROXY DEGIL: `proxy.ts`in eslesme kurali pratikte yalnizca `/`de
 * calisiyordu (HANDOFF 4.2) ve onu her sayfaya acmak her istege bir
 * calisma ekler. Proxy kaldirildi; dil `[locale]` parametresinden geliyor
 * (zaten oyleydi, `loading.tsx` notu).
 *
 * ⚠️ `/api` HICBIR KATMANDA YOK: Vercel cron'u yonlendirmeyi izlemiyor,
 * "Gunun sorusu" sessizce dururdu; `/tr/api/auth/...`a yeniden yazilan
 * auth hic calismazdi.
 *
 * ⚠️ `next-action` basligi tasiyan istek (sunucu eylemi) eski adresten
 * yonlenmez: eski adreste acik kalmis sekmede basilan "ben de" yeni adreste
 * kaynak denetimine takilip kaybolurdu.
 *
 * ⚠️ Bos `:yol*` Vercel'de sona egik cizgi ekliyor (`/tr` → `/tr/`, canlida
 * olculdu); tek segmentli yollar bu yuzden AYRI kural.
 */
const ANA_ADRES = "https://aramizdakalsin.app";
const ESKI_ALAN_ADLARI = ["aramizda-ivory.vercel.app"];

/** Ilk yol parcasi: dil oneki, `api` ve Next ic yollari DISINDA her sey. */
const SAYFA_PARCASI = "(?!(?:tr|en|api|_next|_vercel)(?:/|$))[^/]+";
/** Eski adreste: yalnizca `api` ve Next ic yollari disarida (diller dahil). */
const ESKI_PARCA = "(?!(?:api|_next|_vercel)(?:/|$))[^/]+";

const nextConfig: NextConfig = {
  images: {
    // Cloudinary gorselleri
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },

  async redirects() {
    const eskiAdres = ESKI_ALAN_ADLARI.flatMap((ad) => {
      const kosul = {
        has: [{ type: "host" as const, value: ad }],
        missing: [{ type: "header" as const, key: "next-action" }],
        permanent: true,
      };
      return [
        { source: "/", destination: `${ANA_ADRES}/`, ...kosul },
        { source: "/tr", destination: `${ANA_ADRES}/`, ...kosul },
        { source: "/tr/:yol*", destination: `${ANA_ADRES}/:yol*`, ...kosul },
        { source: `/:ilk(${ESKI_PARCA})`, destination: `${ANA_ADRES}/:ilk`, ...kosul },
        {
          source: `/:ilk(${ESKI_PARCA})/:yol*`,
          destination: `${ANA_ADRES}/:ilk/:yol*`,
          ...kosul,
        },
      ];
    });

    return [
      ...eskiAdres,
      { source: "/tr", destination: "/", permanent: true },
      { source: "/tr/:yol*", destination: "/:yol*", permanent: true },
    ];
  },

  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/", destination: "/tr" },
        { source: `/:ilk(${SAYFA_PARCASI})`, destination: "/tr/:ilk" },
        { source: `/:ilk(${SAYFA_PARCASI})/:yol*`, destination: "/tr/:ilk/:yol*" },
      ],
      fallback: [],
    };
  },
};

// Ceviri yapilandirmasini src/i18n/request.ts dosyasindan okur.
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
