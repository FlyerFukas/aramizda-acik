"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { IsaretCipi } from "@/bilesenler/baslik/IsaretCipi";
import { SeritIzi } from "@/bilesenler/baslik/SeritIzi";
import { useRouter } from "@/i18n/navigation";
import { bendeDegistir } from "@/lib/eylemler/bende";
import { bendeOlmadiDegistir } from "@/lib/eylemler/bende-olmadi";

/**
 * Hikayenin iki isareti: "Ben de" ve karsi kutbu "Bende olmadi"
 * (KARARLAR.md 19).
 *
 * ⚠️ BU BIR YUKARI/ASAGI OY DEGIL.
 * Iki dugme de BIRINCI TEKIL SAHIS beyani:
 *   "Ben de"        -> bunu ben de yasadim
 *   "Bende olmadi"  -> bende oyle olmadi
 * Ikisi de isaretleyenin KENDISI hakkinda konusuyor; hicbiri yazar hakkinda
 * hukum vermiyor. Asagi oy "senin yasadigin gecersiz" der, bu dugme demez —
 * karsitligin guvenli olmasinin tek sebebi bu anlam farki.
 *
 * ⚠️ ORAN, YUZDE VE NET SKOR YOK (19.2).
 * Iki sayi birbirinden bagimsiz basiliyor, karsilastirilmiyor. "9'a 4" gibi
 * bir gosterim skor olurdu, skor siralama davetidir, siralama da 9.6'nin
 * yasakladigi yarismayi uretir. Her sayi KENDI esigini ayri asiyor (11.2).
 *
 * ⚠️ TEK BILESEN OLMASININ SEBEBI (19.4): iki isaret birbirini disliyor.
 * Ayri bilesenler olsalardi, "bende olmadi"ya basildigi anda "ben de" sunucu
 * cevabi gelene kadar secili kalirdi ve kullanici bir an kendini iki zit seyi
 * birden soylemis gorurdu. Durum ortak tutuluyor, dislama ANINDA gorunuyor.
 */
export function HikayeIsaretleri({
  gonderiKimlik,
  baslangicBende,
  bendeHamSayi,
  bendeEsik,
  baslangicOlmadi,
  olmadiHamSayi,
  olmadiEsik,
  /** `OZELLIK.bendeOlmadiAktif` — kapaliysa yalnizca "ben de" gorunur. */
  karsitKutupAcikMi,
}: {
  gonderiKimlik: string;
  baslangicBende: boolean;
  bendeHamSayi: number;
  bendeEsik: number;
  baslangicOlmadi: boolean;
  olmadiHamSayi: number;
  olmadiEsik: number;
  karsitKutupAcikMi: boolean;
}) {
  const t = useTranslations("Baslik");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  type Durum = { bende: boolean; bendeHam: number; olmadi: boolean; olmadiHam: number };

  const [durum, iyimserAyarla] = useOptimistic<Durum, Durum>(
    {
      bende: baslangicBende,
      bendeHam: bendeHamSayi,
      olmadi: baslangicOlmadi,
      olmadiHam: olmadiHamSayi,
    },
    (_onceki, yeni) => yeni,
  );

  /** Her sayi KENDI esigini asiyor; birbirlerine bakmiyorlar. */
  const bendeSayi = durum.bendeHam >= bendeEsik ? durum.bendeHam : null;
  const olmadiSayi = durum.olmadiHam >= olmadiEsik ? durum.olmadiHam : null;

  function hataylaIlgilen(sonuc: { durum: string }) {
    if (sonuc.durum === "girisGerekli") {
      // Kirilgan anda "once giris yap" demek yerine sessizce goturuyoruz.
      router.push("/kayit");
      return;
    }
    if (sonuc.durum === "cokFazlaDeneme") {
      toast.error(tHata("cokFazlaDeneme"));
      return;
    }
    if (sonuc.durum === "kapali") return;
    if (sonuc.durum === "hata") toast.error(tHata("genel"));
  }

  /** 68: bu oturumda yeni basildiysa senin seridin cizilerek gelir. */
  const [yeniSerit, setYeniSerit] = useState(false);

  function bendeTikla() {
    setYeniSerit(!durum.bende);
    basla(async () => {
      const yeni = !durum.bende;
      iyimserAyarla({
        bende: yeni,
        bendeHam: durum.bendeHam + (yeni ? 1 : -1),
        // Dislama: "ben de" acilinca karsi isaret ve sayisi ayni anda dusuyor.
        olmadi: yeni ? false : durum.olmadi,
        olmadiHam: yeni && durum.olmadi ? durum.olmadiHam - 1 : durum.olmadiHam,
      });
      hataylaIlgilen(await bendeDegistir(gonderiKimlik));
    });
  }

  function olmadiTikla() {
    basla(async () => {
      const yeni = !durum.olmadi;
      iyimserAyarla({
        olmadi: yeni,
        olmadiHam: durum.olmadiHam + (yeni ? 1 : -1),
        bende: yeni ? false : durum.bende,
        bendeHam: yeni && durum.bende ? durum.bendeHam - 1 : durum.bendeHam,
      });
      hataylaIlgilen(await bendeOlmadiDegistir(gonderiKimlik));
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <IsaretCipi
        metin={t("benDe")}
        sayi={bendeSayi !== null ? t("bendeSayaci", { sayi: bendeSayi }) : null}
        isaretli={durum.bende}
        bekliyor={bekliyor}
        ton="bende"
        onTikla={bendeTikla}
      />
      <SeritIzi
        sayi={bendeSayi}
        anahtar={gonderiKimlik}
        benim={durum.bende}
        yeni={yeniSerit && durum.bende}
      />

      {karsitKutupAcikMi ? (
        <IsaretCipi
          metin={t("bendeOlmadi")}
          sayi={olmadiSayi !== null ? t("bendeOlmadiSayaci", { sayi: olmadiSayi }) : null}
          isaretli={durum.olmadi}
          bekliyor={bekliyor}
          ton="notr"
          onTikla={olmadiTikla}
        />
      ) : null}
    </div>
  );
}
