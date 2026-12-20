import type { MetadataRoute } from "next";

import { siteAdresi } from "@/lib/site";

/**
 * robots.txt (C1).
 *
 * ⚠️ `robots.txt` BIR GIZLILIK ARACI DEGIL — burada yasakladigin her yol
 * HERKESE ACIK bir listede yayinlanmis olur. Gercek koruma oturum kapisi ve
 * sayfa basina `noindex`; bu dosya yalnizca nazik tarayicilara "burayi
 * tarama" diyor.
 *
 * Bu yuzden kisisel yollari (`/ben`, `/bildirimler`) buraya yazmak bir
 * tercih: adresleri zaten tahmin edilebilir ve sabit, yani listelemek yeni
 * bir bilgi sizdirmiyor; karsiliginda o sayfalar hic taranmiyor.
 *
 * ⚠️ TARAMA ILE INDEKSLEME AYRI SEYLER. `Disallow` edilen bir sayfa,
 * baskasi ona baglanti verirse yine de indekslenebilir (tarayici sayfayi
 * okumadan adresi listeler) — ve o sayfayi tarayamadigi icin uzerindeki
 * `noindex` etiketini de GOREMEZ. Ikisi birlikte kullanilirken bu tuzak
 * var; burada kabul edilebilir cunku bu yollar zaten oturum arkasinda ve
 * disaridan onlara baglanti verilmiyor.
 */
/**
 * Taranmayacak yollar, ONEKSIZ yazili. Her biri iki kez cikiyor: Turkce
 * oneksiz (`/ben`) ve diger diller onekli (`/*` + `/ben`, ornegin `/en/ben`).
 * KARARLAR.md 50.3'ten once yalnizca onekli bicim vardi; Turkce oneksiz
 * olunca `/*` ile baslayan kural `/ben`i YAKALAMIYORDU.
 */
const TARANMAYACAK = [
  // Kisiye ozel — hepsi ayrica `noindex`.
  "ben",
  "ayarlar",
  "bildirimler",
  "moderasyon",
  "yonetim",
  // Kisi sayfalari ve takip listesi (KARARLAR 37.4) — ayrica `noindex`.
  "u/",
  "takip",
  // Kimlik akisi. `sifre-yenile` URL'de JETON tasiyor.
  "giris",
  "kayit",
  "sifre-sifirla",
  "sifre-yenile",
  "eposta-dogrula",
] as const;

export default function robots(): MetadataRoute.Robots {
  const kok = siteAdresi();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", ...TARANMAYACAK.flatMap((yol) => [`/${yol}`, `/*/${yol}`])],
      },
    ],
    sitemap: `${kok}/sitemap.xml`,
  };
}
