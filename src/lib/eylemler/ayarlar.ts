"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db, dbIslem } from "@/lib/db";
import { kullaniciProfil, user } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { SAAT_DILIMLERI } from "@/lib/saat-dilimleri";
import {
  BAYKUS_UNIVERSITESI,
  UNIVERSITE_AD_ISARETI,
  universiteGecerliMi,
} from "@/lib/yapilandirma";

/**
 * Hesap ayarlari — KARARLAR.md 9.4 · KVKK m.11 / GDPR m.17.
 */

const ayarSemasi = z.object({
  saatDilimi: z.enum(SAAT_DILIMLERI).nullable(),
  /**
   * UNIVERSITE — istege bagli (KARARLAR.md 32.3).
   *
   * ⚠️ NULL "soylemedi" demek ve bos metinden AYRI tutuluyor. Bos metni
   * kabul etseydik veritabaninda iki farkli "bos" olurdu ve esik sorgusu
   * ikisini ayri sayardi.
   *
   * ⚠️ SLUG SABIT LISTEYE KARSI DOGRULANIYOR. Sunucu eylemi dogrudan POST
   * ile cagrilabiliyor; serbest metin kabul etmek, kullanicinin profiline
   * istedigi seyi yazabilmesi demek olurdu — ve o metin ileride toplu sayi
   * cumlesinde gruplama anahtari.
   */
  universite: z
    .string()
    .nullable()
    .refine((d) => d === null || universiteGecerliMi(d), "universiteGecersiz"),
  anonimVarsayilan: z.boolean(),
  proaktifBildirim: z.boolean(),
  /** 71.2: universite isareti ACIK ONAYLA; eski istemciler gondermezse kapali. */
  universiteIsaretiAcik: z.boolean().optional(),
});

export type AyarGirdisi = z.infer<typeof ayarSemasi>;

export type AyarSonuc = "tamam" | "girisGerekli" | "cokFazlaDeneme" | "gecersiz" | "hata";

export async function ayarlariKaydet(girdi: AyarGirdisi): Promise<AyarSonuc> {
  // GUVENLIK: Server Action dogrudan POST ile cagrilabiliyor.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return "girisGerekli";

  const kullaniciKimlik = oturum.user.id;

  if (!(await sinirKontrol("bende", kullaniciKimlik))) return "cokFazlaDeneme";

  const ayristirma = ayarSemasi.safeParse(girdi);
  if (!ayristirma.success) return "gecersiz";
  const veri = ayristirma.data;
  /**
   * BAYKUS OTOMATIK (46.11, Furkan'in karari): Mimar Sinan secen herkesin
   * rozeti acik; universite degisirse kapaniyor. Sorgular rozeti bu
   * sutundan okuyor, `universite`ye dokunmuyor (32.3 kisit 4).
   */
  const baykusRozeti = veri.universite === BAYKUS_UNIVERSITESI;
  /**
   * AD ISARETI (71): yalniz kisi actiysa, universite secili ve Mimar Sinan
   * degilse. Universite DEGIL isaret anahtari yaziliyor; sorgular onu okuyor.
   */
  const adIsareti =
    veri.universiteIsaretiAcik && veri.universite && veri.universite !== BAYKUS_UNIVERSITESI
      ? (UNIVERSITE_AD_ISARETI[veri.universite] ?? null)
      : null;

  try {
    /**
     * TEK IFADE: satiri ac ya da guncelle (upsert).
     *
     * Profil satiri olmayabiliyor — better-auth kayit sirasinda
     * `kullanici_profil` yazmiyor ve eski hesaplarda satir yok. `update` tek
     * basina sessizce hicbir sey yapardi.
     *
     * ⚠️ ONCE IKI AYRI YAZMAYDI (`insert ... onConflictDoNothing` + `update`)
     * ve arasinda kalabiliyordu: satir acilir, tercihler yazilamaz, kullanici
     * ayarlarini kaydettigini sanip sema varsayilanlariyla devam ederdi —
     * `proaktifBildirim` icin bu, istemedigi bildirimleri almaya devam etmesi
     * demekti.
     *
     * Upsert hem atomik hem tek gidis donus; islem acmaya gerek yok
     * (`KARARLAR.md` 20: tek yazma -> `db`).
     */
    await db
      .insert(kullaniciProfil)
      .values({
        kullaniciKimlik,
        saatDilimi: veri.saatDilimi,
        anonimVarsayilan: veri.anonimVarsayilan,
        proaktifBildirim: veri.proaktifBildirim,
        universite: veri.universite,
        baykusRozeti,
        adIsareti,
      })
      .onConflictDoUpdate({
        target: kullaniciProfil.kullaniciKimlik,
        set: {
          saatDilimi: veri.saatDilimi,
          anonimVarsayilan: veri.anonimVarsayilan,
          proaktifBildirim: veri.proaktifBildirim,
          universite: veri.universite,
          baykusRozeti,
          adIsareti,
        },
      });

    revalidatePath("/[locale]/ayarlar", "page");
    return "tamam";
  } catch {
    return "hata";
  }
}

