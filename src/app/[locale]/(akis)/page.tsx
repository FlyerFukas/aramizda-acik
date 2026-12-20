import { KarsilamaMektubu } from "@/bilesenler/akis/KarsilamaMektubu";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { acikGrafik, dilAlternatifleri, jsonLdMetni, siteYapisalVerisi } from "@/lib/seo";
import { after } from "next/server";
import { Pin } from "lucide-react";
import { Fragment } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AkisDevami } from "@/bilesenler/akis/AkisDevami";
import { AkisAramasi } from "@/bilesenler/akis/AkisAramasi";
import { DuyguSuzgeci } from "@/bilesenler/akis/DuyguSuzgeci";
import { ResmiBaslikSeridi } from "@/bilesenler/akis/ResmiBaslikSeridi";
import { YanitKuyruguBolumu } from "@/bilesenler/akis/YanitKuyruguBolumu";
import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { KompozorAcmaDugmesi } from "@/bilesenler/kompozor/KompozorAcmaDugmesi";
import { auth } from "@/lib/auth";
import { okuyanKimlik } from "@/lib/auth/misafir";
import { Link } from "@/i18n/navigation";
import { hikayeAkisi, resmiBaslik, type AkisKapsami } from "@/lib/sorgular/akis";
import { gundemdekiBasliklar } from "@/lib/sorgular/gundem";
import { yanitBekleyenler } from "@/lib/sorgular/kuyruk";
import { bastakiKimlik } from "@/lib/sorgular/sabitleme";
import { duyguGecerliMi, SABIT_EN_COK } from "@/lib/yapilandirma";
import { kaynakSay } from "@/lib/kaynak";
import { dunyadanYayinla } from "@/lib/dunyadan-yayin";

/**
 * Ana ekran — HIKAYE AKISI (KARARLAR.md 22).
 *
 * ⚠️ BU EKRAN 18 EYLUL'DE DEGISTI. Eskiden baslik listesiydi (bir DIZIN);
 * dizin icerik degildir ve az icerikli bir uründe bos raf gibi okunuyordu.
 * Ilk ekranda artik insanlarin yazdigi seyin kendisi var. Baslik listesi
 * `/kesfet`e tasindi. Gerekce ve olculer: 22.2.
 *
 * KAYIT DUVARI YOK. Giris yapmadan her sey gorunur:
 *   - Kirilgan andaki kullaniciyi kayit formuyla karsilamak onu kaybetmektir
 *   - Ilk eylem OKUMAK (4.2) — okuma yetenegi utanc aninda tam, yazma yetenegi
 *     sifira yakin
 * 44.6: ust barda ve yazma dugmesinin ustunde bir "Uye ol" DUGMESI var; bu
 * bir duvar degil. Icerigin onune gecmiyor, okumak yine serbest.
 *
 * SIRALAMA: ters kronolojik, baska hicbir sinyal yok (22.4). "En cok ben de
 * alan" (9.3) ya da "senin icin" siralamasi yok ve olmayacak.
 */

/**
 * Akis HER ISTEKTE taze.
 *
 * Bu satir olmadan Next.js sayfayi derleme aninda uretip donduruyordu (build
 * ciktisinda "● /tr" — statik). Sonuc: veritabanina yeni hikaye dusse bile
 * ziyaretciye derleme anindaki liste gosterilir. Sessiz ve kotu bir hata:
 * canli bir akisin donmus olmasi.
 */
export const dynamic = "force-dynamic";

/**
 * Marka aramasinin karsiladigi sayfa (KARARLAR.md 73.3). Baslik `absolute`:
 * sablon "%s · marka" markayi iki kez yazdirirdi. Kanonik "/":
 * `?duygu=` suzgeci ve `?k=sticker` ayri sayfa sayilmasin.
 */
export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return {
    title: { absolute: t("anaBaslik") },
    description: t("anaAciklama"),
    alternates: dilAlternatifleri(locale, ""),
    openGraph: acikGrafik(locale, { title: t("anaBaslik"), description: t("anaAciklama") }),
  };
}

