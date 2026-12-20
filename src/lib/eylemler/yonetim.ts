"use server";

import { randomBytes } from "node:crypto";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { MISAFIR_ONEKI } from "@/lib/auth/misafir-imza";
import { db, dbIslem } from "@/lib/db";
import { gonderi, moderasyonKaydi, user } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { ORNEK_ONEKI } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { SABIT_EN_COK } from "@/lib/yapilandirma";

export type GeciciSifreSonuc =
  | { durum: "tamam"; sifre: string }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz" }
  | { durum: "hata" };

/**
 * GECICI SIFRE (KARARLAR.md 46.12) — sifresini unutan uyeye yonetici yeni
 * bir sifre verir.
 *
 * ⚠️ NEDEN BOYLE BIR YOL. Hesaplarin cogu e-postasiz (44.1) ve e-postali
 * olanlara da sifirlama postasi su an ulasmiyor (Resend alan adi dogrulanmadi).
 * "Sifremi unuttum" bu kisiler icin kapali bir kapi. Uye "Bize yaz"
 * kutusundan (46.10) kullanici adini yazar, yonetici burada gecici sifre
 * uretir ve ona ulastirir; uye girince Ayarlar'dan degistirir.
 *
 * Guvenlik:
 *   - Yalnizca `admin` rolu (better-auth `setUserPassword` da ayrica kontrol ediyor).
 *   - Sifre SUNUCUDA uretiliyor, yalnizca bu yanitta bir kez donuyor, hicbir
 *     yere yazilmiyor (veritabaninda yalnizca ozeti).
 *   - Uyenin acik oturumlari kapatiliyor: eski sifreyi bilen biri iceride kalmasin.
 *   - Ornek, misafir ve resmi hesaplara verilemiyor; yonetici kendine de
 *     veremiyor (kendi sifresini Ayarlar'dan degistirir).
 */
export async function geciciSifreVer(kullaniciKimlik: string): Promise<GeciciSifreSonuc> {
  const basliklar = await headers();
  const oturum = await auth.api.getSession({ headers: basliklar });
  if (!oturum?.user || oturum.user.role !== "admin") return { durum: "yetkisiz" };

  if (!(await sinirKontrol("moderasyon", oturum.user.id))) return { durum: "cokFazlaDeneme" };

  if (
    typeof kullaniciKimlik !== "string" ||
    kullaniciKimlik === oturum.user.id ||
    kullaniciKimlik === RESMI_KULLANICI_KIMLIK ||
    kullaniciKimlik.startsWith(ORNEK_ONEKI) ||
    kullaniciKimlik.startsWith(MISAFIR_ONEKI)
  ) {
    return { durum: "gecersiz" };
  }

  // 12 karakter, URL-guvenli; en az 10 kurali (auth/index.ts) karsilaniyor.
  const sifre = randomBytes(9).toString("base64url");
  try {
    await auth.api.setUserPassword({
      body: { userId: kullaniciKimlik, newPassword: sifre },
      headers: basliklar,
    });
    await auth.api.revokeUserSessions({ body: { userId: kullaniciKimlik }, headers: basliklar });
    return { durum: "tamam", sifre };
  } catch (hata) {
    console.warn("[yonetim] gecici sifre verilemedi:", (hata as Error).message);
    return { durum: "hata" };
  }
}

export type YasakSonuc =
  | { durum: "tamam" }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz" }
  | { durum: "gerekceGerekli" }
  | { durum: "hata" };

/** Gerekce kayda geciyor; bir cumle yeter, roman degil. */
const GEREKCE_EN_AZ = 3;
const GEREKCE_EN_COK = 300;

