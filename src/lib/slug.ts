import slugifyKutuphane from "slugify";

/** Turkce harfleri ASCII karsiligina cevirir (slugify'in tr locale'i bunlari atliyor). */
const TURKCE_HARITA: Record<string, string> = {
  ı: "i",
  İ: "i",
  ğ: "g",
  Ğ: "g",
  ü: "u",
  Ü: "u",
  ş: "s",
  Ş: "s",
  ö: "o",
  Ö: "o",
  ç: "c",
  Ç: "c",
};

// slugify varsayilan olarak sembolleri Ingilizce'ye ceviriyor ("&" -> "and").
// Turkce bir uygulama oldugu icin karsiliklarini degistiriyoruz.
slugifyKutuphane.extend({
  "&": " ve ",
  "%": " yuzde ",
  $: " dolar ",
  "€": " euro ",
  "₺": " tl ",
  "+": " arti ",
  "=": " esittir ",
  "@": " ",
  "<": " ",
  ">": " ",
  "|": " ",
});

/**
 * Baslik metnini URL parcasina cevirir.
 * "Yazılım Mühendisliği Staj İlanları" -> "yazilim-muhendisligi-staj-ilanlari"
 *
 * DIKKAT: Latin'e cevrilemeyen alfabelerde BOS dizge doner (Cince, Japonca…).
 * Rusca, Arapca, Yunanca ceviriliyor. URL uretirken dogrudan bunu kullanma —
 * `slugYolu()` kullan, o bos sonucu kimlikle kurtariyor.
 */
export function slugYap(metin: string): string {
  const asciiye = metin.replace(/[ıİğĞüÜşŞöÖçÇ]/g, (h) => TURKCE_HARITA[h] ?? h);
  return slugifyKutuphane(asciiye, {
    lower: true,
    strict: true,
    trim: true,
  });
}

/** Bir slug'in URL'de guvenle kullanilabilecek en uzun hali (karakter). */
const AZAMI_SLUG = 80;

/**
 * URL yolu uretir: "baslik-metni--k1a2b3c".
 *
 * Kimligi sona eklemenin iki sebebi var:
 *  1. Ayni isimli iki baslik cakismaz.
 *  2. Baslik sonradan duzenlenirse eski baglantilar kirilmaz — kimlikten bulunur.
 *
 * Latin'e cevrilemeyen alfabelerde slug bos kalir ve yalnizca kimlik doner;
 * boylece Cince/Japonca bir baslik da calisan bir adres alir.
 */
export function slugYolu(metin: string, kimlik: string): string {
  const slug = slugYap(metin).slice(0, AZAMI_SLUG).replace(/-+$/, "");
  return slug ? `${slug}--${kimlik}` : kimlik;
}

/** URL yolundan kimligi cikarir. "yazilim--k1a2b3c" -> "k1a2b3c" */
export function yoldanKimlik(yol: string): string {
  const ayrac = yol.lastIndexOf("--");
  return ayrac === -1 ? yol : yol.slice(ayrac + 2);
}
