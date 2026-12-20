import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * KESFET KANIT CUMLESI — cumle ne diyorsa sayi o (KARARLAR.md 46.1).
 *
 * ⚠️ NEDEN. 30 Eylul'de cumle "Bu hafta 85 kisi 'Ailemin beklentilerini...'
 * yazdi" diyordu: 85 son 7 gundeki TUM hikayelerdi (ornekler dahil), "kisi"
 * degildi ve o basliga yazanlar hic degildi. Sitede 24 hesap vardi. Sahte
 * sosyal kanit (42) tek bir `count(*)` ile geri gelebilir.
 */
const akis = readFileSync("src/lib/sorgular/akis.ts", "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");
const blok = akis.slice(
  akis.indexOf("export async function haftalikKanit"),
  akis.indexOf("export type AkisHikayesi"),
);

describe("haftalik kanit", () => {
  it("sayilan sey FARKLI KISI, hikaye degil", () => {
    expect(blok).toMatch(/count\(distinct \$\{gonderi\.yazarKimlik\}\)/);
    expect(blok).not.toMatch(/count\(\*\)/);
  });

  it("ornek ve resmi hesap sayilmiyor", () => {
    expect(blok).toMatch(/not starts_with\(\$\{gonderi\.yazarKimlik\}, \$\{ORNEK_ONEKI\}\)/);
    expect(blok).toMatch(/ne\(gonderi\.yazarKimlik, RESMI_KULLANICI_KIMLIK\)/);
  });

  it("baslikli cumlede sayi O BASLIGA yazanlar ve esik iki yolda da uygulaniyor", () => {
    expect(blok).toMatch(/return \{ sayi: oneCikan\.sayi, oneCikanBaslik: oneCikan\.metin \}/);
    expect((blok.match(/haftalikKanitGecerliMi\(/g) ?? []).length).toBe(2);
  });
});
