import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { bendeKaniti, bendeOlmadiKaniti } from "@/lib/kanit";
import { KANIT, OZELLIK } from "@/lib/yapilandirma";

/**
 * "Bende olmadi" — "ben de"nin karsi kutbu (KARARLAR.md 19).
 *
 * Bu ozellik urunun en hassas karari: hikayenin altina bir KARSI sayac
 * koyuyoruz. Guvenli olmasinin tek sebebi ANLAM — iki dugme de birinci tekil
 * sahis beyani, hicbiri yazar hakkinda hukum degil. Buradaki testler o
 * dengeyi tutan sayisal kurallari kilitliyor.
 */

describe("bendeOlmadiKaniti", () => {
  it("esik altindaki sayiyi gizler", () => {
    expect(bendeOlmadiKaniti(KANIT.bendeOlmadiSayimEsigi - 1)).toBeNull();
    expect(bendeOlmadiKaniti(0)).toBeNull();
  });

  it("esige esit ve ustundeki sayiyi gosterir", () => {
    expect(bendeOlmadiKaniti(KANIT.bendeOlmadiSayimEsigi)).toBe(KANIT.bendeOlmadiSayimEsigi);
    expect(bendeOlmadiKaniti(42)).toBe(42);
  });

  /**
   * ⚠️ BU TEST BIR URUN KARARINI KORUYOR, teknik bir ayrinti degil.
   *
   * Iki esik esit olmak ZORUNDA. Karsi kutbu daha yuksek bir esige saklamak,
   * urunun bir tarafi kayirdigini gosterirdi; daha dusuk bir esik ise karsi
   * sayaci "ben de"den once gorunur kilardi. Ikisi de tarafli.
   *
   * Degistirmek gerekiyorsa once KARARLAR.md 19 guncellenmeli.
   */
  it("iki esik SIMETRIK — hicbir taraf kayirilmiyor", () => {
    expect(KANIT.bendeOlmadiSayimEsigi).toBe(KANIT.bendeSayimEsigi);
    expect(bendeOlmadiKaniti(2)).toBe(bendeKaniti(2));
    expect(bendeOlmadiKaniti(5)).toBe(bendeKaniti(5));
  });

  it("geri alma bayragi mevcut — olcum kotu cikarsa kapatilabilsin (19.5)", () => {
    expect(typeof OZELLIK.bendeOlmadiAktif).toBe("boolean");
  });
});

describe("karsi kutup arayuzu", () => {
  const kaynak = readFileSync("src/bilesenler/baslik/IsaretCipi.tsx", "utf8");

  /**
   * Kirmizi bir "bende olmadi" dugmesi, hikayeyi bir IHLAL gibi gosterir.
   * Oysa farkli bir sey yasamis olmak normal. Ayni gerekce 18.5'te yanit
   * oylamasi icin de yazili; kural iki yerde de gecerli.
   */
  it("ceza rengi (destructive) kullanmiyor", () => {
    // Yorumlarda kelime GECIYOR (kuralin gerekcesi orada yazili); aranan sey
    // gercek KULLANIM, yani Tailwind sinifi.
    expect(kaynak).not.toMatch(/\b(?:bg|text|border|ring|from|to)-destructive\b/);
  });

  /**
   * Amber yalnizca "ben de"nin rengi (KARARLAR.md 16.3). Karsi kutbun ayni
   * vurguyu almasi, iki isareti gorsel olarak esitler ve "ben de"nin urunun
   * cekirdek etkilesimi oldugu mesajini silerdi.
   */
  it("amber vurgu yalnizca 'bende' tonunda", () => {
    const notrBolum = kaynak.slice(kaynak.indexOf('ton === "bende"'));
    const notrKanat = notrBolum.slice(notrBolum.indexOf(": ["));
    expect(notrKanat).not.toMatch(/bende-zemin|text-bende\b/);
  });
});

describe("iki sayac birlestirilmiyor", () => {
  const isaretler = readFileSync("src/bilesenler/baslik/HikayeIsaretleri.tsx", "utf8");

  /**
   * ORAN / YUZDE / NET SKOR YASAK (19.2).
   *
   * "9'a 4" ya da "%69" gibi bir gosterim skor olurdu; skor siralama
   * davetidir, siralama da 9.6'nin yasakladigi yarismayi uretir. Iki sayi
   * birbirinden BAGIMSIZ basiliyor ve birbirine hic bakmiyor.
   */
  it("iki sayi birbirine gore hesaplanmiyor", () => {
    // Sayilar yalnizca KENDI esikleriyle karsilastiriliyor.
    expect(isaretler).toMatch(/durum\.bendeHam >= bendeEsik/);
    expect(isaretler).toMatch(/durum\.olmadiHam >= olmadiEsik/);
    // Iki sayac arasinda aritmetik yok.
    expect(isaretler).not.toMatch(/bendeHam\s*[-+/*]\s*.*olmadiHam/);
    expect(isaretler).not.toMatch(/olmadiHam\s*[-+/*]\s*.*bendeHam/);
  });
});

/**
 * KARSI KUTBUN ETIKETI HIKAYENIN YONUNE GORE ANLAM DEGISTIRMEMELI (41.2).
 *
 * ⚠️ NEDEN BOYLE BIR TEST VAR. Ilk etiket "Bende olmadi"ydi. Olumsuz bir
 * hikayenin altinda ("24 yasindayim, hala sevgilim olmadi") o etiket
 * "benim de olmadi" diye okunuyor, yani "Ben de" ile AYNI anlama geliyordu.
 * Gercek bir kullanici yakaladi (27 Eylul). Hikayelerin cogu olumsuz cumle;
 * "olmadi/yok/degil" iceren bir etiket her zaman bu tuzaga duser.
 */
describe("karsi kutbun etiketi", () => {
  const tr = JSON.parse(readFileSync("messages/tr.json", "utf8")).Baslik;

  it('"Ben de" ile karistirilmiyor ve olumsuzluk eki tasimiyor', () => {
    expect(tr.bendeOlmadi).not.toMatch(/^\s*ben\s*de/i);
    expect(tr.bendeOlmadi).not.toMatch(/olmad|yok\b|değil/i);
  });

  it("yazar hakkinda hukum degil, birinci tekil beyan (19.1)", () => {
    expect(tr.bendeOlmadi).not.toMatch(/katılm|yanlış|saçma|abart|inanm/i);
  });
});

/**
 * YANITTA "BEN DE" YOK (41.5).
 *
 * Yanit satirinda "Ben de" ile "Katiliyorum" yan yana ayni seyi soyluyor gibi
 * okunuyordu (prova geri bildirimi). Model: hikaye = deneyim ekseni, yanit =
 * katilim ekseni. Arayuz geri eklenirse ya da sunucu korumasi kalkarsa duser.
 */
describe("yanitta ben de yok", () => {
  it("yanit satiri 'ben de' isaretini cizmiyor", () => {
    const yanit = readFileSync("src/bilesenler/baslik/YanitAlani.tsx", "utf8");
    expect(yanit).not.toMatch(/BenDeDugmesi|bendeDegistir|IsaretCipi/);
  });

  it("sunucu yanita yeni 'ben de' yazmayi reddediyor", () => {
    const eylem = readFileSync("src/lib/eylemler/bende.ts", "utf8");
    expect(eylem).toMatch(
      /if \(isaretliyor\) \{[\s\S]*?hedef\.ust !== null \|\| resmiMi\(hedef\.yazar\)\) return \{ durum: "hata" \}/,
    );
  });
});
