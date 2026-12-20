import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * YAZMA STRATEJISI DENETIMI — yapisal test.
 *
 * ⚠️ BU TEST BIR FONKSIYONU CALISTIRMIYOR, KAYNAK KODU OKUYOR.
 *
 * `KARARLAR.md` §20 uc strateji tanimliyor:
 *
 *   okuma / TEK yazma              -> `db`
 *   birkac yazma, aralarinda KARAR YOK -> `db.batch([...])`
 *   OKU -> KARAR VER -> YAZ        -> `dbIslem.transaction()`
 *
 * Yanlis strateji secmenin bedeli SESSIZ: dizi yarida kalir, sayaclar
 * gercekle ayrisir, kimse bir hata gormez. 19 Eylul'de yazma dizileri
 * tarandiginda `HANDOFF §8`'in listelemedigi IKI eylem daha bulundu
 * (`gonderiPaylas`, `gonderiGeriAl`) — ikisi de kuzey yildizina dokunuyordu.
 *
 * Bu test bir sonrakini yakalamak icin: her disa acik eylem burada bir
 * strateji BEYAN ETMEK ZORUNDA. Yeni bir eylem eklendiginde test duser ve
 * yazan kisi "bu dizi yarida kalirsa ne olur" sorusunu yanitlamak zorunda
 * kalir. Asil deger listede degil, listeye eklerken dusunmeye zorlamasinda.
 */

const DIZIN = "src/lib/eylemler";

type Strateji = "tek" | "batch" | "islem" | "yazmiyor";

