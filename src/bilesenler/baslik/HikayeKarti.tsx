import { getFormatter, getTranslations } from "next-intl/server";

import { GonderiMenusu } from "@/bilesenler/baslik/GonderiMenusu";
import { GununSorusuKarti } from "@/bilesenler/baslik/GununSorusuKarti";
import { HikayeIsaretleri } from "@/bilesenler/baslik/HikayeIsaretleri";
import { KartBasligi } from "@/bilesenler/baslik/KartBasligi";
import { AdIsaretleri } from "@/bilesenler/ortak/AdIsaretleri";
import { DuyguRozeti } from "@/bilesenler/ortak/DuyguRozeti";
import { OrnekEtiketi } from "@/bilesenler/ortak/OrnekEtiketi";
import { kaynagiAyir } from "@/lib/ornek";
import { YanitAlani } from "@/bilesenler/baslik/YanitAlani";
import { Link } from "@/i18n/navigation";
import type { HikayeOzeti } from "@/lib/sorgular/baslik";
import {
  KANIT,
  KUNYE_SURELERI,
  KUNYE_YERLERI,
  KUNYE_DENEMELERI,
  OZELLIK,
  type KunyeSure,
  type KunyeYer,
  type KunyeDeneme,
  adIsaretiGecerliMi,
} from "@/lib/yapilandirma";
import { cn } from "@/lib/utils";

/**
 * Bir hikaye karti (KANCA-DONGUSU.md 5.2).
 *
 * KARTTA OLMAYANLAR — bilerek:
 *   - Siralama rozeti, "en cok ben de alan" isareti  (9.3: yarisma yok)
 *   - Yazarin takipci/gonderi sayisi                 (9.6: LinkedIn'e doner)
 *   - "Henuz yanit yok" uyarisi YAZARA               (utandirir)
 *
 * Yanit bekleyen hikayeler siralamada one aliniyor ama karta bir "cevapsiz"
 * damgasi VURULMUYOR. Damga okuyucuya davet gibi gorunse de yazara "kimse
 * seninle ilgilenmedi" mesaji verir — bu urunde en pahali hata.
 */
