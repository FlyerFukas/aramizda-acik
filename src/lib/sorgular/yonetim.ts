import "server-only";

import { sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { MISAFIR_ONEKI } from "@/lib/auth/misafir-imza";
import { ORNEK_ONEKI } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { epostaMaskele } from "@/lib/eposta-maske";
import { vipKosulu } from "@/lib/sorgular/vip";

/**
 * YONETIM PANELI (KARARLAR.md 46.6) — yalnizca `admin` rolu.
 *
 * ⚠️ PANEL BIR KISININ NE YAZDIGINI GOSTERMEZ. Uye listesinde hikaye ve
 * yanit SAYILARI var, icerik yok; hangi anonim hikayenin kime ait oldugu
 * hicbir ekranda yan yana gelmiyor. "Aramizda kalsin" sozu yoneticiye de
 * gecerli: veritabanina erisim bir ihtiyac, ekranda kolaylastirmak degil.
 * Koruyucu: `tests/birim/yonetim-denetimi.test.ts` (govde/tek cumle secimi yok).
 *
 * ⚠️ UNIVERSITE YOK (32.3 kisit 4: sorgu katmaninda universiteye dokunan
 * tek mesru yer `universiteKaniti`). Baykus rozeti, kisinin kendi actigi
 * acik bir isaret oldugu icin var.
 *
 * E-posta MASKELI (KVKK veri minimizasyonu): yonetici "e-postasi var mi,
 * dogrulandi mi"yi goruyor, adresin tamamini degil.
 *
 * TUR: `gercek` (uyeler), `ornek` (tohum hesaplari). Misafirler (46.5) ve
 * resmi hesap listede yok; misafir yalnizca sayi olarak ozette.
 */

export type YonetimTuru = "gercek" | "ornek";

export type YonetimOzeti = {
  gercekUye: number;
  yeniUye7Gun: number;
  /** Son 7 gunde hikaye/yanit yazan ya da oturum acan gercek uye. */
  aktifUye7Gun: number;
  epostaVeren: number;
  misafir: number;
  ornekHesap: number;
  gercekHikaye: number;
  gercekYanit: number;
  /** Gercek hikayelerde hic yanit almamis olanlarin orani (kuzey yildizi, 9.5). */
  cevapsizOrani: number | null;
  /**
   * TEKRAR YAZAN (KARARLAR.md 51.3). Ilk yazisinin uzerinden en az bir gun
   * gecmis gercek yazarlar (`tekrarAday`) ve bunlardan EN AZ IKI FARKLI
   * GUNDE (Istanbul) yazmis olanlar (`tekrarYazan`). Ayni gun iki yanit
   * "geri donmek" degil.
   */
  tekrarAday: number;
  tekrarYazan: number;
  /**
   * 24 SAATTE YANIT (51.3 esigi). En az bir gunluk gercek hikayeler ve
   * bunlardan 24 saat icinde BASKA bir gercek kisiden yanit alanlar. Yanit
   * SATIRLARINA bakiyor, `ilk_yanit_zamani` alanina degil (kuzey-yildizi
   * "hayalet" dersi).
   */
  hikaye24Aday: number;
  hikaye24Yanitli: number;
  /** Son 14 gunde gun gun yeni gercek uye (en eski once). */
  gunlukKayit: { gun: string; sayi: number }[];
};

export type YonetimKullanicisi = {
  kimlik: string;
  kullaniciAdi: string | null;
  gorunenAd: string | null;
  katilmaTarihi: Date;
  sonEtkinlik: Date | null;
  hikaye: number;
  yanit: number;
  verdigiBende: number;
  eposta: string | null;
  epostaDogrulandi: boolean;
  baykus: boolean;
  vip: boolean;
  rol: string | null;
  yasakli: boolean;
};

/** Gercek uye: ornek, misafir ve resmi hesap disi. */
// `LIKE` degil `starts_with`: `_` LIKE'ta joker karakter.
const gercekUyeKosulu = sql`not starts_with(u.id, ${ORNEK_ONEKI})
  and not starts_with(u.id, ${MISAFIR_ONEKI})
  and u.id <> ${RESMI_KULLANICI_KIMLIK}`;

export async function yonetimOzeti(): Promise<YonetimOzeti> {
  const sonuc = await db.execute<{
    gercek_uye: number;
    yeni_uye: number;
    aktif_uye: number;
    eposta_veren: number;
    misafir: number;
    ornek: number;
    gercek_hikaye: number;
    gercek_yanit: number;
    yanitsiz_hikaye: number;
    tekrar_aday: number;
    tekrar_yazan: number;
    hikaye_24s_aday: number;
    hikaye_24s_yanitli: number;
  }>(sql`
    with gercek as (select u.* from "user" u where ${gercekUyeKosulu}),
    yazarlar as (
      select p.yazar_kimlik,
        min(p.olusturma_tarihi) as ilk,
        count(distinct (p.olusturma_tarihi at time zone 'Europe/Istanbul')::date) as gun_sayisi
      from gonderi p join gercek g on g.id = p.yazar_kimlik
      where p.silinme_tarihi is null
      group by p.yazar_kimlik
    )
    select
      (select count(*)::int from gercek) as gercek_uye,
      (select count(*)::int from gercek where created_at > now() - interval '7 days') as yeni_uye,
      (select count(*)::int from gercek g where
         exists (select 1 from gonderi p where p.yazar_kimlik = g.id and p.olusturma_tarihi > now() - interval '7 days')
         or exists (select 1 from session s where s.user_id = g.id and s.updated_at > now() - interval '7 days')
      ) as aktif_uye,
      (select count(*)::int from gercek where email not like '%.invalid') as eposta_veren,
      (select count(*)::int from "user" where starts_with(id, ${MISAFIR_ONEKI})) as misafir,
      (select count(*)::int from "user" where starts_with(id, ${ORNEK_ONEKI})) as ornek,
      (select count(*)::int from gonderi p join gercek g on g.id = p.yazar_kimlik
         where p.ust_gonderi_kimlik is null and p.silinme_tarihi is null) as gercek_hikaye,
      (select count(*)::int from gonderi p join gercek g on g.id = p.yazar_kimlik
         where p.ust_gonderi_kimlik is not null and p.silinme_tarihi is null) as gercek_yanit,
      (select count(*)::int from gonderi p join gercek g on g.id = p.yazar_kimlik
         where p.ust_gonderi_kimlik is null and p.silinme_tarihi is null
           and p.ilk_yanit_zamani is null) as yanitsiz_hikaye,
      (select count(*)::int from yazarlar where ilk < now() - interval '1 day') as tekrar_aday,
      (select count(*)::int from yazarlar
         where ilk < now() - interval '1 day' and gun_sayisi >= 2) as tekrar_yazan,
      (select count(*)::int from gonderi p join gercek g on g.id = p.yazar_kimlik
         where p.ust_gonderi_kimlik is null and p.silinme_tarihi is null
           and p.olusturma_tarihi < now() - interval '1 day') as hikaye_24s_aday,
      (select count(*)::int from gonderi p join gercek g on g.id = p.yazar_kimlik
         where p.ust_gonderi_kimlik is null and p.silinme_tarihi is null
           and p.olusturma_tarihi < now() - interval '1 day'
           and exists (
             select 1 from gonderi y join gercek gy on gy.id = y.yazar_kimlik
             where y.ust_gonderi_kimlik = p.kimlik
               and y.yazar_kimlik <> p.yazar_kimlik
               and y.silinme_tarihi is null
               and y.olusturma_tarihi <= p.olusturma_tarihi + interval '1 day'
           )) as hikaye_24s_yanitli
  `);
  const s = sonuc.rows[0]!;

  const gunler = await db.execute<{ gun: string; sayi: number }>(sql`
    select to_char(gs.gun, 'YYYY-MM-DD') as gun,
      (select count(*)::int from "user" u
        where ${gercekUyeKosulu}
          and (u.created_at at time zone 'Europe/Istanbul')::date = gs.gun) as sayi
    from generate_series(
      (now() at time zone 'Europe/Istanbul')::date - 13,
      (now() at time zone 'Europe/Istanbul')::date,
      interval '1 day'
    ) as gs(gun)
    order by gs.gun
  `);

  return {
    gercekUye: s.gercek_uye,
    yeniUye7Gun: s.yeni_uye,
    aktifUye7Gun: s.aktif_uye,
    epostaVeren: s.eposta_veren,
    misafir: s.misafir,
    ornekHesap: s.ornek,
    gercekHikaye: s.gercek_hikaye,
    gercekYanit: s.gercek_yanit,
    cevapsizOrani: s.gercek_hikaye > 0 ? s.yanitsiz_hikaye / s.gercek_hikaye : null,
    tekrarAday: s.tekrar_aday,
    tekrarYazan: s.tekrar_yazan,
    hikaye24Aday: s.hikaye_24s_aday,
    hikaye24Yanitli: s.hikaye_24s_yanitli,
    gunlukKayit: gunler.rows.map((g) => ({ gun: g.gun, sayi: g.sayi })),
  };
}

export async function yonetimKullanicilari(
  tur: YonetimTuru,
  arama: string | null,
): Promise<YonetimKullanicisi[]> {
  const turKosulu =
    tur === "ornek" ? sql`starts_with(u.id, ${ORNEK_ONEKI})` : sql`${gercekUyeKosulu}`;
  const aramaKosulu = arama
    ? sql`and (u.username ilike ${`%${arama}%`} or u.display_username ilike ${`%${arama}%`})`
    : sql``;

  const satirlar = await db.execute<{
    kimlik: string;
    kullanici_adi: string | null;
    gorunen_ad: string | null;
    katilma: Date;
    son_etkinlik: Date | null;
    hikaye: number;
    yanit: number;
    bende: number;
    email: string;
    email_verified: boolean;
    baykus: boolean | null;
    vip: boolean;
    rol: string | null;
    yasakli: boolean | null;
  }>(sql`
    select u.id as kimlik, u.username as kullanici_adi, u.display_username as gorunen_ad,
      u.created_at as katilma,
      greatest(
        (select max(p.olusturma_tarihi) from gonderi p where p.yazar_kimlik = u.id),
        (select max(s.updated_at) from session s where s.user_id = u.id)
      ) as son_etkinlik,
      (select count(*)::int from gonderi p where p.yazar_kimlik = u.id
         and p.ust_gonderi_kimlik is null and p.silinme_tarihi is null) as hikaye,
      (select count(*)::int from gonderi p where p.yazar_kimlik = u.id
         and p.ust_gonderi_kimlik is not null and p.silinme_tarihi is null) as yanit,
      (select count(*)::int from bende b where b.kullanici_kimlik = u.id) as bende,
      u.email, u.email_verified, kp.baykus_rozeti as baykus, ${vipKosulu(sql`u.id`)} as vip, u.role as rol, u.banned as yasakli
    from "user" u
    left join kullanici_profil kp on kp.kullanici_kimlik = u.id
    where ${turKosulu} ${aramaKosulu}
    order by u.created_at desc
    limit 500
  `);

  return satirlar.rows.map((s) => ({
    kimlik: s.kimlik,
    kullaniciAdi: s.kullanici_adi,
    gorunenAd: s.gorunen_ad,
    katilmaTarihi: new Date(s.katilma),
    sonEtkinlik: s.son_etkinlik ? new Date(s.son_etkinlik) : null,
    hikaye: s.hikaye,
    yanit: s.yanit,
    verdigiBende: s.bende,
    eposta: epostaMaskele(s.email),
    epostaDogrulandi: s.email_verified,
    baykus: Boolean(s.baykus),
    vip: Boolean(s.vip),
    rol: s.rol,
    yasakli: Boolean(s.yasakli),
  }));
}
