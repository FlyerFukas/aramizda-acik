import { routing } from "./routing";

/**
 * Dile gore yol (KARARLAR.md 50.3, `localePrefix: "as-needed"`).
 *
 * Turkce ONEKSIZ (`/kesfet`, kok `/`), diger diller onekli (`/en/kesfet`,
 * kok `/en`). Elle `/${dil}/...` kurmak her Turkce adrese bir 308 adimi
 * ekler; site haritasi ve e-posta donus adresleri bunu kullaniyor.
 * (Bilesenlerde `@/i18n/navigation` `Link`i bunu zaten kendisi yapiyor.)
 */
export function dilliYol(dil: string, yol: string): string {
  const temiz = yol === "" ? "/" : yol;
  if (dil === routing.defaultLocale) return temiz;
  return temiz === "/" ? `/${dil}` : `/${dil}${temiz}`;
}
