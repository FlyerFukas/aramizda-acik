import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * HIZ SINIRI DENETIMI — yapisal test.
 *
 * ⚠️ BU TEST BIR FONKSIYONU CALISTIRMIYOR, KAYNAK KODU OKUYOR.
 * Sebep: bu projenin en sik tuzagi "sessizce calismayan ozellik"
 * (DURUM.md 18, 22, 23, 41). Yeni bir yazma eylemi eklenip hiz siniri
 * unutulursa hicbir test duşmez, hicbir hata cikmaz — yalnizca uygulama
 * kotuye kullanima acik olur.
 *
 * Denetim `src/lib/eylemler/` altindaki TUM Server Action dosyalarini
 * tariyor: her disa acik `export async function` ya `sinirKontrol` cagirmali
 * ya da MUAF listesinde gerekcesiyle yer almali.
 */

const DIZIN = "src/lib/eylemler";

/**
 * Eylemlerin disinda yasayan ama denetimin GUVENDIGI yardimcilar.
 *
 * Meta-test bunlarin govdesini de okuyor; yoksa "bu yardimci oturumu
 * okuyor" iddiasi dogrulanamayan bir sozden ibaret kalirdi.
 */
const DIS_YARDIMCI_DOSYALARI = ["src/lib/hiz-siniri-anahtar.ts", "src/lib/auth/misafir.ts"];

/**
 * KORUMA YARDIMCILARI — kontrolu eylemin yerine yapan fonksiyonlar.
 *
 * ⚠️ HER YARDIMCI NEYI GARANTI ETTIGINI AYRI AYRI SOYLUYOR.
 *
 * Once tek bir liste vardi ve "bu ada sahip her yardimci UCUNU DE yapar"
 * demek anlamina geliyordu. `sinirAnahtari` eklenince bu yalan oldu: o
 * fonksiyon oturumu OKUYOR ama kimseyi reddetmiyor ve hiz sinirini kendisi
 * uygulamiyor — yalnizca sayacin anahtarini uretiyor. Tek listede kalsaydi,
 * onu cagiran bir eylem hiz siniri kontrolunden de MUAF sayilirdi.
 *
 * Buraya bir ad eklemek bir GUVEN beyani; asagidaki meta-test o beyani
 * kaynak kodla karsilastiriyor.
 */
const KORUMA_YARDIMCILARI: Record<string, { oturum: boolean; sinir: boolean }> = {
  /** Oturumu okur, rolu dogrular, hiz sinirini uygular — ucu birden. */
  "moderatorKapisi(": { oturum: true, sinir: true },
  /**
   * Oturumu okur VE hiz sinirini uygular — ama bir YETKI kapisi degil:
   * oturumsuzu reddetmiyor, paylasimli (IP) kovaya yonlendiriyor.
   * Oturum gerektiren bir eylem `getSession`i kendisi cagirip kendisi
   * reddetmek zorunda.
   */
  "okumaSiniriTamamMi(": { oturum: true, sinir: true },
  /**
   * KIMLIK COZER (KARARLAR.md 46.5): oturumu okur, yoksa imzali misafir
   * cerezine duser. ⚠️ BILEREK kimseyi reddetmiyor: yalnizca uc isaret
   * eyleminde (ben de, tanidik gelmedi, yanit oyu) kullaniliyor ve o
   * eylemler uyeliksiz calissin diye. Hiz sinirini yalnizca YENI misafir
   * icin (IP basina) uyguluyor; eylemlerin kendi `sinirKontrol`u ayrica sart.
   */
  "isaretleyen(": { oturum: true, sinir: false },
};

function yardimciSagliyor(govde: string, ozellik: "oturum" | "sinir"): boolean {
  return Object.entries(KORUMA_YARDIMCILARI).some(
    ([ad, verdikleri]) => verdikleri[ozellik] && govde.includes(ad),
  );
}

/**
 * Bilerek sinirsiz birakilanlar — her biri gerekcesiyle.
 * Buraya ekleme yapmak bir KARAR; gerekce kodda da yazili olmali.
 */
const MUAF = new Map<string, string>([
  [
    "hesabiSil",
    "KVKK m.11 / GDPR m.17 SILME HAKKI. Sinir per-kullanici oldugu icin toplu " +
      "saldiriyi zaten engellemiyor; buna karsilik gecici bir hatadan sonra " +
      "tekrar denemeyi engelleyip YASAL BIR HAKKI bloke edebilir. Gercek kapi " +
      "kullanici adini yazdirma zorunlulugu — refleksle gecilemez.",
  ],
  [
    "gonderiGeriAl",
    "Yalnizca kendi icerigini, yalnizca 10 dk pencerede siliyor. Uretim tarafi " +
      "zaten sinirli. Sinir koymak pismanlik sigortasini (5.5) panik aninda kirar.",
  ],
]);

/**
 * ⚠️ `.tsx` DE TARANIYOR — 18 Eylul'de eklendi.
 *
 * Filtre once yalnizca `.ts` idi. `src/lib/eylemler/akis.tsx` kartlari
 * sunucuda render ettigi icin `.tsx` uzantiliydi ve DENETIMDEN GORUNMEDEN
 * geciyordu: sinirsiz, oturumsuz, sayfali bir veritabani ucu. Test yesildi,
 * kapi acikti. Uzanti bir guvenlik siniri degildir.
 */
