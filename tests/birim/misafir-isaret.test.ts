import { readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

/**
 * UYELIKSIZ ISARET (KARARLAR.md 46.5).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Uc sey tek satirla bozulur:
 *   1. Imza gevserse biri baskasinin (uyenin bile) kimligiyle isaret birakir.
 *   2. Misafir kimligi YAZMA eylemine sizarsa uyeliksiz hikaye/yanit yazilir;
 *      Furkan'in kurali "yalnizca yanitla uyelik istesin".
 *   3. Tasimada dislama unutulursa ayni hikayede "ben de" ile "tanidik
 *      gelmedi" birlikte durur (19.3).
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

let coz: (deger: string | undefined) => string | null;
let deger: (kimlik: string) => string;

beforeAll(async () => {
  process.env.BETTER_AUTH_SECRET ||= "test-gizli-anahtar-uzun-bir-deger";
  const m = await import("@/lib/auth/misafir-imza");
  coz = m.misafirCereziniCoz;
  deger = m.misafirCerezDegeri;
});

describe("misafir cerezi", () => {
  it("dogru imzali misafir kimligi kabul ediliyor", () => {
    expect(coz(deger("misafir_abc"))).toBe("misafir_abc");
  });

  it("imzasi baska kimlige ait cerez reddediliyor", () => {
    const [, imza] = deger("misafir_abc").split(".");
    expect(coz(`misafir_xyz.${imza}`)).toBeNull();
  });

  it("misafir oneki olmayan kimlik (bir uye) imzali olsa da reddediliyor", () => {
    expect(coz(deger("kullanici_123"))).toBeNull();
    expect(coz(deger("aramizda_resmi"))).toBeNull();
  });

  it("bos, imzasiz ya da bozuk deger reddediliyor", () => {
    for (const d of [undefined, "", "misafir_abc", "misafir_abc.", ".abc", "misafir_abc.yanlis"]) {
      expect(coz(d), JSON.stringify(d)).toBeNull();
    }
  });
});

describe("misafir yalnizca UC isarette", () => {
  it.each([
    "src/lib/eylemler/bende.ts",
    "src/lib/eylemler/bende-olmadi.ts",
    "src/lib/eylemler/yanit-oyu.ts",
  ])("%s misafiri kabul ediyor", (yol) => {
    expect(kod(yol)).toMatch(/const kim = await isaretleyen\(\);/);
  });

  it.each([
    "src/lib/eylemler/gonderi.ts",
    "src/lib/eylemler/yanit.ts",
    "src/lib/eylemler/iyi-geldi.ts",
    "src/lib/eylemler/moderasyon.ts",
    "src/lib/eylemler/kisi-takip.ts",
    "src/lib/eylemler/baslik-takip.ts",
    "src/lib/eylemler/ayarlar.ts",
  ])("%s misafir kimligi KULLANMIYOR (uyelik istiyor)", (yol) => {
    const icerik = kod(yol);
    expect(icerik).not.toMatch(/isaretleyen|misafir/);
    expect(icerik).toMatch(/getSession/);
  });

  it("sayfalar uyelik kararini oturumdan, isaret durumunu okuyandan aliyor", () => {
    const akis = kod("src/app/[locale]/(akis)/page.tsx");
    // Okuyan bir kez cozuluyor; akis da sabitlenenler de (62) onu kullaniyor.
    expect(akis).toMatch(/const okuyan = await okuyanKimlik\(kullaniciKimlik\)/);
    expect(akis).toMatch(/hikayeAkisi\(okuyan, null, undefined, kapsam\)/);
    expect(akis).toMatch(/hikayeAkisi\(okuyan, null, SABIT_EN_COK, \{ tur: "sabit" \}\)/);
    expect(akis).toMatch(/girisVarMi=\{kullaniciKimlik !== null\}/);
    const baslik = kod("src/app/[locale]/baslik/[slug]/page.tsx");
    expect(baslik).toMatch(/girisVarMi=\{izleyen !== null\}/);
  });
});

describe("misafir isaretlerini hesaba tasima", () => {
  const tasi = kod("src/lib/eylemler/misafir.ts");

  it("tek islemde ve sayaclar tablodan yeniden hesaplaniyor", () => {
    expect(tasi).toMatch(/dbIslem\.transaction/);
    expect(tasi).toMatch(/bende_sayisi = \(select count\(\*\)::int from bende/);
    expect(tasi).toMatch(/olumsuz_oy_sayisi = \(select count\(\*\)::int from yanit_oyu/);
  });

  it("ben de / tanidik gelmedi dislamasi korunuyor (19.3)", () => {
    expect(tasi).toMatch(/insert into bende \([\s\S]*?not exists \(select 1 from bende_olmadi o/);
    expect(tasi).toMatch(/insert into bende_olmadi \([\s\S]*?not exists \(select 1 from bende b/);
  });

  it("uye kendi yanitina tasinmis oy almiyor", () => {
    expect(tasi).toMatch(/g\.yazar_kimlik = \$\{uye\}/);
  });

  it("kayit ve giris sonrasi cagriliyor", () => {
    expect(kod("src/bilesenler/kimlik/KayitFormu.tsx")).toMatch(
      /await misafirIsaretleriniTasi\(\)/,
    );
    expect(kod("src/bilesenler/kimlik/GirisFormu.tsx")).toMatch(
      /await misafirIsaretleriniTasi\(\)/,
    );
  });
});
