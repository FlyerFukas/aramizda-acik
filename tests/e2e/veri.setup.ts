import { expect, test as onKosul } from "@playwright/test";

/**
 * VERI ON KOSULU — tum e2e takiminin bagimli oldugu tek kontrol.
 *
 * ⚠️ NEDEN AYRI BIR PROJE: tohum verisi eksikse takimin tamami anlamsiz.
 * Bunu her testin basinda ayri ayri kontrol etmek, 18 Eylul'de 34 testin
 * sessizce atlanmasina yol acan kalibi geri getirirdi. Burada BIR kez,
 * gurultuyle dusuyor; Playwright geri kalanini "calismadi" olarak
 * isaretliyor — yesil bir takim gorunmuyor.
 *
 * ⚠️ OTURUM GEREKTIRMIYOR, bilerek. Oturumsuz takim (`masaustu`/`mobil`)
 * test hesaplarinin varligina bagimli olmamali; giris kurulumu ayri bir
 * projede (`kurulum.setup.ts`) ve yalnizca oturumlu takim ona bagli.
 */

/**
 * ⚠️ SIRALI: bu dosyanin kendisi de soguk rotalara giriyor. Paralel kosmak,
 * tam da asagida onlemeye calistigi yarisi burada yeniden kurardi.
 */
onKosul.describe.configure({ mode: "serial" });

/**
 * ISINMA — soguk derleme yarisini kaynaginda kesiyor.
 *
 * ⚠️ YAKALANMIS BIR FLAKE (19 Eylul). Atlama korumalari kaldirilip testler
 * gercekten kosmaya baslayinca uc test birden dustu: `/en/yasal/...` ve
 * `/tr` sayfalari "element(s) not found" verdi. Tek tek kosturulunca
 * hepsi gecti.
 *
 * Sebep kodda degildi: sekiz isci ayni anda HENUZ DERLENMEMIS rotalara
 * giriyor, Turbopack ayni rotayi paralel derliyor ve yaridan donen yanit
 * bos sayfa olarak geliyor. Hata mesaji urune isaret ediyor ("baslik yok"),
 * sebep derleme yarisi — en pahali tur yaniltma.
 *
 * ⚠️ Bu bir `sleep` DEGIL. Belirli rotalari bir kez, SIRAYLA isitiyor;
 * fan-out basladiginda hepsi derlenmis oluyor. Yeni bir ekran eklenince
 * listeye de eklenmeli.
 */
const ISITILACAK = [
  "/tr",
  "/tr/kesfet",
  "/tr/giris",
  "/tr/kayit",
  "/tr/sifre-sifirla",
  "/tr/bildirimler",
  // Oturum arkasindaki rotalar: GET girise yonleniyor ama rota YINE DE
  // derleniyor — isitmanin tek istedigi bu.
  "/tr/ben",
  "/tr/ayarlar",
  "/tr/moderasyon",
  "/tr/yasal/aydinlatma",
  "/tr/kesfet?konu=kariyer",
  // Dinamik segment: slug'in var olmasi gerekmiyor, 404 de rotayi derliyor.
  "/tr/baslik/isinma",
  "/en",
  "/en/kesfet",
  "/en/yasal/aydinlatma",
] as const;

onKosul("rotalar isitildi", async ({ request }) => {
  for (const yol of ISITILACAK) {
    // Durum koduna BAKMIYORUZ: amac derlemeyi tetiklemek, dogrulamak degil.
    // Yonlendirme de (ornegin /bildirimler -> /giris) rotayi derliyor.
    await request.get(yol);
  }
});

onKosul("tohum verisi yuklu", async ({ page }) => {
  await page.goto("/tr/kesfet");

  await expect(
    page.locator("#basliklar a").first(),
    "Tohum verisi yok — e2e takimi calistirilamaz. Once: pnpm tohum",
  ).toBeVisible();
});

onKosul("akista hikaye var", async ({ page }) => {
  /**
   * Baslik listesi dolu ama akis bos olabilir: `/kesfet` basliklari,
   * ana ekran HIKAYELERI gosteriyor (KARARLAR.md 22). Ikisi ayri sorgu,
   * ayri bos durum. Yalnizca birini kontrol etmek diger yarisini korumasiz
   * birakirdi.
   */
  await page.goto("/tr");

  await expect(
    page.locator("article").first(),
    "Akista hikaye yok — e2e takimi calistirilamaz. Once: pnpm tohum",
  ).toBeVisible();
});
