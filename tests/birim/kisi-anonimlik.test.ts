import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Kisi sayfasi ve takip — ANONIMLIK KILIDI (KARARLAR.md 37.1).
 *
 * ⚠️ BU DOSYANIN KORUDUGU SEY URUNUN SOZU: "aramizda kalsin."
 * Anonim bir hikaye bir kisinin profilinde ya da "takip ettiklerin"
 * akisinda BIR KEZ gorunurse, o hikaye artik bir ada baglidir ve geri
 * alinamaz. Kural sorgunun ICINDE olmali — arayuzde suzmek yetmez, veri
 * istemciye bir kez gittiyse sizmistir.
 *
 * Kurali bozmak tek satir; bu testler o satiri yakaliyor.
 */

/** Yorumlari at: kurallarin GEREKCESI yorumlarda yazili, aranan KOD. */
function kod(yol: string): string {
  return readFileSync(yol, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

describe("akis kapsami — kisi ve takip", () => {
  const akis = kod("src/lib/sorgular/akis.ts");
  const kapsam = akis.slice(
    akis.indexOf("const kapsamKosulu"),
    akis.indexOf(": undefined;", akis.indexOf("const kapsamKosulu")),
  );

  it("kisi kapsami anonim hikayeyi disliyor", () => {
    const kisi = kapsam.slice(kapsam.indexOf('"kisi"'), kapsam.indexOf('"takip"'));
    expect(kisi).toMatch(/eq\(gonderi\.anonimMi, false\)/);
  });

  it("takip kapsami anonim hikayeyi disliyor", () => {
    const takip = kapsam.slice(kapsam.indexOf('"takip"'));
    expect(takip).toMatch(/eq\(gonderi\.anonimMi, false\)/);
  });

  it("kapsam kosulu sorguya gercekten baglanmis", () => {
    expect(akis).toMatch(/engellemeDisi\(kullaniciKimlik, gonderi\.yazarKimlik\),\s*kapsamKosulu,/);
  });
});

describe("kisi sorgulari", () => {
  const kisi = kod("src/lib/sorgular/kisi.ts");

  it("kisinin yanitlari anonim yaniti disliyor", () => {
    const yanit = kisi.slice(
      kisi.indexOf("export async function kisininYanitlari"),
      kisi.indexOf("export type TakipEdilen"),
    );
    expect(yanit).toMatch(/eq\(gonderi\.anonimMi, false\)/);
  });

  /**
   * Sayinin kendisi de bir sizinti: "bu kisinin 3 anonim yazisi var" bilgisi
   * ayni gunlerdeki anonim hikayelerle eslestirilebilir. 9.6 zaten her turlu
   * takipci/gonderi sayisini yasakliyor.
   */
  it("hicbir sey SAYILMIYOR", () => {
    expect(kisi).not.toMatch(/count\(/i);
  });

  it("ust hikayenin metni kisi sayfasina tasinmiyor", () => {
    const yanit = kisi.slice(
      kisi.indexOf("export async function kisininYanitlari"),
      kisi.indexOf("export type TakipEdilen"),
    );
    // Yalnizca yanitin kendi govdesi ve baslik okunuyor. `ustGonderiKimlik`
    // yalnizca "bu bir yanit mi" suzgecinde geciyor; ust gonderiye JOIN yok.
    expect(yanit).not.toMatch(/alias\(|Join\(\s*gonderi|Join\(\s*ust/);
  });
});

describe("sessiz ve gizli takip (37.2)", () => {
  it("takip bildirim uretmiyor", () => {
    const eylem = kod("src/lib/eylemler/kisi-takip.ts");
    expect(eylem).not.toMatch(/bildirimOlustur|bildirim\b/);
  });

  it("kisi sayfasi ve takip sayfasi arama motoruna kapali", () => {
    for (const yol of [
      "src/app/[locale]/u/[kullaniciAdi]/page.tsx",
      "src/app/[locale]/takip/page.tsx",
    ]) {
      expect(readFileSync(yol, "utf8")).toMatch(/robots:\s*\{\s*index:\s*false/);
    }
  });

  it("site haritasinda kisi sayfasi yok", () => {
    const harita = readFileSync("src/app/sitemap.ts", "utf8");
    expect(harita).not.toMatch(/\/u\/|\/takip/);
  });
});

describe("kanonik kullanici adi anonimde sizmiyor (37.5)", () => {
  /**
   * ⚠️ BU PROJENIN EN TEHLIKELI SATIRI OLABILIRDI.
   *
   * Profil baglantisi icin sorgulara `yazarKullaniciAdi` eklendi. `yazarAdi`
   * anonim gonderide null'lanirken bu alan null'lanmasaydi, kullanici adi
   * anonim hikayenin yaninda istemciye gidecekti — ekranda gorunmese bile
   * sayfa yukunde duracakti. Anonimlik tek bir unutulmus ternary'ye bagli.
   */
  for (const yol of [
    "src/lib/sorgular/akis.ts",
    "src/lib/sorgular/baslik.ts",
    "src/lib/sorgular/benzer.ts",
    "src/lib/sorgular/kuyruk.ts",
  ]) {
    it(`${yol}: her esleme anonimde null donuyor`, () => {
      const k = kod(yol);
      const eslemeler = k.match(/yazarKullaniciAdi:\s*s\.[^,\n]*/g) ?? [];
      expect(eslemeler.length, "esleme bulunamadi — sorgu degisti mi?").toBeGreaterThan(0);
      for (const e of eslemeler) {
        expect(e).toMatch(/s\.anonimMi \? null : s\.yazarKullaniciAdi/);
      }
    });
  }
});
