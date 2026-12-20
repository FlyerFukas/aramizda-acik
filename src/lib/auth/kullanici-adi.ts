/**
 * KULLANICI ADI KURALLARI (KARARLAR.md 44.2) — "takma ad kisiye ozel".
 *
 * Benzersizlik veritabaninda (`user_username_unique`, kucuk harfe
 * cevrilmis ad uzerinde). Bu dosya ONA ek iki kural koyuyor:
 *
 *   1. Bicim: harf, rakam, alt cizgi, nokta; 3-24 karakter. ASCII — Turkce
 *      harfler bilerek yok: "ı" ile "i" gorunuste ayni, iki ayri hesap
 *      ayni adla gorunebilirdi.
 *   2. AYRILMIS adlar: resmi hesabi ya da yonetimi taklit edebilecek adlar.
 *      "aramizda" GECEN her ad ayrilmis ("aramizda_destek" gibi).
 *
 * ⚠️ `server-only` YOK: better-auth CLI ve betikler `auth/index.ts`i Next
 * disinda yukluyor (prova.ts ile ayni gerekce).
 */
export const KULLANICI_ADI_DESENI = /^[a-zA-Z0-9_.]{3,24}$/;

const AYRILMIS = new Set([
  "admin",
  "administrator",
  "yonetici",
  "yonetim",
  "moderator",
  "moderasyon",
  "mod",
  "resmi",
  "official",
  "destek",
  "support",
  "sistem",
  "system",
  "root",
]);

/** Yalnizca bicim. better-auth `usernameValidator`i bu: GIRISTE de kosuyor. */
export function kullaniciAdiBicimdeMi(ad: string): boolean {
  return KULLANICI_ADI_DESENI.test(ad);
}

/** Resmi hesabi ya da yonetimi taklit eden ad. YALNIZCA yeni ad alinirken. */
export function ayrilmisAdMi(ad: string): boolean {
  const kucuk = ad.toLowerCase();
  return kucuk.includes("aramizda") || AYRILMIS.has(kucuk.replace(/[_.]/g, ""));
}

/** Yeni bir ad alinabilir mi: bicim + ayrilmis degil. */
export function kullaniciAdiGecerliMi(ad: string): boolean {
  return kullaniciAdiBicimdeMi(ad) && !ayrilmisAdMi(ad);
}

/**
 * ⚠️ AYRILMIS AD YALNIZCA BU YOLLARDA (KARARLAR.md 50.1).
 *
 * Eskiden ayrilmis ad kurali `usernameValidator`daydi; better-auth onu
 * `/sign-in/username`de de calistiriyor (`plugins/username/index.mjs`) ve
 * kural konmadan ONCE acilmis `admin` hesabi giris yapamadi: 422 "Bu ad
 * kullanilamiyor". Kural yeni ad alinan uc yola tasindi; giris hic
 * gormuyor. (`/admin/*` uclari bilerek disarida: yonetici koyabilir.)
 */
export const YENI_AD_YOLLARI: readonly string[] = [
  "/sign-up/email",
  "/is-username-available",
  "/update-user",
];

/**
 * GORUNEN AD KILIDI (KARARLAR.md 44.2).
 *
 * Arayuzun her yerinde gorunen `displayUsername`. better-auth onu
 * benzersizlik denetimi OLMADAN kabul ediyor: `/sign-up/email`e
 * `username: "x", displayUsername: "furkan"` gonderen biri "furkan" diye
 * gorunurdu, "furkan" adli gercek kisi dururken. `/update-user` da ayni.
 *
 * Kural: gorunen ad kullanici adinin YALNIZCA buyuk/kucuk harf farkli hali
 * olabilir ("Furkan" ↔ "furkan" olur, "furkan2" olmaz). Benzersiz olan
 * kullanici adi; gorunen ad onun golgesi. `name` de ayni degeri aliyor
 * (35.1: gercek ad hic sorulmaz).
 *
 * Doner:
 *   - `undefined`: ad alanlarina dokunulmuyor, veri aynen gecsin.
 *   - `false`: REDDET. Kullanici adi olmadan gorunen ad/ad degisikligi.
 *     ⚠️ Alani veriden cikarmak YETMEZ: better-auth kancanin dondurdugunu
 *     asil veriyle BIRLESTIRIYOR (`with-hooks.mjs`: `{...actualData,
 *     ...result.data}`), cikarilan alan yerinde kalirdi. `false` guncellemeyi
 *     tumden durduruyor; arayuzde bu istegi atan bir yol yok.
 *   - nesne: asil verinin UZERINE yazilacak alanlar.
 */
export function gorunenAdKilidi(
  veri: Record<string, unknown>,
): Record<string, unknown> | false | undefined {
  if (!("displayUsername" in veri) && !("name" in veri) && !("username" in veri)) return;

  const { username, displayUsername: istenen } = veri;
  if (typeof username !== "string") return false;

  const gorunen =
    typeof istenen === "string" && istenen.toLowerCase() === username.toLowerCase()
      ? istenen
      : username;
  return { displayUsername: gorunen, name: gorunen };
}
