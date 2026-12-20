/**
 * RESMI HESAP VE "GUNUN SORUSU" (KARARLAR.md 42.2).
 *
 * Platform bos gorunmesin diye akisa bir SORU birakiliyor: cron gunde uc
 * kez bakiyor, ama soru ancak son sorudan beri akisa yeterince hikaye
 * dustuyse yaziliyor (45.3).
 * Sahte isimli bot DEGIL (42): yazar acikca "Aramizda", kartta "resmi"
 * etiketi, "Ben de" / "Tanidik gelmedi" yok. Kimse onu gercek bir kisinin
 * hikayesi sanmiyor; yalnizca yazmaya davet ediyor.
 *
 * ⚠️ Resmi gonderiler kanit sayisina, yanit kuyruguna ("Sen buradayken") ve
 * benzer hikayelere GIRMEZ: bir soru "bunu yasayan N kisi" degildir.
 */
export const RESMI_KULLANICI_KIMLIK = "aramizda_resmi";
export const RESMI_KULLANICI_ADI = "aramizda";
export const RESMI_GORUNEN_AD = "Aramızda Kalsın";

export const GUNUN_SORUSU_BASLIK = "Günün sorusu";
export const GUNUN_SORUSU_SLUG = "gunun-sorusu";

/** Iki soru arasi en az bu kadar saat — cron iki kez tetiklenirse cift yazmasin. */
export const SORU_ARALIGI_SAAT = 6;

/**
 * ICERIK KAPISI (KARARLAR.md 45.3): son sorudan beri akisa en az bu kadar
 * ana hikaye dusmeden yeni soru YAZILMAZ.
 *
 * ⚠️ NEDEN. Kapi yokken bot saatle calisiyordu: 30 Eylul'de son sorudan beri
 * akisa SIFIR hikaye dusmustu ve 24 saatte uc soru yazilmisti. Icerik
 * gelmeyince akisin tepesi soru doluyor, urun "kimse yazmiyor, bot
 * konusuyor" gibi okunuyordu. Kapi akistaki soru oranini en fazla 1/10'da
 * tutuyor.
 */
export const SORU_ICIN_HIKAYE_ESIGI = 10;

export type SoruKarari =
  | { durum: "yaz" }
  | { durum: "erken"; sonSoru: Date }
  | { durum: "icerikBekleniyor"; yeniHikaye: number; esik: number };

/**
 * Yeni soru yazilsin mi? SAF fonksiyon: veritabani `gunun-sorusu.ts`te,
 * karar burada ve testle kilitli (`gunun-sorusu-kapisi.test.ts`).
 *
 * Sira onemli: once zaman (cift tetiklenen cron), sonra icerik.
 */
export function soruKarari(
  sonSoru: Date | null,
  /** Son sorudan SONRA akisa dusen, resmi olmayan gorunur ana hikaye sayisi. */
  yeniHikaye: number,
  simdi: Date,
): SoruKarari {
  // Hic soru yoksa (ilk calisma) kapi yok: akista zaten soru yok.
  if (!sonSoru) return { durum: "yaz" };
  if (simdi.getTime() - sonSoru.getTime() < SORU_ARALIGI_SAAT * 3600_000) {
    return { durum: "erken", sonSoru };
  }
  if (yeniHikaye < SORU_ICIN_HIKAYE_ESIGI) {
    return { durum: "icerikBekleniyor", yeniHikaye, esik: SORU_ICIN_HIKAYE_ESIGI };
  }
  return { durum: "yaz" };
}

export function resmiMi(yazarKimlik: string | null | undefined): boolean {
  return yazarKimlik === RESMI_KULLANICI_KIMLIK;
}

/**
 * Soru havuzu — sirayla donuyor (yazilmis soru sayisi mod havuz boyu).
 *
 * Ton kurallari: davet, dayatma degil; yargi yok; "paylas" degil "anlat";
 * cevabi basari hikayesine cagiran soru yok (anti-LinkedIn). Agir konulara
 * (kendine zarar, istismar) soru ile cagirilmiyor.
 */
export const SORULAR: readonly string[] = [
  "Bu hafta seni en çok ne yordu?",
  'En son ne zaman "bunu bir tek ben yaşıyorum" dedin?',
  "Kimseye söyleyemediğin küçük bir hayal kırıklığın var mı?",
  "Vazgeçtiğin ama hâlâ aklına gelen bir şey hangisi?",
  "Ailene anlatamadığın bir şey var mı?",
  "Bu ay planladığın gibi gitmeyen şey neydi?",
  "Birinin sana söylemesini istediğin cümle ne olurdu?",
  "En son hangi reddedilme seni beklediğinden çok etkiledi?",
  "Başkalarını izlerken kendini geride hissettiğin an hangisiydi?",
  "Sınav, mülakat ya da başvuru: son tökezlediğin kapı hangisiydi?",
  "Bir arkadaşlığın sessizce bittiğini ne zaman fark ettin?",
  "Utandığın ama aslında çok insanın yaşadığını düşündüğün bir şey var mı?",
  "Bugün seni en çok ne düşündürdü?",
  "Keşke daha önce bilseydim dediğin bir şey var mı?",
  "Yalnız hissettiğin en kalabalık an hangisiydi?",
  "Bu yıl kendinden beklediğin ama olmayan şey neydi?",
  "Para yüzünden vazgeçtiğin bir şey oldu mu?",
  "Bir ilişkide en çok neyi yanlış anlaşıldığını düşünüyorsun?",
  "Hâlâ kendine kızdığın bir karar var mı?",
  "Şu an içinden geçip de kimseye yazmadığın şey ne?",
  "Başarısız sayılan ama sana bir şey öğreten bir anın var mı?",
];

export function siradakiSoru(yazilmisSoruSayisi: number): string {
  return SORULAR[yazilmisSoruSayisi % SORULAR.length]!;
}
