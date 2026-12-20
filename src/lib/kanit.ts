import { KANIT } from "@/lib/yapilandirma";

/**
 * Sosyal kanit kurallari — saf mantik, veritabani yok.
 *
 * Ayri dosyada cunku `lib/sorgular/akis.ts` `server-only` ile korunuyor ve o
 * modul test ortamina import edilemiyor. Bu kural urunun en kritik
 * davranislarindan biri; test edilebilir kalmasi gerekiyor.
 */

/**
 * Ham sayiyi gosterilebilir kanit sayisina cevirir; esik altinda `null` doner.
 *
 * ⚠️ NEDEN ESIK VAR (Cialdini ch04 anti-deseni):
 * Az sayi sosyal kanit degil KARSI-kanittir. Bu urunde risk daha da buyuk —
 * amacimiz "sadece ben degilim" inancini kurmak. "Bunu yasayan 2 kisi" yazisi
 * tam tersini kanitlar: "demek gercekten sadece ben".
 *
 * Esik altindayken sayi yerine icerigin kendisi konusuyor.
 */
export function kanitSayisi(ham: number, esik: number): number | null {
  return ham >= esik ? ham : null;
}

/** Baslik listesindeki "Bunu yasayan X kisi" sayaci. */
export function baslikKaniti(ham: number): number | null {
  return kanitSayisi(ham, KANIT.baslikSayimEsigi);
}

/** Bir gonderinin "ben de" sayaci. */
export function bendeKaniti(ham: number): number | null {
  return kanitSayisi(ham, KANIT.bendeSayimEsigi);
}

/**
 * Bir hikayenin "bende olmadi" sayaci (KARARLAR.md 19).
 *
 * Ayni esik mantigi: az sayi burada da anlamsiz. "1 kiside olmadi" bir bilgi
 * degil, gurultu — ama hikayeyi yazan kisi onu bir hukum gibi okur.
 */
export function bendeOlmadiKaniti(ham: number): number | null {
  return kanitSayisi(ham, KANIT.bendeOlmadiSayimEsigi);
}

/** Ana ekranin haftalik kanit cumlesi — esik altinda cumle HIC gosterilmez. */
export function haftalikKanitGecerliMi(ham: number): boolean {
  return ham >= KANIT.haftalikSayimEsigi;
}

/**
 * YAZARA GOSTERILECEK SAYI — sifir yerine `null` (B3 · KANCA-DONGUSU 5.6).
 *
 * ⚠️ BU BIR ESIK DEGIL, BIR KORUMA.
 *
 * `kanitSayisi` okuyucuyu KARSI-KANITTAN koruyor ("bunu yasayan 2 kisi" →
 * "demek gercekten sadece ben"). Bu fonksiyon baska birini, YAZARI koruyor:
 * kendi hikayesinin altinda "0 yanit" goren kisiye "kimse seninle
 * ilgilenmedi" demis oluruz. Bu urunde en pahali hata bu — hikaye kartinin
 * en ustunde de ayni not yazili.
 *
 * Sifirin ustundeki her sayi gosteriliyor: "1 yanit" bir eksiklik beyani
 * degil, bir bulusmanin kaniti.
 */
export function sifirsizSayi(ham: number): number | null {
  return ham > 0 ? ham : null;
}
