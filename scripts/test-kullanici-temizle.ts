/**
 * Elle yapilan kayit denemelerinden kalan test kullanicilarini siler.
 *
 * Calistir:  pnpm test-kullanici:temizle
 *
 * Onek `deneme_` olan kullanicilari hedefliyor. `user` silinince profil,
 * oturum, gonderi ve "ben de" kayitlari CASCADE ile birlikte gidiyor.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const ONEK = "deneme_";

async function ana() {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);

  const kullanicilar = await sql`
    select id, username, email, email_verified
    from "user"
    where username like ${ONEK + "%"}
  `;

  console.log(`\nBulunan test kullanicisi: ${kullanicilar.length}`);
  for (const k of kullanicilar) {
    console.log(
      `  ${String(k.username).padEnd(20)} dogrulanmis=${k.email_verified}  ${String(k.id).slice(0, 10)}…`,
    );
  }

  if (kullanicilar.length === 0) {
    console.log();
    return;
  }

  const silinen = await sql`delete from "user" where username like ${ONEK + "%"} returning id`;
  console.log(`\nSilindi: ${silinen.length} kullanici (profil/oturum CASCADE ile)\n`);
}

void ana();