export async function HikayeKarti({
  hikaye,
  girisVarMi,
  baslikBaglami,
  buyuk = false,
}: {
  hikaye: HikayeOzeti;
  girisVarMi: boolean;
  /**
   * AKIS BAGLAMI (KARARLAR.md 22.5) — yalnizca ana ekrandaki akista dolu.
   *
   * Verildiginde kart iki sey degistiriyor:
   *   1. Ustune sessiz bir baslik satiri ekliyor. GRUPLAMA DEGIL, BAGLAM:
   *      "Mulakattan elendim · Bunu yasayan 9 kisi" satiri hikayenin tek
   *      basina veremedigi seyi veriyor — yalniz olmadiginin kaniti.
   *   2. Yanitlari ACMIYOR; onun yerine baslik sayfasina goturuyor. Akista
   *      her kartin altina yanit alani acmak sayfayi da okumayi da bogar.
   */
  baslikBaglami?: { metin: string; yol: string; kanitSayisi: number | null };
  /** Ana sayfanin en basindaki yazi (KARARLAR.md 80): baslik ve govde buyuk. */
  buyuk?: boolean;
}) {
  /*
    RESMI SORU AYRI KARTTA (KARARLAR.md 45.4). Akis, baslik sayfasi ve
    sonsuz kaydirma hepsi buradan geciyor; tek dal hepsini kapsiyor.
  */
  if (hikaye.resmiMi) {
    return (
      <GununSorusuKarti
        hikaye={hikaye}
        girisVarMi={girisVarMi}
        baslikBaglami={baslikBaglami ? { yol: baslikBaglami.yol } : undefined}
      />
    );
  }

  const tIsaret = await getTranslations("AdIsareti");
  const t = await getTranslations("Baslik");
  const tDuygu = await getTranslations("Duygu");
  const tKunye = await getTranslations("Kunye");
  /*
    KUNYE (67.3 · 76) — muze etiketi: sure · deneme · yer · yil. Liste disi deger (eski
    veri ya da elle girilmis) gosterilmiyor; hicbiri yoksa satir hic yok.
  */
  const kunye = [
    hikaye.kunyeSure && (KUNYE_SURELERI as readonly string[]).includes(hikaye.kunyeSure)
      ? tKunye(`sure_${hikaye.kunyeSure as KunyeSure}`)
      : null,
    hikaye.kunyeDeneme && (KUNYE_DENEMELERI as readonly string[]).includes(hikaye.kunyeDeneme)
      ? tKunye(`deneme_${hikaye.kunyeDeneme as KunyeDeneme}`)
      : null,
    hikaye.kunyeYer && (KUNYE_YERLERI as readonly string[]).includes(hikaye.kunyeYer)
      ? tKunye(`yer_${hikaye.kunyeYer as KunyeYer}`)
      : null,
    hikaye.kunyeYil ? String(hikaye.kunyeYil) : null,
  ].filter((k): k is string => Boolean(k));
  const bicim = await getFormatter();

  const hamGovde = hikaye.govde ?? hikaye.tekCumle;
  // Dunyadan: kaynak satiri govdeden ayri, altta (53.2). Gercek hikayede ayirma yok.
  const { govde, kaynak } =
    hikaye.dunyadanMi && hamGovde ? kaynagiAyir(hamGovde) : { govde: hamGovde, kaynak: null };

  return (
    /*
      CAPA (KARARLAR.md 38.2) — yalnizca kartin EVINDE, yani baslik
      sayfasinda. Akistaki "Yanitla" baglantisi `#hikaye-<kimlik>` ile
      dogrudan bu karta iniyor; eskiden sayfanin tepesine dusuyor ve okuyucu
      yanitlamak istedigi hikayeyi listede ariyordu.

      Baslik baglamli kartlarda (akis, benzerler) kimlik YOK: ana ekranda ayni
      hikaye hem akista hem "Sen buradayken"de olabiliyor ve ayni `id` iki
      kez basilirdi. `scroll-mt-20`: yapiskan ust bar capanin ustunu ortmesin.
    */
    /*
      KARTLAR ARASI (53.2, Furkan: "iki post birbirine girmesin"): bosluk
      py-6 -> py-7/py-8 ve ayirici cizgi tam tema sinir rengi (eskiden %60;
      koyu temada ~%8 beyazdi, neredeyse gorunmuyordu).
    */
    <article
      id={baslikBaglami ? undefined : `hikaye-${hikaye.kimlik}`}
      className="ben-dedigim border-border scroll-mt-20 border-b py-7 first:pt-0 last:border-b-0 sm:py-8"
    >
      {baslikBaglami ? (
        <KartBasligi
          metin={baslikBaglami.metin}
          yol={baslikBaglami.yol}
          kanitSayisi={baslikBaglami.kanitSayisi}
          className={cn(
            "mb-1.5",
            buyuk && "[&>span:first-child]:text-[2.125rem] sm:[&>span:first-child]:text-[2.75rem]",
          )}
        />
      ) : null}

      {/*
        UST SATIR — yalniz etiketler (ornek, duygu). Yazar burada DEGIL:
        mektupta imza sonda olur (66.8, brif 2). Etiket yoksa satir hic yok.
      */}
      <header className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm empty:hidden">
        {/*
          Tohum icerigi acikca isaretli (KARARLAR.md 42). Dunyadan uyarlamasi
          (52) ayni stilde ama kendi etiketiyle: kaynagi baska bir topluluk,
          buradaki bir kullanici degil. `dunyadanMi` dogruysa `ornekMi` de
          dogru, bu yuzden once o soruluyor.
        */}
        {hikaye.dunyadanMi ? (
          <OrnekEtiketi etiket={t("dunyadan")} aciklama={t("dunyadanAciklama")} />
        ) : hikaye.ornekMi ? (
          <OrnekEtiketi etiket={t("ornek")} aciklama={t("ornekAciklama")} />
        ) : null}
        {/* 47.4: ana duygu + en fazla iki ek duygu, secim sirasiyla. */}
        {[hikaye.duyguEtiketi, ...hikaye.ekDuygular]
          .filter((d): d is string => Boolean(d))
          .map((d) => (
            <DuyguRozeti key={d} duygu={d} etiket={tDuygu(d)} />
          ))}
      </header>

      {/*
        HIKAYE GOVDESI — sayfadaki TEK serif metin (KARARLAR.md 17.1).

        Arayuzun geri kalani sans; burasi birinin kendi yasadigini anlattigi
        yer. `max-w-[62ch]` olcu satiri: uzun satir okurken goz satir basini
        kaybeder ve bu urunun ana eylemi uzun metin okumak.
      */}
      {kunye.length > 0 ? (
        <p className="text-pul mt-3 font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase">
          <span className="sr-only">{tKunye("etiket")}: </span>
          {kunye.join(" · ")}
        </p>
      ) : null}

      {govde ? (
        /*
          `whitespace-pre-line` (53.2): yazanin attigi satir ve paragraf
          bosluklari korunuyor; eskiden hepsi tek bloga eziliyordu.
        */
        <p
          className={cn(
            "font-okuma mt-3 max-w-[62ch] leading-[1.62] text-pretty break-words whitespace-pre-line",
            buyuk ? "text-[1.5rem] sm:text-[1.875rem]" : "text-[1.1875rem]",
          )}
        >
          {govde}
        </p>
      ) : null}
      {kaynak ? <p className="text-muted-foreground mt-2 text-xs">{kaynak}</p> : null}

      {/*
        IMZA (66.8) — gövdenin altinda, saga yasli: mektubun imzasi. Ad ya da
        "anonim" okuma sesinde italik; zaman defter kaydi gibi mono.
      */}
      <div className="text-muted-foreground mt-4 flex max-w-[62ch] flex-col items-end gap-0.5 text-right">
        <span className="font-okuma inline-flex items-center gap-1.5 text-[1.0625rem] italic">
          {/*
            YAZAR ADI PROFILE GIDIYOR — YALNIZCA ANONIM DEGILSE (KARARLAR.md 37).
            Anonim hikayede `yazarAdi` sorgu katmaninda zaten `null`: ne ad ne
            baglanti istemciye hic ulasmiyor.
          */}
          {hikaye.yazarAdi && hikaye.yazarKullaniciAdi ? (
            <Link
              href={`/u/${hikaye.yazarKullaniciAdi}`}
              className="hover:text-foreground hover:underline"
            >
              {hikaye.yazarAdi}
            </Link>
          ) : (
            // Rumuz (67.1) varsa imza o; yoksa "anonim".
            <span>{hikaye.rumuz ?? t("anonim")}</span>
          )}
          {/* 46.4: acik onayli rozet; anonimde veri katmani zaten `false`. */}
          {hikaye.yazarAdi ? (
            <AdIsaretleri
              kullaniciAdi={hikaye.yazarKullaniciAdi}
              baykus={hikaye.yazarBaykus}
              isaret={hikaye.yazarAdIsareti}
              vip={hikaye.yazarVip}
              etiketler={{
                baykus: t("baykus"),
                vip: t("vip"),
                isaret: adIsaretiGecerliMi(hikaye.yazarAdIsareti)
                  ? tIsaret(hikaye.yazarAdIsareti)
                  : undefined,
              }}
            />
          ) : null}
        </span>
        <time
          dateTime={hikaye.olusturmaTarihi.toISOString()}
          className="font-mono text-xs tracking-tight"
        >
          {bicim.relativeTime(hikaye.olusturmaTarihi)}
        </time>
      </div>

      <footer className="text-muted-foreground mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {/*
          IKI ISARET — "Ben de" ve karsi kutbu "Tanidik gelmedi" (KARARLAR.md 19 · 41.2).

          Sayilar esik altindayken basilmiyor: "2 kisi" karsi-kanit uretir
          (11.2). Esik hesabi bilesenin icinde, cunku iyimser guncellemeden
          sonra sayi degisiyor.

          Iki isaret TEK bilesende: birbirlerini disliyorlar ve dislamanin
          aninda gorunmesi gerekiyor (19.4).
        */}
        {/*
          Resmi soruda "Ben de" / "Tanidik gelmedi" YOK (42.2): o kart bu
          fonksiyonun basinda `GununSorusuKarti`na ayriliyor (45.4), buraya
          hic gelmiyor.
        */}
        <HikayeIsaretleri
          gonderiKimlik={hikaye.kimlik}
          baslangicBende={hikaye.bendeIsaretliMi}
          bendeHamSayi={hikaye.bendeHamSayi}
          bendeEsik={KANIT.bendeSayimEsigi}
          baslangicOlmadi={hikaye.bendeOlmadiIsaretliMi}
          olmadiHamSayi={hikaye.bendeOlmadiHamSayi}
          olmadiEsik={KANIT.bendeOlmadiSayimEsigi}
          karsitKutupAcikMi={OZELLIK.bendeOlmadiAktif}
        />

        {/*
          BILDIRME — menude, isaretlerin yaninda DEGIL (KARARLAR.md 9.1).

          Hikayede de gerekli: otomatik gizleme esigi hikaye icin de var
          (18.6, esik 5) ama onu TETIKLEYEN bir giris noktasi yoktu —
          yalnizca yanitlar bildirilebiliyordu. Esik, ulasilamayan bir
          mekanizmaydi.

          Kendi hikayeni bildiremezsin; sunucu da ayni kontrolu yapiyor.
        */}
        {!hikaye.benimMi ? (
          <span className="ml-auto">
            <GonderiMenusu gonderiKimlik={hikaye.kimlik} anonimMi={hikaye.yazarAdi === null} />
          </span>
        ) : null}
      </footer>

      {baslikBaglami ? (
        /*
          AKISTA YANITLAR ACILMIYOR — baslik sayfasina goturuyor.

          ⚠️ METIN "0 yanit" DEMIYOR. Yanitsiz bir hikayenin altinda gorunen
          sifir, yazara "kimse seninle ilgilenmedi" der — bu urunde en pahali
          hata (bu dosyanin ust yorumu). Sayi ancak VARSA yaziliyor; yoksa
          notr bir davet kaliyor.
        */
        <Link
          href={`/baslik/${baslikBaglami.yol}#hikaye-${hikaye.kimlik}`}
          className="text-baglanti -mx-2 -mb-3 inline-block px-2 py-3 text-sm underline underline-offset-4 transition-colors hover:decoration-2"
        >
          {hikaye.yanitSayisi > 0
            ? t("yanitlariGoster", { sayi: hikaye.yanitSayisi })
            : t("yanitla")}
        </Link>
      ) : (
        /*
          YANITLAR — urunun var olma kosulu (KARARLAR.md 9.5).
          Yanit yoksa "cevapsiz gonderi orani %0" hedefi yapisal olarak
          ulasilamaz; bu alan o dongunun kapandigi yer.
        */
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
