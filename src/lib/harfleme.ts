/**
 * HARFLEME YUVASI (KARARLAR.md 69.7, brif D5).
 *
 * Logo yazisi ("aramizda kalsin") ve "Ben de" elle harflenecek; is tanimi
 * `referans/harfleme-is-tanimi.docx`. Harfleme gelene kadar ikisi de Young
 * Serif ile metin olarak duruyor (asagidaki degerler `null`).
 *
 * HARFLEME GELINCE:
 *   1. Tek renk SVG'leri `public/harfleme/` altina koy (yollar metne cevrilmis,
 *      viewBox siki kirpilmis).
 *   2. Asagida `yol`u ve SVG'nin `en`/`boy` oranini yaz.
 *   3. Baska hicbir dosyaya dokunma: `HarflemeYazi` SVG'yi MASKE olarak
 *      ciziyor, rengi bulundugu yerin metin renginden aliyor (acik/koyu tema,
 *      basili/basilmamis "Ben de" kendiliginden dogru renkte). Ekran okuyucu
 *      icin metin `sr-only` olarak yerinde kaliyor.
 */
export type HarflemeKaynak = { yol: string; en: number; boy: number } | null;

export const HARFLEME: { logo: HarflemeKaynak; benDe: HarflemeKaynak } = {
  logo: null,
  benDe: null,
};
