import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  acikGrafik,
  baslikYapisalVerisi,
  dilAlternatifleri,
  jsonLdMetni,
  type YapisalHikaye,
} from "@/lib/seo";

/**
 * SEO DENETIMI (KARARLAR.md 73).
 *
 * Iki tur koruma: (1) yapisal verinin kimlik sizdirmadigi ve sahte etkilesim
 * uretmedigi, (2) acik sayfalarin kanonik/hreflang tasidigi. Ikincisi kaynak
 * okuyor (indeksleme-denetimi ile ayni yontem): eksik `alternates` sayfada
 * hicbir sey bozmuyor, yalnizca arama motoru iki dili ayri sayfa saniyor.
 */

const ETIKET = { anonim: "Anonim", uye: "Üye" };

function hikaye(ek: Partial<YapisalHikaye> = {}): YapisalHikaye {
  return {
    kimlik: "h1",
    tekCumle: "Mülakattan elendim.",
    govde: null,
    olusturmaTarihi: new Date("2026-11-01T10:00:00Z"),
    ornekMi: false,
    resmiMi: false,
    anonimMi: true,
    ...ek,
  };
}

describe("dilAlternatifleri", () => {
  it("Turkce oneksiz kanonik, Ingilizce onekli; x-default Turkce", () => {
    expect(dilAlternatifleri("tr", "/kesfet")).toEqual({
      canonical: "/kesfet",
      languages: { tr: "/kesfet", en: "/en/kesfet", "x-default": "/kesfet" },
    });
    expect(dilAlternatifleri("en", "").canonical).toBe("/en");
    expect(dilAlternatifleri("tr", "").canonical).toBe("/");
  });
});

describe("acikGrafik", () => {
  it("paylasim gorselini tasiyor (sayfa openGraph'i ust gorseli eziyordu)", () => {
    /**
     * 19 Kasim'da canlida olculdu: sayfaya `openGraph` verilince
     * `[locale]/opengraph-image.tsx` gorseli dustu; paylasimlar gorselsiz kaldi.
     */
    expect(acikGrafik("tr", { title: "a", description: "b" }).images).toEqual([
      { url: "/opengraph-image", width: 1200, height: 630, alt: "Aramızda Kalsın" },
    ]);
    expect(acikGrafik("en", { title: "a", description: "b" }).images).toEqual([
      { url: "/en/opengraph-image", width: 1200, height: 630, alt: "Aramızda Kalsın" },
    ]);
  });

  it("baslik sayfasi KENDI gorselini veriyor (genel gorsel onu eziyordu)", () => {
    const kaynak = readFileSync("src/app/[locale]/baslik/[slug]/page.tsx", "utf-8");
    expect(kaynak).toMatch(/gorselYolu: `\/baslik\/\$\{slugYolu\(.*\)\}\/opengraph-image`/);
  });
});

describe("baslik yapisal verisi", () => {
  const temel = { dil: "tr", yol: "/baslik/x--1", baslikMetni: "Mülakat", yazarEtiketleri: ETIKET };

  it("yazar alaninda ad YOK: anonim 'Anonim', adiyla yazan 'Üye'", () => {
    /**
     * Girdi tipi ad/rumuz kabul etmiyor; yine de cikti metninde gercek
     * adlarin gecmedigini dogrudan da denetliyoruz (37.4 arka kapisi).
     */
    const veri = baslikYapisalVerisi({
      ...temel,
      hikayeler: [
        hikaye({ kimlik: "a", anonimMi: true }),
        hikaye({ kimlik: "b", anonimMi: false, olusturmaTarihi: new Date("2026-11-02") }),
      ],
    });
    expect(veri?.author).toEqual({ "@type": "Person", name: "Anonim" });
    expect(veri?.comment[0]?.author).toEqual({ "@type": "Person", name: "Üye" });
    const metin = JSON.stringify(veri);
    for (const yasak of ["yazarAdi", "rumuz", "kullaniciAdi", "yazarKimlik"]) {
      expect(metin).not.toContain(yasak);
    }
  });

  it("ornek ve resmi icerik girmiyor; yalniz onlar varsa veri yok", () => {
    expect(
      baslikYapisalVerisi({
        ...temel,
        hikayeler: [hikaye({ ornekMi: true }), hikaye({ resmiMi: true })],
      }),
    ).toBeNull();

    const veri = baslikYapisalVerisi({
      ...temel,
      hikayeler: [hikaye({ ornekMi: true, tekCumle: "tohum" }), hikaye({ tekCumle: "gercek" })],
    });
    expect(veri?.text).toBe("gercek");
    expect(veri?.comment).toHaveLength(0);
  });

  it("en eski hikaye ana gonderi, digerleri yorum", () => {
    const veri = baslikYapisalVerisi({
      ...temel,
      hikayeler: [
        hikaye({ tekCumle: "yeni", olusturmaTarihi: new Date("2026-11-05") }),
        hikaye({ tekCumle: "eski", olusturmaTarihi: new Date("2026-11-01") }),
      ],
    });
    expect(veri?.text).toBe("eski");
    expect(veri?.comment.map((c) => c.text)).toEqual(["yeni"]);
  });
});

describe("jsonLdMetni", () => {
  it("kullanici metnindeki </script> etiketi kapatamaz", () => {
    const cikti = jsonLdMetni({ text: "</script><script>alert(1)</script>" });
    expect(cikti).not.toContain("</script>");
    expect(JSON.parse(cikti).text).toBe("</script><script>alert(1)</script>");
  });
});

describe("acik sayfalar kanonik + hreflang tasiyor", () => {
  /** indeksleme-denetimi ACIK_YOLLAR + ana sayfa. Yeni acik sayfa buraya da. */
  const ACIK = ["(akis)", "kesfet", "baslik/[slug]", "yasal/[belge]", "hikayemiz"];

  it.each(ACIK)("%s dilAlternatifleri ve acikGrafik kullaniyor", (yol) => {
    const kaynak = readFileSync(`src/app/[locale]/${yol}/page.tsx`, "utf-8");
    expect(kaynak).toContain("dilAlternatifleri(");
    expect(kaynak).toContain("acikGrafik(");
  });

  it("site haritasi /hikayemiz'i ve hreflang'i iceriyor", () => {
    const kaynak = readFileSync("src/app/sitemap.ts", "utf-8");
    expect(kaynak).toContain('"/hikayemiz"');
    expect(kaynak).toContain("haritaDilleri(");
  });

  it("layout kanonik KOYMUYOR (alt sayfalara sizardi)", () => {
    const kaynak = readFileSync("src/app/[locale]/layout.tsx", "utf-8");
    expect(kaynak).toContain("metadataBase");
    expect(kaynak).not.toMatch(/alternates\s*:/);
  });
});
