"use client";

import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { EN_FAZLA_DUYGU, useKompozor } from "@/lib/durum/kompozor";
import { baslikKonusu } from "@/lib/eylemler/baslik-konusu";
import { gonderiPaylas } from "@/lib/eylemler/gonderi";
import { DUYGULAR, KONULAR, type Konu } from "@/lib/yapilandirma";
import { cn } from "@/lib/utils";

import { BenzerBaslikOnerisi } from "./BenzerBaslikOnerisi";
import { KunyeAlani, RumuzAlani } from "./KunyeVeRumuz";
import { PaylasildiEkrani, type PaylasimSonucu } from "./PaylasildiEkrani";
import { YarimCumleler } from "./YarimCumleler";

/**
 * Kompozor — kademeli ifsa (KANCA-DONGUSU.md 5.4).
 *
 * ── UC ASAMA, YALNIZCA BIRI ZORUNLU ───────────────────────────────────────
 *   1. duygu etiketi   tek dokunus        ZORUNLU
 *   2. tek cumle       istege bagli
 *   3. govde           istege bagli
 *
 * "1. asamada durmak gecerli bir gonderidir." Utanc anindaki insanin yazma
 * yetenegi sifira yakin; zorunlu metin alani bu urunu oldurur (4.2).
 *
 * SAYFA DEGIL KATMAN (6.4): her ekrandan aciliyor, kullaniciyi okudugu yerden
 * koparmiyor. Taslak tarayicida saklaniyor, kapatip acinca kaybolmuyor.
 */

