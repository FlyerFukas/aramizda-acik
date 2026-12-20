import { beforeEach, describe, expect, it } from "vitest";

import { useKompozor } from "@/lib/durum/kompozor";

/**
 * KOMPOZOR TASLAGI — secilen basligin kimligi (KARARLAR.md 23.5).
 *
 * ⚠️ BU TESTLER BIR KURALIN DEGIL, IKI KEZ YASANMIS BIR HATANIN koruyucusu.
 *
 * Kullanici var olan bir basligi sectiginde (oneri panelinden ya da baslik
 * sayfasindan) hangi basliga yazacagi BELLIDIR. Bu bilgi bir donem yalnizca
 * METIN olarak tasiniyordu ve sunucu `slugYap(metin)` uretip esliyordu —
 * yani `slug === slugYap(metin)` varsayimina dayaniyordu.
 *
 * O varsayim garantili DEGIL. Bozuldugunda sonuc sessiz ve tam olarak
 * urunun kacindigi sey: kullanici mevcut basligi SECIYOR, gonderisi ayni adi
 * tasiyan YENI bir basliga dusuyor, "Bunu yasayan N kisi" ikiye boluniyor.
 *
 * 18 Eylul'de iki ayri giris noktasinda olculdu:
 *   1. Oneri panelinden secim       → KARARLAR 23.5
 *   2. Baslik sayfasindan kompozor  → ayni hata, ayni bedel
 *
 * ⚠️ Kural `taslakGuncelle` ICINDE, cagri yerlerinde degil. Cagri yerlerinde
 * olsaydi ucuncu bir giris noktasi eklendiginde unutulurdu ve hata yine
 * sessiz olurdu.
 */
describe("kompozor taslagi — secilen baslik kimligi", () => {
  beforeEach(() => {
    useKompozor.getState().taslakTemizle();
  });

  it("bos taslakta kimlik yok", () => {
    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBeNull();
  });

  it("baslik sayfasindan acilinca metin VE kimlik birlikte geliyor", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");

    const taslak = useKompozor.getState().taslak;
    expect(taslak.baslikMetni).toBe("Mülakattan elendim");
    expect(taslak.secilenBaslikKimlik).toBe("abc-123");
  });

  it("oneri secimi metin ve kimligi birlikte yaziyor", () => {
    useKompozor
      .getState()
      .taslakGuncelle({ baslikMetni: "Staj bulamıyorum", secilenBaslikKimlik: "def-456" });

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBe("def-456");
  });

  /**
   * ⚠️ EN ONEMLI TEST.
   *
   * Kullanici basligi sectikten SONRA metni elle degistirirse, artik o
   * basligi kastetmiyor olabilir. Kimlik kalsaydi ekranda yazan seyle
   * kaydedilen sey ayrisirdi: "Staj bulamiyorum" yazip mulakat basligina
   * gondermek.
   */
  it("baslik metni ELLE degisince kimlik dusuyor", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");
    useKompozor.getState().taslakGuncelle({ baslikMetni: "Staj bulamıyorum" });

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBeNull();
  });

  it("tek harf silmek bile kimligi dusuruyor", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");
    useKompozor.getState().taslakGuncelle({ baslikMetni: "Mülakattan elendi" });

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBeNull();
  });

  /**
   * Baslik DISINDAKI alanlar secimi bozmamali — kullanici basligi sectikten
   * sonra hikayesini yaziyor; her tusa vurusta secimi kaybetmek sacma olurdu.
   */
  it("govde/duygu/anonimlik degisikligi kimligi KORUYOR", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");

    useKompozor.getState().taslakGuncelle({ duygular: ["yorgun"] });
    useKompozor.getState().taslakGuncelle({ govde: "Uzun uzun anlattim." });
    useKompozor.getState().taslakGuncelle({ anonimMi: false });

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBe("abc-123");
  });

  it("ayni metni yeniden yazmak kimligi dusurmuyor", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");
    // Degismeyen deger: React kontrollu alan ayni degeri tekrar gonderebiliyor.
    useKompozor.getState().taslakGuncelle({ baslikMetni: "Mülakattan elendim" });

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBe("abc-123");
  });

  it("taslak temizlenince kimlik de gidiyor", () => {
    useKompozor.getState().ac("Mülakattan elendim", "abc-123");
    useKompozor.getState().taslakTemizle();

    expect(useKompozor.getState().taslak.secilenBaslikKimlik).toBeNull();
  });
});
