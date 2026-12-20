import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Hiz sinirlari (KARARLAR.md Bolum 2, Katman 1).
 *
 * NEDEN SART: Server Action'lar dogrudan POST istegiyle cagrilabiliyor —
 * arayuzden gecmek zorunda degiller. Oturum kontrolu kimin yaptigini
 * dogruluyor, hiz siniri NE KADAR yaptigini siniriyor. Ikisi ayri isler.
 *
 * Bu urunde ozellikle onemli: "basligi herkes acabilir" ve kademe kisiti
 * kapali. Bir bot gecede binlerce sahte baslik acabilir.
 */

let redis: Redis | null = null;

export function redisBaglantisi(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  redis ??= new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
  return redis;
}

/**
 * Kayan pencere sinirlayici uretir.
 *
 * Upstash tanimli degilse `null` doner ve cagiran taraf siniri ATLAR.
 * Gelistirme ortaminda Redis yoksa uygulama calismaya devam etsin diye;
 * uretimde degiskenler her zaman tanimli.
 */
function sinirlayici(anahtar: string, adet: number, pencere: `${number} ${"s" | "m" | "h"}`) {
  const baglanti = redisBaglantisi();
  if (!baglanti) return null;

  return new Ratelimit({
    redis: baglanti,
    limiter: Ratelimit.slidingWindow(adet, pencere),
    prefix: `aramizda:${anahtar}`,
    analytics: false,
  });
}

/**
 * Sinir degerleri — KARARLAR.md Bolum 2, Katman 1.
 *
 * Sayilar bilerek cömert: kirilgan andaki gercek kullaniciyi engellemek,
 * bir botu engellemekten daha pahali. Amac otomasyonu yavaslatmak, insani
 * durdurmak degil.
 */
const SINIRLAR = {
  /** "Ben de" isaretleme, "iyi geldi", yanit oyu — dakikada 60. */
  bende: () => sinirlayici("bende", 60, "1 m"),
  /** Hikaye/yanit yazma — dakikada 5. */
  gonderi: () => sinirlayici("gonderi", 5, "1 m"),
  /**
   * ANONIM hikaye yazma — dakikada 2. (KARARLAR.md 9.4)
   *
   * ⚠️ AYRI VE DAHA SIKI, bilerek. 9.4: "Anonim gonderide hiz sinirlari daha
   * siki." Gerekce: anonimlik bu urunde VARSAYILAN ACIK ve dogru olan bu —
   * ama ayni zamanda kotuye kullanimin en ucuz yolu. Adi gorunen bir kisinin
   * yazdigi seyin sosyal bir maliyeti var; anonim yazanin yok.
   *
   * Sinir, `gonderi` sinirina EK olarak uygulaniyor (ikisi birden gecmeli),
   * cunku ayri anahtarlar ayri pencereler tutuyor.
   *
   * Sayi yine de comert: kirilgan andaki gercek kullaniciyi engellemek, bir
   * botu engellemekten pahali. Dakikada 2 anonim hikaye, insan hizinin
   * uzerinde.
   */
  anonimGonderi: () => sinirlayici("anonim-gonderi", 2, "1 m"),
  /**
   * YENI MISAFIR KIMLIGI (KARARLAR.md 46.5) — IP basina saatte 5.
   *
   * Uyeliksiz "ben de" icin misafir kimligi cerezde; cerezi silen yeni bir
   * misafir olur ve sayaci bir kez daha artirabilir. Bu sinir o dongunun
   * FRENI: ayni agdan saatte en fazla bes yeni kimlik. Bir yurt ya da kampus
   * agi arkasindaki gercek insanlar icin comert, bir betik icin dar.
   */
  misafirKimlik: () => sinirlayici("misafir-kimlik", 5, "1 h"),
  /** Baslik acma — saatte 10. */
  baslik: () => sinirlayici("baslik", 10, "1 h"),
  /**
   * Sikayet — saatte 20.
   *
   * ⚠️ §18.6 ILE BIRLIKTE ONEM KAZANDI: sikayet artik OTOMATIK GIZLEME
   * tetikliyor. Ayni kisi ayni icerigi iki kez bildiremiyor (`sikayet_essiz`),
   * yani tek bir hesap bir icerigi tek basina susturamiyor — ama cok sayida
   * icerige sikayet serpiştirmek hala bir saldiri bicimi. Ayri ve dar pencere.
   */
  sikayet: () => sinirlayici("sikayet", 20, "1 h"),

  /**
   * Moderator islemleri — dakikada 60.
   *
   * ⚠️ MODERATOR DE SINIRLI, ve bu bir guvensizlik degil savunma: ele
   * gecirilmis bir moderator hesabi betikle yuzlerce icerigi gizleyebilir.
   * Sayi comert — gercek bir moderasyon oturumunda dakikada 60 islem
   * insan hizinin cok uzerinde, yani mesru kullanimi engellemiyor.
   */
  moderasyon: () => sinirlayici("moderasyon", 60, "1 m"),

  /**
   * Okuma uclari (baslik aramasi, akisin sonraki partisi) — OTURUMLU,
   * dakikada 120.
   *
   * Anahtar kullanicinin kendisi, yani sinir gercekten KISI BASINA.
   * Sayi comert cunku arama kullanici YAZARKEN kosuyor: 250 ms beklemeyle
   * bile hizli yazan biri dakikada 40-50 istek uretebilir.
   */
  okuma: () => sinirlayici("okuma", 120, "1 m"),

  /**
   * Ayni ucler, OTURUMSUZ — dakikada 1200, yani on kat.
   *
   * ⚠️ FARK BIR CÖMERTLIK DEGIL, CGNAT GERCEGI.
   *
   * Oturumsuzda elimizde yalnizca IP var ve IP bu hedef kitlede TEK KISI
   * DEMEK DEGIL: Turkiye'de mobil operatorler CGNAT kullaniyor, binlerce
   * abone tek cikis IP'sinden geliyor. Universite aglari, yurtlar, kafeler
   * de oyle — hedef kitle 18-32, yani tam bu aglarin arkasindakiler.
   *
   * Paylasimli IP'ye kisi basina sinir uygulamak, bir kullanicinin butun
   * operatorun kotasini yemesi demek ve ariza SESSIZ: arama paneli acilmaz,
   * akis yuklenmez, hicbir hata gorunmez.
   *
   * Bu sayi bir KORUMA degil bir FREN — tek bir betigi yavaslatiyor, bir
   * operatoru durdurmuyor. Gercek kotuye kullanim korumasi yazma uclarinda
   * (oturum + kisi basina sinir), ve okuma uclari zaten yalnizca herkese
   * acik icerik donduruyor.
   */
  okumaPaylasimli: () => sinirlayici("okuma-paylasimli", 1200, "1 m"),
} as const;

export type SinirTuru = keyof typeof SINIRLAR;

/**
 * Sinir kontrolu. `true` = izin var.
 *
 * Upstash tanimli degilse her zaman `true` doner (gelistirme kolayligi).
 */
export async function sinirKontrol(tur: SinirTuru, kimlik: string): Promise<boolean> {
  const sinir = SINIRLAR[tur]();
  if (!sinir) return true;

  const { success } = await sinir.limit(kimlik);
  return success;
}
