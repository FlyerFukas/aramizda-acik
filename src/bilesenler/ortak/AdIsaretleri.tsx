import { ozelIsaret } from "@/lib/ozel-isaretler";
import { AD_ISARETLERI, adIsaretiGecerliMi } from "@/lib/yapilandirma";

/**
 * ADIN YANINDAKI ISARETLER (KARARLAR.md 46.4 · 46.11 · 47.2 · 47.3).
 *
 *   🦉   Mimar Sinan'li (otomatik, 46.11)
 *   🌉🦁 ad isareti (ACIK ONAYLA, 71); etiket disaridan
 *   🌊   kisiye ozel isaret (`OZEL_ISARETLER`, 47.2)
 *   VIP  adiyla baskalarina 10 yanit ya da 10 baslik (47.3)
 *
 * VIP varsa emojiler ALTIN bir kapsulun icine giriyor: Mimar Sinan'lida
 * "🦉 VIP" yani "VIP baykus". Altin bilerek "ben de"nin amberinden (hue
 * 52-62, 33.2) farkli bir tonda (sari, ~90): o renk "ben de"ye ayrildi.
 *
 * Hook ve ceviri yok: hem sunucu hem istemci bileseninden cagriliyor,
 * metinler disaridan geliyor. Ekran okuyucu her isareti anlamiyla okuyor.
 *
 * ⚠️ Yalnizca ADIN yaninda cagrilir. Anonim gonderide ad yok; veri katmani
 * baykus ve VIP'i zaten `false` donduruyor.
 */
export function AdIsaretleri({
  kullaniciAdi,
  baykus,
  vip,
  isaret = null,
  etiketler,
}: {
  kullaniciAdi: string | null | undefined;
  baykus: boolean;
  vip: boolean;
  /** 71: isaret anahtari (`ad_isareti`); anonimde veri katmani zaten null. */
  isaret?: string | null;
  etiketler: { baykus: string; vip: string; isaret?: string };
}) {
  const ozel = ozelIsaret(kullaniciAdi);
  const isaretEmoji = adIsaretiGecerliMi(isaret) ? AD_ISARETLERI[isaret] : undefined;
  if (!baykus && !ozel && !vip && !isaretEmoji) return null;

  const emojiler = (
    <>
      {baykus ? (
        <span role="img" aria-label={etiketler.baykus} title={etiketler.baykus}>
          🦉
        </span>
      ) : null}
      {isaretEmoji ? (
        <span role="img" aria-label={etiketler.isaret} title={etiketler.isaret}>
          {isaretEmoji}
        </span>
      ) : null}
      {ozel ? (
        <span role="img" aria-label={ozel.etiket} title={ozel.etiket}>
          {ozel.emoji}
        </span>
      ) : null}
    </>
  );

  if (!vip) {
    return (
      <span className="inline-flex items-center gap-0.5 leading-none select-none">{emojiler}</span>
    );
  }

  return (
    <span
      title={etiketler.vip}
      className="inline-flex items-center gap-1 rounded-md border border-yellow-500/60 bg-yellow-400/15 px-1.5 py-px text-[10px] leading-none font-bold tracking-wider text-yellow-800 select-none dark:text-yellow-300"
    >
      {emojiler}
      <span aria-hidden="true">VIP</span>
      <span className="sr-only">{etiketler.vip}</span>
    </span>
  );
}
