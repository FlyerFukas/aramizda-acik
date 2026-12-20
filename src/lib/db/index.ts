import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleWs } from "drizzle-orm/neon-serverless";

import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL tanimli degil — .env.local dosyasini kontrol et.");
}

const baglantiAdresi = process.env.DATABASE_URL;

/**
 * IKI SURUCU, TEK VERITABANI (KARARLAR.md 20).
 *
 * Ikisi de ayni Neon veritabanina, ayni baglanti adresiyle baglaniyor. Yeni
 * paket, yeni servis, yeni ortam degiskeni YOK — `@neondatabase/serverless`
 * zaten ikisini birden iceriyor.
 *
 *   `db`       HTTP     tek gidis-donus, en hizlisi, Edge'de calisir
 *                       ISLEM (transaction) DESTEKLEMEZ
 *   `dbIslem`  WebSocket gercek islem: BEGIN / COMMIT / ROLLBACK
 *                       el sikismasi gerektirir, Edge'de kullanma
 *
 * ── HANGISINI SECECEKSIN ─────────────────────────────────────────────────
 *
 *   Okuma, ya da TEK yazma                       -> db
 *   Birkac yazma, ARALARINDA KARAR YOK           -> db.batch([...])
 *   Oku -> KARAR VER -> yaz  (veya kilit gerek)  -> dbIslem.transaction()
 *
 * Kural tek cumlede: **islemin ortasinda bir sey OKUYUP ona gore
 * dallaniyorsan** `dbIslem` gerekiyor. Dallanma yoksa `batch` yeter ve
 * daha hizlidir.
 */

/**
 * VARSAYILAN — okuma ve tek adimli yazma.
 *
 * Neon'un SQL-over-HTTP ucu. Tek sorgu tek istekte gidiyor; baglanti
 * el sikismasi yok. Bu urunde isteklerin buyuk cogunlugu (akis, baslik
 * sayfasi, bildirim listesi) tek sorgu, o yuzden varsayilan bu.
 *
 * ⚠️ `db.transaction()` CAGIRMA — bu surucu desteklemiyor, FIRLATIR. Ustelik
 * cogu eylem hatayi `catch` ile yutuyor: dugme sessizce hicbir sey yapmaz,
 * hata da gorunmez. 14 Eylul'de "bende olmadi" eklenirken tam bu yasandi ve
 * calisan "ben de" dugmesini de kirdi. Cok adimli yazma icin `db.batch()`
 * ya da `dbIslem` kullan.
 */
export const db = drizzleHttp(neon(baglantiAdresi), { schema });

/**
 * ISLEM GEREKTIREN YAZMALAR.
 *
 * Neon'un WebSocket ucu. `drizzle-orm/neon-serverless` gercek bir Postgres
 * oturumu aciyor, dolayisiyla `transaction()`, `SELECT ... FOR UPDATE` ve
 * oturum durumu calisiyor.
 *
 * NEDEN GEREKLI — teorik degil, yasanmis bir hata sinifi:
 * `yanit.ts` yanit satirini yaziyor, SONRA ayri bir istekte hikayenin
 * `ilk_yanit_zamani` alanini dolduruyor. Ikincisi duserse hikayenin altinda
 * yanit vardir ama alan bos kalir — hikaye "yanit bekleyenler" kuyrugunda
 * sonsuza kadar asili kalir ve `pnpm kuzey-yildizi` onu HAYALET sayar.
 * Kuzey yildizi (cevapsiz gonderi orani %0) dogrudan bozulur.
 *
 * ⚠️ NODE 22+ GEREKIYOR. Surucu kuresel `WebSocket`i kullaniyor; Node 22
 * oncesinde `ws` paketini `neonConfig.webSocketConstructor`a vermek gerekir.
 * `package.json` icindeki `engines` alani bunu Vercel'e de bildiriyor —
 * silme.
 *
 * ⚠️ EDGE'DE KULLANMA; Edge kodunda `db` kullan. (`proxy.ts` kaldirildi,
 * KARARLAR.md 50.3.)
 *
 * NOT: baglanti adresi `-pooler` ucunu gosteriyor (PgBouncer, islem kipi).
 * Islem kipi `BEGIN..COMMIT` suresince baglantiyi sabitliyor, dolayisiyla
 * islemler SORUNSUZ. Calismayan sey oturum boyu suren ozellikler:
 * LISTEN/NOTIFY ve islemler arasi tutulan danisma kilitleri. Ikisine de
 * ihtiyacimiz yok — canli bildirim Pusher uzerinden gidiyor.
 */
export const dbIslem = drizzleWs(new Pool({ connectionString: baglantiAdresi }), { schema });

export type VeritabaniTipi = typeof db;
export type IslemVeritabaniTipi = typeof dbIslem;
