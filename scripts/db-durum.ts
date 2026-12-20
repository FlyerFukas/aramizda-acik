/**
 * Veritabani durumu — Neon'da ne var, ne yok.
 *
 * Calistir:  pnpm db:durum
 *
 * Migration uygulanmis mi, hangi tablolar ayakta, yabanci anahtarlar yerinde mi
 * sorularinin cevabi. Hicbir sey yazmaz, sadece okur.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function ana() {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);

  const tablolar = await sql`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
    order by table_name
  `;

  const enumlar = await sql`
    select typname, count(enumlabel)::int as deger_sayisi
    from pg_type t
    join pg_enum e on e.enumtypid = t.oid
    where t.typtype = 'e'
    group by typname
    order by typname
  `;

  const yabanciAnahtarlar = await sql`
    select
      tc.table_name          as kaynak_tablo,
      kcu.column_name        as kaynak_kolon,
      ccu.table_name         as hedef_tablo,
      rc.delete_rule         as silme_kurali
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on kcu.constraint_name = tc.constraint_name
    join information_schema.constraint_column_usage ccu
      on ccu.constraint_name = tc.constraint_name
    join information_schema.referential_constraints rc
      on rc.constraint_name = tc.constraint_name
    where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
    order by tc.table_name, kcu.column_name
  `;

  console.log(`\nTABLOLAR (${tablolar.length})`);
  console.log("─".repeat(64));
  if (tablolar.length === 0) {
    console.log("  (bos — migration uygulanmamis)");
  } else {
    for (const t of tablolar) console.log(`  ${t.table_name}`);
  }

  console.log(`\nENUM'LAR (${enumlar.length})`);
  console.log("─".repeat(64));
  if (enumlar.length === 0) console.log("  (yok)");
  for (const e of enumlar) console.log(`  ${e.typname} (${e.deger_sayisi} deger)`);

  console.log(`\nYABANCI ANAHTARLAR (${yabanciAnahtarlar.length})`);
  console.log("─".repeat(64));
  if (yabanciAnahtarlar.length === 0) console.log("  (yok)");
  for (const f of yabanciAnahtarlar) {
    console.log(
      `  ${String(f.kaynak_tablo).padEnd(20)} ${String(f.kaynak_kolon).padEnd(24)}` +
        ` -> ${String(f.hedef_tablo).padEnd(14)} ${f.silme_kurali}`,
    );
  }
  console.log();
}

void ana();
