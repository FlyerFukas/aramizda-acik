import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { KESFET_TAZELEME } from "@/lib/yapilandirma";

/**
 * KESFET KENDILIGINDEN TAZELENIR (KARARLAR.md 57).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Furkan "Su an konusulanlar ve Gundem kendi
 * kendine guncellenmiyor" dedi. Iki sessiz geri donus riski:
 *
 * 1. Sira yeniden `son_hareket_tarihi` sutununa baglanirsa silinen, geri
 *    alinan ya da gizlenen icerik basligi tepede birakir; `gonderi_sayisi`
 *    gizleneni dusmez. Liste yine "donmus" gorunur.
 * 2. Tazeleme ucu sayi ya da icerik dondurmeye baslarsa esik alti sayi (11.2)
 *    ve anonimlik kurali arka kapidan delinir.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("su an konusulanlar", () => {
  const akis = kod("src/lib/sorgular/akis.ts");
  const fonksiyon = akis.slice(
    akis.indexOf("export async function gundemBasliklari"),
    akis.indexOf("export type HaftalikKanit"),
  );

  it("sira gorunur icerikten hesaplaniyor, sutundan degil", () => {
    expect(fonksiyon).toMatch(/\.orderBy\(desc\(hareket\)\)/);
    expect(fonksiyon).not.toMatch(/orderBy\(desc\(baslik\.sonHareketTarihi\)\)/);
    expect(fonksiyon).not.toMatch(/gte\(baslik\.gonderiSayisi/);
  });

  it("gorunurluk: silinen ve gizlenen sayilmiyor, gorunmeyen hikayenin yaniti da", () => {
    const hareket = fonksiyon.match(/const sonGorunurHareket = sql`([\s\S]*?)`;/)?.[1] ?? "";
    expect(hareket).toMatch(/g\.silinme_tarihi is null/);
    expect(hareket).toMatch(/g\.gizlenme_tarihi is null/);
    expect(hareket).toMatch(/ust\.silinme_tarihi is null[\s\S]*ust\.gizlenme_tarihi is null/);
    expect(fonksiyon).toMatch(
      /select 1 from \$\{gonderi\} as gorunur[\s\S]*?gorunur\.gizlenme_tarihi is null/,
    );
  });

  it("Dunyadan ne basligi tasiyor ne siraya giriyor (52)", () => {
    expect(fonksiyon.match(/<> \$\{DUNYADAN_KIMLIK\}/g)?.length).toBe(2);
  });
});

describe("hareket surumu ucu", () => {
  const uc = kod("src/app/api/hareket/route.ts");

  it("CDN'de paylasiliyor, tarayicida tutulmuyor", () => {
    expect(uc).toMatch(/max-age=0, s-maxage=\$\{saniye\}/);
    expect(KESFET_TAZELEME.cdnSaniye).toBeGreaterThanOrEqual(15);
  });

  it("yalnizca karma donuyor: sayi, yazar, icerik yok", () => {
    expect(uc).toMatch(/createHash\("sha256"\)/);
    expect(uc).toMatch(/Response\.json\(\s*\{ surum \}/);
    expect(uc).not.toMatch(/yazar_kimlik,|govde|tek_cumle|metin|username/);
  });
});

describe("istemci yoklamasi", () => {
  const bilesen = kod("src/bilesenler/ortak/KendiligindenTazele.tsx");
  const sayfa = kod("src/app/[locale]/kesfet/page.tsx");

  it("Kesfet'te bagli", () => {
    expect(sayfa).toMatch(/<KendiligindenTazele \/>/);
  });

  it("yalnizca sekme gorunurken, surum degisince ve etkilesim durunca tazeliyor", () => {
    expect(bilesen).toMatch(/document\.visibilityState !== "visible"/);
    expect(bilesen).toMatch(/if \(surum === bilinen\) return;/);
    expect(bilesen).toMatch(/router\.refresh\(\)/);
    expect(bilesen).toMatch(/bostaDurSaniye/);
    expect(KESFET_TAZELEME.aralikSaniye).toBeGreaterThanOrEqual(30);
  });

  it("ekranda sayi ya da metin basmiyor", () => {
    expect(bilesen).toMatch(/return null;\s*\}\s*$/);
    expect(bilesen).not.toMatch(/useTranslations|<span|<div|<p/);
  });
});
