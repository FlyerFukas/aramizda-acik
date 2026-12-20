"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * PISMANLIK SIGORTASI KUTUSU — KANCA-DONGUSU.md 5.5.
 *
 * ⚠️ BU BIR GERI SAYIM DEGIL (KARARLAR.md 9.6 geri sayimi yasakliyor).
 *
 * Fark niyet: kitlik geri sayimi "acele et, kacirma" der; bu sayac "vaktin
 * var, fikrini degistirebilirsin" der. Bu yuzden saniye saniye DEGIL dakika
 * cinsinden ve yarim dakikada bir tazeleniyor — azalan bir baski gostergesi
 * degil, sakin bir guvence.
 *
 * ── ⚠️ NEDEN AYRI BIR BILESEN ────────────────────────────────────────────
 *
 * Ayni sigorta iki yerde veriliyor: hikaye paylasildiktan sonra
 * (`kompozor/PaylasildiEkrani.tsx`) ve yanit gonderildikten sonra
 * (`baslik/YanitAlani.tsx`). Ikisi AYNI sey olmak zorunda — ayni cumle, ayni
 * sekil, ayni sure hissi. Iki ayri yerde yazilsalardi zamanla birbirinden
 * kayarlardi ve o kayma sessizce bir urun mesajina donerdi: "hikayeni geri
 * alabilirsin ama yanitini pek de degil."
 *
 * ✅ IKISI DE BURAYA BAGLI (19 Eylul). `PaylasildiEkrani` bir sure kendi
 * kopyasini ciziyordu; kopya kaldirildi. Yeni bir yerde geri alma gerekirse
 * ucuncu bir kopya yazma, buraya bagla.
 *
 * ── Metinler disaridan geliyor ───────────────────────────────────────────
 * Bilesen ceviri yapmiyor: cagiran taraf kendi ad alanindan (`Kompozor` ya
 * da `Baslik`) veriyor. Boylece bilesen bir ad alanina bagimli olmuyor.
 */
export function GeriAlmaKutusu({
  bitis,
  pencereMetni,
  dugmeMetni,
  bekliyor,
  onGeriAl,
}: {
  /** Pencerenin bitis ani (ISO). */
  bitis: string;
  /** `{dakika}` alan cumle — cagiran taraf bicimliyor. */
  pencereMetni: (dakika: number) => string;
  dugmeMetni: string;
  bekliyor: boolean;
  onGeriAl: () => void;
}) {
  const [kalanDakika, setKalanDakika] = useState<number>(() => kalan(bitis));

  useEffect(() => {
    // Pencere doldugunda kutu kendiliginden kayboluyor; zamanlayici da durur.
    const zamanlayici = setInterval(() => setKalanDakika(kalan(bitis)), 30_000);
    return () => clearInterval(zamanlayici);
  }, [bitis]);

  if (kalanDakika <= 0) return null;

  return (
    <div className="border-border/60 mt-3 rounded-lg border border-dashed px-4 py-3">
      <p className="text-muted-foreground text-sm">{pencereMetni(kalanDakika)}</p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-1.5 -ml-2.5"
        disabled={bekliyor}
        onClick={onGeriAl}
      >
        {dugmeMetni}
      </Button>
    </div>
  );
}

function kalan(bitis: string): number {
  return Math.max(0, Math.ceil((new Date(bitis).getTime() - Date.now()) / 60_000));
}
