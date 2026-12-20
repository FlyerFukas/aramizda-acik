"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { baslikOnerileri } from "@/lib/eylemler/baslik-ara";
import type { BaslikArananSonuc } from "@/lib/sorgular/baslik";
import { ARAMA } from "@/lib/yapilandirma";

/**
 * BENZER BASLIK ONERISI (KARARLAR.md 14.1 · B1).
 *
 * ── BU BILESEN NEDEN VAR ───────────────────────────────────────────────────
 *
 * Baslik acmak herkese acik (14.1) ve oyle kalacak. Ama urunun degeri
 * YOGUNLASMADAN geliyor: "Bunu yasayan 212 kisi" cumlesinin kurulabilmesi
 * icin 212 kisinin AYNI baslikta olmasi gerekiyor, 212 ayri baslikta 1'er
 * kisi degil. 14.1'deki risk tablosu: 50 kisi 50 baslik acarsa hicbir baslik
 * `KANIT.baslikSayimEsigi`(8) esigini gecemez ve urun tek isini yapamaz.
 *
 * Bu panel o dagilmayi KISITLAYARAK degil KOLAYLASTIRARAK engelliyor
 * (Hooked ch03 — yetenek): mevcut basligi secmek, yeni bir ad dusunmekten
 * daha az is. En kolay yol, istenen yol.
 *
 * ── UC KURAL, UCU DE BILEREK ───────────────────────────────────────────────
 *
 * 1. ⚠️ "SONUC YOK" DURUMU YOK. Sonuc bulunamayinca panel HIC gorunmuyor.
 *    "Bunu yazan kimse olmamis" demek ASAGI YONLU SOSYAL KANIT olurdu
 *    (Cialdini ch04 anti-deseni): kullaniciya "burada yalnizsin" demenin
 *    baska bir yolu. Bu urun tam olarak bunun tersini yapmak icin var.
 *
 * 2. ⚠️ ESIK ALTINDAKI SAYI YAZILMIYOR (11.2). "Bunu yasayan 2 kisi" bir
 *    kanit degil KARSI-KANITTIR. Sayi `baslikKaniti` esiginden geciyorsa
 *    yaziliyor, gecmiyorsa baslik sayisiz duruyor — ama yine oneriliyor,
 *    cunku bir araya gelmenin faydasi sayi gorunmese de gecerli.
 *
 * 3. ⚠️ CIKIS HER ZAMAN ACIK. "Yine de yeni baslik ac" bir nezaket degil
 *    mekanizmanin parcasi: ozerkligi gorunur bicimde birakmayan yonlendirme
 *    TEPKISELLIK uretir (Cialdini ch07) ve kullanici tam tersini yapar.
 *    Panel oneriyor, secmiyor; hicbir sey otomatik doldurulmuyor.
 *
 * ⚠️ BURAYA EKLENMEYECEKLER: "en populer baslik" rozeti, siralama numarasi,
 * "%80 kisi bunu secti" gibi uydurma oran. 9.3 ve 9.6.
 */
