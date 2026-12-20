import "server-only";

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { baslik, bende, gonderi } from "@/lib/db/schema";
import { bendeKaniti, sifirsizSayi } from "@/lib/kanit";
import { slugYolu } from "@/lib/slug";
import { engellemeDisi } from "@/lib/sorgular/engelleme-suzgeci";
import { PROFIL } from "@/lib/yapilandirma";

/**
 * KENDI ARSIVI (KANCA-DONGUSU.md 5.6 · B3).
 *
 * ⚠️ BU SAYFA BIR CV DEGIL, KENDI GECMISININ DEFTERI.
 *
 * `KARARLAR.md` §3: bu urunde merkez kisi degil BASLIK. Profil, LinkedIn'e
 * en cok benzeyebilecek ekran — o yuzden neyin OLMADIGI neyin oldugundan
 * daha onemli:
 *
 *   - Kademe YOK (`OZELLIK.kademeAktif: false`, KANCA-DONGUSU 3: "kimse
 *     kimsenin kademesini gormez")
 *   - Toplam gonderi / takipci / rozet YOK (9.6)
 *   - "Etki puani", "en cok ben de alan hikayen" YOK (9.3 — yarisma)
 *   - Baska birinin profili YOK: bu sayfa yalnizca kisinin KENDISINE acik.
 *     Herkese acik profil ayri bir karar; alinmadi.
 *
 * ⚠️ SIFIR SAYI YAZILMIYOR. Kendi hikayesinin altinda "0 yanit" goren yazara
 * "kimse seninle ilgilenmedi" demis oluruz — bu urunde en pahali hata
 * (`HikayeKarti.tsx` ust yorumu). Sayilar ya esikten geciyor ya hic yok.
 */

export type ArsivKaydi = {
  kimlik: string;
  /** Hikayenin kendi metni; yoksa tek cumle. Ikisi de yoksa null (yalnizca duygu). */
  metin: string | null;
  duyguEtiketi: string | null;
  olusturmaTarihi: Date;
  baslikMetni: string;
  baslikYolu: string;
  /** Esik altindaysa null (11.2). */
  bendeSayisi: number | null;
  /** Sifirsa null — yazara "0 yanit" gosterilmiyor. */
  yanitSayisi: number | null;
  /** Kendi arsivinde anonim paylastigini hatirlamasi icin. */
  anonimMi: boolean;
  /** Moderasyon esigiyle gecici gizlenmisse (18.6) burada da gorunuyor. */
  gizliMi: boolean;
};

export type ArsivSayfasi = {
  kayitlar: ArsivKaydi[];
  /**
   * Sinira takilip gosterilmeyen daha eski kayit var mi.
   *
   * ⚠️ SESSIZ KESME YOK. Liste sinirliysa bunu ekranda soyluyoruz; aksi
   * halde kullanici gecmisinin bir kismini KAYBOLMUS sanar — kendi
   * yazdiklarinin defterinde bundan kotu bir sey yok.
   */
  dahaEskisiVar: boolean;
};

/** Hikaye govdesi: once govde, yoksa tek cumle. */
const govdeMetni = sql<string | null>`coalesce(${gonderi.govde}, ${gonderi.tekCumle})`;

/**
 * Kisinin KENDI yazdigi hikayeler (yanitlar degil), yeniden eskiye.
 *
 * ⚠️ `ustGonderiKimlik IS NULL` — yalnizca ana hikayeler. Yanitlari da
 * karistirmak defteri okunmaz yapardi; yanit baskasinin hikayesine ait bir
 * soz, kendi gecmisinin parcasi degil.
 */
export async function kendiHikayelerim(kullaniciKimlik: string): Promise<ArsivSayfasi> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      metin: govdeMetni,
      duyguEtiketi: gonderi.duyguEtiketi,
      olusturmaTarihi: gonderi.olusturmaTarihi,
      baslikMetni: baslik.metin,
      baslikKimlik: baslik.kimlik,
      bendeHam: gonderi.bendeSayisi,
      yanitHam: gonderi.yanitSayisi,
      anonimMi: gonderi.anonimMi,
      gizlenmeTarihi: gonderi.gizlenmeTarihi,
    })
    .from(gonderi)
    .innerJoin(baslik, eq(gonderi.baslikKimlik, baslik.kimlik))
    .where(
      and(
        eq(gonderi.yazarKimlik, kullaniciKimlik),
        isNull(gonderi.ustGonderiKimlik),
        isNull(gonderi.silinmeTarihi),
      ),
    )
    .orderBy(desc(gonderi.olusturmaTarihi))
    // +1 istiyoruz: fazlasi varsa "daha eskisi var" diyebilmek icin.
    .limit(PROFIL.enFazlaKayit + 1);

  const dahaEskisiVar = satirlar.length > PROFIL.enFazlaKayit;

  return {
    dahaEskisiVar,
    kayitlar: satirlar.slice(0, PROFIL.enFazlaKayit).map((s) => ({
      kimlik: s.kimlik,
      metin: s.metin,
      duyguEtiketi: s.duyguEtiketi,
      olusturmaTarihi: s.olusturmaTarihi,
      baslikMetni: s.baslikMetni,
      baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
      bendeSayisi: bendeKaniti(s.bendeHam),
      // ⚠️ Sifir yanit YAZARA gosterilmiyor (kural `sifirsizSayi` icinde).
      yanitSayisi: sifirsizSayi(s.yanitHam),
      anonimMi: s.anonimMi,
      gizliMi: s.gizlenmeTarihi !== null,
    })),
  };
}

