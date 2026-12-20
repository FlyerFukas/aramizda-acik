import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { BENZER } from "@/lib/yapilandirma";

/**
 * BENZER HIKAYELER BIR ONERI MOTORUNA DONUSMESIN — yapisal denetim
 * (KARARLAR.md 38.3 · 22.3 · 9.3).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR.
 *
 * Ilgili-icerik bolumunu "iyilestirmek" hep mantikli gorunur: "uc az, on
 * yapalim", "en cok ben de alanlari koyalim, daha iyi hikayeler", "sonuna
 * bir 'daha fazla' ekleyelim". Uc adimin ucu de bolumu 22.3'un yasakladigi
 * motora cevirir — ve hicbiri ekranda bir hata gibi gorunmez.
 */

const SORGU = "src/lib/sorgular/benzer.ts";
const SAYFA = "src/app/[locale]/baslik/[slug]/page.tsx";

/** Yorumlari eleyip yalnizca KODA bakiyoruz — gerekceler yasak kelimeleri anabilir. */
function kod(yol: string): string {
  return readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
}

describe("benzer hikayeler — sonlu", () => {
  it("ekrandaki kart sayisi kucuk", () => {
    expect(BENZER.gosterim).toBeGreaterThan(0);
    expect(BENZER.gosterim, "uc kart bir kanit, on kart bir akis").toBeLessThanOrEqual(5);
    expect(BENZER.havuz).toBeGreaterThanOrEqual(BENZER.gosterim);
  });

  it("sayfadaki bolumde devam mekanizmasi yok", () => {
    const sayfa = kod(SAYFA);
    const baslangic = sayfa.indexOf("benzerler.length");
    expect(baslangic, "bolum bulunamadi — sayfa degisti mi?").toBeGreaterThan(-1);
    expect(sayfa.slice(baslangic)).not.toMatch(/AkisDevami|dahaFazla/);
  });
});

describe("benzer hikayeler — secim", () => {
  const sorgu = kod(SORGU);

  it("populerlik siralamasi yok", () => {
    const siralamalar = sorgu.match(/\.orderBy\(([\s\S]*?)\)\s*(\.|;)/g) ?? [];
    expect(siralamalar.length, "hic orderBy bulunamadi — denetim bos kosuyor").toBeGreaterThan(0);
    for (const s of siralamalar) {
      expect(s, "9.3: ben de / yanit sayisi bir siralama sinyali degil").not.toMatch(
        /bendeSayisi|bendeOlmadiSayisi|yanitSayisi|gonderiSayisi/,
      );
    }
  });

  it("okunan baslik, resmi baslik ve izleyenin kendi hikayeleri disarida", () => {
    expect(sorgu).toMatch(/ne\(baslik\.kimlik, kaynak\.kimlik\)/);
    expect(sorgu).toMatch(/eq\(baslik\.resmiMi, false\)/);
    expect(sorgu).toMatch(/ne\(gonderi\.yazarKimlik, izleyenKimlik\)/);
  });

  it("pismanlik sigortasi: geri alma penceresi kapanmadan onerilmiyor", () => {
    expect(sorgu).toMatch(/lte\(gonderi\.geriAlmaBitis, simdi\)/);
  });

  it("gizlenmis ve silinmis icerik disarida", () => {
    expect(sorgu).toMatch(/isNull\(gonderi\.gizlenmeTarihi\)/);
    expect(sorgu).toMatch(/isNull\(gonderi\.silinmeTarihi\)/);
    expect(sorgu).toMatch(/isNull\(baslik\.silinmeTarihi\)/);
  });
});
