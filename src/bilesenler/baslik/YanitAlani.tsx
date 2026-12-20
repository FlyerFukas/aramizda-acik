"use client";

import { adIsaretiGecerliMi } from "@/lib/yapilandirma";
import { AdIsaretleri } from "@/bilesenler/ortak/AdIsaretleri";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { IyiGeldiDugmesi } from "@/bilesenler/baslik/IyiGeldiDugmesi";
import { GonderiMenusu } from "@/bilesenler/baslik/GonderiMenusu";
import { YanitOyuAlani } from "@/bilesenler/baslik/YanitOyuAlani";
import { GeriAlmaKutusu } from "@/bilesenler/ortak/GeriAlmaKutusu";
import { DuyguRozeti } from "@/bilesenler/ortak/DuyguRozeti";
import { OrnekEtiketi } from "@/bilesenler/ortak/OrnekEtiketi";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Link, useRouter } from "@/i18n/navigation";
import { gonderiGeriAl } from "@/lib/eylemler/gonderi";
import { yanitVer } from "@/lib/eylemler/yanit";
import type { YanitOzeti } from "@/lib/sorgular/baslik";

/**
 * Yanitlar ve yanit yazma alani.
 *
 * ⚠️ URUNUN VAR OLMA KOSULU BURADAN GECIYOR (KARARLAR.md 9.5).
 * "Cevapsiz gonderi orani %0" ancak insanlar yanit yazabildiginde anlamli.
 *
 * YANIT YAZMA ENGELINI DUSURMEK:
 * Form acilinca ipucu goruniyor — "Ne soyleyeceğini bilmiyorsan 'ben de
 * yasadim' demek bile yeter." Bu bir nezaket cumlesi degil: okuyan kisi
 * cogu zaman bir sey soylemek ISTIYOR ama dogru sozu bulamadigi icin
 * susuyor. Normu acikca soylemek o esigi kaldiriyor.
 *
 * Yanitta duygu etiketi YOK: ana hikayede etiket kademeli ifsanin ilk
 * basamagi, yanitta ise asil sey soylenen soz.
 *
 * "IYI GELDI" ISARETI (KARARLAR.md 9.2): yanitlarin altinda, YALNIZCA hikaye
 * sahibine ve yalnizca baskasinin yaniti icin gorunuyor. Kademenin tek
 * besleyicisi — "kac gonderi yazdin" degil "kac kisiye iyi geldin".
 */

type Props = {
  ustGonderiKimlik: string;
  yanitlar: YanitOzeti[];
  /** Oturum yoksa yazma alani yerine giris yonlendirmesi. */
  girisVarMi: boolean;
  /** Hikayeyi bu kullanici mi yazdi — "iyi geldi" isareti yalnizca ona acik. */
  hikayeBenimMi: boolean;
};

