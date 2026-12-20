import type { Metadata } from "next";
import { adIsaretiGecerliMi } from "@/lib/yapilandirma";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { AkisDevami } from "@/bilesenler/akis/AkisDevami";
import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { KisiTakipDugmesi } from "@/bilesenler/kisi/KisiTakipDugmesi";
import { AdIsaretleri } from "@/bilesenler/ortak/AdIsaretleri";
import { Link } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { okuyanKimlik } from "@/lib/auth/misafir";
import { hikayeAkisi } from "@/lib/sorgular/akis";
import { dunyadanMi, ornekMi } from "@/lib/ornek";
import { kisiBul, kisininYanitlari } from "@/lib/sorgular/kisi";

/**
 * Kisi sayfasi — birinin ADIYLA yazdiklari (KARARLAR.md 37).
 *
 * ── ⚠️ BU SAYFADA OLMAYANLAR, HEPSI BILEREK ──────────────────────────────
 *   - ANONIM YAZILANLAR. Ne hikaye, ne yanit, ne sayisi (37.1).
 *   - SAYILAR. Takipci, takip edilen, gonderi sayisi (9.6).
 *   - KADEME rozeti (`OZELLIK.kademeAktif` kapali).
 *   - "Bu kisi seni engelledi" gibi bir mesaj — engel varsa sayfa YOK (404).
 */

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/u/[kullaniciAdi]">): Promise<Metadata> {
  const { locale, kullaniciAdi } = await params;
  setRequestLocale(locale);
  return {
    title: kullaniciAdi,
    /**
     * ⚠️ ARAMA MOTORUNA KAPALI (37.4). Baslik sayfalari dizine giriyor —
     * onlar bir DENEYIMI toplar. Bu sayfa bir KISIYI toplar: adiyla da olsa
     * birinin basarisizlik hikayelerini isminin altinda arama sonucuna
     * cikarmak, o kisinin paylasirken ongormedigi bir gorunurluk.
     * Site haritasinda da yok.
     */
    robots: { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

export default async function KisiSayfasi({ params }: PageProps<"/[locale]/u/[kullaniciAdi]">) {
  const { locale, kullaniciAdi } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  const izleyen = oturum?.user?.id ?? null;

  const kisi = await kisiBul(izleyen, decodeURIComponent(kullaniciAdi));
  if (!kisi) notFound();

  const kapsam = { tur: "kisi" as const, yazarKimlik: kisi.kimlik };
  const [hikayeler, yanitlar] = await Promise.all([
    // Isaret durumu misafirde de (46.5).
    hikayeAkisi(await okuyanKimlik(izleyen), null, undefined, kapsam),
    kisininYanitlari(izleyen, kisi.kimlik),
  ]);

  const tIsaret = await getTranslations("AdIsareti");
  const t = await getTranslations("Kisi");
  const bicim = await getFormatter();
  const bosMu = hikayeler.hikayeler.length === 0 && yanitlar.length === 0;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <header className="mb-10 space-y-3">
        <h1 className="font-heading flex flex-wrap items-center gap-2 text-[2.25rem] leading-[1.05] font-bold break-words">
          {kisi.ad}
          {/* 46.4: acik onayli baykus rozeti. */}
          <AdIsaretleri
            kullaniciAdi={kullaniciAdi}
            baykus={kisi.baykus}
            isaret={kisi.adIsareti}
            vip={kisi.vip}
            etiketler={{
              baykus: t("baykus"),
              vip: t("vip"),
              isaret: adIsaretiGecerliMi(kisi.adIsareti) ? tIsaret(kisi.adIsareti) : undefined,
            }}
          />
        </h1>
        <p className="text-muted-foreground text-sm">
          {t("katildi", {
            tarih: bicim.dateTime(kisi.katilmaTarihi, { month: "long", year: "numeric" }),
          })}
        </p>

        {/* Ornek (tohum) hesap acikca soyleniyor (KARARLAR.md 42). */}
        {ornekMi(kisi.kimlik) ? (
          <p className="text-muted-foreground border-muted-foreground/50 rounded-lg border border-dashed px-4 py-3 text-sm text-pretty">
            {/* Dunyadan hesabi kendi notuyla (KARARLAR.md 52). */}
            {dunyadanMi(kisi.kimlik) ? t("dunyadanHesap") : t("ornekHesap")}
          </p>
        ) : null}

        {kisi.benimMi ? (
          /*
            KENDI SAYFAN — takip dugmesi yerine bir GUVENCE.

            Kisi burada tam olarak baskalarinin ne gordugunu goruyor. Anonim
            yazdiklarinin burada OLMADIGINI kendi gozuyle dogrulayabiliyor;
            bu urunde "aramizda kalsin" sozunun kanitlanabildigi tek yer.
          */
          <p className="bg-muted text-muted-foreground rounded-lg px-4 py-3 text-sm text-pretty">
            {t("kendiSayfan")}
          </p>
        ) : izleyen ? (
          <KisiTakipDugmesi hedefKimlik={kisi.kimlik} baslangic={kisi.takipEdiyorMu} />
        ) : (
          // Oturumsuz ziyaretci: dugme yerine sessiz bir baglanti (kayit duvari yok, 5.1).
          <Link
            href="/giris"
            className="text-muted-foreground text-sm underline underline-offset-4"
          >
            {t("takipIcinGiris")}
          </Link>
        )}
      </header>

      {bosMu ? (
        /*
          BOS SAYFA — metin kisi HAKKINDA bir yargi degil.

          ⚠️ "Bu kisi adiyla hic yazmamis" DEMIYOR: o cumle, anonim yazilarin
          VAR OLDUGUNU ima eder. Notr ve bilgi vermeyen bir cumle.
        */
        <p className="text-muted-foreground border-border/60 rounded-xl border border-dashed px-6 py-10 text-center text-pretty">
          {t("bos")}
        </p>
      ) : null}

      {hikayeler.hikayeler.length > 0 ? (
        <section aria-labelledby="kisi-hikayeler" className="mb-12">
          <h2
            id="kisi-hikayeler"
            className="font-heading text-foreground mb-4 text-[1.2rem] font-bold"
          >
            {t("hikayeleri")}
          </h2>
          {hikayeler.hikayeler.map((h) => (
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
          <AkisDevami baslangicImleci={hikayeler.sonrakiImlec} kapsam={kapsam} />
        </section>
      ) : null}

      {yanitlar.length > 0 ? (
        <section aria-labelledby="kisi-yanitlar">
          <h2
            id="kisi-yanitlar"
            className="font-heading text-foreground mb-4 text-[1.2rem] font-bold"
          >
            {t("yanitlari")}
          </h2>
          <ul className="divide-border/60 divide-y">
            {yanitlar.map((y) => (
              <li key={y.kimlik} className="py-5">
                {/*
                  ⚠️ UST HIKAYENIN METNI YOK, yalnizca basligi (kisi.ts'te
                  gerekce): ust hikaye anonim olabilir, onu baska birinin
                  sayfasina tasimak baglamindan koparmak olurdu.
                */}
                <Link
                  href={`/baslik/${y.baslikYolu}`}
                  className="text-baglanti text-sm font-medium hover:underline"
                >
                  {y.baslikMetni}
                </Link>
                <p className="mt-1.5 leading-relaxed text-pretty break-words">{y.govde}</p>
                <time
                  dateTime={y.olusturmaTarihi.toISOString()}
                  className="text-muted-foreground mt-1.5 block text-xs"
                >
                  {bicim.relativeTime(y.olusturmaTarihi)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
