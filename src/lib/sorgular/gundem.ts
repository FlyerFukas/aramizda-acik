import "server-only";

import { and, desc, eq, gte, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, gonderi } from "@/lib/db/schema";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { ORNEK_ONEKI } from "@/lib/ornek";
import { GUNUN_SORUSU_SLUG, RESMI_KULLANICI_KIMLIK } from "@/lib/resmi";
import { slugYolu } from "@/lib/slug";
import { GUNDEM, gundemYariOmru, type Konu } from "@/lib/yapilandirma";

/**
 * KESFET GUNDEMI (KARARLAR.md 45.5).
 *
 * ⚠️ BU BIR SIRALAMA ve 9.3 "en cok yazilan basliklar siralamasi yok"
 * diyordu. Furkan'in istegiyle, su sinirlarla var (hepsi
 * `tests/birim/gundem-denetimi.test.ts` ile kilitli):
 *
 *   1. OLCUT GENISLIK, HACIM DEGIL: her kisi bir basliga EN FAZLA BIR katki
 *      veriyor (ic sorgu baslik + yazar basina tek satir). Tek kisinin on
 *      yazisi gundem yapmaz; gundem "cok kisi bunu yasiyor"un kaniti, bir
 *      yazarin sesi degil.
 *      TAZELIK (57): o katki, kisinin bu basliga son yazisinin yasina gore
 *      yarilaniyor (`gundemYariOmru`). Bes gun once iki kisinin yazdigi
 *      baslik, bir saat once iki kisinin yazdigi basligin onune gecemiyor;
 *      gundem yazilanlara gore kendiliginden donuyor. Esitlikte farkli kisi
 *      sayisi, sonra son hareket.
 *   2. ORNEK VE RESMI HESAP SAYILMIYOR. Gundem bir sosyal kanit; uydurma
 *      icerikten turetilirse sahte sosyal kanit olur (42). Gercek hareket
 *      azken gundem kisa, bu dogru olan.
 *   3. SAYI DISARI CIKMIYOR: donen tipte sayi alani YOK. Sayi yalnizca
 *      `orderBy`da yasiyor. Ekranda ne "N kisi" ne "#1" var.
 *   4. Hic gercek hareket yoksa bos liste doner ve bolum hic cizilmez.
 *
 * ENGELLEME (B5): izleyenin engelledigi ya da sessize aldigi kisilerin
 * yazdiklari sayilmiyor. Yoksa engellenen biri bir basligi izleyenin
 * gundemine tasiyabilirdi.
 *
 * Yanitlar da sayiliyor: bir basliga yanit yazan kisi de o konunun icinde.
 * Anonim yazilar da sayiliyor ama kimin yazdigi hicbir yere tasinmiyor,
 * yalnizca kac FARKLI kisi oldugu siralamaya giriyor.
 */
export type GundemBasligi = {
  kimlik: string;
  metin: string;
  /** Baslik sayfasi yolu (`slugYolu`). */
  yol: string;
};

export async function gundemdekiBasliklar(
  /** Kesfet'te konu secildiyse gundem de o konuya daraliyor (45.5). */
  konu: Konu | undefined,
  /** Oturumsuzda `null`: engelleme suzgeci kurulmuyor. */
  izleyenKimlik: string | null,
  simdi = new Date(),
): Promise<GundemBasligi[]> {
  const pencereler = GUNDEM.pencerelerSaat;
  for (const [i, saat] of pencereler.entries()) {
    const sinir = new Date(simdi.getTime() - saat * 3600_000);
    const liste = await penceredekiler(sinir, gundemYariOmru(saat), simdi, konu, izleyenKimlik);
    const sonPencere = i === pencereler.length - 1;
    if (liste.length >= GUNDEM.enAzBaslik || sonPencere) return liste;
  }
  return [];
}

