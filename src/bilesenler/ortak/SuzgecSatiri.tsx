import { X } from "lucide-react";
import type { ComponentProps } from "react";

import { SeciliCipiGoster } from "@/bilesenler/akis/SeciliCipiGoster";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Hedef = ComponentProps<typeof Link>["href"];

export type SuzgecSecenegi = {
  anahtar: string;
  etiket: string;
  href: Hedef;
  secili: boolean;
  /**
   * Renkli secenekte CSS degisken koku (`duygu-yorgun` gibi): nokta ve secili
   * cip o rengi aliyor. Renksiz secenek (konu) notr kaliyor.
   */
  renk?: string;
};

/**
 * SUZGEC SATIRI — ana sayfadaki duygu ve Kesfet'teki konu suzgecinin ORTAK
 * cizimi (KARARLAR.md 44.5 · 45.6).
 *
 * ⚠️ TEK PARCA, BILEREK. Iki suzgec ayri ayri yazildiginda (32 ve 44.5)
 * biri etiketsiz, amber ve uc satira yayilan; digeri etiketli ve tek satir
 * oldu. Prova kullanicisi Kesfet'tekinin bir suzgec oldugunu anlamadi.
 * Ayni parca, ayni davranis: biri degisirse ikisi birden degisiyor.
 *
 * ⚠️ BAGLANTI, DUGME DEGIL: secim adreste. Paylasilabiliyor, geri tusu
 * calisiyor, sayfa sunucuda suzulmus geliyor. `aria-current` secili cipi
 * ekran okuyucuya soyluyor.
 *
 * ⚠️ FILTRE, SIRALAMA DEGIL (22.4 · 32.4) ve SAYI YOK (11.2): cipin yaninda
 * "(3)" yazmiyor.
 *
 * Telefonda TEK SATIR, yana kayiyor: on iki cip alt alta dort satir eder ve
 * icerigi ekranin altina iter. Genis ekranda sarilir.
 */
export function SuzgecSatiri({
  listeKimligi,
  baslik,
  tumu,
  secenekler,
  kaldirEtiketi,
}: {
  /** Listenin `id`si — testler ve secili cipi kaydiran parca buna tutunuyor. */
  listeKimligi: string;
  /** Gorunur etiket ("Duyguya gore oku"). Ayni zamanda `nav`in adi. */
  baslik: string;
  tumu: { etiket: string; href: Hedef; secili: boolean };
  secenekler: readonly SuzgecSecenegi[];
  /** Secili cipin ekran okuyucu eki: "suzgeci kaldir" (46.3). */
  kaldirEtiketi: string;
}) {
  const baslikKimligi = `${listeKimligi}-baslik`;
  const cip =
    "focus-visible:ring-ring inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none";
  const pasif =
    "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground";
  const notrSecili = "border-foreground bg-foreground text-background font-medium";
  const seciliVar = secenekler.find((s) => s.secili)?.anahtar ?? null;

  return (
    <nav aria-labelledby={baslikKimligi}>
      <p id={baslikKimligi} className="text-muted-foreground mb-2 text-sm">
        {baslik}
      </p>
      {/* `-mx-5 px-5`: cipler telefonda ekranin kenarina kadar kaysin. */}
      <ul
        id={listeKimligi}
        className="-mx-5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {/*
          "TUMU" HER ZAMAN ILK VE HER ZAMAN VAR (Cialdini ch07, tepkisellik):
          suzgecten cikis yolu gorunur olmali.
        */}
        <li className="shrink-0">
          <Link
            href={tumu.href}
            aria-current={tumu.secili ? "page" : undefined}
            className={cn(cip, tumu.secili ? notrSecili : pasif)}
          >
            {tumu.etiket}
          </Link>
        </li>
        {secenekler.map((s) => (
          <li key={s.anahtar} className="shrink-0">
            {/*
              ⚠️ SECILI CIPE TEKRAR DOKUNMAK SUZGECI KALDIRIR (46.3). Kisi
              "Tumu"yu aramak zorunda kalmiyor: sectigi seye geri basinca
              hepsine donuyor. Gorunur isaret: secili cipte bir carpi.
            */}
            <Link
              href={s.secili ? tumu.href : s.href}
              aria-current={s.secili ? "page" : undefined}
              /*
                Renkli secenekte secili cip KENDI rengini aliyor (kompozordeki
                secili cip ve akistaki rozetle ayni, 33.2).
              */
              style={
                s.secili && s.renk
                  ? {
                      color: `var(--${s.renk})`,
                      backgroundColor: `var(--${s.renk}-zemin)`,
                      borderColor: `var(--${s.renk})`,
                    }
                  : undefined
              }
              className={cn(cip, s.secili ? (s.renk ? "font-medium" : notrSecili) : pasif)}
            >
              {s.renk ? (
                /* Renk noktasi rengi TANITIYOR; bilgi yine etiketin metninde. */
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: `var(--${s.renk})` }}
                />
              ) : null}
              {s.etiket}
              {s.secili ? (
                <>
                  <X aria-hidden="true" className="-mr-1 size-3.5 opacity-70" />
                  <span className="sr-only">, {kaldirEtiketi}</span>
                </>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
      <SeciliCipiGoster listeKimligi={listeKimligi} secili={seciliVar} />
    </nav>
  );
}
