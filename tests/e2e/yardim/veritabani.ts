import { config } from "dotenv";

config({ path: ".env.local" });

/**
 * E2E'den VERITABANI OKUMA — yalnizca gorunmeyen durumu dogrulamak icin.
 *
 * ⚠️ NEDEN GEREKLI: bu urunun en onemli alani ekranda GORUNMUYOR.
 * `gonderi.ilk_yanit_zamani` kuzey yildizinin ta kendisi ("cevapsiz gonderi
 * orani %0") ama hicbir yerde basilmiyor. Yanlis olmasi sessiz: hikaye
 * yanit kuyruguna bir daha girmez, kimse fark etmez, `pnpm kuzey-yildizi`
 * hayalet sayar.
 *
 * Arayuzden dolayli olarak olculebilir mi? Hayir — kuyruga dusme esigi 30
 * DAKIKA (`YANIT_GARANTISI.kuyrugaDusmeDakika`), yani yeni yazilmis bir
 * hikaye kuyrukta zaten gorunmuyor. Alani dogrulamanin baska yolu yok.
 *
 * ⚠️ KURAL: buradan YALNIZCA OKUNUR. Test verisini SQL ile kurmak ya da
 * temizlemek, uygulamanin kendi kurallarini (sayac yeniden hesaplama,
 * engelleme suzgeci, kapilar) atlamak demek — 19 Eylul'de ham SQL ile
 * silinen bir yanit tam da bu yuzden hayalet birakti.
 *
 * ⚠️ `src/lib/sorgular/*` BURAYA IMPORT EDILEMEZ: hepsi `server-only`
 * tasiyor ve Node baglaminda firlatiyor. `@/lib/db` tasimiyor.
 */

type Satir = Record<string, unknown>;

/**
 * ⚠️ `sql.query(...)`, `sql\`...\`` DEGIL.
 *
 * `neon()` bir etiketli-sablon fonksiyonu donduruyor; onu duz string ile
 * cagirmak TypeScript'te de calisma aninda da yanlis. Parametreli duz
 * sorgu icin ayri bir giris var: `query(metin, parametreler)` — `$1`, `$2`
 * yer tutucularini kendisi bagliyor (string birlestirme YOK).
 */
async function sorgu(metin: string, parametreler: unknown[] = []): Promise<Satir[]> {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);
  return (await sql.query(metin, parametreler)) as Satir[];
}

/** Bir hikayenin kuzey yildizi alanlari — gorunmeyen ama belirleyici durum. */
export async function hikayeDurumu(govdeParcasi: string): Promise<{
  kimlik: string;
  ilkYanitZamani: Date | null;
  yanitSayisi: number;
  bendeSayisi: number;
} | null> {
  const [satir] = await sorgu(
    `select kimlik, ilk_yanit_zamani, yanit_sayisi, bende_sayisi
     from gonderi
     where ust_gonderi_kimlik is null and silinme_tarihi is null
       and coalesce(govde, tek_cumle, '') like $1
     order by olusturma_tarihi desc limit 1`,
    [`%${govdeParcasi}%`],
  );

  if (!satir) return null;

  return {
    kimlik: String(satir.kimlik),
    ilkYanitZamani: satir.ilk_yanit_zamani ? new Date(String(satir.ilk_yanit_zamani)) : null,
    yanitSayisi: Number(satir.yanit_sayisi),
    bendeSayisi: Number(satir.bende_sayisi),
  };
}

/** Bir kullaniciya giden, henuz okunmamis bildirimler. */
export async function okunmamisBildirimler(kullaniciAdi: string): Promise<string[]> {
  const satirlar = await sorgu(
    `select b.tur from bildirim b
     join "user" u on u.id = b.alan_kullanici_kimlik
     where u.username = $1 and b.okundu_mu = false
     order by b.olusturma_tarihi desc`,
    [kullaniciAdi],
  );
  return satirlar.map((s) => String(s.tur));
}

/** Kuyruga alinmis (henuz teslim edilmemis) bildirimler — Kapi 2 kaniti. */
export async function kuyruktakiBildirimler(kullaniciAdi: string): Promise<string[]> {
  const satirlar = await sorgu(
    `select b.tur from bildirim b
     join "user" u on u.id = b.alan_kullanici_kimlik
     where u.username = $1 and b.teslim_zamani is null and b.planlanan_zaman > now()`,
    [kullaniciAdi],
  );
  return satirlar.map((s) => String(s.tur));
}

/**
 * Hikayenin `ilk_yanit_zamani` alani, ilk yanitin KENDI `olusturma_tarihi`
 * ile birebir ayni mi?
 *
 * ⚠️ "Yaklasik ayni" YETMEZ, bilerek birebir soruluyor. Alan bir kez
 * `yanitVer` tarafindan, bir kez de `gonderiGeriAl` tarafindan yaziliyor;
 * ikincisi `min(olusturma_tarihi)` hesapliyor. Iki yazici ayni kaynagi
 * kullanmazsa degeri sessizce oynar ve `pnpm tutarlilik` her yanitlanmis
 * hikayeyi tutarsiz sayar (19 Eylul: 723 ms sapma).
 */
