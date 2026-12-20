"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

/**
 * Tema degistirici — koyu <-> acik (KARARLAR.md 34).
 *
 * ⚠️ UST BARDA VE OTURUM KOSULUNUN DISINDA.
 * Ust bar giris yapmamis kisi icin bilerek neredeyse bos (5.1: kayit duvari
 * yok). Bu dugme o kurali bozmuyor — bir kayit cagrisi degil, okudugu seyi
 * gormesini kolaylastiran bir denetim. Ayarlara konsaydi yalnizca oturum
 * acanlar ulasirdi; oysa bu urunde okuyanlarin buyuk kismi giris yapmamis
 * olacak.
 *
 * ── ⚠️ HIDRASYON TUZAGI ──────────────────────────────────────────────────
 * `useTheme()` sunucuda ve ilk render'da `undefined` doner: sunucu hangi
 * temanin secili oldugunu BILEMEZ (secim tarayicidaki `localStorage`'da).
 * Temaya gore ikon secip dogrudan basarsak sunucu ile istemci farkli ikon
 * uretir ve React hidrasyon uyarisi verir; bazi durumlarda da yanlis ikon
 * ekranda kalir.
 *
 * Cozum: hidrasyon bayragi. Baglanana kadar ayni boyutta NOTR bir yer
 * tutucu basiliyor — duzen sicramiyor, ikon yalnizca gercek deger
 * bilindiginde geliyor.
 *
 * ⚠️ `useEffect(() => setBagliMi(true), [])` DEGIL: o kalip artik lint
 * kurali ("effect icinde senkron setState") — ve hakli, gereksiz bir ikinci
 * render turu uretiyor. `useSyncExternalStore` ayni bilgiyi TEK render'da
 * veriyor: sunucu anlik goruntusu `false`, istemcininki `true`. Abone
 * olunacak bir dis sistem yok, o yuzden abonelik bos.
 */
/** Dis sistem yok — `useSyncExternalStore` yalnizca sunucu/istemci farki icin. */
const ABONE_YOK = () => () => {};

export function TemaDugmesi() {
  const t = useTranslations("Gezinme");
  const { resolvedTheme, setTheme } = useTheme();
  const bagliMi = useSyncExternalStore(
    ABONE_YOK,
    () => true, // istemci: hidrasyon bitti
    () => false, // sunucu: tema bilinmiyor
  );

  const notrSinif =
    "text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-ring " +
    "inline-flex size-8 items-center justify-center gap-1.5 rounded-md transition-colors sm:h-9 sm:w-24 " +
    "focus-visible:ring-2 focus-visible:outline-none";

  if (!bagliMi) {
    // Yer tutucu: ayni boyut, ikon yok, ekran okuyucuya da gorunmuyor.
    return <span className="inline-block size-8 sm:h-9 sm:w-24" aria-hidden="true" />;
  }

  const koyuMu = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(koyuMu ? "light" : "dark")}
      /*
        Etiket dugmenin NE YAPACAGINI soyluyor, ne durumda oldugunu degil:
        "Acik temaya gec". Ekran okuyucu kullanicisi icin eylem adi durum
        adindan daha kullanisli.
      */
      aria-label={koyuMu ? t("temaAcik") : t("temaKoyu")}
      title={koyuMu ? t("temaAcik") : t("temaKoyu")}
      className={notrSinif}
    >
      {koyuMu ? (
        <Sun className="size-5" aria-hidden="true" />
      ) : (
        <Moon className="size-5" aria-hidden="true" />
      )}
      {/*
        Erisilebilirlik S06 (79.1): masaustunde simgenin yaninda gorunur ad.
        Gorunen sozcuk erisilebilir adin icinde ("Gece" < "Gece kipine gec"),
        ekran okuyucu ile gozle okunan ayni sozcugu duyuyor. Genislik sabit
        (sm:w-24), "Gece" ile "Gunduz" arasinda gecince ust bar kaymasin.
      */}
      <span className="hidden text-sm font-medium sm:inline">
        {koyuMu ? t("temaAcikKisa") : t("temaKoyuKisa")}
      </span>
    </button>
  );
}
