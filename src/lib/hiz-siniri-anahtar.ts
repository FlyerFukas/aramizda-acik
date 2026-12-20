import "server-only";

import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { sinirKontrol } from "@/lib/hiz-siniri";

/**
 * OTURUMSUZ DA CAGRILABILEN OKUMA UCLARI ICIN HIZ SINIRI.
 *
 * ⚠️ NEDEN AYRI BIR DOSYA: `src/lib/eylemler/` altina konsaydi yapisal
 * denetim (`tests/birim/hiz-siniri-denetimi.test.ts`) onu bir Server Action
 * saymaya calisirdi. Burasi bir eylem degil, eylemlerin ortak parcasi.
 *
 * ── NEDEN VAR ──────────────────────────────────────────────────────────────
 *
 * Bu urunde oturumsuz cagrilabilen yazma disi ucler var ve OLMAK ZORUNDA:
 * akisin sonraki partisi ve baslik aramasi. Ikisinde de kayit duvari yasak
 * (KANCA-DONGUSU.md 5.1) — kirilgan andaki kisiyi formla karsilamak onu
 * kaybetmektir. Yani "oturum yoksa reddet" bir secenek degil; geriye tek
 * savunma olarak hiz siniri kaliyor.
 *
 * ── ⚠️ IKI AYRI KOVA — CGNAT YUZUNDEN ──────────────────────────────────────
 *
 * Once tek kova vardi (IP ya da kullanici, ayni sinir) ve yanlisti.
 *
 * Oturumlu kullanicinin anahtari KENDISI: sinir gercekten kisi basina.
 * Oturumsuzda elimizde yalnizca IP var ve IP bu hedef kitlede TEK KISI
 * DEMEK DEGIL: Turkiye'de mobil operatorler CGNAT kullaniyor, binlerce
 * abone tek cikis IP'sinden geliyor. Universite aglari, yurtlar, kafeler de
 * oyle. Hedef kitle 18-32 — yani tam olarak bu aglarin arkasindaki insanlar.
 *
 * Paylasimli IP'ye kisi basina sinir uygulamak, bir kullanicinin butun
 * operatorun kotasini yemesi demek. Bu SESSIZ bir arizadir: arama paneli
 * acilmaz, akis yuklenmez, hicbir hata gorunmez.
 *
 * Bunu test kosusu gosterdi: 8 paralel Playwright iscisi ayni IP'den
 * calisiyor ve dakikada 120 sinirini tuketip birbirinin testlerini
 * dusuruyordu. Uretimde ayni sey gercek kullanicilarla olurdu.
 *
 * ⚠️ Paylasimli kovanin siniri bir KORUMA degil bir FREN: tek bir betigi
 * yavaslatiyor, bir operatoru durdurmuyor. Gercek kotuye kullanim korumasi
 * yazma uclarinda (oturum + kisi basina sinir).
 *
 * ⚠️ IP `x-forwarded-for`dan okunuyor ve bu baslik ISTEMCI TARAFINDAN
 * UYDURULABILIR. Vercel'de kenar katmani basligi kendisi yaziyor, uretimde
 * guvenilir. Kabul edilebilir olmasinin sebebi bunun bir YETKI karari degil
 * bir SAYAC anahtari olmasi: en kotu durumda saldirgan kendi sinirini
 * atlatir — kimsenin verisine erisemez.
 */
export async function okumaSiniriTamamMi(): Promise<boolean> {
  const basliklar = await headers();

  const oturum = await auth.api.getSession({ headers: basliklar });
  if (oturum?.user) {
    // Kisi basina: anahtar gercekten tek kisiyi gosteriyor.
    return sinirKontrol("okuma", `k:${oturum.user.id}`);
  }

  const ip = basliklar.get("x-forwarded-for")?.split(",")[0]?.trim();
  // Paylasimli: arkasinda kac kisi oldugunu bilmiyoruz.
  return sinirKontrol("okumaPaylasimli", `ip:${ip || "bilinmeyen"}`);
}
