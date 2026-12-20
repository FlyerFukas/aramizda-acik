import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@vercel/speed-insights/next", () => ({ SpeedInsights: () => null }));

import { yolGoster } from "@/bilesenler/yonetim/AramaGorunurlugu";
import { olcumuSuz } from "@/bilesenler/HizOlcumu";
import { donemler, MARKA_DESENI, servisHesabiOku } from "@/lib/arama-konsolu";
import { yasalBelge } from "@/icerik/yasal";

/**
 * OLCUM DENETIMI (KARARLAR.md 73.7-73.8).
 *
 * Gizlilik metni "seni taniyan analitik kodu kullanmiyoruz" diyor. Bu test
 * o sozun kodda da tuttugunu denetliyor: hiz olcumune gercek adres gitmiyor,
 * ziyaretci analitigi (Web Analytics) hic yuklenmiyor, metin kodla celismiyor.
 */

describe("hiz olcumu adres sizdirmiyor (73.8)", () => {
  it("gercek adres yerine sayfa turu gidiyor", () => {
    const sonuc = olcumuSuz({
      type: "vital",
      url: "https://aramizdakalsin.app/u/mert",
      route: "/[locale]/u/[kullaniciAdi]",
    });
    expect(sonuc?.url).toBe("/[locale]/u/[kullaniciAdi]");
    expect(JSON.stringify(sonuc)).not.toContain("mert");
  });

  it("sayfa turu bilinmiyorsa olcum HIC gonderilmiyor", () => {
    expect(
      olcumuSuz({ type: "vital", url: "https://aramizdakalsin.app/sifre-yenile?token=gizli" }),
    ).toBeNull();
  });

  it("ziyaretci analitigi (Web Analytics) hicbir yerde yuklenmiyor", () => {
    const bulunan: string[] = [];
    const gez = (dizin: string) => {
      for (const ad of readdirSync(dizin)) {
        const yol = join(dizin, ad);
        if (statSync(yol).isDirectory()) gez(yol);
        else if (/\.(ts|tsx)$/.test(ad) && readFileSync(yol, "utf-8").includes("@vercel/analytics"))
          bulunan.push(yol);
      }
    };
    gez("src");
    expect(bulunan).toEqual([]);
  });

  it("layout olcumu kendi suzgeciyle bagliyor, ham SpeedInsights ile degil", () => {
    const layout = readFileSync("src/app/[locale]/layout.tsx", "utf-8");
    expect(layout).toContain("<HizOlcumu />");
    expect(layout).not.toContain("@vercel/speed-insights");
  });
});

describe("gizlilik metni kodla celismiyor", () => {
  it.each(["tr", "en"] as const)(
    "%s: hiz olcumu anlatiliyor, 'hic analitik yok' denmiyor",
    (dil) => {
      const metin = JSON.stringify(yasalBelge(dil, "gizlilik"));
      expect(metin).toContain("Speed Insights");
      expect(metin).not.toContain("Üçüncü taraf analitik veya izleme kodu kullanmıyoruz");
      expect(metin).not.toContain("We use no third-party analytics or tracking code");
    },
  );
});

describe("Search Console okuyucu (73.7)", () => {
  const hesap = { client_email: "okur@proje.iam.gserviceaccount.com", private_key: "anahtar" };

  it("anahtar yoksa 'bagli degil' (hata degil)", () => {
    expect(servisHesabiOku("")).toBeNull();
    expect(servisHesabiOku(undefined)).toBeNull();
  });

  it("JSON da base64 JSON da kabul ediliyor", () => {
    expect(servisHesabiOku(JSON.stringify(hesap))).toEqual(hesap);
    expect(servisHesabiOku(Buffer.from(JSON.stringify(hesap)).toString("base64"))).toEqual(hesap);
  });

  it("panele yapistirma hatalari tolere ediliyor (canlida yasandi)", () => {
    const duz = JSON.stringify(hesap);
    expect(servisHesabiOku(`﻿  ${duz}\n`)).toEqual(hesap);
    expect(servisHesabiOku(`'${duz}'`)).toEqual(hesap);
    expect(servisHesabiOku(JSON.stringify(duz))).toEqual(hesap);
    const kacisli = JSON.stringify({ ...hesap, private_key: "a\\nb" });
    expect(servisHesabiOku(kacisli)?.private_key).toBe("a\nb");
  });

  it("cozulemeyen deger icerigi degil bicimi soyluyor", () => {
    expect(() => servisHesabiOku("gizli-deger-123")).toThrow(/JSON degil/);
    try {
      servisHesabiOku("gizli-deger-123");
    } catch (e) {
      expect(String(e)).not.toContain("gizli");
    }
  });

  it("eksik alanli anahtar acikca reddediliyor", () => {
    expect(() => servisHesabiOku(JSON.stringify({ client_email: "x" }))).toThrow();
  });

  it("donem: 28 gun, bitis bugunden 2 gun once, onceki donem bitisik", () => {
    const d = donemler(new Date("2026-11-19T12:00:00Z"));
    expect(d.simdi).toEqual({ startDate: "2026-10-21", endDate: "2026-11-17" });
    expect(d.onceki).toEqual({ startDate: "2026-09-23", endDate: "2026-10-20" });
  });

  it("marka deseni Turkce ve klavyesiz yazilislari yakaliyor", () => {
    const desen = new RegExp(MARKA_DESENI);
    for (const s of ["aramızda kalsın", "aramizda kalsin", "aramizdakalsin", "aramızdakalsın"]) {
      expect(desen.test(s), s).toBe(true);
    }
    expect(desen.test("aramızda")).toBe(false);
  });

  it("sayfa adresi okunur yola ceviriliyor", () => {
    expect(yolGoster("https://aramizdakalsin.app/")).toBe("/");
    expect(yolGoster("https://aramizdakalsin.app/baslik/m%C3%BClakat--1")).toBe(
      "/baslik/mülakat--1",
    );
  });
});
