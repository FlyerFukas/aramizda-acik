/**
 * Urun yapilandirmasi — davranis anahtarlari tek yerde.
 *
 * Buradaki her deger bir URUN karari; degistirmeden once KARARLAR.md'ye bak.
 * Kod icine gomulu sihirli sayi birakmiyoruz: esikler zamanla degisecek ve
 * degistiklerinde gerekceleri burada yazili olmali.
 */

/** Ozellik anahtarlari — kapali baslayip kullanici sayisi artinca acilacaklar. */
export const OZELLIK = {
  /**
   * Kademe sistemi (fidan -> cinar).
   *
   * KAPALI BASLIYOR (Furkan karari, 12 Eylul): sema ve sayac hazir, ama arayuzde
   * gosterilmiyor ve hicbir yetki kisiti uygulamiyor. Kullanici sayisi artinca
   * acilacak.
   *
   * Neden simdi kapali: kademe bir statu merdiveni. Elli kisilik bir toplulukta
   * "fidan" rozeti dayanisma degil ayrisma uretir. Kalabalikta anlam kazanir.
   *
   * Acildiginda ne olur: profilde kademe gorunur, `kullanici_profil.kademe`
   * `destek_sayaci` esigine gore guncellenir. Veri simdiden birikiyor —
   * acildigi gun gecmise donuk hesaplanabilir.
   */
  kademeAktif: false,

  /**
   * Baslik acmayi herkese acik tutar (KARARLAR.md 14.1).
   *
   * ACIK BASLIYOR (Furkan karari, 12 Eylul): urun yeniyken oncelik icerik
   * hacmi. Kullanici sayisi artinca kisitlanabilir — kademeye baglamak, gunluk
   * kota veya moderator onayi secenekleri var. Simdi hicbiri yok.
   *
   * ⚠️ BUNUNLA BIRLIKTE GELMESI GEREKEN: kompozorde BENZER BASLIK ONERISI.
   * Serbest baslik acma tek basina uygulanirsa baslik enflasyonu uretir:
   * 50 kisi 50 ayri baslik acarsa hicbiri KANIT.baslikSayimEsigi'ni gecemez,
   * hicbir yerde sayi gorunmez, urun tek isini yapamaz. Oneri katmani
   * icerigi yogunlastiriyor. Ayrinti: KARARLAR.md 14.1.
   */
  baslikAcmaHerkese: true,

  /**
   * "Bende olmadi" dugmesi — "ben de"nin karsi kutbu (KARARLAR.md 19).
   *
   * ACIK BASLIYOR (Furkan karari, 14 Eylul — hedef kitleden gercek
   * kullanicilara sorularak alindi).
   *
   * ⚠️ GERI ALMA BAYRAGI, SUS PAYI DEGIL.
   * Bilinen risk: hikaye altinda gorunen bir karsi sayac, savunmasiz iceriği
   * paylasan kisiyi geri cekebilir. Tasarim bunu anlamla kapatiyor (iki dugme
   * de birinci tekil sahis beyani) ama olculmeden "kapandi" denmeyecek.
   *
   * Kapatma kosulu: bu ozellik acildiktan sonra GONDERI HACMI ya da HIKAYE
   * BASINA ORTALAMA "BEN DE" SAYISI kotulesirse `false` yapilir.
   * Olcum araci: `pnpm kuzey-yildizi`.
   */
  bendeOlmadiAktif: true,
} as const;

/**
 * Sosyal kanit esikleri.
 *
 * ⚠️ CIALDINI ch04 ANTI-DESENI — "az sayiyi gorunur kilmak":
 * "3 degerlendirme" sosyal kanit degil KARSI-kanittir. Bu urunde risk daha da
 * buyuk: amacimiz "sadece ben degilim" inancini kurmak. "Bunu yasayan 2 kisi"
 * yazisi tam tersini kanitlar — "demek gercekten sadece ben".
 *
 * Bu yuzden sayi ancak esigin uzerindeyken gosteriliyor. Altindayken sayi yok,
 * icerik var: hikayenin kendisi kaniti tasiyor.
 */
