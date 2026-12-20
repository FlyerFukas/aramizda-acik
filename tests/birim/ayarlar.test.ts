import { describe, expect, it } from "vitest";

import { sessizSaatMi, sessizSaatSonu, yerelSaat } from "@/lib/bildirim/zaman";
import { SAAT_DILIMLERI } from "@/lib/saat-dilimleri";
import { BILDIRIM } from "@/lib/yapilandirma";

/**
 * Hesap ayarlari — saat dilimi (KARARLAR.md 9.4 · KANCA-DONGUSU.md 6.5).
 *
 * ⚠️ BU TESTLER BIR AYARI DEGIL BIR SEVK MEKANIZMASINI KORUYOR.
 * `saat_dilimi` dogrudan `Intl` ve sessiz saat kapisina giriyor. Gecersiz bir
 * dizge `Intl.DateTimeFormat` icinde FIRLATIR ve `bildirimOlustur` hatayi
 * yutar — yani TUM proaktif bildirim sevki sessizce durur ve hicbir yerde
 * hata gorunmez.
 */

describe("saat dilimi listesi", () => {
  it("⚠️ her deger GECERLI bir IANA dilimi — yoksa bildirim sevki durur", () => {
    for (const dilim of SAAT_DILIMLERI) {
      expect(
        () => new Intl.DateTimeFormat("en-US", { timeZone: dilim }),
        `${dilim} gecersiz — Intl bunu reddediyor`,
      ).not.toThrow();
    }
  });

  it("varsayilan dilim de listede", () => {
    /**
     * Varsayilan listede olmasaydi, ayarlar ekranini acan kullanici kendi
     * mevcut degerini secenekler arasinda goremezdi.
     */
    expect(SAAT_DILIMLERI as readonly string[]).toContain(BILDIRIM.saatDilimi);
  });

  it("liste bos degil ve tekrar icermiyor", () => {
    expect(SAAT_DILIMLERI.length).toBeGreaterThan(0);
    expect(new Set(SAAT_DILIMLERI).size).toBe(SAAT_DILIMLERI.length);
  });
});

describe("sessiz saat kapisi kullanicinin dilimini okuyor", () => {
  /** 2026-09-17T06:00:00Z — Istanbul 09:00, Los Angeles 23:00 (onceki gun). */
  const an = new Date("2026-09-17T06:00:00Z");

  it("⚠️ AYNI AN, farkli dilimde farkli karar", () => {
    /**
     * Bu testin varlik sebebi: `BILDIRIM.saatDilimi` bir donem HERKES ICIN
     * sabitti. Berlin'deki ya da ABD'deki kullaniciya, Istanbul'da gunduz
     * oldugu icin gece 23:00'te bildirim gidiyordu.
     */
    expect(yerelSaat(an, "Europe/Istanbul")).toBe(9);
    expect(yerelSaat(an, "America/Los_Angeles")).toBe(23);

    expect(sessizSaatMi(an, "Europe/Istanbul")).toBe(false);
    expect(sessizSaatMi(an, "America/Los_Angeles")).toBe(true);
  });

  it("dilim belirtilmemisse varsayilana dusuyor", () => {
    /**
     * `kullanici_profil.saat_dilimi` NULL = "soylemedi". `undefined` gecilince
     * `BILDIRIM.saatDilimi` kullanilmali — `undefined`in `Intl`e sizmasi
     * calisma zamaninda firlatirdi.
     */
    expect(sessizSaatMi(an, undefined)).toBe(sessizSaatMi(an, BILDIRIM.saatDilimi));
    expect(yerelSaat(an, undefined)).toBe(yerelSaat(an, BILDIRIM.saatDilimi));
  });

  it("erteleme kullanicinin KENDI sabahina yapiliyor", () => {
    const hedef = sessizSaatSonu(an, "America/Los_Angeles");
    expect(yerelSaat(hedef, "America/Los_Angeles")).toBe(BILDIRIM.sessizBitisSaat);
    expect(hedef.getTime()).toBeGreaterThan(an.getTime());
  });

  it("her listedeki dilim icin erteleme sessiz pencerenin DISINDA", () => {
    /**
     * Regresyon: yaz saati gecisi olan dilimlerde 24 saat eklemek 07:00 ya da
     * 09:00 uretebiliyor. Sonuc yine sessiz saatte kalirsa bildirim ASLA
     * gonderilmez.
     */
    const gece = new Date("2026-03-28T23:30:00Z");
    for (const dilim of SAAT_DILIMLERI) {
      const sonuc = sessizSaatSonu(gece, dilim);
      expect(sessizSaatMi(sonuc, dilim), `${dilim} -> ${sonuc.toISOString()}`).toBe(false);
      expect(yerelSaat(sonuc, dilim), `${dilim}`).toBe(BILDIRIM.sessizBitisSaat);
    }
  });
});
