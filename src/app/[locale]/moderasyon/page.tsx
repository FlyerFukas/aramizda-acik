import type { Metadata } from "next";
import { headers } from "next/headers";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { GeriBildirimKarti } from "@/bilesenler/moderasyon/GeriBildirimKarti";
import { SikayetKarti } from "@/bilesenler/moderasyon/SikayetKarti";
import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import {
  bekleyenSikayetler,
  geriBildirimler,
  moderasyonOzeti,
  sonModerasyonKayitlari,
  taninabilirKunyeler,
} from "@/lib/sorgular/moderasyon";
import type { KunyeDeneme, KunyeSure, KunyeYer } from "@/lib/yapilandirma";

/**
 * Moderator paneli — KARARLAR.md Bolum 2, Katman 3-4 · 18.6.
 *
 * ⚠️ BU SAYFA ANONIMLIK MASKESINI KALDIRIYOR (9.4). Yetki kontrolu SAYFANIN
 * ILK ISI ve sorgular ondan SONRA calisiyor — sorgu once kosarsa, yetkisiz
 * bir istek icin bile gercek kimlikler veritabanindan cekilmis olurdu.
 *
 * Yetkisizde 404: "bu sayfa var ama giremezsin" demek, panelin varligini ve
 * adresini dogrular. Yoklugunu bildirmek daha az bilgi sizdiriyor.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/moderasyon">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Moderasyon");
  // Arama motorlari ve paylasim onizlemeleri bu sayfayi indekslemesin.
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

export default async function ModerasyonSayfasi({ params }: PageProps<"/[locale]/moderasyon">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });
  if (oturum!.user.role !== "admin") redirect({ href: "/", locale });

  const t = await getTranslations("Moderasyon");
  const tGeri = await getTranslations("GeriBildirim");
  const bicim = await getFormatter();

  const tKunye = await getTranslations("Kunye");
  const [sikayetler, kayitlar, ozet, bildirimler, kunyeler] = await Promise.all([
    bekleyenSikayetler(),
    sonModerasyonKayitlari(),
    moderasyonOzeti(),
    geriBildirimler(),
    taninabilirKunyeler(),
  ]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>
      <p className="text-muted-foreground mt-2 text-pretty">{t("aciklama")}</p>

      {/*
        KARAR REHBERI (KARARLAR.md 69.6, brif 6). Sikayeti kapatirken ya da
        gizlerken moderatorun bakacagi uc cizgi. Kucuk ve katli: her gun
        okunacak metin degil, kararsiz kalinca acilacak yer.
      */}
      <details className="border-border mt-4 border-l-2 pl-3 text-sm">
        <summary className="cursor-pointer font-medium">{t("rehberBaslik")}</summary>
        <ul className="text-muted-foreground mt-2 list-disc space-y-1 pl-5 text-pretty">
          <li>{t("rehberOzAlay")}</li>
          <li>{t("rehberDalga")}</li>
          <li>{t("rehberAmaSenDe")}</li>
        </ul>
      </details>

      {/*
        Sayi burada SERBEST: muhatabi moderator, kullanici degil. 11.2 esik
        kurali sosyal kanit sayaclari icin — bu bir is kuyrugu sayaci.
      */}
      <p className="text-muted-foreground mt-1 text-sm tabular-nums">
        {ozet.bekleyen} · {ozet.gizli}
      </p>

      {sikayetler.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {sikayetler.map((s) => (
            <SikayetKarti key={s.gonderiKimlik} sikayet={s} />
          ))}
        </ul>
      ) : (
        <div className="border-border/60 mt-6 rounded-xl border border-dashed px-6 py-12 text-center">
          <p className="text-muted-foreground">{t("bos")}</p>
        </div>
      )}

      {/*
        TANINABILIR KUNYE (67.5 · 68) — ihlal degil, bakilacak yer. Yer + yil,
        ustune rumuz ya da sure: kucuk bir baslikta yazani tanitabilir.
        Liste bossa bolum hic cizilmiyor (moderatore gurultu olmasin).
      */}
      {kunyeler.length > 0 ? (
        <section className="mt-12">
          <h2 className="font-heading text-foreground text-[1.2rem] font-bold">
            {t("kunyeBaslik")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm text-pretty">{t("kunyeAciklama")}</p>
          <ul className="divide-border/60 mt-2 divide-y text-sm">
            {kunyeler.map((k) => (
              <li key={k.gonderiKimlik} className="py-3">
                <p className="text-pul font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase">
                  {[
                    k.kunyeSure ? tKunye(`sure_${k.kunyeSure as KunyeSure}`) : null,
                    k.kunyeDeneme ? tKunye(`deneme_${k.kunyeDeneme as KunyeDeneme}`) : null,
                    k.kunyeYer ? tKunye(`yer_${k.kunyeYer as KunyeYer}`) : null,
                    k.kunyeYil,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {k.rumuz ? ` · ${k.rumuz}` : null}
                </p>
                {k.baslikYolu ? (
                  <Link
                    href={`/baslik/${k.baslikYolu}#hikaye-${k.gonderiKimlik}`}
                    className="text-baglanti mt-1 inline-block underline underline-offset-4"
                  >
                    {k.baslikMetni}
                  </Link>
                ) : null}
                {k.metin ? (
                  <p className="text-muted-foreground mt-1 line-clamp-2">{k.metin}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/*
        "BIZE YAZ" KUTUSU (KARARLAR.md 14.2 · C2).

        ⚠️ BU BOLUM OLMADAN OZEL KANAL BIR KUYUYA KONUSMAK OLURDU.
        Kullaniciya "yalnizca moderatorler okur" diyoruz; okunacak bir yer
        yoksa o cumle yalan olur. Ozellik yazma tarafiyla bitmiyor.

        ⚠️ SIKAYET KUYRUGUNDAN AYRI. Sikayet bir icerik hakkinda ve bir esigi
        besliyor; geri bildirim urun hakkinda ve hicbir esige dokunmuyor.
        Ayni listede gorunselerdi, "su ozellik kotu" diyen biri bir moderasyon
        vakasi gibi okunurdu.
      */}
      <section className="mt-12">
        <h2 className="text-base font-medium">{tGeri("moderasyonBaslik")}</h2>
        {bildirimler.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {bildirimler.map((g) => (
              <GeriBildirimKarti key={g.kimlik} kayit={g} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-3 text-sm">{tGeri("moderasyonBos")}</p>
        )}
      </section>

      {/*
        DENETIM IZI PANELDE GORUNUR — bilincli.
        Yetki kullaniminin kendisi de gozetim altinda (Katman 4). Moderator
        kendi islemlerini ve digerlerininkini goruyor.
      */}
      <section className="mt-12">
        <h2 className="font-heading text-foreground text-[1.2rem] font-bold">{t("kayitlar")}</h2>
        {kayitlar.length > 0 ? (
          <ul className="divide-border/60 mt-2 divide-y text-sm">
            {kayitlar.map((k) => (
              <li key={k.kimlik} className="flex flex-wrap items-baseline gap-x-2 py-2">
                <span className="font-medium">{k.islem}</span>
                <span className="text-muted-foreground">{k.hedefTur}</span>
                <span className="text-muted-foreground">
                  {/* moderator_kimlik NULL = esigin kendisi yapti */}
                  {k.moderatorAdi ?? t("otomatik")}
                </span>
                <span className="text-muted-foreground ml-auto">
                  {bicim.relativeTime(k.olusturmaTarihi)}
                </span>
                {k.gerekce ? (
                  <span className="text-muted-foreground w-full text-pretty">{k.gerekce}</span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-2 text-sm">{t("kayitBos")}</p>
        )}
      </section>
    </main>
  );
}
