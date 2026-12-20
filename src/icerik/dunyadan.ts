import type { Duygu, Konu } from "@/lib/yapilandirma";

/** "DUNYADAN": secilmis yazilari sirayla yayinlayan istege bagli bolum. */
export type DunyadanTaslak = {
  /** `TASLAKLAR.md` numarasi. */
  no: number;
  baslik: string;
  tekCumle: string;
  /** Kaynak satiri YOK; yayinda `dunyadanGovdesi` ekliyor. */
  govde: string;
  konu: Konu;
  /** Ilki ana duygu; en fazla uc (47.4). */
  duygular: readonly Duygu[];
  /** Topluluk adi, `r/` olmadan. */
  topluluk: string;
  url: string;
  /** Ogrenciye yakinlik: A dogrudan, B evrensel, C uzak. */
  grup: "A" | "B" | "C";
};

/** Icerik acik depoda yok; kendi iceriginle doldur. */
export const DUNYADAN_TASLAKLARI: readonly DunyadanTaslak[] = [];

/** Yayin sirasi: DUNYADAN_TASLAKLARI numaralari. */
export const DUNYADAN_SIRASI: readonly number[] = [];

export function kaynakSatiri(topluluk: string): string {
  return `Kaynak: r/${topluluk} topluluğundan uyarlandı.`;
}

/** Yayinlanan govde: uyarlama + tek satir kaynak. */
export function dunyadanGovdesi(taslak: DunyadanTaslak): string {
  return `${taslak.govde}\n\n${kaynakSatiri(taslak.topluluk)}`;
}
