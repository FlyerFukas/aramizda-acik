import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, captcha, username, USERNAME_ERROR_CODES } from "better-auth/plugins";

import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { dogrulamaEpostasi, epostaGonder, parolaSifirlamaEpostasi } from "@/lib/eposta/gonder";
import { epostasizMi } from "@/lib/auth/epostasiz";
import {
  ayrilmisAdMi,
  gorunenAdKilidi,
  kullaniciAdiBicimdeMi,
  YENI_AD_YOLLARI,
} from "@/lib/auth/kullanici-adi";
import { captchaAcikMi } from "@/lib/auth/prova";

/**
 * Kimlik dogrulama yapilandirmasi.
 *
 * Kararlar: KARARLAR.md Bolum 2 (moderasyon katmanlari) + Bolum 9.
 *
 * ---------------------------------------------------------------------------
 * SEMA URETIMI
 *
 * `user` / `session` / `account` / `verification` tablolari bu dosyadan
 * turetiliyor:
 *
 *     npx @better-auth/cli generate --config src/lib/auth/index.ts
 *
 * Elle yazilmiyor — alan adlari kutuphanenin ic sozlesmesi; yanlis tahmin
 * auth'u calisma zamaninda kirar.
 * ---------------------------------------------------------------------------
 *
 * `server-only` BILEREK import edilmedi: better-auth CLI bu dosyayi Next.js
 * disinda yukluyor ve `server-only` orada hata veririyor. Dosya zaten yalnizca
 * sunucu tarafindan import ediliyor.
 */

function zorunlu(ad: string): string {
  const deger = process.env[ad];
  if (!deger) throw new Error(`${ad} tanimli degil — .env.local dosyasini kontrol et.`);
  return deger;
}

