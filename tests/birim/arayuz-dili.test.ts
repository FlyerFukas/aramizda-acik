import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Arayuz metinleri denetimi.
 *
 * KARARLAR.md 9.3, 9.6 ve 9.8: bu urunde bazi kelimeler arayuzde ASLA
 * gecmemeli. Yarisma ve karsilastirma dili, cozmeye calistigimiz problemi
 * uretir.
 *
 * Kullanici icerigini DEGIL, yalnizca bizim yazdigimiz metinleri denetliyor.
 */

const DILLER = ["tr", "en"] as const;

/** Arayuzde gecmesi yasak kaliplar ve gerekceleri. */
const YASAK: Array<{ desen: RegExp; neden: string }> = [
  { desen: /\bentry\b/i, neden: "sayac kanit diliyle yazilmali: 'Bunu yasayan N kisi'" },
  /**
   * ⚠️ `\blike\b` EDAT ANLAMINI DA YAKALIYOR ve bu BILEREK boyle.
   *
   * "a topic like that", "if you like" gibi masum cumleler de dusuyor — uc
   * kez oldu. Her seferinde desen daraltilmadi, METIN yeniden yazildi:
   * Ingilizce arayuzde "like" kelimesi bu urunde her zaman supheli, cunku
   * begeni mekanigi YOK ve okuyan kisi onu o anlamda okuyabiliyor.
   *
   * Yanlis alarmin bedeli bir cumleyi yeniden yazmak; kacirmanin bedeli
   * urune begeni dilinin sizmasi.
   */
  { desen: /beğeni|\blike\b/i, neden: "etkilesim birimi 'ben de', begeni degil (9.3)" },
  { desen: /en çok|most .*liked|top \d/i, neden: "siralama/yarisma dili yasak (9.3)" },
  { desen: /liderlik|leaderboard|sıralama/i, neden: "liderlik tablosu yok (9.6)" },
  { desen: /takipçi sayısı|follower count/i, neden: "takipci sayisi gosterilmiyor (9.6)" },
  /**
   * PROFIL / KADEME DILI (B3 · KANCA-DONGUSU 3, KARARLAR 9.6).
   *
   * `/ben` urunun LinkedIn'e en cok benzeyebilecek ekrani ve kademe SEMADA
   * var (`OZELLIK.kademeAktif: false` ile kapali). Birinin "profil biraz bos
   * gorunuyor" deyip bir rozet ya da seviye eklemesi en olasi sapma.
   *
   * ⚠️ "seviye" tek basina aranmiyor: gunluk dilde masum kullanimi var
   * ("bir seviyede"). Sayiyla eslesen bicimi araniyor.
   *
   * ⚠️⚠️ SONDA `\b` YOK — TURKCE EKLEMELI BIR DIL.
   *
   * Ilk yazilista desen `\bkademe\b` idi ve "Kademen yükseldi" cumlesini
   * KACIRIYORDU: sondaki sinir, "-n" ekini sinir saymiyor. Turkcede kelimeler
   * neredeyse her zaman ekli gecer (kademesi, rozeti, çaylaklar), yani sondaki
   * `\b` bu dilde deseni pratikte ise yaramaz hale getiriyor.
   *
   * Bastaki `\b` duruyor: baska bir kelimenin ICINDE eslesmeyi engelliyor.
   *
   * ⚠️⚠️ `çaylak`ta BASTAKI `\b` DE YOK — JS'te `\b` ASCII tabanli.
   *
   * `ç` JavaScript duzenli ifadesinde kelime karakteri SAYILMIYOR, dolayisiyla
   * `\bç` hicbir zaman eslesmiyor. "Çaylaklar için" bu yuzden kaciyordu.
   * Ayni tuzak ş, ğ, ı, ö, ü ile baslayan her kelime icin gecerli.
   *
   * ⚠️ `kademe` bilerek genis: "kademeli" (= asamali) gibi masum bir kullanimi
   * da yakalar. Yanlis alarmın bedeli bir cumleyi yeniden yazmak; kacirmanin
   * bedeli urune sessizce bir rutbe sistemi girmesi.
   */
  {
    desen: /\bkademe|\brozet|çaylak|seviye \d|\blevel \d|\bbadge|etki puanı/i,
    neden: "kademe/rozet gorunmuyor (9.6, KANCA-DONGUSU 3: kimse kimsenin kademesini gormez)",
  },
  {
    desen: /toplam \d+ (gönderi|hikâye|hikaye)|\d+ gönderi paylaştın|profilini tamamla/i,
    neden: "kisi bazli toplam sayi yok — profil bir CV degil (KARARLAR 3)",
  },
  { desen: /seri|streak/i, neden: "streak mekanigi yok (9.6)" },
  { desen: /puan kazan|earn points|ödül kazan/i, neden: "odul/puan yok (9.6, Ariely ch04)" },
  /**
   * Kitlik/aciliyet dili (9.6).
   *
   * Desen BILEREK dar: once yalnizca "acele" arandi ve
   * "Burada kalir. Acelen yok." cumlesi yakalandi — oysa o cumle aciliyetin
   * TERSINI soyluyor ve tam da bu kuralin amacina hizmet ediyor.
   * Kural, kullaniciyi ACELEYE ITEN kaliplari yakalamali.
   */
  {
    desen:
      /acele\s*(et|edin|etmelisin)|son\s+\d+\s*(saat|dakika|gün)|hemen şimdi|kaçırma|tükenmek üzere|geri sayım/i,
    neden: "kitlik/aciliyet dili yasak (9.6)",
  },
  /**
   * Bildirim metni yasaklari — KANCA-DONGUSU.md 6.3 ve 6.5 icerik kurallari.
   *
   * Bildirimler kullaniciya en savunmasiz anda ulasiyor; bu uc kalip ürünün
   * cozmeye calistigi problemi dogrudan uretir.
   */
  {
    desen:
      /\d+\s*(gün|gündür|days?)\s*(dür|dir)?\s*(paylaşmadın|yazmadın|girmedin)|bugün de paylaşmadın|haven't posted/i,
    neden: "suclulukla durtme yasak (6.3, 9.6)",
  },
  {
    desen: /senden (daha|fazla)|more than you|senden çok/i,
    neden: "sosyal karsilastirma yasak (6.3, 9.6)",
  },
  {
    desen: /kimse yazmamış|hiç kimse yazmamış|çok az kişi|nobody (has )?wrote|only a few people/i,
    neden: "asagi yonlu sosyal kanit yasak (Cialdini ch04)",
  },
  /**
   * CEVAPSIZLIK DAMGASI — bu urunde yapilabilecek EN PAHALI hatanin kilidi.
   *
   * Yanit kuyrugu (KANCA-DONGUSU.md 7.1 Katman 2) tanimi geregi "bu hikayeler
   * cevapsiz" diyen bir liste. Ekranda o kelimelerin GECMESI, okuyucuya davet
   * gibi gorunse bile YAZARA "kimse seninle ilgilenmedi" der.
   * (bkz. src/bilesenler/baslik/HikayeKarti.tsx satir 12-20)
   *
   * IC ad serbest, EKRAN metni degil: `yanitBekleyenler`, `YanitKuyrugu`,
   * `pnpm kuzey-yildizi` ciktisi hep "yanitsiz" diyebilir — muhatabi
   * gelistirici. `messages/*.json` muhatabi ise hikayeyi yazan kisi olabilir.
   */
  {
    desen:
      /henüz yanıt yok|hiç yanıt (yok|almamış)|yanıtsız|cevapsız|kimse (dönmemiş|bakmamış|yanıtlamamış)|no replies yet|unanswered|nobody (has )?replied/i,
    neden: "cevapsizlik damgasi yasak (KARARLAR.md 13, KANCA-DONGUSU 7.1)",
  },
  /**
   * KUYRUKTA SAYI YASAK — her buyuklukte zararli.
   *
   * Kucuk sayi ("1 hikaye bekliyor") buranin issiz oldugunu soyler; buyuk sayi
   * ("212 hikaye bekliyor") okuyucuya bir borc kuyrugu verir ve suclulukla
   * iter. Esikten gecirmek de cozum degil — 11.2 BENZERLIK sayan sayaclar
   * icin yazildi, is yuku sayan bir sayi icin degil.
   */
  {
    desen: /\d+\s*(hikâye|hikaye|stor(y|ies))\s*(yanıt\s*)?(bekl|waiting)/i,
    neden: "kuyrukta sayi gosterilmiyor (KANCA-DONGUSU 7.1, 6.3, 9.6)",
  },
];

