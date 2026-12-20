import type { Metadata } from "next";

import { routing } from "@/i18n/routing";
import { dilliYol } from "@/i18n/yol";
import { siteAdresi } from "@/lib/site";

/**
 * Arama motoru katmani (KARARLAR.md 73).
 *
 * Uc is tek yerde: kanonik adres + hreflang, JSON-LD ve panel dogrulama
 * kodlari. Sayfalar bu dosyayi cagiriyor; kendi `alternates` nesnelerini
 * elle KURMUYOR, yoksa bir dil eklendiginde bir sayfa unutulur.
 */

export const MARKA = "Aramızda Kalsın";

/**
 * Panel dogrulama kodlari (73.4). Bunlar GIZLI DEGIL: her sayfanin
 * `<head>`inde herkese acik yayinlaniyor, ise yaramalari bu. Bos dize =
 * etiket hic basilmiyor.
 *
 * Google tercihen DNS ile dogrulaniyor (alan adi mulku, tum alt alanlar);
 * meta etiketi yalnizca yedek.
 */
export const DOGRULAMA = {
  google: "",
  yandex: "44829406c5af1d06",
  bing: "",
} as const;

/** IndexNow anahtari (73.5). `public/<anahtar>.txt` ile ayni olmali. */
export const INDEXNOW_ANAHTARI = "fa1c021297d57108bae88553fbdcf879";

/**
 * Kanonik + hreflang.
 *
 * ⚠️ LAYOUT'TA DEGIL, SAYFADA. Next `alternates`i alt segmentte bastan
 * yaziyor; layout'a konan kanonik, kendi `alternates`i olmayan HER sayfaya
 * "beni degil anasayfayi indeksle" demis olurdu.
 *
 * Turkce oneksiz (`as-needed`); `x-default` Turkce surume gidiyor cunku
 * icerigin kendisi (hikayeler) Turkce.
 */
export function dilAlternatifleri(dil: string, yol: string): NonNullable<Metadata["alternates"]> {
  const languages: Record<string, string> = {};
  for (const d of routing.locales) languages[d] = dilliYol(d, yol);
  languages["x-default"] = dilliYol(routing.defaultLocale, yol);
  return { canonical: dilliYol(dil, yol), languages };
}

/**
 * Open Graph nesnesi.
 *
 * ⚠️ Next `openGraph`i BIRLESTIRMIYOR, alt segmentte bastan yaziyor: sayfa
 * yalniz `{ title }` verirse layout'taki `siteName` ve `locale` duser. Her
 * acik sayfa bu yardimciyla tam nesne veriyor.
 *
 * ⚠️ GORSEL DE BURADA. `[locale]/opengraph-image.tsx` dosya kurali gorseli
 * layout segmentine ekliyor; sayfa kendi `openGraph`ini verince o gorsel de
 * DUSUYORDU (canlida olculdu, 19 Kasim: ana sayfa, kesfet, hikayemiz, yasal
 * gorselsiz cikti). Adres onceksiz: `/tr/opengraph-image` 308 veriyordu.
 * ⚠️ Sayfa duzeyindeki deger, sayfanin KENDI segmentindeki gorsel dosyasini da
 * eziyor (baslik sayfasi genel gorsele dustu, canlida olculdu). Kendi gorseli
 * olan sayfa yolunu `gorselYolu` ile verir.
 */
export function acikGrafik(
  dil: string,
  alanlar: {
    title: string;
    description: string;
    type?: "website" | "article";
    /** Dil oneksiz yol; varsayilan genel gorsel. */
    gorselYolu?: string;
  },
): NonNullable<Metadata["openGraph"]> {
  return {
    siteName: MARKA,
    locale: dil === "tr" ? "tr_TR" : "en_US",
    type: alanlar.type ?? "website",
    title: alanlar.title,
    description: alanlar.description,
    images: [
      {
        url: dilliYol(dil, alanlar.gorselYolu ?? "/opengraph-image"),
        width: 1200,
        height: 630,
        alt: MARKA,
      },
    ],
  };
}

/** Site haritasi girdisi icin ayni hreflang kumesi, MUTLAK adreslerle. */
export function haritaDilleri(yol: string): Record<string, string> {
  const kok = siteAdresi();
  const sonuc: Record<string, string> = {};
  for (const d of routing.locales) sonuc[d] = `${kok}${dilliYol(d, yol)}`;
  return sonuc;
}

