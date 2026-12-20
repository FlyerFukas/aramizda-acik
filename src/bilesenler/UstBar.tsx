import { Compass, House, Settings, ShieldCheck, User, Users } from "lucide-react";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

import { BildirimRozeti } from "@/bilesenler/bildirim/BildirimRozeti";
import { GezinmeBaglantisi, KapsulBaglanti } from "@/bilesenler/GezinmeBaglantisi";
import { HarflemeYazi } from "@/bilesenler/HarflemeYazi";
import { HARFLEME } from "@/lib/harfleme";
import { Marka } from "@/bilesenler/Marka";
import { TemaDugmesi } from "@/bilesenler/TemaDugmesi";
import { Link } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { okunmamisBildirimSayisi } from "@/lib/sorgular/bildirim";
import { cn } from "@/lib/utils";

/**
 * Ust bar — uygulama adi, gezinme ve bildirim rozeti.
 *
 * ⚠️ "UYE OL" VAR, KAYIT DUVARI YOK (KARARLAR.md 44.6 · 5.1).
 * 5.1 "kaydol dugmesi yok" diyordu; prova kullanicilari tersini istedi:
 * uye olmanin yolu gorunmuyordu, yazmaya kalkinca ogreniliyordu. Dugme
 * yalnizca oturumsuz ziyaretciye ve icerigin ONUNE gecmiyor: okumak yine
 * serbest, form yok, perde yok. 5.1'in asil kurali (kirilgan andaki kisiyi
 * FORMLA karsilamamak) aynen duruyor.
 */
