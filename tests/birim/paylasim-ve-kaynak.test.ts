import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * KARARLAR.md 51.4 (story karti METINSIZ) · 51.7 (kaynak sayaci kisisiz).
 * Modullerin ikisi de sunucuya ozel; kaynak metnine bakiliyor.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("story karti (51.4)", () => {
  const kart = kod("src/app/[locale]/baslik/[slug]/hikaye-karti/route.tsx");

  it("hikaye metni ve yazar karta girmiyor; yalnizca baslik + esikli sayi", () => {
    expect(kart).not.toMatch(/govde|tekCumle|hikayeler|yazar|kullaniciAdi/);
    expect(kart).toMatch(/veri\.metin/);
    expect(kart).toMatch(/veri\.yasayanSayisi != null \?/);
    expect(kart).toMatch(/width: 1080, height: 1920/);
  });
});

describe("kaynak sayaci (51.7)", () => {
  const kaynak = kod("src/lib/kaynak.ts");

  it("yalnizca izinli liste; kisiye dair hicbir sey yazilmiyor", () => {
    expect(kaynak).toMatch(
      /export const KAYNAKLAR = \["sticker", "afis1", "afis2", "afis3", "ig"\] as const;/,
    );
    expect(kaynak).toMatch(
      /if \(!kaynakGecerliMi\(deger\) \|\| !sayilacakIstekMi\(basliklar\)\) return;/,
    );
    expect(kaynak).not.toMatch(/cookies\(|getSession|x-forwarded-for|\bip\b/i);
  });

  it("ana sayfa yanittan SONRA sayiyor", () => {
    expect(kod("src/app/[locale]/(akis)/page.tsx")).toMatch(
      /after\(\(\) => kaynakSay\(hamKaynak, basliklar\)\)/,
    );
  });

  /** Tek acilis iki kez sayiliyordu: belge + RSC istegi (2 Ekim). */
  it("yalnizca belge istegi sayiliyor; RSC ve on yukleme sayilmiyor", () => {
    expect(kaynak).toMatch(/basliklar\.get\("sec-fetch-dest"\) === "document"/);
    expect(kaynak).toMatch(/!basliklar\.has\("rsc"\)/);
    expect(kaynak).toMatch(/!basliklar\.has\("sec-purpose"\)/);
  });
});
