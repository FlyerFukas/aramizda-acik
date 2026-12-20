import type { APIRequestContext } from "@playwright/test";

/**
 * Oturumlu e2e icin test hesaplari ve giris yardimcisi.
 *
 * ⚠️ IKI HESAP SART, BIR TANE YETMEZ.
 *
 * Bu urunun cekirdek dongusu iki kisi gerektiriyor: kendi gonderine "ben de"
 * diyemiyorsun, kendi hikayene yazdigin yanit `ilk_yanit_zamani` yazmiyor
 * (KANCA-DONGUSU.md 6.5 Kapi 0) ve kendine bildirim gitmiyor. Tek hesapla
 * yazilan bir test, urunun asil mekanigini HIC calistirmaz — yesil goruunur,
 * hicbir sey kanitlamaz.
 */

export const PAROLA = process.env.TEST_PAROLA ?? "";

export const HESAPLAR = {
  bir: { kullaniciAdi: "deneme_hesap", eposta: "deneme_hesap@ornek.gecersiz" },
  iki: { kullaniciAdi: "deneme_iki", eposta: "deneme_iki@ornek.gecersiz" },
} as const;

export const OTURUM_DOSYASI = {
  bir: "tests/e2e/.oturum/bir.json",
  iki: "tests/e2e/.oturum/iki.json",
} as const;

/**
 * API ile giris yapar ve cerezi baglamin icine birakir.
 *
 * ── NEDEN ARAYUZDEN DEGIL ──────────────────────────────────────────────────
 *
 * Giris formu Turnstile widget'i tasiyor ve o widget Cloudflare'in
 * sunucusundan yukleniyor. Kurulum adimini bir ag cagrisina bagimli kilmak,
 * TUM oturumlu takimin disaridaki bir servise bagli olmasi demek olurdu:
 * Cloudflare yavaslarsa butun testler duser ve sebep kodda aranir.
 *
 * ⚠️ BU, GIRIS AKISINI TEST ETMEKTEN VAZGECMEK DEGIL. Gercek formdan giris
 * `tests/e2e/oturumlu/giris-akisi.spec.ts` icinde ayrica test ediliyor —
 * orada asil olculen sey zaten formun kendisi.
 *
 * ⚠️ CAPTCHA'YI ATLATMIYOR. Gelistirmede Cloudflare'in TEST anahtarlari
 * kullaniliyor (`1x0000...`), yani her jeton gecerli sayiliyor. Gercek
 * anahtarla bu yol calismaz — `kurulum.setup.ts` bunu acikca kontrol edip
 * anlasilir bir hatayla duruyor.
 */
export async function apiIleGiris(
  istek: APIRequestContext,
  hesap: { eposta: string },
): Promise<void> {
  const cevap = await istek.post("/api/auth/sign-in/email", {
    headers: {
      "Content-Type": "application/json",
      // Test anahtariyla herhangi bir deger gecerli; gercek anahtarla degil.
      "x-captcha-response": "test",
    },
    data: { email: hesap.eposta, password: PAROLA },
  });

  if (!cevap.ok()) {
    throw new Error(
      `Giris basarisiz (${cevap.status()}) — ${hesap.eposta}\n` +
        `Govde: ${await cevap.text()}\n\n` +
        `Test hesaplari yoksa once: pnpm test-hesap`,
    );
  }
}
