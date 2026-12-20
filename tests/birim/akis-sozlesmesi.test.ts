import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { AKIS } from "@/lib/yapilandirma";

/**
 * Hikaye akisi sozlesmesi (KARARLAR.md 22).
 *
 * Bu testler gorsel degil URUN kurallarini kilitliyor. Sonsuz kaydirmanin
 * zararli olani "kaydirma" degil MOTOR: algoritmik siralama, oneriyle geri
 * doldurma, dipsizlik. Motorun geri sizmadigini burada denetliyoruz.
 */

const sorgu = readFileSync("src/lib/sorgular/akis.ts", "utf8");
const bilesen = readFileSync("src/bilesenler/akis/AkisDevami.tsx", "utf8");

/** Yorum satirlarini atiyoruz: kurallarin GEREKCESI yorumlarda yazili. */
function kodu(kaynak: string): string {
  return kaynak
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
}

describe("akis siralamasi", () => {
  const kod = kodu(sorgu);

  /**
   * ⚠️ 22.4: akista TERS KRONOLOJIK disinda hicbir sinyal yok.
   * "En cok ben de alan" (9.3) ya da "en cok yanit alan" siralamasi yarisma
   * uretir, yarisma sosyal karsilastirma uretir — bu urunun cozmeye calistigi
   * problemin ta kendisi.
   */
  it("yalnizca olusturma tarihine gore siraliyor", () => {
    const govde = kod.slice(kod.indexOf("export async function hikayeAkisi"));
    const bas = govde.indexOf(".orderBy(");
    const siralama = govde.slice(bas, govde.indexOf(")", bas) + 1);
    expect(siralama).toContain("olusturmaTarihi");
    expect(siralama).not.toMatch(/bendeSayisi|yanitSayisi|olumluOySayisi|ilkYanitZamani/);
  });

  /**
   * 22.4: yanit bekleyenler global siraya KARISMIYOR. Yanitsizlari akisin
   * tepesine toplamak, yazara "kimse seninle ilgilenmedi" ekrani gostermenin
   * en hizli yolu olurdu; ihtiyac siralamasi kendi bolumunde (yazar korumasi
   * ve dagitim orada var).
   */
  it("yanit bekleyenleri one almiyor", () => {
    const govde = kod.slice(kod.indexOf("export async function hikayeAkisi"));
    expect(govde).not.toMatch(/orderBy[\s\S]{0,200}ilkYanitZamani/);
  });
});

describe("akisin dibi var", () => {
  const kod = kodu(bilesen);

  /**
   * ⚠️ 22.3 — BU TESTIN KORUDUGU SEY URUNUN ETIK SINIRI.
   *
   * X ve YouTube'un dibi yoktur: icerik bitince algoritmik oneriyle
   * doldururlar. Bagimlilik ureten mekanizma kaydirmanin kendisi degil o
   * DIPSIZLIKTIR. Burada imlec bitince akis biter ve ekran "hepsi bu" der.
   */
  it("imlec bitince yalnizca kapanis metni kaliyor", () => {
    expect(kod).toMatch(/sonrakiImlec/);
    expect(kod).toMatch(/t\("sonu"\)/);
    // Oneri/geri doldurma cagrisi yok.
    expect(kod).not.toMatch(/oneri|onerilen|recommend|benzerAkis/i);
  });

  /**
   * Gozlemci tek yol OLAMAZ: klavye kullanicisinda ve gozlemcinin
   * calismadigi ortamlarda (gizli sekme, azaltilmis hareket, eski tarayici)
   * tetiklenmez. Tek yol kaydirma olsaydi akisin geri kalani o kullanicilar
   * icin ERISILEMEZ olurdu.
   */
  it("gozlemcinin yaninda odaklanabilir bir dugme var", () => {
    expect(kod).toMatch(/IntersectionObserver/);
    expect(kod).toMatch(/<Button[\s\S]{0,200}onClick/);
  });

  /** Sayac/ilerleme cubugu bir borc kuyrugu kurar (9.6). */
  it("kalan sayisini gostermiyor", () => {
    expect(kod).not.toMatch(/kalan|toplamSayi|\byuzde\b|progress/i);
  });
});

describe("sayfa boyutu", () => {
  it("makul bir aralikta", () => {
    // Cok buyuk: ilk boyama agirlasir. Cok kucuk: neon-http'de her parti
    // ayri bir HTTP turu ve akis takilarak ilerler.
    expect(AKIS.hikayeSayfaBoyutu).toBeGreaterThanOrEqual(8);
    expect(AKIS.hikayeSayfaBoyutu).toBeLessThanOrEqual(30);
  });
});
