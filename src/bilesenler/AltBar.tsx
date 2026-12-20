import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { YASAL_SLUGLAR, yasalBelge } from "@/icerik/yasal";

/**
 * Alt bar — yasal belgelere tek giris noktasi.
 *
 * ⚠️ BU BILESEN OLMADAN DORT YASAL SAYFA DA ULASILAMAZDI. Ulasilamayan sayfa,
 * yazilmamis sayfayla aynidir; KVKK aydinlatma yukumlulugu ise metnin
 * "ilgili kisiye sunulmasini" istiyor — bir yere koyup linklememek sunmak
 * sayilmaz.
 *
 * ⚠️ BURADA OLMAYACAKLAR (KANCA-DONGUSU.md 5.1 ile ayni gerekce):
 * "Bize katil", "Hemen kaydol", sosyal medya rozetleri, istatistik
 * ("1.200 hikaye!"). Alt bar sessiz kalacak.
 */
export async function AltBar({ locale }: { locale: string }) {
  const t = await getTranslations("Ortak");

  return (
    /*
      Sayfada sabit yazma dugmesi varsa (`data-yazma-dugmesi`, 44.6) alt
      bar asagi dogru uzuyor: sayfanin dibine inildiginde dugme yigini
      (oturumsuzda "Uye ol" + yaz, ~120 px) yasal baglantilarin USTUNE
      binmesin. Dugmesiz sayfalarda (kayit, ayarlar) bosluk yok.
    */
    <footer className="border-border/60 mt-auto border-t [body:has([data-yazma-dugmesi])_&]:pb-32">
      <div className="text-muted-foreground mx-auto flex w-full max-w-2xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-6 text-sm">
        <span>{t("uygulamaAdi")}</span>
        {/*
          BIZE YAZ (erisilebilirlik K10): takilan kisi nereye yazacagini her
          sayfanin altinda bulsun. Adres §61 (merhaba@ -> destek kutusu).
          Metin olarak da gorunur: e-posta uygulamasi acilmazsa kopyalanir.
        */}
        <a
          href="mailto:merhaba@aramizdakalsin.app"
          className="hover:text-foreground -my-3 inline-block py-3 underline underline-offset-4 transition-colors"
        >
          {t("bizeYaz")} · merhaba@aramizdakalsin.app
        </a>
        {/* 69.10 · 71: marka hikayesi, yasal belgelerin yaninda (dikkat cekmeden). */}
        <Link
          href="/hikayemiz"
          className="hover:text-foreground -my-3 inline-block py-3 underline underline-offset-4 transition-colors"
        >
          {t("hikayemiz")}
        </Link>
        {YASAL_SLUGLAR.map((s) => (
          <Link
            key={s}
            href={`/yasal/${s}`}
            className="hover:text-foreground -my-3 inline-block py-3 underline underline-offset-4 transition-colors"
          >
            {yasalBelge(locale, s).baslik}
          </Link>
        ))}
      </div>
    </footer>
  );
}
