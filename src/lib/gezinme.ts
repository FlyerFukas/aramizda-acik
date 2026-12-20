/**
 * Ust barda aktif sayfa (KARARLAR.md 53.1) — saf, test dogrudan cagiriyor.
 *
 * `yol` next-intl `usePathname` ciktisi: dil oneki YOK (`/kesfet`,
 * Ingilizcede de `/kesfet`). `/` yalnizca kendisinde aktif; digerleri alt
 * yollarinda da (`/kesfet/...`), ama on eki paylasan baska bir yolda degil
 * (`/kesfetler` `/kesfet` sayilmaz).
 */
export function aktifMi(yol: string, hedef: string): boolean {
  if (hedef === "/") return yol === "/";
  return yol === hedef || yol.startsWith(`${hedef}/`);
}
