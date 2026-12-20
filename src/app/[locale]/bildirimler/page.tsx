import { and, eq, lte } from "drizzle-orm";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { kuyrukIsle } from "@/lib/bildirim/gonder";
import { takipIsleriniIsle } from "@/lib/bildirim/takip";
import { db } from "@/lib/db";
import { bildirim } from "@/lib/db/schema";
import { bildirimListesi, type BildirimOzeti } from "@/lib/sorgular/bildirim";

/**
 * Bildirim sayfasi — KANCA-DONGUSU.md 6.
 *
 * Bu ekran bir GOREV LISTESI DEGIL. Her satir, birinin kullaniciya ulastigini
 * soyluyor: "ben de yasadim", "hikayene yanit var". Bu yuzden burada
 * temizlenecek kutu, biriken is, "hepsini kapat" baskisi yok.
 */

/**
 * ⚠️ `noindex` — 19 Eylul'de EKLENDI, oncesinde YOKTU.
 *
 * Bu sayfanin her satiri birinin kullaniciya ulastigini soyluyor: kime "ben
 * de" dendigi, hangi hikayeye yanit geldigi. Kisiye ozel ve oturum
 * arkasinda — ama metadata hic tanimlanmadigi icin arama motoruna karsi
 * ACIK BIRAKILMISTI. `/ayarlar`, `/ben` ve `/moderasyon` kapaliyken burasi
 * unutulmustu.
 *
 * Oturum kapisi zaten var; `noindex` ikinci kemer: baslik ve adres bile
 * disari sizmasin.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/bildirimler">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Bildirim");
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

/**
 * Her istekte taze — bildirim tanimi geregi eskimemeli.
 * Ayrica sayfa oturum okuyor; onbelleklenmesi zaten mumkun degil.
 */
export const dynamic = "force-dynamic";

export default async function BildirimlerSayfasi({ params }: PageProps<"/[locale]/bildirimler">) {
  const { locale } = await params;
  // Layout'ta cagirmak YETMIYOR: sayfa ve layout paralel render ediliyor.
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });

  const kullaniciKimlik = oturum!.user.id;

  /**
   * ⚠️ TAKIP FAN-OUT'U — LISTEDEN ONCE, `after` ICINDE DEGIL.
   *
   * Digerlerinden farki su: bu adim bildirim satirlarini URETIYOR. `after`'a
   * konsaydi satir bu render'dan SONRA olusurdu ve takipci, takip ettigi
   * basliktaki hikayeyi ancak BIR SONRAKI ziyaretinde gorurdu — yani bildirim
   * her zaman bir tur geriden gelirdi. Sessiz, tuhaf ve teshisi zor.
   *
   * Maliyeti sinirli: bir turda en fazla birkac is, is basina
   * `BILDIRIM.takipPartiBoyu` alici. Kalani bir sonraki tahliyeye kaliyor ve
   * is satiri kaybolmuyor.
   */
  await takipIsleriniIsle();

  /**
   * Kuyruk taramasi — zamani gelmis bildirimlerin CANLI teslimini tamamlar.
   *
   * Listenin dogrulugu buna bagli degil (sorgu zaten `planlanan_zaman <= now()`
   * filtreliyor); burasi yalnizca `teslim_zamani` damgasini ve Pusher olayini
   * tamamliyor. Yanit gonderildikten sonra calisiyor ki sayfa acilisini
   * yavaslatmasin.
   */
  after(async () => {
    await kuyrukIsle();
  });

  const bildirimler = await bildirimListesi(kullaniciKimlik);

  /**
   * OKUNDU ISARETLEME YANITTAN SONRA.
   *
   * Bilincli karar: kullaniciya rozeti sifirlamak icin dugmeye bastirmiyoruz.
   * Rozet bir borc gostergesi degil, birinin ona ulastiginin isareti —
   * temizlemek onun isi olmamali.
   *
   * `after` sayesinde bu render okunmamis durumu HALA goruyor, yani "yeni"
   * vurgusu sayfayi acan kisiye gorunuyor; isaretleme yanit gittikten sonra
   * oluyor. Ust bardaki rozet bu sayfadayken 0 gosteriyor ve sayfadan
   * cikinca sunucudan tazeleniyor (`BildirimRozeti`; duzen gezinmede yeniden
   * cizilmiyor).
   */
  after(async () => {
    await db
      .update(bildirim)
      .set({ okunduMu: true })
      .where(
        and(
          eq(bildirim.alanKullaniciKimlik, kullaniciKimlik),
          eq(bildirim.okunduMu, false),
          lte(bildirim.planlananZaman, new Date()),
        ),
      );
  });

  const t = await getTranslations("Bildirim");

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>

      {bildirimler.length > 0 ? (
        <ul className="divide-border/60 -mx-4 mt-6 divide-y">
          {bildirimler.map((b) => (
            <BildirimSatiri key={b.kimlik} bildirim={b} />
          ))}
        </ul>
      ) : (
        /*
          BOS DURUM.
          "Henuz kimse sana yazmamis" YASAK — asagi yonlu sosyal kanit ve
          dogrudan yalnizlik mesaji (Cialdini ch04 anti-deseni). Cumle gelecege
          bakiyor, eksige degil.
        */
        <div className="border-border/60 mt-6 rounded-xl border border-dashed px-6 py-12 text-center">
          <p className="text-muted-foreground text-pretty">{t("bos")}</p>
        </div>
      )}
    </main>
  );
}