/**
 * YASAKLA / YASAGI KALDIR (KARARLAR.md 59) — kullaniciyi platformdan cikarmak.
 *
 * better-auth admin eklentisinin `banUser`i kullaniyor: hesap `banned`
 * oluyor, ACIK OTURUMLARI SILINIYOR (o an iceride olan da cikiyor) ve giris
 * denemesi `BANNED_USER` ile reddediliyor (giris formu bunu "hesap askiya
 * alindi" diye gosteriyor). Sure yok: yasak, kaldirilana kadar.
 *
 * ⚠️ YAZDIKLARI SILINMIYOR. Yasak hesabi kapatir, icerigi degil; tek tek
 * icerik moderasyondan gizlenir (Katman 4, geri alinabilir). Kalici silme
 * bilerek yok.
 *
 * Kurallar:
 *   - Yalnizca `admin`; hiz siniri moderasyonla ortak.
 *   - Yasaklarken GEREKCE ZORUNLU; her islem `moderasyon_kaydi`na yaziliyor
 *     (kim, kimi, ne zaman, neden). Kaldirirken gerekce istege bagli.
 *   - Yonetici kendini, baska bir yoneticiyi, ornek/misafir/resmi hesabi
 *     yasaklayamiyor (kilitlenme ve ic catisma kapisi kapali).
 */
export async function yasakDurumuDegistir(
  kullaniciKimlik: string,
  yasakla: boolean,
  hamGerekce: string,
): Promise<YasakSonuc> {
  const basliklar = await headers();
  const oturum = await auth.api.getSession({ headers: basliklar });
  if (!oturum?.user || oturum.user.role !== "admin") return { durum: "yetkisiz" };

  if (!(await sinirKontrol("moderasyon", oturum.user.id))) return { durum: "cokFazlaDeneme" };

  if (
    typeof kullaniciKimlik !== "string" ||
    typeof yasakla !== "boolean" ||
    kullaniciKimlik === oturum.user.id ||
    kullaniciKimlik === RESMI_KULLANICI_KIMLIK ||
    kullaniciKimlik.startsWith(ORNEK_ONEKI) ||
    kullaniciKimlik.startsWith(MISAFIR_ONEKI)
  ) {
    return { durum: "gecersiz" };
  }

  const gerekce = typeof hamGerekce === "string" ? hamGerekce.trim().slice(0, GEREKCE_EN_COK) : "";
  if (yasakla && gerekce.length < GEREKCE_EN_AZ) return { durum: "gerekceGerekli" };

  const [hedef] = await db
    .select({ rol: user.role })
    .from(user)
    .where(eq(user.id, kullaniciKimlik))
    .limit(1);
  if (!hedef || hedef.rol === "admin") return { durum: "gecersiz" };

  try {
    if (yasakla) {
      await auth.api.banUser({
        body: { userId: kullaniciKimlik, banReason: gerekce },
        headers: basliklar,
      });
    } else {
      await auth.api.unbanUser({ body: { userId: kullaniciKimlik }, headers: basliklar });
    }
    await db.insert(moderasyonKaydi).values({
      moderatorKimlik: oturum.user.id,
      hedefTur: "kullanici",
      hedefKimlik: kullaniciKimlik,
      islem: yasakla ? "yasakla" : "yasak_kaldir",
      gerekce: gerekce || null,
    });
  } catch (hata) {
    console.warn("[yonetim] yasak durumu degistirilemedi:", (hata as Error).message);
    return { durum: "hata" };
  }

  revalidatePath("/[locale]/yonetim", "page");
  return { durum: "tamam" };
}

