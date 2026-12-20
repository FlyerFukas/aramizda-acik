import { describe, expect, it } from "vitest";

import { baslikKaniti, kanitSayisi, sifirsizSayi } from "@/lib/kanit";
import { KANIT } from "@/lib/yapilandirma";

/**
 * Kanit esigi — bu urunun en kritik kurallarindan biri.
 *
 * Cialdini ch04 anti-deseni: az sayi sosyal kanit degil KARSI-kanittir.
 * "Bunu yasayan 2 kisi" yazisi, "sadece ben degilim" inancini kurmak yerine
 * "demek gercekten sadece ben" dedirtir — urunun amacinin tam tersi.
 */
describe("kanitSayisi", () => {
  it("esigin uzerindeki sayiyi gosterir", () => {
    expect(kanitSayisi(9, 8)).toBe(9);
    expect(kanitSayisi(212, 8)).toBe(212);
  });

  it("esige tam esit sayiyi gosterir", () => {
    expect(kanitSayisi(8, 8)).toBe(8);
  });

  it("esik altindaki sayiyi GIZLER — karsi-kanit uretmesin", () => {
    expect(kanitSayisi(7, 8)).toBeNull();
    expect(kanitSayisi(2, 8)).toBeNull();
    expect(kanitSayisi(1, 8)).toBeNull();
  });

  it("sifiri gizler", () => {
    expect(kanitSayisi(0, 8)).toBeNull();
  });

  it("baslikKaniti yapilandirmadaki esigi kullanir", () => {
    expect(baslikKaniti(KANIT.baslikSayimEsigi)).toBe(KANIT.baslikSayimEsigi);
    expect(baslikKaniti(KANIT.baslikSayimEsigi - 1)).toBeNull();
  });

  it("yapilandirmadaki esikler makul araliklarda", () => {
    // Cok dusuk esik karsi-kanit riskini acik birakir,
    // cok yuksek esik gercek kaniti gereksiz gizler.
    expect(KANIT.baslikSayimEsigi).toBeGreaterThanOrEqual(3);
    // 46.8: "ben de" sayisi 1'den itibaren (Furkan'in karari); en az 1.
    expect(KANIT.bendeSayimEsigi).toBeGreaterThanOrEqual(1);
    expect(KANIT.haftalikSayimEsigi).toBeGreaterThanOrEqual(5);
  });
});

/**
 * YAZARA GOSTERILECEK SAYI (B3 · KANCA-DONGUSU 5.6).
 *
 * ⚠️ `kanitSayisi`dan FARKLI BIR KURAL, farkli birini koruyor.
 *
 *   `kanitSayisi`  → OKUYUCUYU karsi-kanittan korur ("2 kisi" → "demek
 *                    gercekten sadece ben"). Esikli.
 *   `sifirsizSayi` → YAZARI korur. Kendi hikayesinin altinda "0 yanit"
 *                    goren kisiye "kimse seninle ilgilenmedi" demis oluruz.
 *                    Esik yok: 1 de gosterilir, 0 gosterilmez.
 *
 * Ikisi karistirilirsa hata sessiz olur: sayi gorunur ama yanlis kisiyi
 * incitir.
 */
describe("yazara gosterilecek sayi", () => {
  it("sifiri GIZLER — 'kimse seninle ilgilenmedi' demek olurdu", () => {
    expect(sifirsizSayi(0)).toBeNull();
  });

  it("biri GOSTERIR — tek yanit da bir bulusmadir, eksiklik degil", () => {
    expect(sifirsizSayi(1)).toBe(1);
  });

  it("esik uygulamaz — kanitSayisi ile ayni sey degil", () => {
    // Ayni ham sayi: okuyucuya gizlenir, yazara gosterilir. (46.8'den beri
    // "ben de" esigi 1; fark hala esikli olan baslik sayaciyla gosteriliyor.)
    expect(baslikKaniti(1)).toBeNull();
    expect(sifirsizSayi(1)).toBe(1);
  });

  it("buyuk sayilari oldugu gibi verir", () => {
    expect(sifirsizSayi(42)).toBe(42);
  });
});
