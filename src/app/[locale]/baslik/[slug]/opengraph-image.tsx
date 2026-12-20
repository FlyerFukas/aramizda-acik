import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";

import { MARKA_YOLLARI } from "@/bilesenler/Marka";
import { baslikGetir } from "@/lib/sorgular/baslik";

/**
 * BASLIK SAYFASININ PAYLASIM GORSELI (C1).
 *
 * ⚠️ BU GORSEL URUNUN MEKANIZMASINI DISARIYA TASIYOR.
 *
 * Biri "Mülakattan elendim" baglantisini bir arkadasina gonderdiginde
 * onizlemede gorunen sey `Bunu yasayan 40 kisi` oluyor — yani kanit,
 * kisi daha siteye girmeden ulasiyor. Bu urunde paylasim gorseli bir
 * suslemeyis; dagitim kanalinin kendisi (KANCA-DONGUSU.md 22.6: baslik
 * sayfalari organik trafigin ana kaynagi).
 *
 * ⚠️ SAYI ESIK ALTINDAYSA YAZILMIYOR (KARARLAR.md 11.2).
 * `baslikGetir` esigi zaten uyguluyor ve altindaysa `null` donuyor. "Bunu
 * yasayan 2 kisi" yazan bir onizleme, paylasan kisiyi de utandirirdi —
 * sosyal kanit degil karsi-kanit tasirdi. Sayi yoksa yalnizca baslik
 * kaliyor, o da yeterli.
 *
 * ⚠️ HIKAYE METNI KOYULMUYOR. Basliklar genel ("Bölümümü sevmiyorum"),
 * hikayeler ise kisisel ve cogu ANONIM. Birinin anlattigi seyi bir
 * paylasim karesine basmak, anonim yazdigi metni onizleme olarak
 * dolastirmak olurdu.
 */
export const alt = "Aramızda Kalsın";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BaslikOgGorseli({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;

  // ⚠️ Dil ACIKCA geciliyor — rota isleyicisinde istek durumu guvenilir degil
  // (gerekce: `src/app/[locale]/opengraph-image.tsx`).
  const t = await getTranslations({ locale, namespace: "Ortak" });
  const tBaslik = await getTranslations({ locale, namespace: "Baslik" });

  const veri = await baslikGetir(slug);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "96px",
        backgroundColor: "#EFECE6",
        color: "#1F1A17",
      }}
    >
      {/* Yatay logo (KARARLAR.md 39) — marka yesili, acik zeminde. */}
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

      <div
        style={{
          display: "flex",
          marginTop: 28,
          fontSize: 72,
          lineHeight: 1.15,
          fontWeight: 600,
          letterSpacing: "-0.02em",
          maxWidth: 1000,
        }}
      >
        {veri?.metin ?? t("uygulamaAdi")}
      </div>

      {/*
          KANIT SATIRI — esikten gectiyse. Gecmediyse satir HIC yok;
          yerine bos bir alan ya da "yeni açılmış" gibi bir doldurma
          konmuyor, cunku ikisi de sayinin yoklugunu duyurur.
        */}
      {veri?.yasayanSayisi != null ? (
        <div style={{ display: "flex", marginTop: 32, fontSize: 40, color: "#6B625B" }}>
          {tBaslik("yasayanSayisi", { sayi: veri.yasayanSayisi })}
        </div>
      ) : null}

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
