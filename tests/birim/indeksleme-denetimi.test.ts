import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * INDEKSLEME DENETIMI — yapisal test (C1).
 *
 * ⚠️ BU TEST BIR SAYFA ACMIYOR, KAYNAK KODU OKUYOR.
 *
 * Yazildigi sebep gercek: `/bildirimler` sayfasinin metadata'si HIC
 * tanimlanmamisti, dolayisiyla `noindex` de yoktu. Kime "ben de" dendigi,
 * hangi hikayeye yanit geldigi — hepsi kisiye ozel ve oturum arkasinda, ama
 * arama motoruna karsi acik birakilmisti. `/ayarlar`, `/ben` ve `/moderasyon`
 * kapaliyken burasi unutulmustu.
 *
 * Hatanin bicimi bu projede tanidik: EKSIKLIK hicbir yerde gorunmuyor.
 * Sayfayi acinca bir sey ters degil; yalnizca bir gun Google'da cikiyor.
 */

const DIZIN = "src/app/[locale]";

/**
 * Indekslenmemesi gereken yollar ve gerekceleri.
 *
 * ⚠️ Buradan bir yol CIKARMAK, o sayfanin arama sonuclarinda gorunmesini
 * kabul etmek demektir. Ekleme kolay, cikarma bir KARAR.
 */
const OZEL_YOLLAR = new Map<string, string>([
  ["ben", "Kisinin kendi arsivi — anonim yazdiklari da burada listeleniyor."],
  [
    "u/[kullaniciAdi]",
    "Bir KISIYI toplar: adiyla da olsa birinin basarisizlik hikayelerini " +
      "isminin altinda arama sonucuna cikarmak ongormedigi bir gorunurluk (KARARLAR 37.4).",
  ],
  ["takip", "Kimin kimi takip ettigi — yalnizca takip eden gorur (KARARLAR 37.2)."],
  ["ayarlar", "Hesap ayarlari ve hesap silme."],
  ["bildirimler", "Kime ne geldigi; kisiye ozel."],
  ["moderasyon", "Yetki gerektiriyor; bildirilen icerigi ve gercek adlari gosteriyor."],
  ["yonetim", "Yetki gerektiriyor; uye listesi ve sayilar (46.6)."],
  ["giris", "Kimlik akisi. Ayrica 5.1: urunu 'giris yap' sayfasiyla temsil ettirmeyiz."],
  ["kayit", "Kimlik akisi (5.1)."],
  ["sifre-sifirla", "Kimlik akisi."],
  ["sifre-yenile", "⚠️ URL'de SIFIRLAMA JETONU tasiyor — indekslenirse jeton sizar."],
  ["eposta-dogrula", "Kimlik akisi."],
]);

/** Indekslenmesi GEREKEN yollar — urunun disariya bakan yuzu. */
const ACIK_YOLLAR = new Map<string, string>([
  ["kesfet", "Baslik dizini; organik trafigin giris kapisi (KANCA-DONGUSU 22.6)."],
  ["baslik/[slug]", "Baslik sayfalari organik trafigin ANA kaynagi."],
  ["yasal/[belge]", "Yasal belgeler erisilebilir olmak zorunda (KVKK sunum yukumlulugu)."],
  ["hikayemiz", "Marka hikayesi (71.1): urunun ne oldugunu anlatan sayfa, aranabilir olmali."],
]);

function sayfaKaynagi(yol: string): string {
  return readFileSync(`${DIZIN}/${yol}/page.tsx`, "utf-8");
}

