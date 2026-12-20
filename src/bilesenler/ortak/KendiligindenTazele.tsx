"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { KESFET_TAZELEME } from "@/lib/yapilandirma";

/**
 * KENDILIGINDEN TAZELEME (KARARLAR.md 57).
 *
 * Sayfa acikken yeni bir hikaye ya da yanit gelince sunucu bilesenlerini
 * yeniden ciziyor (`router.refresh()`): Gundem ve "Su an konusulanlar"
 * kullanici sayfayi yenilemeden degisiyor. Istemci durumu (arama kutusu,
 * acik kompozor ve taslagi) korunuyor; yalnizca sunucudan gelen liste
 * tazeleniyor.
 *
 * Kurallar:
 *   - Yalnizca SEKME GORUNURKEN yokluyor; sekmeye donulunce hemen bakiyor.
 *   - Surum degismediyse hicbir sey cizilmiyor (ucuz: CDN'den kisa bir JSON).
 *   - Kullanici o an dokunuyor, kaydiriyor ya da yaziyorsa liste altindan
 *     kaymasin diye tazeleme etkilesim durana kadar erteleniyor.
 *   - Uzun suredir dokunulmamis sekmede yoklama duruyor (kota); ilk
 *     dokunusta kaldigi yerden suruyor.
 *
 * Ekranda hicbir sey gostermiyor: "N yeni yazi" sayaci yok (kuyrukta sayi
 * yasak, KANCA-DONGUSU 7.1), bildirim balonu yok.
 */
export function KendiligindenTazele({ uc = "/api/hareket" }: { uc?: string }) {
  const router = useRouter();

  useEffect(() => {
    const BEKLE = KESFET_TAZELEME.etkilesimBeklemeMs;
    let bilinen: string | null = null;
    let sonEtkilesim = Date.now();
    let ertelenen: ReturnType<typeof setTimeout> | null = null;
    let iptal = false;

    const etkilesim = () => {
      const uzunSuredirBostaydi = Date.now() - sonEtkilesim > KESFET_TAZELEME.bostaDurSaniye * 1000;
      sonEtkilesim = Date.now();
      if (uzunSuredirBostaydi) void denetle();
    };

    const tazele = () => {
      if (iptal) return;
      const kalan = BEKLE - (Date.now() - sonEtkilesim);
      if (kalan > 0) {
        if (ertelenen) clearTimeout(ertelenen);
        ertelenen = setTimeout(tazele, kalan + 250);
        return;
      }
      ertelenen = null;
      router.refresh();
    };

    async function denetle() {
      if (iptal || document.visibilityState !== "visible") return;
      if (Date.now() - sonEtkilesim > KESFET_TAZELEME.bostaDurSaniye * 1000) return;
      let surum = "";
      try {
        const yanit = await fetch(uc);
        if (!yanit.ok) return;
        surum = ((await yanit.json()) as { surum?: unknown }).surum as string;
      } catch {
        return;
      }
      if (iptal || typeof surum !== "string" || !surum) return;
      if (bilinen === null) {
        bilinen = surum;
        return;
      }
      if (surum === bilinen) return;
      bilinen = surum;
      tazele();
    }

    const gorunurluk = () => {
      if (document.visibilityState !== "visible") return;
      // Sekmeye donen kisi henuz okumaya baslamadi: beklemeden tazelenebilir.
      sonEtkilesim = Date.now() - BEKLE;
      void denetle();
    };

    const olaylar = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
    for (const o of olaylar) window.addEventListener(o, etkilesim, { passive: true });
    document.addEventListener("visibilitychange", gorunurluk);
    const zamanlayici = setInterval(() => void denetle(), KESFET_TAZELEME.aralikSaniye * 1000);
    void denetle();

    return () => {
      iptal = true;
      clearInterval(zamanlayici);
      if (ertelenen) clearTimeout(ertelenen);
      for (const o of olaylar) window.removeEventListener(o, etkilesim);
      document.removeEventListener("visibilitychange", gorunurluk);
    };
  }, [router, uc]);

  return null;
}
