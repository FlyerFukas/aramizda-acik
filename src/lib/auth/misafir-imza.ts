import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * MISAFIR CEREZI IMZASI (KARARLAR.md 46.5) — saf, `server-only` YOK.
 *
 * Yalnizca `misafir.ts` (sunucu) kullaniyor; ayri dosya, imza kurallari
 * birim testinde veritabani ve Next baglami olmadan sinanabilsin diye.
 * Gizli anahtar hicbir zaman istemciye gitmiyor: bu modul bir istemci
 * bileseninden import edilmiyor.
 *
 * Bicim: `<kimlik>.<hmac>`. `misafir_` oneki olmayan kimlik (bir uye, resmi
 * hesap) imzali olsa bile REDDEDILIYOR.
 */
export const MISAFIR_ONEKI = "misafir_";

function imza(kimlik: string): string {
  const gizli = process.env.BETTER_AUTH_SECRET;
  if (!gizli) throw new Error("BETTER_AUTH_SECRET tanimli degil");
  return createHmac("sha256", gizli).update(`misafir:${kimlik}`).digest("base64url");
}

/** Cerezi dogrular; gecersizse `null`. SAF: test edilebilir. */
export function misafirCereziniCoz(deger: string | undefined): string | null {
  if (!deger) return null;
  const nokta = deger.lastIndexOf(".");
  if (nokta < 1) return null;
  const kimlik = deger.slice(0, nokta);
  const verilen = Buffer.from(deger.slice(nokta + 1));
  if (!kimlik.startsWith(MISAFIR_ONEKI)) return null;
  const beklenen = Buffer.from(imza(kimlik));
  if (verilen.length !== beklenen.length || !timingSafeEqual(verilen, beklenen)) return null;
  return kimlik;
}

export function misafirCerezDegeri(kimlik: string): string {
  return `${kimlik}.${imza(kimlik)}`;
}