export type SilmeSonuc = "tamam" | "girisGerekli" | "dogrulanmadi" | "hata";

/**
 * HESAP SILME — KVKK m.11 (silme hakki) / GDPR m.17 (unutulma hakki).
 *
 * ⚠️ BU ISLEM GERI ALINAMAZ ve oyle olmasi GEREKIYOR. "Silme" adi altinda
 * veriyi saklamak, iki yasanin da acikca yasakladigi sey.
 *
 * NE SILINIYOR: `user` satiri. Sema tum bagli kayitlari CASCADE ile
 * goturuyor — `kullanici_profil`, `gonderi` (hikayeler VE yanitlar), `bende`,
 * `bende_olmadi`, `iyi_geldi`, `yanit_oyu`, `bildirim`, `engelleme`,
 * `sikayet` (kendi actiklari), `session`, `account`.
 *
 * ⚠️ NE SILINMIYOR — ve bu bir eksiklik degil, karar:
 * `moderasyon_kaydi.moderator_kimlik` SET NULL (KARARLAR.md Katman 4).
 * "Kim neyi ne zaman gizledi" denetim izi, moderator hesabi silinse bile
 * ayakta kalmali. Kayitta kisisel veri yok — yalnizca islem ve hedef.
 *
 * ⚠️ ICERIK DE GIDIYOR. Alternatif "hesabi sil, gonderileri anonim birak"
 * olurdu; secilmedi. Gerekce: bu urunde gonderiler kisinin hayatinin en
 * utandigi anlari. "Hesabimi sildim ama yazdiklarim duruyor" bu urunde
 * silme sayilmaz — kullanici sildigini sanip acikta kalir.
 */
export async function hesabiSil(dogrulamaMetni: string): Promise<SilmeSonuc> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return "girisGerekli";

  /**
   * Kullanici adini yazdirma — bilincli surtunme.
   *
   * Geri alinamaz ve yikici bir islem; tek tikla ulasilabilir olmamali.
   * Onay kutusu yerine ADI YAZDIRMAK seciliyor cunku kutu refleksle
   * isaretlenir, ad yazmak niyet gerektirir.
   */
  const beklenen = oturum.user.username ?? oturum.user.name ?? "";
  if (!beklenen || dogrulamaMetni.trim() !== beklenen) return "dogrulanmadi";

  const kullaniciKimlik = oturum.user.id;

  try {
    /**
     * ⚠️ `dbIslem` — oturumlari sonlandirmak ve kullaniciyi silmek TEK islem.
     * Yarida kalirsa oturum kapatilmis ama hesap durur ya da tersi olur;
     * ikisi de kullaniciya "silindi mi silinmedi mi" belirsizligi birakir.
     */
    await dbIslem.transaction(async (tx) => {
      // `user` silinince `session` CASCADE ile gidiyor; acik cerezler gecersizlesir.
      await tx.delete(user).where(eq(user.id, kullaniciKimlik));
    });

    return "tamam";
  } catch {
    return "hata";
  }
}
