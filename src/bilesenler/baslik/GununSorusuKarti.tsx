import { MessageCircleQuestion } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { YanitAlani } from "@/bilesenler/baslik/YanitAlani";
import { OrnekEtiketi } from "@/bilesenler/ortak/OrnekEtiketi";
import { Link } from "@/i18n/navigation";
import type { HikayeOzeti } from "@/lib/sorgular/baslik";

/**
 * "GUNUN SORUSU" KARTI (KARARLAR.md 42.2 · 45.4) — bir hikaye karti DEGIL.
 *
 * ⚠️ AYIRT EDILMESI SART. Soru eskiden hikayelerle ayni kartta, ayni serif
 * govdeyle duruyordu; akista bir hikaye gibi okunuyor ve icerik azken "herkes
 * soru soruyor, kimse yazmiyor" izlenimi veriyordu (prova geri bildirimi).
 * Simdi: renkli cerceveli kutu, soru simgesi, ust satirda "Gunun sorusu",
 * soru SANS ve kalin (serif yalnizca insanlarin hikayesi, 17.1), dolu bir
 * "Yanitla" dugmesi.
 *
 * RENK: temanin baglanti rengi (`--renk-baglanti`). Acik temada rengin
 * kendisi, koyu temada acik tonu; sekiz temanin on alti gorunumunde de kendi
 * renginde ve metin/zemin cifti olculu (palet.py, "baglanti/zemin").
 *
 * YOK: "Ben de" / "Tanidik gelmedi" (soru yasanmislik degil), bildir menusu
 * (resmi hesap), kanit satiri (soru "bunu yasayan N kisi" degil).
 */
export async function GununSorusuKarti({
  hikaye,
  girisVarMi,
  baslikBaglami,
}: {
  hikaye: HikayeOzeti;
  girisVarMi: boolean;
  /** Akista dolu: kart yanitlari acmiyor, baslik sayfasina goturuyor (22.5). */
  baslikBaglami?: { yol: string };
}) {
  const t = await getTranslations("Baslik");
  const bicim = await getFormatter();
  const soru = hikaye.govde ?? hikaye.tekCumle;

  return (
    <article
      // Capa yalnizca kartin EVINDE (baslik sayfasi); akista ayni kimlik iki kez basilabilirdi.
      id={baslikBaglami ? undefined : `hikaye-${hikaye.kimlik}`}
      data-gunun-sorusu=""
      className="border-baglanti/35 bg-baglanti/[0.07] my-6 scroll-mt-20 rounded-2xl border px-5 py-5 first:mt-0 sm:px-6"
    >
      <p className="text-baglanti flex items-center gap-2 text-sm font-semibold">
        <MessageCircleQuestion aria-hidden="true" className="size-4" />
        {t("gununSorusu")}
      </p>

      {soru ? (
        <p className="mt-3 text-xl leading-snug font-semibold text-balance break-words sm:text-[1.375rem]">
          {soru}
        </p>
      ) : null}

      <p className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span>{hikaye.yazarAdi}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={hikaye.olusturmaTarihi.toISOString()}>
          {bicim.relativeTime(hikaye.olusturmaTarihi)}
        </time>
        {/* "Gercek bir kisinin hikayesi degil" aciklamasi etiketin icinde (42.2). */}
        <OrnekEtiketi etiket={t("resmi")} aciklama={t("resmiAciklama")} />
      </p>

      {baslikBaglami ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link
            href={`/baslik/${baslikBaglami.yol}#hikaye-${hikaye.kimlik}`}
            className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-9 items-center rounded-md px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {t("yanitla")}
          </Link>
          {/* Sayi ancak VARSA (HikayeKarti ile ayni kural): "0 yanit" yazilmiyor. */}
          {hikaye.yanitSayisi > 0 ? (
            <Link
              href={`/baslik/${baslikBaglami.yol}#hikaye-${hikaye.kimlik}`}
              className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4 transition-colors"
            >
              {t("yanitlariGoster", { sayi: hikaye.yanitSayisi })}
            </Link>
          ) : null}
        </div>
      ) : (
        <YanitAlani
          ustGonderiKimlik={hikaye.kimlik}
          yanitlar={hikaye.yanitlar}
          girisVarMi={girisVarMi}
          hikayeBenimMi={hikaye.benimMi}
        />
      )}
    </article>
  );
}