const STRATEJI: Record<string, { strateji: Strateji; neden: string }> = {
  // ── ISLEM: oku -> karar ver -> yaz ───────────────────────────────────────
  gonderiPaylas: {
    strateji: "islem",
    neden:
      "Basligi bul ya da AC -> gonderiyi yaz -> sayaci guncelle. Yarida " +
      "kalirsa /kesfet'te BOS baslik kalir; bos baslik karsi-kanittir.",
  },
  gonderiGeriAl: {
    strateji: "islem",
    neden:
      "Sil -> ust hikayenin ilk_yanit_zamani'ni yeniden hesapla. Yarida " +
      "kalirsa sifir yanitli hikaye sonsuza kadar 'cevaplanmis' gorunur.",
  },
  yaziKaldirmaDurumu: {
    strateji: "islem",
    neden:
      "Sahipligi oku -> silinme_tarihi yaz ya da bosalt -> baslik.gonderi_sayisi'ni " +
      "yeniden say (68.3). Yarida kalirsa baslik gorunmeyen bir yaziyi sayar.",
  },
  yanitVer: {
    strateji: "islem",
    neden:
      "Yaniti yaz -> ilk_yanit_zamani + yanitSayisi -> baslik son hareket. " +
      "Yarida kalirsa hikaye kuyrukta hayalet kalir, kuzey yildizi bozulur.",
  },
  yanitOyuVer: {
    strateji: "islem",
    neden: "Oyu yaz -> sayaclari yeniden hesapla. Sapan sayac yaniti HAKSIZ YERE katlar.",
  },
  sikayetEt: {
    strateji: "islem",
    neden: "Sikayeti yaz -> esigi say -> gerekirse gizle. Esik karari okumaya bagli.",
  },
  icerikGorunurlugu: { strateji: "islem", neden: "Gorunurlugu degistir + islem kaydi yaz." },
  sikayetiKapat: { strateji: "islem", neden: "Sikayetleri kapat + islem kaydi yaz." },
  hesabiSil: { strateji: "islem", neden: "KVKK m.11 silme: coklu tablo, yarida kalamaz." },
  misafirIsaretleriniTasi: {
    strateji: "islem",
    neden:
      "Misafir isaretlerini oku -> dislama kuraliyla tasi -> misafiri sil -> sayaclari " +
      "yeniden hesapla. Yarida kalirsa misafir silinmis ama isaretler tasinmamis olur (46.5).",
  },

  // ── BATCH: birkac yazma, aralarinda karar yok ────────────────────────────
  bendeDegistir: {
    strateji: "batch",
    neden: "Isaret + karsi kutbu kaldir + sayac. Karar batch'ten ONCE veriliyor.",
  },
  bendeOlmadiDegistir: { strateji: "batch", neden: "`bendeDegistir` ile simetrik." },
  iyiGeldiDegistir: {
    strateji: "batch",
    neden:
      "Isaret + destek_sayaci upsert'i. Sayac KADEMENIN tek olcutu (9.2); " +
      "sapmasi kalici bir statuyu yanlislar.",
  },

  // ── TEK YAZMA ────────────────────────────────────────────────────────────
  ayarlariKaydet: {
    strateji: "tek",
    neden: "Tek upsert. Once insert+update idi ve arasinda kalabiliyordu.",
  },
  baslikKonusu: {
    strateji: "yazmiyor",
    neden: "Secilen basligin konusu — yalnizca okuma (KARARLAR 32.6).",
  },
  kisiTakibiDegistir: {
    strateji: "tek",
    neden:
      "Sil YA DA ekle — dallar birbirini disliyor, tek yazma kosuyor. " +
      "Yaris birincil anahtarla kapaniyor (`onConflictDoNothing`); " +
      "baslik takibiyle ayni desen (KARARLAR 37).",
  },
  baslikTakibiDegistir: {
    strateji: "tek",
    neden:
      "Sil YA DA ekle — dallar birbirini disliyor, tek yazma kosuyor. " +
      "Yaris birincil anahtarla kapaniyor (`onConflictDoNothing`).",
  },
  gonderidenEngelle: { strateji: "tek", neden: "Tek upsert." },
  engellemeKaldir: { strateji: "tek", neden: "Tek silme." },
  geriBildirimGonder: { strateji: "tek", neden: "Tek insert; hicbir sayaci beslemiyor." },
  geriBildirimOkundu: {
    strateji: "tek",
    neden: "Tek kosullu update (`okundu_mu = false`), ikinci calistirma etkisiz.",
  },

  // ── YAZMIYOR ─────────────────────────────────────────────────────────────
  dahaFazlaHikaye: { strateji: "yazmiyor", neden: "Akisin sonraki partisi — yalnizca okuma." },
  akisAra: { strateji: "yazmiyor", neden: "Ana sayfa arama seridi — yalnizca okuma (47.1)." },
  geciciSifreVer: {
    strateji: "yazmiyor",
    neden:
      "Dogrudan yazmiyor: sifreyi ve oturumlari better-auth'un yonetici ucu " +
      "degistiriyor (46.12).",
  },
  yasakDurumuDegistir: {
    strateji: "tek",
    neden:
      "Yasak ve oturum silme better-auth'un yonetici ucunda; dogrudan yazma " +
      "yalnizca moderasyon_kaydi'na tek insert (59). Islem acilamaz: auth " +
      "cagrisi ayni islemin parcasi degil. Kayit yazilamazsa eylem 'hata' doner.",
  },
  gonderiSabitle: {
    strateji: "islem",
    neden:
      "Oku (sabit sayisi) -> karar ver (sinir) -> yaz (sabit + moderasyon kaydi). " +
      "Iki sekmeden ayni anda basilsa da sinir asilmasin (62).",
  },
  baslikOnerileri: { strateji: "yazmiyor", neden: "Baslik aramasi — yalnizca okuma." },
  baslikAramaSonuclari: { strateji: "yazmiyor", neden: "`/kesfet` aramasi — yalnizca okuma." },
};

function eylemDosyalari(): string[] {
  return readdirSync(DIZIN).filter((d) => d.endsWith(".ts") || d.endsWith(".tsx"));
}