export const auth = betterAuth({
  appName: "Aramızda Kalsın",
  secret: zorunlu("BETTER_AUTH_SECRET"),
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",

  /**
   * GUVENILEN KAYNAKLAR (KARARLAR.md 48) — alan adi gecisi.
   *
   * `BETTER_AUTH_URL` `aramizdakalsin.app`e gecince, eski Vercel adresinden
   * (arkadaslara dagitilan baglanti) gelen giris/kayit istekleri "guvenilmeyen
   * kaynak" diye REDDEDILIRDI. Gecis boyunca ve sonrasinda uc adres de
   * bizim: kokun kendisi, `www` ve eski Vercel adresi.
   */
  trustedOrigins: [
    "https://aramizdakalsin.app",
    "https://www.aramizdakalsin.app",
    "https://aramizda-ivory.vercel.app",
  ],

  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  emailAndPassword: {
    enabled: true,

    /**
     * ⚠️ E-POSTA HICBIR SEYI KILITLEMIYOR (KARARLAR.md 44.1).
     *
     * Eskiden `true`ydu (Bolum 2, Katman 1: "dogrulanmadan icerik
     * uretilemez"). Urun anonim bir foruma dondu; kayit kullanici adi +
     * parola, e-posta istege bagli bir KURTARMA yolu. Dogrulama postasi
     * gidebiliyorsa gidiyor ama hesabi beklemeye almiyor. Sahte hesaba karsi
     * kalan korumalar: Turnstile, hiz siniri, moderasyon esikleri.
     */
    requireEmailVerification: false,

    /** 8 yaygin bir alt sinir; kirilgan andaki kullaniciyi zorlamadan biraz ustu. */
    minPasswordLength: 10,
    maxPasswordLength: 128,

    sendResetPassword: async ({ user, url }) => {
      const { konu, govde, duzMetin } = parolaSifirlamaEpostasi(url);
      await epostaGonder({ kime: user.email, konu, govde, duzMetin });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const { konu, govde, duzMetin } = dogrulamaEpostasi(url);
      /**
       * ⚠️ GONDERIM HATASI KAYDI DUSURMEZ (44.1). Resend alan adi
       * dogrulanana kadar posta yalnizca Furkan'in adresine gidebiliyor;
       * hata yukari tassaydi e-posta yazan herkesin kaydi basarisiz olurdu.
       * Gunluge alicisiz yaziliyor (KVKK, gonder.ts'teki not).
       */
      try {
        await epostaGonder({ kime: user.email, konu, govde, duzMetin });
      } catch (hata) {
        console.warn("[auth] dogrulama postasi gonderilemedi:", (hata as Error).message);
      }
    },
  },

  session: {
    /** 30 gun. Kullanim sikligi dusuk bir urun — sik sik giris istemek surtunme. */
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },

  /**
   * E-POSTASIZ HESAP (KARARLAR.md 35).
   *
   * Kullanici e-posta vermezse kayit formu teslim edilemez bir yapay adres
   * uretiyor (`lib/auth/epostasiz.ts`). Bu kanca o hesabi DOGRULANMIS
   * sayiyor — yoksa `requireEmailVerification` hesabi sonsuza kadar kilitli
   * tutardi, cunku dogrulama e-postasi hic gidemez.
   *
   * ⚠️ BILINEN BEDEL: e-posta dogrulamasi "sahte hesap uretmeyi
   * pahalilastiran birinci engel"di (asagidaki yorum). E-postasiz yolda o
   * engel YOK. Kalan korumalar: Turnstile (`/sign-up/email` hala captcha
   * arkasinda — yapay adresli kayit da oradan geciyor), hiz siniri ve
   * moderasyon esikleri. Furkan karari; olcum 35.4'te.
   *
   * ⚠️ Dogrudan `/sign-up/email`e yapay alanla POST atan biri de ayni sonucu
   * aliyor — bu bir acik degil, ozelligin kendisi. Ayni kapidan, ayni
   * captcha ile geciyor.
   */
  databaseHooks: {
    user: {
      create: {
        before: async (kullanici) => {
          // Gorunen ad = kullanici adi (buyuk/kucuk harf haric). 44.2, `kullanici-adi.ts`.
          const kilitli = gorunenAdKilidi(kullanici as Record<string, unknown>);
          if (kilitli === false) return false;
          const dogrulanmis = epostasizMi(kullanici.email) ? { emailVerified: true } : {};
          return { data: { ...kullanici, ...kilitli, ...dogrulanmis } };
        },
      },

      /**
       * ⚠️ GORUNEN AD KULLANICI ADINDAN AYRI DEGISTIRILEMEZ (KARARLAR.md 44.2).
       *
       * better-auth'un `/update-user` ucu `displayUsername` ve `name`i
       * benzersizlik denetimi OLMADAN degistirmeye izin veriyor. Arayuzde
       * boyle bir alan yok ama uc dogrudan cagrilabiliyor: biri kendi
       * gorunen adini baskasinin takma adi yapabilirdi.
       */
      update: {
        before: async (veri) => {
          const kilitli = gorunenAdKilidi(veri as Record<string, unknown>);
          if (kilitli === undefined) return;
          if (kilitli === false) return false;
          return { data: kilitli };
        },
      },
    },
  },

  /**
   * AYRILMIS AD — yalnizca yeni ad alinirken (KARARLAR.md 44.2 · 50.1).
   * Ayni hata kodu (`INVALID_USERNAME`): formlar "Bu ad kullanilamiyor"
   * gosteriyor. Giris bu kancayi hic gormuyor; `admin` hesabi girebiliyor.
   */
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!YENI_AD_YOLLARI.includes(ctx.path)) return;
      const ad = (ctx.body as { username?: unknown } | undefined)?.username;
      if (typeof ad === "string" && ayrilmisAdMi(ad)) {
        throw APIError.from("UNPROCESSABLE_ENTITY", USERNAME_ERROR_CODES.INVALID_USERNAME);
      }
    }),
  },

  /**
   * KARARLAR.md 9.6 — kullanici adi gorunur kimligin tek parcasi.
   * Unvan, sirket, takipci sayisi YOK; LinkedIn'e donmemesi icin.
   */
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 24,
      // YALNIZCA bicim: bu dogrulayici GIRISTE de kosuyor. Ayrilmis adlar
      // yukaridaki `hooks.before`da (50.1).
      usernameValidator: kullaniciAdiBicimdeMi,
    }),

    /** Moderator rolleri, kullanici yasaklama, oturum sonlandirma (Katman 4). */
    admin(),

    /**
     * Turnstile — Katman 1. Yalnizca hesap olusturma ve parola akislarinda;
     * icerik yazarken captcha cikarmak kirilgan andaki kullaniciyi kacirir.
     *
     * ⚠️ `CAPTCHA_KAPALI=1` ile gecici olarak devre disi (KARARLAR.md 40,
     * `prova.ts`). Varsayilan ACIK.
     */
    ...(captchaAcikMi()
      ? [
          captcha({
            provider: "cloudflare-turnstile",
            secretKey: zorunlu("TURNSTILE_SECRET_KEY"),
            endpoints: ["/sign-up/email", "/sign-in/email", "/forget-password"],
          }),
        ]
      : []),

    /** Next.js cerez koprusu — HER ZAMAN listenin sonunda olmali. */
    nextCookies(),
  ],
});

export type Oturum = typeof auth.$Infer.Session;
