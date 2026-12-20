import { describe, expect, it } from "vitest";

import { sessizSaatMi, sessizSaatSonu, yerelSaat } from "@/lib/bildirim/zaman";

/**
 * Sessiz saat kapisi — KANCA-DONGUSU.md 6.5, Kapi 4.
 *
 * ⚠️ BU TEST BIR URUN KURALINI KORUYOR, BIR FONKSIYONU DEGIL.
 * Hesap saat dilimi kayarsa gece 03:00'te bildirim gider ve kimse fark etmez:
 * uretimde sunucu UTC, kullanici Istanbul. Testlerin tamami bu farki bilerek
 * zorluyor — UTC'de "gunduz", Istanbul'da "gece" olan anlar seciliyor.
 */

const ISTANBUL = "Europe/Istanbul";

describe("yerelSaat", () => {
  it("sunucunun degil hedef saat diliminin saatini veriyor", () => {
    // 2026-01-15T21:30:00Z -> Istanbul'da (UTC+3) ayni gun 00:30
    const an = new Date("2026-01-15T21:30:00Z");
    expect(yerelSaat(an, ISTANBUL)).toBe(0);
    expect(yerelSaat(an, "UTC")).toBe(21);
  });

  it("gece yarisini 24 degil 0 olarak veriyor", () => {
    // Bazi ICU surumleri `hour12: false` ile "24" donuyor; kod "h23" kullaniyor.
    expect(yerelSaat(new Date("2026-01-15T21:00:00Z"), ISTANBUL)).toBe(0);
  });
});

describe("sessizSaatMi", () => {
  it("23:00 ve sonrasi sessiz", () => {
    // Istanbul 23:30
    expect(sessizSaatMi(new Date("2026-01-15T20:30:00Z"), ISTANBUL)).toBe(true);
  });

  it("gece yarisindan sonrasi da sessiz — pencere gunu asiyor", () => {
    // Istanbul 03:00
    expect(sessizSaatMi(new Date("2026-01-16T00:00:00Z"), ISTANBUL)).toBe(true);
  });

  it("08:00 sessiz degil — pencere kapali araligin ucu", () => {
    // Istanbul 08:00
    expect(sessizSaatMi(new Date("2026-01-16T05:00:00Z"), ISTANBUL)).toBe(false);
  });

  it("07:59 hala sessiz", () => {
    // Istanbul 07:59 — bitis saati 08:00 dahil degil.
    expect(sessizSaatMi(new Date("2026-01-16T04:59:00Z"), ISTANBUL)).toBe(true);
  });

  it("gunduz sessiz degil", () => {
    // Istanbul 14:00
    expect(sessizSaatMi(new Date("2026-01-16T11:00:00Z"), ISTANBUL)).toBe(false);
  });

  it("UTC sunucu saatine gore karar VERMIYOR", () => {
    /**
     * Ayni an: UTC'de 21:30 (sessiz degil), Istanbul'da 00:30 (sessiz).
     * Kod `Date.getHours()` kullansaydi bu test gecmezdi.
     */
    const an = new Date("2026-01-15T21:30:00Z");
    expect(sessizSaatMi(an, ISTANBUL)).toBe(true);
    expect(sessizSaatMi(an, "UTC")).toBe(false);
  });
});

describe("sessizSaatSonu", () => {
  it("aksam 23:30'daki bildirim ERTESI sabah 08:00'e kuruluyor", () => {
    const an = new Date("2026-01-15T20:30:00Z"); // Istanbul 15 Ocak 23:30
    const sonuc = sessizSaatSonu(an, ISTANBUL);

    expect(yerelSaat(sonuc, ISTANBUL)).toBe(8);
    expect(sonuc.getTime()).toBeGreaterThan(an.getTime());
    // 16 Ocak 08:00 Istanbul = 05:00 UTC
    expect(sonuc.toISOString()).toBe("2026-01-16T05:00:00.000Z");
  });

  it("gece 03:00'teki bildirim AYNI sabah 08:00'e kuruluyor", () => {
    const an = new Date("2026-01-16T00:00:00Z"); // Istanbul 16 Ocak 03:00
    const sonuc = sessizSaatSonu(an, ISTANBUL);

    expect(sonuc.toISOString()).toBe("2026-01-16T05:00:00.000Z");
  });

  it("ay sonunda dogru gune atliyor", () => {
    // Istanbul 31 Aralik 23:30 -> 1 Ocak 08:00
    const an = new Date("2026-12-31T20:30:00Z");
    const sonuc = sessizSaatSonu(an, ISTANBUL);

    expect(sonuc.toISOString()).toBe("2027-01-01T05:00:00.000Z");
  });

  it("sonuc her zaman sessiz pencerenin DISINDA", () => {
    /**
     * Regresyon koruması: 24 saat eklemek yaz saati gecisinde 07:00 veya 09:00
     * uretebiliyor. Sonuc yine sessiz saatte kalirsa bildirim asla gitmez.
     */
    const anlar = [
      "2026-01-15T20:30:00Z",
      "2026-01-16T00:00:00Z",
      "2026-03-28T21:30:00Z",
      "2026-10-24T21:30:00Z",
      "2026-12-31T22:00:00Z",
    ];

    for (const ham of anlar) {
      const sonuc = sessizSaatSonu(new Date(ham), ISTANBUL);
      expect(sessizSaatMi(sonuc, ISTANBUL), `${ham} -> ${sonuc.toISOString()}`).toBe(false);
      expect(yerelSaat(sonuc, ISTANBUL), `${ham} -> ${sonuc.toISOString()}`).toBe(8);
    }
  });

  it("yaz saati uygulayan bir dilimde de 08:00 veriyor", () => {
    // Avrupa/Berlin yaz saati uyguluyor; Istanbul uygulamıyor.
    const kisin = sessizSaatSonu(new Date("2026-01-15T22:30:00Z"), "Europe/Berlin");
    const yazin = sessizSaatSonu(new Date("2026-07-15T21:30:00Z"), "Europe/Berlin");

    expect(yerelSaat(kisin, "Europe/Berlin")).toBe(8);
    expect(yerelSaat(yazin, "Europe/Berlin")).toBe(8);
  });
});
