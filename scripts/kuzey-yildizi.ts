/**
 * Kuzey yildizi olcumu — cevapsiz gonderi orani (KARARLAR.md 9.5).
 *
 * Calistir:  pnpm kuzey-yildizi
 *
 * Hedef: %0. Bu betik GERCEK durumu gosteriyor, hedefi degil.
 *
 * ⚠️ "HAYALET" KONTROLU NEDEN VAR (13 Eylul):
 * Betik bir donem yalnizca `ilk_yanit_zamani`na bakiyordu. `scripts/tohum.ts`
 * ise o alani DOGRUDAN dolduruyordu — altinda tek bir yanit satiri olmadan.
 * Sonuc: betik "%24 cevapsiz" diyordu, gercek %97'ydi. Urunun tek onemli
 * sayisi bize yalan soyluyordu ve hicbir yerde hata gorunmuyordu.
 *
 * Artik iki sayi birden raporlaniyor: alanin soyledigi ve YANIT SATIRLARININ
 * soyledigi. Ikisi ayrisirsa betik bunu acikca yaziyor.
 *
 * NOT: "yanitsiz", "cevapsiz" kelimeleri BU CIKTIDA serbest — muhatabi
 * gelistirici. Ekran metinlerinde yasak (tests/birim/arayuz-dili.test.ts):
 * orada muhatap hikayeyi yazan kisi olabilir.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function ana() {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);

  const { YANIT_GARANTISI } = await import("../src/lib/yapilandirma.js");
  const esikDk = YANIT_GARANTISI.kuyrugaDusmeDakika;
  /**
   * ⚠️ RESMI "GUNUN SORUSU" OLCUME GIRMEZ (KARARLAR.md 42.2).
   * Bir soru hikaye degil: yanit almamasi "birinin utandigi seyi yazip
   * karsiliksiz kalmasi" degil. Sayilsaydi oran 8 saatte bir yapay olarak
   * bozulurdu. Sorular asagida AYRI bir bolumde raporlaniyor.
   */
  const { RESMI_KULLANICI_KIMLIK: RESMI, GUNUN_SORUSU_SLUG } = await import("../src/lib/resmi.js");
  /**
   * ⚠️ ORNEK VE DUNYADAN HIKAYELERI DE OLCUME GIRMEZ (KARARLAR.md 52).
   * Olcu "buraya yazan GERCEK kisi karsilik buldu mu". Tohum hikayeleri
   * kurgu, Dunyadan uyarlamalarinin yazari burada degil; sayilsalardi 120
   * uyarlama orani anlamsizlastirirdi. `/yonetim` de ayni tanimi kullaniyor.
   * Dunyadan asagida AYRI raporlaniyor.
   */
  const { ORNEK_ONEKI: ORNEK, DUNYADAN_KIMLIK: DUNYADAN } = await import("../src/lib/ornek.js");
  const mudahaleDk = YANIT_GARANTISI.elleMudahaleDakika;

  const [t] = await sql`
    select
      count(*)                                                      as toplam,
      count(*) filter (where ilk_yanit_zamani is null)               as yanitsiz,
      count(*) filter (where ilk_yanit_zamani is null
                         and olusturma_tarihi < now() - make_interval(mins => ${esikDk}))
                                                                     as kuyrukta,
      count(*) filter (where ilk_yanit_zamani is null
                         and olusturma_tarihi < now() - make_interval(mins => ${mudahaleDk}))
                                                                     as mudahale
    from gonderi
    where ust_gonderi_kimlik is null and silinme_tarihi is null
      and yazar_kimlik <> ${RESMI}
      and not starts_with(yazar_kimlik, ${ORNEK})
  `;

  /**
   * HAYALET: alan dolu ama altinda gercek yanit yok.
   * Bu satirlar kuyruktan da duser — yani ozellik onlari hic gostermez.
   */
  const [h] = await sql`
    select count(*) as hayalet
    from gonderi g
    where g.ust_gonderi_kimlik is null and g.silinme_tarihi is null
      and g.yazar_kimlik <> ${RESMI}
      and not starts_with(g.yazar_kimlik, ${ORNEK})
      and g.ilk_yanit_zamani is not null
      and not exists (
        select 1 from gonderi y
        where y.ust_gonderi_kimlik = g.kimlik
          and y.silinme_tarihi is null
          and y.yazar_kimlik <> g.yazar_kimlik
      )
  `;

  const toplam = Number(t.toplam);
  const yanitsiz = Number(t.yanitsiz);
  const hayalet = Number(h.hayalet);
  const oran = toplam > 0 ? Math.round((yanitsiz / toplam) * 100) : 0;
  const gercekOran = toplam > 0 ? Math.round(((yanitsiz + hayalet) / toplam) * 100) : 0;

  const [m] = await sql`
    select round(extract(epoch from percentile_cont(0.5) within group (
             order by ilk_yanit_zamani - olusturma_tarihi)) / 60)::int as dakika
    from gonderi
    where ust_gonderi_kimlik is null and silinme_tarihi is null
      and yazar_kimlik <> ${RESMI}
      and not starts_with(yazar_kimlik, ${ORNEK})
      and ilk_yanit_zamani is not null
  `;

  console.log("\nKuzey yildizi — cevapsiz gonderi orani\n" + "─".repeat(62));
  console.log(`  toplam ana hikaye              : ${toplam}   (resmi, ornek ve Dunyadan HARIC)`);
  console.log(`  yanitsiz                       : ${yanitsiz}  (%${oran})`);
  console.log(`  ${esikDk} dk gecmis ve yanitsiz        : ${t.kuyrukta}   <- Katman 2 kuyrugu`);
  console.log(
    `  ${mudahaleDk} dk gecmis ve yanitsiz       : ${t.mudahale}   <- Katman 3 (yazilmadi)`,
  );
  console.log(`  ilk yanita kadar medyan        : ${m?.dakika ?? "-"} dakika  (hedef < ${esikDk})`);
  console.log("─".repeat(62));

  // Dunyadan (KARARLAR.md 52): olcuye girmiyor, ayri satir.
  const [d] = await sql`
    select
      count(*) filter (where g.silinme_tarihi is null)                       as yayinda,
      count(*) filter (where g.silinme_tarihi is not null)                   as kaldirilan,
      count(*) filter (where g.silinme_tarihi is null and exists (
        select 1 from gonderi y
        where y.ust_gonderi_kimlik = g.kimlik and y.silinme_tarihi is null
          and not starts_with(y.yazar_kimlik, ${ORNEK})))                    as yanit_alan
    from gonderi g
    where g.ust_gonderi_kimlik is null and g.yazar_kimlik = ${DUNYADAN}
  `;
  console.log(
    `  Dunyadan (olcuye girmez)       : ${d.yayinda} yayinda, ${d.kaldirilan} kaldirildi, ${d.yanit_alan} gercek yanit aldi`,
  );
  console.log("─".repeat(62));

  if (hayalet > 0) {
    console.log(`  ⚠️  HAYALET KAYIT: ${hayalet} hikayede ilk_yanit_zamani dolu ama`);
    console.log(`      altinda BASKASINDAN gelen gercek yanit YOK.`);
    console.log(`      Bu hikayeler kuyrukta da GORUNMEZ — ozellik onlari atlar.`);
    console.log(
      `      Alanin soyledigi: %${oran}   ·   Yanit satirlarinin soyledigi: %${gercekOran}`,
    );
    console.log(`      Tohum verisinden geliyorsa: pnpm tohum (13 Eylul'de duzeltildi).`);
    console.log("─".repeat(62));
  }

  console.log(
    oran === 0 && hayalet === 0 ? "  Hedefteyiz.\n" : `  HEDEF %0 — su an %${gercekOran}.\n`,
  );

  /**
   * GUNUN SORUSU — ayri tutuluyor, oranin icinde DEGIL (42.2).
   * Sorunun isi insanlari yazmaya davet etmek; olcusu "kac yanit aldi".
   * Yanitsiz soru bir hedef kaybi degil, yalnizca davetin tutmadigi.
   */
  const [q] = await sql`
    select count(*)::int                                          as soru,
           count(*) filter (where ilk_yanit_zamani is null)::int  as yanitsiz,
           coalesce(sum(yanit_sayisi), 0)::int                     as yanit
    from gonderi
    where ust_gonderi_kimlik is null and silinme_tarihi is null
      and yazar_kimlik = ${RESMI}
  `;
  console.log("Gunun sorusu (olcume girmiyor, ayri raporlaniyor, 42.2)");
  console.log("─".repeat(62));
  console.log(`  yazilan soru                   : ${q?.soru ?? 0}`);
  console.log(`  toplam yanit                   : ${q?.yanit ?? 0}`);
  console.log(`  yanit almamis soru             : ${q?.yanitsiz ?? 0}`);
  console.log("─".repeat(62) + "\n");

  /**
   * ── YOGUNLASMA — KONU ETIKETININ OLCUSU (KARARLAR.md 32.5) ──────────────
   *
   * ⚠️ BU BOLUM 32.5'IN ISTEDIGI SAYIYI URETMEK ICIN EKLENDI.
   *
   * 32.5 "olcum: pnpm kuzey-yildizi" diyordu ama betik bu sayiyi HIC
   * basmiyordu — yani karar bir olcu tarif ediyor, arac onu uretmiyordu.
   * Olculemeyen bir hedef, hedef degil temennidir.
   *
   * ⚠️ ASIL SAYI: BASLIK BASINA ORTALAMA GONDERI. Konu etiketinin amaci
   * icerigi YOGUNLASTIRMAK — ayni deneyimi yasayanlarin ayni baslikta
   * bulusmasi. Bu sayi DUSUYORSA etiket ise yaramamis demektir: baslik
   * sayisini artirip her birini seyreltmis oluruz ve "Bunu yasayan N kisi"
   * cumlesi hicbir yerde esigi gecemez (14.1 risk tablosu).
   *
   * Konu kapsamasi da basiliyor: dusuk kapsama, filtrenin cogu basligi
   * "tumu" altinda biraktigi anlamina gelir.
   */
  const [y] = await sql`
    select count(*)::int                                   as baslik_sayisi,
           coalesce(sum(gonderi_sayisi), 0)::int            as gonderi_sayisi,
           count(*) filter (where konu is not null)::int    as konulu
    from baslik
    where silinme_tarihi is null and gonderi_sayisi >= 1
      -- Soru basligi bir deneyimi toplamiyor; ortalamayi sisirirdi (42.2).
      and slug <> ${GUNUN_SORUSU_SLUG}
  `;

  const baslikSayisi = Number(y?.baslik_sayisi ?? 0);
  const ortalama =
    baslikSayisi > 0 ? (Number(y?.gonderi_sayisi ?? 0) / baslikSayisi).toFixed(1) : "-";
  const kapsama = baslikSayisi > 0 ? Math.round((Number(y?.konulu ?? 0) / baslikSayisi) * 100) : 0;

  console.log("Yogunlasma — konu etiketinin olcusu (32.5)");
  console.log("─".repeat(62));
  console.log(`  baslik sayisi                  : ${baslikSayisi}`);
  console.log(`  BASLIK BASINA ORTALAMA GONDERI : ${ortalama}   <- artmali`);
  console.log(`  konusu belli baslik            : ${y?.konulu ?? 0}  (%${kapsama})`);
  console.log("─".repeat(62));
  console.log("  Bu sayi DUSUYORSA konu etiketi ise yaramamis demektir.\n");
}

void ana();