export async function UstBar() {
  const t = await getTranslations("Ortak");
  const tGez = await getTranslations("Gezinme");

  const oturum = await auth.api.getSession({ headers: await headers() });
  const okunmamis = oturum?.user ? await okunmamisBildirimSayisi(oturum.user.id) : 0;

  return (
    <header className="border-border/60 bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
        <Link
          href="/"
          className="text-foreground font-heading -m-3 flex min-w-0 items-center gap-2 rounded-md p-3 text-[1.375rem] leading-none font-bold tracking-[-0.01em]"
        >
          {/* Isaret `currentColor` (KARARLAR.md 39). */}
          <Marka className="text-bende size-[22px] shrink-0" />
          {/*
            AD: "aramizda kalsin" (KARARLAR.md 43). Tasarimin egriye
            cevrilmis yazi logosunda yalnizca "aramizda" harfleri var; "kalsin"
            eklenemedigi icin ad GERCEK METIN olarak yaziliyor.

            ⚠️ DAR EKRANDA YAZI GIZLENIYOR (36.6 · 44.6). Oturum acikken sagda
            yedi simge var (yoneticide dokuz, 46.6): 560 px altinda ad sigmiyor;
            375 px'te dokuz x 32 px + isaret + bosluk = 366 px, sigiyor.
            Oturumsuz ziyaretcide dort simge + "Giris yap" + "Uye ol" (50.2):
            olculdu, 460 px'te ad kesiliyor, 500'de tam; esik 520. 360 px'te
            dugmeler tasmadan sigiyor. `sr-only`: ekran okuyucu adi yine okuyor.
          */}
          {/* 69.7: harfleme gelince SVG, gelene kadar Young Serif metin. */}
          <HarflemeYazi
            kaynak={HARFLEME.logo}
            metin={t("uygulamaAdi")}
            className={cn(
              "truncate lowercase",
              oturum?.user ? "max-[560px]:sr-only" : "max-[520px]:sr-only",
            )}
          />
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          {/*
            ANA SAYFA (44.6). Logoya basmak ana sayfaya donuyordu ama prova
            kullanicisi bunu bilmiyordu: "kesfet var, ana sayfa yok." Simge
            herkese, oturum kosulunun disinda.
          */}
          {/* Aktif sayfa simgesi parlak + nokta (53.1, `GezinmeBaglantisi`). */}
          <GezinmeBaglantisi href="/" etiket={tGez("anaSayfa")}>
            <House className="size-5" aria-hidden="true" />
          </GezinmeBaglantisi>

          {/*
            KESFET — baslik listesi (KARARLAR.md 22.6).

            Oturum KOSULUNUN DISINDA: `/kesfet`te kayit duvari yok (5.1) ve
            ana ekran artik akis oldugu icin basliklara gitmenin baska yolu
            kalmadi.
          */}
          <GezinmeBaglantisi href="/kesfet" etiket={tGez("kesfet")} yaziGorunsun>
            <Compass className="size-5" aria-hidden="true" />
          </GezinmeBaglantisi>

          {/*
            TEMA — oturum kosulunun DISINDA (KARARLAR.md 34). Okuyanlarin
            buyuk kismi giris yapmamis olacak (5.1). Renk secici KALDIRILDI
            (KARARLAR.md 65): tek kimlik, koyu turuncu; yalnizca gece/gunduz.
          */}
          <TemaDugmesi />

          {oturum?.user ? (
            <>
              <BildirimRozeti kullaniciKimlik={oturum.user.id} okunmamisSayi={okunmamis} />

              {/*
              MODERASYON — yalnizca moderatore gorunuyor.
              Yetki kontrolu sayfada AYRICA yapiliyor; buradaki kosul bir
              guvenlik siniri degil, gereksiz bir baglantiyi gizlemek.
            */}
              {oturum.user.role === "admin" ? (
                <GezinmeBaglantisi href="/moderasyon" etiket={tGez("moderasyon")}>
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </GezinmeBaglantisi>
              ) : null}
              {/* YONETIM (46.6) — uye listesi ve sayilar; ayni rol kapisi. */}
              {oturum.user.role === "admin" ? (
                <GezinmeBaglantisi href="/yonetim" etiket={tGez("yonetim")}>
                  <Users className="size-5" aria-hidden="true" />
                </GezinmeBaglantisi>
              ) : null}

              {/*
              KENDI ARSIVI (KANCA-DONGUSU.md 5.6). Yildonumu bildirimi bu
              sayfaya goturuyor; bildirim gelmeden once de bir yolu olmasi
              gerekiyor. Sayfanin basligi "Senin yazdiklarin", bir kimlik
              vitrini degil.
            */}
              <GezinmeBaglantisi href="/ben" etiket={tGez("profil")}>
                <User className="size-5" aria-hidden="true" />
              </GezinmeBaglantisi>

              {/*
              AYARLAR — saat dilimi, anonimlik varsayilani ve HESAP SILME
              (KVKK m.11). Baglanti olmadan uclu de olu kalirdi.
            */}
              <GezinmeBaglantisi href="/ayarlar" etiket={tGez("ayarlar")}>
                <Settings className="size-5" aria-hidden="true" />
              </GezinmeBaglantisi>
            </>
          ) : (
            <>
              {/*
                GIRIS YAP (50.2) — "Uye ol"un yaninda, cerceveli. Yalnizca
                "Uye ol" varken mevcut uye kayit formuna dusuyordu (adres
                degisince herkes yeniden giris yapacak).
              */}
              <KapsulBaglanti
                href="/giris"
                aktifClassName="border-foreground/60 bg-accent"
                className="border-border text-foreground hover:bg-accent focus-visible:ring-ring ml-1 inline-flex h-8 items-center rounded-md border px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:h-9 sm:px-4"
              >
                {tGez("girisYap")}
              </KapsulBaglanti>
              {/*
                UYE OL (44.6) — metinli, simge degil: bir simge "hesap"
                anlamina da gelebilirdi, "uye ol" yalnizca bir sey demek.
                Birincil renk: ust bardaki tek dolu dugme bu.
              */}
              <KapsulBaglanti
                href="/kayit"
                aktifClassName="ring-primary/40 ring-2 ring-offset-2 ring-offset-background"
                className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring inline-flex h-8 items-center rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:h-9 sm:px-4"
              >
                {tGez("uyeOl")}
              </KapsulBaglanti>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
