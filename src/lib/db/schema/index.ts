/**
 * Veritabani semasi.
 *
 * Kararlar ve gerekceleri: KARARLAR.md (ozellikle Bolum 9)
 * Urun tasarimi:           KANCA-DONGUSU.md
 *
 * ---------------------------------------------------------------------------
 * KIMLIK TABLOLARI — URETILDI (12 Eylul 2026)
 *
 * `user` / `session` / `account` / `verification` tablolari `kimlik.ts`
 * dosyasinda ve better-auth CLI tarafindan uretildi:
 *
 *     npx @better-auth/cli generate --config src/lib/auth/index.ts  *       --output src/lib/db/schema/kimlik.ts
 *
 * ELLE DUZENLEME. Yeniden uretilirse degisiklikler kaybolur; uygulama alanlari
 * `kullanici_profil` tablosunda tutuluyor (bkz. kullanici.ts).
 *
 * TUZAK: `npx auth@latest generate` (yeni CLI adi) `@/` yol takma adini
 * cozemiyor, MODULE_NOT_FOUND veriyor. Calisan komut yukaridaki.
 * ---------------------------------------------------------------------------
 */

export * from "./kimlik";
export * from "./ortak";
export * from "./kullanici";
export * from "./baslik";
export * from "./gonderi";
export * from "./moderasyon";
export * from "./bildirim";
export * from "./kisi-takip";
