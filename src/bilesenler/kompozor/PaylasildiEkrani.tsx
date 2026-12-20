"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { asilmayiIsaretle } from "@/bilesenler/kompozor/AsilmaIzi";
import { useRouter } from "@/i18n/navigation";
import { GeriAlmaKutusu } from "@/bilesenler/ortak/GeriAlmaKutusu";
import { gonderiGeriAl } from "@/lib/eylemler/gonderi";
import { KANIT } from "@/lib/yapilandirma";

/**
 * Gonderi sonrasi ekran — KANCA-DONGUSU.md 5.5.
 *
 * ⚠️ BU EKRAN URUNUN VAR OLMA KOSULUNA EN YAKIN YER.
 *
 * Kullanici hayatinin en utandigi seyini yeni gonderdi. Zirve-son kurali:
 * bir deneyimden aklimizda kalan sey zirvesi ve NASIL BITTIGI. Gonderinin
 * "sonu" ne olduysa, tum urun odur.
 *
 * Bu yuzden burada uc sey ayni anda oluyor:
 *   1. ANINDA KANIT      "Bu baslikta senin gibi N kisi var"
 *   2. BEKLENTI YONETIMI "Genelde ilk yanit yarim saat icinde geliyor"
 *   3. PISMANLIK SIGORTASI 10 dakikalik geri alma penceresi
 *
 * Bos ekran ASLA gosterilmiyor.
 */

export type PaylasimSonucu = {
  durum: "tamam";
  gonderiKimlik: string;
  baslikYolu: string;
  baslikMetni: string;
  baslikGonderiSayisi: number;
  geriAlmaBitis: string;
  benzerHikayeler: Array<{ kimlik: string; metin: string }>;
  /**
   * ONIZLEME (KARARLAR.md 69.3) — taslak basarili paylasimda silindigi icin
   * kompozor bunu SILMEDEN ONCE yakaliyor. Kullanici yazisini ilk kez
   * "baskalarinin arasinda asili" goruyor: kunye, ilk cumle, imza.
   */
  onizleme?: {
    metin: string;
    imza: string;
    kunye: string[];
  };
};

export function PaylasildiEkrani({
  sonuc,
  onKapat,
}: {
  sonuc: PaylasimSonucu;
  onKapat: () => void;
}) {
  const t = useTranslations("Kompozor");
  const tHata = useTranslations("KimlikHata");
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  // Kanit esigi burada da gecerli: az sayi karsi-kanit uretir (11.2).
  const kanitGoster = sonuc.baslikGonderiSayisi >= KANIT.baslikSayimEsigi;

  function geriAl() {
    basla(async () => {
      const cevap = await gonderiGeriAl(sonuc.gonderiKimlik);
      if (cevap === "tamam") {
        toast.success(t("geriAlindi"));
        onKapat();
        router.refresh();
        return;
      }
      toast.error(cevap === "sureDoldu" ? tHata("genel") : tHata("genel"));
    });
  }

  return (
    <div className="space-y-5 py-2">
      <h2 className="font-heading text-[1.75rem] leading-tight">{t("paylasildi")}</h2>

      {sonuc.onizleme ? (
        <figure
          aria-label={t("onizlemeEtiketi")}
          className="bg-pembe-yuzey asiliyor border-y border-transparent px-4 py-4"
        >
          {sonuc.onizleme.kunye.length > 0 ? (
            <p className="text-pul font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase">
              {sonuc.onizleme.kunye.join(" · ")}
            </p>
          ) : null}
          <p className="font-heading mt-1 text-[1.15rem]">{sonuc.baslikMetni}</p>
          {sonuc.onizleme.metin ? (
            <p className="font-okuma mt-1.5 line-clamp-3 text-[1.0625rem] leading-[1.55]">
              {sonuc.onizleme.metin}
            </p>
          ) : null}
          <figcaption className="font-okuma text-muted-foreground mt-2 text-right italic">
            {sonuc.onizleme.imza}
          </figcaption>
        </figure>
      ) : null}

      <div className="space-y-2">
        {/* 1. ANINDA KANIT — esik altindaysa sayi yerine bir sey uydurmuyoruz */}
        {kanitGoster ? (
          <p className="text-lg text-pretty">
            {t("kanitCumlesi", { sayi: sonuc.baslikGonderiSayisi })}
          </p>
        ) : null}

        {/* 2. BEKLENTI YONETIMI */}
        <p className="text-muted-foreground">{t("beklentiCumlesi")}</p>
      </div>

      {/*
        3. PISMANLIK SIGORTASI — paylasilan bilesen (KANCA-DONGUSU.md 5.5).

        ⚠️ BURADA KENDI KUTUSUNU CIZMIYOR. Ayni sigorta yanit gonderildikten
        sonra da veriliyor (`baslik/YanitAlani.tsx`) ve ikisi AYNI sey olmak
        zorunda: ayni cumle, ayni sekil, ayni sure hissi. Iki ayri yerde
        yazilsalardi zamanla birbirinden kayarlardi ve o kayma sessizce bir
        urun mesajina donerdi: "hikayeni geri alabilirsin ama yanitini pek de
        degil."

        Sayac ve "pencere doldu mu" karari bilesenin icinde; metinler buradan
        gidiyor cunku bilesen bir ceviri ad alanina bagimli degil.
      */}
      <GeriAlmaKutusu
        bitis={sonuc.geriAlmaBitis}
        pencereMetni={(dakika) => t("geriAlmaPenceresi", { dakika })}
        dugmeMetni={t("geriAl")}
        bekliyor={bekliyor}
        onGeriAl={geriAl}
      />

      {/*
        BOS DURUM ASLA OLMASIN (KANCA-DONGUSU.md 5.5).
        Kullanici bekliyor; o bekleme bos bir ekranda gecmemeli.
      */}
      {sonuc.benzerHikayeler.length > 0 ? (
        <div className="space-y-2.5 pt-1">
          <p className="text-muted-foreground text-sm">{t("beklerkenOku")}</p>
          <ul className="space-y-2.5">
            {sonuc.benzerHikayeler.map((h) => (
              <li
                key={h.kimlik}
                className="border-border/60 text-muted-foreground border-l-2 pl-3 text-sm leading-relaxed text-pretty"
              >
                {h.metin}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          type="button"
          size="lg"
          onClick={() => {
            // 68: baslik sayfasinda yazi yerine asilsin.
            asilmayiIsaretle(sonuc.gonderiKimlik);
            onKapat();
            router.push(`/baslik/${sonuc.baslikYolu}`);
          }}
        >
          {t("baslikGor")}
        </Button>
        <Button type="button" variant="ghost" size="lg" onClick={onKapat}>
          {t("kapat")}
        </Button>
      </div>
    </div>
  );
}
