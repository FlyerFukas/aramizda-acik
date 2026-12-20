"use client";

import { Turnstile } from "@marsidev/react-turnstile";
import { useTheme } from "next-themes";

/**
 * Cloudflare Turnstile bot korumasi (KARARLAR.md Bolum 2, Katman 1).
 *
 * NEDEN BURADA: "Basligi herkes acabilir" ve kademe kisiti kapali oldugu icin
 * kayit kapisinda tek otomatik engel bu. Bir bot gecede binlerce sahte hesap
 * acabilir.
 *
 * NEDEN YALNIZCA KAYIT/GIRIS: Icerik yazarken captcha cikarmak kirilgan andaki
 * kullaniciyi kacirir. Hiz siniri o tarafi koruyor.
 *
 * Jeton `x-captcha-response` basligiyla gonderiliyor — better-auth captcha
 * eklentisi bu basligi okuyor.
 *
 * SIFIRLAMA: Bu bilesen ref almiyor. Cagiran taraf `key` sayacini artirarak
 * widget'i yeniden kuruyor ve yeni jeton aliyor. Ref'i gonderme fonksiyonunda
 * okumak React'in `react-hooks/refs` kuralini ihlal ediyordu.
 */

type Props = {
  onJeton: (jeton: string | null) => void;
  /**
   * `false`: sunucuda captcha kapali (`CAPTCHA_KAPALI=1`, KARARLAR.md 40).
   * Widget cizilmesin — alan adi Turnstile'a ekli degilken hata kutusu
   * gosteriyor ve kayit yine de calistigi icin kullaniciyi yaniltir.
   */
  acik?: boolean;
};

export function TurnstileAlani({ onJeton, acik = true }: Props) {
  const { resolvedTheme } = useTheme();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  // Anahtar tanimli degilse widget'i hic gosterme: gelistirme ortaminda
  // kayit akisi tamamen kilitlenmesin.
  if (!acik || !siteKey) return null;

  return (
    <Turnstile
      siteKey={siteKey}
      onSuccess={(jeton) => onJeton(jeton)}
      onExpire={() => onJeton(null)}
      onError={(hata) => {
        onJeton(null);
        // Turnstile hatalari sessiz olabiliyor: widget hic cizilmez ve konsola
        // bir sey dusmez. En sik sebep, Cloudflare panelinde bu alan adinin
        // (ornegin `localhost`) widget'a ekli olmamasi.
        if (process.env.NODE_ENV !== "production") {
          console.error("[Turnstile] dogrulama basarisiz:", hata);
        }
      }}
      onWidgetLoad={() => {
        if (process.env.NODE_ENV !== "production") {
          console.info("[Turnstile] widget yuklendi");
        }
      }}
      options={{
        theme: resolvedTheme === "dark" ? "dark" : "light",
        language: "auto",
      }}
    />
  );
}
