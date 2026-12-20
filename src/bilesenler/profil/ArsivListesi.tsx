import { getFormatter, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { KaldirilabilirKayit } from "@/bilesenler/profil/KaldirilabilirKayit";
import { DuyguRozeti } from "@/bilesenler/ortak/DuyguRozeti";
import type { ArsivSayfasi } from "@/lib/sorgular/profil";
import { PROFIL } from "@/lib/yapilandirma";

/**
 * Kendi arsivinin bir bolumu (KANCA-DONGUSU.md 5.6 · B3).
 *
 * ⚠️ AYLARA GORE GRUPLANIYOR, TARIH TEK TEK YAZILMIYOR.
 *
 * 5.6'daki tasarim ("Eyl 2026 / Tem 2026") bir bicim tercihi degil: bu sayfa
 * bir akis degil bir GECMIS. Ay basliklari zamanin gectigini gosteriyor ve
 * asil isi de bu — yildonumu bildirimi buraya getiriyor, kisi "o zaman boyle
 * hissediyordum, simdi nasilim" diye bakiyor. Ardarda dizilmis tarihler bunu
 * vermez.
 *
 * ⚠️ BURADA OLMAYACAKLAR: toplam sayilar ("42 hikaye"), rozet, kademe,
 * "en cok ben de alan hikayen" (9.3 / 9.6). Ozet bir SKOR uretir ve bu sayfa
 * insanin kendi basarisizliklarini tuttugu yer — puanlanacak yer degil.
 */
export async function ArsivListesi({
  sayfa,
  bosMetin,
  kaldirilabilir = false,
}: {
  sayfa: ArsivSayfasi;
  bosMetin: string;
  /** Yalniz kendi yazilarinda (68): "ben de" dediklerin kaldirilamaz. */
  kaldirilabilir?: boolean;
}) {
  const t = await getTranslations("Profil");
  const tDuygu = await getTranslations("Duygu");
  const bicim = await getFormatter();

  if (sayfa.kayitlar.length === 0) {
    /*
      BOS DURUM — sucluluk uretmeyen dil (KANCA-DONGUSU 5.5).
      "Henuz hic yazmadin!" degil; "acelen yok" var.
    */
    return (
      <p className="border-border/60 text-muted-foreground rounded-xl border border-dashed px-6 py-10 text-center text-pretty">
        {bosMetin}
      </p>
    );
  }

  /** Ardisik kayitlari aya gore bolumluyor. */
  const aylar: Array<{ etiket: string; kayitlar: typeof sayfa.kayitlar }> = [];
  for (const kayit of sayfa.kayitlar) {
    const etiket = bicim.dateTime(kayit.olusturmaTarihi, { month: "short", year: "numeric" });
    const son = aylar.at(-1);
    if (son?.etiket === etiket) son.kayitlar.push(kayit);
    else aylar.push({ etiket, kayitlar: [kayit] });
  }

  return (
    <div className="space-y-8">
      {aylar.map((ay) => (
        <section key={ay.etiket}>
          {/* 69.4: defter kaydi gibi mono tarih (brif 7). */}
          <h3 className="text-muted-foreground font-mono text-[0.8125rem] font-medium tracking-[0.08em] uppercase">
            {ay.etiket}
          </h3>

          <ul className="divide-border/60 mt-2 divide-y">
            {ay.kayitlar.map((kayit) => (
              <li key={kayit.kimlik} className="py-4">
                {/* 68: kendi yazinda "Yaziyi kaldir"; sarmalayici yalnizca o zaman. */}
                {(() => {
                  const govde = (
                    <>
                      <div className="flex items-baseline gap-3">
                        <time
                          dateTime={kayit.olusturmaTarihi.toISOString()}
                          className="text-muted-foreground shrink-0 font-mono text-xs"
                        >
                          {bicim.dateTime(kayit.olusturmaTarihi, {
                            day: "2-digit",
                            month: "2-digit",
                          })}
                        </time>
                        <Link
                          href={`/baslik/${kayit.baslikYolu}`}
                          className="font-heading text-foreground text-[1.05rem] hover:underline"
                        >
                          {kayit.baslikMetni}
                        </Link>
                      </div>

                      {/*
                      Hikaye govdesi — serif (17.1). Kisa tutuluyor: burasi
                      okuma ekrani degil bulma ekrani; tam metin baslikta.
                    */}
                      {kayit.metin ? (
                        <p className="font-okuma mt-1 line-clamp-3 max-w-[62ch] text-[1.0625rem] leading-[1.6] text-pretty">
                          {kayit.metin}
                        </p>
                      ) : (
                        /*
                        Yalnizca duygu etiketiyle birakilmis gonderi GECERLI bir
                        gonderidir (5.4). Arsivde de oyle gorunmeli — eksik ya da
                        yarim kalmis gibi degil.
                      */
                        <p className="text-muted-foreground mt-1 text-sm italic">
                          {t("sadeceDuygu")}
                        </p>
                      )}

                      <p className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                        {kayit.duyguEtiketi ? (
                          <DuyguRozeti
                            duygu={kayit.duyguEtiketi}
                            etiket={tDuygu(kayit.duyguEtiketi)}
                          />
                        ) : null}

                        {/*
                        ⚠️ SAYILAR YALNIZCA VARSA. Esik alti "ben de" ve sifir
                        yanit sorgu katmaninda null'a cevriliyor: kendi
                        hikayesinin altinda "0 yanit" goren yazara "kimse
                        seninle ilgilenmedi" demis oluruz.
                      */}
                        {kayit.bendeSayisi !== null ? (
                          <span>{t("bendeSayisi", { sayi: kayit.bendeSayisi })}</span>
                        ) : null}
                        {kayit.yanitSayisi !== null ? (
                          <span>{t("yanitSayisi", { sayi: kayit.yanitSayisi })}</span>
                        ) : null}

                        {/*
                        Anonim paylastigini HATIRLATMAK gerekiyor: kompozorde
                        varsayilan acik oldugu icin kisi neyi hangi gorunurlukle
                        yazdigini unutabiliyor. Bu bilgi yalnizca ona gorunuyor.
                      */}
                        {kayit.anonimMi ? <span>{t("anonimEtiketi")}</span> : null}

                        {/*
                        Gecici gizlenmis icerik (18.6). Yazar bunu bildirimden
                        ogreniyor; defterinde de gorunmesi gerekiyor, yoksa
                        "gonderim nerede" sorusunun cevabi hicbir yerde olmaz.
                      */}
                        {kayit.gizliMi ? (
                          <span className="text-foreground/80">{t("gizliEtiketi")}</span>
                        ) : null}
                      </p>
                    </>
                  );
                  return kaldirilabilir ? (
                    <KaldirilabilirKayit kimlik={kayit.kimlik}>{govde}</KaldirilabilirKayit>
                  ) : (
                    govde
                  );
                })()}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {/*
        ⚠️ SESSIZ KESME YOK. Liste sinira takildiysa soyleniyor; aksi halde
        kullanici gecmisinin bir kismini kaybolmus sanar.
      */}
      {sayfa.dahaEskisiVar ? (
        <p className="text-muted-foreground text-sm">
          {t("dahaEskisiVar", { sayi: PROFIL.enFazlaKayit })}
        </p>
      ) : null}
    </div>
  );
}
