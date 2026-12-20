"use client";

import { adIsaretiGecerliMi } from "@/lib/yapilandirma";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { AdIsaretleri } from "@/bilesenler/ortak/AdIsaretleri";
import { Link } from "@/i18n/navigation";
import { akisAra, type AkisAramaSonucu } from "@/lib/eylemler/arama";

type GundemOnerisi = { kimlik: string; metin: string; yol: string };

/**
 * ANA SAYFA ARAMA SERIDI (KARARLAR.md 47.1) — duygu suzgecinin hemen altinda.
 *
 * Ince bir serit: yazdikca KISILER, BASLIKLAR, YAZILAR. Bosken odaklaninca
 * GUNDEMDEKI basliklar oneriliyor (45.5, gercek kisilerin son gunlerde
 * yazdiklari). ⚠️ "En cok yazan kullanici" listesi bilerek YOK: liderlik
 * tablosu (9.6).
 *
 * Sonuclar sayfanin akisini itmeden, seridin altinda acilan bir panelde.
 * Escape ya da disariya dokunmak kapatiyor. 250 ms bekleme: her tusta degil,
 * yazma durunca soruluyor; eski bir yanit yenisinin ustune yazmasin diye
 * istek sirasi tutuluyor.
 */
export function AkisAramasi({ gundem }: { gundem: readonly GundemOnerisi[] }) {
  const tIsaret = useTranslations("AdIsareti");
  const t = useTranslations("Akis");
  const tBaslik = useTranslations("Baslik");
  const [terim, setTerim] = useState("");
  const [acik, setAcik] = useState(false);
  const [sonuc, setSonuc] = useState<{ terim: string; veri: AkisAramaSonucu } | null>(null);
  const kap = useRef<HTMLDivElement>(null);
  const sira = useRef(0);
  const panelKimligi = useId();

  const temiz = terim.trim();

  useEffect(() => {
    if (temiz.length < 2) return;
    const benim = ++sira.current;
    const zamanlayici = setTimeout(async () => {
      try {
        const veri = await akisAra(temiz);
        if (benim === sira.current) setSonuc({ terim: temiz, veri });
      } catch {
        // Ag hatasi: panel bos kalir, kullanici yazmaya devam edebilir.
      }
    }, 250);
    return () => clearTimeout(zamanlayici);
  }, [temiz]);

  useEffect(() => {
    if (!acik) return;
    function disari(olay: MouseEvent) {
      if (kap.current && !kap.current.contains(olay.target as Node)) setAcik(false);
    }
    document.addEventListener("mousedown", disari);
    return () => document.removeEventListener("mousedown", disari);
  }, [acik]);

  // Sonuc yalnizca SORULAN terim hala yaziliyken gecerli.
  const veri = sonuc && sonuc.terim === temiz ? sonuc.veri : null;
  const bos =
    veri && veri.kisiler.length === 0 && veri.basliklar.length === 0 && veri.yazilar.length === 0;
  const gundemGoster = temiz.length < 2 && gundem.length > 0;
  const panelAcik = acik && (gundemGoster || (temiz.length >= 2 && veri !== null));

  const satir =
    "hover:bg-muted focus-visible:bg-muted block rounded-md px-3 py-2 text-sm focus-visible:outline-none";

  return (
    <div ref={kap} className="relative" onKeyDown={(e) => e.key === "Escape" && setAcik(false)}>
      <label htmlFor="akis-arama" className="sr-only">
        {t("aramaEtiket")}
      </label>
      <div className="border-border/70 bg-muted/40 focus-within:border-foreground/40 flex h-9 items-center gap-2 rounded-lg border px-3 transition-colors">
        <Search aria-hidden="true" className="text-muted-foreground size-4 shrink-0" />
        <input
          id="akis-arama"
          type="search"
          role="combobox"
          aria-expanded={panelAcik}
          aria-controls={panelKimligi}
          autoComplete="off"
          spellCheck={false}
          value={terim}
          onChange={(e) => {
            setTerim(e.target.value);
            setAcik(true);
          }}
          onFocus={() => setAcik(true)}
          onKeyDown={(e) => {
            // Tarayici Escape'te arama kutusunu TEMIZLIYOR ve bu degisiklik
            // paneli yeniden aciyordu (olculdu). Temizlemeyi durdur, yalnizca kapat.
            if (e.key === "Escape") {
              e.preventDefault();
              setAcik(false);
            }
          }}
          placeholder={t("aramaYerTutucu")}
          className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {terim ? (
          <button
            type="button"
            onClick={() => setTerim("")}
            aria-label={t("aramaTemizle")}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-full p-0.5 focus-visible:ring-2 focus-visible:outline-none"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        ) : null}
      </div>

      {panelAcik ? (
        <div
          id={panelKimligi}
          role="region"
          aria-live="polite"
          aria-label={t("aramaEtiket")}
          className="border-border bg-popover text-popover-foreground absolute inset-x-0 top-full z-30 mt-1.5 max-h-[60vh] overflow-y-auto rounded-xl border p-1.5 shadow-lg"
        >
          {gundemGoster ? (
            <Bolum baslik={t("aramaGundem")}>
              {gundem.map((g) => (
                <li key={g.kimlik}>
                  <Link href={`/baslik/${g.yol}`} className={satir}>
                    {g.metin}
                  </Link>
                </li>
              ))}
            </Bolum>
          ) : bos ? (
            <p className="text-muted-foreground px-3 py-3 text-sm">{t("aramaSonucYok")}</p>
          ) : veri ? (
            <>
              {veri.kisiler.length > 0 ? (
                <Bolum baslik={t("aramaKisiler")}>
                  {veri.kisiler.map((k) => (
                    <li key={k.kullaniciAdi}>
                      <Link
                        href={`/u/${k.kullaniciAdi}`}
                        className={`${satir} flex items-center gap-1.5`}
                      >
                        <span className="font-medium">{k.gorunenAd}</span>
                        <AdIsaretleri
                          kullaniciAdi={k.kullaniciAdi}
                          baykus={k.baykus}
                          isaret={k.adIsareti}
                          vip={k.vip}
                          etiketler={{
                            baykus: tBaslik("baykus"),
                            vip: tBaslik("vip"),
                            isaret: adIsaretiGecerliMi(k.adIsareti)
                              ? tIsaret(k.adIsareti)
                              : undefined,
                          }}
                        />
                        {k.ornekMi ? (
                          <span className="text-muted-foreground text-xs">
                            · {tBaslik("ornek")}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </Bolum>
              ) : null}
              {veri.basliklar.length > 0 ? (
                <Bolum baslik={t("aramaBasliklar")}>
                  {veri.basliklar.map((b) => (
                    <li key={b.kimlik}>
                      <Link href={`/baslik/${b.yol}`} className={satir}>
                        {b.metin}
                      </Link>
                    </li>
                  ))}
                </Bolum>
              ) : null}
              {veri.yazilar.length > 0 ? (
                <Bolum baslik={t("aramaYazilar")}>
                  {veri.yazilar.map((y) => (
                    <li key={y.kimlik}>
                      <Link href={`/baslik/${y.yol}#hikaye-${y.kimlik}`} className={satir}>
                        <span className="text-muted-foreground block text-xs">{y.baslikMetni}</span>
                        <span className="font-okuma block leading-snug">{y.parca}</span>
                      </Link>
                    </li>
                  ))}
                </Bolum>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Bolum({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <section className="py-1">
      <h3 className="text-muted-foreground px-3 pt-1 pb-0.5 text-xs font-semibold">{baslik}</h3>
      <ul>{children}</ul>
    </section>
  );
}
