import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BaslikKarti } from "@/bilesenler/akis/BaslikKarti";
import { KanitCumlesi } from "@/bilesenler/akis/KanitCumlesi";
import { BaslikAramasi } from "@/bilesenler/kesfet/BaslikAramasi";
import { GundemBolumu } from "@/bilesenler/kesfet/GundemBolumu";
import { KonuCipleri } from "@/bilesenler/kesfet/KonuCipleri";
import { Link } from "@/i18n/navigation";
import { KompozorAcmaDugmesi } from "@/bilesenler/kompozor/KompozorAcmaDugmesi";
import { KendiligindenTazele } from "@/bilesenler/ortak/KendiligindenTazele";
import { auth } from "@/lib/auth";
import { gundemBasliklari, haftalikKanit } from "@/lib/sorgular/akis";
import { gundemdekiBasliklar } from "@/lib/sorgular/gundem";
import { KONULAR, type Konu } from "@/lib/yapilandirma";
import { acikGrafik, dilAlternatifleri, MARKA } from "@/lib/seo";

/**
 * Kesfet — baslik listesi (KARARLAR.md 22.6).
 *
 * BU EKRAN ESKIDEN ANA EKRANDI. 22.2: baslik listesi bu urunun sosyal kanit
 * BIRIMI ama bir DIZIN; dizin icerik degildir ve az icerikli bir uründe bos
 * raf gibi okunuyordu. Ana ekran artik hikaye akisi, dizin buraya tasindi.
 *
 * Kaldirilmadi cunku: baslik sayfalari organik trafigin ana kaynagi olacak ve
 * B1 (kompozorde benzer baslik onerisi) ayni altyapiyi kullanacak.
 *
 * KAYIT DUVARI YOK (5.1): giris yapmadan her sey gorunur.
 */
/**
 * ⚠️ Bu sayfa site haritasinda ve INDEKSLENIYOR (C1 · §29).
 *
 * Aciklama metni arama sonucunda gorunen satir: urunun ne oldugunu bir
 * cumlede soylemek zorunda. "Basliklar" gibi bir baslik, sonucu tiklanmaz
 * yapar.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/kesfet">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Seo");
  /**
   * 73.1: sayfadaki baslik ("Su an konusulanlar") arama sonucunda bir sey
   * anlatmiyordu; arama metni ayri. Kanonik suzgecsiz `/kesfet`: konu
   * suzgecleri ayni listenin dilimleri, ayri sayfa sayilmasin.
   */
  return {
    title: t("kesfetBaslik"),
    description: t("kesfetAciklama"),
    alternates: dilAlternatifleri(locale, "/kesfet"),
    openGraph: acikGrafik(locale, {
      title: `${t("kesfetBaslik")} · ${MARKA}`,
      description: t("kesfetAciklama"),
    }),
  };
}

export const dynamic = "force-dynamic";