/**
 * Tek bildirim satiri.
 *
 * ⚠️ METINDE KIMSENIN ADI GECMIYOR — hicbir turde.
 * Anonim gonderide yazar adi gecmemeli (KARARLAR.md 9.4). Bunu her seferinde
 * "anonim mi?" diye kontrol ederek degil, metinleri BASTAN adsiz kurarak
 * cozuyoruz: "Biri bunu yasadigini soyledi", "Hikayene bir yanit var".
 * Kontrol unutulabilir; olmayan alan unutulamaz.
 */
async function BildirimSatiri({ bildirim: b }: { bildirim: BildirimOzeti }) {
  const t = await getTranslations("Bildirim");
  const bicim = await getFormatter();

  /**
   * Esik kontrolu sorgu katmaninda `kanit.ts` uzerinden yapildi.
   * `sayi` null ise SAYISIZ varyant — esik alti sayi KARSI-kanittir (6.5).
   */
  const metin = (() => {
    switch (b.tur) {
      case "bende":
        return b.sayi !== null ? t("bendeSayili", { sayi: b.sayi }) : t("bendeSayisiz");
      case "yanit":
        return t("yanit");
      case "iyi_geldi":
        return t("iyiGeldi");
      case "icerik_gizlendi":
        /**
         * OTOMATIK GIZLEME (KARARLAR.md 18.6).
         *
         * Metin suclayici DEGIL ve GECICI oldugunu soyluyor: birinin hayatinin
         * en utandigi anini anlattigi gonderi ortadan kalkti; sessiz kalmak ya
         * da "kurallari ihlal ettin" demek bu urunde en kotu deneyim olurdu.
         * Kim sikayet etti bilgisi ASLA gecmiyor.
         */
        return t("icerikGizlendi");
      case "takip_baslik":
        return t("takipBaslik");
      case "yildonumu":
        return t("yildonumu");
      case "haftalik_kanit":
        /**
         * Haftalik kanit cumlesi sayiyi ZORUNLU tasiyor ("Bu hafta N kisi
         * aynisini yazdi") ve sayi kaynak gonderiye bagli degil — haftalik bir
         * toplam. Tetikleyicisi yazildiginda `bildirimListesi` o toplami da
         * hesaplamali. O gune kadar sayisiz gosterilemedigi icin satir atlanir.
         */
        return b.sayi !== null ? t("haftalikKanit", { sayi: b.sayi }) : null;
      case "yeni_hikaye":
        /**
         * YONETICI (KARARLAR.md 54): yeni gercek hikaye. Yazarin adi yok;
         * anonim hikaye yonetici bildiriminde de anonim.
         */
        return t("yeniHikaye");
      case "yeni_sikayet":
        // Sikayet edenin adi hicbir zaman gecmiyor (18.6 ile ayni kural).
        return t("yeniSikayet");
      default:
        return null;
    }
  })();

  if (!metin) return null;

  /**
   * Baglanti hedefi. Yonetici bildirimleri (54) dogrudan is yapilacak yere
   * iniyor: sikayet moderasyon kuyruguna, yeni hikaye basliktaki hikayenin
   * kendisine (`#hikaye-<kimlik>`). Digerleri basliga.
   */
  const hedef =
    b.tur === "yeni_sikayet"
      ? "/moderasyon"
      : !b.baslikYolu
        ? null
        : b.tur === "yeni_hikaye" && b.kaynakGonderiKimlik
          ? `/baslik/${b.baslikYolu}#hikaye-${b.kaynakGonderiKimlik}`
          : `/baslik/${b.baslikYolu}`;

  const govde = (
    <>
      <span className="block leading-snug text-pretty">{metin}</span>
      <span className="text-muted-foreground mt-1 block text-sm">
        {b.baslikMetni ? (
          <>
            {b.baslikMetni}
            <span aria-hidden="true"> · </span>
          </>
        ) : null}
        {bicim.relativeTime(b.olusturmaTarihi)}
      </span>
    </>
  );

  return (
    <li>
      {hedef ? (
        <Link
          href={hedef}
          className={`hover:bg-muted/60 focus-visible:ring-ring block rounded-lg px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none ${
            b.okunduMu ? "" : "border-primary border-l-2"
          }`}
        >
          {govde}
        </Link>
      ) : (
        <div className={`px-4 py-3.5 ${b.okunduMu ? "" : "border-primary border-l-2"}`}>
          {govde}
        </div>
      )}
    </li>
  );
}