/**
 * JSON-LD'yi `<script>` icine guvenle yazar.
 *
 * ⚠️ KULLANICI METNI GIRIYOR (baslik ve hikaye). Icinde `</script>` yazan
 * biri etiketi kapatip sayfaya betik sokabilirdi; `<` kacisi bunu kapatiyor
 * (Next JSON-LD rehberi).
 */
export function jsonLdMetni(veri: unknown): string {
  return JSON.stringify(veri).replace(/</g, "\\u003c");
}

/** Ana sayfa: site adi (arama sonucundaki "site adi" satiri) + kurulus. */
export function siteYapisalVerisi(dil: string, aciklama: string) {
  const kok = siteAdresi();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${kok}/#site`,
        url: `${kok}/`,
        name: MARKA,
        // Turkce klavyesiz yazilan aramalar icin (73.3).
        alternateName: ["Aramizda Kalsin", "aramizdakalsin"],
        description: aciklama,
        inLanguage: dil,
        publisher: { "@id": `${kok}/#kurulus` },
      },
      {
        "@type": "Organization",
        "@id": `${kok}/#kurulus`,
        name: MARKA,
        url: `${kok}/`,
        logo: `${kok}/apple-icon.png`,
      },
    ],
  };
}

/** JSON-LD'ye girecek bir hikayenin en kucuk hali. */
export type YapisalHikaye = {
  kimlik: string;
  tekCumle: string | null;
  govde: string | null;
  olusturmaTarihi: Date;
  ornekMi: boolean;
  resmiMi: boolean;
  /** Yalnizca etiket secmek icin; ad/rumuz alani bu tipte BILEREK yok. */
  anonimMi: boolean;
};

/** JSON-LD'ye en fazla bu kadar hikaye girer; sayfa uzadikca veri sismesin. */
const YAPISAL_HIKAYE_SINIRI = 20;

/**
 * Baslik sayfasi: DiscussionForumPosting (73.2).
 *
 * ⚠️ YAZAR ALANINDA AD YOK, ADIYLA YAZILANDA DA.
 *
 * Anonim yazarin kimligi zaten hicbir yere gitmiyor. Adiyla yazan icin de
 * ad girmiyor: Google forum sonuclarinda yazar adini gosteriyor ve bu,
 * kisi sayfalarini `noindex` yapan kararin (37.4) arka kapisi olurdu:
 * "birinin basarisizlik hikayelerini isminin altinda arama sonucuna cikarmak".
 * Yazar her zaman sabit bir etiket ("Anonim" / "Uye"); girdi `HikayeOzeti`nin
 * ad, rumuz, kullanici adi alanlarini HIC almiyor (`YapisalHikaye`).
 *
 * Ornek (tohum, dunyadan) ve resmi icerik girmiyor: gercek bir insanin
 * yazdigi izlenimini veren yapisal veri sahte etkilesim olurdu (9.6).
 * Gercek hikaye yoksa `null`: script hic basilmiyor.
 */
export function baslikYapisalVerisi(girdi: {
  dil: string;
  yol: string;
  baslikMetni: string;
  hikayeler: YapisalHikaye[];
  yazarEtiketleri: { anonim: string; uye: string };
}) {
  const gercek = girdi.hikayeler
    .filter((h) => !h.ornekMi && !h.resmiMi)
    .map((h) => ({ ...h, metin: [h.tekCumle, h.govde].filter(Boolean).join("\n\n") }))
    .filter((h) => h.metin.length > 0)
    .sort((a, b) => a.olusturmaTarihi.getTime() - b.olusturmaTarihi.getTime());

  const [ilk, ...kalan] = gercek;
  if (!ilk) return null;

  const kok = siteAdresi();
  const adres = `${kok}${dilliYol(girdi.dil, girdi.yol)}`;
  const yazar = (h: YapisalHikaye) => ({
    "@type": "Person",
    name: h.anonimMi ? girdi.yazarEtiketleri.anonim : girdi.yazarEtiketleri.uye,
  });

  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "@id": adres,
    url: adres,
    headline: girdi.baslikMetni,
    text: ilk.metin,
    datePublished: ilk.olusturmaTarihi.toISOString(),
    author: yazar(ilk),
    // Hikayeler Turkce yaziliyor; `/en` arayuzu degistiriyor, icerigi degil.
    inLanguage: "tr",
    isPartOf: { "@type": "WebSite", "@id": `${kok}/#site`, name: MARKA },
    comment: kalan.slice(0, YAPISAL_HIKAYE_SINIRI - 1).map((h) => ({
      "@type": "Comment",
      text: h.metin,
      datePublished: h.olusturmaTarihi.toISOString(),
      author: yazar(h),
    })),
  };
}
