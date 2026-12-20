"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { isaretleyen } from "@/lib/auth/misafir";
import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { db } from "@/lib/db";
import { bende, bendeOlmadi, gonderi } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { resmiMi } from "@/lib/resmi";

/**
 * "Ben de" isaretini ac/kapat — bu urunun cekirdek etkilesimi.
 *
 * KARARLAR.md 9.3: Bu bir BEGENI DEGIL.
 *   begeni  -> populerlik olcer, siralama uretir, karsilastirma dogurur
 *   ben de  -> "yalniz degilsin"in kaniti, dayanisma uretir
 *
 * KANCA-DONGUSU.md 5.3: Tek dokunusluk ilk yatirim. Dokunusun ANINDA iki sey
 * oluyor: sayac artiyor ve hikayeyi yazan kisi "biri bunu yasadigini soyledi"
 * bildirimi aliyor. Ayni etkilesim hem isaretleyenin yatirimi hem yazarin odulu.
 */

export type BenDeSonuc =
  | { durum: "tamam"; isaretli: boolean; sayi: number }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function bendeDegistir(gonderiKimlik: string): Promise<BenDeSonuc> {
  /**
   * KIM ISARETLIYOR (KARARLAR.md 46.5): uye ise oturumu, degilse imzali
   * misafir cerezi (yoksa yeni misafir kimligi). Kimlik SUNUCUDA cozuluyor;
   * Server Action dogrudan POST ile cagrilabiliyor, istemciden kimlik alinmiyor.
   */
  const kim = await isaretleyen();
  if ("hata" in kim) return { durum: "cokFazlaDeneme" };

  const kullaniciKimlik = kim.kimlik;

  if (!(await sinirKontrol("bende", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    const [mevcut] = await db
      .select({ gonderiKimlik: bende.gonderiKimlik })
      .from(bende)
      .where(
        and(eq(bende.gonderiKimlik, gonderiKimlik), eq(bende.kullaniciKimlik, kullaniciKimlik)),
      )
      .limit(1);

    const isaretliyor = !mevcut;

    /**
     * "BEN DE" YALNIZCA HIKAYEDE (KARARLAR.md 41.5). Yanitin ekseni
     * katiliyorum/katilmiyorum (18); arayuzde yanitta "ben de" yok. Sunucu da
     * kabul etmiyor: Server Action dogrudan cagrilabiliyor ve ekranda hic
     * gorunmeyen bir sayac birikirdi. Kaldirma serbest — eski bir isareti
     * geri almak zararsiz.
     */
    if (isaretliyor) {
      const [hedef] = await db
        .select({ ust: gonderi.ustGonderiKimlik, yazar: gonderi.yazarKimlik })
        .from(gonderi)
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .limit(1);
      // Resmi "gunun sorusu"na da "ben de" yazilmiyor (42.2).
      if (!hedef || hedef.ust !== null || resmiMi(hedef.yazar)) return { durum: "hata" };
    }

    /**
     * Sayaclari tablolardan YENIDEN HESAPLIYORUZ; +1/-1 yapmiyoruz.
     *
     * Es zamanli iki istek artislari kaybettirebilir ve sayac gercekte kac kisi
     * oldugundan sapar. Bu urunde sayac bir SOSYAL KANIT — yanlis olmasi
     * "yalniz degilsin" iddiasini zayiflatir.
     */
    const sayaclariTazele = () =>
      db
        .update(gonderi)
        .set({
          bendeSayisi: sql`(select count(*)::int from ${bende} where ${bende.gonderiKimlik} = ${gonderiKimlik})`,
          // Karsi sayac da tazeleniyor: asagida bir "bende olmadi" silinmis olabilir.
          bendeOlmadiSayisi: sql`(select count(*)::int from ${bendeOlmadi} where ${bendeOlmadi.gonderiKimlik} = ${gonderiKimlik})`,
        })
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .returning({ sayi: gonderi.bendeSayisi, yazarKimlik: gonderi.yazarKimlik });

    /**
     * KARSILIKLI DISLAMA (KARARLAR.md 19.3).
     *
     * "Ben de" isaretlemek, ayni hikayedeki "bende olmadi" isaretini kaldirir.
     * Iki beyan birbirini yalanlar; ikisi birden duramaz. Kural iki tablo
     * arasinda CHECK ile kurulamadigi icin burada, TEK ISLEMDE uygulaniyor.
     *
     * ⚠️ `db.transaction()` DEGIL `db.batch()`.
     * Veritabani surucusu `neon-http` (bkz. lib/db/index.ts) ve o surucu
     * etkilesimli islem (transaction callback) DESTEKLEMIYOR — cagirinca
     * firlatiyor, buradaki `catch` de onu yutup sessizce "hata" donduruyordu:
     * dugme hicbir sey yapmiyor gibi gorunuyordu. `batch` ise Neon'un HTTP
     * islemine ceviriliyor; statement'lar tek islemde, sirayla calisiyor ve
     * sayac sorgusu kendinden onceki yazmayi goruyor.
     */
    let guncel: { sayi: number; yazarKimlik: string } | undefined;

    if (isaretliyor) {
      const sonuclar = await db.batch([
        db.insert(bende).values({ gonderiKimlik, kullaniciKimlik }).onConflictDoNothing(),
        db
          .delete(bendeOlmadi)
          .where(
            and(
              eq(bendeOlmadi.gonderiKimlik, gonderiKimlik),
              eq(bendeOlmadi.kullaniciKimlik, kullaniciKimlik),
            ),
          ),
        sayaclariTazele(),
      ]);
      guncel = sonuclar[2][0];
    } else {
      const sonuclar = await db.batch([
        db
          .delete(bende)
          .where(
            and(eq(bende.gonderiKimlik, gonderiKimlik), eq(bende.kullaniciKimlik, kullaniciKimlik)),
          ),
        sayaclariTazele(),
      ]);
      guncel = sonuclar[1][0];
    }

    /**
     * BILDIRIM — "Biri bunu yasadigini soyledi." (KANCA-DONGUSU.md 6.2)
     *
     * `after`: yanit istemciye gittikten SONRA calisiyor. Dugme bildirim
     * katmanini beklemiyor — tek dokunusluk etkilesimin ani hissi bu urunde
     * onemli. `after` olmadan islemi beklemeden birakmak sunucusuz ortamda
     * calismaz: istek bitince surec oldurulur ve bildirim kaybolur.
     *
     * ISARETI KALDIRMA BILDIRIM URETMEZ — "biri vazgecti" diye bir sey yok.
     *
     * `geriAlmaBitis` YOK (Kapi 2 gecerli degil): geri alinabilir olan icerik
     * yok ortada; "ben de" isaretinin kendisi zaten aninda geri alinabiliyor
     * ve sayi okuma aninda yeniden hesaplandigi icin metin kendini duzeltiyor.
     */
    if (isaretliyor && guncel) {
      const yazarKimlik = guncel.yazarKimlik;
      after(async () => {
        await bildirimOlustur({
          alanKullaniciKimlik: yazarKimlik,
          gonderenKullaniciKimlik: kullaniciKimlik,
          tur: "bende",
          kaynakGonderiKimlik: gonderiKimlik,
          // 6.2 "Ilk 'ben de'": okunmamis bildirim varken ikincisi acilmiyor.
          tekilMi: true,
        });
      });
    }

    // Baslik sayfasi ve akis taze kalsin.
    revalidatePath("/[locale]/baslik/[slug]", "page");
    revalidatePath("/[locale]", "page");

    return { durum: "tamam", isaretli: isaretliyor, sayi: guncel?.sayi ?? 0 };
  } catch {
    return { durum: "hata" };
  }
}
