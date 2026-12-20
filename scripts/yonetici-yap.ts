/**
 * Bir hesabi YONETICI yapar (KARARLAR.md 46.6) — `/yonetim` ve `/moderasyon`.
 *
 *   pnpm yonetici-yap <kullanici_adi>          yetki verir
 *   pnpm yonetici-yap <kullanici_adi> --geri   yetkiyi alir
 *
 * ⚠️ Yerel veritabani CANLI veritabani: bu betik canlidaki hesabi degistirir.
 * Yalnizca hesabin sahibi onayladiginda calistir. Ornek, misafir ve resmi
 * hesaplar yonetici yapilamaz.
 */
import { neon } from "@neondatabase/serverless";

process.loadEnvFile(".env.local");

const [ad, bayrak] = process.argv.slice(2);
if (!ad) {
  console.error("Kullanim: pnpm yonetici-yap <kullanici_adi> [--geri]");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL!);
const rol = bayrak === "--geri" ? "user" : "admin";

const [once] =
  await sql`select id, username, role from "user" where username = ${ad.toLowerCase()}`;
if (!once) {
  console.error(`Boyle bir kullanici yok: ${ad}`);
  process.exit(1);
}
if (/^(tohum_|misafir_)/.test(once.id as string) || once.id === "aramizda_resmi") {
  console.error("Ornek, misafir ya da resmi hesap yonetici yapilamaz.");
  process.exit(1);
}
await sql`update "user" set role = ${rol}, updated_at = now() where id = ${once.id}`;
const [sonra] = await sql`select username, role from "user" where id = ${once.id}`;
console.log(`${sonra!.username}: ${once.role ?? "user"} -> ${sonra!.role}`);
