import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { epostaMaskele } from "@/lib/eposta-maske";

/**
 * YONETIM PANELI (KARARLAR.md 46.6).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Panelin en kolay "iyilestirmesi" bir uyenin
 * yazdiklarini listelemek: tek bir SELECT'e `govde` eklemek. O an anonim
 * hikaye ile yazari ayni ekranda yan yana gelir ve "aramizda kalsin" sozu
 * yoneticide biter. Ikinci risk kapinin kendisi: rol kontrolu dusse panel
 * herkese acilir.
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("yonetim paneli", () => {
  const sorgu = kod("src/lib/sorgular/yonetim.ts");
  const sayfa = kod("src/app/[locale]/yonetim/page.tsx");

  it("icerik secmiyor: govde, tek cumle, baslik metni yok", () => {
    expect(sorgu).not.toMatch(/govde|tek_cumle|tekCumle|baslik\.metin|b\.metin/);
  });

  /**
   * YANIT BEKLEYEN LISTESI (54) hikayeyi gosteriyor; tam da bu yuzden yazari
   * ASLA secmemeli. `yazar_kimlik` WHERE'de var (gercek uye mi, kendi
   * hikayesi mi), secim listesinde ve donus tipinde yok.
   */
  it("yanit bekleyen listesi yazar secmiyor (54)", () => {
    const bekleyen = kod("src/lib/sorgular/yanit-bekleyen.ts");
    const secim = bekleyen.match(/\.select\(\{([\s\S]*?)\}\)\s*\.from/)?.[1] ?? "";
    expect(secim).not.toBe("");
    expect(secim).not.toMatch(/yazar|kullanici|username|anonim|user\.|gorunen|universite/i);
    const tip = bekleyen.match(/export type YanitBekleyenHikaye = \{([\s\S]*?)\};/)?.[1] ?? "";
    expect(tip).not.toBe("");
    expect(tip).not.toMatch(/yazar|kullanici|anonim/i);
  });

  it("universite secmiyor (32.3)", () => {
    expect(sorgu).not.toMatch(/universite/i);
  });

  it("yalnizca admin: oturum ve rol kapisi, arama motoru disinda", () => {
    expect(sayfa).toMatch(/if \(!oturum\?\.user\) redirect/);
    expect(sayfa).toMatch(/if \(oturum!\.user\.role !== "admin"\) redirect/);
    expect(sayfa).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(sayfa).toMatch(/export const dynamic = "force-dynamic"/);
  });

  it("e-posta maskeli, e-postasiz hesap 'yok'", () => {
    expect(epostaMaskele("furkan@gmail.com")).toBe("fu***@gmail.com");
    expect(epostaMaskele("a@b.co")).toBe("a***@b.co");
    expect(epostaMaskele("kullanici-x@kullanici-adi.invalid")).toBeNull();
    expect(epostaMaskele("misafir_1@misafir.invalid")).toBeNull();
  });
});

/**
 * YASAKLA / YASAGI KALDIR (KARARLAR.md 59).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Yasak bir kisiyi platformdan cikariyor;
 * kayitsiz, gerekcesiz ya da yonetici kapisi olmadan yapilabilmesi Katman
 * 4'un (kim, neyi, neden) tam tersi. Yoneticinin yoneticiyi yasaklayabilmesi
 * de panelin kendini kilitlemesi demek.
 */
