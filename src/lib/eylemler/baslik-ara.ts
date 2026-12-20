"use server";

import { okumaSiniriTamamMi } from "@/lib/hiz-siniri-anahtar";
import { baslikAra, type BaslikArananSonuc } from "@/lib/sorgular/baslik";
import { ARAMA } from "@/lib/yapilandirma";

/**
 * Benzer baslik aramasi (KARARLAR.md 14.1 · B1, ayrica B4).
 *
 * ⚠️ OTURUM BIR KAPI DEGIL, YALNIZCA KIMLIK.
 *
 * Bu uc `getSession` cagiriyor ama oturumsuzu REDDETMIYOR — bilerek.
 * Iki yerden kullaniliyor ve ikisinde de kayit duvari yasak (5.1):
 *   - Kompozorde yazarken (kullanici henuz giris yapmamis olabilir; giris
 *     "Paylas"a basinca isteniyor)
 *   - `/kesfet` aramasinda (ziyaretciye tamamen acik)
 *
 * Oturumu okumamizin tek sebebi hiz siniri anahtari: oturumlu kullaniciyi
 * kendi kimligiyle, oturumsuzu IP'siyle sayiyoruz. Aksi halde tek bir
 * paylasimli IP'nin arkasindaki herkes birbirinin kotasini yerdi.
 */

export type BaslikAramaSonucu =
  | { durum: "tamam"; sonuclar: BaslikArananSonuc[] }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function baslikOnerileri(terim: string): Promise<BaslikAramaSonucu> {
  if (!(await okumaSiniriTamamMi())) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    /**
     * ⚠️ UZUNLUK BURADA DA KISILIYOR.
     *
     * Arayuz zaten 120 karakterle sinirli ama bu fonksiyon dogrudan POST ile
     * cagrilabiliyor. Kisitlamayi istemciye birakmak, sunucuya megabaytlik
     * bir dizge gonderip trigram hesaplatmaya izin vermek demekti.
     */
    return { durum: "tamam", sonuclar: await baslikAra(terim.slice(0, 120)) };
  } catch {
    /**
     * Arama COKERSE oneri paneli sessizce kapaniyor, kompozor calismaya
     * devam ediyor. Oneri bir kolaylik; kullanicinin hikayesini yazmasini
     * engellemesi kabul edilemez.
     */
    return { durum: "hata" };
  }
}

/**
 * `/kesfet` sayfasinin aramasi (B4) — kompozor onerisiyle AYNI altyapi.
 *
 * ⚠️ AYRI BIR UC, PARAMETRELI DEGIL.
 *
 * Sonuc sayisini istemciden almak daha esnek gorunurdu ama o sayi sunucuda
 * ne yapilacagini belirleyen bir girdi olurdu; kisitlamak icin yine
 * kirpmak gerekirdi. Iki adlandirilmis uc, hangi baglamda kac sonuc
 * doneceğini KODDA sabitliyor.
 */
export async function baslikAramaSonuclari(terim: string): Promise<BaslikAramaSonucu> {
  if (!(await okumaSiniriTamamMi())) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    return {
      durum: "tamam",
      sonuclar: await baslikAra(terim.slice(0, 120), ARAMA.enFazlaSonuc),
    };
  } catch {
    return { durum: "hata" };
  }
}
