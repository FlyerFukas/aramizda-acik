/**
 * Takip bildirimi fan-out islerini TAHLIYE eder.
 *
 * Calistir:  pnpm takip-isleri
 *
 * ── NEDEN VAR ──────────────────────────────────────────────────────────────
 *
 * Fan-out artik paylasim isteginin icinde degil (KARARLAR.md 25.4): paylasim
 * aninda `takip_bildirim_isi` tablosuna TEK satir yaziliyor, bildirimler ayri
 * bir adimda, imlecle ilerleyerek uretiliyor.
 *
 * O adim bugun `/bildirimler` render'inda kendiliginden kosuyor. Ama iki
 * durumda elle tetiklemek gerekiyor:
 *
 *   1. GELISTIRME — kimse `/bildirimler` acmadan fan-out'u gormek istedigimizde.
 *   2. IS CALISTIRICI GELDIGINDE — bu betik cron'un cagiracagi seyin ta kendisi.
 *      Yeni kod yazilmayacak, yalnizca tetikleyici degisecek.
 *
 * ⚠️ KAPILARI ATLAMAZ. `takipIsleriniIsle` her alici icin `bildirimOlustur`
 * cagiriyor; engelleme, geri alma penceresi, sessiz saat ve haftalik proaktif
 * kota tek tek isliyor. Bu betigin "hepsini gonder" gibi bir kipi YOK ve
 * olmamali: `takip_baslik` proaktif bir tur, kotayi atlayan bir tahliye
 * kullanicinin haftasini urunun kendi durtusuyle doldururdu.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function ana() {
  const { takipIsleriniIsle } = await import("../src/lib/bildirim/takip");

  /**
   * Elle calistirmada sinir yuksek: burasi bir kullanici istegi degil.
   * Sayfa render'indaki varsayilanlar (5 is · 50 alici) kucuk tutuluyor
   * cunku orada baska birinin istegine takili kosuyor.
   */
  const sayi = await takipIsleriniIsle(100, 500);

  console.log(`\n  ${sayi} bildirim uretilmesi denendi.`);
  console.log("  Kapilarin hangisinin calistigini gormek icin: pnpm bildirim-durum\n");
}

void ana();
