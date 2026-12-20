import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArsivListesi } from "@/bilesenler/profil/ArsivListesi";
import { BizeYaz } from "@/bilesenler/profil/BizeYaz";
import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { slugYolu } from "@/lib/slug";
import { resmiBaslik } from "@/lib/sorgular/akis";
import { bendeDediklerim, kendiHikayelerim } from "@/lib/sorgular/profil";

/**
 * KENDI ARSIVI (KANCA-DONGUSU.md 5.6 · B3).
 *
 * ⚠️ ADRES `/ben` — `/profil/<kullaniciadi>` DEGIL, bilerek.
 *
 * Adres bicimi bir karar: `/profil/ege` bicimindeki bir yol, herkese acik bir
 * kisi sayfasi vaat eder ve urunu LinkedIn'e dogru ceker (`KARARLAR.md` §3:
 * merkez kisi degil BASLIK). `/ben` yalnizca tek bir kisiye ait olabilir ve
 * ne oldugunu adiyla soyluyor.
 *
 * Herkese acik profil AYRI BIR KARAR ve alinmadi. Alinirsa once anonimlik
 * sorusu cozulmeli: kisinin anonim yazdiklari o sayfada GORUNMEMELI, yoksa
 * "anonim" kelimesi yalan olur.
 *
 * ⚠️ SAYFADA OLMAYANLAR (9.6): kademe, rozet, takipci sayisi, toplam gonderi
 * sayisi, "etki puani", "en cok ben de alan hikayen".
 */
export async function generateMetadata({ params }: PageProps<"/[locale]/ben">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Profil");

  /**
   * ⚠️ `robots: noindex` — bu sayfa kisinin kendi gecmisi.
   * Ayarlar sayfasiyla ayni gerekce; C1'de sitemap yazilirken de disarida.
   */
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

export default async function BenSayfasi({ params }: PageProps<"/[locale]/ben">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });

  const kullaniciKimlik = oturum!.user.id;

  const [hikayeler, bendeler, resmi] = await Promise.all([
    kendiHikayelerim(kullaniciKimlik),
    bendeDediklerim(kullaniciKimlik),
    resmiBaslik(),
  ]);

  const t = await getTranslations("Profil");
  const tTakip = await getTranslations("Takip");
  const tGeri = await getTranslations("GeriBildirim");

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>

      {/*
        ⚠️ "Buradakileri yalnizca sen goruyorsun" cumlesi BIR OZELLIK DEGIL
        BIR GUVENCE. Kullanici anonim yazdiklarini da burada gorecek; bu
        listenin baskasina acik oldugunu sanirsa anonimlik vaadi kirilir.
      */}
      <p className="text-muted-foreground mt-2 leading-relaxed text-pretty">{t("aciklama")}</p>

      {/*
        IKI YOL (KARARLAR.md 37):
          - Takip ettiklerin — kisi takibinin anlam kazandigi yer
          - Herkese acik sayfan — baskalarinin seni NASIL gordugu. Buradaki
            liste (yukarida "yalnizca sen goruyorsun" dedigimiz) anonim
            yazdiklarini da iceriyor; oradaki sayfa ICERMIYOR. Farki kendi
            gozuyle gorebilmesi, anonimlik sozunun kanitlanabildigi tek yer.
      */}
      <nav className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link href="/takip" className="text-baglanti font-medium hover:underline">
          {tTakip("baglanti")} →
        </Link>
        {oturum!.user.username ? (
          <Link
            href={`/u/${oturum!.user.username}`}
            className="text-muted-foreground hover:text-foreground hover:underline"
          >
            {t("herkeseAcikSayfan")} →
          </Link>
        ) : null}
      </nav>

      <section className="mt-10">
        <h2 className="text-base font-medium">{t("hikayelerBaslik")}</h2>
        <div className="mt-3">
          <ArsivListesi sayfa={hikayeler} bosMetin={t("hikayelerBos")} kaldirilabilir />
        </div>
      </section>

      {/*
        "BEN DE" DEDIKLERIN — defterin diger yarisi (9.2).
        "Ben de" bir begeni degil bir BEYAN: "bu bana da oldu". Kisinin kendi
        beyanlarini geri okuyabilmesi, yazdiklari kadar onun gecmisi.
      */}
      <section className="mt-14">
        <h2 className="text-base font-medium">{t("bendeBaslik")}</h2>
        <div className="mt-3">
          <ArsivListesi sayfa={bendeler} bosMetin={t("bendeBos")} />
        </div>
      </section>

      {/*
        "BIZE YAZ" — ozel geri bildirim kanali (KARARLAR.md 14.2 · C2).

        ⚠️ IKINCI KANAL. Asil yer sabitlenmis resmi baslik; burasi onun
        sinirini kapatiyor ("herkes fikrini herkesin onunde soylemez").
        Bilesenin kendisi acik basliga baglanti veriyor — ozel kanali one
        cikarmamak icin.

        ⚠️ SAYFANIN EN ALTINDA. Bu sayfa kisinin kendi defteri; geri bildirim
        onun yazdiklarinin onune gecmemeli.
      */}
      <section className="border-border/60 mt-14 border-t pt-8">
        <h2 className="text-base font-medium">{tGeri("baslik")}</h2>
        <div className="mt-3">
          <BizeYaz resmiBaslikYolu={resmi ? slugYolu(resmi.metin, resmi.kimlik) : null} />
        </div>
      </section>
    </main>
  );
}
