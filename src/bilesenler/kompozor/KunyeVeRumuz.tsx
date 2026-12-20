import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  KUNYE_DENEMELERI,
  KUNYE_SURELERI,
  KUNYE_YERLERI,
  KUNYE_YIL_EN_ESKI,
  RUMUZ_EN_UZUN,
  type Duygu,
  type Konu,
  type KunyeDeneme,
  type KunyeSure,
  type KunyeYer,
} from "@/lib/yapilandirma";

/**
 * KUNYE (KARARLAR.md 67.2, brif D2) — katlanmis "Kunye ekle" bolumu.
 *
 * Uclu de atlanabilir. Sure ve yer SABIT LISTEDEN (yerel `<select>`): serbest
 * metin anonim yazani taninir kilardi. Katlanmis duruyor cunku utanc anindaki
 * kisiye bir form daha gostermek yazmayi durdurur (KANCA-DONGUSU 5.4).
 */
export function KunyeAlani({
  sure,
  yer,
  yil,
  deneme,
  onDegis,
}: {
  sure: KunyeSure | "";
  yer: KunyeYer | "";
  yil: string;
  deneme: KunyeDeneme | "";
  onDegis: (d: {
    kunyeSure?: KunyeSure | "";
    kunyeYer?: KunyeYer | "";
    kunyeYil?: string;
    kunyeDeneme?: KunyeDeneme | "";
  }) => void;
}) {
  const t = useTranslations("Kompozor");
  const tKunye = useTranslations("Kunye");
  const buYil = new Date().getFullYear();
  const yillar = Array.from({ length: buYil - KUNYE_YIL_EN_ESKI + 1 }, (_, i) => buYil - i);
  const doluMu = Boolean(sure || yer || yil || deneme);

  const secimSinifi =
    "border-input bg-background h-10 w-full rounded-md border px-2.5 text-[0.9375rem] focus-visible:ring-ring/50 focus-visible:ring-3 focus-visible:outline-none";

  return (
    <details className="group mt-5" open={doluMu || undefined}>
      <summary className="text-baglanti cursor-pointer text-sm underline underline-offset-4 select-none">
        {t("kunyeEkle")}
      </summary>
      <p className="text-muted-foreground mt-2 text-sm text-pretty">{t("kunyeIpucu")}</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="kunye-sure" className="text-sm font-normal">
            {t("kunyeSureSorusu")}
          </Label>
          <select
            id="kunye-sure"
            value={sure}
            onChange={(e) => onDegis({ kunyeSure: e.target.value as KunyeSure | "" })}
            className={secimSinifi}
          >
            <option value="">{t("kunyeSecme")}</option>
            {KUNYE_SURELERI.map((s) => (
              <option key={s} value={s}>
                {tKunye(`sure_${s}`)}
              </option>
            ))}
          </select>
        </div>
        {/* 76: Eksi kalibi 1, basarisizlik sayiyla anlatiliyor. */}
        <div className="space-y-1">
          <Label htmlFor="kunye-deneme" className="text-sm font-normal">
            {t("kunyeDenemeSorusu")}
          </Label>
          <select
            id="kunye-deneme"
            value={deneme}
            onChange={(e) => onDegis({ kunyeDeneme: e.target.value as KunyeDeneme | "" })}
            className={secimSinifi}
          >
            <option value="">{t("kunyeSecme")}</option>
            {KUNYE_DENEMELERI.map((d) => (
              <option key={d} value={d}>
                {tKunye(`deneme_${d}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="kunye-yer" className="text-sm font-normal">
            {t("kunyeYerSorusu")}
          </Label>
          <select
            id="kunye-yer"
            value={yer}
            onChange={(e) => onDegis({ kunyeYer: e.target.value as KunyeYer | "" })}
            className={secimSinifi}
          >
            <option value="">{t("kunyeSecme")}</option>
            {KUNYE_YERLERI.map((y) => (
              <option key={y} value={y}>
                {tKunye(`yer_${y}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="kunye-yil" className="text-sm font-normal">
            {t("kunyeYilSorusu")}
          </Label>
          <select
            id="kunye-yil"
            value={yil}
            onChange={(e) => onDegis({ kunyeYil: e.target.value })}
            className={secimSinifi}
          >
            <option value="">{t("kunyeSecme")}</option>
            {yillar.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>
    </details>
  );
}

/**
 * RUMUZ (67.1, brif D1) — yalniz anonim paylasimda. Bos birakilirsa "anonim".
 *
 * Oneri duygu + konudan ("Yorgun Aday"), ama KENDILIGINDEN YAZILMIYOR: bir
 * dugmeyle eklenir. Kullanicinin secmedigi bir imzayla yazisi yayinlanmasin.
 */
export function RumuzAlani({
  rumuz,
  duygu,
  konu,
  onDegis,
}: {
  rumuz: string;
  duygu: Duygu | undefined;
  konu: Konu | null;
  onDegis: (rumuz: string) => void;
}) {
  const t = useTranslations("Kompozor");
  const tRumuz = useTranslations("Rumuz");
  const oneri = duygu
    ? `${tRumuz(`sifat_${duygu}`)} ${konu ? tRumuz(`isim_${konu}`) : tRumuz("isim_varsayilan")}`
    : null;

  return (
    <div className="mt-3 space-y-1.5 pl-7">
      <Label htmlFor="kompozor-rumuz" className="text-sm font-normal">
        {t("rumuzSorusu")}
      </Label>
      <Input
        id="kompozor-rumuz"
        value={rumuz}
        onChange={(e) => onDegis(e.target.value)}
        placeholder={t("rumuzYerTutucu")}
        maxLength={RUMUZ_EN_UZUN}
        className="font-okuma h-10 text-[1.0625rem] italic md:text-[1.0625rem]"
      />
      <p className="text-muted-foreground text-sm">
        {t("rumuzIpucu")}
        {oneri && !rumuz.trim() ? (
          <>
            {" "}
            <button
              type="button"
              onClick={() => onDegis(oneri)}
              className="text-baglanti underline underline-offset-4"
            >
              {t("rumuzOneri", { oneri })}
            </button>
          </>
        ) : null}
      </p>
    </div>
  );
}
