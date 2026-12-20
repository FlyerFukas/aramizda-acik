import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ornekMi } from "@/lib/ornek";

/**
 * ORNEK ICERIK ETIKETI (KARARLAR.md 42).
 *
 * ⚠️ NEDEN: yeni bir sorgu yazan kisi `ornekMi`yi unutursa tohum icerigi o
 * yuzeyde etiketsiz, yani GERCEK gibi gorunur (7.2 sahte sosyal kanit).
 * Hata ekranda gorunmez; bu test yakaliyor.
 */
describe("ornek etiketi", () => {
  it("yalnizca tohum hesaplari ornek", () => {
    expect(ornekMi("tohum_k3")).toBe(true);
    expect(ornekMi("abc123")).toBe(false);
    expect(ornekMi(null)).toBe(false);
  });

  for (const yol of [
    "src/lib/sorgular/akis.ts",
    "src/lib/sorgular/baslik.ts",
    "src/lib/sorgular/benzer.ts",
    "src/lib/sorgular/kuyruk.ts",
  ]) {
    it(`${yol}: her benimMi eslemesinin yaninda ornekMi var`, () => {
      const kod = readFileSync(yol, "utf8");
      // Tip tanimlari (`benimMi: boolean`) sayilmiyor, yalnizca eslemeler.
      const benimMi = (kod.match(/\bbenimMi: (?!boolean)/g) ?? []).length;
      const ornek = (kod.match(/\bornekMi: ornekMi\(/g) ?? []).length;
      expect(benimMi).toBeGreaterThan(0);
      expect(ornek).toBe(benimMi);
    });
  }

  it("kart ve yanit satiri etiketi ciziyor", () => {
    expect(readFileSync("src/bilesenler/baslik/HikayeKarti.tsx", "utf8")).toMatch(
      /hikaye\.ornekMi \?/,
    );
    expect(readFileSync("src/bilesenler/baslik/YanitAlani.tsx", "utf8")).toMatch(
      /yanit\.ornekMi \?/,
    );
  });
});

/**
 * RESMI "GUNUN SORUSU" (KARARLAR.md 42.2).
 *
 * Bir soru hikaye degil: kanit sayisina, yanit kuyruguna ve benzer
 * hikayelere girmez; "ben de" almaz. Kural unutulursa soru akista kanit gibi
 * sayilir ya da "Sen buradayken"de yanit bekleyen bir hikaye gibi durur.
 */
describe("resmi gunun sorusu", () => {
  for (const yol of [
    "src/lib/sorgular/akis.ts",
    "src/lib/sorgular/baslik.ts",
    "src/lib/sorgular/benzer.ts",
    "src/lib/sorgular/kuyruk.ts",
  ]) {
    it(`${yol}: hikaye eslemesinde resmiMi var`, () => {
      expect(readFileSync(yol, "utf8")).toMatch(/resmiMi: resmiMi\(s\.yazarKimlik\)/);
    });
  }

  it("kuyruk ve benzerler resmi yazari disarida birakiyor", () => {
    for (const yol of ["src/lib/sorgular/kuyruk.ts", "src/lib/sorgular/benzer.ts"]) {
      expect(readFileSync(yol, "utf8")).toMatch(
        /ne\(gonderi\.yazarKimlik, RESMI_KULLANICI_KIMLIK\)/,
      );
    }
  });

  /**
   * 45.4: resmi soru HikayeKarti'nin BASINDA kendi kartina ayriliyor. Kilit
   * iki yerde: (1) ayrilma dali isaretlerden once, (2) soru kartinda isaret
   * ve bildir menusu hic yok, "resmi" etiketi var.
   */
  it("kartta resmi soruya isaret dugmesi yok", () => {
    const hikaye = readFileSync("src/bilesenler/baslik/HikayeKarti.tsx", "utf8");
    const dal = hikaye.indexOf("if (hikaye.resmiMi) {");
    expect(dal, "resmi soru ayri karta ayrilmiyor").toBeGreaterThan(-1);
    expect(dal).toBeLessThan(hikaye.indexOf("<HikayeIsaretleri"));
    expect(hikaye.slice(dal, dal + 300)).toMatch(/return \(\s*<GununSorusuKarti/);

    const soru = readFileSync("src/bilesenler/baslik/GununSorusuKarti.tsx", "utf8");
    expect(soru).not.toMatch(/HikayeIsaretleri|GonderiMenusu|BenDe/);
    expect(soru).toMatch(/<OrnekEtiketi etiket=\{t\("resmi"\)\}/);
  });

  it("cron ucu gizli anahtarsiz calismiyor", () => {
    const uc = readFileSync("src/app/api/gunun-sorusu/route.ts", "utf8");
    expect(uc).toMatch(/if \(!gizli\) return/);
    expect(uc).toMatch(/Bearer \$\{gizli\}/);
  });
});
