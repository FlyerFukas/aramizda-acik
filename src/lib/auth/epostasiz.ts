/**
 * E-postasiz hesap — yalnizca kullanici adiyla kayit (KARARLAR.md 35).
 *
 * ── NEDEN YAPAY BIR ADRES ────────────────────────────────────────────────
 * better-auth 1.7.4'te e-postasiz kayit ucu YOK: kullanici adi eklentisi
 * yalnizca `/sign-in/username` ekliyor, kayit hala `/sign-up/email` ve
 * govdesinde `email: z.email()` ZORUNLU (node_modules'ta dogrulandi).
 *
 * Bu yuzden e-posta bos birakildiginda TESLIM EDILEMEZ bir adres uretiliyor.
 * `.invalid` RFC 2606 ile ayrilmis ust duzey alan adi: hicbir zaman
 * cozumlenmez, hicbir zaman kayit edilemez. Yanlislikla bir yabanciya e-posta
 * gitmesi YAPISAL OLARAK imkansiz.
 *
 * ⚠️ YEREL KISIM KULLANICI ADINDAN TURETILMIYOR — rastgele UUID.
 * Kullanici adindan turetilseydi ikinci bir alanda ayni bilgi tekrar ederdi
 * ve kullanici adi degistiginde ikisi ayrisirdi.
 *
 * ⚠️ BU DOSYA ISTEMCIDE DE CALISIYOR (kayit formu adresi burada uretiyor).
 * Sunucuya ozel hicbir sey import etme.
 */

/** Yapay adreslerin alani. Degistirirsen eski hesaplar tanınmaz — DEGISTIRME. */
export const EPOSTASIZ_ALAN = "kullanici-adi.invalid";

/** Bu adres e-postasiz bir hesaba mi ait? */
export function epostasizMi(eposta: string | null | undefined): boolean {
  return typeof eposta === "string" && eposta.toLowerCase().endsWith(`@${EPOSTASIZ_ALAN}`);
}

/** E-postasiz hesap icin teslim edilemez, benzersiz bir adres uretir. */
export function yapayEposta(): string {
  return `${crypto.randomUUID()}@${EPOSTASIZ_ALAN}`;
}
