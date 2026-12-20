import "server-only";

import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { engelleme, kullaniciProfil, user } from "@/lib/db/schema";

/**
 * Kompozorun anonimlik baslangic degeri — KARARLAR.md 9.4.
 *
 * ⚠️ VARSAYILAN HER DURUMDA `true`. Oturum yoksa, profil satiri yoksa ya da
 * sorgu patlarsa ACIK donuyor. 9.4 "anonimlik varsayilan ACIK" diyor;
 * hatanin kullaniciyi yanlislikla ADIYLA paylastirmasi kabul edilemez.
 */
export async function kullaniciAnonimVarsayilani(): Promise<boolean> {
  try {
    const oturum = await auth.api.getSession({ headers: await headers() });
    if (!oturum?.user) return true;

    const [profil] = await db
      .select({ anonimVarsayilan: kullaniciProfil.anonimVarsayilan })
      .from(kullaniciProfil)
      .where(eq(kullaniciProfil.kullaniciKimlik, oturum.user.id))
      .limit(1);

    return profil?.anonimVarsayilan ?? true;
  } catch {
    // Guvenli tarafa dus: hata durumunda anonim.
    return true;
  }
}

/** Ayarlar sayfasindaki engelleme listesinin bir satiri. */
export type EngellemeKaydi = {
  engellenenKimlik: string;
  /**
   * ⚠️ `null` ise ANONIM KAYNAKTAN engellenmis — arayuz ad yerine notr bir
   * etiket gosteriyor. Bu alani doldurmak, kullanicinin "engelle"ye basarak
   * anonim bir yazarin adini ogrenmesi demek olurdu.
   */
  kullaniciAdi: string | null;
  tur: "engelle" | "sessize_al";
  olusturmaTarihi: Date;
};

/**
 * Kisinin engelledigi/sessize aldigi kisiler (B5).
 *
 * ⚠️ BU SORGU ANONIMLIK MASKESINI UYGULAYAN IKINCI YER.
 * Digeri `sorgular/moderasyon.ts` ve o maskeyi KALDIRIYOR (yalnizca
 * moderator, yalnizca bildirilen icerik icin). Burasi tam tersi: maskeyi
 * KORUYOR. Ikisini karistirmamak icin gerekce her iki dosyada da yazili.
 */
export async function engelledigimKisiler(kullaniciKimlik: string): Promise<EngellemeKaydi[]> {
  const satirlar = await db
    .select({
      engellenenKimlik: engelleme.engellenenKimlik,
      kullaniciAdi: user.username,
      tur: engelleme.tur,
      kaynakAnonimMi: engelleme.kaynakAnonimMi,
      olusturmaTarihi: engelleme.olusturmaTarihi,
    })
    .from(engelleme)
    .innerJoin(user, eq(user.id, engelleme.engellenenKimlik))
    .where(eq(engelleme.engelleyenKimlik, kullaniciKimlik))
    .orderBy(desc(engelleme.olusturmaTarihi));

  return satirlar.map((s) => ({
    engellenenKimlik: s.engellenenKimlik,
    // ⚠️ Maske BURADA uygulaniyor — ad sorgudan geliyor ama disari cikmiyor.
    kullaniciAdi: s.kaynakAnonimMi ? null : s.kullaniciAdi,
    tur: s.tur,
    olusturmaTarihi: s.olusturmaTarihi,
  }));
}