export const KANIT = {
  /** Baslik sayaci bu sayidan azsa sayi gosterilmez. */
  baslikSayimEsigi: 8,

  /**
   * Bir gonderinin "ben de" sayaci bu sayidan azsa sayi gosterilmez.
   *
   * ⚠️ 46.8: 3'ten 1'e indi, Furkan'in karari ("ben de'ye bastim, yaninda 1
   * olmadi; rakam da gelsin"). 11.2'nin gerekcesi ("2 kisi" karsi-kanittir)
   * bilerek geri planda: prova doneminde kisi basisinin ise yaradigini
   * GORMEK istiyor. Baslik sayaci (8) ve haftalik cumle (12) esikli kaliyor.
   */
  bendeSayimEsigi: 1,

  /**
   * "Bende olmadi" sayaci bu sayidan azsa sayi gosterilmez (KARARLAR.md 19).
   *
   * "Ben de" ile AYNI deger — bilerek. Karsi kutbu daha yuksek bir esige
   * saklamak, urunun bir tarafi kayirdigini gosterirdi; iki beyan da esit
   * muamele goruyor. Esigin kendisi zaten koruyucu: tek tuk isaret gorunmuyor.
   */
  bendeOlmadiSayimEsigi: 1,

  /** Ana ekrandaki haftalik kanit cumlesi bu sayidan azsa hic gosterilmez. */
  haftalikSayimEsigi: 12,

  /**
   * "Senin universitenden N kisi de bunu yasamis" — KARARLAR.md 32.3.
   *
   * ⚠️ DIGER ESIKLERDEN YUKSEK VE SEBEBI FARKLI.
   *
   * Otekiler yalnizca karsi-kanit uretmesin diye var (11.2). Burada IKINCI
   * ve daha agir bir sebep var: universite bir IFSA VEKTORU. "Senin
   * universitenden 3 kisi" cumlesi kucuk bir oda tarif eder ve o odada
   * insanlar birbirini taniyabilir. Sayi hem kanit olacak kadar buyuk hem
   * de kimseyi isaret etmeyecek kadar kalabalik olmali.
   *
   * ⚠️ Bu esik DUSURULMEYECEK. Dusurmek istenirse once 32.3'teki bes kisit
   * yeniden tartisilmali — esik o kisitlarin uygulamadaki karsiligi.
   */
  universiteSayimEsigi: 5,
} as const;

/**
 * KONU — basligin ait oldugu HAYAT ALANI (KARARLAR.md 32.1 · 32.2).
 *
 * ── ⚠️ BU BIR GONDERI ALANI DEGIL, BASLIK ALANI ──────────────────────────
 *
 * Bir basligin konusu gonderi basina degismiyor: "Mulakattan elendim" her
 * zaman kariyer. Konu bu yuzden baslik ILK KEZ acilirken bir kez seciliyor;
 * o basliga yazan herkes miras aliyor. Gonderi basina sormak, 31.2'de yeni
 * kapatilan kompozor hiyerarsisini geri acardi.
 *
 * ── ⚠️ HAYAT ALANLARI — TOPLUMSAL MESELELER DEGIL ────────────────────────
 *
 * "Hayvan haklari", "trafik", "ahlaki problemler" bu listede YOK ve bu bir
 * eksiklik degil SINIR (32.2). Bunlar gorus, yasanmislik degil. Gorus
 * iceriginin bu urunun hicbir korumasina ihtiyaci yok (anonimlik, pismanlik
 * sigortasi, asagi oy olmamasi) ve "yalniz degilsin" degil TARTISMA ister —
 * urunu Eksi Sozluk'e dogru ceker.
 *
 * `sehir` Furkan'in "trafik"ini karsiliyor ama mesele olarak degil
 * yasanmislik olarak: "her gun yolda uc saat geciyor ve hayatim bu" buraya
 * ait; "trafik sorunu nasil cozulur" degil.
 *
 * ⚠️ LISTE BUYUYEBILIR, DARALAMAZ. Bir konu kalkarsa altindaki basliklar
 * sahipsiz kalir (sutun nullable ama gezinme kirilir). Yeni deger eklemek
 * Postgres enum'unda `ALTER TYPE ... ADD VALUE` demek — goc gerektirir.
 */
export const KONULAR = [
  /** Bolum, sinav, hoca, devamsizlik, mezuniyet. */
  "okul",
  /** Is, staj, mulakat, issizlik, istifa. */
  "kariyer",
  /** Burs, kira, borc, harclik. */
  "para",
  /** Anlasilmamak, beklenti, baski. */
  "aile",
  /** Ayrilik, yalnizlik, reddedilme. */
  "iliskiler",
  /** Uzaklasma, dislanma, tasinma. */
  "arkadaslik",
  /** Beden ve ruh. */
  "saglik",
  /** Barinma, ulasim, trafikte gecen hayat, sehirde yalnizlik. */
  "sehir",
  /** Kaygi, kararsizlik, "gec kaldim" hissi. */
  "gelecek",
] as const;

