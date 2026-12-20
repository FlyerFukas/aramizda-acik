import { describe, expect, it } from "vitest";

import { elleMudahaleEsigi, kuyrukEsigi } from "@/lib/kuyruk-zaman";
import { GERI_ALMA_DAKIKA, YANIT_GARANTISI } from "@/lib/yapilandirma";

/**
 * Yanit kuyrugu esikleri — KANCA-DONGUSU.md 7.1 Katman 2.
 *
 * ⚠️ BU TESTLER BIR SAYIYI DEGIL BIR BAGIMLILIGI KORUYOR.
 * Esik bir donem `yanitBekleyenSayisi` icine `30 * 60 * 1000` diye elle
 * gomuluydu. Yapilandirmadaki deger degistirildiginde olcum betigi ile ekranda
 * gorunen kuyruk birbirinden ayrilirdi ve hicbir yerde hata cikmazdi.
 */

describe("kuyrukEsigi", () => {
  it("yapilandirmadaki degeri okuyor, elle gomulu sayi kullanmiyor", () => {
    const simdi = new Date("2026-05-10T12:00:00Z");
    const esik = kuyrukEsigi(simdi);

    const beklenen = simdi.getTime() - YANIT_GARANTISI.kuyrugaDusmeDakika * 60 * 1000;
    expect(esik.getTime()).toBe(beklenen);
  });

  it("esik gecmiste kaliyor", () => {
    const simdi = new Date("2026-05-10T12:00:00Z");
    expect(kuyrukEsigi(simdi).getTime()).toBeLessThan(simdi.getTime());
  });

  it("elle mudahale esigi kuyruk esiginden DAHA ESKI", () => {
    /**
     * Katman 3 (2 saat) Katman 2'den (30 dk) sonra gelmeli. Ters cevrilirse
     * moderator paneli kuyruktan once devreye girer ve elle mudahale,
     * toplulugun kendiliginden yanit verme ihtimalini oldurur.
     */
    const simdi = new Date("2026-05-10T12:00:00Z");
    expect(elleMudahaleEsigi(simdi).getTime()).toBeLessThan(kuyrukEsigi(simdi).getTime());
  });
});

describe("yapilandirma tutarliligi", () => {
  it("kuyruga dusme suresi geri alma penceresinden UZUN", () => {
    /**
     * ⚠️ PISMANLIK SIGORTASI (KANCA-DONGUSU.md 5.5).
     *
     * Kuyruk esigi geri alma penceresinin altina inerse, kullanicinin HALA
     * geri alabilecegi bir hikaye baskalarinin onune cikar. Sorgu ayrica
     * `geri_alma_bitis`i de kontrol ediyor ama bu kosul o kontrolun neden
     * gerektigini ve hangi sirayi korudugumuzu belgeliyor.
     */
    expect(YANIT_GARANTISI.kuyrugaDusmeDakika).toBeGreaterThan(GERI_ALMA_DAKIKA);
  });

  it("dagitim havuzu gosterilen sayidan buyuk", () => {
    /**
     * Havuz = gosterim olsaydi dagitim islevsiz kalirdi: herkes ayni
     * hikayeleri gorur, yalnizca siralari degisirdi. Havuzun gosterimden
     * buyuk olmasi, farkli okuyuculara FARKLI hikayeler dusmesini sagliyor.
     */
    expect(YANIT_GARANTISI.kuyrukHavuzu).toBeGreaterThan(YANIT_GARANTISI.kuyrukGosterim);
  });
});
