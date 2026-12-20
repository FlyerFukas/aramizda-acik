"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

/**
 * Sayfa hizi olcumu — Vercel Speed Insights (KARARLAR.md 73.8).
 *
 * Gercek ziyaretcilerin sayfa yukleme suresini (Core Web Vitals) olcer.
 * Cerez yok, kisiyi tanimlayan kimlik yok, sayfalar arasi izleme yok
 * (Vercel'in kendi belgesi). Gizlilik metni buna gore guncellendi.
 *
 * ⚠️ ADRES GITMIYOR, YALNIZ SAYFA TURU GIDIYOR.
 * Vercel her olcumle sayfanin adresini de kaydediyor. Bizde adres kisisel
 * bilgi tasiyabiliyor: `/u/<kullanici-adi>` bir kisiyi, `/sifre-yenile?token=`
 * bir sifirlama jetonunu. `olcumuSuz` adresi sayfa turuyle degistiriyor
 * ("/[locale]/u/[kullaniciAdi]"); sayfa turu bilinmiyorsa olcum HIC
 * gonderilmiyor. Eksik olcum, sizan adresten iyidir.
 */
export function HizOlcumu() {
  return <SpeedInsights beforeSend={olcumuSuz} />;
}

type Olcum = { type: "vital"; url: string; route?: string };

export function olcumuSuz<T extends Olcum>(olcum: T): T | null {
  if (!olcum.route) return null;
  return { ...olcum, url: olcum.route };
}
