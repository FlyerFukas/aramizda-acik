import { getFormatter } from "next-intl/server";

import { aramaGorunurlugu, type Gorunurluk, type Satir, type Toplam } from "@/lib/arama-konsolu";

/**
 * "Google'da gorunurluk" — yonetim paneli bolumu (KARARLAR.md 73.7).
 *
 * Tek amac: yonetici sitenin Google'da ne kadar gorundugunu tek bakista
 * gorsun. Eylem yok; tek baglanti Search Console'un kendisi.
 *
 * Metinler BURADA, `messages/*.json`da degil: bolum yalniz yoneticiye
 * gorunuyor ve metin dosyalari ayni anda baska bir isin uzerindeydi (19
 * Kasim). Tasinirsa anahtar adlari ayni kalabilir.
 */

const METIN = {
  tr: {
    baslik: "Google'da görünürlük",
    aciklama: (bas: string, son: string) =>
      `${bas} – ${son} arası, önceki 28 günle birlikte. Veri Google'dan gelir; sitede ölçüm kodu çalışmaz.`,
    tiklama: "Tıklama",
    gosterim: "Gösterim",
    oran: "Tıklanma oranı",
    sira: "Ortalama sıra",
    onceki: "Önceki 28 gün",
    marka: (g: string, t: string) =>
      `Adıyla arananlar ("Aramızda Kalsın"): ${g} gösterim, ${t} tıklama.`,
    sorgular: "En çok gösterilen aramalar",
    sayfalar: "En çok gösterilen sayfalar",
    satir: (g: string, t: string) => `${g} gösterim · ${t} tıklama`,
    harita: "Site haritası",
    haritaDurum: (adet: number, okuma: string | null, hata: number) =>
      `${adet} adres gönderildi` +
      (okuma ? `, Google son okuması ${okuma}` : ", Google henüz okumadı") +
      (hata > 0 ? `, ${hata} hata` : ""),
    konsolaGit: "Search Console'da aç",
    bos: "Henüz veri yok. Google yeni eklenen sitelerde veriyi birkaç gün içinde doldurur.",
    listeBos: "Bu dönemde kayıt yok.",
    bagliDegil:
      "Henüz bağlı değil. Google Cloud'da bir servis hesabı aç, Search Console'a okuma yetkisiyle ekle ve anahtarını Vercel'de GSC_SERVIS_HESABI adıyla tanımla.",
    "bozuk-anahtar":
      "Anahtar okunamadı. Vercel'deki GSC_SERVIS_HESABI değeri, Google'dan indirilen JSON dosyasının tamamı olmalı.",
    yetki:
      "Google bu hesaba veri vermedi. Servis hesabının e-posta adresini Search Console'da Ayarlar > Kullanıcılar ve izinler bölümüne ekle.",
    ulasilamadi: "Search Console'a şu an ulaşılamadı. Sayfayı birkaç dakika sonra yenile.",
    yukleniyor: "Google verisi getiriliyor…",
  },
  en: {
    baslik: "Visibility on Google",
    aciklama: (bas: string, son: string) =>
      `${bas} – ${son}, with the previous 28 days. Data comes from Google; no tracking code runs on the site.`,
    tiklama: "Clicks",
    gosterim: "Impressions",
    oran: "Click-through rate",
    sira: "Average position",
    onceki: "Previous 28 days",
    marka: (g: string, t: string) =>
      `Searched by name ("Aramızda Kalsın"): ${g} impressions, ${t} clicks.`,
    sorgular: "Most shown searches",
    sayfalar: "Most shown pages",
    satir: (g: string, t: string) => `${g} impressions · ${t} clicks`,
    harita: "Sitemap",
    haritaDurum: (adet: number, okuma: string | null, hata: number) =>
      `${adet} URLs submitted` +
      (okuma ? `, last read by Google ${okuma}` : ", not read by Google yet") +
      (hata > 0 ? `, ${hata} errors` : ""),
    konsolaGit: "Open in Search Console",
    bos: "No data yet. Google fills in data for newly added sites within a few days.",
    listeBos: "Nothing in this period.",
    bagliDegil:
      "Not connected yet. Create a service account in Google Cloud, add it to Search Console with read access, and set its key in Vercel as GSC_SERVIS_HESABI.",
    "bozuk-anahtar":
      "The key could not be read. GSC_SERVIS_HESABI in Vercel must be the whole JSON file downloaded from Google.",
    yetki:
      "Google gave this account no data. Add the service account's email under Settings > Users and permissions in Search Console.",
    ulasilamadi: "Search Console can't be reached right now. Reload the page in a few minutes.",
    yukleniyor: "Fetching Google data…",
  },
} as const;

type Metin = (typeof METIN)[keyof typeof METIN];

export function metinler(locale: string): Metin {
  return locale === "en" ? METIN.en : METIN.tr;
}

const KONSOL =
  "https://search.google.com/search-console?resource_id=sc-domain%3Aaramizdakalsin.app";

/** Bekleme durumu: Suspense yedegi olarak sayfada kullaniliyor (S04). */
export function AramaGorunurluguBekliyor({ locale }: { locale: string }) {
  const m = metinler(locale);
  return (
    <section aria-labelledby="yonetim-google" className="mt-8" aria-busy="true">
      <h2 id="yonetim-google" className="text-base font-semibold">
        {m.baslik}
      </h2>
      <p className="text-muted-foreground mt-1 text-sm">{m.yukleniyor}</p>
    </section>
  );
}

