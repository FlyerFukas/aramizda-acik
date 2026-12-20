import "server-only";

import { redisBaglantisi } from "@/lib/hiz-siniri";

/**
 * KAYNAK SAYACI (KARARLAR.md 51.7) — sticker'dan siteye kac acilis geldi.
 *
 * QR `/?k=sticker`. Yalnizca IZINLI listedeki deger sayiliyor; gerisi
 * sessizce yok sayiliyor (biri `?k=<rastgele>` ile anahtar uretemesin).
 *
 * ⚠️ KISIYE DAIR HICBIR SEY YAZILMIYOR: IP, cerez, oturum yok. Anahtar
 * `aramizda:kaynak:<ad>:<gun>`, deger bir tam sayi, 120 gun sonra siliniyor.
 * Ayni kisinin sayfayi yenilemesi de sayiliyor: bu "kac kisi" degil, "kac
 * acilis".
 */
/**
 * 63: afis cesitleri AYRI kod tasiyor (`?k=afis1`...): hangi basligin daha cok
 * okutuldugu boyle olculuyor. Instagram biyografisindeki baglanti `?k=ig`.
 */
export const KAYNAKLAR = ["sticker", "afis1", "afis2", "afis3", "ig"] as const;
export type Kaynak = (typeof KAYNAKLAR)[number];

export function kaynakGecerliMi(deger: unknown): deger is Kaynak {
  return typeof deger === "string" && (KAYNAKLAR as readonly string[]).includes(deger);
}

/** Istanbul takvim gunu, `YYYY-AA-GG`. */
export function istanbulGunu(tarih: Date): string {
  return tarih.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

const anahtar = (kaynak: Kaynak, gun: string) => `aramizda:kaynak:${kaynak}:${gun}`;

/**
 * ⚠️ YALNIZCA GERCEK SAYFA ACILISI (2 Ekim, Furkan: "tek acilista 2 sayiyor").
 * Sayfa acilinca ayni adres bir de sayfa verisi (RSC) olarak cekiliyor ve
 * ikisi de ana sayfayi calistiriyordu. Tarayicinin belge istegi
 * `Sec-Fetch-Dest: document` gonderir; RSC ve on yukleme istekleri sayilmaz.
 */
export function sayilacakIstekMi(basliklar: Headers): boolean {
  return (
    basliklar.get("sec-fetch-dest") === "document" &&
    !basliklar.has("rsc") &&
    !basliklar.has("next-router-prefetch") &&
    !basliklar.has("sec-purpose") &&
    basliklar.get("purpose") !== "prefetch"
  );
}

export async function kaynakSay(deger: unknown, basliklar: Headers): Promise<void> {
  if (!kaynakGecerliMi(deger) || !sayilacakIstekMi(basliklar)) return;
  const redis = redisBaglantisi();
  if (!redis) return;
  const a = anahtar(deger, istanbulGunu(new Date()));
  await redis.incr(a);
  await redis.expire(a, 60 * 60 * 24 * 120);
}

/** Son `gunSayisi` gunun acilislari, eskiden yeniye. Redis yoksa bos. */
export async function kaynakGunleri(
  kaynak: Kaynak,
  gunSayisi = 14,
): Promise<{ gun: string; sayi: number }[]> {
  const redis = redisBaglantisi();
  const gunler = Array.from({ length: gunSayisi }, (_, i) =>
    istanbulGunu(new Date(Date.now() - (gunSayisi - 1 - i) * 86_400_000)),
  );
  if (!redis) return gunler.map((gun) => ({ gun, sayi: 0 }));
  const degerler = await redis.mget<(number | string | null)[]>(
    ...gunler.map((g) => anahtar(kaynak, g)),
  );
  return gunler.map((gun, i) => ({ gun, sayi: Number(degerler[i] ?? 0) }));
}
