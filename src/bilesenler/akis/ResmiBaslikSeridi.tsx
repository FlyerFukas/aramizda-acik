import { getTranslations } from "next-intl/server";

import { ResmiSeritKutusu } from "@/bilesenler/akis/ResmiSeritKutusu";
import type { BaslikOzeti } from "@/lib/sorgular/akis";
import { slugYolu } from "@/lib/slug";

/**
 * SABITLENMIS RESMI BASLIK SERIDI (KARARLAR.md 14.2 · C2).
 *
 * ⚠️ NEDEN AYRI BIR FORM DEGIL.
 *
 * 14.2: bu urun zaten insanlarin ne dusundugunu yazdigi bir yer. Ayri bir
 * geri bildirim formu, urunun kendi mekanigini kullanmamak olurdu. Resmi
 * baslik uc seyi bedavaya veriyor:
 *   - Yapim maliyeti sifir (mevcut mekanik)
 *   - "Ben de" DOGAL OYLAMA: hangi oneri cok isteniyor, kendiliginden gorunur
 *   - Gorunurluk: herkes baskasinin onerisini gorur ve destekler
 *
 * ── ⚠️ AKISIN SOZUNU BOZMUYOR ──────────────────────────────────────────────
 *
 * 22.4: akis TERS KRONOLOJIK, baska hicbir sinyal yok. Bu serit akisin
 * ICINDE bir kart DEGIL, USTUNDE ayri bir seritte duruyor ve gorsel olarak
 * da farkli. Yani "sabitlenmis icerik" bir SIRALAMA ayricaligi olmuyor:
 * hikayeler arasinda hala hicbir sey one cekilmiyor.
 *
 * ⚠️ BURADA OLMAYACAKLAR: "one cikan baslik", "haftanin konusu", birden
 * fazla sabitlenmis baslik. Ucu de editoryel siralamayi geri getirir (9.6)
 * ve bu seridi bir vitrin hâline sokar.
 *
 * ⚠️ DAVET, DUYURU DEGIL. Metin urunun ne yaptigini anlatmiyor; kullaniciya
 * ne soyleyebilecegini soyluyor ("ne isine yaradi, nerede seni zorladi").
 * Duyuru tonu bu ekranda yabanci durur — burasi insanlarin kendi
 * yasadiklarini yazdigi yer.
 */
export async function ResmiBaslikSeridi({ baslik }: { baslik: BaslikOzeti }) {
  const t = await getTranslations("Akis");

  /*
    46.10: baglanti degil, ICINDE yazi alani acilan bir kutu. Baslik metni
    veritabanindan degil metinlerden: veritabanindaki eski ad ("Aramizda")
    yerine urunun bugunku adi gorunsun.
  */
  return (
    <ResmiSeritKutusu
      etiket={t("resmiBaslikEtiket")}
      baslik={t("resmiBaslikSoru")}
      davet={t("resmiBaslikDavet")}
      resmiBaslikYolu={slugYolu(baslik.metin, baslik.kimlik)}
    />
  );
}
