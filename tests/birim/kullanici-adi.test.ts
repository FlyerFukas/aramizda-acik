import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  ayrilmisAdMi,
  gorunenAdKilidi,
  kullaniciAdiBicimdeMi,
  kullaniciAdiGecerliMi,
  YENI_AD_YOLLARI,
} from "@/lib/auth/kullanici-adi";

/**
 * TAKMA AD KISIYE OZEL (KARARLAR.md 44.2).
 *
 * Benzersizlik veritabaninda (`user.username` UNIQUE, kucuk harfe cevrilmis).
 * Bu testler ona ek uc kilidi koruyor: bicim + ayrilmis adlar, gorunen adin
 * kullanici adindan kopamamasi ve ornek hesaplarin ekrandaki adlarinin
 * gercekten onlara ait olmasi.
 */

describe("kullanici adi dogrulayici", () => {
  it.each(["furkan", "mert.y", "arda_k", "Ece_99", "abc"])("gecerli: %s", (ad) => {
    expect(kullaniciAdiGecerliMi(ad)).toBe(true);
  });

  it.each([
    ["ab", "cok kisa"],
    ["a".repeat(25), "cok uzun"],
    ["ayşe", "Turkce harf: 'ı' ile 'i' gorunuste ayni, iki hesap ayni gorunurdu"],
    ["ali veli", "bosluk"],
    ["ali-veli", "tire"],
  ])("gecersiz bicim: %s (%s)", (ad) => {
    expect(kullaniciAdiGecerliMi(ad)).toBe(false);
  });

  it.each([
    "admin",
    "Admin",
    "moderator",
    "mod",
    "resmi",
    "destek",
    "yonetici",
    "a.d.m.i.n",
    "sys_tem",
  ])("ayrilmis: %s", (ad) => {
    expect(kullaniciAdiGecerliMi(ad)).toBe(false);
  });

  it.each(["aramizda", "aramizda_destek", "Aramizda.Kalsin", "biz.aramizda"])(
    "resmi hesabi taklit edemez: %s",
    (ad) => {
      expect(kullaniciAdiGecerliMi(ad)).toBe(false);
    },
  );
});

describe("gorunen ad kilidi", () => {
  it("ad alanlarina dokunmayan guncelleme aynen geciyor", () => {
    expect(gorunenAdKilidi({ image: "x" })).toBeUndefined();
    expect(gorunenAdKilidi({ emailVerified: true })).toBeUndefined();
  });

  it("kullanici adi olmadan gorunen ad degisikligi REDDEDILIYOR", () => {
    expect(gorunenAdKilidi({ displayUsername: "furkan" })).toBe(false);
    expect(gorunenAdKilidi({ name: "furkan" })).toBe(false);
  });

  it("baska bir gorunen ad kullanici adina geri donuyor", () => {
    expect(
      gorunenAdKilidi({ username: "x_123", displayUsername: "furkan", name: "furkan" }),
    ).toEqual({
      displayUsername: "x_123",
      name: "x_123",
    });
  });

  it("yalnizca buyuk/kucuk harf farki korunuyor", () => {
    expect(gorunenAdKilidi({ username: "furkan", displayUsername: "Furkan" })).toEqual({
      displayUsername: "Furkan",
      name: "Furkan",
    });
  });

  /**
   * better-auth kancanin dondurdugunu asil veriyle BIRLESTIRIYOR; alani
   * cikarmak onu silmez. Kanca `false` (reddet) donmeli ve bu yol baglanmis
   * olmali.
   */
  it("auth kancalari kilide bagli", () => {
    const auth = readFileSync("src/lib/auth/index.ts", "utf8");
    expect(auth).toMatch(/create:\s*\{\s*before:[\s\S]*?gorunenAdKilidi\(/);
    expect(auth).toMatch(/update:\s*\{\s*before:[\s\S]*?gorunenAdKilidi\(/);
    expect(auth).toMatch(/if \(kilitli === false\) return false;/);
  });

  /**
   * KARARLAR.md 50.1 — `admin` hesabi giris yapamiyordu. better-auth
   * `usernameValidator`i `/sign-in/username`de de calistiriyor; dogrulayici
   * yalnizca BICIM olmali, ayrilmis ad kurali yeni ad alinan yollarda.
   */
  it("giris ayrilmis ad kuralini gormuyor; kayit, uygunluk ve ad degisikligi goruyor", () => {
    const auth = readFileSync("src/lib/auth/index.ts", "utf8");
    expect(auth).toMatch(/usernameValidator: kullaniciAdiBicimdeMi,/);
    expect(auth).toMatch(/if \(!YENI_AD_YOLLARI\.includes\(ctx\.path\)\) return;/);
    expect(auth).toMatch(/ayrilmisAdMi\(ad\)[\s\S]*?USERNAME_ERROR_CODES\.INVALID_USERNAME/);
    expect(YENI_AD_YOLLARI).toEqual(["/sign-up/email", "/is-username-available", "/update-user"]);
    expect(YENI_AD_YOLLARI).not.toContain("/sign-in/username");
    expect(kullaniciAdiBicimdeMi("admin")).toBe(true);
    expect(ayrilmisAdMi("admin")).toBe(true);
    expect(ayrilmisAdMi("furkanakduman")).toBe(false);
  });
});

describe("ornek hesaplar", () => {
  /**
   * Ornek hesabin ekranda gorunen adi ("mert.y") onun KULLANICI ADI olmali.
   * Eskiden `tohum_merty`ydi: gercek biri "mert.y"yi alip ayni adla
   * gorunebilirdi.
   */
  it("kullanici adi = gorunen ad", () => {
    const tohum = readFileSync("scripts/tohum.ts", "utf8");
    expect(tohum).toMatch(/username: ad,\s*displayUsername: ad,/);
  });
});
