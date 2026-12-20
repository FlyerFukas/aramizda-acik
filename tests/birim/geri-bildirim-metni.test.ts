import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * GERI BILDIRIM METINLERI (KARARLAR.md 14.2 · C2).
 *
 * ⚠️ BU KURALLAR TARAYICIDA DEGIL METINDE YASIYOR, o yuzden birim testi.
 * e2e'ye konsaydi bir tarayici acip hicbir sey tiklamayan bir test olurdu.
 */

function sozluk(dil: "tr" | "en"): Record<string, string> {
  const ham = JSON.parse(readFileSync(`messages/${dil}.json`, "utf-8")) as {
    GeriBildirim: Record<string, string>;
  };
  return ham.GeriBildirim;
}

describe("geri bildirim metinleri", () => {
  /**
   * ⚠️ OZEL KANAL BIRINCI DEGIL IKINCI.
   *
   * 14.2 geri bildirimin asil yeri olarak sabitlenmis resmi basligi seciyor.
   * "Bize yaz" formunun altindaki baglanti kullaniciyi oraya yonlendiriyor:
   * "herkesin gormesinde sakinca yoksa orasi daha iyi". Bu satir silinirse
   * gorunur olmasi gereken oneriler kapali kutuya akar ve resmi baslik
   * olur — 14.2'nin tam tersi.
   */
  it("ozel kanal metni acik kanala yonlendiriyor", () => {
    expect(sozluk("tr").acikKanal).toContain("<baglanti>");
    expect(sozluk("tr").acikKanal).toMatch(/herkesin görmesinde sakınca yoksa/i);
    expect(sozluk("en").acikKanal).toContain("<baglanti>");
  });

  /**
   * ⚠️ ODUL YOK (9.6 · Ariely ch04).
   *
   * Geri bildirime puan/rozet vermek sosyal normu piyasa normuna cevirir:
   * insan "urunu dusundugu icin" degil "puan icin" yazmaya baslar. Ve kucuk
   * odul, hic odulden KOTUDUR — bir kez fiyat konunca geri donulmuyor.
   */
  it("odul vaat etmiyor", () => {
    for (const dil of ["tr", "en"] as const) {
      const hepsi = Object.values(sozluk(dil)).join(" · ");
      expect(hepsi, `${dil}: odul dili`).not.toMatch(
        /puan|rozet|ödül|hediye|kazan|point|badge|reward/i,
      );
    }
  });

  /**
   * ⚠️ VERMEDIGIMIZ SOZU SOYLEMIYORUZ.
   *
   * "Isleme alindi", "en kisa surede donecegiz" gibi cumleler bir taahhut.
   * Tutulmadiginda bir sonraki geri bildirimde guveni tuketir. Karsilik
   * yalnizca OKUNDUGUNU soylemek — verebilecegimiz tek soz bu.
   */
  it("tutulamayacak soz vermiyor", () => {
    for (const dil of ["tr", "en"] as const) {
      const hepsi = Object.values(sozluk(dil)).join(" · ");
      expect(hepsi, `${dil}: taahhut dili`).not.toMatch(
        /işleme alındı|değerlendirilecek|en kısa sürede|geri döneceğiz|we'll get back|will be implemented/i,
      );
    }
  });

  it("iki dil ayni anahtarlara sahip", () => {
    expect(Object.keys(sozluk("tr")).sort()).toEqual(Object.keys(sozluk("en")).sort());
  });
});
