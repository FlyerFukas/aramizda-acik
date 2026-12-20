import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * Bulunamadi ekrani.
 *
 * ⚠️ BU URUNDE 404 COGU ZAMAN BIR SILME DEGIL, BIR GERI ALMADIR.
 * Gonderi sonrasi 10 dakikalik pismanlik sigortasi (KANCA-DONGUSU.md 5.5)
 * kaydi TAMAMEN siliyor. Yani bu ekrani goren kisi, cogu zaman birinin
 * yazip sonra geri aldigi bir hikayenin baglantisina tiklamis oluyor.
 *
 * Metin bunu acikca soyluyor ("yazan kisi geri almis olabilir") cunku
 * alternatifi kullaniciyi "ben mi yanlis yaptim" diye dusunduren bos bir
 * hata. Ayrica geri alma hakkini normallestiriyor: burada vazgecmek
 * olagan bir sey.
 */
export default async function BulunamadiEkrani() {
  /**
   * ⚠️ `not-found.tsx` params ALMIYOR ama `setRequestLocale` CAGIRILMAYACAK.
   *
   * Burada once `setRequestLocale(routing.defaultLocale)` yaziyordu. Gerekce
   * "cagrilmazsa varsayilana duser" idi — ama `setRequestLocale` okuma degil
   * YAZMA. Sabit `tr` yazmak /en istegini de Turkce'ye ceviriyordu; ustelik
   * etkisi bu dosyayla sinirli kalmiyor, ayni istekte render edilen layout ve
   * sayfayi da bozuyordu.
   *
   * Dil `[locale]` duzeninin `setRequestLocale` cagrisindan geliyor (proxy
   * yok, KARARLAR.md 50.3); `getTranslations` onu okuyor.
   */
  const t = await getTranslations("Hata");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-20 sm:py-28">
      <h1 className="font-heading text-[2.25rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance">
        {t("bulunamadiBaslik")}
      </h1>
      <p className="text-muted-foreground mt-3 leading-relaxed text-pretty">
        {t("bulunamadiAciklama")}
      </p>

      <div className="mt-7">
        <Button nativeButton={false} render={<Link href="/" />}>
          {t("anaEkran")}
        </Button>
      </div>
    </main>
  );
}
