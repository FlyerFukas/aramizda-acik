/**
 * "ornek" etiketi — tohum icerigini gercek kullanicilardan ayiriyor
 * (KARARLAR.md 42, `lib/ornek.ts`).
 *
 * Metin prop olarak geliyor: hem sunucu karti (`HikayeKarti`) hem istemci
 * yanit satiri (`YanitAlani`) kullaniyor; ceviri kancasi ikisinde farkli.
 *
 * Kesik kenarli ve soluk — bir duygu rozeti gibi okunmasin diye (onlar
 * dolgulu ve renkli).
 */
export function OrnekEtiketi({ etiket, aciklama }: { etiket: string; aciklama: string }) {
  return (
    <span
      title={aciklama}
      className="border-muted-foreground/50 text-muted-foreground inline-flex items-center rounded-md border border-dashed px-2 py-0.5 text-xs"
    >
      {etiket}
      <span className="sr-only">: {aciklama}</span>
    </span>
  );
}