export type Konu = (typeof KONULAR)[number];

/**
 * DUYGU ETIKETLERI — tek kaynak (KARARLAR.md 33.2 · 44.4).
 *
 * Eskiden dort yerde elle yaziliyordu (kompozor, iki eylem, tohum); biri
 * unutulunca kompozorde gorunen duygu eylemde "gecersiz" donerdi.
 *
 * ⚠️ VERITABANI KARSILIGI `src/lib/db/schema/gonderi.ts` → `duygu_etiketi`.
 * Postgres enum'u oldugu icin ELLE esleniyor ve `ALTER TYPE ... ADD VALUE`
 * gocu istiyor; `tests/birim/duygu-denetimi.test.ts` ayrismayi dusuruyor.
 * SIRA da ayni olmali: yeni deger enum'un SONUNA ekleniyor.
 *
 * ⚠️ LISTE BUYUYEBILIR, DARALAMAZ: bir duygu kalkarsa o etiketle yazilmis
 * gonderiler gecersiz bir degerle kalir.
 *
 * 44.4: son dordu NOTR/POZITIF. Yalnizca olumsuz duygular urunu bir
 * karamsarlik sarmalina ceviriyordu; "yasadim, atlattim, umutluyum"
 * hikayesi kanit makinesinin en guclu cumlesi (benzer birinden cikis
 * kaniti, Cialdini ch04). Bilerek "gururlu" YOK: ovunme dili anti-LinkedIn
 * durusunu bozar.
 */
export const DUYGULAR = [
  // Olumsuz yay (33.2): disa donukten ice donuge.
  "yorgun",
  "ofkeli",
  "hayal_kirikligi",
  "utanmis",
  "yalniz",
  "kaygili",
  "pismanlik",
  // Notr ve olumlu (44.4).
  "kararsiz",
  "umutlu",
  "rahatlamis",
  "minnettar",
] as const;

export type Duygu = (typeof DUYGULAR)[number];

export function duyguGecerliMi(deger: string): deger is Duygu {
  return (DUYGULAR as readonly string[]).includes(deger);
}

/**
 * KUNYE (KARARLAR.md 67.2, brif D2) — yazinin ustundeki muze etiketi.
 *
 * SURE ve YER SABIT LISTEDEN, serbest metin YOK: kucuk bir baslikta "Kadikoy'deki
 * X dershanesi" gibi bir yer yazmak anonim yazani taninir kilar. Listeye
 * deger eklemek goc istemez (sutun text, dogrulama zod'da).
 */
export const KUNYE_SURELERI = ["gunler", "haftalar", "aylar", "bir_yil", "yillar"] as const;
export type KunyeSure = (typeof KUNYE_SURELERI)[number];

export const KUNYE_YERLERI = [
  "dershane",
  "okul",
  "kampus",
  "ofis",
  "hastane",
  "ev",
  "sahne",
  "diger",
] as const;
export type KunyeYer = (typeof KUNYE_YERLERI)[number];

/**
 * KUNYE DENEMESI (KARARLAR.md 76, Eksi kalibi 1: basarisizlik sayiyla
 * anlatiliyor, "ucuncu denemede de olmadi"). Sabit liste; besten sonrasi tek
 * secenek: kesin sayi (ornegin 11. deneme) kucuk bir baslikta yazani taninir
 * kilabilir.
 */
export const KUNYE_DENEMELERI = ["ilk", "ikinci", "ucuncu", "dorduncu", "cok"] as const;
export type KunyeDeneme = (typeof KUNYE_DENEMELERI)[number];

/** Kunye yili alt siniri; ust sinir paylasim anindaki yil. */
export const KUNYE_YIL_EN_ESKI = 1950;

/** Rumuz (67.1): yaziya ozel, istege bagli, yalniz anonim ana yazida. */
export const RUMUZ_EN_UZUN = 32;

