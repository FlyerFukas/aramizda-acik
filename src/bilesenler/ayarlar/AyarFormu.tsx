"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { SifreDegistir } from "@/bilesenler/ayarlar/SifreDegistir";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/istemci";
import { ayarlariKaydet, hesabiSil } from "@/lib/eylemler/ayarlar";
import {
  BAYKUS_UNIVERSITESI,
  AD_ISARETLERI,
  UNIVERSITE_AD_ISARETI,
  UNIVERSITELER,
  universiteGecerliMi,
  type UniversiteSlug,
} from "@/lib/yapilandirma";

/**
 * Hesap ayarlari — KARARLAR.md 9.4 · KVKK m.11 / GDPR m.17.
 */

export function AyarFormu({
  baslangic,
  kullaniciAdi,
  saatDilimleri,
}: {
  baslangic: {
    saatDilimi: string | null;
    anonimVarsayilan: boolean;
    proaktifBildirim: boolean;
    universite: string | null;
    /** 71: universite isareti acik mi (varsayilan kapali). */
    universiteIsaretiAcik: boolean;
  };
  kullaniciAdi: string;
  saatDilimleri: readonly string[];
}) {
  const t = useTranslations("Ayarlar");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  const [anonim, setAnonim] = useState(baslangic.anonimVarsayilan);
  const [proaktif, setProaktif] = useState(baslangic.proaktifBildirim);
  const [isaretAcik, setIsaretAcik] = useState(baslangic.universiteIsaretiAcik);
  const [dilim, setDilim] = useState(baslangic.saatDilimi ?? "");
  /**
   * ⚠️ VERITABANINDAN GELEN DEGER SINIRDA DOGRULANIYOR.
   *
   * Sutun serbest metin (`text`) — liste `yapilandirma.ts`'te oldugu ve goc
   * gerektirmeden degistigi icin. Listeden bir okul CIKARILIRSA eski
   * profillerde o slug kalir. Kor bir `as` ile gecmek, secicide bos gorunen
   * ama kaydedince geri yazilan hayalet bir deger uretirdi. Taninmayan slug
   * "soylemedi"ye dusuyor.
   */
  const [universite, setUniversite] = useState<UniversiteSlug | "">(
    baslangic.universite && universiteGecerliMi(baslangic.universite) ? baslangic.universite : "",
  );
  const [silmeMetni, setSilmeMetni] = useState("");

  /**
   * Oturumu kapatir ve ana ekrana doner.
   *
   * ⚠️ `router.push` DEGIL `window.location` — oturum degisikliginden sonra
   * istemci onbelleginde eski kullaniciya ait sunucu bileseni ciktisi
   * kalabiliyor. Tam yenileme, "cikis yaptim ama hala adimi goruyorum"
   * durumunu tamamen kapatiyor. Ayni gerekce `hesabiSil` akisinda da yazili.
   */
  function cikisYap() {
    basla(async () => {
      await signOut();
      toast.success(t("cikisYapildi"));
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bkz. yukaridaki not
      window.location.href = "/";
    });
  }

  function kaydet() {
    basla(async () => {
      const cevap = await ayarlariKaydet({
        saatDilimi: (dilim || null) as never,
        anonimVarsayilan: anonim,
        proaktifBildirim: proaktif,
        // Bos secim "soylemedi" demek; bos metin DEGIL null gidiyor.
        universite: universite || null,
        universiteIsaretiAcik: isaretAcik,
      });
      if (cevap !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }
      toast.success(t("kaydedildi"));
      router.refresh();
    });
  }

  function sil() {
    basla(async () => {
      const cevap = await hesabiSil(silmeMetni);
      if (cevap === "dogrulanmadi") {
        toast.error(t("silDogrulanmadi"));
        return;
      }
      if (cevap !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }
      toast.success(t("silindi"));
      /**
       * Tam sayfa yuklemesi: oturum cerezi artik gecersiz ve istemci
       * yonlendiricisi eski oturum onbellegini tasiyor. `router.push` ile
       * gidilse ust barda hala "Bildirimler" gorunurdu.
       */
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bkz. yukaridaki not
      window.location.href = "/";
    });
  }

  return (
    <div className="space-y-10">
      {/* ── GIZLILIK ─────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="font-heading text-foreground text-[1.2rem] font-bold">
          {t("gizlilikBaslik")}
        </h2>
        <div className="flex items-start gap-3">
          <Switch id="anonim" checked={anonim} onCheckedChange={setAnonim} />
          <div className="space-y-1">
            <Label htmlFor="anonim" className="font-normal">
              {t("anonimVarsayilan")}
            </Label>
            {/*
              9.4: anonimlik VARSAYILAN ACIK. Bu anahtar varsayilani
              DEGISTIRME hakki veriyor, varsayilani kaldirmiyor. Ayrica
              "gorunurluk degisikligi ASLA otomatik olmayacak" — yalnizca
              kullanicinin kendi eylemiyle degisiyor.
            */}
            <p className="text-muted-foreground text-sm text-pretty">{t("anonimAciklama")}</p>
          </div>
        </div>
      </section>

      {/* ── BILDIRIMLER ──────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="font-heading text-foreground text-[1.2rem] font-bold">
          {t("bildirimBaslik")}
        </h2>
        <div className="flex items-start gap-3">
          <Switch id="proaktif" checked={proaktif} onCheckedChange={setProaktif} />
          <div className="space-y-1">
            <Label htmlFor="proaktif" className="font-normal">
              {t("proaktifBildirim")}
            </Label>
            {/*
              ⚠️ TEPKI BILDIRIMLERININ KAPATILAMADIGI ACIKCA YAZILIYOR.
              Kullanici "bildirimleri kapattim" sanip yanitlari kacirmasin;
              ve o bildirimler zaten kapatilamaz — kuzey yildizinin teslim
              mekanizmasi (15.1).
            */}
            <p className="text-muted-foreground text-sm text-pretty">{t("proaktifAciklama")}</p>
          </div>
        </div>

        <div className="space-y-1.5 pt-2">
          <Label htmlFor="dilim">{t("saatDilimiBaslik")}</Label>
          <p className="text-muted-foreground text-sm text-pretty">{t("saatDilimiAciklama")}</p>
          {/*
            Yerel `<select>` — Base UI Select yerine bilerek.
            Kisa, statik, tek secimli bir liste; yerel eleman mobilde isletim
            sisteminin kendi secicisini aciyor ve klavye/ekran okuyucu
            davranisi bedava dogru geliyor.
          */}
          <select
            id="dilim"
            value={dilim}
            onChange={(e) => setDilim(e.target.value)}
            className="border-input bg-background focus-visible:ring-ring h-9 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">{t("saatDilimiVarsayilan")}</option>
            {saatDilimleri.map((d) => (
              <option key={d} value={d}>
                {d.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>

        {/*
          ── UNIVERSITE — ISTEGE BAGLI (KARARLAR.md 32.3) ────────────────

          ⚠️ BU ALAN BIR IFSA VEKTORU VE EKRANDA DA OYLE DAVRANILIYOR.

          Aciklama cumlesi bir nezaket degil, kisitlarin kullaniciya
          soylenmis hali: gonderilerde GORUNMEYECEGI ve yalnizca toplu
          sayida kullanilacagi ONCEDEN yaziyor. Bir kimlik bilgisini
          ne yapacagini soylemeden istemek, bu urunun sozuyle celisir.

          ⚠️ KAYIT AKISINA EKLENMEDI (32.3). Kayit zaten uzun ve kirilgan
          bir anda duruyor; oraya bir okul secici koymak, urune girisi
          zorlastirip hicbir sey kazandirmazdi. Burada, kullanici kendi
          isteyerek geldiginde soruluyor.

          ⚠️ BOLUM VE SINIF YOK ve eklenmeyecek: birlesim taninabilirligi
          birkac kat artirir ve urune hicbir sey katmaz.
        */}
        <div className="space-y-1.5 pt-2">
          <Label htmlFor="universite">{t("universiteBaslik")}</Label>
          <p className="text-muted-foreground text-sm text-pretty">{t("universiteAciklama")}</p>
          <select
            id="universite"
            value={universite}
            onChange={(e) => setUniversite(e.target.value as UniversiteSlug | "")}
            className="border-input bg-background focus-visible:ring-ring h-9 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            {/* "Soylemek istemiyorum" HER ZAMAN ilk secenek ve varsayilan. */}
            <option value="">{t("universiteSoyleme")}</option>
            {UNIVERSITELER.map((u) => (
              <option key={u.slug} value={u.slug}>
                {u.ad}
              </option>
            ))}
          </select>

          {/*
            BAYKUS (46.11) — Mimar Sinan secilince OTOMATIK. Kisi secerken ne
            olacagini goruyor: kaydetmeden once, secicinin hemen altinda.
          */}
          {universite === BAYKUS_UNIVERSITESI ? (
            <p className="text-muted-foreground pt-1 text-sm text-pretty">{t("baykusAciklama")}</p>
          ) : null}
          {/*
            UNIVERSITE ISARETI (71.2) — ACIK ONAYLA, varsayilan kapali. Mimar
            Sinan'da gorunmez: orada baykus otomatik (46.11). Kisi isareti
            secmeden once goruyor; anonim yazida asla gorunmedigi soyleniyor.
          */}
          {universite && universite !== BAYKUS_UNIVERSITESI && UNIVERSITE_AD_ISARETI[universite] ? (
            <div className="flex items-start gap-3 pt-2">
              <Switch
                id="universite-isareti"
                checked={isaretAcik}
                onCheckedChange={setIsaretAcik}
              />
              <div className="space-y-1">
                <Label htmlFor="universite-isareti" className="font-normal">
                  {t("isaretGoster", { isaret: AD_ISARETLERI[UNIVERSITE_AD_ISARETI[universite]] })}
                </Label>
                <p className="text-muted-foreground text-sm text-pretty">{t("isaretAciklama")}</p>
              </div>
            </div>
          ) : null}
        </div>

        <Button type="button" onClick={kaydet} disabled={bekliyor}>
          {t("kaydet")}
        </Button>
      </section>

      {/* ── SIFRE (46.12) ────────────────────────────────────────────── */}
      <SifreDegistir />

      {/* ── HESAP SILME ──────────────────────────────────────────────── */}
      <section className="border-border/60 space-y-3 border-t pt-8">
        <h2 className="font-heading text-foreground text-[1.2rem] font-bold">{t("hesapBaslik")}</h2>
        {/*
          ⚠️ CIKIS YAP — 19 Eylul'de EKLENDI. Oncesinde arayuzde HICBIR
          cikis yolu yoktu; oturum ancak `POST /api/auth/sign-out` ile
          kapatilabiliyordu (DURUM.md "siradaki adimlar"da aylardir yaziliydi).
          Gelistirme sirasinda da her seferinde elle yapildi — eksikligin
          gorunmemesinin sebebi buydu.

          Bu urunde ozellikle agir: hedef kitle 18-32, yani universite
          laboratuvari, yurt, kutuphane, ortak ev bilgisayari. Cikis
          yapamamak, birinin en utandigi seyleri yazdigi hesabi acik
          birakmasi demek.

          ⚠️ HESAP SILMENIN USTUNDE. Ikisi ayni bolumde ama cikis GERI
          ALINABILIR, silme degil. Yikici olan en altta kalmali.

          ⚠️ ONAY ISTEMIYOR: yanlislikla basilirsa bedeli bir kez daha giris
          yapmak. Onay ekrani koymak, ortak bilgisayardan hizlica cikmak
          isteyen kisiyi yavaslatirdi.
        */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="button" variant="outline" size="sm" onClick={cikisYap}>
            {t("cikisYap")}
          </Button>
          <p className="text-muted-foreground text-sm">{t("cikisAciklama")}</p>
        </div>

        <h3 className="border-border/60 border-t pt-6 font-medium">{t("silBaslik")}</h3>
        {/*
          NE SILINDIGI ACIKCA YAZILIYOR — "hikayelerin, yanitlarin,
          isaretlerin". Bu urunde gonderiler kisinin en kirilgan anlari;
          "hesabimi sildim ama yazdiklarim duruyor" sandirmak kabul edilemez.
        */}
        <p className="text-muted-foreground text-sm leading-relaxed text-pretty">
          {t("silAciklama")}
        </p>

        <div className="space-y-2 pt-1">
          <Label htmlFor="silOnay" className="text-sm font-normal">
            {t("silOnayIpucu", { ad: kullaniciAdi })}
          </Label>
          {/*
            ⚠️ ONAY KUTUSU DEGIL AD YAZDIRMA — bilincli surtunme.
            Kutu refleksle isaretlenir; ad yazmak niyet gerektirir. Sunucu da
            ayni kontrolu yapiyor (`hesabiSil`), yani istemci atlanamaz.
          */}
          <Input
            id="silOnay"
            value={silmeMetni}
            onChange={(e) => setSilmeMetni(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          <Button
            type="button"
            variant="destructive"
            onClick={sil}
            disabled={bekliyor || silmeMetni.trim() !== kullaniciAdi}
          >
            {t("silOnayla")}
          </Button>
        </div>
      </section>
    </div>
  );
}
