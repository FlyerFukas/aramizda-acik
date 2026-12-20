/**
 * Sitenin mutlak adresi — site haritasi, robots ve OG etiketleri icin.
 *
 * ⚠️ NEDEN AYRI BIR DOSYA VE NEDEN SONDAKI EGIK CIZGI SILINIYOR.
 *
 * `NEXT_PUBLIC_APP_URL` panelden elle giriliyor ve "https://site.com/"
 * biciminde girilmesi cok olasi. Sondaki egik cizgi kalirsa uretilen her
 * adres cift cizgili olur ("https://site.com//tr/kesfet") — sayfa yine
 * acilir, o yuzden GELISTIRMEDE FARK EDILMEZ, ama arama motoru bunu ayri
 * bir adres sayar ve site haritasinin tamami yinelenen icerige donusur.
 *
 * ⚠️ Degisken tanimsizsa YEREL ADRESE dusuyor, hata firlatmiyor: site
 * haritasi uretemedigi icin `next build`in patlamasi orantisiz olurdu.
 * Ama uretimde yanlis adres sessizce yayinlanmasin diye derleme gunlugune
 * uyari yaziliyor.
 */
export function siteAdresi(): string {
  const ham = process.env.NEXT_PUBLIC_APP_URL;

  if (!ham) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[site] NEXT_PUBLIC_APP_URL tanimli degil — site haritasi ve OG " +
          "etiketleri localhost adresiyle uretiliyor. Vercel panelinden ekle " +
          "(--visibility config --no-sensitive).",
      );
    }
    return "http://localhost:3300";
  }

  return ham.replace(/\/+$/, "");
}
