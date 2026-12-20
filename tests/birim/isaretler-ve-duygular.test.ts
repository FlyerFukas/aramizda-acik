import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { OZEL_ISARETLER, ozelIsaret } from "@/lib/ozel-isaretler";
import { VIP_ESIGI } from "@/lib/yapilandirma";

/**
 * KARARLAR.md 47.2 · 47.3 · 47.4.
 *
 * VIP, 9.6 ile bilerek gerilen bir ozellik; kilitler o gerilimin SINIRLARI:
 * anonim yazilar sayilmiyor (ifsa), ornek hesap odul almiyor (uydurma),
 * sayi disari cikmiyor (siralama). Coklu duyguda ise eski taslak ve eski
 * istemci kirilmamali.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("kisiye ozel isaret (47.2)", () => {
  it("ornekhesap'e dalga; buyuk/kucuk harf fark etmez; baskasina yok", () => {
    expect(OZEL_ISARETLER.ornekhesap?.emoji).toBe("🌊");
    expect(ozelIsaret("OrnekHesap")?.emoji).toBe("🌊");
    expect(ozelIsaret("furkanakduman")).toBeNull();
    expect(ozelIsaret(null)).toBeNull();
  });
});

describe("VIP (47.3)", () => {
  const vip = kod("src/lib/sorgular/vip.ts");

  it("esik 10", () => {
    expect(VIP_ESIGI).toBe(10);
  });

  it("yalnizca ADIYLA yazilanlar ve BASKASININ hikayesine yanitlar sayiliyor", () => {
    expect(vip).toMatch(/y\.anonim_mi = false/);
    expect(vip).toMatch(/h\.anonim_mi = false/);
    expect(vip).toMatch(/u\.yazar_kimlik <> y\.yazar_kimlik/);
    expect(vip).toMatch(/y\.gizlenme_tarihi is null/);
  });

  it("ornek ve resmi hesap VIP olamaz", () => {
    expect(vip).toMatch(/not starts_with\(\$\{kimlik\}, \$\{ORNEK_ONEKI\}\)/);
    expect(vip).toMatch(/\$\{kimlik\} <> \$\{RESMI_KULLANICI_KIMLIK\}/);
  });

  it.each([
    ["src/lib/sorgular/akis.ts", 1],
    ["src/lib/sorgular/baslik.ts", 2],
    ["src/lib/sorgular/benzer.ts", 1],
    ["src/lib/sorgular/kuyruk.ts", 1],
  ])("%s: anonim gonderide VIP istemciye gitmiyor", (yol, adet) => {
    const icerik = kod(yol);
    expect((icerik.match(/yazarVip: yazarVipSutunu/g) ?? []).length).toBe(adet);
    expect(
      (icerik.match(/yazarVip: s\.anonimMi \? false : Boolean\(s\.yazarVip\)/g) ?? []).length,
    ).toBe(adet);
  });

  it("altin, 'ben de' amberi degil", () => {
    const bilesen = kod("src/bilesenler/ortak/AdIsaretleri.tsx");
    expect(bilesen).toMatch(/yellow-/);
    expect(bilesen).not.toMatch(/amber|bende/);
  });
});

describe("coklu duygu (47.4)", () => {
  it("en fazla uc; eylem ek duygulari ikiyle sinirliyor ve tekrari atiyor", () => {
    const durum = kod("src/lib/durum/kompozor.ts");
    expect(durum).toMatch(/export const EN_FAZLA_DUYGU = 3;/);
    const eylem = kod("src/lib/eylemler/gonderi.ts");
    expect(eylem).toMatch(/ekDuygular: z\.array\(z\.enum\(DUYGULAR\)\)\.max\(2\)\.optional\(\)/);
    expect(eylem).toMatch(/\.filter\(\(d\) => d !== veri\.duygu\)/);
  });

  it("eski taslak (tek duygu) kaybolmadan tasiniyor", () => {
    const durum = kod("src/lib/durum/kompozor.ts");
    expect(durum).toMatch(/version: 2,/);
    expect(durum).toMatch(/duygular: duygu \? \[duygu\] : \[\]/);
    // 67: rumuz/kunye eklenince eski taslak bos degerlerle tamamlaniyor.
    expect(durum).toMatch(/surum < 2 && eski\?\.taslak/);
  });

  it("suzgec ek duygulara da bakiyor", () => {
    expect(kod("src/lib/sorgular/akis.ts")).toMatch(
      /\$\{kapsam\.duygu\}::duygu_etiketi = any\(\$\{gonderi\.ekDuygular\}\)/,
    );
  });
});

describe("arama seridi (47.1)", () => {
  const arama = kod("src/lib/sorgular/arama.ts");

  it("kisi aramasinda yalnizca ADIYLA yazmis olanlar; misafir ve resmi yok", () => {
    expect(arama).toMatch(/g\.anonim_mi = false/);
    expect(arama).toMatch(/not starts_with\(\$\{user\.id\}, \$\{MISAFIR_ONEKI\}\)/);
    expect(arama).toMatch(/ne\(user\.id, RESMI_KULLANICI_KIMLIK\)/);
  });

  it("yazi sonucunda yazar secilmiyor; engelleme iki aramada da var", () => {
    const yazi = arama.slice(arama.indexOf("export async function yaziAra"));
    expect(yazi).not.toMatch(/yazarAdi|displayUsername|username/);
    expect((arama.match(/engellemeDisi\(izleyenKimlik/g) ?? []).length).toBe(2);
  });

  it("joker karakterler kaciriliyor (ilike'ta % ve _ joker)", () => {
    expect(arama).toContain(String.raw`terim.replace(/[\\%_]/g`);
  });

  it("en cok yazan kullanici listesi YOK (9.6): bos seritte gundem basliklari", () => {
    const serit = kod("src/bilesenler/akis/AkisAramasi.tsx");
    expect(serit).toMatch(/gundemGoster/);
    expect(serit).not.toMatch(/enCok|enAktif|siralama/i);
  });
});
