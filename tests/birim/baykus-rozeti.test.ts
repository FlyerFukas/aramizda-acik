import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { BAYKUS_UNIVERSITESI, UNIVERSITELER } from "@/lib/yapilandirma";

/**
 * BAYKUS ROZETI (KARARLAR.md 46.4) — 32.3'u bilerek ve DAR esneten ozellik.
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Mimar Sinan'i secen 9 kisiye ayarlarda
 * "Gonderilerinde gorunmez" denmisti. Rozet universiteden kendiliginden
 * turetilseydi o soz geriye donuk bozulurdu; anonim gonderiye sizsaydi urunun
 * adindaki soz ("aramizda kalsin") bozulurdu. Ikisi de tek satirla olur.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("baykus rozeti", () => {
  it("Mimar Sinan listenin basinda ve rozetin tek universitesi", () => {
    expect(UNIVERSITELER[0].slug).toBe("msgsu");
    expect(BAYKUS_UNIVERSITESI).toBe("msgsu");
  });

  it("rozet ACIK ONAYDAN okunuyor, universiteden turetilmiyor", () => {
    const sutun = kod("src/lib/sorgular/baykus.ts");
    expect(sutun).toMatch(/kp\.baykus_rozeti/);
    expect(sutun).not.toMatch(/universite/i);
  });

  it("sema: varsayilan KAPALI (eski secimler rozet acmaz)", () => {
    expect(kod("src/lib/db/schema/kullanici.ts")).toMatch(
      /baykusRozeti: boolean\("baykus_rozeti"\)\.notNull\(\)\.default\(false\)/,
    );
  });

  it("eylem rozeti Mimar Sinan secilince OTOMATIK aciyor, digerlerinde kapatiyor (46.11)", () => {
    expect(kod("src/lib/eylemler/ayarlar.ts")).toMatch(
      /const baykusRozeti = veri\.universite === BAYKUS_UNIVERSITESI;/,
    );
  });

  it.each([
    ["src/lib/sorgular/akis.ts", 1],
    ["src/lib/sorgular/baslik.ts", 2],
    ["src/lib/sorgular/benzer.ts", 1],
    ["src/lib/sorgular/kuyruk.ts", 1],
  ])("%s: anonim gonderide rozet ASLA istemciye gitmiyor", (yol, adet) => {
    const icerik = kod(yol);
    const esleme =
      icerik.match(/yazarBaykus: s\.anonimMi \? false : Boolean\(s\.yazarBaykus\)/g) ?? [];
    const secim = icerik.match(/yazarBaykus: yazarBaykusSutunu/g) ?? [];
    expect(secim.length, "secim").toBe(adet);
    expect(esleme.length, "anonimde false esleme").toBe(adet);
  });

  it("kartlar isaretleri yalnizca AD varken ciziyor", () => {
    expect(kod("src/bilesenler/baslik/HikayeKarti.tsx")).toMatch(
      /\{hikaye\.yazarAdi \? \(\s*<AdIsaretleri/,
    );
    expect(kod("src/bilesenler/baslik/YanitAlani.tsx")).toMatch(
      /\{yanit\.yazarAdi \? \(\s*<AdIsaretleri/,
    );
  });
});
