/**
 * E-POSTA MASKESI (KARARLAR.md 46.6) — yonetim panelinde adresin tamami yok.
 *
 * KVKK veri minimizasyonu: yonetici "e-postasi var mi" bilgisini goruyor,
 * adresi degil. Saf fonksiyon; `server-only` degil ki test edilebilsin.
 */
export function epostaMaskele(eposta: string): string | null {
  if (eposta.endsWith(".invalid")) return null;
  const at = eposta.indexOf("@");
  if (at < 1) return "***";
  return `${eposta.slice(0, Math.min(2, at))}***${eposta.slice(at)}`;
}
