import type { Metadata } from "next";
import { headers } from "next/headers";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { Suspense } from "react";

import { AdIsaretleri } from "@/bilesenler/ortak/AdIsaretleri";
import { AramaGorunurlugu, AramaGorunurluguBekliyor } from "@/bilesenler/yonetim/AramaGorunurlugu";
import { GeciciSifreDugmesi } from "@/bilesenler/yonetim/GeciciSifreDugmesi";
import { SabitleDugmesi } from "@/bilesenler/yonetim/SabitleDugmesi";
import { YasakDugmesi } from "@/bilesenler/yonetim/YasakDugmesi";
import { Link, redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { KAYNAKLAR, kaynakGunleri } from "@/lib/kaynak";
import { sabitlemeListeleri, type SabitlemeSatiri } from "@/lib/sorgular/sabitleme";
import { yanitBekleyenHikayeler } from "@/lib/sorgular/yanit-bekleyen";
import { SABIT_EN_COK } from "@/lib/yapilandirma";
import { yonetimKullanicilari, yonetimOzeti, type YonetimTuru } from "@/lib/sorgular/yonetim";
import { cn } from "@/lib/utils";

/**
 * YONETIM PANELI (KARARLAR.md 46.6) — uyeler ve temel sayilar.
 *
 * Yetki: yalnizca `admin` rolu (moderasyon sayfasiyla ayni kapi). Arama
 * motoru disinda (`noindex`) ve her istekte taze.
 *
 * ⚠️ BURADA OLMAYANLAR, bilerek (sorgular/yonetim.ts):
 *   - Bir kisinin YAZDIKLARI: yalnizca sayilar. Anonim hikaye ile yazarini
 *     yan yana getiren bir ekran "aramizda kalsin" sozunu yoneticide bozar.
 *   - Universite (32.3) ve e-postanin tamami (maskeli).
 *
 * "Yanit bekleyen hikayeler" (54) hikayeyi gosteriyor ama YAZARSIZ: akista
 * herkesin gordugunden fazlasi yok; yonetici okuyup yanit yazabilsin diye.
 *
 * Sayilar burada SERBEST (11.2 esigi yok): muhatabi yonetici, kullanici degil.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/yonetim">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Yonetim");
  return { title: t("baslik"), robots: { index: false, follow: false } };
}

export const dynamic = "force-dynamic";

export default async function YonetimSayfasi({
  params,
  searchParams,
}: PageProps<"/[locale]/yonetim">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) redirect({ href: "/giris", locale });
  if (oturum!.user.role !== "admin") redirect({ href: "/", locale });

  const t = await getTranslations("Yonetim");
  const bicim = await getFormatter();

  const { tur: hamTur, q: hamArama } = await searchParams;
  const tur: YonetimTuru = hamTur === "ornek" ? "ornek" : "gercek";
  const arama =
    typeof hamArama === "string" && hamArama.trim() ? hamArama.trim().slice(0, 40) : null;

  const [ozet, kullanicilar, kaynaklar, bekleyenler, sabitleme] = await Promise.all([
    yonetimOzeti(),
    yonetimKullanicilari(tur, arama),
    Promise.all(KAYNAKLAR.map(async (k) => ({ k, gunler: await kaynakGunleri(k) }))),
    yanitBekleyenHikayeler(oturum!.user.id),
    sabitlemeListeleri(),
  ]);

  /** Sabitleme listelerinin tek satiri: baslik, ozet, zaman ve dugme. */
  const sabitSatiri = (h: SabitlemeSatiri, sabitli: boolean) => (
    <li key={h.kimlik} className="flex items-start justify-between gap-3 px-4 py-3">
      <Link href={`/baslik/${h.baslikYolu}#hikaye-${h.kimlik}`} className="min-w-0 hover:underline">
        <span className="block font-medium text-pretty">{h.baslikMetni}</span>
        {h.ozet ? (
          <span className="text-muted-foreground mt-0.5 line-clamp-1 block text-sm">{h.ozet}</span>
        ) : null}
        <span className="text-muted-foreground mt-0.5 block text-xs">
          {bicim.relativeTime(h.olusturmaTarihi)}
          {h.basta ? (
            <span className="text-foreground font-medium"> · {t("sabitBasta")}</span>
          ) : null}
        </span>
      </Link>
      <SabitleDugmesi gonderiKimlik={h.kimlik} sabitli={sabitli} basta={h.basta} />
    </li>
  );
  /** 51.7 · 63: QR ve baglanti kaynaklarindan acilis (kisi degil, acilis). */
  const kaynakOzeti = kaynaklar.map(({ k, gunler }) => ({
    k,
    toplam: gunler.reduce((t, g) => t + g.sayi, 0),
    bugun: gunler.at(-1)?.sayi ?? 0,
  }));
  const kaynakToplam = kaynakOzeti.reduce((t, x) => t + x.toplam, 0);
  const kaynakBugun = kaynakOzeti.reduce((t, x) => t + x.bugun, 0);
  const kaynakDagilimi =
    kaynakOzeti
      .filter((x) => x.toplam > 0)
      .map((x) => `${t(`kaynak_${x.k}`)} ${x.toplam}`)
      .join(" · ") || t("kaynakYok");

  const kartlar: { etiket: string; deger: string; alt?: string }[] = [
    {
      etiket: t("gercekUye"),
      deger: String(ozet.gercekUye),
      alt: t("yeniUye", { sayi: ozet.yeniUye7Gun }),
    },
    { etiket: t("aktifUye"), deger: String(ozet.aktifUye7Gun), alt: t("son7Gun") },
    {
      etiket: t("epostaVeren"),
      deger: String(ozet.epostaVeren),
      alt:
        ozet.gercekUye > 0
          ? `%${Math.round((ozet.epostaVeren / ozet.gercekUye) * 100)}`
          : undefined,
    },
    { etiket: t("misafir"), deger: String(ozet.misafir), alt: t("misafirAlt") },
    {
      etiket: t("gercekHikaye"),
      deger: String(ozet.gercekHikaye),
      alt: t("gercekYanit", { sayi: ozet.gercekYanit }),
    },
    {
      etiket: t("cevapsiz"),
      deger: ozet.cevapsizOrani === null ? "—" : `%${Math.round(ozet.cevapsizOrani * 100)}`,
      alt: t("cevapsizAlt"),
    },
    // KARARLAR.md 51.3 — iki haftalik esigin iki olcusu.
    {
      etiket: t("tekrarYazan"),
      deger:
        ozet.tekrarAday > 0 ? `%${Math.round((ozet.tekrarYazan / ozet.tekrarAday) * 100)}` : "—",
      alt: t("tekrarYazanAlt", { aday: ozet.tekrarAday, tekrar: ozet.tekrarYazan }),
    },
    {
      etiket: t("yanit24"),
      deger:
        ozet.hikaye24Aday > 0
          ? `%${Math.round((ozet.hikaye24Yanitli / ozet.hikaye24Aday) * 100)}`
          : "—",
      alt: t("yanit24Alt", { aday: ozet.hikaye24Aday, yanitli: ozet.hikaye24Yanitli }),
    },
    // KARARLAR.md 51.7 · 63 — QR ve baglanti kodlari (`?k=`); kisi degil, acilis.
    {
      etiket: t("kaynak"),
      deger: String(kaynakToplam),
      alt: `${t("stickerAlt", { bugun: kaynakBugun })} · ${kaynakDagilimi}`,
    },
  ];
  const enCok = Math.max(1, ...ozet.gunlukKayit.map((g) => g.sayi));

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:py-14">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("baslik")}
      </h1>
      <p className="text-muted-foreground mt-2 text-pretty">{t("aciklama")}</p>

      {/* ── OZET ─────────────────────────────────────────────────────── */}
      <section aria-labelledby="yonetim-ozet" className="mt-8">
        <h2 id="yonetim-ozet" className="sr-only">
          {t("ozet")}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {kartlar.map((k) => (
            <div key={k.etiket} className="border-border/60 bg-card rounded-xl border px-4 py-3.5">
              <dt className="text-muted-foreground text-sm">{k.etiket}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{k.deger}</dd>
              {k.alt ? <dd className="text-muted-foreground mt-0.5 text-xs">{k.alt}</dd> : null}
            </div>
          ))}
        </dl>
      </section>

      {/* ── YANIT BEKLEYEN (54) ──────────────────────────────────────── */}
      <section aria-labelledby="yonetim-bekleyen" className="mt-8">
        <h2 id="yonetim-bekleyen" className="text-base font-semibold">
          {t("yanitBekleyen")}{" "}
          <span className="text-muted-foreground font-normal">({bekleyenler.length})</span>
        </h2>
        <p className="text-muted-foreground mt-1 text-sm text-pretty">
          {t("yanitBekleyenAciklama")}
        </p>
        {bekleyenler.length > 0 ? (
          <ul className="border-border/60 divide-border/60 mt-3 divide-y rounded-xl border">
            {bekleyenler.map((h) => (
              <li key={h.kimlik}>
                <Link
                  href={`/baslik/${h.baslikYolu}#hikaye-${h.kimlik}`}
                  className="hover:bg-muted/60 focus-visible:ring-ring block px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-pretty">{h.baslikMetni}</span>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {bicim.relativeTime(h.olusturmaTarihi)}
                    </span>
                  </span>
                  {h.ozet ? (
                    <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-sm">
                      {h.ozet}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-3 text-sm">{t("yanitBekleyenBos")}</p>
        )}
      </section>

      {/* ── ANA SAYFADA SABITLENENLER (62) ───────────────────────────── */}
      <section aria-labelledby="yonetim-sabit" className="mt-8">
        <h2 id="yonetim-sabit" className="text-base font-semibold">
          {t("sabitBaslik")}{" "}
          <span className="text-muted-foreground font-normal">
            ({sabitleme.sabitlenenler.length}/{SABIT_EN_COK})
          </span>
        </h2>
        <p className="text-muted-foreground mt-1 text-sm text-pretty">{t("sabitAciklama")}</p>
        {sabitleme.sabitlenenler.length > 0 ? (
          <ul className="border-border/60 divide-border/60 mt-3 divide-y rounded-xl border">
            {sabitleme.sabitlenenler.map((h) => sabitSatiri(h, true))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-3 text-sm">{t("sabitBos")}</p>
        )}
        <details className="mt-3">
          <summary className="text-muted-foreground hover:text-foreground cursor-pointer text-sm">
            {t("sonHikayeler")}
          </summary>
          <ul className="border-border/60 divide-border/60 mt-2 divide-y rounded-xl border">
            {sabitleme.sonHikayeler.map((h) => sabitSatiri(h, false))}
          </ul>
        </details>
      </section>

      {/*
        ── GOOGLE'DA GORUNURLUK (73.7) ──────────────────────────────────
        Suspense: Google yavas ya da kapaliysa sayfanin geri kalani beklemez.
      */}
      <Suspense fallback={<AramaGorunurluguBekliyor locale={locale} />}>
        <AramaGorunurlugu locale={locale} />
      </Suspense>

      {/* ── SON 14 GUN KAYIT ─────────────────────────────────────────── */}
      <section aria-labelledby="yonetim-gunluk" className="mt-8">
        <h2 id="yonetim-gunluk" className="text-base font-semibold">
          {t("gunlukKayit")}
        </h2>
        <ol className="mt-3 flex h-28 items-end gap-1.5" aria-label={t("gunlukKayit")}>
          {ozet.gunlukKayit.map((g) => (
            <li key={g.gun} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-muted-foreground text-[10px] tabular-nums">{g.sayi || ""}</span>
              <span
                aria-hidden="true"
                className={cn("bg-primary w-full rounded-t-sm", g.sayi === 0 && "bg-border")}
                style={{ height: `${Math.max(4, (g.sayi / enCok) * 80)}px` }}
              />
              <span className="sr-only">
                {g.gun}: {g.sayi}
              </span>
              <span aria-hidden="true" className="text-muted-foreground text-[10px] tabular-nums">
                {g.gun.slice(8)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* ── UYELER ───────────────────────────────────────────────────── */}
      <section aria-labelledby="yonetim-uyeler" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="yonetim-uyeler" className="text-base font-semibold">
            {t("uyeler")}{" "}
            <span className="text-muted-foreground font-normal">({kullanicilar.length})</span>
          </h2>
          <form className="flex gap-2" action="">
            {tur === "ornek" ? <input type="hidden" name="tur" value="ornek" /> : null}
            <label htmlFor="yonetim-ara" className="sr-only">
              {t("ara")}
            </label>
            <input
              id="yonetim-ara"
              name="q"
              defaultValue={arama ?? ""}
              placeholder={t("ara")}
              className="border-input bg-background focus-visible:ring-ring h-9 w-44 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
            />
          </form>
        </div>

        <nav aria-label={t("tur")} className="mt-3 flex gap-2 text-sm">
          {(["gercek", "ornek"] as const).map((x) => (
            <Link
              key={x}
              href={x === "gercek" ? "/yonetim" : { pathname: "/yonetim", query: { tur: x } }}
              aria-current={tur === x ? "page" : undefined}
              className={cn(
                "rounded-md border px-3 py-1",
                tur === x ? "border-foreground font-medium" : "border-border text-muted-foreground",
              )}
            >
              {t(x === "gercek" ? "turGercek" : "turOrnek")}
            </Link>
          ))}
        </nav>

        <div className="border-border/60 mt-4 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">{t("kolonAd")}</th>
                <th className="px-3 py-2 font-medium">{t("kolonKatilma")}</th>
                <th className="px-3 py-2 font-medium">{t("kolonSonEtkinlik")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("kolonHikaye")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("kolonYanit")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("kolonBende")}</th>
                <th className="px-3 py-2 font-medium">{t("kolonEposta")}</th>
                <th className="px-3 py-2 font-medium">{t("kolonDurum")}</th>
                {tur === "gercek" ? (
                  <>
                    <th className="px-3 py-2 font-medium">{t("kolonSifre")}</th>
                    <th className="px-3 py-2 font-medium">{t("kolonErisim")}</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {kullanicilar.map((k) => (
                <tr key={k.kimlik} className="align-top">
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1.5">
                      {k.kullaniciAdi ? (
                        <Link href={`/u/${k.kullaniciAdi}`} className="font-medium hover:underline">
                          {k.gorunenAd ?? k.kullaniciAdi}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">{k.gorunenAd ?? "—"}</span>
                      )}
                      <AdIsaretleri
                        kullaniciAdi={k.kullaniciAdi}
                        baykus={k.baykus}
                        vip={k.vip}
                        etiketler={{ baykus: t("baykus"), vip: t("vip") }}
                      />
                    </span>
                  </td>
                  <td className="text-muted-foreground px-3 py-2 tabular-nums">
                    {bicim.dateTime(k.katilmaTarihi, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="text-muted-foreground px-3 py-2">
                    {k.sonEtkinlik ? bicim.relativeTime(k.sonEtkinlik) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.hikaye}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.yanit}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.verdigiBende}</td>
                  <td className="text-muted-foreground px-3 py-2">
                    {k.eposta ? (
                      <span>
                        {k.eposta}
                        {k.epostaDogrulandi ? ` · ${t("dogrulandi")}` : ""}
                      </span>
                    ) : (
                      t("epostaYok")
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex flex-wrap gap-1">
                      {k.rol === "admin" ? (
                        <span className="bg-primary text-primary-foreground rounded px-1.5 py-0.5 text-xs">
                          {t("admin")}
                        </span>
                      ) : null}
                      {k.yasakli ? (
                        <span className="bg-destructive/15 text-destructive rounded px-1.5 py-0.5 text-xs">
                          {t("yasakli")}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  {/* 46.12: sifresini unutan uyeye gecici sifre (kendine degil). */}
                  {tur === "gercek" ? (
                    <td className="px-3 py-2">
                      {k.kimlik !== oturum!.user.id ? (
                        <GeciciSifreDugmesi
                          kullaniciKimlik={k.kimlik}
                          kullaniciAdi={k.kullaniciAdi ?? k.kimlik}
                        />
                      ) : null}
                    </td>
                  ) : null}
                  {/* 59: yasakla / yasagi kaldir (kendine ve yoneticiye degil). */}
                  {tur === "gercek" ? (
                    <td className="px-3 py-2">
                      {k.kimlik !== oturum!.user.id && k.rol !== "admin" ? (
                        <YasakDugmesi
                          kullaniciKimlik={k.kimlik}
                          kullaniciAdi={k.kullaniciAdi ?? k.kimlik}
                          yasakli={k.yasakli}
                        />
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {kullanicilar.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">{t("bos")}</p>
        ) : null}
      </section>
    </main>
  );
}
