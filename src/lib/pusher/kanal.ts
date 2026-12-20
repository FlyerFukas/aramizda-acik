/**
 * Kanal adi ve olay adi — sunucu ve istemci ORTAK kullaniyor.
 *
 * Ayri dosyada cunku `sunucu.ts` `server-only`; istemci bileseni oradan import
 * edemez. Kanal adi iki tarafta ayri ayri yazilsaydi, birinde yapilan bir
 * degisiklik digerini sessizce bozardi — abone olunan kanal ile yayin yapilan
 * kanal tutmaz, bildirim hic gelmez ve hicbir yerde hata gorunmez.
 */

/**
 * `private-` oneki ZORUNLU: Pusher yalnizca bu onekli kanallarda yetkilendirme
 * istiyor. Onek olmadan kanal herkese acik olur ve kullanici kimligini bilen
 * herkes o kisinin bildirimlerini dinleyebilir.
 */
export function kullaniciKanali(kullaniciKimlik: string): string {
  return `private-kullanici-${kullaniciKimlik}`;
}

export const BILDIRIM_OLAYI = "bildirim";