describe("indeksleme denetimi", () => {
  it("ozel sayfalarin HEPSI noindex", () => {
    const acikta: string[] = [];

    for (const [yol, neden] of OZEL_YOLLAR) {
      const kaynak = sayfaKaynagi(yol);
      if (!kaynak.includes("index: false")) acikta.push(`${yol} (${neden})`);
    }

    expect(acikta, `noindex OLMAYAN ozel sayfa(lar): ${acikta.join(" · ")}`).toEqual([]);
  });

  it("herkese acik sayfalar noindex DEGIL", () => {
    /**
     * Ters yon de onemli: yanlislikla `noindex` eklenen bir baslik sayfasi,
     * urunun organik trafigini sessizce keser ve bunu kimse fark etmez.
     */
    const kapali: string[] = [];

    for (const [yol, neden] of ACIK_YOLLAR) {
      const kaynak = sayfaKaynagi(yol);
      if (kaynak.includes("index: false")) kapali.push(`${yol} (${neden})`);
    }

    expect(kapali, `yanlislikla noindex yapilmis sayfa(lar): ${kapali.join(" · ")}`).toEqual([]);
  });

  it("her sayfa ya ozel ya acik listesinde — unutulan yok", () => {
    /**
     * ⚠️ ASIL KORUMA BU. `/bildirimler` iki listeye de girmedigi icin
     * unutulmustu. Yeni bir sayfa eklendiginde bu test duser ve yazan kisi
     * "bu sayfa arama sonucunda gorunmeli mi" sorusunu yanitlamak zorunda
     * kalir.
     */
    function sayfalar(dizin: string, onek = ""): string[] {
      const cikti: string[] = [];
      for (const giris of readdirSync(dizin, { withFileTypes: true })) {
        if (!giris.isDirectory()) continue;
        // Rota gruplari `(akis)` URL'de gorunmuyor; onek eklemeden iceri gir.
        const grupMu = giris.name.startsWith("(") && giris.name.endsWith(")");
        const yeniOnek = grupMu ? onek : onek ? `${onek}/${giris.name}` : giris.name;
        const altYol = `${dizin}/${giris.name}`;
        if (readdirSync(altYol).includes("page.tsx") && yeniOnek) cikti.push(yeniOnek);
        cikti.push(...sayfalar(altYol, yeniOnek));
      }
      return cikti;
    }

    const bilinen = new Set([...OZEL_YOLLAR.keys(), ...ACIK_YOLLAR.keys()]);
    const siniflanmamis = sayfalar(DIZIN).filter((y) => !bilinen.has(y));

    expect(
      siniflanmamis,
      `indeksleme karari verilmemis sayfa(lar): ${siniflanmamis.join(", ")} — ` +
        `tests/birim/indeksleme-denetimi.test.ts icindeki iki listeden birine ekle`,
    ).toEqual([]);
  });

  it("robots.txt ozel yollari disliyor: Turkce oneksiz VE diger diller onekli", async () => {
    const { default: robots } = await import("@/app/robots");
    const kurallar = robots().rules;
    const yasak = (Array.isArray(kurallar) ? kurallar : [kurallar]).flatMap((k) =>
      Array.isArray(k.disallow) ? k.disallow : k.disallow ? [k.disallow] : [],
    );
    // DINAMIK BOLUM -> ONEK. `u/[kullaniciAdi]` robots.txt'te "u/" oneki
    // olarak yaziliyor: robots.txt dinamik parametre bilmez, onek esler.
    // KARARLAR.md 50.3: Turkce oneksiz; yildizli onekli kural "/ben"i
    // yakalamiyor, iki bicim de sart. (Yorum bilerek // ile: yol kalibi
    // yildiz-egik cizgi iceriyor, blok yorumu erken kapatirdi.)
    const desen = (y: string) => y.replace(/\[[^\]]+\].*$/, "");
    const eksik = [...OZEL_YOLLAR.keys()].flatMap((y) =>
      [`/${desen(y)}`, `/*/${desen(y)}`].filter((k) => !yasak.includes(k)),
    );
    expect(eksik, `robots.txt'te disallow edilmeyen ozel yol(lar): ${eksik.join(", ")}`).toEqual(
      [],
    );
  });

  it("site haritasi ozel yollari ICERMIYOR", () => {
    /**
     * Site haritasi "bunlari indeksle" demek. `noindex` bir sayfayi oraya
     * koymak kendi kendiyle celisir.
     */
    const kaynak = readFileSync("src/app/sitemap.ts", "utf-8");
    // Yorum satirlarinda yollar ANILIYOR; yalnizca gercek `dilli("/...")`
    // cagrilarina bakiyoruz.
    const eklenen = [...kaynak.matchAll(/dilli\(\s*[`"]([^`"]*)/g)].map((m) => m[1]);
    const suclular = eklenen.filter((y) =>
      [...OZEL_YOLLAR.keys()].some((ozel) => y?.includes(ozel)),
    );
    expect(suclular, `site haritasinda olmamasi gereken yol(lar): ${suclular.join(", ")}`).toEqual(
      [],
    );
  });
});