function govdeler(kaynak: string): Array<{ ad: string; govde: string }> {
  const konumlar: Array<{ ad: string; bas: number }> = [];
  const desen = /export async function (\w+)\s*\(/g;
  let eslesme: RegExpExecArray | null;
  while ((eslesme = desen.exec(kaynak)) !== null) {
    konumlar.push({ ad: eslesme[1]!, bas: eslesme.index });
  }
  return konumlar.map((k, i) => ({
    ad: k.ad,
    govde: kaynak.slice(k.bas, konumlar[i + 1]?.bas ?? kaynak.length),
  }));
}

function tumEylemler(): Array<{ ad: string; govde: string }> {
  return eylemDosyalari().flatMap((d) => govdeler(readFileSync(`${DIZIN}/${d}`, "utf-8")));
}

describe("yazma stratejisi denetimi", () => {
  it("eylemler bulundu", () => {
    expect(tumEylemler().length).toBeGreaterThan(0);
  });

  it("her eylem bir strateji BEYAN ediyor", () => {
    /**
     * ⚠️ ASIL DEGER BURADA. Yeni bir eylem yazan kisi bu testi dusurur ve
     * listeye eklerken "bu dizi yarida kalirsa ne olur" sorusunu yanitlamak
     * zorunda kalir.
     */
    const beyansiz = tumEylemler()
      .map((e) => e.ad)
      .filter((ad) => !(ad in STRATEJI));

    expect(
      beyansiz,
      `yazma stratejisi beyan etmeyen eylem(ler): ${beyansiz.join(", ")} — ` +
        `tests/birim/yazma-stratejisi.test.ts icindeki listeye gerekcesiyle ekle`,
    ).toEqual([]);
  });

  it("beyan edilen strateji kodda GERCEKTEN var", () => {
    const uyusmayan: string[] = [];

    for (const { ad, govde } of tumEylemler()) {
      const beyan = STRATEJI[ad];
      if (!beyan) continue;

      if (beyan.strateji === "islem" && !govde.includes("dbIslem.transaction(")) {
        uyusmayan.push(`${ad}: "islem" beyan etti ama dbIslem.transaction() cagirmiyor`);
      }
      if (beyan.strateji === "batch" && !govde.includes("db.batch(")) {
        uyusmayan.push(`${ad}: "batch" beyan etti ama db.batch() cagirmiyor`);
      }
      if (beyan.strateji === "tek" && govde.includes("dbIslem.transaction(")) {
        uyusmayan.push(`${ad}: "tek" beyan etti ama islem aciyor — beyani guncelle`);
      }
      if (beyan.strateji === "yazmiyor" && /\.(insert|update|delete)\(/.test(govde)) {
        uyusmayan.push(`${ad}: "yazmiyor" beyan etti ama yazma cagrisi var`);
      }
    }

    expect(uyusmayan, uyusmayan.join(" · ")).toEqual([]);
  });

  it("listedeki her eylem hala var", () => {
    const mevcut = new Set(tumEylemler().map((e) => e.ad));
    const olmayan = Object.keys(STRATEJI).filter((ad) => !mevcut.has(ad));
    expect(olmayan, `listede olan ama artik olmayan eylem(ler): ${olmayan.join(", ")}`).toEqual([]);
  });

  /**
   * ⚠️ `db.transaction()` FIRLATIR — `neon-http` islem desteklemiyor
   * (KARARLAR.md §20). Ve eylemlerin cogu hatayi `catch` ile yuttugu icin
   * sonuc GORUNMEZ: dugme hicbir sey yapmaz, hata da cikmaz.
   *
   * Bu, yanlis surucu secmenin en pahali bicimi ve yazarken fark edilmesi
   * imkansiz — `db.transaction` var gibi duruyor, tipleri de geciyor.
   */
  it("hicbir yerde db.transaction() cagrilmiyor — FIRLATIR", () => {
    const suclular: string[] = [];

    /**
     * ⚠️ YORUMLAR AYIKLANIYOR — yoksa test kendi uyarilarina takiliyor.
     *
     * Bu kod tabaninda `db.transaction()` cok yerde ANILIYOR ama cagrilmiyor:
     * "⚠️ `db.transaction()` DEGIL `db.batch()`" gibi tam da bu tuzagi
     * anlatan notlar var. Ilk yazilista test bu notlari suc sandi ve dort
     * dosyayi haksiz yere isaretledi.
     */
    function yorumsuz(kaynak: string): string {
      return kaynak.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
    }

    function tara(dizin: string) {
      for (const giris of readdirSync(dizin, { withFileTypes: true })) {
        const yol = `${dizin}/${giris.name}`;
        if (giris.isDirectory()) tara(yol);
        else if (/\.(ts|tsx)$/.test(giris.name)) {
          const kod = yorumsuz(readFileSync(yol, "utf-8"));
          // `dbIslem.transaction` dogru; yalnizca `db.transaction` yanlis.
          if (/(?<![\w.])db\.transaction\(/.test(kod)) suclular.push(yol);
        }
      }
    }
    tara("src");

    expect(suclular, `db.transaction() cagiran dosya(lar): ${suclular.join(", ")}`).toEqual([]);
  });
});
