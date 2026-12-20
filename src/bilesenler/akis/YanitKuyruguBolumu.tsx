import { getTranslations } from "next-intl/server";

import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { KartBasligi } from "@/bilesenler/baslik/KartBasligi";
import type { KuyrukSatiri } from "@/lib/sorgular/kuyruk";

/**
 * Yanit kuyrugu bolumu — KANCA-DONGUSU.md 7.1 KATMAN 2.
 *
 * ⚠️ BU BOLUM BIR "CEVAPSIZLAR LISTESI" DEGIL, BIR DAVETTIR.
 * Fark metinde: baslik "Yanit bekleyenler" ya da "Cevapsiz hikayeler" DEGIL,
 * "Sen buradayken". Cunku bolumun basligi da toplu bir damgadir — ve damga,
 * okuyucuya davet gibi gorunse bile YAZARA "kimse seninle ilgilenmedi" der.
 * Bu urunde yapilabilecek en pahali hata bu (HikayeKarti.tsx, satir 12-20).
 *
 * Ic ad (`YanitKuyrugu`, `yanitBekleyenler`) ile kullaniciya gorunen metnin
 * ayni olmasi gerekmiyor: kod muhatabini biz belirliyoruz, ekran metninin
 * muhatabi ise hikayeyi yazan kisi olabilir.
 *
 * ── BU BOLUMDE OLMAYANLAR — hepsi bilerek ─────────────────────────────────
 *   - SAYI ("3 hikaye bekliyor"): kucuk sayi buranin issiz oldugunu soyler
 *     (asagi yonlu sosyal kanit), buyuk sayi okuyucuya bir borc kuyrugu verir
 *     (6.3 + 9.6). Her buyuklukte zararli.
 *   - BEKLEME SURESI ("2 saattir yanitsiz"): dogrudan damga.
 *   - ROZET/ETIKET/RENK FARKI: kart degistirilmeden kullaniliyor.
 *   - ACILIYET: "hemen", "son sans", geri sayim — 9.6.
 */
export async function YanitKuyruguBolumu({ satirlar }: { satirlar: KuyrukSatiri[] }) {
  /**
   * BOS KUYRUK BIR BASARIDIR — ve kutlanmaz.
   *
   * "Harika, bekleyen kimse yok!" gibi bir metin, bir sonraki ziyarette kuyruk
   * dolu oldugunda kendi tersini soyler. Bos durum kurali (KANCA 5.5) "bos
   * EKRAN olmasin" diyor; bu bolum ekranin tamami degil, ana ekranda zaten
   * kanit cumlesi ve baslik listesi var. Bolum sessizce yok oluyor.
   */
  if (satirlar.length === 0) return null;

  const t = await getTranslations("YanitKuyrugu");

  return (
    <section id="bekleyenler" className="mt-14 scroll-mt-8 sm:mt-20">
      <h2 className="font-heading text-foreground px-4 text-[1.2rem] font-bold">{t("baslik")}</h2>

      {/*
        NORM CUMLESI FORMDAN ONCE.

        Ayni cumle yanit formunun icinde de var (YanitAlani) ama orada ancak
        form ACILDIKTAN sonra goruluyor — yani tam da yazmaya cesaret edemeyen
        kisi onu hic gormuyor. Buradaki isi esigi karsilamadan once dusurmek:
        okuyan kisi cogu zaman bir sey soylemek ISTIYOR ama dogru sozu
        bulamadigi icin susuyor. Normu acikca soylemek o esigi kaldiriyor.
      */}
      <p className="text-muted-foreground mt-2 px-4 text-sm text-pretty">{t("norm")}</p>

      <ul className="mt-4 space-y-0">
        {satirlar.map((satir) => (
          <li key={satir.hikaye.kimlik}>
            {/*
              Baslik baglantisi: okuyucu hangi baglamda oldugunu bilmeden
              "ben de yasadim" diyemez. Ayrica tam gercege (varsa yazarin kendi
              yanitlari dahil) gecis yolu.
            */}
            <KartBasligi
              metin={satir.baslikMetni}
              yol={satir.baslikYolu}
              kanitSayisi={null}
              className="mx-4 mt-4 mb-1.5"
            />
            <div className="px-4">
              {/* Kart DEGISTIRILMEDEN kullaniliyor — damga yasagi onun icinde. */}
              <HikayeKarti hikaye={satir.hikaye} girisVarMi />
            </div>
          </li>
        ))}
      </ul>

      {/*
        OZERKLIK KORUMASI (KANCA-DONGUSU.md 4.3).
        Her davranis talebinde "istersen yapma" secenegi acikca soyleniyor.
        Ozerklik ihlali tepkisellik ve terk uretiyor; ustelik bu bolum tanimi
        geregi bir RICA, ve rica edilen sey duygusal emek.
      */}
      <p className="text-muted-foreground mt-3 px-4 text-sm">{t("ozerklik")}</p>
    </section>
  );
}
