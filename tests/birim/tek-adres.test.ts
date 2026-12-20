import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { routing } from "@/i18n/routing";
import { dilliYol } from "@/i18n/yol";

/**
 * KARARLAR.md 49 (tek adres, Frankfurt) + 50.3 (Turkce oneksiz).
 *
 * Kurallar yerelde `Host` basligiyla ve canlida olculdu. Bu test SINIRLARI
 * kilitliyor: `/api` (cron, auth) hicbir katmanda yonlenmemeli ya da
 * yeniden yazilmamali, sunucu eylemi eski adresten yonlenmemeli, eski
 * baglanti tek adimda yeni adrese varmali.
 */
const ayar = readFileSync("next.config.ts", "utf8");
const kaynaklar = (bolum: string) =>
  [...bolum.matchAll(/source: [`"]([^`"]+)[`"]/g)].map((m) => m[1]);
const yonlendirmeler = ayar.slice(
  ayar.indexOf("async redirects()"),
  ayar.indexOf("async rewrites()"),
);
const yenidenYazmalar = ayar.slice(ayar.indexOf("async rewrites()"));

describe("tek adres (49)", () => {
  it("eski Vercel adresi yeni adrese KALICI yonleniyor", () => {
    expect(ayar).toContain('const ANA_ADRES = "https://aramizdakalsin.app";');
    expect(ayar).toContain('const ESKI_ALAN_ADLARI = ["aramizda-ivory.vercel.app"];');
    expect(yonlendirmeler).toMatch(/permanent: true/);
  });

  it("eski `/tr` baglantisi TEK ADIMDA oneksize; `/tr` genel kuraldan ONCE", () => {
    const k = kaynaklar(yonlendirmeler);
    expect(k.slice(0, 3)).toEqual(["/", "/tr", "/tr/:yol*"]);
    expect(yonlendirmeler).toContain('{ source: "/tr", destination: `${ANA_ADRES}/`, ...kosul }');
  });

  it("acik eski sekmeden gelen sunucu eylemi yonlenmiyor", () => {
    expect(yonlendirmeler).toMatch(
      /missing: \[\{ type: "header" as const, key: "next-action" \}\]/,
    );
  });
});

describe("Turkce oneksiz (50.3)", () => {
  it("routing: as-needed, varsayilan tr, kok her zaman Turkce", () => {
    expect(routing.localePrefix).toBe("as-needed");
    expect(routing.defaultLocale).toBe("tr");
    expect(routing.localeDetection).toBe(false);
  });

  it("proxy yok: dil [locale] parametresinden, oneksiz yol yeniden yazmayla", () => {
    expect(existsSync("src/proxy.ts")).toBe(false);
    expect(existsSync("src/middleware.ts")).toBe(false);
    expect(yenidenYazmalar).toContain('{ source: "/", destination: "/tr" }');
  });

  it("yeniden yazma api, Next ic yollari ve dil oneklerine DOKUNMUYOR", () => {
    const parca = ayar.match(/const SAYFA_PARCASI = "([^"]+)";/)?.[1] ?? "";
    const ilk = new RegExp(`^${parca}$`);
    // Ilk yol parcasi ornekleri: yeniden yazilmamasi gerekenler.
    for (const yasak of ["api", "_next", "_vercel", ...routing.locales]) {
      expect(ilk.test(yasak), yasak).toBe(false);
    }
    for (const sayfa of ["kesfet", "baslik", "u", "giris", "yonetim"]) {
      expect(ilk.test(sayfa), sayfa).toBe(true);
    }
    expect(kaynaklar(yenidenYazmalar)).toEqual([
      "/",
      "/:ilk(${SAYFA_PARCASI})",
      "/:ilk(${SAYFA_PARCASI})/:yol*",
    ]);
  });

  it("eski /tr adresleri oneksize KALICI yonleniyor", () => {
    expect(yonlendirmeler).toContain('{ source: "/tr", destination: "/", permanent: true }');
    expect(yonlendirmeler).toContain(
      '{ source: "/tr/:yol*", destination: "/:yol*", permanent: true }',
    );
  });

  it("dilliYol: Turkce oneksiz, Ingilizce onekli", () => {
    expect(dilliYol("tr", "")).toBe("/");
    expect(dilliYol("tr", "/sifre-yenile")).toBe("/sifre-yenile");
    expect(dilliYol("en", "")).toBe("/en");
    expect(dilliYol("en", "/kesfet")).toBe("/en/kesfet");
  });
});

describe("fonksiyon bolgesi (49)", () => {
  it("Frankfurt: Neon ve Upstash eu-central-1'de; cron'lar yerinde", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(vercel.regions).toEqual(["fra1"]);
    // Uc gunun sorusu dilimi + gunluk IndexNow (73.5).
    expect(vercel.crons).toHaveLength(4);
    expect(vercel.crons.map((c: { path: string }) => c.path)).toContain("/api/indexnow");
  });
});
