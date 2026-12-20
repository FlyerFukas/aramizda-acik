/**
 * Tohum verisini siler — `tohum_` onekli her sey.
 *
 * Calistir:  pnpm tohum:temizle
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function ana() {
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  const { and, like, ne } = await import("drizzle-orm");
  const { DUNYADAN_KIMLIK } = await import("../src/lib/ornek.js");
  const sema = await import("../src/lib/db/schema/index.js");

  const db = drizzle(neon(process.env.DATABASE_URL!), { schema: sema });

  // user CASCADE: profil, gonderi, bende, iyi_geldi hepsi birlikte gidiyor.
  const kullanicilar = await db
    .delete(sema.user)
    // ⚠️ Dunyadan hesabi HARIC (KARARLAR.md 52): CASCADE onun hikayelerinin
    // altindaki GERCEK kullanici yanitlarini da silerdi. Kaldirma: `pnpm dunyadan`.
    .where(and(like(sema.user.id, "tohum_%"), ne(sema.user.id, DUNYADAN_KIMLIK)))
    .returning({ id: sema.user.id });
  const basliklar = await db
    .delete(sema.baslik)
    .where(like(sema.baslik.slug, "tohum_%"))
    .returning({ kimlik: sema.baslik.kimlik });

  console.log(`\nSilindi: ${kullanicilar.length} kullanici, ${basliklar.length} baslik\n`);
}

void ana();
