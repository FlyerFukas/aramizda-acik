"use server";

import { headers } from "next/headers";

import { HikayeKarti } from "@/bilesenler/baslik/HikayeKarti";
import { auth } from "@/lib/auth";
import { okuyanKimlik } from "@/lib/auth/misafir";
import { okumaSiniriTamamMi } from "@/lib/hiz-siniri-anahtar";
import { hikayeAkisi, type AkisKapsami } from "@/lib/sorgular/akis";
import { duyguGecerliMi } from "@/lib/yapilandirma";

/**
 * Akisin sonraki partisi (KARARLAR.md 22.3).
 *
 * Kartlar SUNUCUDA render ediliyor ve istemciye hazir olarak gidiyor: kartin
 * icinde `getTranslations` ve veritabanindan gelen alanlar var, ikisi de
 * sunucu tarafi. Istemciye ham veri gonderip orada kart kurmak, ceviri
 * paketini ve kart mantigini tarayiciya tasimak demek olurdu.
 *
 * ⚠️ OTURUM BURADA YENIDEN OKUNUYOR. Imlec disinda istemciden gelen hicbir
 * sey guvenilmiyor: "kim oldugum" bilgisi istemciden alinsaydi, baskasinin
 * akisini (ve engelledigi kisileri) sorgulamak icin yeterdi.
 */
/**
 * Istemciden gelen kapsami DOGRULA — Server Action govdesi guvenilmez girdi.
 *
 * Tanimsiz bir `tur` ya da bicimsiz bir kimlik sessizce "herkes"e dusuyor.
 * Listede olmayan bir duygu da suzgecsiz "herkes"e (44.5).
 * ⚠️ Kapsam ne gelirse gelsin anonim suzgeci SORGUNUN ICINDE (akis.ts):
 * istemci "kisi" kapsamini kotuye kullansa bile anonim hikaye donmez.
 */
function kapsamCoz(ham: unknown): AkisKapsami {
  if (typeof ham !== "object" || ham === null) return { tur: "herkes" };
  const k = ham as Record<string, unknown>;
  if (k.tur === "takip") return { tur: "takip" };
  if (k.tur === "kisi" && typeof k.yazarKimlik === "string" && k.yazarKimlik.length <= 64) {
    return { tur: "kisi", yazarKimlik: k.yazarKimlik };
  }
  if (typeof k.duygu === "string" && duyguGecerliMi(k.duygu)) {
    return { tur: "herkes", duygu: k.duygu };
  }
  return { tur: "herkes" };
}

export async function dahaFazlaHikaye(imlec: string, hamKapsam?: unknown) {
  /**
   * ⚠️ HIZ SINIRI — 18 Eylul'de eklendi, ONCESINDE YOKTU.
   *
   * Bu dosyanin uzantisi `.tsx` (kartlari sunucuda render ediyor) ve yapisal
   * denetim testi yalnizca `.ts` tariyordu. Yani sinirsiz, oturumsuz, sayfali
   * bir veritabani ucu denetimden GORUNMEDEN gecmisti. Test artik `.tsx` de
   * tariyor.
   *
   * Sinir IP basina: bu uc oturumsuz calismak ZORUNDA (5.1), o yuzden
   * "oturum yoksa reddet" bir secenek degil.
   */
  if (!(await okumaSiniriTamamMi())) {
    return { kartlar: [], sonrakiImlec: imlec };
  }

  const oturum = await auth.api.getSession({ headers: await headers() });
  const kullaniciKimlik = oturum?.user?.id ?? null;

  // Isaret durumu misafirde de (46.5); `girisVarMi` asagida yine oturumdan.
  const sayfa = await hikayeAkisi(
    await okuyanKimlik(kullaniciKimlik),
    imlec,
    undefined,
    kapsamCoz(hamKapsam),
  );

  return {
    kartlar: sayfa.hikayeler.map((h) => (
      <HikayeKarti
        key={h.kimlik}
        hikaye={h}
        girisVarMi={Boolean(kullaniciKimlik)}
        baslikBaglami={{
          metin: h.baslikMetni,
          yol: h.baslikYolu,
          kanitSayisi: h.baslikKanitSayisi,
        }}
      />
    )),
    /** `null` ise akis BITTI — oneriyle geri doldurulmuyor (22.3). */
    sonrakiImlec: sayfa.sonrakiImlec,
  };
}
