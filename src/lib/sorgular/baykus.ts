import "server-only";

import { sql } from "drizzle-orm";

import { user } from "@/lib/db/schema";

/**
 * BAYKUS ROZETI (KARARLAR.md 46.4) — yazarin adinin yaninda baykus emojisi.
 *
 * ⚠️ UNIVERSITEDEN TURETILMIYOR, ACIK ONAYDAN OKUNUYOR. `universite`
 * sutununa bakmak 32.3'u delerdi: 9 kisi Mimar Sinan'i "Gonderilerinde
 * gorunmez" sozuyle secti. Rozet yalnizca `baykus_rozeti` isaretliyse
 * gorunuyor; o kutu ayarlarda ayrica ve acikca isaretleniyor (ayarlar
 * eylemi onu yalnizca Mimar Sinan secilince dogru yaziyor).
 *
 * ⚠️ ANONIM GONDERIDE ASLA: bu sutun sorguda okunuyor ama eslemede
 * `anonimMi` ise `false`a zorlaniyor, istemciye hic ulasmiyor (37.1 ile ayni
 * kural: veri bir kez gittiyse sizmistir).
 *
 * Her sorgu `user` tablosunu zaten birlestiriyor; ilintili alt sorgu
 * `user.id` uzerinden, ayri bir JOIN gerekmiyor.
 */
export const yazarBaykusSutunu = sql<boolean>`coalesce((
  select kp.baykus_rozeti from kullanici_profil kp
  where kp.kullanici_kimlik = ${user.id}
), false)`;

/**
 * Ad isareti (KARARLAR.md 71): acik onayla, kaydederken turetilen isaret
 * anahtari. Anonim yazida cagiran `null`a ceviriyor.
 */
export const yazarAdIsaretiSutunu = sql<string | null>`(
  select kp.ad_isareti from kullanici_profil kp
  where kp.kullanici_kimlik = ${user.id}
)`;