export function BenzerBaslikOnerisi({
  terim,
  onSec,
}: {
  /** Kullanicinin baslik alanina yazdigi ham metin. */
  terim: string;
  /**
   * Bir oneri secildiginde cagriliyor.
   *
   * ⚠️ KIMLIK DE VERILIYOR, yalnizca metin degil. Metin uzerinden
   * eslestirme `slug === slugYap(metin)` varsayimina dayaniyordu ve o
   * varsayim garantili degil; bozuldugunda kullanicinin SECTIGI baslik
   * yerine yenisi acilirdi (gerekce: `gonderi.ts` semasindaki not).
   */
  onSec: (baslikMetni: string, baslikKimlik: string) => void;
}) {
  const t = useTranslations("Kompozor");

  /**
   * ⚠️ SONUCLAR AIT OLDUKLARI TERIMLE BIRLIKTE SAKLANIYOR.
   *
   * Once yalnizca dizi tutuluyordu ve terim degisince etki icinde
   * temizleniyordu — `react-hooks/set-state-in-effect` bunu hakli olarak
   * yakaladi. Cift olarak tutunca gecerlilik TURETILIYOR: sonuclar hangi
   * terime aitse yalnizca o terim yazilirken gosteriliyor. Yan fayda:
   * kullanici yazmaya devam ederken eski sonuclar bir an bile yanlis terimin
   * altinda gorunmuyor.
   */
  const [veri, setVeri] = useState<{ terim: string; sonuclar: BaslikArananSonuc[] } | null>(null);
  const [araniyor, setAraniyor] = useState(false);
  const [kapatilan, setKapatilan] = useState<string | null>(null);

  /**
   * ⚠️ YARIS KORUMASI — bu olmadan panel yanlis sonucu gosterir.
   *
   * Kullanici yazmaya devam ederken birden fazla istek ucusta olabiliyor ve
   * bunlar SIRASIZ donuyor: "mula" icin acilan sorgu, "mulakattan" icin
   * acilandan sonra donerse ekranda eski terime ait sonuclar kalir. Sayac
   * her istege bir numara veriyor; yalnizca en son numaranin cevabi yaziliyor.
   */
  const istekNo = useRef(0);

  useEffect(() => {
    const aranan = terim.trim();
    // Cok kisa: hicbir sey yapilmiyor. Eski sonuclar zaten TERIMLERINE bagli
    // oldugu icin kendiliginden gorunmez oluyor — temizlemeye gerek yok.
    if (aranan.length < ARAMA.enAzKarakter) return;

    const benimNo = ++istekNo.current;

    // Her tusa vurusta sorgu atmamak icin bekleme (ARAMA.bekleme).
    const zamanlayici = setTimeout(async () => {
      setAraniyor(true);
      const cevap = await baslikOnerileri(aranan);
      if (istekNo.current !== benimNo) return;

      /**
       * Hata ya da hiz siniri: panel SESSIZCE kapaniyor.
       * Oneri bir kolaylik; kullanicinin hikayesini yazmasini engellemesi
       * ya da ona hata mesaji gostermesi orantisiz olurdu.
       */
      setVeri({ terim: aranan, sonuclar: cevap.durum === "tamam" ? cevap.sonuclar : [] });
      setAraniyor(false);
    }, ARAMA.bekleme);

    return () => clearTimeout(zamanlayici);
  }, [terim]);

  const aranan = terim.trim();

  // Kullanici bu terim icin paneli kapattiysa geri acilmiyor.
  if (kapatilan !== null && kapatilan === aranan) return null;

  // Sonuclar YALNIZCA ait olduklari terim yaziliyken gecerli.
  const sonuclar = veri?.terim === aranan ? veri.sonuclar : [];
  if (sonuclar.length === 0) return null;

  const tamEslesme = sonuclar[0]?.tamEslesmeMi ? sonuclar[0] : null;
  const enCokYasayan = sonuclar.find((s) => s.yasayanSayisi !== null)?.yasayanSayisi ?? null;

  /**
   * TAM ESLESME — kullanici var olan basligin adini harfi harfine yazmis.
   *
   * Burada secilecek bir sey yok: paylastiginda zaten o basliga dusecek
   * (`gonderi.ts` slug uzerinden eslestiriyor). Liste gostermek gereksiz bir
   * karar yaratirdi; onun yerine tek cumlelik bir guvence veriliyor.
   */
  if (tamEslesme) {
    return (
      <div
        className="border-bende/25 bg-bende-zemin/50 mt-2.5 rounded-lg border px-3.5 py-3"
        aria-live="polite"
      >
        <p className="text-foreground text-sm">{t("oneriTamEslesme")}</p>
        {tamEslesme.yasayanSayisi !== null ? (
          <p className="text-muted-foreground mt-0.5 text-sm">
            {t("oneriSayi", { sayi: tamEslesme.yasayanSayisi })}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="border-border/70 mt-2.5 rounded-lg border" aria-live="polite">
      {/*
        ODAK CUMLESI — panelin asil isi bu satir, liste degil.
        Sayi varsa sayiyla (kanitin kendisi), yoksa sayisiz ama yine de
        "yalniz degilsin" diyen bir cumleyle.
      */}
      <p className="text-foreground px-3.5 pt-3 pb-1 text-sm font-medium">
        {enCokYasayan !== null
          ? t("oneriBaslikSayili", { sayi: enCokYasayan })
          : t("oneriBaslikSayisiz")}
      </p>

      <ul className="divide-border/60 divide-y">
        {sonuclar.map((s) => (
          <li key={s.kimlik}>
            <button
              type="button"
              onClick={() => onSec(s.metin, s.kimlik)}
              aria-label={t("oneriSec", { baslik: s.metin })}
              className="hover:bg-accent focus-visible:ring-ring flex w-full flex-col items-start gap-0.5 px-3.5 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:-outline-offset-2 focus-visible:outline-none"
            >
              <span className="text-sm">{s.metin}</span>
              {/* Sayi YALNIZCA esigi geciyorsa (11.2) — yoksa satir sessiz kaliyor. */}
              {s.yasayanSayisi !== null ? (
                <span className="text-muted-foreground text-xs">
                  {t("oneriSayi", { sayi: s.yasayanSayisi })}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      {/*
        CIKIS — panelin en onemli parcalarindan biri (Cialdini ch07).
        Gorunur, tiklanabilir ve hicbir sey kaybettirmiyor: yazdigi metin
        oldugu gibi duruyor, yalnizca panel kapaniyor.
      */}
      <div className="border-border/60 border-t px-3.5 py-2">
        <button
          type="button"
          onClick={() => setKapatilan(aranan)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded text-sm underline underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          {t("oneriYeniAc")}
        </button>
      </div>

      {/*
        Ekran okuyucuya arama durumu. GORSEL bir "yukleniyor" satiri bilerek
        YOK: 250 ms beklemeyle birlikte yazarken titreyen bir satir uretir ve
        listeyi goz onunde oynatir.
      */}
      <span className="sr-only" role="status">
        {araniyor ? t("oneriAraniyor") : ""}
      </span>
    </div>
  );
}
