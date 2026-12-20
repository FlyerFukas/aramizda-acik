import type { Metadata } from "next";
import { SeritIzi } from "@/bilesenler/baslik/SeritIzi";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { PaylasDugmesi } from "@/bilesenler/baslik/PaylasDugmesi";
import { TakipDugmesi } from "@/bilesenler/baslik/TakipDugmesi";
import { dilliYol } from "@/i18n/yol";
import { KompozorAcmaDugmesi } from "@/bilesenler/kompozor/KompozorAcmaDugmesi";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { okuyanKimlik } from "@/lib/auth/misafir";
import { Link } from "@/i18n/navigation";
import {
  baslikGetir,
  baslikHikayeleri,
  baslikTakipEdiliyorMu,
  universiteKaniti,
} from "@/lib/sorgular/baslik";
import { benzerHikayeler } from "@/lib/sorgular/benzer";
import { acikGrafik, baslikYapisalVerisi, dilAlternatifleri, jsonLdMetni, MARKA } from "@/lib/seo";
import { slugYolu } from "@/lib/slug";

/**
 * Baslik sayfasi — urunun sosyal kanit birimi (KANCA-DONGUSU.md 5.2).
 *
 * "Mulakattan elendim" basligi, altinda 212 hikaye ile KANITIN KENDISIDIR.
 * Sayfanin tek isi bunu gostermek.
 *
 * Her istekte taze: yanit bekleyen hikayeler one aliniyor, o siralama
 * eskiyemez (kuzey yildizi).
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/baslik/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const baslik = await baslikGetir(slug);

  if (!baslik) return {};
  const t = await getTranslations({ locale, namespace: "Seo" });

  /**
   * Aciklama kanit diliyle: arama sonucunda da "yalniz degilsin" sinyali
   * versin (73.1). Eskiden esik altinda aciklama basligin AYNISIYDI
   * ("Dusunceler"), arama sonucunda tiklamak icin hicbir sebep yoktu.
   * Sayi YALNIZ esik ustunde: az sayi karsi-kanit (9.8). Dile gore: `/en`
   * eskiden Turkce cumle basiyordu.
   */
  const aciklama =
    baslik.yasayanSayisi !== null
      ? t("baslikAciklamaSayili", { metin: baslik.metin, sayi: baslik.yasayanSayisi })
      : t("baslikAciklama", { metin: baslik.metin });

  return {
    title: baslik.metin,
    description: aciklama,
    // Kanonik GERCEK slug'la: eski/eksik metinli adresler ayni sayfaya toplanir.
    alternates: dilAlternatifleri(locale, `/baslik/${slugYolu(baslik.metin, baslik.kimlik)}`),
    openGraph: acikGrafik(locale, {
      title: `${baslik.metin} · ${MARKA}`,
      description: aciklama,
      type: "article",
      // 73.6: kendi gorseli; verilmezse genel gorsel bunu eziyor.
      gorselYolu: `/baslik/${slugYolu(baslik.metin, baslik.kimlik)}/opengraph-image`,
    }),
  };
}

