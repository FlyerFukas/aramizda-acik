import "server-only";

import Pusher from "pusher";

import { BILDIRIM_OLAYI, kullaniciKanali } from "@/lib/pusher/kanal";

/**
 * Sunucu tarafi Pusher — canli bildirim teslimi.
 *
 * ⚠️ YOKLUGUNDA COKMEZ. Ortam degiskenleri eksikse `null` donuyor ve gonderim
 * sessizce atlaniyor. Sebep: bildirimin KALICI kaydi `bildirim` tablosunda;
 * Pusher yalnizca ANINDA teslim katmani. Pusher olmasa da kullanici bildirimi
 * sayfayi actiginda goruyor. Bu yuzden Pusher hatasi kullanicinin "ben de"
 * isaretini veya yanitini basarisiz kilmamali.
 */

let ornek: Pusher | null | undefined;

function pusherAl(): Pusher | null {
  if (ornek !== undefined) return ornek;

  const appId = process.env.PUSHER_APP_ID;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const secret = process.env.PUSHER_SECRET;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

  if (!appId || !key || !secret || !cluster) {
    ornek = null;
    return null;
  }

  ornek = new Pusher({ appId, key, secret, cluster, useTLS: true });
  return ornek;
}

/** Canli bildirim yollar. Hata firlatmaz — cagiran akisi bozmamali. */
export async function canliBildirimYolla(kullaniciKimlik: string, yuk: unknown): Promise<void> {
  const pusher = pusherAl();
  if (!pusher) return;

  try {
    await pusher.trigger(kullaniciKanali(kullaniciKimlik), BILDIRIM_OLAYI, yuk);
  } catch (hata) {
    // KVKV: hata nesnesi kanal adini (yani kullanici kimligini) tasiyabiliyor.
    // Uretimde yalnizca hata turu loglanir.
    console.error(
      "[pusher] canli bildirim yollanamadi:",
      process.env.NODE_ENV === "production" ? (hata as Error)?.name : hata,
    );
  }
}

/** Pusher yapilandirilmis mi — yetki ucunun ve istemcinin ortak kontrolu. */
export function pusherHazirMi(): boolean {
  return pusherAl() !== null;
}

/** Ozel kanal yetkilendirmesi — `/api/pusher/yetki` icin. */
export function kanalYetkilendir(soketKimlik: string, kanal: string): string | null {
  const pusher = pusherAl();
  if (!pusher) return null;
  return JSON.stringify(pusher.authorizeChannel(soketKimlik, kanal));
}
