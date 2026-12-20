/**
 * Servis bağlantı testi — altı dış servisin de gerçekten çalıştığını doğrular.
 *
 * Çalıştır:  pnpm servis-testi
 *
 * Hiçbir test kalıcı iz bırakmaz: Redis'e yazdığını siler, Pusher'a kimsenin
 * dinlemediği bir kanala olay atar, Resend'de e-posta göndermez, Cloudinary'de
 * ping atar, Turnstile'a kasten geçersiz bir jeton yollar.
 */
import { config } from "dotenv";

config({ path: ".env.local" });

type Sonuc = { servis: string; tamam: boolean; mesaj: string };

const sonuclar: Sonuc[] = [];

function kaydet(servis: string, tamam: boolean, mesaj: string) {
  sonuclar.push({ servis, tamam, mesaj });
  console.log(`${tamam ? "  ✓" : "  ✗"} ${servis.padEnd(12)} ${mesaj}`);
}

function eksik(ad: string): boolean {
  return !process.env[ad] || process.env[ad]!.trim() === "";
}

// ---------------------------------------------------------------- Neon
async function neonTesti() {
  if (eksik("DATABASE_URL")) return kaydet("Neon", false, "DATABASE_URL tanımlı değil");
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL!);
    const satirlar = await sql`select version() as surum, current_database() as vt`;
    const { surum, vt } = satirlar[0] as { surum: string; vt: string };
    kaydet("Neon", true, `${vt} · ${surum.split(",")[0]}`);
  } catch (hata) {
    kaydet("Neon", false, (hata as Error).message.slice(0, 90));
  }
}

// ------------------------------------------------------------- Upstash
async function upstashTesti() {
  if (eksik("UPSTASH_REDIS_REST_URL") || eksik("UPSTASH_REDIS_REST_TOKEN")) {
    return kaydet("Upstash", false, "REST URL veya TOKEN tanımlı değil");
  }
  try {
    const { Redis } = await import("@upstash/redis");
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    const anahtar = "sosyal-ag:baglanti-testi";
    await redis.set(anahtar, "tamam", { ex: 30 });
    const okunan = await redis.get<string>(anahtar);
    await redis.del(anahtar);
    kaydet(
      "Upstash",
      okunan === "tamam",
      okunan === "tamam" ? "yaz/oku/sil çalışıyor" : "okunan değer beklenenden farklı",
    );
  } catch (hata) {
    kaydet("Upstash", false, (hata as Error).message.slice(0, 90));
  }
}

// ---------------------------------------------------------- Cloudinary
async function cloudinaryTesti() {
  if (eksik("CLOUDINARY_CLOUD_NAME") || eksik("CLOUDINARY_API_SECRET")) {
    return kaydet("Cloudinary", false, "cloud name veya API secret tanımlı değil");
  }
  try {
    const { v2: cloudinary } = await import("cloudinary");
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const cevap = await cloudinary.api.ping();
    const kullanim = await cloudinary.api.usage().catch(() => null);
    const kredi = kullanim?.credits
      ? ` · ${kullanim.credits.used_percent ?? 0}% kredi kullanılmış`
      : "";
    kaydet("Cloudinary", cevap.status === "ok", `${cevap.status}${kredi}`);
  } catch (hata) {
    kaydet("Cloudinary", false, (hata as Error).message.slice(0, 90));
  }
}

// -------------------------------------------------------------- Pusher
async function pusherTesti() {
  if (eksik("PUSHER_APP_ID") || eksik("PUSHER_SECRET")) {
    return kaydet("Pusher", false, "app id veya secret tanımlı değil");
  }
  try {
    const { default: Pusher } = await import("pusher");
    const pusher = new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      useTLS: true,
    });
    await pusher.trigger("baglanti-testi", "deneme", { zaman: "test" });
    kaydet("Pusher", true, `cluster "${process.env.NEXT_PUBLIC_PUSHER_CLUSTER}" · olay gönderildi`);
  } catch (hata) {
    kaydet("Pusher", false, (hata as Error).message.slice(0, 90));
  }
}

// -------------------------------------------------------------- Resend
async function resendTesti() {
  if (eksik("RESEND_API_KEY")) return kaydet("Resend", false, "API anahtarı tanımlı değil");
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { data, error } = await resend.domains.list();

    // "restricted_api_key" = anahtar GEÇERLİ ama yalnızca gönderme yetkisi var.
    // Bu doğru yapılandırma (kurulum rehberi "Sending access" öneriyor) —
    // alan adı listesini okuyamaması bir kusur değil.
    if (error) {
      const kisitli = error.name === "restricted_api_key";
      return kaydet(
        "Resend",
        kisitli,
        kisitli
          ? "anahtar geçerli · yalnızca gönderme yetkisi (doğru yapılandırma)"
          : error.message.slice(0, 90),
      );
    }

    const adlar = (data?.data ?? []).map((d) => `${d.name} (${d.status})`);
    kaydet(
      "Resend",
      true,
      adlar.length
        ? `alan adları: ${adlar.join(", ")}`
        : "anahtar geçerli · alan adı yok → yalnızca kendi adresine gönderebilirsin",
    );
  } catch (hata) {
    kaydet("Resend", false, (hata as Error).message.slice(0, 90));
  }
}

// ----------------------------------------------------------- Turnstile
async function turnstileTesti() {
  if (eksik("TURNSTILE_SECRET_KEY")) {
    return kaydet("Turnstile", false, "secret key tanımlı değil");
  }
  try {
    // Kasten geçersiz bir jeton yolluyoruz. Secret DOĞRUYSA Cloudflare
    // "invalid-input-response" (jeton kötü) der; secret YANLIŞSA
    // "invalid-input-secret" der. Ayrım secret'i doğrular.
    const cevap = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY!,
        response: "gecersiz-test-jetonu",
      }),
    });
    const veri = (await cevap.json()) as { success: boolean; "error-codes"?: string[] };
    const kodlar = veri["error-codes"] ?? [];
    if (kodlar.includes("invalid-input-secret")) {
      kaydet("Turnstile", false, "secret key geçersiz");
    } else {
      kaydet("Turnstile", true, "secret key geçerli");
    }
  } catch (hata) {
    kaydet("Turnstile", false, (hata as Error).message.slice(0, 90));
  }
}

// ----------------------------------------------------------------- ana
async function ana() {
  console.log("\nServis bağlantı testi\n" + "─".repeat(60));
  // Sırayla: hata çıkarsa hangi serviste olduğu karışmasın.
  await neonTesti();
  await upstashTesti();
  await cloudinaryTesti();
  await pusherTesti();
  await resendTesti();
  await turnstileTesti();

  const basarili = sonuclar.filter((s) => s.tamam).length;
  console.log("─".repeat(60));
  console.log(`${basarili}/${sonuclar.length} servis çalışıyor\n`);

  if (basarili < sonuclar.length) {
    const hatalilar = sonuclar.filter((s) => !s.tamam).map((s) => s.servis);
    console.log(`Sorunlu: ${hatalilar.join(", ")}`);
    process.exit(1);
  }
}

void ana();
