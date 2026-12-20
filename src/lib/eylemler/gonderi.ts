"use server";

import { and, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { takipIsiAc } from "@/lib/bildirim/takip";
import { yoneticilereBildir } from "@/lib/bildirim/yonetici";
import { db, dbIslem } from "@/lib/db";
import { baslik, engelleme, gonderi, iyiGeldi, kullaniciProfil } from "@/lib/db/schema";
import { sinirKontrol } from "@/lib/hiz-siniri";
import { DUNYADAN_KIMLIK } from "@/lib/ornek";
import { slugYap, slugYolu } from "@/lib/slug";
import {
  DUYGULAR,
  GERI_ALMA_DAKIKA,
  KONULAR,
  KUNYE_SURELERI,
  KUNYE_YERLERI,
  KUNYE_DENEMELERI,
  KUNYE_YIL_EN_ESKI,
  RUMUZ_EN_UZUN,
} from "@/lib/yapilandirma";

/**
 * Hikaye paylasma (KANCA-DONGUSU.md 5.4).
 *
 * ── KADEMELI IFSA ─────────────────────────────────────────────────────────
 * Uc asama var ve YALNIZCA BIRINCISI zorunlu:
 *   1. duygu etiketi   — tek dokunus
 *   2. tek cumle       — istege bagli
 *   3. govde           — istege bagli
 *
 * "1. asamada durmak gecerli bir gonderidir." Bu bir kolaylik degil, urun
 * karari: kullanicinin en kit kaynagi sosyal sapkinlik, yazma yetenegi utanc
 * aninda sifira yakin. Zorunlu metin alani koymak bu urunu oldurur.
 */

const sema = z.object({
  baslikMetni: z.string().trim().min(3, "baslikKisa").max(120, "baslikUzun"),
  /**
   * Kullanici oneri panelinden VAR OLAN bir basligi sectiyse onun kimligi
   * (KARARLAR.md 14.1 · B1).
   *
   * ⚠️ NEDEN METIN YETMIYOR: asagidaki eslestirme `slugYap(metin)` uretip
   * `slug` sutunuyla karsilastiriyor, yani `slug === slugYap(metin)`
   * varsayimina dayaniyor. Bu varsayim hicbir yerde ZORUNLU DEGIL — tohum
   * verisi bile onekli slug yaziyor. Varsayim bozuldugunda sonuc sessiz ve
   * tam olarak kacinmaya calistigimiz sey oluyor: kullanici "Mülakattan
   * elendim"i SECIYOR ama gonderisi yeni acilan ikinci bir basliga dusuyor
   * ve sosyal kanit ikiye bolunuyor.
   *
   * Kullanici bir satira bastiginda hangi basligi istedigi BELLI; o kararin
   * metne cevrilip geri okunmasi gereksiz bir kayip.
   */
  baslikKimlik: z.uuid().optional(),
  /** Ana duygu: ilk secilen (eski istemciler yalnizca bunu gonderiyor). */
  duygu: z.enum(DUYGULAR),
  /**
   * 47.4: ilk duygudan sonra secilenler, en fazla iki. Istege bagli: eski bir
   * sekme bu alani hic gondermiyor ve gonderisi yine geciyor.
   */
  ekDuygular: z.array(z.enum(DUYGULAR)).max(2).optional(),
  /**
   * YENI BASLIK acilirken secilen konu (KARARLAR.md 32.1).
   *
   * ⚠️ MEVCUT BIR BASLIGA YAZILIYORSA GOZ ARDI EDILIYOR — asagidaki
   * `insert` disinda hicbir yerde kullanilmiyor. Konu BASLIGIN ozelligi:
   * bir kez, baslik acilirken belirleniyor. Sonradan gelen bir gonderinin
   * onu degistirebilmesi, ayni baslik icin kullanicilarin oy kullanmasi
   * demek olurdu — ve son yazan kazanirdi.
   *
   * Istege bagli: siniflandirma karari kirilgan bir anda yazan kisiyi
   * durdurmamali (KANCA-DONGUSU 5.4). Konusuz baslik `/kesfet`te "tumu"
   * altinda gorunuyor.
   */
  konu: z.enum(KONULAR).optional(),
  tekCumle: z.string().trim().max(280, "cumleUzun").optional(),
  govde: z.string().trim().max(4000, "govdeUzun").optional(),
  anonimMi: z.boolean(),
  /**
   * RUMUZ (KARARLAR.md 67.1) — yalniz anonim yazida yaziliyor; adiyla
   * paylasanda sunucu yok sayiyor (adi zaten imza).
   */
  rumuz: z.string().trim().max(RUMUZ_EN_UZUN, "rumuzUzun").optional(),
  /** KUNYE (67.2) — sabit listeden; serbest metin kabul edilmiyor. */
  kunyeSure: z.enum(KUNYE_SURELERI).optional(),
  kunyeYer: z.enum(KUNYE_YERLERI).optional(),
  kunyeDeneme: z.enum(KUNYE_DENEMELERI).optional(),
  kunyeYil: z
    .number()
    .int()
    .min(KUNYE_YIL_EN_ESKI, "kunyeYil")
    .refine((y) => y <= new Date().getFullYear(), "kunyeYil")
    .optional(),
});

export type GonderiGirdisi = z.infer<typeof sema>;

export type GonderiSonuc =
  | {
      durum: "tamam";
      gonderiKimlik: string;
      baslikYolu: string;
      baslikMetni: string;
      /** Esik hesabi icin ham deger; "senin gibi N kisi" cumlesi bundan uretiliyor. */
      baslikGonderiSayisi: number;
      /** Geri alma penceresinin bitis ani (ISO). */
      geriAlmaBitis: string;
      /**
       * Ayni basliktaki diger hikayeler — "beklerken okunacak"
       * (KANCA-DONGUSU.md 5.5: bos durum ASLA olmasin).
       *
       * Capraz baslik benzerlik eslestirmesi ayri bir is; bu liste ayni
       * baslikta zaten var olan veriden geliyor ve bos ekrani bugun kapatiyor.
       */
      benzerHikayeler: Array<{ kimlik: string; metin: string }>;
    }
  | { durum: "girisGerekli" }
  | { durum: "cokFazlaDeneme" }
  | { durum: "gecersiz"; alan: string }
  | { durum: "hata" };

export async function gonderiPaylas(girdi: GonderiGirdisi): Promise<GonderiSonuc> {
  // GUVENLIK: Server Action dogrudan POST ile cagrilabiliyor.
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return { durum: "girisGerekli" };

  const kullaniciKimlik = oturum.user.id;

  const ayristirma = sema.safeParse(girdi);
  if (!ayristirma.success) {
    const ilk = ayristirma.error.issues[0];
    return { durum: "gecersiz", alan: ilk?.message ?? "genel" };
  }
  const veri = ayristirma.data;

  if (!(await sinirKontrol("gonderi", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  /**
   * ANONIM GONDERIDE EK VE DAHA SIKI SINIR — KARARLAR.md 9.4.
   *
   * Iki sinir BIRDEN gecmek zorunda; ayri anahtarlar ayri pencereler tutuyor.
   * Gerekce: anonimlik varsayilan acik ve dogru olan bu, ama ayni zamanda
   * kotuye kullanimin en ucuz yolu — adi gorunen birinin yazdigi seyin sosyal
   * maliyeti var, anonim yazanin yok.
   */
  if (veri.anonimMi && !(await sinirKontrol("anonimGonderi", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  const slug = slugYap(veri.baslikMetni);

  /**
   * ⚠️ ON-OKUMA — YALNIZCA HIZ SINIRI KARARI ICIN, yetkili okuma DEGIL.
   *
   * "Yeni baslik acmak" ayri bir hiz sinirine tabi (KARARLAR.md Katman 1) ve
   * bunu ancak basligin var olup olmadigini bilerek uygulayabiliriz. Ama
   * `sinirKontrol` bir UPSTASH HTTP CAGRISI: veritabani isleminin icinde
   * cagirmak, islemi bir ag gidis donusu boyunca acik tutmak demek olurdu.
   *
   * Cozum: karari disarida ver, YETKILI okumayi islemin icinde tekrarla.
   * Bu on-okumanin yanilmasinin bedeli yok — islem yine de dogru sonucu
   * buluyor; yalnizca hiz siniri bir kez fazladan ya da eksik sayabilir.
   */
  const [onBaslik] = await db
    .select({ kimlik: baslik.kimlik })
    .from(baslik)
    .where(
      and(
        isNull(baslik.silinmeTarihi),
        veri.baslikKimlik
          ? or(eq(baslik.kimlik, veri.baslikKimlik), eq(baslik.slug, slug))
          : eq(baslik.slug, slug),
      ),
    )
    .limit(1);

  if (!onBaslik && !(await sinirKontrol("baslik", kullaniciKimlik))) {
    return { durum: "cokFazlaDeneme" };
  }

  const simdi = new Date();
  const geriAlmaBitis = new Date(simdi.getTime() + GERI_ALMA_DAKIKA * 60 * 1000);

  try {
    /**
     * ⚠️ TUM DIZI TEK ISLEMDE — `dbIslem`, `db` DEGIL (HANDOFF.md 4.1 + 8).
     *
     * Dizi: basligi bul ya da AC -> gonderiyi yaz -> basligin sayacini ve
     * son hareket tarihini guncelle.
     *
     * ⚠️ YARIDA KALIRSA URUNUN VITRININE COP DUSER. Baslik acilip gonderi
     * yazilamazsa `/kesfet`te BOS bir baslik kalir — ve bos baslik bu urunde
     * yalnizca duzensizlik degil, KARSI-KANIT: "demek buraya kimse yazmamis".
     * Ters yonde yarida kalirsa sayac ile gercek gonderi sayisi ayrisir.
     *
     * Bu senaryo HANDOFF §8'de LISTELENMEMISTI; 19 Eylul'de yazma dizileri
     * taranirken bulundu.
     */
    const islem = await dbIslem.transaction(async (tx) => {
      /**
       * Baslik BUL veya OLUSTUR — iki yol.
       *
       * 1. KIMLIKLE (oneri panelinden secildiyse). Kullanici hangi basligi
       *    istedigini zaten soylemis; metne cevirip geri okumaya gerek yok.
       * 2. SLUG ILE (serbest yazim). `slugYap` Turkce harfleri katladigi icin
       *    "Mülakattan elendim" ile "mulakattan elendim" ayni sluga dusuyor
       *    ve ayni basligin altinda toplaniyorlar. Ayni deneyim iki baslika
       *    bolunurse ikisinin de sayaci dusuk kalir, SOSYAL KANIT zayiflar.
       *
       * ⚠️ KIMLIK YINE DE DOGRULANIYOR. Istemciden geliyor: silinmis ya da
       * hic var olmayan bir kimlik gonderilebilir. Bulunamazsa sessizce slug
       * yoluna duşuluyor — kullanicinin yazdigi sey kaybolmuyor.
       */
      const secilenAlanlar = {
        kimlik: baslik.kimlik,
        metin: baslik.metin,
        gonderiSayisi: baslik.gonderiSayisi,
      };

      let mevcutBaslik: { kimlik: string; metin: string; gonderiSayisi: number } | undefined;

      if (veri.baslikKimlik) {
        [mevcutBaslik] = await tx
          .select(secilenAlanlar)
          .from(baslik)
          .where(and(eq(baslik.kimlik, veri.baslikKimlik), isNull(baslik.silinmeTarihi)))
          .limit(1);
      }

      mevcutBaslik ??= (
        await tx
          .select(secilenAlanlar)
          .from(baslik)
          .where(and(eq(baslik.slug, slug), isNull(baslik.silinmeTarihi)))
          .limit(1)
      )[0];

      if (!mevcutBaslik) {
        /**
         * ⚠️ `onConflictDoNothing` — YARIS BURADA KAPANIYOR.
         *
         * Iki kisi ayni anda ayni basligi aciyorsa ikincisinin `insert`i
         * `baslik_slug_essiz` indeksini ihlal eder ve islem coker: kullanici
         * hikayesini KAYBEDER, ekranda genel bir hata gorur.
         *
         * Ve bu yaris, urunun BASARILI oldugu anda yasanan sey: ayni
         * deneyimi ayni anda iki kisinin yazmasi tam olarak istedigimiz
         * yogunlasma. Cakismayi hata saymak yerine, digerinin actigi basligi
         * okuyup oraya yaziyoruz.
         */
        const [yeni] = await tx
          .insert(baslik)
          .values({
            metin: veri.baslikMetni,
            slug,
            acanKullaniciKimlik: kullaniciKimlik,
            gonderiSayisi: 0,
            /**
             * ⚠️ KONU YALNIZCA BURADA YAZILIYOR — basligin DOGDUGU yerde.
             *
             * `onConflictDoNothing` yarisi kaybedersek (baskasi ayni
             * basligi bir an once acti) bu deger de yazilmiyor ve dogru
             * olan bu: baslik zaten var, konusu da onu acanin secimi.
             * `onConflictDoUpdate` ile ezmek, sonradan gelenin onceki
             * karari sessizce degistirmesi olurdu.
             */
            konu: veri.konu ?? null,
          })
          .onConflictDoNothing({ target: baslik.slug })
          .returning(secilenAlanlar);

        mevcutBaslik =
          yeni ??
          (
            await tx
              .select(secilenAlanlar)
              .from(baslik)
              .where(and(eq(baslik.slug, slug), isNull(baslik.silinmeTarihi)))
              .limit(1)
          )[0];

        if (!mevcutBaslik) throw new Error("baslik acilamadi");
      }

      /**
       * KONUSU BOS ESKI BASLIGA KONU (KARARLAR.md 32.6).
       *
       * 32'den once acilan basliklarin konusu NULL. Mevcut bir basliga yazan
       * kisi kompozorde konu secebiliyor YALNIZCA baslik konusuzsa; ilk secen
       * dolduruyor. `konu IS NULL` kosulu yarisi ve ezmeyi birlikte kapatiyor:
       * konusu olan bir basligin konusu burada ASLA degismiyor — o, basligi
       * acanin (ya da ilk dolduranin) karari. Geriye donuk toplu doldurma
       * YAPILMIYOR; o uydurma veri olurdu.
       */
      if (veri.konu) {
        await tx
          .update(baslik)
          .set({ konu: veri.konu })
          .where(and(eq(baslik.kimlik, mevcutBaslik.kimlik), isNull(baslik.konu)));
      }

      const [olusan] = await tx
        .insert(gonderi)
        .values({
          baslikKimlik: mevcutBaslik.kimlik,
          yazarKimlik: kullaniciKimlik,
          anonimMi: veri.anonimMi,
          duyguEtiketi: veri.duygu,
          // Tekrarsiz ve ana duygudan ayri (istemciye guvenilmiyor).
          ekDuygular: [...new Set(veri.ekDuygular ?? [])].filter((d) => d !== veri.duygu),
          tekCumle: veri.tekCumle || null,
          govde: veri.govde || null,
          rumuz: veri.anonimMi ? veri.rumuz || null : null,
          kunyeSure: veri.kunyeSure ?? null,
          kunyeYer: veri.kunyeYer ?? null,
          kunyeYil: veri.kunyeYil ?? null,
          kunyeDeneme: veri.kunyeDeneme ?? null,
          geriAlmaBitis,
        })
        .returning({ kimlik: gonderi.kimlik });

      if (!olusan) throw new Error("gonderi yazilamadi");

      // Baslik sayaci ve son hareket — sayac `gonderi` tablosundan yeniden
      // hesaplaniyor (yalnizca ana hikayeler, yanitlar sayilmiyor).
      const [guncelBaslik] = await tx
        .update(baslik)
        .set({
          gonderiSayisi: sql`(
          select count(*)::int from ${gonderi}
          where ${gonderi.baslikKimlik} = ${mevcutBaslik.kimlik}
            and ${gonderi.ustGonderiKimlik} is null
            and ${gonderi.silinmeTarihi} is null
            -- Dunyadan hikayesi "yasayan kisi" degil (KARARLAR.md 52).
            and ${gonderi.yazarKimlik} <> ${DUNYADAN_KIMLIK}
        )`,
          sonHareketTarihi: simdi,
        })
        .where(eq(baslik.kimlik, mevcutBaslik.kimlik))
        .returning({ sayi: baslik.gonderiSayisi });

      return {
        baslikKimlik: mevcutBaslik.kimlik,
        baslikMetni: mevcutBaslik.metin,
        gonderiKimlik: olusan.kimlik,
        baslikSayisi: guncelBaslik?.sayi ?? 1,
      };
    });

    /**
     * Beklerken okunacak hikayeler.
     *
     * Kullanici hayatinin en utandigi seyini yeni paylasti ve simdi bekliyor.
     * O bekleme bos bir ekranda gecmemeli — ayni baslikta yazan baskalari
     * varsa, "yalniz degilsin" kaniti tam da burada ise yariyor.
     */
    const benzerHikayeler = await db
      .select({ kimlik: gonderi.kimlik, tekCumle: gonderi.tekCumle, govde: gonderi.govde })
      .from(gonderi)
      .where(
        and(
          eq(gonderi.baslikKimlik, islem.baslikKimlik),
          isNull(gonderi.ustGonderiKimlik),
          isNull(gonderi.silinmeTarihi),
          // Gizlenmis icerik "beklerken oku" listesine dusmesin (18.6).
          isNull(gonderi.gizlenmeTarihi),
          ne(gonderi.kimlik, islem.gonderiKimlik),
        ),
      )
      .orderBy(desc(gonderi.olusturmaTarihi))
      .limit(3);

    /**
     * TAKIPCILERE HABER (B2 · KANCA-DONGUSU 4 · KARARLAR.md 25.4).
     *
     * ⚠️ BURADA ARTIK FAN-OUT YOK, YALNIZCA BIR IS KAYDI ACILIYOR.
     *
     * Eskiden bu blok takipcileri cekip uzerlerinde DONGU kuruyordu ve
     * yuzuncuden sonrasi sessizce dusuyordu. Simdi tek bir satir yaziliyor;
     * gonderim `takipIsleriniIsle` ile ayri bir adimda, imlecle ilerleyerek
     * yapiliyor. Paylasim istegi artik takipci sayisindan BAGIMSIZ.
     *
     * `after` yine de gerekli: bu yazma da paylasim yaniti gittikten sonra
     * olmali. Kullanici hayatinin en utandigi seyini yeni gonderdi; o an
     * fazladan tek bir sorgu bile beklememeli.
     *
     * Hata YUTULUYOR: is kaydi acilamazsa paylasim yine de basarili. Tersi,
     * bildirim katmanindaki bir arizanin kullanicinin hikayesini
     * kaybettirmesi demek olurdu.
     */
    after(async () => {
      try {
        await takipIsiAc({
          baslikKimlik: islem.baslikKimlik,
          gonderiKimlik: islem.gonderiKimlik,
          yazarKimlik: kullaniciKimlik,
          geriAlmaBitis,
        });
      } catch (hata) {
        /**
         * ⚠️ YUTULUYOR AMA SESSIZ DEGIL.
         *
         * Paylasimin kendisi tamamlandi; bildirim katmanindaki bir ariza
         * kullanicinin hikayesini kaybettirmemeli. Ama tamamen sessiz
         * birakmak bu projenin en sik tuzagi (DURUM.md 18, 22, 23, 41):
         * calismayan ozellik, calismiyor gibi GORUNMUYOR. Sunucu gunlugune
         * yaziliyor.
         */
        console.error("[bildirim] takip isi acilamadi:", hata);
      }

      /**
       * YONETICIYE "YENI HIKAYE" (KARARLAR.md 54). Geri alma penceresi
       * kapaninca gorunuyor (Kapi 2); hata paylasimi bozmuyor.
       */
      try {
        await yoneticilereBildir({
          tur: "yeni_hikaye",
          kaynakGonderiKimlik: islem.gonderiKimlik,
          haricKimlik: kullaniciKimlik,
          geriAlmaBitis,
        });
      } catch (hata) {
        console.error("[bildirim] yoneticiye yeni hikaye bildirimi yazilamadi:", hata);
      }
    });

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");

    return {
      durum: "tamam",
      benzerHikayeler: benzerHikayeler
        .map((h) => ({ kimlik: h.kimlik, metin: (h.govde ?? h.tekCumle ?? "").slice(0, 160) }))
        .filter((h) => h.metin.length > 0),
      gonderiKimlik: islem.gonderiKimlik,
      baslikYolu: slugYolu(islem.baslikMetni, islem.baslikKimlik),
      baslikMetni: islem.baslikMetni,
      baslikGonderiSayisi: islem.baslikSayisi,
      geriAlmaBitis: geriAlmaBitis.toISOString(),
    };
  } catch {
    return { durum: "hata" };
  }
}

/**
 * Pismanlik sigortasi (KANCA-DONGUSU.md 5.5).
 *
 * Gonderi sonrasi 10 dakika boyunca tamamen geri alinabiliyor. Sure dolduktan
 * sonra bu eylem reddediyor — o noktadan sonrasi normal silme akisi (yumusak
 * silme, iceriği gizler ama kaydi tutar).
 *
 * Neden ayri: kullanici hayatinin en utandigi seyini yeni paylasti. Anlik
 * pismanlik gercek ve siktir; geri donusu olmayan bir adim olarak birakmak
 * bu urunde kabul edilemez.
 */
export async function gonderiGeriAl(
  gonderiKimlik: string,
): Promise<"tamam" | "sureDoldu" | "hata"> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return "hata";

  /**
   * ⚠️ HIZ SINIRI YOK — bilincli karar, eksik degil.
   *
   * Bu eylem yalnizca KENDI icerigini ve yalnizca 10 dakikalik pencere
   * icinde siliyor. Uretim tarafi (`gonderiPaylas`) zaten dakikada 5 ile
   * sinirli, dolayisiyla geri alma da dogal olarak sinirli — sinirsiz geri
   * alinabilecek bir sey yaratilamiyor.
   *
   * Buraya sinir koymak GERCEK maliyet uretirdi: pismanlik sigortasi
   * (KANCA-DONGUSU.md 5.5) tam da panik anında calismak zorunda. "Cok fazla
   * deneme" yuzunden yazisini geri alamayan bir kullanici, bu urunun
   * verebilecegi en kotu deneyimi yasar.
   */

  try {
    /**
     * ⚠️ TUM DIZI TEK ISLEMDE — `dbIslem`, `db` DEGIL (HANDOFF.md 4.1 + 8).
     *
     * Dizi: kaydi oku -> (yanitsa) ust hikayeyi oku -> SIL -> ust hikayenin
     * `yanitSayisi` + `ilkYanitZamani` alanlarini yeniden hesapla ->
     * basligin `gonderiSayisi`ni yeniden hesapla.
     *
     * ⚠️ SILMEDEN SONRA YARIDA KALIRSA KUZEY YILDIZI TERS YONDE BOZULUR.
     * Yanit silinmis ama ust hikayenin `ilk_yanit_zamani` eski degerinde
     * kalmis olur: sifir yanitli hikaye SONSUZA KADAR "cevaplanmis" gorunur,
     * yanit kuyruguna (7.1 Katman 2) bir daha ASLA girmez ve gercekten
     * cevapsiz kalan hikaye terk edilir.
     *
     * Bu senaryo HANDOFF §8'de LISTELENMEMISTI — orada yalnizca `yanit.ts`
     * ve `yanit-oyu.ts` yaziliydi. 19 Eylul'de yazma dizileri taranirken
     * bulundu; ayni sinif, ayni bedel, ters yon.
     *
     * ⚠️ OKUMALAR DA `tx` UZERINDEN: sayac alt sorgulari, ayni islemde
     * silinen satirin GITTIGINI gormek zorunda.
     */
    const sonuc = await dbIslem.transaction(async (tx) => {
      const [kayit] = await tx
        .select({
          kimlik: gonderi.kimlik,
          yazarKimlik: gonderi.yazarKimlik,
          geriAlmaBitis: gonderi.geriAlmaBitis,
          baslikKimlik: gonderi.baslikKimlik,
          ustGonderiKimlik: gonderi.ustGonderiKimlik,
        })
        .from(gonderi)
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .limit(1);

      // ⚠️ Erken donusler HICBIR YAZMADAN ONCE — `return` islemi geri almaz,
      // commit eder. Yazmadan sonra iptal gerekseydi `throw` sart olurdu.
      // Baskasinin gonderisi geri alinamaz.
      if (!kayit || kayit.yazarKimlik !== oturum.user.id) return "hata" as const;
      if (kayit.geriAlmaBitis.getTime() < Date.now()) return "sureDoldu" as const;

      /**
       * Geri alinan bir YANIT ise, ust hikayenin kuzey yildizi alanlarini
       * SILMEDEN ONCE topluyoruz — silindikten sonra `ustGonderiKimlik`
       * gitmis olur.
       */
      const ustKimlik = kayit.ustGonderiKimlik;
      let ustHikaye: { yazarKimlik: string } | undefined;
      if (ustKimlik) {
        [ustHikaye] = await tx
          .select({ yazarKimlik: gonderi.yazarKimlik })
          .from(gonderi)
          .where(eq(gonderi.kimlik, ustKimlik))
          .limit(1);
      }

      /**
       * ⚠️ "IYI GELDI" ALAN KISILER SILMEDEN ONCE TOPLANIYOR.
       *
       * `iyi_geldi.yanit_kimlik` CASCADE: silinen yanitin isaretleri de
       * gidiyor. Ama `kullanici_profil.destek_sayaci` AYRI bir tabloda
       * duruyor ve kendiliginden dusmuyor — bu satirlar yazilmadan once
       * gercekten dusmuyordu (19 Eylul, `pnpm tutarlilik` yakaladi:
       * `deneme_iki` sayac 2, gercek 1).
       *
       * ⚠️ NEDEN ONEMLI: `destek_sayaci` kademe sisteminin TEK besleyicisi —
       * "kac gonderi yazdin" degil "kac kisiye iyi geldin" (KARARLAR.md 9.2).
       * Sisen bir sayac, artik var olmayan bir icerik uzerinden kademe
       * kazandirir. Bu projede ayni sinifta iki hata daha var (`ilk_yanit_zamani`
       * ve tohumun `destek_sayaci` uydurmasi); sayaclarin gercege bagli
       * kalmasi bu urunde pazarlik konusu degil.
       *
       * Hem YANITIN kendisi hem de HIKAYENIN altindaki yanitlar taraniyor:
       * hikaye silinince yanitlari da CASCADE ile gidiyor.
       */
      const etkilenenler = await tx
        .selectDistinct({ kullaniciKimlik: iyiGeldi.alanKullaniciKimlik })
        .from(iyiGeldi)
        .innerJoin(gonderi, eq(gonderi.kimlik, iyiGeldi.yanitKimlik))
        .where(or(eq(gonderi.kimlik, gonderiKimlik), eq(gonderi.ustGonderiKimlik, gonderiKimlik)));

      // Pencere icinde: kaydi tamamen siliyoruz, yumusak silme degil.
      // Kullanici "hic paylasmamis" olmayi hak ediyor.
      await tx.delete(gonderi).where(eq(gonderi.kimlik, gonderiKimlik));

      /**
       * ⚠️ SILMEDEN SONRA: sayac gercek satirlardan YENIDEN hesaplaniyor.
       * "Bir eksilt" demiyoruz — bir kisi ayni silmede birden fazla isaret
       * kaybedebilir (hikaye silinince altindaki tum yanitlari gidiyor) ve
       * fark hesabi o durumda yanlis olurdu. Sayma her zaman dogru.
       */
      if (etkilenenler.length > 0) {
        const kimlikler = etkilenenler.map((e) => e.kullaniciKimlik);
        await tx
          .update(kullaniciProfil)
          .set({
            destekSayaci: sql`(
            select count(*)::int from ${iyiGeldi}
            where ${iyiGeldi.alanKullaniciKimlik} = ${kullaniciProfil.kullaniciKimlik}
          )`,
          })
          .where(inArray(kullaniciProfil.kullaniciKimlik, kimlikler));
      }

      /**
       * ⚠️ YANIT GERI ALININCA UST HIKAYENIN SAYACLARINI DUZELT.
       *
       * Bu satir olmazsa kuzey yildizi sessizce YALAN soyler: yanit yazilinca
       * `ilk_yanit_zamani` yaziliyor ve hikaye "cevaplanmis" sayilip yanit
       * kuyrugundan dusuyor (KANCA-DONGUSU.md 7.1). Yanit geri alinip satir
       * silindiginde alan eski degerinde kalirsa, sifir yanitli hikaye SONSUZA
       * KADAR cevaplanmis gorunur ve kuyrukta bir daha ASLA gorunmez — yani
       * gercekten cevapsiz kalan hikaye terk edilir. Tam da bu urunun onlemeye
       * calistigi sey.
       *
       * `ilk_yanit_zamani` bastan hesaplaniyor: yazar disindan gelen ve yazarin
       * ENGELLEMEDIGI en erken yanit (KARARLAR.md 15.4 — "ulasmayan yanit
       * cevaplandi sayilmaz"). Boyle yanit kalmadiysa NULL'a doner ve hikaye
       * kuyruga geri girer.
       */
      if (ustKimlik && ustHikaye) {
        const ustYazar = ustHikaye.yazarKimlik;
        await tx
          .update(gonderi)
          .set({
            yanitSayisi: sql`(
            select count(*)::int from ${gonderi} as y
            where y.ust_gonderi_kimlik = ${ustKimlik}
              and y.silinme_tarihi is null and y.gizlenme_tarihi is null
          )`,
            ilkYanitZamani: sql`(
            select min(y.olusturma_tarihi) from ${gonderi} as y
            where y.ust_gonderi_kimlik = ${ustKimlik}
              and y.silinme_tarihi is null and y.gizlenme_tarihi is null
              and y.yazar_kimlik <> ${ustYazar}
              and not exists (
                select 1 from ${engelleme} as e
                where e.engelleyen_kimlik = ${ustYazar}
                  and e.engellenen_kimlik = y.yazar_kimlik
              )
          )`,
          })
          .where(eq(gonderi.kimlik, ustKimlik));
      }

      await tx
        .update(baslik)
        .set({
          gonderiSayisi: sql`(
          select count(*)::int from ${gonderi}
          where ${gonderi.baslikKimlik} = ${kayit.baslikKimlik}
            and ${gonderi.ustGonderiKimlik} is null
            and ${gonderi.silinmeTarihi} is null
            -- Dunyadan hikayesi "yasayan kisi" degil (KARARLAR.md 52).
            and ${gonderi.yazarKimlik} <> ${DUNYADAN_KIMLIK}
        )`,
        })
        .where(eq(baslik.kimlik, kayit.baslikKimlik));

      return "tamam" as const;
    });

    if (sonuc !== "tamam") return sonuc;

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");
    return "tamam";
  } catch {
    return "hata";
  }
}

/**
 * YAZIYI KALDIR / GERI GETIR (KARARLAR.md 68, brif 5 "birakma").
 *
 * Kendi defterinde, geri alma penceresi gectikten sonra da yazi
 * kaldirilabiliyor. Silme politikasi (2): YUMUSAK silme — `silinme_tarihi`
 * doluyor, kayit duruyor; yanlislikla kaldirilan geri getirilebiliyor. Onay
 * penceresi YOK (B14): yerine "Kaldirildi · Geri al".
 *
 * Yalniz YAZARIN kendi ANA yazisi. Moderasyonun gizledigi (`gizlenme_tarihi`)
 * ayri bir alan; bu eylem ona dokunmuyor, geri getirme de onu acmiyor.
 *
 * ⚠️ `baslik.gonderi_sayisi` saklanan bir sayac: iki yonde de gercek
 * satirlardan YENIDEN hesaplaniyor (gonderiGeriAl ile ayni sorgu).
 */
export async function yaziKaldirmaDurumu(
  gonderiKimlik: string,
  /** true: kaldir · false: geri getir. */
  kaldir: boolean,
): Promise<"tamam" | "hata"> {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) return "hata";
  // Yazma sinirini paylasir (dakikada 5): kaldir/geri getir dongusu sinirli.
  if (!(await sinirKontrol("gonderi", oturum.user.id))) return "hata";
  if (!z.uuid().safeParse(gonderiKimlik).success) return "hata";
  const kullaniciKimlik = oturum.user.id;

  try {
    const sonuc = await dbIslem.transaction(async (tx) => {
      const [kayit] = await tx
        .select({
          yazarKimlik: gonderi.yazarKimlik,
          baslikKimlik: gonderi.baslikKimlik,
          ustGonderiKimlik: gonderi.ustGonderiKimlik,
          silinmeTarihi: gonderi.silinmeTarihi,
        })
        .from(gonderi)
        .where(eq(gonderi.kimlik, gonderiKimlik))
        .limit(1);

      // Erken donusler HICBIR YAZMADAN ONCE (gonderiGeriAl ile ayni kural).
      if (!kayit || kayit.yazarKimlik !== kullaniciKimlik) return "hata" as const;
      if (kayit.ustGonderiKimlik !== null) return "hata" as const;
      // Zaten istenen durumda: tekrar basilan dugme hata vermesin.
      if (kaldir === (kayit.silinmeTarihi !== null)) return "tamam" as const;

      await tx
        .update(gonderi)
        .set({ silinmeTarihi: kaldir ? new Date() : null })
        .where(eq(gonderi.kimlik, gonderiKimlik));

      await tx
        .update(baslik)
        .set({
          gonderiSayisi: sql`(
          select count(*)::int from ${gonderi}
          where ${gonderi.baslikKimlik} = ${kayit.baslikKimlik}
            and ${gonderi.ustGonderiKimlik} is null
            and ${gonderi.silinmeTarihi} is null
            and ${gonderi.yazarKimlik} <> ${DUNYADAN_KIMLIK}
        )`,
        })
        .where(eq(baslik.kimlik, kayit.baslikKimlik));

      return "tamam" as const;
    });

    if (sonuc !== "tamam") return sonuc;

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/baslik/[slug]", "page");
    return "tamam";
  } catch {
    return "hata";
  }
}
