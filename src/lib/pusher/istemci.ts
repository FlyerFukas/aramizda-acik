"use client";

import PusherJs from "pusher-js";

/**
 * Tarayici tarafi Pusher baglantisi.
 *
 * TEK ORNEK: her bilesen kendi baglantisini acsaydi ayni sekmeden birden fazla
 * soket acilirdi. Pusher ucretsiz plani es zamanli baglanti sayiyor.
 *
 * ⚠️ ANAHTAR YOKSA `null` DONER, HATA FIRLATMAZ. Canli katman olmadan da
 * bildirimler calisiyor (kalici tablo + sayfa yenileme). Yapilandirilmamis bir
 * ortamda uygulamanin cokmesi kabul edilemez.
 */

let ornek: PusherJs | null | undefined;

export function pusherIstemci(): PusherJs | null {
  if (ornek !== undefined) return ornek;

  // DIKKAT: `NEXT_PUBLIC_` degiskenleri derleme aninda koda gomuluyor; degisken
  // uzerinden dinamik okunamaz, tam adiyla yazilmak zorunda.
  const anahtar = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const kume = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

  if (!anahtar || !kume) {
    ornek = null;
    return null;
  }

  ornek = new PusherJs(anahtar, {
    cluster: kume,
    // Ozel kanal imzasi bu uctan aliniyor; oturumu orada dogruluyoruz.
    authEndpoint: "/api/pusher/yetki",
  });

  return ornek;
}
