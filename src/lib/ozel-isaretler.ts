/**
 * KISIYE OZEL ISARETLER (KARARLAR.md 47.2) — kullanici adina gore.
 *
 * Furkan'in elle verdigi, kisiye ozel kucuk isaretler. Yalnizca ADIN yaninda
 * cizilir; anonim yazida ad olmadigi icin hic gorunmez. Kullanici adi
 * degistirilemedigi (44.2) icin anahtar olarak guvenli.
 *
 * Saf modul: hem sunucu hem istemci bilesenleri okuyabiliyor.
 */
export const OZEL_ISARETLER: Readonly<Record<string, { emoji: string; etiket: string }>> = {
  ornekhesap: { emoji: "🌊", etiket: "dalga" },
};

export function ozelIsaret(kullaniciAdi: string | null | undefined) {
  return kullaniciAdi ? (OZEL_ISARETLER[kullaniciAdi.toLowerCase()] ?? null) : null;
}
