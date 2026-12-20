import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { dilliYol } from "@/i18n/yol";
import { YASAL_SLUGLAR } from "@/icerik/yasal";
import { haritaDilleri } from "@/lib/seo";
import { siteAdresi } from "@/lib/site";
import { sitemapBasliklari } from "@/lib/sorgular/akis";
import { slugYolu } from "@/lib/slug";

/**
 * Site haritasi (C1).
 *
 * ⚠️ ASIL KARAR HANGI SAYFANIN GIRDIGI DEGIL, HANGISININ GIRMEDIGI.
 *
 * Site haritasi "bunlari indeksle" demektir. Oturum arkasindaki ya da
 * `noindex` isaretli bir sayfayi buraya koymak kendi kendiyle celisir:
 * arama motoruna once "gel bak" deyip sonra "bakma" demis oluruz.
 *
 * DISARIDA — hepsi `robots: { index: false }` ile de isaretli:
 *   /ben          kisinin kendi arsivi; anonim yazdiklari da burada
 *   /ayarlar      hesap ayarlari, hesap silme
 *   /bildirimler  kime ne geldigi — kisiye ozel
 *   /moderasyon   yetki gerektiriyor
 *   /giris /kayit /sifre-sifirla /sifre-yenile /eposta-dogrula
 *                 kimlik akisi; `sifre-yenile` ayrica URL'de JETON tasiyor
 *
 * ⚠️ ILK PROMPT "/ayarlar sitemap'e girsin" diyordu; girmedi. Ayni not
 * `/ayarlar`i indekslenmeyecekler arasinda da sayiyordu — iki istek
 * birbiriyle celisiyor ve sayfa zaten `noindex`. Karar: `noindex` olan
 * hicbir sayfa haritaya girmez (`KARARLAR.md` §29).
 *
 * ── ICERIDE ────────────────────────────────────────────────────────────────
 *
 * Basliklar burada cunku KANCA-DONGUSU.md 22.6: "baslik sayfalari organik
 * trafigin ana kaynagi olacak". Biri gece "mülakattan elendim" diye arattigi
 * anda karsisina bu urunun cikmasi, urunun tek isini yaptigi an.
 *
 * Bunun herkese acik oldugu kullaniciya SOYLENIYOR: aydinlatma metni
 * "herkese aciktir; arama motorlari..." diyor (`src/icerik/yasal.ts`).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const kok = siteAdresi();

  /**
   * Her dil icin ayni yolu uretiyor. Turkce ONEKSIZ (`localePrefix:
   * "as-needed"`, 50.3): `/tr/...` yazilsaydi haritadaki her Turkce adres
   * bir 308 olurdu.
   */
  const dilli = (yol: string, guncelleme?: Date, oncelik = 0.5) =>
    routing.locales.map((dil) => ({
      url: `${kok}${dilliYol(dil, yol)}`,
      lastModified: guncelleme,
      priority: oncelik,
      // 73.1: hreflang haritada da; sayfadaki `alternates` ile ayni kume.
      alternates: { languages: haritaDilleri(yol) },
    }));

  const basliklar = await sitemapBasliklari();

  return [
    // Akis — urunun yuzu.
    ...dilli("", undefined, 1),
    // Baslik dizini.
    ...dilli("/kesfet", undefined, 0.8),
    // Marka sayfasi (71.1, 73.3): acik ama haritada yoktu.
    ...dilli("/hikayemiz", undefined, 0.6),
    /**
     * Basliklar — haritanin agirligi burada.
     * `sonHareketTarihi` veriliyor: tarama butcesi taze basliklara gitsin.
     */
    ...basliklar.flatMap((b) =>
      dilli(`/baslik/${slugYolu(b.metin, b.kimlik)}`, b.sonHareketTarihi, 0.7),
    ),
    // Yasal belgeler — nadiren degisir, dusuk oncelik ama indekslenmeli.
    ...YASAL_SLUGLAR.flatMap((belge) => dilli(`/yasal/${belge}`, undefined, 0.3)),
  ];
}