/**
 * UNIVERSITE — istege bagli, Istanbul devlet universiteleriyle basliyor
 * (KARARLAR.md 32.3).
 *
 * ── ⚠️ TABLO DEGIL SABIT LISTE — bilerek ─────────────────────────────────
 *
 * Yeni bir okul eklemek bir veritabani gocu gerektirmemeli. `universite`
 * sutunu nullable metin ve burada yazan SLUG'i tutuyor. Listede olmayan bir
 * slug veritabanina yazilamiyor: sunucu eylemi bu diziye karsi dogruluyor.
 *
 * ── ⚠️ BU ALAN BIR IFSA VEKTORU — bes kisit (32.3) ───────────────────────
 *
 *   1. Istege bagli, hicbir akista zorunlu degil
 *   2. GONDERIDE ASLA GOSTERILMEZ — anonim olmayanda bile. Gosterme
 *      aliskanligi kurulursa anonim gonderi YOKLUGUYLA dikkat ceker.
 *   3. Yalnizca esik ustu toplu sayi (`KANIT.universiteSayimEsigi`)
 *   4. Universiteye gore akis/filtre YOK — uc gonderilik bir "Bogazici
 *      akisi" kucuk bir odadir ve orada insanlar birbirini tanir
 *   5. Bolum ve sinif SORULMAZ — birlesim taninabilirligi katlar
 *
 * 2. ve 4. maddeler `tests/birim/universite-denetimi.test.ts` ile koda
 * baglandi; gozle korunamazlar.
 */
export const UNIVERSITELER = [
  // 46.4: listenin basinda (prova toplulugu cogunlukla buradan).
  { slug: "msgsu", ad: "Mimar Sinan Güzel Sanatlar Üniversitesi" },
  { slug: "bogazici", ad: "Boğaziçi Üniversitesi" },
  { slug: "itu", ad: "İstanbul Teknik Üniversitesi" },
  { slug: "istanbul", ad: "İstanbul Üniversitesi" },
  { slug: "istanbul-cerrahpasa", ad: "İstanbul Üniversitesi-Cerrahpaşa" },
  { slug: "marmara", ad: "Marmara Üniversitesi" },
  { slug: "yildiz", ad: "Yıldız Teknik Üniversitesi" },
  { slug: "galatasaray", ad: "Galatasaray Üniversitesi" },
  { slug: "medeniyet", ad: "İstanbul Medeniyet Üniversitesi" },
  { slug: "saglik-bilimleri", ad: "Sağlık Bilimleri Üniversitesi" },
  { slug: "turk-alman", ad: "Türk-Alman Üniversitesi" },
  { slug: "msu", ad: "Millî Savunma Üniversitesi" },
] as const;

/**
 * AD ISARETLERI (KARARLAR.md 71.3) — baykus gibi, adin yaninda. ACIK ONAYLA
 * (71.2). Gercek logo/arma YOK, yalniz genel simge. 🌊 kisisel isaret oldugu
 * icin kullanilmadi (47.2).
 *
 * ⚠️ IKI AYRI TABLO, bilerek (32.3 kisit 2 ve 4): sorgular ve gonderi
 * bilesenleri yalnizca ISARET anahtarini goruyor (`AD_ISARETLERI`).
 * Universiteden isarete eslem (`UNIVERSITE_AD_ISARETI`) YALNIZCA kaydederken,
 * Ayarlar eyleminde kullaniliyor; baykus_rozeti ile ayni desen.
 */
export const AD_ISARETLERI = {
  kopru: "🌉",
  aslan: "🦁",
  ari: "🐝",
  kapi: "🏛️",
  steteskop: "🩺",
  yelken: "⛵",
  yildiz: "⭐",
  belge: "📜",
  asa: "⚕️",
  el: "🤝",
  madalya: "🎖️",
} as const;
export type AdIsareti = keyof typeof AD_ISARETLERI;

export function adIsaretiGecerliMi(deger: string | null | undefined): deger is AdIsareti {
  return Boolean(deger) && Object.hasOwn(AD_ISARETLERI, deger as string);
}

/** Yalniz Ayarlar eyleminde (kaydederken turetme) ve formda (onizleme). */
export const UNIVERSITE_AD_ISARETI: Record<string, AdIsareti> = {
  bogazici: "kopru",
  galatasaray: "aslan",
  itu: "ari",
  istanbul: "kapi",
  "istanbul-cerrahpasa": "steteskop",
  marmara: "yelken",
  yildiz: "yildiz",
  medeniyet: "belge",
  "saglik-bilimleri": "asa",
  "turk-alman": "el",
  msu: "madalya",
};

