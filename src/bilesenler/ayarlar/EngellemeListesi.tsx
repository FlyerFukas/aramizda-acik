"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { engellemeKaldir } from "@/lib/eylemler/engelleme";
import type { EngellemeKaydi } from "@/lib/sorgular/ayarlar";

/**
 * ENGELLEDIKLERIN — ayarlar sayfasinda (KARARLAR.md Katman 3 · B5).
 *
 * ⚠️ BU LISTE OLMADAN ENGELLEME TEK YONLU BIR KAPI OLURDU.
 *
 * Engelleme cogu zaman kirilgan bir anda, ofkeyle ya da korkuyla veriliyor.
 * Geri alinamayan bir karar oldugunda insanlar dugmeye basmaktan cekinir ve
 * kendilerini korumazlar. Geri alinabilir olmasi, kullanilabilir olmasinin
 * kosulu.
 *
 * ⚠️ ANONIM KAYNAKLI ENGELLEMEDE AD GOSTERILMIYOR.
 *
 * Kullanici anonim bir gonderiden "engelle"ye bastiysa burada bir kullanici
 * adi gormeyecek. Gorseydi "engelle" dugmesi anonim bir yazarin kimligini
 * ogrenmenin yolu olurdu — urunun en temel vaadinin tersi. Maske sorgu
 * katmaninda (`sorgular/ayarlar.ts`), yani veri buraya zaten maskeli geliyor.
 *
 * ⚠️ SAYI YOK. "3 kisiyi engelledin" gibi bir ozet yazilmiyor: bu bir
 * basari olcusu degil ve kimsenin kendi savunmasini sayarak bakmasi gerekmiyor.
 */
export function EngellemeListesi({ kayitlar }: { kayitlar: EngellemeKaydi[] }) {
  const t = useTranslations("Ayarlar");
  const bicim = useFormatter();
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [islenen, setIslenen] = useState<string | null>(null);

  if (kayitlar.length === 0) {
    return <p className="text-muted-foreground text-sm">{t("engellemeBos")}</p>;
  }

  function kaldir(kimlik: string) {
    setIslenen(kimlik);
    basla(async () => {
      const cevap = await engellemeKaldir(kimlik);
      setIslenen(null);

      if (cevap.durum !== "tamam") return;

      toast.success(t("engellemeKaldirildi"));
      router.refresh();
    });
  }

  return (
    <ul className="divide-border/60 divide-y">
      {kayitlar.map((kayit) => (
        <li
          key={kayit.engellenenKimlik}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
        >
          <div className="min-w-0">
            <p className="truncate text-sm">
              {/* Ad yoksa anonim kaynak — notr etiket (bkz. dosya ust yorumu). */}
              {kayit.kullaniciAdi ?? (
                <span className="text-muted-foreground italic">{t("engellemeAnonim")}</span>
              )}
            </p>
            <p className="text-muted-foreground mt-0.5 text-xs">
              {kayit.tur === "engelle" ? t("engellemeTuruEngelle") : t("engellemeTuruSessiz")}
              {" · "}
              {bicim.dateTime(kayit.olusturmaTarihi, { dateStyle: "medium" })}
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={bekliyor && islenen === kayit.engellenenKimlik}
            onClick={() => kaldir(kayit.engellenenKimlik)}
          >
            {t("engellemeKaldir")}
          </Button>
        </li>
      ))}
    </ul>
  );
}
