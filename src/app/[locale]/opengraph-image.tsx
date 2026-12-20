import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";

import { MARKA_YOLLARI } from "@/bilesenler/Marka";
import { routing } from "@/i18n/routing";

/**
 * Paylasim gorseli — uygulamanin yuzu (C1).
 *
 * ⚠️ BU GORSEL BIR LOGO EKRANI DEGIL, BIR CUMLE.
 *
 * Birisi bu baglantiyi bir arkadasina gonderdiginde onizlemede gorunecek
 * sey bu. Urunun vaadi tek satirda soylenebiliyor — "Burada kimse tek
 * basina degil" — ve logo koymak o satirin yerini alirdi.
 *
 * ⚠️ BURADA OLMAYACAKLAR (9.6): kullanici sayisi, "binlerce kisi", rozet,
 * ekran goruntusu kolaji. Ozellikle SAYI: paylasim gorseli guncellenmiyor,
 * yani yazilan sayi bir gun yanlis olur — ve bu urunde yanlis bir sosyal
 * kanit, hic kanit olmamasindan kotudur.
 */
export const alt = "Aramızda Kalsın";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function OgGorseli({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  /**
   * ⚠️ DIL ACIKCA GECILIYOR — `setRequestLocale` + `getTranslations("X")` DEGIL.
   *
   * Ilk yazilista oyleydi ve `/en/opengraph-image` TURKCE uretildi.
   * `setRequestLocale` bir Sunucu Bileseni/layout/sayfa mekanizmasi; bu dosya
   * ozel bir Rota Isleyicisi ve layout agacinin disinda calisiyor, yani
   * istek kapsamli dil durumu burada guvenilir degil.
   *
   * Ayni sinif hata bu projede bugun ucuncu kez cikti (18 Eylul: `loading.tsx`
   * ve `not-found.tsx`). Ders: dilin nereden geldigi belirsizse ONU TASI,
   * ortamdan okumaya calisma. `{ locale, namespace }` bicimi kapsamdan
   * bagimsiz.
   */
  const t = await getTranslations({ locale, namespace: "Ortak" });
  const tAkis = await getTranslations({ locale, namespace: "Akis" });

  /**
   * ⚠️ OZEL FONT YUKLENMIYOR — bilincli.
   *
   * `ImageResponse` bir font dosyasi istiyor; `next/font` ise fontlari
   * derleme ciktisina gomuyor ve disaridan okunabilir bir yol vermiyor.
   * Kalan secenek her uretimde Google Fonts'tan indirmek: paylasim
   * gorselini bir ag cagrisina bagimli kilar ve o cagri basarisiz olunca
   * gorsel HIC uretilmez.
   *
   * Tipografi bu urunde onemli (§17) ama paylasim gorseli arayuzun bir
   * parcasi degil, disariya bakan tek bir kare. Calisan sade bir kare,
   * calismayan guzel bir kareden iyidir.
   */
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "96px",
        /*
         * ⚠️ MARKA YESILI ZEMIN, BEYAZ METIN (KARARLAR.md 33.1).
         *
         * Eskiden kirik beyaz zemin / koyu metindi. Paylasim gorseli
         * disariya bakan TEK karedir ve akista beyaz kartlarin arasinda
         * beyaz bir kare gorunmez. Zemin marka rengi olunca urun, adi
         * okunmadan once taniniyor.
         *
         * 69.2 (Pul ve Mektup): zemin GRI KAGIT #EFECE6, metin murekkep
         * #1F1A17 (14.6:1). Kagit beyaz degil, akistaki beyaz kartlarin
         * arasinda yine ayrisiyor; kiremit yalniz isarette ve alt seritte
         * (yuzeyin %10'u alti, 66.2).
         */
        backgroundColor: "#EFECE6",
        color: "#1F1A17",
      }}
    >
      {/*
        YATAY LOGO (KARARLAR.md 39) — eskiden duz metin "Aramızda"ydi.

        ⚠️ Logo CUMLENIN YERINI ALMIYOR (ustteki not hala gecerli): kucuk,
        soluk ve ustte; odak yine alttaki tek cumle. Renk: beyazin %72'si
        #445626 uzerinde, duz renk olarak (#CBD0C2) — Satori'de yari saydam
        dolgu her surumde ayni cizilmiyor.
      */}
      {/* Isaret + ad (KARARLAR.md 43). Ad metin: yazi logosunda "kalsin" harfleri yok. */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#AE2A30" }}>
        <svg width={40} height={40} viewBox="0 0 32 32" role="img" aria-label={t("uygulamaAdi")}>
          {MARKA_YOLLARI.map((d) => (
            <path key={d.slice(0, 24)} d={d} fill="#AE2A30" />
          ))}
        </svg>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 600, letterSpacing: "-0.01em" }}>
          {t("uygulamaAdi").toLocaleLowerCase("tr")}
        </div>
      </div>

      {/* ODAK — urunun tek cumlesi. Gorselin tamami bunun icin var. */}
      <div
        style={{
          display: "flex",
          marginTop: 28,
          fontSize: 78,
          lineHeight: 1.15,
          fontWeight: 600,
          letterSpacing: "-0.02em",
          maxWidth: 900,
        }}
      >
        {tAkis("bosDurum")}
      </div>

      {/*
          Vurgu cizgisi — "ben de" isaretinin rengi (§16.3), Pul ve Mektup'ta
          kiremit (69.2). Arayuzdeki serit iziyle ayni renk ve ayni anlam.
        */}
      <div
        style={{
          display: "flex",
          marginTop: 48,
          width: 132,
          height: 8,
          backgroundColor: "#AE2A30",
        }}
      />
    </div>,
    size,
  );
}