export type UniversiteSlug = (typeof UNIVERSITELER)[number]["slug"];

/**
 * Baykus rozetinin (46.4) acilabildigi TEK universite. Rozet yine de
 * ayrica, acikca isaretleniyor; bu sabit yalnizca kutunun ne zaman
 * gorunecegini ve eylemin neyi kabul edecegini belirliyor.
 */
export const BAYKUS_UNIVERSITESI = "msgsu" satisfies UniversiteSlug;

/** Slug gecerli mi — sunucu eylemleri bunu kullaniyor. */
export function universiteGecerliMi(slug: string): slug is UniversiteSlug {
  return UNIVERSITELER.some((u) => u.slug === slug);
}

/** Akis ve sayfalama. */
export const AKIS = {
  /**
   * Ana ekrandaki hikaye akisinin parti boyutu (KARARLAR.md 22.7).
   *
   * Bir ekranda birkac kart, kaydirinca sonraki parti. Yuksek deger ilk
   * boyamayi agirlastirir; dusuk deger istegi cogaltir — `neon-http`'de her
   * sorgu ayri bir HTTP turu.
   */
  hikayeSayfaBoyutu: 15,

  /** Kesfet ekraninda listelenen baslik sayisi. */
  baslikSayfaBoyutu: 20,

  /** Baslik sayfasinda bir seferde yuklenen gonderi sayisi. */
  gonderiSayfaBoyutu: 20,
} as const;

/**
 * KESFET GUNDEMI (KARARLAR.md 45.5) — son gunlerde en genis kitlenin yazdigi
 * basliklar.
 *
 * ⚠️ 9.3 ile gerilim bilerek; sinirlar 45.5'te ve `gundem-denetimi.test.ts`te.
 * Olcut HACIM DEGIL GENISLIK: farkli kisi sayisi. Ornek ve resmi hesap
 * sayilmiyor, sayi ve sira numarasi hic gosterilmiyor.
 */
/**
 * VIP ISARETI ESIGI (KARARLAR.md 47.3): adiyla BASKALARINA yazilan yanit ya
 * da adiyla acilan baslik sayisi. Ayrinti `sorgular/vip.ts`.
 */
export const VIP_ESIGI = 10;

export const GUNDEM = {
  /**
   * Once dar pencere; icinde `enAzBaslik`tan az baslik cikarsa bir sonrakine
   * genisliyor. Az hareketli gunlerde gundem tek basliga dusmesin diye.
   */
  pencerelerSaat: [48, 24 * 7],
  enAzBaslik: 3,
  /** Listede en fazla bu kadar baslik: uzun bir gundem bir liderlik tablosuna doner. */
  enFazla: 6,
  /**
   * TAZELIK (KARARLAR.md 57). Her kisinin katkisi, o basliga son yazisinin
   * yasina gore yarilanarak azaliyor; yari omur secilen pencerenin bu orani.
   * Hareketli gunlerde (48 saatlik pencere) yari omur 12 saat: gundem "simdi"ye
   * yakin. Sakin gunlerde (7 gun) 42 saat: birkac gunluk konusma da sayilir.
   * Elle ayar gerekmiyor; veri arttikca pencere kendiliginden daralir.
   */
  yariOmurOrani: 0.25,
} as const;

/**
 * ANA SAYFADA SABITLENEN HIKAYE SINIRI (KARARLAR.md 62). Az tutuluyor: uzun
 * bir sabit listesi akisi asagi iter ve bir "secilmisler vitrini"ne doner.
 */
export const SABIT_EN_COK = 3;

/** Gundem penceresine gore yari omur (saat). Bkz. `GUNDEM.yariOmurOrani`. */
export function gundemYariOmru(pencereSaat: number): number {
  return Math.max(1, pencereSaat * GUNDEM.yariOmurOrani);
}

/**
 * KESFET KENDILIGINDEN TAZELENIR (KARARLAR.md 57).
 *
 * Sayfa acikken yeni bir hikaye ya da yanit gelince liste yeniden cizilir.
 * Istemci `/api/hareket` surumunu yokluyor; yanit CDN'de `cdnSaniye` kadar
 * paylasiliyor, yani ziyaretci sayisi artsa da veritabanina giden sorgu
 * dakikada birkac taneyi gecmiyor.
 */