/**
 * Kisinin "ben de" dedigi hikayeler (KARARLAR.md 9.2 · KANCA-DONGUSU 5.6).
 *
 * ⚠️ NEDEN BU LISTE VAR: "ben de" bu urunde bir begeni degil bir BEYAN —
 * "bu bana da oldu". Kisinin kendi beyanlarini geri okuyabilmesi, defterin
 * diger yarisi. Ayrica gizlilik acisindan dogru yer: kim neye "ben de"
 * dedigini BASKASI goremiyor (arayuzun hicbir yerinde isaretleyen liste yok),
 * kisinin kendisi gorebiliyor.
 *
 * Kendi hikayene "ben de" diyemiyorsun (eylem katmani engelliyor), o yuzden
 * bu liste birinci listeyle cakismiyor.
 */
export async function bendeDediklerim(kullaniciKimlik: string): Promise<ArsivSayfasi> {
  const satirlar = await db
    .select({
      kimlik: gonderi.kimlik,
      metin: govdeMetni,
      duyguEtiketi: gonderi.duyguEtiketi,
      /** ⚠️ ISARETIN tarihi, hikayenin degil — defter kendi eylemini siraliyor. */
      olusturmaTarihi: bende.olusturmaTarihi,
      baslikMetni: baslik.metin,
      baslikKimlik: baslik.kimlik,
      bendeHam: gonderi.bendeSayisi,
      yanitHam: gonderi.yanitSayisi,
      gizlenmeTarihi: gonderi.gizlenmeTarihi,
    })
    .from(bende)
    .innerJoin(gonderi, eq(bende.gonderiKimlik, gonderi.kimlik))
    .innerJoin(baslik, eq(gonderi.baslikKimlik, baslik.kimlik))
    .where(
      and(
        eq(bende.kullaniciKimlik, kullaniciKimlik),
        isNull(gonderi.silinmeTarihi),
        // Gizlenmis icerik burada da gorunmuyor — baskasinin hikayesi.
        isNull(gonderi.gizlenmeTarihi),
        /**
         * ⚠️ ENGELLEDIGIN KISININ HIKAYESI KENDI ARSIVINDEN DE KALKIYOR.
         *
         * Bu liste senin kendi eylemlerinin kaydi — "ben de" dedigin seyler.
         * Yine de suzuluyor, cunku engellemenin sozu "bu kisinin
         * yazdiklarini gormek istemiyorum". Kendi defterinde karsina
         * cikmasi o sozu bozardi.
         *
         * Kayit SILINMIYOR: engellemeyi kaldirinca satir geri geliyor.
         */
        engellemeDisi(kullaniciKimlik, gonderi.yazarKimlik),
      ),
    )
    .orderBy(desc(bende.olusturmaTarihi))
    .limit(PROFIL.enFazlaKayit + 1);

  const dahaEskisiVar = satirlar.length > PROFIL.enFazlaKayit;

  return {
    dahaEskisiVar,
    kayitlar: satirlar.slice(0, PROFIL.enFazlaKayit).map((s) => ({
      kimlik: s.kimlik,
      metin: s.metin,
      duyguEtiketi: s.duyguEtiketi,
      olusturmaTarihi: s.olusturmaTarihi,
      baslikMetni: s.baslikMetni,
      baslikYolu: slugYolu(s.baslikMetni, s.baslikKimlik),
      bendeSayisi: bendeKaniti(s.bendeHam),
      yanitSayisi: sifirsizSayi(s.yanitHam),
      /** Baskasinin hikayesi; kendi anonimligimizle ilgisi yok. */
      anonimMi: false,
      gizliMi: false,
    })),
  };
}
