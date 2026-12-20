import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";

import { MARKA_YOLLARI } from "@/bilesenler/Marka";
import { baslikGetir } from "@/lib/sorgular/baslik";

/**
 * STORY KARTI (KARARLAR.md 51.4) — 1080x1920, Instagram/WhatsApp durum.
 *
 * ⚠️ HIKAYE METNI YOK. Kart okulda elden ele dolasiyor; ayrintili bir
 * hikaye yazani cevresine tanitir. Kartta yalnizca BASLIK ("Bölümümü
 * sevmiyorum") ve esikten gectiyse "Bunu yaşayan X kişi". Baglanti
 * onizlemesiyle (`opengraph-image.tsx`) ayni kural.
 *
 * ⚠️ SAYI ESIK ALTINDAYSA YAZILMIYOR (11.2): `baslikGetir` esigi uyguluyor.
 *
 * Gorsel icinde baglanti tiklanmaz; adres bu yuzden yazi olarak altta.
 */
export async function GET(
  _istek: Request,
  { params }: { params: Promise<{ locale: string; slug: string }> },
) {
  const { locale, slug } = await params;
  const t = await getTranslations({ locale, namespace: "Ortak" });
  const tBaslik = await getTranslations({ locale, namespace: "Baslik" });

  const veri = await baslikGetir(slug);
  if (!veri) return new Response(null, { status: 404 });

  const koyu = "#1A1614"; // gece kipi zemini (66.1, 69.2)
  const acik = "#EBE7E1";
  const soluk = "#B1A9A2";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "140px 96px 150px",
        backgroundColor: koyu,
        color: acik,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <svg width={76} height={76} viewBox="0 0 32 32">
          {MARKA_YOLLARI.map((d) => (
            <path key={d.slice(0, 24)} d={d} fill={acik} />
          ))}
        </svg>
        <div style={{ display: "flex", fontSize: 54, fontWeight: 600 }}>
          {t("uygulamaAdi").toLocaleLowerCase(locale)}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: veri.metin.length > 60 ? 84 : 104,
            lineHeight: 1.12,
            fontWeight: 700,
            letterSpacing: "-0.02em",
          }}
        >
          {veri.metin}
        </div>
        {veri.yasayanSayisi != null ? (
          <div style={{ display: "flex", marginTop: 56, fontSize: 56, color: soluk }}>
            {tBaslik("yasayanSayisi", { sayi: veri.yasayanSayisi })}
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            marginTop: 64,
            width: 150,
            height: 10,
            backgroundColor: "#E26A5E", // gece kipi nari (72.6)
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          alignSelf: "flex-start",
          padding: "26px 52px",
          borderRadius: 999,
          backgroundColor: acik,
          color: koyu,
          fontSize: 48,
          fontWeight: 600,
        }}
      >
        aramizdakalsin.app
      </div>
    </div>,
    { width: 1080, height: 1920 },
  );
}
