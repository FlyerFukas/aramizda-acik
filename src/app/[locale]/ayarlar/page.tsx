import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AyarFormu } from "@/bilesenler/ayarlar/AyarFormu";
import { EngellemeListesi } from "@/bilesenler/ayarlar/EngellemeListesi";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { kullaniciProfil } from "@/lib/db/schema";
import { SAAT_DILIMLERI } from "@/lib/saat-dilimleri";
import { engelledigimKisiler } from "@/lib/sorgular/ayarlar";

/**
 * Hesap ayarlari — KARARLAR.md 9.4 · KVKK m.11.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/ayarlar">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Ayarlar");
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

export default async function AyarlarSayfasi({ params }: PageProps<"/[locale]/ayarlar">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });

  const kullanici = oturum!.user;

  /**
   * Profil satiri olmayabilir: better-auth kayit sirasinda `kullanici_profil`
   * yazmiyor. Yoklugunda SEMA VARSAYILANLARI gosteriliyor — satiri burada
   * acmiyoruz, cunku bu bir OKUMA yolu ve kullanici hicbir sey degistirmeden
   * ayrilabilir. Satir ilk kaydetmede aciliyor (`ayarlariKaydet`).
   */
  const [profil] = await db
    .select({
      saatDilimi: kullaniciProfil.saatDilimi,
      anonimVarsayilan: kullaniciProfil.anonimVarsayilan,
      proaktifBildirim: kullaniciProfil.proaktifBildirim,
      universite: kullaniciProfil.universite,
      adIsareti: kullaniciProfil.adIsareti,
    })
    .from(kullaniciProfil)
    .where(eq(kullaniciProfil.kullaniciKimlik, kullanici.id))
    .limit(1);

  const engellenenler = await engelledigimKisiler(kullanici.id);

  const t = await getTranslations("Ayarlar");

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>

      <div className="mt-8">
        <AyarFormu
          baslangic={{
            saatDilimi: profil?.saatDilimi ?? null,
            // Varsayilan ACIK (9.4) — profil satiri yoksa da oyle.
            anonimVarsayilan: profil?.anonimVarsayilan ?? true,
            proaktifBildirim: profil?.proaktifBildirim ?? true,
            // NULL "soylemedi" demek — 32.3'un 1. kisiti, varsayilani yok.
            universite: profil?.universite ?? null,
            universiteIsaretiAcik: Boolean(profil?.adIsareti),
          }}
          kullaniciAdi={kullanici.username ?? kullanici.name ?? ""}
          saatDilimleri={SAAT_DILIMLERI}
        />
      </div>

      {/*
        ENGELLEDIKLERIN (B5 · KARARLAR.md Katman 3).

        ⚠️ Ayarlarda, gonderi menusunde degil — cunku burasi GERI ALMA yeri.
        Engelleme kirilgan bir anda veriliyor; geri alinamaz olsaydi insanlar
        dugmeye basmaktan cekinir ve kendilerini korumazlardi.

        ⚠️ HESAP SILMENIN USTUNDE duruyor. Silme yikici ve geri alinamaz;
        sayfanin en altinda, en son okunan yerde kalmali.
      */}
      <section className="mt-12">
        <h2 className="text-base font-medium">{t("engellemeBaslik")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{t("engellemeAciklama")}</p>
        <div className="mt-3">
          <EngellemeListesi kayitlar={engellenenler} />
        </div>
      </section>
    </main>
  );
}