export async function AramaGorunurlugu({ locale }: { locale: string }) {
  const m = metinler(locale);
  const veri: Gorunurluk = await aramaGorunurlugu();
  const bicim = await getFormatter();

  const sayi = (n: number) => bicim.number(Math.round(n));
  const yuzde = (n: number) => bicim.number(n, { style: "percent", maximumFractionDigits: 1 });
  const sira = (n: number) => bicim.number(n, { maximumFractionDigits: 1 });
  const tarih = (iso: string) => bicim.dateTime(new Date(iso), { day: "numeric", month: "long" });

  const kabuk = (icerik: React.ReactNode, alt?: React.ReactNode) => (
    <section aria-labelledby="yonetim-google" className="mt-8">
      <h2 id="yonetim-google" className="text-base font-semibold">
        {m.baslik}
      </h2>
      {alt}
      {icerik}
      <p className="mt-3 text-sm">
        <a
          href={KONSOL}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-visible:ring-ring rounded underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
        >
          {m.konsolaGit}
        </a>
      </p>
    </section>
  );

  if (veri.durum !== "tamam") {
    const mesaj = veri.durum === "bagli-degil" ? m.bagliDegil : m[veri.neden];
    return kabuk(<p className="text-muted-foreground mt-1 text-sm text-pretty">{mesaj}</p>);
  }

  const aciklama = (
    <p className="text-muted-foreground mt-1 text-sm text-pretty">
      {m.aciklama(tarih(veri.donem.startDate), tarih(veri.donem.endDate))}
    </p>
  );

  const harita = veri.haritalar[0];
  const haritaSatiri = harita ? (
    <p className="text-muted-foreground mt-3 text-sm text-pretty">
      <span className="text-foreground font-medium">{m.harita}:</span>{" "}
      {m.haritaDurum(
        harita.gonderilen,
        harita.sonOkuma ? tarih(harita.sonOkuma) : null,
        harita.hata,
      )}
    </p>
  ) : null;

  if (veri.simdi.gosterim === 0) {
    return kabuk(
      <>
        <p className="mt-3 text-sm text-pretty">{m.bos}</p>
        {haritaSatiri}
      </>,
      aciklama,
    );
  }

  const kartlar: Array<{ etiket: string; deger: string; onceki: string }> = [
    { etiket: m.tiklama, deger: sayi(veri.simdi.tiklama), onceki: sayi(veri.onceki.tiklama) },
    { etiket: m.gosterim, deger: sayi(veri.simdi.gosterim), onceki: sayi(veri.onceki.gosterim) },
    { etiket: m.oran, deger: yuzde(veri.simdi.oran), onceki: oncekiOran(veri.onceki, yuzde) },
    { etiket: m.sira, deger: sira(veri.simdi.sira), onceki: oncekiSira(veri.onceki, sira) },
  ];

  const liste = (baslik: string, satirlar: Satir[], kimlik: string, adres = false) => (
    <div>
      <h3 id={kimlik} className="text-sm font-medium">
        {baslik}
      </h3>
      {satirlar.length > 0 ? (
        <ol
          aria-labelledby={kimlik}
          className="border-border/60 divide-border/60 mt-2 divide-y rounded-xl border"
        >
          {satirlar.map((s) => (
            <li key={s.anahtar} className="px-4 py-2.5">
              <span className="block text-sm break-words">
                {adres ? yolGoster(s.anahtar) : s.anahtar}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {m.satir(sayi(s.gosterim), sayi(s.tiklama))}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground mt-2 text-sm">{m.listeBos}</p>
      )}
    </div>
  );

  return kabuk(
    <>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kartlar.map((k) => (
          <div key={k.etiket} className="border-border/60 bg-card rounded-xl border px-4 py-3.5">
            <dt className="text-muted-foreground text-sm">{k.etiket}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{k.deger}</dd>
            <dd className="text-muted-foreground mt-0.5 text-xs tabular-nums">
              {m.onceki}: {k.onceki}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-pretty">
        {m.marka(sayi(veri.marka.gosterim), sayi(veri.marka.tiklama))}
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        {liste(m.sorgular, veri.sorgular, "yonetim-google-sorgu")}
        {liste(m.sayfalar, veri.sayfalar, "yonetim-google-sayfa", true)}
      </div>
      {haritaSatiri}
    </>,
    aciklama,
  );
}

/** Onceki donemde gosterim yoksa oran ve sira anlamsiz: "–" (B12, NaN yok). */
function oncekiOran(t: Toplam, yuzde: (n: number) => string): string {
  return t.gosterim > 0 ? yuzde(t.oran) : "–";
}

function oncekiSira(t: Toplam, sira: (n: number) => string): string {
  return t.gosterim > 0 ? sira(t.sira) : "–";
}

/** Tam adres yerine okunur yol: "https://aramizdakalsin.app/baslik/x" → "/baslik/x". */
export function yolGoster(adres: string): string {
  try {
    const u = new URL(adres);
    return decodeURIComponent(u.pathname) || "/";
  } catch {
    return adres;
  }
}
