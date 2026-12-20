"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef } from "react";
import { toast } from "sonner";

import { AktifNokta, SIMGE_AKTIF, SIMGE_PASIF, SIMGE_TABAN } from "@/bilesenler/GezinmeBaglantisi";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { pusherIstemci } from "@/lib/pusher/istemci";
import { BILDIRIM_OLAYI, kullaniciKanali } from "@/lib/pusher/kanal";

/**
 * Bildirim rozeti — ust barda.
 *
 * ⚠️ ROZET BIR BORC GOSTERGESI DEGIL.
 * Kirmizi nokta cogu uygulamada "halletmen gereken is var" der ve suclulukla
 * calisir. Burada anlami tersine cevirmeye calisiyoruz: rozet, BIRININ SANA
 * ULASTIGININ isareti. Bu yuzden sayi buyuk ve alarm renginde degil, kucuk ve
 * sakin; ve rozeti temizlemek icin kullaniciya is yaptirmiyoruz (bildirim
 * sayfasi acildiginda kendiliginden okunuyor).
 *
 * ⚠️ SAYI YEREL DURUMDA TUTULMUYOR — tek kaynak sunucu.
 * Pusher olayi geldiginde sayaci elle artirmak yerine `router.refresh()`
 * cagriliyor. Sebep: kullanici baska bir sekmede bildirimleri okumus olabilir,
 * bir bildirim silinmis olabilir (geri alinan gonderi CASCADE ile bildirimi de
 * siliyor). Elle artan sayac bu durumlarda gercekle ayrisir ve bir daha
 * kendini duzeltmez.
 */
export function BildirimRozeti({
  kullaniciKimlik,
  okunmamisSayi,
}: {
  kullaniciKimlik: string;
  okunmamisSayi: number;
}) {
  const t = useTranslations("Bildirim");
  const router = useRouter();
  const yol = usePathname();

  /**
   * ⚠️ SAYFA ACILINCA ROZET HEMEN SIFIR (Furkan, 1 Ekim). Rozet ust barda,
   * ust bar `[locale]` duzeninde; Next site ici gezinmede duzeni YENIDEN
   * CIZMIYOR. Bildirimler sayfasi okundu isaretini `after` ile yapiyordu ama
   * ana sayfaya donunce eski sayi sayfa yenilenene kadar duruyordu.
   * Sayfadayken 0 gosteriliyor; sayfadan cikinca `router.refresh()` sunucudaki
   * gercek sayiyi getiriyor (tek kaynak yine sunucu).
   */
  const bildirimSayfasinda = yol === "/bildirimler";
  const oncekiYol = useRef(yol);
  useEffect(() => {
    if (oncekiYol.current === "/bildirimler" && yol !== "/bildirimler") router.refresh();
    oncekiYol.current = yol;
  }, [yol, router]);
  const gosterilen = bildirimSayfasinda ? 0 : okunmamisSayi;

  /**
   * `useEffectEvent`: govde her render'da tazeleniyor ama KIMLIGI sabit, bu
   * yuzden bagimlilik listesine girmiyor.
   *
   * ⚠️ NEDEN ONEMLI: `t` ve `router` her render'da yeni referans. Dinleyiciyi
   * dogrudan efektin icine yazip bunlari bagimliliga koysaydik, her render
   * aboneligi kapatip yeniden acardi — her seferinde bir `/api/pusher/yetki`
   * istegi ve yeni bir kanal aboneligi. Pusher es zamanli baglanti sayiyor.
   */
  const bildirimGeldi = useEffectEvent(() => {
    /**
     * Balon metni BILINCLI OLARAK ICERIKSIZ.
     *
     * "Hikayene yanit geldi" yazmak, ekranda baskasi varken kullanicinin ozel
     * bildirimini ifsa eder — bu urunde icerik hayatin en utandigi anlarina
     * bagli. Balon yalnizca "bir sey oldu" haberi; ne oldugu bildirim
     * sayfasinda.
     */
    toast(t("yeniGeldi"));
    router.refresh();
  });

  useEffect(() => {
    const pusher = pusherIstemci();
    // Pusher yapilandirilmamis: canli katman yok, rozet sayfa yuklemesinde
    // dogruya oturuyor. Uygulama calismaya devam ediyor.
    if (!pusher) return;

    const kanalAdi = kullaniciKanali(kullaniciKimlik);
    const kanal = pusher.subscribe(kanalAdi);
    const dinleyici = () => bildirimGeldi();

    kanal.bind(BILDIRIM_OLAYI, dinleyici);

    return () => {
      kanal.unbind(BILDIRIM_OLAYI, dinleyici);
      pusher.unsubscribe(kanalAdi);
    };
  }, [kullaniciKimlik]);

  return (
    <Link
      href="/bildirimler"
      aria-label={gosterilen > 0 ? t("rozetOkunmamis", { sayi: gosterilen }) : t("rozet")}
      // Aktif sayfa: diger ust bar simgeleriyle ayni gorunum (53.1).
      aria-current={bildirimSayfasinda ? "page" : undefined}
      className={cn(SIMGE_TABAN, bildirimSayfasinda ? SIMGE_AKTIF : SIMGE_PASIF)}
    >
      <Bell className="size-5" aria-hidden="true" />
      {bildirimSayfasinda ? <AktifNokta /> : null}
      {gosterilen > 0 ? (
        /* Sayi aria-label'da zaten okunuyor; gorsel rozet ekran okuyucuda tekrar etmesin. */
        <span
          aria-hidden="true"
          className="bg-primary text-primary-foreground absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-medium"
        >
          {gosterilen > 9 ? "9+" : gosterilen}
        </span>
      ) : null}
    </Link>
  );
}
