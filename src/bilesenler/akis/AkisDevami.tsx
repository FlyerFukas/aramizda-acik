"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { dahaFazlaHikaye } from "@/lib/eylemler/akis";
import type { AkisKapsami } from "@/lib/sorgular/akis";

/**
 * Sonsuz kaydirma — ama SONU OLAN (KARARLAR.md 22.3).
 *
 * ⚠️ BU BILESENDE OLMAYANLAR, HEPSI BILEREK:
 *
 *   - GERI DOLDURMA. Icerik bitince oneri basmiyoruz. X'in ve YouTube'un
 *     dibi yoktur cunku bitince algoritmik oneriyle doldururlar; bagimlilik
 *     ureten mekanizma kaydirmanin kendisi degil o DIPSIZLIKTIR. Burada
 *     `sonrakiImlec` null olunca akis biter ve ekran "hepsi bu" der.
 *   - SIRALAMA. Sunucu ters kronolojik doneyor; bu bilesen sirayi hic
 *     degistirmiyor (22.4).
 *   - SAYAC / ILERLEME CUBUGU. "12 hikaye daha" bir borc kuyrugu kurar (9.6).
 *   - OTOMATIK OYNATMA, titresim, ses.
 *
 * ⚠️ DUGME DE VAR, YALNIZCA GOZLEMCI DEGIL.
 * `IntersectionObserver` klavye kullanicisinda ve gozlemcinin calismadigi
 * ortamlarda tetiklenmeyebilir; tek yol kaydirma olsaydi akisin geri kalani
 * o kullanicilar icin ERISILEMEZ olurdu. Dugme her zaman odaklanabilir
 * durumda; gozlemci yalnizca onu erken tetikliyor.
 */
export function AkisDevami({
  baslangicImleci,
  kapsam,
}: {
  baslangicImleci: string | null;
  /** Profil ve takip akisi icin (KARARLAR.md 37). Yoksa ana akis. */
  kapsam?: AkisKapsami;
}) {
  const t = useTranslations("Akis");

  const [kartlar, setKartlar] = useState<ReactNode[]>([]);
  const [imlec, setImlec] = useState<string | null>(baslangicImleci);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState(false);

  const nobetci = useRef<HTMLDivElement | null>(null);

  const yukle = useCallback(async () => {
    if (!imlec || yukleniyor) return;

    setYukleniyor(true);
    setHata(false);
    try {
      const sonuc = await dahaFazlaHikaye(imlec, kapsam);
      setKartlar((oncekiler) => [...oncekiler, ...sonuc.kartlar]);
      setImlec(sonuc.sonrakiImlec);
    } catch {
      /**
       * Hata akisi SESSIZCE bitirmiyor — bitmis gibi gorunmek, kullaniciya
       * "icerik kalmadi" yalanini soyler. Imlec korunuyor, tekrar denenebilir.
       */
      setHata(true);
    } finally {
      setYukleniyor(false);
    }
  }, [imlec, yukleniyor, kapsam]);

  /**
   * ⚠️ GOZLEMCI HER PARTIDE YENIDEN BAGLANIYOR — ve bu bir israf degil,
   * KLASIK SONSUZ KAYDIRMA HATASININ COZUMU.
   *
   * `IntersectionObserver` yalnizca kesisme DURUMU DEGISTIGINDE haber verir.
   * Ilk parti ekrani doldurmazsa nobetci zaten gorunurdur, gozlemci bir kez
   * tetiklenir — ve ikinci parti de ekrani doldurmazsa nobetci gorunur kalmaya
   * devam ettigi icin YENI BIR OLAY DOGMAZ. Akis, dugmeye basilmadikca
   * kilitlenirdi. Az icerikli bir uründe ve telefonda bu istisna degil normal
   * durum — yani bizim durumumuz.
   *
   * `yukle` her `imlec` degisiminde yeni bir kimlik aliyor, bu efekt yeniden
   * kosuyor ve `observe()` cagrisi ANINDA bir ilk geri cagri uretiyor: nobetci
   * hala gorunuyorsa siradaki parti kendiliginden geliyor. `yukle` icindeki
   * `!imlec || yukleniyor` korumasi dongüyü kapatiyor.
   */
  useEffect(() => {
    const hedef = nobetci.current;
    if (!hedef) return;

    const gozlemci = new IntersectionObserver(
      (girdiler) => {
        if (girdiler.some((g) => g.isIntersecting)) void yukle();
      },
      /**
       * `rootMargin`: nobetci ekrana GIRMEDEN once tetikleniyor, boylece
       * okuyucu dibe varmadan sonraki parti hazir oluyor. Buyuk bir deger
       * (ornegin 2000px) tum akisi kullanici istemeden cekerdi — bu da
       * sessizce dipsiz bir akis kurmak olurdu.
       */
      { rootMargin: "400px 0px" },
    );

    gozlemci.observe(hedef);
    return () => gozlemci.disconnect();
  }, [yukle]);

  return (
    <>
      {kartlar}

      <div ref={nobetci} className="pt-6">
        {hata ? (
          <div className="text-center">
            <p className="text-muted-foreground mb-3 text-sm">{t("hata")}</p>
            <Button variant="outline" onClick={() => void yukle()}>
              {t("tekrarDene")}
            </Button>
          </div>
        ) : imlec ? (
          <div className="text-center">
            <Button variant="outline" onClick={() => void yukle()} disabled={yukleniyor}>
              {yukleniyor ? t("yukleniyor") : t("dahaFazla")}
            </Button>
          </div>
        ) : (
          /*
            AKISIN DIBI (22.3).

            ⚠️ Metin "artik icerik yok" ya da "herkes bu kadar yazdi" DEMIYOR:
            asagi yonlu sosyal kanit, yazmamayi normallestirir (Cialdini ch04
            anti-deseni). Soylenen sey akis hakkinda, insanlar hakkinda degil.
          */
          <p className="text-muted-foreground py-6 text-center text-sm text-pretty">{t("sonu")}</p>
        )}
      </div>
    </>
  );
}