/**
 * OLUMSUZLAYAN METINLER (KARARLAR.md 71.1) — kalip yakalaniyor ama cumle o
 * seyin OLMADIGINI soyluyor. Marka hikayesi sayfasi urunun ne olmadigini
 * anlatiyor ("Takipci sayisi yok", "Begeni ve siralama yok"); girisdeki
 * "en cok" bir siralama degil, "en fazla degistiren". Furkan onayli metin
 * (19 Kasim); dar istisna, anahtar bazinda.
 */
const OLUMSUZLAYAN = new Set([
  "Hikayemiz.giris",
  "Hikayemiz.yok1",
  "Hikayemiz.yok2",
  "Hikayemiz.yok4",
]);

describe("arayuz metinleri", () => {
  for (const dil of DILLER) {
    const ham = readFileSync(`messages/${dil}.json`, "utf-8");
    const metinler = Object.entries(
      JSON.parse(ham) as Record<string, Record<string, string>>,
    ).flatMap(([grup, girdiler]) =>
      Object.entries(girdiler).map(([anahtar, deger]) => ({ yol: `${grup}.${anahtar}`, deger })),
    );

    it(`${dil}: yasak kaliplar gecmiyor`, () => {
      const ihlaller: string[] = [];
      for (const { yol, deger } of metinler) {
        if (OLUMSUZLAYAN.has(yol)) continue;
        for (const { desen, neden } of YASAK) {
          if (desen.test(deger)) ihlaller.push(`${yol}: "${deger}" — ${neden}`);
        }
      }
      expect(ihlaller).toEqual([]);
    });

    it(`${dil}: bos metin yok`, () => {
      const boslar = metinler.filter((m) => m.deger.trim() === "").map((m) => m.yol);
      expect(boslar).toEqual([]);
    });
  }

  it("iki dil ayni anahtarlara sahip", () => {
    const anahtarlar = DILLER.map((dil) => {
      const j = JSON.parse(readFileSync(`messages/${dil}.json`, "utf-8")) as Record<
        string,
        Record<string, string>
      >;
      return Object.entries(j)
        .flatMap(([g, v]) => Object.keys(v).map((k) => `${g}.${k}`))
        .sort();
    });
    expect(anahtarlar[0]).toEqual(anahtarlar[1]);
  });
});
