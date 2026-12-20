import "server-only";

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";

import { MISAFIR_ONEKI, misafirCerezDegeri, misafirCereziniCoz } from "./misafir-imza";

export { MISAFIR_ONEKI, misafirCerezDegeri, misafirCereziniCoz };

/**
 * MISAFIR KIMLIGI (KARARLAR.md 46.5) — uye olmadan "Ben de", "Tanidik
 * gelmedi" ve Katiliyorum/Katilmiyorum.
 *
 * Isaret tablolari (`bende`, `bende_olmadi`, `yanit_oyu`) `user.id`ye bagli.
 * Misafir icin OTURUM ACILMIYOR: yalnizca bir `user` satiri (`misafir_`
 * onekli, parolasiz, girisi imkansiz) ve onu gosteren IMZALI bir cerez.
 *
 * ⚠️ NEDEN better-auth'un anonim eklentisi DEGIL. O eklenti misafire tam bir
 * oturum aciyor; uygulamada `oturum?.user` diyen her yer (ust bar, yazma,
 * profil, ayarlar, bildirimler) misafiri uye sanirdi. Cerez YALNIZCA uc
 * isaret eyleminde kimlik yerine geciyor; geri kalan her sey icin misafir
 * oturumsuz ziyaretci olarak kaliyor. Yanit ve hikaye yazmak uyelik istiyor.
 *
 * ⚠️ IMZA: cerez `<kimlik>.<hmac>`. Imza `BETTER_AUTH_SECRET` ile; istemci
 * baska bir misafirin (ya da bir uyenin) kimligini yazarak onun adina isaret
 * birakamaz. `misafir_` oneki olmayan hicbir kimlik kabul edilmiyor.
 *
 * ⚠️ KOTUYE KULLANIM: cerezi silen yeni bir misafir olur, yani "ben de"
 * sayisi sisirilebilir. Fren: IP basina saatte `misafirKimlik` kadar yeni
 * kimlik (hiz-siniri.ts). Her isaret eylemi ayrica kisi basina sinirli.
 */
const CEREZ = "aramizda_misafir";
const BIR_YIL = 60 * 60 * 24 * 365;

/** Bu tarayicinin misafir kimligi (varsa). Yalnizca OKUR, olusturmaz. */
export async function misafirKimligi(): Promise<string | null> {
  return misafirCereziniCoz((await cookies()).get(CEREZ)?.value);
}

export type Isaretleyen = { kimlik: string; misafirMi: boolean } | { hata: "cokFazlaDeneme" };

/**
 * Isareti KIMIN biraktigi: uye ise oturumu, degilse misafir kimligi
 * (yoksa yeni bir tane olusturup cerezi yaziyor). YALNIZCA Server Action'dan
 * cagrilmali: cerez yazmak orada serbest.
 */
export async function isaretleyen(): Promise<Isaretleyen> {
  const basliklar = await headers();
  const oturum = await auth.api.getSession({ headers: basliklar });
  if (oturum?.user) return { kimlik: oturum.user.id, misafirMi: false };

  const mevcut = await misafirKimligi();
  if (mevcut) {
    const [satir] = await db.select({ id: user.id }).from(user).where(eq(user.id, mevcut)).limit(1);
    if (satir) return { kimlik: mevcut, misafirMi: true };
  }

  // Yeni misafir: IP basina fren. Anahtar bir SAYAC, yetki degil (hiz-siniri-anahtar.ts).
  const ip = basliklar.get("x-forwarded-for")?.split(",")[0]?.trim() || "bilinmeyen";
  if (!(await sinirKontrol("misafirKimlik", `ip:${ip}`))) return { hata: "cokFazlaDeneme" };

  const kimlik = `${MISAFIR_ONEKI}${randomUUID()}`;
  const simdi = new Date();
  await db.insert(user).values({
    id: kimlik,
    name: "misafir",
    // `.invalid` teslim edilemez (RFC 2606); misafire hicbir akis e-posta gondermiyor.
    email: `${kimlik}@misafir.invalid`,
    emailVerified: false,
    role: "user",
    banned: false,
    createdAt: simdi,
    updatedAt: simdi,
  });
  (await cookies()).set(CEREZ, misafirCerezDegeri(kimlik), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: BIR_YIL,
    path: "/",
  });
  return { kimlik, misafirMi: true };
}

/**
 * Sayfalarin ISARET DURUMU icin okuyan kimligi: uye ise o, degilse misafir.
 *
 * ⚠️ YALNIZCA "bu kisi buna ben de demis mi" gibi isaret durumlari icin.
 * "Giris var mi" (yazma, yanitlama, ust bar) HER ZAMAN oturumdan okunmali;
 * misafir kimligi uyelik degildir.
 */
export async function okuyanKimlik(oturumKimlik: string | null): Promise<string | null> {
  return oturumKimlik ?? (await misafirKimligi());
}

/** Uye olunca / giris yapinca misafir cerezini sil. */
export async function misafirCereziniSil(): Promise<void> {
  (await cookies()).delete(CEREZ);
}
