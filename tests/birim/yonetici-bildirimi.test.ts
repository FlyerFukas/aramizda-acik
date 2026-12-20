import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * YONETICI BILDIRIMI (KARARLAR.md 54) — yapisal denetim.
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Iki sessiz bozulma riski:
 *
 * 1. YONETIM turleri yanlislikla PROAKTIF listesine girerse haftalik kota
 *    (Kapi 5) ve sessiz saat (Kapi 4) onlari yutar: gece gelen hikaye
 *    sabaha kadar beklemeye kalir, kota dolunca hic gelmez. Amac tam tersi.
 * 2. `gonderenKullaniciKimlik` verilirse Kapi 1 (engelleme) yoneticinin
 *    engelledigi birinin hikayesini ya da sikayetini sessizce yutar;
 *    moderasyon herkesi gormeli.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const liste = (icerik: string, ad: string) =>
  icerik.match(new RegExp(`const ${ad} = \\[([^\\]]*)\\]`))?.[1] ?? "";

describe("yonetici bildirimi", () => {
  const gonder = kod("src/lib/bildirim/gonder.ts");
  const yonetici = kod("src/lib/bildirim/yonetici.ts");

  it("iki tur enum'da ve bir goc dosyasi onlari ekliyor", () => {
    const sema = kod("src/lib/db/schema/bildirim.ts");
    expect(sema).toContain('"yeni_hikaye"');
    expect(sema).toContain('"yeni_sikayet"');
    const goc = readdirSync("drizzle")
      .filter((d) => d.endsWith(".sql"))
      .map((d) => readFileSync(`drizzle/${d}`, "utf8"))
      .join("\n");
    expect(goc).toMatch(/ADD VALUE 'yeni_hikaye'/);
    expect(goc).toMatch(/ADD VALUE 'yeni_sikayet'/);
  });

  it("YONETIM turleri ne tepki ne proaktif listesinde", () => {
    const yonetim = liste(gonder, "YONETIM_TURLERI");
    expect(yonetim).toContain("yeni_hikaye");
    expect(yonetim).toContain("yeni_sikayet");
    for (const ad of ["TEPKI_TURLERI", "PROAKTIF_TURLERI"]) {
      expect(liste(gonder, ad), ad).not.toMatch(/yeni_hikaye|yeni_sikayet/);
    }
  });

  it("sessiz saat ve kota blogu yalnizca proaktif turlere", () => {
    expect(gonder).toMatch(/if \(proaktifMi\(girdi\.tur\)\) \{/);
    expect(gonder).not.toMatch(/if \(!tepkiMi\(girdi\.tur\)\) \{/);
  });

  it("alicilar yasakli olmayan yoneticiler, tetikleyen haric, gonderen YOK", () => {
    expect(yonetici).toMatch(/eq\(user\.role, "admin"\)/);
    expect(yonetici).toMatch(/user\.banned/);
    expect(yonetici).toMatch(/if \(kimlik === girdi\.haricKimlik\) continue;/);
    expect(yonetici).not.toMatch(/gonderenKullaniciKimlik/);
    expect(yonetici).toMatch(/bildirimOlustur\(/);
  });

  it("yeni hikaye: paylasimdan sonra, geri alma penceresiyle", () => {
    const eylem = kod("src/lib/eylemler/gonderi.ts");
    const cagri = eylem.match(/yoneticilereBildir\(\{([\s\S]*?)\}\)/)?.[1] ?? "";
    expect(cagri).toContain('tur: "yeni_hikaye"');
    expect(cagri).toContain("geriAlmaBitis");
    expect(cagri).toContain("haricKimlik: kullaniciKimlik");
  });

  it("yeni sikayet: yalnizca yeni sikayette, after icinde", () => {
    const eylem = kod("src/lib/eylemler/moderasyon.ts");
    expect(eylem).toMatch(
      /if \(yeniSikayet\) \{\s*after\(async \(\) => \{[\s\S]*?tur: "yeni_sikayet"/,
    );
  });

  it("bildirim sayfasi iki turu da gosteriyor, sikayet moderasyona iniyor", () => {
    const sayfa = kod("src/app/[locale]/bildirimler/page.tsx");
    expect(sayfa).toMatch(/case "yeni_hikaye":\s*return t\("yeniHikaye"\)/);
    expect(sayfa).toMatch(/case "yeni_sikayet":\s*return t\("yeniSikayet"\)/);
    expect(sayfa).toMatch(/b\.tur === "yeni_sikayet"\s*\?\s*"\/moderasyon"/);
  });
});