export function YanitAlani({ ustGonderiKimlik, yanitlar, girisVarMi, hikayeBenimMi }: Props) {
  const t = useTranslations("Baslik");
  const tOy = useTranslations("YanitOyu");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();

  const [formAcikSecim, setFormAcik] = useState<boolean | null>(null);
  /**
   * Form "neden katilmiyorsun?" modunda mi aciliyor (KARARLAR.md 18.4).
   * Yalnizca IPUCU metnini degistiriyor — gonderilen sey yine normal bir yanit.
   */
  const [nedenSoruluyor, setNedenSoruluyor] = useState(false);
  const [anonimMi, setAnonimMi] = useState(true);

  /**
   * YARIM YANIT KAYBOLMAZ (KARARLAR.md 64, erisilebilirlik B16).
   *
   * Uzun ve kirilgan bir yaniti yazarken baska sayfaya bakip donen kisi
   * emegini bos alanla karsilarsa bir daha yazmaz — cevapsizligi ureten an.
   * Taslak hikaye basina tutuluyor ve gonderilince siliniyor.
   *
   * ⚠️ sessionStorage, localStorage DEGIL: ortak bilgisayarda sekme
   * kapaninca utanilan bir metnin cihazda kalmamasi gerekiyor. Tarayici
   * depolamayi engellerse (gizli pencere) sessizce eski davranisa duser.
   *
   * Taslak `useSyncExternalStore` ile okunuyor (TemaDugmesi ile ayni
   * gerekce): sunucu taslagi bilemez, effect icinde setState ikinci bir
   * render turu uretir. Kullanici yazmaya baslayinca `yazilan` one gecer.
   */
  const taslakAnahtari = `aramizda:yanit-taslak:${ustGonderiKimlik}`;
  const taslak = useSyncExternalStore(
    aboneYok,
    () => taslakOku(taslakAnahtari),
    () => null,
  );
  const [yazilan, setYazilan] = useState<string | null>(null);
  const metin = yazilan ?? taslak ?? "";
  const formAcik = formAcikSecim ?? Boolean(taslak?.trim());

  function metniGuncelle(yeni: string) {
    setYazilan(yeni);
    try {
      if (yeni.trim()) sessionStorage.setItem(taslakAnahtari, yeni);
      else sessionStorage.removeItem(taslakAnahtari);
    } catch {
      // Depolama kapali: taslak tutulmaz, yazma yine calisir.
    }
  }

  /**
   * SON GONDERILEN YANIT — pismanlik sigortasi icin (KANCA-DONGUSU.md 5.5).
   *
   * ⚠️ BU EKSIK BIR OZELLIK DEGILDI, YARIM KALMIS BIR SOZDU. Sunucu tarafi
   * bastan hazirdi: `yanitVer` `geriAlmaBitis` donduruyor, `gonderiGeriAl`
   * yanit durumunu tam isliyor. Ama hicbir ekranda dugme yoktu, yani sigorta
   * yalnizca HIKAYELER icin calisiyordu.
   *
   * Neden onemli: bu uründe yanit yazmak hikaye yazmaktan DAHA SIK ve kuzey
   * yildizinin teslim adimi orasi. Geri alinamayan bir yanit, yanit yazma
   * esigini yukseltir — "ya yanlis bir sey yazarsam" diye susan kisi tam da
   * cevapsizligi ureten kisi.
   */
  const [sonYanit, setSonYanit] = useState<{ kimlik: string; geriAlmaBitis: string } | null>(null);

  function gonder() {
    if (!metin.trim()) {
      toast.error(tHata("yanitBos"));
      return;
    }

    basla(async () => {
      const cevap = await yanitVer({
        ustGonderiKimlik,
        govde: metin.trim(),
        anonimMi,
      });

      if (cevap.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (cevap.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (cevap.durum === "gecersiz") {
        toast.error(tHata(cevap.alan));
        return;
      }
      if (cevap.durum === "hata") {
        toast.error(tHata("genel"));
        return;
      }

      /**
       * Ilk yaniti yazan kisiye ozel bir tesekkur.
       *
       * Yatirim yapan kisiye odul (KANCA-DONGUSU.md 4.4): bu kisi bir
       * gonderiyi cevapsizliktan cikardi — urunun var olma kosuluna
       * dogrudan katkida bulundu.
       */
      toast.success(cevap.ilkYanitMi ? t("ilkYanitSensin") : t("yanitGonderildi"));
      metniGuncelle("");
      setFormAcik(false);
      setNedenSoruluyor(false);
      setSonYanit({ kimlik: cevap.yanitKimlik, geriAlmaBitis: cevap.geriAlmaBitis });
      router.refresh();
    });
  }

  /**
   * Yaniti geri al — hikayedekiyle AYNI sunucu eylemi.
   *
   * ⚠️ `gonderiGeriAl` bir YANIT verildiginde ust hikayenin `yanitSayisi` ve
   * `ilkYanitZamani` alanlarini islemin icinde YENIDEN HESAPLIYOR. Tek yanit
   * geri alinirsa `ilkYanitZamani` NULL'a doner ve hikaye yanit kuyruguna
   * (7.1 Katman 2) GERI GIRER.
   *
   * Bu detay kuzey yildizinin dogrulugu demek: donmeseydi, sifir yanitli bir
   * hikaye sonsuza kadar "cevaplanmis" gorunur, kuyrukta bir daha asla
   * cikmaz ve gercekten cevapsiz kalan kisi terk edilirdi.
   *
   * Kuyruktaki yanit bildirimi de CASCADE ile gidiyor (Kapi 2): yanitini geri
   * alan biri, karsi tarafa "yanit geldi" dedirtmis olmuyor.
   */
  function yanitiGeriAl() {
    if (!sonYanit) return;

    basla(async () => {
      const cevap = await gonderiGeriAl(sonYanit.kimlik);

      if (cevap === "tamam") {
        toast.success(t("yanitGeriAlindi"));
        setSonYanit(null);
        router.refresh();
        return;
      }

      // Pencere dolduysa da genel hata da olsa: yapilabilecek bir sey yok,
      // kutuyu kaldiriyoruz ki kullanici bosuna tekrar denemesin.
      toast.error(tHata("genel"));
      setSonYanit(null);
    });
  }

  return (
    <div className="mt-3">
      {yanitlar.length > 0 ? (
        <ul className="border-border/60 mt-3 space-y-3 border-l-2 pl-4">
          {yanitlar.map((yanit) => (
            <YanitSatiri
              key={yanit.kimlik}
              yanit={yanit}
              hikayeBenimMi={hikayeBenimMi}
              onKatilmiyorum={() => {
                // Ceza degil ICERIK daveti (KARARLAR.md 18.4).
                setNedenSoruluyor(true);
                setFormAcik(true);
              }}
            />
          ))}
        </ul>
      ) : null}

      {/*
        PISMANLIK SIGORTASI — gonderilen yanitin HEMEN ALTINDA.

        Konum bilincli: yanit yukaridaki listeye dustu, goz oraya bakiyor.
        Kutu listenin altinda duruyor, yani "yazdigin sey su, istersen geri
        alabilirsin" sirasiyla okunuyor. Form dugmesinin altina konsaydi
        yeni bir yanit yazma daveti gibi gorunurdu.

        ⚠️ Gorunurlugu ZAMAN belirliyor, tiklama degil: pencere dolunca kutu
        kendiliginden kayboluyor (`GeriAlmaKutusu`). Kapatma dugmesi YOK —
        kullaniciya "bunu kapat" diye bir is daha vermek, sakinlestirmesi
        gereken bir andan bir gorev daha cikarmak olurdu.
      */}
      {sonYanit ? (
        <GeriAlmaKutusu
          bitis={sonYanit.geriAlmaBitis}
          pencereMetni={(dakika) => t("yanitGeriAlmaPenceresi", { dakika })}
          dugmeMetni={t("yanitGeriAl")}
          bekliyor={bekliyor}
          onGeriAl={yanitiGeriAl}
        />
      ) : null}

      {formAcik ? (
        <div className="mt-3 space-y-2">
          {/*
            GORUNUR ETIKET (66.12, B06: yer tutucu etiket degildir). "Sende
            nasildi?": benzer deneyimi anlatan yanit utanctan toparlanmayi
            empati cumlesinden cok iyilestiriyor (Vorauer 2019). "Tavsiye ver"
            ya da "Destek ol" DEGIL.
          */}
          <Label
            htmlFor={`yanit-metni-${ustGonderiKimlik}`}
            className="font-heading text-[1.0625rem] font-normal"
          >
            {t("yanitSorusu")}
          </Label>
          <Textarea
            id={`yanit-metni-${ustGonderiKimlik}`}
            value={metin}
            onChange={(e) => metniGuncelle(e.target.value)}
            placeholder={t("yanitYaz")}
            rows={3}
            maxLength={4000}
            autoFocus
          />
          {/*
            IPUCU MODA GORE DEGISIYOR.
            Normal: yazma engelini dusuren norm cumlesi.
            "Katilmiyorum" sonrasi: gerekce daveti — sifir maliyetli cezayi
            iceriğe cevirmek (KARARLAR.md 18.4). Ikisi de BASKI ICERMIYOR;
            yazmadan kapatmak oyu bozmuyor ve bu acikca soyleniyor.
          */}
          {nedenSoruluyor ? (
            <p className="text-muted-foreground text-sm">
              {tOy("nedenSorusu")} <span className="opacity-80">{tOy("nedenIpucu")}</span>
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">{t("yanitIpucu")}</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" size="sm" disabled={bekliyor} onClick={gonder}>
              {bekliyor ? t("yanitGonderiliyor") : t("yanitGonder")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={bekliyor}
              onClick={() => {
                setFormAcik(false);
                setNedenSoruluyor(false);
              }}
            >
              {t("yanitVazgec")}
            </Button>

            {/* 79.2: kutu 16 px, basilan alan 44 px (satir + kutunun ::after'i). */}
            <div className="flex min-h-11 items-center gap-2">
              <Checkbox
                id={`yanit-anonim-${ustGonderiKimlik}`}
                className="after:-inset-3.5"
                checked={anonimMi}
                onCheckedChange={(d) => setAnonimMi(d === true)}
              />
              <Label
                htmlFor={`yanit-anonim-${ustGonderiKimlik}`}
                className="cursor-pointer py-3 text-sm font-normal"
              >
                {t("yanitAnonim")}
              </Label>
            </div>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="mt-1 -ml-2.5"
          onClick={() => (girisVarMi ? setFormAcik(true) : router.push("/kayit"))}
        >
          {t("yanitla")}
        </Button>
      )}
    </div>
  );
}

/**
 * Tek yanit satiri — oy, katlama ve bildirme burada.
 *
 * Ayri bilesen cunku KATLAMA yerel bir duruma ihtiyac duyuyor ("yine de
 * goster" tiklandi mi) ve bunu liste seviyesinde tutmak her yanit icin ayri
 * bir kayit gerektirirdi.
 */
function YanitSatiri({
  yanit,
  hikayeBenimMi,
  onKatilmiyorum,
}: {
  yanit: YanitOzeti;
  hikayeBenimMi: boolean;
  onKatilmiyorum: () => void;
}) {
  const tIsaret = useTranslations("AdIsareti");
  const t = useTranslations("Baslik");
  const tDuygu = useTranslations("Duygu");
  const tOy = useTranslations("YanitOyu");
  const bicim = useFormatter();
  /**
   * `useNow()` istemcide render anindaki saat. Sunucu ciktisiyla birkac
   * saniye farkli olabiliyor; bir saat sinirina denk gelirse ("2 saat" /
   * "3 saat") metin farkli cikar — o yuzden `<time>` uzerinde
   * `suppressHydrationWarning`. Veri ayni, yalnizca yuvarlama sinirinda.
   */
  const simdi = useNow();

  /**
   * KATLAMA SILME DEGIL (KARARLAR.md 18.3).
   *
   * Katlanmis yanit DOM'da duruyor, yalnizca varsayilan olarak kapali.
   * "Yine de goster" baglantisi HER ZAMAN orada — cogunluk bir azinligi
   * susturamaz, yalnizca varsayilani degistirir.
   */
  const [acildi, setAcildi] = useState(false);
  const katli = yanit.durum === "katlanmis" && !acildi;

  if (katli) {
    return (
      <li className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
        <span>{tOy("katlandi")}</span>
        <button
          type="button"
          onClick={() => setAcildi(true)}
          className="hover:text-foreground focus-visible:ring-ring rounded underline underline-offset-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          {tOy("katlandiGoster")}
        </button>
      </li>
    );
  }

  return (
    <li>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
        {/*
          Yanit yazani profiline gidiyor — "iyi seyler yazanlari takip etmek"
          en cok burada anlam kaziniyor (KARARLAR.md 37). Anonimse `null`.
        */}
        {yanit.yazarAdi && yanit.yazarKullaniciAdi ? (
          <Link
            href={`/u/${yanit.yazarKullaniciAdi}`}
            className="hover:text-foreground hover:underline"
          >
            {yanit.yazarAdi}
          </Link>
        ) : (
          <span>{t("anonim")}</span>
        )}
        {/* 46.4: acik onayli rozet; anonimde veri katmani zaten `false`. */}
        {yanit.yazarAdi ? (
          <AdIsaretleri
            kullaniciAdi={yanit.yazarKullaniciAdi}
            baykus={yanit.yazarBaykus}
            isaret={yanit.yazarAdIsareti}
            vip={yanit.yazarVip}
            etiketler={{
              baykus: t("baykus"),
              vip: t("vip"),
              isaret: adIsaretiGecerliMi(yanit.yazarAdIsareti)
                ? tIsaret(yanit.yazarAdIsareti)
                : undefined,
            }}
          />
        ) : null}
        {/*
          ZAMAN — hikaye kartindakiyle ayni bicim ("3 saat once").
          Eskiden yanitta HIC yoktu: hikayenin altinda "19 saat once" yazip
          yanitin ne zaman geldigi gorunmuyordu (prova geri bildirimi,
          28 Eylul). Yazar icin de anlamli: "biri bana 10 dakika icinde
          donmus" bilgisi kuzey yildizinin kullaniciya gorunen yuzu.
        */}
        <span aria-hidden="true">·</span>
        <time dateTime={new Date(yanit.olusturmaTarihi).toISOString()} suppressHydrationWarning>
          {bicim.relativeTime(new Date(yanit.olusturmaTarihi), simdi)}
        </time>
        {/* Tohum icerigi acikca isaretli (KARARLAR.md 42). */}
        {yanit.ornekMi ? <OrnekEtiketi etiket={t("ornek")} aciklama={t("ornekAciklama")} /> : null}
        {yanit.duyguEtiketi ? (
          <DuyguRozeti duygu={yanit.duyguEtiketi} etiket={tDuygu(yanit.duyguEtiketi)} />
        ) : null}

        {/*
          "Topluluk bunu dogruladi" — SAYISIZ etiket (18.3).
          "4 kisi dogruladi" DEGIL: sayi gorunur oldugu an skor olur.
        */}
        {yanit.durum === "dogrulandi" ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-primary font-medium">{tOy("dogrulandi")}</span>
          </>
        ) : null}
      </div>

      <p className="mt-1 leading-relaxed text-pretty break-words">{yanit.govde}</p>

      {/*
        ⚠️ YANITTA "BEN DE" YOK (KARARLAR.md 41.5).

        Eskiden vardi — bilincli bir karardan degil, yanitlarin hikayelerle
        ayni tabloda durmasindan. Prova kullanicisi yakaladi: "Ben de" ile
        "Katiliyorum" yan yana ayni seyi soyluyor gibi okunuyordu; hikaye
        sahibi dort dugme goruyordu. Model artik tek:
          hikaye  "bunu sen de yasadin mi?"  -> Ben de · Tanidik gelmedi
          yanit   "bu yanit yerinde mi?"      -> Katiliyorum · Katilmiyorum
        (+ hikaye sahibine "Iyi geldi", 15.5). Eski yanit isaretleri
        veritabaninda duruyor, yalnizca gosterilmiyor.
      */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {/*
          Isaret YALNIZCA hikaye sahibinde ve BASKASININ yanitinda.
          Kendi yanitina isaret vermek kademe sayacini tek basina
          yukseltirdi; sunucu da ayni kontrolu yapiyor.
        */}
        {hikayeBenimMi && !yanit.benimMi ? (
          <IyiGeldiDugmesi
            yanitKimlik={yanit.kimlik}
            baslangicIsaretli={yanit.iyiGeldiIsaretliMi}
          />
        ) : null}

        {/* Kendi yanitina oy verilemiyor — sunucu da ayni kontrolu yapiyor. */}
        {!yanit.benimMi ? (
          <YanitOyuAlani
            yanitKimlik={yanit.kimlik}
            baslangicOyum={yanit.oyum}
            onKatilmiyorum={onKatilmiyorum}
          />
        ) : null}

        {/*
          Bildirme DUGME TEPSISINDE DEGIL MENUDE (KARARLAR.md 9.1).
          "Ben de" ve oylar birer DAVET; bildirme bir ISTISNA. Yan yana
          durunca bildirme de bir etkilesim secenegi gibi gorunur ve
          "begenmedim" anlaminda kullanilmaya baslanir.
        */}
        {!yanit.benimMi ? (
          <GonderiMenusu gonderiKimlik={yanit.kimlik} anonimMi={yanit.yazarAdi === null} />
        ) : null}

        {yanit.durum === "katlanmis" && acildi ? (
          <button
            type="button"
            onClick={() => setAcildi(false)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            {tOy("katlandiGizle")}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Taslak yalnizca bu sekmede yaziliyor; baska sekmeyi dinlemeye gerek yok. */
function aboneYok() {
  return () => {};
}

function taslakOku(anahtar: string): string | null {
  try {
    return sessionStorage.getItem(anahtar);
  } catch {
    return null;
  }
}
