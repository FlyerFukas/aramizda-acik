import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { DUYGULAR, duyguGecerliMi } from "@/lib/yapilandirma";

const tr = JSON.parse(readFileSync("messages/tr.json", "utf8"));
const en = JSON.parse(readFileSync("messages/en.json", "utf8"));

/**
 * DUYGU LISTESI — tek kaynak ve her karsiligi (KARARLAR.md 33.2 · 44.4 · 44.5).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Duygu dort yerde elle yaziliyordu. Ayrisma
 * SESSIZ: kompozorde gorunen bir duygu eylemde `z.enum`dan gecmez, gonderi
 * "gecersiz" doner ve kisi sebebini goremez. Rengi unutulan duygu gri bir
 * cipe duser; cevirisi unutulan duygu ekranda anahtar adiyla gorunur.
 */

/** Yorumlari eleyip yalnizca KODA bakiyoruz. */
function kod(yol: string): string {
  return readFileSync(join(process.cwd(), yol), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

describe("duygu listesi", () => {
  it("yapilandirma listesi ile veritabani enum'u ayni (sira dahil)", () => {
    const sema = readFileSync(join(process.cwd(), "src/lib/db/schema/gonderi.ts"), "utf8");
    const blok = sema.match(/pgEnum\("duygu_etiketi",\s*\[([\s\S]*?)\]\)/)?.[1] ?? "";
    const semadakiler = [...blok.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);

    expect(semadakiler, "duygu_etiketi enum'u okunamadi").not.toEqual([]);
    expect(semadakiler).toEqual([...DUYGULAR]);
  });

  it("44.4: notr ve olumlu dort duygu var, 'gururlu' yok", () => {
    for (const d of ["kararsiz", "umutlu", "rahatlamis", "minnettar"]) {
      expect(DUYGULAR).toContain(d);
    }
    // Ovunme dili anti-LinkedIn durusunu bozar (44.4).
    expect(DUYGULAR).not.toContain("gururlu");
  });

  it("liste YALNIZCA tek yerde tanimli", () => {
    for (const yol of [
      "src/bilesenler/kompozor/Kompozor.tsx",
      "src/lib/eylemler/gonderi.ts",
      "src/lib/eylemler/yanit.ts",
      "src/lib/durum/kompozor.ts",
      "scripts/tohum.ts",
    ]) {
      const icerik = kod(yol);
      /**
       * TAM liste tanimi araniyor: eski yerel listelerin hepsi "kaygili",
       * "pismanlik" diye bitiyordu. Tohumdaki bes duygulu DAGITIM dizisi
       * (duygusu yazilmamis hikayelere sirayla) bir tanim degil, gecerli.
       */
      expect(icerik, `${yol} kendi duygu listesini tutuyor`).not.toMatch(
        /const DUYGULAR\s*[:=]|"kaygili",\s*"pismanlik"/,
      );
      expect(icerik, `${yol} kendi duygu tipini tutuyor`).not.toMatch(/"yorgun"\s*\|\s*"ofkeli"/);
    }
  });

  it.each([
    ["tr", tr],
    ["en", en],
  ])("%s: her duygunun etiketi var", (_dil, mesajlar) => {
    for (const d of DUYGULAR) {
      expect(mesajlar.Duygu[d], d).toBeTruthy();
    }
  });

  /**
   * `DuyguRozeti` rengi CSS degiskeninden okuyor; degisken yoksa rozet
   * sessizce gri kalir. Acik (`:root`) ve koyu (`.dark`) iki kez tanimli olmali.
   */
  it("her duygunun acik ve koyu renk tokeni var", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    for (const d of DUYGULAR) {
      const anahtar = d.replaceAll("_", "-");
      const metin = css.match(new RegExp(`--duygu-${anahtar}:`, "g")) ?? [];
      const zemin = css.match(new RegExp(`--duygu-${anahtar}-zemin:`, "g")) ?? [];
      expect(metin.length, `--duygu-${anahtar}`).toBe(2);
      expect(zemin.length, `--duygu-${anahtar}-zemin`).toBe(2);
    }
  });

  it("dogrulayici listedeki degerleri kabul ediyor, digerlerini reddediyor", () => {
    for (const d of DUYGULAR) expect(duyguGecerliMi(d)).toBe(true);
    for (const d of ["", "mutlu", "YORGUN", "gururlu", "yorgun "]) {
      expect(duyguGecerliMi(d), JSON.stringify(d)).toBe(false);
    }
  });
});

describe("duygu suzgeci (44.5)", () => {
  const akis = kod("src/lib/sorgular/akis.ts");

  it("suzgec sorguya bagli ve kapsam kosulundan ayri", () => {
    expect(akis).toMatch(/const duyguKosulu\s*=/);
    expect(akis).toMatch(/kapsamKosulu,\s*duyguKosulu,/);
  });

  /** Filtre, siralama degil (22.4 · 32.4): duygu hicbir orderBy'a girmiyor. */
  it("duygu hicbir orderBy ifadesine girmiyor", () => {
    const siralamalar = akis.match(/\.orderBy\(([\s\S]*?)\)\s*(\.|;)/g) ?? [];
    expect(siralamalar.length).toBeGreaterThan(0);
    for (const s of siralamalar) expect(s).not.toMatch(/duygu/i);
  });

  /** 46.2: yeni (olumlu) duygular da cip; yalnizca dolular degil. */
  it("suzgecte on bir duygunun hepsi var", () => {
    const suzgec = kod("src/bilesenler/akis/DuyguSuzgeci.tsx");
    expect(suzgec).toMatch(/secenekler=\{DUYGULAR\.map\(/);
    expect(kod("src/lib/sorgular/akis.ts")).not.toMatch(/doluDuygular/);
  });

  /** 46.3: secili cipe tekrar dokunmak "Tumu"ye donduruyor. */
  it("secili cip suzgeci kaldiran baglanti", () => {
    const satir = kod("src/bilesenler/ortak/SuzgecSatiri.tsx");
    expect(satir).toMatch(/href=\{s\.secili \? tumu\.href : s\.href\}/);
    expect(satir).toMatch(/\{kaldirEtiketi\}/);
  });

  it("istemciden gelen duygu dogrulaniyor", () => {
    const eylem = kod("src/lib/eylemler/akis.tsx");
    expect(eylem).toMatch(/duyguGecerliMi\(k\.duygu\)/);
    const sayfa = kod("src/app/[locale]/(akis)/page.tsx");
    expect(sayfa).toMatch(/duyguGecerliMi\(hamDuygu\)/);
  });

  /**
   * 45.1: oturum acikken kuyruk ve resmi serit suzgeci ekranin ortasina
   * itiyordu. Suzgec sayfada HER SEYDEN once.
   */
  it("suzgec ana sayfanin en ustunde: kuyruktan ve resmi seritten once", () => {
    const sayfa = kod("src/app/[locale]/(akis)/page.tsx");
    const donus = sayfa.slice(sayfa.indexOf("return ("));
    const suzgec = donus.indexOf("<DuyguSuzgeci");
    expect(suzgec).toBeGreaterThan(-1);
    expect(suzgec).toBeLessThan(donus.indexOf("<YanitKuyruguBolumu"));
    expect(suzgec).toBeLessThan(donus.indexOf("<ResmiBaslikSeridi"));
    // 80: en basa konan tek buyuk yazi suzgecin USTUNDE; geri kalan kartlar altinda.
    expect(suzgec).toBeGreaterThan(donus.indexOf("hikaye={bastakiHikaye}"));
    expect(suzgec).toBeLessThan(donus.indexOf("<HikayeKarti", suzgec));
    expect(donus.slice(0, suzgec).split("<HikayeKarti").length - 1).toBe(1);
  });

  /** 45.6: iki suzgec tek parcadan; biri degisince digeri ayrismasin. */
  it("duygu ve konu suzgeci ayni parcadan ciziliyor", () => {
    expect(kod("src/bilesenler/akis/DuyguSuzgeci.tsx")).toMatch(/<SuzgecSatiri/);
    expect(kod("src/bilesenler/kesfet/KonuCipleri.tsx")).toMatch(/<SuzgecSatiri/);
    const kesfet = kod("src/app/[locale]/kesfet/page.tsx");
    const donus = kesfet.slice(kesfet.indexOf("return ("));
    expect(donus.indexOf("<KonuCipleri")).toBeLessThan(donus.indexOf("<KanitCumlesi"));
    expect(donus.indexOf("<KonuCipleri")).toBeLessThan(donus.indexOf("<BaslikAramasi"));
  });

  it("suzgec degisince sonsuz kaydirma sifirlaniyor", () => {
    const sayfa = kod("src/app/[locale]/(akis)/page.tsx");
    expect(sayfa).toMatch(/<AkisDevami\s+key=\{duygu \?\? "hepsi"\}/);
  });
});
