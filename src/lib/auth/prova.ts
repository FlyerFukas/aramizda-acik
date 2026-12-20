/**
 * CANLI PROVA ANAHTARLARI (KARARLAR.md 40).
 *
 * ⚠️ `server-only` YOK, bilerek: `auth/index.ts` bunu import ediyor ve o
 * dosya Next disinda da yukleniyor (better-auth CLI, `pnpm test-hesap`) —
 * orada `server-only` hata firlatir. Degiskenler zaten istemciye gomulmuyor
 * (`NEXT_PUBLIC_` degil); istemci degeri yalnizca sayfanin gectigi prop'tan
 * goruyor.
 *
 *   CAPTCHA_KAPALI=1       Turnstile gecici olarak kapali. Canlida alan
 *                          adi widget'a eklenmemisken (Cloudflare `110200`)
 *                          kayit HER ZAMAN reddediliyordu; 40'ta boyle
 *                          acildi, alan adi eklenince degisken silindi.
 *
 * ⚠️ `KAYIT_EPOSTA_KAPALI` ARTIK YOK (44.1). E-posta alani her zaman
 * gorunuyor ama istege bagli; yazan da dogrulama beklemeden giris yapiyor,
 * yani alani gizleyecek bir sebep kalmadi.
 *
 * ⚠️ VARSAYILAN GUVENLI. Degisken yoksa captcha ACIK — yani unutulmus bir
 * degisken korumayi kapatmaz, yalnizca acik birakilmis bir degisken kapatir.
 *
 * ⚠️ `NEXT_PUBLIC_` DEGIL, BILEREK. Istemcide okunan degisken derleme anina
 * gomuluyor ve onbellekli derlemede eski deger kalabiliyor (Vercel tuzagi 4).
 * Bu anahtarlari sunucu sayfasi okuyor ve forma prop olarak geciyor; deger
 * her istekte taze.
 */
export function captchaAcikMi(): boolean {
  return process.env.CAPTCHA_KAPALI !== "1";
}
