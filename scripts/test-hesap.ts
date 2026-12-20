/**
 * Gelistirme icin dogrulanmis test hesaplari olusturur.
 *
 * Calistir:  pnpm test-hesap
 *
 * ⚠️ YALNIZCA GELISTIRME. Uretimde calismayi reddediyor.
 *
 * NEDEN VAR: `requireEmailVerification: true` acik ve Resend alan adi
 * dogrulanmadigi icin yerelde dogrulama e-postasi teslim edilemiyor. Bu betik
 * hesabi better-auth'un KENDI API'siyle olusturuyor (parola dogru hash'leniyor),
 * ardindan `email_verified` alanini dogrudan isaretliyor.
 *
 * Boylece "Ben de" dugmesi, kompozor ve oturum gerektiren her sey yerelde
 * test edilebiliyor.
 *
 * IKI HESAP olusturuyor. Bildirimler tek hesapla TEST EDILEMEZ: kendi
 * gonderine "ben de" demek ya da kendi hikayene yanit yazmak bildirim
 * uretmiyor (KANCA-DONGUSU.md 6.5, Kapi 0). Ikinci hesap bunun icin var.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const PAROLA = process.env.TEST_PAROLA ?? "";

const HESAPLAR = [
  { kullaniciAdi: "deneme_hesap", eposta: "deneme_hesap@ornek.gecersiz" },
  { kullaniciAdi: "deneme_iki", eposta: "deneme_iki@ornek.gecersiz" },
] as const;

async function ana() {
  if (process.env.NODE_ENV === "production") {
    console.error("Test hesabi uretimde olusturulamaz.");
    process.exit(1);
  }

  const { auth } = await import("../src/lib/auth/index.js");
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);

  console.log("\nTest hesaplari\n" + "─".repeat(58));

  for (const hesap of HESAPLAR) {
    // Onceki kosumdan kalan varsa temizle — betik idempotent olmali.
    const eski = await sql`delete from "user" where email = ${hesap.eposta} returning id`;
    if (eski.length > 0) console.log(`  · ${hesap.kullaniciAdi}: onceki hesap silindi`);

    /**
     * Kayit better-auth'un PUBLIC API'siyle yapiliyor.
     *
     * `internalAdapter` denendi ama imzasi surumle degisiyor (12 Eylul'de
     * `createUser` iki argumana gecmisti). Public API daha kararli ve parolayi
     * dogru algoritmayla hash'liyor — elle insert edilse giris calismazdi.
     *
     * E-posta gonderimi arka planda patliyor (Resend alan adi yok); kaydi
     * engellemiyor, zaten dogrulamayi asagida elle isaretliyoruz.
     */
    await auth.api.signUpEmail({
      body: {
        email: hesap.eposta,
        password: PAROLA,
        name: hesap.kullaniciAdi,
        username: hesap.kullaniciAdi,
      },
    });

    const [olusan] = await sql`select id from "user" where email = ${hesap.eposta}`;
    if (!olusan) throw new Error(`Hesap olusturulamadi: ${hesap.kullaniciAdi}`);

    // E-posta teslim edilemedigi icin dogrulamayi elle isaretliyoruz.
    await sql`update "user" set email_verified = true where id = ${olusan.id}`;

    // Uygulama tarafi profil satiri
    await sql`
      insert into kullanici_profil (kullanici_kimlik)
      values (${olusan.id})
      on conflict (kullanici_kimlik) do nothing
    `;

    console.log(`  ✓ ${hesap.kullaniciAdi} olusturuldu ve dogrulandi`);
  }

  console.log("─".repeat(58));
  for (const hesap of HESAPLAR) {
    console.log(`  ${hesap.kullaniciAdi.padEnd(14)} ${hesap.eposta}`);
  }
  console.log(`  parola (ikisi de)  ${PAROLA}`);
  console.log("─".repeat(58));
  console.log("  Giris: http://localhost:3300/tr/giris");
  console.log("  Silmek icin: pnpm test-kullanici:temizle\n");
}

void ana();
