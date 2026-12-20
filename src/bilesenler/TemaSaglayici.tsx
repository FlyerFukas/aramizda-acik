"use client";

import { ThemeProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Karanlik/aydinlik tema saglayicisi.
 *
 * shadcn'in `globals.css` dosyasi `@custom-variant dark (&:is(.dark *))`
 * kullaniyor — yani karanlik tema `prefers-color-scheme` ile DEGIL, kokteki
 * `.dark` sinifiyla aciliyor. O sinifi ekleyen sey bu saglayici. Olmadan
 * karanlik tema hic calismaz (sessizce; hata vermez).
 *
 * ⚠️ VARSAYILAN ACIK (KARARLAR.md 66.1) — 34'te koyuydu.
 *
 * Pul ve Mektup kimliginde sahne kagit: gri kagit zemin, murekkep metin.
 * Koyu tema "gece kipi" olarak kaliyor; tercihini kaydetmis olan (koyu
 * secmis) kullanici koyuda kalir, yalniz HIC SECMEMIS ziyaretci kagidi gorur.
 *
 * `enableSystem` duruyor: "system" hala gecerli bir saklanan deger ve
 * `resolvedTheme` (Turnstile, sonner) dogru calisiyor. Degisen yalnizca
 * HIC TERCIH YAPMAMIS ziyaretcinin ne gorecegi.
 *
 * Ozerklik korunuyor (4.3): ust bardaki `TemaDugmesi` ile tek dokunusta
 * acik temaya gecilebiliyor ve tercih kalici.
 */
export function TemaSaglayici({ children, ...props }: ComponentProps<typeof ThemeProvider>) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </ThemeProvider>
  );
}