export const KESFET_TAZELEME = {
  aralikSaniye: 60,
  cdnSaniye: 30,
  /** Kullanici o an dokunuyor ya da yaziyorsa liste altindan kaymasin. */
  etkilesimBeklemeMs: 4000,
  /** Bu kadar suredir dokunulmamis sekmede yoklama durur (kota). */
  bostaDurSaniye: 15 * 60,
} as const;

/**
 * Kuzey yildizi: cevapsiz gonderi orani %0 (KARARLAR.md 9.5).
 * Yanit kuyrugu katmanlarinin zamanlamasi.
 */
export const YANIT_GARANTISI = {
  /**
   * Bu sureden sonra hala yanitsizsa "yanit bekleyenler" akisina duser.
   *
   * ⚠️ `GERI_ALMA_DAKIKA`DAN BUYUK OLMAK ZORUNDA (su an 30 > 10). Kucuk
   * olursa kuyruk, yazarin hala geri alabilecegi bir hikayeyi baskalarina
   * gosterir ve pismanlik sigortasi delinir.
   */
  kuyrugaDusmeDakika: 30,

  /** Bu sureden sonra hala yanitsizsa moderator paneline duser (Katman 3). */
  elleMudahaleDakika: 120,

  /**
   * DAGITIM — okuyucular ayni hikayeye yigilmasin.
   *
   * ⚠️ NEDEN VAR: "en uzun bekleyen ustte" siralamasi TEK BASLIK icinde
   * dogru (KARARLAR.md 13) ama kuresel kuyrukta o an ekranda olan HERKESE
   * ayni hikayeyi gosterir. Bes okuyucu ayni karta yanit yazar; biri kuzey
   * yildizini besler, dordu zaten cevaplanmis hikayeye yazar, arkadaki hikaye
   * sifirda kalir. Oysa kuzey yildizi okuyucularin FARKLI yanitsiz hikayelere
   * DAGILMASINI istiyor.
   *
   * Cozum: en uzun bekleyen `havuz` kadar hikaye alinip, izleyiciye ozel
   * deterministik bir sirayla `gosterim` tanesi gosteriliyor. Havuz siralamasi
   * hala ihtiyac sirasi; dagitim yalnizca havuzun icinde.
   */
  kuyrukHavuzu: 12,
  kuyrukGosterim: 3,
} as const;

/**
 * Benzer hikayeler — baslik sayfasinin dibi (KARARLAR.md 38.3).
 *
 * Havuz + dagitim deseni kuyrukla AYNI (15.8): havuz ihtiyac sirasiyla
 * doluyor, ekrana izleyiciye ozel sabit bir sirayla `gosterim` tanesi
 * cikiyor.
 */
export const BENZER = {
  havuz: 12,

  /**
   * ⚠️ SONLU OLMAK ZORUNDA (22.3). Ilgili-icerik bolumu bagimliligin ders
   * kitabi ornegi — her sayfanin dibinde yeni bir sayfa. Uc kart bir
   * kanit; otuz kart bir akis. "Daha fazla" dugmesi yok.
   */
  gosterim: 3,
} as const;

/**
 * Bildirim kapilari — KANCA-DONGUSU.md 6.5 karar tablosu.
 *
 * Bu degerler psikolojik kararlar; kod yazan oturumun takdirine birakilmasin
 * diye tek yerde ve gerekceli duruyorlar.
 */
