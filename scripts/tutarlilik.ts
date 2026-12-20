/**
 * Sayac tutarliligi — denetle ve istege bagli ONAR.
 *
 *   pnpm tutarlilik          -> yalnizca raporla
 *   pnpm tutarlilik --duzelt -> bulduklarini yeniden hesapla
 *
 * ── NEDEN VAR ──────────────────────────────────────────────────────────────
 *
 * Bu urunde sayaclar TURETILMIS veri: `gonderi.yanit_sayisi`,
 * `gonderi.ilk_yanit_zamani`, `baslik.gonderi_sayisi`, `gonderi.bende_sayisi`,
 * `kullanici_profil.destek_sayaci` — hepsinin bir de GERCEGI var, satirlarin
 * kendisi. Ikisi ayrisirsa hata SESSIZ olur ve en cok onemsedigimiz yerde
 * vurur: `ilk_yanit_zamani` dolu ama altinda yanit yoksa, hikaye yanit
 * kuyruguna bir daha ASLA girmez ve gercekten cevapsiz kalan biri terk edilir.
 *
 * 19 Eylul'de yazma dizileri `dbIslem.transaction()` icine alindi; o YENI
 * sapmayi engelliyor. Bu betik MEVCUT sapmayi buluyor — goc, elle SQL, yarim
 * kalmis eski istek ya da tohum verisi yuzunden olusmus olabilir.
 *
 * ⚠️ `pnpm kuzey-yildizi` hayaleti RAPORLUYOR ama duzeltmiyor; ikisi
 * birbirinin yerine gecmiyor.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const duzelt = process.argv.includes("--duzelt");

const { db } = await import("../src/lib/db/index.js");
const { sql } = await import("drizzle-orm");
// Baslik sayaci Dunyadan hikayesini saymiyor (KARARLAR.md 52; eylemle ayni tanim).
const { DUNYADAN_KIMLIK: DUNYADAN } = await import("../src/lib/ornek.js");

type Satir = Record<string, unknown>;
const satirlar = (sonuc: unknown): Satir[] =>
  ((sonuc as { rows?: Satir[] }).rows ?? (sonuc as Satir[])) as Satir[];

let bulunan = 0;

console.log("\nSayac tutarliligi");
console.log("─".repeat(62));

/* ── 1. Hikayelerin yanit sayaci ve ilk yanit zamani ─────────────────────── */
const hikayeler = satirlar(
  await db.execute(sql`
    select g.kimlik, left(coalesce(g.govde, g.tek_cumle, '(yalnizca duygu)'), 46) as ozet,
           g.yanit_sayisi, g.ilk_yanit_zamani,
           (select count(*)::int from gonderi y
              where y.ust_gonderi_kimlik = g.kimlik
                and y.silinme_tarihi is null and y.gizlenme_tarihi is null) as gercek_yanit,
           (select min(y.olusturma_tarihi) from gonderi y
              where y.ust_gonderi_kimlik = g.kimlik
                and y.silinme_tarihi is null and y.gizlenme_tarihi is null
                and y.yazar_kimlik <> g.yazar_kimlik
                and not exists (
                  select 1 from engelleme e
                  where e.engelleyen_kimlik = g.yazar_kimlik
                    and e.engellenen_kimlik = y.yazar_kimlik
                )) as gercek_ilk
    from gonderi g
    where g.ust_gonderi_kimlik is null and g.silinme_tarihi is null`),
);

const bozukHikaye = hikayeler.filter(
  (h) =>
    h.yanit_sayisi !== h.gercek_yanit ||
    String(h.ilk_yanit_zamani ?? "") !== String(h.gercek_ilk ?? ""),
);

console.log(`  hikaye sayaclari : ${hikayeler.length} kayit, ${bozukHikaye.length} tutarsiz`);
for (const h of bozukHikaye) {
  bulunan++;
  console.log(
    `    yanit ${h.yanit_sayisi}->${h.gercek_yanit}  ` +
      `ilkYanit ${h.ilk_yanit_zamani ? "dolu" : "null"}->${h.gercek_ilk ? "dolu" : "null"}  ${h.ozet}`,
  );
}

