"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";

import { auth } from "@/lib/auth";
import { bildirimOlustur } from "@/lib/bildirim/gonder";
import { db } from "@/lib/db";
import { gonderi, iyiGeldi, kullaniciProfil } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * "Yanitin iyi geldi" — KARARLAR.md 9.2.
 *
 * ⚠️ BU ISARET KADEMENIN TEK BESLEYICISI.
 * Kademe "kac gonderi yazdin"la degil "kac kisiye iyi geldin"le ilerliyor.
 * Olculen sey uretkenlik degil DAYANISMA — urunun degeriyle hizali tek olcut.
 *
 * "BEN DE"DEN FARKI:
 *   ben de     -> bir HIKAYEYE "ben de yasadim" der. Herkes verebilir.
 *   iyi geldi  -> bir YANITA "bu bana iyi geldi" der. YALNIZCA hikaye sahibi.
 *
 * ⚠️ SAYAC GOSTERILMIYOR — bilerek.
 * Bir yanit en fazla BIR isaret alabiliyor (hikaye sahibi tek kisi), yani
 * gosterilecek sayi her zaman 0 veya 1. Esik alti sayi karsi-kanittir
 * (KARARLAR.md 11.2); ayrica yanitlar arasinda gorunur bir skor yarisma
 * uretirdi (9.6). Isaretin karsiligi yaniti yazana BILDIRIMLE ulasiyor.
 */

export type IyiGeldiSonuc =
  | { durum: "tamam"; isaretli: boolean }
  | { durum: "girisGerekli" }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "hata" };