describe("yasaklama", () => {
  const eylem = kod("src/lib/eylemler/yonetim.ts");
  const fonksiyon = eylem.slice(eylem.indexOf("export async function yasakDurumuDegistir"));
  const sayfa = kod("src/app/[locale]/yonetim/page.tsx");

  it("yalnizca admin, hiz sinirli", () => {
    expect(fonksiyon).toMatch(/oturum\.user\.role !== "admin"\) return \{ durum: "yetkisiz" \}/);
    expect(fonksiyon).toMatch(/sinirKontrol\("moderasyon"/);
  });

  it("kendini, yoneticiyi, ornek/misafir/resmi hesabi yasaklayamiyor", () => {
    expect(fonksiyon).toMatch(/kullaniciKimlik === oturum\.user\.id/);
    expect(fonksiyon).toMatch(/hedef\.rol === "admin"\) return \{ durum: "gecersiz" \}/);
    expect(fonksiyon).toMatch(/startsWith\(ORNEK_ONEKI\)/);
    expect(fonksiyon).toMatch(/startsWith\(MISAFIR_ONEKI\)/);
    expect(fonksiyon).toMatch(/RESMI_KULLANICI_KIMLIK/);
  });

  it("yasaklarken gerekce zorunlu ve her islem kayda geciyor", () => {
    expect(fonksiyon).toMatch(/if \(yasakla && gerekce\.length < GEREKCE_EN_AZ\)/);
    expect(fonksiyon).toMatch(/db\.insert\(moderasyonKaydi\)/);
    expect(fonksiyon).toMatch(/islem: yasakla \? "yasakla" : "yasak_kaldir"/);
    expect(fonksiyon).toMatch(/hedefTur: "kullanici"/);
  });

  it("better-auth uzerinden: yasak oturumlari da kapatiyor", () => {
    expect(fonksiyon).toMatch(/auth\.api\.banUser\(/);
    expect(fonksiyon).toMatch(/auth\.api\.unbanUser\(/);
  });

  it("panelde kendine ve yoneticiye dugme yok", () => {
    expect(sayfa).toMatch(
      /k\.kimlik !== oturum!\.user\.id && k\.rol !== "admin" \? \(\s*<YasakDugmesi/,
    );
  });

  it("yasakli giris genel hata degil, 'hesap askiya alindi' gosteriyor", () => {
    const form = kod("src/bilesenler/kimlik/KayitFormu.tsx");
    expect(form).toMatch(/case "BANNED_USER":\s*return "hesapAskida";/);
  });
});

/**
 * ANA SAYFAYA SABITLEME (KARARLAR.md 62).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Sabitleme akisin sirasina dokunan tek yetki
 * (22.4 ile gerilim). Sinirsiz, kayitsiz ya da herkese acik olursa akis bir
 * "secilmisler vitrini"ne doner; panel listesi yazar gosterirse anonimlik
 * yoneticide biter.
 */
describe("sabitleme", () => {
  const eylem = kod("src/lib/eylemler/yonetim.ts");
  const fonksiyon = eylem.slice(eylem.indexOf("export async function gonderiSabitle"));
  const sorgu = kod("src/lib/sorgular/sabitleme.ts");
  const akis = kod("src/lib/sorgular/akis.ts");

  it("yalnizca admin; sinir ve kayit ayni islemde", () => {
    expect(fonksiyon).toMatch(/oturum\.user\.role !== "admin"\) return \{ durum: "yetkisiz" \}/);
    expect(fonksiyon).toMatch(/dbIslem\.transaction\(/);
    expect(fonksiyon).toMatch(/>= SABIT_EN_COK\) return "sinirDolu"/);
    expect(fonksiyon).toMatch(/\? "sabitle"\s*: "sabit_kaldir"/);
    // 80: en basta en fazla BIR yazi; yenisi gelince onceki ayni islemde iniyor.
    expect(fonksiyon).toMatch(
      /if \(basta\) \{\s*await tx\s*\.update\(gonderi\)\s*\.set\(\{ basaKonmaTarihi: null \}\)/,
    );
    expect(fonksiyon).toMatch(/basaKonmaTarihi: sabitle && basta \? new Date\(\) : null/);
  });

  it("sinir kucuk", async () => {
    const { SABIT_EN_COK } = await import("@/lib/yapilandirma");
    expect(SABIT_EN_COK).toBeLessThanOrEqual(3);
  });

  it("panel listesi yazar secmiyor", () => {
    const secim = sorgu.match(/\.select\(\{([\s\S]*?)\}\)\s*\.from/)?.[1] ?? "";
    expect(secim).not.toBe("");
    expect(secim).not.toMatch(/yazar|kullanici|username|anonim|user\./i);
  });

  it("ana akis sabitlenenleri cikariyor; istemci 'sabit' kapsamini isteyemez", () => {
    expect(akis).toMatch(/kapsam\.tur === "sabit"\s*\?\s*isNotNull\(gonderi\.sabitlenmeTarihi\)/);
    expect(akis).toMatch(/:\s*isNull\(gonderi\.sabitlenmeTarihi\)/);
    const istemci = kod("src/lib/eylemler/akis.tsx");
    expect(istemci).not.toMatch(/tur: "sabit"/);
  });
});