function eylemDosyalari(): string[] {
  return readdirSync(DIZIN).filter((d) => d.endsWith(".ts") || d.endsWith(".tsx"));
}

/** Fonksiyon govdesini kaba ama yeterli bicimde ayikliyor. */
function govdeler(kaynak: string): Array<{ ad: string; govde: string }> {
  const bulunan: Array<{ ad: string; govde: string }> = [];
  const desen = /export async function (\w+)\s*\(/g;
  let eslesme: RegExpExecArray | null;
  const konumlar: Array<{ ad: string; bas: number }> = [];

  while ((eslesme = desen.exec(kaynak)) !== null) {
    konumlar.push({ ad: eslesme[1]!, bas: eslesme.index });
  }

  for (const [i, k] of konumlar.entries()) {
    const son = konumlar[i + 1]?.bas ?? kaynak.length;
    bulunan.push({ ad: k.ad, govde: kaynak.slice(k.bas, son) });
  }
  return bulunan;
}

describe("hiz siniri denetimi", () => {
  const dosyalar = eylemDosyalari();

  it("eylem dosyalari bulundu", () => {
    expect(dosyalar.length).toBeGreaterThan(0);
  });

  for (const dosya of dosyalar) {
    const kaynak = readFileSync(`${DIZIN}/${dosya}`, "utf-8");

    it(`${dosya}: her yazma eylemi hiz siniri kontrol ediyor`, () => {
      const eksikler = govdeler(kaynak)
        .filter((f) => !MUAF.has(f.ad))
        .filter((f) => !f.govde.includes("sinirKontrol(") && !yardimciSagliyor(f.govde, "sinir"))
        .map((f) => f.ad);

      expect(eksikler, `sinirKontrol cagirmayan eylem(ler): ${eksikler.join(", ")}`).toEqual([]);
    });

    it(`${dosya}: her eylem oturum kontrol ediyor`, () => {
      /**
       * ⚠️ Server Action'lar arayuzden gecmeden dogrudan POST ile
       * cagrilabiliyor. Oturum kontrolu istemcide degil BURADA yapilmak
       * zorunda (DURUM.md 40: "use server" dosyasindaki her export public
       * bir POST ucudur).
       */
      const eksikler = govdeler(kaynak)
        .filter((f) => !f.govde.includes("getSession") && !yardimciSagliyor(f.govde, "oturum"))
        .map((f) => f.ad);

      expect(eksikler, `oturum kontrol etmeyen eylem(ler): ${eksikler.join(", ")}`).toEqual([]);
    });
  }

  it("koruma yardimcilari hala soz verdiklerini yapiyor", () => {
    /**
     * ⚠️ Yardimci tablosu bir GUVEN beyani. Bir yardimci gun gelip
     * kontrollerden birini kaybederse, onu cagiran TUM eylemler sessizce
     * korumasiz kalirdi ve hicbir test dusmezdi — bu test tam o bosluk icin.
     */
    const kaynak = [
      ...eylemDosyalari().map((d) => readFileSync(`${DIZIN}/${d}`, "utf-8")),
      ...DIS_YARDIMCI_DOSYALARI.map((d) => readFileSync(d, "utf-8")),
    ].join("\n");

    for (const [yardimci, verdikleri] of Object.entries(KORUMA_YARDIMCILARI)) {
      const ad = yardimci.replace("(", "");
      const bas = kaynak.indexOf(`async function ${ad}`);
      expect(bas, `${ad} bulunamadi`).toBeGreaterThan(-1);
      // Govde: tanimdan sonraki ilk sutun-0 kapanis parantezine kadar.
      const kalan = kaynak.slice(bas);
      const govde = kalan.slice(0, kalan.indexOf("\n}") + 2);
      expect(govde, `${ad} govdesi ayiklanamadi`).not.toBe("");

      if (verdikleri.oturum) {
        expect(govde, `${ad} oturum okumuyor`).toContain("getSession");
      }
      if (verdikleri.sinir) {
        expect(govde, `${ad} hiz siniri uygulamiyor`).toContain("sinirKontrol(");
      }
    }
  });

  it("her eylem dosyasi taraniyor — uzantiya gore atlanan yok", () => {
    /**
     * Filtre bir zamanlar yalnizca `.ts` idi ve `akis.tsx` denetimden
     * gorunmeden gecmisti. Bu test dizindeki her dosyanin tarandigini
     * garanti ediyor.
     */
    const atlanan = readdirSync(DIZIN).filter((d) => !new Set(eylemDosyalari()).has(d));
    expect(atlanan, `taranmayan dosya(lar): ${atlanan.join(", ")}`).toEqual([]);
  });

  it("muaf listesindeki her eylem hala var", () => {
    const tumKaynak = eylemDosyalari()
      .map((d) => readFileSync(`${DIZIN}/${d}`, "utf-8"))
      .join("\n");
    for (const ad of MUAF.keys()) {
      expect(tumKaynak, `muaf listesinde olan ${ad} artik yok — liste guncellensin`).toContain(
        `export async function ${ad}`,
      );
    }
  });
});