export const BILDIRIM = {
  /** Sessiz saat baslangici (yerel). Kapi 4. */
  sessizBaslangicSaat: 23,
  /** Sessiz saat bitisi — kuyruktakiler bu saatte gonderiliyor. */
  sessizBitisSaat: 8,

  /**
   * Haftalik PROAKTIF bildirim kotasi (Kapi 5).
   *
   * Tepki bildirimleri bu kotaya SAYILMAZ — onlar kullanicinin kendi
   * eylemine gelen karsilik, urunun durtmesi degil. Kotayi doldurup ilk
   * "ben de"yi gondermemek kuzey yildizini dogrudan cigner.
   */
  haftalikProaktifKota: 2,

  /**
   * TAKIP BILDIRIMINDE bir tahliye turunda haber verilecek takipci sayisi.
   *
   * ✅ ARTIK BIR BORC DEGIL (19 Eylul). Eskiden burada
   * `enFazlaTakipciBildirimi: 100` vardi ve adi ustunde bir TAVANDI:
   * yuzuncu takipciden sonrasi sessizce dusuyordu. Simdi fan-out kalici bir
   * is satirina yaziliyor (`takip_bildirim_isi`) ve imlecle ilerliyor —
   * yani bu sayi kimseyi DISARIDA BIRAKMIYOR, yalnizca bir turda ne kadar
   * ilerlenecegini soyluyor.
   *
   * 50 secildi: `bildirimOlustur` alici basina birkac sorgu kosuyor ve
   * tahliye baska bir istegin icinde kosabiliyor. Kucuk parti, uzun tutulan
   * baglanti yerine sik ve kisa turlar demek.
   */
  takipPartiBoyu: 50,

  /**
   * VARSAYILAN saat dilimi — kullanici kendi dilimini secmediyse.
   *
   * ✅ ARTIK GECICI DEGIL (17 Eylul): `kullanici_profil.saat_dilimi` eklendi
   * ve `bildirim/gonder.ts` Kapi 4 once onu okuyor. Burasi yalnizca
   * "soylemedi" durumunun karsiligi; hedef kitlenin cogunlugu Turkiye'de.
   *
   * NULL ile varsayilan AYRI tutuluyor: birini digerinin yerine kullanmak,
   * varsayilani degistirdigimizde "zaten Istanbul'u secmis" kullanicilari da
   * tasimak demek olurdu.
   */
  saatDilimi: "Europe/Istanbul",
} as const;

/**
 * Yanit oyu — CIFT EKSEN (KARARLAR.md 18).
 *
 * ⚠️ YALNIZCA YANITTA. Hikayede asagi oy YOK (18.1): hikaye yasanmisliktir,
 * yanlislanamaz. Asagi oy almis hikaye KARSI-KANITTIR.
 */
export const YANIT_OYU = {
  /**
   * GERI ALMA BAYRAGI — KARARLAR.md 18.7 (Kahneman ch06-07).
   *
   * ⚠️ BU BAYRAK BIR SUS PAYI DEGIL, BIR SOZ.
   * Beklenen risk gercek: katilmama dugmesi yanit yazmanin ALGILANAN
   * maliyetini yukseltebilir. Yukseltirse kuzey yildizi (cevapsiz gonderi
   * orani %0) dogrudan zarar gorur.
   *
   * Kapatma kosulu: bu ozellik acildiktan sonra HIKAYE BASINA ORTALAMA YANIT
   * SAYISI ya da YANITSIZ HIKAYE ORANI kotulesirse `false` yapilir.
   * Olcum araci: `pnpm kuzey-yildizi`. Olculmeden "ise yaradi" denmeyecek.
   */
  aktif: true,

  /**
   * Katlanmak icin gereken EN AZ olumsuz oy.
   *
   * 5 secildi: iki-uc kisilik bir klik grubu bir yaniti susturamasin. Esik
   * dusuk olsaydi, azinlikta kalan ama dogru olan bir yanit kolayca kapanirdi.
   */
  katlamaEsigi: 5,

  /**
   * Olumsuz oy, olumluyu bu KATA ulasmadan katlama yok.
   *
   * Esik TEK BASINA yetmiyor: 6 olumsuz / 5 olumlu alan bir yanit tartismali
   * ama degerlidir — katlanmamali. Iki kosul birden aranıyor:
   *   olumsuz >= katlamaEsigi  VE  olumsuz >= katlamaOrani * olumlu
   */
  katlamaOrani: 2,

  /**
   * "Topluluk bunu dogruladi" etiketi icin gereken NET olumlu oy.
   *
   * 11.2'nin ruhu burada da gecerli: az sayi kanit degildir. 2 kisinin
   * onayladigi bir yanita "topluluk dogruladi" demek, guveni ucuzlatir.
   */
  dogrulamaEsigi: 4,
} as const;

/**
 * Otomatik gizleme esikleri — KARARLAR.md 18.6.
 *
 * `sikayet` tablosu vardi ama ESIGI YOKTU: sikayetler birikiyor, hicbir sey
 * olmuyordu. Esik asilinca icerik otomatik gizleniyor, moderasyon kuyrugunun
 * BASINA dusuyor ve moderator tek tikla geri alabiliyor.
 *
 * ⚠️ ESIK ASIMETRIK — ve bu bir ihmal degil, urun karari.
 */
