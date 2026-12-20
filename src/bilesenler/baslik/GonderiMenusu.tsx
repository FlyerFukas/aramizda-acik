"use client";

import { MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { gonderidenEngelle } from "@/lib/eylemler/engelleme";
import { sikayetEt } from "@/lib/eylemler/moderasyon";
import { cn } from "@/lib/utils";

/**
 * Gonderi menusu — sessiz "bildir" girisi (KARARLAR.md 18.6, 9.1).
 *
 * ⚠️ NEDEN DUGME TEPSISINDE DEGIL MENUDE:
 * "Ben de", "bende olmadi", yanit oylari — hepsi DAVET. Bildirme ise bir
 * ISTISNA. Ayni sirada yan yana durunca bildirme de bir etkilesim secenegi
 * gibi gorunur ve kullanici "begenmedim" anlaminda kullanmaya baslar.
 *
 * Oysa 9.1 acik: sikayet edilen sey icerigin OLUMSUZ OLMASI degil — bu urunun
 * cekirdegi zaten olumsuz duygu — yikici YANITtir. Menunun icine koymak o
 * ayrimi yuzeyin kendisiyle anlatiyor: bildirme bir adim uzakta duruyor.
 *
 * ⚠️ SAYI GOSTERILMIYOR. Kullanici "bu icerik 2/3 sikayet aldi" gibi bir sey
 * GORMEZ — gorseydi esige yaklasan icerik bir hedef tahtasina donerdi ve
 * klik gruplarini davet ederdi.
 */

const SEBEPLER = [
  { deger: "spam", anahtar: "sebepSpam" },
  { deger: "hakaret", anahtar: "sebepHakaret" },
  { deger: "yikici_yanit", anahtar: "sebepYikiciYanit" },
  { deger: "yanlis_bilgi", anahtar: "sebepYanlisBilgi" },
  { deger: "diger", anahtar: "sebepDiger" },
] as const;

export function GonderiMenusu({
  gonderiKimlik,
  /**
   * Gonderi anonim mi — YALNIZCA onay metnini degistirmek icin.
   *
   * ⚠️ Yazarin kimligi istemciye HIC gelmiyor; engelleme sunucuda gonderiden
   * yazari bulup uyguluyor. Bu bayrak kullaniciya durustluk borcu: anonim bir
   * gonderiyi engellediginde kimi engelledigini OGRENMEYECEK, bunu onceden
   * bilmeli.
   */
  anonimMi = false,
}: {
  gonderiKimlik: string;
  anonimMi?: boolean;
}) {
  const t = useTranslations("Sikayet");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [secili, setSecili] = useState<(typeof SEBEPLER)[number]["deger"] | null>(null);
  const [aciklama, setAciklama] = useState("");
  const [bekliyor, basla] = useTransition();

  /** Acik olan engelleme onayi: `null` ise kapali. */
  const [engelSorusu, setEngelSorusu] = useState<"engelle" | "sessize_al" | null>(null);

  function engelle(tur: "engelle" | "sessize_al") {
    basla(async () => {
      const cevap = await gonderidenEngelle({ gonderiKimlik, tur });

      if (cevap.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (cevap.durum === "kendisi") {
        toast.error(t("kendiniEngelleme"));
        setEngelSorusu(null);
        return;
      }
      if (cevap.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (cevap.durum !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }

      toast.success(tur === "engelle" ? t("engellendi") : t("sessizeAlindi"));
      setEngelSorusu(null);
      router.refresh();
    });
  }

  function gonder() {
    if (!secili) return;
    basla(async () => {
      const cevap = await sikayetEt({
        gonderiKimlik,
        sebep: secili,
        aciklama: aciklama.trim() || undefined,
      });

      if (cevap.durum === "girisGerekli") {
        router.push("/giris");
        return;
      }
      if (cevap.durum === "cokFazlaDeneme") {
        toast.error(tHata("cokFazlaDeneme"));
        return;
      }
      if (cevap.durum !== "tamam") {
        toast.error(tHata("genel"));
        return;
      }

      /**
       * Ikinci kez bildirme sessizce yutuluyor ama kullaniciya DURUMU
       * soyleniyor: "gonderilmedi" demek, ilk bildiriminin kaydedilmedigi
       * izlenimi verirdi.
       */
      toast.success(cevap.zatenVarMi ? t("zatenVar") : t("gonderildi"));
      setAcik(false);
      setSecili(null);
      setAciklama("");
      router.refresh();
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label={t("menu")}
              className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
            />
          }
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onClick={() => setAcik(true)}>{t("ac")}</DropdownMenuItem>
          {/*
            ⚠️ ENGELLEME MENUDE, DUGME TEPSISINDE DEGIL — bildirme ile ayni
            gerekce (bu dosyanin ust yorumu): "ben de" ve yanit DAVET,
            engelleme ISTISNA. Yan yana durunca engelleme de bir etkilesim
            secenegi gibi okunur.

            ⚠️ Sessize alma ONCE degil SONRA: ikisi de "gormek istemiyorum"
            diyor ama engelleme daha agir. Hafif olani ikinci siraya koymak,
            kullanicinin once agir olani gormesi demek olurdu.
          */}
          <DropdownMenuItem onClick={() => setEngelSorusu("sessize_al")}>
            {t("sessizeAl")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEngelSorusu("engelle")}>
            {t("engelle")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/*
        ⚠️ ENGELLEME ONAY ISTIYOR, TEK DOKUNUSLA OLMUYOR.
        "Ben de" gibi anlik bir isaret degil: sonucu birinin icerigini
        tamamen gormemek. Yanlislikla basilan bir menu ogesi bunu yapmamali.
        Onay ekrani ayrica NE OLACAGINI yaziyor — iki turun farki ancak
        burada anlatilabiliyor.
      */}
      <Dialog open={engelSorusu !== null} onOpenChange={(a) => !a && setEngelSorusu(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {engelSorusu === "engelle" ? t("engelleBaslik") : t("sessizeAlBaslik")}
            </DialogTitle>
            <DialogDescription>
              {engelSorusu === "engelle" ? t("engelleAciklama") : t("sessizeAlAciklama")}
            </DialogDescription>
          </DialogHeader>

          {/*
            ⚠️ ANONIM GONDERIDE DURUSTLUK NOTU.
            Kullanici kimi engelledigini OGRENMEYECEK — ne simdi, ne ayarlar
            listesinde. Bunu sonradan fark etmesi guveni zedelerdi; onceden
            soyluyoruz.
          */}
          {anonimMi ? <p className="text-muted-foreground text-sm">{t("anonimNot")}</p> : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={bekliyor}
              onClick={() => engelSorusu && engelle(engelSorusu)}
            >
              {engelSorusu === "engelle" ? t("engelleOnay") : t("sessizeAlOnay")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={bekliyor}
              onClick={() => setEngelSorusu(null)}
            >
              {t("vazgec")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("baslik")}</DialogTitle>
            <DialogDescription>{t("aciklama")}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2">
            {SEBEPLER.map((s) => (
              <button
                key={s.deger}
                type="button"
                onClick={() => setSecili(s.deger)}
                aria-pressed={secili === s.deger}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm transition-colors",
                  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                  secili === s.deger
                    ? "border-primary/30 bg-primary/10 text-primary font-medium"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {t(s.anahtar)}
              </button>
            ))}
          </div>

          <Textarea
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            rows={3}
            maxLength={1000}
            aria-label={t("aciklama")}
          />

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={!secili || bekliyor} onClick={gonder}>
              {t("gonder")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={bekliyor}
              onClick={() => setAcik(false)}
            >
              {t("vazgec")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