export default async function KesfetSayfasi({
  params,
  searchParams,
}: PageProps<"/[locale]/kesfet">) {
  const { locale } = await params;

  /**
   * TUZAK: `setRequestLocale` yalnizca layout'ta cagirmak YETMIYOR.
   * Sayfa ve layout paralel render edilebiliyor; sayfa once calisirsa
   * ceviri varsayilan dile duser ve hata vermeden Turkce metin Ingilizce
   * sayfada cikar.
   */
  setRequestLocale(locale);

  const t = await getTranslations("Akis");
  const tKesfet = await getTranslations("Kesfet");
  const tGez = await getTranslations("Gezinme");
  const oturum = await auth.api.getSession({ headers: await headers() });
  const girisVarMi = Boolean(oturum?.user);

  /**
   * KONU FILTRESI URL'DE (KARARLAR.md 32.1).
   *
   * ⚠️ GECERSIZ DEGER SESSIZCE "TUMU"YE DUSUYOR, hata vermiyor. Parametre
   * elle yazilabiliyor ya da eski bir baglantidan gelebiliyor; kullaniciya
   * "gecersiz konu" ekrani gostermek, bir gezinme kolayligini bir hata
   * mesajina cevirmek olurdu. `KONULAR` disindaki hicbir deger sorguya
   * girmiyor — filtre `z.enum` gibi burada daraltiliyor.
   */
  const { konu: ham } = await searchParams;
  const konu: Konu | null =
    typeof ham === "string" && (KONULAR as readonly string[]).includes(ham) ? (ham as Konu) : null;

  const [kanit, basliklar, gundem] = await Promise.all([
    haftalikKanit(),
    gundemBasliklari(konu ?? undefined),
    gundemdekiBasliklar(konu ?? undefined, oturum?.user?.id ?? null),
  ]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      {/*
        KONU SUZGECI — SAYFANIN EN USTUNDE (KARARLAR.md 45.6), ana sayfadaki
        duygu suzgeciyle ayni yerde ve ayni parcadan.
      */}
      <KonuCipleri secili={konu} />

      {kanit ? (
        <div className="mt-8">
          <KanitCumlesi kanit={kanit} />
        </div>
      ) : null}

      {/*
        GUNDEM (45.5) — gercek kisilerin son gunlerde yazdigi basliklar.
        Konu seciliyse o konuya daraliyor; bossa hic cizilmiyor.
      */}
      {gundem.length > 0 ? (
        <div className="mt-8">
          <GundemBolumu basliklar={gundem} />
        </div>
      ) : null}

      {/*
        ARAMA (B4) — gundem listesini SARIYOR, degistirmiyor.

        ⚠️ Liste sunucuda render ediliyor ve `children` olarak geciyor:
        arama kutusuna dokunmak onu KAYBETTIRMIYOR, yalnizca gizliyor.
        Kullanici yazmaktan vazgecerse geldigi yere donmus oluyor.

        ⚠️ Arama altyapisi B1 ile AYNI (`baslikAra`). Ikinci bir arama
        mantigi yazmak, iki yerin zamanla ayrisip ayni sorguya farkli cevap
        vermesi demekti.
      */}
      {/*
        ⚠️ CIPLER ARAMANIN USTUNDE, ICINDE DEGIL.

        `BaslikAramasi` arama yazilirken `children`i gizliyor. Cipler onun
        icinde olsaydi arama kutusuna dokunan kisi filtresini de kaybetmis
        gorunurdu — oysa filtre URL'de duruyor. Ikisi ayri eksen: cipler
        NEYIN listelendigini, arama ONUN ICINDE ne aradigini belirliyor.
      */}
      <div className="mt-8">
        <BaslikAramasi>
          <section>
            {basliklar.length > 0 ? (
              <>
                <h1 className="font-heading text-foreground text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em]">
                  <span className="text-muted-foreground mb-2 block font-mono text-xs font-medium tracking-[0.08em] uppercase">
                    {tGez("kesfet")}
                  </span>{" "}
                  {t("baslikListesiBasligi")}
                </h1>
                {/*
              ⚠️ `id="basliklar"` BIR TUTAMAK — silme.

              Baslik listesi 18 Eylul'de ana ekrandan buraya tasinirken bu
              kimlik dusmustu. Yedi e2e dosyasi listeye buradan tutunuyor ve
              hepsi "liste bossa atla" korumasiyla yazilmis: kimlik gidince
              testler DUSMEDI, SESSIZCE ATLANDI. Bir kosuda 34 test birden
              karanliga dustu ve bunu kimse fark etmedi.
            */}
                <ul id="basliklar" className="divide-border/60 -mx-4 mt-2 divide-y">
                  {basliklar.map((b) => (
                    <BaslikKarti key={b.kimlik} baslik={b} />
                  ))}
                </ul>
              </>
            ) : (
              /*
            BOS DURUM — dikkat.

            "Henuz kimse yazmamis" YASAK: asagi yonlu sosyal kanit, yazmamayi
            normallestirir (Cialdini ch04 anti-deseni). Sayi da vermiyoruz.
            Yalnizca davet ve yalnizlik karsiti cumle.
          */
              <div className="border-border/60 rounded-xl border border-dashed px-6 py-12 text-center">
                {/*
              ⚠️ FILTRELIYKEN BASKA CUMLE — ve sebebi onemli.

              Filtre acikken genel bos durum cumlesini gostermek kullaniciya
              SITENIN TAMAMI bos gibi okunur; oysa yalnizca bu konuda baslik
              yok. Yanlis bir bosluk izlenimi bu urunde en pahali sinyal.

              ⚠️ METIN INSANLAR HAKKINDA DEGIL FILTRE HAKKINDA. "Bu konuda
              henuz kimse yazmamis" YASAK olurdu — asagi yonlu sosyal kanit
              (Cialdini ch04 anti-deseni) yazmamayi normallestirir. Cumle
              yoklugu degil DARALTMAYI anlatiyor ve cikis yolunu veriyor.
            */}
                <p className="text-pretty">{konu ? tKesfet("konuBos") : t("bosDurum")}</p>
                {konu ? (
                  <Link
                    href="/kesfet"
                    className="text-muted-foreground hover:text-foreground mt-3 inline-block text-sm underline underline-offset-4 transition-colors"
                  >
                    {tKesfet("konuTumunuGoster")}
                  </Link>
                ) : null}
              </div>
            )}
          </section>
        </BaslikAramasi>
      </div>

      {/*
        KENDILIGINDEN TAZELEME (57): sayfa acikken yeni hikaye ya da yanit
        gelince Gundem ve "Su an konusulanlar" yenilemeden degisiyor.
      */}
      <KendiligindenTazele />

      {/* Her ekranda ulasilabilir yazma dugmesi (KARARLAR.md 6.4) */}
      {/* Oturumsuz ziyaretcide dugmenin ustunde "Uye ol" (44.6). */}
      <KompozorAcmaDugmesi girisVarMi={girisVarMi} />
    </main>
  );
}
