import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AkisDevami } from "@/bilesenler/akis/AkisDevami";
import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { hikayeAkisi } from "@/lib/sorgular/akis";
import { takipEdilenler } from "@/lib/sorgular/kisi";

/**
 * Takip ettiklerin (KARARLAR.md 37.3).
 *
 * Takip etmenin ANLAMI burada: takip ettigin kisilerin ADIYLA yazdiklari,
 * ters kronolojik, sonu olan bir akis (22.3 ile ayni kurallar).
 *
 * ⚠️ BILDIRIM YOK — cekme, itme degil. Takip ettigin biri yazdiginda telefonun
 * titremiyor; buraya geldiginde goruyorsun. Iki gerekce:
 *   1. Haftalik proaktif bildirim kotasi (Kapi 5) zaten dar; kisi takibi onu
 *      tuketip ilk "ben de" bildirimini engelleyebilirdi — kuzey yildizini
 *      cigneyen tam o.
 *   2. "X yeni bir sey yazdi" bildirimi, bir kisinin ne zaman yazdiginin
 *      ZAMANLAMASINI baskasina tasir. Adiyla yazdigi icin sizinti yok — ama
 *      o kisi ayni saatlerde anonim de yaziyorsa, zamanlama eslesmesi bir
 *      sizinti vektoru olur. Cekme modelinde bu yok.
 *
 * ⚠️ LISTE YALNIZCA SANA GORUNUR (37.2). Baskasinin takip listesine giden
 * bir yol yok ve olmayacak.
 */

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/takip">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Takip");
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

export default async function TakipSayfasi({ params }: PageProps<"/[locale]/takip">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });
  const izleyen = oturum!.user.id;

  const kapsam = { tur: "takip" as const };
  const [kisiler, akis] = await Promise.all([
    takipEdilenler(izleyen),
    hikayeAkisi(izleyen, null, undefined, kapsam),
  ]);

  const t = await getTranslations("Takip");

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>
      <p className="text-muted-foreground mt-1.5 text-sm">{t("gizli")}</p>

      {kisiler.length === 0 ? (
        <p className="text-muted-foreground border-border/60 mt-8 rounded-xl border border-dashed px-6 py-10 text-center text-pretty">
          {t("bos")}
        </p>
      ) : (
        <>
          {/*
            Kisiler — takip tarihine gore, en yeni ustte. Populerlik ya da
            etkilesim sirasi YOK (9.3). Sayi da yok: "12 kisiyi takip
            ediyorsun" bir hedef gibi okunur.
          */}
          <ul className="mt-6 flex flex-wrap gap-2">
            {kisiler.map((k) => (
              <li key={k.kullaniciAdi}>
                <Link
                  href={`/u/${k.kullaniciAdi}`}
                  className="border-border hover:border-foreground/30 inline-flex rounded-md border px-3 py-1 text-sm transition-colors"
                >
                  {k.ad}
                </Link>
              </li>
            ))}
          </ul>

          <section className="mt-10">
            {akis.hikayeler.length > 0 ? (
              <>
                {akis.hikayeler.map((h) => (
                  <HikayeKarti
                    key={h.kimlik}
                    hikaye={h}
                    girisVarMi
                    baslikBaglami={{
                      metin: h.baslikMetni,
                      yol: h.baslikYolu,
                      kanitSayisi: h.baslikKanitSayisi,
                    }}
                  />
                ))}
                <AkisDevami baslangicImleci={akis.sonrakiImlec} kapsam={kapsam} />
              </>
            ) : (
              <p className="text-muted-foreground text-sm text-pretty">{t("akisBos")}</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
