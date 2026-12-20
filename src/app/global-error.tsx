"use client";

import { useEffect } from "react";

/**
 * Kok hata ekrani — kok layout'un KENDISI cokerse burasi calisir.
 *
 * ⚠️ BU DOSYA HICBIR SEYE GUVENEMEZ.
 * `global-error.tsx` kok layout'u TAMAMEN degistiriyor. Yani burada:
 *   - `NextIntlClientProvider` YOK      -> `useTranslations` cagrilamaz
 *   - `next/font` degiskenleri YOK      -> `--font-geist-sans` tanimsiz
 *   - tema saglayici YOK                -> `.dark` sinifi uygulanmamis olabilir
 *   - `globals.css` yuklenmemis olabilir -> token'lar (`--background`) cozulmez
 *
 * Bu yuzden metin TURKCE GOMULU (varsayilan dil) ve stil SATIR ICI: token'a,
 * fonta ya da ceviri dosyasina bagli hicbir sey yok. Amac guzel gorunmek
 * degil, en kotu durumda bile OKUNABILIR ve KULLANILABILIR olmak.
 *
 * `[locale]/error.tsx` normal durumda devreye giriyor ve cevirili, temali,
 * urun tonunda olan O. Burasi yalnizca son care.
 */
export default function KokHataEkrani({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // KVKK: hata metni kullanici icerigi tasiyabiliyor; uretimde yalnizca
    // Next.js'in urettigi kayit anahtari ve hata turu loglaniyor.
    console.error(
      "[kok hata]",
      process.env.NODE_ENV === "production" ? (error.digest ?? error.name) : error,
    );
  }, [error]);

  return (
    <html lang="tr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1.5rem",
          background: "#fbfcfb",
          color: "#1c2320",
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          lineHeight: 1.6,
        }}
      >
        <main style={{ maxWidth: "28rem", width: "100%" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: "0 0 0.75rem" }}>
            Uygulama açılamadı.
          </h1>
          <p style={{ margin: "0 0 1.75rem", color: "#5a6560" }}>
            Sorun bizim tarafımızda, sende değil. Yazdıkların yerinde duruyor.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                font: "inherit",
                cursor: "pointer",
                borderRadius: "0.625rem",
                border: "1px solid transparent",
                background: "#1e4d3c",
                color: "#fbfcfb",
                padding: "0.625rem 1.125rem",
              }}
            >
              Tekrar dene
            </button>
            {/*
              eslint-disable-next-line @next/next/no-html-link-for-pages --
              `<Link>` istemci tarafi yonlendiriciyi kullanir; burasi ise kok
              layout'un COKTUGU yer, yani o yonlendirici de bozuk olabilir.
              Duz `<a>` TAM SAYFA YUKLEMESI yapiyor ve her seyi sifirdan
              kuruyor — bu ekranda istenen tam olarak bu.
            */}
            <a
              href="/"
              style={{
                font: "inherit",
                borderRadius: "0.625rem",
                border: "1px solid #d5dcd8",
                color: "#1c2320",
                padding: "0.625rem 1.125rem",
                textDecoration: "none",
              }}
            >
              Ana ekrana dön
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