export type SabitlemeSonuc =
  | { durum: "tamam" }
  | { durum: "yetkisiz" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz" }
  | { durum: "sinirDolu" }
  | { durum: "hata" };

const KIMLIK_DESENI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ANA SAYFAYA SABITLE / KALDIR (KARARLAR.md 62) — yalnizca yonetici.
 *
 * Kurallar:
 *   - Yalnizca ana hikaye; silinmis ya da gizlenmis hikaye sabitlenemez.
 *   - En fazla `SABIT_EN_COK` gorunur sabit hikaye. Sayim ve yazma AYNI
 *     islemde (oku -> karar ver -> yaz), iki sekmeden ayni anda basilsa da
 *     sinir asilmasin.
 *   - Her islem `moderasyon_kaydi`na yaziliyor (`sabitle` / `sabit_kaldir`).
 *   - Zaten istenen durumdaysa bir sey yazilmiyor, "tamam" donuyor.
 *   - `basta` (80): sitenin en basina koy. En fazla BIR yazi; oncekini normal
 *     sabite indirir. Kaldirinca en bastan da iner.
 */
export async function gonderiSabitle(
  gonderiKimlik: string,
  sabitle: boolean,
  basta = false,
): Promise<SabitlemeSonuc> {
  const basliklar = await headers();
  const oturum = await auth.api.getSession({ headers: basliklar });
  if (!oturum?.user || oturum.user.role !== "admin") return { durum: "yetkisiz" };

  if (!(await sinirKontrol("moderasyon", oturum.user.id))) return { durum: "cokFazlaDeneme" };

  if (
    typeof gonderiKimlik !== "string" ||
    !KIMLIK_DESENI.test(gonderiKimlik) ||
    typeof sabitle !== "boolean" ||
    typeof basta !== "boolean"
  ) {
    return { durum: "gecersiz" };
  }
  const moderatorKimlik = oturum.user.id;

  try {
    const sonuc = await dbIslem.transaction(
      async (tx): Promise<"tamam" | "gecersiz" | "sinirDolu"> => {
        const [hedef] = await tx
          .select({
            ust: gonderi.ustGonderiKimlik,
            silinme: gonderi.silinmeTarihi,
            gizlenme: gonderi.gizlenmeTarihi,
            sabit: gonderi.sabitlenmeTarihi,
            basaKonma: gonderi.basaKonmaTarihi,
          })
          .from(gonderi)
          .where(eq(gonderi.kimlik, gonderiKimlik))
          .limit(1);
        if (!hedef || hedef.ust !== null) return "gecersiz";

        if (sabitle) {
          if (hedef.silinme || hedef.gizlenme) return "gecersiz";
          if (hedef.sabit && (hedef.basaKonma !== null) === basta) return "tamam";
          const [sayim] = await tx
            .select({ sayi: sql<number>`count(*)::int` })
            .from(gonderi)
            .where(
              and(
                isNotNull(gonderi.sabitlenmeTarihi),
                isNull(gonderi.silinmeTarihi),
                isNull(gonderi.gizlenmeTarihi),
              ),
            );
          if (!hedef.sabit && (sayim?.sayi ?? 0) >= SABIT_EN_COK) return "sinirDolu";
          if (basta) {
            await tx
              .update(gonderi)
              .set({ basaKonmaTarihi: null })
              .where(isNotNull(gonderi.basaKonmaTarihi));
          }
        } else if (!hedef.sabit) {
          return "tamam";
        }

        await tx
          .update(gonderi)
          .set({
            sabitlenmeTarihi: sabitle ? (hedef.sabit ?? new Date()) : null,
            basaKonmaTarihi: sabitle && basta ? new Date() : null,
          })
          .where(eq(gonderi.kimlik, gonderiKimlik));
        await tx.insert(moderasyonKaydi).values({
          moderatorKimlik,
          hedefTur: "gonderi",
          hedefKimlik: gonderiKimlik,
          islem:
            basta && sabitle
              ? "basa_koy"
              : sabitle && hedef.basaKonma
                ? "bastan_indir"
                : sabitle
                  ? "sabitle"
                  : "sabit_kaldir",
        });
        return "tamam";
      },
    );
    if (sonuc !== "tamam") return { durum: sonuc };
  } catch (hata) {
    console.warn("[yonetim] sabitleme degistirilemedi:", (hata as Error).message);
    return { durum: "hata" };
  }

  revalidatePath("/[locale]/yonetim", "page");
  return { durum: "tamam" };
}
