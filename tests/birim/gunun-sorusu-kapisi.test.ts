import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { SORU_ARALIGI_SAAT, SORU_ICIN_HIKAYE_ESIGI, soruKarari } from "@/lib/resmi";

/**
 * "GUNUN SORUSU" ICERIK KAPISI (KARARLAR.md 45.3).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Kapi yokken bot saatle calisiyordu ve icerik
 * gelmeyince akisin tepesi soru doluyordu (30 Eylul: son sorudan beri sifir
 * hikaye, 24 saatte uc soru). Kapinin gevsemesi sessiz bir hatadir: ekranda
 * hata yok, yalnizca akis yine botlasiyor.
 */

const SIMDI = new Date("2026-10-01T13:00:00Z");
const saatOnce = (s: number) => new Date(SIMDI.getTime() - s * 3600_000);

describe("soru karari", () => {
  it("esik 10 hikaye, alt sinir 6 saat", () => {
    expect(SORU_ICIN_HIKAYE_ESIGI).toBe(10);
    expect(SORU_ARALIGI_SAAT).toBe(6);
  });

  it("hic soru yoksa (ilk calisma) yaziyor", () => {
    expect(soruKarari(null, 0, SIMDI)).toEqual({ durum: "yaz" });
  });

  it("icerik gelmediyse saat ne olursa olsun YAZMIYOR", () => {
    for (const saat of [7, 24, 72, 24 * 30]) {
      expect(soruKarari(saatOnce(saat), 0, SIMDI).durum, `${saat} saat`).toBe("icerikBekleniyor");
      expect(soruKarari(saatOnce(saat), 9, SIMDI).durum, `${saat} saat, 9 hikaye`).toBe(
        "icerikBekleniyor",
      );
    }
  });

  it("10 hikaye dustuyse ve 6 saat gectiyse yaziyor", () => {
    expect(soruKarari(saatOnce(7), 10, SIMDI)).toEqual({ durum: "yaz" });
    expect(soruKarari(saatOnce(7), 50, SIMDI)).toEqual({ durum: "yaz" });
  });

  it("icerik dolsa bile 6 saat dolmadan yazmiyor (cift tetiklenen cron)", () => {
    expect(soruKarari(saatOnce(1), 100, SIMDI).durum).toBe("erken");
    expect(soruKarari(saatOnce(5.9), 100, SIMDI).durum).toBe("erken");
  });

  it("bekleme sonucunda kac hikaye eksik oldugu okunabiliyor", () => {
    expect(soruKarari(saatOnce(8), 3, SIMDI)).toEqual({
      durum: "icerikBekleniyor",
      yeniHikaye: 3,
      esik: 10,
    });
  });
});

describe("bot kapiyi kullaniyor", () => {
  const bot = readFileSync("src/lib/gunun-sorusu.ts", "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  it("karar saf fonksiyondan geliyor ve 'yaz' disinda hicbir sey yazilmiyor", () => {
    expect(bot).toMatch(/soruKarari\(/);
    expect(bot).toMatch(/if \(karar\.durum !== "yaz"\) return karar;/);
    // Karar, soru metnini ureten ve yazan satirlardan ONCE.
    expect(bot.indexOf("soruKarari(")).toBeLessThan(bot.indexOf("siradakiSoru("));
    expect(bot.indexOf("soruKarari(")).toBeLessThan(bot.indexOf("db.batch("));
  });

  it("sayim akisin gorunurlugunu kullaniyor: resmi disi, silinmemis, gizlenmemis ana hikaye", () => {
    const sayim = bot.slice(bot.indexOf("let yeniHikaye"), bot.indexOf("soruKarari("));
    expect(sayim).toMatch(/isNull\(gonderi\.ustGonderiKimlik\)/);
    expect(sayim).toMatch(/isNull\(gonderi\.silinmeTarihi\)/);
    expect(sayim).toMatch(/isNull\(gonderi\.gizlenmeTarihi\)/);
    expect(sayim).toMatch(/isNull\(baslik\.silinmeTarihi\)/);
    expect(sayim).toMatch(/ne\(gonderi\.yazarKimlik, RESMI_KULLANICI_KIMLIK\)/);
    expect(sayim).toMatch(/gt\(gonderi\.olusturmaTarihi, son\.tarih\)/);
  });
});

/**
 * 46.9: yazma kapisi yetmez. Kapidan ONCE yazilmis sorular (30 Eylul: uc
 * soru art arda) ve ileride kapinin delinmesi icin akis da kendi kuralini
 * uyguluyor: bir soru, onceki sorudan beri araya esik kadar hikaye girmediyse
 * akista gosterilmiyor.
 */
describe("akista soru araligi", () => {
  const akis = readFileSync("src/lib/sorgular/akis.ts", "utf8");

  it("kosul sorguya bagli ve esigi kullaniyor", () => {
    expect(akis).toMatch(/duyguKosulu,\s*soruAraligiKosulu,/);
    expect(akis).toMatch(/select count\(h\.kimlik\) >= \$\{SORU_ICIN_HIKAYE_ESIGI\}/);
    // Hikaye kartlari icin kosul hep dogru; alt sorgu yalnizca resmi satirda.
    expect(akis).toMatch(
      /case when \$\{gonderi\.yazarKimlik\} <> \$\{RESMI_KULLANICI_KIMLIK\} then true/,
    );
  });
});