export async function iyiGeldiDegistir(yanitKimlik: string): Promise<IyiGeldiSonuc> {
  // GUVENLIK: Server Action dogrudan POST ile cagrilabiliyor.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  if (!(await sinirKontrol("bende", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  try {
    /**
     * Ust hikayenin yazari bu isareti verebilecek TEK kisi.
     *
     * Kontrol SUNUCUDA yapilmak zorunda: dugme yalnizca hikaye sahibine
     * gosteriliyor ama Server Action dogrudan POST ile cagrilabiliyor.
     */
    const [yanit] = await db
      .select({
        kimlik: gonderi.kimlik,
        yazarKimlik: gonderi.yazarKimlik,
        ustGonderiKimlik: gonderi.ustGonderiKimlik,
        silinmeTarihi: gonderi.silinmeTarihi,
      })
      .from(gonderi)
      .where(eq(gonderi.kimlik, yanitKimlik))
      .limit(1);

    // Yalnizca YANITLAR isaretlenebilir — ana hikaye degil.
    if (!yanit || yanit.silinmeTarihi || !yanit.ustGonderiKimlik) return { durum: "hata" };

    const [hikaye] = await db
      .select({ yazarKimlik: gonderi.yazarKimlik })
      .from(gonderi)
      .where(eq(gonderi.kimlik, yanit.ustGonderiKimlik))
      .limit(1);

    // Isareti YALNIZCA hikaye sahibi verebilir.
    if (!hikaye || hikaye.yazarKimlik !== kullaniciKimlik) return { durum: "yetkisiz" };

    /**
     * Kendi yanitina isaret veremezsin.
     *
     * Hikaye sahibi kendi hikayesine yanit yazabiliyor; oradan kendine isaret
     * verebilseydi kademe sayacini tek basina yukseltirdi. Kademenin olctugu
     * sey baskalarina dokunmak — kendi kendine dokunmak degil.
     */
    if (yanit.yazarKimlik === kullaniciKimlik) return { durum: "yetkisiz" };

    const [mevcut] = await db
      .select({ yanitKimlik: iyiGeldi.yanitKimlik })
      .from(iyiGeldi)
      .where(
        and(
          eq(iyiGeldi.yanitKimlik, yanitKimlik),
          eq(iyiGeldi.verenKullaniciKimlik, kullaniciKimlik),
        ),
      )
      .limit(1);

    const isaretliyor = !mevcut;

    /**
     * ⚠️ ISARET VE SAYAC TEK PARTIDE — `db.batch()`.
     *
     * Once uc ayri yazma vardi ve arasinda kalabiliyordu: `iyi_geldi` satiri
     * yazilip `destek_sayaci` guncellenmeyebiliyordu. Sayac KADEMENIN tek
     * olcutu (KARARLAR.md 9.2) — yani kalici bir statuyu belirliyor — ve
     * sapmasi sessiz olurdu. `kademeAktif` bugun kapali, ama sayac simdiden
     * dogru birikmek zorunda; acildigi gun gecmis veriyi duzeltemeyiz.
     *
     * `db.transaction()` DEGIL `db.batch()`: `neon-http` islem desteklemiyor
     * ve firlatiyor (KARARLAR.md 20). Batch tek HTTP isteginde, Neon tarafinda
     * tek islem olarak kosuyor — ikinci ifade birincinin etkisini goruyor,
     * yani sayac alt sorgusu yeni/silinen satiri dogru sayiyor.
     */
    const isaretIfadesi = isaretliyor
      ? db
          .insert(iyiGeldi)
          .values({
            yanitKimlik,
            verenKullaniciKimlik: kullaniciKimlik,
            alanKullaniciKimlik: yanit.yazarKimlik,
          })
          .onConflictDoNothing()
      : db
          .delete(iyiGeldi)
          .where(
            and(
              eq(iyiGeldi.yanitKimlik, yanitKimlik),
              eq(iyiGeldi.verenKullaniciKimlik, kullaniciKimlik),
            ),
          );

    /**
     * Destek sayaci tablodan YENIDEN HESAPLANIYOR, +1/-1 yapilmiyor.
     *
     * `bende` sayacindaki gerekcenin aynisi: es zamanli istekler artislari
     * kaybettirebilir. Burada fark daha da onemli — bu sayac kademeyi
     * belirliyor, yani kalici bir statuyu.
     *
     * Profil satiri olmayabiliyor (eski hesaplarda `kullanici_profil` kaydi
     * yok) ve tek basina `update` sessizce hicbir sey yapardi. Bu yuzden
     * ac-ya-da-guncelle (upsert) TEK IFADE — once iki ayri yazmaydi ve
     * arasinda kalabiliyordu.
     */
    /**
     * ⚠️ ALT SORGU HEM `values` HEM `set` ICINDE — ikisi de sart.
     *
     * `onConflictDoUpdate`in `set`i YALNIZCA satir zaten varsa kosuyor. Satir
     * yoksa `values` gecerli oluyor ve orada sayaci vermezsek sema
     * varsayilani (0) yaziliyor — yani ILK destegini alan kisinin sayaci
     * sifir kaliyor. Tam olarak en cok onemsedigimiz durum: biri ilk kez
     * birine dokunmus ve sayilmamis.
     */
    const destekSayisi = sql`(
      select count(*)::int from ${iyiGeldi}
      where ${iyiGeldi.alanKullaniciKimlik} = ${yanit.yazarKimlik}
    )`;

    const sayacIfadesi = db
      .insert(kullaniciProfil)
      .values({ kullaniciKimlik: yanit.yazarKimlik, destekSayaci: destekSayisi })
      .onConflictDoUpdate({
        target: kullaniciProfil.kullaniciKimlik,
        set: { destekSayaci: destekSayisi },
      });

    await db.batch([isaretIfadesi, sayacIfadesi]);

    /**
     * BILDIRIM — "Yanitin ona iyi gelmis." (KANCA-DONGUSU.md 6.2)
     *
     * Yatirim yapan kisiye odul (4.4): bu kisi bir hikayeyi cevapsizliktan
     * cikardi ve soyledigi sey ise yaradi. Isaret ozel — yalnizca yanitin
     * sahibi biliyor, ekranda kimseye gorunmuyor.
     *
     * `geriAlmaBitis` YOK: geri alinabilir bir icerik uretilmiyor, isaretin
     * kendisi zaten aninda geri alinabiliyor.
     * `tekilMi`: isaret kaldirilip tekrar verilirse ikinci bildirim gitmesin.
     */
    if (isaretliyor) {
      const alanKimlik = yanit.yazarKimlik;
      after(async () => {
        await bildirimOlustur({
          alanKullaniciKimlik: alanKimlik,
          gonderenKullaniciKimlik: kullaniciKimlik,
          tur: "iyi_geldi",
          kaynakGonderiKimlik: yanitKimlik,
          tekilMi: true,
        });
      });
    }

    revalidatePath("/[locale]/baslik/[slug]", "page");

    return { durum: "tamam", isaretli: isaretliyor };
  } catch {
    return { durum: "hata" };
  }
}
