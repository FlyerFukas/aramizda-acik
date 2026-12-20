import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { UNIVERSITELER, KANIT } from "@/lib/yapilandirma";

/**
 * UNIVERSITE BIR IFSA VEKTORU — yapisal denetim (KARARLAR.md 32.3).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR.
 *
 * 32.3'teki bes kisit gozle korunamaz. Hepsi "bir sey YAPMAMAK" seklinde
 * yazili ve bu tur kurallar kod incelemesinde en kolay atlanan turden:
 * eksik olan sey gorunmez. Universiteyi bir gonderi kartina eklemek TEK
 * SATIR ve o satiri ekleyen kisi muhtemelen iyi niyetle ekler — "kullanici
 * zaten anonim degil ki".
 *
 * Bedeli: kucuk bir bolum + belirli bir hikaye = taninabilir kisi. Ve daha
 * incesi — gosterme aliskanligi bir kez kurulursa ANONIM gonderi
 * YOKLUGUYLA dikkat ceker. Yani alan gorunur oldugu an, gorunmedigi yer de
 * bilgi tasimaya baslar.
 */

const BILESEN_KOKU = join(process.cwd(), "src", "bilesenler");

/**
 * GONDERI GOSTEREN bilesenler. Universite bunlarin HICBIRINE prop olarak
 * gecmemeli.
 *
 * ⚠️ Liste degil DIZIN taraniyor: `baslik/` altina yeni bir gonderi
 * bileseni eklendiginde denetim onu kendiliginden goruyor. Sabit bir dosya
 * listesi olsaydi yeni dosya sessizce kapsam disi kalirdi — bu projede
 * hiz siniri denetimi tam olarak boyle delinmisti (HANDOFF 18 Eylul).
 */
const GONDERI_DIZINLERI = ["baslik", "akis"];

function tsxDosyalari(dizin: string): string[] {
  const tam = join(BILESEN_KOKU, dizin);
  return readdirSync(tam)
    .filter((d) => d.endsWith(".tsx"))
    .map((d) => join(tam, d));
}

describe("universite ifsa korumasi", () => {
  it("taranacak gonderi bileseni var (denetim bos kosmuyor)", () => {
    const hepsi = GONDERI_DIZINLERI.flatMap(tsxDosyalari);
    expect(hepsi.length).toBeGreaterThan(4);
    for (const d of hepsi) expect(statSync(d).isFile()).toBe(true);
  });

  /**
   * KISIT 2 — gonderide ASLA gosterilmez, anonim olmayanda bile.
   */
  it("universite hicbir gonderi bilesenine girmiyor", () => {
    const ihlaller: string[] = [];

    for (const dizin of GONDERI_DIZINLERI) {
      for (const yol of tsxDosyalari(dizin)) {
        const icerik = readFileSync(yol, "utf8");

        /**
         * Yorum satirlarini ELEYEREK bakiyoruz: bu dosyalarda "universite"
         * kelimesi gerekcede gecebilir (ve gecmeli). Aranan sey KOD.
         */
        const kod = icerik
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "")
          .replace(/^\s*\/\/.*$/gm, "");

        if (/universite/i.test(kod)) {
          ihlaller.push(`${dizin}/${yol.split(/[\\/]/).pop()}`);
        }
      }
    }

    expect(
      ihlaller,
      `Bu gonderi bilesenleri universiteye dokunuyor. 32.3 kisit 2: gonderide ` +
        `ASLA gosterilmez — anonim olmayanda bile. Toplu sayi BASLIK ` +
        `seviyesinde gosteriliyor (baslik sayfasi basligi), gonderide degil.`,
    ).toEqual([]);
  });

  /**
   * KISIT 4 — universiteye gore akis/filtre YOK.
   *
   * Uc gonderilik bir "Bogazici akisi" kucuk bir odadir ve orada insanlar
   * birbirini tanir. `universiteKaniti` bir SAYI donduruyor; o sayinin
   * yanina bir liste ya da filtre eklenmesi ayri bir karar gerektirir.
   */
  it("sorgu katmaninda universiteye gore filtre/siralama yok", () => {
    const sorgular = join(process.cwd(), "src", "lib", "sorgular");
    const ihlaller: string[] = [];

    for (const ad of readdirSync(sorgular).filter((d) => d.endsWith(".ts"))) {
      const icerik = readFileSync(join(sorgular, ad), "utf8");
      const kod = icerik.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

      // `universiteKaniti` TEK mesru kullanim: sayi donduruyor, kapi acmiyor.
      const govde = kod.replace(/export async function universiteKaniti[\s\S]*?\n\}/, "");
      if (/universite/i.test(govde)) ihlaller.push(ad);
    }

    expect(
      ihlaller,
      `Bu sorgular universiteye dokunuyor. 32.3 kisit 4: universiteye gore ` +
        `akis/filtre YOK. Tek mesru kullanim 'universiteKaniti' — sayi dondurur.`,
    ).toEqual([]);
  });

  /**
   * KISIT 3 — esik. Ve esigin KENDISI korunuyor: dusurmek 32.3'u delmek
   * demek, cunku "3 kisi" taninabilir bir oda tarif eder.
   */
  it("universite esigi diger esiklerden yuksek", () => {
    expect(KANIT.universiteSayimEsigi).toBeGreaterThanOrEqual(5);
    expect(KANIT.universiteSayimEsigi).toBeGreaterThan(KANIT.bendeSayimEsigi);
  });

  /** KISIT 5 — bolum ve sinif SORULMUYOR: o sutunlar hic var olmamali. */
  it("bolum/sinif alani hicbir yerde yok", () => {
    const sema = readFileSync(
      join(process.cwd(), "src", "lib", "db", "schema", "kullanici.ts"),
      "utf8",
    );
    const kod = sema.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

    expect(kod, "32.3 kisit 5: bolum sorulmaz").not.toMatch(/\bbolum\b/i);
    expect(kod, "32.3 kisit 5: sinif sorulmaz").not.toMatch(/\bsinif\b/i);
  });

  it("universite listesi slug bazli ve tekil", () => {
    const sluglar = UNIVERSITELER.map((u) => u.slug);
    expect(new Set(sluglar).size, "yinelenen slug var").toBe(sluglar.length);
    for (const s of sluglar) expect(s).toMatch(/^[a-z0-9-]+$/);
  });
});