export default async function AkisSayfasi({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = await params;

  /**
   * TUZAK: `setRequestLocale` yalnizca layout'ta cagirmak YETMIYOR.
   *
   * Sayfa ve layout paralel render edilebiliyor; sayfa once calisirsa
   * `requestLocale` undefined kaliyor ve ceviri varsayilan dile duser.
   * Sonuc sessiz: `lang="en"` dogru gorunur, metinler Turkce cikar.
   */
  setRequestLocale(locale);

  const t = await getTranslations("Akis");
  const tSeo = await getTranslations("Seo");

  const oturum = await auth.api.getSession({ headers: await headers() });
  const kullaniciKimlik = oturum?.user?.id ?? null;

  /**
   * DUYGU SUZGECI (KARARLAR.md 44.5). Adresten geliyor, yani guvenilmez:
   * listede olmayan deger suzgecsiz akisa dusuyor, hata vermiyor.
   *
   * SUZGEC ACIKKEN kuyruk ve resmi serit GIZLI: kisi "yalnizca bu duyguyu
   * okumak" istedi; ust tarafta baska duygularin kartlari bu istegi bozar.
   */
  const { duygu: hamDuygu, k: hamKaynak } = await searchParams;
  // Sticker QR'u `?k=sticker` (KARARLAR.md 51.7): yanit gittikten sonra say.
  if (hamKaynak) {
    const basliklar = await headers();
    after(() => kaynakSay(hamKaynak, basliklar));
  }
  /**
   * DUNYADAN YAYINI (KARARLAR.md 52): Hobby cron'u gunde bir calistigi icin
   * 10 dakikalik aralik ana sayfa istegine bagli. Yalnizca canlida; kilit ve
   * karar `lib/dunyadan-yayin.ts`te. Yanit gittikten sonra calisiyor.
   */
  after(() => dunyadanYayinla());
  const duygu = typeof hamDuygu === "string" && duyguGecerliMi(hamDuygu) ? hamDuygu : null;
  const kapsam: AkisKapsami = duygu ? { tur: "herkes", duygu } : { tur: "herkes" };

  /**
   * YANIT KUYRUGU yalnizca oturumlu kullaniciya (KANCA-DONGUSU.md 7.1):
   * kuyruk izleyicinin KENDI hikayelerini disarida birakmak zorunda ve bu
   * filtre kimlik olmadan uygulanamaz. Oturumsuz gostermek, yazara "kimse
   * seninle ilgilenmedi" ekranini gostermek demek olurdu.
   */
  // Isaret durumu misafirde de gorunsun (46.5); `girisVarMi` yine oturumdan.
  const okuyan = await okuyanKimlik(kullaniciKimlik);
  const [ilkSayfa, bekleyenler, resmi, gundem, sabitler, bastaki] = await Promise.all([
    hikayeAkisi(okuyan, null, undefined, kapsam),
    kullaniciKimlik && !duygu ? yanitBekleyenler(kullaniciKimlik) : Promise.resolve([]),
    duygu ? Promise.resolve(null) : resmiBaslik(),
    // Arama seridi bosken oneri (47.1): gercek kisilerin gundemi, liderlik tablosu degil.
    gundemdekiBasliklar(undefined, kullaniciKimlik),
    // SABITLENENLER (62): suzgec acikken bolum yok, hikaye akista kendi yerinde.
    duygu ? Promise.resolve(null) : hikayeAkisi(okuyan, null, SABIT_EN_COK, { tur: "sabit" }),
    duygu ? Promise.resolve(null) : bastakiKimlik(),
  ]);
  // EN BASTAKI YAZI (80): sabitlerden biri, sayfanin tepesinde ve buyuk.
  const bastakiHikaye = sabitler?.hikayeler.find((h) => h.kimlik === bastaki) ?? null;
  const digerSabitler = sabitler?.hikayeler.filter((h) => h.kimlik !== bastaki) ?? [];

  /*
    GUNUN SORUSU ACILISTA TEPEDE DEGIL (KARARLAR.md 74, Furkan 19 Kasim:
    "acilista ilk 2 soruyu asagilara al, tepede durmasin"). En yeni oldugu icin
    akisin basina dusuyordu; ilk sayfada ilk bes kartin icindeyse besinci
    karttan sonraya iniyor. Sira degismiyor, yalniz soru kutusu asagi kayiyor;
    hikayelerin kendi aralarindaki ters kronolojik sira (22.4) aynen duruyor.
  */
  const SORU_EN_ERKEN = 5;
  const akisKartlari = [...ilkSayfa.hikayeler];
  const soruYeri = akisKartlari.findIndex((h) => h.resmiMi);
  if (soruYeri > -1 && soruYeri < SORU_EN_ERKEN) {
    const [soru] = akisKartlari.splice(soruYeri, 1);
    akisKartlari.splice(Math.min(SORU_EN_ERKEN, akisKartlari.length), 0, soru);
  }

  return (
    /*
      `min-h-svh` (66.13): akis akarak geliyor; ilk boyamada main kisa kalinca
      alt bar ekranin icinde baslayip icerik gelince asagi itiliyordu (CLS
      0.2). Main en az bir ekran boyu: alt bar bastan ekran disinda.
    */
    <main className="mx-auto min-h-svh w-full max-w-2xl flex-1 px-5 py-8 sm:py-12">
      {/* 73.3: site adi + kurulus; arama sonucundaki "site adi" satiri buradan. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdMetni(siteYapisalVerisi(locale, tSeo("anaAciklama"))),
        }}
      />
      {bastakiHikaye ? (
        <section
          aria-label={t("bastakiYazi")}
          className="border-border bg-pembe-yuzey mb-10 rounded-xl border px-4 pt-5 pb-1 sm:px-7 sm:pt-6"
        >
          <p className="text-bende font-heading mb-3 flex items-center gap-2 text-[1.25rem] font-bold">
            <Pin aria-hidden="true" className="size-5" />
            {t("bastakiYazi")}
          </p>
          <div>
            <HikayeKarti
              hikaye={bastakiHikaye}
              girisVarMi={kullaniciKimlik !== null}
              buyuk
              baslikBaglami={{
                metin: bastakiHikaye.baslikMetni,
                yol: bastakiHikaye.baslikYolu,
                kanitSayisi: bastakiHikaye.baslikKanitSayisi,
              }}
            />
          </div>
        </section>
      ) : null}
      {kullaniciKimlik === null ? <KarsilamaMektubu /> : null}
      {/*
        SAYFA ADI (erisilebilirlik K03, 27 Ekim 2026, Furkan onayi): ana sayfada
        gorunur h1 yoktu, ilk kez gelen "neredeyim, bu ne?" sorusuna cevap
        bulamiyordu. Menudeki ad ("Akis") ile ayni kelime (K04); altinda tek
        cumlelik ne-ise-yarar (slogan). Sakin ve kucuk: akisin onune gecmez.
      */}
      <h1 className="font-heading text-[2.75rem] leading-none font-bold tracking-[-0.02em]">
        {t("sayfaBasligi")}
      </h1>
      <p className="text-muted-foreground mt-2 mb-7 text-[0.9375rem]">{t("sayfaAciklamasi")}</p>

      {/*
        DUYGU SUZGECI — SAYFANIN EN USTUNDE, herkes icin (KARARLAR.md 45.1).
        Eskiden akisin ustundeydi, yani kuyrugun ve resmi seridin ALTINDA:
        oturum acikken ekranin ortasina, kuyruk uzunsa dibine iniyordu.
        Oturumsuz ziyaretcide kuyruk olmadigi icin ustteydi; ayni sayfa iki
        kisiye iki duzenle gorunuyordu.
      */}
      <DuyguSuzgeci secili={duygu} />

      {/* ARAMA SERIDI (KARARLAR.md 47.1) — suzgecin hemen altinda. */}
      <div className="mt-3">
        <AkisAramasi gundem={gundem} />
      </div>

      {/*
        SABITLENENLER (KARARLAR.md 62) — yonetici `/yonetim`den en fazla uc
        hikaye sabitleyebiliyor. Akisin ICINDE degil USTUNDE, etiketli ayri
        bir kutuda; akisin kendisi ters kronolojik kaliyor ve sabit hikaye
        orada ikinci kez gorunmuyor.
      */}
      {digerSabitler.length > 0 ? (
        <section aria-labelledby="sabitlenenler" className="mt-8">
          <h2
            id="sabitlenenler"
            className="font-heading text-foreground flex items-center gap-1.5 text-[1.2rem] font-bold"
          >
            <Pin aria-hidden="true" className="text-primary size-4" />
            {t("sabitlenenler")}
          </h2>
          <div className="border-border bg-muted/30 mt-2 rounded-xl border px-4 pt-6 pb-1 sm:px-5">
            {digerSabitler.map((h) => (
              <HikayeKarti
                key={h.kimlik}
                hikaye={h}
                girisVarMi={kullaniciKimlik !== null}
                baslikBaglami={{
                  metin: h.baslikMetni,
                  yol: h.baslikYolu,
                  kanitSayisi: h.baslikKanitSayisi,
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className={digerSabitler.length > 0 ? "mt-10" : "mt-8"}>
        {akisKartlari.length > 0 ? (
          <>
            {akisKartlari.map((h, i) => (
              <Fragment key={h.kimlik}>
                <HikayeKarti
                  hikaye={h}
                  girisVarMi={kullaniciKimlik !== null}
                  baslikBaglami={{
                    metin: h.baslikMetni,
                    yol: h.baslikYolu,
                    kanitSayisi: h.baslikKanitSayisi,
                  }}
                />
                {/*
                  YANIT KUYRUGU — AKISIN ILK UC KARTINDAN SONRA (KARARLAR.md 46.7).

                  Eskiden akisin USTUNDEYDI: oturum acan kisi en yeni hikayeyi
                  degil kuyrugu goruyordu ("giristen sonra son yazilan
                  gorunmuyor"). En yeni hikaye her zaman en ustte; kuyruk hemen
                  arkasinda, gorunur ama onu itmeden.

                  ⚠️ Akisin SIRASINA karismiyor (22.4): ayri bir kutu, kendi
                  basligi ve yazar korumasiyla. Kartlarin arasina degil,
                  sabit bir noktaya konuyor.
                */}
                {i === Math.min(2, akisKartlari.length - 1) && bekleyenler.length > 0 ? (
                  <div className="my-8">
                    <YanitKuyruguBolumu satirlar={bekleyenler} />
                  </div>
                ) : null}
              </Fragment>
            ))}

            {/*
              SONSUZ KAYDIRMA — ama sonu olan (22.3). Ilk parti yukarida
              sunucuda basildi; devami bu bilesende. Icerik bitince akis
              biter, oneriyle doldurulmaz.
            */}
            {/*
              RESMI BASLIK (KARARLAR.md 14.2 · C2 · 74) — geri bildirim kanali.
              74 (Furkan, 19 Kasim: "acilista tepede durmasin"): akisin
              USTUNDEN ilk sayfanin SONUNA indi. Hala ayri, farkli gorunen bir
              kutu; akisin sirasina karismiyor (22.4), siralama ayricaligi yok.
            */}
            {resmi ? (
              <div className="my-10">
                <ResmiBaslikSeridi baslik={resmi} />
              </div>
            ) : null}

            {/*
              `key`: suzgec degisince devam bileseni SIFIRDAN kuruluyor.
              Yoksa onceki suzgecte yuklenmis kartlar ve imlec yeni akisin
              altina eklenirdi.
            */}
            <AkisDevami
              key={duygu ?? "hepsi"}
              baslangicImleci={ilkSayfa.sonrakiImlec}
              kapsam={kapsam}
            />
          </>
        ) : duygu ? (
          /*
            SUZGEC BOS — on bir duygunun hepsi cip (46.2), altinda hikaye
            olmayanlar da. "Kimse yazmamis" DEMIYOR (Cialdini ch04); cikis
            yolu veriyor.
          */
          <div className="border-border/60 rounded-xl border border-dashed px-6 py-12 text-center">
            <p className="text-pretty">{t("suzgecBos")}</p>
            <Link
              href="/"
              className="text-foreground mt-3 inline-block text-sm underline underline-offset-4"
            >
              {t("suzgecTemizle")}
            </Link>
          </div>
        ) : (
          /*
            BOS DURUM — "Henuz kimse yazmamis" YASAK: asagi yonlu sosyal kanit
            yazmamayi normallestirir (Cialdini ch04 anti-deseni). Sayi yok,
            yalnizca davet.
          */
          <div className="border-border/60 rounded-xl border border-dashed px-6 py-12 text-center">
            <p className="text-pretty">{t("bosDurum")}</p>
          </div>
        )}
      </section>

      {/*
        Ozerklik korumasi (KANCA-DONGUSU.md 4.3): her davranis talebinde
        "istersen yapma" secenegi acikca soyleniyor. Akisin ALTINDA duruyor —
        ustte olsaydi icerigi geciktiren bir karsilama metni olurdu.
      */}
      <p className="text-muted-foreground mt-10 text-center text-sm text-pretty">{t("ozerklik")}</p>

      {/* Her ekranda ulasilabilir yazma dugmesi (KARARLAR.md 6.4) */}
      <KompozorAcmaDugmesi girisVarMi={kullaniciKimlik !== null} />
    </main>
  );
}