export default async function BaslikSayfasi({ params }: PageProps<"/[locale]/baslik/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const baslik = await baslikGetir(slug);
  if (!baslik) notFound();

  // Oturum: kullanicinin kendi "ben de" isaretlerini gostermek icin.
  // Giris yapmamis ziyaretci de sayfayi goruyor (KARARLAR.md 11.3).
  const oturum = await auth.api.getSession({ headers: await headers() });

  const izleyen = oturum?.user.id ?? null;
  // Isaret durumu misafirde de gorunsun (46.5). Uyelik kararlari `izleyen`den.
  const okuyan = await okuyanKimlik(izleyen);
  const [t, tKonu, hikayeler, takipEdiliyor, universiteSayisi, benzerler] = await Promise.all([
    getTranslations("Baslik"),
    getTranslations("Konu"),
    baslikHikayeleri(baslik.kimlik, okuyan),
    baslikTakipEdiliyorMu(baslik.kimlik, izleyen),
    universiteKaniti(baslik.kimlik, izleyen),
    benzerHikayeler(baslik, izleyen),
  ]);

  /**
   * 73.2: forum yapisal verisi. Yazar etiketi SABIT (anonim/uye): ad, rumuz,
   * kullanici adi bu fonksiyona hic verilmiyor. Hikayeler ayni sorgudan,
   * yani sayfada gorunenin aynisi (gizlenmis icerik zaten yok).
   */
  const tSeo = await getTranslations("Seo");
  const yapisalVeri = baslikYapisalVerisi({
    dil: locale,
    yol: `/baslik/${slugYolu(baslik.metin, baslik.kimlik)}`,
    baslikMetni: baslik.metin,
    hikayeler: hikayeler.map((h) => ({
      kimlik: h.kimlik,
      tekCumle: h.tekCumle,
      govde: h.govde,
      olusturmaTarihi: h.olusturmaTarihi,
      ornekMi: h.ornekMi,
      resmiMi: h.resmiMi,
      anonimMi: h.yazarAdi === null,
    })),
    yazarEtiketleri: { anonim: tSeo("yazarAnonim"), uye: tSeo("yazarUye") },
  });

  return (
    /*
      `pb-28`: yazma dugmesi sagda altta SABIT (KompozorAcmaDugmesi). Sayfanin
      son kartinin menusu de sagda; dipte o dugmenin altinda kaliyordu.
    */
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-10 pb-28 sm:pt-14">
      {yapisalVeri ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdMetni(yapisalVeri) }}
        />
      ) : null}
      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -mx-1 inline-block rounded px-1 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        ← {t("geriDon")}
      </Link>

      <header className="mt-6">
        {/*
          Baslik ve takip dugmesi AYNI SATIRDA, dugme ikincil agirlikta.

          Takip bu sayfanin asil eylemi degil — asil eylem okumak ve
          yanitlamak. Dugmeye birincil agirlik verilseydi okuma akisinin onune
          gecerdi. Yine de basligin YANINDA duruyor, cunku takip edilen sey
          baslik; sayfanin dibine konsaydi neyi takip ettigi belirsizlesirdi.
        */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <h1 className="font-heading text-[2.125rem] leading-[1.08] font-bold tracking-[-0.015em] text-balance sm:text-[2.75rem]">
            {baslik.metin}
          </h1>
          <div className="flex items-center gap-2">
            {/* PAYLAS (51.4): story karti METINSIZ — baslik + esikli sayi. */}
            <PaylasDugmesi
              baslikMetni={baslik.metin}
              kartYolu={dilliYol(locale, `/baslik/${slug}/hikaye-karti`)}
            />
            <TakipDugmesi
              baslikKimlik={baslik.kimlik}
              baslangicTakip={takipEdiliyor}
              girisVarMi={Boolean(oturum?.user)}
            />
          </div>
        </div>
        {/*
          Sayac KANIT diliyle (KARARLAR.md 9.8):
            YANLIS  "212 entry"
            DOGRU   "Bunu yasayan 212 kisi"
          Esik altindaysa sayi yerine tazelik — az sayi karsi-kanit uretir.
        */}
        {/*
          ⚠️ `id="baslik-sayaci"` BIR TUTAMAK — silme.

          Testler once `h1 + p` ile tutunuyordu; takip dugmesi eklenip h1 bir
          `div` icine alininca o secici sessizce gecersizlesti. Yapiya degil
          ADA tutunmak, ayni kirilmanin tekrarini engelliyor
          (ayni ders: `#basliklar`, HANDOFF 18 Eylul).
        */}
        <p id="baslik-sayaci" className="text-muted-foreground mt-1.5 text-base tabular-nums">
          {baslik.yasayanSayisi !== null
            ? t("yasayanSayisi", { sayi: baslik.yasayanSayisi })
            : t("yeniAcilmis")}
        </p>
        {/*
          BASLIK DALI (KARARLAR.md 70.1): her kisi bir serit. Sayiyla AYNI esik
          (`yasayanSayisi` esik altinda null): ikisi birlikte gorunur ya da gizlenir.
        */}
        <SeritIzi
          sayi={baslik.yasayanSayisi}
          anahtar={`dal-${baslik.kimlik}`}
          genislik={640}
          yukseklik={40}
          enFazla={72}
          aralik={9}
          className="mt-3 block h-auto max-w-full"
        />

        {/*
          ── BENZERLIK KANITI (KARARLAR.md 32.3) ─────────────────────────

          "Bunu yasayan 9 kisi" iyi; "senin universitenden 5 kisi" cok daha
          guclu — Cialdini ch04'te sosyal kanitin en guclu bicimi BENZERLIK
          temelli olanidir ve urunun mekanizmasi tam olarak bu.

          ⚠️ SAYI YOKSA SATIR DA YOK. `universiteKaniti` esigi (5) gecmeyen
          her durumda `null` donuyor: universitesini soylememis ziyaretci,
          esik alti sayi, kendi hikayesinden baska hikaye olmamasi. Burada
          "senin universitenden kimse yok" demek iki kat zararli olurdu —
          hem asagi yonlu sosyal kanit (11.2) hem de kucuk bir odayi
          isaret etmek.

          ⚠️ BU SATIR BIR GONDERIYE AIT DEGIL, BASLIGA AIT. Universite
          hicbir gonderide gosterilmiyor (32.3 kisit 2) ve gosterilmeyecek:
          gosterme aliskanligi kurulursa anonim gonderi YOKLUGUYLA dikkat
          ceker. Buradaki sey bir kisi hakkinda degil, bir TOPLAM.
        */}
        {universiteSayisi !== null ? (
          <p className="text-bende mt-1 text-base tabular-nums">
            {t("universiteKaniti", { sayi: universiteSayisi })}
          </p>
        ) : null}
      </header>

      <section className="mt-8">
        {hikayeler.length > 0 ? (
          hikayeler.map((h) => (
            <HikayeKarti key={h.kimlik} hikaye={h} girisVarMi={Boolean(oturum?.user)} />
          ))
        ) : (
          <p className="text-muted-foreground">{t("bosDurum")}</p>
        )}
      </section>

      {/*
        ── BENZER HIKAYELER (KARARLAR.md 38.3) ─────────────────────────────

        SAYFANIN DIBINDE, YANINDA DEGIL. Furkan "altta ya da sagda solda"
        dedi; alt secildi. Yan sutun okurken goz hizasinda durur ve dikkati
        okunan hikayeden ceker — ilgili-icerik bolumunu bir motora ceviren
        sey tam olarak bu. Dipte ise yalnizca sayfayi BITIREN goruyor:
        epizodun sonu (Kahneman ch11, zirve-son), bir sonraki kanit.

        ⚠️ BOS ISE BOLUM YOK. "Benzer hikaye bulunamadi" demek asagi yonlu
        sosyal kanit olurdu (11.2) — "demek bu alanda kimse yazmamis".
        ⚠️ SAYI YOK, "DAHA FAZLA" YOK. Uc kart ve bolum biter (22.3).
      */}
      {benzerler.length > 0 ? (
        <section
          aria-labelledby="benzer-hikayeler"
          className="border-border/60 mt-14 border-t pt-10"
        >
          <h2 id="benzer-hikayeler" className="text-xl font-semibold">
            {t("benzerBaslik")}
          </h2>
          <p className="text-muted-foreground mt-1 mb-6 text-sm text-pretty">
            {baslik.konu
              ? t.rich("benzerKonuAciklama", {
                  konu: tKonu(baslik.konu),
                  // Konu adi kesfetteki filtreye gidiyor: bir sonraki adim
                  // KULLANICININ secimi, sayfanin dayatmasi degil.
                  baglanti: (parca) => (
                    <Link
                      href={`/kesfet?konu=${baslik.konu}`}
                      className="text-baglanti font-medium underline-offset-4 hover:underline"
                    >
                      {parca}
                    </Link>
                  ),
                })
              : t("benzerAciklama")}
          </p>
          {benzerler.map((h) => (
            <HikayeKarti
              key={h.kimlik}
              hikaye={h}
              girisVarMi={izleyen !== null}
              baslikBaglami={{
                metin: h.baslikMetni,
                yol: h.baslikYolu,
                kanitSayisi: h.baslikKanitSayisi,
              }}
            />
          ))}
        </section>
      ) : null}

      {/*
        Baslik metni hazir geliyor: kullanici "hangi basliga yazacagim"
        karariyla ugrasmiyor, dogrudan duygu etiketine geciyor.

        ⚠️ KIMLIK DE VERILIYOR. Yalnizca metin verildiginde gonderi, ayni adi
        tasiyan YENI bir basliga dusebiliyordu (KARARLAR.md 23.5) — ve bu,
        kullanicinin okudugu basligin sayfasinda dururken oluyordu.
      */}
      <KompozorAcmaDugmesi
        baslikMetni={baslik.metin}
        baslikKimlik={baslik.kimlik}
        girisVarMi={Boolean(oturum?.user)}
      />
    </main>
  );
}
