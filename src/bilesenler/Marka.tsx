/**
 * Marka isareti — "tek kabuk" (KARARLAR.md 78; eskisi 39.1 "ortak nokta").
 *
 * Tacli bir nar kabugu ve icinde yedi tane. Osmanli'da nar dunyayi, taneleri
 * insanlari, aradaki zarlar insanlarin farkliliklarini simgeler (Odabasi
 * 2023); Turk susleme sanatinda bereket ve birlik (Caglitutuncigil 2013).
 * Urunun mekanizmasi bu: "Bunu yasayan 7 kisi" tek kabuktaki yedi tane.
 * Herkes kendi tanesinde yalniz saniyor, aslinda ayni kabuktalar.
 *
 * Bicim Kavas Afacan (2024) uslup kurallariyla kuruldu: iki yanli simetri,
 * aynı boyda duzenli taneler, kesitten geometrik sablon. Tac isaretin altida
 * biri; kuculurse elma ya da sus topu okunur.
 *
 * Tek yol, `nonzero` dolgu: dis cember saat yonunde, ic cember ters yonde
 * (halka), taneler yine saat yonunde (dolu).
 *
 * ⚠️ `currentColor` — isaretin kendi rengi YOK. Ust barda metinle ayni rengi
 * aliyor; acik/gece temanin ikisinde de kontrast hesabini bozmuyor.
 *
 * Ayni geometri su dosyalarda da var — degistirirsen HEPSINI degistir:
 *   `src/app/icon.svg` (sekme) · `src/app/apple-icon.png` + `favicon.ico` +
 *   `marka/uygulama-ikonu-1024.png` (`scripts/marka-simgeleri.ts` uretir) ·
 *   `marka/isaret.svg` · `marka/logo-yatay.svg` · `scripts/pazarlama_gorselleri.py`
 */
export const MARKA_YOLLARI = [
  "M4.4 18.8A11.6 11.6 0 1 1 27.6 18.8A11.6 11.6 0 1 1 4.4 18.8ZM7 18.8A9 9 0 1 0 25 18.8A9 9 0 1 0 7 18.8ZM13.42 9.6L13.16 6.4L10.84 2.7L14.28 4.7L16 2.2L17.72 4.7L21.16 2.7L18.84 6.4L18.58 9.6ZM10.95 13.5A2.05 2.05 0 1 1 15.05 13.5A2.05 2.05 0 1 1 10.95 13.5ZM16.95 13.5A2.05 2.05 0 1 1 21.05 13.5A2.05 2.05 0 1 1 16.95 13.5ZM7.95 18.8A2.05 2.05 0 1 1 12.05 18.8A2.05 2.05 0 1 1 7.95 18.8ZM13.95 18.8A2.05 2.05 0 1 1 18.05 18.8A2.05 2.05 0 1 1 13.95 18.8ZM19.95 18.8A2.05 2.05 0 1 1 24.05 18.8A2.05 2.05 0 1 1 19.95 18.8ZM10.95 24.1A2.05 2.05 0 1 1 15.05 24.1A2.05 2.05 0 1 1 10.95 24.1ZM16.95 24.1A2.05 2.05 0 1 1 21.05 24.1A2.05 2.05 0 1 1 16.95 24.1Z",
] as const;

export function Marka({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
      {MARKA_YOLLARI.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
