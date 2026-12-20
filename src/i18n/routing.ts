import { defineRouting } from "next-intl/routing";

/**
 * Desteklenen diller. Varsayilan Turkce.
 * Yeni dil eklemek icin: buraya kodu ekle + messages/<kod>.json olustur
 * + `next.config.ts`teki `DILLER` ve yeniden yazma kurallari.
 *
 * ⚠️ TURKCE ONEKSIZ (KARARLAR.md 50.3). Eskiden `"always"`ydi: kok adres
 * `/tr`ye yonleniyordu ve her adreste `/tr` vardi. Simdi Turkce `/kesfet`,
 * Ingilizce `/en/kesfet`. Oneksiz yolu `[locale]` rotasina `next.config.ts`
 * `rewrites` bagliyor (proxy yok, fonksiyon calismadan). Eski `/tr/...`
 * adresleri 308 ile oneksize gidiyor.
 *
 * `localeDetection: false`: kok adres HER ZAMAN Turkce. Tarayicisi Ingilizce
 * olan Turk kullanici da (18-25'te yaygin) Turkce siteyi goruyor.
 */
export const routing = defineRouting({
  locales: ["tr", "en"],
  defaultLocale: "tr",
  localePrefix: "as-needed",
  localeDetection: false,
});

export type Dil = (typeof routing.locales)[number];
