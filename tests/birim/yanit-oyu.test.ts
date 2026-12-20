import { beforeEach, describe, expect, it, vi } from "vitest";

import { yanitDurumu, yanitSiraAgirligi } from "@/lib/yanit-durumu";
import { OTOMATIK_GIZLEME, YANIT_OYU } from "@/lib/yapilandirma";

/**
 * Yanit oyu — turetilmis durum ve esikler (KARARLAR.md 18).
 *
 * ⚠️ BU TESTLER BIR FONKSIYONU DEGIL IKI URUN KARARINI KORUYOR:
 *   1. Bir klik grubu bir yaniti susturamasin (katlamaEsigi + katlamaOrani)
 *   2. Az sayi "topluluk dogruladi" diye sunulmasin (dogrulamaEsigi, 11.2)
 */

describe("yanitDurumu — katlama", () => {
  it("esigin altinda katlanmiyor", () => {
    const altinda = YANIT_OYU.katlamaEsigi - 1;
    expect(yanitDurumu(0, altinda)).toBe("notr");
  });

  it("esige tam esit ve olumlu yokken katlaniyor", () => {
    expect(yanitDurumu(0, YANIT_OYU.katlamaEsigi)).toBe("katlanmis");
  });

  it("⚠️ iki kisilik klik grubu bir yaniti SUSTURAMIYOR", () => {
    /**
     * Esigin varlik sebebi bu. Yalnizca oran kosulu olsaydi (olumsuz >= 2x
     * olumlu), daha kimsenin okumadigi bir yanit 2 olumsuz oyla katlanirdi.
     */
    expect(yanitDurumu(0, 2)).toBe("notr");
    expect(YANIT_OYU.katlamaEsigi).toBeGreaterThan(2);
  });

  it("⚠️ tartismali ama degerli yanit KATLANMIYOR — oran kosulu", () => {
    /**
     * Yalnizca esik olsaydi 6 olumsuz / 5 olumlu alan bir yanit katlanirdi.
     * Oysa bu, hakkinda anlasilamayan bir yanittir; susturulmamali.
     */
    expect(yanitDurumu(5, 6)).toBe("notr");
    // Ayni olumsuz sayisi, olumlu destek yokken katlaniyor.
    expect(yanitDurumu(0, 6)).toBe("katlanmis");
  });

  it("oran tam sinirda katlaniyor", () => {
    // olumsuz == katlamaOrani * olumlu  -> kosul ">=" oldugu icin tutuyor
    const olumlu = 3;
    const olumsuz = YANIT_OYU.katlamaOrani * olumlu;
    expect(olumsuz).toBeGreaterThanOrEqual(YANIT_OYU.katlamaEsigi);
    expect(yanitDurumu(olumlu, olumsuz)).toBe("katlanmis");
    // Bir eksigi katlamiyor.
    expect(yanitDurumu(olumlu, olumsuz - 1)).toBe("notr");
  });
});

describe("yanitDurumu — dogrulama", () => {
  it("esigin altinda etiket yok", () => {
    expect(yanitDurumu(YANIT_OYU.dogrulamaEsigi - 1, 0)).toBe("notr");
  });

  it("esige tam esit dogrulaniyor", () => {
    expect(yanitDurumu(YANIT_OYU.dogrulamaEsigi, 0)).toBe("dogrulandi");
  });

  it("⚠️ NET olumlu uzerinden — tartismali yanit dogrulanmis sayilmiyor", () => {
    /**
     * Ham olumlu sayilsaydi 5 olumlu / 4 olumsuz alan bir yanit "topluluk
     * bunu dogruladi" etiketi alirdi. Net 1; topluluk dogrulamis degil.
     */
    expect(yanitDurumu(5, 4)).toBe("notr");
  });

  it("cok oy almis tartismali yanit dogrulaniyor ama katlanmiyor", () => {
    // 10 olumlu / 5 olumsuz: esik tutar (5>=5) ama oran tutmaz (5 >= 20 degil).
    expect(yanitDurumu(10, 5)).toBe("dogrulandi");
  });

  it("hic oy yoksa notr", () => {
    expect(yanitDurumu(0, 0)).toBe("notr");
  });
});

describe("yanitSiraAgirligi", () => {
  it("dogrulanmis ustte, katlanmis altta", () => {
    expect(yanitSiraAgirligi("dogrulandi")).toBeLessThan(yanitSiraAgirligi("notr"));
    expect(yanitSiraAgirligi("notr")).toBeLessThan(yanitSiraAgirligi("katlanmis"));
  });
});

describe("geri alma bayragi (18.7)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("⚠️ `aktif: false` iken HER yanit notr — ozellik veri silmeden geri alinabiliyor", async () => {
    /**
     * Bayragin varlik sebebi: bu ozellik kuzey yildizini (cevapsiz gonderi
     * orani %0) kotulestirirse KAPATILACAK. Kapatmanin oylari silmeyi
     * gerektirmemesi sart — veri kalsin, ekranda etkisi kalmasin.
     */
    vi.doMock("@/lib/yapilandirma", async (gercek) => {
      const mod = await gercek<typeof import("@/lib/yapilandirma")>();
      return { ...mod, YANIT_OYU: { ...mod.YANIT_OYU, aktif: false } };
    });

    const { yanitDurumu: kapaliDurum } = await import("@/lib/yanit-durumu");

    expect(kapaliDurum(0, 99)).toBe("notr");
    expect(kapaliDurum(99, 0)).toBe("notr");
  });
});

describe("yapilandirma tutarliligi", () => {
  it("⚠️ otomatik gizleme esigi ASIMETRIK — hikaye yanittan yuksek", () => {
    /**
     * KARARLAR.md 18.6. Esitlenirse, bu urunun var olma sebebi olan savunmasiz
     * icerik yanitla ayni kolaylikta susturulabilir hale gelir.
     */
    expect(OTOMATIK_GIZLEME.hikayeSikayetEsigi).toBeGreaterThan(OTOMATIK_GIZLEME.yanitSikayetEsigi);
  });

  it("hikaye esigi bir klik grubunun ulasamayacagi kadar yuksek", () => {
    expect(OTOMATIK_GIZLEME.hikayeSikayetEsigi).toBeGreaterThanOrEqual(5);
  });

  it("esikler makul araliklarda", () => {
    expect(YANIT_OYU.katlamaEsigi).toBeGreaterThanOrEqual(3);
    expect(YANIT_OYU.katlamaOrani).toBeGreaterThanOrEqual(2);
    expect(YANIT_OYU.dogrulamaEsigi).toBeGreaterThanOrEqual(3);
  });
});
