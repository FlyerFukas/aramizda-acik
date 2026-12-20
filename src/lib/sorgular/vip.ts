import "server-only";

import { sql, type SQL } from "drizzle-orm";

import { user } from "@/lib/db/schema";
import { ORNEK_ONEKI } from "@/lib/ornek";
import { RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { VIP_ESIGI } from "@/lib/yapilandirma";

/**
 * VIP ISARETI (KARARLAR.md 47.3) — yazar `VIP_ESIGI` kadar BASKALARINA
 * yanit yazdiysa ya da adiyla o kadar baslik actiysa.
 *
 * ⚠️ 9.6 ("paylasim karsiligi odul yok") ile bilerek gerilen ozellik;
 * sinirlari:
 *   - YALNIZCA ADIYLA yazilanlar sayiliyor. Anonim yanitlar sayilsaydi
 *     "iki adli yaniti var ama VIP" bilgisi anonim yazdiklarini ele verirdi.
 *   - Kendi hikayesine yazdigi yanit sayilmiyor: VIP baskasina emek verenin.
 *   - Silinen ve moderasyonla gizlenenler sayilmiyor.
 *   - Ornek (tohum) ve resmi hesap VIP olamaz: uydurma etkinlik odul almaz.
 *   - SAYI DISARI CIKMIYOR: yalnizca var/yok. Siralama yok.
 *
 * Her sorgu `user` tablosunu birlestiriyor; ilintili alt sorgu `user.id`
 * uzerinden. Esleme anonim gonderide `false`a zorluyor (baykus ile ayni).
 */
/** Kimlik ifadesi verilen kisinin VIP olup olmadigi (yonetim paneli `u.id` geciyor). */
export function vipKosulu(kimlik: SQL) {
  return sql<boolean>`(
  not starts_with(${kimlik}, ${ORNEK_ONEKI}) and ${kimlik} <> ${RESMI_KULLANICI_KIMLIK} and (
    (select count(*) from gonderi y
      where y.yazar_kimlik = ${kimlik} and y.ust_gonderi_kimlik is not null
        and y.anonim_mi = false and y.silinme_tarihi is null and y.gizlenme_tarihi is null
        and exists (select 1 from gonderi u
                    where u.kimlik = y.ust_gonderi_kimlik and u.yazar_kimlik <> y.yazar_kimlik)
    ) >= ${VIP_ESIGI}
    or
    (select count(*) from baslik b
      where b.acan_kullanici_kimlik = ${kimlik} and b.silinme_tarihi is null
        and exists (select 1 from gonderi h
                    where h.baslik_kimlik = b.kimlik and h.yazar_kimlik = b.acan_kullanici_kimlik
                      and h.ust_gonderi_kimlik is null and h.anonim_mi = false
                      and h.silinme_tarihi is null and h.gizlenme_tarihi is null)
    ) >= ${VIP_ESIGI}
  )
)`;
}

export const yazarVipSutunu = vipKosulu(sql`${user.id}`);
