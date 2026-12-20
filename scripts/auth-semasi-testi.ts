/**
 * better-auth sema uyum testi.
 *
 * Calistir:  pnpm auth:test
 *
 * NEDEN VAR: Sema `@better-auth/cli@1.4.21` ile uretildi ama kurulu better-auth
 * `1.7.4`. Surum uyusmazligi sessiz kalip ilk gercek kayitta patlayabilir.
 * Bu betik adapter katmanini dogrudan kullanip uyumu kanitliyor.
 *
 * E-POSTA GONDERMEZ. `auth.api.signUpEmail` cagrilsaydi Resend uzerinden
 * gercek bir dogrulama e-postasi giderdi; burada adapter'a inip yaziyoruz.
 *
 * Birakilan iz: yok. Olusturulan kayitlar sonunda siliniyor.
 *
 * TUZAK NOTU: Drizzle adapter `id` alanini kabul etmiyor — kimligi kendisi
 * uretiyor. `id` gecilirse uyari verip yok sayiyor ve insert patliyor.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const DAMGA = "sema-testi";

async function ana() {
  const { auth } = await import("../src/lib/auth/index.js");
  const ctx = await auth.$context;
  const adapter = ctx.adapter;

  let hataVar = false;
  const bildir = (tamam: boolean, mesaj: string) => {
    if (!tamam) hataVar = true;
    console.log(`  ${tamam ? "✓" : "✗"} ${mesaj}`);
  };

  console.log("\nbetter-auth sema uyum testi\n" + "─".repeat(62));

  let kullaniciKimlik: string | null = null;
  let oturumKimlik: string | null = null;
  let dogrulamaKimlik: string | null = null;

  // Onceki yarim kalmis kosumdan artik varsa temizle — test idempotent olmali.
  const eski = (await adapter
    .findOne({ model: "user", where: [{ field: "email", value: `${DAMGA}@ornek.gecersiz` }] })
    .catch(() => null)) as Record<string, unknown> | null;
  if (eski?.id) {
    await adapter
      .delete({ model: "user", where: [{ field: "id", value: String(eski.id) }] })
      .catch(() => {});
    console.log("  · onceki kosumdan kalan test kaydi temizlendi");
  }

  try {
    // 1) user — plugin alanlari (username, displayUsername, role, banned) dahil
    const olusan = (await adapter.create({
      model: "user",
      data: {
        name: "Sema Testi",
        email: `${DAMGA}@ornek.gecersiz`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        username: DAMGA,
        displayUsername: DAMGA,
        role: "user",
        banned: false,
      },
    })) as Record<string, unknown>;
    kullaniciKimlik = String(olusan.id);
    bildir(Boolean(kullaniciKimlik), "user yazildi — username + admin alanlari kabul edildi");

    // 2) Okuma — alanlar geri geliyor mu
    const okunan = (await adapter.findOne({
      model: "user",
      where: [{ field: "id", value: kullaniciKimlik }],
    })) as Record<string, unknown> | null;
    bildir(
      okunan?.username === DAMGA && okunan?.role === "user",
      "user okundu — username ve role degerleri yerinde",
    );

    // 3) session — user FK zinciri
    const oturum = (await adapter.create({
      model: "session",
      data: {
        userId: kullaniciKimlik,
        token: `${DAMGA}-jeton`,
        expiresAt: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })) as Record<string, unknown>;
    oturumKimlik = String(oturum.id);
    bildir(Boolean(oturumKimlik), "session yazildi — user FK zinciri saglam");

    // 4) verification — e-posta dogrulama akisinin tablosu
    const dogrulama = (await adapter.create({
      model: "verification",
      data: {
        identifier: DAMGA,
        value: "deger",
        expiresAt: new Date(Date.now() + 60_000),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })) as Record<string, unknown>;
    dogrulamaKimlik = String(dogrulama.id);
    bildir(Boolean(dogrulamaKimlik), "verification yazildi");
  } catch (hata) {
    const h = hata as Error & { cause?: unknown };
    bildir(false, `HATA: ${h.message.slice(0, 300)}`);
    if (h.cause) console.log("    ASIL SEBEP:", String(h.cause).slice(0, 400));
  } finally {
    if (dogrulamaKimlik) {
      await adapter
        .delete({ model: "verification", where: [{ field: "id", value: dogrulamaKimlik }] })
        .catch(() => {});
    }
    if (kullaniciKimlik) {
      await adapter
        .delete({ model: "user", where: [{ field: "id", value: kullaniciKimlik }] })
        .catch(() => {});

      // user silindiyse session da CASCADE ile gitmis olmali
      if (oturumKimlik) {
        const kalan = await adapter
          .findOne({ model: "session", where: [{ field: "id", value: oturumKimlik }] })
          .catch(() => null);
        bildir(kalan === null, "temizlik: user silindi, session CASCADE ile birlikte gitti");
      }
    }
  }

  console.log("─".repeat(62));
  console.log(hataVar ? "SEMA UYUMSUZ — yukaridaki hataya bak\n" : "Sema uyumlu, iz birakilmadi\n");
  if (hataVar) process.exit(1);
}

void ana();
