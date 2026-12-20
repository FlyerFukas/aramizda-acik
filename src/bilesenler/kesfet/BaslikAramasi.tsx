"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { useKompozor } from "@/lib/durum/kompozor";
import { baslikAramaSonuclari } from "@/lib/eylemler/baslik-ara";
import type { BaslikArananSonuc } from "@/lib/sorgular/baslik";
import { ARAMA } from "@/lib/yapilandirma";

/**
 * BASLIK ARAMASI — `/kesfet` (B4).
 *
 * ⚠️ B1 ILE AYNI ALTYAPI. Trigram + `slug` uzerinde arama, ayni esik, ayni
 * siralama (`sorgular/baslik.ts` → `baslikAra`). Ikinci bir arama mantigi
 * yazmak, iki yerin zamanla ayrisip farkli sonuc vermesi demekti.
 *
 * ── ⚠️ "SONUC YOK" METNI EN HASSAS YER ─────────────────────────────────────
 *
 * Kompozor panelinde (B1) bos durum HIC gosterilmiyor: kullanici orada
 * hikayesini yaziyor ve "bunu yazan kimse olmamis" demek asagi yonlu sosyal
 * kanit olurdu (Cialdini ch04 anti-deseni).
 *
 * Burada durum farkli — kullanici ARAMA yapti, bir cevap bekliyor ve cevapsiz
 * birakmak onu ekranda asili birakir. Ama ayni tuzak burada da var: birisi
 * hayatinin en utandigi seyini arayip "hicbir sey bulunamadi" okursa, tam da
 * kirmaya calistigimiz "sadece ben" inanci pekisir.
 *
 * Bu yuzden metin BASLIK hakkinda konusuyor, INSANLAR hakkinda degil:
 *   YANLIS  "Bunu yasayan kimse yok" / "Sonuc bulunamadi"
 *   DOGRU   "Böyle bir başlık bulamadım. Farklı bir şekilde yazmayı
 *            deneyebilirsin."
 *
 * Ve hemen altinda bir CIKIS var: "Bu başlığı sen aç" — aramasi kompozore
 * hazir gecirilerek. Bulamamak bir cikmaz degil, bir davet.
 *
 * ── ⚠️ BURADA OLMAYACAKLAR ─────────────────────────────────────────────────
 *
 *   - "En cok aranan" / "populer aramalar" (9.3 — yarisma, ve mahremiyet:
 *     insanlarin ne aradigi onlarin en kirilgan bilgisi)
 *   - Arama gecmisi (ayni gerekce; kimse "mülakattan elendim" aramasinin
 *     kayitli oldugunu gormek istemez)
 *   - Sonuc SAYISI ("14 sonuc") — bir bolluk/kitlik olcusu uretir
 */
export function BaslikAramasi({ children }: { children: ReactNode }) {
  const t = useTranslations("Arama");
  const tAkis = useTranslations("Akis");
  const acKompozor = useKompozor((d) => d.ac);

  const [terim, setTerim] = useState("");
  const [veri, setVeri] = useState<{ terim: string; sonuclar: BaslikArananSonuc[] } | null>(null);

  /** Yaris korumasi — sirasiz donen cevaplar eski terimi yazmasin. */
  const istekNo = useRef(0);

  useEffect(() => {
    const aranan = terim.trim();
    if (aranan.length < ARAMA.enAzKarakter) return;

    const benimNo = ++istekNo.current;
    const zamanlayici = setTimeout(async () => {
      const cevap = await baslikAramaSonuclari(aranan);
      if (istekNo.current !== benimNo) return;
      setVeri({ terim: aranan, sonuclar: cevap.durum === "tamam" ? cevap.sonuclar : [] });
    }, ARAMA.bekleme);

    return () => clearTimeout(zamanlayici);
  }, [terim]);

  const aranan = terim.trim();
  const ariyor = aranan.length > 0;
  const yeterliUzunluk = aranan.length >= ARAMA.enAzKarakter;
  // Sonuclar YALNIZCA ait olduklari terim yaziliyorken gecerli.
  const sonuclar = veri?.terim === aranan ? veri.sonuclar : null;

  return (
    <div>
      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={terim}
          onChange={(e) => setTerim(e.target.value)}
          placeholder={t("yerTutucu")}
          aria-label={t("etiket")}
          maxLength={120}
          autoComplete="off"
          className="pr-10 pl-9"
        />
        {ariyor ? (
          <button
            type="button"
            onClick={() => setTerim("")}
            aria-label={t("temizle")}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/*
        ⚠️ ARAMA YOKKEN SUNUCUDAN GELEN LISTE DURUYOR.
        Arama kutusuna dokunmak, gundem listesini kaybettirmemeli: kullanici
        yazmaktan vazgecerse geldigi yere donmus olmali. `children` sunucuda
        render edilmis baslik listesi; burada yalnizca GIZLENIYOR.
      */}
      {!ariyor ? <div className="mt-8">{children}</div> : null}

      {ariyor && !yeterliUzunluk ? (
        <p className="text-muted-foreground mt-6 text-sm">
          {t("kisaTerim", { sayi: ARAMA.enAzKarakter })}
        </p>
      ) : null}

      {ariyor && yeterliUzunluk && sonuclar !== null ? (
        sonuclar.length > 0 ? (
          <section className="mt-8">
            <h2 className="font-heading text-foreground px-4 text-[1.2rem] font-bold">
              {t("sonucBaslik")}
            </h2>
            <ul className="divide-border/60 -mx-4 mt-2 divide-y">
              {sonuclar.map((s) => (
                <li key={s.kimlik}>
                  <Link
                    href={`/baslik/${s.yol}`}
                    className="hover:bg-muted/60 focus-visible:ring-ring block rounded-lg px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <span className="font-heading block text-[1.2rem] leading-snug font-bold text-pretty">
                      {s.metin}
                    </span>
                    {/* Sayi YALNIZCA esigi geciyorsa (11.2). */}
                    {s.yasayanSayisi !== null ? (
                      <span className="text-muted-foreground mt-1 block text-sm">
                        {tAkis("yasayanSayisi", { sayi: s.yasayanSayisi })}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          /*
            BOS SONUC — metin BASLIK hakkinda, insanlar hakkinda degil.
            Gerekce: bu dosyanin ust yorumu. Ve cikis hemen altinda.
          */
          <div className="border-border/60 mt-8 rounded-xl border border-dashed px-6 py-10 text-center">
            <p className="text-pretty">{t("sonucYok")}</p>
            <button
              type="button"
              onClick={() => acKompozor(aranan)}
              className="text-foreground hover:text-muted-foreground focus-visible:ring-ring mt-3 rounded text-sm underline underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              {t("sonucYokYaz")}
            </button>
          </div>
        )
      ) : null}
    </div>
  );
}
