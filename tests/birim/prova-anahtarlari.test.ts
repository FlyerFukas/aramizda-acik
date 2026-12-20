import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it } from "vitest";

import { captchaAcikMi } from "@/lib/auth/prova";

/**
 * CANLI PROVA ANAHTARLARI — varsayilan GUVENLI (KARARLAR.md 40.3).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Bu anahtar bir korumayi KAPATIYOR.
 * Tersine cevrilmis bir kosul (`=== "1"` yerine `!== "1"` gibi) captcha'yi
 * degisken HIC TANIMLI DEGILKEN kapatirdi: yani her yeni ortamda, her yerel
 * kurulumda, sessizce. Hata ekranda gorunmez; kayit calismaya devam eder.
 */

const ESKI = { ...process.env };
afterEach(() => {
  process.env = { ...ESKI };
});

describe("prova anahtarlari", () => {
  it("degisken yoksa captcha ACIK", () => {
    delete process.env.CAPTCHA_KAPALI;
    expect(captchaAcikMi()).toBe(true);
  });

  it("yalnizca tam olarak '1' kapatiyor", () => {
    for (const deger of ["", "0", "true", "evet", " 1"]) {
      process.env.CAPTCHA_KAPALI = deger;
      expect(captchaAcikMi(), `CAPTCHA_KAPALI=${JSON.stringify(deger)}`).toBe(true);
    }
    process.env.CAPTCHA_KAPALI = "1";
    expect(captchaAcikMi()).toBe(false);
  });

  it("captcha eklentisi anahtara bagli ve korudugu uclar degismedi", () => {
    const auth = readFileSync("src/lib/auth/index.ts", "utf8");
    expect(auth).toMatch(/\.\.\.\(captchaAcikMi\(\)\s*\?\s*\[/);
    expect(auth).toContain('endpoints: ["/sign-up/email", "/sign-in/email", "/forget-password"]');
  });

  it("formlarin varsayilani ACIK — prop verilmezse koruma kalkmiyor", () => {
    const kayit = readFileSync("src/bilesenler/kimlik/KayitFormu.tsx", "utf8");
    const giris = readFileSync("src/bilesenler/kimlik/GirisFormu.tsx", "utf8");
    const turnstile = readFileSync("src/bilesenler/kimlik/TurnstileAlani.tsx", "utf8");
    expect(kayit).toMatch(/captchaAcik = true/);
    expect(giris).toMatch(/captchaAcik = true/);
    expect(turnstile).toMatch(/acik = true/);
  });
});