export function Kompozor({ anonimVarsayilan = true }: { anonimVarsayilan?: boolean }) {
  const t = useTranslations("Kompozor");
  const tDuygu = useTranslations("Duygu");
  const tKonu = useTranslations("Konu");
  const tHata = useTranslations("KimlikHata");
  const tBaslik = useTranslations("Baslik");
  const tKunye = useTranslations("Kunye");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const cumleKutusu = useRef<HTMLInputElement>(null);
  const [sonuc, setSonuc] = useState<PaylasimSonucu | null>(null);

  const acikMi = useKompozor((d) => d.acikMi);
  const taslak = useKompozor((d) => d.taslak);
  /* D3: yarim cumle secilince imlec bosluga; deger islendikten SONRA konur. */
  const bekleyenImlec = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (bekleyenImlec.current === null) return;
    cumleKutusu.current?.setSelectionRange(bekleyenImlec.current, bekleyenImlec.current);
    bekleyenImlec.current = null;
  }, [taslak.tekCumle]);
  const kapat = useKompozor((d) => d.kapat);
  const guncelle = useKompozor((d) => d.taslakGuncelle);
  const temizle = useKompozor((d) => d.taslakTemizle);

  /**
   * KULLANICININ ANONIMLIK VARSAYILANI (KARARLAR.md 9.4 · /ayarlar).
   *
   * ⚠️ YALNIZCA BOS TASLAKTA uygulanıyor. Kullanici bir sey yazmaya
   * baslamissa ve o taslakta anonimligi elle degistirmisse, ayarlar
   * sayfasindaki tercih o yarim yaziyi EZMEMELI — gorunurluk degisikligi
   * asla otomatik olmayacak (9.4 ek karari).
   *
   * Yani ayar "yeni yazdiklarimin baslangic degeri" demek, gecmise donuk
   * bir anahtar degil.
   */
  const bosTaslak =
    taslak.duygular.length === 0 &&
    !taslak.baslikMetni.trim() &&
    !taslak.tekCumle.trim() &&
    !taslak.govde.trim();

  useEffect(() => {
    if (acikMi && bosTaslak && taslak.anonimMi !== anonimVarsayilan) {
      guncelle({ anonimMi: anonimVarsayilan });
    }
    // `taslak.anonimMi` bilerek bagimlilikta: kullanici elle degistirdiginde
    // bu etki bir daha kosup geri almasin diye `bosTaslak` da kontrol ediliyor.
  }, [acikMi, bosTaslak, anonimVarsayilan, taslak.anonimMi, guncelle]);

  /**
   * SECILEN MEVCUT BASLIGIN KONUSU (KARARLAR.md 32.6).
   *
   * Eskiden mevcut bir baslik secilince konu alani TAMAMEN kayboluyordu —
   * kullanici konu diye bir seyin varligini hic gormuyordu. Simdi:
   *   - yeni baslik               -> secici (degismedi)
   *   - konusu olan baslik        -> konu SALT OKUNUR gosteriliyor
   *   - konusu bos eski baslik    -> secici; ilk secen dolduruyor
   *
   * Durum `{ kimlik, konu }` olarak tutuluyor ve yalnizca kimlik gecerli
   * secimle eslesince kullaniliyor: eski bir cevap yeni secimin ustune
   * yazilmasin. `setState` yalnizca await SONRASI, geri cagrida — effect
   * govdesinde senkron degil.
   */
  const [baslikKonu, setBaslikKonu] = useState<{
    kimlik: string;
    konu: Konu | null | undefined;
  } | null>(null);
  const secilen = taslak.secilenBaslikKimlik;
  useEffect(() => {
    if (!secilen) return;
    let iptal = false;
    void baslikKonusu(secilen).then((konu) => {
      if (!iptal) setBaslikKonu({ kimlik: secilen, konu });
    });
    return () => {
      iptal = true;
    };
  }, [secilen]);
  const mevcutKonu = secilen && baslikKonu?.kimlik === secilen ? baslikKonu.konu : undefined;
  /** Mevcut basligin konusu zaten var mi — varsa secici yerine salt okunur. */
  const konuKilitli = Boolean(secilen) && typeof mevcutKonu === "string";

  const gonderilebilir = taslak.duygular.length > 0 && taslak.baslikMetni.trim().length >= 3;

  function paylas() {
    const [anaDuygu, ...ekDuygular] = taslak.duygular;
    if (!anaDuygu) {
      toast.error(tHata("duyguSecilmedi"));
      return;
    }

    basla(async () => {
      const cevap = await gonderiPaylas({
        baslikMetni: taslak.baslikMetni.trim(),
        baslikKimlik: taslak.secilenBaslikKimlik ?? undefined,
        duygu: anaDuygu,
        ekDuygular,
        konu: taslak.konu ?? undefined,
        tekCumle: taslak.tekCumle.trim() || undefined,
        govde: taslak.govde.trim() || undefined,
        anonimMi: taslak.anonimMi,
        rumuz: (taslak.anonimMi && taslak.rumuz.trim()) || undefined,
        kunyeSure: taslak.kunyeSure || undefined,
        kunyeYer: taslak.kunyeYer || undefined,
        kunyeYil: taslak.kunyeYil ? Number(taslak.kunyeYil) : undefined,
        kunyeDeneme: taslak.kunyeDeneme || undefined,
      });

      /*
        OTURUM YOK → KAYIT, giris degil (KARARLAR.md 44.6). Buraya gelen
        cogunlukla hic hesabi olmayan ziyaretci; giris formu ona "once hesap
        ac" demenin uzun yolu. Katman kapaniyor ki form gorunsun; taslak
        tarayicida duruyor, uye olunca kaldigi yerden aciliyor.
      */
      if (cevap.durum === "girisGerekli") {
        kapat();
        toast(t("uyelikGerekli"));
        router.push("/kayit");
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

      // 69.3: onizleme taslak silinmeden ONCE yakalaniyor.
      const onizleme = {
        metin: (taslak.tekCumle.trim() || taslak.govde.trim()).slice(0, 280),
        imza: taslak.anonimMi ? taslak.rumuz.trim() || tBaslik("anonim") : t("onizlemeAdinla"),
        kunye: [
          taslak.kunyeSure ? tKunye(`sure_${taslak.kunyeSure}`) : null,
          taslak.kunyeDeneme ? tKunye(`deneme_${taslak.kunyeDeneme}`) : null,
          taslak.kunyeYer ? tKunye(`yer_${taslak.kunyeYer}`) : null,
          taslak.kunyeYil || null,
        ].filter((k): k is string => Boolean(k)),
      };

      // Taslak yalnizca BASARILI paylasimdan sonra siliniyor.
      temizle();
      setSonuc({ ...cevap, onizleme });
    });
  }

  /**
   * Katmani kapatir ve paylasim sonucunu temizler.
   *
   * Acik/kapali TEK kaynaktan yonetiliyor: `acikMi`. `sonuc` yalnizca
   * katmanin ICINDE ne gosterilecegini belirliyor (form mu, "Paylasildi"
   * ekrani mi).
   */
  function kapatVeSifirla() {
    setSonuc(null);
    kapat();
  }

  return (
    <Sheet open={acikMi} onOpenChange={(acik) => !acik && kapatVeSifirla()}>
      <SheetContent
        side="bottom"
        className="border-t-bende max-h-[96svh] overflow-y-auto border-t-4"
      >
        <div className="mx-auto w-full max-w-xl px-5 pt-2 pb-8">
          {sonuc ? (
            <PaylasildiEkrani sonuc={sonuc} onKapat={kapatVeSifirla} />
          ) : (
            <>
              <SheetTitle className="sr-only">{t("ac")}</SheetTitle>

              {/* ── Baslik ─────────────────────────────────────────────── */}
              <div className="space-y-1.5">
                <Label htmlFor="kompozor-baslik" className="text-base font-medium">
                  {t("baslikSorusu")}
                </Label>
                <Input
                  id="kompozor-baslik"
                  value={taslak.baslikMetni}
                  onChange={(e) => guncelle({ baslikMetni: e.target.value })}
                  placeholder={t("baslikYerTutucu")}
                  /* 65.7: yazan, basliginin akista nasil gorunecegini gorsun. */
                  className="font-heading h-12 text-[1.3rem] font-bold md:text-[1.3rem]"
                  maxLength={120}
                  autoComplete="off"
                />
                <p className="text-muted-foreground text-sm">{t("baslikIpucu")}</p>

                {/*
                  BENZER BASLIK ONERISI (KARARLAR.md 14.1 · 23 · B1).

                  ⚠️ BASLIK YAZILIRKEN, burada (69.5 GERI ALINDI). Brifin "yazma
                  bitince goster" onerisi 14.1/23 ile celisiyordu: oneri
                  yazilar ayni baslikta toplansin diye var; yazma bittikten
                  sonra gelirse kisi coktan yeni baslik acmis olur.

                  ⚠️ ACILIR KUTU DEGIL, AKISIN ICINDE BIR PANEL — bilerek.
                  Acilir kutu iki sey yapardi: alt sayfanin kaydirmasiyla
                  carpisirdi ve "bir deger sec" diye okunurdu. Buradaki sey
                  bir form yardimcisi degil ICERIK: "aynisini yasayan
                  insanlar zaten burada." Sayfayi asagi itmesi dogru, cunku
                  okunmasini istedigimiz sey o.

                  Kompozorun geri kalanini BLOKLAMIYOR: panel acikken de
                  duygu secilebiliyor, metin yazilabiliyor, paylasilabiliyor.
                */}
                <BenzerBaslikOnerisi
                  terim={taslak.baslikMetni}
                  /*
                    ⚠️ METIN VE KIMLIK BIRLIKTE ALINIYOR: slug === slugYap(metin)
                    varsayimi garantili degil; kimlik tasininca secim ne
                    demekse o oluyor (23.5).
                  */
                  onSec={(baslikMetni, baslikKimlik) =>
                    guncelle({ baslikMetni, secilenBaslikKimlik: baslikKimlik })
                  }
                />
              </div>

              {/* ── Asama 1: duygu etiketi (tek zorunlu alan) ──────────── */}
              {/*
                ⚠️ `id="duygu-etiketleri"` BIR TUTAMAK — silme.

                Testler once `fieldset button[aria-pressed]` ile sayiyordu.
                19 Eylul'de konu cipleri eklendi — onlar da bir `fieldset`
                icinde ve onlarda da `aria-pressed` var; sayim 7'den 16'ya
                cikti ve iki test birden dustu. Yapiya degil ADA tutunmak
                bunu engelliyor (ayni ders: `#basliklar`, `#baslik-sayaci`).
              */}
              <fieldset id="duygu-etiketleri" className="mt-6">
                <legend className="text-base font-medium">{t("duyguSorusu")}</legend>
                {/* 47.4: birden fazla duygu, en fazla uc. */}
                <p className="text-muted-foreground mt-0.5 text-sm">{t("duyguIpucu")}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DUYGULAR.map((duygu) => {
                    const secili = taslak.duygular.includes(duygu);
                    // 47.4: en fazla uc; dolunca secilmemisler pasif (secililer kaldirilabilir).
                    const dolu = !secili && taslak.duygular.length >= EN_FAZLA_DUYGU;
                    return (
                      <button
                        key={duygu}
                        type="button"
                        aria-pressed={secili}
                        disabled={dolu}
                        onClick={() =>
                          guncelle({
                            duygular: secili
                              ? taslak.duygular.filter((d) => d !== duygu)
                              : [...taslak.duygular, duygu],
                          })
                        }
                        /*
                          ⚠️ SECILI CIP DUYGUNUN KENDI RENGINI ALIYOR
                          (KARARLAR.md 33.2) — eskiden hepsi AMBER oluyordu.

                          Iki sorun vardi: (1) amber "ben de"nin rengi (16.3);
                          baska yerde kullanmak o isaretin anlamini zayiflatir.
                          (2) Yedi duygu icin TEK renk, secimin NE oldugunu
                          degil yalnizca YAPILDIGINI gosteriyordu. Simdi
                          kullanici kompozorde sectigi rengi akista kendi
                          kartinda geri goruyor.
                        */
                        style={
                          secili
                            ? {
                                color: `var(--duygu-${duygu.replaceAll("_", "-")})`,
                                backgroundColor: `var(--duygu-${duygu.replaceAll("_", "-")}-zemin)`,
                                borderColor: `var(--duygu-${duygu.replaceAll("_", "-")})`,
                              }
                            : undefined
                        }
                        className={cn(
                          "focus-visible:ring-ring rounded-md border px-3.5 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                          "focus-visible:ring-2 focus-visible:outline-none",
                          secili
                            ? "font-medium"
                            : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                        )}
                      >
                        {tDuygu(duygu)}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/*
                ── KONU — YALNIZCA YENI BASLIK ACILIRKEN (KARARLAR.md 32.1) ──

                ⚠️ BU ALANIN GORUNMEMESI, GORUNMESI KADAR ONEMLI.

                Konu BASLIGIN ozelligi, gonderinin degil: "Mulakattan
                elendim" her zaman kariyer. Mevcut bir basliga yazan kisiye
                sorulursa uc sey birden bozulur — ayni baslik icin farkli
                cevaplar toplanir, kullaniciya anlamsiz bir karar yuklenir
                ve 31.2'de yeni kapatilan kompozor hiyerarsisi geri acilir.

                Kullanicilarin COGU bu yoldan geciyor: B1 oneri paneli zaten
                mevcut basliga yonlendiriyor. Yani ek maliyet yalnizca yeni
                baslik acanda ve orada da tek dokunus.

                ⚠️ ZORUNLU DEGIL — gorsel olarak zorunlu blokta ama gonderiyi
                ENGELLEMIYOR. 32 karari hicbir yerde "zorunlu" demiyor ve
                KANCA-DONGUSU 5.4 tersini soyluyor: "1. asamada durmak
                gecerli bir gonderidir". Kirilgan bir anda yazan birini
                siniflandirma karari yuzunden durdurmak, bu urunun
                verebilecegi en pahali zarar. Konusuz baslik `/kesfet`te
                "tumu" altinda gorunuyor — kaybolmuyor.

                ⚠️ BILINEN BOSLUK: kullanici oneri paneline dokunmadan var
                olan bir basligin adini HARFI HARFINE yazarsa, sunucu slug
                uzerinden o basliga ekliyor ama bu alan yine de gorunuyor —
                gereksiz bir soru sorulmus oluyor. Zararsiz: sunucu mevcut
                basligin konusuna DOKUNMUYOR. Burada slug eslestirmesini
                tekrar yazmadik cunku 23.5 tam olarak bunun iki ayri yerde
                yazilip ayrismasindan cikti.
              */}
              {konuKilitli ? (
                /*
                  KONUSU OLAN MEVCUT BASLIK — salt okunur (32.6). Konu
                  basligin ozelligi; yazan kisi miras aliyor, degistiremiyor.
                  Gostermek yine de onemli: kisi yazdiginin nereye dustugunu
                  goruyor ve konu diye bir seyin varligini ogreniyor.
                */
                <div id="konu-etiketleri" className="mt-6">
                  <p className="text-base font-medium">{t("konuBaslik")}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="border-primary/30 bg-primary/10 text-foreground rounded-md border px-3.5 py-2 font-medium">
                      {tKonu(mevcutKonu as Konu)}
                    </span>
                    <span className="text-muted-foreground">{t("konuMirasIpucu")}</span>
                  </p>
                </div>
              ) : (
                <fieldset id="konu-etiketleri" className="mt-6">
                  <legend className="text-base font-medium">{t("konuSorusu")}</legend>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {secilen ? t("konuBosIpucu") : t("konuIpucu")}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {KONULAR.map((konu) => {
                      const secili = taslak.konu === konu;
                      return (
                        <button
                          key={konu}
                          type="button"
                          aria-pressed={secili}
                          onClick={() => guncelle({ konu: secili ? null : konu })}
                          className={cn(
                            "focus-visible:ring-ring rounded-md border px-3.5 py-2 text-sm transition-colors",
                            "focus-visible:ring-2 focus-visible:outline-none",
                            secili
                              ? "border-bende/30 bg-bende-zemin text-bende font-medium"
                              : "border-border text-muted-foreground hover:border-bende/40 hover:text-foreground",
                          )}
                        >
                          {tKonu(konu)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {/*
                ── ZORUNLU BLOK BITTI ─────────────────────────────────────

                ⚠️ BU CIZGI VE CUMLE KOMPOZORUN EN ONEMLI GORSEL KARARI
                (KARARLAR.md 31.2).

                Once dort alan da ayni agirliktaydi — ayni punto, ayni
                kalinlik, ayni bosluk. Kompozoru acan kisi DORT ALANLI BIR
                FORM goruyordu. Oysa yalnizca ikisi zorunlu; kademeli ifsanin
                (KANCA-DONGUSU 5.4) tum amaci "1. asamada durmak gecerli bir
                gonderidir" demek ve bu ekranda o bilgi GORUNMUYORDU.

                Bu urunde kullanicinin en kit kaynagi SOSYAL SAPKINLIK:
                paylasmak norm disi hissettiriyor. Uzun gorunen bir form o
                hissi buyutuyor — Fogg'un B=MAT'inda dogrudan ABILITY ekseni.

                Ozerklik cumlesi de buraya TASINDI. Eskiden gonder dugmesinin
                ALTINDAYDI: "istersen burada durabilirsin" bilgisini, kisi
                zaten butun formu gectikten SONRA veriyordu. Ozerklik korumasi
                (4.3) kararin verildigi anda ise yarar, sonrasinda degil.
              */}
              <p className="text-muted-foreground mt-4 text-sm text-pretty">{t("ozerklik")}</p>

              <hr className="border-border/60 mt-6" />

              {/* ── Asama 2: tek cumle — ISTEGE BAGLI, geri cekiliyor ──── */}
              <div className="mt-5 space-y-1.5">
                <Label
                  htmlFor="kompozor-cumle"
                  className="text-muted-foreground text-sm font-normal"
                >
                  {t("cumleSorusu")}
                </Label>
                <Input
                  ref={cumleKutusu}
                  id="kompozor-cumle"
                  value={taslak.tekCumle}
                  onChange={(e) => guncelle({ tekCumle: e.target.value })}
                  placeholder={t("cumleYerTutucu")}
                  className="font-okuma h-11 text-[1.0625rem] md:text-[1.0625rem]"
                  maxLength={280}
                />
                {/* D3 (66.10): bos kutu en zor baslangic; kutu doluyken gizli. */}
                {taslak.tekCumle.trim() ? null : (
                  <YarimCumleler
                    baslik={taslak.baslikMetni}
                    onSec={(metin, imlec) => {
                      // Odak ONCE kutuya: tiklanan dugme bir sonraki cizimde
                      // kalkiyor; odak onda kalirsa diyalog kabina duser.
                      cumleKutusu.current?.focus();
                      bekleyenImlec.current = imlec;
                      guncelle({ tekCumle: metin });
                    }}
                  />
                )}
              </div>

              {/* ── Asama 3: govde — ISTEGE BAGLI, geri cekiliyor ──────── */}
              <div className="mt-5 space-y-1.5">
                <Label
                  htmlFor="kompozor-govde"
                  className="text-muted-foreground text-sm font-normal"
                >
                  {t("govdeSorusu")}
                </Label>
                {/*
                  ⚠️ `rows` 5'ten 3'e indirildi.

                  Acik duran bes satirlik bos bir kutu bir TALEPTIR: "burayi
                  doldur" der. Uc satir davet olarak kaliyor ve yazan kisi
                  devam ettikce kutu zaten kaydiriliyor. Ust sinir (4000)
                  degismedi — uzun yazmak isteyen engellenmiyor, yalnizca
                  bos kutunun sesi kisiliyor.
                */}
                <Textarea
                  id="kompozor-govde"
                  value={taslak.govde}
                  onChange={(e) => guncelle({ govde: e.target.value })}
                  placeholder={t("govdeYerTutucu")}
                  rows={3}
                  /* 65.7: govde akistaki hikaye sesiyle yaziliyor (17.1). */
                  className="font-okuma text-[1.1875rem] leading-[1.6] md:text-[1.1875rem]"
                  maxLength={4000}
                />
              </div>

              {/* ── Kunye (67.2): katlanmis, uclu de istege bagli ──────── */}
              <KunyeAlani
                sure={taslak.kunyeSure}
                yer={taslak.kunyeYer}
                yil={taslak.kunyeYil}
                deneme={taslak.kunyeDeneme}
                onDegis={guncelle}
              />

              {/* ── Anonimlik: VARSAYILAN ACIK (KARARLAR.md 9.4) ───────── */}
              <div className="mt-6 flex items-start gap-2.5">
                <Checkbox
                  id="kompozor-anonim"
                  checked={taslak.anonimMi}
                  onCheckedChange={(deger) => guncelle({ anonimMi: deger === true })}
                  className="mt-0.5 after:-inset-3.5"
                />
                <div className="space-y-0.5">
                  <Label htmlFor="kompozor-anonim" className="font-medium">
                    {t("anonimPaylas")}
                  </Label>
                  <p className="text-muted-foreground text-sm">{t("anonimAciklama")}</p>
                </div>
              </div>
              {/* Rumuz (67.1) yalniz anonimde: adiyla paylasanin imzasi adi. */}
              {taslak.anonimMi ? (
                <RumuzAlani
                  rumuz={taslak.rumuz}
                  duygu={taslak.duygular[0]}
                  konu={taslak.konu}
                  onDegis={(rumuz) => guncelle({ rumuz })}
                />
              ) : null}

              <Button
                type="button"
                size="lg"
                className="mt-6 w-full"
                disabled={!gonderilebilir || bekliyor}
                onClick={paylas}
              >
                {bekliyor ? t("paylasiliyor") : t("paylas")}
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
