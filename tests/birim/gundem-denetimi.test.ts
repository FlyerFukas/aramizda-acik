import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { GUNDEM, gundemYariOmru } from "@/lib/yapilandirma";

/**
 * KESFET GUNDEMI — 9.3 ile bilerek gerilen ozelligin SINIRLARI (KARARLAR.md 45.5).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Gundem bir siralama; her "kucuk iyilestirme"
 * onu bir liderlik tablosuna yaklastirir: yanina sayi koymak ("12 kisi"),
 * sira numarasi ("#1"), hacme gore siralamak, ornek icerigi saymak. Her biri
 * tek satirlik ve MANTIKLI gorunen bir degisiklik. Bu dosya 45.5'in dort
 * sinirini kodun kendisine baglar.
 */

function kod(yol: string): string {
  return readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

const sorgu = kod("src/lib/sorgular/gundem.ts");
const bilesen = kod("src/bilesenler/kesfet/GundemBolumu.tsx");

describe("gundem olcutu", () => {
  /**
   * 57: olcut "tazelik agirlikli farkli kisi". Genislik kurali AYNEN: ic
   * sorgu baslik + yazar basina TEK satir uretiyor, yani bir kisinin on
   * yazisi tek katki. Agirlik yalnizca o kisinin SON yazisinin yasindan
   * geliyor; hacim (yazi, ben de, yanit sayisi) hicbir yere girmiyor.
   */
  it("genislik: kisi basi tek katki, hacme gore degil", () => {
    const siralama = sorgu.match(/\.orderBy\(([\s\S]*?)\)\s*\./)?.[1] ?? "";
    expect(sorgu).toMatch(/\.groupBy\(gonderi\.baslikKimlik, gonderi\.yazarKimlik\)/);
    expect(sorgu).toMatch(/count\(distinct \$\{katki\.yazarKimlik\}\)/);
    expect(siralama).toMatch(/^desc\(skor\), desc\(kisi\)/);
    // Hacim (gonderi/ben de/yanit sayaci) siralamaya girmiyor.
    expect(siralama).not.toMatch(/gonderiSayisi|bendeSayisi|yanitSayisi|count\(\*\)/);
    const skor = sorgu.match(/const skor = sql`([\s\S]*?)`;/)?.[1] ?? "";
    expect(skor).toMatch(/power\(0\.5/);
    expect(skor).toMatch(/\$\{katki\.son\}/);
    expect(skor).not.toMatch(/count|Sayisi/);
  });

  it("yari omur pencereyle olcekleniyor", () => {
    expect(gundemYariOmru(48)).toBe(12);
    expect(gundemYariOmru(24 * 7)).toBe(42);
    expect(gundemYariOmru(0)).toBe(1);
  });

  it("ornek (tohum) ve resmi hesap sayilmiyor, gunun sorusu basligi yok", () => {
    expect(sorgu).toMatch(/not starts_with\(\$\{gonderi\.yazarKimlik\}, \$\{ORNEK_ONEKI\}\)/);
    expect(sorgu).toMatch(/ne\(gonderi\.yazarKimlik, RESMI_KULLANICI_KIMLIK\)/);
    expect(sorgu).toMatch(/ne\(baslik\.slug, GUNUN_SORUSU_SLUG\)/);
  });

  /**
   * `gonderiSayisi` moderasyonla gizleneni dusmuyor: tek hikayesi gizlenmis
   * baslik, altindaki yanitlarla gundeme cikip bos sayfaya goturuyordu.
   */
  it("icinde gorunur hikaye olmayan baslik ve gorunmeyen hikayenin yanitlari yok", () => {
    expect(sorgu).toMatch(
      /select 1 from \$\{gonderi\} as gorunur[\s\S]*?gorunur\.gizlenme_tarihi is null/,
    );
    expect(sorgu).toMatch(/select 1 from \$\{gonderi\} as ust[\s\S]*?ust\.gizlenme_tarihi is null/);
    expect(sorgu).not.toMatch(/gte\(baslik\.gonderiSayisi/);
  });

  it("geri bildirim kanali (resmi baslik) gundemde degil", () => {
    expect(sorgu).toMatch(/eq\(baslik\.resmiMi, false\)/);
  });

  it("izleyenin engelledigi kisilerin yazdiklari sayilmiyor", () => {
    expect(sorgu).toMatch(/engellemeDisi\(izleyenKimlik, gonderi\.yazarKimlik\)/);
  });

  it("gorunurluk: silinmis/gizlenmis gonderi ve silinmis baslik yok", () => {
    expect(sorgu).toMatch(/isNull\(gonderi\.silinmeTarihi\)/);
    expect(sorgu).toMatch(/isNull\(gonderi\.gizlenmeTarihi\)/);
    expect(sorgu).toMatch(/isNull\(baslik\.silinmeTarihi\)/);
  });

  it("pencere sinirli ve liste kisa", () => {
    expect(GUNDEM.pencerelerSaat[0]).toBe(48);
    expect(Math.max(...GUNDEM.pencerelerSaat)).toBeLessThanOrEqual(24 * 7);
    expect(GUNDEM.enFazla).toBeLessThanOrEqual(6);
    expect(sorgu).toMatch(/\.limit\(GUNDEM\.enFazla\)/);
  });
});

describe("gundemde SAYI disari cikmiyor", () => {
  it("donen tipte sayi alani yok", () => {
    const tip = sorgu.slice(
      sorgu.indexOf("export type GundemBasligi"),
      sorgu.indexOf("export async function"),
    );
    expect(tip).not.toMatch(/number/);
    // Secilen alanlar yalnizca kimlik ve metin.
    expect(sorgu).toMatch(/\.select\(\{ kimlik: baslik\.kimlik, metin: baslik\.metin \}\)/);
  });

  it("bilesen sira numarasi basmiyor ve bossa hic cizilmiyor", () => {
    expect(bilesen).not.toMatch(/index|\bi \+ 1\b|#\{|sira/);
    expect(bilesen).toMatch(/if \(basliklar\.length === 0\) return null;/);
  });

  it("gundem metinlerinde rakam ve yarisma dili yok", () => {
    for (const dil of ["tr", "en"]) {
      const m = JSON.parse(readFileSync(`messages/${dil}.json`, "utf8")).Kesfet;
      for (const k of ["gundem", "gundemAciklama"]) {
        expect(m[k], `${dil}.${k}`).toBeTruthy();
        expect(m[k], `${dil}.${k}`).not.toMatch(/\d|en çok|\bmost\b|\btop\b|popüler|popular/i);
      }
    }
  });
});