export const OTOMATIK_GIZLEME = {
  /**
   * Hikaye icin YUKSEK esik.
   *
   * Hikaye bu urunun var olma sebebi olan savunmasiz icerik. Dusuk esik,
   * birinin hayatinin en utandigi anini iki-uc kisilik bir grubun
   * susturmasina izin verirdi.
   */
  hikayeSikayetEsigi: 5,

  /**
   * Yanit icin DUSUK esik.
   *
   * Yanit bir iddiadir. Yanlis ya da yikici bir iddianin hizli kapanmasi
   * hikaye sahibini KORUR — 9.1: sikayet edilen sey icerigin kendisi degil,
   * yikici YANITtir.
   */
  yanitSikayetEsigi: 3,
} as const;

/** Gonderi sonrasi pismanlik sigortasi (KANCA-DONGUSU.md 5.5). */
export const GERI_ALMA_DAKIKA = 10;

/**
 * BENZER BASLIK ARAMASI (KARARLAR.md 14.1 · B1).
 *
 * ⚠️ BU SAYILAR BIR HIZ AYARI DEGIL, URUNUN CALISMA KOSULU.
 *
 * 14.1'deki risk tablosu: 50 kisi 50 ayri baslik acarsa hicbir baslik
 * `KANIT.baslikSayimEsigi`(8) esigini gecemez, hicbir yerde sayi gorunmez,
 * sosyal kanit sifirlanir. Oneri bu dagilmayi engelliyor — kisitlayarak
 * degil, mevcut basligi secmeyi yeni ad dusunmekten KOLAY yaparak
 * (Hooked ch03: yetenek).
 */
export const ARAMA = {
  /**
   * Trigram benzerlik esigi.
   *
   * 0.35 gercek veriyle kalibre edildi. Daha dusugunde ("bolumumu
   * sevmiyorum" -> "Staj bulamiyorum" 0.21) alakasiz baslik oneriliyor;
   * alakasiz oneri yalnizca gurultu degil, KANITI SULANDIRIR — kullanici
   * "bunlar benim yasadigim sey degil" deyip panelin tamamina guvenmez.
   *
   * Esik yalnizca yazim hatasi kolunu yonetiyor; alt dizge (`LIKE`) kolu
   * esikten bagimsiz calisiyor, yani yazarken gelen kismi eslesmeler
   * eksiksiz kaliyor.
   */
  benzerlikEsigi: 0.35,

  /**
   * Arama icin en az karakter (slug'a cevrildikten SONRA).
   *
   * Baslik acmanin alt siniri da 3 (`gonderi.ts` semasi). Daha kisasinda
   * alt dizge eslesmesi neredeyse her basligi getirir.
   */
  enAzKarakter: 3,

  /**
   * Gosterilecek en fazla oneri.
   *
   * ⚠️ 14.1'de "acik kalan" olarak birakilmisti; karar: 5.
   * Daha fazlasi secim yorgunlugu uretir ve panel kompozorun kendisini
   * asagi iter — kullanici hikayesini yazmaya geldi, liste taramaya degil.
   */
  enFazlaOneri: 5,

  /**
   * `/kesfet` ARAMASINDA gosterilecek en fazla sonuc (B4).
   *
   * ⚠️ Kompozor panelinden (5) FARKLI ve bilerek: orada panel hikaye yazma
   * akisinin ortasinda duruyor, uzun liste kompozoru asagi itiyor ve secim
   * yorgunlugu uretiyor. Burada ARAMAK zaten kullanicinin asil isi; kisa
   * liste "aradigim yok" hissi verir.
   */
  enFazlaSonuc: 20,

  /**
   * Tuslar arasi bekleme (ms).
   *
   * Her tusa vurusta sorgu atmak hem gereksiz hem de listeyi goz onunde
   * titretir. 250 ms yazmayi kesintiye ugratmadan tek bir sonuc veriyor.
   */
  bekleme: 250,
} as const;

/** Kendi arsivi — profil sayfasi (KANCA-DONGUSU.md 5.6 · B3). */
export const PROFIL = {
  /**
   * Bir listede gosterilecek en fazla kayit.
   *
   * ⚠️ SINIR SESSIZ DEGIL: fazlasi varsa ekran bunu soyluyor. Kendi
   * yazdiklarinin defterinde sessiz kesme, kullaniciya gecmisinin bir
   * kismini KAYBOLMUS gosterir — bu urunde kabul edilemez.
   *
   * Sayfalama henuz yok; bu sinir onun yerine gecen durust bir sinir.
   */
  enFazlaKayit: 100,
} as const;