export async function ilkYanitZamaniYanitlaEsitMi(govdeParcasi: string): Promise<boolean> {
  const [satir] = await sorgu(
    `select (g.ilk_yanit_zamani = (
       select min(y.olusturma_tarihi) from gonderi y
       where y.ust_gonderi_kimlik = g.kimlik
         and y.silinme_tarihi is null and y.gizlenme_tarihi is null
         and y.yazar_kimlik <> g.yazar_kimlik
     )) as esit
     from gonderi g
     where g.ust_gonderi_kimlik is null and g.silinme_tarihi is null
       and coalesce(g.govde, g.tek_cumle, '') like $1
     order by g.olusturma_tarihi desc limit 1`,
    [`%${govdeParcasi}%`],
  );
  return satir?.esit === true;
}

/**
 * Bir kullanicinin kademe sayaci — "kac kisiye iyi geldin" (KARARLAR.md 9.2).
 *
 * ⚠️ Bu sayac `iyi_geldi` satirlarindan AYRI bir tabloda duruyor, yani
 * gercekten senkron kalmasi koda bagli. 19 Eylul'de senkron degildi: silinen
 * yanitin isareti CASCADE ile gidiyor ama sayac kaliyordu. Ekranda hicbir
 * yerde basilmadigi icin ancak sorarak gorulebiliyor.
 */
export async function destekSayaci(kullaniciAdi: string): Promise<number> {
  const [satir] = await sorgu(
    `select coalesce(p.destek_sayaci, 0) as n
     from "user" u left join kullanici_profil p on p.kullanici_kimlik = u.id
     where u.username = $1`,
    [kullaniciAdi],
  );
  return Number(satir?.n ?? 0);
}

/**
 * Son 7 gunde bu kullaniciya giden PROAKTIF bildirim sayisi — Kapi 5 sayaci.
 *
 * ⚠️ TESTIN ON KOSULU, cunku kota testi SESSIZCE dusuruyor.
 *
 * `BILDIRIM.haftalikProaktifKota = 2`. Kota doluysa `bildirimOlustur`
 * "atlandi" donuyor ve hicbir satir yazilmiyor — yani test "bildirim
 * uretilmedi" diye duser ve sebep KODDA aranir. Oysa urun tam olarak
 * yapmasi gerekeni yapmistir.
 *
 * Bu 19 Eylul'de yasandi: elle yapilan iki gosterim kosusu `deneme_iki`nin
 * kotasini doldurdu, sonraki tam takim kosusunda takip testi dustu.
 */
export async function proaktifBildirimSayisi(kullaniciAdi: string): Promise<number> {
  const [satir] = await sorgu(
    `select count(*)::int as n
     from bildirim b join "user" u on u.id = b.alan_kullanici_kimlik
     where u.username = $1
       and b.tur in ('haftalik_kanit','takip_baslik','yildonumu')
       and b.olusturma_tarihi >= now() - interval '7 days'`,
    [kullaniciAdi],
  );
  return Number(satir?.n ?? 0);
}

/**
 * Bir hikayenin takip fan-out isi — `takip_bildirim_isi` satiri.
 *
 * ⚠️ Fan-out artik paylasim isteginin icinde degil (KARARLAR.md 25.4).
 * "Bildirim gelmedi"nin iki ayri sebebi var ve ayirt edilebilmeli:
 * is acilmadi mi, yoksa acildi da tahliye mi kosmadi.
 */
export async function takipIsi(
  govdeParcasi: string,
): Promise<{ tamamlandiMi: boolean; imlecDoluMu: boolean } | null> {
  const [satir] = await sorgu(
    `select i.tamamlandi_mi, (i.imlec is not null) as imlec_dolu
     from takip_bildirim_isi i
     join gonderi g on g.kimlik = i.kaynak_gonderi_kimlik
     where coalesce(g.govde, g.tek_cumle, '') like $1`,
    [`%${govdeParcasi}%`],
  );

  if (!satir) return null;
  return {
    tamamlandiMi: satir.tamamlandi_mi === true,
    imlecDoluMu: satir.imlec_dolu === true,
  };
}

/**
 * Bir kullaniciya, belirli bir hikaye icin dusen `takip_baslik` bildirimi.
 *
 * `planlananGelecekte` Kapi 2'nin kanidi: bildirim yazildi ama hikayenin
 * geri alma penceresi dolana kadar TESLIM EDILMIYOR.
 */
export async function takipBildirimi(
  kullaniciAdi: string,
  govdeParcasi: string,
): Promise<{ planlananGelecekte: boolean; teslimEdildiMi: boolean } | null> {
  const [satir] = await sorgu(
    `select (b.planlanan_zaman > now()) as gelecekte,
            (b.teslim_zamani is not null) as teslim
     from bildirim b
     join "user" u on u.id = b.alan_kullanici_kimlik
     join gonderi g on g.kimlik = b.kaynak_gonderi_kimlik
     where u.username = $1 and b.tur = 'takip_baslik'
       and coalesce(g.govde, g.tek_cumle, '') like $2`,
    [kullaniciAdi, `%${govdeParcasi}%`],
  );

  if (!satir) return null;
  return { planlananGelecekte: satir.gelecekte === true, teslimEdildiMi: satir.teslim === true };
}

/** Bir yanitin "iyi geldi" isareti aldi mi. */
export async function iyiGeldiVarMi(yanitGovdesi: string): Promise<boolean> {
  const [satir] = await sorgu(
    `select count(*)::int as n from iyi_geldi i
     join gonderi g on g.kimlik = i.yanit_kimlik
     where g.govde like $1`,
    [`%${yanitGovdesi}%`],
  );
  return Number(satir?.n ?? 0) > 0;
}