/* ── 2. Basliklarin gonderi sayaci ───────────────────────────────────────── */
const basliklar = satirlar(
  await db.execute(sql`
    select b.kimlik, b.metin, b.gonderi_sayisi,
           (select count(*)::int from gonderi g
              where g.baslik_kimlik = b.kimlik
                and g.ust_gonderi_kimlik is null and g.silinme_tarihi is null
                and g.yazar_kimlik <> ${DUNYADAN}) as gercek
    from baslik b where b.silinme_tarihi is null`),
);
const bozukBaslik = basliklar.filter((b) => b.gonderi_sayisi !== b.gercek);
console.log(`  baslik sayaclari : ${basliklar.length} kayit, ${bozukBaslik.length} tutarsiz`);
for (const b of bozukBaslik) {
  bulunan++;
  console.log(`    ${b.gonderi_sayisi}->${b.gercek}  ${b.metin}`);
}

/* ── 3. "Ben de" / "bende olmadi" sayaclari ──────────────────────────────── */
const isaretler = satirlar(
  await db.execute(sql`
    select g.kimlik, g.bende_sayisi, g.bende_olmadi_sayisi,
           (select count(*)::int from bende x where x.gonderi_kimlik = g.kimlik) as gercek_bende,
           (select count(*)::int from bende_olmadi x where x.gonderi_kimlik = g.kimlik) as gercek_olmadi
    from gonderi g where g.silinme_tarihi is null`),
);
const bozukIsaret = isaretler.filter(
  (g) => g.bende_sayisi !== g.gercek_bende || g.bende_olmadi_sayisi !== g.gercek_olmadi,
);
console.log(`  isaret sayaclari : ${isaretler.length} kayit, ${bozukIsaret.length} tutarsiz`);

/* ── 4. Destek sayaci (kademenin tek olcutu — KARARLAR.md 9.2) ───────────── */
const destek = satirlar(
  await db.execute(sql`
    select p.kullanici_kimlik, p.destek_sayaci,
           (select count(*)::int from iyi_geldi i
              where i.alan_kullanici_kimlik = p.kullanici_kimlik) as gercek
    from kullanici_profil p`),
);
const bozukDestek = destek.filter((p) => p.destek_sayaci !== p.gercek);
console.log(`  destek sayaclari : ${destek.length} kayit, ${bozukDestek.length} tutarsiz`);

console.log("─".repeat(62));

if (bulunan === 0 && bozukIsaret.length === 0 && bozukDestek.length === 0) {
  console.log("  ✓ Tum sayaclar gercekle uyumlu.\n");
  process.exit(0);
}

if (!duzelt) {
  console.log("  Duzeltmek icin: pnpm tutarlilik --duzelt\n");
  process.exit(1);
}

/* ── ONARIM ──────────────────────────────────────────────────────────────── */
console.log("  Onariliyor…");

await db.execute(sql`
  update gonderi g set
    yanit_sayisi = (select count(*)::int from gonderi y
      where y.ust_gonderi_kimlik = g.kimlik
        and y.silinme_tarihi is null and y.gizlenme_tarihi is null),
    ilk_yanit_zamani = (select min(y.olusturma_tarihi) from gonderi y
      where y.ust_gonderi_kimlik = g.kimlik
        and y.silinme_tarihi is null and y.gizlenme_tarihi is null
        and y.yazar_kimlik <> g.yazar_kimlik
        and not exists (
          select 1 from engelleme e
          where e.engelleyen_kimlik = g.yazar_kimlik
            and e.engellenen_kimlik = y.yazar_kimlik))
  where g.ust_gonderi_kimlik is null and g.silinme_tarihi is null`);

await db.execute(sql`
  update baslik b set gonderi_sayisi = (
    select count(*)::int from gonderi g
    where g.baslik_kimlik = b.kimlik
      and g.ust_gonderi_kimlik is null and g.silinme_tarihi is null
      and g.yazar_kimlik <> ${DUNYADAN})
  where b.silinme_tarihi is null`);

await db.execute(sql`
  update gonderi g set
    bende_sayisi = (select count(*)::int from bende x where x.gonderi_kimlik = g.kimlik),
    bende_olmadi_sayisi = (select count(*)::int from bende_olmadi x where x.gonderi_kimlik = g.kimlik)
  where g.silinme_tarihi is null`);

await db.execute(sql`
  update kullanici_profil p set destek_sayaci = (
    select count(*)::int from iyi_geldi i where i.alan_kullanici_kimlik = p.kullanici_kimlik)`);

console.log("  ✓ Sayaclar yeniden hesaplandi. Dogrulamak icin: pnpm tutarlilik\n");
