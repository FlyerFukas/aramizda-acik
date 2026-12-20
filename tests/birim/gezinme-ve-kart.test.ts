import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { DUNYADAN_TASLAKLARI, dunyadanGovdesi, kaynakSatiri } from "@/icerik/dunyadan";
import { aktifMi } from "@/lib/gezinme";
import { kaynagiAyir } from "@/lib/ornek";

/**
 * KARARLAR.md 53 — aktif sayfa simgesi (53.1) ve kartlar arasi ayrim (53.2).
 */
const kod = (yol: string) =>
  readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

describe("aktif sayfa (53.1)", () => {
  it("ana sayfa yalnizca kokte; digerleri alt yollarinda da", () => {
    expect(aktifMi("/", "/")).toBe(true);
    expect(aktifMi("/kesfet", "/")).toBe(false);
    expect(aktifMi("/kesfet", "/kesfet")).toBe(true);
    expect(aktifMi("/kesfet/x", "/kesfet")).toBe(true);
    expect(aktifMi("/kesfetler", "/kesfet")).toBe(false);
    expect(aktifMi("/ayarlar", "/ben")).toBe(false);
  });

  it("ust bardaki butun gezinme simgeleri aktiflik biliyor; eski sabit sinif kalmadi", () => {
    const bar = kod("src/bilesenler/UstBar.tsx");
    for (const hedef of ["/", "/kesfet", "/moderasyon", "/yonetim", "/ben", "/ayarlar"]) {
      expect(bar).toContain(`<GezinmeBaglantisi href="${hedef}"`);
    }
    expect(bar).not.toMatch(/className=\{simge\}/);
    expect(bar).toMatch(/<KapsulBaglanti\s+href="\/giris"/);
    expect(bar).toMatch(/<KapsulBaglanti\s+href="\/kayit"/);
  });

  it("aktif baglanti ekran okuyucuya da soyleniyor; zil de ayni kurala uyuyor", () => {
    expect(kod("src/bilesenler/GezinmeBaglantisi.tsx")).toMatch(
      /aria-current=\{aktif \? "page" : undefined\}/,
    );
    const zil = kod("src/bilesenler/bildirim/BildirimRozeti.tsx");
    expect(zil).toMatch(/aria-current=\{bildirimSayfasinda \? "page" : undefined\}/);
    expect(zil).toMatch(/SIMGE_AKTIF/);
  });
});

describe("kart (53.2)", () => {
  const kart = kod("src/bilesenler/baslik/HikayeKarti.tsx");

  it("kartlar arasi daha genis bosluk ve tam renkli ayirici", () => {
    expect(kart).toMatch(
      /border-border scroll-mt-20 border-b py-7 first:pt-0 last:border-b-0 sm:py-8/,
    );
    expect(kart).not.toMatch(/border-border\/60 scroll-mt-20/);
  });

  it("govde satir ve paragraf bosluklarini koruyor", () => {
    expect(kart).toMatch(/whitespace-pre-line/);
  });

  it("kaynak satiri yalnizca Dunyadan hikayesinde ayriliyor", () => {
    expect(kart).toMatch(/hikaye\.dunyadanMi && hamGovde \? kaynagiAyir\(hamGovde\)/);
  });

  it("kaynagiAyir yayinlanan her govdeyi geri ayiriyor (bicim icerikle bagli)", () => {
    for (const t of DUNYADAN_TASLAKLARI) {
      expect(kaynagiAyir(dunyadanGovdesi(t))).toEqual({
        govde: t.govde,
        kaynak: kaynakSatiri(t.topluluk),
      });
    }
  });

  it("kaynak satiri olmayan metne dokunmuyor", () => {
    const metin = "Bir paragraf.\n\nIkinci paragraf.";
    expect(kaynagiAyir(metin)).toEqual({ govde: metin, kaynak: null });
  });
});
