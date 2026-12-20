import "server-only";
import { and, desc, gte, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik } from "@/lib/db/schema";
import { routing } from "@/i18n/routing";
import { dilliYol } from "@/i18n/yol";
import { INDEXNOW_ANAHTARI } from "@/lib/seo";
import { siteAdresi } from "@/lib/site";
import { slugYolu } from "@/lib/slug";

/**
 * IndexNow (KARARLAR.md 73.5): Bing, Yandex, Seznam, Naver ayni ucu
 * paylasiyor; birine bildirilen adres digerlerine de gidiyor. Google
 * IndexNow KULLANMIYOR; Google icin site haritasi yeterli.
 *
 * ⚠️ NEDEN PAYLASIM ANINDA DEGIL DE GUNLUK CRON'DA:
 * Yeni hikayenin bir geri alma penceresi var (`geriAlmaBitis`). Paylasim
 * aninda bildirseydik, kisi "vazgectim" dediginde metin coktan Bing'in
 * kuyrugunda olurdu. Gunde bir toplu bildirim hem bu pencereyi geciyor hem
 * de arama motoruna "ayni adresi her yazida tekrar gonderme" kuralina uyuyor.
 *
 * Anahtar gizli DEGIL: `public/<anahtar>.txt` herkese acik, sahipligi o
 * dosya kanitliyor.
 */
const UC = "https://api.indexnow.org/indexnow";
/** Protokol siniri istek basina 10.000 adres; bizde cok altinda. */
const ISTEK_SINIRI = 10_000;

/** Son `saat` icinde hareket goren basliklarin TUM dillerdeki adresleri. */
export async function tazeBaslikAdresleri(saat = 26): Promise<string[]> {
  const esik = new Date(Date.now() - saat * 60 * 60 * 1000);
  const satirlar = await db
    .select({ kimlik: baslik.kimlik, metin: baslik.metin })
    .from(baslik)
    .where(and(isNull(baslik.silinmeTarihi), gte(baslik.sonHareketTarihi, esik)))
    .orderBy(desc(baslik.sonHareketTarihi))
    .limit(ISTEK_SINIRI / routing.locales.length);

  const kok = siteAdresi();
  return satirlar.flatMap((b) =>
    routing.locales.map(
      (dil) => `${kok}${dilliYol(dil, `/baslik/${slugYolu(b.metin, b.kimlik)}`)}`,
    ),
  );
}

export type IndexNowSonuc = { gonderilen: number; durum: number | null; atlandi?: string };

/** Adres listesini IndexNow'a gonderir. Bos listede istek atmiyor. */
export async function indexNowBildir(adresler: string[]): Promise<IndexNowSonuc> {
  if (adresler.length === 0) return { gonderilen: 0, durum: null, atlandi: "bos liste" };

  const kok = siteAdresi();
  /**
   * Yerelde ve onizlemede ASLA: yerel veritabani canliyla ayni (HANDOFF),
   * `localhost` adresleri IndexNow'a gitmesin.
   */
  if (!kok.startsWith("https://") || process.env.VERCEL_ENV !== "production") {
    return { gonderilen: 0, durum: null, atlandi: "canli degil" };
  }

  const yanit = await fetch(UC, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(kok).host,
      key: INDEXNOW_ANAHTARI,
      keyLocation: `${kok}/${INDEXNOW_ANAHTARI}.txt`,
      urlList: adresler.slice(0, ISTEK_SINIRI),
    }),
  });

  // 200 ve 202 basari; 4xx'i gunluge yaz, cron'u dusurme.
  if (!yanit.ok) console.warn(`[indexnow] ${yanit.status}: ${await yanit.text()}`);
  return { gonderilen: Math.min(adresler.length, ISTEK_SINIRI), durum: yanit.status };
}