async function penceredekiler(
  sinir: Date,
  yariOmurSaat: number,
  simdi: Date,
  konu: Konu | undefined,
  izleyenKimlik: string | null,
): Promise<GundemBasligi[]> {
  /*
    KISI BASI TEK KATKI: ic sorgu her (baslik, yazar) cifti icin tek satir,
    o kisinin bu basliga penceredeki SON yazisinin zamani.
  */
  const katki = db
    .select({
      baslikKimlik: gonderi.baslikKimlik,
      yazarKimlik: gonderi.yazarKimlik,
      son: sql<string>`max(${gonderi.olusturmaTarihi})`.as("katki_son"),
    })
    .from(gonderi)
    .innerJoin(baslik, eq(baslik.kimlik, gonderi.baslikKimlik))
    .where(
      and(
        gte(gonderi.olusturmaTarihi, sinir),
        isNull(gonderi.silinmeTarihi),
        isNull(gonderi.gizlenmeTarihi),
        isNull(baslik.silinmeTarihi),
        /*
          ⚠️ ICINDE GORUNUR HIKAYE OLMAYAN BASLIK GUNDEME GIRMEZ — ve bunu
          `gonderiSayisi` SOYLEYEMEZ: sayac silineni dusuyor, moderasyonla
          GIZLENENI dusmuyor. Tek hikayesi gizlenmis bir baslik, altindaki
          yanitlar yuzunden gundeme cikip bos bir sayfaya goturuyordu.
        */
        sql`exists (
          select 1 from ${gonderi} as gorunur
          where gorunur.baslik_kimlik = ${baslik.kimlik}
            and gorunur.ust_gonderi_kimlik is null
            and gorunur.silinme_tarihi is null
            and gorunur.gizlenme_tarihi is null
        )`,
        // Yanit ancak ust hikayesi hala gorunurse sayiliyor.
        sql`(${gonderi.ustGonderiKimlik} is null or exists (
          select 1 from ${gonderi} as ust
          where ust.kimlik = ${gonderi.ustGonderiKimlik}
            and ust.silinme_tarihi is null
            and ust.gizlenme_tarihi is null
        ))`,
        // Geri bildirim kanali (14.2) bir baslik vitrini degil; one cikarilmasi 9.6 ihlali.
        eq(baslik.resmiMi, false),
        // ⚠️ Ornek (tohum) icerik gundem URETMEZ (45.5 · 42). `LIKE` degil:
        // `_` orada joker karakter.
        sql`not starts_with(${gonderi.yazarKimlik}, ${ORNEK_ONEKI})`,
        ne(gonderi.yazarKimlik, RESMI_KULLANICI_KIMLIK),
        ne(baslik.slug, GUNUN_SORUSU_SLUG),
        konu ? eq(baslik.konu, konu) : undefined,
        engellemeDisi(izleyenKimlik, gonderi.yazarKimlik),
      ),
    )
    .groupBy(gonderi.baslikKimlik, gonderi.yazarKimlik)
    .as("katki");

  /*
    TAZELIK AGIRLIGI: katki 1'den baslar, son yazi `yariOmurSaat` eskidikce
    yarilanir. Toplam = tazelik agirlikli farkli kisi. Sayi disari CIKMIYOR,
    yalnizca siralamada.
  */
  const skor = sql`sum(power(0.5,
    extract(epoch from (${simdi.toISOString()}::timestamptz - ${katki.son})) / ${yariOmurSaat * 3600}
  ))`;
  const kisi = sql`count(distinct ${katki.yazarKimlik})`;
  const sonHareket = sql`max(${katki.son})`;

  const satirlar = await db
    .select({ kimlik: baslik.kimlik, metin: baslik.metin })
    .from(katki)
    .innerJoin(baslik, eq(baslik.kimlik, katki.baslikKimlik))
    .groupBy(baslik.kimlik, baslik.metin)
    .orderBy(desc(skor), desc(kisi), desc(sonHareket))
    .limit(GUNDEM.enFazla);

  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    metin: s.metin,
    yol: slugYolu(s.metin, s.kimlik),
  }));
}
