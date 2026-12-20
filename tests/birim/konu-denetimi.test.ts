import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { KONULAR } from "@/lib/yapilandirma";

/**
 * KONU BIR FILTRE, SIRALAMA SINYALI DEGIL — yapisal denetim
 * (KARARLAR.md 32.1 · 32.4 · 22.4).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR.
 *
 * 22.4 akisin sozu: **ters kronolojik, baska hicbir sinyal yok.** Bu soz
 * kolay bozulur cunku bozmak MANTIKLI gorunur — "kariyer basliklari daha
 * cok okunuyor, biraz one alsak?" Bir `orderBy`a eklenen tek bir alan,
 * urunun en temel vaadini sessizce yarisma mekanigine cevirir (9.3).
 *
 * Fark su: FILTRE kullanicinin kendi karari, SIRALAMA urunun karari.
 * Birincisi gezinme, ikincisi kayirma.
 */

const AKIS_SORGU = join(process.cwd(), "src", "lib", "sorgular", "akis.ts");
const BENZER_SORGU = join(process.cwd(), "src", "lib", "sorgular", "benzer.ts");

/** Yorumlari eleyip yalnizca KODA bakiyoruz — gerekceler `konu` diyebilir. */
function kod(yol: string): string {
  return readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

describe("konu filtresi", () => {
  /**
   * ⚠️ BU TEST DENETIMIN KENDISINI KORUYOR: dosya tasinirsa ya da fonksiyon
   * adi degisirse denetim sessizce hicbir sey aramaz hale gelir.
   */
  it("akis sorgusu bulunuyor ve konu filtresi iceriyor", () => {
    const icerik = kod(AKIS_SORGU);
    expect(icerik).toContain("gundemBasliklari");
    expect(icerik, "konu filtresi kaldirilmis").toMatch(/baslik\.konu/);
  });

  /**
   * Benzer hikayeler (38.3) konuyu ikinci kez kullanan sorgu: ayni kural
   * orada da gecerli — konu hangi basliklarin HAVUZA girecegini belirler,
   * havuzun SIRASINI degil.
   */
  it.each([AKIS_SORGU, BENZER_SORGU])("konu hicbir orderBy ifadesine girmiyor: %s", (yol) => {
    const icerik = kod(yol);

    /**
     * `.orderBy(...)` cagrilarinin ICINI topluyoruz. Ic ice parantez
     * olabildigi icin kaba bir eslesme yeterli: ihlal `orderBy` ile ayni
     * satir grubunda `konu` gecmesi demek.
     */
    const siralamalar = icerik.match(/\.orderBy\(([\s\S]*?)\)\s*(\.|;)/g) ?? [];
    expect(siralamalar.length, "hic orderBy bulunamadi — denetim bos kosuyor").toBeGreaterThan(0);

    const ihlaller = siralamalar.filter((s) => /konu/i.test(s));

    expect(
      ihlaller,
      `Konu bir SIRALAMA sinyaline donusmus. 22.4: akis ters kronolojik ve ` +
        `baska hicbir sinyal tasimiyor; 32.4: ne konu ne universite akisin ` +
        `sirasina karisir. Konu yalnizca 'where' yan tumcesine girer.`,
    ).toEqual([]);
  });

  /**
   * Konu BASLIGIN ozelligi (32.1). `gonderi` tablosuna sizmasi, gonderi
   * basina siniflandirma demek olurdu — 31.2'de kapatilan kompozor
   * hiyerarsisi geri acilirdi.
   */
  it("konu gonderi semasinda YOK, yalnizca baslik semasinda", () => {
    const gonderiSema = kod(join(process.cwd(), "src", "lib", "db", "schema", "gonderi.ts"));
    const baslikSema = kod(join(process.cwd(), "src", "lib", "db", "schema", "baslik.ts"));

    expect(baslikSema, "baslik.konu sutunu yok").toMatch(/konu:\s*konuTuru\(/);
    expect(
      gonderiSema,
      "konu gonderi tablosuna sizmis — 32.1: konu BASLIGIN ozelligi, gonderinin degil",
    ).not.toMatch(/konu:/);
  });

  /**
   * ⚠️ IKI LISTE ELLE ESLESIYOR ve ayrisirlarsa sonuc sessiz: kompozorde
   * gorunen bir konu veritabanina yazilamaz, eylem "gecersiz" doner ve
   * kullanici sebebini goremez.
   *
   * Postgres enum'una deger eklemek ayri bir goc gerektirdigi icin
   * otomatik turetme mumkun degil; o yuzden esitligi test koruyor.
   */
  it("yapilandirma listesi ile veritabani enum'u ayni", () => {
    const baslikSema = readFileSync(
      join(process.cwd(), "src", "lib", "db", "schema", "baslik.ts"),
      "utf8",
    );
    const blok = baslikSema.match(/pgEnum\("konu_turu",\s*\[([\s\S]*?)\]\)/)?.[1] ?? "";
    const semadakiler = [...blok.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);

    expect(semadakiler, "konu_turu enum'u okunamadi").not.toEqual([]);
    expect(semadakiler).toEqual([...KONULAR]);
  });

  /**
   * 32.2: liste HAYAT ALANLARI, toplumsal meseleler degil. Gorus iceriginin
   * bu urunun hicbir korumasina ihtiyaci yok ve "yalniz degilsin" degil
   * TARTISMA ister — urunu Eksi Sozluk'e dogru ceker.
   */
  it("liste gorus/mesele kategorisi icermiyor", () => {
    const yasak = ["siyaset", "politika", "ahlak", "hayvan", "trafik", "din", "gundem"];
    for (const k of KONULAR) {
      expect(yasak, `"${k}" bir mesele kategorisi — 32.2 siniri`).not.toContain(k);
    }
  });
});
