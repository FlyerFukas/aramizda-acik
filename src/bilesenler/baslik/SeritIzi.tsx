/**
 * Serit izi (KARARLAR.md 66.7 · 68, brif D4) — "Ben de" sayisinin yaninda
 * bir dala bagli seritler. Dilek agacina baglanan kumas seritlerinin izi:
 * her biri "biri daha bunu yasadi". Cizim prototipten uyarlandi
 * (`serit()`, referans/tasarim-brifi-2026-11.md).
 *
 * KURALLAR:
 *  - Esik (11.2) altinda HIC cizilmez; cagiran `sayi` null gonderir.
 *  - Genislik SABIT; sayi artinca seritler siklasir, dal uzamaz. Sonsuz
 *    uzayan cubuk siralama hissi verir (9.6). `aralik` verilirse (baslik
 *    sayfasinin buyuk dali) dal kisi sayisiyla uzar ama `genislik`te durur.
 *  - Boy ve egim yazinin kimliginden turetilen sabit "rastgele": her
 *    cizimde ayni, sunucu ile istemci ayni seyi ciziyor (hidrasyon guvenli).
 *  - Senin seridin (`benim`) en sonda, pul mavisi ve bir tik kalin. Yeni
 *    bastiysan (`yeni`) 180 ms'de cizilir; azaltilmis harekette dogrudan.
 *  - Bilgi tasimaz, sayi dugmede okunuyor: `aria-hidden`.
 */
function tohum(metin: string): number {
  let h = 2166136261;
  for (let i = 0; i < metin.length; i++) {
    h ^= metin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

function rasgele(baslangic: number): () => number {
  let s = baslangic % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function SeritIzi({
  sayi,
  anahtar,
  benim = false,
  yeni = false,
  genislik = 64,
  yukseklik = 24,
  enFazla = 24,
  aralik,
  className,
}: {
  sayi: number | null;
  anahtar: string;
  benim?: boolean;
  yeni?: boolean;
  genislik?: number;
  yukseklik?: number;
  enFazla?: number;
  aralik?: number;
  /** 70: buyuk dal dar ekranda oranini koruyarak kuculsun (`max-w-full h-auto`). */
  className?: string;
}) {
  if (sayi === null || sayi < 1) return null;

  const n = Math.min(sayi, enFazla);
  const r = rasgele(tohum(anahtar));
  const dalY = 3;
  const pay = 3;
  const g = aralik ? Math.min(genislik, 2 * pay + (n - 1) * aralik) : genislik;
  const kalin = n <= 12 ? 2 : n <= 40 ? 1.5 : 1.1;

  const seritler = Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? g / 2 : pay + (i * (g - 2 * pay)) / (n - 1);
    const boy = (yukseklik - dalY - 2) * (0.5 + r() * 0.5);
    const egim = (r() - 0.5) * 3;
    const opak = 0.55 + r() * 0.45;
    const seninki = benim && i === n - 1;
    return { x, boy, egim, opak, seninki };
  });

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={g}
      height={yukseklik}
      viewBox={`0 0 ${g} ${yukseklik}`}
      className={className ?? "shrink-0"}
    >
      <path
        d={`M0 ${dalY} Q ${g / 2} ${dalY + 1.5} ${g} ${dalY}`}
        fill="none"
        stroke="var(--foreground)"
        strokeOpacity={0.55}
        strokeWidth={1.25}
      />
      {seritler.map((s, i) => (
        <path
          key={i}
          d={`M${s.x.toFixed(1)} ${dalY + 0.5} L ${(s.x + s.egim).toFixed(1)} ${(dalY + s.boy).toFixed(1)}`}
          pathLength={40}
          fill="none"
          stroke={s.seninki ? "var(--renk-pul)" : "var(--renk-bende)"}
          strokeOpacity={s.seninki ? 1 : Number(s.opak.toFixed(2))}
          strokeWidth={s.seninki ? kalin + 0.6 : kalin}
          strokeLinecap="round"
          className={s.seninki && yeni ? "serit-yeni" : undefined}
        />
      ))}
    </svg>
  );
}
